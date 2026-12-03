/* Argus (formerly SiteScanner): the app's screens. Plain JavaScript, no build step. Talks to the main process only through window.ds (preload.js). */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = $('#view');

const I = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M4 12h16"/>',
  review: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  knowledge: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  reports: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', right: '<path d="M9 6l6 6-6 6"/>', left: '<path d="M15 6l-6 6 6 6"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12l5 5 9-10"/>', eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  down: '<path d="M12 4v12M6 11l6 6 6-6M5 20h14"/>', link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', up: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  desktop: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>', ipad: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M11 18h2"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>', book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  chat: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 4V16h0A1.5 1.5 0 0 1 4 14.5z"/><path d="M8.5 9h7M8.5 12h4.5"/>',
  send: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8"/><path d="M12 17h.01" stroke-width="2.4"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  web: '<rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="M3 9h18"/><path d="M6 6.8h.01M8.5 6.8h.01M11 6.8h.01" stroke-width="2.4"/><path d="M7 13.5h6M7 16h10" opacity=".7"/>',
  argus: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4h0A2.5 2.5 0 0 1 4 13.5z"/><circle cx="12" cy="10" r="2.6"/><path d="M12 10h.01" stroke-width="2.6"/>',
  files: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', file: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>'
};
const svg = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || ''}</svg>`;
const COLORS = { layout: '#c76b00', text: '#e5484d', touch: '#7c4dff', media: '#0a64f0', icons: '#0f9488' };
const STATUS = { fails: ['Fails', '#e5484d'], at_risk: ['At risk', '#c76b00'], passes: ['Passes', '#0f9488'] };
const LEVEL = { high: '#e5484d', medium: '#c76b00', low: '#0f9488' };

const S = {
  info: null, screen: 'home', scans: [], current: null, data: null,
  filter: 'open', cat: null, page: null, device: null, mode: 'shot', selected: null, previews: {}, pendingPreview: null,
  running: null, log: [], reviewBusy: false, reviewErr: '', reviewPage: null,
  kb: [], kbOpen: {}, settings: null, secrets: {}, reports: [], fixBusy: null
};

const activity = [];
function note(msg, kind) {
  activity.unshift({ msg, kind: kind || 'info', at: new Date().toISOString() });
  activity.length = Math.min(activity.length, 30);
  const box = $('#activity');
  if (box.hidden) $('#unread').hidden = false; else renderActivity();
}
function renderActivity() {
  const col = { info: '#0a64f0', ok: '#0f9488', bad: '#e5484d' };
  $('#activity').innerHTML = `<h2>Notifications</h2>${activity.length ? `<ul>${activity.map(x => `<li><span class="dot" style="background:${col[x.kind]}"></span><span>${esc(x.msg)}<br><span class="lbl">${fmt(x.at)}</span></span></li>`).join('')}</ul>` : '<p class="mut" style="margin:0">Nothing yet. Finished scans, reviews and fetched sources show up here.</p>'}`;
}
function toast(msg, bad) {
  const t = $('#toast'); t.textContent = msg; t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.className = bad ? 'bad' : ''; }, bad ? 6000 : 2600);
}
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const fmt = iso => iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
const kindLabel = k => (S.info.kinds[k] ? S.info.kinds[k].label : k);
const catOf = k => (S.info.kinds[k] ? S.info.kinds[k].cat : 'layout');
const siteName = s => s.label || (s.url && s.url.startsWith('dslocal:') ? 'Local files' : (() => { try { return new URL(s.url).hostname.replace(/^www\./, ''); } catch (e) { return s.url; } })());
const asRule = (sel, css) => { const c = String(css || '').trim(); if (!c) return ''; return /\{[\s\S]*\}/.test(c) ? c : `${sel} { ${c} }`; };
function fixCss(i, dev) {
  if (i.customCss) return i.customCss;
  if (i.aiFix && i.aiFix.css) return i.aiFix.css;
  const pd = dev && i.perDevice[dev];
  return (pd && pd.css) || i.css || '';
}
async function guard(fn, el) {
  if (el) el.disabled = true;
  try { return await fn(); } catch (e) { toast(e.message || String(e), true); } finally { if (el) el.disabled = false; }
}

// ---------------- navigation ----------------
// History for the back and forward arrows: each entry is a screen plus the scan open at the time.
const H = { list: [], at: -1 };
function remember() {
  const e = { screen: S.screen, scan: S.current ? { ...S.current } : null };
  const cur = H.list[H.at];
  if (cur && cur.screen === e.screen && JSON.stringify(cur.scan) === JSON.stringify(e.scan)) return;
  H.list = H.list.slice(0, H.at + 1); H.list.push(e); H.at = H.list.length - 1;
  if (H.list.length > 60) { H.list.shift(); H.at--; }
}
async function travel(step) {
  const i = H.at + step;
  if (i < 0 || i >= H.list.length) return;
  const e = H.list[i];
  H.at = i;
  if (e.scan && (!S.current || S.current.site !== e.scan.site || S.current.id !== e.scan.id)) {
    try { await openScan(e.scan.site, e.scan.id, { screen: e.screen, travel: true }); return; }
    catch (err) { toast('That scan is no longer available.', true); }
  }
  go(e.screen, { travel: true });
}
const histNav = () => `<span class="histnav"><button type="button" class="hbtn" data-act="back" aria-label="Back" title="Back (${S.info && S.info.platform === 'darwin' ? '⌘[' : 'Ctrl+['})" ${H.at > 0 ? '' : 'disabled'}>${svg('left', 16)}</button><button type="button" class="hbtn" data-act="forward" aria-label="Forward" title="Forward (${S.info && S.info.platform === 'darwin' ? '⌘]' : 'Ctrl+]'})" ${H.at < H.list.length - 1 ? '' : 'disabled'}>${svg('right', 16)}</button></span>`;

function go(screen, opts = {}) {
  if (S.screen === 'scan' && screen !== 'scan') S.previews = {};
  S.screen = screen;
  $$('.nav').forEach(b => { const on = b.dataset.go === screen; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  if (!opts.travel) remember();
  render();
  view.scrollTop = 0;
}
function tintFor(screen) {
  if (screen === 'web' || screen === 'files' || screen === 'argus') return screen;
  if ((screen === 'scan' || screen === 'review') && S.data) return S.data.scan.kind === 'files' ? 'files' : 'web';
  return '';
}
function render() {
  const tint = tintFor(S.screen);
  if (tint) view.dataset.tint = tint; else delete view.dataset.tint;
  ({ home: renderDashboard, web: renderHome, files: renderFiles, argus: renderArgus, scan: renderScan, review: renderReview, knowledge: renderKnowledge, settings: renderSettings, reports: renderReports })[S.screen]();
}
const header = (title, sub, acts = '') => `<header class="head"><div class="headmain">${histNav()}<div style="min-width:0"><h1 class="title disp" title="${String(title).replace(/<[^>]*>/g, '')}">${title}</h1><p class="sub">${sub}</p></div></div><div class="acts">${acts}</div></header>`;
const providerPill = () => {
  const p = S.settings.provider, m = S.settings.models[p];
  return `<button class="pill" data-act="nav" data-to="settings"><span class="dot" style="background:${p === 'copy' ? '#c76b00' : '#0a64f0'}"></span>${esc(S.info.providers[p].label)}${m ? ' · ' + esc(m) : ''}</button>`;
};
const noScan = what => `<section class="card empty"><p class="disp" style="font-size:22px;color:var(--ink);margin:0 0 8px">No scan open</p><p>Scan a site or open a recent scan on Home to see ${what}.</p><button class="btn" data-act="nav" data-to="home">Go to Home</button></section>`;

// ---------------- home ----------------
function renderHome() {
  const s = S.settings;
  const devs = Object.entries(S.info.devices).filter(([, d]) => !d.file).map(([k, d]) => `<button type="button" class="pill ${s.devices.includes(k) ? 'on' : ''}" data-act="toggleDevice" data-dev="${k}" aria-pressed="${s.devices.includes(k)}">${svg(k, 16)}${esc(d.label)} ${d.width}</button>`).join('');
  const run = S.running;
  const webScans = S.scans.filter(x => x.kind !== 'files');
  const last = webScans.find(x => x.summary);
  const otherRun = run && run.kind === 'files';
  view.innerHTML = header('Websites', 'Scan any website or your own web files for design mistakes, and get UX advice grounded in your standards.', helpPill('web') + providerPill()) + `
  <div class="row">
    <section class="card hero">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:6px">${featureLogo('web', 40, 'hw')}<div class="eyebrow">Website scan</div></div>
      <h2 class="disp">Find the design mistakes on any page</h2>
      <p class="mut" style="margin:0 0 28px;font-size:16px;max-width:540px">Paste a link or drop your web files. A real browser opens every page at three screen sizes, marks each problem and suggests a fix.</p>
      <form class="urlform" id="urlform">
        <label for="url" class="sr">Website address</label>${svg('link')}
        <input id="url" type="text" inputmode="url" placeholder="https://example.com" autocomplete="url" spellcheck="false" ${run ? 'disabled' : ''}>
        <button class="btn" type="submit" ${run ? 'disabled' : ''}>Scan site ${svg('arrow', 18)}</button>
      </form>
      <div class="drop" id="drop">
        <span class="up">${svg('up')}</span>
        <span style="flex:1 1 220px;min-width:0"><span style="display:block;font-weight:600">Or scan a website from your computer</span><span class="lbl">Drop a .zip of a site or .html files here. Checking images or PDFs? Use <a href="#" data-act="nav" data-to="files">Design files</a>.</span></span>
        <button type="button" class="ghost" data-act="pickFiles" data-kind="web" ${run ? 'disabled' : ''}>Choose files</button>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:20px">
        ${devs}
        <label class="pill" style="cursor:default">Crawl <input id="limit" type="number" min="1" max="500" value="${s.crawlLimit}" style="width:52px;border:0;background:transparent;font:inherit;text-align:center" aria-label="Pages to crawl"> pages</label>
        <button type="button" class="pill" data-act="nav" data-to="settings">${svg('lock', 16)}${s.signins.length ? 'Signed in: ' + esc(s.signins.slice(0, 2).join(', ')) : 'Sign in to a site'}</button>
      </div>
      ${run && !otherRun ? progressBlock() : otherRun ? otherRunNote('files') : ''}
    </section>
    <section class="card" style="flex:1 1 320px;padding:30px;display:flex;flex-direction:column;gap:18px">
      ${last ? lastCard(last) : `<h2 class="h">Last scan</h2><p class="mut">Your website scans will show up here.</p>`}
    </section>
  </div>
  ${askCard('web')}
  ${recentList(webScans, 'Recent website scans', 'Site', 'Crawled', 'No website scans yet.')}`;
  $('#urlform').addEventListener('submit', e => { e.preventDefault(); startScan({ url: $('#url').value.trim() }); });
  $('#limit').addEventListener('change', e => saveSettings({ crawlLimit: +e.target.value }));
  wireDrop();
  wireAsk();
  const lg = $('#log'); if (lg) lg.scrollTop = lg.scrollHeight;
}
function wireDrop() {
  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, () => drop.classList.remove('over')));
  drop.addEventListener('drop', e => {
    e.preventDefault();
    if (S.running) return;
    const paths = [...e.dataTransfer.files].map(f => window.ds.local.pathFor(f)).filter(Boolean);
    if (paths.length) importAndScan(paths);
  });
}
// ---------------- home: the dashboard ----------------
function latestPerSite(list) {
  const seen = new Set(), out = [];
  for (const x of list) if (x.summary && !seen.has(x.site)) { seen.add(x.site); out.push(x); }
  return out;
}
function miniRow(x) {
  const sm = x.summary, name = siteName(x);
  return `<button class="inner mini" data-act="openScan" data-site="${esc(x.site)}" data-id="${esc(x.id)}">
    <span class="avatar">${x.kind === 'files' ? svg('files', 16) : esc(name[0].toUpperCase())}</span>
    <span style="min-width:0;flex:1"><span style="display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(name)}</span><span class="lbl">${plural(x.pages, 'page')} · ${fmt(x.startedAt)}${x.focus ? ' · focused' : ''}${x.status === 'running' ? ' · running' : ''}</span></span>
    <span style="display:flex;align-items:center;gap:6px;font-size:13px;white-space:nowrap"><span class="dot" style="background:#e5484d"></span>${sm ? sm.open : '–'}</span>
    <span class="disp" style="font-size:22px;min-width:40px;text-align:right;color:${sm && sm.overall < 70 ? '#c76b00' : '#0a64f0'}">${sm ? sm.overall : '–'}</span></button>`;
}
function renderDashboard() {
  const s = S.settings, run = S.running;
  const web = S.scans.filter(x => x.kind !== 'files'), files = S.scans.filter(x => x.kind === 'files');
  const latest = latestPerSite(S.scans);
  const sum = k => latest.reduce((n, x) => n + (x.summary[k] || 0), 0);
  const avg = latest.length ? Math.round(latest.reduce((n, x) => n + x.summary.overall, 0) / latest.length) : null;
  const cats = {}; latest.forEach(x => Object.entries(x.summary.categories || {}).forEach(([c, n]) => { cats[c] = (cats[c] || 0) + n; }));
  const maxCat = Math.max(1, ...Object.values(cats));
  const kbReady = S.kb.filter(k => k.status === 'ready').length;
  const hasAI = s.provider === 'copy' || Object.keys(S.secrets || {}).some(k => S.secrets[k]);
  const upd = S.update && S.update.latest && S.update.latest.available ? S.update.latest : null;
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const stat = (label, value, sub, color) => `<div class="card stat"><span class="lbl">${label}</span><span class="disp" style="font-size:40px;line-height:1.05;color:${color || 'var(--ink)'}">${value}</span><span class="lbl">${sub}</span></div>`;
  const statusRow = (ok, title, sub, to) => `<button class="inner statusrow" data-act="nav" data-to="${to}"><span class="dot" style="background:${ok ? '#0f9488' : '#c76b00'};width:10px;height:10px"></span><span style="flex:1;min-width:0;text-align:left"><b style="display:block;font-size:14px">${title}</b><span class="lbl">${sub}</span></span>${svg('right', 16)}</button>`;
  view.innerHTML = header(hello, 'What would you like Argus to look at today?', helpPill('start') + providerPill()) + `
  ${run ? `<section class="card dashrun" id="dashrun"><span class="spin"></span><span style="flex:1;min-width:0"><b style="display:block" id="drmsg">${esc(S.status || 'Starting…')}</b><span class="pbar" style="display:block;margin-top:10px"><i id="drbar" style="width:${S.pct || 0}%"></i></span></span><span class="disp ppct" id="drpct">${S.pct || 0}%</span><button class="pill sm" data-act="nav" data-to="${run.kind === 'files' ? 'files' : 'web'}">See details</button></section>` : ''}
  <div class="choose">
    <section class="card choice" data-tint="web">
      ${featureLogo('web', 56, 'dw')}
      <div><h2 class="disp" style="margin:0;font-size:24px">Scan a website</h2><p class="mut" style="margin:6px 0 0">Every page at desktop, iPad and phone sizes. Paste a link, or drop a .zip or .html files.</p></div>
      <form class="urlform" id="dashurl" style="margin:0">
        <label for="durl" class="sr">Website address</label>${svg('link')}
        <input id="durl" type="text" inputmode="url" placeholder="https://example.com" autocomplete="url" spellcheck="false" ${run ? 'disabled' : ''}>
        <button class="btn" type="submit" ${run ? 'disabled' : ''}>Scan ${svg('arrow', 18)}</button>
      </form>
      <div class="lbl" style="display:flex;flex-wrap:wrap;gap:6px 14px"><span>${s.devices.map(d => S.info.devices[d] ? S.info.devices[d].label : d).join(' · ')}</span><span>Up to ${s.crawlLimit} pages</span><a href="#" data-act="nav" data-to="web">More options</a></div>
    </section>
    <section class="card choice" data-tint="files">
      ${featureLogo('files', 56, 'df')}
      <div><h2 class="disp" style="margin:0;font-size:24px">Check design files</h2><p class="mut" style="margin:6px 0 0">Social posts, banners, posters, slides and PDFs. Every image and page marked with what's wrong.</p></div>
      <div class="drop" id="drop" style="margin:0">
        <span class="up">${svg('up')}</span>
        <span style="flex:1 1 160px;min-width:0"><span style="display:block;font-weight:600">Drop images or PDFs</span><span class="lbl">PNG, JPEG, WebP, SVG, PDF…</span></span>
        <button type="button" class="ghost" data-act="pickFiles" data-kind="design" ${run ? 'disabled' : ''}>Choose files</button>
      </div>
      <div class="lbl" style="display:flex;flex-wrap:wrap;gap:6px 14px"><span>AI design check ${s.aiFileCheck !== false && s.provider !== 'copy' ? 'on' : 'off'}</span><a href="#" data-act="nav" data-to="files">More options</a></div>
    </section>
  </div>
  ${askCard('home')}
  <div class="stats">
    ${stat('Average design score', avg == null ? '–' : avg, latest.length ? `from the latest scan of ${latest.length} ${latest.length === 1 ? 'site or file set' : 'sites and file sets'}` : 'run a scan to see it', avg != null && avg < 70 ? '#c76b00' : '#0a64f0')}
    ${stat('Open mistakes', latest.length ? sum('open') : '–', 'still to fix in your latest scans', '#e5484d')}
    ${stat('Fixed', latest.length ? sum('resolved') : '–', 'marked resolved', '#0f9488')}
    ${stat('Scans', S.scans.length, `${plural(web.length, 'website scan')} · ${plural(files.length, 'file check')}`)}
  </div>
  <div class="row">
    <section class="card" style="flex:1 1 380px;display:flex;flex-direction:column;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><h2 class="h" style="display:flex;align-items:center;gap:10px">${svg('web', 18)}Latest websites</h2>${web.length ? '<a href="#" data-act="nav" data-to="web">See all</a>' : ''}</div>
      ${web.length ? web.slice(0, 5).map(miniRow).join('') : '<p class="mut" style="margin:0">No website scans yet. Paste a link above to start.</p>'}
    </section>
    <section class="card" style="flex:1 1 380px;display:flex;flex-direction:column;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><h2 class="h" style="display:flex;align-items:center;gap:10px">${svg('files', 18)}Latest design files</h2>${files.length ? '<a href="#" data-act="nav" data-to="files">See all</a>' : ''}</div>
      ${files.length ? files.slice(0, 5).map(miniRow).join('') : '<p class="mut" style="margin:0">No design files checked yet. Drop images or PDFs above.</p>'}
    </section>
  </div>
  <div class="row">
    <section class="card" style="flex:1.4 1 420px;display:flex;flex-direction:column;gap:14px">
      <h2 class="h">Where the mistakes are</h2>
      <p class="lbl" style="margin:-6px 0 4px">Open mistakes by group, across the latest scan of each site and file set.</p>
      ${latest.length ? Object.entries(S.info.categories).map(([c, n]) => `<div style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;font-size:13px"><span style="display:flex;align-items:center;gap:8px"><span class="dot" style="background:${COLORS[c]}"></span>${esc(n)}</span><b>${cats[c] || 0}</b></div><div class="bar"><i style="width:${(cats[c] || 0) / maxCat * 100}%;background:${COLORS[c]}"></i></div></div>`).join('') : '<p class="mut" style="margin:0">Your first scan will fill this in.</p>'}
    </section>
    <section class="card" style="flex:1 1 320px;display:flex;flex-direction:column;gap:10px">
      <h2 class="h" style="margin-bottom:6px">Status</h2>
      ${statusRow(hasAI, s.provider === 'copy' ? 'AI: copy to Claude' : hasAI ? 'AI reviews ready' : 'Add an AI key', s.provider === 'copy' ? 'Reports are copied into a Claude chat' : hasAI ? `${esc(S.info.providers[s.provider].label)} · ${esc(s.models[s.provider] || '')}` : 'Needed for AI reviews and the AI design check', 'settings')}
      ${statusRow(kbReady === S.kb.length && S.kb.length > 0, 'Knowledge sources', `${kbReady} of ${S.kb.length} ready · ${S.kb.filter(k => k.builtin).length} built in`, 'knowledge')}
      ${statusRow(!upd, upd ? `Update to ${esc(upd.version)}` : 'Argus is up to date', upd ? 'Install it from Settings → Updates' : `Version ${esc(S.info.version || '')}`, 'settings')}
      ${statusRow(true, 'Saved reports', `${plural(S.reports.length, 'report')} exported`, 'reports')}
    </section>
  </div>`;
  $('#dashurl').addEventListener('submit', e => { e.preventDefault(); startScan({ url: $('#durl').value.trim() }); });
  wireDrop();
  wireAsk();
}

// Argus marks: a black glossy tile with frosted-glass layers stacked back to front.
// kind: 'argus' (the app: stacked lenses, an eye), 'web' (browser windows), 'files' (image cards), 'chat' (round bubbles)
// The glow inside the glass carries each area's tint.
const GLOW = { argus: ['#3b86ff', '#9cc2ff'], web: ['#12a0c2', '#8be3f3'], files: ['#49a62f', '#b6eb98'], chat: ['#3b86ff', '#9cc2ff'] };
function glassMark(kind, size, uid) {
  if (kind === 'argus') return argusGlass(size, uid);
  uid = String(uid || kind + Math.random().toString(36).slice(2, 7)).replace(/[^\w-]/g, '');
  const id = n => `${n}${uid}`;
  const [g1, g2] = GLOW[kind] || GLOW.argus;
  // three layers of the same shape: back (dim), middle (light), front (frosted glass)
  let back = '', mid = '', front = '', detail = '';
  if (kind === 'web') {
    const win = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 -${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1 -${r} -${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r} -${r}z`;
    back = win(22, 36, 30, 30, 6); mid = win(28, 31, 36, 38, 7); front = win(36, 26, 44, 48, 9);
    detail = `<path d="M36 37.5h44" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.2"/><circle cx="42" cy="31.8" r="1.7" fill="#1b1b1d" opacity=".55"/><circle cx="47.5" cy="31.8" r="1.7" fill="#1b1b1d" opacity=".4"/><circle cx="53" cy="31.8" r="1.7" fill="#1b1b1d" opacity=".3"/><rect x="42" y="45" width="24" height="3" rx="1.5" fill="#1b1b1d" opacity=".25"/><rect x="42" y="52" width="32" height="3" rx="1.5" fill="#1b1b1d" opacity=".18"/><rect x="42" y="59" width="18" height="3" rx="1.5" fill="#1b1b1d" opacity=".15"/>`;
  } else if (kind === 'files') {
    const card = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 -${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1 -${r} -${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r} -${r}z`;
    back = card(21, 37, 28, 28, 6); mid = card(27, 32, 34, 36, 7); front = card(35, 26, 46, 48, 10);
    detail = `<circle cx="68" cy="38" r="4.2" fill="#1b1b1d" opacity=".35"/><path d="M38 70l13-15c2-2 4-2 6 0l7 8 4-4c2-2 4-2 6 0l7 8v4c0 2-2 3-4 3H41c-2 0-3-1-3-2z" fill="#1b1b1d" opacity=".3"/>`;
  } else if (kind === 'chat') {
    // a round bubble with a soft tail at the lower left, one closed path (so it can be glass and a clip)
    const bub = (cx, cy, rx, ry) => {
      const P = a => [cx + rx * Math.cos(a * Math.PI / 180), cy + ry * Math.sin(a * Math.PI / 180)].map(v => v.toFixed(2)).join(' ');
      const tip = [(cx - 1.02 * rx).toFixed(2), (cy + 1.0 * ry).toFixed(2)].join(' ');
      return `M${P(158)}A${rx} ${ry} 0 1 1 ${P(118)}C${(cx - .62 * rx).toFixed(2)} ${(cy + .98 * ry).toFixed(2)} ${(cx - .82 * rx).toFixed(2)} ${(cy + 1.04 * ry).toFixed(2)} ${tip}C${(cx - .9 * rx).toFixed(2)} ${(cy + .8 * ry).toFixed(2)} ${(cx - .94 * rx).toFixed(2)} ${(cy + .58 * ry).toFixed(2)} ${P(158)}Z`;
    };
    back = bub(31, 45, 10, 9); mid = bub(42, 48, 15, 13.5); front = bub(60, 50, 23, 20.5);
    detail = `<circle cx="51" cy="49" r="2.7" fill="#1b1b1d" opacity=".42"/><circle cx="60" cy="49" r="2.7" fill="#1b1b1d" opacity=".32"/><circle cx="69" cy="49" r="2.7" fill="#1b1b1d" opacity=".24"/>`;
  } else {
    // Argus: stacked lenses, the front one an eye with an iris ring and pupil
    back = 'M34 50a10 10 0 1 1 -20 0a10 10 0 1 1 20 0z'; mid = 'M48 50a15 15 0 1 1 -30 0a15 15 0 1 1 30 0z'; front = 'M83 50a22 22 0 1 1 -44 0a22 22 0 1 1 44 0z';
    detail = `<circle cx="61" cy="50" r="10.5" fill="none" stroke="#1b1b1d" stroke-opacity=".42" stroke-width="3.2"/><circle cx="61" cy="50" r="4.2" fill="#1b1b1d" opacity=".5"/><circle cx="67.5" cy="42.5" r="2.4" fill="#ffffff" opacity=".9"/>`;
  }
  const defs = `
    <linearGradient id="${id('t')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2b2e"/><stop offset=".55" stop-color="#121213"/><stop offset="1" stop-color="#050506"/></linearGradient>
    <linearGradient id="${id('rim')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".42"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".08"/><stop offset="1" stop-color="#ffffff" stop-opacity=".22"/></linearGradient>
    <linearGradient id="${id('b')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a7a7f"/><stop offset="1" stop-color="#3c3c40"/></linearGradient>
    <linearGradient id="${id('m')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6e6e8"/><stop offset="1" stop-color="#9c9ca1"/></linearGradient>
    <linearGradient id="${id('f')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".72"/><stop offset=".5" stop-color="#f4f4f6" stop-opacity=".46"/><stop offset="1" stop-color="#d8d8dc" stop-opacity=".34"/></linearGradient>
    <linearGradient id="${id('fr')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffffff" stop-opacity=".35"/></linearGradient>
    <filter id="${id('s')}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
    <filter id="${id('s2')}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
    <radialGradient id="${id('tg')}" cx=".7" cy="1" r=".75"><stop offset="0" stop-color="${g1}" stop-opacity=".42"/><stop offset="1" stop-color="${g1}" stop-opacity="0"/></radialGradient>
    <clipPath id="${id('c')}"><rect width="100" height="100" rx="26"/></clipPath>
    <clipPath id="${id('fc')}"><path d="${front}"/></clipPath>`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true" class="gmark"><defs>${defs}</defs>
    <g clip-path="url(#${id('c')})">
      <rect width="100" height="100" fill="url(#${id('t')})"/>
      <rect width="100" height="100" fill="url(#${id('tg')})"/>
      <ellipse cx="50" cy="-14" rx="70" ry="30" fill="#ffffff" opacity=".035"/>
      <path d="${back}" fill="url(#${id('b')})" opacity=".85"/>
      <path d="${mid}" fill="url(#${id('m')})"/>
      <path d="${front}" fill="${g1}" opacity=".3" filter="url(#${id('s')})"/>
      <path d="${front}" fill="url(#${id('f')})"/>
      <g clip-path="url(#${id('fc')})">
        <ellipse cx="${kind === 'chat' ? 78 : 83}" cy="70" rx="14" ry="20" fill="${g1}" opacity=".9" filter="url(#${id('s')})"/>
        <ellipse cx="40" cy="27" rx="11" ry="8" fill="${g2}" opacity=".6" filter="url(#${id('s')})"/>
        <ellipse cx="60" cy="55" rx="7" ry="13" fill="#1b1b1d" opacity=".16" filter="url(#${id('s')})"/>
        ${detail}
      </g>
      <path d="${front}" fill="none" stroke="url(#${id('fr')})" stroke-width="1.4"/>
      <path d="${front}" fill="none" stroke="#ffffff" stroke-opacity=".9" stroke-width=".6" stroke-dasharray="26 400"/>
    </g>
    <rect x=".6" y=".6" width="98.8" height="98.8" rx="25.4" fill="none" stroke="url(#${id('rim')})" stroke-width="1.2"/>
    <rect x="2.2" y="2.2" width="95.6" height="95.6" rx="24" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="1"/>
  </svg>`;
}
function argusGlass(size, uid) {
  uid = String(uid || 'a' + Math.random().toString(36).slice(2, 7)).replace(/[^\w-]/g, '');
  const id = n => `${n}${uid}`;
  let dots = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    if (c === 2 && r === 1) continue;
    const x = 26 + c * 16, y = 26 + r * 16, o = .5 + .16 * ((c + r) % 3);
    dots += `<circle cx="${x}" cy="${y}" r="3.9" fill="url(#${id('bead')})" opacity="${o.toFixed(2)}"/><circle cx="${x}" cy="${y}" r="3.9" fill="none" stroke="#ffffff" stroke-opacity="${(o * .7).toFixed(2)}" stroke-width=".5"/><circle cx="${x - 1.2}" cy="${y - 1.3}" r="1.1" fill="#ffffff" opacity="${(o * .9).toFixed(2)}"/>`;
  }
  // the ring: a glass annulus, tinted light through it, a bright pupil
  const ring = 'M58 30a12 12 0 1 1 0 24a12 12 0 1 1 0-24zM58 36.2a5.8 5.8 0 1 0 0 11.6a5.8 5.8 0 1 0 0-11.6z';
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true" class="gmark"><defs>
    <linearGradient id="${id('t')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2b2e"/><stop offset=".55" stop-color="#121213"/><stop offset="1" stop-color="#050506"/></linearGradient>
    <radialGradient id="${id('tg')}" cx=".62" cy=".42" r=".6"><stop offset="0" stop-color="#3b86ff" stop-opacity=".34"/><stop offset="1" stop-color="#3b86ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="${id('rim')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".42"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".08"/><stop offset="1" stop-color="#ffffff" stop-opacity=".22"/></linearGradient>
    <linearGradient id="${id('bead')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".85"/><stop offset="1" stop-color="#cfd3da" stop-opacity=".35"/></linearGradient>
    <linearGradient id="${id('g')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".78"/><stop offset=".5" stop-color="#eef3ff" stop-opacity=".5"/><stop offset="1" stop-color="#cfdcff" stop-opacity=".38"/></linearGradient>
    <filter id="${id('s')}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
    <clipPath id="${id('c')}"><rect width="100" height="100" rx="26"/></clipPath>
    <clipPath id="${id('rc')}"><path d="${ring}" clip-rule="evenodd"/></clipPath>
  </defs>
  <g clip-path="url(#${id('c')})">
    <rect width="100" height="100" fill="url(#${id('t')})"/>
    <rect width="100" height="100" fill="url(#${id('tg')})"/>
    <ellipse cx="50" cy="-14" rx="70" ry="30" fill="#ffffff" opacity=".035"/>
    ${dots}
    <circle cx="58" cy="42" r="15" fill="#3b86ff" opacity=".35" filter="url(#${id('s')})"/>
    <path d="${ring}" fill="url(#${id('g')})" fill-rule="evenodd"/>
    <g clip-path="url(#${id('rc')})">
      <ellipse cx="66" cy="52" rx="9" ry="10" fill="#3b86ff" opacity=".95" filter="url(#${id('s')})"/>
      <ellipse cx="50" cy="32" rx="7" ry="5" fill="#9cc2ff" opacity=".6" filter="url(#${id('s')})"/>
    </g>
    <path d="${ring}" fill="none" fill-rule="evenodd" stroke="#ffffff" stroke-opacity=".85" stroke-width=".7"/>
    <circle cx="58" cy="42" r="3.7" fill="#ffffff"/>
  </g>
  <rect x=".6" y=".6" width="98.8" height="98.8" rx="25.4" fill="none" stroke="url(#${id('rim')})" stroke-width="1.2"/>
  <rect x="2.2" y="2.2" width="95.6" height="95.6" rx="24" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="1"/>
</svg>`;
}
// feature marks: Websites (browser windows), Design files (image cards), Ask Argus (round bubbles)
const featureLogo = (kind, size, uid) => glassMark(kind === 'argus' ? 'chat' : kind, size, uid);

// ---------------- Ask Argus: a focused scan from a request in plain words ----------------
// One conversation per place it lives: Home, Websites, Design files and the Ask Argus screen.
const ASK_EXAMPLES = {
  home: ['Only check typos and spelling', 'Find single words left alone on the last line', 'Check the spacing in the text', 'Are all the images sharp?', 'Just contrast and small text'],
  web: ['Only typos and spelling on my site', 'Are any headings ending with one word?', 'Check text spacing and long lines', 'Are buttons big enough on phones?', 'Find broken images and links'],
  files: ['Check this deck for typos', 'Is any text too small or too light?', 'Are the images sharp enough to print?', 'Is anything too close to the edge?', 'Check spacing and alignment'],
  argus: ['Only check typos and spelling', 'Find single words left alone on the last line', 'Check the spacing in the text', 'Are all the images sharp?', 'Is anything too close to the edge?', 'Just contrast and small text', 'Check headings and hierarchy', 'Are icons lined up?']
};
const ASK_INTRO = {
  home: 'Say what you want checked, and Argus looks only for that.',
  web: 'Attach a link and say what to look for on the site.',
  files: 'Attach images or PDFs and say what to look for.',
  argus: 'Attach a link or files, say what you want checked, and Argus looks only for that.'
};
const chatOf = ctx => (S.chats = S.chats || {})[ctx] || (S.chats[ctx] = { messages: [], plan: null, busy: false, att: { url: '', files: [] }, linkOpen: false, menu: false });
const fileName = p => String(p).split(/[\\/]/).pop();
function planChips(p) {
  const auto = p.kinds.map(k => `<span class="tag"><span class="dot" style="background:${COLORS[catOf(k)]}"></span>${esc(kindLabel(k))}</span>`).join('');
  const ai = p.ai.map(a => `<span class="tag aitag">${svg('review', 12)} ${esc(a)}</span>`).join('');
  return `${auto ? `<div class="plangroup"><span class="lbl">Automatic checks</span><div class="chips">${auto}</div></div>` : ''}${ai ? `<div class="plangroup"><span class="lbl">The AI will look for</span><div class="chips">${ai}</div></div>` : ''}`;
}
function attChips(c, sent) {
  const a = sent || c.att;
  const out = [];
  if (a.url) out.push(`<span class="attchip">${svg('link', 14)}<span>${esc(a.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48))}</span>${sent ? '' : '<button type="button" data-act="askUnattach" data-what="url" aria-label="Remove the link">' + svg('x', 12) + '</button>'}</span>`);
  (a.files || []).slice(0, 6).forEach((f, i) => out.push(`<span class="attchip">${svg(/\.(zip|html?)$/i.test(f) ? 'web' : 'files', 14)}<span>${esc(fileName(f).slice(0, 36))}</span>${sent ? '' : `<button type="button" data-act="askUnattach" data-what="file" data-i="${i}" aria-label="Remove ${esc(fileName(f))}">${svg('x', 12)}</button>`}</span>`));
  if ((a.files || []).length > 6) out.push(`<span class="attchip">+${a.files.length - 6} more</span>`);
  return out.join('');
}
function askCard(ctx, opts = {}) {
  const c = chatOf(ctx);
  const p = c.plan, ready = p && (p.kinds.length || p.ai.length), run = S.running;
  const lastAtt = [...c.messages].reverse().find(m => m.role === 'user' && m.att && (m.att.url || m.att.files.length));
  const target = ctx === 'web' ? 'website' : ctx === 'files' ? 'files' : p ? p.target : 'either';
  const mark = `<span class="who">${glassMark('argus', 26, 'w' + ctx)}</span>`;
  const thread = c.messages.map((m, i) => m.role === 'user'
    ? `<div class="bubble me">${m.att && (m.att.url || m.att.files.length) ? `<span class="chips" style="margin-bottom:6px">${attChips(c, m.att)}</span>` : ''}${esc(m.text)}</div>`
    : `<div class="bubble argus">${mark}<span>${esc(m.text)}${m.note ? `<span class="lbl" style="display:block;margin-top:6px">${esc(m.note)}</span>` : ''}${i === c.messages.length - 1 && ready ? planChips(p) : ''}</span></div>`).join('');
  // what the person can start: the attached link or files first, otherwise a field to add them
  let go = '';
  if (ready) {
    const att = lastAtt ? lastAtt.att : null;
    if (att && att.url) go += `<button type="button" class="btn" data-act="askGo" data-ctx="${ctx}" data-use="url" ${run ? 'disabled' : ''}>${svg('web', 18)}Scan ${esc(att.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0])} for this</button>`;
    if (att && att.files.length) go += `<button type="button" class="btn" data-act="askGo" data-ctx="${ctx}" data-use="files" ${run ? 'disabled' : ''}>${svg('files', 18)}Check ${att.files.length === 1 ? esc(fileName(att.files[0]).slice(0, 30)) : att.files.length + ' files'} for this</button>`;
    if (!go) {
      if (target !== 'files') go += `<form class="urlform askurl" data-ctx="${ctx}" style="margin:0;flex:1 1 320px"><label class="sr" for="aurl-${ctx}">Website address</label>${svg('link')}<input id="aurl-${ctx}" type="text" inputmode="url" placeholder="https://example.com" value="${esc(p.url || '')}" spellcheck="false" ${run ? 'disabled' : ''}><button class="btn" type="submit" ${run ? 'disabled' : ''}>Scan website ${svg('arrow', 18)}</button></form>`;
      if (target !== 'website') go += `<button type="button" class="${target === 'files' ? 'btn' : 'ghost'}" data-act="pickFiles" data-kind="design" data-focus="${ctx}" ${run ? 'disabled' : ''}>${svg('up', 18)}Choose images or PDFs</button>`;
    }
  }
  const attNow = attChips(c);
  return `<section class="card askcard ${opts.tall ? 'tall' : ''}" id="ask" data-ctx="${ctx}">
    ${opts.tall ? (c.messages.length ? `<div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl">Conversation</span><button type="button" class="linkbtn" data-act="askReset" data-ctx="${ctx}">Start over</button></div>` : `<div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;padding:34px 10px 10px">${featureLogo('argus', 72, 'big' + ctx)}<h2 class="disp" style="margin:6px 0 0;font-size:26px">What should Argus look for?</h2><p class="mut" style="margin:0;max-width:460px">Attach a link or files with the + button, then say what you want checked. Argus checks only that and leaves everything else out.</p></div>`) : `<div style="display:flex;align-items:center;gap:14px">
      ${featureLogo('argus', 44, 'h' + ctx)}
      <div style="flex:1;min-width:0"><h2 class="disp" style="margin:0;font-size:22px">Ask Argus</h2><p class="mut" style="margin:2px 0 0">${ASK_INTRO[ctx]}</p></div>
      ${c.messages.length ? `<button type="button" class="linkbtn" data-act="askReset" data-ctx="${ctx}">Start over</button>` : ''}
    </div>`}
    ${thread ? `<div class="thread" id="thread">${thread}${c.busy ? `<div class="bubble argus">${mark}<span><span class="spin"></span> <span class="mut">Working out what to check…</span></span></div>` : ''}</div>` : ''}
    ${go ? `<div class="asktarget">${go}</div>` : ''}
    <form class="askform" id="askform">
      <div class="askattach">
        <button type="button" class="attbtn" data-act="askMenu" data-ctx="${ctx}" aria-label="Attach a link or files" aria-expanded="${!!c.menu}" title="Attach a link or files">${svg('plus', 18)}</button>
        ${c.menu ? `<div class="attmenu" role="menu">
          ${ctx !== 'files' ? `<button type="button" role="menuitem" data-act="askLink" data-ctx="${ctx}">${svg('link', 16)}A link to a website</button>` : ''}
          ${ctx !== 'web' ? `<button type="button" role="menuitem" data-act="askFiles" data-ctx="${ctx}" data-kind="design">${svg('files', 16)}Images or PDFs</button>` : ''}
          ${ctx !== 'files' ? `<button type="button" role="menuitem" data-act="askFiles" data-ctx="${ctx}" data-kind="web">${svg('folder', 16)}Website files (.zip, .html)</button>` : ''}
        </div>` : ''}
      </div>
      <div class="askmain">
        ${attNow ? `<div class="chips">${attNow}</div>` : ''}
        ${c.linkOpen ? `<div class="linkrow"><label class="sr" for="asklink">Link</label><input id="asklink" type="text" inputmode="url" placeholder="Paste a link, e.g. example.com" spellcheck="false"><button type="button" class="pill sm" data-act="askLinkAdd" data-ctx="${ctx}">Add link</button></div>` : ''}
        <label for="askin" class="sr">What should Argus check?</label>
        <textarea id="askin" rows="1" placeholder="${c.messages.length ? 'Add or change something, e.g. “also check the images”' : ctx === 'files' ? 'e.g. “Check this deck for typos and lone words”' : ctx === 'web' ? 'e.g. “Only typos and spelling on this site”' : 'e.g. “Only check typos and words left alone on the last line”'}" ${c.busy ? 'disabled' : ''}></textarea>
      </div>
      <button class="btn sendbtn" type="submit" aria-label="Send" ${c.busy ? 'disabled' : ''}>${svg('send', 18)}</button>
    </form>
    ${c.messages.length ? '' : `<div class="chips">${ASK_EXAMPLES[ctx].slice(0, opts.tall ? 8 : 5).map(x => `<button type="button" class="pill sm" data-act="askExample" data-ctx="${ctx}" data-q="${esc(x)}">${esc(x)}</button>`).join('')}</div>`}
  </section>`;
}
async function askSend(ctx, text) {
  const c = chatOf(ctx);
  text = String(text || '').trim();
  const att = { url: c.att.url, files: c.att.files.slice() };
  if ((!text && !att.url && !att.files.length) || c.busy) return;
  if (!text) text = 'Check this';
  c.messages.push({ role: 'user', text, att }); c.busy = true; c.att = { url: '', files: [] }; c.linkOpen = false; c.menu = false; renderAsk();
  // the planner reads attachments as words, so a link means a website and files mean design files
  const words = m => m.text + (m.att && m.att.url ? `\n[Attached a link: ${m.att.url}]` : '') + (m.att && m.att.files.length ? `\n[Attached ${m.att.files.some(f => /\.(zip|html?)$/i.test(f)) ? 'website files' : 'images or PDFs'}: ${m.att.files.map(fileName).join(', ')}]` : '');
  const ctxNote = ctx === 'web' ? '\n[Checking a website]' : ctx === 'files' ? '\n[Checking images or PDFs]' : '';
  try {
    const r = await window.ds.focus.plan(c.messages.map((m, i) => ({ role: m.role, text: m.role === 'user' ? words(m) + (i === 0 ? ctxNote : '') : m.text })));
    c.plan = r.plan; c.messages.push({ role: 'argus', text: r.reply, note: r.note || '' });
  } catch (e) { c.messages.push({ role: 'argus', text: 'Something went wrong: ' + (e.message || e) }); }
  c.busy = false; renderAsk();
  const inp = $('#askin'); if (inp) inp.focus();
}
function renderAsk() {
  const box = $('#ask'); if (!box) return;
  const ctx = box.dataset.ctx, tall = box.classList.contains('tall');
  box.outerHTML = askCard(ctx, { tall });
  wireAsk();
  const t = $('#thread'); if (t) t.scrollTop = t.scrollHeight;
}
function wireAsk() {
  const f = $('#askform'); if (!f) return;
  const ctx = $('#ask').dataset.ctx, c = chatOf(ctx);
  const inp = $('#askin');
  const grow = () => { inp.style.height = 'auto'; inp.style.height = Math.min(140, inp.scrollHeight) + 'px'; };
  inp.addEventListener('input', grow);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); askSend(ctx, inp.value); } });
  f.addEventListener('submit', e => { e.preventDefault(); askSend(ctx, inp.value); });
  const link = $('#asklink');
  if (link) { link.focus(); link.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); actions.askLinkAdd({ dataset: { ctx } }); } else if (e.key === 'Escape') { c.linkOpen = false; renderAsk(); } }); }
  for (const u of document.querySelectorAll('.askurl')) u.addEventListener('submit', e => { e.preventDefault(); startScan({ url: u.querySelector('input').value.trim(), focus: c.plan }); });
  // files dropped on the chat are attached, ready to ask about
  const box = $('#ask');
  ['dragenter', 'dragover'].forEach(t => box.addEventListener(t, e => { e.preventDefault(); box.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => box.addEventListener(t, () => box.classList.remove('over')));
  box.addEventListener('drop', e => {
    e.preventDefault();
    const paths = [...e.dataTransfer.files].map(x => window.ds.local.pathFor(x)).filter(Boolean);
    if (paths.length) { c.att.files = c.att.files.concat(paths).slice(0, 300); renderAsk(); }
  });
}
function updateDash() {
  const box = $('#dashrun');
  if (!box) return render();
  $('#drmsg').textContent = S.status || 'Starting…';
  $('#drpct').textContent = (S.pct || 0) + '%';
  $('#drbar').style.width = (S.pct || 0) + '%';
}
const otherRunNote = where => `<div class="inner" style="margin-top:22px;padding:14px 18px;display:flex;align-items:center;gap:12px"><span class="spin"></span><span style="flex:1">${where === 'files' ? 'Checking design files' : 'Scanning a website'}: ${S.pct || 0}%</span><button class="pill sm" data-act="nav" data-to="${where}">See progress</button></div>`;
function recentList(list, title, col1, col2, empty) {
  return `<section class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px"><h2 class="h">${title}</h2></div>
    ${list.length ? `<div style="overflow-x:auto"><div style="min-width:760px;display:flex;flex-direction:column;gap:10px">
      <div class="lbl" style="display:grid;grid-template-columns:minmax(0,2.4fr) minmax(0,1fr) minmax(0,1fr) minmax(0,.8fr) minmax(0,1.2fr) 90px;gap:16px;padding:0 16px"><span>${col1}</span><span>${col2}</span><span>Open</span><span>Score</span><span>Scanned</span><span></span></div>
      ${list.slice(0, 30).map(recentRow).join('')}</div></div>` : `<p class="mut">${empty}</p>`}
  </section>`;
}

// ---------------- design files: images and PDFs ----------------
function renderFiles() {
  const s = S.settings, run = S.running;
  const fileScans = S.scans.filter(x => x.kind === 'files');
  const otherRun = run && run.kind !== 'files';
  const ai = s.aiFileCheck !== false && s.provider !== 'copy';
  view.innerHTML = header('Design files', 'Check social posts, banners, posters, slides and PDFs for design mistakes before they go out.', helpPill('files') + providerPill()) + `
  <div class="row">
    <section class="card hero">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:6px">${featureLogo('files', 40, 'hf')}<div class="eyebrow">Design file check</div></div>
      <h2 class="disp">Find the mistakes in any image or PDF</h2>
      <p class="mut" style="margin:0 0 24px;font-size:16px;max-width:560px">Drop your files and every image and PDF page is marked with what's wrong: contrast, tiny text, cramped edges, low resolution, overlaps and more.</p>
      <div class="drop drop-lg" id="drop">
        <span class="up">${svg('files')}</span>
        <span style="flex:1 1 240px;min-width:0"><span style="display:block;font-weight:600;font-size:16px">Drop images or PDFs here</span><span class="lbl">PNG, JPEG, WebP, GIF, AVIF, BMP, SVG and PDF, or a .zip of them. Up to 300 files; PDFs up to 200 pages each.</span></span>
        <button type="button" class="btn" data-act="pickFiles" data-kind="design" ${run ? 'disabled' : ''}>${svg('up', 18)}Choose files</button>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:20px;align-items:center">
        <button type="button" class="pill ${ai ? 'on' : ''}" data-act="toggleFileAI" aria-pressed="${ai}" ${s.provider === 'copy' ? 'disabled title="Set up an AI provider in Settings first"' : ''}>${svg('review', 16)}AI design check ${ai ? 'on' : 'off'}</button>
        <span class="lbl">${ai ? `Also checks alignment, spacing, hierarchy and typos on up to ${s.aiFilePages || 20} pages, with ${esc(S.info.providers[s.provider].label)}.` : s.provider === 'copy' ? 'Add an AI key in Settings to also check alignment, spacing, hierarchy and typos.' : 'Only the automatic checks will run.'}</span>
      </div>
      ${run && !otherRun ? progressBlock() : otherRun ? otherRunNote('web') : ''}
    </section>
    <section class="card" style="flex:1 1 320px;padding:30px;display:flex;flex-direction:column;gap:16px">
      <h2 class="h">What gets checked</h2>
      ${[['Text', '#E5484D', 'Low contrast against its background, text too small to read'], ['Layout', '#C76B00', 'Content cramped against the edge, overlapping text, long lines, mixed page sizes'], ['Images', '#0A64F0', 'Low resolution for the size it is shown at, heavy files'], ['With AI', '#7C4DFF', 'Alignment, spacing, hierarchy, typos and inconsistent styles']].map(([t, c, d]) => `<div style="display:flex;gap:12px"><span class="dot" style="background:${c};margin-top:7px"></span><span><b style="display:block;font-size:14px">${t}</b><span class="mut" style="font-size:13px">${d}</span></span></div>`).join('')}
      <p class="lbl" style="margin:auto 0 0">TIFF, HEIC, PSD, Figma and Sketch files: export them as PNG, JPEG or PDF first.</p>
    </section>
  </div>
  ${askCard('files')}
  ${recentList(fileScans, 'Recent design file checks', 'Files', 'Pages', 'No design files checked yet.')}`;
  wireDrop();
  wireAsk();
  const lg = $('#log'); if (lg) lg.scrollTop = lg.scrollHeight;
}

// ---------------- Ask Argus on its own screen ----------------
function renderArgus() {
  const focused = S.scans.filter(x => x.focus);
  const run = S.running;
  view.innerHTML = header('Ask Argus', 'Attach a link or files, say what you want checked, and Argus looks only for that.', helpPill('argus') + providerPill()) + `
  ${run ? `<section class="card dashrun" id="dashrun"><span class="spin"></span><span style="flex:1;min-width:0"><b style="display:block" id="drmsg">${esc(S.status || 'Starting…')}</b><span class="pbar" style="display:block;margin-top:10px"><i id="drbar" style="width:${S.pct || 0}%"></i></span></span><span class="disp ppct" id="drpct">${S.pct || 0}%</span><button class="pill sm" data-act="nav" data-to="${run.kind === 'files' ? 'files' : 'web'}">See details</button></section>` : ''}
  <div class="row">
    <div style="flex:2 1 560px;min-width:0;display:flex">${askCard('argus', { tall: true })}</div>
    <aside style="flex:1 1 300px;min-width:0;display:flex;flex-direction:column;gap:22px">
      <section class="card" style="display:flex;flex-direction:column;gap:14px">
        <h2 class="h">What you can ask for</h2>
        ${[['Text', '#E5484D', 'Typos and spelling, lone words at the end of a line, capitalisation, text too small or too light'], ['Spacing and layout', '#C76B00', 'Uneven spacing, alignment, things too close to the edge, overlaps, text cut off'], ['Images', '#0A64F0', 'Blurry or stretched images, low resolution, missing alt text, broken images'], ['Touch and links', '#7C4DFF', 'Buttons too small for a finger, broken links'], ['Icons', '#0F9488', 'Icons off-centre, out of line or a different size from the rest']].map(([t, c, d]) => `<div style="display:flex;gap:12px"><span class="dot" style="background:${c};margin-top:7px"></span><span><b style="display:block;font-size:14px">${t}</b><span class="mut" style="font-size:13px">${d}</span></span></div>`).join('')}
        <p class="lbl" style="margin:0">With an AI key, Argus can also look for almost anything you describe. Without one, it uses the automatic checks.</p>
      </section>
      <section class="card" style="display:flex;flex-direction:column;gap:10px">
        <h2 class="h" style="margin-bottom:6px">Recent focused scans</h2>
        ${focused.length ? focused.slice(0, 6).map(miniRow).join('') : '<p class="mut" style="margin:0">Focused scans you run will show up here.</p>'}
      </section>
    </aside>
  </div>`;
  wireAsk();
}
// Scan progress: a bar with the percentage, and the step-by-step log folded away under "Details".
function progressBlock() {
  const pct = S.pct || 0;
  const msg = S.status || 'Starting…';
  return `<div class="progress" id="scanprog">
    <div style="display:flex;align-items:center;gap:12px">
      <b class="pmsg" id="pmsg" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(msg)}</b>
      <span class="disp ppct" id="ppct">${pct}%</span>
      <button class="ghost danger" data-act="cancelScan">Stop</button>
    </div>
    <div class="pbar" role="progressbar" aria-label="Scan progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" id="pbar"><i style="width:${pct}%"></i></div>
    <button type="button" class="disclose" data-act="toggleLog" aria-expanded="${!!S.showLog}" aria-controls="log">${svg('right', 14)}${S.showLog ? 'Hide details' : 'Show details'}${S.errs ? ` <span class="tag" style="margin-left:6px">${plural(S.errs, 'problem')}</span>` : ''}</button>
    <div class="log" id="log" ${S.showLog ? '' : 'hidden'}>${S.log.slice(-80).map(esc).join('<br>')}</div>
  </div>`;
}
// Update the progress block in place, so the bar moves smoothly and the open log keeps its scroll position.
function updateProgress() {
  if (S.screen === 'home' || S.screen === 'argus') return updateDash();
  if (S.screen !== 'web' && S.screen !== 'files') return;
  const box = $('#scanprog');
  if (!box) return render();
  const pct = S.pct || 0;
  $('#ppct').textContent = pct + '%';
  $('#pmsg').textContent = S.status || 'Starting…';
  const bar = $('#pbar'); bar.setAttribute('aria-valuenow', pct); bar.firstElementChild.style.width = pct + '%';
  const lg = $('#log');
  const atEnd = lg.scrollTop + lg.clientHeight >= lg.scrollHeight - 8;
  lg.innerHTML = S.log.slice(-80).map(esc).join('<br>');
  if (atEnd) lg.scrollTop = lg.scrollHeight;
  const dis = box.querySelector('.disclose');
  dis.innerHTML = `${svg('right', 14)}${S.showLog ? 'Hide details' : 'Show details'}${S.errs ? ` <span class="tag" style="margin-left:6px">${plural(S.errs, 'problem')}</span>` : ''}`;
}
function lastCard(x) {
  const sm = x.summary;
  const max = Math.max(1, ...Object.values(sm.categories));
  return `<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="h">Last scan</h2><span class="tag">${esc(siteName(x))}</span></div>
  <div style="display:flex;align-items:flex-end;gap:14px"><span class="disp" style="font-size:78px;line-height:.9;color:var(--tint, #0a64f0)">${sm.overall}</span><span class="mut" style="padding-bottom:8px">design score<br>${plural(sm.open, 'open mistake')} on ${plural(x.pages, 'page')}</span></div>
  ${Object.entries(S.info.categories).map(([c, n]) => `<div style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;font-size:13px"><span style="display:flex;align-items:center;gap:8px"><span class="dot" style="background:${COLORS[c]}"></span>${esc(n)}</span><b>${sm.categories[c] || 0}</b></div><div class="bar"><i style="width:${(sm.categories[c] || 0) / max * 100}%;background:${COLORS[c]}"></i></div></div>`).join('')}
  <button class="ghost" style="margin-top:auto" data-act="openScan" data-site="${esc(x.site)}" data-id="${esc(x.id)}">${svg('scan', 18)}Open results</button>`;
}
function recentRow(x) {
  const sm = x.summary;
  const name = siteName(x);
  return `<button class="inner recent" data-act="openScan" data-site="${esc(x.site)}" data-id="${esc(x.id)}">
    <span style="display:flex;align-items:center;gap:14px;min-width:0"><span class="avatar">${esc(name[0].toUpperCase())}</span><span style="min-width:0"><span style="display:block;font-weight:600;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(name)}</span><span class="lbl">${x.kind === 'files' ? 'Images and PDFs' : x.url.startsWith('dslocal:') ? 'Local files' : x.signedIn ? 'Signed in' : 'Public site'}${x.status === 'running' ? ' · running' : x.status === 'cancelled' ? ' · stopped early' : ''}${x.focus ? ' · focused: ' + esc(x.focus) : ''}${x.hasReview ? ' · AI review' : ''}</span></span></span>
    <span>${plural(x.pages, 'page')}</span>
    <span style="display:flex;align-items:center;gap:8px"><span class="dot" style="background:#e5484d"></span>${sm ? sm.open : '–'} open</span>
    <span class="disp" style="font-size:22px;color:${sm && sm.overall < 70 ? '#c76b00' : '#0a64f0'}">${sm ? sm.overall : '–'}</span>
    <span class="mut" style="font-size:13px">${fmt(x.startedAt)}</span>
    <span style="justify-self:end;color:var(--mut)">${svg('right')}</span></button>`;
}

async function startScan(opts) {
  if (!opts.url && !opts.seeds && !opts.files) return toast('Paste a web address first.', true);
  let url = opts.url;
  if (url && !/^(https?|dslocal):\/\//i.test(url)) url = 'https://' + url;
  const limit = +($('#limit') ? $('#limit').value : S.settings.crawlLimit);
  await guard(async () => {
    const r = await window.ds.scan.start({ ...opts, url, limit: opts.limit || limit, devices: S.settings.devices });
    S.running = { ...r, kind: opts.files ? 'files' : 'web' }; S.log = ['Starting…']; S.pct = 0; S.status = 'Starting…'; S.errs = 0;
    if (opts.files && S.screen !== 'files') go('files'); else if (!opts.files && S.screen !== 'web') go('web'); else render();
    const pb = $('#scanprog'); if (pb) pb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}
async function importAndScan(paths, focus) {
  await guard(async () => {
    toast('Preparing files…');
    const r = await window.ds.local.import(paths);
    if (r.kind === 'files') {
      toast([r.images ? plural(r.images, 'image') : '', r.pdfs ? plural(r.pdfs, 'PDF') : ''].filter(Boolean).join(' and ') + ' ready to check');
      return startScan({ files: r, label: r.label, focus });
    }
    toast(`${r.pages} pages found in ${r.label}`);
    await startScan({ url: r.entry, seeds: r.seeds, label: r.label, limit: Math.max(r.pages, 1), focus });
  });
}

// ---------------- scan results ----------------
async function openScan(site, id, opts = {}) {
  const d = await window.ds.scan.get(site, id);
  S.current = { site, id }; S.data = d;
  S.page = d.scan.pages[0] ? d.scan.pages[0].path : null;
  S.device = d.scan.devices.includes('desktop') ? 'desktop' : d.scan.devices[0];
  S.selected = null; S.cat = null; S.filter = 'open'; S.previews = {}; S.fkind = null; S.fsrc = null; S.fq = ''; S.sort = 'position'; S.scope = 'page';
  if (d.scan.kind === 'files') S.mode = 'shot';
  S.reviewPage = S.page;
  go(opts.screen || 'scan', { travel: opts.travel });
}
async function reloadData() {
  if (!S.current) return;
  S.data = await window.ds.scan.get(S.current.site, S.current.id);
}
function pageIssues() {
  const d = S.data;
  return d.issues.filter(i => i.page === S.page && (i.devices.includes(S.device) || i.devices.includes('all')));
}
// Filters for the mistakes list: status pills, group (also the score cards), type, who found it, search, and order.
function filtered(base) {
  const q = (S.fq || '').trim().toLowerCase();
  return base.filter(i => (!S.cat || catOf(i.kind) === S.cat)
    && (!S.fkind || i.kind === S.fkind)
    && (!S.fsrc || (S.fsrc === 'ai' ? !!i.ai : !i.ai))
    && (!q || [i.title, kindLabel(i.kind), i.detail, i.text, i.where, i.advice].concat(Object.values(i.perDevice || {}).map(d => d && d.detail)).some(t => t && String(t).toLowerCase().includes(q))));
}
// every page's mistakes at the current screen size
function allIssues() { return S.data.issues.filter(i => i.devices.includes(S.device) || i.devices.includes('all')); }
// All pages: mistakes grouped under the page they're on; click a page or a mistake to go there
function renderAllPages(base) {
  const list = filtered(base);
  const pages = S.data.scan.pages;
  const groups = pages.map((p, idx) => ({ p, idx, items: list.filter(i => i.page === p.path) })).filter(g => g.items.length);
  if ($('#mcount')) $('#mcount').textContent = `${plural(list.length, 'mistake')} on ${plural(groups.length, 'page')}`;
  const isFile = S.data.scan.kind === 'files';
  $('#issues').innerHTML = groups.length ? groups.map(g => {
    const cats = {}; g.items.forEach(i => { const c = catOf(i.kind); cats[c] = (cats[c] || 0) + 1; });
    const here = g.p.path === S.page;
    return `<div class="pgroup ${here ? 'here' : ''}">
      <button type="button" class="pghead" data-act="gotoPage" data-path="${esc(g.p.path)}">
        <span class="pgnum">${g.idx + 1}</span>
        <span style="min-width:0;flex:1;text-align:left"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(isFile ? g.p.title : (g.p.title || g.p.path))}</b><span class="lbl">${isFile ? '' : esc(g.p.path) + ' · '}${Object.entries(cats).map(([c, n]) => `<span class="dot" style="background:${COLORS[c]};margin:0 3px 0 6px"></span>${n}`).join('')}</span></span>
        <span class="tag">${g.items.length}</span>${here ? '<span class="lbl">showing</span>' : ''}${svg('right', 16)}
      </button>
      <div class="pgitems">${g.items.slice(0, 8).map(i => `<button type="button" class="pgitem" data-act="gotoIssue" data-path="${esc(g.p.path)}" data-key="${i.key}"><span class="dot" style="background:${COLORS[catOf(i.kind)]}"></span><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(i.title || (isFile && FILE_LABELS[i.kind]) || kindLabel(i.kind))}${i.text ? ' · “' + esc(i.text.slice(0, 40)) + '”' : ''}</span>${i.ai ? svg('review', 12) : ''}</button>`).join('')}${g.items.length > 8 ? `<button type="button" class="pgitem more" data-act="gotoPage" data-path="${esc(g.p.path)}">+ ${g.items.length - 8} more on this page</button>` : ''}</div>
    </div>`;
  }).join('') : `<div class="empty">${filtersOn() ? 'No mistakes match these filters on any page. <button type="button" class="linkbtn" data-act="resetFilters">Reset filters</button>' : S.filter === 'open' ? 'No open mistakes on any page at this screen size.' : 'Nothing in this list.'}</div>`;
}
function visibleIssues() {
  const list = filtered(pageIssues()).filter(i => S.filter === 'all' || i.status === S.filter);
  const box = i => { const d = (i.perDevice && (i.perDevice[S.device] || i.perDevice.all)) || {}; return [d.y == null ? 1e9 : d.y, d.x == null ? 0 : d.x]; };
  const weight = i => (S.info.kinds[i.kind] ? S.info.kinds[i.kind].weight : 1);
  if (S.sort === 'severity') return list.slice().sort((a, b) => weight(b) - weight(a) || box(a)[0] - box(b)[0]);
  if (S.sort === 'type') return list.slice().sort((a, b) => kindLabel(a.kind).localeCompare(kindLabel(b.kind)) || box(a)[0] - box(b)[0]);
  if (S.sort === 'position') return list.slice().sort((a, b) => box(a)[0] - box(b)[0] || box(a)[1] - box(b)[1]);
  return list;
}
const filtersOn = () => !!(S.cat || S.fkind || S.fsrc || (S.fq || '').trim() || (S.sort && S.sort !== 'position'));
function renderScan() {
  if (!S.data) { view.innerHTML = header('Scan results', 'Mistakes on the page, marked where they are.') + noScan('results'); return; }
  const { scan } = S.data;
  if (!scan.pages.length) {
    view.innerHTML = header(esc(siteName(scan)), `Scanned ${fmt(scan.startedAt)}`, `<button class="btn" data-act="nav" data-to="home">New scan</button>`) +
      `<section class="card"><h2 class="h" style="margin-bottom:12px">No pages could be scanned</h2>${(scan.errors || []).slice(0, 5).map(e => `<div class="err" style="margin-bottom:8px">${esc(e.error)}<br><span class="lbl">${esc(e.url)}</span></div>`).join('') || '<p class="mut">The site returned no pages.</p>'}
      <button class="ghost" data-act="nav" data-to="settings" style="margin-top:8px">${svg('lock', 18)}Open Browser sign-ins</button></section>`;
    return;
  }
  const isFile = scan.kind === 'files';
  if (isFile) S.mode = 'shot';
  const pages = scan.pages.map(p => `<option value="${esc(p.path)}" ${p.path === S.page ? 'selected' : ''}>${isFile ? esc(p.title) : esc(p.title ? p.title.slice(0, 50) + ' · ' : '') + esc(p.path)}</option>`).join('');
  const nFiles = isFile ? (scan.files || []).length : 0;
  const focusNote = scan.focus ? `<div class="inner" style="padding:12px 16px;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;font-size:14px">${svg('chat', 18)}<b>Focused scan</b><span class="mut">Only these were checked:</span>${planChips(scan.focus).replace(/<span class="lbl">[^<]*<\/span>/g, '')}</div>` : '';
  const aiNote = scan.ai && scan.ai.note ? `<div class="inner" style="padding:12px 16px;display:flex;gap:10px;align-items:center;font-size:14px">${svg('review', 18)}<span style="flex:1">${esc(scan.ai.note)}</span>${!scan.ai.checked ? `<button class="pill sm" data-act="nav" data-to="settings">Settings</button>` : ''}</div>` : '';
  const seg = isFile ? '' : scan.devices.map(d => `<button class="pill ${d === S.device ? 'on' : ''}" data-act="device" data-dev="${d}" aria-pressed="${d === S.device}">${svg(d, 16)}${S.info.devices[d].width}</button>`).join('');
  view.innerHTML = header(esc(siteName(scan)), `${isFile ? `${plural(scan.pages.length, 'page')} from ${plural(nFiles, 'file')}${scan.ai && scan.ai.checked ? ` · AI checked ${scan.ai.checked}` : ''}` : `${plural(scan.pages.length, 'page')} · ${plural(scan.devices.length, 'screen size')}`} · scanned ${fmt(scan.startedAt)}${scan.focus ? ' · focused: ' + esc(scan.focus.title || 'custom') : ''}${scan.status === 'cancelled' ? ' · stopped early' : ''}${scan.errors.length ? ` · ${scan.errors.length} could not be scanned` : ''}`,
    `${seg ? `<div class="seg" role="group" aria-label="Screen size">${seg}</div>` : ''}
     <button class="ghost" data-act="nav" data-to="reports">${svg('down', 18)}Export</button>
     <button class="btn" data-act="nav" data-to="review">${svg('review', 18)}AI review</button>`) + `
  <div class="scores" id="scores"></div>
  ${focusNote}${aiNote}
  <div class="row">
    <section class="card" style="flex:1 1 420px;padding:22px;display:flex;flex-direction:column;gap:12px">
      <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center">
        <h2 class="h">Mistakes <span class="lbl" id="mcount" style="font-size:13px"></span></h2>
        <div style="display:flex;align-items:center;gap:12px"><button type="button" class="linkbtn" data-act="resetFilters" id="freset" hidden>Reset filters</button>
        <div class="seg" role="group" aria-label="Show mistakes for"><button type="button" class="pill sm ${S.scope !== 'all' ? 'on' : ''}" data-act="scope" data-scope="page" aria-pressed="${S.scope !== 'all'}">This page</button><button type="button" class="pill sm ${S.scope === 'all' ? 'on' : ''}" data-act="scope" data-scope="all" aria-pressed="${S.scope === 'all'}">All ${isFile ? 'pages' : 'pages'}</button></div></div>
      </div>
      <div id="filters" style="display:flex;flex-wrap:wrap;gap:6px"></div>
      <div class="frow">
        <label class="fsearch"><span class="sr">Search mistakes</span>${svg('search', 16)}<input id="fq" type="search" placeholder="Search mistakes" value="${esc(S.fq || '')}" autocomplete="off"></label>
        <label class="fsel"><span class="sr">Group</span><select id="fcat" class="field"></select></label>
        <label class="fsel"><span class="sr">Type</span><select id="fkind" class="field"></select></label>
        ${isFile ? `<label class="fsel"><span class="sr">Found by</span><select id="fsrc" class="field"><option value="">Found by: all</option><option value="auto" ${S.fsrc === 'auto' ? 'selected' : ''}>Automatic checks</option><option value="ai" ${S.fsrc === 'ai' ? 'selected' : ''}>Found by AI</option></select></label>` : ''}
        <label class="fsel"><span class="sr">Order</span><select id="fsort" class="field"><option value="position" ${!S.sort || S.sort === 'position' ? 'selected' : ''}>Top to bottom</option><option value="severity" ${S.sort === 'severity' ? 'selected' : ''}>Most serious first</option><option value="type" ${S.sort === 'type' ? 'selected' : ''}>By type</option></select></label>
      </div>
      <div class="issues" id="issues"></div>
    </section>
    <section class="card viewer">
      <div class="bar-top">
        ${isFile ? '' : `<div class="seg"><button class="pill sm ${S.mode === 'live' ? 'on' : ''}" data-act="mode" data-mode="live">Live page</button><button class="pill sm ${S.mode === 'shot' ? 'on' : ''}" data-act="mode" data-mode="shot">Screenshot</button></div>`}
        <div class="pagenav">
          <button type="button" class="hbtn" data-act="pageStep" data-step="-1" id="pprev" aria-label="Previous ${isFile ? 'page' : 'page of the site'}" title="Previous (←)">${svg('left', 16)}</button>
          <label class="sr" for="pagesel">${isFile ? 'File page' : 'Page of the site'}</label><select id="pagesel" class="pagesel">${pages}</select>
          <button type="button" class="hbtn" data-act="pageStep" data-step="1" id="pnext" aria-label="Next ${isFile ? 'page' : 'page of the site'}" title="Next (→)">${svg('right', 16)}</button>
          <span class="lbl" id="pcount" style="white-space:nowrap"></span>
        </div>
        ${isFile ? '' : `<button class="icobtn" data-act="reloadLive" aria-label="Reload the live page">${svg('refresh', 18)}</button>`}
      </div>
      <div class="addr" id="addr"></div>
      <div class="stage" id="stage"></div>
    </section>
  </div>`;
  $('#pagesel').addEventListener('change', e => showPage(e.target.value));
  const refilter = () => { renderScanParts(); S.mode === 'live' ? drawLiveMarks() : setupViewer(); };
  $('#fq').addEventListener('input', e => { S.fq = e.target.value; clearTimeout(window.__fq); window.__fq = setTimeout(refilter, 150); });
  $('#fcat').addEventListener('change', e => { S.cat = e.target.value || null; refilter(); });
  $('#fkind').addEventListener('change', e => { S.fkind = e.target.value || null; refilter(); });
  $('#fsort').addEventListener('change', e => { S.sort = e.target.value; refilter(); });
  if ($('#fsrc')) $('#fsrc').addEventListener('change', e => { S.fsrc = e.target.value || null; refilter(); });
  renderScanParts();
  setupViewer();
}
function showPage(path) {
  S.page = path; S.selected = null; S.previews = {};
  const sel = $('#pagesel'); if (sel) sel.value = path;
  renderScanParts(); setupViewer();
}
function renderScanParts() {
  const sm = S.data.summary;
  // page navigation
  const pages = S.data.scan.pages, idx = Math.max(0, pages.findIndex(p => p.path === S.page));
  if ($('#pcount')) { $('#pcount').textContent = `${idx + 1} of ${pages.length}`; $('#pprev').disabled = idx <= 0; $('#pnext').disabled = idx >= pages.length - 1; }
  // the page list shows how many open mistakes each page has (at this screen size)
  const openOn = path => S.data.issues.filter(i => i.page === path && i.status === 'open' && (i.devices.includes(S.device) || i.devices.includes('all'))).length;
  const psel = $('#pagesel');
  if (psel) [...psel.options].forEach(o => { const pg = pages.find(x => x.path === o.value); if (!pg) return; const n = openOn(pg.path); const name = S.data.scan.kind === 'files' ? pg.title : (pg.title ? pg.title.slice(0, 50) + ' · ' : '') + pg.path; o.textContent = `${name}  ·  ${n ? n + ' open' : 'no open mistakes'}`; });
  // group and type lists, with counts (this page, or every page)
  const scopeBase = S.scope === 'all' ? allIssues() : pageIssues();
  const base = scopeBase.filter(i => S.filter === 'all' || i.status === S.filter);
  if ($('#fcat')) {
    $('#fcat').innerHTML = `<option value="">All groups</option>` + Object.entries(S.info.categories).map(([c, n]) => `<option value="${c}" ${S.cat === c ? 'selected' : ''}>${esc(n)} (${base.filter(i => catOf(i.kind) === c).length})</option>`).join('');
    const kinds = [...new Set(base.filter(i => !S.cat || catOf(i.kind) === S.cat).map(i => i.kind))].sort((a, b) => kindLabel(a).localeCompare(kindLabel(b)));
    if (S.fkind && !kinds.includes(S.fkind)) kinds.unshift(S.fkind);
    $('#fkind').innerHTML = `<option value="">All types</option>` + kinds.map(k => `<option value="${esc(k)}" ${S.fkind === k ? 'selected' : ''}>${esc((S.data.scan.kind === 'files' && FILE_LABELS[k]) || kindLabel(k))} (${base.filter(i => i.kind === k).length})</option>`).join('');
    $('#freset').hidden = !filtersOn();
  }
  const cats = S.info.categories;
  const cards = [`<button class="card score ${!S.cat ? 'on' : ''}" data-act="cat" data-cat=""><span class="lbl" style="display:flex;align-items:center;gap:8px"><span class="dot" style="background:#0a64f0"></span>Overall</span><span class="disp num" style="color:#0a64f0">${sm.overall}</span><span class="lbl">design score · page ${sm.pageScores[S.page] != null ? sm.pageScores[S.page] : '–'}</span></button>`]
    .concat(Object.entries(cats).map(([c, n]) => `<button class="card score ${S.cat === c ? 'on' : ''}" data-act="cat" data-cat="${c}"><span class="lbl" style="display:flex;align-items:center;gap:8px"><span class="dot" style="background:${COLORS[c]}"></span>${esc(n)}</span><span class="disp num">${sm.categories[c] || 0}</span><span class="lbl">${S.data.scan.kind === 'files' ? 'open in these files' : 'open on the whole site'}</span></button>`));
  $('#scores').innerHTML = cards.join('');
  const all = filtered(scopeBase);
  const n = st => all.filter(i => st === 'all' || i.status === st).length;
  $('#filters').innerHTML = ['open', 'resolved', 'ignored', 'all'].map(f => `<button class="pill sm ${S.filter === f ? 'on' : ''}" data-act="filter" data-f="${f}" aria-pressed="${S.filter === f}">${f[0].toUpperCase() + f.slice(1)} ${n(f)}</button>`).join('');
  const list = visibleIssues();
  if ($('#mcount')) $('#mcount').textContent = filtersOn() ? `${list.length} of ${pageIssues().filter(i => S.filter === 'all' || i.status === S.filter).length} shown` : '';
  if (S.scope === 'all') return renderAllPages(base);
  const page = currentPage();
  const errs = (S.data.scan.errors || []).filter(e => page && (e.url === page.url || e.url === page.finalUrl) && (e.device === S.device || e.device === 'all'));
  const errBox = errs.length ? `<div class="err" style="font-size:13px"><b>${S.data.scan.kind === 'files' ? "This file wasn't fully checked." : `This page wasn't fully checked at ${esc(S.info.devices[S.device] ? S.info.devices[S.device].label : S.device)}.`}</b><br>${errs.slice(0, 3).map(e => esc(e.error)).join('<br>')}</div>` : '';
  const isFile = S.data.scan.kind === 'files';
  $('#issues').innerHTML = errBox + (list.length ? list.map((i, k) => issueCard(i, k + 1)).join('') : `<div class="empty">${S.filter === 'open' ? (all.length ? (isFile ? 'No open mistakes left on this page.' : 'No open mistakes left here at this screen size.') : (isFile ? 'No mistakes found on this page.' : 'No mistakes found on this page at this screen size. Try another page or screen size above.')) : (filtersOn() ? 'No mistakes match these filters. <button type="button" class="linkbtn" data-act="resetFilters">Reset filters</button>' : 'Nothing in this list.')}</div>`);
}
const FILE_LABELS = { edge: 'Too close to the edge', overlap: 'Overlapping text', 'long-lines': 'Lines too long' };
function fileIssueCard(i, n) {
  const sel = S.selected === i.key;
  return `<article class="inner issue ${sel ? 'sel' : ''} ${i.status}" data-act="select" data-key="${i.key}">
  <div style="display:flex;gap:12px;align-items:flex-start">
    <span class="num-badge" style="background:${COLORS[catOf(i.kind)]}">${n}</span>
    <div style="min-width:0;flex:1">
      <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center"><h3>${esc(i.title || FILE_LABELS[i.kind] || kindLabel(i.kind))}</h3><span class="tag">${i.ai ? svg('review', 12) + ' Found by AI' : esc(i.where || 'File')}</span></div>
      <p>${esc(i.detail)}</p>
      ${i.text ? `<span class="lbl">“${esc(i.text.slice(0, 60))}”</span>` : ''}
      ${sel ? `
        ${i.advice ? `<div class="inner" style="background:var(--raised);padding:10px 12px;margin-top:10px"><span class="lbl">How to fix it</span><p style="margin:4px 0 0">${esc(i.advice)}</p>${i.source ? `<span class="lbl" style="display:block;margin-top:6px">${esc(i.source)}</span>` : ''}</div>` : ''}
        ${i.aiFix ? `<div class="inner" style="background:var(--raised);padding:10px 12px;margin-top:10px"><span class="lbl" style="display:flex;gap:6px;align-items:center">${svg('review', 14)}AI fix · ${esc(i.aiFix.source || '')}</span><p style="margin:4px 0 0">${esc(i.aiFix.explanation || '')}</p></div>` : ''}
        <div class="tools">
          ${i.status !== 'resolved' ? `<button class="pill sm" data-act="status" data-st="resolved" data-key="${i.key}">${svg('check', 16)}Resolve</button>` : ''}
          ${i.status !== 'ignored' ? `<button class="pill sm" data-act="status" data-st="ignored" data-key="${i.key}">${svg('x', 16)}Ignore</button>` : ''}
          ${i.status !== 'open' ? `<button class="pill sm" data-act="status" data-st="open" data-key="${i.key}">Reopen</button>` : ''}
          <button class="pill sm" data-act="askAI" data-key="${i.key}" ${S.fixBusy === i.key ? 'disabled' : ''}>${S.fixBusy === i.key ? '<span class="spin"></span>Asking…' : svg('review', 16) + (i.advice ? 'Ask AI for more' : 'Ask AI how to fix')}</button>
        </div>` : ''}
    </div>
  </div></article>`;
}
function issueCard(i, n) {
  if (S.data.scan.kind === 'files' || i.ai) return fileIssueCard(i, n);
  const sel = S.selected === i.key;
  const css = fixCss(i, S.device);
  const pv = !!S.previews[i.key];
  const dev = i.devices.includes('all') ? 'All sizes' : i.devices.map(d => S.info.devices[d] ? S.info.devices[d].label : d).join(', ');
  return `<article class="inner issue ${sel ? 'sel' : ''} ${i.status}" data-act="select" data-key="${i.key}">
  <div style="display:flex;gap:12px;align-items:flex-start">
    <span class="num-badge" style="background:${COLORS[catOf(i.kind)]}">${n}</span>
    <div style="min-width:0;flex:1">
      <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center"><h3>${esc(kindLabel(i.kind))}</h3><span class="tag">${esc(dev)}</span></div>
      <p>${esc((i.perDevice[S.device] && i.perDevice[S.device].detail) || i.detail)}</p>
      <span class="lbl">${esc(i.where || 'Page')}${i.text ? ' · “' + esc(i.text.slice(0, 50)) + '”' : ''}</span>
      ${sel ? `
        ${i.aiFix ? `<div class="inner" style="background:var(--raised);padding:10px 12px;margin-top:10px"><span class="lbl" style="display:flex;gap:6px;align-items:center">${svg('review', 14)}AI fix · ${esc(i.aiFix.source || '')}</span><p style="margin:4px 0 0">${esc(i.aiFix.explanation || '')}</p>${i.aiFix.html_change ? `<p style="margin:4px 0 0"><b>Markup change:</b> ${esc(i.aiFix.html_change)}</p>` : ''}</div>` : ''}
        ${i.fix === 'attr' && !css ? `<p class="lbl" style="margin-top:10px">This needs a change in the page's markup (${esc(i.attr)}), so there is no CSS to preview. Ask the AI for the exact change.</p>` : `
        <label class="lbl" for="css-${i.key}" style="margin-top:10px">Fix (CSS, you can edit it)</label>
        <textarea class="field" id="css-${i.key}" rows="3" data-stop="1">${esc(asRule(i.sel, css))}</textarea>`}
        <div class="tools">
          ${css || i.fix !== 'attr' ? `<button class="pill sm ${pv ? 'on' : ''}" data-act="preview" data-key="${i.key}">${svg('eye', 16)}${pv ? 'Previewing' : 'Preview fix'}</button>` : ''}
          ${i.status !== 'resolved' ? `<button class="pill sm" data-act="status" data-st="resolved" data-key="${i.key}">${svg('check', 16)}Resolve</button>` : ''}
          ${i.status !== 'ignored' ? `<button class="pill sm" data-act="status" data-st="ignored" data-key="${i.key}">${svg('x', 16)}Ignore</button>` : ''}
          ${i.status !== 'open' ? `<button class="pill sm" data-act="status" data-st="open" data-key="${i.key}">Reopen</button>` : ''}
          <button class="pill sm" data-act="askAI" data-key="${i.key}" ${S.fixBusy === i.key ? 'disabled' : ''}>${S.fixBusy === i.key ? '<span class="spin"></span>Asking…' : svg('review', 16) + 'Ask AI'}</button>
        </div>
        <code class="lbl" style="display:block;margin-top:8px;word-break:break-all">${esc(i.sel)}</code>` : ''}
    </div>
  </div></article>`;
}

// The live page: a <webview> on the scanner's session (your sign-ins), scaled to fit and set to the device width.
let wv = null, wvReady = false;
function currentPage() { return S.data.scan.pages.find(p => p.path === S.page) || S.data.scan.pages[0]; }
function marksData() {
  return visibleIssues().map((i, k) => ({ n: k + 1, s: i.sel, c: COLORS[catOf(i.kind)], key: i.key }));
}
function setupViewer() {
  const stage = $('#stage'); if (!stage) return;
  const page = currentPage();
  if (!page) { stage.innerHTML = '<div class="empty">This scan has no pages.</div>'; return; }
  const isFile = S.data.scan.kind === 'files';
  $('#addr').innerHTML = isFile ? `${page.natural ? `Image size ${page.natural.width} × ${page.natural.height} px` : page.pt ? `Page size ${Math.round(page.pt.width * 25.4 / 72)} × ${Math.round(page.pt.height * 25.4 / 72)} mm` : ''}` : `${svg('lock', 14)}&nbsp;${esc(page.finalUrl || page.url)}`;
  wv = null; wvReady = false;
  const D = S.info.devices[S.device];
  if (S.mode === 'shot') {
    const shot = page.shots && page.shots[S.device];
    const size = page.sizes && page.sizes[S.device];
    if (!shot) { stage.innerHTML = '<div class="empty">No screenshot for this screen size.</div>'; return; }
    const W = stage.clientWidth - 24;
    const w = Math.min(W, S.device === 'desktop' ? W : D.width);
    const fw = isFile && size ? Math.min(W, size.width, Math.round(size.width * Math.max(560, stage.clientHeight - 40) / size.height) || W) : w;
    stage.innerHTML = `<div class="shotwrap"><div class="shotbox" id="shotbox" style="width:${isFile ? fw : w}px;margin-top:12px"><img src="ds://sites/${esc(S.current.site)}/scans/${esc(S.current.id)}/${esc(shot)}" alt="${isFile ? 'Picture of ' + esc(page.title) : `Screenshot of ${esc(page.path)} at ${D.width}px`}"></div></div>`;
    drawShotMarks(size);
    return;
  }
  const W = stage.clientWidth, zoom = Math.min(1, W / D.width);
  wv = document.createElement('webview');
  wv.setAttribute('partition', 'persist:scanner');
  if (D.ua) wv.setAttribute('useragent', D.ua);
  wv.style.width = Math.round(D.width * zoom) + 'px';
  wv.style.left = Math.round((W - D.width * zoom) / 2) + 'px';
  wv.setAttribute('src', page.finalUrl || page.url);
  stage.innerHTML = '';
  stage.appendChild(wv);
  wv.addEventListener('dom-ready', async () => {
    wvReady = true;
    try { wv.setZoomFactor(zoom); } catch (e) { }
    // previews are lost when the page reloads; put them back
    for (const [key, p] of Object.entries(S.previews)) {
      try { S.previews[key].cssKey = await window.ds.fix.preview(wv.getWebContentsId(), p.rule); } catch (e) { delete S.previews[key]; }
    }
    setTimeout(drawLiveMarks, 600);
    if (S.pendingPreview) { const k = S.pendingPreview; S.pendingPreview = null; setTimeout(() => guard(() => togglePreview(k)), 700); }
  });
  wv.addEventListener('did-fail-load', e => { if (e.errorCode !== -3 && e.isMainFrame) toast(`The live page did not load (${e.errorDescription}). Try the Screenshot view.`, true); });
}
function drawShotMarks(size) {
  const box = $('#shotbox'); if (!box || !size) return;
  const marks = visibleIssues().map((i, k) => ({ i, n: k + 1, b: i.perDevice[S.device] || i.perDevice[Object.keys(i.perDevice)[0]] })).filter(x => x.b && x.b.w != null);
  box.insertAdjacentHTML('beforeend', marks.map(({ i, n, b }) => `<span class="mk ${S.selected === i.key ? 'sel' : ''}" data-mk="${i.key}" style="left:${b.x / size.width * 100}%;top:${b.y / size.height * 100}%;width:${Math.max(.5, b.w / size.width * 100)}%;height:${Math.max(.1, b.h / size.height * 100)}%;border-color:${COLORS[catOf(i.kind)]}"><b style="background:${COLORS[catOf(i.kind)]}">${n}</b></span>`).join(''));
}
function drawLiveMarks() {
  if (!wv || !wvReady) return;
  const M = marksData().map(({ n, s, c }) => ({ n, s, c }));
  wv.executeJavaScript(`(() => {
    const M = ${JSON.stringify(M)};
    let root = document.getElementById('__ds_marks'); if (root) root.remove();
    root = document.createElement('div'); root.id = '__ds_marks';
    root.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none';
    document.documentElement.appendChild(root);
    const boxes = M.map(m => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;border:2px solid ' + m.c + ';border-radius:6px;box-sizing:border-box;transition:box-shadow .2s;pointer-events:none';
      const b = document.createElement('b'); b.textContent = m.n; b.style.cssText = 'position:absolute;left:-11px;top:-11px;width:22px;height:22px;border-radius:50%;background:' + m.c + ';color:#fff;font:600 11px/22px system-ui,sans-serif;text-align:center'; d.appendChild(b); root.appendChild(d); return d; });
    const find = s => { try { return document.querySelector(s); } catch (e) { return null; } };
    function place() { M.forEach((m, i) => { const e = find(m.s), d = boxes[i]; if (!e) { d.style.display = 'none'; return; } const r = e.getBoundingClientRect(); if (!r.width && !r.height) { d.style.display = 'none'; return; }
      d.style.display = 'block'; d.style.left = (r.left + scrollX - 3) + 'px'; d.style.top = (r.top + scrollY - 3) + 'px'; d.style.width = (r.width + 6) + 'px'; d.style.height = (r.height + 6) + 'px'; }); }
    place(); clearInterval(window.__dsT); window.__dsT = setInterval(place, 700); addEventListener('resize', place);
    window.__dsFocus = n => { const i = M.findIndex(m => m.n === n); if (i < 0) return false; const e = find(M[i].s); if (!e) return false;
      e.scrollIntoView({ block: 'center', behavior: 'smooth' }); boxes.forEach(b => b.style.boxShadow = ''); boxes[i].style.boxShadow = '0 0 0 6px rgba(10,100,240,.35)'; setTimeout(place, 450); return true; };
    return M.length;
  })()`).catch(() => { });
}
function focusMark(key) {
  const idx = visibleIssues().findIndex(i => i.key === key);
  if (idx < 0) return;
  if (S.mode === 'live' && wv && wvReady) wv.executeJavaScript(`window.__dsFocus && window.__dsFocus(${idx + 1})`).catch(() => { });
  if (S.mode === 'shot') {
    $$('.mk').forEach(m => m.classList.toggle('sel', m.dataset.mk === key));
    const m = $(`.mk[data-mk="${key}"]`); if (m) m.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}
async function togglePreview(key) {
  const i = S.data.issues.find(x => x.key === key);
  if (S.previews[key]) {
    if (wv && wvReady) await window.ds.fix.unpreview(wv.getWebContentsId(), S.previews[key].cssKey).catch(() => { });
    delete S.previews[key];
  } else {
    if (S.mode !== 'live' || !wv || !wvReady) {
      // fixes are previewed in the live page: switch to it and apply the fix once it has loaded
      S.pendingPreview = key;
      if (S.mode !== 'live') { S.mode = 'live'; renderScan(); }
      toast('Opening the live page to preview the fix…');
      return;
    }
    const ta = $('#css-' + key);
    const rule = ta ? ta.value : asRule(i.sel, fixCss(i, S.device));
    if (!rule.trim()) return toast('There is no CSS to preview.', true);
    const cssKey = await window.ds.fix.preview(wv.getWebContentsId(), rule);
    S.previews[key] = { cssKey, rule };
    focusMark(key);
  }
  renderScanParts();
}
async function setStatus(key, st) {
  const i = S.data.issues.find(x => x.key === key);
  const patch = { status: st };
  const ta = $('#css-' + key);
  if (ta && st === 'resolved') { const orig = asRule(i.sel, fixCss(i, S.device)); if (ta.value.trim() && ta.value.trim() !== orig.trim()) patch.css = ta.value.trim(); }
  S.data = await window.ds.fix.set(S.current.site, S.current.id, key, patch);
  toast(st === 'resolved' ? 'Resolved. The fix is kept for the CSS export.' : st === 'ignored' ? 'Ignored.' : 'Reopened.');
  renderScanParts();
  drawLiveMarks();
}
async function askAI(key) {
  const i = S.data.issues.find(x => x.key === key);
  S.fixBusy = key; renderScanParts();
  try {
    let ctx = { device: S.device };
    if (S.mode === 'live' && wv && wvReady) {
      ctx = { ...ctx, ...(await wv.executeJavaScript(`(() => { let e = null; try { e = document.querySelector(${JSON.stringify(i.sel)}); } catch (x) {} if (!e) return {};
        const cs = getComputedStyle(e); const p = e.parentElement;
        return { html: e.outerHTML.slice(0, 3000), parent: p ? p.outerHTML.slice(0, 1500) : '', styles: { color: cs.color, background: cs.backgroundColor, fontSize: cs.fontSize, fontWeight: cs.fontWeight, lineHeight: cs.lineHeight, display: cs.display, position: cs.position, width: cs.width, height: cs.height, padding: cs.padding, margin: cs.margin, opacity: cs.opacity } }; })()`).catch(() => ({}))) };
    }
    await window.ds.fix.ai(S.current.site, S.current.id, key, ctx);
    await reloadData();
    toast('AI fix ready. Preview it, then resolve.');
  } catch (e) { toast(e.message, true); }
  S.fixBusy = null; renderScanParts();
}

// ---------------- AI review ----------------
function renderReview() {
  if (!S.data) { view.innerHTML = header('AI review', 'Prioritised UX/UI advice grounded in your knowledge sources.') + noScan('an AI review'); return; }
  const { scan, review } = S.data;
  const ready = S.kb.filter(k => k.status === 'ready').length;
  const copyMode = S.settings.provider === 'copy';
  const pages = scan.pages.map(p => `<option value="${esc(p.path)}" ${p.path === (S.reviewPage || S.page) ? 'selected' : ''}>${esc(p.path)}</option>`).join('');
  view.innerHTML = header('AI review', `${esc(siteName(scan))} · grounded in ${ready} knowledge source${ready === 1 ? '' : 's'}`,
    `<label class="sr" for="rvpage">Page to review</label><select id="rvpage" class="field" style="height:44px;width:auto;border-radius:999px">${pages}</select>
     ${providerPill()}
     <button class="ghost" data-act="copyReport">${svg('copy', 18)}Copy report to Claude</button>
     ${copyMode ? '' : `<button class="btn" data-act="runReview" ${S.reviewBusy ? 'disabled' : ''}>${S.reviewBusy ? '<span class="spin" style="border-color:rgba(255,255,255,.4);border-top-color:#fff"></span>Reviewing…' : svg('refresh', 18) + (review ? 'Run again' : 'Run review')}</button>`}`) +
    (S.reviewErr ? `<div class="err">${esc(S.reviewErr)}</div>` : '') +
    (ready ? '' : `<div class="err" style="background:#fff3e0;color:#6b3b00">No knowledge sources are cached yet, so advice can't cite them. <a href="#" data-act="nav" data-to="knowledge">Open Knowledge sources</a>.</div>`) +
    (review ? reviewBody(review) : `<section class="card empty"><p class="disp" style="font-size:22px;color:var(--ink);margin:0 0 8px">${S.reviewBusy ? 'Claude is reviewing the page…' : 'No review yet'}</p><p>${copyMode ? 'You chose “Copy report to Claude”. Press Copy, then paste the text into a Claude chat and drag in the screenshots from the folder that opens.' : 'The review sends the desktop and phone screenshots, the scan findings, the page outline and the relevant passages from your knowledge sources.'}</p></section>`);
  $('#rvpage').addEventListener('change', e => { S.reviewPage = e.target.value; });
}
function reviewBody(r) {
  const quick = r.top_priorities.filter(p => p.quick_win || (p.effort === 'low')).length;
  const comp = r.compliance || [];
  const cc = s => comp.filter(c => c.status === s).length;
  const src = s => `<div class="src">${svg('book', 16)}<span>${esc(s || 'General practice')}</span></div>`;
  const dash = Math.round(453 * Math.max(0, Math.min(100, r.overall_score)) / 100);
  return `<div class="row">
    <section class="card" style="flex:1 1 380px;display:flex;gap:28px;align-items:center;flex-wrap:wrap">
      <div class="ring"><svg width="170" height="170" viewBox="0 0 170 170" aria-hidden="true"><circle cx="85" cy="85" r="72" fill="none" stroke="var(--track)" stroke-width="12"/><circle cx="85" cy="85" r="72" fill="none" stroke="#0a64f0" stroke-width="12" stroke-linecap="round" stroke-dasharray="${dash} 453" transform="rotate(-90 85 85)"/></svg><div><span class="disp" style="font-size:52px;line-height:1">${r.overall_score}</span><span class="lbl">UX score</span></div></div>
      <div style="flex:1 1 220px;min-width:0"><h2 class="disp" style="margin:0 0 10px;font-size:22px">${esc(r.headline)}</h2><p class="mut" style="margin:0">${esc(r.summary)}</p><p class="lbl" style="margin:10px 0 0">${esc(r.page)} · ${esc(r.model || '')} · ${fmt(r.createdAt)}${r.usage ? ` · ${(r.usage.input_tokens || 0).toLocaleString()} in / ${(r.usage.output_tokens || 0).toLocaleString()} out tokens` : ''}</p></div>
    </section>
    <section class="card" style="flex:1 1 360px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-content:center">
      <div><span class="disp" style="font-size:44px;color:#0a64f0">${quick}</span><br><span class="lbl">Quick wins</span></div>
      <div><span class="disp" style="font-size:44px;color:#c76b00">${r.redesign_ideas.length}</span><br><span class="lbl">Redesign ideas</span></div>
      <div><span class="disp" style="font-size:44px;color:#e5484d">${cc('fails')}</span><br><span class="lbl">Requirements failed</span></div>
    </section></div>
  <section class="card"><h2 class="h" style="margin-bottom:18px">Top priorities</h2><div class="grid">
    ${r.top_priorities.map((p, n) => `<article class="inner prio"><div style="display:flex;align-items:center;gap:12px"><span class="disp" style="font-size:26px;color:#0a64f0">${String(n + 1).padStart(2, '0')}</span><h3 style="margin:0;font-size:15px">${esc(p.title)}</h3></div>
      <div style="display:flex;flex-wrap:wrap;gap:6px"><span class="tag"><span class="dot" style="background:${LEVEL[p.impact]}"></span>Impact ${esc(p.impact)}</span><span class="tag"><span class="dot" style="background:${LEVEL[p.effort === 'low' ? 'low' : p.effort === 'high' ? 'high' : 'medium']}"></span>Effort ${esc(p.effort)}</span>${p.section ? `<span class="tag">${esc(p.section)}</span>` : ''}</div>
      <p style="margin:0">${esc(p.fix)}</p>${src(p.source)}</article>`).join('')}</div></section>
  ${comp.length ? `<section class="card">
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px"><div><h2 class="h">Regulation check</h2><p class="lbl" style="margin:4px 0 0">Requirements from your knowledge sources that this page fails or puts at risk. A guide for your team, not a legal audit.</p></div>
    <div style="display:flex;gap:6px">${Object.entries(STATUS).map(([k, [l, c]]) => `<span class="tag"><span class="dot" style="background:${c}"></span>${cc(k)} ${l.toLowerCase()}</span>`).join('')}</div></div>
    <div style="overflow-x:auto"><div style="min-width:760px;display:flex;flex-direction:column;gap:8px">
      <div class="lbl comp" style="padding-top:0;padding-bottom:0"><span>Requirement</span><span>Standard</span><span>Status</span><span>Evidence on this page</span></div>
      ${comp.slice().sort((a, b) => ['fails', 'at_risk', 'passes'].indexOf(a.status) - ['fails', 'at_risk', 'passes'].indexOf(b.status)).map(c => `<div class="inner comp"><b style="font-size:14px">${esc(c.requirement)}</b><span class="lbl">${esc(c.standard)}</span><span class="tag" style="justify-self:start"><span class="dot" style="background:${(STATUS[c.status] || STATUS.at_risk)[1]}"></span>${(STATUS[c.status] || STATUS.at_risk)[0]}</span><span style="font-size:13px">${esc(c.evidence)}</span></div>`).join('')}
    </div></div></section>` : ''}
  <div class="row">
    <section class="card" style="flex:1.4 1 480px"><h2 class="h" style="margin-bottom:16px">Redesign ideas by section</h2><div class="grid">
      ${r.redesign_ideas.map(x => `<div class="inner" style="padding:18px 20px;display:flex;flex-direction:column;gap:8px"><span class="eyebrow">${esc(x.section)}</span><p style="margin:0">${esc(x.idea)}${x.why ? ` <span class="mut">${esc(x.why)}</span>` : ''}</p>${src(x.source)}</div>`).join('') || '<p class="mut">None.</p>'}</div></section>
    <div style="flex:1 1 360px;min-width:0;display:flex;flex-direction:column;gap:22px">
      <section class="card"><h2 class="h">Accessibility notes</h2><ul class="notes">${r.accessibility_notes.map(x => `<li><span class="dot" style="background:${LEVEL[x.severity] || '#c76b00'}"></span><span>${esc(x.note)}<br><span class="lbl">${esc(x.source)}</span></span></li>`).join('') || '<li class="mut">None.</li>'}</ul></section>
      <section class="card"><h2 class="h">Conversion insights</h2><ul class="notes">${r.conversion_insights.map(x => `<li><span class="dot" style="background:#0a64f0"></span><span>${esc(x.insight)}<br><span class="lbl">${esc(x.source)}</span></span></li>`).join('') || '<li class="mut">None.</li>'}</ul></section>
    </div></div>`;
}
async function runReview() {
  S.reviewBusy = true; S.reviewErr = ''; renderReview();
  try {
    await window.ds.review.run(S.current.site, S.current.id, S.reviewPage || S.page);
    await reloadData();
    note(`AI review ready for ${siteName(S.data.scan)}${S.data.review ? ': UX score ' + S.data.review.overall_score : ''}.`, 'ok');
  } catch (e) { S.reviewErr = e.message; note('AI review failed: ' + e.message, 'bad'); }
  S.reviewBusy = false;
  if (S.screen === 'review') renderReview();
}

