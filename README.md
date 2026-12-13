# InvoiceFlow

Invoice management application with React, Express, PostgreSQL/Prisma and an authenticated MCP Streamable HTTP endpoint. **No AI API is embedded.**

## Local setup

1. Create a PostgreSQL database named `invoiceflow`.
2. Copy `backend/.env.example` to `backend/.env` and set strong, distinct JWT and MCP secrets (32+ characters). Copy `frontend/.env.example` to `frontend/.env`.
3. Run `npm run install:all`, `npm --prefix backend run db:generate`, and `npm --prefix backend run db:migrate`.
4. In separate terminals run `npm run dev:api` and `npm run dev:web`.
5. Visit http://localhost:5173, register, create a customer and invoice, and generate your MCP token under Claude MCP.

## API

`POST /api/auth/register`, `POST /api/auth/login`; authenticated bearer JWT: `GET /api/me`, `PUT /api/settings`, `POST /api/mcp-token`, `GET|POST /api/customers`, `GET|PUT|DELETE /api/customers/:id`, `GET|POST /api/invoices`, `GET|PUT|DELETE /api/invoices/:ref`, `POST /api/invoices/:ref/paid`, `GET /api/invoices/:ref/pdf`, `GET /api/summary`.

`POST /mcp` is a stateless MCP Streamable HTTP endpoint with a **separate MCP bearer token** issued by `/api/mcp-token`. Never send the normal application JWT to `/mcp`. The MCP endpoint exposes 13 tools: create/get/list/update/delete customers, create/get/list/update/delete invoices, mark_invoice_as_paid, get_invoice_summary, generate_invoice_pdf. All operations execute under the token's user ID. Invoice PDF MCP results contain base64 binary content; direct downloads are also available in the dashboard.

Important: The endpoint uses static per-user bearer tokens, **not OAuth 2.0**. Claude clients that accept custom Authorization headers can connect. Claude's hosted custom connector UI may require OAuth and cannot be guaranteed to connect without a compatible auth gateway. For an MCP client accepting bearer headers, configure URL `https://YOUR-API-HOST/mcp` and `Authorization: Bearer YOUR_MCP_TOKEN`. An example Claude Desktop client may need an HTTP bridge (such as mcp-remote) configured to forward the token. Verify a live tool invocation, not just a transport handshake.

## Deploy

- Provision an external persistent PostgreSQL database and set `DATABASE_URL` on Render.
- Deploy backend with the supplied `render.yaml`. Set `FRONTEND_ORIGIN` to the deployed Vercel origin and `PUBLIC_API_URL` to its HTTPS backend origin.
- Import `frontend/` as a Vercel Vite project. Set `VITE_API_URL` to the backend HTTPS origin.
- Generate secrets independently; **never commit `.env` files or credentials**.
- After deployment check `/health/db`, register, create an invoice, edit it, download a PDF, and test MCP creation and retrieval with a client supporting bearer headers.

## Pricing concept

FREE: 20 lifetime invoices, basic customers. STARTER: proposed ₹299/month. PROFESSIONAL: proposed ₹599/month. Only FREE invoice limit is enforced in this version; upgrades, recurring subscriptions and billing are **not enabled**, so these paid tiers are descriptive rather than purchasable. Costs and growth projections must be estimated using actual hosting quotes before a commercial launch.

## Test

`npm test` runs unit tests for totals and input/date validation. Complete live database/MCP/Claude integration testing requires PostgreSQL, a deployed endpoint, and a Claude client. Do not treat unit tests as end-to-end verification.
