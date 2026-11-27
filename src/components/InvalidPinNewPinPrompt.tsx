import React, { useMemo, useState } from 'react';
import { Briefcase, MessageCircle, UserPlus } from 'lucide-react';
import {
  NEW_KRA_PIN_SERVICE,
  VerifiedOrderContext,
  buildWhatsAppOrderUrl,
} from '../data/kraServices';
import { recordKraServiceOrder } from '../services/authAndBilling';

interface InvalidPinNewPinPromptProps {
  checkedPin?: string;
  checkedId?: string;
  reason?: string;
  onOpenAllServices?: (context: VerifiedOrderContext) => void;
}

export const InvalidPinNewPinPrompt: React.FC<InvalidPinNewPinPromptProps> = ({
  checkedPin,
  checkedId,
  reason,
  onOpenAllServices,
}) => {
  const [note, setNote] = useState<string>('');

  const cleanPin = (checkedPin || '').trim().toUpperCase();
  const cleanId = (checkedId || '').trim();

  const orderContext = useMemo<VerifiedOrderContext>(
    () => ({
      pin: cleanPin,
      idNumber: cleanId || undefined,
      status: reason
        ? `Invalid / Not Found (${reason}) — New KRA PIN Request`
        : 'Invalid / Not Found — Requesting New KRA PIN',
    }),
    [cleanPin, cleanId, reason]
  );

  const whatsappUrl = useMemo(
    () => buildWhatsAppOrderUrl([NEW_KRA_PIN_SERVICE], orderContext, note),
    [orderContext, note]
  );

  const handleTrackOrder = () => {
    void recordKraServiceOrder({
      services: [
        {
          id: NEW_KRA_PIN_SERVICE.id,
          title: NEW_KRA_PIN_SERVICE.title,
          shortLabel: NEW_KRA_PIN_SERVICE.shortLabel,
          priceAmount: NEW_KRA_PIN_SERVICE.priceAmount,
        },
      ],
      source: 'invalid_pin_prompt',
      pin: cleanPin || undefined,
      idNumber: cleanId || undefined,
      note: note.trim() || reason || undefined,
    });
  };

  return (
    <div
      id="invalid-pin-new-pin-prompt"
      className="mt-3 rounded-xl p-4 bg-amber-50/90 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-800/70 space-y-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-lg bg-[#F6821F] text-white shrink-0 mt-0.5">
            <UserPlus className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Invalid or Missing KRA PIN? Order a New KRA PIN
            </h4>
            <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">
              {cleanPin
                ? `PIN ${cleanPin} appears invalid, inactive, or unregistered. Would you like us to register a brand-new KRA PIN for you?`
                : cleanId
                ? `No KRA PIN was found for ID ${cleanId}. Would you like us to register a brand-new KRA PIN for you?`
                : 'If your PIN is invalid or not yet registered on iTax, we can register a new KRA PIN for you right away.'}
            </p>
          </div>
        </div>

        <span className="self-start text-xs font-mono font-black text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap shrink-0">
          {NEW_KRA_PIN_SERVICE.price}
        </span>
      </div>

      <input
        type="text"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Optional: National ID number, phone, email, or Individual / Company..."
        aria-label="Details for new KRA PIN registration"
        className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-slate-700 text-base sm:text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F6821F]"
      />

      <div className="flex flex-wrap items-center gap-2">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          id="order-new-kra-pin-whatsapp-btn"
          onClick={handleTrackOrder}
          className="flex-1 sm:flex-initial min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white font-extrabold text-xs shadow-xs transition-colors whitespace-nowrap"
        >
          <MessageCircle className="w-4 h-4 fill-current shrink-0" />
          <span>Order New KRA PIN via WhatsApp ({NEW_KRA_PIN_SERVICE.price})</span>
        </a>

        {onOpenAllServices && (
          <button
            type="button"
            onClick={() => onOpenAllServices(orderContext)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-amber-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Briefcase className="w-3.5 h-3.5 text-[#F6821F]" />
            <span>All KRA Services</span>
          </button>
        )}
      </div>
    </div>
  );
};
