/** The other sites that pages may load data and map images from. Add the host here when a demo needs a new one. */
const DATA_HOSTS = [
  // Satellite search and access tokens, then the images themselves.
  'https://planetarycomputer.microsoft.com',
  'https://sentinel2l2a01.blob.core.windows.net',
  'https://ai4edataeuwest.blob.core.windows.net',
  // Background maps.
  'https://tiles.openfreemap.org',
  'https://server.arcgisonline.com',
  'https://tile.openstreetmap.org'
].join(' ');

/** What the browser may load and run. It blocks scripts and requests that did not come with the site. */
export const contentSecurityPolicy = [
  "default-src 'self'",
  // WebAssembly decodes some of the satellite images.
  "script-src 'self' 'wasm-unsafe-eval'",
  // Mermaid, the maps and the code blocks set styles on their elements.
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${DATA_HOSTS}`,
  `connect-src 'self' data: blob: ${DATA_HOSTS}`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'"
].join('; ');
