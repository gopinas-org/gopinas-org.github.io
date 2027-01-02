import { getCollection, type CollectionEntry } from 'astro:content';
import { assertNewsScope } from './chapters';

export type NewsPost = CollectionEntry<'news'>;

export async function loadNews(): Promise<NewsPost[]> {
  const posts = await getCollection('news');
  for (const post of posts) {
    assertNewsScope(post.id, post.data.chapter, post.data.club);
  }
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf() || a.id.localeCompare(b.id));
}

export function newsForChapter(posts: NewsPost[], chapterSlug: string): NewsPost[] {
  return posts.filter((post) => post.data.chapter === chapterSlug);
}
