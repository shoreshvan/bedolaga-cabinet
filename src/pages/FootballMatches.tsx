import { useParams, Link } from 'react-router';
import FootballScoreboard from './FootballScoreboard';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FiAward, FiCheck, FiEdit2, FiSave, FiX } from 'react-icons/fi';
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
    <article className="football-actions relative overflow-hidden rounded-2xl border border-dark-700/80 bg-gradient-to-br from-dark-900 via-dark-900 to-dark-950 p-4 shadow-xl shadow-black/20 transition-colors hover:border-dark-600">
      <header className="space-y-1">
        <h3 className="text-lg font-bold">{m.title || teams.map((t) => t.name).join(' ـ ')}</h3>
        <time className="text-sm text-dark-400">
          {new Date(m.starts_at).toLocaleString('fa-IR')}
        </time>
      </header>
      <FootballScoreboard
        match={m}
        form={editing && can && m.prediction_mode === 'exact' ? `football-pick-${m.id}` : undefined}
        prediction={m.prediction_mode === 'exact' ? m.choice : null}
      />
      <p className="text-sm text-dark-400">
        {m.max_winners} برنده · هر نفر {m.prize_value}{' '}
        {m.prize_type === 'subscription'
          ? 'روز اشتراک هدیه'
          : m.prize_type === 'days'
            ? 'روز اضافه'
            : 'گیگابایت'}
      </p>
      {m.choice && m.prediction_mode !== 'exact' && (
        <p className="flex items-center gap-2">
          <FiCheck />
          پیش‌بینی ثبت‌شده <b dir="auto">{label(m.choice)}</b>
        </p>
      )}
      {withdraw.isError && <p role="alert">انصراف ثبت نشد. مهلت مسابقه را بررسی کنید.</p>}
      {m.status === 'drawn' ? (
        m.is_winner ? (
          <div className="flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200 light:border-champagne-400/70 light:bg-champagne-200/70 light:text-champagne-900">
            <FiAward className="h-5 w-5 shrink-0" />
            <span>
              برنده شدید
              {m.reward_status === 'delivered'
                ? ' · جایزه تحویل شد'
                : ' · جایزه در انتظار تحویل است'}
            </span>
          </div>
        ) : m.choice ? (
          <p className="text-sm text-dark-400">این بار برنده نشدید.</p>
        ) : null
      ) : !can ? (
        <p>{m.status === 'void' ? 'مسابقه لغو شد' : 'ثبت پیش‌بینی بسته است'}</p>
      ) : !editing ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            className="btn-primary"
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
        </div>
      ) : (
        <form
          id={`football-pick-${m.id}`}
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
          {m.prediction_mode !== 'exact' && (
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
  const { matchId } = useParams();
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
    queryKey: matchId ? ['football-matches', matchId] : ['football-matches'],
    queryFn: async () =>
      (await client.get<Match[]>('/cabinet/football/matches', { params: { match_id: matchId } }))
        .data,
    retry: false,
    refetchInterval: 30000,
  });
  if (q.isError && (q.error as { response?: { status: number } }).response?.status === 404)
    return showEmpty ? (
      <p className="card col-span-full py-8 text-center text-dark-400">مسابقه‌ای در دسترس نیست.</p>
    ) : null;
  return (
    <section dir="rtl" className="contents">
      {matchId && (
        <Link className="btn-ghost" to="/contests">
          همهٔ مسابقه‌ها
        </Link>
      )}
      <div className="col-span-full flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <GamepadIcon className="h-5 w-5 text-accent-400" />
          پیش‌بینی فوتبال
        </h2>
        {alerts.data?.available && (
          <button
            type="button"
            className="btn-ghost !px-2 !py-1 !text-xs"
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
              ? matchId
                ? 'این مسابقه در دسترس نیست.'
                : 'هنوز مسابقه‌ای ثبت نشده است.'
              : null
            : q.data.map((m) => <MatchCard key={m.id} m={m} />)}
    </section>
  );
}

export function FootballMatchPage() {
  return <FootballMatches showEmpty />;
}
