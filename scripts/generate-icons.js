/**
 * Generates Windows (.ico), macOS (.icns), and renderer PNG icons from assets/user-logo.png.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const pngToIco = require('png-to-ico');

const ASSETS_DIR = path.join(__dirname, '..', 'assets');
const RENDERER_ASSETS = path.join(__dirname, '..', 'src', 'renderer', 'assets');
const SOURCE_LOGO = path.join(ASSETS_DIR, 'user-logo.png');

fs.mkdirSync(ASSETS_DIR, { recursive: true });
fs.mkdirSync(RENDERER_ASSETS, { recursive: true });

function resizeWithFfmpeg(src, dest, size) {
  let ffmpeg = 'ffmpeg';
  try {
    ffmpeg = require('ffmpeg-static') || 'ffmpeg';
  } catch (_) {}
  execFileSync(ffmpeg, [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-i', src,
    '-vf', `scale=${size}:${size}:flags=lanczos`,
    dest
  ], { stdio: 'pipe' });
}

function buildICNS(entries) {
  const chunks = entries.map(({ type, png }) => {
    const header = Buffer.alloc(8);
    header.write(type, 0, 4, 'ascii');
    header.writeUInt32BE(png.length + 8, 4);
    return Buffer.concat([header, png]);
  });
  const body = Buffer.concat(chunks);
  const fileHeader = Buffer.alloc(8);
  fileHeader.write('icns', 0, 4, 'ascii');
  fileHeader.writeUInt32BE(body.length + 8, 4);
  return Buffer.concat([fileHeader, body]);
}

async function main() {
  if (!fs.existsSync(SOURCE_LOGO)) {
    throw new Error(`Missing source logo at ${SOURCE_LOGO}`);
  }
  console.log('Generating UniPlay app icons from user-logo.png...');

  const p1024 = path.join(ASSETS_DIR, 'icon-1024.png');
  const p512 = path.join(ASSETS_DIR, 'icon.png');
  const p256 = path.join(ASSETS_DIR, 'icon-256.png');
  const p128 = path.join(ASSETS_DIR, 'icon-128.png');
  const rendererLogo = path.join(RENDERER_ASSETS, 'logo.png');

  resizeWithFfmpeg(SOURCE_LOGO, p1024, 1024);
  resizeWithFfmpeg(SOURCE_LOGO, p512, 512);
  resizeWithFfmpeg(SOURCE_LOGO, p256, 256);
  resizeWithFfmpeg(SOURCE_LOGO, p128, 128);
  fs.copyFileSync(p256, rendererLogo);

  // macOS .icns
  const icnsBuf = buildICNS([
    { type: 'ic07', png: fs.readFileSync(p128) },
    { type: 'ic08', png: fs.readFileSync(p256) },
    { type: 'ic09', png: fs.readFileSync(p512) },
    { type: 'ic10', png: fs.readFileSync(p1024) }
  ]);
  fs.writeFileSync(path.join(ASSETS_DIR, 'icon.icns'), icnsBuf);

  // Windows .ico
  const icoBuf = await pngToIco(p256);
  fs.writeFileSync(path.join(ASSETS_DIR, 'icon.ico'), icoBuf);

  console.log('Icons generated successfully: icon.ico, icon.icns, icon.png, renderer/assets/logo.png');
}

main().catch((err) => {
  console.error('Icon generation failed:', err);
  process.exit(1);
});
