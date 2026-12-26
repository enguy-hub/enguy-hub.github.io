import { getCollection } from 'astro:content';

export const getPublishedPosts = () => getCollection('blogs', ({ data }) => !data.draft);
