// Knowledge sources: links to UX/UI principles, standards and laws.
// Each link is downloaded once, turned into plain readable text and cached in the data folder.
// For a review, the passages that best match the page's problems are picked and sent with it.
// Files can be added too (PDF, text, Markdown), and any of your own sources can be marked as brand guidelines:
// those are always sent first, so every AI check compares the design with them.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const store = require('./store');
const { DEFAULT_SOURCES, KIND_TERMS } = require('./defaults');

const DIR = () => store.p('knowledge');
const INDEX = () => path.join(DIR(), 'index.json');
const idFor = url => crypto.createHash('sha1').update(url).digest('hex').slice(0, 10);

// The default sources are built in: always listed first, in their own order, and they can't be removed.
// Anything the user adds comes after them and can be removed.
const fresh = s => ({ id: idFor(s.url), url: s.url, title: s.title, by: s.by, kind: kindOf(s.url), status: 'new', chars: 0, fetchedAt: null, error: null });
function list() {
  const old = store.readJSON(INDEX(), null) || [];
  const byId = new Map(old.map(s => [s.id, s]));
  const builtIn = DEFAULT_SOURCES.map(d => {
    const f = fresh(d), had = byId.get(f.id);
    return { ...(had || f), title: d.title, by: d.by, builtin: true };
  });
  const ids = new Set(builtIn.map(s => s.id));
  const own = old.filter(s => !ids.has(s.id)).map(s => ({ ...s, builtin: false }));
  const idx = [...builtIn, ...own];
  if (JSON.stringify(idx) !== JSON.stringify(old)) store.writeJSON(INDEX(), idx);
  return idx;
}
function save(idx) { store.writeJSON(INDEX(), idx); }
function update(id, patch) { const idx = list(); const i = idx.findIndex(s => s.id === id); if (i >= 0) { idx[i] = { ...idx[i], ...patch }; save(idx); return idx[i]; } return null; }

function kindOf(url) {
  const u = new URL(url);
  if (u.protocol === 'file:') return 'File';
  if (/^(www\.)?github\.com$/.test(u.hostname) && u.pathname.split('/').filter(Boolean).length >= 2) return 'Repo';
  if (/\.pdf$/i.test(u.pathname)) return 'PDF';
  return 'Web';
}

function add(url, title) {
  const u = new URL(url); // throws on a bad link
  if (!/^https?:$/.test(u.protocol)) throw new Error('Only http and https links can be added.');
  const idx = list();
  if (idx.some(s => s.url === u.href)) throw new Error('That link is already in your sources.');
  const s = { id: idFor(u.href), url: u.href, title: title || '', by: u.hostname.replace(/^www\./, ''), kind: kindOf(u.href), status: 'new', chars: 0, fetchedAt: null, error: null };
  idx.push(s); save(idx); return s;
}
// A file from this computer: read now, cached like a link. Re-reading picks up a newer copy at the same place.
async function readFile(file) {
  const buf = fs.readFileSync(file);
  if (/\.pdf$/i.test(file)) return readPdf(buf);
  return { title: '', text: buf.toString('utf8') };
}
async function addFile(file) {
  const { pathToFileURL } = require('url');
  const href = pathToFileURL(file).href;
  const idx = list();
  if (idx.some(s => s.url === href)) throw new Error(`${path.basename(file)} is already in your sources.`);
  if (!/\.(pdf|txt|md|markdown)$/i.test(file)) throw new Error('Add a PDF, a .txt or a .md file.');
  const out = await readFile(file);
  const body = tidy(out.text);
  if (body.length < 40) throw new Error(`Almost no readable text came out of ${path.basename(file)}. If it is a scanned PDF, add a version with real text.`);
  const s = { id: idFor(href), url: href, title: out.title || path.basename(file).replace(/\.[^.]+$/, ''), by: 'File on this computer', kind: 'File', status: 'ready', chars: body.length, fetchedAt: new Date().toISOString(), error: null, brand: /brand|guideline|style.?guide|identity/i.test(path.basename(file)) };
  fs.mkdirSync(DIR(), { recursive: true });
  fs.writeFileSync(path.join(DIR(), s.id + '.txt'), body);
  idx.push(s); save(idx); return s;
}
function setBrand(id, on) {
  const s = list().find(x => x.id === id);
  if (!s) throw new Error('Source not found.');
  if (s.builtin) throw new Error('Built-in sources are standards, not brand guidelines.');
  return update(id, { brand: !!on });
}
function remove(id) {
  const idx = list(), s = idx.find(x => x.id === id);
  if (s && s.builtin) throw new Error('Built-in sources are part of Argus and can’t be removed.');
  save(idx.filter(x => x.id !== id));
  fs.rmSync(path.join(DIR(), id + '.txt'), { force: true });
}
function text(id) { try { return fs.readFileSync(path.join(DIR(), id + '.txt'), 'utf8'); } catch (e) { return ''; } }

