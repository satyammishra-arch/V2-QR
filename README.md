# SmartQR – Public Branded QR Code Generator

Lightweight, client-side React + TypeScript application that automatically generates branded QR codes directly from public URLs, with a separate admin generator studio.

## Routes

- **Public QR Page (Pure White Minimal View)**:
  - `https://yourdomain.com/qr/UTR123456789`
  - `https://yourdomain.com/qr/IITKDF20261234`
  - `https://yourdomain.com/qr/ALUMNI20261234`
  - `https://yourdomain.com/qr/https%3A%2F%2Fexample.com`
  - `https://yourdomain.com/qr?data=UTR123456789`
  - Optional download bar: append `?download=1` (e.g. `/qr/UTR123456789?download=1`)
- **Admin Generator Studio**:
  - `https://yourdomain.com/generator`

## Branding Configuration

Replace `public/logo.png` with your own PNG/SVG logo, or edit `src/config/branding.ts` to customize foreground color, corner eye color, QR module geometry, error correction level (`H` by default), and export resolution without touching application logic.

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Deploying to GitHub Pages

1. Push this repository to GitHub (`main` branch).
2. In GitHub **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**.
3. If deploying to a repository subpath (`https://<username>.github.io/<repo-name>/`) **without** a custom domain:
   - Update `VITE_BASE_PATH` in `.github/workflows/deploy.yml` to `/<repo-name>/`.
4. If deploying to a **custom domain** or root user site (`https://<username>.github.io/`):
   - Keep `VITE_BASE_PATH: /` in `.github/workflows/deploy.yml`.
5. Direct links like `/qr/IITKDF20261234` work on GitHub Pages via `public/404.html` and the restoration script in `index.html`.

## Connecting a Custom Domain (GitHub Pages)

1. In your repository **Settings → Pages → Custom domain**, enter your domain (e.g. `qr.yourdomain.com`) and save.
2. Add a `public/CNAME` file containing `qr.yourdomain.com` (so Vite copies it into `dist/CNAME`).
3. At your DNS provider, create DNS records:
   - **Subdomain (`qr.yourdomain.com`)**: `CNAME` record pointing to `<username>.github.io`.
   - **Apex domain (`yourdomain.com`)**: `A` records pointing to `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`.
4. Once DNS propagates, enable **Enforce HTTPS** in GitHub Pages settings.
5. Keep `VITE_BASE_PATH: /` in `.github/workflows/deploy.yml`.

## Deploying to Vercel or Netlify

- **Vercel**: Uses `vercel.json` rewrite (`/(.*) -> /index.html`). Run `npx vercel --prod`.
- **Netlify**: Uses `netlify.toml` and `public/_redirects` (`/* /index.html 200`). Run `npx netlify deploy --prod --dir=dist`.
