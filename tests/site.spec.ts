import { readFileSync } from 'node:fs';
import { expect, test } from './fixtures';
import { GOOGLE_FILE, pages } from './pages';

test('every page has a heading and a description', () => {
  expect(pages.length).toBeGreaterThan(0);
  for (const { file, html } of pages) {
    expect.soft(html, file).toMatch(/<h1[\s>]/);
    expect.soft(html, file).toMatch(/<meta name="description" content="[^"]+"/);
  }
});

test('every page has a security policy before its scripts, and no scripts inside the page', () => {
  for (const { file, html } of pages) {
    const policy = html.indexOf('<meta http-equiv="Content-Security-Policy"');
    const script = html.indexOf('<script');
    expect.soft(policy, file).toBeGreaterThan(0);
    if (script !== -1) expect.soft(policy, file).toBeLessThan(script);
    expect.soft(html, file).not.toMatch(/<script(?![^>]*\ssrc=)/);
  }
});

test('the security policy blocks scripts and requests from elsewhere', async ({ page }) => {
  // Errors are expected here, so use a page without the checks for them.
  const other = await page.context().browser()!.newPage();
  await other.goto(new URL('/', test.info().project.use.baseURL).href);
  const blocked = await other.evaluate(async () => {
    const found: string[] = [];
    document.addEventListener('securitypolicyviolation', (event) => found.push(event.effectiveDirective));
    const script = document.createElement('script');
    script.textContent = 'window.injected = true';
    document.body.append(script);
    await fetch('https://example.com/').catch(() => {});
    await new Promise((resolve) => setTimeout(resolve, 100));
    return { found, injected: 'injected' in window };
  });
  await other.close();
  expect(blocked).toEqual({ found: ['script-src-elem', 'connect-src'], injected: false });
});

test('paper pages have citation tags and their own preview image', async ({ request }) => {
  const papers = pages.filter(({ file }) => file.startsWith('papers/'));
  expect(papers.length).toBeGreaterThan(0);
  const images = papers.map(({ file, html }) => {
    for (const tag of ['title', 'author', 'publication_date', 'journal_title']) {
      expect.soft(html, file).toMatch(new RegExp(`<meta name="citation_${tag}" content="[^"]+"`));
    }
    return new URL(html.match(/<meta property="og:image" content="([^"]+)"/)?.[1] ?? '').pathname;
  });
  expect(new Set(images).size).toBe(papers.length);
  for (const image of images) expect.soft((await request.get(image)).status(), image).toBe(200);
});

test('projects, demos and blog posts have their own preview image', async ({ request }) => {
  const shared = pages.filter(({ file }) => /^(blogs|demos|projects)\/.+\/index\.html$/.test(file));
  expect(shared.length).toBeGreaterThan(0);
  for (const { file, html } of shared) {
    const image = new URL(html.match(/<meta property="og:image" content="([^"]+)"/)?.[1] ?? '').pathname;
    expect.soft(image, file).not.toBe('/og/default.jpg');
    expect.soft((await request.get(image)).status(), image).toBe(200);
  }
});

test('every page has its own title and description', () => {
  for (const pattern of [/<title>([^<]+)/, /<meta name="description" content="([^"]+)"/]) {
    const listed = pages.filter(({ html }) => !html.includes('<meta name="robots" content="noindex"'));
    const texts = listed.map(({ html }) => html.match(pattern)?.[1]);
    expect(texts.filter((text, index) => !text || texts.indexOf(text) !== index)).toEqual([]);
  }
});

test('links to pages end with a slash, so they do not need a redirect', () => {
  for (const { file, html } of pages) {
    const links = [...html.matchAll(/<a\s[^>]*?href="(\/[^"#?]*)/g)].map(([, link]) => link);
    expect.soft(links.filter((link) => !link.endsWith('/') && !/\.\w+$/.test(link)), file).toEqual([]);
  }
});

test('every page below the main ones shows the way back', () => {
  const below = pages.filter(({ file }) => /^(architecture|demos|papers|projects)\/.+/.test(file) && file !== 'projects/index.html');
  expect(below.length).toBeGreaterThan(0);
  for (const { file, html } of below) {
    const section = file.startsWith('papers/') ? 'research' : 'projects';
    expect.soft(html, file).toMatch(new RegExp(`<main[^]*?<a href="/${section}/"[^>]*>[^]*?<h1[ >]`));
  }
});

test('the sitemap lists every page that search engines may show', () => {
  const sitemap = readFileSync('dist/sitemap-0.xml', 'utf8');
  const listed = [...sitemap.matchAll(/<loc>([^<]+)/g)].map(([, url]) => new URL(url).pathname);
  const allowed = pages.filter(({ html }) => !html.includes('<meta name="robots" content="noindex"'));
  expect(listed.sort()).toEqual(allowed.map(({ path }) => path).sort());
});

test('every page links to the privacy page and the About page', () => {
  for (const { file, html } of pages) {
    expect.soft(html, file).toContain('href="/privacy/"');
    expect.soft(html, file).toContain('href="/about/"');
  }
});

test('the file for Google Search Console holds only its own line', () => {
  expect(readFileSync(`dist/${GOOGLE_FILE}`, 'utf8')).toBe(`google-site-verification: ${GOOGLE_FILE}`);
});

test('links and files within the site exist', async ({ request }) => {
  const usedBy = new Map<string, string>();
  for (const { file, html } of pages) {
    for (const [, link] of html.matchAll(/\s(?:href|src)="(\/[^"#?]*)/g)) usedBy.set(link, file);
  }
  await Promise.all(
    [...usedBy].map(async ([link, file]) => {
      expect.soft((await request.get(link)).status(), `${link}, used by ${file}`).toBe(200);
    })
  );
});

test('architecture diagrams are drawn', async ({ page }) => {
  await page.goto('/architecture/sentinel-2-explorer/');
  await expect(page.locator('.diagram svg').first()).toBeVisible();
  await expect(page.locator('code.language-mermaid')).toHaveCount(0);
});

test('the Projects page compares two years', async ({ page }) => {
  await page.goto('/projects');
  const divider = page.getByRole('slider', { name: 'Divider between 2020 and 2026' });
  await divider.press('End');
  await expect(page.locator('.compare .after')).toHaveCSS('clip-path', 'inset(0px 0px 0px 100%)');
  await divider.press('Home');
  await expect(page.locator('.compare .after')).toHaveCSS('clip-path', 'inset(0px 0px 0px 0%)');
});
