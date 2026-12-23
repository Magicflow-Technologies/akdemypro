import { NextResponse } from 'next/server';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { invalidateWeeklyChargesCache } from '@/lib/academy-server';
import { invalidateAcademySnapshot } from '@/lib/academy-snapshot';
import {
  calculateAge,
  getCurrentWeekWindow,
  getIsoDayOfWeek,
  getTodayLimaISO,
} from '@/lib/dates';
import { capitalizeFirst, formatPersonName, formatPositionLabel, formatUniformSize } from '@/lib/format';

interface IncomingPlayerItem {
  fullName: string;
  birthDate?: string;
  category?: 'nino' | 'adolescente' | 'adulto';
  position?: string;
  dominantFoot?: 'derecho' | 'izquierdo' | 'ambidiestro' | 'por_definir' | '';
  heightCm?: number | string | null;
  weightKg?: number | string | null;
  generalGoal?: string | null;
  modality?: 'group' | 'private' | 'both';
  uniformSize?: string;
  requestUniform?: boolean;
}

function inferCategoryFromAge(birthDate?: string): 'nino' | 'adolescente' | 'adulto' {
  const age = calculateAge(birthDate);
  if (age === null) return 'adolescente';
  if (age < 12) return 'nino';
  if (age < 18) return 'adolescente';
  return 'adulto';
}

