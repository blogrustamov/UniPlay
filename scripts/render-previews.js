/**
 * Renders 2x Retina preview images for the GitHub README:
 * - docs/preview.png (2400x1020): Main Cinema Obsidian Video Player window
 * - docs/preview-modes.png (2400x680): Music Player (EQ + Visualizer) & Photo Viewer (HEIC/RAW)
 * - docs/install-preview.png (2400x960): Windows Inno Setup 6 & macOS Universal DMG
 */
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DOCS_DIR = path.join(ROOT, 'docs');
fs.mkdirSync(DOCS_DIR, { recursive: true });

const logoSrc = path.join(ROOT, 'assets', 'icon.png');
const logoDst = path.join(DOCS_DIR, 'logo.png');
fs.copyFileSync(logoSrc, logoDst);
const logoDataUri = 'data:image/png;base64,' + fs.readFileSync(logoDst).toString('base64');

const previewHtml = `<!DOCTYPE html>
<html lang="uz">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1200px;
    height: 510px;
    overflow: hidden;
    background:
      radial-gradient(880px 420px at 18% 12%, rgba(45, 136, 255, 0.14), transparent 62%),
      radial-gradient(760px 380px at 85% 88%, rgba(168, 77, 255, 0.12), transparent 62%),
      linear-gradient(160deg, #0d0e12 0%, #070709 100%);
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Inter, sans-serif;
    color: #f2f2f4;
    padding: 26px 32px;
    display: flex;
    -webkit-font-smoothing: antialiased;
  }
  .main-window {
    flex: 1;
    border-radius: 15px;
    background: #09090a;
    border: 1px solid rgba(255, 255, 255, 0.12);
    box-shadow: 0 28px 80px rgba(0, 0, 0, 0.72);
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .titlebar {
    height: 40px;
    background: #0c0c0d;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 14px;
  }
  .tb-left, .tb-right { display: flex; align-items: center; gap: 9px; }
  .lights { display: flex; gap: 6px; margin-right: 4px; }
  .dot { width: 10px; height: 10px; border-radius: 50%; }
  .dot.r { background: #ff5f57; }
  .dot.y { background: #febc2e; }
  .dot.g { background: #28c840; }
  .tb-logo { width: 20px; height: 20px; border-radius: 5px; }
  .tb-brand { font-size: 13px; font-weight: 600; color: #f2f2f4; }
  .tb-sep { width: 1px; height: 14px; background: rgba(255,255,255,0.1); }
  .tb-pill {
    font-size: 11px; color: #a1a1aa;
    background: rgba(255,255,255,0.05);
    border: 1px solid rgba(255,255,255,0.09);
    padding: 3px 9px; border-radius: 6px; font-weight: 500;
  }
  .tb-center { display: flex; align-items: center; gap: 8px; }
  .tb-file { font-size: 12px; color: #d4d4d8; font-weight: 500; }
  .tb-badge {
    font-size: 10px; font-weight: 600; color: #e4e4e7;
    background: rgba(255,255,255,0.08);
    border: 1px solid rgba(255,255,255,0.12);
    padding: 2px 7px; border-radius: 5px; letter-spacing: 0.4px;
  }
  .body-row { flex: 1; display: flex; min-height: 0; }
  .stage {
    flex: 1; position: relative;
    background:
      radial-gradient(ellipse 68% 48% at 52% 22%, rgba(226, 206, 184, 0.34), transparent 64%),
      linear-gradient(180deg, #1d2531 0%, #343d4a 36%, #1f2329 60%, #0c0d10 100%);
    overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end;
    padding: 16px 20px;
  }
  .mtn-1 {
    position: absolute; bottom: 0; left: -6%; right: -6%; height: 58%;
    background: linear-gradient(180deg, #272e39 0%, #12151a 100%);
    clip-path: polygon(0 100%, 0 54%, 15% 30%, 30% 46%, 48% 15%, 64% 40%, 82% 20%, 100% 38%, 100% 100%);
  }
  .mtn-2 {
    position: absolute; bottom: 0; left: -4%; right: -4%; height: 38%;
    background: linear-gradient(180deg, #161920 0%, #08090b 100%);
    clip-path: polygon(0 100%, 0 44%, 22% 20%, 44% 52%, 66% 24%, 84% 46%, 100% 28%, 100% 100%);
  }
  .subtitle-bar { position: relative; z-index: 5; text-align: center; margin-bottom: 12px; }
  .subtitle-bar span {
    background: rgba(0, 0, 0, 0.65); backdrop-filter: blur(8px);
    color: #f5f5f7; font-size: 13px; padding: 5px 14px; border-radius: 7px;
  }
  .hud {
    position: relative; z-index: 5;
    background: rgba(14, 14, 16, 0.86);
    border: 1px solid rgba(255, 255, 255, 0.11);
    backdrop-filter: blur(22px);
    border-radius: 12px; padding: 10px 15px 9px;
    box-shadow: 0 14px 40px rgba(0, 0, 0, 0.6);
  }
  .seek-row { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
  .time { font-size: 11px; color: #9a9aa2; font-variant-numeric: tabular-nums; }
  .track { flex: 1; height: 3.5px; border-radius: 99px; background: rgba(255,255,255,0.16); overflow: hidden; }
  .fill { width: 44%; height: 100%; background: #f5f5f7; border-radius: 99px; }
  .ctrl-row { display: flex; align-items: center; justify-content: space-between; }
  .ctrl-g { display: flex; align-items: center; gap: 10px; }
  .play-btn {
    width: 34px; height: 34px; border-radius: 50%; background: #f5f5f7; color: #09090a;
    display: flex; align-items: center; justify-content: center;
  }
  .vol-bar { width: 64px; height: 3px; border-radius: 99px; background: rgba(255,255,255,0.18); overflow: hidden; }
  .vol-fill { width: 78%; height: 100%; background: #f5f5f7; }
  .mini-tag {
    font-size: 10.5px; font-weight: 600; color: #d4d4d8;
    background: rgba(255,255,255,0.08); padding: 3px 7px; border-radius: 5px;
  }
  .sidebar {
    width: 248px; background: #0e0e10;
    border-left: 1px solid rgba(255, 255, 255, 0.08);
    padding: 12px; display: flex; flex-direction: column; gap: 10px;
  }
  .sb-head { display: flex; align-items: center; justify-content: space-between; }
  .sb-title { font-size: 12.5px; font-weight: 600; }
  .sb-count { font-size: 10.5px; color: #8a8a92; background: rgba(255,255,255,0.06); padding: 1px 7px; border-radius: 5px; }
  .tabs {
    display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px;
    background: #09090a; border: 1px solid rgba(255,255,255,0.07);
    border-radius: 7px; padding: 2px;
  }
  .tab { text-align: center; font-size: 10.5px; padding: 4px 0; color: #71717a; border-radius: 5px; font-weight: 500; }
  .tab.active { background: #1e1e22; color: #f2f2f4; font-weight: 600; }
  .pl-list { display: flex; flex-direction: column; gap: 4px; }
  .pl-row { display: flex; align-items: center; gap: 9px; padding: 8px 9px; border-radius: 8px; }
  .pl-row.active { background: rgba(255,255,255,0.085); border: 1px solid rgba(255,255,255,0.08); }
  .pl-dot { width: 6px; height: 6px; border-radius: 50%; background: rgba(255,255,255,0.22); flex-shrink: 0; }
  .pl-row.active .pl-dot { background: #f5f5f7; }
  .pl-name { font-size: 11.5px; font-weight: 500; color: #f2f2f4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pl-meta { font-size: 10px; color: #71717a; margin-top: 2px; }
</style>
</head>
<body>
  <div class="main-window">
    <div class="titlebar">
      <div class="tb-left">
        <div class="lights"><span class="dot r"></span><span class="dot y"></span><span class="dot g"></span></div>
        <img src="${logoDataUri}" class="tb-logo" />
        <span class="tb-brand">UniPlay</span>
        <span class="tb-sep"></span>
        <span class="tb-pill">+ Fayl ochish</span>
        <span class="tb-pill">Papka ochish</span>
      </div>
      <div class="tb-center">
        <span class="tb-file">Iceland_Cinema_4K.mkv</span>
        <span class="tb-badge">4K · MKV · FFMPEG</span>
      </div>
      <div class="tb-right">
        <span class="tb-pill">UZ</span>
        <span class="tb-pill">Pleylist</span>
      </div>
    </div>

    <div class="body-row">
      <div class="stage">
        <div class="mtn-1"></div>
        <div class="mtn-2"></div>

        <div class="subtitle-bar">
          <span>Istalgan video, rasm va musiqa bitta minimal playerda.</span>
        </div>

        <div class="hud">
          <div class="seek-row">
            <span class="time">01:24</span>
            <div class="track"><div class="fill"></div></div>
            <span class="time">03:52</span>
          </div>
          <div class="ctrl-row">
            <div class="ctrl-g">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="#d4d4d8"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/></svg>
              <div class="play-btn">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>
              </div>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="#d4d4d8"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>
              <div style="display:flex;align-items:center;gap:6px;margin-left:8px;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#d4d4d8" stroke-width="1.8"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
                <div class="vol-bar"><div class="vol-fill"></div></div>
                <span class="time">125%</span>
              </div>
            </div>
            <div class="ctrl-g">
              <span class="mini-tag">CC</span>
              <span class="mini-tag">AUD</span>
              <span class="mini-tag">1.0x</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#d4d4d8" stroke-width="1.8"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#d4d4d8" stroke-width="1.8"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
            </div>
          </div>
        </div>
      </div>

      <aside class="sidebar">
        <div class="sb-head">
          <span class="sb-title">Pleylist</span>
          <span class="sb-count">5</span>
        </div>
        <div class="tabs">
          <div class="tab active">Hammasi</div>
          <div class="tab">Video</div>
          <div class="tab">Rasm</div>
          <div class="tab">Musiqa</div>
        </div>
        <div class="pl-list">
          <div class="pl-row active">
            <span class="pl-dot"></span>
            <div style="min-width:0;">
              <div class="pl-name">Iceland_Cinema_4K.mkv</div>
              <div class="pl-meta">MKV · 1.4 GB</div>
            </div>
          </div>
          <div class="pl-row">
            <span class="pl-dot"></span>
            <div style="min-width:0;">
              <div class="pl-name">Studio_Portrait.heic</div>
              <div class="pl-meta">HEIC · 6.2 MB</div>
            </div>
          </div>
          <div class="pl-row">
            <span class="pl-dot"></span>
            <div style="min-width:0;">
              <div class="pl-name">Midnight_Sessions.flac</div>
              <div class="pl-meta">FLAC · 48.5 MB</div>
            </div>
          </div>
          <div class="pl-row">
            <span class="pl-dot"></span>
            <div style="min-width:0;">
              <div class="pl-name">Archive_Footage.avi</div>
              <div class="pl-meta">AVI · 412 MB</div>
            </div>
          </div>
          <div class="pl-row">
            <span class="pl-dot"></span>
            <div style="min-width:0;">
              <div class="pl-name">RAW_Landscape.dng</div>
              <div class="pl-meta">DNG · 24.8 MB</div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  </div>
</body>
</html>`;

