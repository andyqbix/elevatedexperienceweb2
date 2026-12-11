import React, { useEffect, useMemo, useState } from 'react';
import { useClient } from 'sanity';
import type { UserViewComponent } from 'sanity/structure';

const PROJECT_ID = 's2mpqcie';
const DATASET = 'production';
const SITE_URL = 'https://elevatedexperience.vip';

interface SanityImage {
  _type?: 'image';
  _key?: string;
  asset?: { _ref?: string };
  alt?: string;
  caption?: string;
  hotspot?: { x: number; y: number };
}

interface Span {
  _type?: string;
  _key?: string;
  text?: string;
  marks?: string[];
}

interface MarkDef {
  _key: string;
  _type: string;
  href?: string;
}

interface TextBlock {
  _type: 'block';
  _key?: string;
  style?: string;
  listItem?: 'bullet' | 'number';
  level?: number;
  children?: Span[];
  markDefs?: MarkDef[];
}

type BodyItem = TextBlock | SanityImage;

interface PostDocument {
  _id?: string;
  title?: string;
  slug?: { current?: string };
  excerpt?: string;
  publishedAt?: string;
  topics?: string[];
  mainImage?: SanityImage;
  author?: { _ref?: string };
  body?: BodyItem[];
}

function imageUrl(img: SanityImage | undefined, w = 1600): string {
  const ref = img?.asset?._ref;
  if (!ref) return '';
  const parts = ref.split('-');
  if (parts.length < 4) return '';
  const [, id, dims, ext] = parts;
  return `https://cdn.sanity.io/images/${PROJECT_ID}/${DATASET}/${id}-${dims}.${ext}?auto=format&q=80&w=${w}`;
}

function formatDate(iso?: string): string {
  if (!iso) return 'Not dated';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not dated';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function readingTime(body: BodyItem[] = []): number {
  const text = body
    .filter((b): b is TextBlock => b._type === 'block')
    .map((b) => (b.children || []).map((c) => c.text || '').join(''))
    .join(' ');
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 230));
}

function isSafeHref(href: string): boolean {
  const trimmed = href.trim();
  return /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(trimmed);
}

/** Matches src/middleware.ts: highlights standalone SHINE in headings with gold gradient. */
function highlightShine(text: string, keyPrefix: string): React.ReactNode {
  const parts = text.split(/\b(SHINE)\b/g);
  if (parts.length === 1) return text;
  return parts.map((part, i) =>
    part === 'SHINE' ? (
      <span key={`${keyPrefix}-s-${i}`} className="ee-shine-word">
        SHINE
      </span>
    ) : (
      part
    ),
  );
}

function renderTextWithBreaks(text: string, keyPrefix: string, isHeading: boolean): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, i) => (
    <React.Fragment key={`${keyPrefix}-l-${i}`}>
      {i > 0 && <br />}
      {isHeading ? highlightShine(line, `${keyPrefix}-${i}`) : line}
    </React.Fragment>
  ));
}

function renderSpan(span: Span, markDefs: MarkDef[], idx: number, isHeading: boolean): React.ReactNode {
  const text = span.text ?? '';
  let node: React.ReactNode = renderTextWithBreaks(text, span._key || String(idx), isHeading);

  for (const mark of span.marks || []) {
    if (mark === 'strong') {
      node = <strong>{node}</strong>;
    } else if (mark === 'em') {
      node = <em>{node}</em>;
    } else if (mark === 'underline') {
      node = <span style={{ textDecoration: 'underline' }}>{node}</span>;
    } else if (mark === 'strike-through') {
      node = <s>{node}</s>;
    } else if (mark === 'code') {
      node = <code>{node}</code>;
    } else {
      const def = markDefs.find((d) => d._key === mark);
      if (def?._type === 'link' && def.href && isSafeHref(def.href)) {
        node = (
          <a href={def.href} target="_blank" rel="noopener noreferrer">
            {node}
          </a>
        );
      }
    }
  }

  return <React.Fragment key={span._key || idx}>{node}</React.Fragment>;
}

