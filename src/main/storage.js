// Data and storage: how much space SiteScanner uses, and clearing parts of it.
// API keys (secrets.json), settings and your fix decisions (fixes.json) are never touched here.
const fs = require('fs');
const path = require('path');
const store = require('./store');
const knowledge = require('./knowledge');

function size(p) {
  let total = 0;
  let st; try { st = fs.lstatSync(p); } catch (e) { return 0; }
  if (st.isFile()) return st.size;
  if (!st.isDirectory()) return 0;
  for (const f of fs.readdirSync(p)) total += size(path.join(p, f));
  return total;
}

function scanDirs() {
  const out = [];
  const sites = store.p('sites');
  if (!fs.existsSync(sites)) return out;
  for (const site of fs.readdirSync(sites)) {
    const dir = path.join(sites, site, 'scans');
    if (!fs.existsSync(dir)) continue;
    for (const id of fs.readdirSync(dir)) out.push({ site, id, dir: path.join(dir, id) });
  }
  return out;
}

function usage() {
  const parts = {
    scans: scanDirs().reduce((a, s) => a + size(s.dir), 0),
    local: size(store.p('local')),
    knowledge: size(store.p('knowledge')),
    reports: size(store.p('reports'))
  };
  return { path: store.root(), parts, total: Object.values(parts).reduce((a, b) => a + b, 0), scans: scanDirs().length };
}

// what: 'oldScans' (older than 30 days), 'local' (imported web files), 'knowledge' (cached source text; sources stay listed)
function clear(what) {
  let removed = 0;
  if (what === 'oldScans') {
    const cutoff = Date.now() - 30 * 24 * 3600 * 1000;
    for (const s of scanDirs()) {
      const scan = store.loadScan(s.site, s.id);
      const t = scan ? Date.parse(scan.startedAt) : fs.statSync(s.dir).mtimeMs;
      if (t < cutoff && (!scan || scan.status !== 'running')) { fs.rmSync(s.dir, { recursive: true, force: true }); removed++; }
    }
  } else if (what === 'local') {
    const dir = store.p('local');
    if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) { fs.rmSync(path.join(dir, f), { recursive: true, force: true }); removed++; }
  } else if (what === 'knowledge') {
    const idx = knowledge.list();
    for (const s of idx) { fs.rmSync(store.p('knowledge', s.id + '.txt'), { force: true }); removed++; }
    store.writeJSON(store.p('knowledge', 'index.json'), idx.map(s => ({ ...s, status: 'new', chars: 0, fetchedAt: null, error: null })));
  } else throw new Error('Unknown item to clear.');
  return { removed };
}

module.exports = { usage, clear, size };
