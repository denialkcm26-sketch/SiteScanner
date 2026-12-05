// Runs a scan in a hidden Chromium window: crawls same-site pages, loads each one at every screen size,
// runs the checks, scrolls through for the on-screen checks, takes full-page screenshots and tests links.
// The window uses the persistent 'persist:scanner' session, so sites you signed in to stay signed in.
const { BrowserWindow, session } = require('electron');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const store = require('./store');
const { DEVICES } = require('./defaults');
const { mergeFindings, hash } = require('./issues');

const PARTITION = 'persist:scanner';
const CHECKS = fs.readFileSync(path.join(__dirname, '..', 'engine', 'checks.js'), 'utf8');
const SKIP_EXT = /\.(pdf|zip|rar|7z|gz|dmg|exe|msi|pkg|jpg|jpeg|png|gif|webp|avif|svg|ico|mp4|mov|webm|mp3|wav|ogg|docx?|xlsx?|pptx?|csv|json|xml|rss|txt|woff2?|ttf|otf|css|js)$/i;
const TRACKING = /^(utm_|fbclid$|gclid$|mc_|_hs|ref$|ref_src$)/i;

const sleep = ms => new Promise(r => setTimeout(r, ms));
// Rejects if a step takes too long, so a stuck page becomes an error you can see instead of a frozen scan.
function withTimeout(promise, ms, message) {
  let t;
  return Promise.race([promise, new Promise((_, reject) => { t = setTimeout(() => reject(new Error(message)), ms); })]).finally(() => clearTimeout(t));
}
const sameSite = (a, b) => a.hostname.replace(/^www\./, '') === b.hostname.replace(/^www\./, '');

function normalise(href, base) {
  let u; try { u = new URL(href, base); } catch (e) { return null; }
  if (!/^(https?|dslocal):$/.test(u.protocol)) return null;
  u.hash = '';
  for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
  u.pathname = u.pathname.replace(/\/index\.html?$/i, '/'); // /index.html and / are the same page
  return u.href;
}
const pagePath = u => { const x = new URL(u); return (x.pathname || '/') + (x.search || ''); };

class Scan extends EventEmitter {
  constructor(opts) {
    super();
    const settings = store.getSettings();
    this.url = normalise(opts.url, opts.url);
    if (!this.url) throw new Error('That does not look like a web address. Start it with https://');
    this.limit = Math.max(1, Math.min(500, +opts.limit || settings.crawlLimit || 20));
    this.devices = (opts.devices && opts.devices.length ? opts.devices : settings.devices).filter(d => DEVICES[d]);
    this.fullPage = opts.fullPage !== undefined ? !!opts.fullPage : settings.fullPage;
    this.cancelled = false;
    this.local = this.url.startsWith('dslocal:');
    this.label = opts.label || (this.local ? 'Local files' : new URL(this.url).hostname);
    this.site = store.siteKey(this.url);
    this.seeds = (opts.seeds || []).map(u => normalise(u, u)).filter(Boolean);
    this.id = new Date().toISOString().replace(/[:.]/g, '-');
    this.dir = store.scanDir(this.site, this.id);
    this.signedIn = (settings.signins || []).includes(new URL(this.url).hostname);
    // progress: units of work are page × screen size; the total grows as the crawl finds pages (up to the limit)
    this.unitsDone = 0; this.sub = 0; this.seen = null; this.phase = 'pages'; this.pctLast = 0;
    // a focused scan keeps only the checks the person asked for, and may ask the AI to look for more
    this.focus = require('./focus').clean(opts.focus);
    const hasAI = settings.provider && settings.provider !== 'copy';
    this.focusAI = !!(this.focus && this.focus.ai.length && hasAI);
    this.aiLeft = Math.max(1, +settings.aiFilePages || 20);
    this.aiDev = this.devices.includes('desktop') ? 'desktop' : this.devices[0];
    this.aiNote = this.focus && this.focus.ai.length && !hasAI ? 'The AI part of this focused scan was skipped: add an AI key in Settings → AI.' : '';
    this.aiChecked = 0;
  }
  keep(f) { return !this.focus || f.ai || this.focus.kinds.includes(f.kind); }

