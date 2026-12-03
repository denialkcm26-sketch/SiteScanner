// Turns raw findings into issues, applies your saved decisions and works out the scores. No Electron here, so it can be tested on its own.
const crypto = require('crypto');
const { KINDS, CATEGORIES } = require('./defaults');

const hash = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

// One issue per page + kind + element, listing the screen sizes it shows up on.
function mergeFindings(pagePath, findings) {
  const map = new Map();
  for (const f of findings) {
    // AI findings can share an element (two typos in one paragraph): their wording keeps them apart
    const key = hash(pagePath + '|' + f.kind + '|' + f.sel + (f.ai ? '|' + (f.text || f.title || '') : ''));
    let it = map.get(key);
    if (!it) {
      it = { key, page: pagePath, kind: f.kind, sel: f.sel, gsel: f.gsel, text: f.text, where: f.where, detail: f.detail, css: f.css || null, fix: f.fix || (f.css ? 'css' : null), attr: f.attr, value: f.value, devices: [], perDevice: {} };
      for (const k of ['title', 'advice', 'source', 'ai']) if (f[k] != null) it[k] = f[k];
      map.set(key, it);
    }
    if (!it.devices.includes(f.device)) it.devices.push(f.device);
    it.perDevice[f.device] = { detail: f.detail, css: f.css || null, x: f.x, y: f.y, w: f.w, h: f.h };
  }
  return [...map.values()];
}

// Your decisions (resolved, ignored, AI fix) are kept per site and survive a re-scan.
function applyDecisions(issues, fixes) {
  return issues.map(i => {
    const d = fixes[i.key] || {};
    return { ...i, status: d.status || 'open', aiFix: d.aiFix || null, customCss: d.css || null };
  });
}

// The CSS to use for an issue on a device: your edit, then the AI's, then the engine's.
function fixCss(issue, device) {
  if (issue.customCss) return issue.customCss;
  if (issue.aiFix && issue.aiFix.css) return issue.aiFix.css;
  const pd = device && issue.perDevice[device];
  return (pd && pd.css) || issue.css || null;
}

// Score: each page starts at 100 and loses points for every open mistake (weighted by how much it hurts).
// The overall score is the average over pages. Resolved and ignored mistakes do not count.
function score(issues, pages) {
  const open = issues.filter(i => i.status === 'open');
  const byPage = {};
  for (const pg of pages) byPage[pg.path] = 0;
  for (const i of open) byPage[i.page] = (byPage[i.page] || 0) + (KINDS[i.kind] ? KINDS[i.kind].weight : 1) * (0.6 + 0.4 * Math.min(i.devices.length, 3) / 3);
  const pageScores = Object.fromEntries(Object.entries(byPage).map(([k, pen]) => [k, Math.round(100 * Math.exp(-pen / 45))]));
  const vals = Object.values(pageScores);
  const overall = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 100;
  const cats = Object.fromEntries(Object.keys(CATEGORIES).map(c => [c, 0]));
  for (const i of open) { const c = KINDS[i.kind] ? KINDS[i.kind].cat : 'layout'; cats[c]++; }
  return {
    overall, pageScores, categories: cats,
    open: open.length,
    resolved: issues.filter(i => i.status === 'resolved').length,
    ignored: issues.filter(i => i.status === 'ignored').length,
    total: issues.length
  };
}

module.exports = { hash, mergeFindings, applyDecisions, fixCss, score };
