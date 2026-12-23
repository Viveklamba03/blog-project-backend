# SportsBud content API

Express, MongoDB, and Mongoose API for the SportsBud Next.js blog. Public endpoints provide published articles and category archives. All article and taxonomy management endpoints require a bearer token and should be called through the frontend's server-side admin proxy.

## Local development

1. Copy `.env.example` to `.env`.
2. Set `MONGO_URI`, `FRONTEND_URL` to the frontend origin, and a strong `ADMIN_API_TOKEN`. The production origin `https://sportsjira.com` is already allowed.
3. Use the same `ADMIN_API_TOKEN` in the frontend environment. Set `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` in the frontend only.
4. Start the API with `npm install` and `npm run dev`.
5. Start the frontend with `npm run dev`.

The API creates the initial top-level categories on startup. You can add further categories and subcategories in `/admin`.

## API

- `GET /api/blogs?page=1&limit=10&category=<slug>&subcategory=<slug>` — published article feed.
- `GET /api/blogs/:slug` — published article.
- `GET /api/categories` — public category tree.
- `POST /api/contacts` — submit a contact form with `name`, `email`, and `message`; `phone` and `subject` are optional.
- `GET /api/contacts/admin?page=1&limit=20` — authenticated, newest-first contact submissions (maximum 100 per page).
- `GET /api/blogs/admin` and `GET /api/blogs/admin/:id` — authenticated editorial list/detail.
- `POST /api/blogs`, `PUT /api/blogs/:id`, `DELETE /api/blogs/:id` — authenticated article CRUD.
- `POST /api/categories/admin`, `PUT /api/categories/admin/:id`, `DELETE /api/categories/admin/:id` — authenticated taxonomy CRUD.

Authenticated routes require `Authorization: Bearer <ADMIN_API_TOKEN>`. The browser never receives this API token; the Next.js server verifies an HTTP-only admin session and adds the token when proxying requests.

Contact submissions start with `new` status. The admin listing returns pagination metadata (`total`, `page`, `limit`, and `totalPages`) with the submissions in `data`.

Articles support draft/published status, category/subcategory, tags, author, cover image and alt text, SEO title and description, and a no-index option. Rich-text HTML content is sanitized before persistence; Quill images should use hosted HTTP(S) URLs rather than embedded file data. The frontend generates each article's canonical URL from the configured site origin and title-based slug, so title edits update the canonical automatically. Category records include descriptions and search metadata. Public category URLs use `/category/:categorySlug/:subcategorySlug?`.

Category deletion is refused while articles or child subcategories still reference it. Slugs are generated from names and category renames update associated article taxonomy values.

## Cloudflare Workers test deployment

This branch includes a Workers entry point and Wrangler configuration. API requests are routed through a singleton Durable Object, which initializes and keeps the MongoDB connection in the Durable Object lifecycle. In Cloudflare, connect this repository on the `cloudflare-test` branch as a separate Worker named `blog-project-backend-cloudflare-test`.

Use `/` as the root directory, leave the build command empty, and set the Preview command to `npx wrangler preview`. Wrangler bundles `worker.mjs` directly; there is no separate compile step.

Set these runtime values in the Worker settings:

- `MONGO_URI` (secret): MongoDB connection string. Use a test database for this branch.
- `ADMIN_API_TOKEN` (secret): same token configured in the frontend's `ADMIN_API_TOKEN`.
- `FRONTEND_URL` (variable): the Cloudflare frontend preview origin, such as `https://cloudflare-test-blog-project-cloudflare-test.<subdomain>.workers.dev`.

For local Workers preview, run `npm run preview` after setting local runtime values. The first deploy creates the Durable Object SQLite migration declared in `wrangler.jsonc`. MongoDB Atlas must allow connections from Cloudflare Workers; see Cloudflare's MongoDB integration guide for connection requirements.
