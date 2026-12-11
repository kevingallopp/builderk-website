// Markdown copy of a public page for AI agents: /financing.md, /index.md, and so on (see vercel.json rewrites).
// Read only. It converts the same HTML file the site serves, so the copy can never drift from the page.
// Only root level pages that search engines may index are served; everything else answers 404.
import {readFile} from 'node:fs/promises';
import path from 'node:path';

const ORIGIN = 'https://www.builderk.com';
const DROP = new Set(['script', 'style', 'svg', 'noscript', 'form', 'iframe', 'video', 'audio', 'canvas', 'template', 'select', 'button', 'nav', 'header', 'footer', 'dialog']);
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const BLOCK = new Set(['p', 'div', 'section', 'article', 'main', 'aside', 'ul', 'ol', 'dl', 'dt', 'dd', 'table', 'thead', 'tbody', 'figure', 'figcaption', 'blockquote', 'details', 'summary', 'address', 'pre']);
const ENTITIES = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', copy: '©', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', rarr: '→', larr: '←', times: '×', deg: '°', eacute: 'é', ntilde: 'ñ', frac12: '½', reg: '®', trade: '™', bull: '•'};

export function decode(text) {
  return String(text).replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (all, code) => {
    if (code[0] !== '#') return Object.hasOwn(ENTITIES, code) ? ENTITIES[code] : Object.hasOwn(ENTITIES, code.toLowerCase()) ? ENTITIES[code.toLowerCase()] : all;
    const n = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : all;
  });
}
const attr = (attrs, name) => { const m = new RegExp('(?:^|\\s)' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s"\'>]+))', 'i').exec(attrs || ''); return m ? decode(m[1] ?? m[2] ?? m[3] ?? '') : null; };
const meta = (html, re) => { const m = re.exec(html); return m ? decode(m[1] ?? m[2] ?? '').replace(/\s+/g, ' ').trim() : ''; };
const absolute = (href) => { try { return new URL(href, ORIGIN + '/').href; } catch { return ''; } };

// Which HTML file a request maps to, or null. Root level page names only: no folders, no dots, no traversal.
export function pageFile(raw) {
  let p = String(raw ?? '').trim().replace(/^\/+|\/+$/g, '').replace(/\.(md|html)$/i, '');
  if (p === '') p = 'index';
  return /^[a-z0-9][a-z0-9-]{0,120}$/.test(p) ? p + '.html' : null;
}
export const indexable = (html) => !/<meta[^>]+name\s*=\s*["']robots["'][^>]*content\s*=\s*["'][^"']*noindex/i.test(html) && !/<meta[^>]+content\s*=\s*["'][^"']*noindex[^"']*["'][^>]*name\s*=\s*["']robots["']/i.test(html);

export function toMarkdown(html) {
  const title = meta(html, /<title[^>]*>([\s\S]*?)<\/title>/i);
  const description = meta(html, /<meta[^>]+name\s*=\s*["']description["'][^>]*content\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const canonical = meta(html, /<link[^>]+rel\s*=\s*["']canonical["'][^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  let body = (/<main\b[\s\S]*<\/main>/i.exec(html) || /<body\b[\s\S]*<\/body>/i.exec(html) || [html])[0];
  body = body.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ');

  const out = [];
  const stack = []; // {name, skip, link, list}
  let skipping = 0;
  const emit = (s) => { if (!skipping) out.push(s); };
  // A link that wraps a whole card (image, heading, text) is written as the card followed by one plain link.
  const closeLink = (el) => {
    if (skipping) return;
    const inner = out.slice(el.start + 1).join('');
    if (!/\n\s*\S/.test(inner.trim())) return emit('](' + el.link + ')');
    out[el.start] = '';
    const heading = /#{1,6} ([^\n]+)/.exec(inner);
    const label = (heading ? heading[1] : inner.trim().split('\n')[0]).replace(/[\u0001\u0002[\]]/g, '').replace(/\(Image:[^)]*\)/g, '').trim().slice(0, 80) || 'Open page';
    emit('\n\n[' + label + '](' + el.link + ')\n\n');
  };
  const close = (el) => {
    if (el.skip) { skipping--; return; }
    if (/^h[1-6]$/.test(el.name) || BLOCK.has(el.name) || el.name === 'li' || el.name === 'tr') emit('\n\n');
    else if (el.name === 'a' && el.link) closeLink(el);
    else if (el.name === 'strong' || el.name === 'b') emit('\u0002');
    else if (el.name === 'td' || el.name === 'th') emit(' | ');
    else if (el.name === 'span' || el.name === 'small' || el.name === 'label' || el.name === 'time') emit(' '); // "03" + "2 to 4 weeks" must not read "032 to 4 weeks"
  };
  const token = /<\/([a-zA-Z][a-zA-Z0-9]*)\s*>|<([a-zA-Z][a-zA-Z0-9]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+|<)/g;
  for (let m; (m = token.exec(body));) {
    if (m[4] !== undefined) { emit(decode(m[4]).replace(/\s+/g, ' ')); continue; }
    if (m[1]) {
      const name = m[1].toLowerCase();
      const at = stack.map((e) => e.name).lastIndexOf(name);
      if (at >= 0) while (stack.length > at) close(stack.pop());
      continue;
    }
    const name = m[2].toLowerCase(), attrs = m[3] || '';
    if (name === 'br') { emit('\n'); continue; }
    if (name === 'hr') { emit('\n\n'); continue; }
    if (name === 'img') { const alt = (attr(attrs, 'alt') || '').replace(/\s+/g, ' ').trim(); if (alt.length >= 8 && !skipping) emit(' (Image: ' + alt.replace(/[()[\]]/g, '') + ') '); continue; }
    if (VOID.has(name) || /\/\s*$/.test(attrs) && name !== 'a') continue;
    const hidden = DROP.has(name) || /\baria-hidden\s*=\s*["']?true/i.test(attrs) || /(?:^|\s)hidden(?:\s|=|$)/i.test(attrs);
    const el = {name, skip: hidden, link: ''};
    if (hidden) { skipping++; stack.push(el); continue; }
    if (/^h[1-6]$/.test(name)) emit('\n\n' + '#'.repeat(Number(name[1])) + ' ');
    else if (name === 'li') emit('\n\n- ');
    else if (BLOCK.has(name) || name === 'tr') emit('\n\n');
    else if (name === 'strong' || name === 'b') emit('\u0001');
    else if (name === 'a') {
      const href = attr(attrs, 'href') || '';
      if (href && !/^(#|javascript:)/i.test(href)) { el.link = /^(tel:|mailto:)/i.test(href) ? href : absolute(href); if (el.link) { el.start = out.length; emit('['); } }
    }
    stack.push(el);
  }
  while (stack.length) close(stack.pop());

  const text = out.join('')
    .replace(/[ \t]+/g, ' ')
    .replace(/\u0001\s*\u0002/g, '').replace(/\u0001\s+/g, '\u0001').replace(/\s+\u0002/g, '\u0002')
    .replace(/([^\s([])\u0001/g, '$1 \u0001').replace(/\u0002(?=[^\s.,;:!?)\]])/g, '\u0002 ').replace(/[\u0001\u0002]/g, '**')
    .replace(/\[\s*\]\([^)]*\)/g, '')
    .replace(/\[\s+/g, '[').replace(/\s+\]\(/g, '](')
    .replace(/([A-Za-z0-9])\[(?=[^\]\n]*\]\()/g, '$1 [')
    .replace(/ +([,.;:!?])/g, '$1').replace(/\( +/g, '(').replace(/ +\)/g, ')')
    .replace(/(^|\n)- *(?=\n|$)/g, '$1')
    .split('\n').map((line) => line.trim()).join('\n')
    .replace(/\n(#{1,6})\n+/g, '\n$1 ')
    .replace(/\n-\n+/g, '\n- ')
    .replace(/\n{3,}/g, '\n\n').trim();
  const front = ['---', 'title: ' + JSON.stringify(title), 'description: ' + JSON.stringify(description), 'url: ' + (canonical || ORIGIN + '/'), 'site: BuilderK, custom home builder in Florida', '---'].join('\n');
  const foot = '---\nBuilderK (Builders Knowledge Development Inc.), Florida Certified General Contractor CGC1537163. Call (239) 230 4868, email info@builderk.com, or request a free consultation at ' + ORIGIN + '/contact. Site guide for AI assistants: ' + ORIGIN + '/llms.txt';
  return {title, description, canonical, markdown: front + '\n\n' + text + '\n\n' + foot + '\n'};
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET, HEAD'); return res.status(405).send('Method not allowed\n'); }
  let raw = req.query && req.query.path;
  if (Array.isArray(raw)) raw = raw.join('/');
  if (raw === undefined) { try { raw = new URL(req.url, ORIGIN).searchParams.get('path'); } catch { raw = ''; } }
  const missing = () => { res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300'); return res.status(404).send('# Not found\n\nThis page has no Markdown copy. See ' + ORIGIN + '/llms.txt for the pages BuilderK publishes.\n'); };
  const file = pageFile(raw);
  if (!file) return missing();
  let html;
  try { html = await readFile(path.join(process.cwd(), file), 'utf8'); }
  catch { try { html = await readFile(path.join(process.cwd(), file.replace(/\.html$/, ''), 'index.html'), 'utf8'); } catch { return missing(); } } // folder pages such as /referral-program
  if (!indexable(html)) return missing();
  const page = toMarkdown(html);
  if (page.canonical) res.setHeader('Link', '<' + page.canonical + '>; rel="canonical"');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(req.method === 'HEAD' ? '' : page.markdown);
}
