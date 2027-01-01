import FootballScoreboard from './FootballScoreboard';
import { useEffect, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FiAward,
  FiBell,
  FiChevronDown,
  FiEdit2,
  FiEye,
  FiEyeOff,
  FiLock,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiSearch,
  FiSlash,
  FiTag,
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

const STATE_FILTERS: { id: MatchStateFilter; label: string }[] = [
  { id: 'all', label: 'همه' },
  { id: 'open', label: 'باز' },
  { id: 'closed', label: 'بسته' },
  { id: 'drawn', label: 'قرعه‌کشی' },
  { id: 'void', label: 'لغوشده' },
  { id: 'archived', label: 'بایگانی' },
];

function formatPrizeShort(match: Match): string {
  const val = match.prize_value.toLocaleString('fa-IR');
  if (match.prize_type === 'traffic' || match.prize_type === 'gb') return `${val} گیگ`;
  if (match.prize_type === 'subscription') return `اشتراک ${val} روزه`;
  return `${val} روز`;
}

function Announcement({ id, onClose }: { id: number; onClose: () => void }) {
  const url = `/cabinet/football/admin/matches/${id}/announcement`;
  const q = useQuery({
    queryKey: ['football-announcement', id],
    queryFn: async () => (await client.get<AnnouncementInfo>(url)).data,
    refetchInterval: 5000,
  });
  const [channel, setChannel] = useState(false);
  const [subscribers, setSubscribers] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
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
    <section className="fba-panel fba-announcement">
      <div className="fba-panel-head">
        <div className="fba-panel-title-wrap">
          <span className="fba-panel-icon is-gold" aria-hidden="true">
            <FiBell />
          </span>
          <h2 className="fba-panel-title">پیش‌نمایش اعلان مسابقه</h2>
        </div>
        <button
          type="button"
          className="fba-icon-close"
          onClick={onClose}
          aria-label="بستن پیش‌نمایش اعلان"
        >
          <FiX aria-hidden="true" />
        </button>
      </div>

      {data ? (
        <div className="space-y-3">
          <div className="fba-announce-preview">
            <p className="whitespace-pre-line">{data.text}</p>
            <span className="fba-announce-cta">⚽ شرکت در پیش‌بینی</span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <label
              className={`fba-check-pill ${!data.channel || data.channel_requested ? 'is-disabled' : ''}`}
            >
              <input
                type="checkbox"
                checked={channel && !data.channel_requested}
                disabled={!data.channel || data.channel_requested || busy}
                onChange={(e) => setChannel(e.target.checked)}
              />
              <span className="truncate">کانال: {data.channel ?? 'تنظیم نشده'}</span>
            </label>
            <label className={`fba-check-pill ${data.subscribers_requested ? 'is-disabled' : ''}`}>
              <input
                type="checkbox"
                checked={subscribers && !data.subscribers_requested}
                disabled={data.subscribers_requested || busy}
                onChange={(e) => setSubscribers(e.target.checked)}
              />
              <span className="truncate">اعضایی که اعلان را فعال کرده‌اند</span>
            </label>
          </div>

          {(['channel', 'subscribers'] as const).map(
            (dest) =>
              data[dest === 'channel' ? 'channel_requested' : 'subscribers_requested'] && (
                <div key={dest} className="fba-announce-stats">
                  <span className="fba-stat-title">{dest === 'channel' ? 'کانال' : 'اعضا'}:</span>
                  <span className="fba-stat-chip is-ok">
                    ارسال شده {(data.counts[`${dest}_sent`] ?? 0).toLocaleString('fa-IR')}
                  </span>
                  <span className="fba-stat-chip">
                    در صف {(data.counts[`${dest}_queued`] ?? 0).toLocaleString('fa-IR')}
                  </span>
                  <span className="fba-stat-chip is-err">
                    ناموفق {(data.counts[`${dest}_failed`] ?? 0).toLocaleString('fa-IR')}
                  </span>
                  <span className="fba-stat-chip is-warn">
                    انتظار{' '}
                    {(
                      (data.counts[`${dest}_sending`] ?? 0) + (data.counts[`${dest}_unknown`] ?? 0)
                    ).toLocaleString('fa-IR')}
                  </span>
                  <span className="fba-stat-chip">
                    رد شده {(data.counts[`${dest}_skipped`] ?? 0).toLocaleString('fa-IR')}
                  </span>
                </div>
              ),
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="fba-btn fba-btn-primary"
              disabled={busy || !destinations.length}
              onClick={() => void send()}
            >
              <FiBell aria-hidden="true" />
              <span>تأیید و ارسال اعلان</span>
            </button>
            <button type="button" className="fba-btn fba-btn-ghost" onClick={onClose}>
              بستن
            </button>
          </div>
        </div>
      ) : q.isError ? (
        <p role="alert" className="fba-alert is-error">
          دریافت پیش‌نمایش ناموفق بود.
        </p>
      ) : (
        <p className="fba-muted-note">در حال دریافت…</p>
      )}
      {error && (
        <p role="alert" className="fba-alert is-error">
          {error}
        </p>
      )}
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
      ? 'تحویل شد'
      : status === 'applied'
        ? 'همگام‌سازی'
        : status === 'pending'
          ? 'در انتظار'
          : 'نامشخص';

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
    <details className="fba-winners-box" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="fba-winners-summary">
        <span className="inline-flex items-center gap-1.5">
          <FiAward aria-hidden="true" />
          فهرست برندگان ({(match.winner_count ?? 0).toLocaleString('fa-IR')})
        </span>
        <FiChevronDown className={`fba-chevron ${open ? 'is-open' : ''}`} aria-hidden="true" />
      </summary>
      {winners.isLoading ? (
        <p className="fba-muted-note mt-2">در حال دریافت فهرست برندگان…</p>
      ) : winners.isError ? (
        <p role="alert" className="fba-alert is-error mt-2">
          دریافت فهرست برندگان ناموفق بود.
        </p>
      ) : !winners.data?.length ? (
        <p className="fba-muted-note mt-2">برای این مسابقه برنده‌ای ثبت نشده است.</p>
      ) : (
        <ol className="fba-winners-list">
          {winners.data.map((winner, index) => (
            <li key={winner.prediction_id} className="fba-winner-row">
              <span className="fba-winner-rank">{(index + 1).toLocaleString('fa-IR')}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-slate-100 light:text-slate-900">
                  {winner.display_name}
                </p>
                <p className="truncate text-[11px] text-slate-400 light:text-slate-600">
                  {winner.username
                    ? `@${winner.username}`
                    : `شناسه ${winner.telegram_id ?? winner.user_id}`}
                  {' · '}
                  پیش‌بینی: {predictionLabel(winner.choice)}
                </p>
              </div>
              <span className={`fba-status-pill is-${winner.reward_status ?? 'muted'}`}>
                {statusLabel(winner.reward_status)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}

export default function AdminFootball() {
  const cache = useQueryClient();
  const { confirm } = useNativeDialog();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [type, setType] = useState('days');
  const [editing, setEditing] = useState<number | null>(null);
  const [formVersion, setFormVersion] = useState(0);
  const [listPage, setListPage] = useState(0);
  const [listState, setListState] = useState<MatchStateFilter>('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<Match | null>(null);
  const [preview, setPreview] = useState<number | null>(null);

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

  const isErrorNotice =
    notice.includes('خطا') ||
    notice.includes('ناموفق') ||
    notice.includes('انجام نشد') ||
    notice.includes('فقط');

  return (
    <main dir="rtl" className="fba-page football-actions">
      {/* Compact Header */}
      <header className="fba-header">
        <div className="fba-header-main">
          <span className="fba-header-icon" aria-hidden="true">
            <FiAward />
          </span>
          <div>
            <h1 className="fba-title">مدیریت پیش‌بینی فوتبال</h1>
            <p className="fba-subtitle">ساخت، زمان‌بندی، ثبت نتیجه و مدیریت برندگان</p>
          </div>
        </div>
        {!matches.isLoading && !matches.isError && matches.data?.total !== undefined && (
          <span className="fba-total-badge">
            {matches.data.total.toLocaleString('fa-IR')} مسابقه
          </span>
        )}
      </header>

      {matches.isError && (
        <div role="alert" className="fba-alert is-error flex flex-wrap items-center gap-2">
          <span className="flex-1">
            دریافت فهرست مسابقه‌ها ناموفق بود
            {matchLoadError?.response?.data?.detail
              ? `: ${matchLoadError.response.data.detail}`
              : matchLoadError?.response?.status
                ? ` (HTTP ${matchLoadError.response.status})`
                : ''}
            . فرم ساخت مسابقه همچنان در دسترس است.
          </span>
          <button
            type="button"
            className="fba-btn fba-btn-sm fba-btn-danger"
            onClick={() => void matches.refetch()}
          >
            <FiRefreshCw aria-hidden="true" />
            تلاش دوباره
          </button>
        </div>
      )}

      {/* Compact Create / Edit Match Form */}
      <form
        id="football-details"
        key={formVersion}
        onSubmit={create}
        className={`fba-panel ${detail ? 'is-editing' : ''}`}
      >
        <div className="fba-panel-head">
          <div className="fba-panel-title-wrap">
            <span className={`fba-panel-icon ${detail ? 'is-gold' : 'is-lime'}`} aria-hidden="true">
              {detail ? <FiEdit2 /> : <FiPlus />}
            </span>
            <h2 className="fba-panel-title">
              {detail ? `ویرایش مسابقهٔ #${detail.id}` : 'ساخت مسابقهٔ جدید'}
            </h2>
          </div>
          {detail && (
            <button
              type="button"
              className="fba-btn fba-btn-sm fba-btn-ghost"
              onClick={() => {
                setDetail(null);
                setFormVersion((v) => v + 1);
                setType('days');
              }}
            >
              <FiX aria-hidden="true" />
              انصراف از ویرایش
            </button>
          )}
        </div>

        {/* Row 1: Title + Kickoff */}
        <div className="fba-grid-top">
          <label className="fba-field">
            <span className="fba-label">نام مسابقه</span>
            <input
              required
              className="fba-input"
              name="title"
              defaultValue={detail?.title ?? ''}
              maxLength={256}
              placeholder="مثلاً لیگ قهرمانان اروپا"
            />
          </label>
          <label className="fba-field">
            <span className="fba-label">زمان شروع محلی</span>
            <input
              required
              className="fba-input"
              name="start"
              defaultValue={localStart}
              type="datetime-local"
              dir="ltr"
            />
          </label>
        </div>

        {clubs.isError && (
          <div role="alert" className="fba-alert is-error flex flex-wrap items-center gap-2">
            <span>دریافت فهرست باشگاه‌ها ناموفق بود.</span>
            <button
              type="button"
              className="fba-btn fba-btn-sm fba-btn-ghost"
              onClick={() => void clubs.refetch()}
            >
              تلاش مجدد
            </button>
          </div>
        )}

        {/* Row 2: Side-by-side compact TeamPickers */}
        <div className="grid gap-2.5 sm:grid-cols-2">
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

        {/* Row 3: Mode, Prize Type, Value, Max Winners (+ conditional tariff) */}
        <div className="fba-grid-params">
          <label className="fba-field">
            <span className="fba-label">نوع پیش‌بینی</span>
            <select
              className="fba-input"
              name="mode"
              defaultValue={detail?.prediction_mode ?? 'exact'}
            >
              <option value="exact">نتیجهٔ دقیق</option>
              <option value="outcome">برد یا مساوی</option>
            </select>
          </label>
          <label className="fba-field">
            <span className="fba-label">نوع جایزه</span>
            <select className="fba-input" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="days">روز اضافه</option>
              <option value="traffic">حجم اضافه</option>
              <option value="subscription">اشتراک هدیه</option>
            </select>
          </label>
          <label className="fba-field">
            <span className="fba-label">
              {type === 'traffic' ? 'حجم هر برنده (گیگ)' : 'روز هر برنده'}
            </span>
            <input
              required
              className="fba-input"
              type="number"
              min={1}
              max={10000}
              name="value"
              defaultValue={detail?.prize_value}
              placeholder="7"
              dir="ltr"
            />
          </label>
          <label className="fba-field">
            <span className="fba-label">حداکثر برنده</span>
            <input
              required
              className="fba-input"
              type="number"
              min={1}
              max={10000}
              name="winners"
              defaultValue={detail?.max_winners}
              placeholder="3"
              dir="ltr"
            />
          </label>
          {type === 'subscription' && (
            <label className="fba-field sm:col-span-2 lg:col-span-4">
              <span className="fba-label">شناسهٔ تعرفهٔ غیرروزانه</span>
              <input
                required
                name="tariff"
                defaultValue={detail?.gift_tariff_id ?? ''}
                type="number"
                min={1}
                className="fba-input"
                dir="ltr"
              />
            </label>
          )}
        </div>

        {/* Row 4: Submit bar */}
        <div className="fba-form-footer">
          <button disabled={busy || matches.isLoading} className="fba-btn fba-btn-primary">
            {detail ? <FiSave aria-hidden="true" /> : <FiPlus aria-hidden="true" />}
            <span>{detail ? 'ذخیرهٔ تغییرات مسابقه' : 'ثبت مسابقه'}</span>
          </button>
          {notice && (
            <p role="status" className={`fba-notice ${isErrorNotice ? 'is-error' : 'is-success'}`}>
              {notice}
            </p>
          )}
        </div>
      </form>

      {preview !== null && (
        <Announcement key={preview} id={preview} onClose={() => setPreview(null)} />
      )}

      {/* Compact List Toolbar (State chips + Search) */}
      <section className="fba-toolbar">
        <div className="fba-filter-chips" role="tablist" aria-label="فیلتر وضعیت مسابقه‌ها">
          {STATE_FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={listState === item.id}
              className={`fba-filter-chip ${listState === item.id ? 'is-active' : ''}`}
              onClick={() => {
                setListState(item.id);
                setListPage(0);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form
          role="search"
          className="fba-search-form"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(searchInput.trim());
            setListPage(0);
          }}
        >
          <div className="fba-search-wrap">
            <FiSearch className="fba-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="fba-input fba-search-input"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="جست‌وجوی مسابقه یا تیم…"
              aria-label="جست‌وجوی مسابقه‌ها"
            />
          </div>
          <button type="submit" className="fba-btn fba-btn-sm fba-btn-secondary">
            جست‌وجو
          </button>
          {search && (
            <button
              type="button"
              className="fba-btn fba-btn-sm fba-btn-ghost"
              onClick={() => {
                setSearchInput('');
                setSearch('');
                setListPage(0);
              }}
            >
              پاک
            </button>
          )}
        </form>
      </section>

      {!matches.isLoading && !matches.isError && matches.data?.total !== undefined && (
        <p className="fba-range-note">
          نمایش {firstListItem.toLocaleString('fa-IR')} تا {lastListItem.toLocaleString('fa-IR')} از{' '}
          {matches.data.total.toLocaleString('fa-IR')} مسابقه
        </p>
      )}

      {matches.isLoading && (
        <div className="fba-empty-state">
          <span className="fb-inline-spinner" aria-hidden="true" />
          <span>در حال دریافت مسابقه‌ها…</span>
        </div>
      )}

      {/* Match Cards Grid */}
      <div className="fba-matches-list">
        {matches.data?.items.map((m) => {
          const url = `${base}/${m.id}`;
          const statusMeta =
            m.status === 'void'
              ? { text: 'لغوشده', tone: 'void' }
              : m.status === 'drawn'
                ? { text: 'قرعه‌کشی شده', tone: 'drawn' }
                : m.can_predict
                  ? { text: 'پیش‌بینی باز', tone: 'open' }
                  : { text: 'پیش‌بینی بسته', tone: 'closed' };

          return (
            <article key={m.id} className={`fba-match-card ${m.archived ? 'is-archived' : ''}`}>
              {/* Card Header: Title + Status + Compact Meta Chips */}
              <div className="fba-match-head">
                <div className="min-w-0 flex items-center gap-2">
                  <span className="fba-match-id">#{m.id.toLocaleString('fa-IR')}</span>
                  <h3 className="truncate text-sm font-bold text-slate-100 light:text-slate-900">
                    {m.title || `مسابقهٔ ${m.id}`}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`fba-status-pill is-${statusMeta.tone}`}>{statusMeta.text}</span>
                  {m.archived && <span className="fba-status-pill is-archived">مخفی از کاربر</span>}
                </div>
              </div>

              <div className="fba-match-meta">
                <span className="fba-meta-chip">
                  <FiUsers aria-hidden="true" />
                  {(m.participant_count ?? 0).toLocaleString('fa-IR')} نفر
                </span>
                <span className="fba-meta-chip">
                  <FiTag aria-hidden="true" />
                  {m.prediction_mode === 'exact' ? 'نتیجه دقیق' : 'برد یا مساوی'}
                </span>
                <span className="fba-meta-chip is-gold">
                  <FiAward aria-hidden="true" />
                  {formatPrizeShort(m)} × {m.max_winners.toLocaleString('fa-IR')} برنده
                </span>
                {m.status === 'drawn' && (
                  <span className="fba-meta-chip is-lime">
                    برندگان: {(m.winner_count ?? 0).toLocaleString('fa-IR')} نفر
                  </span>
                )}
              </div>

              {/* Embedded Scoreboard (default variant preserved untouched) */}
              <div className="fba-board-wrap">
                <FootballScoreboard
                  match={m}
                  form={m.status === 'open' ? `football-result-${m.id}` : undefined}
                />
              </div>

              {/* Inline Rename Form */}
              {editing === m.id && (
                <form
                  className="fba-rename-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const title = new FormData(e.currentTarget).get('title');
                    void run(
                      () => client.patch(url, { title }),
                      () => setEditing(null),
                    );
                  }}
                >
                  <input
                    className="fba-input min-w-0 flex-1"
                    required
                    name="title"
                    maxLength={256}
                    aria-label="نام مسابقه"
                    defaultValue={m.title ?? ''}
                  />
                  <button className="fba-btn fba-btn-sm fba-btn-primary" disabled={busy}>
                    <FiSave aria-hidden="true" />
                    ذخیره
                  </button>
                  <button
                    type="button"
                    className="fba-btn fba-btn-sm fba-btn-ghost"
                    onClick={() => setEditing(null)}
                  >
                    <FiX aria-hidden="true" />
                    انصراف
                  </button>
                </form>
              )}

              {/* Organized Single-Row Action Bar */}
              <div className="fba-match-actions">
                {m.status === 'open' && (
                  <form
                    id={`football-result-${m.id}`}
                    className="contents"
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
                      className="fba-btn fba-btn-sm fba-btn-primary"
                      disabled={busy || Date.parse(m.starts_at) > Date.now()}
                    >
                      <FiAward aria-hidden="true" />
                      ثبت نتیجه و قرعه‌کشی
                    </button>
                  </form>
                )}

                <button
                  type="button"
                  className="fba-btn fba-btn-sm fba-btn-secondary"
                  onClick={() => setPreview(m.id)}
                >
                  <FiBell aria-hidden="true" />
                  اعلان
                </button>

                {m.status === 'open' && (
                  <>
                    <button
                      type="button"
                      className="fba-btn fba-btn-sm fba-btn-ghost"
                      disabled={busy}
                      onClick={() => setEditing(m.id)}
                    >
                      <FiEdit2 aria-hidden="true" />
                      نام
                    </button>
                    {m.can_predict && (
                      <button
                        type="button"
                        className="fba-btn fba-btn-sm fba-btn-ghost"
                        disabled={busy}
                        onClick={() => {
                          setDetail(m);
                          setType(m.prize_type);
                          setFormVersion((v) => v + 1);
                          document
                            .getElementById('football-details')
                            ?.scrollIntoView({ behavior: 'smooth' });
                        }}
                      >
                        <FiEdit2 aria-hidden="true" />
                        ویرایش
                      </button>
                    )}
                    <button
                      type="button"
                      className="fba-btn fba-btn-sm fba-btn-warn"
                      disabled={busy || !m.can_predict}
                      onClick={async () => {
                        if (await confirm('ثبت و ویرایش پیش‌بینی‌ها بسته شود؟'))
                          void run(() => client.post(`${url}/close`));
                      }}
                    >
                      <FiLock aria-hidden="true" />
                      بستن
                    </button>
                    <button
                      type="button"
                      className="fba-btn fba-btn-sm fba-btn-danger"
                      disabled={busy}
                      onClick={async () => {
                        if (await confirm('مسابقه بدون قرعه‌کشی لغو شود؟'))
                          void run(() => client.post(`${url}/void`));
                      }}
                    >
                      <FiSlash aria-hidden="true" />
                      لغو
                    </button>
                  </>
                )}

                <button
                  type="button"
                  className={`fba-btn fba-btn-sm ms-auto ${m.archived ? 'fba-btn-secondary' : 'fba-btn-ghost'}`}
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
                  {m.archived ? <FiEye aria-hidden="true" /> : <FiEyeOff aria-hidden="true" />}
                  {m.archived ? 'نمایش برای کاربران' : 'مخفی‌کردن'}
                </button>
              </div>

              {m.status === 'drawn' && <WinnerDisclosure match={m} />}
            </article>
          );
        })}
      </div>

      {!matches.isLoading && !matches.isError && matches.data?.items.length === 0 && (
        <div className="fba-empty-state">
          {search
            ? 'مسابقه‌ای با این جست‌وجو و وضعیت پیدا نشد.'
            : listState === 'all'
              ? 'هنوز مسابقه‌ای ساخته نشده است.'
              : 'مسابقه‌ای با این وضعیت پیدا نشد.'}
        </div>
      )}

      {!matches.isLoading && !matches.isError && (matches.data?.total ?? 0) > 0 && (
        <div className="fb-pagination">
          <span className="fb-pagination-info">
            نمایش {firstListItem.toLocaleString('fa-IR')} تا {lastListItem.toLocaleString('fa-IR')}{' '}
            از {(matches.data?.total ?? 0).toLocaleString('fa-IR')}
          </span>
          <div className="fb-pagination-actions">
            <button
              type="button"
              className="fb-page-btn"
              disabled={listPage === 0}
              onClick={() => setListPage((value) => Math.max(0, value - 1))}
            >
              قبلی
            </button>
            <span className="fb-pagination-info">
              صفحه {(listPage + 1).toLocaleString('fa-IR')} از{' '}
              {listPageCount.toLocaleString('fa-IR')}
            </span>
            <button
              type="button"
              className="fb-page-btn"
              disabled={listPage + 1 >= listPageCount}
              onClick={() => setListPage((value) => Math.min(listPageCount - 1, value + 1))}
            >
              بعدی
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
