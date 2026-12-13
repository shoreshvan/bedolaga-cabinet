import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FiAward, FiChevronDown, FiMinus, FiPlus, FiUsers } from 'react-icons/fi';
import client from '../api/client';
import { Badge, type Match } from './footballTeams';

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

interface PublicWinnerList {
  items: { display_name: string }[];
  total: number;
}

function WinnersPanel({ match }: { match: Match }) {
  const [expanded, setExpanded] = useState(false);
  const winners = useQuery({
    queryKey: ['football-public-winners', match.id],
    queryFn: async () =>
      (await client.get<PublicWinnerList>('/cabinet/football/matches/' + match.id + '/winners'))
        .data,
    enabled: expanded && match.status === 'drawn',
    retry: false,
  });

  return (
    <section className="football-broadcast-panel football-broadcast-winners" dir="rtl">
      <div className="football-broadcast-panel-heading">
        <span className="flex items-center gap-2">
          <FiAward aria-hidden />
          برندگان
        </span>
        <b>{match.status === 'drawn' ? (match.winner_count ?? 0).toLocaleString('fa-IR') : '—'}</b>
      </div>
      {match.status !== 'drawn' ? (
        <p className="football-broadcast-panel-empty">
          پس از ثبت نتیجه و قرعه‌کشی نمایش داده می‌شوند.
        </p>
      ) : (
        <details
          className="football-winner-disclosure"
          onToggle={(event) => setExpanded(event.currentTarget.open)}
        >
          <summary>
            <span>مشاهدهٔ فهرست برندگان</span>
            <FiChevronDown aria-hidden />
          </summary>
          {expanded && winners.isPending ? (
            <p className="football-broadcast-panel-empty">در حال دریافت فهرست…</p>
          ) : expanded && winners.isError ? (
            <p className="football-winner-error" role="alert">
              دریافت فهرست ممکن نشد.{' '}
              <button type="button" onClick={() => void winners.refetch()}>
                تلاش دوباره
              </button>
            </p>
          ) : expanded && winners.data?.items.length ? (
            <ol className="football-winner-list">
              {winners.data.items.map((winner, index) => (
                <li key={winner.display_name + '-' + index}>{winner.display_name}</li>
              ))}
            </ol>
          ) : expanded ? (
            <p className="football-broadcast-panel-empty">برای این مسابقه برنده‌ای ثبت نشده است.</p>
          ) : null}
        </details>
      )}
    </section>
  );
}

function AnimatedPitch() {
  return (
    <div
      className="football-live-pitch"
      role="img"
      aria-label="نمایش متحرک مسابقه تا ثبت نتیجه نهایی"
    >
      <span className="football-pitch-player football-pitch-player-blue" />
      <span className="football-pitch-player football-pitch-player-blue football-pitch-player-blue-alt" />
      <span className="football-pitch-player football-pitch-player-gold" />
      <span className="football-pitch-player football-pitch-player-gold football-pitch-player-gold-alt" />
      <span className="football-pitch-ball" aria-hidden="true">
        ⚽
      </span>
      <span className="football-live-pitch-label">در انتظار نتیجه نهایی</span>
    </div>
  );
}

export default function FootballScoreboard({
  match: m,
  form,
  prediction,
  predictionLabel,
  variant = 'default',
}: {
  match: Match;
  form?: string;
  prediction?: string | null;
  predictionLabel?: string | null;
  variant?: 'default' | 'broadcast';
}) {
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
  if (variant === 'broadcast') {
    const predictedScore = prediction?.match(/^\s*(\d{1,2})\s*[-:]\s*(\d{1,2})\s*$/);
    return (
      <div className="football-scoreboard-cinematic">
        <div className="football-broadcast-main" dir="ltr">
          {teams.map((team) => (
            <div
              key={team.side}
              className={'football-broadcast-team football-broadcast-team-' + team.side}
              dir="rtl"
            >
              <span className="football-badge-frame">
                <Badge badge={team.badge} />
              </span>
              <bdi>{team.name}</bdi>
            </div>
          ))}
          <div className="football-broadcast-kickoff" dir="rtl">
            <time dateTime={m.starts_at}>
              <span>تاریخ برگزاری</span>
              <b>{startsAt.toLocaleDateString('fa-IR')}</b>
              <b>{startsAt.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}</b>
            </time>
            {m.status !== 'void' && <Countdown match={m} />}
          </div>
          <div className="football-broadcast-center" aria-live="polite">
            {m.status === 'drawn' ? (
              <div className="football-final-score">
                <span>نتیجه نهایی</span>
                <strong dir="ltr">
                  {m.home_goals?.toLocaleString('fa-IR') ?? '—'}
                  <i>–</i>
                  {m.away_goals?.toLocaleString('fa-IR') ?? '—'}
                </strong>
              </div>
            ) : m.status === 'void' ? (
              <span className="football-match-void">مسابقه لغو شد</span>
            ) : (
              <AnimatedPitch />
            )}
          </div>
        </div>

        <div className="football-broadcast-panels" dir="ltr">
          <section className="football-broadcast-panel football-user-prediction" dir="rtl">
            <div className="football-broadcast-panel-heading">
              <span>پیش‌بینی شما</span>
            </div>
            {m.prediction_mode === 'exact' && predictedScore ? (
              <strong className="football-broadcast-prediction-score" dir="ltr">
                {Number(predictedScore[1]).toLocaleString('fa-IR')}
                <i>–</i>
                {Number(predictedScore[2]).toLocaleString('fa-IR')}
              </strong>
            ) : predictionLabel ? (
              <strong className="football-broadcast-prediction-label">{predictionLabel}</strong>
            ) : (
              <p className="football-broadcast-panel-empty">هنوز پیش‌بینی ثبت نکرده‌اید.</p>
            )}
          </section>
          <WinnersPanel match={m} />
        </div>

        <div className="football-broadcast-participants" dir="rtl">
          <FiUsers aria-hidden />
          <span>شرکت‌کنندگان</span>
          <strong>{(m.participant_count ?? 0).toLocaleString('fa-IR')}</strong>
          <span>نفر</span>
        </div>

        {form && (
          <div className="mt-3 rounded-xl border border-white/10 bg-slate-950/45 p-3 light:border-champagne-300/70 light:bg-white/70">
            <p className="mb-2 text-center text-xs font-semibold text-slate-200 light:text-champagne-800">
              تعداد گل هر تیم
            </p>
            <div dir="ltr" className="grid grid-cols-2 gap-2">
              {teams.map((team) => (
                <div
                  key={team.side}
                  className="flex min-w-0 flex-col items-center gap-2 rounded-lg border border-white/10 bg-slate-950/40 p-2 light:border-champagne-300/70 light:bg-white/60"
                >
                  <bdi className="max-w-full truncate text-center text-xs text-slate-200 light:text-champagne-800">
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
      </div>
    );
  }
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
