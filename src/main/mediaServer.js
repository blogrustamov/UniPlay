const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const {
  getExt,
  getMediaType,
  isNativeImage,
  isLikelyNativeVideo,
  isLikelyNativeAudio,
  getMimeType
} = require('./formats');

function resolveBinary(pkgPath, fallbackName) {
  if (pkgPath) {
    const unpacked = pkgPath.replace(/app\.asar([\\/])/i, 'app.asar.unpacked$1');
    if (fs.existsSync(unpacked)) return unpacked;
    if (fs.existsSync(pkgPath)) return pkgPath;
  }
  return fallbackName;
}

let ffmpegPath = 'ffmpeg';
let ffprobePath = 'ffprobe';
try {
  ffmpegPath = resolveBinary(require('ffmpeg-static'), 'ffmpeg');
} catch (_) {}
try {
  ffprobePath = resolveBinary(require('ffprobe-static').path, 'ffprobe');
} catch (_) {}

const CHROMIUM_VIDEO_CODECS = new Set(['h264', 'vp8', 'vp9', 'av1']);
const CHROMIUM_AUDIO_CODECS = new Set(['aac', 'mp3', 'opus', 'vorbis', 'flac', 'pcm_s16le', 'pcm_s24le', 'pcm_f32le']);

class MediaServer {
  constructor() {
    this.token = crypto.randomBytes(16).toString('hex');
    this.server = null;
    this.port = 0;
    this.probeCache = new Map();
    this.imageCache = new Map();
    this.imageCacheBytes = 0;
    this.maxImageCacheBytes = 80 * 1024 * 1024; // 80 MB
    this.activeProcs = new Set();
  }

  start() {
    return new Promise((resolve, reject) => {
      this.server = http.createServer((req, res) => {
        this.handleRequest(req, res).catch((err) => {
          console.error('[MediaServer] Request error:', err);
          if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'text/plain' });
          }
          res.end('Internal media server error');
        });
      });

