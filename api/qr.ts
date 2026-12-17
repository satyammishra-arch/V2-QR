import type { IncomingMessage, ServerResponse } from 'node:http';
import { generateBrandedQrPngBuffer, parseSizeParam } from '../server/qrPng.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    const rawData = parsedUrl.searchParams.get('data') ?? '';
    const trimmed = rawData.trim();

    if (!trimmed) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Missing QR data parameter.');
      return;
    }

    const size = parseSizeParam(parsedUrl.searchParams.get('size'), 600);
    const name = parsedUrl.searchParams.get('name');

    const pngBuffer = await generateBrandedQrPngBuffer(trimmed, { size, name });

    res.statusCode = 200;
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Disposition', 'inline; filename="qr.png"');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.end(pngBuffer);
  } catch (err) {
    console.error('Vercel QR PNG error:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Failed to generate QR PNG.');
  }
}
