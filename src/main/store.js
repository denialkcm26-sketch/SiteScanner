// Everything the app saves lives in its data folder (app.getPath('userData')):
//   settings.json                       provider, models, scan defaults
//   secrets.json                        API keys, encrypted with safeStorage
//   sites/<host>/fixes.json             your resolve / ignore / AI-fix decisions for that site
//   sites/<host>/scans/<id>/scan.json   one scan: pages, issues, scores
//   sites/<host>/scans/<id>/shots/      full-page screenshots
//   sites/<host>/scans/<id>/review.json the AI review, when there is one
//   reports/<host>/                     exported CSS, Markdown and HTML reports
//   knowledge/                          cached text of your knowledge sources
const fs = require('fs');
const path = require('path');
const { DEFAULT_SETTINGS } = require('./defaults');

let ROOT = null;
function init(root) { ROOT = root; fs.mkdirSync(ROOT, { recursive: true }); }
const root = () => { if (!ROOT) throw new Error('store not initialised'); return ROOT; };
const p = (...parts) => path.join(root(), ...parts);

function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback; }
}
function writeJSON(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

// A folder-safe name for a site.
function siteKey(url) {
  const u = new URL(url);
  return (u.hostname.replace(/^www\./, '') + (u.port ? '_' + u.port : '')).replace(/[^a-z0-9._-]/gi, '_');
}

function getSettings() {
  const s = readJSON(p('settings.json'), {});
  return {
    ...DEFAULT_SETTINGS, ...s,
    models: { ...DEFAULT_SETTINGS.models, ...(s.models || {}) },
    bedrock: { ...DEFAULT_SETTINGS.bedrock, ...(s.bedrock || {}) },
    vertex: { ...DEFAULT_SETTINGS.vertex, ...(s.vertex || {}) },
    foundry: { ...DEFAULT_SETTINGS.foundry, ...(s.foundry || {}) }
  };
}
function saveSettings(patch) {
  const next = { ...getSettings(), ...patch };
  writeJSON(p('settings.json'), next);
  return next;
}

const scanDir = (site, id) => p('sites', site, 'scans', id);
function saveScan(scan) { writeJSON(path.join(scanDir(scan.site, scan.id), 'scan.json'), scan); }
function loadScan(site, id) { return readJSON(path.join(scanDir(site, id), 'scan.json'), null); }
function deleteScan(site, id) { fs.rmSync(scanDir(site, id), { recursive: true, force: true }); }

// Folders inside a folder, skipping hidden files Finder or Explorer add (.DS_Store, Thumbs.db, desktop.ini).
function subdirs(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => e.name);
  } catch (e) { return []; }
}
const isJunk = name => name.startsWith('.') || /^(Thumbs\.db|desktop\.ini)$/i.test(name);

function listScans() {
  const out = [];
  const sites = p('sites');
  if (!fs.existsSync(sites)) return out;
  for (const site of subdirs(sites)) {
    const dir = path.join(sites, site, 'scans');
    for (const id of subdirs(dir)) {
      let s; try { s = readJSON(path.join(dir, id, 'scan.json'), null); } catch (e) { s = null; }
      if (!s || typeof s !== 'object') continue;
      out.push({ site, id, url: s.url, label: s.label, kind: s.kind || 'web', startedAt: s.startedAt, finishedAt: s.finishedAt, pages: (s.pages || []).length, devices: s.devices, signedIn: s.signedIn, status: s.status, summary: s.summary || null, focus: s.focus ? (s.focus.title || 'custom') : null, hasReview: fs.existsSync(path.join(dir, id, 'review.json')) });
    }
  }
  return out.sort((a, b) => (b.startedAt || '').localeCompare(a.startedAt || ''));
}

function getFixes(site) { return readJSON(p('sites', site, 'fixes.json'), {}); }
function setFix(site, key, patch) {
  const all = getFixes(site);
  const next = { ...(all[key] || {}), ...patch, updatedAt: new Date().toISOString() };
  if (next.status === 'open' && !next.aiFix && !next.css) delete all[key]; else all[key] = next;
  writeJSON(p('sites', site, 'fixes.json'), all);
  return all[key] || { status: 'open' };
}

function getReview(site, id) { return readJSON(path.join(scanDir(site, id), 'review.json'), null); }
function saveReview(site, id, review) { writeJSON(path.join(scanDir(site, id), 'review.json'), review); }

const reportsDir = site => p('reports', site);
function listReports() {
  const out = [];
  const dir = p('reports');
  if (!fs.existsSync(dir)) return out;
  for (const site of subdirs(dir)) {
    let files = [];
    try { files = fs.readdirSync(path.join(dir, site)); } catch (e) { continue; }
    for (const f of files) {
      if (isJunk(f)) continue;
      const full = path.join(dir, site, f);
      let st; try { st = fs.statSync(full); } catch (e) { continue; }
      if (!st.isFile()) continue;
      out.push({ site, file: f, path: full, size: st.size, at: st.mtime.toISOString(), ext: path.extname(f).slice(1) });
    }
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

module.exports = { subdirs, isJunk, init, root, p, readJSON, writeJSON, siteKey, getSettings, saveSettings, scanDir, saveScan, loadScan, deleteScan, listScans, getFixes, setFix, getReview, saveReview, reportsDir, listReports };
