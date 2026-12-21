import { describe, expect, it } from "vitest";
import {
  SHEET_HEADERS,
  buildOrderSheetRow,
  parseRowNumberFromRange,
  syncOrderRowToGoogleSheets,
  type GoogleSheetsConfig,
  type SheetSyncableOrder,
  type SheetsApiTransport,
} from "@/lib/google-sheets";

const sampleOrder: SheetSyncableOrder = {
  id: "ord_1",
  orderNumber: "GB-20261221-5555",
  createdAt: new Date("2026-12-21T06:00:00.000Z"),
  customerName: "Ananya Sharma",
  customerPhone: "+91 98450 11223",
  customerEmail: "ananya@greenbellsfarm.com",
  deliveryAddress: "Flat 902, Sahakar Nagar",
  deliveryCity: "Bengaluru",
  deliveryPincode: "560092",
  deliveryNotes: "Leave crate at gate",
  subtotalInr: 599,
  deliveryFeeInr: 0,
  taxInr: 0,
  totalInr: 599,
  status: "ORDER_PLACED",
  statusUpdatedAt: new Date("2026-12-21T06:00:00.000Z"),
  sheetsRowNumber: null,
  items: [
    {
      productNameSnapshot: "Daily Harvest Box",
      farmNameSnapshot: "Nelamangala Bio-Cluster",
      unitSnapshot: "5.5 kg Crate",
      quantity: 1,
      unitPriceInr: 599,
      lineTotalInr: 599,
    },
  ],
};

const configuredCreds: GoogleSheetsConfig = {
  spreadsheetId: "sheet-123",
  sheetName: "Orders",
  clientEmail: "sync@greenbells.iam.gserviceaccount.com",
  privateKey: "dummy-key",
};

describe("Google Sheets sync & duplicate prevention", () => {
  it("serializes all required invoice & order columns in exact header order", () => {
    const row = buildOrderSheetRow(sampleOrder, new Date("2026-12-21T06:05:00.000Z"));
    expect(row).toHaveLength(SHEET_HEADERS.length);
    expect(row[0]).toBe("GB-20261221-5555");
    expect(row[2]).toBe("Ananya Sharma");
    expect(row[5]).toContain("560092");
    expect(row[7]).toContain("Daily Harvest Box");
    expect(row[11]).toBe(599);
    expect(row[12]).toBe("ORDER_PLACED");
    expect(row[14]).toBe("Nelamangala Bio-Cluster");
  });

  it("returns NOT_CONFIGURED cleanly without throwing when credentials are missing", async () => {
    const res = await syncOrderRowToGoogleSheets({
      order: sampleOrder,
      config: { spreadsheetId: "", sheetName: "Orders", clientEmail: "", privateKey: "" },
    });
    expect(res.status).toBe("NOT_CONFIGURED");
    expect(res.error).toContain("not configured");
  });

  it("appends a new row when orderNumber is absent and updates existing row without duplicating on status update", async () => {
    const sheetRows: (string | number)[][] = [];
    let appendCount = 0;
    let updateCount = 0;

    const mockTransport: SheetsApiTransport = {
      async getAccessToken() {
        return "mock-token";
      },
      async getValues(_cfg, _token, range) {
        if (range.endsWith("!A:A")) {
          return sheetRows.map((r) => [String(r[0])]);
        }
        return [];
      },
      async updateRow(_cfg, _token, range, values) {
        updateCount += 1;
        const match = range.match(/![A-Z]+(\d+):/);
        const rowNum = match ? Number(match[1]) : 1;
        sheetRows[rowNum - 1] = values[0];
      },
      async appendRow(_cfg, _token, _range, values) {
        appendCount += 1;
        sheetRows.push(values[0]);
        return `Orders!A${sheetRows.length}:P${sheetRows.length}`;
      },
    };

    // 1. First sync creates header (row 1) + appends order (row 2)
    const first = await syncOrderRowToGoogleSheets({
      order: sampleOrder,
      config: configuredCreds,
      transport: mockTransport,
    });
    expect(first.status).toBe("SYNCED");
    expect(first.rowNumber).toBe(2);
    expect(appendCount).toBe(1);
    expect(sheetRows).toHaveLength(2);

    // 2. Subsequent status update finds matching Order Number at row 2 and updates instead of appending
    const second = await syncOrderRowToGoogleSheets({
      order: { ...sampleOrder, status: "HARVESTED_PACKED", sheetsRowNumber: 2 },
      config: configuredCreds,
      transport: mockTransport,
    });
    expect(second.status).toBe("SYNCED");
    expect(second.rowNumber).toBe(2);
    expect(appendCount).toBe(1); // No duplicate row appended!
    expect(updateCount).toBe(2); // Header write once + row 2 update
    expect(sheetRows).toHaveLength(2);
    expect(sheetRows[1][12]).toBe("HARVESTED_PACKED");
  });

  it("handles Sheets API failure gracefully with FAILED status and actionable error", async () => {
    const failingTransport: SheetsApiTransport = {
      async getAccessToken() {
        throw new Error("403 Permission denied on spreadsheet");
      },
      async getValues() {
        return [];
      },
      async updateRow() {},
      async appendRow() {
        return null;
      },
    };

    const res = await syncOrderRowToGoogleSheets({
      order: sampleOrder,
      config: configuredCreds,
      transport: failingTransport,
    });

    expect(res.status).toBe("FAILED");
    expect(res.error).toContain("403 Permission denied");
    expect(parseRowNumberFromRange("Orders!A14:P14")).toBe(14);
  });
});
