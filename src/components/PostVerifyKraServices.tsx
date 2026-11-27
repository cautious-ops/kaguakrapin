import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MessageCircle,
  RotateCcw,
} from 'lucide-react';
import {
  MWASH_KRA_SERVICES,
  KraServiceItem,
  VerifiedOrderContext,
  buildWhatsAppOrderUrl,
} from '../data/kraServices';

interface PostVerifyKraServicesProps {
  context: VerifiedOrderContext;
  onOpenAllServices?: (context: VerifiedOrderContext) => void;
}

export const PostVerifyKraServices: React.FC<PostVerifyKraServicesProps> = ({
  context,
  onOpenAllServices,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showAllOptions, setShowAllOptions] = useState<boolean>(false);
  const [orderNote, setOrderNote] = useState<string>('');

  const quickServices = useMemo(
    () => MWASH_KRA_SERVICES.filter((svc) => svc.quickAfterVerify),
    []
  );
  const extraServices = useMemo(
    () => MWASH_KRA_SERVICES.filter((svc) => !svc.quickAfterVerify),
    []
  );
  const visibleServices = showAllOptions
    ? [...quickServices, ...extraServices]
    : quickServices;

  const selectedServices = useMemo(
    () => MWASH_KRA_SERVICES.filter((svc) => selectedIds.includes(svc.id)),
    [selectedIds]
  );

  const totalAmount = useMemo(
    () => selectedServices.reduce((sum, svc) => sum + (svc.priceAmount || 0), 0),
    [selectedServices]
  );

  const toggleService = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const whatsappUrl = useMemo(
    () => buildWhatsAppOrderUrl(selectedServices, context, orderNote),
    [selectedServices, context, orderNote]
  );

  const notePlaceholder = selectedIds.includes('kra-email-change')
    ? 'Optional note: enter new email address, phone number, or return year...'
    : 'Optional note: return year, new phone/email, or special instructions...';

  return (
    <div className="pt-4 mt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Briefcase className="w-4 h-4 text-[#F6821F] shrink-0" />
            <span>Order KRA Services for {context.pin}</span>
          </h4>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Tap any service(s) below to forward your verified KRA PIN and order directly via WhatsApp.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAllOptions((prev) => !prev)}
          className="self-start sm:self-auto min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{showAllOptions ? 'Fewer Options' : `All ${MWASH_KRA_SERVICES.length} Services`}</span>
          {showAllOptions ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Service Toggle Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {visibleServices.map((svc: KraServiceItem) => {
          const isSelected = selectedIds.includes(svc.id);
          return (
            <button
              key={svc.id}
              type="button"
              id={`post-verify-service-${svc.id}`}
              onClick={() => toggleService(svc.id)}
              aria-pressed={isSelected}
              className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                isSelected
                  ? 'border-[#F6821F] bg-orange-50/80 dark:bg-orange-950/35 text-slate-900 dark:text-white ring-1 ring-[#F6821F]/30'
                  : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 text-slate-800 dark:text-slate-200 hover:border-[#F6821F]/60 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? 'bg-[#F6821F] border-[#F6821F] text-white'
                      : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3" />}
                </span>
                <span className="text-xs font-bold truncate">{svc.shortLabel}</span>
              </div>
              <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                {svc.price}
              </span>
            </button>
          );
        })}
      </div>

      {/* Order Note + Forward via WhatsApp Action Row */}
      <div className="space-y-2.5 pt-1">
        {selectedServices.length > 0 && (
          <input
            type="text"
            value={orderNote}
            onChange={(e) => setOrderNote(e.target.value)}
            placeholder={notePlaceholder}
            aria-label="Additional KRA service order notes"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-base sm:text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F6821F]"
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            {selectedServices.length > 0 ? (
              <span>
                Selected:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {selectedServices.length} {selectedServices.length === 1 ? 'service' : 'services'}
                </strong>{' '}
                · Total:{' '}
                <strong className="text-emerald-700 dark:text-emerald-400 font-mono">
                  KES {totalAmount.toLocaleString()}
                </strong>
              </span>
            ) : (
              <span>
                Verified PIN <strong className="font-mono text-slate-900 dark:text-white">{context.pin}</strong> ready to forward
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {selectedServices.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedIds([]);
                  setOrderNote('');
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}

            {onOpenAllServices && (
              <button
                type="button"
                onClick={() => onOpenAllServices(context)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Open Services Portal</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#F6821F]" />
              </button>
            )}

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              id="post-verify-whatsapp-order-btn"
              className="flex-1 sm:flex-initial min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white font-extrabold text-xs shadow-sm transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 fill-current shrink-0" />
              <span>
                {selectedServices.length > 0
                  ? `Forward PIN & Order (${selectedServices.length}) on WhatsApp`
                  : 'Forward PIN & Request Help on WhatsApp'}
              </span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