const modesHtml = `<!DOCTYPE html>
<html lang="uz">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1200px;
    height: 360px;
    overflow: hidden;
    background:
      radial-gradient(640px 320px at 20% 50%, rgba(45, 136, 255, 0.11), transparent 65%),
      radial-gradient(640px 320px at 80% 50%, rgba(168, 77, 255, 0.11), transparent 65%),
      #09090b;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Inter, sans-serif;
    color: #f2f2f4;
    padding: 26px 32px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 24px;
    -webkit-font-smoothing: antialiased;
  }
  .card {
    border-radius: 15px;
    background: #111114;
    border: 1px solid rgba(255, 255, 255, 0.11);
    box-shadow: 0 22px 60px rgba(0, 0, 0, 0.6);
    padding: 22px 24px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .top { display: flex; align-items: center; gap: 18px; }
  .album-box {
    width: 112px; height: 112px; border-radius: 14px;
    background: linear-gradient(145deg, #1d1e24, #111114);
    border: 1px solid rgba(255,255,255,0.1);
    display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  }
  .album-box img { width: 52px; height: 52px; border-radius: 12px; }
  .micro { font-size: 10.5px; font-weight: 600; letter-spacing: 0.7px; color: #8a8a92; text-transform: uppercase; margin-bottom: 6px; }
  .card-h { font-size: 19px; font-weight: 600; color: #f5f5f7; margin-bottom: 5px; }
  .card-p { font-size: 12.5px; color: #9a9aa2; line-height: 1.45; }
  .viz-box {
    background: #0a0a0c; border: 1px solid rgba(255,255,255,0.07);
    border-radius: 10px; padding: 14px 16px;
  }
  .bars { display: flex; align-items: flex-end; gap: 4px; height: 52px; }
  .bar { flex: 1; border-radius: 2px; background: rgba(245, 245, 247, 0.88); }
  .bar.dim { background: rgba(255, 255, 255, 0.2); }
  .viz-foot { display: flex; justify-content: space-between; margin-top: 8px; font-size: 10.5px; color: #8a8a92; }

  .photo-stage {
    height: 142px; border-radius: 11px;
    background:
      radial-gradient(circle at 70% 28%, rgba(255, 224, 192, 0.55), transparent 46%),
      linear-gradient(150deg, #2a333c 0%, #5b5f66 42%, #cbb8a3 76%, #2c2825 100%);
    border: 1px solid rgba(255,255,255,0.12);
    position: relative;
    display: flex; align-items: flex-end; justify-content: space-between;
    padding: 10px 12px;
  }
  .photo-tag {
    font-size: 10.5px; font-weight: 600; color: #f5f5f7;
    background: rgba(0,0,0,0.6); backdrop-filter: blur(8px);
    padding: 4px 9px; border-radius: 6px;
  }
  .toolbar {
    display: flex; align-items: center; justify-content: space-between;
    background: #0a0a0c; border: 1px solid rgba(255,255,255,0.07);
    border-radius: 10px; padding: 9px 14px;
    font-size: 11.5px; color: #d4d4d8;
  }
</style>
</head>
<body>
  <div class="card">
    <div class="top">
      <div class="album-box"><img src="${logoDataUri}" /></div>
      <div>
        <div class="micro">Musiqa · FLAC · 96 kHz · 5-Band EQ</div>
        <div class="card-h">Midnight Sessions</div>
        <div class="card-p">MP3, FLAC, WAV, M4A, AAC, OGG, OPUS, WMA, APE va AIFF formatlari.</div>
      </div>
    </div>
    <div class="viz-box">
      <div class="bars">
        ${[24,42,68,54,88,96,64,78,50,92,72,58,94,68,44,82,86,58,40,66,52,34,48,28,38,24,32,20].map((h, i) =>
          `<div class="bar${i > 18 ? ' dim' : ''}" style="height:${h}%"></div>`
        ).join('')}
      </div>
      <div class="viz-foot">
        <span>02:18 / 04:12</span>
        <span>Spektr · 5-Polosali Ekvalayzer · 200% Ovoz</span>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="photo-stage">
      <span class="photo-tag">Studio_Portrait.heic</span>
      <span class="photo-tag">5472 × 3648 · HEIC</span>
    </div>
    <div>
      <div class="micro" style="margin-bottom:4px;">Rasm ko‘ruvchi · RAW &amp; HEIC qo‘llab-quvvatlash</div>
      <div class="card-p" style="margin-bottom:10px;">JPG, PNG, WEBP, GIF, AVIF, SVG, HEIC, TIFF, PSD va kamera RAW rasmlari.</div>
      <div class="toolbar">
        <span>− 100% +</span>
        <span>1:1 Asl o‘lcham</span>
        <span>90° Burish</span>
        <span>Slayd-shou</span>
        <span>Filtrlar</span>
      </div>
    </div>
  </div>
</body>
</html>`;

