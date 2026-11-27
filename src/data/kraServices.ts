import type { TaxpayerType } from '../types';

export const MWASH_SERVICES_URL = 'https://kraservices.mwashcyber.co.ke';
export const WHATSAPP_NUMBER = '254707637143';

export interface KraServiceItem {
  id: string;
  shortLabel: string;
  title: string;
  category:
    | 'KRA PIN & Registration'
    | 'KRA Returns & Filing'
    | 'KRA Compliance'
    | 'Business & Compliance';
  price: string;
  priceAmount: number;
  description: string;
  url: string;
  quickAfterVerify?: boolean;
}

export interface VerifiedOrderContext {
  pin: string;
  taxpayerName?: string;
  idNumber?: string;
  taxpayerType?: TaxpayerType;
  status?: string;
  obligations?: string[];
}

export const MWASH_KRA_SERVICES: KraServiceItem[] = [
  {
    id: 'kra-email-change',
    shortLabel: 'KRA Email Change',
    title: 'KRA PIN Email Change & iTax Update',
    category: 'KRA PIN & Registration',
    price: 'KES 300',
    priceAmount: 300,
    description:
      'Update a lost, locked, or old email address linked to your KRA iTax profile so you can reset passwords and receive OTPs.',
    url: `${MWASH_SERVICES_URL}/#services`,
    quickAfterVerify: true,
  },
  {
    id: 'kra-pin-reprint',
    shortLabel: 'Reprint Certificate',
    title: 'KRA PIN Certificate Reprint (PDF)',
    category: 'KRA PIN & Registration',
    price: 'KES 150',
    priceAmount: 150,
    description:
      'Download and send an official replacement PDF copy of your KRA PIN Certificate ready for employment, banking, or tenders.',
    url: `${MWASH_SERVICES_URL}/#services`,
    quickAfterVerify: true,
  },
  {
    id: 'kra-nil-returns',
    shortLabel: 'Nil Returns',
    title: 'KRA Nil Tax Returns Filing',
    category: 'KRA Returns & Filing',
    price: 'KES 150',
    priceAmount: 150,
    description:
      'Fast iTax Nil Return filing for individuals, students, or non-trading businesses with official acknowledgement receipt.',
    url: `${MWASH_SERVICES_URL}/#services`,
    quickAfterVerify: true,
  },
  {
    id: 'kra-p9-returns',
    shortLabel: 'P9 / Employed Returns',
    title: 'Employed Income Tax Returns (P9 Form)',
    category: 'KRA Returns & Filing',
    price: 'KES 300',
    priceAmount: 300,
    description:
      'Accurate PAYE & Income Tax return filing using your P9 form, including NHIF/SHIF and mortgage relief claims.',
    url: `${MWASH_SERVICES_URL}/#services`,
    quickAfterVerify: true,
  },
  {
    id: 'kra-tcc',
    shortLabel: 'Tax Compliance (TCC)',
    title: 'Tax Compliance Certificate (TCC)',
    category: 'KRA Compliance',
    price: 'KES 500',
    priceAmount: 500,
    description:
      'Apply for and retrieve your KRA Tax Compliance Certificate after confirming all filing obligations are up to date.',
    url: `${MWASH_SERVICES_URL}/#services`,
    quickAfterVerify: true,
  },
  {
    id: 'kra-pin-retrieval',
    shortLabel: 'PIN & iTax Password',
    title: 'KRA PIN Retrieval & iTax Password Reset',
    category: 'KRA PIN & Registration',
    price: 'KES 250',
    priceAmount: 250,
    description:
      'Recover forgotten KRA PIN login access and restore full control of your iTax portal account.',
    url: `${MWASH_SERVICES_URL}/#services`,
    quickAfterVerify: true,
  },
  {
    id: 'kra-pin-new',
    shortLabel: 'New KRA PIN Reg',
    title: 'New KRA PIN Registration (Individual / Company)',
    category: 'KRA PIN & Registration',
    price: 'KES 300',
    priceAmount: 300,
    description:
      'Register a brand-new Kenyan citizen, non-resident, or company/organization KRA PIN with iTax activation.',
    url: `${MWASH_SERVICES_URL}/#services`,
    quickAfterVerify: true,
  },
  {
    id: 'kra-obligations-update',
    shortLabel: 'Amend Obligations',
    title: 'Add / Remove Tax Obligations (VAT, PAYE, TOT, MRI)',
    category: 'KRA Compliance',
    price: 'KES 500',
    priceAmount: 500,
    description:
      'Update tax obligations such as Turnover Tax (TOT), Monthly Rental Income (MRI), PAYE, or VAT on iTax.',
    url: `${MWASH_SERVICES_URL}/#services`,
    quickAfterVerify: true,
  },
  {
    id: 'kra-nil-monthly-vat',
    shortLabel: 'VAT / PAYE / TOT Filing',
    title: 'Monthly VAT, PAYE & Turnover Tax Returns',
    category: 'KRA Returns & Filing',
    price: 'KES 400',
    priceAmount: 400,
    description:
      'Timely monthly iTax filing for VAT, PAYE, Turnover Tax (TOT), and Rental Income (MRI) to prevent penalties.',
    url: `${MWASH_SERVICES_URL}/#services`,
    quickAfterVerify: false,
  },
  {
    id: 'kra-penalty-waiver',
    shortLabel: 'Waiver / Amnesty',
    title: 'KRA Penalty Waiver & Tax Ledger Reconciliation',
    category: 'KRA Compliance',
    price: 'KES 600',
    priceAmount: 600,
    description:
      'Review KRA iTax ledger arrears, draft waiver applications, and clear pending return compliance blockers.',
    url: `${MWASH_SERVICES_URL}/#services`,
    quickAfterVerify: false,
  },
  {
    id: 'kra-etims-setup',
    shortLabel: 'eTIMS Onboarding',
    title: 'KRA eTIMS Registration & Invoice Setup',
    category: 'Business & Compliance',
    price: 'KES 1,000',
    priceAmount: 1000,
    description:
      'Complete eTIMS taxpayer onboarding, branch setup, and eTIMS Lite / OSCU guidance for Kenyan businesses.',
    url: `${MWASH_SERVICES_URL}/#services`,
    quickAfterVerify: false,
  },
  {
    id: 'business-cr12-search',
    shortLabel: 'CR12 / Business Reg',
    title: 'eCitizen CR12, Business Name & Company Registration',
    category: 'Business & Compliance',
    price: 'KES 800',
    priceAmount: 800,
    description:
      'Official BRS business name search, company registration, and CR12 retrieval alongside KRA PIN registration.',
    url: `${MWASH_SERVICES_URL}/#services`,
    quickAfterVerify: false,
  },
];

