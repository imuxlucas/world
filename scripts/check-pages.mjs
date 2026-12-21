import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = 'dist';
const entries = ['index.html', 'demos/lip-prompt/index.html', 'demos/tad-universal/index.html', 'stories/one-step/film/index.html'];
let checked = 0;
function asset(url) {
  const clean = decodeURIComponent(url.split(/[?#]/)[0]);
  const relative = clean.replace(/^\/world\//, '').replace(/^\//, '');
  const target = join(root, relative);
  assert(existsSync(target), `Missing published asset: ${url}`);
  if (statSync(target).isDirectory()) assert(existsSync(join(target, 'index.html')), `Missing entry: ${url}`);
  checked++;
}
for (const entry of entries) {
  const html = readFileSync(join(root, entry), 'utf8');
  assert(html.includes('/world/assets/'), `${entry} must use /world/`);
  for (const match of html.matchAll(/(?:src|href|poster|srcset)="(\/world\/[^"?#]+)(?:[^\"]*)"/g)) asset(match[1]);
}
assert(readdirSync(join(root, 'assets')).some(file => /^ams8-hero-.*\.glb$/.test(file)), 'Missing park aircraft');
const manifest = JSON.parse(readFileSync(join(root, 'assets/manifest.json'), 'utf8'));
for (const item of manifest.assets) {
  if (item.modelUrl) asset(item.modelUrl);
  if (['island','dog','link','craft','carousel'].includes(item.id)) asset(item.modelUrl.replace('model.glb', 'park.glb'));
  if (item.thumbnail) asset(item.thumbnail);
  if (item.id === 'link') asset(item.modelUrl.replace('model.glb', 'route.json'));
}
for (const [id, count] of [['o1', 3], ['o2', 4], ['o3', 4]]) {
  for (let i = 0; i < count; i++) asset(`/media/park-thumbnails/${id}-${i}.png`);
}
for (const file of readdirSync(join(root, 'assets')).filter(name => name.endsWith('.css'))) {
  const css = readFileSync(join(root, 'assets', file), 'utf8');
  for (const match of css.matchAll(/url\(["']?(\/world\/[^"')]+)["']?\)/g)) asset(match[1]);
}
for (let id = 1; id <= 3; id++) for (const state of ['before', 'after']) asset(`/demos/mobile-comparison/${id}${state}.png`);
for (let id = 1; id <= 7; id++) for (const state of ['before', 'after']) {
  asset(`/media/kr1-comparison/${id}${state}.${[1, 2, 4, 5].includes(id) ? 'gif' : 'png'}`);
  asset(`/media/kr1-comparison/${id}${state}-preview.jpg`);
}
for (const cover of ['ai-see', 'aha-moment', 'grok-bot']) asset(`/media/workflow-folder/${cover}.png`);
for (const file of ['paper-bg.png', '6.mp4', '9.mp4', 'wda-poster.png', 'iconic-heart-poster.png']) asset(`/media/workflow-finder/v2/${file}`);
for (const name of ['vr-2018', 'untitled-2021', 'exploration-2024']) {
  asset(`/media/portfolio-timeline/${name}.mp4`);
  asset(`/media/portfolio-timeline/${name}.jpg`);
}
for (const extension of ['pdf', 'jpg']) asset(`/media/portfolio-timeline/portfolio-2020.${extension}`);
for (let page = 1; page <= 29; page++) asset(`/media/portfolio-timeline/pages/page-${String(page).padStart(2, '0')}.jpg`);
const publicGuide = readFileSync(join(root, 'media/workflow-finder/resources/1.md'), 'utf8');
assert(!/^-\s*(?:密码|password|邮箱)\s*[:：]/im.test(publicGuide), 'Public guide contains login information');
assert(!/https?:\/\/\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\/admin/.test(publicGuide), 'Public guide contains an internal admin URL');
console.log(`Pages checks passed: ${entries.length} entries and ${checked} asset references.`);
