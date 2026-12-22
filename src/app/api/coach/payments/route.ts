import { NextResponse } from 'next/server';
import { getCoachContextForApi } from '@/lib/academy-server';
import { invalidateAcademySnapshot } from '@/lib/academy-snapshot';

interface IncomingCharge {
  id?: string | null;
  playerId: string;
  guardianId?: string | null;
  concept: 'weekly_pack' | 'uniform' | 'other';
  amount: number;
}

export async function POST(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    if (!ctx.permissions.register_payments) {
      return NextResponse.json(
        { error: 'No tienes permiso para registrar cobros.' },
        { status: 403 }
      );
    }

    const academyId = ctx.academy.id;
    const formData = await request.formData();

    const chargesRaw = String(formData.get('charges') || '[]');
    const charges = JSON.parse(chargesRaw) as IncomingCharge[];
    const method = String(formData.get('method') || 'yape');
    const amountOverride = Number(formData.get('amount') || 0);
    const notes = String(formData.get('notes') || '').trim();
    const receiptFile = formData.get('receipt') as File | null;

    if (!Array.isArray(charges) || charges.length === 0) {
      return NextResponse.json({ error: 'Sin cobros seleccionados' }, { status: 400 });
    }

    let receiptUrl: string | null = null;
    if (receiptFile && receiptFile.size > 0) {
      const ext = receiptFile.name.split('.').pop() || 'jpg';
      const path = `${academyId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const arrayBuf = await receiptFile.arrayBuffer();
      const { error: uploadErr } = await ctx.supabase.storage
        .from('payment-receipts')
        .upload(path, Buffer.from(arrayBuf), {
          contentType: receiptFile.type || 'image/jpeg',
          upsert: false,
        });
      if (!uploadErr) {
        const { data: pub } = ctx.supabase.storage.from('payment-receipts').getPublicUrl(path);
        receiptUrl = pub.publicUrl;
      }
    }

    const isBatch = charges.length > 1;

    if (isBatch) {
      const paymentRows = charges.map((c) => ({
        academy_id: academyId,
        charge_id: c.id || null,
        player_id: c.playerId,
        guardian_id: c.guardianId || null,
        amount: Number(c.amount),
        method,
        receipt_url: receiptUrl,
        notes: notes || 'Pago familiar consolidado',
      }));

      const { error: payErr } = await ctx.supabase.from('payments').insert(paymentRows);
      if (payErr) return NextResponse.json({ error: payErr.message }, { status: 500 });

      const chargeIds = charges.map((c) => c.id).filter(Boolean) as string[];
      if (chargeIds.length > 0) {
        await ctx.supabase
          .from('payment_charges')
          .update({ status: 'paid' })
          .in('id', chargeIds)
          .eq('academy_id', academyId);
      }

      const uniformPlayerIds = charges
        .filter((c) => c.concept === 'uniform')
        .map((c) => c.playerId);
      if (uniformPlayerIds.length > 0) {
        await ctx.supabase
          .from('players')
          .update({ uniform_status: 'paid' })
          .in('id', uniformPlayerIds)
          .eq('academy_id', academyId);
      }
    } else {
      const single = charges[0];
      const paidAmount = amountOverride > 0 ? amountOverride : Number(single.amount);

      const { error: payErr } = await ctx.supabase.from('payments').insert({
        academy_id: academyId,
        charge_id: single.id || null,
        player_id: single.playerId,
        guardian_id: single.guardianId || null,
        amount: paidAmount,
        method,
        receipt_url: receiptUrl,
        notes: notes || null,
      });
      if (payErr) return NextResponse.json({ error: payErr.message }, { status: 500 });

      if (single.id) {
        const nextStatus = paidAmount >= Number(single.amount) ? 'paid' : 'partial';
        await ctx.supabase
          .from('payment_charges')
          .update({ status: nextStatus })
          .eq('id', single.id)
          .eq('academy_id', academyId);
      }

      if (single.concept === 'uniform') {
        await ctx.supabase
          .from('players')
          .update({ uniform_status: 'paid' })
          .eq('id', single.playerId)
          .eq('academy_id', academyId);
      }
    }

    invalidateAcademySnapshot(academyId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error registrando pago' },
      { status: 500 }
    );
  }
}
