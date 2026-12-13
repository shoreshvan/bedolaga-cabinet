import FootballScoreboard from './FootballScoreboard';
import { useEffect, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FiAward,
  FiChevronDown,
  FiEdit2,
  FiEye,
  FiEyeOff,
  FiLock,
  FiPlus,
  FiSave,
  FiSlash,
  FiUsers,
  FiX,
} from 'react-icons/fi';
import { useNativeDialog } from '../platform/hooks/useNativeDialog';
import client from '../api/client';
import { TeamPicker, type Catalog, type Match } from './footballTeams';
interface AnnouncementInfo {
  text: string;
  channel: string | null;
  channel_requested: boolean;
  subscribers_requested: boolean;
  counts: Record<string, number>;
}
interface MatchPage {
  items: Match[];
  total: number;
}
interface WinnerInfo {
  prediction_id: number;
  user_id: number;
  display_name: string;
  username: string | null;
  telegram_id: number | null;
  choice: string;
  reward_status: string | null;
  subscription_id: number | null;
}
type MatchStateFilter = 'all' | 'open' | 'closed' | 'drawn' | 'void' | 'archived';
const MATCH_PAGE_SIZE = 10;
function Announcement({ id, onClose }: { id: number; onClose: () => void }) {
  const url = `/cabinet/football/admin/matches/${id}/announcement`;
  const q = useQuery({
    queryKey: ['football-announcement', id],
    queryFn: async () => (await client.get<AnnouncementInfo>(url)).data,
    refetchInterval: 5000,
  });
  const [channel, setChannel] = useState(false),
    [subscribers, setSubscribers] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const data = q.data;
  const destinations = [
    ...(channel && data?.channel && !data.channel_requested ? ['channel'] : []),
    ...(subscribers && !data?.subscribers_requested ? ['subscribers'] : []),
  ];
  async function send() {
    setBusy(true);
    setError('');
    try {
      await client.post(url, { destinations });
      await q.refetch();
      setChannel(false);
      setSubscribers(false);
    } catch {
      setError('ارسال در صف قرار نگرفت. مهلت مسابقه و تنظیم کانال را بررسی کنید.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="card space-y-3 p-5">
      <h2 className="font-bold">پیش‌نمایش اعلان مسابقه</h2>
      {data ? (
        <>
          <p className="whitespace-pre-line rounded-xl border border-dark-700 p-3">{data.text}</p>
          <p>دکمهٔ پیام: ⚽ شرکت در پیش‌بینی</p>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={channel && !data.channel_requested}
              disabled={!data.channel || data.channel_requested || busy}
              onChange={(e) => setChannel(e.target.checked)}
            />
            کانال {data.channel ?? 'تنظیم نشده'}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={subscribers && !data.subscribers_requested}
              disabled={data.subscribers_requested || busy}
              onChange={(e) => setSubscribers(e.target.checked)}
            />
            اعضایی که اعلان را فعال کرده‌اند
          </label>
          {(['channel', 'subscribers'] as const).map(
            (dest) =>
              data[dest === 'channel' ? 'channel_requested' : 'subscribers_requested'] && (
                <p key={dest}>
                  {dest === 'channel' ? 'کانال' : 'اعضا'} · ارسال شده{' '}
                  {data.counts[`${dest}_sent`] ?? 0} · در صف {data.counts[`${dest}_queued`] ?? 0} ·
                  ناموفق {data.counts[`${dest}_failed`] ?? 0} · در انتظار تأیید{' '}
                  {(data.counts[`${dest}_sending`] ?? 0) + (data.counts[`${dest}_unknown`] ?? 0)} ·
                  رد شده {data.counts[`${dest}_skipped`] ?? 0}
                </p>
              ),
          )}
          <button
            type="button"
            className="btn-primary"
            disabled={busy || !destinations.length}
            onClick={() => void send()}
          >
            📣 تأیید و ارسال اعلان
          </button>
        </>
      ) : q.isError ? (
        'دریافت پیش‌نمایش ناموفق بود.'
      ) : (
        'در حال دریافت…'
      )}
      {error && <p role="alert">{error}</p>}
      <button type="button" className="btn-ghost" onClick={onClose}>
        بستن
      </button>
    </section>
  );
}

function WinnerDisclosure({ match }: { match: Match }) {
  const [open, setOpen] = useState(false);
  const winners = useQuery({
    queryKey: ['football-winners', match.id],
    queryFn: async () =>
      (await client.get<WinnerInfo[]>(`/cabinet/football/admin/matches/${match.id}/rewards`)).data,
    enabled: open,
    retry: false,
  });
  const statusLabel = (status: string | null) =>
    status === 'delivered'
      ? 'جایزه تحویل شد'
      : status === 'applied'
        ? 'در حال همگام‌سازی'
        : status === 'pending'
          ? 'در انتظار تحویل'
          : 'وضعیت جایزه نامشخص';
  const predictionLabel = (choice: string) =>
    choice.includes('-')
      ? choice
          .split('-')
          .map((score) => Number(score).toLocaleString('fa-IR'))
          .join(' : ')
      : choice === 'home'
        ? match.home_team
        : choice === 'away'
          ? match.away_team
          : choice === 'draw'
            ? 'مساوی'
            : choice;

  return (
    <details
      className="w-full rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 light:border-champagne-400/70 light:bg-champagne-200/60"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-amber-300 light:text-champagne-900">
        <FiUsers className="h-4 w-4" />
        مشاهدهٔ فهرست برندگان ({(match.winner_count ?? 0).toLocaleString('fa-IR')})
        <FiChevronDown
          className={`ms-auto h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </summary>
      {winners.isLoading ? (
        <p className="mt-3 text-sm text-dark-400 light:text-champagne-700">
          در حال دریافت فهرست برندگان…
        </p>
      ) : winners.isError ? (
        <p role="alert" className="mt-3 text-sm text-error-400">
          دریافت فهرست برندگان ناموفق بود.
        </p>
      ) : !winners.data?.length ? (
        <p className="mt-3 text-sm text-dark-400 light:text-champagne-700">
          برای این مسابقه برنده‌ای ثبت نشده است.
        </p>
      ) : (
        <ol className="mt-3 space-y-2">
          {winners.data.map((winner, index) => (
            <li
              key={winner.prediction_id}
              className="rounded-lg border border-dark-700/70 bg-dark-950/60 p-3 text-sm light:border-champagne-300/70 light:bg-white/60"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-dark-50 light:text-champagne-900">
                    {`${(index + 1).toLocaleString('fa-IR')}. ${winner.display_name}`}
                  </p>
                  <p className="text-xs text-dark-400 light:text-champagne-700">
                    {winner.username
                      ? `@${winner.username}`
                      : `شناسه کاربر ${winner.telegram_id ?? winner.user_id}`}
                  </p>
                </div>
                <span className="rounded-full bg-dark-800 px-2 py-1 text-xs text-dark-300 light:bg-champagne-200 light:text-champagne-800">
                  {statusLabel(winner.reward_status)}
                </span>
              </div>
              <p className="mt-2 text-xs text-dark-300 light:text-champagne-800">
                پیش‌بینی: {predictionLabel(winner.choice)}
              </p>
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}

export default function AdminFootball() {
  const cache = useQueryClient(),
    { confirm } = useNativeDialog();
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(''),
    [type, setType] = useState('days'),
    [editing, setEditing] = useState<number | null>(null),
    [formVersion, setFormVersion] = useState(0);
  const [listPage, setListPage] = useState(0),
    [listState, setListState] = useState<MatchStateFilter>('all'),
    [searchInput, setSearchInput] = useState(''),
    [search, setSearch] = useState('');
  const [detail, setDetail] = useState<Match | null>(null);
  const start = detail ? new Date(detail.starts_at) : null;
  const localStart = start
    ? new Date(start.getTime() - start.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    : '';
  const matches = useQuery<MatchPage>({
    queryKey: ['football-admin-matches', listState, search, listPage],
    queryFn: async (): Promise<MatchPage> => {
      try {
        return (
          await client.get<MatchPage>('/cabinet/football/admin/matches/page', {
            params: {
              state: listState,
              q: search || undefined,
              offset: listPage * MATCH_PAGE_SIZE,
              limit: MATCH_PAGE_SIZE,
            },
          })
        ).data;
      } catch (error) {
        const status = (error as { response?: { status?: number } }).response?.status;
        if (status !== 404 && status !== 405) throw error;
        let legacy: Match[];
        try {
          legacy = (await client.get<Match[]>('/cabinet/football/admin/matches/list')).data;
        } catch (legacyError) {
          const legacyStatus = (legacyError as { response?: { status?: number } }).response?.status;
          if (legacyStatus !== 404 && legacyStatus !== 405) throw legacyError;
          legacy = (await client.get<Match[]>('/cabinet/football/matches')).data;
        }
        const term = search.toLocaleLowerCase();
        const filtered = legacy
          .filter((m) => {
            if (listState === 'all') return true;
            if (listState === 'archived') return m.archived;
            if (listState === 'open') return !m.archived && m.can_predict;
            if (listState === 'closed') return !m.archived && m.status === 'open' && !m.can_predict;
            return !m.archived && m.status === listState;
          })
          .filter(
            (m) =>
              !term ||
              `${m.title ?? ''} ${m.home_team} ${m.away_team}`.toLocaleLowerCase().includes(term),
          );
        return {
          items: filtered.slice(listPage * MATCH_PAGE_SIZE, (listPage + 1) * MATCH_PAGE_SIZE),
          total: filtered.length,
        };
      }
    },
    retry: false,
    refetchInterval: 30000,
  });
  const matchLoadError = matches.error as {
    response?: { status?: number; data?: { detail?: string } };
  } | null;
  const listPageCount = Math.max(1, Math.ceil((matches.data?.total ?? 0) / MATCH_PAGE_SIZE));
  const firstListItem = matches.data?.total ? listPage * MATCH_PAGE_SIZE + 1 : 0;
  const lastListItem = Math.min((listPage + 1) * MATCH_PAGE_SIZE, matches.data?.total ?? 0);
  useEffect(() => {
    if (listPage >= listPageCount) setListPage(Math.max(0, listPageCount - 1));
  }, [listPage, listPageCount]);
  const clubs = useQuery({
    queryKey: ['football-clubs'],
    queryFn: async () => (await client.get<Catalog>('/cabinet/football/admin/clubs')).data,
    staleTime: Infinity,
  });
  async function run(action: () => Promise<unknown>, done?: () => void) {
    setBusy(true);
    setNotice('');
    try {
      await action();
      done?.();
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['football-admin-matches'] }),
        cache.invalidateQueries({ queryKey: ['football-matches'] }),
      ]);
      setNotice('تغییر ثبت شد.');
    } catch (error) {
      const response = (error as { response?: { status?: number; data?: { detail?: string } } })
        .response;
      const serverDetail = response?.data?.detail;
      if (serverDetail || response?.status) {
        setNotice(
          serverDetail
            ? `خطای سرور: ${String(serverDetail)}`
            : `درخواست ناموفق بود (HTTP ${response?.status}). دسترسی و نسخهٔ API را بررسی کنید.`,
        );
        return;
      }
      if (
        (error as { response?: { data?: { detail?: string } } }).response?.data?.detail ===
        'Match already has predictions'
      ) {
        setNotice('پس از اولین پیش‌بینی فقط نام مسابقه قابل ویرایش است.');
        return;
      }
      setNotice('درخواست انجام نشد. وضعیت مسابقه، تعرفه و دسترسی را بررسی کنید.');
    } finally {
      setBusy(false);
    }
  }
  const [preview, setPreview] = useState<number | null>(null);
  const base = '/cabinet/football/admin/matches';
  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void run(
      () =>
        client
          .request<{ id: number }>({
            method: detail ? 'put' : 'post',
            url: detail ? `${base}/${detail.id}` : base,
            data: {
              title: f.get('title'),
              home_team: f.get('home'),
              away_team: f.get('away'),
              home_badge: f.get('home_badge') || null,
              away_badge: f.get('away_badge') || null,
              starts_at: new Date(String(f.get('start'))).toISOString(),
              prize_type: type,
              prize_value: Number(f.get('value')),
              max_winners: Number(f.get('winners')),
              prediction_mode: f.get('mode'),
              gift_tariff_id: type === 'subscription' ? Number(f.get('tariff')) : null,
            },
          })
          .then((response) => {
            if (!detail) setPreview(response.data.id);
          }),
      () => {
        setDetail(null);
        setType('days');
        setFormVersion((v) => v + 1);
      },
    );
  }
  return (
    <main dir="rtl" className="football-actions mx-auto max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold">مدیریت پیش‌بینی فوتبال</h1>
      {matches.isError && (
        <p role="alert" className="card border-error-500/30 bg-error-500/10 p-3 text-error-300">
          دریافت فهرست مسابقه‌ها ناموفق بود
          {matchLoadError?.response?.data?.detail
            ? `: ${matchLoadError.response.data.detail}`
            : matchLoadError?.response?.status
              ? ` (HTTP ${matchLoadError.response.status})`
              : ''}
          . فرم ساخت مسابقه همچنان در دسترس است.
        </p>
      )}
      <form
        id="football-details"
        key={formVersion}
        onSubmit={create}
        className="card space-y-4 p-5"
      >
        <h2 className="font-bold">{detail ? 'ویرایش مشخصات مسابقه' : 'ساخت مسابقهٔ جدید'}</h2>
        <label className="block">
          نام مسابقه
          <input
            required
            className="input"
            name="title"
            defaultValue={detail?.title ?? ''}
            maxLength={256}
            placeholder="مثلاً فینال جام حذفی"
          />
        </label>
        {clubs.isError && (
          <p role="alert">
            دریافت فهرست باشگاه‌ها ناموفق بود.{' '}
            <button type="button" className="btn-ghost" onClick={() => void clubs.refetch()}>
              تلاش مجدد
            </button>
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <TeamPicker
            side="home"
            initialName={detail?.home_team}
            initialBadge={detail?.home_badge ?? ''}
            label="تیم اول (میزبان)"
            catalog={clubs.data}
          />
          <TeamPicker
            side="away"
            initialName={detail?.away_team}
            initialBadge={detail?.away_badge ?? ''}
            label="تیم دوم (مهمان)"
            catalog={clubs.data}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            زمان شروع محلی
            <input
              required
              className="input"
              name="start"
              defaultValue={localStart}
              type="datetime-local"
            />
          </label>
          <label>
            نوع پیش‌بینی
            <select className="input" name="mode" defaultValue={detail?.prediction_mode ?? 'exact'}>
              <option value="exact">نتیجهٔ دقیق</option>
              <option value="outcome">برد یا مساوی</option>
            </select>
          </label>
          <label>
            جایزه
            <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="days">روز اضافه</option>
              <option value="traffic">حجم اضافه</option>
              <option value="subscription">اشتراک هدیه</option>
            </select>
          </label>
          {type === 'subscription' && (
            <label>
              شناسهٔ تعرفهٔ غیرروزانه
              <input
                required
                name="tariff"
                defaultValue={detail?.gift_tariff_id ?? ''}
                type="number"
                min={1}
                className="input"
              />
            </label>
          )}
          <label>
            {type === 'traffic' ? 'گیگابایت برای هر برنده' : 'روز برای هر برنده'}
            <input
              required
              className="input"
              type="number"
              min={1}
              max={10000}
              name="value"
              defaultValue={detail?.prize_value}
            />
          </label>
          <label>
            حداکثر تعداد برنده
            <input
              required
              className="input"
              type="number"
              min={1}
              max={10000}
              name="winners"
              defaultValue={detail?.max_winners}
            />
          </label>
        </div>
        <button disabled={busy || matches.isLoading} className="btn-primary">
          {detail ? <FiSave /> : <FiPlus />}
          {detail ? 'ذخیرهٔ تغییرات' : 'ثبت مسابقه'}
        </button>
        {detail && (
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setDetail(null);
              setFormVersion((v) => v + 1);
              setType('days');
            }}
          >
            <FiX />
            انصراف
          </button>
        )}
      </form>
      <p role="status">{notice}</p>
      {preview !== null && (
        <Announcement key={preview} id={preview} onClose={() => setPreview(null)} />
      )}
      <section className="space-y-3 rounded-2xl border border-dark-700/70 bg-dark-900/50 p-4">
        <h2 className="font-semibold">فهرست مسابقه‌ها</h2>
        <form
          role="search"
          className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(searchInput.trim());
            setListPage(0);
          }}
        >
          <input
            type="search"
            className="input min-w-0"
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
                setListPage(0);
              }}
            >
              پاک‌کردن جست‌وجو
            </button>
          )}
        </form>
        <label className="flex flex-wrap items-center gap-2 text-sm">
          <span>وضعیت:</span>
          <select
            className="input min-w-40"
            value={listState}
            onChange={(e) => {
              setListState(e.target.value as MatchStateFilter);
              setListPage(0);
            }}
          >
            <option value="all">همهٔ مسابقه‌ها</option>
            <option value="open">پیش‌بینی باز</option>
            <option value="closed">پیش‌بینی بسته</option>
            <option value="drawn">قرعه‌کشی‌شده</option>
            <option value="void">لغوشده</option>
            <option value="archived">بایگانی‌شده</option>
          </select>
        </label>
        {!matches.isLoading && !matches.isError && matches.data?.total !== undefined && (
          <p className="text-xs text-dark-400">
            نمایش {firstListItem.toLocaleString('fa-IR')} تا {lastListItem.toLocaleString('fa-IR')}{' '}
            از {matches.data.total.toLocaleString('fa-IR')} مسابقه
          </p>
        )}
      </section>
      {matches.isLoading && (
        <p className="text-center text-sm text-dark-400">در حال دریافت مسابقه‌ها…</p>
      )}
      {matches.data?.items.map((m) => {
        const url = `${base}/${m.id}`;
        const statusText =
          m.status === 'void'
            ? 'لغوشده'
            : m.status === 'drawn'
              ? 'قرعه‌کشی شده'
              : m.can_predict
                ? 'ثبت پیش‌بینی باز است'
                : 'ثبت پیش‌بینی بسته است';
        return (
          <div key={m.id} className="space-y-2">
            <h2 className="text-center text-base font-bold text-dark-50 sm:text-lg light:text-champagne-900">
              {m.title || `مسابقهٔ ${m.id}`}
            </h2>
            <article className="relative space-y-4 overflow-hidden rounded-2xl border border-dark-700/80 bg-gradient-to-br from-dark-900 via-dark-900 to-dark-950 p-5 shadow-xl shadow-black/20 light:border-champagne-300/60 light:from-champagne-100/70 light:via-champagne-100/70 light:to-champagne-200/50 light:shadow-champagne-950/5">
              <FootballScoreboard
                match={m}
                form={m.status === 'open' ? `football-result-${m.id}` : undefined}
              />
              <div className="flex justify-center">
                <button type="button" className="btn-secondary" onClick={() => setPreview(m.id)}>
                  📣 اعلان مسابقه
                </button>
              </div>
              <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-center text-sm text-dark-300 light:text-champagne-800">
                <span>{m.participant_count?.toLocaleString('fa-IR') ?? '—'} شرکت‌کننده</span>
                <span>وضعیت: {statusText}</span>
              </div>
              {m.status === 'drawn' && (
                <div className="space-y-2 border-t border-dark-700 pt-3">
                  <p className="text-center text-sm text-dark-300 light:text-champagne-800">
                    برندگان: {(m.winner_count ?? 0).toLocaleString('fa-IR')} نفر
                  </p>
                  <WinnerDisclosure match={m} />
                </div>
              )}
              {editing === m.id && (
                <form
                  className="space-y-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const title = new FormData(e.currentTarget).get('title');
                    void run(
                      () => client.patch(url, { title }),
                      () => setEditing(null),
                    );
                  }}
                >
                  <label>
                    نام مسابقه
                    <input
                      className="input"
                      required
                      name="title"
                      maxLength={256}
                      defaultValue={m.title ?? ''}
                    />
                  </label>
                  <button className="btn-primary" disabled={busy}>
                    <FiSave />
                    ذخیرهٔ نام
                  </button>
                  <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
                    <FiX />
                    انصراف
                  </button>
                </form>
              )}
              {m.status === 'open' && (
                <>
                  <details>
                    <summary className="cursor-pointer py-2 text-sm text-accent-400">
                      مدیریت مسابقه
                    </summary>
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="btn-secondary"
                        disabled={busy}
                        onClick={() => setEditing(m.id)}
                      >
                        <FiEdit2 />
                        ویرایش نام
                      </button>
                      {m.can_predict && (
                        <button
                          className="btn-secondary"
                          disabled={busy}
                          onClick={() => {
                            setDetail(m);
                            setType(m.prize_type);
                            setFormVersion((v) => v + 1);
                            document.getElementById('football-details')?.scrollIntoView();
                          }}
                        >
                          <FiEdit2 />
                          ویرایش مشخصات
                        </button>
                      )}
                      <button
                        className="btn-secondary"
                        disabled={busy || !m.can_predict}
                        onClick={async () => {
                          if (await confirm('ثبت و ویرایش پیش‌بینی‌ها بسته شود؟'))
                            void run(() => client.post(`${url}/close`));
                        }}
                      >
                        <FiLock />
                        بستن پیش‌بینی
                      </button>
                      <button
                        className="btn-danger"
                        disabled={busy}
                        onClick={async () => {
                          if (await confirm('مسابقه بدون قرعه‌کشی لغو شود؟'))
                            void run(() => client.post(`${url}/void`));
                        }}
                      >
                        <FiSlash />
                        لغو مسابقه
                      </button>
                    </div>
                  </details>
                  <form
                    id={`football-result-${m.id}`}
                    className="grid grid-cols-2 gap-3 border-t border-dark-700 pt-4"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      if (
                        await confirm(
                          `نتیجه نهایی: ${m.home_team} ${f.get('home')}، ${m.away_team} ${f.get('away')}. قرعه‌کشی انجام شود؟`,
                        )
                      )
                        void run(() =>
                          client.post(`${url}/result`, {
                            home_goals: Number(f.get('home')),
                            away_goals: Number(f.get('away')),
                          }),
                        );
                    }}
                  >
                    <button
                      className="btn-primary justify-self-start col-span-2"
                      disabled={busy || Date.parse(m.starts_at) > Date.now()}
                    >
                      <FiAward />
                      ثبت نتیجه و قرعه‌کشی
                    </button>
                  </form>
                </>
              )}
              {m.archived && (
                <p className="text-sm text-dark-400">این مسابقه از فهرست کاربران مخفی است.</p>
              )}
              <button
                className={m.archived ? 'btn-secondary' : 'btn-ghost'}
                disabled={busy}
                onClick={async () => {
                  const message = m.archived
                    ? 'این مسابقه دوباره در فهرست کاربران نمایش داده شود؟'
                    : m.status === 'drawn'
                      ? 'مسابقه از کاربران مخفی می‌شود. نتیجه، سوابق برندگان و جایزه‌ها حفظ می‌شوند.'
                      : 'مسابقه لغو و از فهرست کاربران مخفی شود؟ شرکت‌کنندگان پیام لغو دریافت می‌کنند.';
                  if (await confirm(message))
                    void run(() =>
                      m.archived
                        ? client.patch(`${url}/visibility`, { visible: true })
                        : client.delete(url),
                    );
                }}
              >
                {m.archived ? <FiEye /> : <FiEyeOff />}
                {m.archived ? 'نمایش برای کاربران' : 'مخفی‌کردن از کاربران'}
              </button>
            </article>
          </div>
        );
      })}
      {!matches.isLoading && !matches.isError && matches.data?.items.length === 0 && (
        <p className="rounded-2xl border border-dashed border-dark-700 bg-dark-900/60 p-6 text-center text-dark-400">
          {search
            ? 'مسابقه‌ای با این جست‌وجو و وضعیت پیدا نشد.'
            : listState === 'all'
              ? 'هنوز مسابقه‌ای ساخته نشده است.'
              : 'مسابقه‌ای با این وضعیت پیدا نشد.'}
        </p>
      )}
      {!matches.isLoading && !matches.isError && (matches.data?.total ?? 0) > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dark-700/60 px-3 py-2 text-sm">
          <button
            type="button"
            className="btn-secondary !px-3 !py-1"
            disabled={listPage === 0}
            onClick={() => setListPage((value) => Math.max(0, value - 1))}
          >
            قبلی
          </button>
          <span className="text-dark-400">
            صفحه {(listPage + 1).toLocaleString('fa-IR')} از {listPageCount.toLocaleString('fa-IR')}
          </span>
          <button
            type="button"
            className="btn-secondary !px-3 !py-1"
            disabled={listPage + 1 >= listPageCount}
            onClick={() => setListPage((value) => Math.min(listPageCount - 1, value + 1))}
          >
            بعدی
          </button>
        </div>
      )}
    </main>
  );
}
