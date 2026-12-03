// Tests for the parts that run without Electron: issues, scores, exports, knowledge passages, local files.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const store = require('../src/main/store');
const { mergeFindings, applyDecisions, score, fixCss } = require('../src/main/issues');
const exporter = require('../src/main/exporter');
const knowledge = require('../src/main/knowledge');
const local = require('../src/main/local');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-test-'));
store.init(tmp);

const findings = [
  { kind: 'contrast', sel: 'main > p.low', gsel: 'main > p.low', text: 'Low', where: 'Pricing', detail: 'Contrast 2.9:1', css: 'color:#5f564d !important;', x: 10, y: 20, w: 300, h: 20, device: 'desktop' },
  { kind: 'contrast', sel: 'main > p.low', gsel: 'main > p.low', text: 'Low', where: 'Pricing', detail: 'Contrast 2.9:1', css: 'color:#5f564d !important;', x: 10, y: 20, w: 300, h: 20, device: 'phone' },
  { kind: 'tap-target', sel: 'header > a', gsel: 'header > a', text: 'About', where: '', detail: 'Only 20px', css: 'min-height:44px !important;', x: 0, y: 0, w: 40, h: 20, device: 'phone' }
];
const pages = [{ path: '/', url: 'https://example.com/', title: 'Home', shots: {}, sizes: {} }];

test('findings merge per element across screen sizes', () => {
  const m = mergeFindings('/', findings);
  assert.strictEqual(m.length, 2);
  assert.deepStrictEqual(m.find(i => i.kind === 'contrast').devices, ['desktop', 'phone']);
});

test('decisions and scores', () => {
  const m = mergeFindings('/', findings);
  let issues = applyDecisions(m, {});
  const s1 = score(issues, pages);
  assert.ok(s1.overall < 100 && s1.overall > 50, 'score ' + s1.overall);
  assert.strictEqual(s1.categories.text, 1);
  assert.strictEqual(s1.categories.touch, 1);
  const key = m[0].key;
  issues = applyDecisions(m, { [key]: { status: 'resolved', css: 'main > p.low { color: #333 !important; }' } });
  const s2 = score(issues, pages);
  assert.ok(s2.overall > s1.overall);
  assert.strictEqual(fixCss(issues[0], 'desktop'), 'main > p.low { color: #333 !important; }');
});

