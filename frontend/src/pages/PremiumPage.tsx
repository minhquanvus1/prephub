import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { billingApi } from '../api/endpoints';
import type { OrderView } from '../api/schemas';
import { ErrorBox, Spinner } from '../components/Feedback';
import Tilt3D from '../components/Tilt3D';
import { useAuth } from '../lib/auth';
import { formatDate } from '../lib/format';
import { usePageMeta } from '../lib/usePageMeta';

const vnd = (n: number) => n.toLocaleString('vi-VN') + 'đ';

const FREE = ['All practice tests & tasks', '5 AI-scored answers a day', 'Dictation, games & forum', 'Band prediction'];

export default function PremiumPage() {
  usePageMeta('Premium', 'Unlimited AI scoring and human tutor reviews for IELTS Writing and Speaking.');
  const { user } = useAuth();
  const { pathname } = useLocation();
  const plans = useQuery({ queryKey: ['plans'], queryFn: billingApi.plans });
  const ent = useQuery({ queryKey: ['entitlements'], queryFn: billingApi.entitlements, enabled: !!user });
  const [order, setOrder] = useState<OrderView | null>(null);
  const create = useMutation({ mutationFn: (plan: string) => billingApi.create(plan), onSuccess: setOrder });

  if (plans.isPending) return <Spinner />;
  if (plans.isError) return <ErrorBox error={plans.error} />;
  const premium = plans.data.plans.filter((p) => p.premiumDays > 0);
  const tutor = plans.data.plans.filter((p) => p.premiumDays === 0);

  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 p-8 text-white sm:p-12">
        <span className="absolute -right-16 -top-16 h-72 w-72 rounded-full bg-white/15 blur-3xl" />
        <div className="text-xs font-semibold uppercase tracking-widest text-white/80">GoIELTS Premium</div>
        <h1 className="mt-2 text-4xl font-bold sm:text-5xl">Practise more. Get real feedback.</h1>
        <p className="mt-3 max-w-xl text-white/90">Unlimited AI scoring for Writing and Speaking, plus reviews from real IELTS teachers. Pay by bank transfer — scan, pay, done.</p>
        {ent.data && (
          <div className="mt-5 inline-flex flex-wrap gap-2 rounded-2xl bg-white/15 px-4 py-2 text-sm">
            {ent.data.premium ? `⭐ Premium until ${formatDate(ent.data.premiumUntil!)}` : 'Free plan'} · 🧑‍🏫 {ent.data.tutorCredits} tutor credit
            {ent.data.tutorCredits === 1 ? '' : 's'}
          </div>
        )}
      </section>

      {!plans.data.paymentsEnabled && (
        <p className="rounded-xl bg-warn/15 p-4 text-sm">Payments aren't switched on yet on this server. You can still see the plans.</p>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Tilt3D className="h-full rounded-2xl" max={6}>
          <div className="card flex h-full flex-col p-6">
            <h2 className="text-xl font-semibold">Free</h2>
            <div className="mt-2 font-display text-4xl font-bold">0đ</div>
            <ul className="mt-5 flex-1 space-y-2 text-sm">
              {FREE.map((f) => (
                <li key={f}>✓ {f}</li>
              ))}
            </ul>
          </div>
        </Tilt3D>
        {premium.map((p, i) => (
          <Tilt3D key={p.id} className="h-full rounded-2xl" max={6}>
            <div className={`card relative flex h-full flex-col p-6 ${i === 1 ? 'border-2 border-accent shadow-xl' : ''}`}>
              {i === 1 && <span className="absolute -top-3 left-6 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-white">Best value</span>}
              <h2 className="text-xl font-semibold">{p.name}</h2>
              <div className="mt-2 font-display text-4xl font-bold">{vnd(p.amountVnd)}</div>
              {p.premiumDays >= 365 && <div className="text-sm text-ok">≈ {vnd(Math.round(p.amountVnd / 12))} / month</div>}
              <ul className="mt-5 flex-1 space-y-2 text-sm">
                <li>✓ 100 AI-scored answers a day</li>
                <li>✓ Examiner-style corrections & model answers</li>
                {p.tutorCredits > 0 && <li>✓ {p.tutorCredits} human tutor reviews included</li>}
                <li>✓ {p.description}</li>
              </ul>
              <BuyButton planId={p.id} user={!!user} pathname={pathname} disabled={!plans.data.paymentsEnabled} onBuy={(id) => create.mutate(id)} busy={create.isPending} />
            </div>
          </Tilt3D>
        ))}
      </div>

      <section>
        <h2 className="text-2xl font-bold">🧑‍🏫 Human tutor reviews</h2>
        <p className="mt-1 text-ink-soft">A real IELTS teacher grades your essay or speaking transcript on all four criteria and writes personal advice — usually within 48 hours.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {tutor.map((p) => (
            <div key={p.id} className="card flex flex-wrap items-center gap-4 p-5">
              <div className="flex-1">
                <div className="font-semibold">{p.name}</div>
                <div className="text-sm text-ink-soft">{p.description}</div>
              </div>
              <div className="font-display text-2xl font-bold">{vnd(p.amountVnd)}</div>
              <BuyButton planId={p.id} user={!!user} pathname={pathname} disabled={!plans.data.paymentsEnabled} onBuy={(id) => create.mutate(id)} busy={create.isPending} small />
            </div>
          ))}
        </div>
      </section>

      {create.isError && <ErrorBox error={create.error} />}
      {order && <Checkout order={order} onClose={() => setOrder(null)} />}
    </div>
  );
}

function BuyButton({ planId, user, pathname, disabled, onBuy, busy, small }: { planId: string; user: boolean; pathname: string; disabled: boolean; onBuy: (id: string) => void; busy: boolean; small?: boolean }) {
  if (!user)
    return (
      <Link to={`/login?next=${encodeURIComponent(pathname)}`} className={`btn-primary ${small ? '' : 'mt-6 w-full'}`}>
        Log in to buy
      </Link>
    );
  return (
    <button className={`btn-primary ${small ? '' : 'mt-6 w-full'}`} disabled={disabled || busy} onClick={() => onBuy(planId)}>
      {busy ? '…' : 'Choose'}
    </button>
  );
}

/** QR code for the bank transfer; polls until the bank confirms the payment. */
function Checkout({ order: initial, onClose }: { order: OrderView; onClose: () => void }) {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['order', initial.code],
    queryFn: () => billingApi.order(initial.code),
    initialData: initial,
    // Static QR: an admin confirms by hand, so there is no point asking every few seconds.
    refetchInterval: (q) => (q.state.data?.status !== 'PENDING' ? false : q.state.data?.accountNo ? 4000 : 15000),
  });
  const paid = data.status === 'PAID';
  useEffect(() => {
    if (paid) {
      qc.invalidateQueries({ queryKey: ['entitlements'] });
      qc.invalidateQueries({ queryKey: ['ai-quota'] });
    }
  }, [paid, qc]);
  const [copied, setCopied] = useState('');
  const [qrBroken, setQrBroken] = useState(false);
  const staticQr = !data.accountNo; // the owner's own bank QR image, no bank details configured
  const copy = (label: string, v: string) => navigator.clipboard?.writeText(v).then(() => setCopied(label));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/50 p-4" role="dialog" aria-modal="true" aria-label="Pay by bank transfer">
      <div className="promo-in w-full max-w-md rounded-3xl bg-card p-6 shadow-2xl">
        {paid ? (
          <div className="py-6 text-center">
            <div className="text-6xl">🎉</div>
            <h2 className="mt-3 text-2xl font-bold">Payment received!</h2>
            <p className="mt-1 text-ink-soft">{data.planName} is now active on your account.</p>
            <button className="btn-primary mt-6" onClick={onClose}>
              Start practising
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold">Scan to pay</h2>
                <p className="text-sm text-ink-soft">{data.planName}</p>
              </div>
              <button onClick={onClose} className="text-ink-soft" aria-label="Close">
                ✕
              </button>
            </div>
            {data.qrUrl && !qrBroken && (
              <img src={data.qrUrl} alt="Bank QR code" onError={() => setQrBroken(true)} className="mx-auto mt-4 w-64 rounded-xl bg-white p-2" />
            )}
            {qrBroken && <p className="mt-4 rounded-xl bg-warn/15 p-3 text-sm">The QR code image is missing. Please contact us to pay.</p>}
            <dl className="mt-4 space-y-2 rounded-xl bg-paper-deep p-4 text-sm">
              {[
                ['Bank', data.bankName],
                ['Account', data.accountNo],
                ['Name', data.accountName],
                ['Amount', vnd(data.amount)],
                ['Transfer note', data.code],
              ].filter(([, v]) => !!v).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3">
                  <dt className="text-ink-soft">{k}</dt>
                  <dd className="flex items-center gap-2 font-semibold">
                    {v}
                    {(k === 'Account' || k === 'Transfer note' || k === 'Amount') && (
                      <button className="rounded bg-ink/10 px-1.5 text-xs font-normal" onClick={() => copy(k, k === 'Amount' ? String(data.amount) : String(v))}>
                        {copied === k ? 'Copied' : 'Copy'}
                      </button>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            {staticQr ? (
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink-soft">
                <li>Scan the QR code with your banking app.</li>
                <li>
                  Enter the amount <b className="text-ink">{vnd(data.amount)}</b>.
                </li>
                <li>
                  Write <b className="text-ink">{data.code}</b> as the transfer note, exactly — that's how we know the payment is yours.
                </li>
              </ol>
            ) : (
              <p className="mt-3 text-xs text-ink-soft">
                Open your banking app, scan the code (or copy the details) and <b>keep the transfer note {data.code}</b> exactly — that's how we match your payment.
              </p>
            )}
            <div className="mt-4 flex items-center gap-2 text-sm text-ink-soft">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink/20 border-t-accent" />
              {staticQr
                ? "We'll activate your plan as soon as we see your transfer (usually within a few hours). This page updates by itself, and you'll get a notification."
                : 'Waiting for your bank… this page updates automatically.'}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