// ---------- fetching ----------
async function fetchOne(id) {
  const { net, BrowserWindow } = require('electron');
  const src = list().find(s => s.id === id);
  if (!src) throw new Error('Source not found.');
  update(id, { status: 'fetching', error: null });
  try {
    let out;
    if (src.kind === 'Repo') out = await fetchRepo(net, src.url);
    else if (src.kind === 'File') {
      const { fileURLToPath } = require('url');
      const file = fileURLToPath(src.url);
      if (!fs.existsSync(file)) throw new Error('The file is no longer where it was. The cached copy is gone too, so add the file again.');
      out = await readFile(file);
    }
    else {
      const res = await net.fetch(src.url, { redirect: 'follow', headers: { Accept: 'text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.8' } });
      if (!res.ok) throw new Error(`The site answered with HTTP ${res.status}.`);
      const type = res.headers.get('content-type') || '';
      if (/pdf/i.test(type) || src.kind === 'PDF') out = await readPdf(Buffer.from(await res.arrayBuffer()));
      else out = await readHtml(BrowserWindow, src.url);
    }
    const body = tidy(out.text);
    if (body.length < 200) throw new Error('Almost no readable text came back. The page may need a sign-in or block downloads.');
    fs.mkdirSync(DIR(), { recursive: true });
    fs.writeFileSync(path.join(DIR(), id + '.txt'), body);
    return update(id, { status: 'ready', title: src.title || out.title || src.url, chars: body.length, fetchedAt: new Date().toISOString(), error: null });
  } catch (e) {
    return update(id, { status: 'error', error: String(e.message || e) });
  }
}

async function fetchRepo(net, url) {
  const [owner, repo] = new URL(url).pathname.split('/').filter(Boolean);
  const res = await net.fetch(`https://api.github.com/repos/${owner}/${repo}/readme`, { headers: { Accept: 'application/vnd.github.raw', 'User-Agent': 'Argus' } });
  if (!res.ok) throw new Error(`GitHub answered with HTTP ${res.status} for this repository's README.`);
  const md = await res.text();
  return { title: `${owner}/${repo}`, text: md.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/<[^>]+>/g, ' ') };
}

async function readPdf(buf) {
  // pdf-parse 1.1.1; requiring the lib file directly skips its debug self-test
  const pdf = require('pdf-parse/lib/pdf-parse.js');
  const data = await pdf(buf);
  return { title: (data.info && data.info.Title) || '', text: data.text };
}

// Load the page in a hidden window (so pages built with JavaScript work too) and keep the main readable text.
async function readHtml(BrowserWindow, url) {
  const win = new BrowserWindow({ show: false, webPreferences: { partition: 'knowledge', contextIsolation: true, sandbox: true, javascript: true } });
  try {
    await Promise.race([win.loadURL(url), new Promise((_, rej) => setTimeout(() => rej(new Error('The page took too long to load.')), 40000))]);
    await new Promise(r => setTimeout(r, 1200));
    return await win.webContents.executeJavaScript(`(() => {
      const pick = document.querySelector('main, article, [role="main"], #main, #content, .content') || document.body;
      const c = pick.cloneNode(true);
      c.querySelectorAll('script,style,noscript,svg,nav,header,footer,aside,form,iframe,button,[role="navigation"],[aria-hidden="true"],.cookie,#cookie,[class*="cookie" i],[class*="newsletter" i]').forEach(e => e.remove());
      // keep headings visible in the text so passages carry their section names
      c.querySelectorAll('h1,h2,h3,h4').forEach(h => { h.textContent = '\\n\\n## ' + h.textContent.trim() + '\\n'; });
      document.body.appendChild(c); c.style.cssText = 'position:absolute;left:-99999px;top:0;width:900px';
      const t = c.innerText; c.remove();
      return { title: document.title, text: t };
    })()`);
  } finally { win.destroy(); }
}

