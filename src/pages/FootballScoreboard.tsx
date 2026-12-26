import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { FiAward, FiCheck, FiClock, FiMinus, FiPlus, FiUsers } from 'react-icons/fi';
import stadiumBg from '../assets/football-stadium-bg.jpg';
import client from '../api/client';
import { Badge, type Match } from './footballTeams';
import BroadcastCrest from './football/BroadcastCrest';
import LivePitchCanvas from './football/LivePitchCanvas';
import { localizeMatchTitle, resolveFootballLang } from './football/localizeMatchTitle';
import type { PublicWinnerList } from './football/WinnersModal';

function Goals({
  name,
  team,
  form,
  initial,
}: {
  name: string;
  team: string;
  form: string;
  initial: string;
}) {
  const [value, setValue] = useState(initial);
  const change = (delta: number) =>
    setValue(String(Math.min(99, Math.max(0, Number(value) + delta))));
  return (
    <div
      dir="ltr"
      className="inline-flex items-center rounded-lg border border-dark-600 bg-dark-950/40"
    >
      <button
        type="button"
        className="grid h-9 w-8 place-items-center text-dark-400 disabled:opacity-30 light:text-champagne-700"
        aria-label={`کم کردن گل ${team}`}
        disabled={!Number(value)}
        onClick={() => change(-1)}
      >
        <FiMinus />
      </button>
      <input
        dir="ltr"
        className="w-8 bg-transparent text-center text-base font-bold tabular-nums text-dark-100 light:text-champagne-900"
        aria-label={`تعداد گل ${team}`}
        name={name}
        form={form}
        type="text"
        inputMode="numeric"
        pattern="[0-9]{1,2}"
        required
        placeholder="–"
        value={value}
        onChange={(e) => {
          const digits = e.target.value
            .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 1776))
            .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632));
          if (/^\d{0,2}$/.test(digits)) setValue(digits);
        }}
      />
      <button
        type="button"
        className="grid h-9 w-8 place-items-center text-accent-400 disabled:opacity-30 light:text-champagne-700"
        aria-label={`افزودن گل ${team}`}
        disabled={Number(value) >= 99}
        onClick={() => change(1)}
      >
        <FiPlus />
      </button>
    </div>
  );
}

