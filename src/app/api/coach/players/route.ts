import { NextResponse } from 'next/server';
import { getCoachContextForApi, invalidateWeeklyChargesCache } from '@/lib/academy-server';
import { invalidateAcademySnapshot } from '@/lib/academy-snapshot';
import { getCurrentBillingWindow, getTodayLimaISO } from '@/lib/dates';
import { capitalizeFirst, formatPersonName, formatPositionLabel, formatUniformSize } from '@/lib/format';

export async function POST(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    if (!ctx.permissions.manage_sports) {
      return NextResponse.json({ error: 'No tienes permiso para inscribir alumnos.' }, { status: 403 });
    }

    const body = await request.json();
    const academy = ctx.academy;
    const supabase = ctx.supabase;
    const todayISO = getTodayLimaISO();

    // 1. Obtener o crear Tutor/Familia
    let finalGuardian: {
      id: string;
      full_name: string;
      whatsapp_phone: string;
      portal_token: string;
      portal_pin: string;
    };

    if (body.guardianMode === 'existing' && body.existingGuardianId) {
      const { data: g, error: gErr } = await supabase
        .from('guardians')
        .select('id, full_name, whatsapp_phone, portal_token, portal_pin')
        .eq('id', body.existingGuardianId)
        .eq('academy_id', academy.id)
        .single();
      if (gErr || !g) {
        return NextResponse.json({ error: 'Familia no encontrada' }, { status: 404 });
      }
      finalGuardian = g;
    } else {
      const phone = String(body.guardianPhone || '').trim();
      const cleanDigits = phone.replace(/\D/g, '');
      const customPin = String(body.guardianPin || '').trim();
      const autoPin =
        customPin.length === 4
          ? customPin
          : cleanDigits.length >= 4
          ? cleanDigits.slice(-4)
          : String(Math.floor(1000 + Math.random() * 9000));

      const { data: newG, error: gErr } = await supabase
        .from('guardians')
        .insert({
          academy_id: academy.id,
          full_name: formatPersonName(body.guardianName),
          whatsapp_phone: phone,
          portal_pin: autoPin,
        })
        .select('id, full_name, whatsapp_phone, portal_token, portal_pin')
        .single();
      if (gErr || !newG) {
        return NextResponse.json({ error: gErr?.message || 'Error creando tutor' }, { status: 500 });
      }
      finalGuardian = newG;
    }

    // 2. Crear Jugador
    const heightCm =
      body.heightCm !== undefined && body.heightCm !== null && String(body.heightCm).trim() !== ''
        ? Number(body.heightCm)
        : null;
    const weightKg =
      body.weightKg !== undefined && body.weightKg !== null && String(body.weightKg).trim() !== ''
        ? Number(body.weightKg)
        : null;

    const generalGoal = capitalizeFirst(body.generalGoal) || null;
    const basePlayerRow = {
      academy_id: academy.id,
      full_name: formatPersonName(body.fullName),
      birth_date: body.birthDate || null,
      category: body.category || 'adolescente',
      position: formatPositionLabel(body.position),
      dominant_foot: body.dominantFoot || 'por_definir',
      height_cm: heightCm && !Number.isNaN(heightCm) ? heightCm : null,
      weight_kg: weightKg && !Number.isNaN(weightKg) ? weightKg : null,
      uniform_size: formatUniformSize(body.uniformSize),
      uniform_status: body.requestUniform ? 'pending' : 'none',
    };

    let { data: newPlayer, error: pErr } = await supabase
      .from('players')
      .insert({ ...basePlayerRow, general_goal: generalGoal })
      .select('id, full_name')
      .single();

    if (pErr && (pErr.code === '42703' || pErr.message?.includes('general_goal'))) {
      const retry = await supabase
        .from('players')
        .insert(basePlayerRow)
        .select('id, full_name')
        .single();
      newPlayer = retry.data;
      pErr = retry.error;
    }

    if (pErr || !newPlayer) {
      return NextResponse.json({ error: pErr?.message || 'Error creando alumno' }, { status: 500 });
    }

    // 3. Vincular Tutor <-> Jugador
    const { error: linkErr } = await supabase.from('guardian_players').insert({
      guardian_id: finalGuardian.id,
      player_id: newPlayer.id,
      relationship: 'Padre/Madre',
    });
    if (linkErr) return NextResponse.json({ error: linkErr.message }, { status: 500 });

    // 4. Crear Inscripción (Semanal, Quincenal o Mensual)
    const billingCycle: 'weekly' | 'biweekly' | 'monthly' = ['weekly', 'biweekly', 'monthly'].includes(
      body.billingCycle
    )
      ? body.billingCycle
      : 'weekly';
    const defaultForCycle =
      billingCycle === 'monthly'
        ? Number(academy.default_monthly_fee || 180)
        : billingCycle === 'biweekly'
          ? Number(academy.default_weekly_fee || 50) * 2
          : Number(academy.default_weekly_fee || 50);

    const amountNum = ctx.permissions.view_fees
      ? Number(body.weeklyAmount) || defaultForCycle
      : defaultForCycle;
    const paymentDay = Math.min(7, Math.max(1, Number(body.paymentDay) || 1));
    const paymentDayOfMonth = Math.min(28, Math.max(1, Number(body.paymentDayOfMonth) || 1));

    const baseEnr = {
      academy_id: academy.id,
      player_id: newPlayer.id,
      modality: body.modality || 'group',
      billing_cycle: billingCycle,
      amount: amountNum,
      payment_day_of_week: paymentDay,
      start_date: todayISO,
      status: 'active' as const,
    };

    let { data: newEnr, error: enrErr } = await supabase
      .from('enrollments')
      .insert({ ...baseEnr, payment_day_of_month: paymentDayOfMonth })
      .select('id')
      .single();

    if (enrErr && (enrErr.code === '42703' || enrErr.message?.includes('payment_day_of_month'))) {
      const retry = await supabase.from('enrollments').insert(baseEnr).select('id').single();
      newEnr = retry.data;
      enrErr = retry.error;
    }

    if (enrErr || !newEnr) {
      return NextResponse.json({ error: enrErr?.message || 'Error creando plan' }, { status: 500 });
    }

    // 5. Cobro del período actual + uniforme si aplica
    const billingWin = getCurrentBillingWindow({
      billingCycle,
      paymentDayOfWeek: paymentDay,
      paymentDayOfMonth,
      referenceISO: todayISO,
    });
    await supabase.from('payment_charges').upsert(
      {
        academy_id: academy.id,
        player_id: newPlayer.id,
        enrollment_id: newEnr.id,
        concept: 'weekly_pack',
        period_label: billingWin.periodLabel,
        period_start: billingWin.periodStart,
        period_end: billingWin.periodEnd,
        due_date: billingWin.dueDate,
        amount: amountNum,
        status: 'pending',
      },
      { onConflict: 'enrollment_id,period_start', ignoreDuplicates: true }
    );

    if (body.requestUniform) {
      await supabase.from('payment_charges').insert({
        academy_id: academy.id,
        player_id: newPlayer.id,
        enrollment_id: newEnr.id,
        concept: 'uniform',
        period_label: body.uniformSize
          ? `Uniforme Talla ${String(body.uniformSize).trim()}`
          : 'Uniforme de Academia',
        due_date: todayISO,
        amount: academy.default_uniform_fee || 80,
        status: 'pending',
      });
    }

    // 6. Asignar a horarios
    const scheduleIds = Array.isArray(body.selectedScheduleIds) ? body.selectedScheduleIds : [];
    if (scheduleIds.length > 0) {
      await supabase.from('schedule_players').insert(
        scheduleIds.map((sid: string) => ({
          schedule_id: sid,
          player_id: newPlayer.id,
        }))
      );
    }

    invalidateWeeklyChargesCache(academy.id);
    invalidateAcademySnapshot(academy.id);

    return NextResponse.json({
      ok: true,
      player: newPlayer,
      guardian: finalGuardian,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error registrando alumno' },
      { status: 500 }
    );
  }
}