export async function POST(
  request: Request,
  context: { params: Promise<{ academyId: string }> }
) {
  try {
    const { academyId } = await context.params;
    const body = (await request.json()) as {
      isSelfPlayer?: boolean;
      guardianName?: string;
      whatsappPhone?: string;
      players?: IncomingPlayerItem[];
    };

    const whatsappPhone = String(body.whatsappPhone || '').trim();
    const digits = whatsappPhone.replace(/\D/g, '');
    const playersInput = Array.isArray(body.players) ? body.players : [];

    if (digits.length < 7) {
      return NextResponse.json(
        { error: 'Ingresa un número de WhatsApp válido (mínimo 9 dígitos).' },
        { status: 400 }
      );
    }

    const validPlayers = playersInput.filter((p) => String(p.fullName || '').trim().length >= 2);
    if (validPlayers.length === 0) {
      return NextResponse.json(
        { error: 'Ingresa el nombre completo de al menos un jugador.' },
        { status: 400 }
      );
    }

    const guardianName = body.isSelfPlayer
      ? formatPersonName(validPlayers[0].fullName)
      : formatPersonName(body.guardianName);

    if (!guardianName) {
      return NextResponse.json(
        { error: 'Ingresa el nombre del padre, madre o tutor.' },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();

    // 1. Verificar que la academia exista
    const { data: academy, error: acErr } = await admin
      .from('academies')
      .select('id, name, coach_name, whatsapp_phone, default_weekly_fee, default_uniform_fee')
      .eq('id', academyId)
      .maybeSingle();

    if (acErr || !academy) {
      return NextResponse.json(
        { error: 'Enlace de inscripción no válido o academia no encontrada.' },
        { status: 404 }
      );
    }

    // 2. Reutilizar familia si ya existe con ese mismo WhatsApp (ideal para hermanos/gemelos)
    const last9 = digits.slice(-9);
    const { data: existingGuardians } = await admin
      .from('guardians')
      .select('id, full_name, whatsapp_phone, portal_token, portal_pin')
      .eq('academy_id', academy.id);

    let guardian = (existingGuardians || []).find(
      (g) => g.whatsapp_phone.replace(/\D/g, '').slice(-9) === last9
    );

    if (!guardian) {
      const autoPin = digits.slice(-4).padStart(4, '0');
      const { data: newG, error: gErr } = await admin
        .from('guardians')
        .insert({
          academy_id: academy.id,
          full_name: guardianName,
          whatsapp_phone: whatsappPhone,
          portal_pin: autoPin,
        })
        .select('id, full_name, whatsapp_phone, portal_token, portal_pin')
        .single();

      if (gErr || !newG) {
        return NextResponse.json(
          { error: gErr?.message || 'No se pudo registrar la familia.' },
          { status: 500 }
        );
      }
      guardian = newG;
    }

    const todayISO = getTodayLimaISO();
    const todayDow = getIsoDayOfWeek(todayISO);
    const createdNames: string[] = [];

    // 3. Dar de alta cada jugador enviado en el formulario
    for (const item of validPlayers) {
      const fullName = formatPersonName(item.fullName);
      const birthDate = item.birthDate?.trim() || null;
      const category = item.category || inferCategoryFromAge(birthDate || undefined);
      const position = formatPositionLabel(item.position);
      const requestedFoot = item.dominantFoot || 'por_definir';
      const heightCm =
        item.heightCm !== undefined && item.heightCm !== null && String(item.heightCm).trim() !== ''
          ? Number(item.heightCm)
          : null;
      const weightKg =
        item.weightKg !== undefined && item.weightKg !== null && String(item.weightKg).trim() !== ''
          ? Number(item.weightKg)
          : null;
      const generalGoal = capitalizeFirst(item.generalGoal) || null;
      const uniformSize = formatUniformSize(item.uniformSize);
      const requestUniform = Boolean(item.requestUniform);
      const modality = item.modality || 'group';

      const basePlayerRow = {
        academy_id: academy.id,
        full_name: fullName,
        birth_date: birthDate,
        category,
        position,
        dominant_foot: requestedFoot,
        height_cm: heightCm && !Number.isNaN(heightCm) ? heightCm : null,
        weight_kg: weightKg && !Number.isNaN(weightKg) ? weightKg : null,
        uniform_size: uniformSize,
        uniform_status: requestUniform ? 'pending' : 'none',
      };

      let { data: newPlayer, error: pErr } = await admin
        .from('players')
        .insert({ ...basePlayerRow, general_goal: generalGoal })
        .select('id, full_name')
        .single();

      if (pErr && (pErr.code === '42703' || pErr.message?.includes('general_goal'))) {
        const retry = await admin
          .from('players')
          .insert(basePlayerRow)
          .select('id, full_name')
          .single();
        newPlayer = retry.data;
        pErr = retry.error;
      }

      // Fallback amable si todavía no se ejecutó 003_optional_player_fields.sql en BD
      if (pErr && requestedFoot === 'por_definir' && pErr.code === '23514') {
        const retry = await admin
          .from('players')
          .insert({
            academy_id: academy.id,
            full_name: fullName,
            birth_date: birthDate,
            category,
            position,
            dominant_foot: 'derecho',
            uniform_size: uniformSize,
            uniform_status: requestUniform ? 'pending' : 'none',
          })
          .select('id, full_name')
          .single();
        newPlayer = retry.data;
        pErr = retry.error;
      }

      if (pErr || !newPlayer) {
        return NextResponse.json(
          { error: pErr?.message || `No se pudo registrar a ${fullName}` },
          { status: 500 }
        );
      }

      createdNames.push(newPlayer.full_name);

      await admin.from('guardian_players').insert({
        guardian_id: guardian.id,
        player_id: newPlayer.id,
        relationship: body.isSelfPlayer ? 'Jugador autónomo' : 'Padre/Madre',
      });

      const weeklyFee = Number(academy.default_weekly_fee || 50);
      const { data: newEnr } = await admin
        .from('enrollments')
        .insert({
          academy_id: academy.id,
          player_id: newPlayer.id,
          modality,
          billing_cycle: 'weekly',
          amount: weeklyFee,
          payment_day_of_week: todayDow,
          start_date: todayISO,
          status: 'active',
        })
        .select('id')
        .single();

      if (newEnr) {
        const weekWin = getCurrentWeekWindow(todayDow, todayISO);
        await admin.from('payment_charges').upsert(
          {
            academy_id: academy.id,
            player_id: newPlayer.id,
            enrollment_id: newEnr.id,
            concept: 'weekly_pack',
            period_label: weekWin.periodLabel,
            period_start: weekWin.periodStart,
            period_end: weekWin.periodEnd,
            due_date: weekWin.dueDate,
            amount: weeklyFee,
            status: 'pending',
          },
          { onConflict: 'enrollment_id,period_start', ignoreDuplicates: true }
        );

        if (requestUniform) {
          await admin.from('payment_charges').insert({
            academy_id: academy.id,
            player_id: newPlayer.id,
            enrollment_id: newEnr.id,
            concept: 'uniform',
            period_label: uniformSize ? `Uniforme Talla ${uniformSize}` : 'Uniforme de Academia',
            due_date: todayISO,
            amount: Number(academy.default_uniform_fee || 80),
            status: 'pending',
          });
        }
      }
    }

    invalidateWeeklyChargesCache(academy.id);
    invalidateAcademySnapshot(academy.id);

    return NextResponse.json({
      ok: true,
      playerNames: createdNames,
      guardianName: guardian.full_name,
      portalToken: guardian.portal_token,
      portalPin: guardian.portal_pin,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error procesando inscripción' },
      { status: 500 }
    );
  }
}
