// What AI assistants and search crawlers read: llms.txt, robots.txt, Markdown copies and company data.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import handler, {toMarkdown, indexable, pageFile} from '../api/agent-markdown.js';

const root = new URL('..', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const SITE = 'https://www.builderk.com';
const pages = readdirSync(root).filter(name => name.endsWith('.html'));
const publicPages = pages.filter(name => indexable(read(name)));
const ld = page => [...read(page).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
const pageExists = path => existsSync(new URL(path + '.html', root)) || existsSync(new URL(path + '/index.html', root));

async function get(path, method = 'GET') {
  const res = {code: 0, headers: {}, body: '', setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, status(c) { this.code = c; return this; }, send(b) { this.body = b; return this; }};
  const cwd = process.cwd();
  process.chdir(fileURLToPath(root));
  try { await handler({method, query: {path}, url: '/api/agent-markdown?path=' + encodeURIComponent(path)}, res); } finally { process.chdir(cwd); }
  return res;
}

test('llms.txt names the company facts and links only to live public pages', () => {
  const guide = read('llms.txt');
  assert.match(guide, /^# BuilderK\n\n> /);
  for (const fact of ['Builders Knowledge Development Inc.', 'CGC1537163', '(239) 230 4868', 'info@builderk.com', '4700 Millenia Blvd, Ste 500, Orlando, FL 32839', 'not a lender'])
    assert.ok(guide.includes(fact), 'guide states: ' + fact);
  const links = [...guide.matchAll(/\]\((https:\/\/www\.builderk\.com[^)]*)\)/g)].map(m => m[1]);
  assert.ok(links.length >= 25);
  const sitemap = read('sitemap.xml');
  for (const link of links) {
    if (link === SITE + '/sitemap.xml') continue;
    const path = link === SITE + '/' ? 'index' : link.slice(SITE.length + 1);
    assert.ok(pageExists(path), 'page exists: ' + link);
    assert.ok(sitemap.includes('<loc>' + link + '</loc>'), 'sitemap lists: ' + link);
    const file = existsSync(new URL(path + '.html', root)) ? path + '.html' : path + '/index.html';
    assert.ok(indexable(read(file)), 'page is public: ' + link);
  }
});

test('llms.txt and the Markdown footer keep the approved wording', () => {
  const text = read('llms.txt') + toMarkdown(read('index.html')).markdown.split('\n---\n').pop();
  for (const banned of [/BuilderK LLC/i, /licensed (and|&) insured/i, /talk to a builder/i, /per square foot/i, /\$\s?\d/, /warranty/i, /site (walk|visit)/i, /we (lend|finance)/i, /[–—]/])
    assert.doesNotMatch(text, banned);
});

test('robots.txt keeps every public page open and points to the sitemap', () => {
  const robots = read('robots.txt').replace(/\r/g, '');
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Sitemap: https:\/\/www\.builderk\.com\/sitemap\.xml$/m);
  assert.doesNotMatch(robots, /^Disallow:/mi);
  for (const bot of ['OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'PerplexityBot', 'ClaudeBot', 'Claude-User', 'Google-Extended'])
    assert.match(robots, new RegExp('^User-agent: ' + bot + '$', 'm'));
  const groups = robots.split(/\n\s*\n/).filter(block => /^User-agent:/m.test(block));
  for (const group of groups) assert.match(group, /^Allow: \/$/m, 'every group allows the whole site');
});

test('vercel.json routes .md addresses to the Markdown function and ships the pages with it', () => {
  const config = JSON.parse(read('vercel.json'));
  assert.deepEqual(config.rewrites, [{source: '/(.+)\\.md', destination: '/api/agent-markdown?path=$1'}]);
  assert.equal(config.functions['api/agent-markdown.js'].includeFiles, '{*.html,referral-program/index.html}');
  const home = config.headers.find(rule => rule.source === '/');
  assert.match(home.headers.find(h => h.key === 'Link').value, /<\/llms\.txt>; rel="describedby".*<\/index\.md>; rel="alternate"; type="text\/markdown"/);
});

test('only plain root page names are accepted', () => {
  assert.equal(pageFile(''), 'index.html');
  assert.equal(pageFile('/financing.md'), 'financing.html');
  for (const bad of ['../api/webhook', 'intranet/camp', 'a.b', 'Financing', 'api%2Fwebhook', 'x'.repeat(200), '.env', 'index.html.html'])
    assert.equal(pageFile(bad), null, bad);
});

test('every public page has a clean Markdown copy', () => {
  assert.ok(publicPages.length >= 45);
  for (const name of publicPages) {
    const html = read(name), {markdown, title, canonical} = toMarkdown(html);
    const body = markdown.split('\n---\n')[1];
    assert.ok(title.length > 10 && markdown.includes('title: ' + JSON.stringify(title)), name + ' title');
    assert.ok(canonical.startsWith(SITE), name + ' canonical');
    assert.ok(body.length > 400, name + ' has content');
    assert.match(body, /^# \S/m, name + ' has a main heading');
    assert.doesNotMatch(body, /<\/?[a-zA-Z][^>\n]{0,60}>/, name + ' leaves no HTML tags');
    assert.doesNotMatch(body, /&(amp|nbsp|middot|copy|rsquo|[a-z]+);/, name + ' leaves no HTML entities');
    assert.doesNotMatch(body, /gtag\(|ttq\.|function\s*\(|addEventListener/, name + ' leaves no script code');
  }
});

test('Markdown copies carry the same words as the page, in reading order', () => {
  const contact = toMarkdown(read('contact.html')).markdown;
  assert.match(contact, /# Let's Talk About Your Build/);
  assert.match(contact, /\[Call \(239\) 230 4868\]\(tel:2392304868\)/);
  assert.match(contact, /- We schedule a 15 minute discovery call about your lot and goals/);
  assert.match(contact, /\[floor plans\]\(https:\/\/www\.builderk\.com\/floor-plans\)/);
  assert.doesNotMatch(contact, /name="|First name|required/i, 'the form itself is left out');
  const steps = toMarkdown(read('process.html')).markdown;
  assert.match(steps, /03 2 to 4 weeks\n\n### Choose & Customize Your Plan/);
  assert.doesNotMatch(steps, /032 to 4 weeks|1 2 3 4 5 6/);
});

test('the Markdown function serves public pages and refuses everything else', async () => {
  const home = await get('index');
  assert.equal(home.code, 200);
  assert.equal(home.headers['content-type'], 'text/markdown; charset=utf-8');
  assert.equal(home.headers['x-robots-tag'], 'noindex');
  assert.equal(home.headers.link, '<https://www.builderk.com/>; rel="canonical"');
  assert.match(home.body, /^---\ntitle: "Custom Home Builder in Florida/);
  assert.match((await get('financing')).body, /BuilderK is not a lender or mortgage broker/);
  assert.equal((await get('referral-program')).code, 200);
  for (const hidden of ['intranet', '404', 'selections-image-options', 'floor-plan-1450-sq-ft', '../package', 'api/webhook', 'no-such-page', 'intranet/camp'])
    assert.equal((await get(hidden)).code, 404, hidden);
  assert.equal((await get('index', 'POST')).code, 405);
  assert.equal((await get('index', 'HEAD')).body, '');
});

test('Home, Contact and About describe the same company', () => {
  const home = ld('index.html').find(block => block['@type'] === 'HomeBuilder');
  assert.equal(home['@id'], SITE + '/#organization');
  assert.equal(home.hasCredential.name, 'Florida Certified General Contractor, CGC1537163');
  assert.doesNotMatch(home.description, /financing|under one roof/i);
  assert.match(home.description, /not a lender/);
  for (const [page, type] of [['contact.html', 'ContactPage'], ['about.html', 'AboutPage']]) {
    const blocks = ld(page);
    assert.equal(blocks.length, 1, page + ' carries one data block');
    assert.equal(blocks[0]['@type'], type);
    assert.equal(blocks[0].url, SITE + '/' + page.replace('.html', ''));
    const company = blocks[0].mainEntity;
    for (const key of ['@type', '@id', 'name', 'legalName', 'telephone', 'email', 'address', 'areaServed'])
      assert.deepEqual(company[key], home[key], page + ' ' + key);
  }
  assert.equal(ld('contact.html')[0].mainEntity.contactPoint.telephone, home.telephone);
  assert.deepEqual(ld('about.html')[0].mainEntity.hasCredential, home.hasCredential);
});

test('the IndexNow key file proves the site to Bing and only our own pages are sent', async () => {
  const {indexNowKey, payload} = await import('../scripts/indexnow-submit.mjs');
  const key = indexNowKey();
  assert.match(key, /^[0-9a-f]{32}$/);
  assert.equal(read(key + '.txt'), key, 'the file holds the key and nothing else');
  const body = payload();
  assert.equal(body.keyLocation, SITE + '/' + key + '.txt');
  assert.ok(body.urlList.length >= 50 && body.urlList.includes(SITE + '/') && body.urlList.includes(SITE + '/llms.txt'));
  for (const url of body.urlList) assert.ok(url.startsWith(SITE + '/'), url);
  assert.deepEqual(payload(['https://example.com/x', SITE + '/faq']).urlList, [SITE + '/faq']);
});

test('old addresses Google still visits are sent to a live page', () => {
  const {redirects} = JSON.parse(read('vercel.json'));
  const to = source => (redirects.find(rule => rule.source === source) || {}).destination;
  for (const old of ['/home', '/Home', '/homepage', '/mo']) assert.equal(to(old), '/', old);
  assert.equal(to('/blog-questions-ask-before'), '/blog-questions-ask-before-hire-florida-builder');
  for (const rule of redirects) {
    assert.equal(rule.permanent, true, rule.source);
    if (rule.has) continue;
    const page = rule.destination === '/' ? 'index' : rule.destination.slice(1);
    assert.ok(pageExists(page), 'redirect target exists: ' + rule.destination);
    assert.ok(!pageExists(rule.source.slice(1)), 'a redirect never hides a real page: ' + rule.source);
  }
});

test('the default Vercel address sends every page to www.builderk.com', () => {
  const {redirects} = JSON.parse(read('vercel.json'));
  const host = [{type: 'host', value: 'builderk-website.vercel.app'}];
  const hostRules = redirects.filter(rule => rule.has);
  assert.deepEqual(hostRules, [
    {source: '/', has: host, destination: 'https://www.builderk.com/', permanent: true},
    {source: '/:path*', has: host, destination: 'https://www.builderk.com/:path*', permanent: true}
  ]);
  assert.deepEqual(redirects.slice(0, 2), hostRules, 'the host rules run before the page redirects');
});
