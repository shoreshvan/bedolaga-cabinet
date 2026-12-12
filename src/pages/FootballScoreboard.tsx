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
      className="inline-flex max-w-full items-center rounded-xl border border-dark-600"
    >
      <button
        type="button"
        className="grid h-10 w-8 place-items-center text-dark-400 disabled:opacity-30"
        aria-label={`کم کردن گل ${team}`}
        disabled={!Number(value)}
        onClick={() => change(-1)}
      >
        <FiMinus />
      </button>
      <input
        dir="ltr"
        className="w-8 min-w-0 bg-transparent text-center text-lg font-bold tabular-nums"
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
        className="grid h-10 w-8 place-items-center text-accent-400 disabled:opacity-30"
        aria-label={`افزودن گل ${team}`}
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
  const scores = prediction?.split('-');
  return (
    <div dir="rtl" className="grid grid-cols-2 items-start gap-x-4 gap-y-2 py-2 text-center">
      {(['home', 'away'] as const).map((side, i) => {
        const team = side === 'home' ? m.home_team : m.away_team;
        const badge = side === 'home' ? m.home_badge : m.away_badge;
        return (
          <div
            key={side}
            className="row-span-2 grid min-w-0 grid-rows-subgrid justify-items-center gap-2"
          >
            <div className="flex min-w-0 flex-col items-center gap-1.5">
              <span className="grid h-14 w-14 place-items-center [&>img]:h-full [&>img]:w-full">
                <Badge badge={badge} />
              </span>
              <bdi className="break-words text-sm font-semibold">{team}</bdi>
            </div>
            <div className="space-y-1">
              {form ? (
                <Goals name={side} team={team} form={form} initial={scores?.[i] ?? ''} />
              ) : (
                scores && (
                  <p className="text-sm text-dark-400">
                    پیش‌بینی شما{' '}
                    <strong className="text-lg text-accent-400">
                      {Number(scores[i]).toLocaleString('fa-IR')}
                    </strong>
                  </p>
                )
              )}
              {m.status === 'drawn' && (
                <p className="text-sm">
                  نتیجهٔ نهایی{' '}
                  <b>{(side === 'home' ? m.home_goals : m.away_goals)?.toLocaleString('fa-IR')}</b>
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