test('CSS export wraps device-only fixes in media queries', () => {
  const m = mergeFindings('/', findings);
  const issues = applyDecisions(m, Object.fromEntries(m.map(i => [i.key, { status: 'resolved' }])));
  const scan = { url: 'https://example.com', startedAt: new Date().toISOString(), devices: ['desktop', 'phone'], pages, errors: [] };
  const css = exporter.toCss(scan, issues);
  assert.match(css, /main > p\.low \{\n  color:#5f564d !important;\n\}/);
  assert.match(css, /@media \(max-width: 599px\) \{[\s\S]*header > a/);
  const md = exporter.toMarkdown(scan, issues, score(issues, pages), {
    overall_score: 70, headline: 'Ok', summary: 'Fine.', model: 'm', provider: 'p', createdAt: new Date().toISOString(), page: '/',
    top_priorities: [{ title: 'T', impact: 'high', effort: 'low', source: 'WCAG 2.2 · 1.4.3', fix: 'F' }],
    compliance: [{ requirement: 'Contrast', standard: 'WCAG 2.2 · 1.4.3', status: 'fails', evidence: 'x' }],
    redesign_ideas: [], accessibility_notes: [], conversion_insights: []
  });
  assert.match(md, /Regulation check/);
  assert.match(md, /\| Contrast \| WCAG 2.2 · 1.4.3 \| fails \|/);
  const html = exporter.toHtml(scan, issues, score(issues, pages), null);
  assert.match(html, /<!doctype html>/);
  assert.doesNotMatch(html, /<script/);
});

test('knowledge: default sources, chunks and relevant passages', () => {
  const list = knowledge.list();
  assert.strictEqual(list.length, 12);
  assert.strictEqual(list.find(s => s.title === 'UI/UX design library').kind, 'Repo');
  assert.strictEqual(list.find(s => s.title === 'WCAG 2.2').kind, 'Web');
  const wcag = list.find(s => s.title === 'WCAG 2.2');
  const body = '## 1.4.3 Contrast (Minimum)\n\nThe visual presentation of text has a contrast ratio of at least 4.5:1.\n\n' + 'Filler paragraph about history. '.repeat(80) + '\n\n## 2.5.8 Target Size (Minimum)\n\nThe size of the target for pointer inputs is at least 24 by 24 CSS pixels.';
  fs.mkdirSync(path.join(tmp, 'knowledge'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'knowledge', wcag.id + '.txt'), body);
  const idx = knowledge.list().map(s => s.id === wcag.id ? { ...s, status: 'ready' } : s);
  store.writeJSON(path.join(tmp, 'knowledge', 'index.json'), idx);
  const m = mergeFindings('/', findings);
  const k = knowledge.passages(m, null, 5000);
  assert.ok(k.passages.length >= 1);
  assert.match(k.passages[0].text, /contrast ratio|24 by 24/);
});

test('local files: html import, serving and no path escapes', () => {
  const src = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-site-'));
  fs.mkdirSync(path.join(src, 'css'));
  fs.writeFileSync(path.join(src, 'css', 'site.css'), 'body{color:red}');
  fs.writeFileSync(path.join(src, 'index.html'), '<link href="css/site.css" rel="stylesheet"><a href="about.html">About</a>');
  fs.writeFileSync(path.join(src, 'about.html'), '<h1>About</h1>');
  const r = local.importFiles([path.join(src, 'index.html'), path.join(src, 'about.html')]);
  assert.strictEqual(r.pages, 2);
  assert.match(r.entry, /^dslocal:\/\/index-[a-f0-9]{6}\/index\.html$/);
  assert.strictEqual(r.seeds.length, 1);
  assert.ok(local.resolve(r.entry.replace('index.html', 'css/site.css')), 'neighbour stylesheet copied');
  assert.strictEqual(local.resolve(r.entry.replace('index.html', '..%2F..%2Fsettings.json')), null);
  assert.strictEqual(local.resolve(r.entry.replace('index.html', 'missing.png')), null);
});

test('updates: version compare and picking the right installer', () => {
  const { newer, pickAsset, repo } = require('../src/main/updater');
  assert.ok(newer('v1.10.0', '1.9.3'));
  assert.ok(!newer('1.1.0', '1.1.0'));
  assert.ok(!newer('1.0.9', '1.1.0'));
  const assets = [{ name: 'SiteScanner-1.2.0-arm64.dmg' }, { name: 'SiteScanner-1.2.0-x64.dmg' }, { name: 'SiteScanner-1.2.0-x64.exe' }, { name: 'SiteScanner-1.2.0-x64.exe.blockmap' }, { name: 'latest.yml' }];
  assert.strictEqual(pickAsset(assets, 'darwin', 'arm64').name, 'SiteScanner-1.2.0-arm64.dmg');
  const withZip = assets.concat([{ name: 'SiteScanner-1.2.0-arm64.zip' }, { name: 'SiteScanner-1.2.0-x64.zip' }]);
  assert.strictEqual(pickAsset(withZip, 'darwin', 'arm64').name, 'SiteScanner-1.2.0-arm64.zip');
  assert.strictEqual(pickAsset(withZip, 'darwin', 'x64').name, 'SiteScanner-1.2.0-x64.zip');
  assert.strictEqual(pickAsset(assets, 'darwin', 'x64').name, 'SiteScanner-1.2.0-x64.dmg');
  assert.strictEqual(pickAsset(assets, 'win32', 'x64').name, 'SiteScanner-1.2.0-x64.exe');
  assert.deepStrictEqual(repo(), { owner: 'denialkcm26-sketch', name: 'SiteScanner' });
});

test('hidden files that Finder or Explorer add do not break the scan and report lists', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-junk-'));
  store.init(root);
  const scan = { id: '2026-12-03T01-00-00-000Z', site: 'example.com', url: 'https://example.com/', startedAt: '2026-12-03T01:00:00Z', pages: [], issues: [], errors: [], devices: ['desktop'], status: 'done' };
  store.saveScan(scan);
  fs.mkdirSync(store.reportsDir('example.com'), { recursive: true });
  fs.writeFileSync(path.join(store.reportsDir('example.com'), 'report.md'), '# hi');
  for (const d of [store.p('reports'), store.p('reports', 'example.com'), store.p('sites'), store.p('sites', 'example.com'), store.p('sites', 'example.com', 'scans')]) {
    fs.writeFileSync(path.join(d, '.DS_Store'), 'x');
    fs.writeFileSync(path.join(d, 'Thumbs.db'), 'x');
  }
  // a scan folder with a broken scan.json is skipped, not fatal
  fs.mkdirSync(store.p('sites', 'example.com', 'scans', 'broken'), { recursive: true });
  fs.writeFileSync(store.p('sites', 'example.com', 'scans', 'broken', 'scan.json'), '{not json');
  const scans = store.listScans();
  assert.strictEqual(scans.length, 1);
  assert.strictEqual(scans[0].id, scan.id);
  const reports = store.listReports();
  assert.deepStrictEqual(reports.map(r => r.file), ['report.md']);
  require('../src/main/storage').usage && assert.doesNotThrow(() => require('../src/main/storage').usage());
  store.init(tmp);
});

test('built-in knowledge sources stay listed and cannot be removed; your own can', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-kb-'));
  store.init(root);
  const { DEFAULT_SOURCES } = require('../src/main/defaults');
  let idx = knowledge.list();
  assert.strictEqual(idx.filter(s => s.builtin).length, DEFAULT_SOURCES.length);
  assert.throws(() => knowledge.remove(idx[0].id), /can’t be removed/);
  const mine = knowledge.add('https://example.com/brand-guide.pdf', 'Our brand guide');
  assert.strictEqual(knowledge.list().find(s => s.id === mine.id).builtin, false);
  knowledge.remove(mine.id);
  assert.ok(!knowledge.list().some(s => s.id === mine.id));
  // an older index where a default had been deleted gets it back, and keeps the user's own
  const old = knowledge.list().slice(1);
  old.push({ id: 'abc', url: 'https://example.org/x', title: 'X', by: 'example.org', kind: 'Web', status: 'new' });
  store.writeJSON(store.p('knowledge', 'index.json'), old);
  idx = knowledge.list();
  assert.strictEqual(idx.filter(s => s.builtin).length, DEFAULT_SOURCES.length);
  assert.strictEqual(idx[idx.length - 1].id, 'abc');
  store.init(tmp);
});

test('focused scans: plain requests become a plan of checks', () => {
  const focus = require('../src/main/focus');
  const plan = t => focus.ruleBased([{ role: 'user', text: t }]);
  let p = plan('I just want to check text mistakes, typos or if there is just one word in the next row');
  assert.deepStrictEqual(p.kinds, ['lone-word']);
  assert.ok(p.ai.some(a => /typos/i.test(a)) && p.ai.some(a => /single word/i.test(a)));
  p = plan('are all images good resolution on example.com');
  assert.ok(p.kinds.includes('low-res') && !p.kinds.includes('no-alt'), 'specific words win over the general "images"');
  assert.strictEqual(p.target, 'website'); assert.strictEqual(p.url, 'https://example.com');
  p = plan('check my instagram posts for low contrast and small text');
  assert.deepStrictEqual(p.kinds.sort(), ['contrast', 'tiny-text']); assert.strictEqual(p.target, 'files');
  assert.strictEqual(focus.clean({ kinds: ['not-a-check'], ai: [] }), null, 'nothing valid means no focus');
  assert.deepStrictEqual(focus.clean({ kinds: ['contrast', 'ai-typo', 'nope'], ai: [' x '] }).kinds, ['contrast'], 'only automatic checks are kept as kinds');
});

test('brand guidelines: a file you add is read, can be marked as brand guidelines, and is always sent first', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-brand-'));
  store.init(root);
  const file = path.join(root, 'Northwind brand guidelines.md');
  fs.writeFileSync(file, '# Northwind brand guidelines\n\n## Colours\n\nPrimary colour is Forest #1f4d3a. Never put text on the orange accent.\n\n## Type\n\nHeadings use Fraunces Bold. Body text uses Inter Regular at 16px or larger.\n\n## Logo\n\nKeep clear space equal to the height of the N around the logo.');
  const s = await knowledge.addFile(file);
  assert.strictEqual(s.kind, 'File'); assert.strictEqual(s.status, 'ready');
  assert.strictEqual(s.brand, true, 'a file named like brand guidelines starts switched on');
  await assert.rejects(() => knowledge.addFile(file), /already in your sources/);
  const builtin = knowledge.list().find(x => x.builtin);
  assert.throws(() => knowledge.setBrand(builtin.id, true), /not brand guidelines/);
  // the built-in sources have no cached text here, so only the brand file can be picked; it comes first even for unrelated mistakes
  let k = knowledge.passages([{ kind: 'tap-target', page: '/' }], null, 20000);
  assert.ok(k.passages.length && /Forest #1f4d3a/.test(k.passages[0].text));
  assert.deepStrictEqual(k.brand.map(b => b.title), ['Northwind brand guidelines']);
  knowledge.setBrand(s.id, false);
  k = knowledge.passages([{ kind: 'tap-target', page: '/' }], null, 20000);
  assert.deepStrictEqual(k.brand, [], 'switched off, it is only used where it matches');
  const focus = require('../src/main/focus');
  assert.ok(focus.ruleBased([{ role: 'user', text: 'does this poster follow our brand guidelines?' }]).ai.some(a => /brand guidelines/.test(a)));
  store.init(tmp);
});
