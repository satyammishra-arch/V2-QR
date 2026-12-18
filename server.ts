import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { generateBrandedQrPngBuffer, parseSizeParam } from './server/qrPng.ts';

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function restoreProtocolSlash(input: string): string {
  return input.replace(/^(https?:)\/([^/])/i, '$1//$2');
}

function buildTargetPayload(req: Request, rawTail: string): string {
  const decodedTail = restoreProtocolSlash(safeDecode(rawTail));
  const extraParams = new URLSearchParams();

  for (const [key, val] of Object.entries(req.query)) {
    if (
      key === 'data' ||
      key === 'text' ||
      key === 'id' ||
      key === 'name' ||
      key === 'size' ||
      key === 'download' ||
      key === 'format'
    ) {
      continue;
    }
    if (Array.isArray(val)) {
      for (const item of val) {
        extraParams.append(key, String(item));
      }
    } else if (val !== undefined) {
      extraParams.set(key, String(val));
    }
  }

  const queryStr = extraParams.toString();
  return queryStr ? `${decodedTail}?${queryStr}` : decodedTail;
}

async function sendQrPng(req: Request, res: Response, rawValue: string): Promise<void> {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    res.status(400).send('Missing QR data or text parameter.');
    return;
  }

  const size = parseSizeParam(req.query.size, 600);
  const name = typeof req.query.name === 'string' ? req.query.name : null;

  try {
    const pngBuffer = await generateBrandedQrPngBuffer(trimmed, { size, name });
    res.status(200);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Length', String(pngBuffer.length));
    res.setHeader('Content-Disposition', 'inline; filename="qr.png"');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.send(pngBuffer);
  } catch (err) {
    console.error('QR PNG generation error:', err);
    res.status(500).send('Failed to generate QR PNG.');
  }
}

async function createApp() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';

  // Direct PNG API endpoint (drop-in compatible with ?text=..., ?data=..., ?size=300x300, ?name=...)
  app.get(['/api/qr', '/api/qr.png'], async (req, res) => {
    const data =
      (typeof req.query.text === 'string' ? req.query.text : null) ??
      (typeof req.query.data === 'string' ? req.query.data : null) ??
      (typeof req.query.id === 'string' ? req.query.id : '') ??
      '';
    await sendQrPng(req, res, data);
  });

  // Direct .png path endpoint: /qr/IITKDF20261234.png (or /subfolder/qr/ID.png)
  app.get(/^.*\/qr\/(.+)\.png$/i, async (req, res) => {
    const rawTail = req.params[0] ?? '';
    const value = buildTargetPayload(req, rawTail);
    await sendQrPng(req, res, value);
  });

  // Content-negotiated /qr & /qr/* endpoint:
  // Non-HTML clients (WhatsApp, Zoho, curl, APIs) or ?format=png receive binary image/png directly;
  // Web browsers requesting text/html fall through to the SPA UI.
  app.get(/^.*\/qr(?:\/(.*))?$/i, async (req, res, next) => {
    const accept = (req.headers.accept || '').toLowerCase();
    const wantsHtml = accept.includes('text/html') || accept.includes('application/xhtml+xml');
    const forcePng = req.query.format === 'png';

    if (!forcePng && wantsHtml) {
      next();
      return;
    }

    const rawTail = req.params[0] ?? '';
    const queryData =
      (typeof req.query.text === 'string' ? req.query.text : null) ??
      (typeof req.query.data === 'string' ? req.query.data : null) ??
      (typeof req.query.id === 'string' ? req.query.id : '') ??
      '';
    const value = queryData || (rawTail ? buildTargetPayload(req, rawTail) : '');

    if (!value) {
      next();
      return;
    }

    await sendQrPng(req, res, value);
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  return app;
}

const port = Number(process.env.PORT) || 3000;
createApp().then((app) => {
  app.listen(port, '0.0.0.0', () => {
    console.log(`SmartQR server listening on http://0.0.0.0:${port}`);
  });
});