// ---------------- knowledge ----------------
function renderKnowledge() {
  const kinds = ['PDF', 'Web', 'Repo', 'File'].filter(k => k !== 'File' || S.kb.some(x => x.kind === 'File'));
  const KC = { PDF: '#e5484d', Web: '#7c4dff', Repo: '#0a64f0', File: '#c76b00' };
  const brands = S.kb.filter(k => k.brand && !k.builtin);
  const statusTag = k => k.status === 'ready' ? `<span class="tag"><span class="dot" style="background:#0f9488"></span>Cached ${fmt(k.fetchedAt)}</span>`
    : k.status === 'fetching' ? '<span class="tag"><span class="spin" style="width:12px;height:12px"></span>Fetching…</span>'
      : k.status === 'error' ? `<span class="tag" title="${esc(k.error)}"><span class="dot" style="background:#e5484d"></span>Couldn't read</span>` : '<span class="tag"><span class="dot" style="background:#c7ccd4"></span>Not fetched</span>';
  view.innerHTML = header('Knowledge sources', 'Standards, design principles and your own brand guidelines. AI checks read these and cite the one each tip comes from.', helpPill('brand') + `<button class="ghost" data-act="kbFetchAll">${svg('refresh', 18)}Fetch all again</button>`) + `
  <div class="row">
    <section class="card" style="flex:1.6 1 560px;display:flex;flex-direction:column;gap:18px">
      <form id="kbform" style="display:flex;flex-wrap:wrap;gap:10px"><label for="kburl" class="sr">Link to a principle, standard or guide</label>
        <input id="kburl" class="field" type="url" placeholder="Add your own: paste a link to a web page, PDF or GitHub repo" style="flex:1 1 280px;border-radius:999px" required>
        <button class="btn" type="submit">${svg('plus', 18)}Add link</button>
        <button class="ghost" type="button" id="kbfile" data-act="kbAddFile">${svg('up', 18)}Upload a file</button></form>
      <div class="inner brandbox">${svg('book', 20)}<span style="flex:1;min-width:0"><b style="display:block">Brand guidelines</b><span class="lbl">${brands.length ? `Every AI check compares your design with ${brands.map(b => '“' + esc(b.title) + '”').join(', ')}.` : 'Upload your brand guide (PDF, text or Markdown) and switch on Brand guidelines. Every AI check then compares your design with it.'}</span></span></div>
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><h2 class="h">${S.kb.filter(k => k.builtin).length} built in · ${S.kb.filter(k => !k.builtin).length} of yours</h2>
        <div style="display:flex;gap:6px">${kinds.map(k => `<span class="tag"><span class="dot" style="background:${KC[k]}"></span>${k} ${S.kb.filter(x => x.kind === k).length}</span>`).join('')}</div></div>
      <ul id="kblist" style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px">
      ${S.kb.map(k => `<li class="inner srcrow"><span class="kind" style="color:${KC[k.kind]}">${k.kind}</span>
        <span style="min-width:0"><span style="display:flex;align-items:center;gap:8px;font-weight:600;font-size:15px"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis">${esc(k.title || k.url)}</span>${k.builtin ? `<span class="tag" style="font-weight:500" title="Comes with Argus and can't be removed">${svg('lock', 12)} Built in</span>` : `<span class="tag" style="font-weight:500">Yours</span><button type="button" class="brandsw ${k.brand ? 'on' : ''}" data-act="kbBrand" data-id="${k.id}" aria-pressed="${!!k.brand}" title="${k.brand ? 'AI checks compare your design with this' : 'Use this as brand guidelines'}"><i></i>Brand guidelines</button>`}</span><span class="lbl" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(k.by || '')} · ${k.kind === 'File' ? esc(decodeURIComponent(k.url.split('/').pop())) : `<a href="#" data-act="ext" data-url="${esc(k.url)}">${esc(k.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 70))}</a>`}${k.chars ? ` · ${Math.round(k.chars / 1000)}k characters` : ''}</span>
        ${k.status === 'error' ? `<span class="lbl" style="color:#b4232a;display:block">${esc(k.error)}</span>` : ''}</span>
        ${statusTag(k)}
        <span style="display:flex;gap:6px">${k.status === 'ready' ? `<button class="icobtn" data-act="kbPreview" data-id="${k.id}" aria-label="Show the cached text of ${esc(k.title)}">${svg('eye', 18)}</button>` : ''}<button class="icobtn" data-act="kbFetch" data-id="${k.id}" aria-label="Fetch ${esc(k.title)} again">${svg('refresh', 18)}</button>${k.builtin ? '' : `<button class="icobtn" data-act="kbRemove" data-id="${k.id}" aria-label="Remove ${esc(k.title)}">${svg('trash', 18)}</button>`}</span>
        ${S.kbOpen[k.id] ? `<div class="preview">${esc(S.kbOpen[k.id])}…</div>` : ''}</li>`).join('')}
      </ul>
    </section>
    <aside class="card" style="flex:1 1 320px;display:flex;flex-direction:column;gap:16px">
      <h2 class="disp" style="margin:0;font-size:20px">How sources are used</h2>
      <ol style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:12px;line-height:1.55;color:var(--ink2)">
        <li>The built-in sources come with Argus and can't be removed. They come from research by people on accessibility and easy-to-use design.</li>
        <li>Add your own as a link or a file (PDF, text or Markdown). Switch on Brand guidelines for the ones your designs must follow.</li>
        <li>The app reads each source once and keeps the readable text: web pages without menus and footers, PDFs page by page, GitHub repos by their README.</li>
        <li>The text is cached on this computer and refreshed only when you ask.</li>
        <li>For each AI check, your brand guidelines are sent first, then the passages that match the page's problems.</li>
        <li>Claude must name the source behind each recommendation. Advice that matches no source is labelled “General practice”.</li>
      </ol>
      <div class="inner" style="padding:16px 18px;font-size:13px"><b style="display:flex;gap:8px;align-items:center;margin-bottom:4px"><span class="dot" style="background:#c76b00"></span>Large documents</b><span class="mut">Standards like EN 301 549 are long. Only the passages relevant to each review are sent, which keeps the cost of a review down.</span></div>
    </aside>
  </div>`;
  $('#kbform').addEventListener('submit', async e => {
    e.preventDefault();
    await guard(async () => { const s = await window.ds.kb.add($('#kburl').value.trim()); S.kb = await window.ds.kb.list(); renderKnowledge(); await fetchSource(s.id); });
  });
}
async function fetchSource(id) {
  S.kb = S.kb.map(k => k.id === id ? { ...k, status: 'fetching' } : k);
  if (S.screen === 'knowledge') renderKnowledge();
  const r = await window.ds.kb.fetch(id).catch(() => null);
  S.kb = await window.ds.kb.list();
  if (r) note(r.status === 'ready' ? `Knowledge source cached: ${r.title}.` : `Couldn't read ${r.title || r.url}: ${r.error}`, r.status === 'ready' ? 'ok' : 'bad');
  if (S.screen === 'knowledge') renderKnowledge();
}
async function fetchAll(onlyMissing) {
  for (const k of S.kb.slice()) if (!onlyMissing || k.status === 'new') await fetchSource(k.id);
}

