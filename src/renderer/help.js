/* Argus: the welcome screen, step-by-step tutorials and "What's new" after an update.
   Loaded after app.js and uses its helpers (S, $, esc, svg, glassMark, featureLogo, go, saveSettings, actions). */
'use strict';

// ---------------- what's new, per version ----------------
const WHATS_NEW = {
  '1.6.0': [
    ['argus', 'A welcome screen', 'Click the Argus logo at the top of the sidebar any time to see what each feature does.'],
    ['book', 'Your brand guidelines', 'Upload your brand guide or design rules as a PDF or text file in Knowledge sources. Switch on Brand guidelines, and AI checks compare your designs with it.'],
    ['help', 'Tutorials in 5 steps', 'Every feature has a short tour that points at the buttons. Find them under How it works, or in Settings → Tutorials.'],
    ['home', 'Scans first on Home', 'Scan a website and Check design files are now at the top, with Ask Argus right below.'],
    ['eye', 'A softer dark mode', 'Dark mode now has the same gentle wash as light mode, in a blue-grey tone.']
  ]
};

// ---------------- tutorials: 5 steps each ----------------
const nav = k => () => $(`.nav[data-go="${k}"]`);
const TOURS = {
  start: { name: 'Getting around', mark: 'argus', steps: [
    { screen: 'home', sel: () => $('.choose'), title: 'Start here', text: 'Scan a website, or drop images and PDFs to check them. Both are right on Home.' },
    { screen: 'home', sel: () => $('#ask'), title: 'Or just ask', text: 'Tell Argus what to look for in your own words, like “only check the spelling”.' },
    { sel: nav('scan'), title: 'Your results', text: 'After a scan, every mistake is marked on the page here. Click one to see what is wrong and how to fix it.' },
    { sel: nav('knowledge'), title: 'Your rules', text: 'Add your brand guidelines or design rules here, and Argus checks your work against them.' },
    { sel: () => $('.brand'), title: 'Help any time', text: 'Click the Argus logo to see the welcome screen again. Tutorials and tips can be turned on or off in Settings.' }
  ] },
  web: { name: 'Check a website', mark: 'web', steps: [
    { sel: nav('web'), title: 'Websites', text: 'Everything for checking websites lives here.' },
    { screen: 'web', sel: () => $('#urlform'), title: 'Paste a link', text: 'Type or paste any web address, like yourcompany.com, and press Scan site.' },
    { screen: 'web', sel: () => $('#drop'), title: 'Not online yet?', text: 'Drop a .zip of the site or its .html files instead.' },
    { screen: 'web', sel: () => { const b = $('[data-act="toggleDevice"]'); return b && b.parentElement; }, title: 'Pick screen sizes', text: 'Choose desktop, iPad and phone, and how many pages to check.' },
    { sel: nav('scan'), title: 'See and fix', text: 'When the scan is done, each mistake is marked on the page with its fix. All pages shows which page each one is on.' }
  ] },
  files: { name: 'Check images and PDFs', mark: 'files', steps: [
    { sel: nav('files'), title: 'Design files', text: 'Check social posts, posters, banners, slides and documents.' },
    { screen: 'files', sel: () => $('#drop'), title: 'Drop your files', text: 'Drag images or PDFs here, or press Choose files.' },
    { screen: 'files', sel: () => $('[data-act="toggleFileAI"]'), title: 'Typos and more', text: 'With the AI design check on, Argus also finds typos, uneven spacing and things out of line. It is optional.' },
    { screen: 'files', sel: () => $('#ask'), title: 'Check one thing', text: 'Only care about spelling in a document? Ask Argus here and it checks just that.' },
    { sel: nav('scan'), title: 'Your results', text: 'Every page of your file is shown with numbered marks. Click a mark to see what is wrong and how to fix it.' }
  ] },
  argus: { name: 'Ask Argus', mark: 'chat', steps: [
    { sel: nav('argus'), title: 'Ask Argus', text: 'A chat where you say what you want checked, and nothing else.' },
    { screen: 'argus', sel: () => $('.attbtn'), title: 'Attach', text: 'Press + to add a website link, or images and PDFs.' },
    { screen: 'argus', sel: () => $('#askform'), title: 'Say what to look for', text: '“Only typos.” “Are the images sharp?” “Does this follow our brand?” Your own words are fine.' },
    { screen: 'argus', sel: () => $('#ask'), title: 'Check the plan', text: 'Argus answers with what it will check. Not quite right? Write again to change it.' },
    { screen: 'argus', sel: () => $('#ask'), title: 'Start the scan', text: 'Press the scan button under the answer. The results show only what you asked for.' }
  ] },
  brand: { name: 'Use your brand guidelines', mark: 'book', steps: [
    { sel: nav('knowledge'), title: 'Knowledge sources', text: 'The rules Argus checks against. The built-in ones come from research on accessibility and good design.' },
    { screen: 'knowledge', sel: () => $('#kbfile'), title: 'Upload your guidelines', text: 'Add your brand guide or any design rules as a PDF, text or Markdown file.' },
    { screen: 'knowledge', sel: () => $('#kburl'), title: 'Or add a link', text: 'Paste a link to a web page, a PDF or a GitHub repo.' },
    { screen: 'knowledge', sel: () => $('.brandsw') || $('#kblist'), title: 'Mark it as brand guidelines', text: 'Switch on Brand guidelines for your own source. Every AI check then compares your design with it.' },
    { sel: nav('argus'), title: 'Check against it', text: 'Ask Argus “does this follow our brand?”, or run any AI check. Anything off-brand is labelled and points to your guideline.' }
  ] }
};

