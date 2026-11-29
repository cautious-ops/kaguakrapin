import React, { useState, useRef, useEffect } from 'react';
import {
  Layers,
  Play,
  Square,
  Trash2,
  FileSpreadsheet,
  Copy,
  Check,
  Upload,
  Search,
  AlertCircle,
  CheckCircle2,
  XCircle,
  CreditCard,
} from 'lucide-react';
import {
  TaxpayerType,
  BulkItemResult,
  ApiSettings,
  CreditsSummary,
  BulkPricingTier,
} from '../types';
import { lookupIdToPin, KraAuthRequiredError, KraPaymentRequiredError, KraBlockedError } from '../services/kraApi';
import { DEFAULT_BULK_TIERS } from '../services/authAndBilling';
import { exportBulkToCsv } from '../utils/exportUtils';
import { KraBrandLoader } from './KraBrandLoader';
import { SmartToastItem } from './SmartToast';

interface BulkProcessorProps {
  apiSettings: ApiSettings;
  credits: CreditsSummary | null;
  bulkTiers?: BulkPricingTier[];
  onLogActivity: (entry: {
    mode: 'bulk';
    input: string;
    taxpayerType?: TaxpayerType;
    success: boolean;
    resultTitle?: string;
    resultDetail?: string;
  }) => void;
  onUpdateBulkCount: (count: number) => void;
  onCreditsUpdated: (credits: CreditsSummary) => void;
  onRequireAuth: () => void;
  onRequirePayment: (credits?: CreditsSummary, bulkTierId?: BulkPricingTier['id']) => void;
  onNotify: (toast: Omit<SmartToastItem, 'id'>) => void;
}

