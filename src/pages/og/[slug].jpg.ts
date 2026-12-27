import type { APIRoute, GetStaticPaths, ImageMetadata } from 'astro';
import { getCollection } from 'astro:content';
import sharp from 'sharp';

/** Preview images for links to papers. Apps cut them to this shape, so the whole figure sits on the colour of the sheet. */
export const getStaticPaths = (async () =>
  (await getCollection('papers', ({ data }) => !data.draft && data.figure !== undefined)).map(({ id, data }) => ({
    params: { slug: id },
    props: { figure: data.figure?.image }
  }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ figure: ImageMetadata & { fsPath: string } }> = async ({ props }) => {
  const image = await sharp(props.figure.fsPath)
    .resize({ width: 1200, height: 630, fit: 'contain', background: '#e7ebef' })
    .flatten({ background: '#e7ebef' })
    .jpeg({ quality: 85 })
    .toBuffer();
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/jpeg' } });
};