// ---------------- welcome ----------------
const tick = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
const AI_TAG = '<span class="aitag" title="Uses AI">AI</span>';
function welcomeHTML() {
  const tile = (k, tint, title, line, items, to, tour) => `<article class="wtile" data-tint="${tint}">
      <span class="wmark">${glassMark(k, 64, 'wl' + k)}</span>
      <h3 class="disp">${title}</h3><p>${line}</p>
      <ul>${items.map(i => `<li>${tick}<span>${i}</span></li>`).join('')}</ul>
      <div class="wacts"><button class="btn" data-act="welcomeGo" data-to="${to}">Try it ${svg('arrow', 16)}</button><button class="linkbtn" data-act="tour" data-t="${tour}">Show me how</button></div>
    </article>`;
  const fact = (icon, title, text, btn) => `<article class="wfact"><span class="wicon">${svg(icon, 20)}</span><div><h4>${title}</h4><p>${text}</p>${btn || ''}</div></article>`;
  return `<div class="wscroll"><div class="winner">
    <header class="whead">
      <span class="wbrand">${glassMark('argus', 56, 'wlB')}<span><b class="disp">Argus</b><span class="eyebrow">Design Scanner</span></span></span>
      <button class="icobtn" data-act="welcomeClose" aria-label="Close the welcome screen">${svg('x', 18)}</button>
    </header>
    <section class="whero">
      <h1 class="disp" id="wtitle">Nothing gets past Argus.</h1>
      <p>Check websites, images and documents for design mistakes before anyone else sees them. Against good design principles, or against your own brand guidelines.</p>
      <div class="wwho" aria-label="Made for">${['Big companies', 'Small businesses', 'Agencies', 'Freelancers', 'Students', 'Teachers', 'Marketers', 'Anyone who makes things'].map(x => `<span class="pill">${x}</span>`).join('')}</div>
    </section>
    <section class="wgrid">
      ${tile('web', 'web', 'Websites', 'Paste a link. Argus checks every page on desktop, iPad and phone.', ['Text that is hard to read', 'Buttons too small to tap', 'Things that break on a phone'], 'web', 'web')}
      ${tile('files', 'files', 'Design files', 'Drop images or PDFs: posts, posters, slides and documents.', [`Typos in your documents ${AI_TAG}`, 'Blurry or stretched images', 'Text too close to the edge'], 'files', 'files')}
      ${tile('chat', 'argus', 'Ask Argus', 'Say what to look for, in your own words. It checks only that.', ['“Only check the spelling”', '“Are the images sharp?”', '“Does this follow our brand?”'], 'argus', 'argus')}
    </section>
    <section class="wfacts">
      ${fact('book', 'Your brand, your rules', 'Upload your brand guidelines or any design rules, and Argus compares your work with them.', '<button class="linkbtn" data-act="welcomeGo" data-to="knowledge">Add guidelines</button>')}
      ${fact('review', 'AI only if you want it', 'Most checks run on your computer without AI. Turn AI on with your own key for typos and a deeper review.')}
      ${fact('check', 'Built on research by people', 'Checks follow accessibility standards like WCAG and EN 301 549, and research on easy-to-use design. Every tip names its source.')}
    </section>
    <footer class="wfoot">
      <button class="btn big" data-act="welcomeClose">Get started ${svg('arrow', 18)}</button>
      <button class="ghost" data-act="tour" data-t="start">${svg('help', 18)}Take the 5-step tour</button>
      <span class="lbl">${AI_TAG} uses AI. You can open this again by clicking the Argus logo.</span>
    </footer>
  </div></div>`;
}
function showWelcome() {
  closeTour();
  let el = $('#welcome');
  if (!el) { el = document.createElement('div'); el.id = 'welcome'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'wtitle'); document.body.appendChild(el); }
  el.innerHTML = welcomeHTML();
  document.body.classList.add('welcoming');
  setTimeout(() => { const b = el.querySelector('.wfoot .btn'); if (b) b.focus({ preventScroll: true }); }, 50);
}
function closeWelcome() {
  const el = $('#welcome'); if (el) el.remove();
  document.body.classList.remove('welcoming');
  if (!S.settings.welcomeSeen || S.settings.seenVersion !== S.info.version) saveSettings({ welcomeSeen: true, seenVersion: S.info.version });
}