function renderBlockContent(block: TextBlock, isHeading: boolean): React.ReactNode {
  const markDefs = block.markDefs || [];
  return (block.children || []).map((span, idx) => renderSpan(span, markDefs, idx, isHeading));
}

function renderBody(body: BodyItem[] = []): React.ReactNode {
  const nodes: React.ReactNode[] = [];
  let i = 0;

  while (i < body.length) {
    const item = body[i];

    // Group consecutive list items of the same list type into <ul> / <ol>
    if (item._type === 'block' && item.listItem) {
      const listType = item.listItem;
      const items: TextBlock[] = [];
      while (i < body.length) {
        const next = body[i];
        if (next._type === 'block' && next.listItem === listType) {
          items.push(next);
          i += 1;
        } else {
          break;
        }
      }
      const Tag = listType === 'number' ? 'ol' : 'ul';
      nodes.push(
        <Tag key={items[0]._key || `list-${i}`}>
          {items.map((li, idx) => (
            <li
              key={li._key || idx}
              style={li.level && li.level > 1 ? { marginLeft: `${(li.level - 1) * 1.25}em` } : undefined}
            >
              {renderBlockContent(li, false)}
            </li>
          ))}
        </Tag>,
      );
      continue;
    }

    if (item._type === 'image') {
      const src = imageUrl(item, 1200);
      if (src) {
        nodes.push(
          <figure key={item._key || `img-${i}`} className="ee-figure">
            <img src={src} alt={item.alt || ''} />
            {item.caption && <figcaption>{item.caption}</figcaption>}
          </figure>,
        );
      }
      i += 1;
      continue;
    }

    if (item._type === 'block') {
      const style = item.style || 'normal';
      const key = item._key || `b-${i}`;
      const isHeading = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(style);
      const content = renderBlockContent(item, isHeading);

      // Skip totally empty paragraphs only if they have no children
      if (style === 'h1') {
        nodes.push(
          <h2 key={key} className="ee-h1">
            {content}
          </h2>,
        );
      } else if (style === 'h2') {
        nodes.push(<h2 key={key}>{content}</h2>);
      } else if (style === 'h3') {
        nodes.push(<h3 key={key}>{content}</h3>);
      } else if (style === 'h4' || style === 'h5' || style === 'h6') {
        nodes.push(<h4 key={key}>{content}</h4>);
      } else if (style === 'blockquote') {
        nodes.push(<blockquote key={key}>{content}</blockquote>);
      } else {
        const plain = (item.children || []).map((c) => c.text || '').join('');
        nodes.push(<p key={key}>{plain.length === 0 ? '\u00A0' : content}</p>);
      }
    }

    i += 1;
  }

  return nodes;
}

