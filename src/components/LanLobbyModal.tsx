import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Loader2, LogOut, Play, Radio, Wifi, X } from 'lucide-react';
import {
  LAN_COLORS,
  LanInfo,
  LanRoom,
  LanSession,
  lanBaseUrl,
  lanCreateRoom,
  lanInfo,
  lanJoinRoom,
  lanLeave,
  lanRoom,
  lanStartRaid,
} from '../game/lan';
import { sound } from '../game/sound';

interface LanLobbyModalProps {
  open: boolean;
  onClose: () => void;
  onEnterRaid: (session: LanSession) => void;
}

const NAME_KEY = 'redlife_lan_name';

export const LanLobbyModal: React.FC<LanLobbyModalProps> = ({ open, onClose, onEnterRaid }) => {
  const [name, setName] = useState(() => {
    try {
      return window.localStorage.getItem(NAME_KEY) || 'Волк';
    } catch {
      return 'Волк';
    }
  });
  const [code, setCode] = useState('');
  const [session, setSession] = useState<LanSession | null>(null);
  const [room, setRoom] = useState<LanRoom | null>(null);
  const [info, setInfo] = useState<LanInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const enteredRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    lanInfo()
      .then((data) => {
        if (!cancelled) setInfo(data);
      })
      .catch(() => {
        if (!cancelled) setInfo(null);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    try {
      window.localStorage.setItem(NAME_KEY, name);
    } catch {
      /* ignore */
    }
  }, [name]);

  const refreshRoom = useCallback(async (active: LanSession) => {
    try {
      const { room: next } = await lanRoom(active.code);
      setRoom(next);
      setError(null);
      return next;
    } catch (err) {
      // Tell the player why the code never arrives instead of waiting forever.
      setError(err instanceof Error ? err.message : 'Связь с ретранслятором потеряна.');
      return null;
    }
  }, []);

  // Poll the roster while sitting in the lobby.
  useEffect(() => {
    if (!open || !session) return;
    let cancelled = false;
    const tick = async () => {
      const next = await refreshRoom(session);
      if (!cancelled && next?.started && enteredRef.current !== `${next.code}:${session.selfId}`) {
        enteredRef.current = `${next.code}:${session.selfId}`;
        onEnterRaid(session);
        onClose();
      }
    };
    tick();
    const timer = window.setInterval(tick, 1200);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [open, session, refreshRoom, onEnterRaid, onClose]);

  useEffect(() => {
    if (!open) {
      enteredRef.current = null;
    }
  }, [open]);

  const pickColor = () => LAN_COLORS[Math.floor(Math.random() * LAN_COLORS.length)];

  const handleCreate = async () => {
    setBusy(true);
    setError(null);
    try {
      const color = pickColor();
      const { room: created, selfId } = await lanCreateRoom(name.trim() || 'Волк', color, true);
      setRoom(created);
      setSession({
        code: created.code,
        selfId,
        hostId: created.hostId,
        name: name.trim() || 'Волк',
        color,
      });
      sound.playPickup(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось связаться с ретранслятором.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    if (!code.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const color = pickColor();
      const { room: joined, selfId } = await lanJoinRoom(
        code,
        name.trim() || 'Волк',
        color
      );
      setRoom(joined);
      setSession({
        code: joined.code,
        selfId,
        hostId: joined.hostId,
        name: name.trim() || 'Волк',
        color,
      });
      sound.playPickup(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось войти в рейд.');
    } finally {
      setBusy(false);
    }
  };

  const handleStart = async () => {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      await lanStartRaid(session.code, session.selfId);
      enteredRef.current = `${session.code}:${session.selfId}`;
      onEnterRaid(session);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось начать рейд.');
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    if (session) await lanLeave(session.code, session.selfId);
    setSession(null);
    setRoom(null);
    setCode('');
  };

  const handleCopy = async () => {
    const url = info?.addresses[0] || lanBaseUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError(`Ссылка для друзей: ${url}`);
    }
  };

  if (!open) return null;

  const isHost = session ? room?.hostId === session.selfId : false;
  const players = room?.players ?? [];

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6 bg-[#05060A]/88 backdrop-blur-md">
      <div className="relative w-full max-w-3xl max-h-[92dvh] overflow-y-auto ink-panel bg-[#0A0C11] border-2 border-cyan-500/40 shadow-[0_0_60px_-20px_rgba(34,211,238,0.6)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />
        <div className="pointer-events-none absolute inset-0 cyber-grid opacity-25" aria-hidden="true" />

        <div className="relative p-4 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-mono-num uppercase tracking-[0.35em] text-cyan-300/80">
                <Radio className="w-3.5 h-3.5" />
                local network
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F6F3EB] tracking-tight flex items-center gap-2">
                <Wifi className="w-6 h-6 text-cyan-300" />
                Wi-Fi рейд
              </h2>
              <p className="text-[11px] text-stone-400 mt-0.5">
                Волки в одной сети видят друг друга в бесконечном режиме. Один хост — остальные
                подключаются по коду.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть"
              className="shrink-0 p-1.5 bg-[#12161E] hover:bg-[#1B2029] border border-[#2A303B] text-stone-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!session ? (
            <>
              <label className="block">
                <span className="block text-[10px] font-mono-num uppercase tracking-widest text-stone-400 mb-1">
                  Позывной
                </span>
                <input
                  value={name}
                  maxLength={18}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#0E1117] border-2 border-[#252A35] focus:border-cyan-400 outline-none px-3 py-2 font-display text-sm text-[#F6F3EB]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 bg-[#0D1015] border-2 border-cyan-500/30 space-y-2">
                  <div className="font-display text-sm font-bold text-cyan-200">Создать рейд</div>
                  <p className="text-[10px] text-stone-400 leading-snug">
                    Код появится здесь: покажите его друзьям.
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleCreate}
                    className="w-full py-2 bg-cyan-400 hover:bg-cyan-300 text-stone-950 font-display text-sm font-bold cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {busy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Radio className="w-4 h-4" />
                    )}
                    Открыть комнату
                  </button>
                </div>

                <div className="p-3 bg-[#0D1015] border-2 border-fuchsia-500/30 space-y-2">
                  <div className="font-display text-sm font-bold text-fuchsia-200">Подключиться</div>
                  <input
                    value={code}
                    maxLength={4}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="КОД"
                    className="w-full bg-[#0A0C11] border-2 border-[#2A2130] focus:border-fuchsia-400 outline-none px-3 py-1.5 font-mono-num text-lg tracking-[0.4em] text-fuchsia-100 placeholder:text-stone-600"
                  />
                  <button
                    type="button"
                    disabled={busy || code.trim().length < 2}
                    onClick={handleJoin}
                    className="w-full py-2 bg-fuchsia-500 hover:bg-fuchsia-400 text-stone-950 font-display text-sm font-bold cursor-pointer disabled:opacity-40 flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Войти в рейд
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono-num text-stone-500">
                <span className="px-2 py-1 bg-[#0E1117] border border-[#252A35]">
                  {info
                    ? `РЕТРАНСЛЯТОР · ${info.device}`
                    : 'РЕТРАНСЛЯТОР НЕ ОТВЕЧАЕТ'}
                </span>
                {info?.addresses[0] && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-2 py-1 bg-[#0E1117] hover:bg-[#1A2029] border border-[#252A35] text-cyan-300 flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {info.addresses[0]}
                  </button>
                )}
              </div>

              {!info && (
                <div className="p-2.5 border border-amber-600/50 bg-amber-950/20 text-[11px] text-amber-200/90 leading-relaxed">
                  Ретранслятор не запущен. На машине-хосте выполните{' '}
                  <span className="font-mono-num">npm run lan</span> и откройте игру по адресу из
                  консоли — тогда остальные волки в Wi-Fi смогут подключиться.
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-3 bg-[#0C1118] border-2 border-cyan-500/40">
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-mono-num uppercase tracking-widest text-stone-400">
                    Код рейда
                  </div>
                  <div className="font-mono-num text-3xl sm:text-4xl font-bold tracking-[0.35em] text-cyan-200">
                    {session.code}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-2.5 py-1.5 bg-[#131922] hover:bg-[#1C2430] border border-[#2A323F] text-[11px] text-stone-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    Ссылка
                  </button>
                  <button
                    type="button"
                    onClick={handleLeave}
                    className="px-2.5 py-1.5 bg-[#1A1215] hover:bg-[#2A161B] border border-red-900/70 text-[11px] text-red-300 flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Выйти
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono-num uppercase tracking-widest text-stone-400">
                  <span>Волки в сети</span>
                  <span>{players.length}/8</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {players.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-2 p-2 bg-[#0D1016] border border-[#242A35]"
                      style={{ borderLeftColor: p.color, borderLeftWidth: 3 }}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ background: p.color, boxShadow: `0 0 8px ${p.color}` }}
                      />
                      <span className="min-w-0 flex-1 truncate font-display text-xs text-stone-100">
                        {p.name}
                        {p.id === session.selfId && (
                          <span className="text-[9px] text-stone-500"> · вы</span>
                        )}
                      </span>
                      {p.id === room?.hostId && (
                        <span className="shrink-0 text-[9px] px-1 py-0.5 bg-cyan-400/15 text-cyan-300 border border-cyan-400/40">
                          ХОСТ
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleStart}
                  disabled={busy || !isHost}
                  className="flex-1 min-w-[200px] py-2.5 bg-gradient-to-r from-cyan-400 to-fuchsia-500 hover:from-cyan-300 hover:to-fuchsia-400 text-stone-950 font-display text-base font-bold cursor-pointer disabled:opacity-40 disabled:cursor-default flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {isHost ? 'Начать рейд' : 'Ждём хоста'}
                </button>
                <span className="text-[10px] text-stone-500 leading-snug max-w-xs">
                  Рейд идёт в бесконечном режиме: у каждого свой забег, но волки видят друг друга и
                  общий состав сети.
                </span>
              </div>
            </>
          )}

          {error && (
            <div className="p-2 border border-red-800/70 bg-red-950/30 text-[11px] text-red-200">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
