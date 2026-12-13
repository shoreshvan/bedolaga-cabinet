import { useEffect, useState } from 'react';
import { FiMinus, FiPlus } from 'react-icons/fi';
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

export default function FootballScoreboard({
  match: m,
  form,
  prediction,
}: {
  match: Match;
  form?: string;
  prediction?: string | null;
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