export const BulkProcessor: React.FC<BulkProcessorProps> = ({
  apiSettings,
  credits,
  bulkTiers,
  onLogActivity,
  onUpdateBulkCount,
  onCreditsUpdated,
  onRequireAuth,
  onRequirePayment,
  onNotify,
}) => {
  const tiers = bulkTiers && bulkTiers.length > 0 ? bulkTiers : DEFAULT_BULK_TIERS;

  const [inputText, setInputText] = useState<string>('');
  const [taxpayerType, setTaxpayerType] = useState<TaxpayerType>('KE');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ current: number; total: number; currentId: string }>({
    current: 0,
    total: 0,
    currentId: '',
  });
  const [results, setResults] = useState<BulkItemResult[]>([]);
  const [filterMode, setFilterMode] = useState<'all' | 'success' | 'failed'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedAll, setCopiedAll] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const isCancelledRef = useRef<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const hasAutoScrolledRef = useRef<boolean>(false);

  const parsedIds = inputText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const matchingTier =
    tiers.find((t) => parsedIds.length >= t.minIds && parsedIds.length <= t.maxIds) || null;

  useEffect(() => {
    if (results.length > 0 && !hasAutoScrolledRef.current && resultsRef.current) {
      hasAutoScrolledRef.current = true;
      resultsRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    if (results.length === 0) {
      hasAutoScrolledRef.current = false;
    }
  }, [results.length]);

  const handleStartBulk = async () => {
    setNotice(null);
    if (parsedIds.length === 0) {
      setNotice('Please enter at least one ID or document number (one per line).');
      return;
    }

    if (parsedIds.length > 1000) {
      setNotice('Maximum 1,000 IDs per batch.');
      return;
    }

    if (!credits) {
      setNotice('Please login (10 free checks) or pay for a bulk tier via Paystack.');
      onRequireAuth();
      return;
    }

    if (!credits.isUnlimited && credits.totalRemaining <= 0) {
      setNotice('Your check balance is 0. Select a Bulk Pricing Tier below to pay via Paystack.');
      onRequirePayment(credits, matchingTier?.id || tiers[0].id);
      return;
    }

    setIsProcessing(true);
    isCancelledRef.current = false;
    setResults([]);
    setProgress({ current: 0, total: parsedIds.length, currentId: parsedIds[0] });

    const newResults: BulkItemResult[] = [];

    for (let i = 0; i < parsedIds.length; i++) {
      if (isCancelledRef.current) {
        break;
      }

      const id = parsedIds[i];
      setProgress({ current: i + 1, total: parsedIds.length, currentId: id });

      try {
        const res = await lookupIdToPin(id, taxpayerType, apiSettings);
        if (res._credits) {
          onCreditsUpdated(res._credits);
        }

        if (res.TaxpayerPIN) {
          newResults.push({
            id,
            taxpayerType,
            success: true,
            pin: res.TaxpayerPIN,
            name: res.TaxpayerName || 'Verified Taxpayer',
            status: res.Status || 'Active',
            timestamp: new Date().toLocaleTimeString(),
          });
        } else {
          newResults.push({
            id,
            taxpayerType,
            success: false,
            pin: '',
            name: '',
            status: 'Not Found',
            error: res.ErrorMessage || 'ID record not found',
            timestamp: new Date().toLocaleTimeString(),
          });
        }
      } catch (err: any) {
        if (err instanceof KraBlockedError || err?.code === 'USER_BLOCKED' || err?.status === 403) {
          setNotice(err.message);
          onNotify({ type: 'error', title: 'Account Suspended', message: err.message });
          break;
        }
        if (err instanceof KraAuthRequiredError) {
          setNotice(err.message);
          onRequireAuth();
          break;
        }
        if (err instanceof KraPaymentRequiredError) {
          setNotice(
            `Batch paused after ${newResults.length} check(s). Top up via Paystack to process the remaining ${parsedIds.length - i} ID(s).`
          );
          onRequirePayment(err.credits, matchingTier?.id || tiers[0].id);
          break;
        }

        newResults.push({
          id,
          taxpayerType,
          success: false,
          pin: '',
          name: '',
          error: err.message || 'Network lookup error',
          timestamp: new Date().toLocaleTimeString(),
        });
      }

      setResults([...newResults]);
      onUpdateBulkCount(newResults.length);

      await new Promise((r) => setTimeout(r, 10));
    }

    setIsProcessing(false);
    const successCount = newResults.filter((r) => r.success).length;
    const failCount = newResults.length - successCount;

    if (newResults.length > 0) {
      const samplePins = newResults
        .filter((r) => r.success && r.pin)
        .slice(0, 3)
        .map((r) => `${r.name} (${r.pin})`)
        .join(', ');

      onLogActivity({
        mode: 'bulk',
        input: `${newResults.length} IDs (${taxpayerType})`,
        taxpayerType,
        success: successCount > 0,
        resultTitle: `Bulk Check: ${successCount} Found, ${failCount} Failed`,
        resultDetail: samplePins
          ? `${samplePins}${successCount > 3 ? ` +${successCount - 3} more` : ''}`
          : 'No valid PINs matched',
      });

      onNotify({
        type: successCount > 0 ? 'success' : 'error',
        title: 'Bulk Verification Complete',
        badge: `${successCount}/${newResults.length} Verified`,
        message: `${successCount} PIN(s) retrieved, ${failCount} failed. View results below or export CSV.`,
      });
    }
  };

  const handleStopBulk = () => {
    isCancelledRef.current = true;
    setIsProcessing(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const lines = content
          .split(/[\r\n,]+/)
          .map((l) => l.replace(/["']/g, '').trim())
          .filter((l) => l.length > 0 && !isNaN(Number(l)));
        setInputText(lines.join('\n'));
      }
    };
    reader.readAsText(file);
  };

  const handleClear = () => {
    setInputText('');
    setResults([]);
    onUpdateBulkCount(0);
    setProgress({ current: 0, total: 0, currentId: '' });
  };

  const handleExportExcel = () => {
    if (results.length === 0) return;
    exportBulkToCsv(results);
  };

  const handleCopyAllPins = () => {
    const validPins = results
      .filter((r) => r.success && r.pin)
      .map((r) => `${r.id}\t${r.pin}\t${r.name}\t${r.status || 'Active'}`)
      .join('\n');
    if (!validPins) return;
    navigator.clipboard.writeText(validPins);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
    onNotify({
      type: 'info',
      title: 'Bulk Results Copied',
      message: 'Verified KRA PINs copied to clipboard.',
    });
  };

  const filteredResults = results.filter((r) => {
    if (filterMode === 'success' && !r.success) return false;
    if (filterMode === 'failed' && r.success) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        r.id.toLowerCase().includes(q) ||
        r.pin.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        (r.error && r.error.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const successCount = results.filter((r) => r.success).length;
  const failCount = results.length - successCount;
  const percentage = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div className="space-y-4">
      <KraBrandLoader
        open={isProcessing}
        statusText={`Querying KRA for ID ${progress.currentId || '...'} (${progress.current} of ${progress.total}) · ${successCount} found, ${failCount} failed`}
        progressPercent={percentage}
        onCancel={handleStopBulk}
        cancelLabel="Stop Batch"
      />
      {/* Bulk Setup & Pricing Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-6 shadow-xs border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#F6821F]" />
              <span>Bulk ID to KRA PIN Processor</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Verify up to 1,000 IDs at once — view full results inline or export directly to CSV.
            </p>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="text-xs font-bold px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload CSV / TXT</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.txt"
            className="hidden"
            onChange={handleFileUpload}
          />
        </div>

        {/* Bulk Processing Pricing Tiers */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Bulk Processing Packages (Tap to Buy)
            </span>
            {matchingTier && (
              <span className="text-[11px] font-bold text-[#F6821F]">
                Batch matches: {matchingTier.label} (KSh {matchingTier.amountKes.toLocaleString()})
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {tiers.map((tier) => {
              const isMatched = matchingTier?.id === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => onRequirePayment(credits || undefined, tier.id)}
                  className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    isMatched
                      ? 'border-[#F6821F] bg-orange-50/70 dark:bg-orange-950/30 ring-1 ring-[#F6821F]/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 hover:border-[#F6821F]/60'
                  }`}
                >
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    {tier.label}
                  </div>
                  <div className="text-sm font-black text-[#F6821F] tabular-nums">
                    KSh {tier.amountKes.toLocaleString()}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Taxpayer Category & Input */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Batch Taxpayer Category
            </label>
            <select
              value={taxpayerType}
              onChange={(e) => setTaxpayerType(e.target.value as TaxpayerType)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F6821F]"
            >
              <option value="KE">Kenyan Resident (KE)</option>
              <option value="NKE">Non-Kenyan Resident (NKE)</option>
              <option value="NKENR">Non-Resident Alien (NKENR)</option>
              <option value="COMP">Company / Corporation (COMP)</option>
            </select>
          </div>
          <div className="flex items-end justify-between sm:justify-end">
            <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 tabular-nums">
              {parsedIds.length} ID{parsedIds.length === 1 ? '' : 's'} entered
              {credits
                ? credits.isUnlimited
                  ? ' · Unlimited Admin'
                  : ` · ${credits.totalRemaining} balance`
                : ''}
            </span>
          </div>
        </div>

        <textarea
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          disabled={isProcessing}
          rows={5}
          placeholder={`28941052\n31478905\n24890123\n33902145`}
          className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#F6821F]"
        />

        {isProcessing && (
          <div className="p-3.5 rounded-xl bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900/50">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
              <span className="text-[#F6821F]">
                Checking ID: <strong className="font-mono">{progress.currentId}</strong>
              </span>
              <span className="tabular-nums">
                {progress.current} / {progress.total} ({percentage}%)
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-[#F6821F] transition-all duration-200 rounded-full"
                style={{ width: `${percentage}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          {!isProcessing ? (
            <button
              type="button"
              onClick={handleStartBulk}
              disabled={!inputText.trim()}
              id="start-bulk-check-btn"
              className="flex-1 sm:flex-initial min-h-[46px] py-3 px-5 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] disabled:opacity-50 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Start Bulk Check</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStopBulk}
              className="flex-1 sm:flex-initial min-h-[46px] py-3 px-5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>Stop</span>
            </button>
          )}

          {matchingTier && credits && credits.totalRemaining < parsedIds.length && (
            <button
              type="button"
              onClick={() => onRequirePayment(credits, matchingTier.id)}
              className="min-h-[46px] py-2.5 px-4 rounded-xl bg-[#0BA4DB] hover:bg-[#098EC0] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              <span>Pay KSh {matchingTier.amountKes.toLocaleString()} for Tier</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleClear}
            disabled={isProcessing}
            className="min-h-[46px] py-3 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear</span>
          </button>
        </div>

        {notice && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-200 flex items-start gap-2 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
            <div>{notice}</div>
          </div>
        )}
      </div>

      {/* Results List & CSV Export */}
      {results.length > 0 && (
        <div
          ref={resultsRef}
          className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-6 shadow-xs border border-slate-200 dark:border-slate-800 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold tabular-nums">
              <span className="text-slate-700 dark:text-slate-200">Total: {results.length}</span>
              <span className="text-slate-300 dark:text-slate-700">&middot;</span>
              <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Verified: {successCount}
              </span>
              <span className="text-slate-300 dark:text-slate-700">&middot;</span>
              <span className="text-red-600 dark:text-red-400 inline-flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5" />
                Failed: {failCount}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyAllPins}
                className="py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedAll ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedAll ? 'Copied' : 'Copy All'}</span>
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                id="export-bulk-excel-btn"
                className="py-2 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by ID, PIN, or name..."
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#F6821F]"
              />
            </div>

            <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-semibold w-fit">
              {(['all', 'success', 'failed'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFilterMode(mode)}
                  className={`px-3 py-1 rounded-md capitalize cursor-pointer ${
                    filterMode === mode
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden space-y-2 max-h-[440px] overflow-y-auto">
            {filteredResults.map((item, idx) => (
              <div
                key={`${item.id}-${idx}`}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    #{idx + 1} · ID {item.id}
                  </span>
                  <span
                    className={`font-bold ${
                      item.success
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {item.success ? item.status || 'Active' : 'Failed'}
                  </span>
                </div>
                {item.success ? (
                  <>
                    <div className="font-mono font-black text-sm text-[#F6821F]">{item.pin}</div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">{item.name}</div>
                  </>
                ) : (
                  <div className="text-red-600 dark:text-red-400">{item.error || 'Not found'}</div>
                )}
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 max-h-[460px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold sticky top-0 z-10">
                <tr>
                  <th className="p-3">#</th>
                  <th className="p-3">National ID</th>
                  <th className="p-3">KRA PIN</th>
                  <th className="p-3">PIN Status</th>
                  <th className="p-3">Taxpayer Name</th>
                  <th className="p-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
                {filteredResults.map((item, idx) => (
                  <tr
                    key={`${item.id}-${idx}`}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="p-3 text-slate-400 font-mono tabular-nums">{idx + 1}</td>
                    <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">
                      {item.id}
                    </td>
                    <td className="p-3 font-mono font-bold text-[#F6821F]">
                      {item.pin || '—'}
                    </td>
                    <td className="p-3">
                      {item.success ? (
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {item.status || 'Active'}
                        </span>
                      ) : (
                        <span className="font-bold text-red-600 dark:text-red-400">Failed</span>
                      )}
                    </td>
                    <td className="p-3 font-semibold text-slate-800 dark:text-slate-200">
                      {item.name || '—'}
                    </td>
                    <td className="p-3 text-red-600 dark:text-red-400">
                      {item.error || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
