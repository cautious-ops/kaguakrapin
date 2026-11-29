import React, { useState, useEffect } from 'react';
import {
  X,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Receipt,
  Sparkles,
  Smartphone,
  Mail,
  Layers,
} from 'lucide-react';
import {
  AuthUser,
  BulkPricingTier,
  CreditsSummary,
  PaymentTransaction,
  PublicAuthConfig,
  SingleCheckPack,
} from '../types';
import {
  DEFAULT_SINGLE_CHECK_PACKS,
  DEFAULT_BULK_TIERS,
  initializePaystackPayment,
  verifyPaystackPayment,
  fetchPaymentHistory,
  setStoredSessionToken,
} from '../services/authAndBilling';

interface PaystackModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AuthUser | null;
  credits: CreditsSummary | null;
  config: PublicAuthConfig | null;
  initialBulkTierId?: BulkPricingTier['id'] | null;
  initialSingleChecks?: number | null;
  onCreditsUpdated: (credits: CreditsSummary, transactions?: PaymentTransaction[]) => void;
  onSessionCreated: (user: AuthUser, credits: CreditsSummary) => void;
}

const DEFAULT_SKIP_LOGIN_EMAIL = 'mwashcyber@gmail.com';

function isRunningInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export const PaystackModal: React.FC<PaystackModalProps> = ({
  isOpen,
  onClose,
  user,
  credits,
  config,
  initialBulkTierId = null,
  initialSingleChecks = null,
  onCreditsUpdated,
  onSessionCreated,
}) => {
  const singlePacks: SingleCheckPack[] = config?.pricing?.singlePacks?.length
    ? config.pricing.singlePacks
    : DEFAULT_SINGLE_CHECK_PACKS;
  const bulkTiers = config?.pricing?.bulkTiers?.length ? config.pricing.bulkTiers : DEFAULT_BULK_TIERS;

  const minChecks = config?.pricing?.minChecks ?? 2;
  const minAmountKes = config?.pricing?.minAmountKes ?? 20;

  const [packCategory, setPackCategory] = useState<'single' | 'bulk'>(
    initialBulkTierId ? 'bulk' : 'single'
  );
  const [selectedPackId, setSelectedPackId] = useState<SingleCheckPack['id']>(
    (singlePacks.find((p) => p.checks === initialSingleChecks)?.id || singlePacks[0].id)
  );
  const [selectedBulkTierId, setSelectedBulkTierId] = useState<BulkPricingTier['id']>(
    initialBulkTierId || bulkTiers[0].id
  );
  const [guestEmail, setGuestEmail] = useState<string>(DEFAULT_SKIP_LOGIN_EMAIL);
  const [activeTab, setActiveTab] = useState<'buy' | 'history'>('buy');
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingTx, setPendingTx] = useState<{
    reference: string;
    authorization_url: string;
    amountKes: number;
    checksCount: number;
  } | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);

  useEffect(() => {
    if (initialBulkTierId) {
      setPackCategory('bulk');
      setSelectedBulkTierId(initialBulkTierId);
      setActiveTab('buy');
    } else if (initialSingleChecks) {
      const matchedPack = singlePacks.find((p) => p.checks === initialSingleChecks);
      if (matchedPack) {
        setPackCategory('single');
        setSelectedPackId(matchedPack.id);
        setActiveTab('buy');
      }
    }
  }, [initialBulkTierId, initialSingleChecks, singlePacks]);

  useEffect(() => {
    if (!isOpen || !user) return;
    fetchPaymentHistory()
      .then((data) => {
        setTransactions(data.transactions || []);
        if (data.credits) onCreditsUpdated(data.credits, data.transactions);
      })
      .catch(() => {});
  }, [isOpen, user?.sub]);

  if (!isOpen) return null;

  const activeSinglePack = singlePacks.find((p) => p.id === selectedPackId) || singlePacks[0];
  const activeBulkTier = bulkTiers.find((t) => t.id === selectedBulkTierId) || bulkTiers[0];
  const totalKes =
    packCategory === 'bulk' ? activeBulkTier.amountKes : activeSinglePack.amountKes;
  const totalChecksLabel =
    packCategory === 'bulk'
      ? `${activeBulkTier.label} (${activeBulkTier.checksGranted} Checks)`
      : `${activeSinglePack.checks} Checks`;

  const handleStartCheckout = async () => {
    setError(null);
    setSuccessNotice(null);

    let effectiveEmail: string | undefined;
    if (!user) {
      const cleanEmail = guestEmail.trim() || DEFAULT_SKIP_LOGIN_EMAIL;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setError('Please enter a valid email address for the Paystack receipt before paying.');
        return;
      }
      effectiveEmail = cleanEmail;
    }

    setLoading(true);
    try {
      const data = await initializePaystackPayment(
        packCategory === 'bulk' ? activeBulkTier.checksGranted : activeSinglePack.checks,
        effectiveEmail,
        packCategory === 'bulk' ? activeBulkTier.id : undefined,
        packCategory === 'single' ? activeSinglePack.id : undefined
      );

      // Same-page redirect when standalone; inside an iframe use direct new-tab checkout card
      if (!isRunningInIframe()) {
        window.location.assign(data.authorization_url);
        return;
      }

      setPendingTx({
        reference: data.reference,
        authorization_url: data.authorization_url,
        amountKes: data.amountKes,
        checksCount: data.checksCount,
      });
      setLoading(false);
    } catch (err: any) {
      setError(err.message || 'Failed to start Paystack payment.');
      setLoading(false);
    }
  };

  const handleManualVerify = async () => {
    if (!pendingTx) return;
    setVerifying(true);
    setError(null);

    try {
      const res = await verifyPaystackPayment(pendingTx.reference);
      if (res.ok) {
        if (res._sessionToken || res.guestToken) {
          setStoredSessionToken(res._sessionToken || res.guestToken || null);
        }
        if (res.user && res.credits) {
          onSessionCreated(res.user, res.credits);
        } else if (res.credits) {
          onCreditsUpdated(res.credits);
        }
        setSuccessNotice(
          `Payment verified! +${res.checksAdded || pendingTx.checksCount} check(s) added to your account.`
        );
        setPendingTx(null);
        fetchPaymentHistory()
          .then((d) => {
            setTransactions(d.transactions || []);
            if (d.credits) onCreditsUpdated(d.credits, d.transactions);
          })
          .catch(() => {});
      }
    } catch (err: any) {
      setError(err.message || 'Payment not confirmed yet. Complete checkout in Paystack and try again.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl max-w-lg w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200 dark:border-slate-800 pb-[env(safe-area-inset-bottom)]">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-[#0BA4DB] via-[#098EC0] to-[#0776A0] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/15 border border-white/20">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold leading-tight">
                {user ? 'Paystack Checkout' : 'Paystack Guest & Bulk Pass'}
              </h3>
              <p className="text-xs text-white/90">
                M-Pesa, Visa &amp; Mastercard &middot; Same-page secure checkout
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-black/20 hover:bg-black/30 text-white transition-colors cursor-pointer"
            aria-label="Close payment modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-5 pt-2 gap-3 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('buy')}
            className={`px-3 py-2 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'buy'
                ? 'border-[#0BA4DB] text-[#0BA4DB]'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Buy Checks &amp; Bulk Packs
          </button>
          {user && (
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`px-3 py-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'history'
                  ? 'border-[#0BA4DB] text-[#0BA4DB]'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Receipts ({transactions.length})</span>
            </button>
          )}
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          {/* Current Balance Strip */}
          {user && credits && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {user.isGuest ? 'Paid Pass' : 'Account'}:{' '}
                  <strong className="text-slate-800 dark:text-slate-200">{user.email}</strong>
                </div>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  {credits.totalRemaining} Check{credits.totalRemaining === 1 ? '' : 's'} Remaining
                </div>
              </div>
              <div className="text-right text-[11px] text-slate-500 dark:text-slate-400 font-mono shrink-0">
                {!user.isGuest && <div>Free: {credits.freeChecksRemaining}/{credits.freeAllowance}</div>}
                <div>Paid: {credits.paidChecksRemaining}</div>
              </div>
            </div>
          )}

          {successNotice && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-500" />
              <div className="space-y-1">
                <div className="font-bold">{successNotice}</div>
                <button
                  type="button"
                  onClick={onClose}
                  className="text-xs font-bold underline text-emerald-700 dark:text-emerald-300 cursor-pointer"
                >
                  Return to KRA PIN Checker &rarr;
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              <div>{error}</div>
            </div>
          )}

          {activeTab === 'buy' ? (
            <>
              {config && !config.paystackConfigured && (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs space-y-1">
                  <div className="font-bold text-amber-900 dark:text-amber-200">
                    Paystack Secret Key Required
                  </div>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300">
                    Configure <code className="font-mono font-bold">PAYSTACK_SECRET_KEY</code> on the server to process live KES payments.
                  </p>
                </div>
              )}

              {/* Guest email input */}
              {!user && !pendingTx && (
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Your Email (For Paystack Receipt)
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      placeholder="mwashcyber@gmail.com"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-base sm:text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#0BA4DB]"
                    />
                  </div>
                </div>
              )}

              {/* Category Toggle: Individual Checks vs Bulk Processing Packs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  disabled={Boolean(pendingTx)}
                  onClick={() => setPackCategory('single')}
                  className={`py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    packCategory === 'single'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Single Checks</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(pendingTx)}
                  onClick={() => setPackCategory('bulk')}
                  className={`py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    packCategory === 'bulk'
                      ? 'bg-white dark:bg-slate-900 text-[#F6821F] shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Bulk Pricing</span>
                </button>
              </div>

              {packCategory === 'single' ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {singlePacks.map((opt) => {
                      const isSelected = selectedPackId === opt.id;
                      const perCheck = (opt.amountKes / opt.checks).toFixed(2).replace(/\.00$/, '');
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={Boolean(pendingTx)}
                          onClick={() => setSelectedPackId(opt.id)}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer relative ${
                            isSelected
                              ? 'border-[#0BA4DB] bg-sky-50/70 dark:bg-sky-950/30 ring-2 ring-[#0BA4DB]/25'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-bold text-slate-900 dark:text-white text-sm">
                              {opt.checks} Check{opt.checks === 1 ? '' : 's'}
                            </span>
                            {opt.badge && (
                              <span className="text-[10px] font-extrabold text-[#0BA4DB] uppercase tracking-wide">
                                {opt.badge}
                              </span>
                            )}
                          </div>
                          <div className="text-base font-black text-[#0BA4DB] tabular-nums mt-0.5">
                            KSh {opt.amountKes.toLocaleString()}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {opt.label} &middot; ~KSh {perCheck}/check
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(pendingTx)}
                    onClick={() => {
                      setPackCategory('bulk');
                      setSelectedBulkTierId(bulkTiers[0].id);
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-orange-50/70 dark:bg-orange-950/25 border border-orange-200/80 dark:border-orange-900/50 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#F6821F] flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span>Need 50–1,000 checks? Save up to 75% with Bulk Pricing</span>
                    <span className="font-bold text-[#F6821F]">From KSh 250 &rarr;</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {bulkTiers.map((tier) => {
                    const isSelected = selectedBulkTierId === tier.id;
                    const perCheck = (tier.amountKes / tier.checksGranted)
                      .toFixed(2)
                      .replace(/\.00$/, '');
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        disabled={Boolean(pendingTx)}
                        onClick={() => setSelectedBulkTierId(tier.id)}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#F6821F] bg-orange-50/70 dark:bg-orange-950/30 ring-2 ring-[#F6821F]/25'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40'
                        }`}
                      >
                        <div className="font-bold text-slate-900 dark:text-white text-sm">
                          {tier.checksGranted.toLocaleString()} Checks
                        </div>
                        <div className="text-base font-black text-[#F6821F] tabular-nums">
                          KSh {tier.amountKes.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {tier.label} &middot; KSh {perCheck}/check
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Embedded Preview Redirect Fallback (No Popup) */}
              {pendingTx ? (
                <div className="p-4 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#0BA4DB]" />
                      <span>Paystack Checkout Ready</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      {pendingTx.reference}
                    </span>
                  </div>
                  <p className="text-[11px] text-sky-800 dark:text-sky-300">
                    Continue to Paystack to pay <strong>KSh {pendingTx.amountKes.toLocaleString()}</strong> for{' '}
                    <strong>{pendingTx.checksCount} check(s)</strong>, then tap Verify Payment.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={pendingTx.authorization_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-2.5 px-3 rounded-xl bg-white dark:bg-slate-800 border border-sky-300 dark:border-sky-700 text-sky-700 dark:text-sky-300 font-bold flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Continue to Paystack</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleManualVerify}
                      disabled={verifying}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-[#0BA4DB] hover:bg-[#098EC0] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${verifying ? 'animate-spin' : ''}`} />
                      <span>{verifying ? 'Verifying...' : 'Verify Payment'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleStartCheckout}
                  disabled={loading}
                  id="paystack-pay-btn"
                  className="w-full min-h-[46px] py-3.5 px-5 rounded-xl bg-[#0BA4DB] hover:bg-[#098EC0] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Redirecting to Paystack...</span>
                    </>
                  ) : (
                    <>
                      <Smartphone className="w-4 h-4" />
                      <span>
                        Pay KSh {totalKes.toLocaleString()} ({totalChecksLabel})
                      </span>
                    </>
                  )}
                </button>
              )}

              <div className="text-center text-[11px] text-slate-500 dark:text-slate-400">
                Minimum payment: KSh {minAmountKes} ({minChecks} checks) &middot; Secured by Paystack (same-page redirect, no popups).
              </div>
            </>
          ) : (
            <div className="space-y-2.5">
              {transactions.length === 0 ? (
                <div className="p-6 text-center text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-xl">
                  No Paystack transactions yet.
                </div>
              ) : (
                transactions.map((tx) => (
                  <div
                    key={tx.reference}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {tx.purchaseType === 'site_license'
                          ? `Clone License (${tx.targetDomain || 'Site'})`
                          : tx.purchaseType === 'api_key'
                          ? `Annual API Key (${tx.apiKeyLabel || '1 Year'})`
                          : tx.purchaseType === 'bulk_tier'
                          ? `Bulk Pack (${tx.checksCount} Checks)`
                          : `+${tx.checksCount} Check(s)`}{' '}
                        — KSh {tx.amountKes.toLocaleString()}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        {tx.reference} {tx.channel ? `· ${tx.channel}` : ''}
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-bold uppercase ${
                        tx.status === 'success'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : tx.status === 'failed'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {tx.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