// ---------------- settings ----------------
function renderSettings() {
  const s = S.settings, sec = S.secrets, P = S.info.providers;
  const keyField = (name, label, ph, type = 'password') => `<div><label class="lbl" for="k-${name}">${label}${sec[name] ? ` · saved (${esc(sec[name])})` : ''}</label><div class="keyrow"><input class="field" id="k-${name}" type="${type}" placeholder="${sec[name] ? 'Saved. Type to replace' : esc(ph)}" autocomplete="off" spellcheck="false"><button class="ghost" data-act="saveKey" data-name="${name}">Save</button></div></div>`;
  const textField = (path, label, val, ph) => `<div><label class="lbl" for="t-${path}">${label}</label><input class="field" id="t-${path}" data-setting="${path}" value="${esc(val || '')}" placeholder="${esc(ph || '')}" spellcheck="false"></div>`;
  const model = p => `<div><label class="lbl" for="m-${p}">Model${p === 'foundry' ? ' (deployment name)' : ''}</label><input class="field" id="m-${p}" list="ml-${p}" data-model="${p}" value="${esc(s.models[p] || '')}" spellcheck="false"><datalist id="ml-${p}">${P[p].models.map(m => `<option value="${esc(m)}">`).join('')}</datalist></div>`;
  const use = p => s.provider === p ? '<span class="tag" style="background:#0a64f0;color:#fff">In use</span>' : `<button class="pill sm" data-act="useProvider" data-p="${p}">Use this</button>`;
  const card = (p, sub, body) => `<article class="inner prov ${s.provider === p ? 'on' : ''}"><div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><h3 style="margin:0;font-size:16px">${esc(P[p].label)}</h3><p class="mut" style="margin:4px 0 0;font-size:13px">${sub}</p></div>${use(p)}</div>${body}</article>`;
  view.innerHTML = header('Settings', 'AI providers, scanning, appearance, updates and your data.', '') + `
  <nav class="setnav" aria-label="Settings sections">${[['ai', 'AI provider'], ['scan', 'Scanning'], ['general', 'General'], ['appearance', 'Appearance'], ['help', 'Tutorials'], ['updates', 'Updates'], ['data', 'Data and storage'], ['about', 'About']].map(([i, n]) => `<button class="pill" data-act="jump" data-to="set-${i}">${n}</button>`).join('')}</nav>
  <section class="card" id="set-ai">
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:center;margin-bottom:18px"><h2 class="h">AI provider</h2>
      <span class="lbl" style="display:flex;gap:8px;align-items:center">${svg('lock', 16)}${S.info.secureStorage ? 'Keys are encrypted on this computer with the system keychain.' : 'Secure storage is not available on this computer, so keys cannot be saved.'}</span></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">
      ${card('anthropic', 'Create a key at <a href="#" data-act="ext" data-url="https://console.anthropic.com/settings/keys">console.anthropic.com</a>. You pay per review.', keyField('anthropic.apiKey', 'API key', 'sk-ant-…') + model('anthropic'))}
      ${card('bedrock', 'Uses your AWS account and its Claude access. Leave the keys empty to use your AWS profile or SSO sign-in.', textField('bedrock.region', 'Region', s.bedrock.region, 'us-east-1') + keyField('bedrock.accessKeyId', 'Access key ID', 'AKIA…', 'text') + keyField('bedrock.secretAccessKey', 'Secret access key', '') + model('bedrock'))}
      ${card('vertex', 'Uses a Google Cloud project with Claude enabled. Without a key file, your gcloud application-default login is used.', textField('vertex.projectId', 'Project ID', s.vertex.projectId, 'my-project') + textField('vertex.region', 'Region', s.vertex.region, 'global') + `<div><span class="lbl">Service account key${sec['vertex.serviceAccount'] ? ' · saved' : ''}</span><div class="keyrow"><button class="ghost" data-act="pickSA">${svg('file', 18)}Choose JSON file</button>${sec['vertex.serviceAccount'] ? `<button class="ghost danger" data-act="clearKey" data-name="vertex.serviceAccount">Remove</button>` : ''}</div></div>` + model('vertex'))}
      ${card('foundry', 'Uses a Claude deployment in your Microsoft Foundry resource.', textField('foundry.resource', 'Resource name (or full endpoint URL)', s.foundry.resource, 'my-resource') + keyField('foundry.apiKey', 'API key', '') + model('foundry'))}
      ${card('copy', 'No key. The app builds the report and screenshots for you to paste into a Claude chat.', '')}
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:18px">
      ${s.provider !== 'copy' ? `<button class="ghost" data-act="testAI">${svg('check', 18)}Test connection</button>` : ''}
      <p class="mut" style="margin:0;font-size:13px">Claude.ai accounts can't be used by other apps, so reviews run on an API key or your cloud provider.</p>
    </div>
  </section>
  <div class="row">
    <section class="card" id="set-scan" style="flex:1 1 420px;display:flex;flex-direction:column;gap:18px">
      <h2 class="h">Scan defaults</h2>
      <div><span class="lbl">Screen sizes</span><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">${Object.entries(S.info.devices).filter(([, d]) => !d.file).map(([k, d]) => `<button class="pill ${s.devices.includes(k) ? 'on' : ''}" data-act="toggleDevice" data-dev="${k}" aria-pressed="${s.devices.includes(k)}">${svg(k, 16)}${esc(d.label)} ${d.width}</button>`).join('')}</div></div>
      <div><label class="lbl" for="crawl">Pages to crawl on the same site</label><input id="crawl" class="field" type="number" min="1" max="500" value="${s.crawlLimit}" style="width:120px"></div>
      <div><span class="lbl">Full-page screenshots</span><div style="display:flex;gap:8px;margin-top:6px"><button class="pill ${s.fullPage ? 'on' : ''}" data-act="fullPage" data-v="1">On</button><button class="pill ${!s.fullPage ? 'on' : ''}" data-act="fullPage" data-v="0">Off</button></div></div>
      ${switchRow('aiFileCheck', 'AI design check for images and PDFs', 'Claude also looks for alignment, spacing, hierarchy and typo mistakes. Uses your AI provider; about 2–4 US cents per page with Sonnet.')}
      <div><label class="lbl" for="aipages">Pages the AI checks per scan</label><input id="aipages" class="field" type="number" min="1" max="200" value="${s.aiFilePages}" style="width:120px"></div>
    </section>
    <section class="card" style="flex:1 1 420px;display:flex;flex-direction:column;gap:14px">
      <h2 class="h">Browser sign-ins</h2>
      <p class="mut" style="margin:0">Sign in to staging sites or dashboards once. The scanner keeps the session and uses it for later scans and the live preview.</p>
      ${s.signins.map(h => `<div class="inner" style="padding:12px 16px;display:flex;justify-content:space-between"><span style="display:flex;align-items:center;gap:10px"><span class="dot" style="background:#0f9488"></span>${esc(h)}</span><span class="lbl">signed in</span></div>`).join('')}
      <form id="signform" style="display:flex;gap:8px;flex-wrap:wrap"><label class="sr" for="signurl">Site to sign in to</label><input id="signurl" class="field" placeholder="https://staging.example.com/login" style="flex:1 1 220px"><button class="btn" type="submit">${svg('lock', 18)}Sign in to a site</button></form>
      ${s.signins.length ? `<button class="ghost danger" data-act="clearSessions" style="align-self:flex-start">${svg('trash', 18)}Clear saved sign-ins</button>` : ''}
    </section>
  </div>
  ${settingsMore()}`;
  if (!window.__skipExtras) loadSettingsExtras();
  $$('[data-setting]').forEach(inp => inp.addEventListener('change', () => { const [grp, key] = inp.dataset.setting.split('.'); saveSettings({ [grp]: { ...S.settings[grp], [key]: inp.value.trim() } }); }));
  $$('[data-model]').forEach(inp => inp.addEventListener('change', () => saveSettings({ models: { ...S.settings.models, [inp.dataset.model]: inp.value.trim() } })));
  $('#crawl').addEventListener('change', e => saveSettings({ crawlLimit: +e.target.value }));
  $('#aipages').addEventListener('change', e => saveSettings({ aiFilePages: Math.max(1, Math.min(200, +e.target.value || 20)) }));
  $('#signform').addEventListener('submit', async e => {
    e.preventDefault();
    const u = $('#signurl').value.trim(); if (!u) return;
    await guard(async () => { toast('Sign in in the new window, then close it.'); const list = await window.ds.session.signIn(u); S.settings.signins = list; renderSettings(); });
  });
}