const PREVIEW_CSS = `
@import url('https://fonts.googleapis.com/css2?family=League+Spartan:wght@600;700;800&family=Montserrat:ital,wght@0,400;0,600;0,700;1,400&display=swap');

.ee-preview-shell {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #14161a;
  color: #fff;
  overflow: hidden;
}

.ee-preview-bar {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.65rem 1rem;
  background: #1b1e24;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  font-family: system-ui, -apple-system, sans-serif;
  font-size: 12px;
}

.ee-preview-bar-group {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.ee-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.25rem 0.6rem;
  border-radius: 999px;
  font-weight: 600;
  font-size: 11px;
  letter-spacing: 0.02em;
}

.ee-badge-draft {
  background: rgba(221, 198, 134, 0.16);
  color: #f8ecb3;
  border: 1px solid rgba(221, 198, 134, 0.35);
}

.ee-badge-live {
  background: rgba(52, 211, 153, 0.14);
  color: #a7f3d0;
  border: 1px solid rgba(52, 211, 153, 0.35);
}

.ee-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.ee-toggle {
  display: inline-flex;
  background: rgba(255, 255, 255, 0.06);
  border-radius: 6px;
  padding: 2px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.ee-toggle button {
  appearance: none;
  border: 0;
  background: transparent;
  color: rgba(255, 255, 255, 0.7);
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.ee-toggle button[data-active="true"] {
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
}

.ee-live-link {
  color: #ddc686;
  text-decoration: none;
  font-weight: 600;
  padding: 4px 8px;
  border-radius: 4px;
  border: 1px solid rgba(221, 198, 134, 0.35);
}

.ee-live-link:hover {
  background: rgba(221, 198, 134, 0.12);
}

.ee-preview-scroll {
  flex: 1;
  overflow-y: auto;
  display: flex;
  justify-content: center;
  background: #111317;
}

.ee-preview {
  --ee-copper-deep: #884131;
  --ee-copper: #cb6c52;
  --ee-gold: #ddc686;
  --ee-ink: #0b0c0f;
  --ee-charcoal: #17191d;
  --ee-ivory: #f4f2ed;
  --ee-grad-gold: linear-gradient(100deg, #8d6618 0%, #b69748 30%, #f8ecb3 50%, #ddc686 64%, #8d6618 100%);
  --ee-font-display: "League Spartan", "Montserrat", system-ui, sans-serif;
  --ee-font-sans: "Montserrat", system-ui, -apple-system, sans-serif;

  width: 100%;
  min-height: 100%;
  background: var(--ee-ivory);
  font-family: var(--ee-font-sans);
  color: var(--ee-charcoal);
  -webkit-font-smoothing: antialiased;
  box-sizing: border-box;
}

.ee-preview[data-viewport="mobile"] {
  max-width: 390px;
  margin: 1.25rem auto;
  border-radius: 1.5rem;
  overflow: hidden;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.6);
  border: 6px solid #262a33;
  height: fit-content;
}

.ee-preview *, .ee-preview *::before, .ee-preview *::after {
  box-sizing: border-box;
}

.ee-hero {
  position: relative;
  overflow: hidden;
  background: var(--ee-ink);
  color: #fff;
  padding-top: clamp(2rem, 5vw, 3.5rem);
}

.ee-hero::before,
.ee-hero::after {
  content: "";
  position: absolute;
  border-radius: 50%;
  filter: blur(90px);
  pointer-events: none;
}

.ee-hero::before {
  width: 34rem;
  height: 34rem;
  left: -10rem;
  top: -12rem;
  background: radial-gradient(circle, #cb6c52, transparent 65%);
  opacity: 0.22;
}

.ee-hero::after {
  width: 30rem;
  height: 30rem;
  right: -10rem;
  bottom: -12rem;
  background: radial-gradient(circle, #ddc686, transparent 65%);
  opacity: 0.14;
}

.ee-wrap {
  width: 100%;
  max-width: 72rem;
  margin-inline: auto;
  padding-inline: clamp(1.25rem, 4vw, 3rem);
}

.ee-wrap-narrow {
  width: 100%;
  max-width: 50rem;
  margin-inline: auto;
  padding-inline: clamp(1.25rem, 4vw, 3rem);
}

.ee-head {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 1.15rem;
}

.ee-crumb {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.68);
}

.ee-eyebrow {
  margin: 0;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.26em;
  text-transform: uppercase;
  color: var(--ee-gold);
}

.ee-title {
  margin: 0;
  font-family: var(--ee-font-display);
  font-size: clamp(2rem, 4.8vw, 3.8rem);
  font-weight: 800;
  line-height: 0.98;
  letter-spacing: -0.02em;
  text-wrap: balance;
  color: #fff;
}

.ee-preview[data-viewport="mobile"] .ee-title {
  font-size: 2.05rem;
}

.ee-excerpt {
  margin: 0;
  font-size: clamp(1.05rem, 1.5vw, 1.3rem);
  line-height: 1.55;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.82);
}

.ee-meta {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 1.1rem;
  font-size: 0.85rem;
  color: rgba(255, 255, 255, 0.65);
}

.ee-meta .ee-by {
  color: var(--ee-gold);
  font-weight: 600;
}

.ee-cover {
  position: relative;
  z-index: 1;
  margin-top: clamp(1.75rem, 4vw, 3rem);
  margin-bottom: calc(-1 * clamp(2.5rem, 6vw, 4.5rem));
}

.ee-cover img {
  display: block;
  width: 100%;
  max-height: 28rem;
  height: auto;
  object-fit: cover;
  border-radius: 1.15rem;
  box-shadow: 0 36px 70px -36px rgba(0, 0, 0, 0.8);
  background: #17191d;
}

.ee-cover-empty {
  height: 14rem;
  border-radius: 1.15rem;
  border: 2px dashed rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.04);
  display: grid;
  place-items: center;
  color: rgba(255, 255, 255, 0.55);
  font-size: 0.9rem;
}

.ee-main {
  background: var(--ee-ivory);
  color: var(--ee-charcoal);
  padding: calc(clamp(2.5rem, 6vw, 4.5rem) + clamp(2rem, 4vw, 3.25rem)) 0 clamp(3rem, 6vw, 4.5rem);
}

.ee-prose {
  font-size: clamp(1rem, 1.25vw, 1.125rem);
  line-height: 1.75;
  color: #33363b;
}

.ee-prose p {
  margin: 1.3em 0 0;
}

.ee-prose h2 {
  margin: 2.2em 0 0;
  font-family: var(--ee-font-display);
  font-weight: 700;
  font-size: clamp(1.6rem, 2.8vw, 2.1rem);
  line-height: 1.15;
  letter-spacing: -0.015em;
  color: var(--ee-charcoal);
}

.ee-prose .ee-h1 {
  margin: 2em 0 0;
  font-family: var(--ee-font-display);
  font-weight: 800;
  font-size: clamp(1.9rem, 3.4vw, 2.5rem);
  line-height: 1.1;
  letter-spacing: -0.015em;
  color: var(--ee-charcoal);
}

.ee-prose h3 {
  margin: 1.8em 0 0;
  font-family: var(--ee-font-display);
  font-weight: 700;
  font-size: clamp(1.3rem, 2vw, 1.5rem);
  line-height: 1.2;
  letter-spacing: -0.015em;
  color: var(--ee-charcoal);
}

.ee-prose h4 {
  margin: 1.6em 0 0;
  font-family: var(--ee-font-display);
  font-weight: 700;
  font-size: 1.1rem;
  line-height: 1.25;
  color: var(--ee-charcoal);
}

.ee-prose > :is(p, .ee-h1, h2, h3, h4):first-child {
  margin-top: 0;
}

.ee-prose .ee-h1 + p,
.ee-prose h2 + p,
.ee-prose h3 + p,
.ee-prose h4 + p {
  margin-top: 0.7em;
}

.ee-prose strong {
  color: var(--ee-charcoal);
  font-weight: 700;
}

.ee-prose a {
  color: var(--ee-copper-deep);
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 0.2em;
}

.ee-prose blockquote {
  margin: 2em 0;
  padding: 0.4em 0 0.4em 1.4em;
  border-left: 3px solid var(--ee-copper);
  font-family: var(--ee-font-display);
  font-weight: 600;
  font-size: 1.3em;
  line-height: 1.35;
  color: var(--ee-charcoal);
}

.ee-prose ul,
.ee-prose ol {
  margin: 1.2em 0 0;
  padding-left: 1.4em;
  display: grid;
  gap: 0.5em;
}

.ee-prose ul {
  list-style: disc;
}

.ee-prose ol {
  list-style: decimal;
}

.ee-prose li::marker {
  color: var(--ee-copper);
}

.ee-prose code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.9em;
  background: rgba(23, 25, 29, 0.08);
  padding: 0.1em 0.35em;
  border-radius: 4px;
}

.ee-figure {
  margin: 2.2em 0;
}

.ee-figure img {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 1rem;
}

.ee-figure figcaption {
  margin-top: 0.6em;
  font-size: 0.85rem;
  color: #5d6067;
  text-align: center;
}

.ee-shine-word {
  background: var(--ee-grad-gold);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  font-weight: 800;
}

.ee-main .ee-shine-word {
  background: linear-gradient(100deg, #6e4c0c 0%, #9a7524 40%, #b69748 55%, #7a5410 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.ee-placeholder {
  opacity: 0.45;
  font-style: italic;
}
`;

