import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  Search,
  ShieldCheck,
  Clock,
  MapPin,
  Check,
  X,
} from 'lucide-react';
import {
  MWASH_KRA_SERVICES,
  MWASH_SERVICES_URL,
  WHATSAPP_NUMBER,
  KraServiceItem,
  VerifiedOrderContext,
  buildWhatsAppOrderUrl,
} from '../data/kraServices';
import { recordKraServiceOrder } from '../services/authAndBilling';
import { SavedPinRecord } from '../types';

export { MWASH_KRA_SERVICES, MWASH_SERVICES_URL, WHATSAPP_NUMBER, buildWhatsAppOrderUrl };
export type { KraServiceItem, VerifiedOrderContext };

interface KraServicesShowcaseProps {
  compact?: boolean;
  onViewAll?: () => void;
  initialOrderContext?: VerifiedOrderContext | null;
  savedPins?: SavedPinRecord[];
}

export const KraServicesShowcase: React.FC<KraServicesShowcaseProps> = ({
  compact = false,
  onViewAll,
  initialOrderContext = null,
  savedPins = [],
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [attachedPin, setAttachedPin] = useState<string>(initialOrderContext?.pin || '');
  const [attachedName, setAttachedName] = useState<string>(initialOrderContext?.taxpayerName || '');
  const [orderNote, setOrderNote] = useState<string>('');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);

  useEffect(() => {
    if (initialOrderContext?.pin) {
      setAttachedPin(initialOrderContext.pin);
      setAttachedName(initialOrderContext.taxpayerName || '');
    }
  }, [initialOrderContext?.pin, initialOrderContext?.taxpayerName]);

  const activeOrderContext = useMemo<VerifiedOrderContext | null>(() => {
    const cleanPin = attachedPin.trim().toUpperCase();
    if (!cleanPin) return null;
    if (initialOrderContext && initialOrderContext.pin.toUpperCase() === cleanPin) {
      return initialOrderContext;
    }
    const matchingSaved = savedPins.find((p) => p.pin.toUpperCase() === cleanPin);
    if (matchingSaved) {
      return {
        pin: matchingSaved.pin,
        taxpayerName: matchingSaved.name,
        idNumber: matchingSaved.idNumber,
        taxpayerType: matchingSaved.taxpayerType,
        status: matchingSaved.status,
        obligations: matchingSaved.obligations,
      };
    }
    return {
      pin: cleanPin,
      taxpayerName: attachedName.trim() || undefined,
    };
  }, [attachedPin, attachedName, initialOrderContext, savedPins]);

  const categories = useMemo(
    () => [
      'All',
      'KRA PIN & Registration',
      'KRA Returns & Filing',
      'KRA Compliance',
      'Business & Compliance',
    ],
    []
  );

  const filteredServices = useMemo(() => {
    const base = compact ? MWASH_KRA_SERVICES.slice(0, 4) : MWASH_KRA_SERVICES;
    return base.filter((svc) => {
      if (!compact && selectedCategory !== 'All' && svc.category !== selectedCategory) {
        return false;
      }
      if (!compact && searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        return (
          svc.title.toLowerCase().includes(q) ||
          svc.description.toLowerCase().includes(q) ||
          svc.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [compact, selectedCategory, searchTerm]);

  const selectedServices = useMemo(
    () => MWASH_KRA_SERVICES.filter((svc) => selectedServiceIds.includes(svc.id)),
    [selectedServiceIds]
  );

  const selectedTotal = useMemo(
    () => selectedServices.reduce((sum, svc) => sum + (svc.priceAmount || 0), 0),
    [selectedServices]
  );

  const toggleServiceSelection = (id: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleTrackOrder = (servicesToRecord: KraServiceItem[]) => {
    void recordKraServiceOrder({
      services: servicesToRecord.map((svc) => ({
        id: svc.id,
        title: svc.title,
        shortLabel: svc.shortLabel,
        priceAmount: svc.priceAmount,
      })),
      source: 'services_portal',
      pin: activeOrderContext?.pin || undefined,
      taxpayerName: activeOrderContext?.taxpayerName || undefined,
      idNumber: activeOrderContext?.idNumber || undefined,
      note: orderNote.trim() || undefined,
    });
  };

  return (
    <section className="space-y-4">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 md:p-6 shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 shrink-0">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-0.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Mwash Cyber KRA e-Services Desk</span>
              </div>
              {compact ? (
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                  Need Help With KRA Services?
                </h2>
              ) : (
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                  All Mwash Cyber KRA Services
                </h1>
              )}
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Fast, reliable KRA PIN email change, certificate reprint, nil &amp; P9 returns, TCC, waivers &amp; eTIMS assistance — forward your PIN &amp; order directly on WhatsApp.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={buildWhatsAppOrderUrl(selectedServices, activeOrderContext, orderNote)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => handleTrackOrder(selectedServices)}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold text-xs shadow-sm transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 fill-current" />
              <span>{activeOrderContext?.pin ? `WhatsApp (${activeOrderContext.pin})` : 'Chat on WhatsApp'}</span>
            </a>

            {compact && onViewAll ? (
              <button
                type="button"
                onClick={onViewAll}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] text-white font-bold text-xs shadow-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>View All {MWASH_KRA_SERVICES.length} Services</span>
              </button>
            ) : (
              <a
                href={MWASH_SERVICES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs transition-colors whitespace-nowrap"
              >
                <span>kraservices.mwashcyber.co.ke</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Operating hours & location strip */}
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#F6821F]" />
            <span>Mon – Sun: 8:00 AM – 9:30 PM EAT</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#F6821F]" />
            <span>Nairobi, Kenya (Serving Nationwide)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            <span>Instant WhatsApp Support: +254 707 637 143</span>
          </span>
        </div>

        {/* Attach KRA PIN + Order Builder Bar (Full Services Portal) */}
        {!compact && (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="services-attached-pin-input"
                  className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Attach KRA PIN to Order
                </label>
                <div className="relative">
                  <input
                    id="services-attached-pin-input"
                    type="text"
                    value={attachedPin}
                    onChange={(e) => setAttachedPin(e.target.value.toUpperCase())}
                    placeholder="e.g. A012345678Z"
                    maxLength={11}
                    className="w-full px-3 py-2 pr-8 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-base sm:text-xs text-slate-900 dark:text-white uppercase focus:outline-none focus:ring-2 focus:ring-[#F6821F]"
                  />
                  {attachedPin && (
                    <button
                      type="button"
                      onClick={() => {
                        setAttachedPin('');
                        setAttachedName('');
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      aria-label="Clear attached PIN"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="services-attached-name-input"
                  className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Taxpayer Name (Optional)
                </label>
                <input
                  id="services-attached-name-input"
                  type="text"
                  value={attachedName}
                  onChange={(e) => setAttachedName(e.target.value)}
                  placeholder="Auto-filled after verification"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#F6821F]"
                />
              </div>

              <div>
                <label
                  htmlFor="services-order-note-input"
                  className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Order Note (New Email / Return Year)
                </label>
                <input
                  id="services-order-note-input"
                  type="text"
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  placeholder="e.g. New email or 2025 Nil Return"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#F6821F]"
                />
              </div>
            </div>

            {savedPins.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-500 dark:text-slate-400 font-semibold">Saved PINs:</span>
                {savedPins.slice(0, 5).map((item) => (
                  <button
                    key={item.pin}
                    type="button"
                    onClick={() => {
                      setAttachedPin(item.pin);
                      setAttachedName(item.name);
                    }}
                    className={`px-2.5 py-1 rounded-lg font-mono font-bold border transition-colors cursor-pointer ${
                      attachedPin.toUpperCase() === item.pin.toUpperCase()
                        ? 'bg-[#F6821F] border-[#F6821F] text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#F6821F]'
                    }`}
                  >
                    {item.pin}
                  </button>
                ))}
              </div>
            )}

            {selectedServices.length > 0 && (
              <div className="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                <div className="text-emerald-950 dark:text-emerald-100 tabular-nums">
                  <strong>
                    {selectedServices.length} {selectedServices.length === 1 ? 'Service' : 'Services'} Selected
                  </strong>
                  {' · '}
                  Total: <strong className="font-mono">KES {selectedTotal.toLocaleString()}</strong>
                  {activeOrderContext?.pin && (
                    <>
                      {' · '}
                      PIN: <strong className="font-mono">{activeOrderContext.pin}</strong>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedServiceIds([])}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                  >
                    Clear
                  </button>
                  <a
                    href={buildWhatsAppOrderUrl(selectedServices, activeOrderContext, orderNote)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleTrackOrder(selectedServices)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold shadow-xs transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5 fill-current" />
                    <span>Forward Order &amp; PIN on WhatsApp</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Filters for Full Showcase */}
        {!compact && (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#F6821F] text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64 shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search KRA services..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F6821F]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Services Grid */}
      {filteredServices.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 text-center border border-slate-200 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400">
          No matching services found. Try clearing your search filter or chat directly with Mwash Cyber on WhatsApp.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {filteredServices.map((service) => {
            const isSelected = !compact && selectedServiceIds.includes(service.id);
            return (
              <article
                key={service.id}
                className={`bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border shadow-xs transition-all flex flex-col justify-between gap-4 ${
                  isSelected
                    ? 'border-[#F6821F] ring-1 ring-[#F6821F]/25'
                    : 'border-slate-200 dark:border-slate-800 hover:border-[#F6821F]/60'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2 text-xs">
                    <span className="font-bold uppercase tracking-wider text-[11px] text-[#F6821F]">
                      {service.category}
                    </span>
                    <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap tabular-nums">
                      {service.price}
                    </span>
                  </div>

                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {service.title}
                  </h3>

                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                    {service.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  {!compact && (
                    <button
                      type="button"
                      onClick={() => toggleServiceSelection(service.id)}
                      className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? 'bg-[#F6821F] border-[#F6821F] text-white'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#F6821F]'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                      <span>{isSelected ? 'Added' : 'Select'}</span>
                    </button>
                  )}

                  <a
                    href={buildWhatsAppOrderUrl(service, activeOrderContext, orderNote)}
                    target="_blank"
                    rel="noopener noreferrer"
                    id={`whatsapp-order-${service.id}`}
                    onClick={() => handleTrackOrder([service])}
                    className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold text-xs shadow-xs transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 fill-current shrink-0" />
                    <span>
                      {activeOrderContext?.pin ? 'Order + Forward PIN' : 'Order on WhatsApp'}
                    </span>
                  </a>

                  <a
                    href={service.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs transition-colors whitespace-nowrap"
                    title={`Learn more about ${service.title}`}
                  >
                    <span>Info</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
