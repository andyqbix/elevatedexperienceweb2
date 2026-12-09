// One-off idempotent migration of all 64 WordPress blog posts from claireboscq.com
// into Sanity as `cbArticle` documents (under the "Claire Boscq" studio section).
// Uploads featured images & inline body images to Sanity CDN so zero WP URLs remain.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { Schema } from '@sanity/schema';
import { htmlToBlocks } from '@sanity/block-tools';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const env = Object.fromEntries(
  fs
    .readFileSync(path.join(root, '.env'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()])
);

const PROJECT = env.SANITY_PROJECT_ID;
const DATASET = env.SANITY_DATASET || 'production';
const TOKEN = env.SANITY_WRITE_TOKEN;
if (!PROJECT || !TOKEN) throw new Error('SANITY_PROJECT_ID and SANITY_WRITE_TOKEN must be set in .env');

const API = `https://${PROJECT}.api.sanity.io/v2024-01-01`;
const auth = { Authorization: `Bearer ${TOKEN}` };

const dumpDir = 'C:/Users/AndyJarvis/.gemini/antigravity/brain/d454af81-3297-47ea-bda7-e68a137e9ab1/scratch/wp-dump';
const posts = JSON.parse(fs.readFileSync(path.join(dumpDir, 'posts_p1.json'), 'utf8'));
const categories = JSON.parse(fs.readFileSync(path.join(dumpDir, 'categories.json'), 'utf8'));
const tags = JSON.parse(fs.readFileSync(path.join(dumpDir, 'tags.json'), 'utf8'));

const catById = new Map(categories.map((c) => [c.id, c.name]));
const tagById = new Map(tags.map((t) => [t.id, t.name]));

const key = () => crypto.randomBytes(6).toString('hex');

async function query(q) {
  const r = await fetch(`${API}/data/query/${DATASET}?query=${encodeURIComponent(q)}`, { headers: auth });
  return (await r.json()).result;
}

async function mutate(mutations) {
  const r = await fetch(`${API}/data/mutate/${DATASET}?returnIds=true`, {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ mutations }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(JSON.stringify(j));
  return j;
}

// Cache uploaded image URL -> Sanity asset _id (also pre-check existing uploaded URLs via originalFilename if needed)
const uploadedCache = new Map();

async function uploadImageFromUrl(url) {
  if (!url || !url.startsWith('http')) return null;
  const cleanUrl = url.split('?')[0];
  if (uploadedCache.has(cleanUrl)) return uploadedCache.get(cleanUrl);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) {
      console.warn(`  [warn] image fetch ${res.status}: ${url}`);
      return null;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 100) return null;
    const ct = res.headers.get('content-type') || 'image/jpeg';
    if (!ct.startsWith('image/')) {
      console.warn(`  [warn] non-image content-type ${ct}: ${url}`);
      return null;
    }
    const filename = decodeURIComponent(path.basename(cleanUrl)) || 'image.jpg';
    const up = await fetch(`${API}/assets/images/${DATASET}?filename=${encodeURIComponent(filename)}`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': ct.split(';')[0] },
      body: buf,
    });
    const j = await up.json();
    if (!up.ok) {
      console.warn(`  [warn] sanity upload failed for ${filename}: ${JSON.stringify(j)}`);
      return null;
    }
    const id = j.document._id;
    uploadedCache.set(cleanUrl, id);
    return id;
  } catch (err) {
    console.warn(`  [warn] image error ${url}: ${err.message}`);
    return null;
  }
}

const schema = Schema.compile({
  name: 'cbImport',
  types: [
    {
      type: 'object',
      name: 'cbArticle',
      fields: [
        {
          name: 'body',
          type: 'array',
          of: [
            { type: 'block' },
            {
              type: 'image',
              fields: [
                { name: 'alt', type: 'string' },
                { name: 'caption', type: 'string' },
              ],
            },
          ],
        },
      ],
    },
  ],
});
const bodyType = schema.get('cbArticle').fields.find((f) => f.name === 'body').type;

const decode = (s) => (s ? new JSDOM(`<p>${s}</p>`).window.document.body.textContent.trim() : '');
const shorten = (text, max = 300) => {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return stop > 80 ? cut.slice(0, stop + 1) : cut.slice(0, cut.lastIndexOf(' ')) + '…';
};

function addKeys(blocks) {
  for (const b of blocks) {
    b._key ||= key();
    if (b._type === 'block') {
      for (const c of b.children || []) c._key ||= key();
      for (const m of b.markDefs || []) m._key ||= key();
    }
  }
  return blocks;
}

// Find or create Claire author
const authors = await query('*[_type=="author"]{_id,name}');
let claireId = authors.find((a) => /claire/i.test(a.name))?._id;
if (!claireId) {
  claireId = 'author-claire-boscq';
  await mutate([
    {
      createIfNotExists: {
        _id: claireId,
        _type: 'author',
        name: 'Claire Boscq CSP',
        slug: { _type: 'slug', current: 'claire-boscq' },
      },
    },
  ]);
}
console.log(`Using author: ${claireId}`);