const installHtml = `<!DOCTYPE html>
<html lang="uz">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1200px;
    height: 480px;
    overflow: hidden;
    background:
      radial-gradient(640px 360px at 22% 50%, rgba(45, 136, 255, 0.12), transparent 65%),
      radial-gradient(640px 360px at 78% 50%, rgba(168, 77, 255, 0.11), transparent 65%),
      #09090b;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Inter, sans-serif;
    color: #f2f2f4;
    padding: 34px 38px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 28px;
    -webkit-font-smoothing: antialiased;
  }
  .panel {
    border-radius: 16px;
    background: #121215;
    border: 1px solid rgba(255, 255, 255, 0.11);
    box-shadow: 0 24px 70px rgba(0, 0, 0, 0.6);
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .bar {
    height: 38px; background: #18181c;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 14px; font-size: 12px; color: #a1a1aa; font-weight: 500;
  }
  .lights { display: flex; gap: 6px; }
  .dot { width: 10px; height: 10px; border-radius: 50%; }
  .dot.r { background: #ff5f57; }
  .dot.y { background: #febc2e; }
  .dot.g { background: #28c840; }
  .content { flex: 1; padding: 28px; display: flex; flex-direction: column; justify-content: space-between; }
  .win-hero { display: flex; align-items: center; gap: 20px; }
  .app-icon { width: 78px; height: 78px; border-radius: 18px; box-shadow: 0 12px 30px rgba(0,0,0,0.5); }
  .title { font-size: 19px; font-weight: 600; color: #f5f5f7; margin-bottom: 6px; }
  .desc { font-size: 12.5px; color: #9a9aa2; line-height: 1.5; }
  .checks {
    display: flex; flex-direction: column; gap: 8px;
    background: #0c0c0e; border: 1px solid rgba(255,255,255,0.07);
    border-radius: 10px; padding: 14px 16px; font-size: 12px; color: #d4d4d8;
  }
  .win-foot { display: flex; justify-content: flex-end; gap: 10px; }
  .btn {
    padding: 8px 18px; border-radius: 8px; font-size: 12px; font-weight: 600;
    border: 1px solid rgba(255,255,255,0.12); background: #1e1e22; color: #d4d4d8;
  }
  .btn.pri { background: #f5f5f7; color: #09090a; border-color: transparent; }
  .dmg-stage {
    flex: 1; display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 24px; padding: 24px;
  }
  .dmg-row { display: flex; align-items: center; gap: 36px; }
  .dmg-item { display: flex; flex-direction: column; align-items: center; gap: 10px; }
  .dmg-label { font-size: 13px; font-weight: 500; color: #f2f2f4; }
  .app-folder {
    width: 84px; height: 84px; border-radius: 18px;
    background: linear-gradient(145deg, #272b35, #181a20);
    border: 1px solid rgba(255,255,255,0.12);
    display: flex; align-items: center; justify-content: center; color: #a1a1aa;
  }
  .dmg-note {
    font-size: 12px; color: #8a8a92;
    background: rgba(255,255,255,0.04);
    border: 1px solid rgba(255,255,255,0.08);
    padding: 7px 14px; border-radius: 8px;
  }
</style>
</head>
<body>
  <div class="panel">
    <div class="bar">
      <span>UniPlay Setup (Inno Setup 6)</span>
      <span>Windows 10 / 11</span>
    </div>
    <div class="content">
      <div class="win-hero">
        <img src="${logoDataUri}" class="app-icon" />
        <div>
          <div class="title">UniPlay v1.0.0 o‘rnatish</div>
          <div class="desc">Ichki FFmpeg dvigateli bilan to‘liq tayyor o‘rnatuvchi. Alohida kodek kerak emas.</div>
        </div>
      </div>
      <div class="checks">
        <div>✓ Video, rasm va musiqa fayllarini UniPlay orqali ochish</div>
        <div>✓ Ish stolida (Desktop) va Start menyusida yorliq yaratish</div>
        <div>✓ 64-bit Windows 10 va Windows 11 tizimlari uchun</div>
      </div>
      <div class="win-foot">
        <span class="btn">Bekor qilish</span>
        <span class="btn pri">O‘rnatish →</span>
      </div>
    </div>
  </div>

  <div class="panel">
    <div class="bar">
      <div class="lights"><span class="dot r"></span><span class="dot y"></span><span class="dot g"></span></div>
      <span>UniPlay-macOS.dmg</span>
      <span>Universal</span>
    </div>
    <div class="dmg-stage">
      <div class="dmg-row">
        <div class="dmg-item">
          <img src="${logoDataUri}" class="app-icon" style="width:84px;height:84px;" />
          <span class="dmg-label">UniPlay.app</span>
        </div>
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#8a8a92" stroke-width="1.8">
          <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
        </svg>
        <div class="dmg-item">
          <div class="app-folder">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
            </svg>
          </div>
          <span class="dmg-label">Applications</span>
        </div>
      </div>
      <div class="dmg-note">Apple Silicon (M1 / M2 / M3 / M4) va Intel Mac uchun Universal</div>
    </div>
  </div>
</body>
</html>`;

