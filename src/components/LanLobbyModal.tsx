import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Link2,
  Loader2,
  LogOut,
  Play,
  Radio,
  RefreshCw,
  Wifi,
  X,
} from 'lucide-react';
import {
  LAN_COLORS,
  LanInfo,
  LanRoom,
  LanSession,
  isOnlineMode,
  lanBaseUrl,
  lanCreateRoom,
  lanInfo,
  lanInviteUrl,
  lanJoinRoom,
  lanLeave,
  lanRoom,
  lanStartRaid,
  normalizeRoomCode,
} from '../game/lan';
import { sound } from '../game/sound';

interface LanLobbyModalProps {
  open: boolean;
  onClose: () => void;
  onEnterRaid: (session: LanSession) => void;
}

const NAME_KEY = 'redlife_lan_name';
/** Kept with the wolf id, so a reload reconnects with the same colour. */
const COLOR_KEY = 'redlife_lan_color';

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
  const [copied, setCopied] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const enteredRef = useRef<string | null>(null);
  const autoJoinRef = useRef(false);

  const checkRelay = useCallback(async () => {
    setChecking(true);
    try {
      setInfo(await lanInfo());
    } catch {
      setInfo(null);
    } finally {
      setChecking(false);
    }
  }, []);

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
      setError(err instanceof Error ? err.message : 'Связь с сервером рейда потеряна.');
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
      autoJoinRef.current = false;
    }
  }, [open]);

  const pickColor = () => {
    try {
      const stored = window.sessionStorage.getItem(COLOR_KEY);
      if (stored) return stored;
    } catch {
      /* storage may be blocked */
    }
    const fresh = LAN_COLORS[Math.floor(Math.random() * LAN_COLORS.length)];
    try {
      window.sessionStorage.setItem(COLOR_KEY, fresh);
    } catch {
      /* storage may be blocked */
    }
    return fresh;
  };

  const joinRoom = useCallback(
    async (raw: string) => {
      const target = normalizeRoomCode(raw);
      if (!target) {
        setError('Введите код из 4 символов или вставьте ссылку приглашения.');
        return;
      }
      setBusy(true);
      setError(null);
      try {
        const color = pickColor();
        const { room: joined, selfId } = await lanJoinRoom(
          target,
          name.trim() || 'Волк',
          color
        );
        setCode(target);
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
    },
    [name]
  );

  // Someone opened our invite link: fill the code and walk straight in.
  useEffect(() => {
    if (!open || autoJoinRef.current) return;
    let invited = '';
    try {
      const params = new URLSearchParams(window.location.search);
      invited = normalizeRoomCode(params.get('raid') || params.get('code') || '');
    } catch {
      invited = '';
    }
    if (!invited) return;
    autoJoinRef.current = true;
    setCode(invited);
    void joinRoom(invited);
  }, [open, joinRoom]);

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
      setError(err instanceof Error ? err.message : 'Не удалось открыть комнату.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = () => {
    if (!code.trim()) return;
    void joinRoom(code);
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

  const copyText = async (value: string, key: string, message?: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied((prev) => (prev === key ? null : prev)), 1800);
      sound.playPickup(false);
    } catch {
      setError(message ? `${message}: ${value}` : `Скопируйте вручную: ${value}`);
    }
  };

  if (!open) return null;

  const isHost = session ? room?.hostId === session.selfId : false;
  const players = room?.players ?? [];
  const online = isOnlineMode();
  const inviteLink = session
    ? lanInviteUrl(session.code, online ? window.location.origin : info?.addresses[0])
    : '';

  const copyButton = (value: string, key: string, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      onClick={() => copyText(value, key)}
      className="px-2.5 py-1.5 bg-[#131922] hover:bg-[#1C2430] border border-[#2A323F] text-[11px] text-stone-200 flex items-center gap-1.5 cursor-pointer transition-colors"
    >
      {copied === key ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : icon}
      {copied === key ? 'Скопировано' : label}
    </button>
  );

  return (
    <div className="ui-backdrop fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6 bg-[#05060A]/88 backdrop-blur-md">
      <div className="ui-panel relative w-full max-w-3xl max-h-[92dvh] overflow-y-auto ink-panel bg-[#0A0C11] border-2 border-cyan-500/40 shadow-[0_0_60px_-20px_rgba(34,211,238,0.6)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />
        <div className="pointer-events-none absolute inset-0 cyber-grid opacity-25" aria-hidden="true" />

        <div className="relative p-4 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-mono-num uppercase tracking-[0.35em] text-cyan-300/80">
                <Radio className="w-3.5 h-3.5" />
                {session ? 'комната открыта' : 'по Wi-Fi'}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F6F3EB] tracking-tight flex items-center gap-2">
                <Wifi className="w-6 h-6 text-cyan-300" />
                Wi-Fi рейд
              </h2>
              <p className="text-[11px] text-stone-400 mt-0.5">
                {online
                  ? 'Один волк открывает комнату, остальные просто открывают его ссылку. Сервер уже в облаке — ничего запускать не нужно.'
                  : 'Один волк открывает комнату, остальные просто открывают его ссылку.'}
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
              <div className="flex flex-col sm:flex-row sm:items-end gap-2">
                <label className="block flex-1">
                  <span className="block text-[10px] font-mono-num uppercase tracking-widest text-stone-400 mb-1">
                    Ваш позывной
                  </span>
                  <input
                    value={name}
                    maxLength={18}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-[#0E1117] border-2 border-[#252A35] focus:border-cyan-400 outline-none px-3 py-2 font-display text-sm text-[#F6F3EB]"
                  />
                </label>
                <div className="flex items-center gap-1.5 pb-0.5">
                  <span
                    className={`px-2 py-1 text-[10px] font-mono-num border ${
                      info
                        ? 'bg-emerald-950/40 border-emerald-600/60 text-emerald-300'
                        : checking
                        ? 'bg-[#0E1117] border-[#252A35] text-stone-400'
                        : 'bg-amber-950/30 border-amber-600/60 text-amber-200'
                    }`}
                  >
                    {info
                      ? online
                        ? 'ОБЛАКО НА СВЯЗИ'
                        : 'СЕРВЕР НА СВЯЗИ'
                      : checking
                      ? 'ПРОВЕРКА…'
                      : 'НЕТ СВЯЗИ'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void checkRelay()}
                    disabled={checking}
                    className="px-2 py-1 bg-[#0E1117] hover:bg-[#1A2029] border border-[#252A35] text-[10px] text-stone-300 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${checking ? 'animate-spin' : ''}`} />
                    Проверить
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 bg-[#0D1015] border-2 border-cyan-500/30 space-y-2">
                  <div className="font-display text-sm font-bold text-cyan-200">Я хост</div>
                  <p className="text-[10px] text-stone-400 leading-snug">
                    Код и ссылка появятся сами — их останется только отправить друзьям.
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
                  <div className="font-display text-sm font-bold text-fuchsia-200">Меня позвали</div>
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleJoin();
                    }}
                    placeholder="Код или ссылка"
                    className="w-full bg-[#0A0C11] border-2 border-[#2A2130] focus:border-fuchsia-400 outline-none px-3 py-1.5 font-mono-num text-sm tracking-[0.2em] text-fuchsia-100 placeholder:text-stone-600 placeholder:tracking-normal"
                  />
                  <button
                    type="button"
                    disabled={busy || !code.trim()}
                    onClick={handleJoin}
                    className="w-full py-2 bg-fuchsia-500 hover:bg-fuchsia-400 text-stone-950 font-display text-sm font-bold cursor-pointer disabled:opacity-40 flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Войти в рейд
                  </button>
                </div>
              </div>

              {!info ? (
                <div className="p-3 border border-amber-600/50 bg-amber-950/20 text-[11px] text-amber-100/90 leading-relaxed space-y-2">
                  <div className="font-display text-xs font-bold text-amber-200">
                    {online ? 'Облачный сервер рейда не отвечает' : 'Сервер рейда ещё не запущен'}
                  </div>
                  {online ? (
                    <p>
                      Проверьте интернет и нажмите «Проверить». Если не помогло — сервер обновляют,
                      попробуйте через минуту.
                    </p>
                  ) : (
                  <>
                  <p>
                    Его поднимает кто-то один — тот, у кого мощнее компьютер. Откройте папку игры и
                    запустите одну команду:
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="px-2 py-1 bg-[#0A0C11] border border-[#2A303B] font-mono-num text-amber-200">
                      npm start
                    </code>
                    {copyButton('npm start', 'cmd', 'Скопировать команду', <Copy className="w-3.5 h-3.5" />)}
                  </div>
                  <p className="text-amber-200/80">
                    В окне появится адрес вида <span className="font-mono-num">http://192.168.…:4173</span>.
                    Откройте его здесь и отправьте этот же адрес остальным — им больше ничего делать не
                    нужно.
                  </p>
                  </>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono-num text-stone-500">
                  <span className="text-stone-400">
                    Друзьям открыть:{' '}
                    <span className="text-cyan-300">
                      {online ? window.location.origin : info.addresses[0] || lanBaseUrl()}
                    </span>
                  </span>
                  {copyButton(
                    online ? window.location.origin : info.addresses[0] || lanBaseUrl(),
                    'relay',
                    'Скопировать адрес',
                    <Link2 className="w-3.5 h-3.5" />
                  )}
                  <span className="text-stone-600">· сервер: {online ? 'облако' : info.device}</span>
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
                <div className="flex flex-wrap items-center gap-1.5">
                  {copyButton(inviteLink, 'invite', 'Ссылка-приглашение', <Link2 className="w-3.5 h-3.5" />)}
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

              <p className="text-[11px] text-stone-400 leading-relaxed">
                Отправьте другу ссылку — он откроет её, и игра сама введёт код и посадит его в
                комнату. Или продиктуйте код <span className="font-mono-num text-cyan-300">{session.code}</span>.
              </p>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono-num uppercase tracking-widest text-stone-400">
                  <span>Волки в сети</span>
                  <span>{players.length}/8</span>
                </div>
                <div className="ui-list grid grid-cols-1 sm:grid-cols-2 gap-1.5">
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
                {players.length < 2 && (
                  <p className="text-[10px] text-stone-500">
                    Пока вы один. Скиньте ссылку-приглашение — остальные появятся здесь сами.
                  </p>
                )}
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
                  идут по общему этажу.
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
