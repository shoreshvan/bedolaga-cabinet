import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import client from '../api/client';

type Choice = string;
interface Match {
  id: number;
  home_team: string;
  away_team: string;
  starts_at: string;
  prediction_mode: 'outcome' | 'exact';
  choice: Choice | null;
  can_predict: boolean;
  status: string;
  prize_value: number;
  prize_type: string;
  max_winners: number;
  home_goals: number | null;
  away_goals: number | null;
  is_winner: boolean | null;
  reward_status: string | null;
}

export default function FootballMatches() {
  const cache = useQueryClient();
  const key = ['football-matches'];
  const matches = useQuery({
    queryKey: key,
    queryFn: async () => (await client.get<Match[]>('/cabinet/football/matches')).data,
    retry: false,
  });
  const pick = useMutation({
    mutationFn: ({ id, choice }: { id: number; choice: Choice }) =>
      client.put(`/cabinet/football/matches/${id}/prediction`, { choice }),
    onSettled: () => cache.invalidateQueries({ queryKey: key }),
  });
  if (!matches.data?.length) return null;
  return (
    <section dir="rtl" className="space-y-3">
      <h2 className="text-xl font-bold">پیش‌بینی فوتبال</h2>
      {matches.data.map((m) => (
        <article key={m.id} className="card space-y-2">
          <h3>
            {m.home_team} ـ {m.away_team}
          </h3>
          <p>
            {new Date(m.starts_at).toLocaleString('fa-IR')} · {m.max_winners} برنده، هر نفر{' '}
            {m.prize_value}{' '}
            {m.prize_type === 'subscription'
              ? 'روز اشتراک هدیه'
              : m.prize_type === 'days'
                ? 'روز اشتراک'
                : 'گیگابایت'}
          </p>
          {m.status === 'drawn' ? (
            <p>
              نتیجه {m.home_goals} ـ {m.away_goals}{' '}
              {m.is_winner
                ? m.reward_status === 'delivered'
                  ? ' · جایزه تحویل شد'
                  : ' · برنده شدید، در انتظار جایزه'
                : ''}
            </p>
          ) : (
            <p>
              {m.status === 'void'
                ? 'مسابقه لغو شد'
                : m.can_predict
                  ? 'تا پنج دقیقه قبل از شروع قابل ویرایش است'
                  : 'مهلت پیش‌بینی تمام شد'}
            </p>
          )}
          {m.prediction_mode === 'exact' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                pick.mutate({ id: m.id, choice: `${f.get('home')}-${f.get('away')}` });
              }}
            >
              <p>پیش‌بینی ثبت‌شده: {m.choice ?? '—'}</p>
              <label>
                گل میزبان{' '}
                <input
                  name="home"
                  type="number"
                  required
                  min="0"
                  max="99"
                  disabled={!m.can_predict}
                />
              </label>
              <label>
                گل مهمان{' '}
                <input
                  name="away"
                  type="number"
                  required
                  min="0"
                  max="99"
                  disabled={!m.can_predict}
                />
              </label>
              <button disabled={!m.can_predict || pick.isPending}>ثبت نتیجه دقیق</button>
            </form>
          ) : (
            <div className="flex flex-wrap gap-2">
              {(['home', 'draw', 'away'] as const).map((c) => (
                <button
                  key={c}
                  className="rounded border px-3 py-1"
                  aria-pressed={m.choice === c}
                  disabled={!m.can_predict || pick.isPending}
                  onClick={() => pick.mutate({ id: m.id, choice: c })}
                >
                  {m.choice === c ? '✓ ' : ''}
                  {c === 'home' ? 'برد میزبان' : c === 'away' ? 'برد مهمان' : 'مساوی'}
                </button>
              ))}
            </div>
          )}
        </article>
      ))}
      {pick.isError && <p role="alert">پیش‌بینی ثبت نشد. وضعیت مسابقه را بررسی کنید.</p>}
    </section>
  );
}
