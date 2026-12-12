import { useState } from 'react';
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
        className="grid h-9 w-8 place-items-center text-dark-400 disabled:opacity-30"
        aria-label={'کم کردن گل ' + team}
        disabled={!Number(value)}
        onClick={() => change(-1)}
      >
        <FiMinus />
      </button>
      <input
        dir="ltr"
        className="w-8 bg-transparent text-center text-base font-bold tabular-nums"
        aria-label={'تعداد گل ' + team}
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
        className="grid h-9 w-8 place-items-center text-accent-400 disabled:opacity-30"
        aria-label={'افزودن گل ' + team}
        disabled={Number(value) >= 99}
        onClick={() => change(1)}
      >
        <FiPlus />
      </button>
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
      score: m.home_goals,
      predicted: home,
    },
    {
      side: 'away' as const,
      name: m.away_team,
      badge: m.away_badge,
      score: m.away_goals,
      predicted: away,
    },
  ];
  return (
    <div className="football-scoreboard rounded-xl bg-dark-950/45 px-2 py-3">
      <div
        dir="rtl"
        className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-center"
      >
        {teams.map((team) => (
          <div
            key={team.side}
            className={
              'min-w-0 ' +
              (team.side === 'home' ? 'col-start-3 row-start-1' : 'col-start-1 row-start-1')
            }
          >
            <div className="flex min-w-0 flex-col items-center gap-1">
              <span className="grid h-8 w-8 place-items-center [&>img]:!h-7 [&>img]:!w-7">
                <Badge badge={team.badge} />
              </span>
              <bdi className="max-w-full truncate text-xs font-medium sm:text-sm">{team.name}</bdi>
              {form ? (
                <Goals
                  name={team.side}
                  team={team.name}
                  form={form}
                  initial={team.predicted ?? ''}
                />
              ) : (
                team.predicted !== undefined &&
                team.predicted !== null && (
                  <span className="rounded-full bg-accent-500/10 px-2 py-0.5 text-xs text-accent-300">
                    پیش‌بینی {Number(team.predicted).toLocaleString('fa-IR')}
                  </span>
                )
              )}
              {m.status === 'drawn' && (
                <span className="rounded-full bg-dark-800 px-2 py-0.5 text-xs text-dark-300">
                  نهایی {team.score?.toLocaleString('fa-IR')}
                </span>
              )}
            </div>
          </div>
        ))}
        <div className="col-start-2 row-start-1 flex min-w-[2rem] flex-col items-center justify-center">
          {m.status === 'drawn' ? (
            <strong
              dir="ltr"
              className="whitespace-nowrap text-lg font-bold tabular-nums text-accent-300"
            >
              {m.home_goals} <span className="text-dark-500">:</span> {m.away_goals}
            </strong>
          ) : (
            <span className="text-sm text-dark-500">VS</span>
          )}
        </div>
      </div>
      {prediction && (
        <p className="mt-2 text-center text-[11px] text-dark-400">پیش‌بینی ثبت‌شدهٔ شما</p>
      )}
      {m.status === 'drawn' && (
        <p className="mt-2 text-center text-[11px] text-dark-400">نتیجهٔ نهایی مسابقه</p>
      )}
    </div>
  );
}
