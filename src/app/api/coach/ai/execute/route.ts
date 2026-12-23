import { NextResponse } from 'next/server';
import { getCoachContextForApi, invalidateWeeklyChargesCache } from '@/lib/academy-server';
import { invalidateAcademySnapshot } from '@/lib/academy-snapshot';
import { getCurrentBillingWindow, getIsoDayOfWeek, getTodayLimaISO } from '@/lib/dates';
import {
  capitalizeFirst,
  formatPersonName,
  formatPositionLabel,
  formatUniformSize,
  formatPaymentMethodLabel,
} from '@/lib/format';
import { clampHalfScore } from '@/lib/player-progress';
import type {
  AiActionType,
  AiCreateExpensePayload,
  AiCreatePlayerPayload,
  AiCreateRoutinePayload,
  AiCreateSchedulePayload,
  AiRecordAttendancePayload,
  AiRecordEvaluationPayload,
  AiRegisterPaymentPayload,
  AiUpdatePlayerPayload,
} from '@/types/ai';

function clampScore(v: unknown, fallback = 6.5): number {
  return clampHalfScore(v, fallback);
}

function estimateBirthDateFromAge(age: number): string {
  const year = new Date().getFullYear() - age;
  return `${year}-01-15`;
}

export async function POST(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }
    if (!ctx.permissions.use_ai_assistant) {
      return NextResponse.json({ error: 'Sin permiso para usar Asistente IA' }, { status: 403 });
    }

    const academy = ctx.academy;
    const supabase = ctx.supabase;
    const perms = ctx.permissions;
    const todayISO = getTodayLimaISO();

    const body = (await request.json()) as { type?: AiActionType; payload?: unknown };
    const type = body.type;

    if (!type || !body.payload) {
      return NextResponse.json({ error: 'Acción inválida' }, { status: 400 });
    }

    // Validación estricta de permisos en servidor por tipo de acción
    if (type === 'register_payment' && !perms.register_payments) {
      return NextResponse.json({ error: 'No tienes permiso para registrar pagos.' }, { status: 403 });
    }
    if (type === 'create_expense' && !perms.view_revenue && !perms.full_control) {
      return NextResponse.json(
        { error: 'No tienes permiso para registrar gastos de la academia.' },
        { status: 403 }
      );
    }
    if (type === 'record_attendance' && !perms.manage_attendance) {
      return NextResponse.json({ error: 'No tienes permiso para registrar asistencias.' }, { status: 403 });
    }
    if (
      ['create_player', 'update_player', 'record_evaluation', 'create_schedule', 'create_routine'].includes(type) &&
      !perms.manage_sports
    ) {
      return NextResponse.json(
        { error: 'No tienes permiso para gestionar funcionalidades futbolísticas.' },
        { status: 403 }
      );
    }

    // 1. REGISTRAR PAGO
    if (type === 'register_payment') {
      const p = body.payload as AiRegisterPaymentPayload;
      if (!p.playerId) return NextResponse.json({ error: 'Falta playerId' }, { status: 400 });

      // Verificar que el jugador pertenezca a esta academia
      const { data: player } = await supabase
        .from('players')
        .select('id, full_name')
        .eq('id', p.playerId)
        .eq('academy_id', academy.id)
        .maybeSingle();

      if (!player) {
        return NextResponse.json({ error: 'Jugador no encontrado en tu academia' }, { status: 404 });
      }

      let chargeId = p.chargeId || null;
      let chargeAmount = Number(p.amount) || Number(academy.default_weekly_fee) || 50;
      let chargeConcept: string = 'weekly_pack';

      if (chargeId) {
        const { data: ch } = await supabase
          .from('payment_charges')
          .select('id, amount, concept')
          .eq('id', chargeId)
          .eq('academy_id', academy.id)
          .maybeSingle();
        if (ch) {
          chargeAmount = Number(ch.amount);
          chargeConcept = ch.concept;
        } else {
          chargeId = null;
        }
      } else {
        // Buscar cobro pendiente más antiguo del alumno
        const { data: oldest } = await supabase
          .from('payment_charges')
          .select('id, amount, concept')
          .eq('player_id', player.id)
          .eq('academy_id', academy.id)
          .in('status', ['pending', 'partial'])
          .order('due_date', { ascending: true })
          .limit(1)
          .maybeSingle();
        if (oldest) {
          chargeId = oldest.id;
          chargeAmount = Number(oldest.amount);
          chargeConcept = oldest.concept;
        }
      }

      const paidAmount = Number(p.amount) > 0 ? Number(p.amount) : chargeAmount;
      const method = ['yape', 'plin', 'cash', 'transfer'].includes(p.method) ? p.method : 'yape';

      const { data: gLink } = await supabase
        .from('guardian_players')
        .select('guardian_id')
        .eq('player_id', player.id)
        .limit(1)
        .maybeSingle();

      const { error: payErr } = await supabase.from('payments').insert({
        academy_id: academy.id,
        charge_id: chargeId,
        player_id: player.id,
        guardian_id: gLink?.guardian_id || null,
        amount: paidAmount,
        method,
        notes: p.notes?.trim() || 'Registrado con Asistente IA',
      });
      if (payErr) return NextResponse.json({ error: payErr.message }, { status: 500 });

      if (chargeId) {
        const nextStatus = paidAmount >= chargeAmount ? 'paid' : 'partial';
        await supabase
          .from('payment_charges')
          .update({ status: nextStatus })
          .eq('id', chargeId)
          .eq('academy_id', academy.id);
      }

      if (chargeConcept === 'uniform') {
        await supabase
          .from('players')
          .update({ uniform_status: 'paid' })
          .eq('id', player.id)
          .eq('academy_id', academy.id);
      }

      invalidateAcademySnapshot(academy.id);
      return NextResponse.json({
        ok: true,
        message: `Pago de S/ ${paidAmount} (${formatPaymentMethodLabel(method)}) registrado para ${player.full_name}.`,
      });
    }

    // 1B. REGISTRAR GASTO / SALIDA DE CAJA
    if (type === 'create_expense') {
      const p = body.payload as AiCreateExpensePayload;
      const title = capitalizeFirst(p.title);
      const amount = Number(p.amount);
      if (!title || !Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json(
          { error: 'Falta la descripción o un monto válido para el gasto.' },
          { status: 400 }
        );
      }

      const validCategories = [
        'cancha',
        'material',
        'profesores',
        'uniformes',
        'marketing',
        'transporte',
        'servicios',
        'otro',
      ];
      const category = validCategories.includes(p.category) ? p.category : 'otro';
      const method = ['yape', 'plin', 'cash', 'transfer'].includes(p.method) ? p.method : 'yape';
      const expenseDate =
        p.expenseDate && /^\d{4}-\d{2}-\d{2}$/.test(p.expenseDate) ? p.expenseDate : todayISO;

      const { error: exErr } = await supabase.from('expenses').insert({
        academy_id: academy.id,
        title,
        category,
        amount,
        method,
        expense_date: expenseDate,
        notes: capitalizeFirst(p.notes) || 'Registrado con Asistente IA',
        created_by: ctx.account.id,
      });

      if (exErr) {
        return NextResponse.json(
          {
            error:
              exErr.code === '42P01'
                ? 'Falta ejecutar la migración 008_expenses_finance.sql en Supabase Studio.'
                : exErr.message,
          },
          { status: 500 }
        );
      }

      invalidateAcademySnapshot(academy.id);
      return NextResponse.json({
        ok: true,
        message: `Gasto "${title}" de S/ ${amount} (${formatPaymentMethodLabel(method)}) registrado en caja.`,
      });
    }

    // 2. CREAR ALUMNO
    if (type === 'create_player') {
      const p = body.payload as AiCreatePlayerPayload;
      const fullName = formatPersonName(p.fullName);
      if (!fullName) return NextResponse.json({ error: 'Falta el nombre del alumno' }, { status: 400 });

      const birthDate =
        p.birthDate?.trim() || (p.age && Number(p.age) > 3 ? estimateBirthDateFromAge(Number(p.age)) : null);
      const ageNum = p.age ? Number(p.age) : null;
      const category =
        p.category ||
        (ageNum !== null ? (ageNum < 12 ? 'nino' : ageNum < 18 ? 'adolescente' : 'adulto') : 'adolescente');
      const position = formatPositionLabel(p.position);
      const dominantFoot = p.dominantFoot || 'por_definir';
      const modality = p.modality || 'group';
      const billingCycle: 'weekly' | 'biweekly' | 'monthly' = ['weekly', 'biweekly', 'monthly'].includes(
        p.billingCycle || ''
      )
        ? (p.billingCycle as 'weekly' | 'biweekly' | 'monthly')
        : 'weekly';
      const defaultAmt =
        billingCycle === 'monthly'
          ? Number(academy.default_monthly_fee || 180)
          : billingCycle === 'biweekly'
            ? Number(academy.default_weekly_fee || 50) * 2
            : Number(academy.default_weekly_fee || 50);
      const weeklyAmount = Number(p.weeklyAmount) || defaultAmt;
      const paymentDay =
        p.paymentDayOfWeek && p.paymentDayOfWeek >= 1 && p.paymentDayOfWeek <= 7
          ? p.paymentDayOfWeek
          : getIsoDayOfWeek(todayISO);
      const paymentDayOfMonth =
        p.paymentDayOfMonth && p.paymentDayOfMonth >= 1 && p.paymentDayOfMonth <= 28
          ? p.paymentDayOfMonth
          : 1;
      const generalGoal = capitalizeFirst(p.generalGoal) || null;

      // Tutor / Familia
      const phone = String(p.guardianPhone || '').trim();
      const digits = phone.replace(/\D/g, '');
      const guardianName = formatPersonName(p.guardianName) || `Familia ${fullName}`;
      let guardianId: string | null = null;

      if (digits.length >= 7) {
        const last9 = digits.slice(-9);
        const { data: existingGs } = await supabase
          .from('guardians')
          .select('id, whatsapp_phone')
          .eq('academy_id', academy.id);
        const found = (existingGs || []).find(
          (g) => g.whatsapp_phone.replace(/\D/g, '').slice(-9) === last9
        );
        if (found) guardianId = found.id;
      }

      if (!guardianId) {
        const autoPin =
          digits.length >= 4
            ? digits.slice(-4)
            : String(Math.floor(1000 + Math.random() * 9000));
        const { data: newG, error: gErr } = await supabase
          .from('guardians')
          .insert({
            academy_id: academy.id,
            full_name: guardianName,
            whatsapp_phone: phone || 'Por registrar',
            portal_pin: autoPin,
          })
          .select('id')
          .single();
        if (gErr || !newG) {
          return NextResponse.json({ error: gErr?.message || 'Error creando tutor' }, { status: 500 });
        }
        guardianId = newG.id;
      }

      const baseNewPlayer = {
        academy_id: academy.id,
        full_name: fullName,
        birth_date: birthDate,
        category,
        position,
        dominant_foot: dominantFoot,
        height_cm: p.heightCm ? Number(p.heightCm) : null,
        weight_kg: p.weightKg ? Number(p.weightKg) : null,
        uniform_size: p.uniformSize?.trim() || null,
        uniform_status: p.requestUniform ? 'pending' : 'none',
      };

      let { data: newPlayer, error: pErr } = await supabase
        .from('players')
        .insert({ ...baseNewPlayer, general_goal: generalGoal })
        .select('id, full_name')
        .single();

      if (pErr && (pErr.code === '42703' || pErr.message?.includes('general_goal'))) {
        const retry = await supabase
          .from('players')
          .insert(baseNewPlayer)
          .select('id, full_name')
          .single();
        newPlayer = retry.data;
        pErr = retry.error;
      }

      if (pErr && dominantFoot === 'por_definir' && pErr.code === '23514') {
        const retry = await supabase
          .from('players')
          .insert({
            academy_id: academy.id,
            full_name: fullName,
            birth_date: birthDate,
            category,
            position,
            dominant_foot: 'derecho',
            uniform_size: p.uniformSize?.trim() || null,
            uniform_status: p.requestUniform ? 'pending' : 'none',
          })
          .select('id, full_name')
          .single();
        newPlayer = retry.data;
        pErr = retry.error;
      }

      if (pErr || !newPlayer) {
        return NextResponse.json({ error: pErr?.message || 'Error creando alumno' }, { status: 500 });
      }

      await supabase.from('guardian_players').insert({
        guardian_id: guardianId,
        player_id: newPlayer.id,
        relationship: 'Padre/Madre',
      });

      const baseAiEnr = {
        academy_id: academy.id,
        player_id: newPlayer.id,
        modality,
        billing_cycle: billingCycle,
        amount: weeklyAmount,
        payment_day_of_week: paymentDay,
        start_date: todayISO,
        status: 'active',
      };

      let { data: newEnr, error: enrErr } = await supabase
        .from('enrollments')
        .insert({ ...baseAiEnr, payment_day_of_month: paymentDayOfMonth })
        .select('id')
        .single();

      if (enrErr && (enrErr.code === '42703' || enrErr.message?.includes('payment_day_of_month'))) {
        const retry = await supabase.from('enrollments').insert(baseAiEnr).select('id').single();
        newEnr = retry.data;
      }

      if (newEnr) {
        const win = getCurrentBillingWindow({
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
            period_label: win.periodLabel,
            period_start: win.periodStart,
            period_end: win.periodEnd,
            due_date: win.dueDate,
            amount: weeklyAmount,
            status: 'pending',
          },
          { onConflict: 'enrollment_id,period_start', ignoreDuplicates: true }
        );
      }

      invalidateWeeklyChargesCache(academy.id);
      invalidateAcademySnapshot(academy.id);
      const cycleLabel =
        billingCycle === 'monthly'
          ? 'mensual'
          : billingCycle === 'biweekly'
            ? 'quincenal'
            : 'semanal';
      return NextResponse.json({
        ok: true,
        message: `Alumno ${newPlayer.full_name} registrado con plan ${cycleLabel} de S/ ${weeklyAmount}.`,
      });
    }

    // 2B. EDITAR FICHA / PLAN DE UN ALUMNO EXISTENTE
    if (type === 'update_player') {
      const p = body.payload as AiUpdatePlayerPayload;
      if (!p.playerId) return NextResponse.json({ error: 'Falta playerId' }, { status: 400 });

      const { data: existingPlayer } = await supabase
        .from('players')
        .select('id, full_name')
        .eq('id', p.playerId)
        .eq('academy_id', academy.id)
        .maybeSingle();

      if (!existingPlayer) {
        return NextResponse.json({ error: 'Jugador no encontrado en tu academia' }, { status: 404 });
      }

      const playerUpdates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (p.fullName) playerUpdates.full_name = formatPersonName(p.fullName);
      if (p.category && ['nino', 'adolescente', 'adulto'].includes(p.category)) {
        playerUpdates.category = p.category;
      }
      if (p.position) playerUpdates.position = formatPositionLabel(p.position);
      if (
        p.dominantFoot &&
        ['derecho', 'izquierdo', 'ambidiestro', 'por_definir'].includes(p.dominantFoot)
      ) {
        playerUpdates.dominant_foot = p.dominantFoot;
      }
      if (p.heightCm !== undefined && p.heightCm !== null && Number(p.heightCm) > 0) {
        const rawH = Number(p.heightCm);
        playerUpdates.height_cm = rawH < 3 ? Math.round(rawH * 100) : rawH;
      }
      if (p.weightKg !== undefined && p.weightKg !== null && Number(p.weightKg) > 0) {
        playerUpdates.weight_kg = Number(p.weightKg);
      }
      if (p.generalGoal !== undefined) {
        playerUpdates.general_goal = capitalizeFirst(p.generalGoal) || null;
      }
      if (p.uniformSize !== undefined) {
        playerUpdates.uniform_size = formatUniformSize(p.uniformSize);
      }
      if (
        p.uniformStatus &&
        ['none', 'pending', 'paid', 'delivered'].includes(p.uniformStatus)
      ) {
        playerUpdates.uniform_status = p.uniformStatus;
      }

      if (Object.keys(playerUpdates).length > 1) {
        let { error: pErr } = await supabase
          .from('players')
          .update(playerUpdates)
          .eq('id', existingPlayer.id)
          .eq('academy_id', academy.id);

        if (pErr && playerUpdates.dominant_foot === 'por_definir' && pErr.code === '23514') {
          playerUpdates.dominant_foot = 'derecho';
          const retry = await supabase
            .from('players')
            .update(playerUpdates)
            .eq('id', existingPlayer.id)
            .eq('academy_id', academy.id);
          pErr = retry.error;
        }
        if (pErr) return NextResponse.json({ error: pErr.message }, { status: 500 });
      }

      const enrUpdates: Record<string, unknown> = {};
      if (p.modality && ['group', 'private', 'both'].includes(p.modality)) {
        enrUpdates.modality = p.modality;
      }
      if (p.billingCycle && ['weekly', 'biweekly', 'monthly'].includes(p.billingCycle) && perms.view_fees) {
        enrUpdates.billing_cycle = p.billingCycle;
      }
      if (p.weeklyAmount !== undefined && Number(p.weeklyAmount) >= 0 && perms.view_fees) {
        enrUpdates.amount = Number(p.weeklyAmount);
      }
      if (
        p.paymentDayOfWeek !== undefined &&
        Number(p.paymentDayOfWeek) >= 1 &&
        Number(p.paymentDayOfWeek) <= 7
      ) {
        enrUpdates.payment_day_of_week = Number(p.paymentDayOfWeek);
      }
      if (
        p.paymentDayOfMonth !== undefined &&
        Number(p.paymentDayOfMonth) >= 1 &&
        Number(p.paymentDayOfMonth) <= 28
      ) {
        enrUpdates.payment_day_of_month = Number(p.paymentDayOfMonth);
      }

      if (Object.keys(enrUpdates).length > 0) {
        const { data: activeEnr } = await supabase
          .from('enrollments')
          .select('id')
          .eq('player_id', existingPlayer.id)
          .eq('academy_id', academy.id)
          .eq('status', 'active')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (activeEnr) {
          const { error: eErr } = await supabase
            .from('enrollments')
            .update({ ...enrUpdates, updated_at: new Date().toISOString() })
            .eq('id', activeEnr.id)
            .eq('academy_id', academy.id);
          if (eErr) return NextResponse.json({ error: eErr.message }, { status: 500 });
          invalidateWeeklyChargesCache(academy.id);
        }
      }

      invalidateAcademySnapshot(academy.id);
      return NextResponse.json({
        ok: true,
        message: `Ficha de ${p.fullName || existingPlayer.full_name} actualizada correctamente.`,
      });
    }

    // 3. REGISTRAR EVALUACIÓN / STATS
    if (type === 'record_evaluation') {
      const p = body.payload as AiRecordEvaluationPayload;
      const { data: player } = await supabase
        .from('players')
        .select('id, full_name')
        .eq('id', p.playerId)
        .eq('academy_id', academy.id)
        .maybeSingle();

      if (!player) {
        return NextResponse.json({ error: 'Jugador no encontrado' }, { status: 404 });
      }

      const evalPayload = {
        academy_id: academy.id,
        player_id: player.id,
        evaluated_at: todayISO,
        technique: clampScore(p.technique),
        physical: clampScore(p.physical),
        tactics: clampScore(p.tactics),
        attitude: clampScore(p.attitude),
        coach_note: p.coachNote?.trim() || null,
        video_url: p.videoUrl?.trim() || null,
        video_title: p.videoTitle?.trim() || null,
      };

      let { error: evErr } = await supabase.from('evaluations').insert(evalPayload);
      if (evErr && evErr.code === '22P02') {
        const retry = await supabase.from('evaluations').insert({
          ...evalPayload,
          technique: Math.round(evalPayload.technique),
          physical: Math.round(evalPayload.physical),
          tactics: Math.round(evalPayload.tactics),
          attitude: Math.round(evalPayload.attitude),
        });
        evErr = retry.error;
      }

      if (evErr) return NextResponse.json({ error: evErr.message }, { status: 500 });
      invalidateAcademySnapshot(academy.id);
      return NextResponse.json({
        ok: true,
        message: `Evaluación guardada para ${player.full_name} (Téc ${evalPayload.technique} · Fís ${evalPayload.physical} · Tác ${evalPayload.tactics} · Act ${evalPayload.attitude}).`,
      });
    }

    // 4. TOMAR ASISTENCIA
    if (type === 'record_attendance') {
      const p = body.payload as AiRecordAttendancePayload;
      const sessionDate = p.sessionDate || todayISO;
      const entries = Array.isArray(p.entries) ? p.entries : [];
      if (entries.length === 0) {
        return NextResponse.json({ error: 'Sin alumnos en la lista de asistencia' }, { status: 400 });
      }

      let sessionId: string | null = null;
      if (p.scheduleId) {
        const { data: existing } = await supabase
          .from('sessions')
          .select('id')
          .eq('academy_id', academy.id)
          .eq('schedule_id', p.scheduleId)
          .eq('session_date', sessionDate)
          .maybeSingle();
        if (existing) sessionId = existing.id;
      }

      if (!sessionId) {
        const focusTags = Array.isArray(p.focusTags)
          ? p.focusTags.map((t) => capitalizeFirst(t)).filter(Boolean).slice(0, 8)
          : [];
        const routineId = p.routineId?.trim() || null;
        const routineTag =
          capitalizeFirst(p.routineTag) ||
          (focusTags.length > 0 ? focusTags.join(' · ') : null);

        const baseSession = {
          academy_id: academy.id,
          schedule_id: p.scheduleId || null,
          session_date: sessionDate,
          title: capitalizeFirst(p.title) || 'Entrenamiento',
          modality: p.modality || 'group',
          routine_tag: routineTag,
        };

        let { data: created, error: sErr } = await supabase
          .from('sessions')
          .insert({
            ...baseSession,
            routine_id: routineId,
            focus_tags: focusTags,
          })
          .select('id')
          .single();

        if (sErr && (sErr.code === '42703' || sErr.message?.includes('focus_tags') || sErr.message?.includes('routine_id'))) {
          const retry = await supabase.from('sessions').insert(baseSession).select('id').single();
          created = retry.data;
          sErr = retry.error;
        }

        if (sErr || !created) {
          return NextResponse.json({ error: sErr?.message || 'Error creando sesión' }, { status: 500 });
        }
        sessionId = created.id;

        if (routineId) {
          const { data: rRow } = await supabase
            .from('routines')
            .select('applied_count')
            .eq('id', routineId)
            .eq('academy_id', academy.id)
            .maybeSingle();
          if (rRow) {
            await supabase
              .from('routines')
              .update({ applied_count: (Number(rRow.applied_count) || 0) + 1 })
              .eq('id', routineId)
              .eq('academy_id', academy.id);
          }
        }
      }

      const rows = entries.map((e) => ({
        academy_id: academy.id,
        session_id: sessionId!,
        player_id: e.playerId,
        status: ['present', 'absent', 'excused'].includes(e.status) ? e.status : 'present',
        note: e.note?.trim() || null,
      }));

      const { error: attErr } = await supabase
        .from('attendance')
        .upsert(rows, { onConflict: 'session_id,player_id' });
      if (attErr) return NextResponse.json({ error: attErr.message }, { status: 500 });

      invalidateAcademySnapshot(academy.id);
      const presentCount = rows.filter((r) => r.status === 'present').length;
      return NextResponse.json({
        ok: true,
        message: `Asistencia guardada: ${presentCount}/${rows.length} presentes.`,
      });
    }

    // 5. CREAR HORARIO
    if (type === 'create_schedule') {
      const p = body.payload as AiCreateSchedulePayload;
      const title = capitalizeFirst(p.title);
      if (!title || !p.startTime || !p.endTime) {
        return NextResponse.json({ error: 'Faltan datos del horario' }, { status: 400 });
      }

      const { data: created, error: scErr } = await supabase
        .from('training_schedules')
        .insert({
          academy_id: academy.id,
          title,
          modality: p.modality === 'private' ? 'private' : 'group',
          day_of_week: Math.min(7, Math.max(1, Number(p.dayOfWeek) || 1)),
          start_time: p.startTime,
          end_time: p.endTime,
          location: capitalizeFirst(p.location) || null,
        })
        .select('id')
        .single();

      if (scErr || !created) {
        return NextResponse.json({ error: scErr?.message || 'Error creando horario' }, { status: 500 });
      }

      if (Array.isArray(p.playerIds) && p.playerIds.length > 0) {
        await supabase.from('schedule_players').insert(
          p.playerIds.map((pid) => ({ schedule_id: created.id, player_id: pid }))
        );
      }

      invalidateAcademySnapshot(academy.id);
      return NextResponse.json({
        ok: true,
        message: `Horario "${title}" agregado al calendario.`,
      });
    }

    // 6. GUARDAR RUTINA / ESTRATEGIA (Semilla Etapa 2)
    if (type === 'create_routine') {
      const p = body.payload as AiCreateRoutinePayload;
      const title = capitalizeFirst(p.title);
      const description = capitalizeFirst(p.description);
      if (!title || !description) {
        return NextResponse.json(
          { error: 'Falta título o descripción de la rutina.' },
          { status: 400 }
        );
      }

      const validCat = [
        'tecnica',
        'fisico',
        'tactica',
        'arquero',
        'partido',
        'calentamiento',
        'otro',
      ].includes(p.category)
        ? p.category
        : 'tecnica';

      const visibility = p.visibility === 'public' ? 'public' : 'private';

      const { error: rErr } = await supabase.from('routines').insert({
        academy_id: academy.id,
        title,
        category: validCat,
        age_group: capitalizeFirst(p.ageGroup) || 'General',
        duration_min: Math.max(1, Number(p.durationMin) || 20),
        description,
        video_url: p.videoUrl?.trim() || null,
        visibility,
        results_note: capitalizeFirst(p.resultsNote) || null,
      });

      if (rErr) {
        return NextResponse.json(
          {
            error:
              rErr.code === '42P01'
                ? 'Falta ejecutar la migración 005_routines_library.sql en Supabase Studio.'
                : rErr.message,
          },
          { status: 500 }
        );
      }

      invalidateAcademySnapshot(academy.id);
      return NextResponse.json({
        ok: true,
        message: `Rutina "${title}" guardada (${visibility === 'public' ? 'Pública' : 'Privada'}) en tu biblioteca.`,
      });
    }

    return NextResponse.json({ error: 'Tipo de acción no soportado' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error ejecutando acción IA' },
      { status: 500 }
    );
  }
}
