import FootballScoreboard from './FootballScoreboard';
import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FiEdit2, FiLock, FiPlus, FiSave, FiSlash, FiTrash2, FiAward, FiX } from 'react-icons/fi';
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
export default function AdminFootball() {
  const cache = useQueryClient(),
    { confirm } = useNativeDialog();
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(''),
    [type, setType] = useState('days'),
    [editing, setEditing] = useState<number | null>(null),
    [formVersion, setFormVersion] = useState(0);
  const [detail, setDetail] = useState<Match | null>(null);
  const start = detail ? new Date(detail.starts_at) : null;
  const localStart = start
    ? new Date(start.getTime() - start.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    : '';
  const matches = useQuery({
    queryKey: ['football-matches'],
    queryFn: async () => {
      try {
        return (await client.get<Match[]>('/cabinet/football/admin/matches/list')).data;
      } catch (error) {
        const status = (error as { response?: { status?: number } }).response?.status;
        if (status !== 404 && status !== 405) throw error;
        return (await client.get<Match[]>('/cabinet/football/matches')).data;
      }
    },
    retry: false,
    refetchInterval: 30000,
  });
  const matchLoadError = matches.error as {
    response?: { status?: number; data?: { detail?: string } };
  } | null;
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
      await cache.invalidateQueries({ queryKey: ['football-matches'] });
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
      {matches.data?.map((m) => {
        const url = `${base}/${m.id}`;
        return (
          <article
            key={m.id}
            className="relative space-y-4 overflow-hidden rounded-2xl border border-dark-700/80 bg-gradient-to-br from-dark-900 via-dark-900 to-dark-950 p-5 shadow-xl shadow-black/20"
          >
            <header>
              <button type="button" className="btn-secondary" onClick={() => setPreview(m.id)}>
                📣 اعلان مسابقه
              </button>
              <h2 className="text-lg font-bold">{m.title || `مسابقهٔ ${m.id}`}</h2>
              <p className="text-sm text-dark-400">
                {new Date(m.starts_at).toLocaleString('fa-IR')} · {m.participant_count ?? 0}{' '}
                شرکت‌کننده ·{' '}
                {m.status === 'void'
                  ? 'لغوشده'
                  : m.status === 'drawn'
                    ? 'قرعه‌کشی شده'
                    : m.can_predict
                      ? 'ثبت پیش‌بینی باز است'
                      : 'ثبت پیش‌بینی بسته است'}
              </p>
            </header>
            <FootballScoreboard
              match={m}
              form={m.status === 'open' ? `football-result-${m.id}` : undefined}
            />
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
            {!m.archived && (
              <button
                className="btn-ghost"
                disabled={busy}
                onClick={async () => {
                  if (
                    await confirm(
                      m.status === 'drawn'
                        ? 'این مسابقه از فهرست کاربران بایگانی می‌شود. سوابق برندگان و جایزه‌ها حفظ می‌شوند.'
                        : 'مسابقه لغو و از فهرست کاربران بایگانی شود؟ شرکت‌کنندگان پیام لغو دریافت می‌کنند.',
                    )
                  )
                    void run(() => client.delete(url));
                }}
              >
                <FiTrash2 />
                {m.status === 'drawn' ? 'بایگانی مسابقه' : 'لغو و حذف از فهرست'}
              </button>
            )}
            {m.archived && (
              <p className="text-sm text-dark-400">از فهرست کاربران بایگانی شده است</p>
            )}
          </article>
        );
      })}
      {!matches.isLoading && !matches.isError && matches.data?.length === 0 && (
        <p className="rounded-2xl border border-dashed border-dark-700 bg-dark-900/60 p-6 text-center text-dark-400">
          هنوز مسابقه‌ای ساخته نشده است.
        </p>
      )}
    </main>
  );
}