// ---------------- what's new ----------------
function showWhatsNew(version) {
  const v = version || S.info.version, items = WHATS_NEW[v];
  if (!items) return false;
  const el = document.createElement('div'); el.id = 'whatsnew'; el.className = 'modalbg';
  el.innerHTML = `<div class="card modal" role="dialog" aria-modal="true" aria-labelledby="wntitle">
    <div style="display:flex;align-items:center;gap:14px">${glassMark('argus', 48, 'wn')}<div style="flex:1"><span class="eyebrow">Version ${esc(v)}</span><h2 class="disp" id="wntitle" style="margin:2px 0 0;font-size:26px">What's new in Argus</h2></div><button class="icobtn" data-act="whatsNewClose" aria-label="Close">${svg('x', 18)}</button></div>
    <ul class="wnlist">${items.map(([i, t, d]) => `<li><span class="wicon">${i === 'argus' ? glassMark('argus', 28, 'wni') : svg(i, 20)}</span><span><b>${t}</b><span class="mut">${d}</span></span></li>`).join('')}</ul>
    <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end"><button class="ghost" data-act="whatsNewTour">${svg('help', 18)}Show me around</button><button class="btn" data-act="whatsNewClose">Got it</button></div>
  </div>`;
  document.body.appendChild(el);
  setTimeout(() => { const b = el.querySelector('.btn'); if (b) b.focus({ preventScroll: true }); }, 50);
  return true;
}
function closeWhatsNew() { const el = $('#whatsnew'); if (el) el.remove(); if (S.settings.seenVersion !== S.info.version) saveSettings({ seenVersion: S.info.version }); }

// ---------------- the tour: a spotlight on the real button, with a short note ----------------
const T = { id: null, i: 0 };
function startTour(id) {
  if (!TOURS[id]) return;
  const w = $('#welcome'); if (w) closeWelcome();
  const wn = $('#whatsnew'); if (wn) closeWhatsNew();
  T.id = id; T.i = 0; showStep();
}
function closeTour() { T.id = null; const el = $('#tour'); if (el) el.remove(); }
function showStep() {
  const tour = TOURS[T.id]; if (!tour) return;
  const st = tour.steps[T.i];
  if (st.screen && S.screen !== st.screen) go(st.screen);
  let el = $('#tour');
  if (!el) { el = document.createElement('div'); el.id = 'tour'; document.body.appendChild(el); }
  const target = st.sel ? st.sel() : null;
  if (target && target.scrollIntoView) target.scrollIntoView({ block: 'center', behavior: 'instant' });
  const last = T.i === tour.steps.length - 1;
  el.innerHTML = `<div class="tspot" aria-hidden="true"></div>
    <div class="tbubble card" role="dialog" aria-modal="true" aria-labelledby="ttitle" aria-describedby="ttext">
      <div style="display:flex;align-items:center;gap:10px"><span class="tcount">${T.i + 1} of ${tour.steps.length}</span><span class="lbl" style="flex:1">${esc(tour.name)}</span><button class="icobtn sm" data-act="tourClose" aria-label="Close the tutorial">${svg('x', 16)}</button></div>
      <h3 class="disp" id="ttitle">${esc(st.title)}</h3><p id="ttext">${esc(st.text)}</p>
      <div class="tdots">${tour.steps.map((_, i) => `<i class="${i === T.i ? 'on' : ''}"></i>`).join('')}</div>
      <div style="display:flex;gap:8px;justify-content:flex-end">${T.i ? '<button class="ghost" data-act="tourBack">Back</button>' : ''}<button class="btn" data-act="${last ? 'tourClose' : 'tourNext'}">${last ? 'Done' : 'Next'}</button></div>
    </div>`;
  placeTour(target);
  const b = el.querySelector('.tbubble .btn'); if (b) b.focus({ preventScroll: true });
}
function placeTour(target) {
  const el = $('#tour'); if (!el) return;
  const spot = el.querySelector('.tspot'), bub = el.querySelector('.tbubble');
  const W = window.innerWidth, H = window.innerHeight, bw = Math.min(360, W - 32);
  bub.style.width = bw + 'px';
  if (!target) { spot.style.cssText = 'left:50%;top:50%;width:0;height:0'; bub.style.left = (W - bw) / 2 + 'px'; bub.style.top = Math.max(16, H / 2 - 120) + 'px'; return; }
  const r = target.getBoundingClientRect(), pad = 8;
  const box = { l: Math.max(4, r.left - pad), t: Math.max(4, r.top - pad), w: Math.min(W - 8, r.width + pad * 2), h: Math.min(H - 8, r.height + pad * 2) };
  spot.style.cssText = `left:${box.l}px;top:${box.t}px;width:${box.w}px;height:${box.h}px`;
  const bh = bub.offsetHeight || 220;
  let left, top;
  if (box.l + box.w + 16 + bw < W && box.w < W * 0.45) { left = box.l + box.w + 16; top = Math.min(Math.max(16, box.t), H - bh - 16); }          // to the right (sidebar items)
  else if (box.t + box.h + 16 + bh < H) { top = box.t + box.h + 16; left = Math.min(Math.max(16, box.l), W - bw - 16); }                       // below
  else if (box.t - 16 - bh > 0) { top = box.t - 16 - bh; left = Math.min(Math.max(16, box.l), W - bw - 16); }                                   // above
  else { left = W - bw - 24; top = H - bh - 24; }                                                                                                  // corner
  bub.style.left = left + 'px'; bub.style.top = top + 'px';
}
window.addEventListener('resize', () => { if (T.id) { const st = TOURS[T.id].steps[T.i]; placeTour(st.sel ? st.sel() : null); } });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if ($('#tour')) { closeTour(); e.stopPropagation(); }
  else if ($('#whatsnew')) closeWhatsNew();
  else if ($('#welcome')) closeWelcome();
}, true);