function Countdown({ match }: { match: Match }) {
  const startsAt = Date.parse(match.starts_at);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (match.status !== 'open' || startsAt <= Date.now()) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= startsAt) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [match.status, startsAt]);

  if (match.status === 'void') return <p className="mt-2 text-xs text-error-400">مسابقه لغو شده</p>;
  if (match.status === 'drawn')
    return <p className="mt-2 text-xs text-dark-400 light:text-champagne-700">مسابقه برگزار شده</p>;

  const remaining = Math.max(0, startsAt - now);
  if (!remaining)
    return <p className="mt-2 text-xs text-dark-400 light:text-champagne-700">مسابقه شروع شده</p>;

  const units = [
    { value: Math.floor(remaining / 86400000), label: 'روز' },
    { value: Math.floor(remaining / 3600000) % 24, label: 'ساعت' },
    { value: Math.floor(remaining / 60000) % 60, label: 'دقیقه' },
    { value: Math.floor(remaining / 1000) % 60, label: 'ثانیه' },
  ];

  return (
    <div className="mx-auto mt-2 max-w-64">
      <p className="mb-1 text-[11px] text-dark-400 light:text-champagne-700">شروع مسابقه تا</p>
      <div dir="ltr" className="grid grid-cols-4 gap-1">
        {units.map((unit) => (
          <div
            key={unit.label}
            className="rounded-lg bg-dark-900/70 px-1 py-1 light:bg-champagne-200/80"
          >
            <b className="block text-sm tabular-nums text-accent-300 light:text-champagne-900">
              {unit.value.toLocaleString('fa-IR', { minimumIntegerDigits: 2 })}
            </b>
            <span className="block text-[9px] text-dark-400 light:text-champagne-700">
              {unit.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function formatLocalKickoff(date: Date): string {
  if (Number.isNaN(date.getTime())) return '—';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}/${m}/${d}  ${hh}:${mm}`;
}

function formatCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days >= 1) return `${days}d ${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

function formatPrize(match: Match, isFa: boolean): string {
  const rawVal = match.prize_value;
  const numVal = typeof rawVal === 'number' ? rawVal : Number(rawVal);
  const displayNum = Number.isFinite(numVal)
    ? isFa
      ? numVal.toLocaleString('fa-IR')
      : String(numVal)
    : String(rawVal);

  if (match.prize_type === 'days') {
    return isFa ? `${displayNum} روز` : `${displayNum} Days`;
  }
  if (match.prize_type === 'traffic' || match.prize_type === 'gb') {
    return isFa ? `${displayNum} گیگابایت` : `${displayNum} GB`;
  }
  if (match.prize_type === 'subscription') {
    if (Number.isFinite(numVal) && numVal > 0) {
      return isFa ? `اشتراک ${displayNum} روزه` : `${displayNum}d Plan`;
    }
    return isFa ? 'اشتراک هدیه' : 'Gift Plan';
  }
  return displayNum;
}

function StarballIcon() {
  return (
    <svg className="fb-banner-ball" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="fb-ball-grad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="72%" stopColor="#DCE6F2" />
          <stop offset="100%" stopColor="#8AA0B8" />
        </radialGradient>
      </defs>
      <circle
        cx="18"
        cy="18"
        r="16"
        fill="url(#fb-ball-grad)"
        stroke="rgba(255,255,255,0.65)"
        strokeWidth="1"
      />
      <polygon points="18,12 23.2,15.8 21.2,21.9 14.8,21.9 12.8,15.8" fill="#0B192C" />
      <polygon points="18,2.2 21.2,6.4 18,9.8 14.8,6.4" fill="#0B192C" />
      <polygon points="32.5,12.5 28.1,15.3 25.1,11.7 28.5,7.4" fill="#0B192C" />
      <polygon points="27.2,30.2 23.8,26.1 26.8,22.4 31.8,24.8" fill="#0B192C" />
      <polygon points="8.8,30.2 4.2,24.8 9.2,22.4 12.2,26.1" fill="#0B192C" />
      <polygon points="3.5,12.5 7.5,7.4 10.9,11.7 7.9,15.3" fill="#0B192C" />
    </svg>
  );
}

function BroadcastTrophy() {
  return (
    <svg className="fb-top-trophy" viewBox="0 0 120 110" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="fb-trophy-metal" x1="25%" y1="0%" x2="75%" y2="100%">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="28%" stopColor="#CBD5E1" />
          <stop offset="52%" stopColor="#FFFFFF" />
          <stop offset="78%" stopColor="#64748B" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
        <linearGradient id="fb-trophy-cup" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="22%" stopColor="#F1F5F9" />
          <stop offset="48%" stopColor="#94A3B8" />
          <stop offset="74%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <linearGradient id="fb-trophy-handle" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="50%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
      </defs>
      {/* Left handle */}
      <path
        d="M36 22 C16 14, 14 48, 30 68 C36 75, 42 78, 45 78"
        stroke="url(#fb-trophy-handle)"
        strokeWidth="6.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M34 24 C20 19, 19 46, 32 64"
        stroke="rgba(255,255,255,0.65)"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
      {/* Right handle */}
      <path
        d="M84 22 C104 14, 106 48, 90 68 C84 75, 78 78, 75 78"
        stroke="url(#fb-trophy-handle)"
        strokeWidth="6.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M86 24 C100 19, 101 46, 88 64"
        stroke="rgba(255,255,255,0.65)"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
      {/* Stem & base */}
      <path d="M51 82 L69 82 L75 104 L45 104 Z" fill="url(#fb-trophy-metal)" />
      {/* Cup body */}
      <path
        d="M33 16 L87 16 C87 54, 78 76, 60 84 C42 76, 33 54, 33 16 Z"
        fill="url(#fb-trophy-cup)"
        stroke="rgba(248,250,252,0.65)"
        strokeWidth="1.4"
      />
      {/* Rim ellipse */}
      <ellipse cx="60" cy="16" rx="27" ry="6" fill="#1E293B" stroke="#E2E8F0" strokeWidth="1.8" />
      <ellipse cx="60" cy="16" rx="21" ry="3.2" fill="#0F172A" />
      {/* Emblem circle */}
      <circle
        cx="60"
        cy="48"
        r="10.5"
        fill="rgba(15,23,42,0.32)"
        stroke="rgba(255,255,255,0.6)"
        strokeWidth="1.2"
      />
      <path
        d="M60 40 L62.4 45.4 L68 46 L63.8 49.8 L65 55.2 L60 52.3 L55 55.2 L56.2 49.8 L52 46 L57.6 45.4 Z"
        fill="rgba(255,255,255,0.75)"
      />
      {/* Specular highlight */}
      <path
        d="M44 26 C44 46, 48 64, 54 74"
        stroke="rgba(255,255,255,0.5)"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

function BroadcastBoard({
  match: m,
  prediction,
  predictionLabel,
  onToggleDrawer,
  drawerOpen = false,
  isInteractive = false,
  onOpenWinners,
}: {
  match: Match;
  prediction?: string | null;
  predictionLabel?: string | null;
  onToggleDrawer?: () => void;
  drawerOpen?: boolean;
  isInteractive?: boolean;
  onOpenWinners?: () => void;
}) {
  const { i18n } = useTranslation();
  const lang = resolveFootballLang(i18n.language);
  const isFa = lang === 'fa';
  const textDir = isFa ? 'rtl' : 'ltr';

  const cardRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [inView, setInView] = useState(true);
  const [now, setNow] = useState(() => Date.now());

  // Reactive read of cached winners without triggering an automatic network call.
  const cachedWinnersQuery = useQuery<PublicWinnerList>({
    queryKey: ['football-public-winners', m.id],
    queryFn: async () =>
      (await client.get<PublicWinnerList>(`/cabinet/football/matches/${m.id}/winners`)).data,
    enabled: false,
  });

  // Dynamic font scaling: clamp(cardWidth / 360, 0.85, 1.45)
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) {
        setScale(Math.min(1.45, Math.max(0.85, w / 360)));
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Track visibility so countdown timer pauses cleanly offscreen.
  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => setInView(entries.some((entry) => entry.isIntersecting)),
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const startsAtMs = Date.parse(m.starts_at);
  const startsAtDate = new Date(m.starts_at);
  const hasFinalGoals = m.home_goals != null && m.away_goals != null;
  const isFinal = m.status === 'drawn' || hasFinalGoals;
  const isVoid = m.status === 'void';
  const isLive = !isFinal && !isVoid && !Number.isNaN(startsAtMs) && now >= startsAtMs;
  const isUpcoming = !isFinal && !isVoid && !isLive;
  const isPredictable = isInteractive && !isFinal && !isVoid;

  // 1-second timer runs only when card is visible, tab active, and match is open/upcoming.
  useEffect(() => {
    if (isFinal || isVoid || !inView) return;
    if (m.status !== 'open' && m.status !== 'active') return;
    if (!Number.isNaN(startsAtMs) && Date.now() >= startsAtMs) return;

    let timer: number | null = null;
    const start = () => {
      if (timer !== null || document.hidden) return;
      timer = window.setInterval(() => {
        const current = Date.now();
        setNow(current);
        if (!Number.isNaN(startsAtMs) && current >= startsAtMs && timer !== null) {
          window.clearInterval(timer);
          timer = null;
        }
      }, 1000);
    };
    const stop = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else {
        setNow(Date.now());
        start();
      }
    };

    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isFinal, isVoid, inView, m.status, startsAtMs]);

  const localizedTitle = localizeMatchTitle(m.title, lang);
  const kickoffStr = formatLocalKickoff(startsAtDate);
  const numFmt = (n: number) => (isFa ? n.toLocaleString('fa-IR') : String(n));

  // Prediction display formatting
  const rawPred = prediction ?? m.choice;
  const exactMatch = rawPred?.match(/^\s*(\d{1,2})\s*[-:]\s*(\d{1,2})\s*$/);
  let pickText: string | null = null;
  if (rawPred) {
    if (m.prediction_mode === 'exact' && exactMatch) {
      pickText = `${exactMatch[1]}-${exactMatch[2]}`;
    } else if (predictionLabel) {
      pickText = predictionLabel;
    } else if (rawPred === 'home') {
      pickText = isFa ? m.home_team : 'Home';
    } else if (rawPred === 'away') {
      pickText = isFa ? m.away_team : 'Away';
    } else if (rawPred === 'draw') {
      pickText = isFa ? 'مساوی' : 'Draw';
    } else {
      pickText = rawPred;
    }
  }

  // Winners summary
  const winnerItems = cachedWinnersQuery.data?.items ?? [];
  const winnerTotal = cachedWinnersQuery.data?.total ?? m.winner_count ?? 0;
  const canOpenWinners = Boolean(
    onOpenWinners && m.status === 'drawn' && (winnerTotal > 0 || winnerItems.length > 0),
  );

  // Status pill configuration
  let statusVariant: 'final' | 'live' | 'void' | 'open' | 'closed' = 'open';
  let statusLabel = isFa ? 'شروع تا' : 'Starts In';
  if (isFinal) {
    statusVariant = 'final';
    statusLabel = isFa ? 'نتیجه نهایی' : 'Final Score';
  } else if (isVoid) {
    statusVariant = 'void';
    statusLabel = isFa ? 'لغو شد' : 'Void';
  } else if (isLive) {
    statusVariant = 'live';
    statusLabel = isFa ? 'زنده' : 'LIVE';
  } else if (isPredictable) {
    statusVariant = 'open';
    statusLabel = isFa ? 'شروع تا' : 'Starts In';
  } else {
    statusVariant = 'closed';
    statusLabel = isFa ? 'بسته شد' : 'Closed';
  }

  // Bottom hint strip text
  let hintText = '';
  if (isFinal) {
    hintText = isFa ? 'نتیجه نهایی ثبت شد' : 'Final score recorded';
  } else if (isVoid) {
    hintText = isFa ? 'مسابقه لغو شد' : 'Match voided';
  } else if (m.prediction_mode === 'exact') {
    hintText = isFa ? 'حالت: پیش‌بینی نتیجه دقیق' : 'Mode: Exact Score';
  } else {
    hintText = isFa ? 'حالت: پیش‌بینی برد / مساوی / باخت' : 'Mode: Match Outcome';
  }

  return (
    <div
      ref={cardRef}
      dir="ltr"
      className={`fb-card ${isVoid ? 'is-void' : ''} ${drawerOpen ? 'is-drawer-open' : ''}`}
      style={{ '--fb-scale': String(scale) } as React.CSSProperties}
    >
      {/* Stadium background photograph */}
      <img src={stadiumBg} alt="" className="fb-card-bg" aria-hidden="true" draggable={false} />
      <div className="fb-card-scrim" aria-hidden="true" />

      {/* Outer neon broadcast frame & top trophy/banner shield SVG */}
      <svg
        className="fb-card-frame-svg"
        viewBox="0 0 1264 848"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`fb-frame-border-${m.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1F9BFF" />
            <stop offset="28%" stopColor="#4BE2FF" stopOpacity="0.65" />
            <stop offset="50%" stopColor="#72FF3A" stopOpacity="0.85" />
            <stop offset="72%" stopColor="#FF2E6A" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#FF2E6A" />
          </linearGradient>
          <linearGradient id={`fb-rim-bottom-${m.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#72FF3A" />
            <stop offset="16%" stopColor="#1F9BFF" stopOpacity="0.55" />
            <stop offset="50%" stopColor="#39D93B" stopOpacity="0.7" />
            <stop offset="84%" stopColor="#FF2E6A" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#72FF3A" />
          </linearGradient>
          <linearGradient id={`fb-shield-stroke-${m.id}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#72FF3A" stopOpacity="0.7" />
            <stop offset="55%" stopColor="#72FF3A" />
            <stop offset="100%" stopColor="#39D93B" />
          </linearGradient>
          <linearGradient id={`fb-banner-fill-${m.id}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(6, 24, 48, 0.94)" />
            <stop offset="100%" stopColor="rgba(4, 14, 31, 0.96)" />
          </linearGradient>
        </defs>

        {/* Inner curved broadcast panel frame */}
        <path
          d="M92,196 L1172,196 Q1206,196 1206,232 L1206,718 Q1206,762 1158,762 L1116,762 Q1086,784 1044,784 L220,784 Q178,784 148,762 L106,762 Q58,762 58,718 L58,232 Q58,196 92,196 Z"
          fill="rgba(4, 15, 30, 0.48)"
          stroke={`url(#fb-frame-border-${m.id})`}
          strokeWidth="4.5"
        />
        {/* Crisp lime bottom highlight rim */}
        <path
          d="M58,690 L58,718 Q58,762 106,762 L148,762 Q178,784 220,784 L1044,784 Q1086,784 1116,762 L1158,762 Q1206,762 1206,718 L1206,690"
          fill="none"
          stroke={`url(#fb-rim-bottom-${m.id})`}
          strokeWidth="5"
          opacity="0.92"
        />

        {/* Curved top competition banner wing plaque behind slot 1 */}
        <path
          d="M326,158 Q338,142 368,144 L896,144 Q926,142 938,158 L924,202 Q898,256 814,264 L684,268 L632,298 L580,268 L450,264 Q366,256 340,202 Z"
          fill={`url(#fb-banner-fill-${m.id})`}
          stroke="rgba(114, 255, 58, 0.88)"
          strokeWidth="3.5"
        />
        {/* Top subtle white sheen on banner */}
        <path
          d="M366,148 L898,148"
          stroke="rgba(255, 255, 255, 0.35)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Center green-outlined shield plaque behind slot 6 */}
        <path
          d="M472,318 L792,318 Q818,318 820,344 L824,412 Q824,458 784,462 L480,462 Q440,458 440,412 L444,344 Q446,318 472,318 Z"
          fill="rgba(4, 14, 28, 0.88)"
          stroke={`url(#fb-shield-stroke-${m.id})`}
          strokeWidth="4.5"
        />

        {/* 3-compartment telemetry tray behind slot 8 */}
        <rect
          x="94"
          y="568"
          width="1076"
          height="130"
          rx="28"
          fill="rgba(4, 14, 30, 0.82)"
          stroke="rgba(75, 226, 255, 0.16)"
          strokeWidth="2"
        />
        <line
          x1="94"
          y1="566"
          x2="1170"
          y2="566"
          stroke="rgba(114, 255, 58, 0.55)"
          strokeWidth="2.5"
        />
        <line
          x1="486"
          y1="588"
          x2="486"
          y2="678"
          stroke="rgba(114, 255, 58, 0.65)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line
          x1="778"
          y1="588"
          x2="778"
          y2="678"
          stroke="rgba(114, 255, 58, 0.65)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* 4th dark bottom hint bar behind slot 9 */}
        <rect
          x="118"
          y="702"
          width="1028"
          height="62"
          rx="31"
          fill="rgba(3, 12, 26, 0.84)"
          stroke="rgba(148, 163, 184, 0.14)"
          strokeWidth="1.5"
        />
      </svg>

      {/* Top decorative silver trophy above banner plaque */}
      <BroadcastTrophy />

      {/* SLOT 1: Top Competition Banner Plaque (x: 0.340w, y: 0.198h, w: 0.322w, h: 0.114h) */}
      <div className="fb-slot-banner" dir={textDir}>
        <div className="fb-banner-row" dir="ltr">
          <StarballIcon />
          <div className="fb-banner-text" dir={textDir}>
            <span className="fb-banner-title">{localizedTitle}</span>
            <span className="fb-banner-kickoff-wrap" dir="ltr">
              <i className="fb-banner-line" aria-hidden="true" />
              <time className="fb-banner-kickoff" dateTime={m.starts_at}>
                {kickoffStr}
              </time>
              <i className="fb-banner-line" aria-hidden="true" />
            </span>
          </div>
        </div>
      </div>

      {/* SLOT 2: Home Team Crest (center 0.194w, 0.445h, diameter 0.156w) */}
      <div className="fb-slot-crest fb-slot-crest-home">
        <span className="fb-crest-halo fb-crest-halo-home" aria-hidden="true" />
        <div className="fb-crest-circle">
          <BroadcastCrest badge={m.home_badge} teamName={m.home_team} side="home" />
        </div>
      </div>

      {/* SLOT 3: Home Team Name Pill (x: 0.068w, y: 0.576h, w: 0.256w, h: 0.086h) */}
      <div className="fb-slot-team-pill fb-slot-team-home" dir={textDir}>
        <bdi>{m.home_team}</bdi>
      </div>

      {/* SLOT 4: Away Team Crest (center 0.8125w, 0.440h, diameter 0.156w) */}
      <div className="fb-slot-crest fb-slot-crest-away">
        <span className="fb-crest-halo fb-crest-halo-away" aria-hidden="true" />
        <div className="fb-crest-circle">
          <BroadcastCrest badge={m.away_badge} teamName={m.away_team} side="away" />
        </div>
      </div>

      {/* SLOT 5: Away Team Name Pill (x: 0.676w, y: 0.576h, w: 0.256w, h: 0.086h) */}
      <div className="fb-slot-team-pill fb-slot-team-away" dir={textDir}>
        <bdi>{m.away_team}</bdi>
      </div>

      {/* SLOT 6: Center Shield Box (x: 0.354w, y: 0.378h, w: 0.292w, h: 0.162h) */}
      <div className="fb-slot-center" aria-live="polite">
        {isFinal ? (
          <strong className="fb-center-score" dir="ltr">
            <span>{m.home_goals ?? '—'}</span>
            <i>-</i>
            <span>{m.away_goals ?? '—'}</span>
          </strong>
        ) : isVoid ? (
          <span className="fb-center-void" dir={textDir}>
            {isFa ? 'لغو شد' : 'VOID'}
          </span>
        ) : isLive ? (
          <LivePitchCanvas label={isFa ? 'مسابقه در حال برگزاری است' : 'Match live animation'} />
        ) : isUpcoming ? (
          <div className="fb-center-upcoming" dir="ltr">
            <strong className="fb-center-countdown">
              {formatCountdown(Math.max(0, startsAtMs - now))}
            </strong>
            <time className="fb-center-date" dateTime={m.starts_at}>
              {kickoffStr}
            </time>
          </div>
        ) : null}
      </div>

      {/* SLOT 7: Overlapping Status Pill (x: 0.394w, y: 0.542h, w: 0.212w, h: 0.076h) */}
      <div className={`fb-slot-status is-${statusVariant}`} dir={textDir}>
        {statusVariant === 'final' && <FiCheck className="fb-status-icon" aria-hidden="true" />}
        {statusVariant === 'live' && <span className="fb-live-dot" aria-hidden="true" />}
        {(statusVariant === 'open' || statusVariant === 'closed') && (
          <FiClock className="fb-status-icon" aria-hidden="true" />
        )}
        <span>{statusLabel}</span>
      </div>

      {/* SLOT 8: Three-Compartment Telemetry Bar (y: 0.674h, h: 0.148h) */}
      {/* Left Box: Participation & Prize (x: 0.078w, w: 0.302w) */}
      <div className="fb-telemetry-box fb-telemetry-left" dir={textDir}>
        <div className="fb-tel-row">
          <FiUsers className="fb-tel-icon fb-tel-icon-cyan" aria-hidden="true" />
          <span className="fb-tel-text">
            {isFa
              ? `${numFmt(m.participant_count ?? 0)} شرکت‌کننده`
              : `${numFmt(m.participant_count ?? 0)} Joined`}
          </span>
        </div>
        <div className="fb-tel-sub">
          {isFinal
            ? isFa
              ? `برندگان: ${numFmt(m.winner_count ?? 0)}/${numFmt(m.max_winners)}`
              : `Winners: ${numFmt(m.winner_count ?? 0)}/${numFmt(m.max_winners)}`
            : isFa
              ? `حداکثر برنده: ${numFmt(m.max_winners)}`
              : `Max winners: ${numFmt(m.max_winners)}`}
        </div>
        <div className="fb-tel-prize">
          {isFa ? `جایزه: ${formatPrize(m, true)}` : `Prize: ${formatPrize(m, false)}`}
        </div>
      </div>

      {/* Center Box: User's Own Prediction (x: 0.388w, w: 0.224w) */}
      {isPredictable && onToggleDrawer ? (
        <button
          type="button"
          className="fb-telemetry-box fb-telemetry-center is-clickable"
          dir={textDir}
          onClick={onToggleDrawer}
          aria-expanded={drawerOpen}
          aria-label={isFa ? 'باز یا بسته کردن پنل پیش‌بینی' : 'Toggle prediction drawer'}
        >
          <span className="fb-tel-label-cyan">{isFa ? 'پیش‌بینی شما' : 'Your Pick'}</span>
          {pickText ? (
            <strong
              className={`fb-tel-pick ${m.is_winner === true ? 'is-gold' : 'is-white'}`}
              dir={m.prediction_mode === 'exact' && exactMatch ? 'ltr' : textDir}
            >
              {pickText}
            </strong>
          ) : (
            <span className="fb-tel-pick is-lime">{isFa ? 'انتخاب کنید ▾' : 'Pick below ▾'}</span>
          )}
          {m.is_winner !== null && (
            <span className={`fb-tel-result ${m.is_winner ? 'is-win' : 'is-miss'}`}>
              {m.is_winner ? (isFa ? 'برنده!' : 'Winner!') : isFa ? 'عدم برد' : 'Missed'}
            </span>
          )}
        </button>
      ) : (
        <div className="fb-telemetry-box fb-telemetry-center" dir={textDir}>
          <span className="fb-tel-label-cyan">{isFa ? 'پیش‌بینی شما' : 'Your Pick'}</span>
          {pickText ? (
            <strong
              className={`fb-tel-pick ${m.is_winner === true ? 'is-gold' : 'is-white'}`}
              dir={m.prediction_mode === 'exact' && exactMatch ? 'ltr' : textDir}
            >
              {pickText}
            </strong>
          ) : (
            <span className="fb-tel-pick is-muted">—</span>
          )}
          {m.is_winner !== null && (
            <span className={`fb-tel-result ${m.is_winner ? 'is-win' : 'is-miss'}`}>
              {m.is_winner ? (isFa ? 'برنده!' : 'Winner!') : isFa ? 'عدم برد' : 'Missed'}
            </span>
          )}
        </div>
      )}

      {/* Right Box: Winners List (x: 0.620w, w: 0.302w) */}
      {canOpenWinners ? (
        <button
          type="button"
          className="fb-telemetry-box fb-telemetry-right is-clickable"
          dir={textDir}
          onClick={onOpenWinners}
          aria-label={isFa ? 'مشاهده فهرست برندگان' : 'View winners list'}
        >
          <div className="fb-tel-row">
            <FiAward className="fb-tel-icon fb-tel-icon-gold" aria-hidden="true" />
            <span className="fb-tel-label-gold">{isFa ? 'برندگان' : 'Winners'}</span>
          </div>
          {winnerItems.length > 0 ? (
            <>
              <span className="fb-tel-winners-names">
                {winnerItems
                  .slice(0, 2)
                  .map((w) => w.display_name)
                  .join(isFa ? '، ' : ', ')}
              </span>
              <span className="fb-tel-view-all">
                {isFa ? `مشاهده همه (${numFmt(winnerTotal)})` : `View all (${numFmt(winnerTotal)})`}
              </span>
            </>
          ) : (
            <>
              <span className="fb-tel-winners-count">
                {isFa ? `${numFmt(winnerTotal)} برنده` : `${numFmt(winnerTotal)} winner(s)`}
              </span>
              <span className="fb-tel-view-all">{isFa ? 'مشاهده همه' : 'View all'}</span>
            </>
          )}
        </button>
      ) : (
        <div className="fb-telemetry-box fb-telemetry-right" dir={textDir}>
          <div className="fb-tel-row">
            <FiAward className="fb-tel-icon fb-tel-icon-gold" aria-hidden="true" />
            <span className="fb-tel-label-gold">{isFa ? 'برندگان' : 'Winners'}</span>
          </div>
          <span className="fb-tel-sub">
            {isVoid
              ? '—'
              : !isFinal
                ? isFa
                  ? 'پس از نتیجه'
                  : 'After result'
                : isFa
                  ? 'بدون برنده'
                  : 'None'}
          </span>
        </div>
      )}

      {/* SLOT 9: Bottom Hint Strip (x: 0.095w, y: 0.824h, w: 0.810w, h: 0.078h) */}
      <div className="fb-slot-hint" dir={textDir}>
        <span>{hintText}</span>
      </div>
    </div>
  );
}

export default function FootballScoreboard({
  match: m,
  form,
  prediction,
  predictionLabel,
  variant = 'default',
  onToggleDrawer,
  drawerOpen,
  isInteractive,
  onOpenWinners,
}: {
  match: Match;
  form?: string;
  prediction?: string | null;
  predictionLabel?: string | null;
  variant?: 'default' | 'broadcast';
  onToggleDrawer?: () => void;
  drawerOpen?: boolean;
  isInteractive?: boolean;
  onOpenWinners?: () => void;
}) {
  if (variant === 'broadcast') {
    return (
      <BroadcastBoard
        match={m}
        prediction={prediction}
        predictionLabel={predictionLabel}
        onToggleDrawer={onToggleDrawer}
        drawerOpen={drawerOpen}
        isInteractive={isInteractive}
        onOpenWinners={onOpenWinners}
      />
    );
  }

  const [home, away] = prediction?.split('-') ?? [];
  const teams = [
    {
      side: 'home' as const,
      name: m.home_team,
      badge: m.home_badge,
      predicted: home,
    },
    {
      side: 'away' as const,
      name: m.away_team,
      badge: m.away_badge,
      predicted: away,
    },
  ];
  const startsAt = new Date(m.starts_at);

  return (
    <div className="football-scoreboard rounded-xl bg-dark-950/45 px-2 py-3 light:bg-champagne-100/70">
      <div
        dir="ltr"
        className="grid grid-cols-[minmax(0,1fr)_minmax(132px,1.6fr)_minmax(0,1fr)] items-center gap-x-1 gap-y-2 text-center"
      >
        {teams.map((team) => (
          <div
            key={team.side}
            className={`row-span-2 min-w-0 ${team.side === 'home' ? 'col-start-1' : 'col-start-3'}`}
          >
            <div className="flex min-w-0 flex-col items-center gap-1">
              <span className="grid h-11 w-11 place-items-center [&>img]:!h-10 [&>img]:!w-10">
                <Badge badge={team.badge} />
              </span>
              <bdi className="max-w-full truncate text-xs font-medium text-dark-100 sm:text-sm light:text-champagne-900">
                {team.name}
              </bdi>
            </div>
          </div>
        ))}
        <div className="col-start-2 row-start-1 min-w-0">
          <time
            dateTime={m.starts_at}
            className="flex flex-col items-center text-[11px] text-dark-400 sm:text-xs light:text-champagne-700"
          >
            <span>{startsAt.toLocaleDateString('fa-IR')}</span>
            <span>
              {startsAt.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </time>
          <Countdown match={m} />
        </div>
        <div className="col-start-2 row-start-2 flex justify-center pt-2">
          {m.status === 'drawn' ? (
            <strong
              dir="ltr"
              className="inline-flex min-w-24 items-center justify-center rounded-full border border-accent-400/20 bg-gradient-to-r from-accent-500/10 via-accent-500/20 to-accent-500/10 px-6 py-2 text-xl font-bold tabular-nums text-accent-300 shadow-lg shadow-accent-950/20 light:border-champagne-400/70 light:text-champagne-900"
            >
              {m.home_goals} <span className="text-dark-500 light:text-champagne-700">:</span>{' '}
              {m.away_goals}
            </strong>
          ) : m.status === 'void' ? (
            <span className="rounded-full border border-dark-700 px-5 py-1 text-sm text-dark-400 light:border-champagne-300 light:text-champagne-700">
              لغو شد
            </span>
          ) : (
            <span className="rounded-full border border-dark-700 px-5 py-1 text-sm text-dark-500 light:border-champagne-300 light:text-champagne-700">
              VS
            </span>
          )}
        </div>
      </div>
      {form && (
        <div className="mt-3 rounded-xl border border-dark-700 bg-dark-900/60 p-3 light:border-champagne-300/70 light:bg-champagne-100/70">
          <p className="mb-2 text-center text-xs font-semibold text-dark-300 light:text-champagne-800">
            تعداد گل هر تیم
          </p>
          <div dir="ltr" className="grid grid-cols-2 gap-2">
            {teams.map((team) => (
              <div
                key={team.side}
                className="flex min-w-0 flex-col items-center gap-2 rounded-lg border border-dark-700/70 bg-dark-950/50 p-2 light:border-champagne-300/70 light:bg-white/60"
              >
                <bdi className="max-w-full truncate text-center text-xs text-dark-300 light:text-champagne-800">
                  {team.name}
                </bdi>
                <Goals
                  name={team.side}
                  team={team.name}
                  form={form}
                  initial={team.predicted ?? ''}
                />
              </div>
            ))}
          </div>
        </div>
      )}
      {!form && prediction && home != null && away != null && (
        <div className="mt-3 flex items-center justify-center gap-3 rounded-xl border border-accent-500/20 bg-accent-500/5 px-3 py-2">
          <span className="text-xs text-dark-300 light:text-champagne-800">پیش‌بینی شما</span>
          <strong
            dir="ltr"
            className="text-base tabular-nums text-accent-300 light:text-champagne-900"
          >
            {Number(home).toLocaleString('fa-IR')} : {Number(away).toLocaleString('fa-IR')}
          </strong>
        </div>
      )}
    </div>
  );
}
