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
const sameSite = (a, b) => a.hostname.replace(/^www\./, '') === b.hostname.replace(/^www\./, '');

function normalise(href, base) {
  let u; try { u = new URL(href, base); } catch (e) { return null; }
  if (!/^(https?|dslocal):$/.test(u.protocol)) return null;
  u.hash = '';
  for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
  if (u.pathname !== '/' && u.pathname.endsWith('/')) u.pathname = u.pathname.replace(/\/+$/, '');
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
  }

  cancel() { this.cancelled = true; }
  log(msg, extra) { this.emit('progress', { scanId: this.id, site: this.site, msg, ...extra }); }

  async run() {
    fs.mkdirSync(path.join(this.dir, 'shots'), { recursive: true });
    const scan = {
      id: this.id, site: this.site, url: this.url, label: this.label, local: this.local, startedAt: new Date().toISOString(), finishedAt: null,
      devices: this.devices, limit: this.limit, signedIn: this.signedIn, status: 'running',
      pages: [], issues: [], errors: []
    };
    store.saveScan(scan);
    this.win = new BrowserWindow({
      show: false, width: 1440, height: 900, paintWhenInitiallyHidden: true,
      webPreferences: { partition: PARTITION, contextIsolation: true, sandbox: true, backgroundThrottling: false, offscreen: false }
    });
    const wc = this.win.webContents;
    wc.setAudioMuted(true);
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-prevent-unload', e => e.preventDefault());
    const dbg = wc.debugger;
    dbg.attach('1.3');
    this.cdp = (m, p) => dbg.sendCommand(m, p || {});
    await this.cdp('Page.enable');

    const start = new URL(this.url);
    const queue = [this.url, ...this.seeds.filter(u => u !== this.url)], seen = new Set(queue);
    const allLinks = []; // { page, link }
    try {
      while (queue.length && scan.pages.length < this.limit && !this.cancelled) {
        const url = queue.shift();
        const idx = scan.pages.length + 1;
        const page = { url, path: pagePath(url), title: '', status: null, shots: {}, sizes: {}, outline: null };
        const findings = [];
        for (const dev of this.devices) {
          if (this.cancelled) break;
          this.log(`Page ${idx} of up to ${this.limit} · ${DEVICES[dev].label} · ${page.path}`, { page: idx, device: dev });
          try {
            const r = await this.scanOne(url, dev, `${String(idx).padStart(3, '0')}-${dev}.png`);
            page.title = page.title || r.title;
            page.status = page.status || r.status;
            page.finalUrl = r.finalUrl;
            page.shots[dev] = r.shot;
            page.sizes[dev] = r.size;
            if (dev === 'desktop' || !page.outline) page.outline = r.outline;
            findings.push(...r.findings.map(f => ({ ...f, device: dev })));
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
        }
        if (page.status && page.status >= 400) scan.errors.push({ url, device: 'all', error: `The page answered with HTTP ${page.status}.` });
        scan.pages.push(page);
        scan.issues.push(...mergeFindings(page.path, findings));
        store.saveScan(scan);
      }
      if (!this.cancelled) await this.checkLinks(scan, allLinks);
    } finally {
      try { dbg.detach(); } catch (e) { }
      this.win.destroy();
    }
    scan.status = this.cancelled ? 'cancelled' : 'done';
    scan.finishedAt = new Date().toISOString();
    store.saveScan(scan);
    this.log(this.cancelled ? 'Scan stopped.' : `Done: ${scan.pages.length} pages, ${scan.issues.length} mistakes found.`, { done: true });
    return scan;
  }

  async load(url) {
    const wc = this.win.webContents;
    let status = null, finalUrl = url;
    const onNav = (e, u, code) => { status = code; finalUrl = u; };
    wc.on('did-navigate', onNav);
    try {
      await Promise.race([
        wc.loadURL(url).catch(e => { if (!/ERR_ABORTED/.test(String(e))) throw e; }),
        sleep(45000).then(() => { throw new Error('The page took longer than 45 seconds to load.'); })
      ]);
    } finally { wc.removeListener('did-navigate', onNav); }
    // let web fonts, images and late scripts settle
    await wc.executeJavaScript(`Promise.race([
      Promise.all([document.fonts ? document.fonts.ready : 0,
        ...[...document.images].filter(i => !i.complete && i.loading !== 'lazy').map(i => new Promise(r => { i.onload = i.onerror = r; }))]),
      new Promise(r => setTimeout(r, 6000))]).then(() => true)`);
    await sleep(800);
    return { status, finalUrl };
  }

  async scanOne(url, dev, shotName) {
    const d = DEVICES[dev];
    const wc = this.win.webContents;
    await this.cdp('Emulation.setDeviceMetricsOverride', { width: d.width, height: d.height, deviceScaleFactor: 1, mobile: d.mobile });
    await this.cdp('Emulation.setTouchEmulationEnabled', { enabled: d.mobile, maxTouchPoints: d.mobile ? 5 : 1 });
    wc.setUserAgent(d.ua || session.fromPartition(PARTITION).getUserAgent());
    const { status, finalUrl } = await this.load(url);
    const js = s => wc.executeJavaScript(s, true);
    await js(CHECKS);

    // scroll through the page: on-screen checks at each step, and lazy content gets loaded
    const findings = [];
    const total = await js('Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0)');
    const step = Math.round(d.height * 0.8);
    for (let y = 0, n = 0; y < total && n < 40 && !this.cancelled; y += step, n++) {
      await js(`window.scrollTo(0, ${y})`);
      await sleep(450);
      findings.push(...await js(`DSScan.screen(${JSON.stringify(dev)})`));
    }
    await js('window.scrollTo(0, 0)');
    await sleep(500);
    findings.push(...await js(`DSScan.statics(${JSON.stringify(dev)})`));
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
    fs.writeFileSync(path.join(this.dir, 'shots', shotName), Buffer.from(shot.data, 'base64'));
    return { status, finalUrl, title, outline, links, findings: dedupeAcrossSteps(findings), shot: 'shots/' + shotName, size: { width: d.width, height } };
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
        try {
          const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
          let res = await ses.fetch(u, { method: 'HEAD', redirect: 'follow', signal: ctl.signal });
          if (res.status === 405 || res.status === 501) res = await ses.fetch(u, { method: 'GET', redirect: 'follow', signal: ctl.signal });
          clearTimeout(t);
          result.set(u, res.status);
        } catch (e) { result.set(u, 0); }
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

module.exports = { Scan, openSignIn, clearSessions, PARTITION, normalise, pagePath };
