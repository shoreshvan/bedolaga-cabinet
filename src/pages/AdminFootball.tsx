import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNativeDialog } from '../platform/hooks/useNativeDialog';
import client from '../api/client';

interface Match {
  id: number;
  home_team: string;
  away_team: string;
  status: string;
  starts_at: string;
}

export default function AdminFootball() {
  const { confirm } = useNativeDialog();
  const cache = useQueryClient();
  const matches = useQuery({
    queryKey: ['football-matches'],
    queryFn: async () => (await client.get<Match[]>('/cabinet/football/matches')).data,
    retry: false,
  });
  const [prizeType, setPrizeType] = useState('days');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  async function send(path: string, data: object, form: HTMLFormElement) {
    setBusy(true);
    try {
      await client.post(`/cabinet/football/admin/matches${path}`, data);
      form.reset();
      setNotice('تغییر ثبت شد.');
      await cache.invalidateQueries({ queryKey: ['football-matches'] });
    } catch {
      setNotice('ثبت نشد. دسترسی، زمان و وضعیت مسابقه را بررسی کنید.');
    } finally {
      setBusy(false);
    }
  }
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    void send(
      '',
      {
        home_team: fields.get('home'),
        away_team: fields.get('away'),
        starts_at: new Date(String(fields.get('start'))).toISOString(),
        prize_type: fields.get('type'),
        prediction_mode: fields.get('mode'),
        gift_tariff_id: prizeType === 'subscription' ? Number(fields.get('tariff')) : null,
        prize_value: Number(fields.get('value')),
        max_winners: Number(fields.get('winners')),
      },
      form,
    );
  }
  return (
    <main dir="rtl" className="space-y-4">
      <h1 className="text-2xl">مدیریت پیش‌بینی فوتبال</h1>
      {matches.isError ? (
        <p>بخش فوتبال در دسترس نیست.</p>
      ) : (
        <form onSubmit={create} className="card grid gap-3">
          <label>
            میزبان <input required maxLength={100} name="home" />
          </label>
          <label>
            مهمان <input required maxLength={100} name="away" />
          </label>
          <label>
            شروع به وقت محلی <input required type="datetime-local" name="start" />
          </label>
          <label>
            جایزه{' '}
            <select name="type" value={prizeType} onChange={(e) => setPrizeType(e.target.value)}>
              <option value="subscription">اشتراک هدیه (تعداد روز)</option>
              <option value="days">روز اشتراک</option>
              <option value="traffic">گیگابایت</option>
            </select>
          </label>
          <label>
            نوع پیش‌بینی{' '}
            <select name="mode">
              <option value="outcome">برد، مساوی یا باخت</option>
              <option value="exact">نتیجه دقیق</option>
            </select>
          </label>
          {prizeType === 'subscription' && (
            <label>
              شناسه تعرفه هدیه <input name="tariff" required type="number" min="1" />
            </label>
          )}
          <label>
            مقدار برای هر نفر <input required type="number" min="1" max="10000" name="value" />
          </label>
          <label>
            تعداد برنده <input required type="number" min="1" max="10000" name="winners" />
          </label>
          <button disabled={busy || matches.isLoading}>ساخت مسابقه</button>
        </form>
      )}
      <p role="status">{notice}</p>
      {matches.data
        ?.filter((m) => m.status === 'open')
        .map((m) => (
          <form
            className="card space-y-3"
            key={m.id}
            onSubmit={async (event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const fields = new FormData(form);
              if (await confirm('نتیجه نهایی است و قرعه انجام می‌شود. ثبت شود؟'))
                void send(
                  `/${m.id}/result`,
                  {
                    home_goals: Number(fields.get('home')),
                    away_goals: Number(fields.get('away')),
                  },
                  form,
                );
            }}
          >
            <h2>
              {m.home_team} ـ {m.away_team}
            </h2>
            <label>
              گل میزبان <input required type="number" min="0" max="99" name="home" />
            </label>
            <label>
              گل مهمان <input required type="number" min="0" max="99" name="away" />
            </label>
            <button disabled={busy || Date.parse(m.starts_at) > Date.now()}>
              ثبت نتیجه و قرعه
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async (event) => {
                const form = event.currentTarget.form;
                if (form && (await confirm('مسابقه لغو شود؟')))
                  void send(`/${m.id}/void`, {}, form);
              }}
            >
              لغو مسابقه
            </button>
          </form>
        ))}
    </main>
  );
}
