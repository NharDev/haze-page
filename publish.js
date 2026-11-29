// Copies your local page (data/profile.json + the uploads it uses) into site/, then commits and pushes.
// Render redeploys automatically from the push.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = __dirname, DATA = path.join(ROOT, 'data'), SITE = path.join(ROOT, 'site');
const prof = fs.readFileSync(path.join(DATA, 'profile.json'), 'utf8');
fs.rmSync(SITE, { recursive: true, force: true });
fs.mkdirSync(path.join(SITE, 'uploads'), { recursive: true });
fs.writeFileSync(path.join(SITE, 'profile.json'), prof);
let n = 0;
for (const m of new Set(prof.match(/\/uploads\/[\w.-]+/g) || [])) {
  const src = path.join(DATA, 'uploads', path.basename(m));
  if (fs.existsSync(src)) { fs.copyFileSync(src, path.join(SITE, 'uploads', path.basename(m))); n++; }
}
console.log(`profile + ${n} files copied to site/`);
const run = c => execSync(c, { cwd: ROOT, stdio: 'inherit' });
run('git add -A');
try { run('git commit -m "Publish page"'); } catch { console.log('nothing changed'); }
run('git push');
console.log('Pushed. Render will update the live page in about a minute.');
