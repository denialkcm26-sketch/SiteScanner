const { app, BrowserWindow, ipcMain, protocol, net, shell, dialog, webContents, nativeTheme, session, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const store = require('./store');
const secrets = require('./secrets');
const knowledge = require('./knowledge');
const ai = require('./ai');
const exporter = require('./exporter');
const local = require('./local');
const updater = require('./updater');
const storage = require('./storage');
const { Scan, openSignIn, clearSessions, PARTITION } = require('./scanner');
const { FileScan } = require('./files');
const { applyDecisions, score } = require('./issues');
const { DEVICES, KINDS, CATEGORIES, PROVIDERS } = require('./defaults');

// ---------- renamed from SiteScanner to Argus (1.3.0) ----------
// Electron keeps data in a folder named after the app, so the new name would start empty. On first start,
// move the old SiteScanner folder (scans, reports, settings, knowledge, saved sign-ins) to Argus's.
// original-fs: Electron's own fs treats .asar files as folders, which can break moving them.
const ofs = (() => { try { return require('original-fs'); } catch (e) { return fs; } })();
function adoptOldData() {
  const oldDir = path.join(app.getPath('appData'), 'SiteScanner');
  const newDir = app.getPath('userData');
  if (path.resolve(oldDir) === path.resolve(newDir) || !ofs.existsSync(oldDir)) return null;
  if (ofs.existsSync(path.join(newDir, 'settings.json'))) return null; // already moved, or Argus has its own data
  try {
    if (!ofs.existsSync(newDir)) ofs.renameSync(oldDir, newDir);
    else for (const n of ofs.readdirSync(oldDir)) {
      const to = path.join(newDir, n);
      if (!ofs.existsSync(to)) ofs.renameSync(path.join(oldDir, n), to);
    }
    return 'moved';
  } catch (e) {
    app.setPath('userData', oldDir); // couldn't move it: keep using the old folder where it is
    return 'kept';
  }
}
const ADOPTED = process.env.SITESCANNER_E2E ? null : adoptOldData();

// Mac: an in-app update from SiteScanner replaces the app inside SiteScanner.app. Rename the bundle to
// Argus.app (the Dock and Finder follow the rename) and start again from there.
function renameBundle() {
  if (process.platform !== 'darwin' || !app.isPackaged) return false;
  const bundle = path.resolve(process.execPath, '..', '..', '..');
  if (path.basename(bundle) !== 'SiteScanner.app') return false;
  const target = path.join(path.dirname(bundle), 'Argus.app');
  try {
    if (ofs.existsSync(target)) return false;
    ofs.accessSync(path.dirname(bundle), ofs.constants.W_OK);
    ofs.renameSync(bundle, target);
  } catch (e) { return false; }
  app.relaunch({ execPath: path.join(target, 'Contents', 'MacOS', path.basename(process.execPath)) });
  app.exit(0);
  return true;
}
const RENAMING = renameBundle();

// Screenshots are shown in the app through ds://, limited to the app's own data folder.
protocol.registerSchemesAsPrivileged([
  { scheme: 'ds', privileges: { standard: true, secure: true, supportFetchAPI: true } },
  // web files you import (zip / html) are served to the scanner and the live preview from here
  { scheme: 'dslocal', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

let win = null;
const running = new Map();

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 940, minWidth: 1024, minHeight: 700,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#161617' : '#eceff3',
    title: 'Argus',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: true }
  });
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
}

// A network error from a request nobody is waiting on any more (a link check, a source download) must never
// stop the app with an error dialog: log it and carry on. Anything else still shows the usual message.
process.on('uncaughtException', err => {
  const msg = String(err && (err.stack || err.message) || err);
  if (/net::ERR_|SimpleURLLoader|AbortError|The operation was aborted/.test(msg)) { console.warn('[network]', msg.split('\n')[0]); return; }
  console.error(err);
  try { dialog.showErrorBox('Argus ran into a problem', msg); } catch {}
});
process.on('unhandledRejection', err => { console.warn('[unhandled]', String(err && (err.message || err))); });

