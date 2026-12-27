import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';

/** Attributes for an <img> that shows a project's screenshot, in several sizes. */
export async function getScreenshot(image: ImageMetadata | undefined, sizes = '(max-width: 60rem) 100vw, 740px') {
  if (!image) return undefined;
  const { src, srcSet, attributes } = await getImage({ src: image, widths: [480, 800, 1200, 1600, 2400], width: 1200 });
  return { src, srcSet: srcSet.attribute, sizes, width: attributes.width, height: attributes.height };
}
