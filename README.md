# Plancor

A full-stack e-commerce and farmer-sourcing website for products made from agricultural residue. Product inventory, farmer leads, newsletter subscriptions, order requests, and the protected studio are stored in MongoDB Atlas.

## Local setup

1. Copy `.env.example` to `.env` and supply your MongoDB Atlas URI and a long `JWT_SECRET`.
2. Install dependencies: `pnpm install`.
3. Create the first admin (password must be at least 12 characters):

   ```bash
   pnpm setup-admin "Your name" admin@example.com "a-long-unique-password"
   ```

4. Run the storefront and API: `pnpm dev`.
   - Storefront: `http://localhost:5173`
   - API: `http://localhost:3000/api/health`
   - Admin studio: `http://localhost:5173/admin.html`

## Production deployment

Build with `pnpm build`, start with `pnpm start`, and set `NODE_ENV=production`. The Express server serves the built storefront and API from one service, so it can be deployed to Render, Railway, Fly.io, or any Node host. Configure the same three environment values from `.env.example` on the host; never upload `.env`.

## API

- Public: `/api/products`, `/api/categories`, `/api/impact`, `/api/farmer-submissions`, `/api/subscribers`, `/api/orders`
- Admin (Bearer JWT): `/api/admin/dashboard`, `/api/admin/products`, `/api/admin/orders`, `/api/admin/farmer-submissions`

The Google Teachable Machine colour model runs entirely in the visitor's browser. Uploaded room photos are not sent to the Plancor API or MongoDB.
