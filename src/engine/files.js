// Checks for design files: images and PDF pages. Runs inside the scanner's hidden window, on a page served
// from the imported folder (same origin as the files, so their pixels can be read).
// Every finding has a box in pixels of the rendered picture, like the web checks.
(function () {
  if (window.SSFiles) return;
  const MAX_SIDE = 2400;

  // ---------- colour ----------
  const ch = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const lum = (r, g, b) => 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
  const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const hex = p => '#' + [p[0], p[1], p[2]].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  const r1 = n => Math.round(n * 10) / 10;

  function loadImg(url) {
    return new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('This image could not be opened. It may be damaged or in a format the scanner cannot read.'));
      i.src = url;
    });
  }
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }

  // ---------- content too close to the edge (images) ----------
  // Only on designs with a plain background: content that comes close to the edge without touching it
  // is the classic "will get cropped" mistake. Content that runs off the edge (bleed) is treated as intended.
  function edgeCheck(ctx, W, H) {
    const d = ctx.getImageData(0, 0, W, H).data;
    const at = (x, y) => (y * W + x) * 4;
    const counts = new Map(); let ring = 0;
    const key = k => d[k + 3] < 20 ? 'T' : (d[k] >> 4) + ',' + (d[k + 1] >> 4) + ',' + (d[k + 2] >> 4);
    const add = (x, y) => { const q = key(at(x, y)); counts.set(q, (counts.get(q) || 0) + 1); ring++; };
    for (let x = 0; x < W; x += 2) { add(x, 0); add(x, H - 1); }
    for (let y = 0; y < H; y += 2) { add(0, y); add(W - 1, y); }
    let bgKey = null, best = 0;
    for (const [k, v] of counts) if (v > best) { best = v; bgKey = k; }
    if (best / ring < 0.85) return []; // full-bleed photo or busy edges: no reliable background
    let B = [0, 0, 0], n = 0;
    if (bgKey !== 'T') {
      for (let x = 0; x < W; x += 4) for (const y of [0, H - 1]) { const k = at(x, y); if (key(k) === bgKey) { B[0] += d[k]; B[1] += d[k + 1]; B[2] += d[k + 2]; n++; } }
      B = B.map(v => v / Math.max(1, n));
    }
    const ink = (x, y) => {
      const k = at(x, y);
      if (bgKey === 'T') return d[k + 3] > 60;
      if (d[k + 3] < 20) return false;
      return Math.abs(d[k] - B[0]) + Math.abs(d[k + 1] - B[1]) + Math.abs(d[k + 2] - B[2]) > 90;
    };
    const m = Math.max(6, Math.round(Math.min(W, H) * 0.04));
    const out = [];
    const sides = [
      { name: 'top', len: W, depth: (p, t) => [p, t], box: (a, b, dd) => ({ x: a, y: 0, w: b - a, h: dd + 4 }) },
      { name: 'bottom', len: W, depth: (p, t) => [p, H - 1 - t], box: (a, b, dd) => ({ x: a, y: H - dd - 4, w: b - a, h: dd + 4 }) },
      { name: 'left', len: H, depth: (p, t) => [t, p], box: (a, b, dd) => ({ x: 0, y: a, w: dd + 4, h: b - a }) },
      { name: 'right', len: H, depth: (p, t) => [W - 1 - t, p], box: (a, b, dd) => ({ x: W - dd - 4, y: a, w: dd + 4, h: b - a }) }
    ];
    for (const s of sides) {
      // for each position along the edge: how deep the first ink pixel is (or -1 when none within the margin)
      const first = [];
      for (let p = 0; p < s.len; p += 2) {
        let f = -1;
        for (let t = 0; t < m; t++) { const [x, y] = s.depth(p, t); if (ink(x, y)) { f = t; break; } }
        first.push(f);
      }
      // runs of positions where content sits inside the margin but does not touch the edge
      let start = -1, minD = m;
      const flush = endIdx => {
        if (start < 0) return;
        const a = start * 2, b = endIdx * 2;
        if (b - a >= Math.max(10, s.len * 0.01)) out.push({ side: s.name, d: minD, ...s.box(a, b, Math.max(minD, 8)) });
        start = -1; minD = m;
      };
      for (let i = 0; i < first.length; i++) {
        const f = first[i];
        if (f >= 2) { if (start < 0) start = i; minD = Math.min(minD, f); }
        else if (start >= 0) {
          // allow small gaps between letters
          let j = i; while (j < first.length && j - i < m / 2 && !(first[j] >= 2)) j++;
          if (j < first.length && first[j] >= 2 && j - i < m / 2) { i = j - 1; continue; }
          flush(i);
        }
      }
      flush(first.length);
    }
    return out.slice(0, 8).map(e => ({
      kind: 'edge', x: e.x, y: e.y, w: e.w, h: e.h, where: `${e.side[0].toUpperCase() + e.side.slice(1)} edge`,
      detail: `Content sits ${e.d}px from the ${e.side} edge. Keep text and logos at least ${m}px (about 4%) inside, so nothing is cut off in feeds, thumbnails or print.`
    }));
  }

  // ---------- images ----------
  async function image(url, meta) {
    const img = await loadImg(url);
    let W0 = img.naturalWidth, H0 = img.naturalHeight;
    if (!W0 || !H0) { W0 = 1200; H0 = 1200; } // SVG without a size
    const s = Math.min(1, MAX_SIDE / Math.max(W0, H0));
    const W = Math.round(W0 * s), H = Math.round(H0 * s);
    const c = canvas(W, H), ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, W, H);
    const findings = [];
    const whole = { x: 0, y: 0, w: W, h: H };
    if (Math.max(W0, H0) < 1080 && !/\.svg$/i.test(meta.rel)) {
      findings.push({ kind: 'low-res', ...whole, where: 'Whole image', detail: `The image is ${W0} × ${H0} px. That is fine for small uses, but it will look soft as a social post, a full-width web image or in print. Export it at 1080 px or more on the long side (2× for sharp screens).` });
    }
    if (meta.bytes > 5 * 1024 * 1024 && !/\.svg$/i.test(meta.rel)) {
      findings.push({ kind: 'heavy-file', x: null, y: null, w: null, h: null, where: 'Whole file', detail: `The file is ${r1(meta.bytes / 1048576)} MB. On a website that slows the page down; export it as WebP or a compressed JPEG (under 500 KB for most web images).` });
    }
    try { findings.push(...edgeCheck(ctx, W, H)); } catch (e) { /* unreadable pixels: skip this check */ }
    return { png: c.toDataURL('image/png'), width: W, height: H, natural: { width: W0, height: H0 }, findings };
  }

  // ---------- PDFs ----------
  let doc = null, lib = null;
  function pdfLib() {
    lib = window.pdfjsLib || window.pdfjsDistBuildPdf || window.PDFJS;
    if (!lib) throw new Error('The PDF reader did not load.');
    return lib;
  }
  async function pdfOpen(url, workerUrl) {
    pdfLib();
    if (workerUrl) {
      if (lib.GlobalWorkerOptions) lib.GlobalWorkerOptions.workerSrc = workerUrl;
      if (window.PDFJS) window.PDFJS.workerSrc = workerUrl;
      if ('workerSrc' in lib || !lib.GlobalWorkerOptions) lib.workerSrc = workerUrl;
    }
    const res = await fetch(url);
    if (!res.ok) throw new Error('The PDF could not be read (' + res.status + ').');
    const data = new Uint8Array(await res.arrayBuffer());
    if (doc && doc.destroy) try { doc.destroy(); } catch (e) { }
    const task = lib.getDocument({ data });
    doc = await (task.promise || task);
    return { pages: doc.numPages };
  }
  const viewportOf = (page, s) => {
    try { const v = page.getViewport({ scale: s }); if (v && v.width > 0) return v; } catch (e) { }
    return page.getViewport(s);
  };
  const T = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];

  async function pdfPage(n) {
    const page = await doc.getPage(n);
    const base = viewportOf(page, 1);
    const scale = Math.min(2.5, 1400 / base.width, MAX_SIDE / base.height);
    const vp = viewportOf(page, scale);
    const W = Math.round(vp.width), H = Math.round(vp.height);
    const c = canvas(W, H), ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    const rt = page.render({ canvasContext: ctx, viewport: vp });
    await (rt.promise || rt);
    const px = ctx.getImageData(0, 0, W, H).data;
    const findings = [];
    const mmPerPt = 25.4 / 72;
    const where = `Page ${n}`;

    // text lines from the PDF's own text
    const tc = await page.getTextContent();
    const items = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const m = mul(vp.transform, it.transform);
      const fh = Math.hypot(m[2], m[3]);
      const pt = Math.hypot(it.transform[2], it.transform[3]);
      if (!(fh > 0)) continue;
      const w = it.width ? it.width * scale : fh * 0.5 * it.str.length;
      items.push({ str: it.str, x: m[4], y: m[5] - fh * 0.85, w: Math.abs(w), h: fh * 1.1, base: m[5], fh, pt });
    }
    items.sort((a, b) => a.base - b.base || a.x - b.x);
    const lines = [];
    for (const it of items) {
      const L = lines.find(l => Math.abs(l.base - it.base) < l.fh * 0.35 && it.x - (l.x + l.w) < l.fh * 2 && it.x - (l.x + l.w) > -l.fh);
      if (L) {
        const gap = it.x - (L.x + L.w);
        const x2 = Math.max(L.x + L.w, it.x + it.w), y2 = Math.max(L.y + L.h, it.y + it.h);
        L.x = Math.min(L.x, it.x); L.y = Math.min(L.y, it.y); L.w = x2 - L.x; L.h = y2 - L.y;
        L.str += (gap > it.fh * 0.15 && !/\s$/.test(L.str) ? ' ' : '') + it.str; L.pt = Math.max(L.pt, it.pt); L.fh = Math.max(L.fh, it.fh);
      } else lines.push({ ...it });
    }
    const box = l => ({ x: Math.round(l.x - 2), y: Math.round(l.y - 2), w: Math.round(l.w + 4), h: Math.round(l.h + 4) });
    const short = s => s.trim().replace(/\s+/g, ' ').slice(0, 80);
    const cap = { 'tiny-text': 12, contrast: 15, edge: 10, overlap: 8, 'long-lines': 5 };
    const push = f => { cap[f.kind] = (cap[f.kind] || 99) - 1; if (cap[f.kind] >= 0) findings.push(f); };

    for (const l of lines) {
      const text = short(l.str);
      if (text.length < 2) continue;
      // tiny text
      if (l.pt > 0 && l.pt < 6.5) push({ kind: 'tiny-text', ...box(l), where, text, detail: `Text is ${r1(l.pt)} pt. Below about 7 pt it is hard to read in print and on screen; use 8 pt or more for small print and 10–12 pt for body text.` });
      // contrast: compare the text's colour with its background, read from the rendered page
      const x0 = Math.max(0, Math.floor(l.x)), y0 = Math.max(0, Math.floor(l.y)), x1 = Math.min(W, Math.ceil(l.x + l.w)), y1 = Math.min(H, Math.ceil(l.y + l.h));
      const area = (x1 - x0) * (y1 - y0);
      if (area > 20) {
        const step = Math.max(1, Math.floor(Math.sqrt(area / 5000)));
        const samples = [];
        for (let y = y0; y < y1; y += step) for (let x = x0; x < x1; x += step) { const k = (y * W + x) * 4; samples.push([px[k], px[k + 1], px[k + 2], lum(px[k], px[k + 1], px[k + 2])]); }
        if (samples.length > 12) {
          samples.sort((a, b) => a[3] - b[3]);
          const bg = samples[Math.floor(samples.length / 2)];
          const lo = samples[Math.floor(samples.length * 0.01)], hi = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.99))];
          const fg = Math.abs(lo[3] - bg[3]) > Math.abs(hi[3] - bg[3]) ? lo : hi;
          const r = ratio(fg[3], bg[3]);
          const need = l.pt >= 18 ? 3 : 4.5;
          // a very small difference means the box held no visible text (white text on white is caught by the AI check)
          if (r < need && r > 1.15) push({ kind: 'contrast', ...box(l), where, text, detail: `Contrast is ${r1(r)}:1 between the text (${hex(fg)}) and its background (${hex(bg)}). Text this size needs at least ${need}:1 to be readable.` });
        }
      }
      // close to the page edge
      const gapPt = Math.min(l.x, l.y, W - (l.x + l.w), H - (l.y + l.h)) / scale;
      if (gapPt >= 0 && gapPt < 14) push({ kind: 'edge', ...box(l), where, text, detail: `Text is ${r1(gapPt * mmPerPt)} mm from the page edge. Keep text at least 5 mm (about 14 pt) inside the page so it isn't trimmed in print or cut off on screen.` });
      // long lines
      if (text.length > 110 && l.pt < 13) push({ kind: 'long-lines', ...box(l), where, text, detail: `This line has about ${l.str.trim().length} characters. Lines over 80–90 characters are tiring to read; use narrower columns or a larger type size.` });
    }
    // overlapping text lines
    const L = lines.slice(0, 600);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j];
      if (Math.abs(a.base - b.base) < Math.min(a.fh, b.fh) * 0.3) continue;
      const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), iy = Math.min(a.y + a.h * 0.8, b.y + b.h * 0.8) - Math.max(a.y + a.h * 0.15, b.y + b.h * 0.15);
      if (ix <= 0 || iy <= 0) continue;
      const small = Math.min(a.w * a.h, b.w * b.h);
      if (ix * iy > small * 0.25) {
        const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
        push({ kind: 'overlap', x: Math.round(x), y: Math.round(y), w: Math.round(Math.max(a.x + a.w, b.x + b.w) - x), h: Math.round(Math.max(a.y + a.h, b.y + b.h) - y), where, text: short(a.str), detail: `“${short(a.str).slice(0, 40)}” overlaps “${short(b.str).slice(0, 40)}”.` });
      }
    }

    // images placed at low resolution
    try {
      const O = lib.OPS, ops = await page.getOperatorList();
      let ctm = [1, 0, 0, 1, 0, 0]; const stack = []; let low = 0;
      for (let i = 0; i < ops.fnArray.length && low < 6; i++) {
        const fn = ops.fnArray[i], a = ops.argsArray[i];
        if (fn === O.save) stack.push(ctm.slice());
        else if (fn === O.restore) ctm = stack.pop() || ctm;
        else if (fn === O.transform) ctm = mul(ctm, a);
        else if (fn === O.paintImageXObject || fn === O.paintJpegXObject || fn === O.paintInlineImageXObject) {
          const iw = fn === O.paintInlineImageXObject ? a[0] && a[0].width : a[1], ih = fn === O.paintInlineImageXObject ? a[0] && a[0].height : a[2];
          const wPt = Math.hypot(ctm[0], ctm[1]), hPt = Math.hypot(ctm[2], ctm[3]);
          if (!iw || !ih || wPt * hPt < 72 * 72) continue;
          const dpi = Math.min(iw / (wPt / 72), ih / (hPt / 72));
          if (dpi >= 150) continue;
          const pts = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => T(vp.transform, ...T(ctm, x, y)));
          const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
          low++;
          findings.push({ kind: 'low-res', x: Math.round(Math.min(...xs)), y: Math.round(Math.min(...ys)), w: Math.round(Math.max(...xs) - Math.min(...xs)), h: Math.round(Math.max(...ys) - Math.min(...ys)), where,
            detail: `This image is ${iw} × ${ih} px placed at ${r1(wPt * mmPerPt / 10)} × ${r1(hPt * mmPerPt / 10)} cm, about ${Math.round(dpi)} dpi. It will look soft in print; use 300 dpi for print and at least 150 dpi for screen PDFs.` });
        }
      }
    } catch (e) { /* the image check is a bonus; skip it if the PDF can't be read this way */ }

    try { page.cleanup && page.cleanup(); } catch (e) { }
    return { png: c.toDataURL('image/png'), width: W, height: H, pt: { width: r1(base.width), height: r1(base.height) }, findings, text: lines.map(l => short(l.str)).join('\n').slice(0, 4000) };
  }

  window.SSFiles = { image, pdfOpen, pdfPage, version: 1 };
})();
