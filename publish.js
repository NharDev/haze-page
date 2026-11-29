// Copies your local page (data/profile.json + the uploads it uses) into site/, shrinks big media with ffmpeg,
// then commits and pushes. Render redeploys automatically from the push.
const fs = require('fs'), path = require('path'), { execSync, execFileSync } = require('child_process');
const ROOT = __dirname, DATA = path.join(ROOT, 'data'), SITE = path.join(ROOT, 'site'), CACHE = path.join(DATA, '.shrunk');
let prof = fs.readFileSync(path.join(DATA, 'profile.json'), 'utf8');
fs.rmSync(SITE, { recursive: true, force: true });
fs.mkdirSync(path.join(SITE, 'uploads'), { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });

let ffmpeg = null;
try { ffmpeg = execSync('where ffmpeg', { encoding: 'utf8' }).split(/\r?\n/)[0].trim() || null; } catch { }

function shrink(src, name) {
  const ext = path.extname(name).toLowerCase(), base = name.slice(0, -ext.length);
  const plan = ext === '.gif' ? [base + '.webp', ['-c:v', 'libwebp_anim', '-lossless', '0', '-q:v', '70', '-loop', '0', '-an']]
    : ['.mp4', '.mov', '.webm'].includes(ext) ? [base + '.mp4', ['-vf', "scale='min(1280,iw)':-2", '-c:v', 'libx264', '-crf', '28', '-preset', 'slow', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart']]
      : null;
  if (!ffmpeg || !plan || fs.statSync(src).size < 400e3) return name;
  const out = path.join(CACHE, plan[0]);
  if (!fs.existsSync(out)) {
    try { execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', src, ...plan[1], out]); } catch (e) { console.log('ffmpeg failed for', name); return name; }
  }
  return fs.statSync(out).size < fs.statSync(src).size ? plan[0] : name;
}

let n = 0, saved = 0;
for (const m of new Set(prof.match(/\/uploads\/[\w.-]+/g) || [])) {
  const name = path.basename(m), src = path.join(DATA, 'uploads', name);
  if (!fs.existsSync(src)) continue;
  const out = shrink(src, name);
  const from = out === name ? src : path.join(CACHE, out);
  fs.copyFileSync(from, path.join(SITE, 'uploads', out));
  if (out !== name) { prof = prof.split('/uploads/' + name).join('/uploads/' + out); saved += fs.statSync(src).size - fs.statSync(from).size; }
  n++;
}
fs.writeFileSync(path.join(SITE, 'profile.json'), prof);
console.log(`profile + ${n} files copied to site/ (${(saved / 1e6).toFixed(1)} MB saved by compression)`);
const run = c => execSync(c, { cwd: ROOT, stdio: 'inherit' });
run('git add -A');
try { run('git commit -m "Publish page"'); } catch { console.log('nothing changed'); }
run('git push');
console.log('Pushed. Opening Render: click "Manual Deploy" -> "Deploy latest commit" (about a minute).');
execSync('start "" "https://dashboard.render.com/web/srv-dc62ps15efls73aal3hg"', { shell: 'cmd.exe' });
