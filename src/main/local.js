// Scanning web files from your computer: a .zip of a site, or one or more .html files.
// Files are copied into the app's data folder (local/<id>/) and served to the scanner through the
// dslocal:// scheme, so relative links, styles, scripts and images work as they would on a server.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const store = require('./store');

const MAX_FILES = 20000;
const MAX_BYTES = 500 * 1024 * 1024;
const HTML = /\.html?$/i;
// Design files checked as they are: images and PDFs.
const IMAGE = /\.(png|jpe?g|webp|gif|avif|bmp|svg)$/i;
const PDF = /\.pdf$/i;
const DESIGN = /\.(png|jpe?g|webp|gif|avif|bmp|svg|pdf)$/i;
const UNSUPPORTED = /\.(tiff?|heic|heif|psd|ai|sketch|fig|xd|eps|raw)$/i;

const localRoot = () => store.p('local');

function newId(label) {
  const slug = String(label || 'files').toLowerCase().replace(/\.(zip|html?)$/i, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'files';
  return slug + '-' + crypto.randomBytes(3).toString('hex');
}

// Unzip safely: no paths outside the folder, no huge archives.
function extractZip(zipPath, dest) {
  const AdmZip = require('adm-zip');
  const zip = new AdmZip(zipPath);
  const entries = zip.getEntries();
  if (entries.length > MAX_FILES) throw new Error(`The zip has ${entries.length} files; the limit is ${MAX_FILES}.`);
  let total = 0;
  for (const e of entries) {
    if (e.isDirectory) continue;
    const name = e.entryName.replace(/\\/g, '/');
    if (/(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db)(\/|$)/.test(name)) continue;
    const out = path.resolve(dest, name);
    if (!out.startsWith(path.resolve(dest) + path.sep)) throw new Error(`The zip contains an unsafe path: ${name}`);
    total += e.header.size;
    if (total > MAX_BYTES) throw new Error('The zip unpacks to more than 500 MB.');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, e.getData());
  }
}

function walk(dir, base = dir, out = []) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, f.name);
    if (f.isDirectory()) { if (!/^(node_modules|\.git)$/.test(f.name)) walk(full, base, out); }
    else out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}

// If everything sits inside one top folder (common in zips), serve from that folder.
function siteRoot(dir) {
  let cur = dir;
  for (let i = 0; i < 3; i++) {
    const items = fs.readdirSync(cur).filter(n => !/^(__MACOSX|\.DS_Store)$/.test(n));
    if (items.length === 1 && fs.statSync(path.join(cur, items[0])).isDirectory()) cur = path.join(cur, items[0]); else break;
  }
  return cur;
}

// paths: files the user chose or dropped (.zip, .html, .htm, images, PDFs, or a folder).
function importFiles(paths) {
  if (!paths || !paths.length) throw new Error('No files chosen.');
  const bad = paths.filter(p => UNSUPPORTED.test(p));
  if (bad.length) throw new Error(`${path.basename(bad[0])} can't be opened here. Export it as PNG, JPEG or PDF and drop that instead.`);
  // only images and PDFs: check them as design files
  if (paths.every(p => DESIGN.test(p) && fs.statSync(p).isFile())) return importDesignFiles(paths);
  const first = path.basename(paths[0]);
  const label = paths.length === 1 ? first : `${first} + ${paths.length - 1} more`;
  const id = newId(first);
  const dest = path.join(localRoot(), id);
  fs.mkdirSync(dest, { recursive: true });
  for (const p of paths) {
    const st = fs.statSync(p);
    if (st.isDirectory()) fs.cpSync(p, path.join(dest, path.basename(p)), { recursive: true });
    else if (/\.zip$/i.test(p)) extractZip(p, paths.length === 1 ? dest : path.join(dest, path.basename(p, '.zip')));
    else if (HTML.test(p)) {
      fs.copyFileSync(p, path.join(dest, path.basename(p)));
      // bring along files the page links to with relative paths (styles, scripts, images) from the same folder
      copyNeighbours(p, dest);
    } else if (DESIGN.test(p)) fs.copyFileSync(p, path.join(dest, path.basename(p)));
    else throw new Error(`${path.basename(p)} can't be scanned. Drop a website (.zip or .html), images (PNG, JPEG, WebP, GIF, SVG) or PDFs.`);
  }
  // if everything sits in one top folder, lift it up so root-relative links (/css/site.css) resolve
  const rootDir = siteRoot(dest);
  if (rootDir !== dest) {
    const tmp = dest + '__lift';
    fs.renameSync(rootDir, tmp);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.renameSync(tmp, dest);
  }
  const files = walk(dest);
  const pages = files.filter(f => HTML.test(f));
  if (!pages.length) {
    // a zip or folder of images and PDFs, with no web pages in it
    const design = files.filter(f => DESIGN.test(f));
    if (design.length) return designResult(id, label, dest, design);
    throw new Error('No web pages, images or PDFs were found in those files.');
  }
  pages.sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b));
  const entry = pages.find(f => /^index\.html?$/i.test(f)) || pages[0];
  const toUrl = f => `dslocal://${id}/${f.split('/').map(encodeURIComponent).join('/')}`;
  // every page is handed to the crawler, so pages nothing links to are scanned too
  return { id, label, entry: toUrl(entry), seeds: pages.filter(f => f !== entry).map(toUrl), pages: pages.length, files: files.length };
}

