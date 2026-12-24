/**
 * Automated end-to-end verification of UniPlay's MediaServer & FFmpeg Universal Engine.
 * Generates real video (MP4, AVI, MKV), image (PNG, TIFF, TGA), audio (MP3, FLAC, AIFF),
 * and subtitle (SRT) samples, then verifies probing, range streaming, transcoding,
 * image decoding, subtitle conversion, and token auth.
 */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { execFileSync } = require('child_process');
const { MediaServer, ffmpegPath } = require('../src/main/mediaServer');

function httpGet(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({
        status: res.statusCode,
        headers: res.headers,
        body: Buffer.concat(chunks)
      }));
    });
    req.on('error', reject);
  });
}

function gen(args) {
  execFileSync(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'pipe' });
}

async function run() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uniplay-test-'));
  console.log('Test workspace:', tmpDir);

  const server = new MediaServer();
  await server.start();
  console.log('MediaServer listening on port:', server.port);

  try {
    // 1. Synthesize test fixtures
    const mp4 = path.join(tmpDir, 'clip.mp4');
    const avi = path.join(tmpDir, 'legacy.avi');
    const mkv = path.join(tmpDir, 'cinema.mkv');
    const png = path.join(tmpDir, 'photo.png');
    const tiff = path.join(tmpDir, 'scan.tiff');
    const tga = path.join(tmpDir, 'texture.tga');
    const mp3 = path.join(tmpDir, 'track.mp3');
    const aiff = path.join(tmpDir, 'studio.aiff');
    const srt = path.join(tmpDir, 'subs.srt');

    // Video fixtures (2 seconds, 320x240)
    gen(['-f', 'lavfi', '-i', 'testsrc=duration=2:size=320x240:rate=24', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', mp4]);
    gen(['-f', 'lavfi', '-i', 'testsrc=duration=2:size=320x240:rate=24', '-f', 'lavfi', '-i', 'sine=frequency=520:duration=2', '-c:v', 'mpeg4', '-c:a', 'libmp3lame', avi]);
    gen(['-f', 'lavfi', '-i', 'testsrc=duration=2:size=320x240:rate=24', '-f', 'lavfi', '-i', 'sine=frequency=660:duration=2', '-c:v', 'mpeg2video', '-c:a', 'ac3', mkv]);

    // Image fixtures
    gen(['-f', 'lavfi', '-i', 'color=c=cyan:s=256x256:d=1', '-frames:v', '1', png]);
    gen(['-f', 'lavfi', '-i', 'color=c=violet:s=256x256:d=1', '-frames:v', '1', tiff]);
    gen(['-f', 'lavfi', '-i', 'color=c=orange:s=256x256:d=1', '-frames:v', '1', tga]);

    // Audio fixtures with tags
    gen(['-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-metadata', 'title=UniPlay Anthem', '-metadata', 'artist=UniPlay Studio', '-metadata', 'album=Universal', '-c:a', 'libmp3lame', mp3]);
    gen(['-f', 'lavfi', '-i', 'sine=frequency=880:duration=2', '-c:a', 'pcm_s16be', aiff]);

    // Subtitle fixture
    fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:02,000\nSalom, UniPlay!\n', 'utf8');

    // 2. Security check: bad token must return 403
    const badRes = await httpGet(`${server.getBaseUrl()}/raw?token=wrong&path=${encodeURIComponent(mp4)}`);
    assert.strictEqual(badRes.status, 403, 'Unauthorized token must return 403');
    console.log('[PASS] Token authentication (403 on invalid token)');

    // 3. Native MP4 probe + HTTP 206 byte-range seek
    const mp4Info = await server.probeMedia(mp4);
    assert.strictEqual(mp4Info.type, 'video');
    assert.strictEqual(mp4Info.playbackMode, 'native');
    assert.strictEqual(mp4Info.videoStreams[0].width, 320);
    const rangeRes = await httpGet(mp4Info.urls.raw, { Range: 'bytes=0-1023' });
    assert.strictEqual(rangeRes.status, 206);
    assert.strictEqual(rangeRes.body.length, 1024);
    console.log('[PASS] Native MP4 probe & HTTP 206 Range streaming');

    // 4. Legacy AVI & MPEG2+AC3 MKV -> FFmpeg universal video transcode stream + seek
    for (const file of [avi, mkv]) {
      const info = await server.probeMedia(file);
      assert.strictEqual(info.type, 'video');
      assert.strictEqual(info.playbackMode, 'ffmpeg', `${path.basename(file)} should use FFmpeg mode`);
      const streamUrl = server.buildUrl('/stream/video', { path: file, start: 0.5 });
      const res = await httpGet(streamUrl);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers['content-type'], 'video/mp4');
      assert(res.body.length > 2000, 'Transcoded fMP4 stream must contain video data');
      assert(res.body.includes(Buffer.from('ftyp')), 'Stream must contain valid MP4 ftyp atom');
      console.log(`[PASS] Universal FFmpeg video stream (${path.basename(file)} -> ${res.body.length} bytes fMP4)`);
    }

    // 5. Native PNG + Exotic TIFF & TGA images
    const pngInfo = await server.probeMedia(png);
    assert.strictEqual(pngInfo.type, 'image');
    assert.strictEqual(pngInfo.playbackMode, 'native');
    const pngRes = await httpGet(pngInfo.urls.image);
    assert.strictEqual(pngRes.status, 200);
    assert.strictEqual(pngRes.headers['content-type'], 'image/png');
    console.log('[PASS] Native PNG image serving');

    for (const imgFile of [tiff, tga]) {
      const info = await server.probeMedia(imgFile);
      assert.strictEqual(info.type, 'image');
      assert.strictEqual(info.playbackMode, 'ffmpeg');
      const res = await httpGet(info.urls.image);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers['content-type'], 'image/png');
      assert(res.body.slice(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])), 'Decoded exotic image must be valid PNG');
      console.log(`[PASS] Universal FFmpeg image decode (${path.basename(imgFile)} -> PNG ${res.body.length} bytes)`);
    }

    // 6. Native MP3 metadata + Exotic AIFF audio transcoding
    const mp3Info = await server.probeMedia(mp3);
    assert.strictEqual(mp3Info.type, 'audio');
    assert.strictEqual(mp3Info.playbackMode, 'native');
    assert.strictEqual(mp3Info.tags.title, 'UniPlay Anthem');
    assert.strictEqual(mp3Info.tags.artist, 'UniPlay Studio');
    console.log('[PASS] Native MP3 probe & metadata extraction');

    const aiffInfo = await server.probeMedia(aiff);
    assert.strictEqual(aiffInfo.type, 'audio');
    assert.strictEqual(aiffInfo.playbackMode, 'ffmpeg');
    const aiffRes = await httpGet(server.buildUrl('/stream/audio', { path: aiff, start: 0.2 }));
    assert.strictEqual(aiffRes.status, 200);
    assert.strictEqual(aiffRes.headers['content-type'], 'audio/mpeg');
    assert(aiffRes.body.length > 2000);
    console.log(`[PASS] Universal FFmpeg audio stream (studio.aiff -> MP3 ${aiffRes.body.length} bytes)`);

    // 7. Subtitle SRT -> WebVTT conversion
    const subRes = await httpGet(server.buildUrl('/subtitle', { path: srt }));
    assert.strictEqual(subRes.status, 200);
    const vtt = subRes.body.toString('utf8');
    assert(vtt.startsWith('WEBVTT') && vtt.includes('00:00:00.000 --> 00:00:02.000') && vtt.includes('Salom, UniPlay!'));
    console.log('[PASS] Subtitle SRT -> WebVTT conversion');

    console.log('\nALL MEDIA ENGINE TESTS PASSED!');
  } finally {
    server.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