  cancel() { this.cancelled = true; }
  pct() {
    let v;
    if (this.phase === 'done') v = 100;
    else if (this.phase === 'links') v = 95;
    else {
      const pages = Math.max(1, Math.min(this.limit, this.seen ? this.seen.size : 1));
      v = Math.min(93, (this.unitsDone + this.sub) / (pages * Math.max(1, this.devices.length)) * 93);
    }
    this.pctLast = Math.max(this.pctLast, Math.round(v));
    return this.pctLast;
  }
  tick() { this.emit('progress', { scanId: this.id, site: this.site, pct: this.pct() }); }
  log(msg, extra) { this.emit('progress', { scanId: this.id, site: this.site, msg, pct: this.pct(), ...extra }); }

  async run() {
    fs.mkdirSync(path.join(this.dir, 'shots'), { recursive: true });
    const scan = {
      id: this.id, site: this.site, url: this.url, label: this.label, local: this.local, startedAt: new Date().toISOString(), finishedAt: null,
      devices: this.devices, limit: this.limit, signedIn: this.signedIn, status: 'running',
      pages: [], issues: [], errors: [], focus: this.focus || null, ai: this.focus ? { enabled: this.focusAI, checked: 0, note: this.aiNote } : undefined
    };
    store.saveScan(scan);
    this.log('Opening the scanner browser…');
    // A real (but invisible) window: hidden windows can stop painting, which stalls screenshots and
    // pages that wait for animation frames. It sits off-screen, fully transparent and out of the taskbar.
    this.win = new BrowserWindow({
      show: false, x: -32000, y: -32000, width: 1440, height: 900, frame: false, skipTaskbar: true, focusable: false,
      enableLargerThanScreen: true, paintWhenInitiallyHidden: true, hasShadow: false,
      webPreferences: { partition: PARTITION, contextIsolation: true, sandbox: true, backgroundThrottling: false }
    });
    this.win.setOpacity(0);
    this.win.setIgnoreMouseEvents(true);
    this.win.showInactive();
    const wc = this.win.webContents;
    wc.setAudioMuted(true);
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-prevent-unload', e => e.preventDefault());
    wc.on('render-process-gone', (_e, d) => this.log(`The page's browser process stopped (${d.reason}).`, { error: true }));
    // Give the window a document before talking to it: DevTools commands sent to an empty
    // window can wait forever, which left scans stuck on "Starting…".
    const dbg = wc.debugger;
    try {
      await withTimeout(wc.loadURL('about:blank'), 15000, 'The scanner browser did not start.');
      dbg.attach('1.3');
      this.cdp = (m, p) => withTimeout(dbg.sendCommand(m, p || {}), 30000, `The browser did not answer (${m}).`);
      await this.cdp('Page.enable');
    } catch (e) {
      scan.status = 'failed'; scan.errors.push({ url: this.url, device: 'all', error: String(e.message || e) }); store.saveScan(scan);
      this.win.destroy();
      throw e;
    }
    this.log('Scanner browser ready.');

    const start = new URL(this.url);
    const queue = [this.url, ...this.seeds.filter(u => u !== this.url)], seen = new Set(queue);
    this.seen = seen;
    const allLinks = []; // { page, link }
    try {
      while (queue.length && scan.pages.length < this.limit && !this.cancelled) {
        const url = queue.shift();
        const idx = scan.pages.length + 1;
        const page = { url, path: pagePath(url), title: '', status: null, shots: {}, sizes: {}, outline: null };
        const findings = [];
        const pageStart = this.unitsDone;
        for (const [di, dev] of this.devices.entries()) {
          if (this.cancelled) break;
          this.unitsDone = pageStart + di; this.sub = 0;
          this.log(`Page ${idx} of up to ${this.limit} · ${DEVICES[dev].label} · ${page.path}`, { page: idx, device: dev });
          try {
            const r = await withTimeout(this.scanOne(url, dev, `${String(idx).padStart(3, '0')}-${dev}.png`), this.focusAI && dev === this.aiDev ? 330000 : 180000, 'Checking this page took more than 3 minutes, so it was skipped.');
            if (r.status >= 400) {
              // a missing page: not scanned as a page; links pointing to it are reported as broken links
              const blocked = [401, 403, 429, 503].includes(r.status);
              scan.errors.push({ url, device: 'all', error: blocked
                ? `The site blocked the scanner (HTTP ${r.status}). Sites with bot protection or a login need a one-time visit first: Settings → Browser sign-ins → Sign in to a site, open this address, pass any check or sign in, then close the window and scan again.`
                : `The page answered with HTTP ${r.status}.` });
              if (blocked && scan.pages.length === 0) this.log(`The site blocked the scanner (HTTP ${r.status}). See Settings → Browser sign-ins.`, { error: true });
              page.skip = true;
              break;
            }
            page.title = page.title || r.title;
            page.status = page.status || r.status;
            page.finalUrl = r.finalUrl;
            page.shots[dev] = r.shot;
            page.sizes[dev] = r.size;
            if (dev === 'desktop' || !page.outline) page.outline = r.outline;
            findings.push(...r.findings.filter(f => this.keep(f)).map(f => ({ ...f, device: dev })));
            if (scan.ai) { scan.ai.checked = this.aiChecked; scan.ai.note = this.aiNote; scan.ai.enabled = this.focusAI || this.aiChecked > 0; }
            for (const m of r.engineErrors || []) scan.errors.push({ url, device: dev, error: 'A check failed: ' + m });
            if (dev === this.devices[0] || dev === 'desktop') {
              for (const l of r.links) {
                if (l.visible) allLinks.push({ page: page.path, link: l });
                const n = normalise(l.abs, url);
                if (!n || seen.has(n) || SKIP_EXT.test(new URL(n).pathname)) continue;
                if (!sameSite(new URL(n), start)) continue;
                seen.add(n); queue.push(n);
              }
            }
          } catch (e) {
            scan.errors.push({ url, device: dev, error: String(e.message || e) });
            this.log(`Could not scan ${page.path} at ${DEVICES[dev].label}: ${e.message || e}`, { error: true });
          }
          this.unitsDone = pageStart + di + 1; this.sub = 0; this.tick();
        }
        this.unitsDone = pageStart + this.devices.length; this.sub = 0;
        if (page.skip) continue;
        scan.pages.push(page);
        scan.issues.push(...mergeFindings(page.path, findings));
        store.saveScan(scan);
      }
      if (!this.cancelled && (!this.focus || this.focus.kinds.includes('broken-link'))) { this.phase = 'links'; await this.checkLinks(scan, allLinks); }
      if (scan.ai && this.focusAI && this.aiLeft <= 0 && !this.aiNote) scan.ai.note = `The AI checked the first ${this.aiChecked} pages. Change the limit in Settings → Scan defaults.`;
    } finally {
      try { dbg.detach(); } catch (e) { }
      this.win.destroy();
    }
    scan.status = this.cancelled ? 'cancelled' : 'done';
    scan.finishedAt = new Date().toISOString();
    store.saveScan(scan);
    this.phase = 'done';
    this.log(this.cancelled ? 'Scan stopped.' : `Done: ${scan.pages.length} pages, ${scan.issues.length} mistakes found.`, { done: true });
    return scan;
  }

