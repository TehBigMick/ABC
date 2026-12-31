// Source checks for the static guides. Run from the project root with Node 22.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = file => fs.readFileSync(file, 'utf8');
const books = require('../_data/books.json');
const origin = 'https://' + read('CNAME').trim();
const pages = new Map();
const titles = new Set();
const guides = new Map();

for (const file of fs.readdirSync('.', { recursive: true })) {
  if (!file.endsWith('.html') || /^[_.]|^node_modules[\\/]/.test(file)) continue;
  const path = '/' + file.replaceAll('\\', '/').replace(/index\.html$/, '');
  const html = read(file);
  pages.set(path, html);
  if (html.includes('content="noindex"')) continue;
  for (const tag of [/<title>[^<]+<\/title>/g, /name="description"\s+content="[^"]+"/g,
    /rel="canonical"/g, /<main\b/g, /<h1\b/g]) {
    assert.equal(html.match(tag)?.length, 1, path + ' expected one ' + tag);
  }
  assert(html.includes('rel="canonical" href="' + origin + path + '"'), path);
  const title = html.match(/<title>([^<]+)/)[1];
  assert(!titles.has(title), title);
  titles.add(title);
}

for (const [path, html] of pages) {
  for (const [, href] of html.matchAll(/<a\s[^>]*?href="([^"]+)"/g)) {
    if (href.includes('{')) continue; // Liquid links checked via catalogue below.
    const url = new URL(href, origin + path);
    if (url.origin !== origin) continue;
    const target = pages.get(url.pathname.replace(/index\.html$/, ''));
    assert(target && (!url.hash || target.includes('id="' + url.hash.slice(1) + '"')), path + ' -> ' + href);
  }
}

for (const book of books) {
  const [path, fragment] = book.url.split('#');
  const html = pages.get(path);
  assert(html?.includes('id="' + fragment + '"'), book.url);
  if (guides.has(book.author)) assert.equal(guides.get(book.author), path);
  guides.set(book.author, path);
  const entities = [];
  for (const [, json] of html.matchAll(/<script[^>]+ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    JSON.parse(json, (_, value) => {
      if (value?.['@type']) entities.push(value);
      return value;
    });
  }
  const people = entities.filter(e => e['@type'] === 'Person');
  assert.equal(people.length, 1, path);
  const matches = entities.filter(e => e['@type'] === 'Book' && e['@id'] === origin + book.url);
  assert.equal(matches.length, 1, book.url);
  assert.equal(matches[0].url, origin + book.url);
  for (const work of entities.filter(e => e['@type'] === 'Book')) {
    assert(work.author && (work.author === people[0] ||
      (people[0]['@id'] && work.author['@id'] === people[0]['@id'])), work.name);
  }
}

// Mirror the sitemap's one-guide-per-author loop without a Jekyll installation.
const locations = [...read('sitemap.xml').matchAll(/<loc>([^<{]+)<\/loc>/g)].map(m => m[1]);
for (const path of guides.values()) locations.push(origin + path);
assert.equal(new Set(locations).size, locations.length);
const notice = pages.get('/lucy-score/');
assert(notice.includes('name="robots" content="noindex"'));
assert(!locations.includes(origin + '/lucy-score/'));
assert(notice.includes('href="/bella-andre/"'));
assert(!/<img\b|application\/ld\+json/i.test(notice), 'Keep the unavailable guide free of book content');
for (const location of locations) {
  assert(pages.get(location.slice(origin.length))?.includes('rel="canonical" href="' + location + '"'), location);
}
assert(read('robots.txt').includes('Sitemap: ' + origin + '/sitemap.xml'));
console.log(pages.size, 'pages,', guides.size, 'guides,', books.length, 'catalogue books,', locations.length, 'expected sitemap URLs');
