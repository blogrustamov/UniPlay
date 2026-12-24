/**
 * Prepares true Universal (arm64 + x86_64) Mach-O ffmpeg & ffprobe binaries on macOS
 * before @electron/universal merges the arm64 and x64 app bundles into UniPlay-macOS.dmg.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

if (process.platform !== 'darwin') {
  console.log('Skipping macOS universal binary prep on non-macOS platform.');
  process.exit(0);
}

const ROOT = path.join(__dirname, '..');
const ffmpegDir = path.join(ROOT, 'node_modules', 'ffmpeg-static');
const ffmpegPkg = require(path.join(ffmpegDir, 'package.json'));
const releaseTag = ffmpegPkg['ffmpeg-static']['binary-release-tag'];
const baseUrl = `https://github.com/eugeneware/ffmpeg-static/releases/download/${releaseTag}`;

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uniplay-mac-univ-'));

try {
  // 1. Build universal Mach-O ffmpeg binary via lipo
  console.log(`Downloading ffmpeg-darwin-arm64 and ffmpeg-darwin-x64 (${releaseTag})...`);
  const arm64Gz = path.join(tmpDir, 'ffmpeg-arm64.gz');
  const x64Gz = path.join(tmpDir, 'ffmpeg-x64.gz');
  const arm64Bin = path.join(tmpDir, 'ffmpeg-arm64');
  const x64Bin = path.join(tmpDir, 'ffmpeg-x64');

  execFileSync('curl', ['-fsSL', `${baseUrl}/ffmpeg-darwin-arm64.gz`, '-o', arm64Gz], { stdio: 'inherit' });
  execFileSync('curl', ['-fsSL', `${baseUrl}/ffmpeg-darwin-x64.gz`, '-o', x64Gz], { stdio: 'inherit' });
  execFileSync('gunzip', ['-c', arm64Gz], { stdio: ['ignore', fs.openSync(arm64Bin, 'w'), 'inherit'] });
  execFileSync('gunzip', ['-c', x64Gz], { stdio: ['ignore', fs.openSync(x64Bin, 'w'), 'inherit'] });
  fs.chmodSync(arm64Bin, 0o755);
  fs.chmodSync(x64Bin, 0o755);

  const ffmpegDest = path.join(ffmpegDir, 'ffmpeg');
  execFileSync('lipo', ['-create', arm64Bin, x64Bin, '-output', ffmpegDest], { stdio: 'inherit' });
  fs.chmodSync(ffmpegDest, 0o755);
  execFileSync('lipo', ['-info', ffmpegDest], { stdio: 'inherit' });

  // 2. Build universal Mach-O ffprobe binary via lipo so arm64 & x64 bundles share identical fat binaries
  const ffprobeBinDir = path.join(ROOT, 'node_modules', 'ffprobe-static', 'bin');
  const probeArm64 = path.join(ffprobeBinDir, 'darwin', 'arm64', 'ffprobe');
  const probeX64 = path.join(ffprobeBinDir, 'darwin', 'x64', 'ffprobe');
  const probeUniv = path.join(tmpDir, 'ffprobe-universal');

  if (fs.existsSync(probeArm64) && fs.existsSync(probeX64)) {
    const archA = execFileSync('lipo', ['-archs', probeArm64], { encoding: 'utf8' }).trim();
    const archB = execFileSync('lipo', ['-archs', probeX64], { encoding: 'utf8' }).trim();
    console.log(`ffprobe archs -> arm64 slot: [${archA}], x64 slot: [${archB}]`);
    if (archA !== archB && !archA.includes(archB) && !archB.includes(archA)) {
      execFileSync('lipo', ['-create', probeArm64, probeX64, '-output', probeUniv], { stdio: 'inherit' });
      fs.chmodSync(probeUniv, 0o755);
      fs.copyFileSync(probeUniv, probeArm64);
      fs.copyFileSync(probeUniv, probeX64);
      fs.chmodSync(probeArm64, 0o755);
      fs.chmodSync(probeX64, 0o755);
      execFileSync('lipo', ['-info', probeArm64], { stdio: 'inherit' });
    } else {
      console.log('ffprobe binaries already share architecture; skipping lipo merge.');
    }
  }

  // Remove non-macOS binaries from ffprobe-static to keep Universal DMG clean and slim
  for (const foreign of ['win32', 'linux']) {
    const p = path.join(ffprobeBinDir, foreign);
    if (fs.existsSync(p)) {
      fs.rmSync(p, { recursive: true, force: true });
    }
  }

  console.log('macOS Universal ffmpeg & ffprobe binaries prepared successfully!');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
