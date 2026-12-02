// npm run dist: builds the installers this computer can make.
//   macOS   -> Mac .dmg (Apple Silicon and Intel) and the Windows installer
//   Windows -> Windows installer (a Mac .dmg can only be built on a Mac)
//   Linux   -> Windows installer and an AppImage
// To get both from any machine, push to GitHub: .github/workflows/build.yml builds them on GitHub's Mac and Windows runners.
const { spawnSync } = require('child_process');
const targets = { darwin: ['--mac', '--win'], win32: ['--win'], linux: ['--win', '--linux'] }[process.platform] || ['--win'];
console.log(`Building for: ${targets.join(' ')}`);
if (process.platform === 'win32') console.log('Note: the Mac .dmg can only be built on a Mac (or by the GitHub workflow).');
const r = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['electron-builder', ...targets, '--publish', 'never'], { stdio: 'inherit', shell: process.platform === 'win32' });
process.exit(r.status || 0);