async function capture(html, width, height, outPath) {
  const tmpHtml = path.join(os.tmpdir(), `uniplay-render-${Date.now()}-${Math.random().toString(36).slice(2)}.html`);
  fs.writeFileSync(tmpHtml, html, 'utf8');

  const win = new BrowserWindow({
    width,
    height,
    show: false,
    frame: false,
    resizable: false,
    useContentSize: true,
    webPreferences: { offscreen: true }
  });

  const pngPromise = new Promise((resolve) => {
    let lastImg = null;
    win.webContents.on('paint', (_event, _dirty, image) => {
      lastImg = image;
    });
    win.webContents.once('did-finish-load', () => {
      win.webContents.invalidate();
      setTimeout(() => resolve(lastImg ? lastImg.toPNG() : null), 550);
    });
  });

  await win.loadFile(tmpHtml);
  let png = await pngPromise;
  if (!png) {
    const fallback = await win.webContents.capturePage();
    png = fallback.toPNG();
  }
  fs.writeFileSync(outPath, png);
  win.destroy();
  try { fs.unlinkSync(tmpHtml); } catch (_) {}
  console.log('Rendered:', outPath, png.length, 'bytes');
}

app.commandLine.appendSwitch('force-device-scale-factor', '2');
app.commandLine.appendSwitch('disable-gpu-sandbox');
app.on('window-all-closed', () => {});

app.whenReady().then(async () => {
  try {
    await capture(previewHtml, 1200, 510, path.join(DOCS_DIR, 'preview.png'));
    await capture(modesHtml, 1200, 360, path.join(DOCS_DIR, 'preview-modes.png'));
    await capture(installHtml, 1200, 480, path.join(DOCS_DIR, 'install-preview.png'));
  } finally {
    app.quit();
  }
});
