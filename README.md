# Glassware — Single Pane of Glass

A multi-tenant SaaS console that adapts its interface to whatever apps you
connect. Manage Salesforce leads, spin up VMware VMs, run Veeam backup jobs,
send Xero invoices, and work Zendesk tickets — all from one UI.

## SaaS model (Phase 1)

- **Self-service signup** — creating an account creates an organization
  (tenant); teammates join via invite codes.
- **Roles** — `admin` (manage connections & invites), `operator` (work
  records, run actions), `viewer` (read-only). Enforced server-side and
  reflected in the UI.
- **Connections** — each tenant connects apps from the catalog on the
  Connections page; every connection gets its own isolated data. Phase 1
  connections are demo instances seeded with sample data; Phase 2 swaps in
  real credential/OAuth setup behind the same `Connector` contract.
- **Persistence** — SQLite (`server/data/glassware.db`) with every record
  scoped to a tenant's connection; the data layer is plain SQL, designed to
  port to Postgres unchanged.
- **Auth** — email/password (scrypt) with HMAC-signed httpOnly session
  cookies, isolated in `server/src/auth.ts` so a hosted provider
  (Clerk/Auth0) can replace it without touching the rest.

## How it auto-adapts

The frontend contains **zero app-specific code**. Every screen — navigation,
tables, create/edit forms, action buttons, dashboard stats — is generated at
runtime from a **connector manifest**: a declarative description of an app's
resources, fields, and actions.

```
┌──────────────┐   manifests    ┌───────────────┐   Connector    ┌─────────────┐
│  React SPA   │ ◄───────────── │  API server   │ ◄────────────► │  Connectors │
│ schema-driven│   generic CRUD │ generic routes│    contract    │ (mock today,│
│  UI engine   │   + actions    │  + registry   │                │  real later)│
└──────────────┘                └───────────────┘                └─────────────┘
```

A connector is two things:

1. **Manifest** (`ConnectorManifest`) — resources, fields (type, required,
   badge colors, table visibility), record actions (with optional parameter
   forms and state-based visibility), and dashboard stats.
2. **Data provider** (`Connector` interface) — `list / get / create / update /
   remove / invokeAction`. The bundled connectors use an in-memory
   `MockConnector` with seeded data and simulated async behavior (VM
   provisioning, backup job runs). A real integration implements the same
   interface against the vendor's API; nothing else changes.

Adding a sixth app = one new file in `server/src/connectors/` + one
`registerConnector()` call. No UI work.

## Included connectors (mock)

| Connector | Resources | Example actions |
| --- | --- | --- |
| Salesforce | Leads, Contacts, Opportunities | Convert lead (creates contact), Close won/lost |
| VMware vSphere | VMs, Hosts, Datastores | Power on/off, Restart, Snapshot, Maintenance mode |
| Veeam Backup | Jobs, Repositories, Restore points | Run now, Enable/disable, Restore |
| Xero | Invoices, Contacts, Bills | Approve & send, Mark paid, Void, Pay bill |
| Zendesk | Tickets, End users | Assign, Solve, Close, Reopen |

Plus cross-cutting features: a global search across every connected app, a
unified dashboard with per-connector stats, and a live activity feed of every
action taken through the pane of glass.

## Running it

```bash
npm install
npm run dev        # server on :4000, web on :5173 (proxied)
```

Open http://localhost:5173.

Production build:

```bash
npm run build
npm start          # serves API + built SPA on :4000
```

## Deploying a demo

The production build is a single Node process (API + static SPA on one
port), so any Node or Docker host works. State is in-memory and reseeds on
restart — ideal for demos.

- **Render (free):** push this repo to GitHub, then on render.com choose
  *New → Blueprint* and point it at the repo; `render.yaml` does the rest.
  You get a public `https://glassware-xxxx.onrender.com` URL that works on
  any phone.
- **Standalone single file (zero infrastructure):** `npm run build:standalone`
  produces `web/dist-standalone/index.html` — the whole app, including the
  in-browser mock backend, in one HTML file. Open it directly on any phone
  or laptop (works offline from file://). Demo state lives in the tab and
  resets on reload.
- **Docker:** `docker build -t glassware . && docker run -p 4000:4000 glassware`
- **Bare Node:** `npm install && npm run build && npm start` (set `PORT` to
  override 4000).

The UI is responsive — on phones the sidebar collapses behind a ☰ menu.

## Layout

```
server/
  src/core/        types.ts (connector contract), mockConnector.ts,
                   registry.ts, activity.ts
  src/connectors/  salesforce.ts, vmware.ts, veeam.ts, xero.ts, zendesk.ts
  src/routes.ts    generic REST API (no app-specific endpoints)
web/
  src/components/  SchemaForm, FieldValue, Modal — the generated UI primitives
  src/pages/       Dashboard, ResourcePage (works for any resource)
```

## Roadmap to real integrations

- Replace `MockConnector` with API-backed providers (Salesforce REST,
  vSphere Automation API, Veeam REST, Xero API, Zendesk API) behind the same
  `Connector` interface, with per-connector credential storage.
- OAuth/token management UI for connecting accounts.
- Multi-user auth, roles, and audit log persistence.
- Webhooks/streaming for live updates instead of polling.
