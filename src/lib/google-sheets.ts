import crypto from "node:crypto";
import { prisma } from "./prisma";

export const SHEET_HEADERS = [
  "Order Number",
  "Created At",
  "Customer Name",
  "Customer Phone",
  "Customer Email",
  "Delivery Address",
  "Delivery Notes",
  "Ordered Products (Qty x Price)",
  "Subtotal (INR)",
  "Delivery Fee (INR)",
  "Tax (INR)",
  "Total (INR)",
  "Current Status",
  "Status Updated At",
  "Farmer / Fulfillment Details",
  "Last Synced At",
] as const;

export interface SheetSyncableOrder {
  id: string;
  orderNumber: string;
  createdAt: Date | string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  deliveryAddress: string;
  deliveryCity: string;
  deliveryPincode: string;
  deliveryNotes: string;
  subtotalInr: number;
  deliveryFeeInr: number;
  taxInr: number;
  totalInr: number;
  status: string;
  statusUpdatedAt: Date | string;
  sheetsRowNumber: number | null;
  items: {
    productNameSnapshot: string;
    farmNameSnapshot: string;
    unitSnapshot: string;
    quantity: number;
    unitPriceInr: number;
    lineTotalInr: number;
  }[];
}

export interface GoogleSheetsConfig {
  spreadsheetId: string;
  sheetName: string;
  clientEmail: string;
  privateKey: string;
}

export interface GoogleSheetsPublicStatus {
  configured: boolean;
  spreadsheetIdMasked: string | null;
  sheetName: string;
  clientEmailMasked: string | null;
  missingEnvVars: string[];
  headers: readonly string[];
}

export interface SheetsApiTransport {
  getAccessToken: (config: GoogleSheetsConfig) => Promise<string>;
  getValues: (
    config: GoogleSheetsConfig,
    token: string,
    range: string
  ) => Promise<string[][]>;
  updateRow: (
    config: GoogleSheetsConfig,
    token: string,
    range: string,
    values: (string | number)[][]
  ) => Promise<void>;
  appendRow: (
    config: GoogleSheetsConfig,
    token: string,
    range: string,
    values: (string | number)[][]
  ) => Promise<string | null>;
}

export function readGoogleSheetsConfig(): GoogleSheetsConfig {
  const spreadsheetId = (process.env.GOOGLE_SHEETS_SPREADSHEET_ID ?? "").trim();
  const sheetName = (process.env.GOOGLE_SHEETS_SHEET_NAME ?? "Orders").trim() || "Orders";
  const clientEmail = (process.env.GOOGLE_SHEETS_CLIENT_EMAIL ?? "").trim();
  const privateKey = (process.env.GOOGLE_SHEETS_PRIVATE_KEY ?? "")
    .replace(/\\n/g, "\n")
    .trim();

  return { spreadsheetId, sheetName, clientEmail, privateKey };
}

function maskValue(value: string): string {
  if (value.length <= 8) return "****";
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

export function getGoogleSheetsConfigStatus(): GoogleSheetsPublicStatus {
  const cfg = readGoogleSheetsConfig();
  const missingEnvVars: string[] = [];
  if (!cfg.spreadsheetId) missingEnvVars.push("GOOGLE_SHEETS_SPREADSHEET_ID");
  if (!cfg.clientEmail) missingEnvVars.push("GOOGLE_SHEETS_CLIENT_EMAIL");
  if (!cfg.privateKey) missingEnvVars.push("GOOGLE_SHEETS_PRIVATE_KEY");

  return {
    configured: missingEnvVars.length === 0,
    spreadsheetIdMasked: cfg.spreadsheetId ? maskValue(cfg.spreadsheetId) : null,
    sheetName: cfg.sheetName,
    clientEmailMasked: cfg.clientEmail ? maskValue(cfg.clientEmail) : null,
    missingEnvVars,
    headers: SHEET_HEADERS,
  };
}

function toIso(value: Date | string): string {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toISOString();
}

export function buildOrderSheetRow(
  order: SheetSyncableOrder,
  syncedAt = new Date()
): (string | number)[] {
  const addressFull = [order.deliveryAddress, order.deliveryCity, order.deliveryPincode]
    .filter(Boolean)
    .join(", ");

  const itemsSummary = order.items
    .map(
      (i) =>
        `${i.productNameSnapshot} (${i.unitSnapshot}) x ${i.quantity} @ ₹${i.unitPriceInr} = ₹${i.lineTotalInr}`
    )
    .join(" | ");

  const uniqueFarms = Array.from(
    new Set(order.items.map((i) => i.farmNameSnapshot).filter(Boolean))
  ).join(", ");

  return [
    order.orderNumber,
    toIso(order.createdAt),
    order.customerName,
    order.customerPhone,
    order.customerEmail,
    addressFull,
    order.deliveryNotes || "-",
    itemsSummary,
    order.subtotalInr,
    order.deliveryFeeInr,
    order.taxInr,
    order.totalInr,
    order.status,
    toIso(order.statusUpdatedAt),
    uniqueFarms || "Green Bells Direct Hub",
    syncedAt.toISOString(),
  ];
}

function base64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function createServiceAccountJwt(config: GoogleSheetsConfig): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64Url(
    JSON.stringify({
      iss: config.clientEmail,
      scope: "https://www.googleapis.com/auth/spreadsheets",
      aud: "https://oauth2.googleapis.com/token",
      exp: nowSec + 3600,
      iat: nowSec,
    })
  );

  const signingInput = `${header}.${claim}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signingInput);
  const signature = base64Url(signer.sign(config.privateKey));
  return `${signingInput}.${signature}`;
}

export const defaultGoogleSheetsTransport: SheetsApiTransport = {
  async getAccessToken(config) {
    const assertion = createServiceAccountJwt(config);
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Google OAuth token error (${res.status}): ${text}`);
    }

    const json = (await res.json()) as { access_token?: string };
    if (!json.access_token) {
      throw new Error("Google OAuth response did not include access_token");
    }
    return json.access_token;
  },

  async getValues(config, token, range) {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      config.spreadsheetId
    )}/values/${encodeURIComponent(range)}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Google Sheets read error (${res.status}): ${text}`);
    }
    const json = (await res.json()) as { values?: string[][] };
    return json.values ?? [];
  },

  async updateRow(config, token, range, values) {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      config.spreadsheetId
    )}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`;
    const res = await fetch(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ values }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Google Sheets update error (${res.status}): ${text}`);
    }
  },

  async appendRow(config, token, range, values) {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      config.spreadsheetId
    )}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ values }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Google Sheets append error (${res.status}): ${text}`);
    }
    const json = (await res.json()) as {
      updates?: { updatedRange?: string };
    };
    return json.updates?.updatedRange ?? null;
  },
};

