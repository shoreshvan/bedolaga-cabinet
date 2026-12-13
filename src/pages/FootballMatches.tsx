import { useParams, Link } from 'react-router';
import FootballScoreboard from './FootballScoreboard';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FiAward, FiCheck, FiEdit2, FiSave, FiX } from 'react-icons/fi';
import { useNativeDialog } from '../platform/hooks/useNativeDialog';
import { GamepadIcon } from '@/components/icons';
import client from '../api/client';
import { Badge, type Match } from './footballTeams';

interface MatchPage {
  items: Match[];
  total: number;
}

const MATCH_PAGE_SIZE = 10;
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
  const prize =
    m.prize_type === 'subscription'
      ? 'اشتراک هدیه'
      : m.prize_type === 'days'
        ? `${m.prize_value.toLocaleString('fa-IR')} روز اضافه برای هر نفر`
        : `${m.prize_value.toLocaleString('fa-IR')} گیگابایت برای هر نفر`;
  return (
    <div className="space-y-2">
      <h3 className="text-center text-base font-bold text-dark-50 sm:text-lg light:text-champagne-900">
        {m.title || teams.map((t) => t.name).join(' ـ ')}
      </h3>
      <article className="football-actions relative overflow-hidden rounded-2xl border border-dark-700/80 bg-gradient-to-br from-dark-900 via-dark-900 to-dark-950 p-4 shadow-xl shadow-black/20 transition-colors hover:border-dark-600 light:border-champagne-300/60 light:from-champagne-100/70 light:via-champagne-100/70 light:to-champagne-200/50 light:shadow-champagne-950/5">
        <FootballScoreboard
          match={m}
          form={
            editing && can && m.prediction_mode === 'exact' ? `football-pick-${m.id}` : undefined
          }
          prediction={m.prediction_mode === 'exact' ? m.choice : null}
        />
        <div className="my-3 space-y-1 rounded-xl border border-dark-700/70 bg-dark-950/40 px-3 py-2 text-sm light:border-champagne-300/60 light:bg-champagne-200/40">
          <p>
            <span className="text-dark-400 light:text-champagne-700">برنده:</span>{' '}
            <b>{m.max_winners.toLocaleString('fa-IR')} نفر</b>
          </p>
          <p>
            <span className="text-dark-400 light:text-champagne-700">جایزه:</span> <b>{prize}</b>
          </p>
        </div>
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
    </div>
  );
}
export default function FootballMatches({ showEmpty = false }: { showEmpty?: boolean }) {
  const { matchId } = useParams();
  const [section, setSection] = useState<'available' | 'closed'>('available');
  const [page, setPage] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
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
    queryKey: matchId ? ['football-matches', matchId] : ['football-matches', section, search, page],
    queryFn: async (): Promise<MatchPage> => {
      if (matchId) {
        const items = (
          await client.get<Match[]>('/cabinet/football/matches', { params: { match_id: matchId } })
        ).data;
        return { items, total: items.length };
      }
      try {
        return (
          await client.get<MatchPage>('/cabinet/football/matches/page', {
            params: {
              section,
              q: search || undefined,
              offset: page * MATCH_PAGE_SIZE,
              limit: MATCH_PAGE_SIZE,
            },
          })
        ).data;
      } catch (error) {
        const status = (error as { response?: { status?: number } }).response?.status;
        if (status !== 404 && status !== 405) throw error;
        const legacy = (await client.get<Match[]>('/cabinet/football/matches')).data;
        const term = search.toLocaleLowerCase();
        const filtered = legacy
          .filter((m) => (section === 'available' ? m.can_predict : !m.can_predict))
          .filter(
            (m) =>
              !term ||
              `${m.title ?? ''} ${m.home_team} ${m.away_team}`.toLocaleLowerCase().includes(term),
          );
        return {
          items: filtered.slice(page * MATCH_PAGE_SIZE, (page + 1) * MATCH_PAGE_SIZE),
          total: filtered.length,
        };
      }
    },
    retry: false,
    refetchInterval: 30000,
  });
  const pageCount = Math.max(1, Math.ceil((q.data?.total ?? 0) / MATCH_PAGE_SIZE));
  const firstItem = (q.data?.total ?? 0) === 0 ? 0 : page * MATCH_PAGE_SIZE + 1;
  const lastItem = Math.min((page + 1) * MATCH_PAGE_SIZE, q.data?.total ?? 0);
  useEffect(() => {
    if (page >= pageCount) setPage(Math.max(0, pageCount - 1));
  }, [page, pageCount]);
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
      {!matchId && (
        <div className="col-span-full space-y-3 rounded-2xl border border-dark-700/70 bg-dark-900/50 p-3">
          <div className="flex flex-wrap gap-2" aria-label="دسته مسابقه‌ها">
            <button
              type="button"
              aria-pressed={section === 'available'}
              className={section === 'available' ? 'btn-primary' : 'btn-secondary'}
              onClick={() => {
                setSection('available');
                setPage(0);
              }}
            >
              قابل پیش‌بینی
            </button>
            <button
              type="button"
              aria-pressed={section === 'closed'}
              className={section === 'closed' ? 'btn-primary' : 'btn-secondary'}
              onClick={() => {
                setSection('closed');
                setPage(0);
              }}
            >
              نتایج و مسابقه‌های بسته
            </button>
          </div>
          <form
            role="search"
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setSearch(searchInput.trim());
              setPage(0);
            }}
          >
            <input
              type="search"
              className="input min-w-0 flex-1"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="جست‌وجوی نام مسابقه یا تیم"
              aria-label="جست‌وجوی مسابقه‌ها"
            />
            <button type="submit" className="btn-secondary">
              جست‌وجو
            </button>
            {search && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setSearchInput('');
                  setSearch('');
                  setPage(0);
                }}
              >
                پاک‌کردن جست‌وجو
              </button>
            )}
          </form>
        </div>
      )}
      {q.isLoading
        ? 'در حال دریافت مسابقه‌ها…'
        : q.isError
          ? 'دریافت مسابقه‌ها ناموفق بود.'
          : !q.data?.items.length
            ? matchId
              ? showEmpty
                ? 'این مسابقه در دسترس نیست.'
                : null
              : search
                ? 'مسابقه‌ای با این جست‌وجو پیدا نشد.'
                : section === 'available'
                  ? 'فعلاً مسابقهٔ قابل پیش‌بینی وجود ندارد.'
                  : 'نتیجه یا مسابقهٔ بسته‌ای برای نمایش نیست.'
            : q.data.items.map((m) => <MatchCard key={m.id} m={m} />)}
      {!matchId && !q.isLoading && !q.isError && (q.data?.total ?? 0) > 0 && (
        <div className="col-span-full flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dark-700/60 px-3 py-2 text-sm">
          <span className="text-dark-400">
            نمایش {firstItem.toLocaleString('fa-IR')} تا {lastItem.toLocaleString('fa-IR')} از{' '}
            {(q.data?.total ?? 0).toLocaleString('fa-IR')} مسابقه
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn-secondary !px-3 !py-1"
              disabled={page === 0}
              onClick={() => setPage((value) => Math.max(0, value - 1))}
            >
              قبلی
            </button>
            <span className="text-dark-400">
              صفحه {(page + 1).toLocaleString('fa-IR')} از {pageCount.toLocaleString('fa-IR')}
            </span>
            <button
              type="button"
              className="btn-secondary !px-3 !py-1"
              disabled={page + 1 >= pageCount}
              onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}
            >
              بعدی
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export function FootballMatchPage() {
  return <FootballMatches showEmpty />;
}