app.whenReady().then(() => {
  if (RENAMING) return;
  // Present a plain Chrome browser to websites. The default user agent includes "Electron" and the app
  // name, which bot protection (Cloudflare, Akamai) blocks with HTTP 403 before the page can be scanned.
  const ua = session.defaultSession.getUserAgent().replace(/\s(Electron|SiteScanner|sitescanner|Argus|argus)\/\S+/g, '');
  app.userAgentFallback = ua;
  for (const s of [session.defaultSession, session.fromPartition(PARTITION), session.fromPartition('knowledge')]) s.setUserAgent(ua);
  store.init(app.getPath('userData'));
  nativeTheme.themeSource = store.getSettings().theme || 'light';
  knowledge.list(); // seeds the default sources on first run

  protocol.handle('ds', req => {
    const u = new URL(req.url);
    const rel = decodeURIComponent(u.hostname + u.pathname);
    const full = path.resolve(store.root(), rel);
    if (!full.startsWith(path.resolve(store.root()) + path.sep)) return new Response('Not allowed', { status: 403 });
    return net.fetch(pathToFileURL(full).toString());
  });
  const serveLocal = req => {
    const full = local.resolve(req.url);
    if (!full) return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain' } });
    return net.fetch(pathToFileURL(full).toString());
  };
  protocol.handle('dslocal', serveLocal);
  session.fromPartition(PARTITION).protocol.handle('dslocal', serveLocal);
  if (process.env.SITESCANNER_E2E) return require('../../test/e2e/run.js')({ Scan, local, store, applyDecisions, score }).then(code => app.exit(code), e => { console.error(e); app.exit(1); });
  createWindow();
  // check for a new version a few seconds after start, if that's switched on
  setTimeout(() => { if (store.getSettings().autoUpdate) checkForUpdate(false); }, 6000);
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin' && !process.env.SITESCANNER_E2E) app.quit(); });

// The live page preview is a <webview> on the scanner's session; lock it down.
app.on('web-contents-created', (_e, contents) => {
  contents.on('will-attach-webview', (event, webPreferences, params) => {
    delete webPreferences.preload;
    webPreferences.nodeIntegration = false;
    webPreferences.contextIsolation = true;
    webPreferences.sandbox = true;
    if (params.partition !== PARTITION) event.preventDefault();
  });
  if (contents.getType() === 'webview') contents.setWindowOpenHandler(() => ({ action: 'deny' }));
});

// ---------- helpers ----------
function fullScan(site, id) {
  const scan = store.loadScan(site, id);
  if (!scan) throw new Error('That scan no longer exists.');
  const issues = applyDecisions(scan.issues, store.getFixes(site));
  return { scan, issues, summary: score(issues, scan.pages), review: store.getReview(site, id) };
}
const handle = (name, fn) => ipcMain.handle(name, async (_e, ...args) => {
  try { return { ok: true, data: await fn(...args) }; } catch (e) { console.error(name, e); return { ok: false, error: String(e.message || e) }; }
});

// ---------- app info ----------
handle('app:info', () => ({ devices: DEVICES, kinds: KINDS, categories: CATEGORIES, providers: PROVIDERS, version: app.getVersion(), platform: process.platform, secureStorage: secrets.available() }));

// ---------- scans ----------
handle('scan:start', opts => {
  const s = opts && opts.files ? new FileScan(opts) : new Scan(opts);
  running.set(s.id, s);
  s.on('progress', p => { if (win && !win.isDestroyed()) win.webContents.send('scan:progress', p); });
  s.run()
    .then(scan => {
      const issues = applyDecisions(scan.issues, store.getFixes(scan.site));
      scan.summary = score(issues, scan.pages);
      store.saveScan(scan);
      win && win.webContents.send('scan:done', { site: scan.site, id: scan.id, status: scan.status });
      if (store.getSettings().notifyOnFinish && Notification.isSupported() && !(win && win.isFocused())) {
        const n = new Notification({ title: scan.status === 'cancelled' ? 'Scan stopped' : 'Scan finished', body: `${scan.label || new URL(scan.url).hostname}: score ${scan.summary.overall}, ${scan.summary.open} open mistakes.` });
        n.on('click', () => { if (win) { win.show(); win.focus(); } });
        n.show();
      }
    })
    .catch(e => win && win.webContents.send('scan:progress', { scanId: s.id, site: s.site, msg: 'Scan failed: ' + (e.message || e), error: true, done: true, failed: true }))
    .finally(() => running.delete(s.id));
  return { id: s.id, site: s.site };
});
handle('local:pick', async kind => {
  const design = { name: 'Images and PDFs', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'bmp', 'svg', 'pdf', 'zip'] };
  const web = { name: 'Websites (.zip, .html)', extensions: ['zip', 'html', 'htm'] };
  const r = await dialog.showOpenDialog(win, {
    title: kind === 'design' ? 'Choose images or PDFs to check' : 'Choose a website to scan (.zip or .html)',
    filters: kind === 'design' ? [design] : kind === 'web' ? [web] : [web, design],
    properties: ['openFile', 'multiSelections', ...(process.platform === 'darwin' ? ['openDirectory'] : [])]
  });
  return r.canceled ? null : r.filePaths;
});
// focused scans: turn what the person asked for into a plan (Claude when an AI key is set, keyword rules otherwise)
handle('focus:plan', async messages => {
  const st = store.getSettings();
  const p = st.provider;
  const hasAI = !!(p && p !== 'copy' && (p !== 'anthropic' || secrets.getSecret('anthropic.apiKey')) && (p !== 'foundry' || secrets.getSecret('foundry.apiKey')));
  return require('./focus').plan(messages, st, hasAI);
});
handle('local:import', paths => local.importFiles((paths || []).map(String)));
handle('scan:cancel', id => { const s = running.get(id); if (s) s.cancel(); return true; });
handle('scan:list', () => store.listScans());
handle('scan:get', (site, id) => fullScan(site, id));
handle('scan:delete', (site, id) => { store.deleteScan(site, id); return true; });

// ---------- fixes ----------
handle('fix:set', (site, id, key, patch) => {
  const allowed = {};
  if (patch.status && ['open', 'resolved', 'ignored'].includes(patch.status)) allowed.status = patch.status;
  if ('css' in patch) allowed.css = patch.css ? String(patch.css).slice(0, 20000) : null;
  if ('aiFix' in patch) allowed.aiFix = patch.aiFix;
  store.setFix(site, key, allowed);
  const r = fullScan(site, id);
  r.scan.summary = r.summary; store.saveScan(r.scan);
  return r;
});
// Preview a fix inside the live page: webContents.insertCSS, undone with removeInsertedCSS.
handle('fix:preview', async (wcId, css) => {
  const wc = webContents.fromId(wcId);
  if (!wc || wc.getType() !== 'webview') throw new Error('The live page is not open.');
  return wc.insertCSS(String(css), { cssOrigin: 'author' });
});
handle('fix:unpreview', async (wcId, key) => {
  const wc = webContents.fromId(wcId);
  if (wc && key) await wc.removeInsertedCSS(key);
  return true;
});
handle('fix:ai', async (site, id, key, ctx) => {
  const { scan, issues } = fullScan(site, id);
  const issue = issues.find(i => i.key === key);
  if (!issue) throw new Error('Mistake not found.');
  const fix = await ai.fixIssue(scan, issue, ctx || {});
  store.setFix(site, key, { aiFix: fix });
  return fix;
});

// ---------- AI review ----------
handle('review:run', async (site, id, pagePath) => {
  const { scan, issues } = fullScan(site, id);
  const review = await ai.review(scan, issues, pagePath || scan.pages[0].path);
  store.saveReview(site, id, review);
  return review;
});
handle('review:copy', async (site, id, pagePath) => {
  const { scan, issues } = fullScan(site, id);
  return ai.copyReport(scan, issues, pagePath || scan.pages[0].path);
});
handle('ai:test', () => ai.test());

// ---------- knowledge ----------
handle('kb:list', () => knowledge.list());
handle('kb:add', (url, title) => knowledge.add(url, title));
handle('kb:addFile', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Choose brand guidelines or design rules',
    filters: [{ name: 'PDF, text or Markdown', extensions: ['pdf', 'txt', 'md', 'markdown'] }],
    properties: ['openFile', 'multiSelections']
  });
  if (r.canceled) return [];
  const out = [];
  for (const f of r.filePaths) out.push(await knowledge.addFile(f));
  return out;
});
handle('kb:brand', (id, on) => knowledge.setBrand(id, on));
handle('kb:remove', id => { knowledge.remove(id); return knowledge.list(); });
handle('kb:fetch', id => knowledge.fetchOne(id));
handle('kb:preview', id => knowledge.text(id).slice(0, 4000));

