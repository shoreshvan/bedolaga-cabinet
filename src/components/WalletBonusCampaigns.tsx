import { EditIcon, TrashIcon } from './icons';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from './primitives/Dialog';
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
const localInput = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const input = 'mt-1 block w-full rounded-lg border border-dark-600 bg-dark-800 p-2';
const action = 'rounded-lg bg-accent-500 px-4 py-2 text-on-accent disabled:opacity-50';

export default function WalletBonusCampaigns() {
  const cache = useQueryClient();
  const canCreate = usePermissionStore((s) => s.hasPermission('campaigns:create'));
  const canEdit = usePermissionStore((s) => s.hasPermission('campaigns:edit'));
  const canDelete = usePermissionStore((s) => s.hasPermission('campaigns:delete'));
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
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
      api.request({
        method: editing ? 'PUT' : 'POST',
        url: editing ? url + '/' + editing.id : url,
        data: {
          name: form.name.trim(),
          starts_at:
            editing && form.start === localInput(editing.starts_at)
              ? editing.starts_at
              : form.start
                ? new Date(form.start).toISOString()
                : null,
          ends_at:
            editing && form.end === localInput(editing.ends_at)
              ? editing.ends_at
              : new Date(form.end).toISOString(),
          minimum_toman: Number(form.minimum),
          percent: Number(form.percent),
          gateways: form.selected,
        },
      }),
    onSuccess: () => {
      setStep(0);
      setForm(fresh());
      setEditing(null);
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
  const remove = useMutation({
    mutationFn: (id: number) => api.delete(url + '/' + id),
    onSuccess: () => {
      setConfirmDelete(null);
      void cache.invalidateQueries({ queryKey: ['wallet-bonus-campaigns'] });
    },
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
        <div
          key={c.id}
          className="flex flex-col gap-3 rounded-xl border border-dark-700 bg-dark-800/50 p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0 break-words leading-6">
            <strong>{c.name}</strong> · {c.percent}٪ پاداش · حداقل مبلغ شارژ{' '}
            {c.minimum_toman.toLocaleString('fa-IR')} تومان
            <p>
              {display(c.starts_at)} تا {display(c.ends_at)} ·{' '}
              {c.gateways.map((g) => methods[g]).join('، ')}
            </p>
          </div>
          {!step && (canEdit || canDelete) && (
            <div className="flex shrink-0 gap-2 border-t border-dark-700 pt-3 sm:border-t-0 sm:pt-0">
              {canEdit && (
                <button
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-accent-500/40 bg-accent-500/10 px-4 font-medium text-accent-400 hover:bg-accent-500/20 focus-visible:ring-2 focus-visible:ring-accent-500"
                  onClick={() => {
                    setEditing(c);
                    setConfirmDelete(null);
                    setSaved(false);
                    setError('');
                    setForm({
                      name: c.name,
                      start: localInput(c.starts_at),
                      end: localInput(c.ends_at),
                      minimum: String(c.minimum_toman),
                      percent: String(c.percent),
                      selected: [...c.gateways],
                    });
                    setStep(1);
                  }}
                >
                  <EditIcon className="h-4 w-4" /> ویرایش
                </button>
              )}
              {canDelete && (
                <Dialog
                  open={confirmDelete === c.id}
                  onOpenChange={(open) => {
                    if (remove.isPending) return;
                    if (open) {
                      remove.reset();
                      setSaved(false);
                    }
                    setConfirmDelete(open ? c.id : null);
                  }}
                >
                  <DialogTrigger asChild>
                    <button className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-error-500/40 bg-error-500/10 px-4 font-medium text-error-400 hover:bg-error-500/20 focus-visible:ring-2 focus-visible:ring-error-500">
                      <TrashIcon className="h-4 w-4" /> حذف
                    </button>
                  </DialogTrigger>
                  <DialogContent
                    dir="rtl"
                    showCloseButton={false}
                    className="inset-0 m-auto h-fit max-h-[85dvh] w-[calc(100%_-_2rem)] max-w-sm translate-x-0 translate-y-0 overscroll-contain p-4 text-start sm:p-6"
                  >
                    <div className="flex items-center gap-3">
                      <span className="rounded-lg bg-error-500/15 p-2 text-error-400">
                        <TrashIcon className="h-5 w-5" />
                      </span>
                      <DialogTitle>حذف کمپین پاداش</DialogTitle>
                    </div>
                    <DialogDescription className="break-words leading-6">
                      کمپین «{c.name}» حذف شود؟ پاداش‌هایی که کاربران قبلاً دریافت کرده‌اند حفظ می‌شوند.
                    </DialogDescription>
                    {remove.isError && (
                      <p role="alert" className="text-sm text-error-400">
                        حذف انجام نشد. دوباره تلاش کنید.
                      </p>
                    )}
                    <div className="flex justify-end gap-2">
                      <button
                        className="min-h-11 rounded-lg border border-dark-600 px-4 text-dark-200 hover:bg-dark-800"
                        disabled={remove.isPending}
                        onClick={() => setConfirmDelete(null)}
                      >
                        انصراف
                      </button>
                      <button
                        className="min-h-11 rounded-lg bg-error-500 px-4 font-medium text-white hover:bg-error-600 disabled:opacity-50"
                        disabled={remove.isPending}
                        onClick={() => remove.mutate(c.id)}
                      >
                        {remove.isPending ? 'در حال حذف…' : 'تأیید حذف'}
                      </button>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </div>
          )}
        </div>
      ))}
      {saved && <p role="status">کمپین ثبت شد.</p>}
      {!step && canCreate && (
        <button
          className={action}
          onClick={() => {
            setEditing(null);
            setConfirmDelete(null);
            setForm(fresh());
            setStep(1);
            setSaved(false);
            setError('');
          }}
        >
          تعریف کمپین پاداش
        </button>
      )}
      {step > 0 && (editing ? canEdit : canCreate) && (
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
                حداقل مبلغ هر شارژ (تومان)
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
                {form.percent}٪ پاداش · حداقل مبلغ شارژ{' '}
                {Number(form.minimum).toLocaleString('fa-IR')} تومان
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
