import { readdirSync, readFileSync } from 'node:fs';

/** Every built page, except the ones that only redirect. */
export const pages = readdirSync('dist', { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.html'))
  .map((file) => ({
    file,
    path: `/${file.replace(/(index)?\.html$/, '')}`,
    html: readFileSync(`dist/${file}`, 'utf8')
  }))
  .filter(({ html }) => !html.includes('http-equiv="refresh"'));
