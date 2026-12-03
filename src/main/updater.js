// App updates from GitHub Releases (the public SiteScanner repository).
// check():    asks GitHub for the latest release and compares it with this version.
// download(): saves the right installer for this computer to the Downloads folder, with progress.
// install():  replaces the app and restarts it.
//   Mac: the release's .zip holds the app. It is unpacked with ditto (keeps the signature), and a small
//        script swaps it into place once SiteScanner has quit, then opens the new version.
//   Windows: the installer runs silently into the same folder and starts the new version.
const electron = () => require('electron'); // loaded when used, so the version helpers can be tested without Electron
// Electron's own fs treats .asar files as folders, which breaks deleting or moving a downloaded app
// (its Contents/Resources/app.asar). original-fs is plain Node fs; outside Electron (tests) fall back to fs.
const fs = (() => { try { return require('original-fs'); } catch (e) { return require('fs'); } })();
const path = require('path');
const { EventEmitter } = require('events');
const pkg = require('../../package.json');

const events = new EventEmitter();
let latest = null;      // last result of check()
let downloaded = null;  // path of a finished download

function repo() {
  const url = (pkg.repository && (pkg.repository.url || pkg.repository)) || '';
  const m = String(url).match(/github\.com[/:]([^/]+)\/([^/.#]+)/i);
  if (!m) throw new Error('No GitHub repository is set in package.json, so updates are off.');
  return { owner: m[1], name: m[2] };
}

// "1.10.0" > "1.9.2"; ignores a leading v and pre-release tags.
function newer(a, b) {
  const p = v => String(v).replace(/^v/, '').split('-')[0].split('.').map(n => parseInt(n, 10) || 0);
  const x = p(a), y = p(b);
  for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
  return false;
}

// The installer that fits this computer, by the names electron-builder gives them (see artifactName in package.json).
function pickAsset(assets, platform = process.platform, arch = process.arch) {
  const list = assets || [];
  if (platform === 'darwin') {
    // the .zip can be swapped in place; a .dmg (older releases) needs dragging by hand
    return list.find(a => a.name.endsWith(`-${arch}.zip`)) || list.find(a => a.name.endsWith(`-${arch}.dmg`)) || list.find(a => a.name.endsWith('.dmg')) || null;
  }
  if (platform === 'win32') {
    return list.find(a => /\.exe$/i.test(a.name) && !/blockmap/i.test(a.name)) || null;
  }
  return list.find(a => /\.AppImage$/i.test(a.name)) || null;
}

async function check() {
  const { app, net } = electron();
  const { owner, name } = repo();
  const res = await net.fetch(`https://api.github.com/repos/${owner}/${name}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'SiteScanner/' + app.getVersion() }
  });
  if (res.status === 404) throw new Error('No releases found. The repository may be private or have no published release yet.');
  if (!res.ok) throw new Error(`GitHub answered with HTTP ${res.status}.`);
  const r = await res.json();
  const asset = pickAsset(r.assets);
  latest = {
    current: app.getVersion(),
    version: String(r.tag_name || '').replace(/^v/, ''),
    available: newer(r.tag_name, app.getVersion()),
    name: r.name || r.tag_name,
    notes: String(r.body || '').slice(0, 4000),
    url: r.html_url,
    publishedAt: r.published_at,
    asset: asset ? { name: asset.name, size: asset.size, url: asset.browser_download_url } : null,
    checkedAt: new Date().toISOString()
  };
  downloaded = null;
  return latest;
}

async function download() {
  const { app, net } = electron();
  if (!latest || !latest.available) throw new Error('There is no update to download. Check for updates first.');
  if (!latest.asset) throw new Error('This release has no installer for your computer. Open the release page instead.');
  const dest = path.join(latest.asset.name.endsWith('.zip') ? app.getPath('temp') : app.getPath('downloads'), latest.asset.name);
  const tmp = dest + '.part';
  const res = await net.fetch(latest.asset.url, { redirect: 'follow' });
  if (!res.ok || !res.body) throw new Error(`The download failed (HTTP ${res.status}).`);
  const total = Number(res.headers.get('content-length')) || latest.asset.size || 0;
  const out = fs.createWriteStream(tmp);
  let got = 0, lastSent = 0;
  const reader = res.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.length;
      if (!out.write(Buffer.from(value))) await new Promise(r => out.once('drain', r));
      const now = Date.now();
      if (now - lastSent > 200) { lastSent = now; events.emit('progress', { got, total, pct: total ? Math.round(got / total * 100) : null }); }
    }
  } catch (e) {
    out.destroy(); fs.rmSync(tmp, { force: true });
    throw e;
  }
  await new Promise((resolve, reject) => out.end(err => (err ? reject(err) : resolve())));
  if (total && got !== total) { fs.rmSync(tmp, { force: true }); throw new Error('The download was incomplete. Try again.'); }
  fs.renameSync(tmp, dest);
  downloaded = dest;
  events.emit('progress', { got, total, pct: 100, done: true, file: dest });
  return dest;
}

// Where this copy of SiteScanner lives (Mac): /Applications/SiteScanner.app
function currentBundle() {
  return path.resolve(process.execPath, '..', '..', '..');
}

// Can the running app be replaced in place? Not when it runs from the .dmg, from a read-only place,
// or from macOS "App Translocation" (a quarantined app opened straight from Downloads).
function canSwapInPlace() {
  if (process.platform !== 'darwin') return { ok: true };
  const bundle = currentBundle();
  if (!bundle.endsWith('.app')) return { ok: false, why: 'SiteScanner is not running from an app bundle.' };
  if (bundle.includes('/AppTranslocation/') || bundle.startsWith('/Volumes/')) return { ok: false, why: 'SiteScanner is running from the disk image or Downloads. Move it to Applications first.' };
  try { fs.accessSync(path.dirname(bundle), fs.constants.W_OK); fs.accessSync(bundle, fs.constants.W_OK); }
  catch (e) { return { ok: false, why: `SiteScanner can't write to ${path.dirname(bundle)}.` }; }
  return { ok: true, bundle };
}

// The swap script (Mac). Waits for the app to quit, moves the old copy aside, copies the new one in,
// puts the old one back if anything fails, then opens the app.
const SWAP_SCRIPT = `#!/bin/bash
PID="$1"; NEW="$2"; DEST="$3"; LOG="$4"
exec >>"$LOG" 2>&1
echo "$(date) updating $DEST from $NEW"
for i in $(seq 1 150); do kill -0 "$PID" 2>/dev/null || break; sleep 0.2; done
rm -rf "$DEST.updating-old"
if mv "$DEST" "$DEST.updating-old" && /usr/bin/ditto "$NEW" "$DEST"; then
  rm -rf "$DEST.updating-old"
  /usr/bin/xattr -dr com.apple.quarantine "$DEST" 2>/dev/null
  echo "$(date) done"
else
  echo "$(date) failed, restoring the old version"
  rm -rf "$DEST"; mv "$DEST.updating-old" "$DEST"
fi
[ "$5" = "noopen" ] || /usr/bin/open "$DEST"
`;

function clearOldUpdates(temp) {
  let left = 0;
  for (const n of fs.readdirSync(temp)) if (/^sitescanner-update/.test(n)) {
    try { fs.rmSync(path.join(temp, n), { recursive: true, force: true }); } catch (e) { left++; }
  }
  return left;
}

async function install() {
  const { app, shell } = electron();
  const { spawn, execFile } = require('child_process');
  if (!downloaded || !fs.existsSync(downloaded)) throw new Error('Download the update first.');

  if (process.platform === 'win32') {
    // Silent install into the same folder as before, then start the new version.
    spawn(downloaded, ['/S', '--updated', '--force-run'], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => app.quit(), 500);
    return { action: 'restart' };
  }

  if (process.platform === 'darwin' && downloaded.endsWith('.zip')) {
    const where = canSwapInPlace();
    // a fresh folder each time; leftovers from earlier updates are cleared but can't block this one
    const temp = app.getPath('temp');
    clearOldUpdates(temp);
    const work = path.join(temp, `sitescanner-update-${Date.now()}`);
    fs.mkdirSync(work, { recursive: true });
    await new Promise((resolve, reject) => execFile('/usr/bin/ditto', ['-x', '-k', downloaded, work], e => (e ? reject(new Error('Could not unpack the update: ' + e.message)) : resolve())));
    const newApp = fs.readdirSync(work).find(n => n.endsWith('.app'));
    if (!newApp) throw new Error('The update file has no app inside.');
    const src = path.join(work, newApp);
    if (!where.ok) {
      // can't swap in place: show the new app so it can be dragged to Applications
      shell.showItemInFolder(src);
      return { action: 'manual', why: where.why, file: src };
    }
    const script = path.join(work, 'swap.sh');
    fs.writeFileSync(script, SWAP_SCRIPT, { mode: 0o755 });
    const log = path.join(app.getPath('logs'), 'update.log');
    fs.mkdirSync(path.dirname(log), { recursive: true });
    spawn('/bin/bash', [script, String(process.pid), src, where.bundle, log], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => app.quit(), 300);
    return { action: 'restart' };
  }

  // older releases on Mac (.dmg only), and Linux
  if (process.platform === 'darwin') { await shell.openPath(downloaded); return { action: 'dmg', file: downloaded }; }
  shell.showItemInFolder(downloaded);
  return { action: 'folder', file: downloaded };
}

module.exports = { check, download, install, events, newer, pickAsset, repo, canSwapInPlace, clearOldUpdates, SWAP_SCRIPT, state: () => ({ latest, downloaded }) };
