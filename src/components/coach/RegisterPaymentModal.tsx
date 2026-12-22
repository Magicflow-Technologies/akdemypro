'use client';

import { useState } from 'react';
import { X, Loader2, Upload, CheckCircle2 } from 'lucide-react';
import { formatCurrencyPEN } from '@/lib/dates';
import type { PaymentMethod } from '@/types/database';

export interface ChargeToPay {
  id?: string | null;
  playerId: string;
  playerName: string;
  guardianId?: string | null;
  concept: 'weekly_pack' | 'uniform' | 'other';
  periodLabel: string;
  amount: number;
}

interface RegisterPaymentModalProps {
  academyId: string;
  charges: ChargeToPay[];
  onClose: () => void;
  onSuccess: () => void;
}

const METHODS: { value: PaymentMethod; label: string; badge: string }[] = [
  { value: 'yape', label: 'Yape', badge: 'bg-purple-50 text-purple-700 border-purple-200' },
  { value: 'plin', label: 'Plin', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  { value: 'cash', label: 'Efectivo', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'transfer', label: 'Transfer.', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
];

export function RegisterPaymentModal({
  academyId,
  charges,
  onClose,
  onSuccess,
}: RegisterPaymentModalProps) {
  const isBatch = charges.length > 1;
  const totalDefault = charges.reduce((sum, c) => sum + Number(c.amount || 0), 0);

  const [amount, setAmount] = useState(String(totalDefault));
  const [method, setMethod] = useState<PaymentMethod>('yape');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const fd = new FormData();
      fd.append('charges', JSON.stringify(charges));
      fd.append('method', method);
      fd.append('amount', amount);
      fd.append('notes', notes.trim());
      if (file) {
        fd.append('receipt', file);
      }

      const res = await fetch('/api/coach/payments', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo registrar el pago');

      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el pago');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isBatch ? 'Registrar Pago Familiar' : 'Registrar Pago'}
            </h2>
            <p className="text-xs text-slate-500">
              {isBatch
                ? `${charges.length} cobros seleccionados`
                : `${charges[0].playerName} · ${charges[0].periodLabel}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="p-5 space-y-4">
          {isBatch && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 max-h-36 overflow-y-auto">
              {charges.map((c, idx) => (
                <div key={c.id || idx} className="flex justify-between text-xs">
                  <span className="text-slate-700 font-medium truncate pr-2">
                    {c.playerName} ({c.periodLabel})
                  </span>
                  <span className="font-bold text-slate-900 shrink-0">
                    {formatCurrencyPEN(c.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Método de pago</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {METHODS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setMethod(m.value)}
                  className={`py-2.5 px-2 rounded-xl border text-xs font-bold transition ${
                    method === m.value
                      ? `${m.badge} ring-2 ring-offset-1 ring-emerald-500`
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Monto recibido (S/)</label>
            <input
              type="number"
              step="0.5"
              min="1"
              required
              readOnly={isBatch}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-lg font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none read-only:bg-slate-50"
            />
            {!isBatch && Number(amount) < Number(charges[0].amount) && Number(amount) > 0 && (
              <p className="text-[11px] text-amber-600 font-medium">
                Se marcará como pago parcial (deuda original: {formatCurrencyPEN(charges[0].amount)}).
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              Captura Yape/Plin (opcional)
            </label>
            <label className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl border border-dashed border-slate-300 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer">
              <Upload className="w-4 h-4 text-slate-400" />
              {file ? file.name : 'Subir captura o foto de comprobante'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Nota (opcional)</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Pagó con Yape de la mamá"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Confirmar cobro ({formatCurrencyPEN(amount)})
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
