// Scans design files: images (PNG, JPEG, WebP, GIF, AVIF, BMP, SVG) and PDFs.
// Each image and each PDF page becomes a "page" of the scan with one picture, marked with the mistakes found.
// Automatic checks run in a hidden window (src/engine/files.js); then, if an AI provider is set up,
// Claude looks at each page for what the automatic checks cannot see (alignment, hierarchy, typos…).
const { BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const store = require('./store');
const { mergeFindings } = require('./issues');
const { withTimeout, PARTITION } = require('./scanner');

const ENGINE = path.join(__dirname, '..', 'engine', 'files.js');
const HARNESS = '__sitescanner__.html';

// pdf.js comes with pdf-parse (already used for knowledge sources); the newest bundled version wins.
function pdfjsFiles() {
  let base;
  try { base = path.join(path.dirname(require.resolve('pdf-parse/package.json')), 'lib', 'pdf.js'); } catch (e) { return null; }
  for (const v of ['v2.0.550', 'v1.10.100', 'v1.10.88', 'v1.9.426']) {
    const lib = path.join(base, v, 'build', 'pdf.js'), worker = path.join(base, v, 'build', 'pdf.worker.js');
    if (fs.existsSync(lib) && fs.existsSync(worker)) return { lib, worker, version: v };
  }
  return null;
}

class FileScan extends EventEmitter {
  constructor(opts) {
    super();
    const f = opts.files;
    if (!f || !f.files || !f.files.length) throw new Error('No images or PDFs to scan.');
    const settings = store.getSettings();
    this.imp = f;
    this.url = f.entry;
    this.label = opts.label || f.label;
    this.site = store.siteKey(this.url);
    this.id = new Date().toISOString().replace(/[:.]/g, '-');
    this.dir = store.scanDir(this.site, this.id);
    this.devices = ['file'];
    this.cancelled = false;
    const hasAI = settings.provider && settings.provider !== 'copy';
    // a focused scan runs the AI only when the person asked for something only it can see
    this.focus = require('./focus').clean(opts.focus);
    this.ai = this.focus ? !!(this.focus.ai.length && hasAI) : !!(settings.aiFileCheck !== false && hasAI);
    this.aiMissing = !!(this.focus && this.focus.ai.length && !hasAI);
    this.aiPages = Math.max(0, +settings.aiFilePages || 20);
    this.done = 0; this.total = f.files.length; this.pctLast = 0;
  }

  cancel() { this.cancelled = true; }
  pct() { this.pctLast = Math.max(this.pctLast, Math.min(99, Math.round(this.done / Math.max(1, this.total) * 100))); return this.pctLast; }
  log(msg, extra) { this.emit('progress', { scanId: this.id, site: this.site, msg, pct: this.pct(), ...extra }); }

  async run() {
    fs.mkdirSync(path.join(this.dir, 'shots'), { recursive: true });
    const folder = path.join(store.p('local'), this.imp.id);
    const scan = {
      id: this.id, site: this.site, url: this.url, label: this.label, local: true, kind: 'files', startedAt: new Date().toISOString(), finishedAt: null,
      devices: this.devices, limit: this.imp.files.length, signedIn: false, status: 'running', files: this.imp.files.map(f => f.rel),
      pages: [], issues: [], errors: [], ai: { enabled: !!this.ai, checked: 0, note: '' }, focus: this.focus || null
    };
    store.saveScan(scan);

    // the page that runs the checks lives in the imported folder, so the files are same-origin and their pixels can be read
    const pdfs = this.imp.files.some(f => f.type === 'pdf');
    const pj = pdfs ? pdfjsFiles() : null;
    if (pdfs && !pj) scan.errors.push({ url: this.url, device: 'file', error: 'The PDF reader is missing from this copy of Argus, so PDFs were skipped.' });
    // read + write rather than copy: these files sit inside the app's .asar archive in the installed app
    const put = (from, name) => fs.writeFileSync(path.join(folder, name), fs.readFileSync(from));
    if (pj) { put(pj.lib, '__ss_pdf.js'); put(pj.worker, '__ss_pdf.worker.js'); }
    put(ENGINE, '__ss_files.js');
    fs.writeFileSync(path.join(folder, HARNESS), `<!doctype html><meta charset="utf-8"><title>Argus</title>${pj ? '<script src="__ss_pdf.worker.js"></script><script src="__ss_pdf.js"></script>' : ''}<script src="__ss_files.js"></script>`);

    this.log('Opening the files…');
    this.win = new BrowserWindow({
      show: false, x: -32000, y: -32000, width: 800, height: 600, frame: false, skipTaskbar: true, focusable: false, paintWhenInitiallyHidden: true,
      webPreferences: { partition: PARTITION, contextIsolation: true, sandbox: true, backgroundThrottling: false }
    });
    this.win.setOpacity(0);
    this.win.setIgnoreMouseEvents(true);
    this.win.showInactive();
    const wc = this.win.webContents;
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    const js = (code, ms = 120000) => withTimeout(wc.executeJavaScript(code, true), ms, 'The file took too long to check.');
    const enc = rel => this.url + rel.split('/').map(encodeURIComponent).join('/');
    let ai = null;
    try {
      await withTimeout(wc.loadURL(this.url + HARNESS), 30000, 'The scanner could not open the files.');
      if (!(await js('!!window.SSFiles', 10000))) throw new Error('The file checks did not load.');

      // count PDF pages first, so the progress bar knows the real amount of work
      const plan = [];
      for (const f of this.imp.files) {
        if (f.type === 'image') { plan.push({ f }); continue; }
        if (!pj) continue;
        try {
          const r = await js(`SSFiles.pdfOpen(${JSON.stringify(enc(f.rel))}, ${JSON.stringify(this.url + '__ss_pdf.worker.js')})`, 60000);
          for (let n = 1; n <= r.pages && n <= 200; n++) plan.push({ f, n, of: r.pages });
          if (r.pages > 200) scan.errors.push({ url: enc(f.rel), device: 'file', error: `${f.rel} has ${r.pages} pages; the first 200 were checked.` });
        } catch (e) {
          scan.errors.push({ url: enc(f.rel), device: 'file', error: `${f.rel} could not be opened: ${e.message || e}` });
          this.log(`Could not open ${f.rel}: ${e.message || e}`, { error: true });
        }
      }
      const aiCount = this.ai ? Math.min(plan.length, this.aiPages) : 0;
      this.total = Math.max(1, plan.length + aiCount);
      if (this.ai) ai = require('./ai');

      let openPdf = null, idx = 0, sizes = new Map();
      for (const step of plan) {
        if (this.cancelled) break;
        idx++;
        const { f, n } = step;
        const pagePath = '/' + f.rel + (n ? `#page-${n}` : '');
        const title = n ? `${f.rel} · page ${n} of ${step.of}` : f.rel;
        this.log(`Checking ${title} (${idx} of ${plan.length})`, { page: idx });
        try {
          let r;
          if (f.type === 'image') r = await js(`SSFiles.image(${JSON.stringify(enc(f.rel))}, ${JSON.stringify({ rel: f.rel, bytes: f.bytes })})`);
          else {
            if (openPdf !== f.rel) { await js(`SSFiles.pdfOpen(${JSON.stringify(enc(f.rel))}, ${JSON.stringify(this.url + '__ss_pdf.worker.js')})`, 60000); openPdf = f.rel; }
            r = await js(`SSFiles.pdfPage(${n})`);
          }
          const shotName = `${String(idx).padStart(3, '0')}-file.png`;
          fs.writeFileSync(path.join(this.dir, 'shots', shotName), Buffer.from(r.png.split(',')[1], 'base64'));
          const page = { url: enc(f.rel) + (n ? `#page=${n}` : ''), path: pagePath, title, status: 200, shots: { file: 'shots/' + shotName }, sizes: { file: { width: r.width, height: r.height } }, outline: null, fileType: f.type, file: f.rel, pageNo: n || null, natural: r.natural || null, pt: r.pt || null, text: r.text || '' };
          const findings = r.findings.filter(x => !this.focus || this.focus.kinds.includes(x.kind)).map(x => ({ ...x, device: 'file' }));
          // pages of one PDF that differ in size from its first page
          if (n && r.pt) {
            const first = sizes.get(f.rel);
            if (!first) sizes.set(f.rel, r.pt);
            else if ((!this.focus || this.focus.kinds.includes('page-size')) && (Math.abs(first.width - r.pt.width) > 3 || Math.abs(first.height - r.pt.height) > 3)) {
              findings.push({ kind: 'page-size', device: 'file', x: null, y: null, w: null, h: null, where: `Page ${n}`, detail: `This page is ${mm(r.pt.width)} × ${mm(r.pt.height)} mm, while page 1 is ${mm(first.width)} × ${mm(first.height)} mm. Mixed sizes look unfinished and print badly unless they are intended (a fold-out, say).` });
            }
          }
          scan.pages.push(page);
          scan.issues.push(...mergeFindings(page.path, findings.map(withSel)));
          store.saveScan(scan);
        } catch (e) {
          scan.errors.push({ url: enc(f.rel), device: 'file', error: `${title}: ${e.message || e}` });
          this.log(`Could not check ${title}: ${e.message || e}`, { error: true });
        }
        this.done++;
        this.emit('progress', { scanId: this.id, site: this.site, pct: this.pct() });
      }

      // the AI looks at each page for what the automatic checks can't measure
      if (ai && !this.cancelled && scan.pages.length) {
        const pages = scan.pages.slice(0, this.aiPages);
        for (let k = 0; k < pages.length && !this.cancelled; k++) {
          const page = pages[k];
          this.log(`AI design check: ${page.title} (${k + 1} of ${pages.length})`, { ai: true });
          try {
            const found = await ai.fileFindings(scan, page, scan.issues.filter(i => i.page === page.path), this.focus);
            scan.issues.push(...mergeFindings(page.path, found.map(x => withSel({ ...x, device: 'file' }))));
            scan.ai.checked++;
            store.saveScan(scan);
          } catch (e) {
            scan.ai.note = 'The AI check was skipped: ' + String(e.message || e);
            this.log(`AI design check skipped: ${scan.ai.note}`, { error: true });
            break; // a missing key or provider problem would fail the same way on every page
          }
          this.done++;
          this.emit('progress', { scanId: this.id, site: this.site, pct: this.pct() });
        }
        if (scan.pages.length > pages.length && !scan.ai.note) scan.ai.note = `The AI checked the first ${pages.length} of ${scan.pages.length} pages. Change the limit in Settings → Scan defaults.`;
      } else if (this.aiMissing) scan.ai.note = 'The AI part of this focused scan was skipped: add an AI key in Settings → AI.';
      else if (!this.ai && !this.focus) scan.ai.note = 'Set up an AI provider in Settings to also check alignment, spacing, hierarchy and typos.';
    } finally {
      this.win.destroy();
      for (const f of [HARNESS, '__ss_files.js', '__ss_pdf.js', '__ss_pdf.worker.js']) try { fs.rmSync(path.join(folder, f), { force: true }); } catch (e) { }
    }
    scan.status = this.cancelled ? 'cancelled' : 'done';
    scan.finishedAt = new Date().toISOString();
    store.saveScan(scan);
    this.pctLast = 100;
    this.log(this.cancelled ? 'Scan stopped.' : `Done: ${scan.pages.length} ${scan.pages.length === 1 ? 'page' : 'pages'} checked, ${scan.issues.length} mistakes found.`, { done: true });
    return scan;
  }
}

const mm = pt => Math.round(pt * 25.4 / 72);
// file findings have no CSS selector; a position stands in for it, so each mark gets its own issue
function withSel(f) {
  const sel = `${f.kind}@${f.x == null ? 'file' : Math.round(f.x / 8) + ',' + Math.round(f.y / 8)}`;
  return { ...f, sel, gsel: sel, css: null, fix: f.advice ? 'advice' : null };
}

module.exports = { FileScan, pdfjsFiles };
