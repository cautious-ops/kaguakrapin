import {
  TaxpayerType,
  IdLookupResult,
  PinVerifyResult,
  ApiSettings,
  CreditsSummary,
} from '../types';
import { getAuthHeaders, setStoredSessionToken } from './authAndBilling';

const SETTINGS_KEY = 'kra_pin_checker_settings';

export class KraAuthRequiredError extends Error {
  code = 'AUTH_REQUIRED' as const;
  constructor(
    message = 'Please login (10 free checks) or top up from KSh 20 for 2 checks via Paystack.'
  ) {
    super(message);
    this.name = 'KraAuthRequiredError';
  }
}

export class KraPaymentRequiredError extends Error {
  code = 'PAYMENT_REQUIRED' as const;
  credits?: CreditsSummary;
  constructor(
    message = 'All 10 free checks are used. Top up from KSh 20 (2 checks) via Paystack to continue.',
    credits?: CreditsSummary
  ) {
    super(message);
    this.name = 'KraPaymentRequiredError';
    this.credits = credits;
  }
}

const getCurrentHostname = () =>
  typeof window !== 'undefined' && window.location?.hostname
    ? window.location.hostname
    : 'krachecker.mwashcyber.co.ke';

export const DEFAULT_API_SETTINGS: ApiSettings = {
  mode: 'live',
  domain: getCurrentHostname(),
  appUrl: '',
  idConsumerKey: '',
  idConsumerSecret: '',
  pinConsumerKey: '',
  pinConsumerSecret: '',
};

export function getStoredApiSettings(): ApiSettings {
  try {
    const data = localStorage.getItem(SETTINGS_KEY) || localStorage.getItem('openkra_api_settings');
    if (data) {
      const parsed = JSON.parse(data);
      return {
        ...DEFAULT_API_SETTINGS,
        mode: parsed.mode === 'sandbox' ? 'sandbox' : 'live',
        domain: parsed.domain || getCurrentHostname(),
        appUrl: parsed.appUrl || '',
      };
    }
  } catch (e) {
    console.error('Failed to load settings from localStorage', e);
  }
  return {
    ...DEFAULT_API_SETTINGS,
    domain: getCurrentHostname(),
  };
}

export function saveApiSettings(settings: ApiSettings): void {
  try {
    const sanitized: ApiSettings = {
      ...DEFAULT_API_SETTINGS,
      mode: settings.mode === 'sandbox' ? 'sandbox' : 'live',
      domain: settings.domain,
      appUrl: settings.appUrl,
    };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(sanitized));
  } catch (e) {
    console.error('Failed to save settings to localStorage', e);
  }
}

async function handleApiResponse<T extends { _sessionToken?: string }>(response: Response): Promise<T> {
  const rawText = await response.text().catch(() => '');
  let data: any = {};
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = {};
    }
  }

  if (data._sessionToken) {
    setStoredSessionToken(data._sessionToken);
  }

  if (response.status === 401 || data.error === 'AUTH_REQUIRED') {
    throw new KraAuthRequiredError(data.message);
  }

  if (response.status === 402 || data.error === 'PAYMENT_REQUIRED') {
    throw new KraPaymentRequiredError(data.message, data.credits);
  }

  if (!response.ok) {
    const cleanTextFallback =
      rawText && !rawText.trim().startsWith('<') ? rawText.trim().slice(0, 180) : '';
    throw new Error(
      data.message ||
        data.error ||
        cleanTextFallback ||
        `Server responded with status ${response.status}`
    );
  }

  if (data.error) {
    throw new Error(data.message || data.error);
  }

  return data as T;
}

export async function lookupIdToPin(
  idNumber: string,
  taxpayerType: TaxpayerType = 'KE',
  settings?: ApiSettings
): Promise<IdLookupResult> {
  const currentSettings = settings || getStoredApiSettings();

  const response = await fetch('/api/kra/id-lookup', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    credentials: 'include',
    body: JSON.stringify({
      idNumber: idNumber.trim(),
      taxpayerType,
      mode: currentSettings.mode,
    }),
  });

  return handleApiResponse<IdLookupResult>(response);
}

export async function verifyKraPin(
  pin: string,
  settings?: ApiSettings
): Promise<PinVerifyResult> {
  const currentSettings = settings || getStoredApiSettings();
  const cleanPin = pin.trim().toUpperCase();

  const response = await fetch('/api/kra/pin-verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    credentials: 'include',
    body: JSON.stringify({
      pin: cleanPin,
      mode: currentSettings.mode,
    }),
  });

  return handleApiResponse<PinVerifyResult>(response);
}

export async function checkKraObligations(
  pin: string,
  settings?: ApiSettings
): Promise<PinVerifyResult> {
  const currentSettings = settings || getStoredApiSettings();
  const cleanPin = pin.trim().toUpperCase();

  const response = await fetch('/api/kra/obligations', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    credentials: 'include',
    body: JSON.stringify({
      pin: cleanPin,
      mode: currentSettings.mode,
    }),
  });

  return handleApiResponse<PinVerifyResult>(response);
}
