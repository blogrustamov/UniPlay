const path = require('path');

const VIDEO_NATIVE = new Set(['mp4', 'm4v', 'webm', 'ogv', 'ogg']);
const VIDEO_EXTS = new Set([
  'mp4', 'm4v', 'mkv', 'avi', 'mov', 'wmv', 'flv', 'webm', 'ogv',
  'ts', 'm2ts', 'mts', 'mpg', 'mpeg', 'mpe', '3gp', '3g2', 'vob',
  'asf', 'rm', 'rmvb', 'divx', 'xvid', 'f4v', 'mxf', 'wtv', 'dv'
]);

const IMAGE_NATIVE = new Set([
  'jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'ico', 'avif', 'apng', 'jfif'
]);
const IMAGE_EXTS = new Set([
  ...IMAGE_NATIVE,
  'heic', 'heif', 'tif', 'tiff', 'tga', 'psd', 'jp2', 'j2k', 'jxl',
  'ppm', 'pgm', 'pbm', 'pnm', 'exr', 'hdr', 'dds', 'pcx', 'sgi',
  'dng', 'cr2', 'cr3', 'nef', 'arw', 'orf', 'rw2', 'raf', 'xbm'
]);

const AUDIO_NATIVE = new Set([
  'mp3', 'wav', 'flac', 'ogg', 'oga', 'opus', 'm4a', 'aac', 'weba'
]);
const AUDIO_EXTS = new Set([
  ...AUDIO_NATIVE,
  'wma', 'aiff', 'aif', 'aifc', 'alac', 'ape', 'ac3', 'eac3', 'dts',
  'amr', 'awb', 'wv', 'mka', 'mpc', 'caf', 'au', 'snd', 'ra', 'mid', 'midi', 'dsf', 'dff'
]);

const SUBTITLE_EXTS = new Set(['srt', 'vtt', 'ass', 'ssa']);

const MIME_MAP = {
  // Video
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  ogv: 'video/ogg',
  mov: 'video/quicktime',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
  wmv: 'video/x-ms-wmv',
  flv: 'video/x-flv',
  ts: 'video/mp2t',
  // Image
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  jfif: 'image/jpeg',
  png: 'image/png',
  apng: 'image/apng',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
  avif: 'image/avif',
  // Audio
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  flac: 'audio/flac',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/opus',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  weba: 'audio/webm',
  wma: 'audio/x-ms-wma',
  aiff: 'audio/aiff',
  aif: 'audio/aiff'
};

function getExt(filePath) {
  return path.extname(filePath || '').replace(/^\./, '').toLowerCase();
}

function getMediaType(filePath) {
  const ext = getExt(filePath);
  if (IMAGE_EXTS.has(ext)) return 'image';
  if (VIDEO_EXTS.has(ext)) return 'video';
  if (AUDIO_EXTS.has(ext)) return 'audio';
  return 'unknown';
}

function isSupportedMedia(filePath) {
  return getMediaType(filePath) !== 'unknown';
}

function isNativeImage(filePath) {
  return IMAGE_NATIVE.has(getExt(filePath));
}

function isLikelyNativeVideo(filePath) {
  return VIDEO_NATIVE.has(getExt(filePath));
}

function isLikelyNativeAudio(filePath) {
  return AUDIO_NATIVE.has(getExt(filePath));
}

function getMimeType(filePath) {
  const ext = getExt(filePath);
  return MIME_MAP[ext] || 'application/octet-stream';
}

module.exports = {
  VIDEO_EXTS,
  IMAGE_EXTS,
  AUDIO_EXTS,
  SUBTITLE_EXTS,
  VIDEO_NATIVE,
  IMAGE_NATIVE,
  AUDIO_NATIVE,
  getExt,
  getMediaType,
  isSupportedMedia,
  isNativeImage,
  isLikelyNativeVideo,
  isLikelyNativeAudio,
  getMimeType
};
