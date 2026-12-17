# ClickField — QR Inventory & Asset Management System

A full-stack system combining:
- **Manufacturing inventory**: raw materials → production stages (circular sawing → cold forging → annealing → CNC machining → surface treatment) → finished goods → dispatch, all tracked via QR codes with full transaction history.
- **Asset register**: tag any physical asset (furniture, electronics, IT equipment, tools, etc.) with a permanent Universal ID + QR label, track status/condition/assignment.
- **Unified scan workflow**: scan any manufacturing item's QR, enter the operator PIN, then Inward / Outward / Transfer / Production Consumption — stock updates immediately.

## Stack
- **Backend**: Node.js + Express + SQLite (`better-sqlite3`) — `server/`
- **Frontend**: React + Vite — `client/`

## First-time setup

Open two terminals.

**Terminal 1 — backend:**
```powershell
cd server
npm install
node index.js
```
Runs on http://localhost:4000 and creates `server/inventory.db` (SQLite file) on first run.

**Terminal 2 — frontend:**
```powershell
cd client
npm install
npm run dev
```
Runs on http://localhost:5173 (proxies `/api` to the backend).

## Notes
- Default scan PIN: `1234` (stored in the `app_settings` table in `inventory.db`; change it via the `/api/auth/change-pin` endpoint).
- `server/inventory.db` holds all your data — back it up before resetting the schema.
- `node_modules` folders are not included in this copy — run `npm install` in both `server/` and `client/` before first use.
