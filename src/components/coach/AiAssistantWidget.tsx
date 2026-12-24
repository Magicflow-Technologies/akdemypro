'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Sparkles,
  X,
  Mic,
  MicOff,
  Send,
  Loader2,
  CheckCircle2,
  XCircle,
  Trash2,
} from 'lucide-react';
import type { AiChatMessage, AiProposedAction } from '@/types/ai';
import { getSportConfig } from '@/lib/sport-config';
import type { AcademySport } from '@/types/database';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const BASE_QUICK_PROMPTS = [
  'Cambia a Mateo a extremo y pierna zurda',
  'Guarda esta rutina de definición Sub-14: control orientado y remate cruzado, 20 min, privada',
];

const FINANCE_QUICK_PROMPTS = [
  '¿Quiénes me deben esta semana?',
  'Registra gasto de S/ 120 en alquiler de cancha por Yape',
  'Analiza mis ingresos y gastos del mes y dame consejos para ganar más',
];

const WELCOME_MSG: AiChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    '¡Hola profe! Pulsa el micrófono para dictar (podrás revisar el texto antes de enviar) o escribe: pagos, gastos, alumnos, editar fichas, stats, asistencia, horarios, rutinas o consejos financieros.',
};

export function AiAssistantWidget({
  canViewRevenue = false,
  sport,
}: {
  canViewRevenue?: boolean;
  sport?: AcademySport;
}) {
  const sportCfg = getSportConfig(sport);
  const sportQuickPrompts = [sportCfg.quickChatExample, sportCfg.routineChatExample];
  const quickPrompts = canViewRevenue
    ? [...FINANCE_QUICK_PROMPTS, sportQuickPrompts[0]]
    : sportQuickPrompts;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<AiChatMessage[]>([WELCOME_MSG]);
  const [input, setInput] = useState('');
  const [interimText, setInterimText] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [executingId, setExecutingId] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, sending]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  function stopListening() {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    setListening(false);
    setInterimText('');
  }

  function toggleVoice() {
    setVoiceError(null);
    if (listening) {
      stopListening();
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!Ctor) {
      setVoiceError(
        'Tu navegador no soporta dictado integrado. Puedes usar el micrófono del teclado de tu celular.'
      );
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = 'es-PE';
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalChunk += transcript;
          } else {
            interimChunk += transcript;
          }
        }
        if (finalChunk.trim()) {
          setInput((prev) => {
            const sep = prev.trim().length > 0 ? ' ' : '';
            return `${prev.trim()}${sep}${finalChunk.trim()}`;
          });
        }
        setInterimText(interimChunk);
      };

      rec.onerror = (ev) => {
        if (ev.error === 'not-allowed') {
          setVoiceError('Permiso de micrófono denegado. Habilítalo en tu navegador.');
        } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
          setVoiceError('No se pudo captar el audio. Intenta de nuevo.');
        }
        setListening(false);
        setInterimText('');
      };

      rec.onend = () => {
        setListening(false);
        setInterimText('');
        recognitionRef.current = null;
      };

      recognitionRef.current = rec;
      rec.start();
      setListening(true);
      inputRef.current?.focus();
    } catch {
      setVoiceError('No se pudo iniciar el micrófono.');
      setListening(false);
    }
  }

  async function handleSend(customText?: string) {
    if (listening) stopListening();

    const text = (customText ?? `${input} ${interimText}`).trim();
    if (!text || sending) return;

    setInput('');
    setInterimText('');
    setVoiceError(null);

    const userMsg: AiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setSending(true);

    try {
      const payloadMessages = nextHistory
        .filter((m) => m.id !== 'welcome' && m.content.trim().length > 0)
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content.trim() }));

      const res = await fetch('/api/coach/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: payloadMessages }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo conectar con DeepSeek');
      }

      const cleanReply = typeof data.reply === 'string' ? data.reply.trim() : '';
      const assistantMsg: AiChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: cleanReply || 'Listo, revisa la acción propuesta.',
        action: data.action || null,
        actionStatus: data.action ? 'pending' : undefined,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: err instanceof Error ? err.message : 'Error consultando asistente IA.',
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  async function handleConfirmAction(msgId: string, action: AiProposedAction) {
    setExecutingId(msgId);
    try {
      const res = await fetch('/api/coach/ai/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: action.type, payload: action.payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo ejecutar la acción');
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                actionStatus: 'confirmed',
                actionResult: data.message || 'Guardado correctamente.',
              }
            : m
        )
      );
      router.refresh();
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                actionStatus: 'error',
                actionResult: err instanceof Error ? err.message : 'Error al guardar',
              }
            : m
        )
      );
    } finally {
      setExecutingId(null);
    }
  }

  function handleCancelAction(msgId: string) {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, actionStatus: 'cancelled' } : m))
    );
  }

  const displayedInput = interimText
    ? `${input}${input.trim() ? ' ' : ''}${interimText}`
    : input;

  return (
    <>
      {/* Botón flotante */}
      {!open && (
        <button
          type="button"
          data-tour="ai-fab"
          onClick={() => setOpen(true)}
          aria-label="Abrir Asistente IA"
          className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 h-14 px-4 rounded-full bg-slate-900 hover:bg-slate-800 text-white shadow-xl shadow-slate-900/30 border border-emerald-500/40 flex items-center gap-2 transition active:scale-95"
        >
          <span className="w-8 h-8 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </span>
          <span className="text-xs font-extrabold tracking-wide pr-1">Asistente IA</span>
        </button>
      )}

      {/* Ventana de Chat Flotante */}
      {open && (
        <div className="fixed inset-0 sm:inset-auto sm:bottom-6 sm:right-6 z-50 flex items-end sm:block bg-slate-900/50 sm:bg-transparent backdrop-blur-xs sm:backdrop-blur-none">
          <div className="w-full sm:w-[400px] h-[86vh] sm:h-[600px] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            {/* Cabecera */}
            <div className="px-4 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold leading-tight">AKdemypro IA</p>
                  <p className="text-[11px] text-emerald-300">Voz a texto · Confirmas antes de guardar</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMessages([WELCOME_MSG])}
                  title="Limpiar chat"
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopListening();
                    setOpen(false);
                  }}
                  title="Cerrar"
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Mensajes */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-emerald-600 text-white rounded-br-md'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-bl-md shadow-2xs'
                    }`}
                  >
                    {msg.content}
                  </div>

                  {/* Tarjeta de confirmación de acción propuesta por DeepSeek */}
                  {msg.action && (
                    <div className="mt-2 w-[92%] bg-white rounded-2xl border-2 border-emerald-200 p-3.5 shadow-sm space-y-2.5">
                      <p className="text-xs font-extrabold uppercase tracking-wide text-emerald-700">
                        {msg.action.summary}
                      </p>
                      <ul className="space-y-1 text-xs text-slate-700">
                        {msg.action.details.map((line, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="text-emerald-500 font-bold">•</span>
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>

                      {msg.actionStatus === 'pending' && (
                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            disabled={executingId === msg.id}
                            onClick={() => handleConfirmAction(msg.id, msg.action!)}
                            className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                          >
                            {executingId === msg.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Confirmar y guardar
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={executingId === msg.id}
                            onClick={() => handleCancelAction(msg.id)}
                            className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold"
                          >
                            Cancelar
                          </button>
                        </div>
                      )}

                      {msg.actionStatus === 'confirmed' && (
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>{msg.actionResult}</span>
                        </div>
                      )}

                      {msg.actionStatus === 'cancelled' && (
                        <div className="p-2 rounded-xl bg-slate-100 text-slate-500 text-xs font-semibold flex items-center gap-1.5">
                          <XCircle className="w-3.5 h-3.5" />
                          Acción cancelada (no se guardó nada).
                        </div>
                      )}

                      {msg.actionStatus === 'error' && (
                        <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                          Error: {msg.actionResult}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}

              {messages.length === 1 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {quickPrompts.map((qp) => (
                    <button
                      key={qp}
                      type="button"
                      onClick={() => handleSend(qp)}
                      className="text-left text-[11px] font-semibold px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:border-emerald-400 hover:text-emerald-700 transition"
                    >
                      {qp}
                    </button>
                  ))}
                </div>
              )}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-slate-500 pl-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                  Analizando instrucción con DeepSeek...
                </div>
              )}
            </div>

            {/* Zona de dictado / escritura */}
            <div className="p-3 bg-white border-t border-slate-200 space-y-2 pb-safe shrink-0">
              {listening && (
                <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-red-600 animate-ping" />
                    Escuchando... revisa el texto antes de enviar
                  </span>
                  <button
                    type="button"
                    onClick={stopListening}
                    className="underline text-[11px]"
                  >
                    Detener
                  </button>
                </div>
              )}

              {voiceError && (
                <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5">
                  {voiceError}
                </p>
              )}

              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={toggleVoice}
                  aria-label={listening ? 'Detener micrófono' : 'Dictar por voz'}
                  className={`h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 transition ${
                    listening
                      ? 'bg-red-600 text-white animate-pulse shadow-md shadow-red-600/30'
                      : 'bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700'
                  }`}
                >
                  {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>

                <textarea
                  ref={inputRef}
                  rows={2}
                  value={displayedInput}
                  onChange={(e) => {
                    setInterimText('');
                    setInput(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Dicta con el micrófono o escribe aquí..."
                  className="flex-1 resize-none px-3.5 py-2.5 rounded-2xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 outline-none max-h-28"
                />

                <button
                  type="button"
                  disabled={sending || !displayedInput.trim()}
                  onClick={() => handleSend()}
                  aria-label="Enviar instrucción"
                  className="h-11 w-11 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
