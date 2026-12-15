# SmartQR – Public Branded QR Code URL Service

Lightweight, client-side React + TypeScript application that generates a branded QR code directly from the public URL—no backend, no database, and no login required.

## Public URL Usage

Open any value directly in the URL:

- `https://yourdomain.com/qr/UTR123456789`
- `https://yourdomain.com/qr/IITKDF20261234`
- `https://yourdomain.com/qr/ALUMNI20261234`
- `https://yourdomain.com/qr/https%3A%2F%2Fexample.com`
- `https://yourdomain.com/qr?data=UTR123456789`

The page renders **only** the centered branded QR code with your center logo on a clean white background. (Append `?download=1` if you explicitly want PNG/SVG download buttons.)

## Branding Configuration

All styling is defined in two places:
- `public/logo.png` — center brand logo
- `src/config/branding.ts` — foreground color, corner eye color, module geometry, error correction (`H`), and sizing

## Local Development

```bash
npm install
npm run dev
```

## Hosting Without Login

### GitHub Pages (Free, Public by Default)
1. Push this repository to GitHub (`main` or `master` branch).
2. In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions** (do **not** use "Deploy from a branch", because Vite must compile TypeScript before serving).
3. `.github/workflows/deploy.yml` uses `actions/configure-pages` to automatically detect your repository subpath (e.g., `/V2-QR/`) or custom domain (`/`).

### Vercel (Disable Deployment Protection for Public Links)
1. Deploy with `npx vercel --prod` (uses `vercel.json` SPA rewrites).
2. In **Vercel Dashboard → Project Settings → Deployment Protection**, set **Vercel Authentication** to **Disabled** so `/qr/*` URLs open publicly without asking for a Vercel login.
3. Share your **Production** domain (`https://your-project.vercel.app/qr/IITKDF20261234`), not preview deployment URLs.

### Netlify
Deploy `dist/` using `netlify.toml` and `public/_redirects`.
