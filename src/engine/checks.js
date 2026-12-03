/* Argus: the checks. Runs inside the page being scanned.
   DSScan.statics(device) -> issues found from the page as laid out.
   DSScan.screen(device)  -> issues inside the current viewport (overlap, faded content); call after each scroll step.
   DSScan.links()         -> every visible link, so the app can test which ones are broken.
   DSScan.outline()       -> headings, navigation, calls to action and forms, for the AI review.
   No site-specific selectors: menus and drawers are skipped because they are hidden, not because of their class names. */
(function () {
  if (window.DSScan) return;
  const SKIP = 'svg,[aria-hidden="true"],[inert],script,style,noscript,template,dialog:not([open])';
  const TEXT = 'h1,h2,h3,h4,h5,h6,p,li,a,button,[role="button"],label,small,figcaption,td,th,blockquote,dt,dd';
  const TAPPABLE = 'a[href],button,[role="button"],input[type="button"],input[type="submit"],input[type="reset"],input[type="checkbox"],input[type="radio"],select,summary';
  const STATE_CLASS = /^(is-|has-|js-)|^(in|done|on|off|open|opened|closed|active|current|selected|show|shown|hidden|visible|rv|reveal|revealed|animated|aos-animate|loaded|focus|hover)$/;
  const W = () => innerWidth;
  // Every check runs on its own: if one fails on an unusual page, the others still report.
  let errors = [];
  const safe = (name, fn) => { try { fn(); } catch (e) { if (errors.length < 30) errors.push(name + ': ' + String((e && e.message) || e).slice(0, 200)); } };
  const each = (list, name, fn, max) => { let n = 0; for (const el of list) { if (max && ++n > max) break; safe(name, () => fn(el)); } };
  const H = () => innerHeight;
  const csCache = new WeakMap();
  const css = el => { let c = csCache.get(el); if (!c) { c = getComputedStyle(el); csCache.set(el, c); } return c; };
  const resetCache = () => { /* WeakMap entries go stale after scrolling/animations; screen() uses getComputedStyle directly */ };

  function sel(el) {
    if (el.id && /^[A-Za-z][\w-]*$/.test(el.id) && document.querySelectorAll('#' + CSS.escape(el.id)).length === 1) return '#' + CSS.escape(el.id);
    const parts = [];
    for (let n = el; n && n.nodeType === 1 && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      if (n !== el && n.id && /^[A-Za-z][\w-]*$/.test(n.id) && document.querySelectorAll('#' + CSS.escape(n.id)).length === 1) { parts.unshift('#' + CSS.escape(n.id)); break; }
      let s = n.tagName.toLowerCase();
      // keep readable classes; drop state classes and hashed CSS-module names (long runs of random characters)
      const cls = [...n.classList].filter(c => /^[a-zA-Z][\w-]*$/.test(c) && !STATE_CLASS.test(c) && !/[A-Za-z0-9]{6,}_[A-Za-z0-9]{4,}|__[A-Za-z0-9]{5,}$/.test(c) && c.length < 40).slice(0, 2);
      if (cls.length) s += '.' + cls.map(c => CSS.escape(c)).join('.');
      const p = n.parentElement;
      if (p) { const sib = [...p.children].filter(c => c.tagName === n.tagName); if (sib.length > 1) s += ':nth-of-type(' + (sib.indexOf(n) + 1) + ')'; }
      parts.unshift(s);
    }
    return parts.join(' > ') || el.tagName.toLowerCase();
  }
  const clean = s => (s + '').trim().replace(/\s+/g, ' ');
  const txt = el => clean(el.innerText || el.getAttribute('alt') || el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('src') || el.tagName).slice(0, 90);
  const where = el => {
    const s = el.closest('section,article,footer,header,nav,aside,main,form,[role="region"]'); if (!s) return '';
    const h = s.querySelector('h1,h2,h3,h4');
    const label = s.getAttribute('aria-label') || (h && h.innerText) || s.tagName.toLowerCase();
    return clean(label).slice(0, 50);
  };
  const shown = (el, cs) => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && cs.display !== 'none'; };

  // Hidden-by-design content: closed menus, drawers, off-canvas panels, collapsed accordions, carousels' off-screen slides.
  function hiddenAncestor(el) {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const cs = css(n);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.contentVisibility === 'hidden') return true;
      if (parseFloat(cs.opacity) < 0.05) return true;
      if (n.tagName === 'DETAILS' && !n.open && el !== n && !(n.querySelector('summary') || {}).contains?.(el)) return true;
      if (cs.position === 'fixed' || cs.position === 'absolute') {
        const r = n.getBoundingClientRect();
        if (r.right <= 0 || r.left >= W() || r.width < 2 || r.height < 2) return true; // off-canvas drawer
        const t = cs.transform;
        if (t && t !== 'none') { const m = new DOMMatrix(t); if (Math.abs(m.m41) >= r.width * 0.9 || Math.abs(m.m42) >= r.height * 0.9) return true; }
      }
      if (/hidden|clip/.test(cs.overflow) && n !== el) {
        const r = n.getBoundingClientRect();
        if (r.height < 2 || r.width < 2) return true; // collapsed panel
      }
    }
    return false;
  }
  const skipCache = new WeakMap();
  const skip = el => {
    if (skipCache.has(el)) return skipCache.get(el);
    const v = !!el.closest(SKIP) || hiddenAncestor(el);
    skipCache.set(el, v); return v;
  };
  const inScroller = el => { for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) { const o = css(n).overflowX; if ((o === 'auto' || o === 'scroll') && n.scrollWidth > n.clientWidth + 1) return true; } return false; };
  const looping = el => { try { return el.getAnimations({ subtree: true }).some(a => a.effect && a.effect.getTiming().iterations === Infinity); } catch (e) { return false; } };
  const loopingAncestor = el => { for (let n = el, k = 0; n && n !== document.body && k < 6; n = n.parentElement, k++) { try { if (n.getAnimations().some(a => a.effect && a.effect.getTiming().iterations === Infinity)) return true; } catch (e) { } } return false; };
  const ownText = el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1);

  // colour helpers
  const rgb = s => { const m = (s || '').match(/[\d.]+/g); if (!m || m.length < 3) return null; return [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]]; };
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const mix = (fg, bg) => [0, 1, 2].map(i => fg[i] * fg[3] + bg[i] * (1 - fg[3])).concat(1);
  function solidBg(el) {
    for (let n = el; n; n = n.parentElement) {
      const cs = css(n);
      if (cs.backgroundImage !== 'none' || (cs.backdropFilter && cs.backdropFilter !== 'none')) return null;
      for (const ps of ['::before', '::after']) { const pc = getComputedStyle(n, ps); if (pc.content !== 'none' && pc.position === 'absolute' && (pc.backgroundImage !== 'none' || (rgb(pc.backgroundColor) || [0, 0, 0, 0])[3] > .04)) return null; }
      const c = rgb(cs.backgroundColor);
      if (c && c[3] >= .95) return c;
      if (c && c[3] > .04) return null;
    }
    return [255, 255, 255, 1];
  }
  const hex = c => '#' + c.slice(0, 3).map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  function fixColour(fg, bg, need) {
    const darken = lum(bg) > .4; let c = fg.slice(0, 3);
    for (let i = 0; i < 40 && ratio(c.concat(1), bg) < need; i++) c = c.map(v => darken ? v * .92 : v + (255 - v) * .1);
    return hex(c);
  }

  function add(out, kind, el, extra) {
    const r = el.getBoundingClientRect();
    const sl = sel(el);
    out.push(Object.assign({ kind, sel: sl, gsel: sl.replace(/:nth-of-type\(\d+\)/g, ''), text: txt(el), where: where(el), x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) }, extra || {}));
  }

  // The hero: the first big block at the top of the main content.
  function hero() {
    const root = document.querySelector('main') || document.body;
    const cands = [...root.querySelectorAll('section,header,[class*="hero" i],[class*="banner" i],main > div,body > div > div')].filter(s => {
      if (skip(s)) return false; const r = s.getBoundingClientRect();
      return r.height > 160 && r.width > W() * .5 && r.top + scrollY < H() * .9 && !s.closest('nav');
    });
    // prefer the one that holds the h1
    const h1 = document.querySelector('h1');
    const withH1 = cands.filter(s => h1 && s.contains(h1));
    return (withH1.length ? withH1[withH1.length - 1] : cands[0]) || null;
  }
  function heroParagraph(h) {
    if (!h) return null;
    return [...h.querySelectorAll('p')].find(p => !skip(p) && shown(p, css(p)) && clean(p.innerText).length > 40) || null;
  }

  function statics(device) {
    const out = [], vw = W();
    const sw = document.documentElement.scrollWidth;
    let heroEl = null, heroP = null;
    safe('hero', () => { heroEl = hero(); heroP = heroParagraph(heroEl); });

    // 1. page wider than the screen: blame the widest leaf element
    if (sw > vw + 1) safe('overflow', () => {
      let worst = null, wr = vw;
      document.querySelectorAll('body *').forEach(e => { if (skip(e) || inScroller(e)) return; const r = e.getBoundingClientRect(); if (r.right > wr + 1 && r.width < sw + 50 && !e.querySelector('*:not(br):not(span):not(b):not(i):not(em):not(strong)')) { wr = r.right; worst = e; } });
      add(out, 'page-overflow', worst || document.body, { detail: `The page is ${sw}px wide on a ${vw}px screen, so it scrolls sideways.`, css: 'max-width:100% !important; overflow-wrap:anywhere !important;' });
    });

    each(document.querySelectorAll(TEXT), 'text', el => {
      if (skip(el)) return;
      const cs = css(el); if (!shown(el, cs)) return;
      const r = el.getBoundingClientRect();
      const outside = r.right > vw + 2 || r.left < -2;
      // 2. text past the screen edge (sideways scrollers and marquees are intended)
      if (outside && (inScroller(el) || loopingAncestor(el))) { /* intended */ }
      else if (outside) add(out, 'off-screen', el, { detail: `Runs ${Math.round(Math.max(r.right - vw, -r.left))}px past the edge of the screen.`, css: 'max-width:100% !important; overflow-wrap:anywhere !important; white-space:normal !important;' });
      // 3. clipped by its own box (an ellipsis on purpose is fine)
      else if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 3 && /hidden|clip/.test(cs.overflowX) && cs.textOverflow !== 'ellipsis' && ownText(el)) add(out, 'clipped', el, { detail: 'Part of the text is cut off by its box.', css: 'overflow:visible !important; white-space:normal !important; height:auto !important;' });
      // 4. text hugging the screen edge on phone / iPad
      else if (device !== 'desktop' && ownText(el) && r.width > 40 && (r.left < 12 || r.right > vw - 12)) add(out, 'edge', el, { detail: `Text sits ${Math.round(Math.min(r.left, vw - r.right))}px from the screen edge; 16px or more reads better.`, css: 'padding-inline:16px !important; box-sizing:border-box !important;' });
      // 5. tiny text
      const fs = parseFloat(cs.fontSize);
      if (ownText(el) && fs < 11 && !el.closest('sup,sub')) add(out, 'tiny-text', el, { detail: `Text is ${fs}px; 12px is the smallest that stays readable.`, css: 'font-size:12px !important;' });
      // 6. contrast on solid backgrounds
      if (ownText(el) && parseFloat(cs.opacity) > .9) {
        const bg = solidBg(el), fg = rgb(cs.color);
        if (bg && fg) {
          const big = fs >= 24 || fs >= 18.66 && +cs.fontWeight >= 700, need = big ? 3 : 4.5, c = ratio(mix(fg, bg), bg);
          if (c < need - .05) add(out, 'contrast', el, { detail: `Contrast ${c.toFixed(1)}:1 is below the ${need}:1 needed for ${big ? 'large' : 'body'} text.`, ratio: +c.toFixed(2), css: `color:${fixColour(mix(fg, bg), bg, need + .2)} !important;` });
        }
      }
    }, 8000);

    // 7. small tap targets on touch screens (links inside running text are exempt, as in WCAG 2.5.8)
    if (device !== 'desktop') each(document.querySelectorAll(TAPPABLE), 'tap targets', el => {
      if (skip(el)) return; const cs = css(el); if (!shown(el, cs)) return;
      if (el.matches('a') && el.closest('p,li,td,dd,blockquote') && cs.display === 'inline' && clean(el.closest('p,li,td,dd,blockquote').innerText).length > clean(el.innerText).length + 20) return;
      const r = el.getBoundingClientRect();
      if (r.height < 36 || r.width < 24) add(out, 'tap-target', el, { detail: `Only ${Math.round(r.width)}×${Math.round(r.height)}px; fingers need about 44×44px.`, css: 'min-height:44px !important; min-width:44px !important; display:inline-flex !important; align-items:center !important; justify-content:center !important;' });
    }, 3000);

    // 8. hero paragraph longer than 2 lines on desktop
    if (vw >= 1200 && heroP) safe('hero', () => {
      const cs = css(heroP);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5, lines = Math.round(heroP.getBoundingClientRect().height / lh);
      if (lines > 2) add(out, 'hero-lines', heroP, { detail: `The hero paragraph runs to ${lines} lines; 2 at most reads at a glance.`, css: `max-width:none !important; font-size:${(parseFloat(cs.fontSize) * .92).toFixed(1)}px !important;` });
    });

    // 9. long reading lines on desktop
    if (vw >= 1200) each(document.querySelectorAll('p'), 'line length', p => {
      if (p === heroP || skip(p)) return; const cs = css(p); if (!shown(p, cs)) return;
      const chars = p.getBoundingClientRect().width / (parseFloat(cs.fontSize) * .5);
      if (chars > 95 && p.innerText.length > 160) add(out, 'long-lines', p, { detail: `About ${Math.round(chars)} characters a line; 60 to 80 is easier to read.`, css: 'max-width:72ch !important;' });
    }, 3000);

    // 10. a lone word on the last line of a heading
    each(document.querySelectorAll('h1,h2,h3'), 'headings', h => {
      if (skip(h)) return; const cs = css(h); if (!shown(h, cs) || cs.textWrap === 'balance' || cs.textWrapStyle === 'balance' || cs.textWrap === 'pretty') return;
      const words = h.innerText.trim().split(/\s+/); if (words.length < 4) return;
      const rg = document.createRange(); rg.selectNodeContents(h); const rects = [...rg.getClientRects()].filter(r => r.width > 2);
      if (!rects.length) return; const lines = [...new Set(rects.map(r => Math.round(r.top)))];
      if (lines.length < 2) return; const last = rects.filter(r => Math.round(r.top) === lines[lines.length - 1]);
      const w = last.reduce((a, r) => a + r.width, 0);
      if (w < h.getBoundingClientRect().width * .18 && !/\s/.test(h.innerText.trim().split('\n').pop().trim())) add(out, 'lone-word', h, { detail: 'The last line of this heading is a single word.', css: 'text-wrap:balance !important;' });
    }, 1000);

    // 11. images: broken, stretched, missing alt
    each(document.querySelectorAll('img'), 'images', im => {
      if (skip(im)) return; const cs = css(im);
      if (im.complete && im.naturalWidth === 0 && im.getAttribute('src') && cs.display !== 'none') return add(out, 'broken-image', im, { detail: 'The image file did not load.', fix: 'attr', attr: 'src', value: im.getAttribute('src') });
      if (!shown(im, cs)) return;
      const r = im.getBoundingClientRect();
      if (im.naturalWidth && im.naturalHeight && cs.objectFit === 'fill') { const a = im.naturalWidth / im.naturalHeight, b = r.width / r.height; if (Math.abs(a - b) / a > .06) add(out, 'stretched', im, { detail: 'The image is squashed or stretched out of its shape.', css: 'object-fit:cover !important;' }); }
      if (!im.hasAttribute('alt') && !/^(presentation|none)$/.test(im.getAttribute('role') || '')) add(out, 'no-alt', im, { detail: 'No alt text, so screen readers skip or misread it.', fix: 'attr', attr: 'alt', value: '' });
    }, 2000);

    // 12. boxes that are empty on screen (content missing)
    each(document.querySelectorAll('main div,main section,main article,main li,body > div div,section,article'), 'empty boxes', b => {
      if (skip(b)) return; const cs = css(b); if (!shown(b, cs) || !boxy(cs) || cs.backgroundImage !== 'none') return;
      const r = b.getBoundingClientRect();
      if (r.height > 60 && r.width > 120 && !clean(b.innerText) && !b.querySelector('img,svg,canvas,video,iframe,input,textarea,select,picture,object,embed') && getComputedStyle(b, '::before').content === 'none') add(out, 'empty-box', b, { detail: 'A box with nothing visible inside it.' });
    }, 5000);

    safe('icons', () => icons(out));
    return dedupe(out);
  }

  function dedupe(out) {
    const seen = new Set();
    return out.filter(i => { const k = i.kind + '|' + i.sel; if (seen.has(k)) return false; seen.add(k); return true; });
  }

  // ---- small icons: centred in their badge, artwork centred, level with their text, consistent in a set ----
  const boxy = cs => (rgb(cs.backgroundColor) || [0, 0, 0, 0])[3] > .04 || cs.backgroundImage !== 'none' || parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderTopLeftRadius) > 0 && (rgb(cs.backgroundColor) || [0, 0, 0, 0])[3] > .04 || cs.boxShadow !== 'none';
  function icons(out) {
    const list = [...document.querySelectorAll('svg,img,i,[class*="icon" i],[class*="ico-" i]')].filter(el => {
      if (el.tagName.toLowerCase() === 'svg' && el.parentElement && el.parentElement.closest('svg')) return false;
      if (el.closest('[aria-hidden="true"]:not(svg)') || hiddenAncestor(el)) return false;
      const cs = css(el); if (!shown(el, cs) || parseFloat(cs.opacity) < .3) return false;
      const r = el.getBoundingClientRect(); return r.width >= 8 && r.height >= 8 && r.width <= 48 && r.height <= 48 && !(el.innerText || '').trim();
    });
    const seen = new Set();
    list.forEach(ic => {
      if (looping(ic)) return;
      const r = ic.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      // a) centred inside a small badge / round button
      let box = null;
      for (let n = ic.parentElement, k = 0; n && k < 3; n = n.parentElement, k++) {
        const b = n.getBoundingClientRect(); if (b.width > 96 || b.height > 96) break;
        if (boxy(css(n)) && !(n.innerText || '').trim() && b.width >= r.width + 6) { const many = [...n.querySelectorAll('svg,img,i')].filter(x => !(x.tagName.toLowerCase() === 'svg' && x.parentElement.closest('svg')) && x.getBoundingClientRect().width > 2).length > 1; if (!many) box = n; break; }
      }
      if (box && !looping(box)) {
        const b = box.getBoundingClientRect(), bs = css(box);
        const ix = b.left + parseFloat(bs.borderLeftWidth), iw = b.width - parseFloat(bs.borderLeftWidth) - parseFloat(bs.borderRightWidth);
        const iy = b.top + parseFloat(bs.borderTopWidth), ih = b.height - parseFloat(bs.borderTopWidth) - parseFloat(bs.borderBottomWidth);
        const dx = cx - (ix + iw / 2), dy = cy - (iy + ih / 2);
        if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) { seen.add(ic); add(out, 'icon-off-centre', box, { detail: `The icon sits ${Math.abs(dx).toFixed(1)}px ${dx > 0 ? 'right' : 'left'} and ${Math.abs(dy).toFixed(1)}px ${dy > 0 ? 'low' : 'high'} of the badge's centre.`, css: 'display:grid !important; place-items:center !important;', iconSel: sel(ic) }); }
      }
      // b) the drawing inside an inline SVG is off its own centre
      if (ic.tagName.toLowerCase() === 'svg' && !seen.has(ic)) {
        const shapes = [...ic.querySelectorAll('path,circle,rect,line,polyline,polygon,ellipse,text,use')].map(e => e.getBoundingClientRect()).filter(q => q.width + q.height > 1);
        if (shapes.length) {
          const L = Math.min(...shapes.map(q => q.left)), R = Math.max(...shapes.map(q => q.right)), T = Math.min(...shapes.map(q => q.top)), B = Math.max(...shapes.map(q => q.bottom));
          const px = (L + R) / 2 - cx, py = (T + B) / 2 - cy;
          if (R - L < r.width * 1.05 && B - T < r.height * 1.05 && (Math.abs(px) > Math.max(1.5, r.width * .09) || Math.abs(py) > Math.max(1.5, r.height * .09))) { seen.add(ic); add(out, 'icon-art-off-centre', ic, { detail: `The drawing inside this icon is shifted ${px.toFixed(1)}px across and ${py.toFixed(1)}px down from the icon's centre.`, css: `translate:${(-px).toFixed(1)}px ${(-py).toFixed(1)}px !important;` }); }
        }
      }
      // c) level with the text next to it
      const p = ic.parentElement;
      if (!box && p && !seen.has(ic)) {
        const ps = css(p), row = /flex/.test(ps.display) ? !/column/.test(ps.flexDirection) : true;
        const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, { acceptNode: t => t.textContent.trim() && !ic.contains(t) ? 1 : 2 });
        const t = walker.nextNode();
        if (row && t) {
          const rg = document.createRange(); rg.selectNodeContents(t); const lr = [...rg.getClientRects()].filter(x => x.width > 1)[0];
          const tcs = css(t.parentElement);
          if (lr && Math.abs(lr.top - r.top) < 40 && (lr.left > r.right - 2 || lr.right < r.left + 2) && Math.abs(lr.left - r.right) < 40) {
            const lh = parseFloat(tcs.lineHeight) || parseFloat(tcs.fontSize) * 1.4, mid = lr.top + lr.height / 2, dy = cy - mid;
            if (Math.abs(dy) > Math.max(2, lh * .14)) { seen.add(ic); add(out, 'icon-text-misaligned', ic, { detail: `The icon sits ${Math.abs(dy).toFixed(1)}px ${dy > 0 ? 'below' : 'above'} the middle of the text beside it.`, css: `position:relative !important; top:${(-dy).toFixed(1)}px !important;` }); }
          }
        }
      }
    });
    // d) icons in one set (same structure in a list or grid) with different sizes or out of line
    const groups = {};
    list.forEach(ic => { if (seen.has(ic)) return; const k = sel(ic).replace(/:nth-of-type\(\d+\)/g, ''); (groups[k] = groups[k] || []).push(ic); });
    Object.values(groups).forEach(g => {
      if (g.length < 3) return;
      const rs = g.map(e => e.getBoundingClientRect()), mode = a => { const c = {}; a.forEach(v => c[v] = (c[v] || 0) + 1); return +Object.entries(c).sort((x, y) => y[1] - x[1])[0][0]; };
      const mw = mode(rs.map(r => Math.round(r.width))), mh = mode(rs.map(r => Math.round(r.height)));
      const cons = g.map(e => e.parentElement.closest('li,[class*="card" i],[class*="item" i],[class*="feat" i],[class*="step" i],[class*="row" i]') || e.parentElement);
      const ownBox = new Set(cons).size === g.length;
      const offs = g.map((e, i) => Math.round(rs[i].left - cons[i].getBoundingClientRect().left));
      const mo = mode(offs);
      g.forEach((e, i) => {
        const r = rs[i];
        if (Math.abs(r.width - mw) > 2 || Math.abs(r.height - mh) > 2) add(out, 'icon-size-mismatch', e, { detail: `This icon is ${Math.round(r.width)}×${Math.round(r.height)}px; the others in its set are ${mw}×${mh}px.`, css: `flex-shrink:0 !important; width:${mw}px !important; height:${mh}px !important;` });
        else if (ownBox && Math.abs(offs[i] - mo) > 2 && Math.abs(offs[i] - mo) < 60) add(out, 'icon-out-of-line', e, { detail: `Sits ${Math.abs(offs[i] - mo)}px ${offs[i] > mo ? 'further right' : 'further left'} than the matching icons in its set.`, css: `position:relative !important; left:${mo - offs[i]}px !important;` });
      });
    });
  }

  // Sticky or fixed elements overlap content on purpose while you scroll.
  const pinned = el => { for (let n = el; n && n !== document.body; n = n.parentElement) { const p = getComputedStyle(n).position; if (p === 'fixed' || p === 'sticky') return true; } return false; };

  function screen(device) {
    const out = [], vh = H();
    let heroEl = null;
    safe('hero', () => { heroEl = hero(); });
    const els = [...document.querySelectorAll('h1,h2,h3,h4,p,li,button,label,blockquote,figcaption')].filter(e => {
      if (e.closest(SKIP) || e.closest('header,nav,[role="banner"],[role="navigation"]') || pinned(e)) return false;
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      return r.width > 4 && r.height > 4 && cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity) > .2 && r.bottom > 0 && r.top < vh && !hiddenAncestor(e);
    }).slice(0, 400);
    for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
      const a = els[i], b = els[j]; if (a.contains(b) || b.contains(a)) continue;
      const r = a.getBoundingClientRect(), s = b.getBoundingClientRect();
      const ix = Math.min(r.right, s.right) - Math.max(r.left, s.left), iy = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top);
      if (ix > 6 && iy > 6) add(out, 'overlap', b, { detail: `Overlaps “${txt(a).slice(0, 40)}”.`, css: 'position:relative !important; z-index:1 !important; margin-top:' + Math.ceil(iy + 8) + 'px !important;' });
    }
    document.querySelectorAll('main h2, main p, main li, section h2, section p, section li, article p').forEach(e => {
      if (e.closest(SKIP) || (heroEl && heroEl.contains(e)) || pinned(e)) return;
      const r = e.getBoundingClientRect(); if (r.top < vh * .35 || r.bottom > vh * .8 || !r.width) return;
      let op = 1; for (let n = e; n && n !== document.body; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden') return; op *= parseFloat(cs.opacity); }
      if (op < .5 && op > 0.02) add(out, 'faded', e, { detail: `Still only ${Math.round(op * 100)}% visible while it is in the middle of the screen.`, css: 'opacity:1 !important; animation:none !important; transform:none !important;' });
    });
    return dedupe(out);
  }

  function links() {
    return [...document.querySelectorAll('a[href]')].map(a => {
      const href = a.getAttribute('href') || '';
      if (/^(mailto:|tel:|javascript:|#|data:|sms:)/i.test(href.trim())) return null;
      let abs; try { abs = new URL(href, location.href).href; } catch (e) { return null; }
      const r = a.getBoundingClientRect();
      return { href, abs, sel: sel(a), text: txt(a), where: where(a), x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height), visible: !skip(a) && r.width > 0 };
    }).filter(Boolean);
  }

  function outline() {
    const vis = e => !skip(e) && shown(e, css(e));
    const headings = [...document.querySelectorAll('h1,h2,h3,h4')].filter(vis).slice(0, 60).map(h => ({ level: +h.tagName[1], text: clean(h.innerText).slice(0, 120) }));
    const navigation = [...document.querySelectorAll('nav,[role="navigation"]')].slice(0, 6).map(n => ({
      label: n.getAttribute('aria-label') || '', items: [...n.querySelectorAll('a[href]')].slice(0, 30).map(a => clean(a.innerText || a.getAttribute('aria-label') || '').slice(0, 40)).filter(Boolean)
    }));
    const ctas = [...document.querySelectorAll('a[href],button,[role="button"],input[type="submit"]')].filter(e => {
      if (!vis(e) || e.closest('nav,footer')) return false; const cs = css(e), r = e.getBoundingClientRect();
      const filled = (rgb(cs.backgroundColor) || [0, 0, 0, 0])[3] > .3 || parseFloat(cs.borderTopWidth) > 0;
      return filled && r.height >= 28 && r.width >= 60 && clean(e.innerText || e.value || '').length > 1;
    }).slice(0, 25).map(e => ({ text: clean(e.innerText || e.value).slice(0, 60), where: where(e), y: Math.round(e.getBoundingClientRect().top + scrollY) }));
    const forms = [...document.querySelectorAll('form')].filter(vis).slice(0, 8).map(f => ({
      where: where(f),
      fields: [...f.querySelectorAll('input:not([type="hidden"]),select,textarea')].slice(0, 20).map(i => {
        const lab = (i.id && document.querySelector('label[for="' + CSS.escape(i.id) + '"]')) || i.closest('label');
        return { type: i.type || i.tagName.toLowerCase(), label: clean(lab ? lab.innerText : (i.getAttribute('aria-label') || '')).slice(0, 60), placeholder: i.getAttribute('placeholder') || '', required: i.required };
      }),
      submit: clean(((f.querySelector('[type="submit"],button') || {}).innerText) || '').slice(0, 40)
    }));
    return { title: document.title, lang: document.documentElement.lang || '', url: location.href, height: document.documentElement.scrollHeight, headings, navigation, ctas, forms };
  }

  // ---------- focused scans: page text for the AI, and finding quoted text on the page ----------
  function pageText(max) {
    let t = '';
    try { t = clean((document.body && document.body.innerText) || ''); } catch (e) { }
    return t.slice(0, max || 12000);
  }
  // items: [{ quote }]. Returns, for each, the box of the quoted words (exact, from a text range) and the
  // smallest visible element holding them, or null when the text isn't on the page.
  function locate(items) {
    const visibleNode = el => el && !el.closest(SKIP) && !hiddenAncestor(el) && (() => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; })();
    const nodes = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n && nodes.length < 20000; n = walker.nextNode()) if (n.nodeValue && n.nodeValue.trim()) nodes.push(n);
    return (items || []).slice(0, 40).map(it => {
      let out = null;
      safe('locate', () => {
        const q = clean(it.quote || '');
        if (q.length < 2) return;
        for (const ci of [false, true]) {
          for (const n of nodes) {
            const v = n.nodeValue.replace(/\s+/g, ' ');
            const at = ci ? v.toLowerCase().indexOf(q.toLowerCase()) : v.indexOf(q);
            if (at < 0 || !visibleNode(n.parentElement)) continue;
            // map the position back to the original text (whitespace was collapsed)
            const raw = n.nodeValue; let i = 0, j = 0;
            while (j < at && i < raw.length) { if (/\s/.test(raw[i])) { while (i < raw.length && /\s/.test(raw[i])) i++; j++; } else { i++; j++; } }
            const range = document.createRange();
            range.setStart(n, Math.min(i, raw.length)); range.setEnd(n, Math.min(raw.length, i + q.length));
            const r = range.getBoundingClientRect();
            const el = n.parentElement, sl = sel(el);
            out = { sel: sl, gsel: sl.replace(/:nth-of-type\(\d+\)/g, ''), text: txt(el), where: where(el), x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.max(4, Math.round(r.width)), h: Math.max(4, Math.round(r.height)) };
            return;
          }
        }
        // the quote spans several inline elements: the smallest text block that holds it
        let best = null;
        for (const el of document.querySelectorAll(TEXT)) {
          if (!visibleNode(el)) continue;
          const v = clean(el.innerText || '');
          if (v.toLowerCase().includes(q.toLowerCase()) && (!best || v.length < clean(best.innerText).length)) best = el;
        }
        if (best) { const r = best.getBoundingClientRect(), sl = sel(best); out = { sel: sl, gsel: sl.replace(/:nth-of-type\(\d+\)/g, ''), text: txt(best), where: where(best), x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) }; }
      });
      return out;
    });
  }

  const screenSafe = device => { let r = []; safe('on-screen checks', () => { r = screen(device); }); return r; };
  window.DSScan = { statics, screen: screenSafe, links, outline, text: pageText, locate, errors: () => errors.slice(), version: 4 };
})();
