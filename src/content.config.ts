import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      /** Title for search results and browser tabs: the name, then what it does. */
      searchTitle: z.string().optional(),
      /** The question the project answers, shown on the home page and the Projects page. */
      question: z.string().optional(),
      summary: z.string(),
      category: z.string().default('Other'),
      tags: z.array(z.string()).default([]),
      repo: z.string().url().optional(),
      liveUrl: z
        .string()
        .optional()
        .refine(
          (value) =>
            !value ||
            value.startsWith('https://') ||
            value.startsWith('/'),
          { message: 'Must be an https or root-relative URL' }
        ),
      /** Page name in docs/architecture, without `.md`. The build fails if it does not exist. */
      architecture: reference('architecture').optional(),
      status: z.enum(['active', 'incubating', 'archived']).default('active'),
      featured: z.boolean().default(false),
      /** Position on the Projects page, lowest first. Projects without one come last. */
      order: z.number().optional(),
      heroImage: image().optional(),
      relatedPosts: z.array(reference('blogs')).default([])
    })
});

const blogs = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blogs' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    /** The project whose picture shows when someone shares the post. */
    previewProject: reference('projects').optional(),
    category: z.string().default('Other'),
    tags: z.array(z.string()).default([]),
    publishedAt: z
      .string()
      .transform((str) => new Date(str))
      .refine((date) => !Number.isNaN(date.getTime()), { message: 'Invalid date' }),
    draft: z.boolean().default(false)
  })
});

const papers = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/papers' }),
  schema: ({ image }) => z.object({
    title: z.string(),
    summary: z.string(),
    /** Only figures whose licence allows sharing. Show them whole, because some licences forbid changes. */
    figure: z
      .object({
        image: image(),
        alt: z.string(),
        caption: z.string(),
        credit: z.string(),
        source: z.string().url(),
        license: z.string(),
        licenseUrl: z.string().url()
      })
      .optional(),
    category: z.string().default('Research'),
    venue: z.string().optional(),
    publishedAt: z
      .string()
      .transform((str) => new Date(str))
      .refine((date) => !Number.isNaN(date.getTime()), { message: 'Invalid date' }),
    /** In the order of the publication, each as "First Last". */
    authors: z.array(z.string()).min(1),
    doi: z.string().startsWith('10.').optional(),
    volume: z.string().optional(),
    issue: z.string().optional(),
    /** A range such as "82-92", or the article number. */
    pages: z.string().optional(),
    link: z.string().url().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false)
  })
});

/** Kept in docs/ so the same files also read well on GitHub. */
const architecture = defineCollection({
  loader: glob({ pattern: '*.md', base: './docs/architecture' })
});

export const collections = { projects, blogs, papers, architecture };