// ---------- settings ----------
handle('settings:get', () => ({ settings: store.getSettings(), secrets: secrets.describe() }));
handle('settings:save', patch => {
  const ok = ['provider', 'models', 'bedrock', 'vertex', 'foundry', 'crawlLimit', 'devices', 'fullPage', 'openAtLogin', 'notifyOnFinish', 'startScreen', 'theme', 'autoUpdate', 'aiFileCheck', 'aiFilePages', 'tips', 'welcomeSeen', 'seenVersion'];
  const clean = Object.fromEntries(Object.entries(patch || {}).filter(([k]) => ok.includes(k)));
  if (clean.provider && !PROVIDERS[clean.provider]) delete clean.provider;
  if (clean.crawlLimit) clean.crawlLimit = Math.max(1, Math.min(500, parseInt(clean.crawlLimit, 10) || 20));
  if ('aiFilePages' in clean) clean.aiFilePages = Math.max(1, Math.min(200, parseInt(clean.aiFilePages, 10) || 20));
  if ('theme' in clean) { if (!['light', 'dark', 'system'].includes(clean.theme)) delete clean.theme; else nativeTheme.themeSource = clean.theme; }
  if ('startScreen' in clean && !['home', 'last'].includes(clean.startScreen)) delete clean.startScreen;
  for (const k of ['openAtLogin', 'notifyOnFinish', 'autoUpdate', 'fullPage', 'aiFileCheck', 'tips', 'welcomeSeen']) if (k in clean) clean[k] = !!clean[k];
  if ('seenVersion' in clean) clean.seenVersion = /^\d+\.\d+\.\d+$/.test(String(clean.seenVersion)) ? String(clean.seenVersion) : null;
  if ('openAtLogin' in clean) app.setLoginItemSettings({ openAtLogin: clean.openAtLogin });
  return store.saveSettings(clean);
});
handle('secret:set', (name, value) => {
  const allowed = ['anthropic.apiKey', 'bedrock.accessKeyId', 'bedrock.secretAccessKey', 'bedrock.sessionToken', 'vertex.serviceAccount', 'foundry.apiKey'];
  if (!allowed.includes(name)) throw new Error('Unknown key.');
  if (name === 'vertex.serviceAccount' && value) JSON.parse(value); // must be valid JSON
  secrets.setSecret(name, value);
  return secrets.describe();
});
handle('secret:pickFile', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Choose your service account key (JSON)', filters: [{ name: 'JSON', extensions: ['json'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return null;
  const txt = fs.readFileSync(r.filePaths[0], 'utf8');
  JSON.parse(txt);
  secrets.setSecret('vertex.serviceAccount', txt);
  return secrets.describe();
});

