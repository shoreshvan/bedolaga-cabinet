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
      predicted: home,
    },
    {
      side: 'away' as const,
      name: m.away_team,
      badge: m.away_badge,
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
      {form && (
        <div className="mt-3 rounded-xl border border-dark-700 bg-dark-900/60 p-3">
          <p className="mb-2 text-center text-xs font-semibold text-dark-300">تعداد گل هر تیم</p>
          <div dir="rtl" className="grid grid-cols-2 gap-2">
            {teams.map((team) => (
              <div
                key={team.side}
                className="flex min-w-0 flex-col items-center gap-2 rounded-lg border border-dark-700/70 bg-dark-950/50 p-2"
              >
                <bdi className="max-w-full truncate text-center text-xs text-dark-300">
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
          <span className="text-xs text-dark-300">پیش‌بینی شما</span>
          <strong dir="ltr" className="text-base tabular-nums text-accent-300">
            {Number(home).toLocaleString('fa-IR')} : {Number(away).toLocaleString('fa-IR')}
          </strong>
        </div>
      )}
    </div>
  );
}