  async load(url) {
    const wc = this.win.webContents;
    let status = null, finalUrl = url;
    const onNav = (e, u, code) => { status = code; finalUrl = u; };
    let domReady = false;
    const onDom = () => { domReady = true; };
    wc.on('did-navigate', onNav);
    wc.on('dom-ready', onDom);
    try {
      await withTimeout(wc.loadURL(url).catch(e => { if (!/ERR_ABORTED/.test(String(e))) throw e; }), 45000, 'The page took longer than 45 seconds to load.');
    } catch (e) {
      // Some sites never finish loading (live chat, ads, streaming). If the page itself is there, check what has loaded.
      if (!domReady) throw e;
      wc.stop();
      this.log('The page was still loading after 45 seconds, so the scan checks what had loaded by then.');
    } finally { wc.removeListener('did-navigate', onNav); wc.removeListener('dom-ready', onDom); }
    // let web fonts, images and late scripts settle
    await withTimeout(wc.executeJavaScript(`Promise.race([
      Promise.all([document.fonts ? document.fonts.ready : 0,
        ...[...document.images].filter(i => !i.complete && i.loading !== 'lazy').map(i => new Promise(r => { i.onload = i.onerror = r; }))]),
      new Promise(r => setTimeout(r, 6000))]).then(() => true)`), 15000, 'The page stopped responding after it loaded.').catch(() => {});
    await sleep(800);
    return { status, finalUrl };
  }

