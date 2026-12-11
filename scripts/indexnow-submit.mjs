// Tell Bing (and the other IndexNow search engines) which pages changed, without waiting for a crawl.
// Dry run by default. Send with: node scripts/indexnow-submit.mjs --apply
// Sends every page in sitemap.xml plus llms.txt, or only the addresses given as arguments.
// The key file in the site root (<key>.txt holding the same key) proves the site is ours; it is public by design.
import {readFileSync, readdirSync} from 'node:fs';

const root = new URL('..', import.meta.url);
const HOST = 'www.builderk.com';
export function indexNowKey() {
  for (const name of readdirSync(root)) {
    const m = /^([0-9a-f]{32})\.txt$/.exec(name);
    if (m && readFileSync(new URL(name, root), 'utf8').trim() === m[1]) return m[1];
  }
  throw new Error('IndexNow key file not found in the site root');
}
export function sitemapUrls() {
  const xml = readFileSync(new URL('sitemap.xml', root), 'utf8');
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim());
}
export function payload(urls = [...sitemapUrls(), `https://${HOST}/llms.txt`]) {
  const key = indexNowKey();
  const urlList = [...new Set(urls)].filter(u => { try { return new URL(u).host === HOST; } catch { return false; } });
  return {host: HOST, key, keyLocation: `https://${HOST}/${key}.txt`, urlList};
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const args = process.argv.slice(2), apply = args.includes('--apply');
  const given = args.filter(a => a.startsWith('https://'));
  const body = given.length ? payload(given) : payload();
  console.log(`${body.urlList.length} addresses on ${body.host}`);
  if (!apply) { console.log('DRY RUN, nothing sent. Add --apply to send.'); process.exit(0); }
  const live = await fetch(body.keyLocation);
  if (!live.ok || (await live.text()).trim() !== body.key) { console.error('STOP: the key file is not live yet at ' + body.keyLocation); process.exit(1); }
  const res = await fetch('https://api.indexnow.org/indexnow', {method: 'POST', headers: {'Content-Type': 'application/json; charset=utf-8'}, body: JSON.stringify(body)});
  console.log('IndexNow answered', res.status, res.statusText, (await res.text()).slice(0, 300));
  process.exit(res.status === 200 || res.status === 202 ? 0 : 1);
}
