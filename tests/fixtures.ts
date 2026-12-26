import { test as base, expect, type Route } from '@playwright/test';
import { image, IMAGE_HOST, search } from './satellite';

export { expect };

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': '*' };
const PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
);

/** Answer a request for part of a file, as image servers do. */
function sendImage(route: Route, path: string) {
  const file = image(path);
  const range = route.request().headers().range?.match(/bytes=(\d+)-(\d*)/);
  const start = range ? Number(range[1]) : 0;
  const end = range?.[2] ? Math.min(Number(range[2]), file.length - 1) : file.length - 1;
  return route.fulfill({
    status: range ? 206 : 200,
    contentType: 'image/tiff',
    headers: { ...CORS, 'Accept-Ranges': 'bytes', ...(range && { 'Content-Range': `bytes ${start}-${end}/${file.length}` }) },
    body: file.subarray(start, end + 1)
  });
}

/** Tests never use the internet, and fail if a page logs an error or asks for something unexpected. */
export const test = base.extend<{ guard: void }>({
  guard: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(`Page error: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(`Console error: ${message.text()}`);
      });
      await page.route(
        (url) => url.protocol.startsWith('http') && url.origin !== new URL(baseURL!).origin,
        (route) => {
          const { hostname, pathname } = new URL(route.request().url());
          const json = (body: unknown) => route.fulfill({ headers: CORS, json: body });
          if (hostname === IMAGE_HOST) return sendImage(route, pathname);
          if (hostname === 'planetarycomputer.microsoft.com') {
            if (pathname.endsWith('/search')) return json(search(route.request().postDataJSON()));
            const expiry = new Date(Date.now() + 3_600_000).toISOString();
            if (pathname.includes('/sas/')) return json({ token: 'test', 'msft:expiry': expiry });
          }
          if (hostname === 'tiles.openfreemap.org') return json({ version: 8, sources: {}, layers: [] });
          if (hostname === 'server.arcgisonline.com' || hostname === 'tile.openstreetmap.org') {
            return route.fulfill({ headers: CORS, contentType: 'image/png', body: PIXEL_PNG });
          }
          if (hostname.startsWith('fonts.')) return route.fulfill({ headers: CORS, contentType: 'text/css', body: '' });
          problems.push(`Unexpected request: ${route.request().url()}`);
          return route.abort();
        }
      );
      await use();
      expect(problems).toEqual([]);
    },
    { auto: true }
  ]
});
