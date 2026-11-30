export interface KraServiceItem {
  id: string;
  title: string;
  shortLabel: string;
  description: string;
  category:
    | 'KRA PIN & Registration'
    | 'KRA Returns & Filing'
    | 'KRA Compliance'
    | 'Business & Compliance';
  price: string;
  priceAmount: number;
  turnaround: string;
  requirements: string;
  quickAfterVerify?: boolean;
}

export interface VerifiedOrderContext {
  pin: string;
  taxpayerName?: string;
  idNumber?: string;
  taxpayerType?: string;
  status?: string;
  obligations?: string[];
}

export type KraServiceOrderSource =
  | 'post_verify'
  | 'services_portal'
  | 'invalid_pin_prompt';

export const WHATSAPP_NUMBER = '254707637143';

export const NEW_KRA_PIN_SERVICE: KraServiceItem = {
  id: 'kra-new-pin-registration',
  title: 'New KRA PIN Registration (Individual / Company)',
  shortLabel: 'New KRA PIN',
  description:
    'Register a brand-new Individual or Company KRA PIN on iTax when your ID or PIN is invalid or not yet registered.',
  category: 'KRA PIN & Registration',
  price: 'KES 200',
  priceAmount: 200,
  turnaround: '15 – 30 mins',
  requirements: 'National ID / Passport + Active Email & Phone',
  quickAfterVerify: false,
};

export const MWASH_KRA_SERVICES: KraServiceItem[] = [
  {
    id: 'kra-email-change',
    title: 'KRA PIN Email Change',
    shortLabel: 'KRA Email Change',
    description:
      'Update or recover the registered email address linked to your KRA iTax profile fast so you can receive OTPs and password resets.',
    category: 'KRA PIN & Registration',
    price: 'KES 100',
    priceAmount: 100,
    turnaround: '15 – 45 mins',
    requirements: 'KRA PIN + New Email Address + National ID',
    quickAfterVerify: true,
  },
  {
    id: 'kra-pin-reprint',
    title: 'Reprint KRA PIN Certificate',
    shortLabel: 'Reprint Certificate',
    description:
      'Get an official PDF reprint of your KRA PIN Certificate ready for employment, banking, HELB, or tender submissions.',
    category: 'KRA PIN & Registration',
    price: 'KES 100',
    priceAmount: 100,
    turnaround: '10 – 20 mins',
    requirements: 'KRA PIN or National ID Number',
    quickAfterVerify: true,
  },
  {
    id: 'kra-nil-returns',
    title: 'KRA Nil Returns Filing',
    shortLabel: 'Nil Returns',
    description:
      'File annual KRA Nil Income Tax returns accurately on iTax and receive your official filing acknowledgment receipt.',
    category: 'KRA Returns & Filing',
    price: 'KES 100',
    priceAmount: 100,
    turnaround: '10 – 20 mins',
    requirements: 'KRA PIN + Return Period / Year',
    quickAfterVerify: true,
  },
  {
    id: 'kra-p9-returns',
    title: 'KRA Employment Returns (P9 Form)',
    shortLabel: 'P9 Returns',
    description:
      'Professional iTax employment income tax return filing using your P9 form, including relief calculations and acknowledgment receipt.',
    category: 'KRA Returns & Filing',
    price: 'KES 200',
    priceAmount: 200,
    turnaround: '20 – 45 mins',
    requirements: 'KRA PIN + Employer P9 Form / Details',
    quickAfterVerify: true,
  },
  {
    id: 'kra-tcc',
    title: 'Tax Compliance Certificate (TCC)',
    shortLabel: 'TCC Certificate',
    description:
      'Apply and obtain your official KRA Tax Compliance Certificate (TCC) for job applications, tenders, and licensing.',
    category: 'KRA Compliance',
    price: 'KES 100',
    priceAmount: 100,
    turnaround: '15 – 45 mins',
    requirements: 'KRA PIN + Reason (Job / Tender / License)',
    quickAfterVerify: true,
  },
  {
    id: 'kra-vat-monthly',
    title: 'Monthly VAT & PAYE Returns',
    shortLabel: 'VAT / PAYE Filing',
    description:
      'Timely monthly KRA VAT, PAYE, and Turnover Tax (TOT) return preparation and iTax filing for businesses and employers.',
    category: 'KRA Returns & Filing',
    price: 'KES 500',
    priceAmount: 500,
    turnaround: 'Same Day',
    requirements: 'Business KRA PIN + Sales/Payroll Schedule',
    quickAfterVerify: false,
  },
  {
    id: 'kra-waiver',
    title: 'KRA Penalty Waiver & Amnesty',
    shortLabel: 'Penalty Waiver',
    description:
      'Prepare and submit KRA late filing penalty waiver applications and tax amnesty requests via iTax.',
    category: 'KRA Compliance',
    price: 'KES 500',
    priceAmount: 500,
    turnaround: 'Same Day',
    requirements: 'KRA PIN + Ledger / Penalty Details',
    quickAfterVerify: false,
  },
  {
    id: 'kra-etims',
    title: 'KRA eTIMS Onboarding & Setup',
    shortLabel: 'eTIMS Setup',
    description:
      'Full registration and setup on KRA eTIMS for businesses, sole proprietors, and professionals to issue compliant tax invoices.',
    category: 'Business & Compliance',
    price: 'KES 1,000',
    priceAmount: 1000,
    turnaround: 'Same Day',
    requirements: 'Business / Individual KRA PIN + Phone + Business Name',
    quickAfterVerify: false,
  },
  NEW_KRA_PIN_SERVICE,
];

export function buildWhatsAppOrderUrl(
  services: KraServiceItem | KraServiceItem[],
  context?: VerifiedOrderContext | null,
  customNote?: string
): string {
  const list = Array.isArray(services) ? services : [services];
  const lines: string[] = [
    'Hello Mwash Cyber, I would like to follow up on my KRA service order:',
  ];

  if (list.length > 0) {
    lines.push('');
    list.forEach((svc, idx) => {
      lines.push(`${idx + 1}. ${svc.title} (${svc.price})`);
    });
    const total = list.reduce((sum, item) => sum + (item.priceAmount || 0), 0);
    if (list.length > 1 && total > 0) {
      lines.push(`Estimated Total: KES ${total.toLocaleString()}`);
    }
  } else {
    lines.push('- General KRA Assistance');
  }

  if (context?.pin || context?.taxpayerName || context?.idNumber || context?.status) {
    lines.push('');
    lines.push('--- Taxpayer Details ---');
    if (context.pin) lines.push(`KRA PIN: ${context.pin}`);
    if (context.taxpayerName) lines.push(`Name: ${context.taxpayerName}`);
    if (context.idNumber) lines.push(`ID / Reg No: ${context.idNumber}`);
    if (context.taxpayerType) lines.push(`Type: ${context.taxpayerType}`);
    if (context.status) lines.push(`Status: ${context.status}`);
    if (context.obligations && context.obligations.length > 0) {
      lines.push(`Obligations: ${context.obligations.join(', ')}`);
    }
  }

  const trimmedNote = customNote?.trim();
  if (trimmedNote) {
    lines.push('');
    lines.push(`Notes: ${trimmedNote}`);
  }

  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}
