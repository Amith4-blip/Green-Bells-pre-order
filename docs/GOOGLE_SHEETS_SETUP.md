# Google Sheets Integration Setup Guide

Green Bells syncs new orders and subsequent order status updates to a Google Sheet **server-side** via the Google Sheets API v4 (`src/lib/google-sheets.ts`). Credentials are never exposed to the browser or committed to source control.

## 1. Google Cloud & Sheet Setup

1. Create or open a project in [Google Cloud Console](https://console.cloud.google.com/).
2. Enable **Google Sheets API** (`APIs & Services -> Library -> Google Sheets API`).
3. Create a **Service Account** (`APIs & Services -> Credentials -> Create Credentials -> Service Account`), e.g. `green-bells-sheets-sync`.
4. Open the Service Account -> **Keys** -> **Add Key -> Create new key -> JSON**.
5. Copy `client_email` and `private_key` from the downloaded JSON file.
6. Create a Google Sheet (with a tab named `Orders`, or set `GOOGLE_SHEETS_SHEET_NAME`) and click **Share**, adding the `client_email` with **Editor** permission.
7. Copy the Spreadsheet ID from the URL:
   `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`

## 2. Environment Variables (`.env`)

```env
GOOGLE_SHEETS_SPREADSHEET_ID="your-spreadsheet-id"
GOOGLE_SHEETS_SHEET_NAME="Orders"
GOOGLE_SHEETS_CLIENT_EMAIL="green-bells-sheets-sync@your-project.iam.gserviceaccount.com"
GOOGLE_SHEETS_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

## 3. Sheet Column Headers (`A1:P1`)

| Col | Header | Notes |
| --- | --- | --- |
| A | `Order Number` | Stable unique identifier (`GB-YYYYMMDD-XXXX`) used to match & update rows without duplicates |
| B | `Created At` | ISO timestamp |
| C | `Customer Name` | Recipient name |
| D | `Customer Phone` | Contact phone |
| E | `Customer Email` | Contact email |
| F | `Delivery Address` | Street, city, pincode |
| G | `Delivery Notes` | Customer instructions |
| H | `Ordered Products (Qty x Price)` | Pipe-delimited item snapshots |
| I | `Subtotal (INR)` | Line-items subtotal |
| J | `Delivery Fee (INR)` | `0` (`>= ₹499`) or `39` |
| K | `Tax (INR)` | GST total (`5%` on Artisanal Pantry) |
| L | `Total (INR)` | Grand total |
| M | `Current Status` | Current fulfillment status |
| N | `Status Updated At` | Timestamp of latest status update |
| O | `Farmer / Fulfillment Details` | Distinct farm names fulfilling the order |
| P | `Last Synced At` | Timestamp of last successful row write |

## 4. Resilience & Duplicate Prevention

- Order checkout and status updates **never fail** if Google Sheets is unconfigured or temporarily unreachable.
- Each order records `sheetsSyncStatus` (`PENDING | SYNCED | FAILED | NOT_CONFIGURED`), `sheetsRowNumber`, `lastSyncedAt`, and `sheetsLastError`.
- Every sync scans Column A (`Order Number`) and updates the matching row in place (`PUT .../values/Orders!A{row}:P{row}`), appending only when no matching row exists.
- Admins can inspect errors, initialize headers, and retry failed syncs from `/admin` -> **Google Sheets Sync**.