// "How it works" button for screen headers, shown while tips are on
const helpPill = id => S.settings && S.settings.tips !== false && TOURS[id] ? `<button class="pill" data-act="tour" data-t="${id}">${svg('help', 16)}How it works</button>` : '';

// Settings → Tutorials
function settingsHelp() {
  const tips = S.settings.tips !== false;
  return `<section class="card" id="set-help" style="display:flex;flex-direction:column;gap:14px">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><h2 class="h">Tutorials and help</h2><span class="lbl">Stuck on what something does? Replay its tour.</span></div>
    ${switchRow('tips', 'Show tips and tutorials', 'Adds How it works buttons on each screen, and shows What’s new after an update.')}
    <div class="tourgrid">${Object.entries(TOURS).map(([id, t]) => `<button class="inner tourbtn" data-act="tour" data-t="${id}">${t.mark === 'book' ? `<span class="wicon">${svg('book', 20)}</span>` : glassMark(t.mark, 40, 'st' + id)}<span><b>${esc(t.name)}</b><span class="lbl">5 steps</span></span>${svg('right', 16)}</button>`).join('')}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="ghost" data-act="welcome">${glassMark('argus', 22, 'stw')}Show the welcome screen</button>${WHATS_NEW[S.info.version] ? `<button class="ghost" data-act="whatsNew">${svg('refresh', 18)}What’s new in ${esc(S.info.version)}</button>` : ''}</div>
    ${tips ? '' : '<p class="lbl" style="margin:0">Tips are off: the How it works buttons are hidden and updates open quietly. The tours above still work.</p>'}
  </section>`;
}

// On start: the welcome screen the first time, What's new after an update (if tips are on)
function helpOnStart() {
  const s = S.settings;
  if (!s.welcomeSeen) return showWelcome();
  if (s.seenVersion !== S.info.version) {
    if (s.tips !== false && s.seenVersion && showWhatsNew()) return;
    saveSettings({ seenVersion: S.info.version });
  }
}

Object.assign(actions, {
  welcome: () => showWelcome(),
  welcomeClose: () => closeWelcome(),
  welcomeGo: el => { closeWelcome(); go(el.dataset.to); },
  whatsNew: () => showWhatsNew(),
  whatsNewClose: () => closeWhatsNew(),
  whatsNewTour: () => startTour('start'),
  tour: el => startTour(el.dataset.t),
  tourNext: () => { T.i++; showStep(); },
  tourBack: () => { T.i = Math.max(0, T.i - 1); showStep(); },
  tourClose: () => closeTour()
});
