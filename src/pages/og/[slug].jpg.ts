import type { APIRoute, GetStaticPaths, ImageMetadata } from 'astro';
import { getCollection } from 'astro:content';
import sharp from 'sharp';

type Picture = ImageMetadata & { fsPath: string };

/**
 * Preview images for links to papers and projects, in the shape that apps cut them to. A paper's figure stays whole, on
 * the colour of the sheet, because some licences forbid changes. A project's screenshot fills the shape from the top.
 */
export const getStaticPaths = (async () => {
  const papers = await getCollection('papers', ({ data }) => !data.draft && data.figure !== undefined);
  const projects = await getCollection('projects', ({ data }) => data.heroImage !== undefined);
  return [
    ...papers.map(({ id, data }) => ({ params: { slug: id }, props: { picture: data.figure?.image, whole: true } })),
    ...projects.map(({ id, data }) => ({ params: { slug: id }, props: { picture: data.heroImage, whole: false } }))
  ];
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ picture: Picture; whole: boolean }> = async ({ props }) => {
  const image = await sharp(props.picture.fsPath)
    .resize({ width: 1200, height: 630, fit: props.whole ? 'contain' : 'cover', position: props.whole ? 'centre' : 'top', background: '#e7ebef' })
    .flatten({ background: '#e7ebef' })
    .jpeg({ quality: 85 })
    .toBuffer();
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/jpeg' } });
};
