import { NextResponse } from 'next/server';
import { getCoachContextForApi } from '@/lib/academy-server';
import { invalidateAcademySnapshot } from '@/lib/academy-snapshot';
import { getTodayLimaISO } from '@/lib/dates';
import { capitalizeFirst } from '@/lib/format';
import type { ExpenseCategory, PaymentMethod } from '@/types/database';

const VALID_CATEGORIES: ExpenseCategory[] = [
  'cancha',
  'material',
  'profesores',
  'uniformes',
  'marketing',
  'transporte',
  'servicios',
  'otro',
];

const VALID_METHODS: PaymentMethod[] = ['yape', 'plin', 'cash', 'transfer'];

export async function GET() {
  const ctx = await getCoachContextForApi();
  if (!ctx || !ctx.academy) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }
  if (!ctx.permissions.view_revenue && !ctx.permissions.full_control) {
    return NextResponse.json(
      { error: 'No tienes permiso para ver los gastos y finanzas de la academia.' },
      { status: 403 }
    );
  }

  const { data, error } = await ctx.supabase
    .from('expenses')
    .select('*')
    .eq('academy_id', ctx.academy.id)
    .order('expense_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(150);

  if (error) {
    if (error.code === '42P01') {
      return NextResponse.json({
        expenses: [],
        migrationNeeded: true,
      });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ expenses: data || [] });
}

export async function POST(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }
    if (!ctx.permissions.view_revenue && !ctx.permissions.full_control) {
      return NextResponse.json(
        { error: 'No tienes permiso para registrar gastos de la academia.' },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      title?: string;
      category?: string;
      amount?: number;
      method?: string;
      expenseDate?: string;
      notes?: string;
    };

    const title = capitalizeFirst(body.title);
    const amount = Number(body.amount);
    if (!title) {
      return NextResponse.json({ error: 'Ingresa una descripción del gasto.' }, { status: 400 });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Ingresa un monto válido mayor a 0.' }, { status: 400 });
    }

    const category: ExpenseCategory = VALID_CATEGORIES.includes(body.category as ExpenseCategory)
      ? (body.category as ExpenseCategory)
      : 'otro';
    const method: PaymentMethod = VALID_METHODS.includes(body.method as PaymentMethod)
      ? (body.method as PaymentMethod)
      : 'yape';
    const expenseDate =
      body.expenseDate && /^\d{4}-\d{2}-\d{2}$/.test(body.expenseDate)
        ? body.expenseDate
        : getTodayLimaISO();

    const { data, error } = await ctx.supabase
      .from('expenses')
      .insert({
        academy_id: ctx.academy.id,
        title,
        category,
        amount,
        method,
        expense_date: expenseDate,
        notes: capitalizeFirst(body.notes) || null,
        created_by: ctx.account.id,
      })
      .select('*')
      .single();

    if (error) {
      return NextResponse.json(
        {
          error:
            error.code === '42P01'
              ? 'Falta ejecutar la migración 008_expenses_finance.sql en Supabase Studio.'
              : error.message,
        },
        { status: 500 }
      );
    }

    invalidateAcademySnapshot(ctx.academy.id);
    return NextResponse.json({ ok: true, expense: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error registrando gasto' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const ctx = await getCoachContextForApi();
  if (!ctx || !ctx.academy) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }
  if (!ctx.permissions.view_revenue && !ctx.permissions.full_control) {
    return NextResponse.json(
      { error: 'No tienes permiso para eliminar gastos.' },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Falta id del gasto' }, { status: 400 });
  }

  const { error } = await ctx.supabase
    .from('expenses')
    .delete()
    .eq('id', id)
    .eq('academy_id', ctx.academy.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  invalidateAcademySnapshot(ctx.academy.id);
  return NextResponse.json({ ok: true });
}