function tidy(t) {
  return String(t || '').replace(/\r/g, '').replace(/[ \t ]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

// ---------- picking passages ----------
function chunk(textBody, size = 1400) {
  const paras = textBody.split(/\n{2,}/);
  const out = []; let cur = '', heading = '';
  for (const p of paras) {
    const h = p.match(/^##\s+(.+)/) || p.match(/^(\d+(\.\d+){1,4}\s+[^\n]{3,90})$/m);
    if (h) heading = h[1].trim().slice(0, 100);
    if ((cur + '\n\n' + p).length > size && cur) { out.push({ heading, text: cur.trim() }); cur = ''; }
    cur += (cur ? '\n\n' : '') + p;
    while (cur.length > size * 1.6) { out.push({ heading, text: cur.slice(0, size).trim() }); cur = cur.slice(size); }
  }
  if (cur.trim()) out.push({ heading, text: cur.trim() });
  return out;
}

const STOP = new Set('the a an and or of to in for on with is are be by as at this that it from your you can not'.split(' '));
const words = s => String(s).toLowerCase().split(/[^a-z0-9.:]+/).filter(w => w.length > 1 && !STOP.has(w));

// Terms describing what this page needs: from the kinds of mistakes found and the page outline.
function queryTerms(issues, outline) {
  const counts = {};
  for (const i of issues) counts[i.kind] = (counts[i.kind] || 0) + 1;
  const terms = new Map();
  for (const [k, n] of Object.entries(counts)) for (const t of (KIND_TERMS[k] || [])) terms.set(t.toLowerCase(), (terms.get(t.toLowerCase()) || 0) + 1 + Math.log(1 + n));
  // general UX themes every review touches
  for (const t of ['navigation', 'headings', 'consistent', 'user', 'usability', 'forms', 'labels', 'error', 'focus', 'keyboard', 'human-centred', 'evaluation', 'call to action', 'mobile']) terms.set(t, (terms.get(t) || 0) + 0.8);
  if (outline && outline.forms && outline.forms.length) for (const t of ['labels or instructions', 'input purpose', 'error identification', '3.3.2', '1.3.5', 'redundant entry', 'accessible authentication']) terms.set(t, (terms.get(t) || 0) + 1.2);
  return terms;
}

function score(passage, terms) {
  const low = passage.text.toLowerCase();
  let s = 0;
  for (const [t, w] of terms) {
    if (t.includes(' ') || /[.:]/.test(t)) { if (low.includes(t)) s += w * 2; }
    else { const m = low.match(new RegExp('\\b' + t.replace(/[-]/g, '\\-') + '\\b', 'g')); if (m) s += w * Math.min(m.length, 4); }
  }
  return s / Math.sqrt(1 + passage.text.length / 1000);
}

// Best passages across all ready sources, at least one from each source that has anything relevant, within a character budget.
function passages(issues, outline, budget = 40000) {
  const terms = queryTerms(issues, outline);
  const ready = list().filter(s => s.status === 'ready');
  const all = [];
  ready.forEach((s, si) => {
    const parts = chunk(text(s.id));
    parts.forEach((p, pi) => all.push({ sid: 'S' + (si + 1), source: s, heading: p.heading, text: p.text, score: score(p, terms), pi }));
  });
  const picked = [], used = new Set(); let size = 0;
  const take = p => { if (used.has(p) || size + p.text.length > budget) return false; picked.push(p); used.add(p); size += p.text.length; return true; };
  // brand guidelines go first, from the start of each document, up to about 40% of the budget
  const brandIds = new Set(ready.filter(s => s.brand && !s.builtin).map(s => s.id));
  const brandBudget = Math.min(16000, Math.round(budget * 0.4));
  for (const p of all.filter(p => brandIds.has(p.source.id))) { if (size + p.text.length > brandBudget) break; take(p); }
  const bySource = {};
  for (const p of all) if (p.score > 0 && (!bySource[p.sid] || p.score > bySource[p.sid].score)) bySource[p.sid] = p;
  Object.values(bySource).sort((a, b) => b.score - a.score).forEach(take);
  all.filter(p => p.score > 0).sort((a, b) => b.score - a.score).forEach(take);
  return {
    sources: ready.map((s, i) => ({ sid: 'S' + (i + 1), title: s.title, url: s.url })),
    passages: picked.map(p => ({ sid: p.sid, title: p.source.title, heading: p.heading, text: p.text })),
    brand: ready.map((s, i) => ({ sid: 'S' + (i + 1), title: s.title, brand: brandIds.has(s.id) })).filter(s => s.brand && picked.some(p => p.sid === s.sid)).map(({ sid, title }) => ({ sid, title }))
  };
}

module.exports = { list, add, addFile, setBrand, remove, fetchOne, text, chunk, queryTerms, passages, kindOf, tidy };
