import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { FiAward, FiCheck, FiClock, FiMinus, FiPlus, FiUsers } from 'react-icons/fi';
import stadiumBg from '../assets/football-stadium-bg.jpg';
import stadiumWinnerGoldBg from '../assets/football-stadium-winner-gold-bg.jpg';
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

  // Fetch public winners automatically once a match is drawn so names show on the card
  // and stay cached for instant opening inside the winners modal.
  const cachedWinnersQuery = useQuery<PublicWinnerList>({
    queryKey: ['football-public-winners', m.id],
    queryFn: async () =>
      (await client.get<PublicWinnerList>(`/cabinet/football/matches/${m.id}/winners`)).data,
    enabled: m.status === 'drawn',
    staleTime: 60_000,
    retry: false,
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
  const isWinnerCard = m.status === 'drawn' && m.is_winner === true;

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
  const winnerTotal = cachedWinnersQuery.data?.total ?? m.winner_count ?? winnerItems.length;
  const hasWinnerInfo = winnerItems.length > 0 || winnerTotal > 0;
  const canOpenWinners = Boolean(
    onOpenWinners && m.status === 'drawn' && (hasWinnerInfo || cachedWinnersQuery.isError),
  );

  // Status pill configuration
  let statusVariant: 'winner' | 'final' | 'live' | 'void' | 'open' | 'closed' = 'open';
  let statusLabel = isFa ? 'شروع تا' : 'Starts In';
  if (isWinnerCard) {
    statusVariant = 'winner';
    statusLabel = isFa ? 'برنده شدید!' : 'You Won!';
  } else if (isFinal) {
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
  if (isWinnerCard) {
    hintText =
      m.reward_status === 'delivered'
        ? isFa
          ? 'تبریک! پیش‌بینی شما درست بود و جایزه به حسابتان اضافه شد'
          : 'Congrats! Your pick won and your prize has been delivered!'
        : isFa
          ? 'تبریک! شما برنده شدید — جایزه‌تان در صف تحویل است'
          : 'Congrats! You won — your prize is pending delivery!';
  } else if (isFinal) {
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
      className={`fb-card ${isVoid ? 'is-void' : ''} ${isWinnerCard ? 'is-winner' : ''} ${drawerOpen ? 'is-drawer-open' : ''}`}
      style={{ '--fb-scale': String(scale) } as React.CSSProperties}
    >
      {/* Exact 1:1 cleaned broadcast stadium template artwork */}
      <img
        src={isWinnerCard ? stadiumWinnerGoldBg : stadiumBg}
        alt=""
        className="fb-card-bg"
        aria-hidden="true"
        draggable={false}
      />
      {isWinnerCard && <span className="fb-winner-shimmer" aria-hidden="true" />}

      {/* SLOT 1: Top Competition Banner Plaque (title only; date/time shown inside center shield) */}
      <div className="fb-slot-banner" dir={textDir}>
        <div className="fb-banner-text" dir={textDir}>
          <span className="fb-banner-title">{localizedTitle}</span>
        </div>
      </div>

      {/* SLOT 2: Home Team Crest (dead-center inside artwork's left electric-blue halo ring) */}
      <div className="fb-slot-crest fb-slot-crest-home">
        <div className="fb-crest-circle">
          <BroadcastCrest badge={m.home_badge} teamName={m.home_team} side="home" />
        </div>
      </div>

      {/* SLOT 3: Home Team Name Pill (inside artwork's left dark blue-rimmed pill) */}
      <div className="fb-slot-team-pill fb-slot-team-home" dir={textDir}>
        <bdi>{m.home_team}</bdi>
      </div>

      {/* SLOT 4: Away Team Crest (dead-center inside artwork's right crimson-pink halo ring) */}
      <div className="fb-slot-crest fb-slot-crest-away">
        <div className="fb-crest-circle">
          <BroadcastCrest badge={m.away_badge} teamName={m.away_team} side="away" />
        </div>
      </div>

      {/* SLOT 5: Away Team Name Pill (inside artwork's right dark red-rimmed pill) */}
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
        {statusVariant === 'winner' && <FiAward className="fb-status-icon" aria-hidden="true" />}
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
              ? `برندگان: ${numFmt(winnerTotal)}/${numFmt(m.max_winners)}`
              : `Winners: ${numFmt(winnerTotal)}/${numFmt(m.max_winners)}`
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
          ) : cachedWinnersQuery.isError ? (
            <>
              <span className="fb-tel-sub">{isFa ? 'خطا در دریافت' : 'Load failed'}</span>
              <span className="fb-tel-view-all">{isFa ? 'تلاش دوباره' : 'Retry'}</span>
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
                : m.status === 'drawn' && cachedWinnersQuery.isPending
                  ? isFa
                    ? 'در حال دریافت…'
                    : 'Loading…'
                  : isFa
                    ? 'بدون برنده'
                    : 'None'}
          </span>
        </div>
      )}

      {/* SLOT 9: Bottom Hint Strip (x: 0.095w, y: 0.824h, w: 0.810w, h: 0.078h) */}
      <div className="fb-slot-hint" dir={textDir}>
        {isWinnerCard && <FiAward className="fb-hint-award-icon" aria-hidden="true" />}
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
