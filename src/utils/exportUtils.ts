import {
  ActivityCheckLog,
  AdminUserActivityLog,
  AdminUserSummary,
  BulkItemResult,
  PaymentTransaction,
  ServiceOrderRecord,
  SystemEventRecord,
  VisitorRecord,
} from '../types';

type CellValue = string | number | boolean | null | undefined;

function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildFileTimestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

function formatAuditIso(isoOrText?: string | null): string {
  if (!isoOrText) return '';
  const ms = Date.parse(isoOrText);
  if (!Number.isFinite(ms)) return isoOrText;
  return new Date(ms).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

function downloadCsv(headers: string[], rows: CellValue[][], filename: string): void {
  const csvContent = [
    headers.map((h) => sanitizeCsvCell(h)).join(','),
    ...rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(',')),
  ].join('\r\n');

  const blob = new Blob(['\uFEFF' + csvContent], {
    type: 'text/csv;charset=utf-8;',
  });
  triggerBlobDownload(blob, filename);
}

/* -------------------------------------------------------------------------- */
/* Zero-dependency pure-TypeScript OOXML (.xlsx) workbook generator           */
/* Uses PKZIP STORE (method 0) + CRC-32 + standard OpenXML worksheet styling  */
/* -------------------------------------------------------------------------- */

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function encodeXmlText(value: unknown): string {
  // Strip XML 1.0 disallowed control characters except \t, \n, \r
  // eslint-disable-next-line no-control-regex
  const cleaned = String(value ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, '');
  return cleaned
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toExcelColName(zeroBasedIndex: number): string {
  let n = zeroBasedIndex + 1;
  let col = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
}

function sanitizeSheetName(name: string): string {
  const stripped = name.replace(/[\\/*?:[\]]/g, ' ').trim() || 'Audit Logs';
  return stripped.slice(0, 31);
}

function buildZipBytes(files: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  const encoder = new TextEncoder();
  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const data = file.data;
    const checksum = crc32(data);

    // Local file header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed: 2.0
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // compression: STORE
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true); // extra length
    localHeader.set(nameBytes, 30);

    localChunks.push(localHeader, data);

    // Central directory header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // STORE
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralChunks.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralDirSize = centralChunks.reduce((sum, c) => sum + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralDirSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLength = offset + centralDirSize + eocd.length;
  const output = new Uint8Array(totalLength);
  let cursor = 0;
  for (const chunk of localChunks) {
    output.set(chunk, cursor);
    cursor += chunk.length;
  }
  for (const chunk of centralChunks) {
    output.set(chunk, cursor);
    cursor += chunk.length;
  }
  output.set(eocd, cursor);
  return output;
}

function downloadWorkbookAsXlsx(params: {
  filename: string;
  sheetName: string;
  headers: string[];
  rows: CellValue[][];
}): void {
  const { filename, sheetName, headers, rows } = params;
  const safeSheet = sanitizeSheetName(sheetName);
  const colCount = Math.max(1, headers.length);
  const totalRows = 1 + rows.length;
  const lastCol = toExcelColName(colCount - 1);
  const fullRange = `A1:${lastCol}${totalRows}`;

  // Calculate smart column widths from header + sampled rows
  const colWidths = headers.map((h, colIdx) => {
    let maxLen = h.length + 4;
    const sampleLimit = Math.min(rows.length, 500);
    for (let r = 0; r < sampleLimit; r++) {
      const val = rows[r]?.[colIdx];
      const len = String(val ?? '').length;
      if (len + 3 > maxLen) maxLen = len + 3;
    }
    return Math.min(48, Math.max(12, maxLen));
  });

  const colsXml = colWidths
    .map(
      (w, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${w.toFixed(1)}" customWidth="1"/>`
    )
    .join('');

  const headerCellsXml = headers
    .map((h, colIdx) => {
      const ref = `${toExcelColName(colIdx)}1`;
      return `<c r="${ref}" t="inlineStr" s="1"><is><t xml:space="preserve">${encodeXmlText(h)}</t></is></c>`;
    })
    .join('');

  const bodyRowsXml = rows
    .map((row, rowIdx) => {
      const excelRowNum = rowIdx + 2;
      const cellsXml = headers
        .map((_, colIdx) => {
          const ref = `${toExcelColName(colIdx)}${excelRowNum}`;
          const raw = row[colIdx];
          if (typeof raw === 'number' && Number.isFinite(raw)) {
            return `<c r="${ref}" t="n" s="2"><v>${raw}</v></c>`;
          }
          if (typeof raw === 'boolean') {
            return `<c r="${ref}" t="inlineStr" s="0"><is><t>${raw ? 'YES' : 'NO'}</t></is></c>`;
          }
          const text = raw == null ? '' : String(raw);
          return `<c r="${ref}" t="inlineStr" s="0"><is><t xml:space="preserve">${encodeXmlText(text)}</t></is></c>`;
        })
        .join('');
      return `<row r="${excelRowNum}">${cellsXml}</row>`;
    })
    .join('');

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${encodeXmlText(safeSheet)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/><color rgb="FF0F172A"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/><color rgb="FF0F172A"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFF7ED"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left/><right/><top/><bottom style="thin"><color rgb="FFCBD5E1"/></bottom><diagonal/></border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="${fullRange}"/>
  <sheetViews>
    <sheetView workbookViewId="0">
      <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${colsXml}</cols>
  <sheetData>
    <row r="1" ht="24" customHeight="1">${headerCellsXml}</row>
    ${bodyRowsXml}
  </sheetData>
  <autoFilter ref="${fullRange}"/>
</worksheet>`;

  const encoder = new TextEncoder();
  const zipBytes = buildZipBytes([
    { name: '[Content_Types].xml', data: encoder.encode(contentTypesXml) },
    { name: '_rels/.rels', data: encoder.encode(rootRelsXml) },
    { name: 'xl/workbook.xml', data: encoder.encode(workbookXml) },
    { name: 'xl/_rels/workbook.xml.rels', data: encoder.encode(workbookRelsXml) },
    { name: 'xl/styles.xml', data: encoder.encode(stylesXml) },
    { name: 'xl/worksheets/sheet1.xml', data: encoder.encode(sheetXml) },
  ]);

  const blob = new Blob([zipBytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, filename);
}

/* -------------------------------------------------------------------------- */
/* Domain Exporters (CSV + Excel .xlsx)                                       */
/* -------------------------------------------------------------------------- */

function buildBulkTable(results: BulkItemResult[]): { headers: string[]; rows: CellValue[][] } {
  return {
    headers: [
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
    ],
    rows: results.map((r) => [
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
    ]),
  };
}

export function exportBulkToCsv(results: BulkItemResult[], filename?: string): void {
  const { headers, rows } = buildBulkTable(results);
  downloadCsv(headers, rows, filename || `KRA_Bulk_PIN_Export_${buildFileTimestamp()}.csv`);
}

export function exportBulkToExcel(results: BulkItemResult[], filename?: string): void {
  const { headers, rows } = buildBulkTable(results);
  downloadWorkbookAsXlsx({
    filename: filename || `KRA_Bulk_PIN_Export_${buildFileTimestamp()}.xlsx`,
    sheetName: 'Bulk KRA Results',
    headers,
    rows,
  });
}

function buildActivityLogsTable(logs: ActivityCheckLog[]): { headers: string[]; rows: CellValue[][] } {
  return {
    headers: [
      'Date (ISO / UTC)',
      'Display Time',
      'Tool / Mode',
      'Input Value',
      'Result Status',
      'KRA PIN',
      'Taxpayer Name',
      'PIN Status',
      'Tax Obligations',
      'Details',
      'Log ID',
    ],
    rows: logs.map((l) => [
      formatAuditIso(l.createdAt) || l.timestamp,
      l.timestamp,
      l.mode.toUpperCase(),
      l.input,
      l.success ? 'SUCCESS' : 'FAILED',
      l.pin || '',
      l.taxpayerName || '',
      l.status || '',
      (l.obligations || []).join('; '),
      l.resultDetail || l.resultTitle || '',
      l.id,
    ]),
  };
}

export function exportActivityLogsToCsv(logs: ActivityCheckLog[]): void {
  const { headers, rows } = buildActivityLogsTable(logs);
  downloadCsv(headers, rows, `KRA_Activity_Logs_${buildFileTimestamp()}.csv`);
}

export function exportActivityLogsToExcel(logs: ActivityCheckLog[]): void {
  const { headers, rows } = buildActivityLogsTable(logs);
  downloadWorkbookAsXlsx({
    filename: `KRA_Activity_Logs_${buildFileTimestamp()}.xlsx`,
    sheetName: 'Activity Logs',
    headers,
    rows,
  });
}

function buildSystemEventsTable(events: SystemEventRecord[]): {
  headers: string[];
  rows: CellValue[][];
} {
  return {
    headers: [
      'Date (UTC)',
      'Local Display Time',
      'Event ID',
      'Customer / Email',
      'Customer Name',
      'Account Type',
      'Visitor ID',
      'Action',
      'Input',
      'Status',
      'Device',
      'IP Address',
      'Detail',
    ],
    rows: events.map((ev) => [
      formatAuditIso(ev.createdAt),
      ev.createdAt ? new Date(ev.createdAt).toLocaleString() : ev.timestamp,
      ev.id,
      ev.email || '',
      ev.name || 'Anonymous Visitor',
      ev.accountType,
      ev.visitorId,
      ev.action.toUpperCase(),
      ev.input || '',
      ev.status || 'logged',
      ev.deviceType || 'web',
      ev.ip || '',
      ev.detail || '',
    ]),
  };
}

export function exportAdminSystemEventsToCsv(events: SystemEventRecord[]): void {
  const { headers, rows } = buildSystemEventsTable(events);
  downloadCsv(headers, rows, `KRA_System_Events_Audit_${buildFileTimestamp()}.csv`);
}

export function exportAdminSystemEventsToExcel(events: SystemEventRecord[]): void {
  const { headers, rows } = buildSystemEventsTable(events);
  downloadWorkbookAsXlsx({
    filename: `KRA_System_Events_Audit_${buildFileTimestamp()}.xlsx`,
    sheetName: 'System Audit Logs',
    headers,
    rows,
  });
}

function buildAdminVisitorsTable(visitors: VisitorRecord[]): {
  headers: string[];
  rows: CellValue[][];
} {
  return {
    headers: [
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
      'First Seen (UTC)',
      'Last Seen (UTC)',
    ],
    rows: visitors.map((v) => [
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
      formatAuditIso(v.firstSeenAt),
      formatAuditIso(v.lastSeenAt),
    ]),
  };
}

export function exportAdminVisitorsToCsv(visitors: VisitorRecord[]): void {
  const { headers, rows } = buildAdminVisitorsTable(visitors);
  downloadCsv(headers, rows, `KRA_All_Customers_${buildFileTimestamp()}.csv`);
}

export function exportAdminVisitorsToExcel(visitors: VisitorRecord[]): void {
  const { headers, rows } = buildAdminVisitorsTable(visitors);
  downloadWorkbookAsXlsx({
    filename: `KRA_All_Customers_${buildFileTimestamp()}.xlsx`,
    sheetName: 'Customers & Visitors',
    headers,
    rows,
  });
}

function buildAdminUserLogsTable(logs: AdminUserActivityLog[]): {
  headers: string[];
  rows: CellValue[][];
} {
  return {
    headers: [
      'Date (UTC)',
      'Local Display Time',
      'Log ID',
      'User Name',
      'Email',
      'Account Type',
      'Tool',
      'Input',
      'Result Status',
      'KRA PIN',
      'Taxpayer Name',
      'PIN Status',
      'Obligations',
      'Details',
    ],
    rows: logs.map((l) => [
      formatAuditIso(l.createdAt) || l.timestamp,
      l.createdAt ? new Date(l.createdAt).toLocaleString() : l.timestamp,
      l.id,
      l.userName || '',
      l.userEmail || '',
      l.isGuest ? 'Guest Paid' : 'Logged In',
      (l.mode || '').toUpperCase(),
      l.input || '',
      l.success ? 'SUCCESS' : 'FAILED',
      l.pin || '',
      l.taxpayerName || '',
      l.status || '',
      (l.obligations || []).join('; '),
      l.resultDetail || l.resultTitle || '',
    ]),
  };
}

export function exportAdminUserLogsToCsv(logs: AdminUserActivityLog[]): void {
  const { headers, rows } = buildAdminUserLogsTable(logs);
  downloadCsv(headers, rows, `KRA_User_Check_Findings_${buildFileTimestamp()}.csv`);
}

export function exportAdminUserLogsToExcel(logs: AdminUserActivityLog[]): void {
  const { headers, rows } = buildAdminUserLogsTable(logs);
  downloadWorkbookAsXlsx({
    filename: `KRA_User_Check_Findings_${buildFileTimestamp()}.xlsx`,
    sheetName: 'Check Findings',
    headers,
    rows,
  });
}

function buildAdminServiceOrdersTable(orders: ServiceOrderRecord[]): {
  headers: string[];
  rows: CellValue[][];
} {
  return {
    headers: [
      'Order ID',
      'Date (UTC)',
      'Local Display Time',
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
    ],
    rows: orders.map((o) => [
      o.id,
      formatAuditIso(o.createdAt),
      new Date(o.createdAt).toLocaleString(),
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
    ]),
  };
}

export function exportAdminServiceOrdersToCsv(orders: ServiceOrderRecord[]): void {
  const { headers, rows } = buildAdminServiceOrdersTable(orders);
  downloadCsv(headers, rows, `KRA_Service_Orders_${buildFileTimestamp()}.csv`);
}

export function exportAdminServiceOrdersToExcel(orders: ServiceOrderRecord[]): void {
  const { headers, rows } = buildAdminServiceOrdersTable(orders);
  downloadWorkbookAsXlsx({
    filename: `KRA_Service_Orders_${buildFileTimestamp()}.xlsx`,
    sheetName: 'Service Orders',
    headers,
    rows,
  });
}

function buildAdminOrdersTable(orders: PaymentTransaction[]): {
  headers: string[];
  rows: CellValue[][];
} {
  return {
    headers: [
      'Reference',
      'Date (UTC)',
      'Verified Date (UTC)',
      'Customer Email',
      'Purchase Type',
      'Checks Granted',
      'Amount (KES)',
      'Status',
      'Paystack Status',
      'Channel',
      'Target Domain / Label',
    ],
    rows: orders.map((o) => [
      o.reference,
      formatAuditIso(o.createdAt),
      formatAuditIso(o.verifiedAt),
      o.email,
      o.purchaseType,
      o.checksCount,
      o.amountKes,
      o.status.toUpperCase(),
      o.paystackStatus || '',
      o.channel || '',
      o.targetDomain || o.apiKeyLabel || o.bulkTierId || '',
    ]),
  };
}

export function exportAdminOrdersToCsv(orders: PaymentTransaction[]): void {
  const { headers, rows } = buildAdminOrdersTable(orders);
  downloadCsv(headers, rows, `KRA_Payment_Orders_${buildFileTimestamp()}.csv`);
}

export function exportAdminOrdersToExcel(orders: PaymentTransaction[]): void {
  const { headers, rows } = buildAdminOrdersTable(orders);
  downloadWorkbookAsXlsx({
    filename: `KRA_Payment_Orders_${buildFileTimestamp()}.xlsx`,
    sheetName: 'Payment Orders',
    headers,
    rows,
  });
}

function buildAdminUsersTable(users: AdminUserSummary[]): {
  headers: string[];
  rows: CellValue[][];
} {
  return {
    headers: [
      'Email',
      'Name',
      'Account Type',
      'Blocked',
      'Blocked Reason',
      'Free Checks Revoked',
      'Revoked Reason',
      'Duplicate Flag',
      'Free Remaining',
      'Admin Awarded',
      'Paid Remaining',
      'Total Checks Used',
      'Last IP',
      'Shared IP Accounts',
      'Created At (UTC)',
      'Last Active (UTC)',
    ],
    rows: users.map((u) => [
      u.email,
      u.name,
      u.isGuest ? 'Guest Pass' : 'Google Account',
      Boolean(u.blocked),
      u.blockedReason || '',
      Boolean(u.freeChecksRevoked),
      u.freeChecksRevokedReason || '',
      Boolean(u.duplicateSuspected),
      u.freeChecksRemaining,
      u.adminAwardedChecks ?? 0,
      u.paidChecksRemaining,
      u.totalChecksUsed,
      u.lastIp || '',
      (u.sharedIpEmails || []).join('; '),
      formatAuditIso(u.createdAt),
      formatAuditIso(u.updatedAt),
    ]),
  };
}

export function exportAdminUsersToCsv(users: AdminUserSummary[]): void {
  const { headers, rows } = buildAdminUsersTable(users);
  downloadCsv(headers, rows, `KRA_User_Accounts_Audit_${buildFileTimestamp()}.csv`);
}

export function exportAdminUsersToExcel(users: AdminUserSummary[]): void {
  const { headers, rows } = buildAdminUsersTable(users);
  downloadWorkbookAsXlsx({
    filename: `KRA_User_Accounts_Audit_${buildFileTimestamp()}.xlsx`,
    sheetName: 'User Accounts',
    headers,
    rows,
  });
}

/* -------------------------------------------------------------------------- */
/* Zero-dependency pure-TypeScript multi-page A4 Landscape PDF generator      */
/* -------------------------------------------------------------------------- */

function toPdfSafeAscii(value: unknown): string {
  return String(value ?? '')
    .replace(/\u2014|\u2013/g, '-')
    .replace(/\u2022|\u00B7/g, '*')
    .replace(/\u2192/g, '->')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\r?\n|\t/g, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[^\x20-\x7E]/g, '?')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfLiteral(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapPdfCellText(text: CellValue, maxCharsPerLine: number, maxLines = 3): string[] {
  const safe = toPdfSafeAscii(text);
  if (!safe) return ['-'];
  const cap = Math.max(4, maxCharsPerLine);
  const words = safe.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (lines.length >= maxLines) break;
    if (!current) {
      if (word.length <= cap) {
        current = word;
      } else {
        // Hard-break long tokens like references, hashes, or emails
        let pos = 0;
        while (pos < word.length && lines.length < maxLines) {
          const chunk = word.slice(pos, pos + cap);
          pos += cap;
          if (pos < word.length) {
            lines.push(chunk);
          } else {
            current = chunk;
          }
        }
      }
    } else if (current.length + 1 + word.length <= cap) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      if (lines.length >= maxLines) {
        current = '';
        break;
      }
      if (word.length <= cap) {
        current = word;
      } else {
        current = word.slice(0, cap);
      }
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  // Indicate truncation cleanly if text exceeded maxLines
  const joinedLen = lines.join(' ').length;
  if (safe.length > joinedLen + 2 && lines.length === maxLines) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] =
      last.length > 3 ? `${last.slice(0, Math.max(1, cap - 3))}...` : '...';
  }

  return lines.length > 0 ? lines : ['-'];
}

function downloadAuditReportAsPdf(params: {
  filename: string;
  title: string;
  subtitle?: string;
  headers: string[];
  rows: CellValue[][];
  columnWeights?: number[];
}): void {
  const { filename, title, subtitle, headers, rows, columnWeights } = params;

  const pageWidth = 841.89;
  const pageHeight = 595.28;
  const marginX = 30;
  const topMargin = 30;
  const bottomMargin = 36;
  const tableWidth = pageWidth - marginX * 2; // 781.89 pt

  const weights =
    columnWeights && columnWeights.length === headers.length
      ? columnWeights
      : headers.map(() => 1);
  const weightSum = weights.reduce((s, w) => s + w, 0) || 1;
  const colWidths = weights.map((w) => (w / weightSum) * tableWidth);

  const fontSizeBody = 7.6;
  const avgCharWidth = 4.25;
  const lineHeight = 9.8;
  const headerHeight = 22;

  const headerLines = headers.map((h, idx) => {
    const maxChars = Math.floor((colWidths[idx] - 8) / avgCharWidth);
    return wrapPdfCellText(h, maxChars, 2);
  });

  const preparedRows = rows.map((row) => {
    const cellLines = headers.map((_, idx) => {
      const maxChars = Math.floor((colWidths[idx] - 8) / avgCharWidth);
      return wrapPdfCellText(row[idx], maxChars, 3);
    });
    const maxLineCount = Math.max(1, ...cellLines.map((l) => l.length));
    const rowHeight = Math.max(18, maxLineCount * lineHeight + 7);
    return { cellLines, rowHeight };
  });

  // Paginate rows across pages
  const pages: Array<typeof preparedRows> = [];
  const firstPageTableTop = pageHeight - topMargin - 54;
  const contPageTableTop = pageHeight - topMargin - 28;
  const minBottomY = bottomMargin + 14;

  let currentPageRows: typeof preparedRows = [];
  let cursorY = firstPageTableTop - headerHeight;

  for (const pRow of preparedRows) {
    if (cursorY - pRow.rowHeight < minBottomY && currentPageRows.length > 0) {
      pages.push(currentPageRows);
      currentPageRows = [];
      cursorY = contPageTableTop - headerHeight;
    }
    currentPageRows.push(pRow);
    cursorY -= pRow.rowHeight;
  }
  if (currentPageRows.length > 0 || pages.length === 0) {
    pages.push(currentPageRows);
  }

  const generatedAt = toPdfSafeAscii(new Date().toLocaleString());
  const safeTitle = toPdfSafeAscii(title);
  const safeSubtitle = toPdfSafeAscii(
    subtitle || `Generated: ${generatedAt} | Total Records: ${rows.length} | Verified by Mwash Cyber PIN Checker`
  );

  const pageStreams: string[] = pages.map((pageRows, pageIndex) => {
    const ops: string[] = [];
    const isFirstPage = pageIndex === 0;
    const tableTopY = isFirstPage ? firstPageTableTop : contPageTableTop;

    // Header band
    if (isFirstPage) {
      // Orange brand bar
      ops.push(`0.965 0.510 0.122 rg ${marginX} ${pageHeight - topMargin - 4} ${tableWidth} 3 re f`);
      // Title
      ops.push(
        `BT /F2 13.5 Tf 0.059 0.090 0.165 rg ${marginX} ${pageHeight - topMargin - 22} Td (${escapePdfLiteral(
          safeTitle
        )}) Tj ET`
      );
      // Subtitle
      ops.push(
        `BT /F1 8.2 Tf 0.392 0.455 0.545 rg ${marginX} ${pageHeight - topMargin - 36} Td (${escapePdfLiteral(
          safeSubtitle
        )}) Tj ET`
      );
    } else {
      ops.push(
        `BT /F2 10 Tf 0.059 0.090 0.165 rg ${marginX} ${pageHeight - topMargin - 14} Td (${escapePdfLiteral(
          `${safeTitle} (continued)`
        )}) Tj ET`
      );
    }

    // Table header background
    ops.push(
      `1.000 0.969 0.929 rg ${marginX} ${tableTopY - headerHeight} ${tableWidth} ${headerHeight} re f`
    );
    ops.push(
      `0.965 0.510 0.122 RG 0.8 w ${marginX} ${tableTopY - headerHeight} m ${marginX + tableWidth} ${
        tableTopY - headerHeight
      } l S`
    );

    // Table header labels
    let colX = marginX;
    for (let c = 0; c < headers.length; c++) {
      const lines = headerLines[c];
      const textStartY = tableTopY - 11;
      for (let li = 0; li < lines.length; li++) {
        ops.push(
          `BT /F2 7.5 Tf 0.059 0.090 0.165 rg ${(colX + 4).toFixed(2)} ${(
            textStartY -
            li * 8.5
          ).toFixed(2)} Td (${escapePdfLiteral(lines[li])}) Tj ET`
        );
      }
      colX += colWidths[c];
    }

    // Table rows
    let rowTopY = tableTopY - headerHeight;
    for (let r = 0; r < pageRows.length; r++) {
      const { cellLines, rowHeight } = pageRows[r];
      const rowBottomY = rowTopY - rowHeight;

      if (r % 2 === 1) {
        ops.push(
          `0.973 0.980 0.988 rg ${marginX} ${rowBottomY.toFixed(2)} ${tableWidth.toFixed(
            2
          )} ${rowHeight.toFixed(2)} re f`
        );
      }

      // Row divider
      ops.push(
        `0.886 0.910 0.941 RG 0.4 w ${marginX} ${rowBottomY.toFixed(2)} m ${(
          marginX + tableWidth
        ).toFixed(2)} ${rowBottomY.toFixed(2)} l S`
      );

      let cellX = marginX;
      for (let c = 0; c < headers.length; c++) {
        const lines = cellLines[c];
        const baseY = rowTopY - 11;
        for (let li = 0; li < lines.length; li++) {
          ops.push(
            `BT /F1 ${fontSizeBody} Tf 0.118 0.161 0.231 rg ${(cellX + 4).toFixed(2)} ${(
              baseY -
              li * lineHeight
            ).toFixed(2)} Td (${escapePdfLiteral(lines[li])}) Tj ET`
          );
        }
        cellX += colWidths[c];
      }

      rowTopY = rowBottomY;
    }

    // Outer table frame
    const totalDrawnHeight = tableTopY - rowTopY;
    ops.push(
      `0.796 0.835 0.882 RG 0.6 w ${marginX} ${rowTopY.toFixed(2)} ${tableWidth.toFixed(
        2
      )} ${totalDrawnHeight.toFixed(2)} re S`
    );

    // Footer
    const footerY = 18;
    ops.push(
      `BT /F1 7.5 Tf 0.471 0.525 0.608 rg ${marginX} ${footerY} Td (${escapePdfLiteral(
        'KRA PIN Checker - Mwash Cyber Audit Report'
      )}) Tj ET`
    );
    const pageBadge = `Page ${pageIndex + 1} of ${pages.length}`;
    ops.push(
      `BT /F2 7.5 Tf 0.471 0.525 0.608 rg ${(pageWidth - marginX - 58).toFixed(
        2
      )} ${footerY} Td (${escapePdfLiteral(pageBadge)}) Tj ET`
    );

    return ops.join('\n');
  });

  // Assemble PDF 1.4 objects
  const objects: string[] = [];
  const pageObjectIds: number[] = [];

  // Object 1: Catalog, Object 2: Pages (placeholder filled below), Object 3: Helvetica, Object 4: Helvetica-Bold
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push(''); // placeholder for Pages object (id 2)
  objects.push(
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n'
  );
  objects.push(
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n'
  );

  let nextObjId = 5;
  for (const streamBody of pageStreams) {
    const contentId = nextObjId++;
    const pageId = nextObjId++;
    pageObjectIds.push(pageId);

    objects.push(
      `${contentId} 0 obj\n<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream\nendobj\n`
    );
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
  }

  objects[1] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds
    .map((id) => `${id} 0 R`)
    .join(' ')}] /Count ${pageObjectIds.length} >>\nendobj\n`;

  const parts: string[] = ['%PDF-1.4\n'];
  const offsets: number[] = [0];
  let byteCursor = parts[0].length;

  for (const objStr of objects) {
    offsets.push(byteCursor);
    parts.push(objStr);
    byteCursor += objStr.length;
  }

  const xrefOffset = byteCursor;
  const xrefLines: string[] = [
    `xref\n0 ${objects.length + 1}\n`,
    '0000000000 65535 f \n',
  ];
  for (let i = 1; i <= objects.length; i++) {
    xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  const pdfText = parts.join('') + xrefLines.join('') + trailer;

  const bytes = new Uint8Array(pdfText.length);
  for (let i = 0; i < pdfText.length; i++) {
    bytes[i] = pdfText.charCodeAt(i) & 0xff;
  }

  const blob = new Blob([bytes.buffer], { type: 'application/pdf' });
  triggerBlobDownload(blob, filename);
}

export function exportBulkToPdf(results: BulkItemResult[], filename?: string): void {
  downloadAuditReportAsPdf({
    filename: filename || `KRA_Bulk_PIN_Export_${buildFileTimestamp()}.pdf`,
    title: 'Bulk KRA PIN & ID Verification Report',
    subtitle: `Generated: ${new Date().toLocaleString()} | Total Records: ${results.length} | Verified by Mwash Cyber PIN Checker`,
    headers: ['Input / ID', 'Type', 'Status', 'KRA PIN', 'Taxpayer Name', 'Obligations / Error', 'Time'],
    columnWeights: [1.1, 0.85, 0.8, 1.15, 1.8, 2.2, 1.2],
    rows: results.map((r) => [
      r.id,
      r.mode === 'pin' ? 'PIN Verify' : `ID (${r.taxpayerType})`,
      r.success ? r.status || 'Active' : 'FAILED',
      r.pin || '-',
      r.name || '-',
      r.success ? (r.obligations || []).join(', ') || 'Verified' : r.error || 'Not found',
      r.timestamp,
    ]),
  });
}

export function exportActivityLogsToPdf(logs: ActivityCheckLog[]): void {
  downloadAuditReportAsPdf({
    filename: `KRA_Activity_Logs_${buildFileTimestamp()}.pdf`,
    title: 'Account Activity & Findings Audit Log',
    subtitle: `Generated: ${new Date().toLocaleString()} | Total Logs: ${logs.length} | Verified by Mwash Cyber PIN Checker`,
    headers: ['Date / Time', 'Tool', 'Input', 'Status', 'KRA PIN', 'Taxpayer Name', 'Details & Obligations'],
    columnWeights: [1.35, 0.95, 1.1, 0.85, 1.1, 1.65, 2.2],
    rows: logs.map((l) => [
      l.createdAt ? new Date(l.createdAt).toLocaleString() : l.timestamp,
      l.mode.toUpperCase(),
      l.input,
      l.success ? l.status || 'Verified' : 'FAILED',
      l.pin || '-',
      l.taxpayerName || l.resultTitle || '-',
      [
        l.obligations?.length ? `Obligations: ${l.obligations.join(', ')}` : '',
        l.resultDetail || '',
      ]
        .filter(Boolean)
        .join(' | ') || '-',
    ]),
  });
}

export function exportAdminSystemEventsToPdf(events: SystemEventRecord[]): void {
  downloadAuditReportAsPdf({
    filename: `KRA_System_Events_Audit_${buildFileTimestamp()}.pdf`,
    title: 'Admin System Events Audit Report',
    subtitle: `Generated: ${new Date().toLocaleString()} | Total Events: ${events.length} | Verified by Mwash Cyber PIN Checker`,
    headers: ['Timestamp', 'Customer / Email', 'Action', 'Input', 'Status', 'Device / IP', 'Detail'],
    columnWeights: [1.3, 1.7, 0.95, 1.05, 0.8, 1.25, 2.0],
    rows: events.map((ev) => [
      ev.createdAt ? new Date(ev.createdAt).toLocaleString() : ev.timestamp,
      ev.email || ev.name || 'Anonymous Visitor',
      ev.action.toUpperCase(),
      ev.input || '-',
      ev.status || 'logged',
      `${ev.deviceType || 'web'} / ${ev.ip || '-'}`,
      ev.detail || '-',
    ]),
  });
}

export function exportAdminVisitorsToPdf(visitors: VisitorRecord[]): void {
  downloadAuditReportAsPdf({
    filename: `KRA_All_Customers_${buildFileTimestamp()}.pdf`,
    title: 'Customers & Visitors Audit Report',
    subtitle: `Generated: ${new Date().toLocaleString()} | Total Customers: ${visitors.length} | Verified by Mwash Cyber PIN Checker`,
    headers: ['Customer', 'Email', 'Type', 'IP / Device', 'Visits / Checks', 'Last Action', 'Last Seen'],
    columnWeights: [1.4, 1.8, 0.9, 1.35, 1.05, 1.2, 1.35],
    rows: visitors.map((v) => [
      v.name || 'Anonymous Visitor',
      v.email || '-',
      v.accountType,
      `${v.ip || '-'} (${v.deviceType || 'web'})`,
      `${v.visitCount}v / ${v.checksCompleted}/${v.checksAttempted}c`,
      v.lastAction || 'visit',
      new Date(v.lastSeenAt).toLocaleString(),
    ]),
  });
}

export function exportAdminUserLogsToPdf(logs: AdminUserActivityLog[]): void {
  downloadAuditReportAsPdf({
    filename: `KRA_User_Check_Findings_${buildFileTimestamp()}.pdf`,
    title: 'Admin User Check Findings Audit Report',
    subtitle: `Generated: ${new Date().toLocaleString()} | Total Findings: ${logs.length} | Verified by Mwash Cyber PIN Checker`,
    headers: ['Timestamp', 'User / Email', 'Tool', 'Input', 'KRA PIN & Taxpayer', 'Status', 'Details'],
    columnWeights: [1.3, 1.7, 0.85, 1.05, 1.75, 0.85, 1.75],
    rows: logs.map((l) => [
      l.createdAt ? new Date(l.createdAt).toLocaleString() : l.timestamp,
      `${l.userName || ''} (${l.userEmail || ''})`,
      (l.mode || '').toUpperCase(),
      l.input || '-',
      [l.pin, l.taxpayerName || l.resultTitle].filter(Boolean).join(' - ') || '-',
      l.success ? l.status || 'SUCCESS' : 'FAILED',
      l.resultDetail || (l.obligations || []).join(', ') || '-',
    ]),
  });
}

export function exportAdminServiceOrdersToPdf(orders: ServiceOrderRecord[]): void {
  downloadAuditReportAsPdf({
    filename: `KRA_Service_Orders_${buildFileTimestamp()}.pdf`,
    title: 'WhatsApp KRA Service Orders Audit Report',
    subtitle: `Generated: ${new Date().toLocaleString()} | Total Orders: ${orders.length} | Verified by Mwash Cyber PIN Checker`,
    headers: ['Time', 'Customer', 'PIN / ID', 'Ordered Services', 'Total (KES)', 'Source', 'Note'],
    columnWeights: [1.25, 1.5, 1.15, 2.2, 0.85, 0.9, 1.4],
    rows: orders.map((o) => [
      new Date(o.createdAt).toLocaleString(),
      `${o.customerName || 'Customer'}${o.customerEmail ? ` (${o.customerEmail})` : ''}`,
      o.pin || o.idNumber || '-',
      (o.services || []).map((s) => `${s.shortLabel || s.title} (${s.priceAmount})`).join(', ') ||
        'General KRA Assistance',
      `KES ${o.totalKes.toLocaleString()}`,
      o.source,
      o.note || '-',
    ]),
  });
}

export function exportAdminOrdersToPdf(orders: PaymentTransaction[]): void {
  downloadAuditReportAsPdf({
    filename: `KRA_Payment_Orders_${buildFileTimestamp()}.pdf`,
    title: 'Paystack Payment Orders Audit Report',
    subtitle: `Generated: ${new Date().toLocaleString()} | Total Payments: ${orders.length} | Verified by Mwash Cyber PIN Checker`,
    headers: ['Reference', 'Customer Email', 'Purchase Type', 'Amount (KES)', 'Status', 'Channel', 'Date'],
    columnWeights: [1.5, 1.85, 1.55, 0.95, 0.85, 0.9, 1.35],
    rows: orders.map((o) => [
      o.reference,
      o.email,
      o.purchaseType === 'site_license'
        ? `Clone License (${o.targetDomain || 'custom'})`
        : o.purchaseType === 'api_key'
        ? `API Key (${o.apiKeyLabel || '1 Yr'})`
        : `${o.checksCount} Check(s)`,
      `KES ${o.amountKes.toLocaleString()}`,
      o.status.toUpperCase(),
      o.channel || '-',
      new Date(o.createdAt).toLocaleString(),
    ]),
  });
}

export function exportAdminUsersToPdf(users: AdminUserSummary[]): void {
  downloadAuditReportAsPdf({
    filename: `KRA_User_Accounts_Audit_${buildFileTimestamp()}.pdf`,
    title: 'User Accounts & Moderation Audit Report',
    subtitle: `Generated: ${new Date().toLocaleString()} | Total Accounts: ${users.length} | Verified by Mwash Cyber PIN Checker`,
    headers: ['Name & Email', 'Type / Status', 'Free Rem.', 'Paid Rem.', 'Used', 'Last IP', 'Last Active'],
    columnWeights: [2.2, 1.6, 0.75, 0.75, 0.65, 1.25, 1.35],
    rows: users.map((u) => [
      `${u.name} (${u.email})`,
      [
        u.isGuest ? 'Guest' : 'Google',
        u.blocked ? `BLOCKED: ${u.blockedReason || ''}` : 'Active',
        u.freeChecksRevoked ? 'Free Revoked' : '',
      ]
        .filter(Boolean)
        .join(' | '),
      u.freeChecksRemaining,
      u.paidChecksRemaining,
      u.totalChecksUsed,
      u.lastIp || '-',
      new Date(u.updatedAt).toLocaleString(),
    ]),
  });
}

