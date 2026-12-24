# VIXARA 2.0 — Indian Wear

A complete source-code upgrade of the supplied React/Vite + Express/SQLite project. The customer-facing dashboard uses a dark, warm-gold showroom with six navigation actions; the collection is an ivory editorial magazine-style grid. All fourteen supplied product photographs are retained. The references guide the mood and hierarchy, not the logos, artwork or exact proprietary layouts.

## Run locally (Windows / VS Code)

Use Node.js 22 LTS or newer (tested with Node 24). Open this extracted folder in VS Code and run:

```powershell
npm install
Copy-Item .env.example .env
```

Open `.env`. Set a unique JWT_SECRET of at least 32 characters and an ADMIN_PASSWORD of at least 12 characters. You can generate a random secret with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Use the generated output as the JWT_SECRET, not the placeholder. Set ADMIN_USERNAME (default admin) to your preferred username. Do not share the .env file or add it to Git.

In terminal 1:

```powershell
npm start
```

In terminal 2:

```powershell
npm run dev
```

Open http://localhost:5173. Admin: http://localhost:5173/admin. Sign in using the credentials you configured for the first startup. The backend runs on port 3000, with a local frontend proxy. On the very first startup, SQLite automatically creates its tables and seeds the real catalog. Later runs retain edits instead of recreating items.

Frontend-only preview: run `npm run dev` without the backend. Your supplied catalog and local wishlist remain browsable, but API requests will clearly fail until the backend is connected.

## Production build

```powershell
npm run build
npm run preview
```

The site is built into `dist/`. Existing Vercel configuration retains SPA routes. For deployment:

- Deploy the frontend to Vercel (Vite preset). Set `VITE_API_URL` to the actual HTTPS backend origin; rebuild after changing it.
- Deploy the backend on your Node hosting provider. Set JWT_SECRET, ADMIN_USERNAME, ADMIN_PASSWORD and CORS_ORIGIN in its private environment configuration. CORS_ORIGIN can be your deployed frontend origin. Use persistent disk with DB_PATH for SQLite, not an ephemeral filesystem.
- If using the included separate `backend/package.json`, its start script is `node server.js`; configure env variables in the host dashboard.
- Existing databases are migrated without deleting existing products or changing admin passwords. If an old database contains mock products, review/migrate those rows via admin after backing up the DB. The storefront includes compatibility handling for the old mock API, but the new clean seed and new API are recommended.
- For internet release, perform security review (rate-limit all public endpoints, configure HTTPS, restrict CORS, back up SQLite, review privacy and retention, add customer authentication/payment if needed).

## Features and routes

| Route | Features |
| --- | --- |
| / | Showroom dashboard, featured-piece carousel, editorial collection, real catalog, search and filters |
| /collection | Full shared collection, product details, wishlist, filtering and sorting |
| /admin | Authenticated catalog management, upcoming/restocking pipeline, customer leads, feedback and launch-price preview |

- Search name, category, color or SKU.
- Filter by category, availability, size and color; sort by featured, ascending/descending price or name.
- Persistent wishlist (stored in this browser, not a cloud user account).
- Product image/zoom gallery, size and contact form, price quote, manual photo-overlay styling studio, product feedback.
- Private access contact form records interest via backend; notifications themselves are not automatically sent.
- Server-backed quote pricing uses the catalog product price, a maximum 20% discount rule and a unique 24-hour quote reference. It is rule-based, not an LLM; quotes are not transferable checkout discount codes.
- The Shopify launch screen prepares an example payload only; no Shopify product is published.
- No live payment gateway, confirmed order checkout, customer authentication or AI body-fitting model is included.

## Key files

```
Vixara/
  vixara.jsx                  # Shared showroom, dialogs, collection and wishlist
  src/
    main.jsx                  # React routes
    CollectionPage.jsx        # Full catalog route using shared components
    Admin.jsx                 # Original admin workflow, updated API/currency/status
    index.css                 # Existing admin and try-on component styles
    editorial.css             # New responsive premium customer-facing design
    api.js                    # Backend client and error handling
    TryOnStudio.jsx           # Manual photo-overlay styling preview
    data/catalog.js           # Catalog import and image-view helper
  backend/
    catalog.js                # Single initial catalog of 14 original products
    server.js                 # Express + SQLite API, authentication and quotes
    shopify-backend-launch.js # Clearly marked launch preview helper
  public/images/              # Original product images
  shopify/sections/          # Existing Shopify Liquid source
  .env.example                # Environment template (no actual credentials)
  package.json
  package-lock.json
  vite.config.js
  vercel.json
```

The legacy helper scripts `fix-css.cjs` and `create-collection.js` are retained for reference; **do not run them** when starting the upgraded app.

## Tested

- Production Vite compilation.
- Headless Chromium at desktop and mobile widths: catalog rendered, wishlist saved across routes, search filtered correctly, product dialog and styling tab opened, Escape closed the dialog, mobile menu worked, and 390px viewport had no horizontal overflow.
- API smoke test using a separate temporary SQLite database: real catalog seed, login, interest and feedback submission, authenticated read, valid quote and low-offer counter, and admin create/edit/delete.

Original archives, installed dependencies, generated databases, Git history, environment secrets and build outputs are not included in the source ZIP.
