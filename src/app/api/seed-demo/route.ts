import { NextResponse } from 'next/server';
import { getCoachContextForApi, invalidateWeeklyChargesCache } from '@/lib/academy-server';
import { invalidateAcademySnapshot } from '@/lib/academy-snapshot';
import { addDaysISO, getCurrentWeekWindow, getIsoDayOfWeek, getTodayLimaISO } from '@/lib/dates';

export async function POST() {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    const supabase = ctx.supabase;
    const academy = ctx.academy;

    const { count } = await supabase
      .from('players')
      .select('id', { count: 'exact', head: true })
      .eq('academy_id', academy.id);

    if ((count || 0) > 0) {
      return NextResponse.json(
        { error: 'Ya tienes alumnos registrados. El demo solo se carga en una academia vacía.' },
        { status: 400 }
      );
    }

    const todayISO = getTodayLimaISO();
    const todayDow = getIsoDayOfWeek(todayISO);

    // 1. Crear familias (incluye mamá de gemelos y papá de 2 hermanos de distinta categoría)
    const { data: guardians, error: gErr } = await supabase
      .from('guardians')
      .insert([
        {
          academy_id: academy.id,
          full_name: 'Sra. Carla Rojas (Gemelos)',
          whatsapp_phone: '987654321',
          portal_pin: '4321',
        },
        {
          academy_id: academy.id,
          full_name: 'Sr. Jorge Quispe (Hermanos)',
          whatsapp_phone: '981223344',
          portal_pin: '3344',
        },
        {
          academy_id: academy.id,
          full_name: 'Sra. Patricia Flores',
          whatsapp_phone: '992114455',
          portal_pin: '4455',
        },
        {
          academy_id: academy.id,
          full_name: 'Sr. Luis Paredes',
          whatsapp_phone: '976558899',
          portal_pin: '8899',
        },
      ])
      .select('*');

    if (gErr || !guardians) throw gErr;

    // 2. Crear 6 jugadores realistas (gemelos, hermanos en distinta cat, arquero, 1-a-1)
    const { data: players, error: pErr } = await supabase
      .from('players')
      .insert([
        {
          academy_id: academy.id,
          full_name: 'Mateo Rojas',
          birth_date: '2015-04-12',
          category: 'nino',
          position: 'Mediocampista',
          dominant_foot: 'derecho',
          uniform_size: '10',
          uniform_status: 'paid',
        },
        {
          academy_id: academy.id,
          full_name: 'Lucas Rojas',
          birth_date: '2015-04-12',
          category: 'nino',
          position: 'Delantero',
          dominant_foot: 'izquierdo',
          uniform_size: '10',
          uniform_status: 'paid',
        },
        {
          academy_id: academy.id,
          full_name: 'Sebastián Quispe',
          birth_date: '2016-09-20',
          category: 'nino',
          position: 'General',
          dominant_foot: 'derecho',
          uniform_size: '8',
          uniform_status: 'pending',
        },
        {
          academy_id: academy.id,
          full_name: 'Diego Quispe',
          birth_date: '2011-02-10',
          category: 'adolescente',
          position: 'Extremo',
          dominant_foot: 'derecho',
          uniform_size: 'M',
          uniform_status: 'delivered',
        },
        {
          academy_id: academy.id,
          full_name: 'Thiago Flores',
          birth_date: '2010-07-05',
          category: 'adolescente',
          position: 'Arquero',
          dominant_foot: 'derecho',
          uniform_size: 'M',
          uniform_status: 'delivered',
        },
        {
          academy_id: academy.id,
          full_name: 'Joaquín Paredes',
          birth_date: '2010-11-18',
          category: 'adolescente',
          position: 'Delantero',
          dominant_foot: 'ambidiestro',
          uniform_size: 'L',
          uniform_status: 'none',
        },
      ])
      .select('*');

    if (pErr || !players) throw pErr;

    // 3. Vincular tutores con jugadores
    await supabase.from('guardian_players').insert([
      { guardian_id: guardians[0].id, player_id: players[0].id, relationship: 'Madre' },
      { guardian_id: guardians[0].id, player_id: players[1].id, relationship: 'Madre' },
      { guardian_id: guardians[1].id, player_id: players[2].id, relationship: 'Padre' },
      { guardian_id: guardians[1].id, player_id: players[3].id, relationship: 'Padre' },
      { guardian_id: guardians[2].id, player_id: players[4].id, relationship: 'Madre' },
      { guardian_id: guardians[3].id, player_id: players[5].id, relationship: 'Padre' },
    ]);

    // 4. Inscripciones semanales
    const { data: enrollments } = await supabase
      .from('enrollments')
      .insert([
        {
          academy_id: academy.id,
          player_id: players[0].id,
          modality: 'group',
          billing_cycle: 'weekly',
          amount: 50,
          payment_day_of_week: todayDow,
        },
        {
          academy_id: academy.id,
          player_id: players[1].id,
          modality: 'group',
          billing_cycle: 'weekly',
          amount: 50,
          payment_day_of_week: todayDow,
        },
        {
          academy_id: academy.id,
          player_id: players[2].id,
          modality: 'group',
          billing_cycle: 'weekly',
          amount: 50,
          payment_day_of_week: 1,
        },
        {
          academy_id: academy.id,
          player_id: players[3].id,
          modality: 'both',
          billing_cycle: 'weekly',
          amount: 90,
          payment_day_of_week: 1,
        },
        {
          academy_id: academy.id,
          player_id: players[4].id,
          modality: 'group',
          billing_cycle: 'weekly',
          amount: 50,
          payment_day_of_week: todayDow,
        },
        {
          academy_id: academy.id,
          player_id: players[5].id,
          modality: 'private',
          billing_cycle: 'weekly',
          amount: 80,
          payment_day_of_week: todayDow,
        },
      ])
      .select('*');

    // 5. Horarios (incluyendo hoy para que se vea en "Hoy")
    const { data: schedules } = await supabase
      .from('training_schedules')
      .insert([
        {
          academy_id: academy.id,
          title: 'Grupo Niños (Formativo)',
          modality: 'group',
          day_of_week: todayDow,
          start_time: '16:00',
          end_time: '17:15',
          location: 'Cancha Sintética #1',
        },
        {
          academy_id: academy.id,
          title: 'Grupo Adolescentes + Arquero',
          modality: 'group',
          day_of_week: todayDow,
          start_time: '17:30',
          end_time: '19:00',
          location: 'Cancha Sintética #1',
        },
        {
          academy_id: academy.id,
          title: 'Personalizado 1 a 1 — Joaquín',
          modality: 'private',
          day_of_week: todayDow,
          start_time: '19:15',
          end_time: '20:15',
          location: 'Cancha Sintética #2',
        },
      ])
      .select('*');

    if (schedules) {
      await supabase.from('schedule_players').insert([
        { schedule_id: schedules[0].id, player_id: players[0].id },
        { schedule_id: schedules[0].id, player_id: players[1].id },
        { schedule_id: schedules[0].id, player_id: players[2].id },
        { schedule_id: schedules[1].id, player_id: players[3].id },
        { schedule_id: schedules[1].id, player_id: players[4].id },
        { schedule_id: schedules[1].id, player_id: players[5].id },
        { schedule_id: schedules[2].id, player_id: players[5].id },
      ]);
    }

    // 6. Cobros: algunos atrasados de hace 3 días, otros vencen hoy, otros pagados
    const weekWin = getCurrentWeekWindow(todayDow, todayISO);
    const overdueDate = addDaysISO(todayISO, -3);

    if (enrollments) {
      await supabase.from('payment_charges').insert([
        {
          academy_id: academy.id,
          player_id: players[0].id,
          enrollment_id: enrollments[0].id,
          concept: 'weekly_pack',
          period_label: weekWin.periodLabel,
          period_start: weekWin.periodStart,
          period_end: weekWin.periodEnd,
          due_date: todayISO,
          amount: 50,
          status: 'pending',
        },
        {
          academy_id: academy.id,
          player_id: players[1].id,
          enrollment_id: enrollments[1].id,
          concept: 'weekly_pack',
          period_label: weekWin.periodLabel,
          period_start: weekWin.periodStart,
          period_end: weekWin.periodEnd,
          due_date: todayISO,
          amount: 50,
          status: 'pending',
        },
        {
          academy_id: academy.id,
          player_id: players[2].id,
          enrollment_id: enrollments[2].id,
          concept: 'weekly_pack',
          period_label: 'Semana anterior (pendiente)',
          period_start: addDaysISO(weekWin.periodStart, -7),
          period_end: addDaysISO(weekWin.periodEnd, -7),
          due_date: overdueDate,
          amount: 50,
          status: 'pending',
        },
        {
          academy_id: academy.id,
          player_id: players[2].id,
          enrollment_id: enrollments[2].id,
          concept: 'uniform',
          period_label: 'Uniforme Talla 8',
          due_date: overdueDate,
          amount: 80,
          status: 'pending',
        },
        {
          academy_id: academy.id,
          player_id: players[4].id,
          enrollment_id: enrollments[4].id,
          concept: 'weekly_pack',
          period_label: weekWin.periodLabel,
          period_start: weekWin.periodStart,
          period_end: weekWin.periodEnd,
          due_date: todayISO,
          amount: 50,
          status: 'paid',
        },
      ]);

      await supabase.from('payments').insert({
        academy_id: academy.id,
        player_id: players[4].id,
        guardian_id: guardians[2].id,
        amount: 50,
        method: 'yape',
        notes: 'Yape recibido puntual',
      });
    }

    // 7. Evaluaciones de 2 quincenas (para ver evolución en radar del Portal de Padres)
    await supabase.from('evaluations').insert([
      {
        academy_id: academy.id,
        player_id: players[0].id,
        evaluated_at: addDaysISO(todayISO, -18),
        technique: 6,
        physical: 6,
        tactics: 5,
        attitude: 8,
        coach_note: 'Buen control básico. Empezaremos a trabajar perfil orientado.',
      },
      {
        academy_id: academy.id,
        player_id: players[0].id,
        evaluated_at: addDaysISO(todayISO, -4),
        technique: 8,
        physical: 7,
        tactics: 7,
        attitude: 9,
        coach_note: 'Excelente salto en control orientado y lectura de pases. Siguiente meta: pierna izquierda.',
        video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        video_title: 'Circuito de control y pase — Quincena 2',
      },
      {
        academy_id: academy.id,
        player_id: players[1].id,
        evaluated_at: addDaysISO(todayISO, -4),
        technique: 7,
        physical: 8,
        tactics: 6,
        attitude: 9,
        coach_note: 'Muy explosivo en el 1 contra 1. Seguir afinando definición al segundo palo.',
      },
      {
        academy_id: academy.id,
        player_id: players[3].id,
        evaluated_at: addDaysISO(todayISO, -20),
        technique: 7,
        physical: 7,
        tactics: 7,
        attitude: 8,
        coach_note: 'Gran proyección para pruebas en club este año. Trabajar resistencia de alta intensidad.',
      },
    ]);

    invalidateWeeklyChargesCache(academy.id);
    invalidateAcademySnapshot(academy.id);

    return NextResponse.json({
      message: '¡Listo! Se cargaron 6 alumnos (incluyendo gemelos y hermanos), horarios de hoy, cobros y evaluaciones.',
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error creando datos de prueba' },
      { status: 500 }
    );
  }
}