export const PostPreview: UserViewComponent = ({ document }) => {
  const doc = (document.displayed || {}) as PostDocument;
  const hasDraft = Boolean(document.draft);
  const isPublished = Boolean(document.published);
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [authorName, setAuthorName] = useState<string>('');
  const client = useClient({ apiVersion: '2024-01-01' });

  const authorRef = doc.author?._ref;
  useEffect(() => {
    let active = true;
    if (!authorRef) {
      setAuthorName('');
      return;
    }
    client
      .fetch<string | null>(`*[_id == $id][0].name`, { id: authorRef })
      .then((name) => {
        if (active) setAuthorName(name || '');
      })
      .catch(() => {
        if (active) setAuthorName('');
      });
    return () => {
      active = false;
    };
  }, [authorRef, client]);

  const coverSrc = imageUrl(doc.mainImage, 1600);
  const coverPos = doc.mainImage?.hotspot
    ? `${Math.round(doc.mainImage.hotspot.x * 100)}% ${Math.round(doc.mainImage.hotspot.y * 100)}%`
    : '50% 50%';
  const mins = useMemo(() => readingTime(doc.body), [doc.body]);
  const liveUrl = isPublished && doc.slug?.current ? `${SITE_URL}/resources/${doc.slug.current}/` : '';

  return (
    <div className="ee-preview-shell">
      <style>{PREVIEW_CSS}</style>

      <div className="ee-preview-bar">
        <div className="ee-preview-bar-group">
          {hasDraft ? (
            <span className="ee-badge ee-badge-draft">
              <span className="ee-dot" />
              Draft preview · updates live as you type
            </span>
          ) : isPublished ? (
            <span className="ee-badge ee-badge-live">
              <span className="ee-dot" />
              Published
            </span>
          ) : (
            <span className="ee-badge ee-badge-draft">
              <span className="ee-dot" />
              New article preview
            </span>
          )}
        </div>

        <div className="ee-preview-bar-group">
          <div className="ee-toggle" role="group" aria-label="Preview screen width">
            <button type="button" data-active={viewport === 'desktop'} onClick={() => setViewport('desktop')}>
              Desktop
            </button>
            <button type="button" data-active={viewport === 'mobile'} onClick={() => setViewport('mobile')}>
              Mobile
            </button>
          </div>
          {liveUrl && (
            <a className="ee-live-link" href={liveUrl} target="_blank" rel="noopener noreferrer">
              Live page ↗
            </a>
          )}
        </div>
      </div>

      <div className="ee-preview-scroll">
        <article className="ee-preview" data-viewport={viewport}>
          <header className="ee-hero">
            <div className="ee-wrap-narrow ee-head">
              <div className="ee-crumb">← Resources</div>
              {doc.topics && doc.topics.length > 0 && (
                <p className="ee-eyebrow">{doc.topics.join(' · ')}</p>
              )}
              <h1 className="ee-title">
                {doc.title ? (
                  highlightShine(doc.title, 'hero-title')
                ) : (
                  <span className="ee-placeholder">Add an article title…</span>
                )}
              </h1>
              <p className="ee-excerpt">
                {doc.excerpt ? (
                  doc.excerpt
                ) : (
                  <span className="ee-placeholder">Add a short summary in the Summary field…</span>
                )}
              </p>
              <p className="ee-meta">
                {authorName && <span className="ee-by">{authorName}</span>}
                <span>{formatDate(doc.publishedAt)}</span>
                <span>{mins} min read</span>
              </p>
            </div>

            <div className="ee-wrap ee-cover">
              {coverSrc ? (
                <img src={coverSrc} alt={doc.mainImage?.alt || ''} style={{ objectPosition: coverPos }} />
              ) : (
                <div className="ee-cover-empty">Main image will appear here</div>
              )}
            </div>
          </header>

          <div className="ee-main">
            <div className="ee-wrap-narrow">
              <div className="ee-prose">
                {doc.body && doc.body.length > 0 ? (
                  renderBody(doc.body)
                ) : (
                  <p className="ee-placeholder">Start writing in the Article field to see your formatting here…</p>
                )}
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
};
