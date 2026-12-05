// End-to-end check of real scans, run inside Electron:  SITESCANNER_E2E=1 npx electron .
// 1. a small local test site over HTTP (two pages, planted mistakes, one broken link)
// 2. the same site imported as a .zip (the "scan files" path, served through dslocal://)
// 3. a real public site (https://example.com), unless SITESCANNER_E2E_OFFLINE is set
// Exits 0 when everything passed, 1 otherwise. Output goes to the console (CI log).
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SITE = path.join(__dirname, '..', 'fixtures', 'site');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.png': 'image/png' };

// errors nobody caught, such as an unread response body failing to decode after the scan moved on
const stray = [];
process.on('uncaughtException', e => stray.push(String(e && e.message || e)));

function serve() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      // a server that refuses HEAD and then sends a body that claims gzip but is not: the link check must not crash on it
      if (p === '/brochure.pdf') {
        if (req.method === 'HEAD') { res.writeHead(405); return res.end(); }
        res.writeHead(200, { 'content-type': 'application/pdf', 'content-encoding': 'gzip' });
        return res.end(Buffer.from('this is not gzip at all, '.repeat(400)));
      }
      const file = path.join(SITE, p === '/' ? 'index.html' : p);
      if (!file.startsWith(SITE) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404, { 'content-type': 'text/html' }); return res.end('<h1>Not found</h1>'); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