export function buildWhatsAppOrderUrl(
  services: KraServiceItem | KraServiceItem[],
  context?: VerifiedOrderContext | null,
  note?: string
): string {
  const list = Array.isArray(services) ? services : [services];
  const lines: string[] = ['Hello Mwash Cyber, I would like to order KRA e-Services:'];

  if (list.length > 0) {
    lines.push('');
    lines.push('*Selected Service(s):*');
    let total = 0;
    for (const svc of list) {
      lines.push(`- ${svc.title} (${svc.price})`);
      total += svc.priceAmount || 0;
    }
    if (total > 0) {
      lines.push(`*Estimated Total:* KES ${total.toLocaleString()}`);
    }
  } else {
    lines.push('');
    lines.push('I need assistance with a KRA service on iTax.');
  }

  if (context?.pin) {
    lines.push('');
    lines.push('*Verified Taxpayer Details:*');
    lines.push(`- KRA PIN: ${context.pin}`);
    if (context.taxpayerName) lines.push(`- Name: ${context.taxpayerName}`);
    if (context.idNumber) lines.push(`- ID / Reg No: ${context.idNumber}`);
    if (context.taxpayerType) lines.push(`- Category: ${context.taxpayerType}`);
    if (context.status) lines.push(`- Status / Note: ${context.status}`);
    if (context.obligations && context.obligations.length > 0) {
      lines.push(`- Obligations: ${context.obligations.join(', ')}`);
    }
  }

  if (note && note.trim()) {
    lines.push('');
    lines.push(`*Additional Instructions:* ${note.trim()}`);
  }

  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}
