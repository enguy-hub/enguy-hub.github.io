import { readdirSync, readFileSync } from 'node:fs';

/** Proves to Google Search Console who owns the site. It is one line of text, not a page. */
export const GOOGLE_FILE = 'google984cf4db452a686f.html';

/** Every built page, except the ones that only redirect. */
export const pages = readdirSync('dist', { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.html') && file !== GOOGLE_FILE)
  .map((file) => ({
    file,
    path: `/${file.replace(/(index)?\.html$/, '')}`,
    html: readFileSync(`dist/${file}`, 'utf8')
  }))
  .filter(({ html }) => !html.includes('http-equiv="refresh"'));