function importDesignFiles(paths) {
  const first = path.basename(paths[0]);
  const label = paths.length === 1 ? first : `${first} + ${paths.length - 1} more`;
  const id = newId(first);
  const dest = path.join(localRoot(), id);
  fs.mkdirSync(dest, { recursive: true });
  const names = [];
  for (const p of paths) {
    let name = path.basename(p), k = 2;
    while (names.includes(name)) name = path.basename(p, path.extname(p)) + `-${k++}` + path.extname(p);
    fs.copyFileSync(p, path.join(dest, name));
    names.push(name);
  }
  return designResult(id, label, dest, names);
}

function designResult(id, label, dest, rels) {
  rels = rels.filter(f => DESIGN.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).slice(0, 300);
  const files = rels.map(rel => ({ rel, type: PDF.test(rel) ? 'pdf' : 'image', bytes: fs.statSync(path.join(dest, rel)).size }));
  return { kind: 'files', id, label, entry: `dslocal://${id}/`, files, pages: files.length, images: files.filter(f => f.type === 'image').length, pdfs: files.filter(f => f.type === 'pdf').length };
}

function copyNeighbours(htmlPath, dest) {
  const dir = path.dirname(htmlPath);
  const src = fs.readFileSync(htmlPath, 'utf8');
  const refs = new Set();
  for (const m of src.matchAll(/(?:src|href)\s*=\s*["']([^"'#?]+)["']/gi)) refs.add(m[1]);
  for (const m of src.matchAll(/url\(\s*["']?([^"')#?]+)["']?\s*\)/gi)) refs.add(m[1]);
  for (const r of refs) {
    if (/^([a-z]+:|\/\/|\/)/i.test(r)) continue;
    const from = path.resolve(dir, r), to = path.resolve(dest, r);
    if (!to.startsWith(path.resolve(dest) + path.sep) || !from.startsWith(dir + path.sep)) continue;
    try { if (fs.statSync(from).isFile() && fs.statSync(from).size < 50 * 1024 * 1024) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); } } catch (e) { /* missing file: the scan will report it */ }
  }
}


// Resolves a dslocal:// request to a file inside local/<id>/, or null.
function resolve(url) {
  const u = new URL(url);
  const id = u.hostname;
  if (!/^[a-z0-9-]+$/.test(id)) return null;
  const base = path.resolve(localRoot(), id);
  let rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
  let full = path.resolve(base, rel);
  if (full !== base && !full.startsWith(base + path.sep)) return null;
  try { if (fs.statSync(full).isDirectory()) full = path.join(full, 'index.html'); } catch (e) { /* not found */ }
  return fs.existsSync(full) ? full : null;
}

module.exports = { importFiles, resolve, extractZip, IMAGE, PDF, DESIGN };
