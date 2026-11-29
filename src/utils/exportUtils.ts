import { BulkItemResult, ActivityCheckLog } from '../types';

function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportBulkToCsv(results: BulkItemResult[], filename?: string): void {
  const headers = [
    'ID / Input',
    'Check Type',
    'Taxpayer Type',
    'Lookup Status',
    'KRA PIN',
    'KRA PIN Status',
    'Taxpayer Name',
    'Tax Obligations',
    'Error Message',
    'Timestamp',
  ];

  const rows = results.map((r) => [
    r.id,
    r.mode === 'pin' ? 'PIN Verify' : 'ID Lookup',
    r.mode === 'pin' ? 'PIN' : r.taxpayerType,
    r.success ? 'SUCCESS' : 'FAILED',
    r.pin || '',
    r.status || (r.success ? 'Active' : ''),
    r.name || '',
    (r.obligations || []).join('; '),
    r.error || '',
    r.timestamp,
  ]);

  const csvContent = [
    headers.map((h) => sanitizeCsvCell(h)).join(','),
    ...rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(',')),
  ].join('\r\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  link.href = url;
  link.setAttribute('download', filename || `KRA_Bulk_PIN_Export_${dateStr}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportActivityLogsToCsv(logs: ActivityCheckLog[]): void {
  const headers = [
    'Log ID',
    'Mode',
    'Input Value',
    'Result Status',
    'KRA PIN',
    'Taxpayer Name',
    'PIN Status',
    'Obligations',
    'Details',
    'Timestamp',
  ];
  const rows = logs.map((l) => [
    l.id,
    l.mode.toUpperCase(),
    l.input,
    l.success ? 'SUCCESS' : 'FAILED',
    l.pin || '',
    l.taxpayerName || '',
    l.status || '',
    (l.obligations || []).join('; '),
    l.resultDetail || l.resultTitle || '',
    l.timestamp,
  ]);

  const csvContent = [
    headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(','),
    ...rows.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')),
  ].join('\r\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `KRA_Activity_Logs_${Date.now()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAdminVisitorsToCsv(
  visitors: Array<{
    visitorId: string;
    name?: string;
    email?: string;
    accountType: string;
    ip?: string;
    deviceType?: string;
    userAgent?: string;
    visitCount: number;
    checksAttempted: number;
    checksCompleted: number;
    lastAction?: string;
    firstSeenAt: string;
    lastSeenAt: string;
  }>
): void {
  const headers = [
    'Visitor / Account ID',
    'Customer Type',
    'Name',
    'Email',
    'IP Address',
    'Device',
    'Browser / OS',
    'Visits',
    'Checks Attempted',
    'Checks Completed',
    'Last Action',
    'First Seen',
    'Last Seen',
  ];

  const rows = visitors.map((v) => [
    v.visitorId,
    v.accountType,
    v.name || 'Anonymous Visitor',
    v.email || '',
    v.ip || '',
    v.deviceType || '',
    v.userAgent || '',
    v.visitCount,
    v.checksAttempted,
    v.checksCompleted,
    v.lastAction || '',
    v.firstSeenAt,
    v.lastSeenAt,
  ]);

  const csvContent = [
    headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(','),
    ...rows.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')),
  ].join('\r\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `KRA_All_Customers_${Date.now()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAdminUserLogsToCsv(
  logs: Array<{
    id: string;
    userEmail: string;
    userName: string;
    isGuest: boolean;
    mode: string;
    input: string;
    success: boolean;
    pin?: string;
    taxpayerName?: string;
    status?: string;
    obligations?: string[];
    resultDetail?: string;
    resultTitle?: string;
    createdAt?: string;
    timestamp: string;
  }>
): void {
  const headers = [
    'Timestamp',
    'User Name',
    'Email',
    'Account Type',
    'Tool',
    'Input',
    'Result Status',
    'KRA PIN',
    'Taxpayer Name',
    'Obligations',
    'Details',
  ];

  const rows = logs.map((l) => [
    l.createdAt || l.timestamp,
    l.userName || '',
    l.userEmail || '',
    l.isGuest ? 'Guest Paid' : 'Logged In',
    (l.mode || '').toUpperCase(),
    l.input || '',
    l.success ? 'SUCCESS' : 'FAILED',
    l.pin || '',
    l.taxpayerName || '',
    (l.obligations || []).join('; '),
    l.resultDetail || l.resultTitle || '',
  ]);

  const csvContent = [
    headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(','),
    ...rows.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')),
  ].join('\r\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `KRA_User_Check_Logs_${Date.now()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAdminServiceOrdersToCsv(
  orders: Array<{
    id: string;
    customerName: string;
    customerEmail?: string;
    pin?: string;
    taxpayerName?: string;
    idNumber?: string;
    services: Array<{ title: string; shortLabel?: string; priceAmount: number }>;
    totalKes: number;
    note?: string;
    source: string;
    status: string;
    deviceType?: string;
    ip?: string;
    createdAt: string;
  }>
): void {
  const headers = [
    'Order ID',
    'Timestamp',
    'Customer Name',
    'Customer Email',
    'KRA PIN',
    'Taxpayer Name',
    'ID / Reg No',
    'Ordered Services',
    'Total (KES)',
    'Instructions / Note',
    'Source',
    'Status',
    'Device',
    'IP Address',
  ];

  const rows = orders.map((o) => [
    o.id,
    o.createdAt,
    o.customerName || 'Customer',
    o.customerEmail || '',
    o.pin || '',
    o.taxpayerName || '',
    o.idNumber || '',
    (o.services || []).map((s) => `${s.shortLabel || s.title} (KES ${s.priceAmount})`).join('; '),
    o.totalKes,
    o.note || '',
    o.source,
    o.status,
    o.deviceType || '',
    o.ip || '',
  ]);

  const csvContent = [
    headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(','),
    ...rows.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')),
  ].join('\r\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `KRA_Service_Orders_${Date.now()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

