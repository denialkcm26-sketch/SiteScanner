// Exports: CSS (the fixes you resolved), Markdown (findings and review) and a self-contained HTML report.
const fs = require('fs');
const path = require('path');
const store = require('./store');
const { KINDS, CATEGORIES, DEVICES, DEVICE_MEDIA } = require('./defaults');
const { fixCss } = require('./issues');

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const label = k => (KINDS[k] ? KINDS[k].label : k);
const stamp = iso => new Date(iso).toISOString().slice(0, 16).replace('T', ' ');

// Adds the selector to bare declarations ("color:red") so every fix is a full rule.
function asRule(sel, css) {
  const c = String(css || '').trim();
  if (!c) return '';
  if (/\{[\s\S]*\}/.test(c)) return c;
  return `${sel} {\n  ${c.split(';').map(x => x.trim()).filter(Boolean).join(';\n  ')};\n}`;
}

function toCss(scan, issues) {
  const devs = scan.devices;
  const out = [`/* Design Scanner fixes for ${scan.url}\n   Scan ${stamp(scan.startedAt)} · ${issues.filter(i => i.status === 'resolved').length} resolved mistakes.\n   Selectors come from the scanned pages; check them before adding this file to your site. */\n`];
  const all = [], media = {};
  for (const i of issues.filter(x => x.status === 'resolved')) {
    const d = i.devices.filter(x => x !== 'all');
    const everywhere = !d.length || devs.every(x => d.includes(x)) || i.customCss || (i.aiFix && i.aiFix.css);
    if (everywhere) {
      const css = fixCss(i, d[0]);
      if (css) all.push(`/* ${label(i.kind)} · ${i.page}${i.where ? ' · ' + i.where : ''} */\n${asRule(i.sel, css)}`);
    } else {
      for (const dev of d) {
        const css = fixCss(i, dev);
        if (css) (media[dev] = media[dev] || []).push(`/* ${label(i.kind)} · ${i.page}${i.where ? ' · ' + i.where : ''} */\n${asRule(i.sel, css)}`);
      }
    }
  }
  out.push(...all);
  for (const [dev, rules] of Object.entries(media)) out.push(`@media ${DEVICE_MEDIA[dev]} {\n${rules.join('\n\n').replace(/^/gm, '  ')}\n}`);
  if (out.length === 1) out.push('/* No resolved fixes yet. Preview a fix in the app and press Resolve to include it here. */');
  return out.join('\n\n') + '\n';
}

function toMarkdown(scan, issues, sum, review) {
  const L = [];
  L.push(`# Design Scanner report: ${scan.label || scan.url}`, '', `Scanned ${stamp(scan.startedAt)} · ${scan.pages.length} pages · ${scan.devices.map(d => DEVICES[d].label + ' ' + DEVICES[d].width).join(', ')}`, '');
  L.push(`**Design score: ${sum.overall}/100** · ${sum.open} open · ${sum.resolved} resolved · ${sum.ignored} ignored`, '');
  L.push('| Group | Open |', '|---|---|', ...Object.entries(CATEGORIES).map(([c, n]) => `| ${n} | ${sum.categories[c] || 0} |`), '');
  if (review) {
    L.push(`## AI review: ${review.overall_score}/100 · ${review.headline}`, '', review.summary, '', `_${review.model} via ${review.provider} · ${stamp(review.createdAt)} · page ${review.page}_`, '');
    L.push('### Top priorities', '');
    review.top_priorities.forEach((p, n) => L.push(`${n + 1}. **${p.title}**${p.section ? ` (${p.section})` : ''} — impact ${p.impact}, effort ${p.effort}  `, `   ${p.fix}  `, `   _Source: ${p.source}_`, ''));
    if ((review.compliance || []).length) { L.push('### Regulation check', '', '| Requirement | Standard | Status | Evidence |', '|---|---|---|---|', ...review.compliance.map(c => `| ${c.requirement} | ${c.standard} | ${c.status.replace('_', ' ')} | ${String(c.evidence).replace(/\|/g, '/')} |`), ''); }
    if (review.redesign_ideas.length) { L.push('### Redesign ideas', ''); review.redesign_ideas.forEach(r => L.push(`- **${r.section}:** ${r.idea}${r.why ? ' ' + r.why : ''} _(${r.source})_`)); L.push(''); }
    if (review.accessibility_notes.length) { L.push('### Accessibility notes', ''); review.accessibility_notes.forEach(r => L.push(`- [${r.severity}] ${r.note} _(${r.source})_`)); L.push(''); }
    if (review.conversion_insights.length) { L.push('### Conversion insights', ''); review.conversion_insights.forEach(r => L.push(`- ${r.insight} _(${r.source})_`)); L.push(''); }
  }
  L.push('## Mistakes by page', '');
  for (const pg of scan.pages) {
    const list = issues.filter(i => i.page === pg.path && i.status !== 'ignored');
    L.push(`### ${pg.title || pg.path}`, '', `${pg.url} · score ${sum.pageScores[pg.path] != null ? sum.pageScores[pg.path] : '–'} · ${list.length} mistakes`, '');
    for (const i of list) {
      L.push(`- ${i.status === 'resolved' ? '~~' : ''}**${label(i.kind)}**${i.where ? ` in “${i.where}”` : ''} (${i.devices.join(', ')}): ${i.detail}${i.status === 'resolved' ? '~~ resolved' : ''}  `);
      L.push(`  \`${i.sel}\``);
      const css = fixCss(i, i.devices[0]);
      if (css && i.status !== 'resolved') L.push(`  Fix: \`${css.replace(/\n/g, ' ')}\``);
    }
    L.push('');
  }
  if (scan.errors.length) { L.push('## Pages that could not be scanned', '', ...scan.errors.map(e => `- ${e.url} (${e.device}): ${e.error}`), ''); }
  return L.join('\n');
}

