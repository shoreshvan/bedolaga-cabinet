import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FiCheck, FiEdit2, FiSave, FiX } from 'react-icons/fi';
import { useNativeDialog } from '../platform/hooks/useNativeDialog';
import { GamepadIcon } from '@/components/icons';
import client from '../api/client';
import { Badge, type Match } from './footballTeams';
function MatchCard({ m }: { m: Match }) {
  const cache = useQueryClient();
  const [editing, setEditing] = useState(false),
    [choice, setChoice] = useState('');
  const [original, setOriginal] = useState<string | null>(null);
  const pick = useMutation({
    mutationFn: (value: string) =>
      client.put(`/cabinet/football/matches/${m.id}/prediction`, {
        choice: value,
        previous_choice: original,
      }),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ['football-matches'] });
      setEditing(false);
    },
    onError: () => cache.invalidateQueries({ queryKey: ['football-matches'] }),
  });
  const { confirm } = useNativeDialog();
  const withdraw = useMutation({
    mutationFn: () => client.delete(`/cabinet/football/matches/${m.id}/prediction`),
    onSettled: () => cache.invalidateQueries({ queryKey: ['football-matches'] }),
  });
  const teams = [
    { id: 'home', name: m.home_team, badge: m.home_badge },
    { id: 'away', name: m.away_team, badge: m.away_badge },
  ];
  const label = (v: string) => teams.find((t) => t.id === v)?.name ?? (v === 'draw' ? 'مساوی' : v);
  const can = m.can_predict && Date.now() < Date.parse(m.starts_at) - 300000;
  return (
    <article className="card space-y-4 p-4">
      <header className="space-y-1">
        <h3 className="text-lg font-bold">{m.title || teams.map((t) => t.name).join(' ـ ')}</h3>
        <time className="text-sm text-dark-400">
          {new Date(m.starts_at).toLocaleString('fa-IR')}
        </time>
      </header>
      <div className="grid grid-cols-2 gap-3">
        {teams.map((t) => (
          <div
            key={t.id}
            className="flex items-center justify-center gap-2 rounded-xl border border-dark-700 p-3"
          >
            <Badge badge={t.badge} />
            {t.name}
          </div>
        ))}
      </div>
      <p>
        {m.max_winners} برنده · هر نفر {m.prize_value}{' '}
        {m.prize_type === 'subscription'
          ? 'روز اشتراک هدیه'
          : m.prize_type === 'days'
            ? 'روز اضافه'
            : 'گیگابایت'}
      </p>
      {m.choice && (
        <p className="flex items-center gap-2">
          <FiCheck />
          پیش‌بینی ثبت‌شده <b dir="auto">{label(m.choice)}</b>
        </p>
      )}
      {can && m.choice && !editing && (
        <button
          className="btn-ghost text-error-400"
          disabled={withdraw.isPending}
          onClick={async () => {
            if (await confirm('از این مسابقه انصراف می‌دهید؟ پیش‌بینی ثبت‌شده حذف می‌شود.'))
              withdraw.mutate();
          }}
        >
          <FiX />
          انصراف از مسابقه
        </button>
      )}
      {withdraw.isError && <p role="alert">انصراف ثبت نشد. مهلت مسابقه را بررسی کنید.</p>}
      {m.status === 'drawn' ? (
        <p>
          نتیجهٔ نهایی {m.home_team} {m.home_goals} ـ {m.away_goals} {m.away_team}{' '}
          {m.is_winner
            ? m.reward_status === 'delivered'
              ? '· جایزه تحویل شد'
              : '· برنده شدید، در انتظار تحویل'
            : m.choice
              ? '· برنده نشدید'
              : ''}
        </p>
      ) : !can ? (
        <p>{m.status === 'void' ? 'مسابقه لغو شد' : 'ثبت پیش‌بینی بسته است'}</p>
      ) : !editing ? (
        <button
          className="btn-primary w-full"
          disabled={withdraw.isPending}
          onClick={() => {
            pick.reset();
            setOriginal(m.choice);
            setChoice(m.choice ?? '');
            setEditing(true);
          }}
        >
          <FiEdit2 />
          {m.choice ? 'ویرایش پیش‌بینی' : 'ثبت پیش‌بینی'}
        </button>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            pick.mutate(
              m.prediction_mode === 'exact'
                ? `${String(f.get('home'))}-${String(f.get('away'))}`
                : choice,
            );
          }}
        >
          <h4 className="font-semibold">{m.choice ? 'ویرایش پیش‌بینی ثبت‌شده' : 'پیش‌بینی جدید'}</h4>
          {m.prediction_mode === 'exact' ? (
            <div className="grid grid-cols-2 gap-3">
              {teams.map((t, i) => (
                <label key={t.id}>
                  گل {t.name}
                  <input
                    className="input"
                    type="number"
                    min={0}
                    max={99}
                    name={t.id}
                    required
                    defaultValue={m.choice?.split('-')[i] ?? ''}
                  />
                </label>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {[teams[0], { id: 'draw', name: 'مساوی', badge: null }, teams[1]].map((t) => (
                <button
                  type="button"
                  className={choice === t.id ? 'btn-primary' : 'btn-secondary'}
                  aria-pressed={choice === t.id}
                  key={t.id}
                  onClick={() => setChoice(t.id)}
                >
                  {t.badge && <Badge badge={t.badge} />} {t.name}
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <button
              className="btn-primary"
              disabled={pick.isPending || (m.prediction_mode !== 'exact' && !choice)}
            >
              <FiSave />
              {m.choice ? 'ذخیرهٔ تغییرات' : 'تأیید پیش‌بینی'}
            </button>
            <button
              type="button"
              disabled={pick.isPending}
              className="btn-ghost"
              onClick={() => setEditing(false)}
            >
              <FiX />
              بستن ویرایش
            </button>
          </div>
        </form>
      )}
      {pick.isError && <p role="alert">ثبت نشد. پیش‌بینی فعلی و مهلت مسابقه را بررسی کنید.</p>}
    </article>
  );
}
export default function FootballMatches({ showEmpty = false }: { showEmpty?: boolean }) {
  const alerts = useQuery({
    queryKey: ['football-alerts'],
    queryFn: async () =>
      (await client.get<{ enabled: boolean; available: boolean }>('/cabinet/football/alerts')).data,
    retry: false,
  });
  const changeAlerts = useMutation({
    mutationFn: (enabled: boolean) => client.put('/cabinet/football/alerts', { enabled }),
    onSuccess: () => alerts.refetch(),
  });
  const q = useQuery({
    queryKey: ['football-matches'],
    queryFn: async () => (await client.get<Match[]>('/cabinet/football/matches')).data,
    retry: false,
    refetchInterval: 30000,
  });
  if (q.isError && (q.error as { response?: { status: number } }).response?.status === 404)
    return showEmpty ? (
      <p className="card col-span-full py-8 text-center text-dark-400">مسابقه‌ای در دسترس نیست.</p>
    ) : null;
  return (
    <section dir="rtl" className="contents">
      <div className="col-span-full flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <GamepadIcon className="h-5 w-5 text-accent-400" />
          پیش‌بینی فوتبال
        </h2>
        {alerts.data?.available && (
          <button
            type="button"
            className="btn-secondary"
            disabled={changeAlerts.isPending}
            onClick={() => changeAlerts.mutate(!alerts.data.enabled)}
          >
            {alerts.data.enabled ? '🔕 خاموش کردن اعلان مسابقه‌ها' : '🔔 اطلاع از مسابقه‌های جدید'}
          </button>
        )}
      </div>
      {changeAlerts.isError && <p role="alert">تغییر اعلان ذخیره نشد.</p>}
      {q.isLoading
        ? 'در حال دریافت مسابقه‌ها…'
        : q.isError
          ? 'دریافت مسابقه‌ها ناموفق بود.'
          : !q.data?.length
            ? showEmpty
              ? 'هنوز مسابقه‌ای ثبت نشده است.'
              : null
            : q.data.map((m) => <MatchCard key={m.id} m={m} />)}
    </section>
  );
}
