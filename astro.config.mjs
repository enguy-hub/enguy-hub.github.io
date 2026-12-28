import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import rehypeExternalLinks from 'rehype-external-links';

// These packages ship source maps that point to files they leave out, so the dev server warns about every module.
const dropBrokenSourcemaps = {
  name: 'drop-broken-sourcemaps',
  apply: 'serve',
  enforce: 'pre',
  async load(id) {
    const file = id.split('?')[0];
    if (!/\/node_modules\/@developmentseed\/.+\.js$/.test(file)) return null;
    const code = await readFile(file, 'utf8');
    return { code: code.replace(/^\/\/# sourceMappingURL=.*$/m, ''), map: null };
  }
};

// The architecture docs use relative links, which work on GitHub. Point them at the matching page on this site,
// or at the file on GitHub when it is not a page.
const architectureLinks = () => (tree, file) => {
  const docs = new URL('./docs/architecture/', import.meta.url);
  if (!file.path?.startsWith(fileURLToPath(docs))) return;
  const visit = (node) => {
    const href = node.tagName === 'a' && node.properties?.href;
    if (href && !/^(#|\/|[a-z]+:)/i.test(href)) {
      const page = href.match(/^([\w-]+)\.md(#.*)?$/);
      if (page) {
        const slug = page[1] === 'README' ? '' : `${page[1]}/`;
        node.properties.href = `/architecture/${slug}${page[2] ?? ''}`;
      } else {
        const path = new URL(href, docs).href.slice(new URL('./', import.meta.url).href.length);
        node.properties.href = `https://github.com/enguy-hub/enguy-hub.github.io/blob/main/${path}`;
      }
    }
    node.children?.forEach(visit);
  };
  visit(tree);
};

// The sitemap is made after the pages, so it can leave out those that ask search engines not to list them.
const isListed = (url) => {
  const html = readFileSync(new URL(`./dist${new URL(url).pathname}index.html`, import.meta.url), 'utf8');
  return !html.includes('<meta name="robots" content="noindex"');
};

export default defineConfig({
  site: 'https://enguy-hub.github.io',
  output: 'static',
  // Keep the spaces between links, badges and other inline elements.
  compressHTML: true,
  redirects: {
    '/projects/s2-mosaic': '/projects/forest-change'
  },
  integrations: [react(), mdx(), sitemap({ filter: isListed })],
  vite: {
    plugins: [dropBrokenSourcemaps],
    build: {
      // The content security policy blocks scripts inside the page, so keep small ones in files too.
      assetsInlineLimit: (file) => (/\.m?js$/.test(file) ? false : undefined)
    },
    optimizeDeps: {
      exclude: ['@developmentseed/geotiff'],
      include: ['@deck.gl/geo-layers']
    },
    worker: {
      format: 'es'
    }
  },
  markdown: {
    // Mermaid blocks are drawn in the browser, so leave their text alone.
    syntaxHighlight: { type: 'shiki', excludeLangs: ['mermaid', 'math'] },
    processor: unified({
      rehypePlugins: [
        architectureLinks,
        [
          rehypeExternalLinks,
          {
            target: '_blank',
            rel: ['noopener', 'noreferrer']
          }
        ]
      ]
    }),
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark'
      }
    }
  }
});