  async scanOne(url, dev, shotName) {
    const d = DEVICES[dev];
    const wc = this.win.webContents;
    await this.cdp('Emulation.setDeviceMetricsOverride', { width: d.width, height: d.height, deviceScaleFactor: 1, mobile: d.mobile });
    await this.cdp('Emulation.setTouchEmulationEnabled', { enabled: d.mobile, maxTouchPoints: d.mobile ? 5 : 1 });
    wc.setUserAgent(d.ua || session.fromPartition(PARTITION).getUserAgent().replace(/\s(Electron|SiteScanner|sitescanner|Argus|argus)\/\S+/g, ''));
    const { status, finalUrl } = await this.load(url);
    this.sub = 0.3; this.tick();
    const js = (code, ms = 30000) => withTimeout(wc.executeJavaScript(code, true), ms, 'The page stopped responding while it was being checked.');
    await js(CHECKS);

    // scroll through the page: on-screen checks at each step, and lazy content gets loaded
    const findings = [];
    const total = await js('Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0)');
    const step = Math.round(d.height * 0.8);
    for (let y = 0, n = 0; y < total && n < 40 && !this.cancelled; y += step, n++) {
      await js(`window.scrollTo(0, ${y})`);
      await sleep(450);
      findings.push(...await js(`DSScan.screen(${JSON.stringify(dev)})`));
      this.sub = 0.3 + 0.4 * Math.min(1, (y + step) / total); this.tick();
    }
    await js('window.scrollTo(0, 0)');
    await sleep(500);
    findings.push(...await js(`DSScan.statics(${JSON.stringify(dev)})`, 90000));
    this.sub = 0.85; this.tick();
    const engineErrors = await js('DSScan.errors()').catch(() => []);
    if (engineErrors.length) this.log(`Some checks failed on ${url} (${dev}): ${engineErrors.slice(0, 3).join('; ')}`, { error: true });
    const links = await js('DSScan.links()');
    const outline = await js('DSScan.outline()');
    const title = await js('document.title');

    // full-page screenshot
    const metrics = await this.cdp('Page.getLayoutMetrics');
    const cs = metrics.cssContentSize || metrics.contentSize;
    const height = Math.min(Math.ceil(this.fullPage ? cs.height : d.height), 16000);
    const shot = await this.cdp('Page.captureScreenshot', {
      format: 'png', captureBeyondViewport: this.fullPage,
      clip: { x: 0, y: 0, width: d.width, height, scale: 1 }
    });
    const png = Buffer.from(shot.data, 'base64');
    fs.writeFileSync(path.join(this.dir, 'shots', shotName), png);
    const auto = dedupeAcrossSteps(findings);
    // focused scan: the AI looks for what was asked, once per page, on the main screen size
    if (this.focusAI && dev === this.aiDev && this.aiLeft > 0 && !this.cancelled) auto.push(...await this.focusCheck(url, d, png, height, js));
    return { status, finalUrl, title, outline, links, engineErrors, findings: auto, shot: 'shots/' + shotName, size: { width: d.width, height } };
  }

  async focusCheck(url, d, png, height, js) {
    const { nativeImage } = require('electron');
    const ai = require('./ai');
    const out = [];
    try {
      this.log(`AI focus check · ${new URL(url).pathname}`, { ai: true });
      const img = nativeImage.createFromBuffer(png);
      const { width } = img.getSize();
      const tiles = [], n = Math.min(4, Math.ceil(height / d.height));
      for (let k = 0; k < n; k++) {
        const y = k * d.height, h = Math.min(d.height, height - y);
        if (h < 40) break;
        let t = img.crop({ x: 0, y, width, height: h });
        if (width > 1100) t = t.resize({ width: 1100, quality: 'good' });
        tiles.push({ data: t.toJPEG(82).toString('base64'), label: `${d.label} (${width}px wide), ${y}–${y + h}px of a ${height}px page`, y, h });
      }
      const text = await js('DSScan.text(12000)').catch(() => '');
      const items = await withTimeout(ai.pageFocusFindings({ tiles, text, focus: this.focus, url }), 150000, 'The AI check took too long.');
      const locs = items.some(i => i.quote) ? await js(`DSScan.locate(${JSON.stringify(items.map(i => ({ quote: i.quote })))})`).catch(() => []) : [];
      items.forEach((it, i) => {
        const loc = locs[i];
        const t = tiles[it.screen - 1] || tiles[0];
        const box = loc || { x: Math.round(it.box.x / 100 * width), y: Math.round(t.y + it.box.y / 100 * t.h), w: Math.max(8, Math.round(it.box.w / 100 * width)), h: Math.max(8, Math.round(it.box.h / 100 * t.h)), where: '', text: it.quote || '' };
        const sel = loc ? loc.sel : `${it.kind}@${Math.round(box.x / 8)},${Math.round(box.y / 8)}`;
        out.push({ kind: it.kind, ...box, sel, gsel: loc ? loc.gsel + '|' + it.kind + '|' + (it.quote || it.title) : sel, text: it.quote || box.text || '', where: box.where || '', title: it.title, detail: it.detail, advice: it.advice, source: it.source, ai: true, css: null, fix: 'advice' });
      });
      this.aiLeft--; this.aiChecked++;
    } catch (e) {
      this.aiNote = 'The AI part of this focused scan stopped: ' + (e.message || e);
      this.focusAI = false;
      this.log(this.aiNote, { error: true });
    }
    return out;
  }