      this.server.on('error', reject);
      this.server.listen(0, '127.0.0.1', () => {
        this.port = this.server.address().port;
        resolve({ port: this.port, token: this.token });
      });
    });
  }

  stop() {
    for (const proc of this.activeProcs) {
      try {
        proc.kill('SIGKILL');
      } catch (_) {}
    }
    this.activeProcs.clear();
    if (this.server) {
      this.server.close();
      this.server = null;
    }
  }

  getBaseUrl() {
    return `http://127.0.0.1:${this.port}`;
  }

  buildUrl(endpoint, params = {}) {
    const u = new URL(`${this.getBaseUrl()}${endpoint}`);
    u.searchParams.set('token', this.token);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null) {
        u.searchParams.set(k, String(v));
      }
    }
    return u.toString();
  }

  async handleRequest(req, res) {
    // Allow CORS for local renderer
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Range');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url, this.getBaseUrl());
    if (url.searchParams.get('token') !== this.token) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Forbidden');
      return;
    }

    const filePath = url.searchParams.get('path');
    if (!filePath || !fs.existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('File not found');
      return;
    }

    const stat = fs.statSync(filePath);
    if (!stat.isFile()) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Not a file');
      return;
    }

    switch (url.pathname) {
      case '/raw':
        return this.serveRawRange(req, res, filePath, stat);
      case '/image':
        return this.serveImage(req, res, filePath, stat);
      case '/stream/video':
        return this.serveVideoStream(req, res, filePath, url.searchParams);
      case '/stream/audio':
        return this.serveAudioStream(req, res, filePath, url.searchParams);
      case '/artwork':
        return this.serveArtwork(req, res, filePath);
      case '/subtitle':
        return this.serveSubtitle(req, res, filePath, url.searchParams);
      default:
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not found');
    }
  }

  serveRawRange(req, res, filePath, stat) {
    const total = stat.size;
    const contentType = getMimeType(filePath);
    const range = req.headers.range;

    if (range) {
      const match = /bytes=(\d*)-(\d*)/.exec(range);
      const start = match && match[1] ? parseInt(match[1], 10) : 0;
      const end = match && match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;

      if (start >= total || start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        res.end();
        return;
      }

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': contentType,
        'Cache-Control': 'no-cache'
      });

      const stream = fs.createReadStream(filePath, { start, end });
      stream.on('error', () => {
        if (!res.writableEnded) res.end();
      });
      req.on('close', () => stream.destroy());
      stream.pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': total,
        'Accept-Ranges': 'bytes',
        'Content-Type': contentType,
        'Cache-Control': 'no-cache'
      });
      const stream = fs.createReadStream(filePath);
      stream.on('error', () => {
        if (!res.writableEnded) res.end();
      });
      req.on('close', () => stream.destroy());
      stream.pipe(res);
    }
  }

  async serveImage(req, res, filePath, stat) {
    if (isNativeImage(filePath)) {
      return this.serveRawRange(req, res, filePath, stat);
    }

    const cacheKey = `${filePath}:${stat.mtimeMs}:${stat.size}`;
    if (this.imageCache.has(cacheKey)) {
      const buf = this.imageCache.get(cacheKey);
      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Content-Length': buf.length,
        'Cache-Control': 'max-age=300'
      });
      res.end(buf);
      return;
    }

    try {
      const buf = await this.runFfmpegToBuffer([
        '-hide_banner',
        '-loglevel', 'error',
        '-i', filePath,
        '-frames:v', '1',
        '-f', 'image2pipe',
        '-vcodec', 'png',
        'pipe:1'
      ]);

      if (!buf || buf.length === 0) {
        throw new Error('Empty decoded image buffer');
      }

      // Bounded LRU cache
      if (buf.length < this.maxImageCacheBytes / 2) {
        while (this.imageCacheBytes + buf.length > this.maxImageCacheBytes && this.imageCache.size > 0) {
          const firstKey = this.imageCache.keys().next().value;
          const oldBuf = this.imageCache.get(firstKey);
          this.imageCacheBytes -= oldBuf.length;
          this.imageCache.delete(firstKey);
        }
        this.imageCache.set(cacheKey, buf);
        this.imageCacheBytes += buf.length;
      }

      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Content-Length': buf.length,
        'Cache-Control': 'max-age=300'
      });
      res.end(buf);
    } catch (err) {
      console.error('[MediaServer] Image conversion failed:', err.message);
      res.writeHead(415, { 'Content-Type': 'text/plain' });
      res.end('Unable to decode image format');
    }
  }

  async serveVideoStream(req, res, filePath, params) {
    const start = Math.max(0, parseFloat(params.get('start') || '0') || 0);
    const audioTrack = Math.max(0, parseInt(params.get('audioTrack') || '0', 10) || 0);
    const forceTranscode = params.get('forceTranscode') === '1';

    let probe = null;
    try {
      probe = await this.probeMedia(filePath);
    } catch (_) {}

    const primaryVideo = probe && probe.videoStreams[0];
    const hasAudio = probe ? probe.audioStreams.length > 0 : true;
    const canCopyVideo = !forceTranscode && primaryVideo && primaryVideo.codec === 'h264' &&
      (!primaryVideo.pixFmt || primaryVideo.pixFmt === 'yuv420p' || primaryVideo.pixFmt === 'yuvj420p');

    const args = ['-hide_banner', '-loglevel', 'error'];
    if (start > 0.1) {
      args.push('-ss', start.toFixed(3));
    }
    args.push('-i', filePath);
    args.push('-map', '0:v:0');
    if (hasAudio) {
      args.push('-map', `0:a:${audioTrack}?`);
    }

    if (canCopyVideo) {
      args.push('-c:v', 'copy');
    } else {
      args.push(
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-tune', 'zerolatency',
        '-crf', '22',
        '-pix_fmt', 'yuv420p',
        '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2'
      );
    }

    if (hasAudio) {
      args.push('-c:a', 'aac', '-b:a', '192k', '-ac', '2', '-ar', '48000');
    } else {
      args.push('-an');
    }

    args.push(
      '-movflags', 'frag_keyframe+empty_moov+default_base_moof+faststart',
      '-f', 'mp4',
      'pipe:1'
    );

    res.writeHead(200, {
      'Content-Type': 'video/mp4',
      'Cache-Control': 'no-store',
      'Transfer-Encoding': 'chunked'
    });

    this.spawnStreamProc(req, res, args);
  }

  async serveAudioStream(req, res, filePath, params) {
    const start = Math.max(0, parseFloat(params.get('start') || '0') || 0);
    const args = ['-hide_banner', '-loglevel', 'error'];
    if (start > 0.1) {
      args.push('-ss', start.toFixed(3));
    }
    args.push(
      '-i', filePath,
      '-vn',
      '-c:a', 'libmp3lame',
      '-b:a', '256k',
      '-ar', '44100',
      '-ac', '2',
      '-f', 'mp3',
      'pipe:1'
    );

    res.writeHead(200, {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': 'no-store',
      'Transfer-Encoding': 'chunked'
    });

    this.spawnStreamProc(req, res, args);
  }

  async serveArtwork(req, res, filePath) {
    try {
      const buf = await this.runFfmpegToBuffer([
        '-hide_banner',
        '-loglevel', 'error',
        '-i', filePath,
        '-an',
        '-vcodec', 'mjpeg',
        '-frames:v', '1',
        '-f', 'image2pipe',
        'pipe:1'
      ], 6000);

      if (!buf || buf.length === 0) {
        res.writeHead(204);
        res.end();
        return;
      }

      res.writeHead(200, {
        'Content-Type': 'image/jpeg',
        'Content-Length': buf.length,
        'Cache-Control': 'max-age=600'
      });
      res.end(buf);
    } catch (_) {
      res.writeHead(204);
      res.end();
    }
  }

  async serveSubtitle(req, res, filePath, params) {
    const ext = getExt(filePath);
    try {
      let vttText = '';
      if (ext === 'vtt') {
        vttText = fs.readFileSync(filePath, 'utf8');
      } else if (ext === 'srt') {
        vttText = srtToVtt(fs.readFileSync(filePath, 'utf8'));
      } else {
        const track = Math.max(0, parseInt(params.get('track') || '0', 10) || 0);
        const args = ['-hide_banner', '-loglevel', 'error', '-i', filePath];
        if (ext !== 'ass' && ext !== 'ssa') {
          args.push('-map', `0:s:${track}`);
        }
        args.push('-f', 'webvtt', 'pipe:1');
        const buf = await this.runFfmpegToBuffer(args, 15000);
        vttText = buf.toString('utf8');
      }

      res.writeHead(200, {
        'Content-Type': 'text/vtt; charset=utf-8',
        'Cache-Control': 'no-cache'
      });
      res.end(vttText);
    } catch (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Subtitle extraction failed');
    }
  }

  spawnStreamProc(req, res, args) {
    const proc = spawn(ffmpegPath, args, { windowsHide: true });
    this.activeProcs.add(proc);

    let stderr = '';
    proc.stderr.on('data', (chunk) => {
      if (stderr.length < 4096) stderr += chunk.toString();
    });

    const cleanup = () => {
      this.activeProcs.delete(proc);
      if (!proc.killed) {
        try {
          proc.kill('SIGKILL');
        } catch (_) {}
      }
    };

    req.on('close', cleanup);
    res.on('close', cleanup);
    proc.on('error', (err) => {
      console.error('[FFmpeg spawn error]:', err.message);
      cleanup();
      if (!res.writableEnded) res.end();
    });
    proc.on('close', () => {
      this.activeProcs.delete(proc);
      if (!res.writableEnded) res.end();
    });

    proc.stdout.pipe(res);
  }

  runFfmpegToBuffer(args, timeoutMs = 20000) {
    return new Promise((resolve, reject) => {
      const proc = spawn(ffmpegPath, args, { windowsHide: true });
      this.activeProcs.add(proc);
      const chunks = [];
      let stderr = '';

      const timer = setTimeout(() => {
        try { proc.kill('SIGKILL'); } catch (_) {}
        reject(new Error('FFmpeg timeout'));
      }, timeoutMs);

      proc.stdout.on('data', (d) => chunks.push(d));
      proc.stderr.on('data', (d) => {
        if (stderr.length < 2048) stderr += d.toString();
      });

      proc.on('error', (err) => {
        clearTimeout(timer);
        this.activeProcs.delete(proc);
        reject(err);
      });

      proc.on('close', (code) => {
        clearTimeout(timer);
        this.activeProcs.delete(proc);
        if (code === 0) {
          resolve(Buffer.concat(chunks));
        } else {
          reject(new Error(stderr.trim() || `FFmpeg exited with code ${code}`));
        }
      });
    });
  }

  async probeMedia(filePath) {
    let stat;
    try {
      stat = fs.statSync(filePath);
    } catch (err) {
      throw new Error('File not found');
    }

    const cacheKey = `${filePath}:${stat.mtimeMs}:${stat.size}`;
    if (this.probeCache.has(cacheKey)) {
      return this.probeCache.get(cacheKey);
    }

    const mediaType = getMediaType(filePath);
    const ext = getExt(filePath);

    // Run ffprobe for deep metadata & codec inspection
    const raw = await new Promise((resolve) => {
      const proc = spawn(ffprobePath, [
        '-v', 'quiet',
        '-print_format', 'json',
        '-show_format',
        '-show_streams',
        filePath
      ], { windowsHide: true });

      const chunks = [];
      const timer = setTimeout(() => {
        try { proc.kill('SIGKILL'); } catch (_) {}
        resolve(null);
      }, 8000);

      proc.stdout.on('data', (d) => chunks.push(d));
      proc.on('error', () => {
        clearTimeout(timer);
        resolve(null);
      });
      proc.on('close', (code) => {
        clearTimeout(timer);
        if (code !== 0) return resolve(null);
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        } catch (_) {
          resolve(null);
        }
      });
    });

    const streams = (raw && Array.isArray(raw.streams)) ? raw.streams : [];
    const fmt = (raw && raw.format) ? raw.format : {};
    const rawTags = fmt.tags || {};
    const tags = {};
    for (const [k, v] of Object.entries(rawTags)) {
      tags[k.toLowerCase()] = v;
    }

    const videoStreams = [];
    const audioStreams = [];
    const subtitleStreams = [];
    let hasAttachedPic = false;

    for (const s of streams) {
      if (s.codec_type === 'video') {
        if (s.disposition && s.disposition.attached_pic) {
          hasAttachedPic = true;
          continue;
        }
        let fps = null;
        if (s.avg_frame_rate && s.avg_frame_rate !== '0/0') {
          const [n, d] = s.avg_frame_rate.split('/').map(Number);
          if (n && d) fps = Math.round((n / d) * 100) / 100;
        }
        videoStreams.push({
          index: videoStreams.length,
          codec: (s.codec_name || '').toLowerCase(),
          width: s.width || 0,
          height: s.height || 0,
          fps,
          pixFmt: s.pix_fmt || '',
          bitRate: s.bit_rate ? Number(s.bit_rate) : null
        });
      } else if (s.codec_type === 'audio') {
        const sTags = s.tags || {};
        audioStreams.push({
          index: audioStreams.length,
          codec: (s.codec_name || '').toLowerCase(),
          channels: s.channels || 2,
          sampleRate: s.sample_rate ? Number(s.sample_rate) : null,
          bitRate: s.bit_rate ? Number(s.bit_rate) : null,
          language: sTags.language || sTags.LANGUAGE || '',
          title: sTags.title || sTags.TITLE || ''
        });
      } else if (s.codec_type === 'subtitle') {
        const sTags = s.tags || {};
        // Skip bitmap subtitles (pgs/dvdsub) which cannot convert to WebVTT text
        const sc = (s.codec_name || '').toLowerCase();
        if (!['hdmv_pgs_subtitle', 'dvd_subtitle', 'dvb_subtitle'].includes(sc)) {
          subtitleStreams.push({
            index: subtitleStreams.length,
            codec: sc,
            language: sTags.language || sTags.LANGUAGE || '',
            title: sTags.title || sTags.TITLE || ''
          });
        }
      }
    }

    // Determine effective media type even for unusual extensions
    let effectiveType = mediaType;
    if (effectiveType === 'unknown') {
      if (videoStreams.length > 0) effectiveType = 'video';
      else if (audioStreams.length > 0) effectiveType = 'audio';
    }

    const duration = fmt.duration ? parseFloat(fmt.duration) : 0;
    const v0 = videoStreams[0];
    const a0 = audioStreams[0];

    let playbackMode = 'native';
    if (effectiveType === 'video') {
      const containerOk = isLikelyNativeVideo(filePath) || ext === 'mov' || ext === 'mkv';
      const vCodecOk = !v0 || CHROMIUM_VIDEO_CODECS.has(v0.codec);
      const aCodecOk = !a0 || CHROMIUM_AUDIO_CODECS.has(a0.codec);
      // AVI, WMV, FLV, TS, VOB, MPG, etc. always stream through FFmpeg
      if (!containerOk || !vCodecOk || !aCodecOk) {
        playbackMode = 'ffmpeg';
      }
    } else if (effectiveType === 'audio') {
      const containerOk = isLikelyNativeAudio(filePath);
      const aCodecOk = !a0 || CHROMIUM_AUDIO_CODECS.has(a0.codec);
      if (!containerOk || !aCodecOk) {
        playbackMode = 'ffmpeg';
      }
    } else if (effectiveType === 'image') {
      playbackMode = isNativeImage(filePath) ? 'native' : 'ffmpeg';
    }

    const info = {
      filePath,
      name: path.basename(filePath),
      ext,
      type: effectiveType,
      size: stat.size,
      duration: Number.isFinite(duration) ? duration : 0,
      bitRate: fmt.bit_rate ? Number(fmt.bit_rate) : null,
      formatName: fmt.format_long_name || fmt.format_name || ext.toUpperCase(),
      tags: {
        title: tags.title || '',
        artist: tags.artist || tags.album_artist || '',
        album: tags.album || '',
        date: tags.date || tags.year || '',
        genre: tags.genre || ''
      },
      videoStreams,
      audioStreams,
      subtitleStreams,
      hasAttachedPic,
      playbackMode,
      urls: {
        raw: this.buildUrl('/raw', { path: filePath }),
        image: this.buildUrl('/image', { path: filePath }),
        videoStream: this.buildUrl('/stream/video', { path: filePath }),
        audioStream: this.buildUrl('/stream/audio', { path: filePath }),
        artwork: hasAttachedPic ? this.buildUrl('/artwork', { path: filePath }) : null
      }
    };

    if (this.probeCache.size > 300) {
      const firstKey = this.probeCache.keys().next().value;
      this.probeCache.delete(firstKey);
    }
    this.probeCache.set(cacheKey, info);
    return info;
  }
}

function srtToVtt(srt) {
  const clean = srt.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const converted = clean.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2 --> $3.$4');
  return 'WEBVTT\n\n' + converted;
}

module.exports = { MediaServer, ffmpegPath, ffprobePath };