// General, Appearance, Updates, Data and storage, About
const switchRow = (key, label, sub) => `<div class="setrow"><span><span style="display:block;font-weight:500">${label}</span>${sub ? `<span class="lbl">${sub}</span>` : ''}</span><button class="switch" role="switch" aria-checked="${!!S.settings[key]}" aria-label="${label}" data-act="toggleSetting" data-key="${key}"></button></div>`;
const fmtBytes = n => n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n >= 1e6 ? Math.round(n / 1e6) + ' MB' : n >= 1e3 ? Math.round(n / 1e3) + ' KB' : n + ' B';
function themeTile(key, name, bg, card, ink) {
  const on = S.settings.theme === key;
  return `<button class="theme-tile ${on ? 'on' : ''}" aria-pressed="${on}" data-act="theme" data-v="${key}">
    <span class="pv" style="background:${bg}"><span style="width:14px;display:flex;flex-direction:column;gap:5px"><i style="height:14px;border-radius:50%;background:${card}"></i><i style="height:14px;border-radius:50%;background:${ink}"></i><i style="height:14px;border-radius:50%;background:${card}"></i></span>
    <span style="flex:1;border-radius:10px;background:${card};padding:8px;display:flex;flex-direction:column;gap:5px"><i style="height:6px;width:60%;background:${ink}"></i><i style="height:5px;width:85%;background:${ink};opacity:.35"></i><i style="height:5px;width:70%;background:${ink};opacity:.35"></i></span></span>
    <span style="display:flex;align-items:center;gap:8px;margin-top:10px;font-weight:500">${on ? '<span class="dot" style="background:#0a64f0"></span>' : ''}${name}</span></button>`;
}
function updateBox() {
  const u = S.update || {}, r = u.latest;
  if (u.error) return `<div class="err">${esc(u.error)}</div>`;
  if (!r) return `<p class="mut" style="margin:0">${u.busy ? 'Checking…' : 'Not checked yet.'}</p>`;
  if (!r.available) return `<div class="inner" style="padding:14px 16px;display:flex;align-items:center;gap:10px">${svg('check', 18)}<span><b>You're up to date.</b> <span class="lbl">Version ${esc(r.current)} is the latest release.</span></span></div>`;
  const pct = u.progress && u.progress.pct != null ? u.progress.pct : null;
  return `<div class="inner upd">
    <div style="display:flex;align-items:center;gap:14px">${document.querySelector('.brand') ? document.querySelector('.brand').innerHTML.replace('width="46" height="46"', 'width="44" height="44"').replace(/id="([a-zA-Z]+)SB"/g, 'id="$1UP"').replace(/#([a-zA-Z]+)SB\)/g, '#$1UP)') : ''}<span><b style="display:block;font-size:15px">Version ${esc(r.version)} is available</b><span class="lbl">${r.publishedAt ? 'Released ' + fmt(r.publishedAt) : ''}${r.asset ? ' · ' + fmtBytes(r.asset.size) : ''}</span></span></div>
    ${r.notes ? `<div class="notes-md">${esc(r.notes)}</div>` : ''}
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
      ${u.file ? `<button class="btn" style="height:44px" data-act="updInstall">${/\.dmg$/.test(u.file) ? 'Open the new version' : 'Install and restart'}</button>`
        : `<button class="btn" style="height:44px" data-act="updDownload" ${u.downloading || !r.asset ? 'disabled' : ''}>${svg('down', 18)}${u.downloading ? 'Downloading…' : (r.asset && /\.dmg$/.test(r.asset.name) ? 'Download' : 'Update and restart')}</button>`}
      <button class="ghost" data-act="ext" data-url="${esc(r.url)}">Release notes</button>
    </div>
    ${u.downloading || u.file ? `<div style="height:6px;border-radius:6px;background:rgba(10,100,240,.15)"><div style="height:6px;width:${u.file ? 100 : pct || 2}%;border-radius:6px;background:#0a64f0;transition:width .2s"></div></div>` : ''}
    ${u.file && /\.dmg$/.test(u.file) ? '<p class="lbl" style="margin:0">This release can only be installed by hand: drag Argus from the window that opens into Applications.</p>' : ''}
    ${u.file && !/\.dmg$/.test(u.file) ? '<p class="lbl" style="margin:0">Argus will close, update itself and open again. Your scans and settings are kept.</p>' : ''}
  </div>`;
}
function settingsMore() {
  const s = S.settings, us = S.usage, ab = S.about;
  const part = (k, label, color) => { const v = us ? us.parts[k] : 0; const max = us ? Math.max(1, ...Object.values(us.parts)) : 1;
    return `<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;font-size:13px"><span style="display:flex;align-items:center;gap:8px"><span class="dot" style="background:${color}"></span>${label}</span><b>${us ? fmtBytes(v) : '…'}</b></div><div class="bar"><i style="width:${v / max * 100}%;background:${color}"></i></div></div>`; };
  return `
  <div class="row">
    <section class="card" id="set-general" style="flex:1 1 420px">
      <h2 class="h" style="margin-bottom:4px">General</h2>
      ${switchRow('openAtLogin', 'Open Argus when I log in')}
      ${switchRow('notifyOnFinish', 'Notify me when a scan finishes', 'Shows a system notification when the app is in the background.')}
      <div class="setrow"><span style="font-weight:500">When the app opens, show</span><div class="seg"><button class="pill ${s.startScreen !== 'last' ? 'on' : ''}" data-act="startScreen" data-v="home">Home</button><button class="pill ${s.startScreen === 'last' ? 'on' : ''}" data-act="startScreen" data-v="last">Last scan</button></div></div>
    </section>
    <section class="card" id="set-appearance" style="flex:1 1 420px;display:flex;flex-direction:column;gap:16px">
      <h2 class="h">Appearance</h2>
      <div style="display:flex;gap:12px;flex-wrap:wrap">
        ${themeTile('light', 'Light', 'linear-gradient(90deg,#b9d6ee,#eceff3)', '#ffffff', '#111316')}
        ${themeTile('dark', 'Dark', '#161617', '#1f1f21', '#ededee')}
        ${themeTile('system', 'System', 'linear-gradient(90deg,#b9d6ee 0%,#eceff3 50%,#161617 50%,#161617 100%)', '#c9ced6', '#111316')}
      </div>
      <p class="lbl" style="margin:0">System follows your ${S.info.platform === 'darwin' ? 'Mac' : 'Windows'} setting and switches with it.</p>
    </section>
  </div>
  ${settingsHelp()}
  <div class="row">
    <section class="card" id="set-updates" style="flex:1 1 420px;display:flex;flex-direction:column;gap:14px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h2 class="h">Updates</h2><span class="tag">Version ${esc(S.info.version)}</span></div>
      ${updateBox()}
      ${switchRow('autoUpdate', 'Check for updates when the app opens')}
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap"><span class="lbl">${s.lastUpdateCheck ? 'Last checked ' + fmt(s.lastUpdateCheck) : 'Never checked'} · from GitHub Releases</span><button class="ghost" data-act="updCheck" ${S.update && S.update.busy ? 'disabled' : ''}>${svg('refresh', 18)}${S.update && S.update.busy ? 'Checking…' : 'Check now'}</button></div>
    </section>
    <section class="card" id="set-data" style="flex:1 1 420px;display:flex;flex-direction:column;gap:14px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h2 class="h">Data and storage</h2><span class="tag">${us ? fmtBytes(us.total) + ' used' : '…'}</span></div>
      <div class="inner" style="padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px"><code style="font-size:12px;color:var(--ink2);word-break:break-all">${esc(us ? us.path : '')}</code><button class="pill sm" data-act="storageOpen">Open folder</button></div>
      ${part('scans', 'Scans and screenshots', '#0a64f0')}${part('local', 'Imported web files', '#7c4dff')}${part('knowledge', 'Knowledge sources', '#0f9488')}${part('reports', 'Reports', '#c76b00')}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px"><button class="ghost" data-act="storageClear" data-what="oldScans">Delete scans older than 30 days</button><button class="ghost" data-act="storageClear" data-what="local">Clear imported files</button><button class="ghost" data-act="storageClear" data-what="knowledge">Clear cached sources</button></div>
      <p class="lbl" style="margin:0">Everything stays on this computer. Your fix decisions and API keys are kept when you clear scans.</p>
    </section>
  </div>
  <section class="card" id="set-about" style="display:flex;flex-wrap:wrap;align-items:center;gap:24px">
    <span style="filter:drop-shadow(0 8px 16px rgba(20,30,50,.25))">${(document.querySelector('.brand') ? document.querySelector('.brand').innerHTML : '').replace('width="46" height="46"', 'width="72" height="72"').replace(/id="([a-zA-Z]+)SB"/g, 'id="$1AB"').replace(/#([a-zA-Z]+)SB\)/g, '#$1AB)')}</span>
    <div style="flex:1 1 280px;min-width:0"><h2 class="disp" style="margin:0;font-size:24px">Argus <span style="font-weight:500;color:var(--mut)">· Design Scanner</span></h2><p class="mut" style="margin:4px 0 0">Version ${esc(S.info.version)} · Finds design mistakes and gives UX advice grounded in your standards.</p>
      <p class="lbl" style="margin:6px 0 0">${ab ? `Electron ${esc(ab.electron)} · Chromium ${esc(ab.chrome)} · ${esc(ab.platform)} ${esc(ab.arch)}. ` : ''}AI by Claude. Knowledge sources belong to their publishers.</p></div>
    ${ab && ab.repo ? `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="ghost" data-act="ext" data-url="${esc(ab.repo)}">GitHub repository</button><button class="ghost" data-act="ext" data-url="${esc(ab.repo)}/releases">Release notes</button><button class="ghost" data-act="ext" data-url="${esc(ab.repo)}/issues/new">Report a problem</button><button class="ghost" data-act="ext" data-url="${esc(ab.repo)}#open-source-licences">Open-source licences</button></div>` : ''}
  </section>`;
}
async function loadSettingsExtras() {
  try {
    const [us, ab, st] = await Promise.all([window.ds.storage.usage(), S.about ? S.about : window.ds.about(), window.ds.update.state()]);
    S.usage = us; S.about = ab;
    if (st && st.latest && !(S.update && S.update.latest)) S.update = { ...(S.update || {}), latest: st.latest, file: st.downloaded };
    if (S.screen === 'settings') { const y = view.scrollTop; renderSettingsOnly(); view.scrollTop = y; }
  } catch (e) { /* the basic settings still work */ }
}
function renderSettingsOnly() { const y = view.scrollTop; window.__skipExtras = true; renderSettings(); window.__skipExtras = false; view.scrollTop = y; }