  // Same-site links: ask the server for each one (with your signed-in session) and flag the ones that fail.
  async checkLinks(scan, allLinks) {
    const start = new URL(this.url);
    const known = new Map(scan.pages.map(pg => [normalise(pg.url, pg.url), pg.status]));
    const urls = [...new Set(allLinks.map(x => normalise(x.link.abs, x.link.abs)).filter(u => u && sameSite(new URL(u), start)))].slice(0, 300);
    const ses = session.fromPartition(PARTITION);
    const result = new Map();
    let i = 0;
    this.log(`Checking ${urls.length} links…`);
    const worker = async () => {
      while (i < urls.length && !this.cancelled) {
        const u = urls[i++];
        if (known.has(u) && known.get(u)) { result.set(u, known.get(u)); continue; }
        // Only the status matters. Every body is closed straight away: an unread body that fails to decode later
        // (net::ERR_CONTENT_DECODING_FAILED) would otherwise surface as an uncaught error in the main process.
        const close = r => { try { if (r && r.body) r.body.cancel().catch(() => {}); } catch {} };
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
        try {
          let res = await ses.fetch(u, { method: 'HEAD', redirect: 'follow', signal: ctl.signal });
          close(res);
          if (res.status === 405 || res.status === 501) { res = await ses.fetch(u, { method: 'GET', redirect: 'follow', signal: ctl.signal, headers: { 'Accept-Encoding': 'identity' } }); close(res); }
          result.set(u, res.status);
        } catch (e) { result.set(u, 0); }
        finally { clearTimeout(t); }
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    const byPage = {};
    for (const { page, link } of allLinks) {
      const u = normalise(link.abs, link.abs);
      const st = result.get(u);
      if (!(st >= 400 || st === 0)) continue;
      const key = hash(page + '|broken-link|' + link.sel);
      if ((byPage[key])) continue;
      byPage[key] = {
        key, page, kind: 'broken-link', sel: link.sel, gsel: link.sel.replace(/:nth-of-type\(\d+\)/g, ''), text: link.text, where: link.where,
        detail: st ? `Links to “${link.href}”, which answers with HTTP ${st}.` : `Links to “${link.href}”, which did not answer.`,
        css: null, fix: 'attr', attr: 'href', value: link.href, devices: ['all'],
        perDevice: { [this.devices[0]]: { detail: '', css: null, x: link.x, y: link.y, w: link.w, h: link.h } }
      };
    }
    scan.issues.push(...Object.values(byPage));
  }
}

function dedupeAcrossSteps(list) {
  const seen = new Set();
  return list.filter(f => { const k = f.kind + '|' + f.sel; if (seen.has(k)) return false; seen.add(k); return true; });
}

// A visible window on the scanner's session, so you can sign in to staging sites or dashboards.
function openSignIn(url, parent) {
  return new Promise(resolve => {
    const win = new BrowserWindow({ width: 1200, height: 860, parent, title: 'Sign in, then close this window', webPreferences: { partition: PARTITION, contextIsolation: true, sandbox: true } });
    win.webContents.setWindowOpenHandler(({ url: u }) => { win.loadURL(u); return { action: 'deny' }; });
    win.loadURL(url);
    win.on('closed', () => resolve(true));
  });
}

async function clearSessions() {
  const ses = session.fromPartition(PARTITION);
  await ses.clearStorageData();
  await ses.clearCache();
}

module.exports = { withTimeout, Scan, openSignIn, clearSessions, PARTITION, normalise, pagePath };