export function parseRowNumberFromRange(updatedRange: string | null): number | null {
  if (!updatedRange) return null;
  const match = updatedRange.match(/![A-Z]+(\d+)(?::[A-Z]+\d+)?$/);
  return match ? Number(match[1]) : null;
}

export interface SyncOrderResult {
  status: "SYNCED" | "FAILED" | "NOT_CONFIGURED";
  rowNumber: number | null;
  syncedAt: Date | null;
  error: string | null;
}

export async function syncOrderRowToGoogleSheets(params: {
  order: SheetSyncableOrder;
  config?: GoogleSheetsConfig;
  transport?: SheetsApiTransport;
}): Promise<SyncOrderResult> {
  const config = params.config ?? readGoogleSheetsConfig();
  const transport = params.transport ?? defaultGoogleSheetsTransport;

  if (!config.spreadsheetId || !config.clientEmail || !config.privateKey) {
    return {
      status: "NOT_CONFIGURED",
      rowNumber: params.order.sheetsRowNumber,
      syncedAt: null,
      error:
        "Google Sheets credentials are not configured (set GOOGLE_SHEETS_SPREADSHEET_ID, GOOGLE_SHEETS_CLIENT_EMAIL, GOOGLE_SHEETS_PRIVATE_KEY).",
    };
  }

  try {
    const token = await transport.getAccessToken(config);
    const sheet = config.sheetName;

    // Read column A to ensure header row exists and check for matching Order Number
    const colA = await transport.getValues(config, token, `${sheet}!A:A`);
    if (colA.length === 0 || colA[0]?.[0] !== SHEET_HEADERS[0]) {
      await transport.updateRow(config, token, `${sheet}!A1:P1`, [[...SHEET_HEADERS]]);
    }

    let existingRow: number | null = null;
    for (let idx = 1; idx < colA.length; idx++) {
      if (colA[idx]?.[0] === params.order.orderNumber) {
        existingRow = idx + 1;
        break;
      }
    }

    if (!existingRow && params.order.sheetsRowNumber && params.order.sheetsRowNumber > 1) {
      // Verify stored row still belongs to this orderNumber before overwriting
      const checkRow = await transport.getValues(
        config,
        token,
        `${sheet}!A${params.order.sheetsRowNumber}:A${params.order.sheetsRowNumber}`
      );
      if (checkRow[0]?.[0] === params.order.orderNumber) {
        existingRow = params.order.sheetsRowNumber;
      }
    }

    const syncedAt = new Date();
    const rowValues = buildOrderSheetRow(params.order, syncedAt);

    if (existingRow) {
      await transport.updateRow(config, token, `${sheet}!A${existingRow}:P${existingRow}`, [
        rowValues,
      ]);
      return {
        status: "SYNCED",
        rowNumber: existingRow,
        syncedAt,
        error: null,
      };
    }

    const updatedRange = await transport.appendRow(config, token, `${sheet}!A:P`, [
      rowValues,
    ]);
    const appendedRow = parseRowNumberFromRange(updatedRange);

    return {
      status: "SYNCED",
      rowNumber: appendedRow,
      syncedAt,
      error: null,
    };
  } catch (err) {
    return {
      status: "FAILED",
      rowNumber: params.order.sheetsRowNumber,
      syncedAt: null,
      error: err instanceof Error ? err.message : "Unknown Google Sheets sync failure",
    };
  }
}

export async function ensureSheetHeaders(): Promise<{ ok: boolean; error?: string }> {
  const config = readGoogleSheetsConfig();
  if (!config.spreadsheetId || !config.clientEmail || !config.privateKey) {
    return { ok: false, error: "Google Sheets environment variables are not configured." };
  }
  try {
    const token = await defaultGoogleSheetsTransport.getAccessToken(config);
    await defaultGoogleSheetsTransport.updateRow(
      config,
      token,
      `${config.sheetName}!A1:P1`,
      [[...SHEET_HEADERS]]
    );
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to write sheet headers",
    };
  }
}

export async function syncOrderByIdNonBlocking(orderId: string): Promise<SyncOrderResult> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });

  if (!order) {
    return {
      status: "FAILED",
      rowNumber: null,
      syncedAt: null,
      error: `Order ${orderId} not found for Sheets sync`,
    };
  }

  const result = await syncOrderRowToGoogleSheets({ order });

  await prisma.order.update({
    where: { id: order.id },
    data: {
      sheetsSyncStatus: result.status,
      sheetsRowNumber: result.rowNumber,
      lastSyncedAt: result.syncedAt ?? order.lastSyncedAt,
      sheetsLastError: result.error,
      sheetsRetryCount: result.status === "FAILED" ? { increment: 1 } : order.sheetsRetryCount,
    },
  });

  return result;
}