let imported = 0;
for (let idx = 0; idx < posts.length; idx++) {
  const p = posts[idx];
  const title = decode(p.title?.rendered || p.slug);
  const slug = p.slug;
  const docId = `cb-wp-${p.id}`;

  // Featured image
  const featMedia = p._embedded?.['wp:featuredmedia']?.[0];
  const featUrl = featMedia?.source_url || p.yoast_head_json?.og_image?.[0]?.url || '';
  const featAlt = decode(featMedia?.alt_text || '') || title;
  const mainRef = featUrl ? await uploadImageFromUrl(featUrl) : null;

  // Clean HTML content
  const rawHtml = (p.content?.rendered || '').replace(/&nbsp;|\u00a0/g, ' ');
  const dom = new JSDOM(`<div id="root">${rawHtml}</div>`);
  const doc = dom.window.document;
  const rootEl = doc.getElementById('root');

  // Remove scripts, styles, empty Elementor divider noise, social share widgets
  rootEl.querySelectorAll('script, style, noscript, .elementor-share-buttons, .sharedaddy').forEach((n) => n.remove());

  // Rewrite internal claireboscq.com links to relative paths
  rootEl.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href') || '';
    if (/^https?:\/\/(www\.)?claireboscq\.com\//i.test(href)) {
      const rel = href.replace(/^https?:\/\/(www\.)?claireboscq\.com/i, '');
      a.setAttribute('href', rel || '/');
    }
  });

  // Upload inline body images
  const imageRefs = new Map();
  for (const img of rootEl.querySelectorAll('img')) {
    const src = img.getAttribute('data-src') || img.getAttribute('src') || '';
    if (!src || src.startsWith('data:')) {
      img.remove();
      continue;
    }
    // Prefer full-size URL if WordPress appended -300x200 etc., fallback to original src
    let ref = await uploadImageFromUrl(src);
    if (ref) {
      imageRefs.set(src, ref);
      img.setAttribute('src', src);
    } else {
      img.remove();
    }
  }

  let blocks = [];
  try {
    blocks = addKeys(
      htmlToBlocks(rootEl.innerHTML, bodyType, {
        parseHtml: (h) => new JSDOM(h).window.document,
        rules: [
          {
            deserialize(el, next, block) {
              if (el.tagName?.toLowerCase() !== 'img') return undefined;
              const ref = imageRefs.get(el.getAttribute('src'));
              if (!ref) return undefined;
              const fig = el.closest('figure');
              const caption = fig?.querySelector('figcaption')?.textContent?.trim() || '';
              return block({
                _type: 'image',
                asset: { _type: 'reference', _ref: ref },
                alt: el.getAttribute('alt') || '',
                ...(caption ? { caption } : {}),
              });
            },
          },
        ],
      })
    ).filter((b) => b._type !== 'block' || (b.children || []).some((c) => (c.text || '').trim()));
  } catch (e) {
    console.warn(`  [warn] htmlToBlocks fallback for ${slug}: ${e.message}`);
    const fallbackText = rootEl.textContent?.replace(/\s+/g, ' ').trim() || '';
    blocks = fallbackText
      ? [{ _key: key(), _type: 'block', style: 'normal', markDefs: [], children: [{ _key: key(), _type: 'span', text: fallbackText, marks: [] }] }]
      : [];
  }

  // Excerpt: prefer Yoast description if clean, else WP excerpt, else first normal paragraph
  const wpExcerpt = decode(p.excerpt?.rendered || '').replace(/\[…\]|\[&hellip;\]/g, '…').trim();
  const yoastDesc = decode(p.yoast_head_json?.description || '').trim();
  const firstPara = (blocks.find((b) => b._type === 'block' && b.style === 'normal')?.children || [])
    .map((c) => c.text)
    .join('')
    .trim();
  const excerpt = shorten(yoastDesc || wpExcerpt || firstPara || title, 300);

  const catName = (p.categories || []).map((id) => catById.get(id)).find((n) => n && n !== 'Uncategorized') || 'Article';
  const postTags = (p.tags || []).map((id) => tagById.get(id)).filter(Boolean);

  const seo = {};
  if (p.yoast_head_json?.title) seo.metaTitle = decode(p.yoast_head_json.title);
  if (yoastDesc) seo.metaDescription = yoastDesc;

  const docObj = {
    _id: docId,
    _type: 'cbArticle',
    title,
    slug: { _type: 'slug', current: slug },
    ...(mainRef
      ? {
          mainImage: {
            _type: 'image',
            asset: { _type: 'reference', _ref: mainRef },
            alt: featAlt,
          },
        }
      : {}),
    excerpt,
    author: { _type: 'reference', _ref: claireId },
    publishedAt: new Date((p.date_gmt || p.date).endsWith('Z') ? p.date_gmt || p.date : (p.date_gmt || p.date) + 'Z').toISOString(),
    body: blocks,
    category: catName,
    ...(postTags.length ? { tags: postTags } : {}),
    featured: idx < 2,
    ...(Object.keys(seo).length ? { seo } : {}),
  };

  await mutate([{ createOrReplace: docObj }]);
  imported++;
  console.log(`[${imported}/${posts.length}] Imported "${title}" (${blocks.length} blocks, img=${!!mainRef})`);
}

console.log(`ALL DONE! Migrated ${imported} Claire Boscq blog posts to Sanity.`);