module.exports = async function run({ Scan, local, store, applyDecisions, score }) {
  const failures = [];
  const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) failures.push(msg); };

  async function scan(opts, label) {
    const started = Date.now();
    const s = opts.files ? new (require('../../src/main/files').FileScan)(opts) : new Scan(opts);
    const pcts = [];
    s.on('progress', p => { if (p.pct != null) pcts.push(p.pct); if (p.msg) console.log(`  [${label}] ${p.pct != null ? p.pct + '% ' : ''}${p.msg}`); });
    const result = await Promise.race([s.run(), new Promise((_, rej) => setTimeout(() => rej(new Error('scan did not finish within 6 minutes')), 360000))]);
    const issues = applyDecisions(result.issues, {});
    const sum = score(issues, result.pages);
    const kinds = [...new Set(issues.map(i => i.kind))].sort();
    console.log(`  [${label}] ${result.pages.length} pages, ${issues.length} issues in ${Math.round((Date.now() - started) / 1000)}s: ${kinds.join(', ')}`);
    const monotonic = pcts.every((v, i) => i === 0 || v >= pcts[i - 1]);
    check(pcts.length > 2 && monotonic && pcts[pcts.length - 1] === 100, `[${label}] progress went up to 100% (${pcts.length} updates${monotonic ? '' : ', went backwards'})`);
    return { result, issues, kinds, sum };
  }

  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}/`;
  try {
    // 1. HTTP site
    const a = await scan({ url: base, limit: 5, devices: ['desktop', 'ipad', 'phone'] }, 'http');
    check(a.result.status === 'done', 'local site scan finished');
    check(a.result.pages.length === 2, `crawled both pages (got ${a.result.pages.length})`);
    for (const k of ['contrast', 'hero-lines', 'tap-target', 'broken-image', 'broken-link', 'empty-box', 'tiny-text']) check(a.kinds.includes(k), `found ${k}`);
    check(!a.issues.some(i => /closed menu/i.test(i.text || '')), 'skipped the hidden menu');
    await new Promise(r => setTimeout(r, 1500));
    check(stray.length === 0, `no stray network errors after the link check${stray.length ? ': ' + stray[0] : ''}`);
    const shots = a.result.pages.flatMap(p => Object.values(p.shots));
    check(shots.length === 6, `6 screenshots (got ${shots.length})`);
    check(shots.every(s => fs.statSync(path.join(store.scanDir(a.result.site, a.result.id), s)).size > 3000), 'screenshots are real images');
    check(a.sum.overall > 0 && a.sum.overall < 100, `score is ${a.sum.overall}`);

    // 2. the same site as a zip of web files
    const AdmZip = require('adm-zip');
    const zipPath = path.join(os.tmpdir(), 'sitescanner-e2e-site.zip');
    const zip = new AdmZip(); zip.addLocalFolder(SITE, 'my-site'); zip.writeZip(zipPath);
    const imp = local.importFiles([zipPath]);
    check(imp.pages === 2, `zip import found 2 pages (got ${imp.pages})`);
    const b = await scan({ url: imp.entry, seeds: imp.seeds, label: imp.label, limit: imp.pages, devices: ['desktop', 'phone'] }, 'zip');
    check(b.result.pages.length === 2, `scanned both pages from the zip (got ${b.result.pages.length})`);
    check(b.kinds.includes('contrast') && b.kinds.includes('broken-link'), 'zip scan found contrast and the broken link');

    // 0. updater: a leftover downloaded app (with a real .asar inside) must not block the next update
    {
      const ofs = require('original-fs');
      const temp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ss-upd-'));
      const res = path.join(temp, 'sitescanner-update', 'SiteScanner.app', 'Contents', 'Resources');
      ofs.mkdirSync(res, { recursive: true });
      const realAsar = path.join(process.resourcesPath, 'default_app.asar');
      if (ofs.existsSync(realAsar)) ofs.copyFileSync(realAsar, path.join(res, 'app.asar'));
      else ofs.writeFileSync(path.join(res, 'app.asar'), 'x');
      let plainFails = false;
      // (not on Windows: there Electron keeps the opened .asar locked, and Windows updates don't use this path)
      if (process.platform !== 'win32') try { fs.rmSync(path.join(temp, 'sitescanner-update'), { recursive: true, force: true }); } catch (e) { plainFails = /ENOTDIR/.test(e.code + e.message); }
      console.log(`  [update] Electron's fs ${plainFails ? 'fails' : 'does not fail'} on the leftover app (the old bug)`);
      const left = require('../../src/main/updater').clearOldUpdates(temp);
      check(left === 0 && !ofs.existsSync(path.join(temp, 'sitescanner-update')), 'updater clears a leftover downloaded app');
    }

    // 4. images and PDFs
    const FILES = path.join(__dirname, '..', 'fixtures', 'files');
    const fimp = local.importFiles([path.join(FILES, 'post.png'), path.join(FILES, 'brochure.pdf')]);
    check(fimp.kind === 'files' && fimp.images === 1 && fimp.pdfs === 1, `design files imported (${JSON.stringify({ kind: fimp.kind, images: fimp.images, pdfs: fimp.pdfs })})`);
    const f = await scan({ files: fimp, label: fimp.label }, 'files');
    check(f.result.status === 'done', 'design file scan finished');
    check(f.result.pages.length === 3, `checked the image and both PDF pages (got ${f.result.pages.length}; errors ${JSON.stringify(f.result.errors).slice(0, 400)})`);
    check(f.result.pages.every(p => fs.statSync(path.join(store.scanDir(f.result.site, f.result.id), p.shots.file)).size > 2000), 'every page has a picture');
    const on = (pg, k) => f.issues.some(i => i.page === pg && i.kind === k);
    check(on('/post.png', 'edge'), 'image: content close to the edge');
    check(on('/post.png', 'low-res'), 'image: low resolution');
    check(on('/brochure.pdf#page-1', 'contrast'), 'PDF: low-contrast text');
    check(on('/brochure.pdf#page-1', 'tiny-text'), 'PDF: tiny text');
    check(on('/brochure.pdf#page-1', 'edge'), 'PDF: text against the page edge');
    check(on('/brochure.pdf#page-1', 'low-res'), 'PDF: low-resolution image');
    check(on('/brochure.pdf#page-2', 'page-size'), 'PDF: page size differs');
    check(!f.issues.some(i => i.kind === 'contrast' && /Spring trails/.test(i.text || '')), 'PDF: dark headline not flagged for contrast');
    check(f.result.ai && typeof f.result.ai.note === 'string' && f.result.ai.note.length > 0, `AI check explained itself: ${f.result.ai && f.result.ai.note}`);
    console.log('  [files] ' + f.issues.map(i => `${i.page} ${i.kind}: ${i.detail}`).join('\n  [files] '));

    // 5. focused scans keep only what was asked for
    const fw = await scan({ url: base, limit: 5, devices: ['desktop', 'phone'], focus: { kinds: ['contrast', 'tiny-text'], ai: [] } }, 'focused web');
    check(fw.result.status === 'done' && fw.issues.length > 0, `focused website scan found something (${fw.issues.length})`);
    check(fw.issues.every(i => ['contrast', 'tiny-text'].includes(i.kind)), `focused website scan kept only contrast and tiny text (${fw.kinds.join(', ')})`);
    check(fw.result.focus && fw.result.focus.kinds.length === 2, 'focus saved with the scan');
    const fimp2 = local.importFiles([path.join(FILES, 'post.png'), path.join(FILES, 'brochure.pdf')]);
    const ff = await scan({ files: fimp2, label: fimp2.label, focus: { kinds: ['low-res'], ai: ['Spelling mistakes and typos'] } }, 'focused files');
    check(ff.issues.length > 0 && ff.issues.every(i => i.kind === 'low-res'), `focused file scan kept only low resolution (${ff.kinds.join(', ')})`);
    check(ff.result.ai && /AI/.test(ff.result.ai.note || ''), `focused AI part explained without a key: ${ff.result.ai && ff.result.ai.note}`);

    // 6. finding quoted words on a page (how typos found by the AI are marked)
    {
      const { BrowserWindow } = require('electron');
      const w = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { sandbox: true } });
      await w.loadURL(base);
      await w.webContents.executeJavaScript(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'engine', 'checks.js'), 'utf8'));
      const locs = await w.webContents.executeJavaScript(`DSScan.locate([{ quote: 'deliberate design' }, { quote: 'not on this page at all' }, { quote: 'DELIBERATE DESIGN' }])`);
      check(locs[0] && locs[0].w > 20 && locs[0].h > 5 && /h1/i.test(locs[0].sel), `found the quoted words on the page (${JSON.stringify(locs[0])})`);
      check(locs[1] === null, 'text that is not on the page is not found');
      check(locs[2] && locs[2].sel === locs[0].sel, 'finding ignores letter case when needed');
      const text = await w.webContents.executeJavaScript('DSScan.text(500)');
      check(/deliberate design mistakes/.test(text), 'page text is read for the AI');
      w.destroy();
    }

    // optional: real sites given by the person running the test (comma separated), reported but not pass/fail
    for (const u of (process.env.SITESCANNER_E2E_SITES || '').split(',').map(x => x.trim()).filter(Boolean)) {
      try {
        const r = await scan({ url: u, limit: 1, devices: ['desktop', 'phone'] }, u);
        const pg = r.result.pages[0];
        console.log(`  REPORT ${u}: ${r.issues.length} issues, ${pg ? Object.keys(pg.shots).length : 0} screenshots, errors: ${JSON.stringify(r.result.errors).slice(0, 600)}`);
        const byPage = {}; for (const i of r.issues) byPage[i.page] = (byPage[i.page] || 0) + 1;
        console.log(`  REPORT ${u}: issues by page ${JSON.stringify(byPage)} · page paths ${JSON.stringify(r.result.pages.map(p => p.path))}`);
      } catch (err) { console.log(`  REPORT ${u}: scan threw ${err.message}`); }
    }

    // 3. a real site on the internet
    if (!process.env.SITESCANNER_E2E_OFFLINE) {
      const c = await scan({ url: 'https://example.com', limit: 1, devices: ['desktop', 'phone'] }, 'example.com');
      check(c.result.status === 'done' && c.result.pages.length === 1 && Object.keys(c.result.pages[0].shots).length === 2, 'scanned example.com with screenshots');
    }
  } catch (e) {
    check(false, 'unexpected error: ' + (e.stack || e));
  } finally {
    srv.close();
  }
  console.log(failures.length ? `\n${failures.length} check(s) failed.` : '\nAll end-to-end checks passed.');
  return failures.length ? 1 : 0;
};
