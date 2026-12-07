import { createClient } from '@supabase/supabase-js';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadEnv } from 'vite';

const siteUrl = 'https://www.homingo.site';
const pagePaths = [
  '/',
  '/about',
  '/tech',
  '/careers',
  '/blog',
  '/help',
  '/terms',
  '/privacy',
  '/sitemap',
  '/tools',
  '/tools/rent',
  '/tools/distance',
  '/need-roommate',
  '/homingo-premium',
];

const loadedEnv = loadEnv('production', process.cwd(), 'VITE_');
const supabaseUrl = process.env.VITE_SUPABASE_URL || loadedEnv.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || loadedEnv.VITE_SUPABASE_PUBLISHABLE_KEY;
const propertyPaths = [];

if (supabaseUrl && supabaseKey) {
  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const pageSize = 1000;

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from('properties')
      .select('id')
      .eq('status', 'active')
      .or('is_hidden.is.null,is_hidden.eq.false')
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) {
      throw new Error(`Could not load active property URLs for the sitemap: ${error.message}`);
    }

    propertyPaths.push(...(data ?? []).map(({ id }) => `/property/${encodeURIComponent(id)}`));
    if (!data || data.length < pageSize) break;
  }
} else {
  console.warn('Supabase build environment is not configured; generating sitemap without property detail URLs.');
}

const xmlEscape = (value) => value
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&apos;');

const urls = [...new Set([...pagePaths, ...propertyPaths])]
  .map((route) => new URL(route, siteUrl).toString())
  .sort((a, b) => (a === `${siteUrl}/` ? -1 : b === `${siteUrl}/` ? 1 : a.localeCompare(b)));

const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map((url) => `  <url><loc>${xmlEscape(url)}</loc></url>`),
  '</urlset>',
  '',
].join('\n');

const outputPath = path.join(process.cwd(), 'public', 'sitemap.xml');
await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, sitemap, 'utf8');
console.log(`Generated ${outputPath} with ${urls.length} URLs.`);
