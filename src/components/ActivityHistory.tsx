import React, { useEffect, useRef } from 'react';
import {
  History,
  CheckCircle2,
  XCircle,
  Trash2,
  Download,
  CreditCard,
  Layers,
  ShieldCheck,
  FileCheck2,
  FileBadge2,
  PackageCheck,
  MapPin,
  Wallet,
} from 'lucide-react';
import { ActivityCheckLog } from '../types';
import { exportActivityLogsToCsv } from '../utils/exportUtils';
import { SharePinButton } from './SharePinButton';
import type { SmartToastItem } from './SmartToast';

interface ActivityHistoryProps {
  logs: ActivityCheckLog[];
  userEmail?: string | null;
  isAdmin?: boolean;
  onClearLogs: () => void;
  onOpenPrivacyNotice?: () => void;
  onNotify?: (toast: Omit<SmartToastItem, 'id'>) => void;
  highlightedLogId?: string | null;
  highlightedPin?: string | null;
}

export const ActivityHistory: React.FC<ActivityHistoryProps> = ({
  logs,
  userEmail,
  isAdmin = false,
  onClearLogs,
  onOpenPrivacyNotice,
  onNotify,
  highlightedLogId = null,
  highlightedPin = null,
}) => {
  const highlightedRef = useRef<HTMLDivElement | null>(null);

  const matchedLogId = React.useMemo(() => {
    if (highlightedLogId && logs.some((l) => l.id === highlightedLogId)) {
      return highlightedLogId;
    }
    if (highlightedPin) {
      const upperPin = highlightedPin.trim().toUpperCase();
      const found = logs.find(
        (l) => (l.pin || '').toUpperCase() === upperPin || (l.input || '').toUpperCase() === upperPin
      );
      if (found) return found.id;
    }
    if (highlightedLogId === '__latest__' && logs.length > 0) {
      return logs[0].id;
    }
    return null;
  }, [logs, highlightedLogId, highlightedPin]);

  useEffect(() => {
    if (matchedLogId && highlightedRef.current) {
      highlightedRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [matchedLogId]);
  const total = logs.length;
  const successful = logs.filter((l) => l.success).length;
  const successRate = total > 0 ? Math.round((successful / total) * 100) : 0;

  const idLookupsCount = logs.filter((l) => l.mode === 'id' || l.mode === 'pocket').length;
  const pinAndObligationsCount = logs.filter(
    (l) =>
      l.mode === 'pin' ||
      l.mode === 'obligations' ||
      l.mode === 'vat-exemption' ||
      l.mode === 'import-certificate' ||
      l.mode === 'tax-station'
  ).length;
  const bulkChecksCount = logs.filter((l) => l.mode === 'bulk').length;

  const getModeMeta = (mode: string) => {
    switch (mode) {
      case 'id':
        return { label: 'ID Lookup', icon: <CreditCard className="w-4 h-4 text-[#F6821F]" /> };
      case 'pin':
        return { label: 'PIN Verify', icon: <ShieldCheck className="w-4 h-4 text-emerald-500" /> };
      case 'obligations':
        return { label: 'Obligations', icon: <FileCheck2 className="w-4 h-4 text-[#0BA4DB]" /> };
      case 'vat-exemption':
        return { label: 'VAT Exemption', icon: <FileBadge2 className="w-4 h-4 text-emerald-600" /> };
      case 'import-certificate':
        return { label: 'Import Certificate', icon: <PackageCheck className="w-4 h-4 text-[#F6821F]" /> };
      case 'tax-station':
        return { label: 'Tax Station', icon: <MapPin className="w-4 h-4 text-[#0BA4DB]" /> };
      case 'pocket':
        return { label: 'PIN Pocket', icon: <Wallet className="w-4 h-4 text-amber-500" /> };
      case 'bulk':
        return { label: 'Bulk Batch', icon: <Layers className="w-4 h-4 text-purple-500" /> };
      default:
        return { label: 'Check', icon: <History className="w-4 h-4 text-slate-400" /> };
    }
  };

  return (
    <div className="space-y-4">
      {/* Metrics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold block">
            Account Queries
          </span>
          <span className="text-2xl font-black text-slate-900 dark:text-white mt-1 block tabular-nums">
            {total}
          </span>
          <span className="text-[11px] text-slate-400 mt-0.5 block truncate">
            {userEmail ? userEmail : 'Sign in to sync across devices'}
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold block">
            Success Rate
          </span>
          <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 block tabular-nums">
            {successRate}%
          </span>
          <span className="text-[11px] text-slate-400 mt-0.5 block">
            {successful} verified record{successful === 1 ? '' : 's'}
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold block">
            ID Lookups
          </span>
          <span className="text-2xl font-black text-[#F6821F] mt-1 block tabular-nums">
            {idLookupsCount}
          </span>
          <span className="text-[11px] text-slate-400 mt-0.5 block">National ID queries</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold block">
            PIN / Obligations / Bulk
          </span>
          <span className="text-2xl font-black text-[#0BA4DB] mt-1 block tabular-nums">
            {pinAndObligationsCount + bulkChecksCount}
          </span>
          <span className="text-[11px] text-slate-400 mt-0.5 block">
            {pinAndObligationsCount} PIN &middot; {bulkChecksCount} Bulk
          </span>
        </div>
      </div>

      {/* Kenya Data Protection Assurance Banner */}
      <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-start gap-2 text-emerald-900 dark:text-emerald-200">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong>Kenya Data Protection (ODPC):</strong> Your verification history is encrypted in transit, kept private to your account, and never sold to third parties.
          </span>
        </div>
        {onOpenPrivacyNotice && (
          <button
            type="button"
            onClick={onOpenPrivacyNotice}
            className="text-emerald-700 dark:text-emerald-300 font-bold hover:underline shrink-0 cursor-pointer text-left sm:text-right"
          >
            Read Privacy Notice &rarr;
          </button>
        )}
      </div>

      {/* Account-Synced Activity Log */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-6 shadow-xs border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <History className="w-4 h-4 text-[#F6821F]" />
              <span>Account Activity &amp; Findings Log</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Synced to your account across devices — includes taxpayer names, PINs, statuses, and tax obligations.
            </p>
          </div>

          {logs.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => exportActivityLogsToCsv(logs)}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={onClearLogs}
                  className="px-3 py-2 rounded-xl bg-red-50 dark:bg-red-950/40 hover:bg-red-100 text-xs font-semibold text-red-600 dark:text-red-400 transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Admin Clear</span>
                </button>
              )}
            </div>
          )}
        </div>

        {logs.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <History className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              No account activity recorded yet
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Look up an ID, check tax obligations, or run a bulk batch to record findings under your account.
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
            {logs.map((item) => {
              const meta = getModeMeta(item.mode);
              const isHighlighted = Boolean(matchedLogId && item.id === matchedLogId);
              return (
                <div
                  key={item.id}
                  ref={isHighlighted ? highlightedRef : undefined}
                  className={`p-3.5 rounded-xl border text-xs space-y-1.5 transition-all ${
                    isHighlighted
                      ? 'bg-orange-50/90 dark:bg-orange-950/35 border-[#F6821F] ring-2 ring-[#F6821F]/40'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 shrink-0 mt-0.5">
                        {meta.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-[11px] font-bold text-[#F6821F]">{meta.label}</span>
                          <span className="text-slate-300 dark:text-slate-600">&middot;</span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            {item.input}
                          </span>
                          {item.pin && item.pin !== item.input && (
                            <>
                              <span className="text-slate-300 dark:text-slate-600">&rarr;</span>
                              <span className="font-mono font-black text-[#F6821F]">{item.pin}</span>
                            </>
                          )}
                        </div>

                        {item.taxpayerName && (
                          <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                            {item.taxpayerName}
                          </div>
                        )}

                        {!item.taxpayerName && item.resultTitle && (
                          <div className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                            {item.resultTitle}
                          </div>
                        )}

                        {item.resultDetail && (
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 break-words">
                            {item.resultDetail}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      {item.success ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{item.status || 'Verified'}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-bold">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Failed</span>
                        </span>
                      )}
                      <div className="text-[10px] font-mono text-slate-400">{item.timestamp}</div>
                    </div>
                  </div>

                  {/* Additional Findings & Share Card Strip */}
                  {((item.obligations && item.obligations.length > 0) ||
                    (item.success && item.pin && /^[AP]\d{9}[A-Z]$/i.test(item.pin.trim()))) && (
                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                      {item.obligations && item.obligations.length > 0 ? (
                        <span>
                          Obligations: <strong className="text-emerald-700 dark:text-emerald-300">{item.obligations.join(', ')}</strong>
                        </span>
                      ) : (
                        <span />
                      )}

                      {item.success && item.pin && /^[AP]\d{9}[A-Z]$/i.test(item.pin.trim()) && (
                        <SharePinButton
                          variant="prominent"
                          label="Share"
                          data={{
                            pin: item.pin.trim().toUpperCase(),
                            taxpayerName: item.taxpayerName,
                            idNumber:
                              item.mode === 'id' || item.mode === 'pocket'
                                ? item.input
                                : undefined,
                            taxpayerType: item.taxpayerType,
                            status: item.status || 'Active',
                            obligations: item.obligations,
                            verifiedAt: item.timestamp,
                          }}
                          onNotify={onNotify}
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