// ---------- browser sign-ins ----------
handle('session:signin', async url => {
  const u = new URL(/^https?:\/\//.test(url) ? url : 'https://' + url);
  await openSignIn(u.href, win);
  const s = store.getSettings();
  const list = new Set(s.signins || []); list.add(u.hostname);
  store.saveSettings({ signins: [...list] });
  return [...list];
});
handle('session:clear', async () => { await clearSessions(); store.saveSettings({ signins: [] }); return []; });

// ---------- reports ----------
handle('report:export', (site, id, format) => {
  const { scan, issues, summary, review } = fullScan(site, id);
  return exporter.exportScan(scan, issues, summary, review, format);
});
handle('report:list', () => store.listReports());
const insideData = f => { const full = path.resolve(f); if (!full.startsWith(path.resolve(store.root()) + path.sep)) throw new Error('Not allowed.'); return full; };
handle('report:open', f => shell.openPath(insideData(f)));
handle('report:reveal', f => { shell.showItemInFolder(insideData(f)); return true; });
handle('report:saveAs', async f => {
  const full = insideData(f);
  const r = await dialog.showSaveDialog(win, { defaultPath: path.basename(full) });
  if (r.canceled || !r.filePath) return null;
  fs.copyFileSync(full, r.filePath);
  return r.filePath;
});
handle('open:external', url => { if (/^https?:\/\//.test(url)) shell.openExternal(url); return true; });

// ---------- updates ----------
async function checkForUpdate(manual) {
  try {
    const r = await updater.check();
    store.saveSettings({ lastUpdateCheck: r.checkedAt });
    if (win && !win.isDestroyed() && (r.available || manual)) win.webContents.send('update:status', r);
    return r;
  } catch (e) {
    if (manual) throw e;
    return null; // quiet when the automatic check fails (offline, rate limit)
  }
}
updater.events.on('progress', p => { if (win && !win.isDestroyed()) win.webContents.send('update:progress', p); });
handle('update:check', () => checkForUpdate(true));
handle('update:state', () => updater.state());
handle('update:download', () => updater.download());
handle('update:install', () => updater.install());

// ---------- data and storage ----------
handle('storage:usage', () => storage.usage());
handle('storage:open', () => shell.openPath(store.root()));
handle('storage:clear', async what => {
  const r = storage.clear(what);
  return { ...r, usage: storage.usage() };
});

// ---------- about ----------
handle('about:info', () => ({
  version: app.getVersion(), electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node,
  platform: process.platform, arch: process.arch, dataPath: store.root(), repo: (() => { try { const r = updater.repo(); return `https://github.com/${r.owner}/${r.name}`; } catch (e) { return ''; } })()
}));
