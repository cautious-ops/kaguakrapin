export type TaxpayerType = 'KE' | 'NKE' | 'NKENR' | 'COMP';

export interface TaxpayerTypeOption {
  code: TaxpayerType;
  label: string;
  description: string;
}

export interface BulkPricingTier {
  id: 'tier_10_50' | 'tier_51_100' | 'tier_101_500' | 'tier_501_1000';
  label: string;
  minIds: number;
  maxIds: number;
  checksGranted: number;
  amountKes: number;
}

export interface CreditsSummary {
  freeChecksRemaining: number;
  paidChecksRemaining: number;
  totalRemaining: number;
  totalChecksUsed: number;
  freeAllowance: number;
  isGuest?: boolean;
  isUnlimited?: boolean;
}

export interface AuthUser {
  sub: string;
  email: string;
  name: string;
  picture?: string;
  isGuest?: boolean;
  isAdmin?: boolean;
}

export interface SiteLicenseRecord {
  licenseKey: string;
  reference: string;
  email: string;
  targetDomain: string;
  amountKes: number;
  createdAt: string;
}

export interface DeveloperApiKeyRecord {
  id: string;
  key: string;
  keyPreview: string;
  userSub: string;
  email: string;
  label: string;
  reference: string;
  amountKes: number;
  status: 'active' | 'revoked';
  requestCount: number;
  lastUsedAt?: string;
  createdAt: string;
  expiresAt: string;
}

export interface AdminNotificationRecord {
  id: string;
  type:
    | 'login'
    | 'id_check'
    | 'pin_check'
    | 'obligations_check'
    | 'pocket_check'
    | 'payment'
    | 'api_key'
    | 'api_check';
  title: string;
  message: string;
  actorName?: string;
  actorEmail?: string;
  actorSub?: string;
  input?: string;
  status?: string;
  createdAt: string;
  read: boolean;
}

export interface PaymentTransaction {
  reference: string;
  userSub: string;
  email: string;
  purchaseType: 'checks' | 'bulk_tier' | 'site_license' | 'api_key';
  checksCount: number;
  bulkTierId?: string;
  amountKes: number;
  targetDomain?: string;
  licenseKey?: string;
  apiKeyLabel?: string;
  apiKeyId?: string;
  status: 'pending' | 'success' | 'failed';
  paystackStatus?: string;
  channel?: string;
  createdAt: string;
  verifiedAt?: string;
}

export interface SavedPinRecord {
  pin: string;
  name: string;
  idNumber: string;
  taxpayerType: TaxpayerType;
  status: string;
  obligations?: string[];
  savedAt: string;
}

export interface AdminUserSummary {
  sub: string;
  email: string;
  name: string;
  picture?: string;
  isGuest: boolean;
  freeChecksRemaining: number;
  paidChecksRemaining: number;
  totalChecksUsed: number;
  createdAt: string;
  updatedAt: string;
}

