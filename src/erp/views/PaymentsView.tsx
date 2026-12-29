import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Download, Landmark, Smartphone, X } from 'lucide-react';
import type { PublicUser, UniversityConfig } from '../../../server/erpTypes';
import { erpFetch, escapeHtml, formatINR, printHtmlFile } from '../api';

interface FeeItemDto {
  id: string;
  studentId: string;
  studentName?: string;
  category: string;
  title: string;
  semester: number;
  amount: number;
  dueDate: string;
  status: 'Pending' | 'Paid';
  paidAt?: string;
  paymentId?: string;
}

interface PaymentDto {
  id: string;
  receiptNo: string;
  amount: number;
  method: string;
  referenceId: string;
  status: string;
  paidAt: string;
  payerHint: string;
}

export function PaymentsView({ user, config }: { user: PublicUser; config: UniversityConfig }) {
  const [fees, setFees] = useState<FeeItemDto[]>([]);
  const [payments, setPayments] = useState<PaymentDto[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [method, setMethod] = useState<'UPI' | 'Debit Card' | 'Credit Card' | 'Net Banking'>('UPI');
  const [payerHint, setPayerHint] = useState('');
  const [processing, setProcessing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await erpFetch<{ fees: FeeItemDto[]; payments: PaymentDto[] }>('/payments');
      setFees(res.fees);
      setPayments(res.payments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load payment records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pendingFees = fees.filter((f) => f.status === 'Pending');
  const paidFees = fees.filter((f) => f.status === 'Paid');
  const pendingTotal = pendingFees.reduce((s, f) => s + f.amount, 0);
  const paidTotal = paidFees.reduce((s, f) => s + f.amount, 0);
  const selectedTotal = pendingFees
    .filter((f) => selectedIds.includes(f.id))
    .reduce((s, f) => s + f.amount, 0);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcessing(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await erpFetch<{ payment: PaymentDto; paidCount: number }>('/payments/pay', {
        method: 'POST',
        body: JSON.stringify({
          feeItemIds: selectedIds,
          method,
          payerHint: payerHint || method,
        }),
      });
      setCheckoutOpen(false);
      setSelectedIds([]);
      setPayerHint('');
      setSuccess(
        `Payment verified! Receipt ${res.payment.receiptNo} (${formatINR(res.payment.amount)}) is ready to download.`
      );
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment verification failed.');
    } finally {
      setProcessing(false);
    }
  };

  const downloadReceipt = (p: PaymentDto) => {
    printHtmlFile(
      `${p.receiptNo.replace(/[^a-zA-Z0-9_-]/g, '')}.html`,
      `<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${escapeHtml(p.receiptNo)}</title></head>
      <body style="font-family:system-ui,sans-serif;padding:36px;color:#0f172a;max-width:640px;margin:auto">
      <h1 style="color:#1d4ed8;margin:0">${escapeHtml(config.name)}</h1>
      <p style="margin:4px 0 24px;color:#475569">${escapeHtml(config.campusAddress)}</p>
      <hr style="border:none;border-top:1px solid #cbd5e1;margin-bottom:20px"/>
      <h2>Official Fee Payment Receipt</h2>
      <p><strong>Receipt No:</strong> ${escapeHtml(p.receiptNo)}</p>
      <p><strong>Student / Payer:</strong> ${escapeHtml(user.name)} (${escapeHtml(user.universityId)})</p>
      <p><strong>Amount Paid:</strong> ${escapeHtml(formatINR(p.amount))}</p>
      <p><strong>Method:</strong> ${escapeHtml(p.method)} (${escapeHtml(p.payerHint)})</p>
      <p><strong>Transaction Reference:</strong> ${escapeHtml(p.referenceId)}</p>
      <p><strong>Date:</strong> ${escapeHtml(p.paidAt.slice(0, 10))}</p>
      <p><strong>Status:</strong> ${escapeHtml(p.status)}</p>
      </body></html>`
    );
  };

  if (loading) {
    return <div className="h-56 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Fees & Payments</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Tuition, examination, hostel, transport, and university charges with instant verified receipts.
        </p>
      </div>

      {error && (
        <div className="p-3.5 text-sm rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200">
          {error}
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 p-3.5 text-sm rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {success}
        </div>
      )}

      {/* Totals */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500">Pending Dues</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1">
            {formatINR(pendingTotal)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500">Total Paid</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
            {formatINR(paidTotal)}
          </p>
        </div>
        <div className="bg-brand-700 text-white rounded-2xl p-5 flex flex-col justify-between gap-2">
          <p className="text-xs text-blue-100">Selected to Pay</p>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xl font-bold font-mono tabular-nums">{formatINR(selectedTotal)}</span>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => setCheckoutOpen(true)}
              className="min-h-[38px] px-4 text-xs font-semibold text-brand-900 bg-white hover:bg-blue-50 disabled:opacity-50 rounded-xl cursor-pointer"
            >
              Pay Now
            </button>
          </div>
        </div>
      </section>

      {/* Pending Fee Items */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Pending Fee Items ({pendingFees.length})</h2>
          {pendingFees.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setSelectedIds(
                  selectedIds.length === pendingFees.length ? [] : pendingFees.map((f) => f.id)
                )
              }
              className="text-xs font-medium text-brand-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              {selectedIds.length === pendingFees.length ? 'Clear all' : 'Select all'}
            </button>
          )}
        </div>

        {pendingFees.length === 0 ? (
          <p className="text-sm text-emerald-700 dark:text-emerald-400 py-6 text-center">
            No outstanding dues. All semester fees are cleared.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {pendingFees.map((fee) => {
              const checked = selectedIds.includes(fee.id);
              return (
                <label
                  key={fee.id}
                  className="py-3.5 flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(fee.id)}
                      className="w-5 h-5 accent-brand-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{fee.title}</p>
                      <p className="text-xs text-slate-500">
                        {fee.category} · Due <span className="font-mono">{fee.dueDate}</span>
                        {fee.studentName ? ` · ${fee.studentName}` : ''}
                      </p>
                    </div>
                  </div>
                  <p className="font-mono font-bold tabular-nums text-sm shrink-0">
                    {formatINR(fee.amount)}
                  </p>
                </label>
              );
            })}
          </div>
        )}
      </section>

      {/* Payment History & Receipts */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
        <h2 className="text-base font-semibold">Payment History & Receipts</h2>
        {payments.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">No completed payments yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {payments.map((p) => (
              <div key={p.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold font-mono">{p.receiptNo}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {p.method} ({p.payerHint}) · Ref <span className="font-mono">{p.referenceId}</span> · {p.paidAt.slice(0, 10)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    {formatINR(p.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => downloadReceipt(p)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 text-xs font-medium rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Receipt
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Checkout Modal */}
      {checkoutOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handlePay}
            className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 space-y-5 border border-slate-200 dark:border-slate-800"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Complete Payment</h2>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex items-baseline justify-between">
              <span className="text-xs text-slate-500">Total Payable ({selectedIds.length} items)</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-brand-700 dark:text-blue-400">
                {formatINR(selectedTotal)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {([
                { id: 'UPI', icon: Smartphone },
                { id: 'Debit Card', icon: CreditCard },
                { id: 'Credit Card', icon: CreditCard },
                { id: 'Net Banking', icon: Landmark },
              ] as const).map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethod(m.id)}
                    className={`min-h-[48px] px-3 flex items-center gap-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                      method === m.id
                        ? 'bg-brand-50 dark:bg-blue-950 border-brand-600 text-brand-900 dark:text-blue-200'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {m.id}
                  </button>
                );
              })}
            </div>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              <span className="block mb-1">
                {method === 'UPI' ? 'UPI ID' : method === 'Net Banking' ? 'Bank Name' : 'Card Label (last 4 digits)'}
              </span>
              <input
                required
                placeholder={method === 'UPI' ? 'student@upi' : method === 'Net Banking' ? 'HDFC / SBI' : '•••• 4821'}
                value={payerHint}
                onChange={(e) => setPayerHint(e.target.value)}
                className="w-full min-h-[44px] px-3.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>

            <p className="text-[11px] text-slate-500">
              Sandbox checkout — verified directly by the backend server to issue a downloadable receipt.
            </p>

            <button
              type="submit"
              disabled={processing}
              className="w-full min-h-[48px] text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 disabled:opacity-60 rounded-xl cursor-pointer"
            >
              {processing ? 'Verifying payment...' : `Confirm & Pay ${formatINR(selectedTotal)}`}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
