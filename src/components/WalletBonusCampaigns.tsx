import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import api from '../api/client';
import { usePermissionStore } from '@/store/permissions';

const url = '/cabinet/admin/wallet-bonus-campaigns';
const methods = {
  nowpayments: 'NOWPayments',
  atlaspay: 'اطلس‌پی',
  tonpays: 'تون‌پی',
  hooshpay: 'هوش‌پی',
};
type Gateway = keyof typeof methods;
const gateways = Object.keys(methods) as Gateway[];
type Campaign = {
  id: number;
  name: string;
  starts_at: string;
  ends_at: string;
  minimum_toman: number;
  percent: number;
  gateways: Gateway[];
};
const fresh = () => ({
  name: '',
  start: '',
  end: '',
  minimum: '',
  percent: '',
  selected: [...gateways],
});
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const display = (value: string) => new Date(value).toLocaleString('fa-IR');
const input = 'mt-1 block w-full rounded-lg border border-dark-600 bg-dark-800 p-2';
const action = 'rounded-lg bg-accent-500 px-4 py-2 text-on-accent disabled:opacity-50';

export default function WalletBonusCampaigns() {
  const cache = useQueryClient();
  const canCreate = usePermissionStore((s) => s.hasPermission('campaigns:create'));
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(fresh);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const list = useQuery({
    queryKey: ['wallet-bonus-campaigns'],
    queryFn: async () => (await api.get<Campaign[]>(url)).data,
  });
  const create = useMutation({
    mutationFn: () =>
      api.post(url, {
        name: form.name.trim(),
        starts_at: form.start ? new Date(form.start).toISOString() : null,
        ends_at: new Date(form.end).toISOString(),
        minimum_toman: Number(form.minimum),
        percent: Number(form.percent),
        gateways: form.selected,
      }),
    onSuccess: () => {
      setStep(0);
      setForm(fresh());
      setSaved(true);
      void cache.invalidateQueries({ queryKey: ['wallet-bonus-campaigns'] });
    },
    onError: (e) =>
      setError(
        isAxiosError(e) && typeof e.response?.data?.detail === 'string'
          ? e.response.data.detail
          : 'ثبت کمپین انجام نشد. اطلاعات و اتصال را بررسی کنید.',
      ),
  });
  const update = (key: 'name' | 'start' | 'end' | 'minimum' | 'percent', value: string) =>
    setForm({ ...form, [key]: value });
  return (
    <section dir="rtl" className="mb-6 space-y-3 rounded-xl border border-dark-700 bg-dark-900 p-4">
      <h2 className="font-semibold">پاداش شارژ کیف پول</h2>
      {list.isLoading && <p>در حال دریافت کمپین‌ها…</p>}
      {list.isError && (
        <button onClick={() => list.refetch()}>دریافت کمپین‌ها ناموفق بود؛ تلاش دوباره</button>
      )}
      {list.data?.length === 0 && (
        <p className="text-sm text-dark-400">کمپین فعال یا زمان‌بندی‌شده‌ای وجود ندارد.</p>
      )}
      {list.data?.map((c) => (
        <div key={c.id} className="border-b border-dark-700 pb-2 text-sm">
          <strong>{c.name}</strong> · {c.percent}٪ برای شارژ بیشتر از{' '}
          {c.minimum_toman.toLocaleString('fa-IR')} تومان
          <p>
            {display(c.starts_at)} تا {display(c.ends_at)} ·{' '}
            {c.gateways.map((g) => methods[g]).join('، ')}
          </p>
        </div>
      ))}
      {saved && <p role="status">کمپین ثبت شد.</p>}
      {!step && canCreate && (
        <button
          className={action}
          onClick={() => {
            setStep(1);
            setSaved(false);
            setError('');
          }}
        >
          تعریف کمپین پاداش
        </button>
      )}
      {step > 0 && canCreate && (
        <form
          className="grid max-w-lg gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            setError('');
            if (!form.name.trim()) {
              setError('نام کمپین را وارد کنید.');
              return;
            }
            if (
              step === 2 &&
              new Date(form.end).getTime() <=
                Math.max(Date.now(), form.start ? new Date(form.start).getTime() : 0)
            ) {
              setError('پایان باید در آینده و بعد از شروع باشد.');
              return;
            }
            if (step === 3 && !form.selected.length) {
              setError('حداقل یک درگاه انتخاب کنید.');
              return;
            }
            if (step === 4) create.mutate();
            else setStep(step + 1);
          }}
        >
          {step === 1 && (
            <label>
              نام کمپین
              <input
                className={input}
                required
                maxLength={64}
                value={form.name}
                onChange={(e) => update('name', e.target.value)}
              />
            </label>
          )}
          {step === 2 && (
            <>
              <p>ساعت محلی دستگاه ({zone})</p>
              <label>
                شروع (خالی یعنی همین حالا)
                <input
                  className={input}
                  type="datetime-local"
                  value={form.start}
                  onChange={(e) => update('start', e.target.value)}
                />
              </label>
              <label>
                پایان
                <input
                  className={input}
                  required
                  type="datetime-local"
                  value={form.end}
                  onChange={(e) => update('end', e.target.value)}
                />
              </label>
            </>
          )}
          {step === 3 && (
            <>
              <label>
                شارژ بیشتر از (تومان)
                <input
                  className={input}
                  required
                  type="number"
                  min="0"
                  max={Number.MAX_SAFE_INTEGER}
                  step="1"
                  value={form.minimum}
                  onChange={(e) => update('minimum', e.target.value)}
                />
              </label>
              <label>
                درصد پاداش
                <input
                  className={input}
                  required
                  type="number"
                  min="1"
                  max="100"
                  step="1"
                  value={form.percent}
                  onChange={(e) => update('percent', e.target.value)}
                />
              </label>
              <fieldset>
                <legend>درگاه‌های مشمول</legend>
                {gateways.map((g) => (
                  <label key={g} className="me-3 inline-flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={form.selected.includes(g)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          selected: e.target.checked
                            ? [...form.selected, g]
                            : form.selected.filter((x) => x !== g),
                        })
                      }
                    />
                    {methods[g]}
                  </label>
                ))}
              </fieldset>
            </>
          )}
          {step === 4 && (
            <div>
              <strong>{form.name}</strong>
              <p>
                {form.start ? display(form.start) : 'همین حالا'} تا {display(form.end)}
              </p>
              <p>
                {form.percent}٪ برای هر شارژ بیشتر از {Number(form.minimum).toLocaleString('fa-IR')}{' '}
                تومان
              </p>
              <p>{form.selected.map((g) => methods[g]).join('، ')}</p>
            </div>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="flex gap-4">
            <button className={action} disabled={create.isPending}>
              {step === 4 ? 'تأیید و ثبت' : 'ادامه'}
            </button>
            {step > 1 && (
              <button
                type="button"
                disabled={create.isPending}
                onClick={() => {
                  setStep(step - 1);
                  setError('');
                }}
              >
                بازگشت
              </button>
            )}
            <button
              type="button"
              disabled={create.isPending}
              onClick={() => {
                setStep(0);
                setForm(fresh());
              }}
            >
              انصراف
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
