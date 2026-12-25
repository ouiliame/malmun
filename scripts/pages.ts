/** The public copy at ouiliame.github.io/malmun: Yunpo at the root and a page for each French town, all on one build. `bun run site` writes ./site, and that folder is the gh-pages branch. */
import { cp, mkdir, rm } from 'node:fs/promises';
const at = 'https://ouiliame.github.io/malmun/', dist = 'packages/game/dist', out = 'site';
await rm(out, { recursive: true, force: true }); await mkdir(out); await cp(`${dist}/assets`, `${out}/assets`, { recursive: true }); await cp('assets/share.png', `${out}/share.png`);
const html = (await Bun.file(`${dist}/index.html`).text()).replace(/<meta name="claude:search"[^>]*>/, '');
const pages = [
  { path: '', title: 'Malmun · learn Korean by growing up in it', line: 'You wake up as a five-year-old in a Korean harbor town, and you have to ask for breakfast. Play it in your browser.' },
  { path: 'clervanne/', town: 'clervanne', title: 'Clervanne · live in a French town', line: 'You step off the train with a suitcase and €310, and you need a room, a meal and a job. Play it in your browser.' },
  { path: 'port-salvane/', town: 'salvane', title: 'Port-Salvane · live in a French port', line: 'You arrive in a canal town with a fish auction, where people settle quarrels by jousting from boats. Play it in your browser.' },
];
for (const { path, town, title, line } of pages) {
  const og = Object.entries({ type: 'website', title, description: line, url: at + path, image: `${at}share.png` }).map(([k, v]) => `<meta property="og:${k}" content="${v}">`).join('');
  await Bun.write(`${out}/${path}index.html`, html
    .replace('<html lang="en">', `<html lang="en" data-shared${town ? ` data-town="${town}" data-home="../"` : ''}>`)
    .replace(/<title>.*?<\/title>/, `<title>${title}</title><meta name="description" content="${line}"><link rel="canonical" href="${at + path}">${og}<meta name="twitter:card" content="summary_large_image">`)
    .replaceAll('"./assets/', town ? '"../assets/' : '"./assets/'));
}
