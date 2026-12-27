# ecom-admin

Multi-store e-commerce CMS and admin dashboard with a split-pane custom block editor, live storefront preview, schema-driven AutoForm fields, and Milkdown rich-text editing. Live at [ecom-admin-new.vercel.app](https://ecom-admin-new.vercel.app/).

![Split-pane custom block editor with live storefront preview and AutoForm](docs/images/hero.png)

## What it does

- **Split-pane block studio:** Edit custom storefront sections with schema-driven `@autoform/react` forms and CodeMirror/Milkdown editors alongside a live storefront preview.
- **Page builder:** Manage per-store pages (`Home`, `About`, `Category`, custom routes) with reorderable sections and live preview cards.
- **Catalog & store management:** Multi-store switcher, products with multi-image galleries, pricing, stock, categories, filters, orders, and customers.

## Page builder & product editor

![Page builder workspace with tabs and storefront preview](docs/images/feature-1.png)

![Product editor with multi-image gallery, pricing, stock, and categories](docs/images/feature-2.png)

## Quick start

**Requirements:** Node.js 20+, PostgreSQL database (Prisma), and [Clerk](https://clerk.com) credentials.

```bash
npm install
npx prisma db push
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
