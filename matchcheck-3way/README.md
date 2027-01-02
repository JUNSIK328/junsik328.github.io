# 3-Way Match Checker

A free, browser-only 3-way match exception checker for bookkeepers and 1–3 person AP teams.
Drop in three CSVs — purchase orders, receiving (GRN) and vendor invoices — and get an exception list with the exact dollars at risk.

**Live page:** https://junsik328.github.io/matchcheck-3way/

## What it does

- **100% local.** All matching runs inside the browser tab. The page is served with `Content-Security-Policy: connect-src 'none'` and contains no `fetch`/XHR calls, so your CSV files never leave your computer. It keeps working offline after the page loads.
- **9 exception checks:** revised duplicate invoices, 15-digit reference collisions, unit price variance (configurable % / $ tolerance), quantity over-billed vs receipt, partial delivery billed as full, missing or invalid PO reference, freight above the PO allowance, no receipt on file, and lines that are not on the PO.
- **Exports:** exception report CSV plus PO / GRN / invoice CSV templates.
- **Works with** CSV exports from QuickBooks Online, Xero and most ERPs.

## Status

- The checker is free and stays free.
- Paid plans (Chrome extension invoice capture, Google Sheets automation) are planned and **not live yet**. Billing is not live; no card is collected anywhere on the page.
- Founding **$49/month beta** waitlist (Growth features, regular $99):
  https://docs.google.com/forms/d/e/1FAIpQLSecg-vgDeo_jtZqJxo-mWwPs6tmv_CIL0Gy6x5MG-Ukloo2-A/viewform
  The waitlist is a separate Google Form opened in a new tab, so the checker page itself makes zero network requests.

## Build

Single static file: `index.html`. No build step, no dependencies, no analytics, no cookies.