function imgData(scan, page, device, maxH) {
  const rel = page.shots && page.shots[device];
  if (!rel) return null;
  const { nativeImage } = require('electron');
  let img = nativeImage.createFromPath(path.join(store.scanDir(scan.site, scan.id), rel));
  if (img.isEmpty()) return null;
  const { width, height } = img.getSize();
  const h = Math.min(height, maxH);
  img = img.crop({ x: 0, y: 0, width, height: h });
  const w = device === 'desktop' ? 900 : width;
  if (width > w) img = img.resize({ width: w, quality: 'good' });
  return { src: 'data:image/jpeg;base64,' + img.toJPEG(72).toString('base64'), w: width, h };
}

function toHtml(scan, issues, sum, review) {
  const COLORS = { layout: '#c76b00', text: '#e5484d', touch: '#7c4dff', media: '#0a64f0', icons: '#0f9488' };
  const cat = k => (KINDS[k] ? KINDS[k].cat : 'layout');
  const pages = scan.pages.map(pg => {
    const list = issues.filter(i => i.page === pg.path && i.status !== 'ignored');
    const shots = ['desktop', 'phone'].filter(d => scan.devices.includes(d)).map(d => {
      const im = imgData(scan, pg, d, d === 'desktop' ? 3600 : 5000);
      if (!im) return '';
      const marks = list.map((i, n) => ({ i, n, b: i.perDevice[d] })).filter(x => x.b && x.b.w != null && x.b.y < im.h)
        .map(({ i, n, b }) => `<span class="mk" style="left:${(b.x / im.w * 100).toFixed(2)}%;top:${(b.y / im.h * 100).toFixed(2)}%;width:${Math.max(1, b.w / im.w * 100).toFixed(2)}%;height:${Math.max(.3, b.h / im.h * 100).toFixed(2)}%;border-color:${COLORS[cat(i.kind)]}"><b style="background:${COLORS[cat(i.kind)]}">${n + 1}</b></span>`).join('');
      return `<figure class="shot ${d}"><div class="frame"><img src="${im.src}" alt="${esc(DEVICES[d].label)} screenshot of ${esc(pg.path)}">${marks}</div><figcaption>${esc(DEVICES[d].label)} · ${DEVICES[d].width}px</figcaption></figure>`;
    }).join('');
    const rows = list.map((i, n) => `<li class="${i.status}"><span class="n" style="background:${COLORS[cat(i.kind)]}">${n + 1}</span><div><b>${esc(label(i.kind))}</b>${i.where ? ` · ${esc(i.where)}` : ''} <span class="dv">${esc(i.devices.join(', '))}</span>${i.status === 'resolved' ? ' <span class="ok">resolved</span>' : ''}<p>${esc(i.detail)}</p><code>${esc(i.sel)}</code>${fixCss(i, i.devices[0]) ? `<pre>${esc(asRule(i.sel, fixCss(i, i.devices[0])))}</pre>` : ''}</div></li>`).join('');
    return `<section class="card"><h2>${esc(pg.title || pg.path)}</h2><p class="mut">${esc(pg.url)} · score ${sum.pageScores[pg.path] != null ? sum.pageScores[pg.path] : '–'} · ${list.length} mistakes</p><div class="shots">${shots}</div><ol class="issues">${rows || '<li class="mut">No mistakes found.</li>'}</ol></section>`;
  }).join('');
  const rv = review ? `<section class="card"><p class="eyebrow">AI review · ${esc(review.page)}</p><div class="rvhead"><div class="big">${review.overall_score}</div><div><h2>${esc(review.headline)}</h2><p>${esc(review.summary)}</p><p class="mut">${esc(review.model)} via ${esc(review.provider)} · ${stamp(review.createdAt)}</p></div></div>
    <h3>Top priorities</h3><div class="grid">${review.top_priorities.map((p, n) => `<article class="inner"><b class="num">0${n + 1}</b><h4>${esc(p.title)}</h4><p><span class="tag">Impact ${esc(p.impact)}</span> <span class="tag">Effort ${esc(p.effort)}</span>${p.section ? ` <span class="tag">${esc(p.section)}</span>` : ''}</p><p>${esc(p.fix)}</p><p class="src">${esc(p.source)}</p></article>`).join('')}</div>
    ${(review.compliance || []).length ? `<h3>Regulation check</h3><table class="comp"><thead><tr><th>Requirement</th><th>Standard</th><th>Status</th><th>Evidence</th></tr></thead><tbody>${review.compliance.map(c => `<tr><td><b>${esc(c.requirement)}</b></td><td class="src">${esc(c.standard)}</td><td><span class="st ${esc(c.status)}">${esc(c.status.replace('_', ' '))}</span></td><td>${esc(c.evidence)}</td></tr>`).join('')}</tbody></table><p class="src">A guide for your team, not a legal audit.</p>` : ''}
    ${review.redesign_ideas.length ? `<h3>Redesign ideas</h3><div class="grid">${review.redesign_ideas.map(r => `<article class="inner"><p class="eyebrow">${esc(r.section)}</p><p>${esc(r.idea)}${r.why ? ' ' + esc(r.why) : ''}</p><p class="src">${esc(r.source)}</p></article>`).join('')}</div>` : ''}
    <div class="two">${review.accessibility_notes.length ? `<div><h3>Accessibility notes</h3><ul>${review.accessibility_notes.map(r => `<li><b>${esc(r.severity)}</b> · ${esc(r.note)}<br><span class="src">${esc(r.source)}</span></li>`).join('')}</ul></div>` : ''}
    ${review.conversion_insights.length ? `<div><h3>Conversion insights</h3><ul>${review.conversion_insights.map(r => `<li>${esc(r.insight)}<br><span class="src">${esc(r.source)}</span></li>`).join('')}</ul></div>` : ''}</div></section>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Design Scanner · ${esc(scan.url)}</title>
<style>
*{box-sizing:border-box}body{margin:0;font:15px/1.55 Inter,-apple-system,"Segoe UI",Roboto,sans-serif;color:#111316;background:#eceff3}
.wrap{max-width:1200px;margin:0 auto;padding:40px 24px;display:flex;flex-direction:column;gap:22px}
.card{background:#fff;border-radius:28px;padding:32px;box-shadow:0 14px 40px rgba(40,60,90,.08)}
.inner{background:#f6f7f9;border:1px solid #eceef2;border-radius:20px;padding:18px}
h1{font-size:34px;letter-spacing:-.02em;margin:0}h2{margin:0 0 6px;font-size:22px}h3{margin:28px 0 12px;font-size:17px}h4{margin:6px 0;font-size:15px}
.mut{color:#5f6670}.eyebrow{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#5f6670;margin:0 0 8px}
.scores{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;margin-top:22px}.scores div{background:#f6f7f9;border-radius:20px;padding:18px}.scores b{display:block;font-size:34px;letter-spacing:-.02em}
.big{font-size:64px;font-weight:600;color:#0a64f0;letter-spacing:-.03em;line-height:1}.rvhead{display:flex;gap:24px;align-items:flex-start}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:12px}.num{color:#0a64f0;font-size:20px}
.tag{display:inline-block;background:#eef0f3;border-radius:999px;padding:2px 10px;font-size:12px}.src{font-size:12px;color:#5f6670}
.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:24px}ul{padding-left:18px}li{margin:8px 0}
.shots{display:flex;gap:18px;align-items:flex-start;flex-wrap:wrap;margin:18px 0}.shot{margin:0}.shot.desktop{flex:3 1 480px}.shot.phone{flex:1 1 200px;max-width:280px}
.frame{position:relative;border-radius:14px;overflow:hidden;border:1px solid #e3e6eb}.frame img{display:block;width:100%}
.mk{position:absolute;border:2px solid;border-radius:6px}.mk b{position:absolute;left:-9px;top:-9px;color:#fff;font-size:10px;width:18px;height:18px;border-radius:50%;display:flex;align-items:center;justify-content:center}
figcaption{font-size:12px;color:#5f6670;margin-top:6px}
.issues{list-style:none;padding:0;display:flex;flex-direction:column;gap:8px}.issues li{display:flex;gap:12px;background:#f6f7f9;border-radius:16px;padding:14px}
.issues li.resolved{opacity:.6}.issues p{margin:4px 0}.n{flex:none;width:24px;height:24px;border-radius:50%;color:#fff;font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:center}
.comp{width:100%;border-collapse:separate;border-spacing:0 6px;font-size:14px}.comp th{text-align:left;font-size:12px;color:#5f6670;font-weight:500;padding:0 12px}.comp td{background:#f6f7f9;padding:12px;vertical-align:top}.comp td:first-child{border-radius:14px 0 0 14px}.comp td:last-child{border-radius:0 14px 14px 0}
.st{display:inline-block;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:600;white-space:nowrap}.st.fails{background:#fdecec;color:#b4232a}.st.at_risk{background:#fff3e0;color:#8a4b00}.st.passes{background:#e3f6f3;color:#0b6e64}
.dv{font-size:12px;color:#5f6670}.ok{font-size:12px;color:#0f7a54;font-weight:600}code{font-size:12px;color:#5f6670;word-break:break-all}pre{background:#eef4ff;color:#0a3fa0;border-radius:10px;padding:10px;font-size:12px;white-space:pre-wrap;margin:8px 0 0}
</style></head><body><div class="wrap">
<section class="card"><p class="eyebrow">Design Scanner report</p><h1>${esc(scan.label || scan.url)}</h1><p class="mut">Scanned ${stamp(scan.startedAt)} · ${scan.pages.length} pages · ${scan.devices.map(d => esc(DEVICES[d].label) + ' ' + DEVICES[d].width).join(', ')}</p>
<div class="scores"><div><b style="color:#0a64f0">${sum.overall}</b>design score</div><div><b>${sum.open}</b>open mistakes</div>${Object.entries(CATEGORIES).map(([c, n]) => `<div><b style="color:${COLORS[c]}">${sum.categories[c] || 0}</b>${esc(n)}</div>`).join('')}</div></section>
${rv}${pages}
<p class="mut" style="text-align:center;font-size:12px">Made with Design Scanner</p></div></body></html>`;
}

function exportScan(scan, issues, sum, review, format) {
  const dir = store.reportsDir(scan.site);
  fs.mkdirSync(dir, { recursive: true });
  const base = `${scan.site}-${scan.id.slice(0, 16)}`;
  let file, body;
  if (format === 'css') { file = base + '-fixes.css'; body = toCss(scan, issues); }
  else if (format === 'md') { file = base + '-report.md'; body = toMarkdown(scan, issues, sum, review); }
  else if (format === 'html') { file = base + '-report.html'; body = toHtml(scan, issues, sum, review); }
  else throw new Error('Unknown export format.');
  const full = path.join(dir, file);
  fs.writeFileSync(full, body);
  return full;
}

module.exports = { toCss, toMarkdown, toHtml, exportScan, asRule };