async function saveSettings(patch) {
  await guard(async () => { S.settings = await window.ds.settings.save(patch); });
}

// ---------------- reports ----------------
function renderReports() {
  const cur = S.data && S.data.scan;
  const byExt = { css: ['CSS fixes', '#0a64f0'], md: ['Markdown', '#7c4dff'], html: ['HTML report', '#c76b00'] };
  view.innerHTML = header('Reports', 'Export fixes as CSS, or share the findings and review as Markdown or an HTML report.', cur ? `<span class="tag">${esc(siteName(cur))}</span>
    <button class="ghost" data-act="export" data-f="css">${svg('down', 18)}CSS</button><button class="ghost" data-act="export" data-f="md">${svg('down', 18)}Markdown</button><button class="btn" data-act="export" data-f="html">${svg('down', 18)}HTML report</button>` : '') + `
  <section class="card">
    <h2 class="h" style="margin-bottom:16px">Saved reports</h2>
    ${S.reports.length ? `<ul style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px">${S.reports.map(r => `<li class="inner" style="padding:14px 18px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px">
      <span style="display:flex;gap:14px;align-items:center;min-width:0"><span class="kind" style="color:${(byExt[r.ext] || ['', '#5f6670'])[1]}">${esc(r.ext.toUpperCase())}</span><span style="min-width:0"><b style="display:block">${esc(r.file)}</b><span class="lbl">${esc((byExt[r.ext] || [r.ext])[0])} · ${fmt(r.at)} · ${Math.max(1, Math.round(r.size / 1024))} KB</span></span></span>
      <span style="display:flex;gap:6px;flex-wrap:wrap"><button class="pill sm" data-act="repOpen" data-f="${esc(r.path)}">Open</button><button class="pill sm" data-act="repReveal" data-f="${esc(r.path)}">${svg('folder', 16)}Show in folder</button><button class="pill sm" data-act="repSave" data-f="${esc(r.path)}">${svg('down', 16)}Save a copy</button></span></li>`).join('')}</ul>`
      : `<div class="empty">${cur ? 'Export the open scan with the buttons above.' : 'Open a scan, then export it here.'}</div>`}
  </section>`;
}

// ---------------- one click handler for every screen ----------------
const actions = {
  nav: el => go(el.dataset.to),
  ext: el => window.ds.openExternal(el.dataset.url),
  toggleDevice: el => {
    const d = el.dataset.dev; const set = new Set(S.settings.devices);
    set.has(d) ? set.delete(d) : set.add(d);
    if (!set.size) return toast('Keep at least one screen size.', true);
    saveSettings({ devices: Object.keys(S.info.devices).filter(k => set.has(k)) }).then(render);
  },
  pickFiles: async el => { const paths = await window.ds.local.pick(el && el.dataset.kind); if (paths && paths.length) importAndScan(paths, el && el.dataset.focus ? chatOf(el.dataset.focus).plan : null); },
  askExample: el => askSend(el.dataset.ctx, el.dataset.q),
  askReset: el => { S.chats[el.dataset.ctx] = null; renderAsk(); const i = $('#askin'); if (i) i.focus(); },
  askMenu: el => { const c = chatOf(el.dataset.ctx); c.menu = !c.menu; renderAsk(); },
  askLink: el => { const c = chatOf(el.dataset.ctx); c.menu = false; c.linkOpen = true; renderAsk(); },
  askLinkAdd: el => {
    const c = chatOf(el.dataset.ctx), v = ($('#asklink') ? $('#asklink').value : '').trim();
    if (!v) return;
    if (!/^[a-z]+:\/\//i.test(v) && !/^[\w-]+(\.[\w-]+)+/.test(v)) return toast('That doesn’t look like a link.', true);
    c.att.url = /^https?:\/\//i.test(v) ? v : 'https://' + v; c.linkOpen = false; renderAsk(); const i = $('#askin'); if (i) i.focus();
  },
  askFiles: async el => {
    const c = chatOf(el.dataset.ctx); c.menu = false;
    const paths = await window.ds.local.pick(el.dataset.kind);
    if (paths && paths.length) c.att.files = c.att.files.concat(paths).slice(0, 300);
    renderAsk(); const i = $('#askin'); if (i) i.focus();
  },
  askUnattach: el => { const c = chatOf($('#ask').dataset.ctx); if (el.dataset.what === 'url') c.att.url = ''; else c.att.files.splice(+el.dataset.i, 1); renderAsk(); },
  askGo: el => {
    const c = chatOf(el.dataset.ctx);
    const m = [...c.messages].reverse().find(x => x.role === 'user' && x.att && (x.att.url || x.att.files.length));
    if (!m || !c.plan) return;
    if (el.dataset.use === 'url') startScan({ url: m.att.url, focus: c.plan }); else importAndScan(m.att.files, c.plan);
  },
  toggleFileAI: () => { saveSettings({ aiFileCheck: !(S.settings.aiFileCheck !== false) }).then(() => render()); },
  back: () => travel(-1),
  forward: () => travel(1),
  cancelScan: () => S.running && window.ds.scan.cancel(S.running.id),
  toggleLog: () => {
    S.showLog = !S.showLog;
    const lg = $('#log'), b = document.querySelector('[data-act=toggleLog]');
    if (!lg || !b) return render();
    lg.hidden = !S.showLog; b.setAttribute('aria-expanded', S.showLog); updateProgress();
    if (S.showLog) lg.scrollTop = lg.scrollHeight;
  },
  openScan: el => guard(() => openScan(el.dataset.site, el.dataset.id)),
  device: el => { S.device = el.dataset.dev; S.selected = null; S.previews = {}; renderScan(); },
  mode: el => { S.mode = el.dataset.mode; S.previews = {}; renderScan(); },
  reloadLive: () => { if (wv) { S.previews = {}; wv.reload(); renderScanParts(); } else setupViewer(); },
  scope: el => { S.scope = el.dataset.scope; S.selected = null; $$('[data-act=scope]').forEach(b => { const on = b.dataset.scope === S.scope; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); renderScanParts(); },
  gotoPage: el => { S.scope = 'page'; $$('[data-act=scope]').forEach(b => { const on = b.dataset.scope === 'page'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); showPage(el.dataset.path); },
  gotoIssue: el => {
    S.scope = 'page'; $$('[data-act=scope]').forEach(b => { const on = b.dataset.scope === 'page'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    showPage(el.dataset.path);
    S.selected = el.dataset.key; renderScanParts();
    setTimeout(() => { focusMark(S.selected); const card = document.querySelector(`.issue[data-key="${el.dataset.key}"]`); if (card) card.scrollIntoView({ block: 'nearest' }); }, 350);
  },
  pageStep: el => {
    const pages = S.data.scan.pages, i = pages.findIndex(p => p.path === S.page) + (+el.dataset.step);
    if (i >= 0 && i < pages.length) showPage(pages[i].path);
  },
  resetFilters: () => { S.cat = null; S.fkind = null; S.fsrc = null; S.fq = ''; S.sort = 'position'; if ($('#fq')) $('#fq').value = ''; if ($('#fsort')) $('#fsort').value = 'position'; if ($('#fsrc')) $('#fsrc').value = ''; renderScanParts(); S.mode === 'live' ? drawLiveMarks() : setupViewer(); },
  cat: el => { S.cat = el.dataset.cat || null; renderScanParts(); S.mode === 'live' ? drawLiveMarks() : setupViewer(); },
  filter: el => { S.filter = el.dataset.f; renderScanParts(); S.mode === 'live' ? drawLiveMarks() : setupViewer(); },
  select: (el, e) => {
    if (e.target.closest('[data-stop], button, textarea, a')) return;
    S.selected = S.selected === el.dataset.key ? null : el.dataset.key;
    renderScanParts(); if (S.selected) focusMark(S.selected);
  },
  preview: el => guard(() => togglePreview(el.dataset.key)),
  status: el => guard(() => setStatus(el.dataset.key, el.dataset.st)),
  askAI: el => askAI(el.dataset.key),
  runReview: () => runReview(),
  copyReport: el => guard(async () => {
    const r = await window.ds.review.copy(S.current.site, S.current.id, S.reviewPage || S.page);
    toast(`Report copied (${Math.round(r.chars / 1000)}k characters). Paste it into Claude and drag in the screenshots.`);
    window.ds.openExternal('https://claude.ai/new');
  }, el),
  kbFetch: el => fetchSource(el.dataset.id),
  kbFetchAll: () => fetchAll(false),
  kbAddFile: el => guard(async () => { const added = await window.ds.kb.addFile(); if (!added || !added.length) return; S.kb = await window.ds.kb.list(); renderKnowledge(); toast(added.length === 1 ? `Added ${added[0].title}.${added[0].brand ? ' It is used as brand guidelines.' : ''}` : `Added ${added.length} files.`); }, el),
  kbBrand: el => guard(async () => { const k = S.kb.find(x => x.id === el.dataset.id); await window.ds.kb.brand(el.dataset.id, !(k && k.brand)); S.kb = await window.ds.kb.list(); renderKnowledge(); }, el),
  kbRemove: el => guard(async () => { if (!confirm('Remove this source?')) return; S.kb = await window.ds.kb.remove(el.dataset.id); renderKnowledge(); }),
  kbPreview: el => guard(async () => { const id = el.dataset.id; if (S.kbOpen[id]) delete S.kbOpen[id]; else S.kbOpen[id] = await window.ds.kb.preview(id); renderKnowledge(); }),
  useProvider: el => saveSettings({ provider: el.dataset.p }).then(renderSettings),
  saveKey: el => guard(async () => {
    const name = el.dataset.name, inp = $('#k-' + name.replace('.', '\\.'));
    if (!inp.value.trim()) return toast('Type the key first.', true);
    S.secrets = await window.ds.settings.setSecret(name, inp.value.trim());
    toast('Saved and encrypted.'); renderSettings();
  }, el),
  clearKey: el => guard(async () => { S.secrets = await window.ds.settings.setSecret(el.dataset.name, ''); renderSettings(); }),
  pickSA: () => guard(async () => { const r = await window.ds.settings.pickServiceAccount(); if (r) { S.secrets = r; toast('Service account saved and encrypted.'); renderSettings(); } }),
  testAI: el => guard(async () => { const r = await window.ds.review.test(); toast(`Connected${r.model ? ' to ' + r.model : ''}.`); }, el),
  fullPage: el => saveSettings({ fullPage: el.dataset.v === '1' }).then(renderSettings),
  clearSessions: el => guard(async () => { if (!confirm('Sign out of every site the scanner is signed in to?')) return; await window.ds.session.clear(); S.settings.signins = []; renderSettings(); }, el),
  export: el => guard(async () => { const f = await window.ds.report.exportScan(S.current.site, S.current.id, el.dataset.f); S.reports = await window.ds.report.list(); renderReports(); toast('Exported ' + f.split(/[\\/]/).pop()); note('Exported ' + f.split(/[\\/]/).pop(), 'ok'); }, el),
  repOpen: el => window.ds.report.open(el.dataset.f),
  repReveal: el => window.ds.report.reveal(el.dataset.f),
  jump: el => { const t = document.getElementById(el.dataset.to); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  toggleSetting: el => saveSettings({ [el.dataset.key]: !S.settings[el.dataset.key] }).then(renderSettingsOnly),
  startScreen: el => saveSettings({ startScreen: el.dataset.v }).then(renderSettingsOnly),
  theme: el => saveSettings({ theme: el.dataset.v }).then(renderSettingsOnly),
  updCheck: async () => {
    S.update = { ...(S.update || {}), busy: true, error: '' }; renderSettingsOnly();
    try { const r = await window.ds.update.check(); S.update = { latest: r }; S.settings.lastUpdateCheck = r.checkedAt; if (!r.available) toast("You're up to date."); }
    catch (e) { S.update = { error: e.message }; }
    if (S.screen === 'settings') renderSettingsOnly();
  },
  updDownload: async () => {
    S.update = { ...S.update, downloading: true, progress: null, error: '' }; renderSettingsOnly();
    try {
      const f = await window.ds.update.download();
      S.update = { ...S.update, downloading: false, file: f };
      note('Update downloaded: ' + f.split(/[\\/]/).pop(), 'ok');
      if (!/\.dmg$/.test(f)) { renderSettingsOnly(); return actions.updInstall(document.querySelector('[data-act=updInstall]')); }
    }
    catch (e) { S.update = { ...S.update, downloading: false }; toast(e.message, true); }
    if (S.screen === 'settings') renderSettingsOnly();
  },
  updInstall: el => guard(async () => {
    const r = await window.ds.update.install();
    if (r.action === 'restart') toast('Installing the update. Argus will open again in a moment.');
    else if (r.action === 'manual') toast(r.why + ' The new version is shown in Finder: drag it into Applications.', true);
    else if (r.action === 'dmg') toast('Drag Argus into Applications to replace the old version.');
  }, el),
  storageOpen: () => window.ds.storage.open(),
  storageClear: el => guard(async () => {
    const what = el.dataset.what;
    const msg = { oldScans: 'Delete every scan older than 30 days, with its screenshots and AI review? This cannot be undone.', local: 'Delete all imported web files? Scans made from them keep their results and screenshots, but their live preview will stop working.', knowledge: 'Delete the cached text of all knowledge sources? They stay in your list and can be fetched again.' }[what];
    if (!confirm(msg)) return;
    const r = await window.ds.storage.clear(what);
    S.usage = r.usage; toast(`Cleared ${r.removed} item${r.removed === 1 ? '' : 's'}.`);
    if (what === 'oldScans') S.scans = await window.ds.scan.list();
    if (what === 'knowledge') S.kb = await window.ds.kb.list();
    renderSettingsOnly();
  }, el),
  repSave: el => guard(async () => { const p = await window.ds.report.saveAs(el.dataset.f); if (p) toast('Saved.'); })
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (el) {
    if (el.tagName === 'A') e.preventDefault();
    actions[el.dataset.act] && actions[el.dataset.act](el, e);
    return;
  }
  const nav = e.target.closest('[data-go]');
  if (nav) go(nav.dataset.go);
  const bell = e.target.closest('#bell'), box = $('#activity');
  if (bell) { box.hidden = !box.hidden; bell.setAttribute('aria-expanded', String(!box.hidden)); if (!box.hidden) { $('#unread').hidden = true; renderActivity(); } }
  else if (!box.hidden && !e.target.closest('#activity')) { box.hidden = true; $('#bell').setAttribute('aria-expanded', 'false'); }
});
// keyboard and mouse: ⌘[ / ⌘] (Ctrl on Windows), Alt+Left / Alt+Right, and the mouse's back and forward buttons
document.addEventListener('keydown', e => {
  const t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  if ((e.metaKey || e.ctrlKey) && (e.key === '[' || e.key === ']')) { e.preventDefault(); travel(e.key === '[' ? -1 : 1); }
  else if (e.altKey && !typing && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); travel(e.key === 'ArrowLeft' ? -1 : 1); }
  else if (S.screen === 'scan' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && S.data && S.data.scan.pages.length > 1) {
    const b = $(e.key === 'ArrowLeft' ? '#pprev' : '#pnext'); if (b && !b.disabled) { e.preventDefault(); actions.pageStep(b); }
  }
});
document.addEventListener('mouseup', e => { if (e.button === 3 || e.button === 4) { e.preventDefault(); travel(e.button === 3 ? -1 : 1); } });
window.addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(() => { if (S.screen === 'scan') setupViewer(); }, 250); });

// ---------------- start ----------------
(async function start() {
  try {
    S.info = await window.ds.info();
    document.body.classList.add(S.info.platform);
    $$('.nav[data-go]').forEach(b => { b.innerHTML = svg(b.dataset.go); });
    const st = await window.ds.settings.get();
    S.settings = st.settings; S.secrets = st.secrets;
    // each list loads on its own, so one unreadable folder can't stop the app from opening
    const safe = (name, pr) => pr.catch(e => { note(`Couldn't load ${name}: ${e.message}`, 'bad'); return []; });
    [S.scans, S.kb, S.reports] = await Promise.all([safe('your scans', window.ds.scan.list()), safe('knowledge sources', window.ds.kb.list()), safe('saved reports', window.ds.report.list())]);
    if (S.settings.startScreen === 'last' && S.scans[0]) await openScan(S.scans[0].site, S.scans[0].id).catch(() => go('home'));
    else go('home');
    helpOnStart();
    fetchAll(true); // first run: fetch the default knowledge sources in the background
  } catch (e) { view.innerHTML = `<div class="err">The app could not start: ${esc(e.message)}</div>`; }

  window.ds.update.onStatus(r => {
    S.update = { ...(S.update || {}), latest: r, busy: false };
    if (r.available) { note(`Argus ${r.version} is available. Open Settings → Updates to install it.`, 'info'); toast(`Version ${r.version} is available. See Settings → Updates.`); }
    if (S.screen === 'settings') renderSettingsOnly();
  });
  window.ds.update.onProgress(p => {
    S.update = { ...(S.update || {}), progress: p };
    const bar = document.querySelector('.upd [style*="transition:width"]'); if (bar && p.pct != null) bar.style.width = p.pct + '%';
  });
  window.ds.scan.onProgress(p => {
    if (!S.running || p.scanId !== S.running.id) return;
    if (p.pct != null) S.pct = p.pct;
    if (p.msg) {
      S.log.push(p.msg);
      if (p.error) S.errs = (S.errs || 0) + 1; else S.status = p.msg;
    }
    if (p.failed) { S.running = null; toast(p.msg, true); note(p.msg, 'bad'); if (['home', 'web', 'files'].includes(S.screen)) render(); return; }
    updateProgress();
  });
  window.ds.scan.onDone(async p => {
    S.running = null;
    S.scans = await window.ds.scan.list();
    if (p.status === 'cancelled') toast('Scan stopped. The pages scanned so far are saved.');
    const done = S.scans.find(x => x.id === p.id);
    note(done && done.summary ? `Scan of ${siteName(done)} finished: score ${done.summary.overall}, ${plural(done.summary.open, 'open mistake')}.` : `Scan ${p.status === 'cancelled' ? 'stopped' : 'finished'}.`, p.status === 'cancelled' ? 'info' : 'ok');
    await openScan(p.site, p.id).catch(e => toast(e.message, true));
  });
})();