export interface VisitorRecord {
  visitorId: string;
  userSub?: string;
  email?: string;
  name?: string;
  accountType: 'registered' | 'guest_paid' | 'anonymous';
  ip?: string;
  userAgent?: string;
  deviceType?: 'mobile' | 'desktop' | 'pwa';
  domain?: string;
  referrer?: string;
  lastPath?: string;
  lastAction?: string;
  visitCount: number;
  checksAttempted: number;
  checksCompleted: number;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface SystemEventRecord {
  id: string;
  visitorId: string;
  userSub?: string;
  email?: string;
  name?: string;
  accountType: 'registered' | 'guest_paid' | 'anonymous';
  ip?: string;
  deviceType?: string;
  action:
    | 'visit'
    | 'id'
    | 'pin'
    | 'obligations'
    | 'bulk'
    | 'pocket'
    | 'login'
    | 'logout'
    | 'payment'
    | 'api_key'
    | 'api_check'
    | 'auth_prompt'
    | 'payment_prompt';
  input?: string;
  status?: string;
  detail?: string;
  timestamp: string;
  createdAt: string;
}

export interface AdminUserActivityLog extends ActivityCheckLog {
  userSub: string;
  userEmail: string;
  userName: string;
  isGuest: boolean;
}

export interface DatabaseBackendInfo {
  kind: 'postgres' | 'kv-rest' | 'redis' | 'vercel-blob' | 'local-disk' | 'ephemeral-tmp';
  label: string;
  permanent: boolean;
  envHint?: string;
}

export interface DatabaseSyncStatus {
  lastLoadOk: boolean | null;
  lastLoadAt?: string;
  lastWriteOk: boolean | null;
  lastWriteAt?: string;
  lastError?: string;
  lastErrorAt?: string;
}

export interface DatabaseTestResult {
  ok: boolean;
  backend: DatabaseBackendInfo;
  latencyMs: number;
  details: string;
  error?: string;
  syncStatus?: DatabaseSyncStatus;
}

export interface AdminOverviewResponse {
  adminEmail: string;
  domain: string;
  runtime: string;
  setupStatus: {
    loginDomain: boolean;
    loginClientId: boolean;
    loginClientSecret: boolean;
    paystackSecretKey: boolean;
    paystackPublicKey: boolean;
    kraKeysSaved: boolean;
    developerApiKeys?: boolean;
    cloudPersistence?: boolean;
    databaseBackend?: DatabaseBackendInfo;
    databaseSyncStatus?: DatabaseSyncStatus;
  };
  overview: {
    stats: {
      totalUsers: number;
      registeredUsers: number;
      guestPasses: number;
      totalVisitors: number;
      anonymousVisitors: number;
      totalSystemEvents: number;
      totalUserLogs?: number;
      totalOrders: number;
      paidOrders: number;
      pendingOrders: number;
      failedOrders: number;
      totalRevenueKes: number;
      totalChecksUsed: number;
      totalLicenses: number;
      activeApiKeys?: number;
      unreadNotifications?: number;
    };
    cloudPersistenceEnabled?: boolean;
    databaseBackend?: DatabaseBackendInfo;
    databaseSyncStatus?: DatabaseSyncStatus;
    users: AdminUserSummary[];
    visitors: VisitorRecord[];
    systemEvents: SystemEventRecord[];
    userActivityLogs?: AdminUserActivityLog[];
    orders: PaymentTransaction[];
    licenses: SiteLicenseRecord[];
    developerApiKeys?: DeveloperApiKeyRecord[];
  };
}

export interface PublicAuthConfig {
  loginConfigured: boolean;
  loginDomain?: string | null;
  paystackConfigured: boolean;
  paystackPublicKey: string | null;
  adsenseClientId?: string | null;
  callbackUrl?: string;
  paymentCallbackUrl?: string;
  githubRepoUrl?: string | null;
  setupStatus?: {
    loginDomain: boolean;
    loginClientId: boolean;
    loginClientSecret: boolean;
    paystackSecretKey: boolean;
    paystackPublicKey: boolean;
    kraKeysSaved: boolean;
    developerApiKeys?: boolean;
    cloudPersistence?: boolean;
    databaseBackend?: DatabaseBackendInfo;
    databaseSyncStatus?: DatabaseSyncStatus;
  };
  pricing: {
    freeAllowance: number;
    pricePerCheckKes: number;
    minChecks?: number;
    minAmountKes?: number;
    siteLicensePriceKes: number;
    apiKeyAnnualPriceKes?: number;
    currency: string;
    bulkTiers?: BulkPricingTier[];
  };
}

export interface IdLookupResult {
  TaxpayerPIN: string;
  TaxpayerName: string;
  TaxpayerType: TaxpayerType;
  TaxpayerID: string;
  Status?: string;
  ErrorCode?: string;
  ErrorMessage?: string;
  isSimulated?: boolean;
  _credits?: CreditsSummary;
  _sessionToken?: string;
}

export interface PinVerifyResult {
  KRAPIN: string;
  Name: string;
  StatusOfPIN: string;
  Obligations?: string[];
  TaxpayerType?: string;
  ErrorCode?: string;
  Message?: string;
  isSimulated?: boolean;
  _credits?: CreditsSummary;
  _sessionToken?: string;
}

export interface BulkItemResult {
  id: string;
  taxpayerType: TaxpayerType;
  success: boolean;
  pin: string;
  name: string;
  status?: string;
  error?: string;
  timestamp: string;
}

export interface ActivityCheckLog {
  id: string;
  mode: 'id' | 'pin' | 'obligations' | 'bulk' | 'pocket';
  input: string;
  taxpayerType?: TaxpayerType;
  success: boolean;
  resultTitle?: string;
  resultDetail?: string;
  pin?: string;
  taxpayerName?: string;
  status?: string;
  obligations?: string[];
  timestamp: string;
  createdAt?: string;
}

export interface ApiSettings {
  mode: 'live' | 'sandbox';
  domain?: string;
  appUrl?: string;
  idConsumerKey: string;
  idConsumerSecret: string;
  pinConsumerKey: string;
  pinConsumerSecret: string;
}
