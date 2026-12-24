(() => {
  const api = window.uniplay;
  const I18N = window.UNIPLAY_I18N;
  const LANG_ORDER = ['uz', 'en', 'ru'];

  const state = {
    lang: localStorage.getItem('uniplay_lang') || 'uz',
    playlist: [],
    currentIndex: -1,
    filter: 'all',
    search: '',
    currentInfo: null,
    activeType: null, // 'video' | 'image' | 'audio' | null
    volume: 100, // 0..200%
    muted: false,
    speed: 1,
    shuffle: false,
    repeat: 'off', // 'off' | 'all' | 'one'
    pinned: false,
    // FFmpeg stream seek state
    streamMode: 'native', // 'native' | 'ffmpeg'
    streamOffset: 0,
    streamAudioTrack: 0,
    streamDuration: 0,
    ffmpegFallbackAttempted: false,
    // Video aspect
    aspectIdx: 0,
    // Image transform state
    imgScale: 1,
    imgTx: 0,
    imgTy: 0,
    imgRot: 0,
    imgFlipH: 1,
    imgFlipV: 1,
    slideshowTimer: null,
    // Visualizer & EQ
    vizMode: 0, // 0: bars, 1: wave, 2: mirror
    vizRaf: null,
    audioCtx: null,
    audioGain: null,
    videoGain: null,
    analyser: null,
    eqFilters: [],
    mediaSourcesConnected: { video: false, audio: false }
  };

  const EQ_FREQS = [60, 230, 910, 3600, 14000];
  const EQ_PRESETS = {
    flat: [0, 0, 0, 0, 0],
    bass: [7, 4.5, 0, 1, 2],
    pop: [-1, 2.5, 4, 2, -1],
    rock: [5, 2, -1.5, 3, 5.5],
    vocal: [-2, 0, 4.5, 3.5, 0.5],
    electronic: [5.5, 3, 0, 3.5, 5]
  };
  const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];
  const ASPECTS = ['', 'aspect-cover', 'aspect-fill'];

  // DOM helpers
  const $ = (id) => document.getElementById(id);
  const el = {
    titlebar: $('titlebar'),
    currentTitle: $('currentTitle'),
    currentBadge: $('currentBadge'),
    btnOpenFiles: $('btnOpenFiles'),
    btnOpenFolder: $('btnOpenFolder'),
    btnLang: $('btnLang'),
    btnPin: $('btnPin'),
    btnInfo: $('btnInfo'),
    btnShortcuts: $('btnShortcuts'),
    btnTogglePlaylist: $('btnTogglePlaylist'),
    btnMin: $('btnMin'),
    btnMax: $('btnMax'),
    btnClose: $('btnClose'),
    welcomeView: $('welcomeView'),
    welcomeOpenFiles: $('welcomeOpenFiles'),
    welcomeOpenFolder: $('welcomeOpenFolder'),
    videoView: $('videoView'),
    videoContainer: $('videoContainer'),
    videoEl: $('videoEl'),
    videoCenterFlash: $('videoCenterFlash'),
    videoHud: $('videoHud'),
    vTimeCur: $('vTimeCur'),
    vTimeDur: $('vTimeDur'),
    vSeekWrap: $('vSeekWrap'),
    vSeekFill: $('vSeekFill'),
    vSeek: $('vSeek'),
    vSeekTooltip: $('vSeekTooltip'),
    vPrev: $('vPrev'),
    vPlay: $('vPlay'),
    vPlayIcon: $('vPlayIcon'),
    vNext: $('vNext'),
    vMute: $('vMute'),
    vVol: $('vVol'),
    vVolPct: $('vVolPct'),
    vSubBtn: $('vSubBtn'),
    vSubMenu: $('vSubMenu'),
    vAudioTrackBtn: $('vAudioTrackBtn'),
    vAudioTrackMenu: $('vAudioTrackMenu'),
    vSpeedBtn: $('vSpeedBtn'),
    vSpeedMenu: $('vSpeedMenu'),
    vAspectBtn: $('vAspectBtn'),
    vScreenshotBtn: $('vScreenshotBtn'),
    vPipBtn: $('vPipBtn'),
    vFullscreenBtn: $('vFullscreenBtn'),
    imageView: $('imageView'),
    imgCanvas: $('imgCanvas'),
    imgEl: $('imgEl'),
    imgPrevBtn: $('imgPrevBtn'),
    imgNextBtn: $('imgNextBtn'),
    imgZoomOut: $('imgZoomOut'),
    imgZoomPct: $('imgZoomPct'),
    imgZoomIn: $('imgZoomIn'),
    imgFit: $('imgFit'),
    imgOneToOne: $('imgOneToOne'),
    imgRotL: $('imgRotL'),
    imgRotR: $('imgRotR'),
    imgFlipH: $('imgFlipH'),
    imgFlipV: $('imgFlipV'),
    imgSlideshow: $('imgSlideshow'),
    imgFilterBtn: $('imgFilterBtn'),
    imgFilterMenu: $('imgFilterMenu'),
    fBright: $('fBright'),
    fContrast: $('fContrast'),
    fSat: $('fSat'),
    fGray: $('fGray'),
    fReset: $('fReset'),
    imgFullscreenBtn: $('imgFullscreenBtn'),
    imgFilmstrip: $('imgFilmstrip'),
    audioView: $('audioView'),
    audioEl: $('audioEl'),
    vinylWrap: $('vinylWrap'),
    albumArtImg: $('albumArtImg'),
    albumArtFallback: $('albumArtFallback'),
    audioTrackTitle: $('audioTrackTitle'),
    audioTrackArtist: $('audioTrackArtist'),
    audioTrackAlbum: $('audioTrackAlbum'),
    audioTechBadges: $('audioTechBadges'),
    visualizerCanvas: $('visualizerCanvas'),
    vizModeBtn: $('vizModeBtn'),
    eqToggleBtn: $('eqToggleBtn'),
    eqPanel: $('eqPanel'),
    aTimeCur: $('aTimeCur'),
    aTimeDur: $('aTimeDur'),
    aSeekFill: $('aSeekFill'),
    aSeek: $('aSeek'),
    aShuffle: $('aShuffle'),
    aPrev: $('aPrev'),
    aPlay: $('aPlay'),
    aPlayIcon: $('aPlayIcon'),
    aNext: $('aNext'),
    aRepeat: $('aRepeat'),
    aSpeedBtn: $('aSpeedBtn'),
    aSpeedMenu: $('aSpeedMenu'),
    aMute: $('aMute'),
    aVol: $('aVol'),
    aVolPct: $('aVolPct'),
    playlistSidebar: $('playlistSidebar'),
    playlistCount: $('playlistCount'),
    playlistSearch: $('playlistSearch'),
    playlistItems: $('playlistItems'),
    plAddBtn: $('plAddBtn'),
    plClearBtn: $('plClearBtn'),
    loadingOverlay: $('loadingOverlay'),
    loadingText: $('loadingText'),
    toast: $('toast'),
    dropOverlay: $('dropOverlay'),
    infoModal: $('infoModal'),
    infoBody: $('infoBody'),
    btnRevealFolder: $('btnRevealFolder'),
    shortcutsModal: $('shortcutsModal')
  };

  function t(key) {
    const dict = I18N[state.lang] || I18N.uz;
    return dict[key] || I18N.en[key] || key;
  }

  function applyI18n() {
    document.querySelectorAll('[data-i18n]').forEach((node) => {
      node.textContent = t(node.getAttribute('data-i18n'));
    });
    document.querySelectorAll('[data-i18n-title]').forEach((node) => {
      node.title = t(node.getAttribute('data-i18n-title'));
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
      node.placeholder = t(node.getAttribute('data-i18n-placeholder'));
    });
    el.btnLang.textContent = state.lang.toUpperCase();
    renderPlaylist();
  }

  let toastTimer = null;
  function showToast(msg, ms = 2200) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add('hidden'), ms);
  }

  function setLoading(show, text) {
    el.loadingText.textContent = text || t('loadingMedia');
    el.loadingOverlay.classList.toggle('hidden', !show);
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const s = Math.floor(sec);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    return `${m}:${String(r).padStart(2, '0')}`;
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = 0;
    let val = bytes;
    while (val >= 1024 && i < units.length - 1) {
      val /= 1024;
      i++;
    }
    return `${val.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  }

  function playIconSvg(isPlaying) {
    return isPlaying
      ? '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>'
      : '<path d="M8 5v14l11-7z"/>';
  }

  function closeAllMenus() {
    [el.vSubMenu, el.vAudioTrackMenu, el.vSpeedMenu, el.aSpeedMenu, el.imgFilterMenu].forEach((m) => {
      if (m) m.classList.add('hidden');
    });
  }

  // ==================== WEB AUDIO ENGINE (BOOST + EQ + VISUALIZER) ====================
  function ensureAudioContext() {
    if (!state.audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      state.audioCtx = new AC();

      state.analyser = state.audioCtx.createAnalyser();
      state.analyser.fftSize = 256;
      state.analyser.smoothingTimeConstant = 0.82;

      state.eqFilters = EQ_FREQS.map((freq, idx) => {
        const f = state.audioCtx.createBiquadFilter();
        f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQS.length - 1 ? 'highshelf' : 'peaking';
        f.frequency.value = freq;
        f.Q.value = 1.0;
        f.gain.value = 0;
        return f;
      });

      state.audioGain = state.audioCtx.createGain();
      state.videoGain = state.audioCtx.createGain();

      // Chain for audio: source -> eqFilters -> audioGain -> analyser -> destination
      for (let i = 0; i < state.eqFilters.length - 1; i++) {
        state.eqFilters[i].connect(state.eqFilters[i + 1]);
      }
      state.eqFilters[state.eqFilters.length - 1].connect(state.audioGain);
      state.audioGain.connect(state.analyser);
      state.analyser.connect(state.audioCtx.destination);

      // Chain for video: source -> videoGain -> destination
      state.videoGain.connect(state.audioCtx.destination);
    }

    if (state.audioCtx.state === 'suspended') {
      state.audioCtx.resume().catch(() => {});
    }

    if (!state.mediaSourcesConnected.audio) {
      try {
        const src = state.audioCtx.createMediaElementSource(el.audioEl);
        src.connect(state.eqFilters[0]);
        state.mediaSourcesConnected.audio = true;
      } catch (_) {}
    }

    if (!state.mediaSourcesConnected.video) {
      try {
        const src = state.audioCtx.createMediaElementSource(el.videoEl);
        src.connect(state.videoGain);
        state.mediaSourcesConnected.video = true;
      } catch (_) {}
    }
    applyVolume();
  }

  function applyVolume() {
    const pct = state.muted ? 0 : state.volume;
    const gainVal = pct / 100;
    if (state.audioGain) state.audioGain.gain.value = gainVal;
    if (state.videoGain) state.videoGain.gain.value = gainVal;
    // Also keep native volume synced for <= 100% fallback
    el.videoEl.volume = Math.min(1, gainVal);
    el.audioEl.volume = Math.min(1, gainVal);
    el.videoEl.muted = state.muted;
    el.audioEl.muted = state.muted;

    el.vVol.value = state.muted ? 0 : state.volume;
    el.aVol.value = state.muted ? 0 : state.volume;
    el.vVolPct.textContent = `${pct}%`;
    el.aVolPct.textContent = `${pct}%`;
  }

  function setVolume(val) {
    state.volume = Math.max(0, Math.min(200, Math.round(val)));
    state.muted = state.volume === 0;
    ensureAudioContext();
    applyVolume();
  }

  function toggleMute() {
    state.muted = !state.muted;
    if (!state.muted && state.volume === 0) state.volume = 100;
    applyVolume();
    showToast(state.muted ? 'Mute · 0%' : `${state.volume}%`, 1100);
  }

  function setSpeed(spd) {
    state.speed = spd;
    el.videoEl.playbackRate = spd;
    el.audioEl.playbackRate = spd;
    el.vSpeedBtn.textContent = `${spd}x`;
    el.aSpeedBtn.textContent = `${spd}x`;
    renderSpeedMenus();
  }

  // ==================== PLAYLIST MANAGEMENT ====================
  async function openPaths(rawPaths, append = false) {
    if (!rawPaths || !rawPaths.length) return;
    const { items, focusPath } = await api.resolvePaths(rawPaths);
    if (!items || !items.length) {
      showToast(t('unsupportedError'));
      return;
    }

    if (append && state.playlist.length > 0) {
      const existing = new Set(state.playlist.map((i) => i.filePath));
      const added = items.filter((i) => !existing.has(i.filePath));
      const startIndex = state.playlist.length;
      state.playlist.push(...added);
      renderPlaylist();
      if (state.currentIndex === -1 && state.playlist.length > 0) {
        playIndex(0);
      } else if (added.length > 0 && rawPaths.length === 1) {
        playIndex(startIndex);
      }
    } else {
      state.playlist = items;
      renderPlaylist();
      const idx = focusPath ? items.findIndex((i) => i.filePath === focusPath) : 0;
      playIndex(idx >= 0 ? idx : 0);
    }
  }

  function getFilteredPlaylist() {
    const q = state.search.trim().toLowerCase();
    return state.playlist
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => {
        if (state.filter !== 'all' && item.type !== state.filter) return false;
        if (q && !item.name.toLowerCase().includes(q)) return false;
        return true;
      });
  }

  function renderPlaylist() {
    const list = getFilteredPlaylist();
    el.playlistCount.textContent = String(state.playlist.length);
    if (list.length === 0) {
      el.playlistItems.innerHTML = `<div class="pl-empty">${t('emptyPlaylist')}</div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    for (const { item, idx } of list) {
      const row = document.createElement('div');
      row.className = `pl-item${idx === state.currentIndex ? ' active' : ''}`;
      row.innerHTML = `
        <span class="pl-dot"></span>
        <div class="pl-info">
          <div class="pl-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div>
          <div class="pl-sub">${escapeHtml(item.ext || item.type)} · ${formatBytes(item.size)}</div>
        </div>
        <button class="pl-remove" title="Remove">✕</button>
      `;
      row.addEventListener('click', (e) => {
        if (e.target.classList.contains('pl-remove')) {
          e.stopPropagation();
          removePlaylistItem(idx);
          return;
        }
        playIndex(idx);
      });
      frag.appendChild(row);
    }
    el.playlistItems.innerHTML = '';
    el.playlistItems.appendChild(frag);
  }

  function removePlaylistItem(idx) {
    state.playlist.splice(idx, 1);
    if (state.playlist.length === 0) {
      stopAllMedia();
      state.currentIndex = -1;
      showView('welcome');
    } else if (idx === state.currentIndex) {
      playIndex(Math.min(idx, state.playlist.length - 1));
    } else if (idx < state.currentIndex) {
      state.currentIndex--;
    }
    renderPlaylist();
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (m) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  // ==================== MEDIA LOADING & PLAYBACK ====================
  function stopAllMedia() {
    stopSlideshow();
    stopVisualizer();
    el.videoEl.pause();
    el.videoEl.removeAttribute('src');
    el.videoEl.load();
    clearVideoTracks();
    el.audioEl.pause();
    el.audioEl.removeAttribute('src');
    el.audioEl.load();
    el.vinylWrap.classList.remove('playing');
    el.currentTitle.textContent = 'UniPlay';
    el.currentBadge.classList.add('hidden');
    state.currentInfo = null;
    state.activeType = null;
  }

  function showView(viewName) {
    el.welcomeView.classList.toggle('hidden', viewName !== 'welcome');
    el.videoView.classList.toggle('hidden', viewName !== 'video');
    el.imageView.classList.toggle('hidden', viewName !== 'image');
    el.audioView.classList.toggle('hidden', viewName !== 'audio');
  }

  async function playIndex(idx) {
    if (idx < 0 || idx >= state.playlist.length) return;
    const item = state.playlist[idx];
    state.currentIndex = idx;
    renderPlaylist();
    stopAllMedia();
    setLoading(true);

    try {
      const info = await api.probeMedia(item.filePath);
      state.currentInfo = info;
      state.activeType = info.type;
      state.streamMode = info.playbackMode;
      state.streamOffset = 0;
      state.streamAudioTrack = 0;
      state.streamDuration = info.duration || 0;
      state.ffmpegFallbackAttempted = false;

      // Update header
      el.currentTitle.textContent = info.name;
      const badgeParts = [info.ext.toUpperCase()];
      if (info.videoStreams[0] && info.videoStreams[0].height) {
        badgeParts.push(`${info.videoStreams[0].height}p`);
      }
      if (info.playbackMode === 'ffmpeg') badgeParts.push('FFMPEG');
      el.currentBadge.textContent = badgeParts.join(' · ');
      el.currentBadge.classList.toggle('ffmpeg', info.playbackMode === 'ffmpeg');
      el.currentBadge.classList.remove('hidden');

      if (info.type === 'video') {
        await loadVideo(info);
      } else if (info.type === 'image') {
        await loadImage(info);
      } else if (info.type === 'audio') {
        await loadAudio(info);
      } else {
        setLoading(false);
        showToast(t('unsupportedError'));
      }
    } catch (err) {
      console.error('Failed to open media:', err);
      setLoading(false);
      showToast(`${t('unsupportedError')}: ${item.name}`);
    }
  }

  function playNext(step = 1) {
    if (state.playlist.length === 0) return;
    if (state.shuffle && state.playlist.length > 1) {
      let nextIdx = state.currentIndex;
      while (nextIdx === state.currentIndex) {
        nextIdx = Math.floor(Math.random() * state.playlist.length);
      }
      playIndex(nextIdx);
      return;
    }
    const nextIdx = (state.currentIndex + step + state.playlist.length) % state.playlist.length;
    playIndex(nextIdx);
  }

  // ==================== VIDEO PLAYER ====================
  function clearVideoTracks() {
    el.videoEl.querySelectorAll('track').forEach((tr) => tr.remove());
  }

  async function loadVideo(info, startSec = 0, forceFfmpeg = false) {
    showView('video');
    ensureAudioContext();

    if (forceFfmpeg) {
      state.streamMode = 'ffmpeg';
      el.currentBadge.textContent = `${info.ext.toUpperCase()} · FFMPEG`;
      el.currentBadge.classList.add('ffmpeg');
    }

    let srcUrl;
    if (state.streamMode === 'ffmpeg') {
      state.streamOffset = startSec;
      srcUrl = await api.buildMediaUrl('/stream/video', {
        path: info.filePath,
        start: startSec,
        audioTrack: state.streamAudioTrack,
        forceTranscode: forceFfmpeg ? 1 : 0
      });
    } else {
      state.streamOffset = 0;
      srcUrl = info.urls.raw;
    }

    renderVideoAudioTracks(info);
    renderVideoSubMenu(info);

    el.videoEl.src = srcUrl;
    el.videoEl.playbackRate = state.speed;
    el.vTimeDur.textContent = formatTime(getVideoDuration());

    try {
      await el.videoEl.play();
    } catch (_) {}
    setLoading(false);
    resetHudIdle();
  }

  function getVideoDuration() {
    if (state.streamMode === 'ffmpeg' && state.streamDuration > 0) {
      return state.streamDuration;
    }
    if (Number.isFinite(el.videoEl.duration) && el.videoEl.duration > 0) {
      return el.videoEl.duration;
    }
    return state.streamDuration || 0;
  }

  function getVideoCurrentTime() {
    return (state.streamMode === 'ffmpeg' ? state.streamOffset : 0) + (el.videoEl.currentTime || 0);
  }

  async function seekVideo(targetSec) {
    const dur = getVideoDuration();
    const clamped = Math.max(0, Math.min(dur || targetSec, targetSec));
    if (state.streamMode === 'ffmpeg' && state.currentInfo) {
      setLoading(true);
      await loadVideo(state.currentInfo, clamped, state.ffmpegFallbackAttempted);
    } else {
      el.videoEl.currentTime = clamped;
    }
  }

  function renderVideoAudioTracks(info) {
    if (!info.audioStreams || info.audioStreams.length <= 1) {
      el.vAudioTrackBtn.classList.add('hidden');
      return;
    }
    el.vAudioTrackBtn.classList.remove('hidden');
    el.vAudioTrackMenu.innerHTML = '';
    info.audioStreams.forEach((track, i) => {
      const btn = document.createElement('button');
      btn.className = `menu-item${i === state.streamAudioTrack ? ' active' : ''}`;
      const label = [track.title || `Track ${i + 1}`, track.language, track.codec.toUpperCase()].filter(Boolean).join(' · ');
      btn.textContent = label;
      btn.onclick = async () => {
        closeAllMenus();
        state.streamAudioTrack = i;
        state.streamMode = 'ffmpeg';
        const cur = getVideoCurrentTime();
        setLoading(true);
        await loadVideo(info, cur, false);
        showToast(`${t('audioTrack')}: ${label}`);
      };
      el.vAudioTrackMenu.appendChild(btn);
    });
  }

  function renderVideoSubMenu(info) {
    el.vSubMenu.innerHTML = '';
    const offBtn = document.createElement('button');
    offBtn.className = 'menu-item';
    offBtn.textContent = t('subtitleOff');
    offBtn.onclick = () => {
      closeAllMenus();
      clearVideoTracks();
      showToast(t('subtitleOff'));
    };
    el.vSubMenu.appendChild(offBtn);

    if (info.subtitleStreams && info.subtitleStreams.length > 0) {
      info.subtitleStreams.forEach((sub, i) => {
        const btn = document.createElement('button');
        btn.className = 'menu-item';
        const label = [sub.title || `Subtitle ${i + 1}`, sub.language].filter(Boolean).join(' · ');
        btn.textContent = label;
        btn.onclick = async () => {
          closeAllMenus();
          const url = await api.buildMediaUrl('/subtitle', { path: info.filePath, track: i });
          attachSubtitle(url, label);
        };
        el.vSubMenu.appendChild(btn);
      });
    }

    const loadBtn = document.createElement('button');
    loadBtn.className = 'menu-item';
    loadBtn.textContent = `+ ${t('loadSubtitle')}`;
    loadBtn.onclick = async () => {
      closeAllMenus();
      const sub = await api.openSubtitleDialog();
      if (sub) attachSubtitle(sub.url, sub.name);
    };
    el.vSubMenu.appendChild(loadBtn);
  }

  function attachSubtitle(url, label) {
    clearVideoTracks();
    const track = document.createElement('track');
    track.kind = 'subtitles';
    track.label = label;
    track.src = url;
    track.default = true;
    el.videoEl.appendChild(track);
    if (el.videoEl.textTracks[0]) {
      el.videoEl.textTracks[0].mode = 'showing';
    }
    showToast(`${t('subtitles')}: ${label}`);
  }

  async function captureScreenshot() {
    if (state.activeType !== 'video' || !el.videoEl.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = el.videoEl.videoWidth;
    canvas.height = el.videoEl.videoHeight;
    canvas.getContext('2d').drawImage(el.videoEl, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');
    const baseName = state.currentInfo ? state.currentInfo.name.replace(/\.[^.]+$/, '') : 'frame';
    const res = await api.saveScreenshot(dataUrl, `${baseName}-${Date.now()}.png`);
    if (res && res.saved) {
      showToast(t('screenshotSaved'));
    }
  }

  function flashVideoCenter(symbol) {
    el.videoCenterFlash.textContent = symbol;
    el.videoCenterFlash.classList.remove('hidden');
    el.videoCenterFlash.style.animation = 'none';
    void el.videoCenterFlash.offsetWidth;
    el.videoCenterFlash.style.animation = '';
  }

  let hudTimer = null;
  function resetHudIdle() {
    el.videoView.classList.remove('hud-hidden');
    clearTimeout(hudTimer);
    if (!el.videoEl.paused) {
      hudTimer = setTimeout(() => {
        if (!el.videoEl.paused && state.activeType === 'video') {
          el.videoView.classList.add('hud-hidden');
        }
      }, 2800);
    }
  }

  // Video element events + smart automatic FFmpeg fallback!
  el.videoEl.addEventListener('error', async () => {
    if (state.activeType !== 'video' || !state.currentInfo) return;
    if (!state.ffmpegFallbackAttempted) {
      state.ffmpegFallbackAttempted = true;
      showToast(t('transcodingNote'), 3000);
      setLoading(true, t('transcodingNote'));
      await loadVideo(state.currentInfo, 0, true);
    } else {
      setLoading(false);
      showToast(t('unsupportedError'));
    }
  });

  el.videoEl.addEventListener('play', () => {
    el.vPlayIcon.innerHTML = playIconSvg(true);
    resetHudIdle();
  });
  el.videoEl.addEventListener('pause', () => {
    el.vPlayIcon.innerHTML = playIconSvg(false);
    el.videoView.classList.remove('hud-hidden');
  });
  el.videoEl.addEventListener('timeupdate', () => {
    const dur = getVideoDuration();
    const cur = getVideoCurrentTime();
    el.vTimeCur.textContent = formatTime(cur);
    el.vTimeDur.textContent = formatTime(dur);
    if (dur > 0) {
      const pct = Math.min(100, (cur / dur) * 100);
      el.vSeekFill.style.width = `${pct}%`;
      el.vSeek.value = String(Math.round(pct * 10));
    }
  });
  el.videoEl.addEventListener('ended', () => {
    if (state.repeat === 'one') {
      seekVideo(0);
      el.videoEl.play().catch(() => {});
    } else if (state.repeat === 'all' || state.currentIndex < state.playlist.length - 1) {
      playNext(1);
    }
  });

  // ==================== IMAGE VIEWER ====================
  function resetImageTransform() {
    state.imgScale = 1;
    state.imgTx = 0;
    state.imgTy = 0;
    state.imgRot = 0;
    state.imgFlipH = 1;
    state.imgFlipV = 1;
    applyImageTransform();
  }

  function applyImageTransform() {
    el.imgEl.style.transform = `translate(${state.imgTx}px, ${state.imgTy}px) scale(${state.imgScale * state.imgFlipH}, ${state.imgScale * state.imgFlipV}) rotate(${state.imgRot}deg)`;
    el.imgZoomPct.textContent = `${Math.round(state.imgScale * 100)}%`;
  }

  function applyImageFilters() {
    el.imgEl.style.filter = `brightness(${el.fBright.value}%) contrast(${el.fContrast.value}%) saturate(${el.fSat.value}%) grayscale(${el.fGray.value}%)`;
  }

  function resetImageFilters() {
    el.fBright.value = 100;
    el.fContrast.value = 100;
    el.fSat.value = 100;
    el.fGray.value = 0;
    applyImageFilters();
  }

  async function loadImage(info) {
    showView('image');
    resetImageTransform();
    resetImageFilters();

    el.imgEl.onload = () => {
      setLoading(false);
      // Update resolution badge for native images
      if (el.imgEl.naturalWidth) {
        el.currentBadge.textContent = `${info.ext.toUpperCase()} · ${el.imgEl.naturalWidth}×${el.imgEl.naturalHeight}`;
      }
    };
    el.imgEl.onerror = () => {
      setLoading(false);
      showToast(t('unsupportedError'));
    };

    el.imgEl.src = info.urls.image;
    renderFilmstrip();
  }

  async function renderFilmstrip() {
    const images = state.playlist
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => item.type === 'image');

    if (images.length <= 1) {
      el.imgFilmstrip.classList.add('hidden');
      return;
    }

    el.imgFilmstrip.classList.remove('hidden');
    // Render up to 80 nearby thumbnails for performance
    const pos = images.findIndex((x) => x.idx === state.currentIndex);
    const start = Math.max(0, pos - 30);
    const slice = images.slice(start, start + 60);

    el.imgFilmstrip.innerHTML = '';
    for (const { item, idx } of slice) {
      const img = document.createElement('img');
      img.className = `film-thumb${idx === state.currentIndex ? ' active' : ''}`;
      img.loading = 'lazy';
      img.title = item.name;
      img.src = await api.buildMediaUrl('/image', { path: item.filePath });
      img.onclick = () => playIndex(idx);
      el.imgFilmstrip.appendChild(img);
    }
    const activeThumb = el.imgFilmstrip.querySelector('.film-thumb.active');
    if (activeThumb) activeThumb.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  function toggleSlideshow() {
    if (state.slideshowTimer) {
      stopSlideshow();
      showToast(`${t('slideshow')}: OFF`);
    } else {
      el.imgSlideshow.classList.add('active');
      showToast(`${t('slideshow')}: ON (3s)`);
      state.slideshowTimer = setInterval(() => {
        if (state.activeType !== 'image') return stopSlideshow();
        navigateImage(1);
      }, 3000);
    }
  }

  function stopSlideshow() {
    if (state.slideshowTimer) {
      clearInterval(state.slideshowTimer);
      state.slideshowTimer = null;
    }
    el.imgSlideshow.classList.remove('active');
  }

  function navigateImage(dir) {
    const images = state.playlist
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => item.type === 'image');
    if (images.length <= 1) return playNext(dir);
    const curPos = images.findIndex((x) => x.idx === state.currentIndex);
    const nextPos = (curPos + dir + images.length) % images.length;
    playIndex(images[nextPos].idx);
  }

  // Pan & Wheel Zoom for images
  let imgDragging = false;
  let imgDragStartX = 0;
  let imgDragStartY = 0;
  el.imgCanvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    imgDragging = true;
    imgDragStartX = e.clientX - state.imgTx;
    imgDragStartY = e.clientY - state.imgTy;
    el.imgCanvas.classList.add('dragging');
  });
  window.addEventListener('mousemove', (e) => {
    if (!imgDragging) return;
    state.imgTx = e.clientX - imgDragStartX;
    state.imgTy = e.clientY - imgDragStartY;
    applyImageTransform();
  });
  window.addEventListener('mouseup', () => {
    imgDragging = false;
    el.imgCanvas.classList.remove('dragging');
  });
  el.imgCanvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    state.imgScale = Math.max(0.1, Math.min(12, state.imgScale * factor));
    applyImageTransform();
  }, { passive: false });
  el.imgCanvas.addEventListener('dblclick', () => {
    if (Math.abs(state.imgScale - 1) < 0.05) {
      state.imgScale = 2;
    } else {
      resetImageTransform();
    }
    applyImageTransform();
  });

  // ==================== MUSIC / AUDIO PLAYER ====================
  async function loadAudio(info, startSec = 0, forceFfmpeg = false) {
    showView('audio');
    ensureAudioContext();

    if (forceFfmpeg) {
      state.streamMode = 'ffmpeg';
      el.currentBadge.textContent = `${info.ext.toUpperCase()} · FFMPEG`;
      el.currentBadge.classList.add('ffmpeg');
    }

    const title = info.tags.title || info.name.replace(/\.[^.]+$/, '');
    const artist = info.tags.artist || t('unknownArtist');
    const album = info.tags.album || '';

    el.audioTrackTitle.textContent = title;
    el.audioTrackArtist.textContent = artist;
    el.audioTrackAlbum.textContent = [album, info.tags.date].filter(Boolean).join(' · ');

    // Tech badges
    const a0 = info.audioStreams[0];
    const badges = [info.ext.toUpperCase()];
    if (a0 && a0.codec) badges.push(a0.codec.toUpperCase());
    if (a0 && a0.sampleRate) badges.push(`${(a0.sampleRate / 1000).toFixed(1)} kHz`);
    if (info.bitRate) badges.push(`${Math.round(info.bitRate / 1000)} kbps`);
    if (a0 && a0.channels) badges.push(a0.channels === 2 ? 'Stereo' : `${a0.channels}ch`);
    el.audioTechBadges.innerHTML = badges.map((b) => `<span class="tech-badge">${escapeHtml(b)}</span>`).join('');

    // Album art
    if (info.urls.artwork) {
      el.albumArtImg.onload = () => {
        el.albumArtImg.classList.remove('hidden');
        el.albumArtFallback.classList.add('hidden');
      };
      el.albumArtImg.onerror = () => {
        el.albumArtImg.classList.add('hidden');
        el.albumArtFallback.classList.remove('hidden');
      };
      el.albumArtImg.src = info.urls.artwork;
    } else {
      el.albumArtImg.classList.add('hidden');
      el.albumArtFallback.classList.remove('hidden');
    }

    let srcUrl;
    if (state.streamMode === 'ffmpeg') {
      state.streamOffset = startSec;
      srcUrl = await api.buildMediaUrl('/stream/audio', { path: info.filePath, start: startSec });
    } else {
      state.streamOffset = 0;
      srcUrl = info.urls.raw;
    }

    el.audioEl.src = srcUrl;
    el.audioEl.playbackRate = state.speed;
    el.aTimeDur.textContent = formatTime(getAudioDuration());

    try {
      await el.audioEl.play();
    } catch (_) {}
    setLoading(false);
    startVisualizer();
  }

  function getAudioDuration() {
    if (state.streamMode === 'ffmpeg' && state.streamDuration > 0) return state.streamDuration;
    if (Number.isFinite(el.audioEl.duration) && el.audioEl.duration > 0) return el.audioEl.duration;
    return state.streamDuration || 0;
  }

  function getAudioCurrentTime() {
    return (state.streamMode === 'ffmpeg' ? state.streamOffset : 0) + (el.audioEl.currentTime || 0);
  }

  async function seekAudio(targetSec) {
    const dur = getAudioDuration();
    const clamped = Math.max(0, Math.min(dur || targetSec, targetSec));
    if (state.streamMode === 'ffmpeg' && state.currentInfo) {
      setLoading(true);
      await loadAudio(state.currentInfo, clamped, true);
    } else {
      el.audioEl.currentTime = clamped;
    }
  }

  el.audioEl.addEventListener('error', async () => {
    if (state.activeType !== 'audio' || !state.currentInfo) return;
    if (!state.ffmpegFallbackAttempted) {
      state.ffmpegFallbackAttempted = true;
      showToast(t('transcodingNote'), 2600);
      setLoading(true, t('transcodingNote'));
      await loadAudio(state.currentInfo, 0, true);
    } else {
      setLoading(false);
      showToast(t('unsupportedError'));
    }
  });
  el.audioEl.addEventListener('play', () => {
    el.aPlayIcon.innerHTML = playIconSvg(true);
    el.vinylWrap.classList.add('playing');
    startVisualizer();
  });
  el.audioEl.addEventListener('pause', () => {
    el.aPlayIcon.innerHTML = playIconSvg(false);
    el.vinylWrap.classList.remove('playing');
  });
  el.audioEl.addEventListener('timeupdate', () => {
    const dur = getAudioDuration();
    const cur = getAudioCurrentTime();
    el.aTimeCur.textContent = formatTime(cur);
    el.aTimeDur.textContent = formatTime(dur);
    if (dur > 0) {
      const pct = Math.min(100, (cur / dur) * 100);
      el.aSeekFill.style.width = `${pct}%`;
      el.aSeek.value = String(Math.round(pct * 10));
    }
  });
  el.audioEl.addEventListener('ended', () => {
    if (state.repeat === 'one') {
      seekAudio(0);
      el.audioEl.play().catch(() => {});
    } else if (state.repeat === 'all' || state.currentIndex < state.playlist.length - 1 || state.shuffle) {
      playNext(1);
    }
  });

  // Real-time Spectrum Visualizer
  function startVisualizer() {
    if (state.vizRaf) cancelAnimationFrame(state.vizRaf);
    const canvas = el.visualizerCanvas;
    const ctx = canvas.getContext('2d');
    const bufLen = state.analyser ? state.analyser.frequencyBinCount : 128;
    const freqData = new Uint8Array(bufLen);
    const timeData = new Uint8Array(bufLen);

    function draw() {
      state.vizRaf = requestAnimationFrame(draw);
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (!state.analyser) return;

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, 'rgba(245, 245, 247, 0.92)');
      grad.addColorStop(1, 'rgba(245, 245, 247, 0.24)');

      if (state.vizMode === 0) {
        // Minimal precision studio bars
        state.analyser.getByteFrequencyData(freqData);
        const bars = 68;
        const gap = 4;
        const barW = (w - gap * (bars - 1)) / bars;
        ctx.fillStyle = grad;
        for (let i = 0; i < bars; i++) {
          const val = freqData[i] / 255;
          const bh = Math.max(2, val * (h - 14));
          const x = i * (barW + gap);
          const y = h - bh;
          ctx.beginPath();
          ctx.roundRect(x, y, barW, bh, 2);
          ctx.fill();
        }
      } else if (state.vizMode === 1) {
        // Fine studio oscilloscope line
        state.analyser.getByteTimeDomainData(timeData);
        ctx.lineWidth = 1.75;
        ctx.strokeStyle = 'rgba(245, 245, 247, 0.88)';
        ctx.beginPath();
        const sliceW = w / bufLen;
        for (let i = 0; i < bufLen; i++) {
          const v = timeData[i] / 128.0;
          const y = (v * h) / 2;
          if (i === 0) ctx.moveTo(0, y);
          else ctx.lineTo(i * sliceW, y);
        }
        ctx.stroke();
      } else {
        // Symmetric precision mirror meter
        state.analyser.getByteFrequencyData(freqData);
        const bars = 60;
        const barW = w / bars - 3;
        ctx.fillStyle = 'rgba(245, 245, 247, 0.82)';
        for (let i = 0; i < bars; i++) {
          const val = freqData[i] / 255;
          const bh = Math.max(1.5, val * (h * 0.44));
          const x = i * (barW + 3);
          ctx.beginPath();
          ctx.roundRect(x, h / 2 - bh, barW, bh * 2, 2);
          ctx.fill();
        }
      }
    }
    draw();
  }

  function stopVisualizer() {
    if (state.vizRaf) {
      cancelAnimationFrame(state.vizRaf);
      state.vizRaf = null;
    }
  }

  // ==================== SPEED & INFO & MODALS ====================
  function renderSpeedMenus() {
    [el.vSpeedMenu, el.aSpeedMenu].forEach((menu) => {
      menu.innerHTML = '';
      SPEEDS.forEach((s) => {
        const btn = document.createElement('button');
        btn.className = `menu-item${s === state.speed ? ' active' : ''}`;
        btn.textContent = `${s}x`;
        btn.onclick = () => {
          closeAllMenus();
          setSpeed(s);
          showToast(`${t('speed')}: ${s}x`);
        };
        menu.appendChild(btn);
      });
    });
  }

  function openInfoModal() {
    const info = state.currentInfo;
    if (!info) return;
    const rows = [
      [t('infoFile'), info.name],
      [t('infoType'), info.type.toUpperCase()],
      [t('infoFormat'), info.formatName],
      [t('infoSize'), formatBytes(info.size)]
    ];
    if (info.duration) rows.push([t('infoDuration'), formatTime(info.duration)]);
    if (info.videoStreams[0]) {
      const v = info.videoStreams[0];
      rows.push([t('infoResolution'), `${v.width} × ${v.height}${v.fps ? ` @ ${v.fps} fps` : ''}`]);
      rows.push([t('infoVideoCodec'), v.codec.toUpperCase()]);
    } else if (info.type === 'image' && el.imgEl.naturalWidth) {
      rows.push([t('infoResolution'), `${el.imgEl.naturalWidth} × ${el.imgEl.naturalHeight}`]);
    }
    if (info.audioStreams[0]) {
      const a = info.audioStreams[0];
      rows.push([t('infoAudioCodec'), `${a.codec.toUpperCase()}${a.sampleRate ? ` · ${a.sampleRate} Hz` : ''} · ${a.channels}ch`]);
    }
    if (info.bitRate) rows.push([t('infoBitrate'), `${Math.round(info.bitRate / 1000)} kbps`]);
    rows.push([t('infoEngine'), state.streamMode === 'ffmpeg' ? t('engineFfmpeg') : t('engineNative')]);
    rows.push([t('infoPath'), info.filePath]);

    el.infoBody.innerHTML = rows.map(([k, v]) => `
      <div class="info-row">
        <span class="info-key">${escapeHtml(k)}</span>
        <span class="info-val">${escapeHtml(v)}</span>
      </div>
    `).join('');
    el.infoModal.classList.remove('hidden');
  }

  // ==================== EVENT BINDINGS ====================
  async function handleOpenFiles(append = false) {
    const paths = await api.openFilesDialog();
    if (paths.length) await openPaths(paths, append);
  }

  async function handleOpenFolder() {
    const items = await api.openFolderDialog();
    if (!items || !items.length) return;
    state.playlist = items;
    renderPlaylist();
    playIndex(0);
  }

  el.btnOpenFiles.onclick = () => handleOpenFiles(false);
  el.welcomeOpenFiles.onclick = () => handleOpenFiles(false);
  el.plAddBtn.onclick = () => handleOpenFiles(true);
  el.btnOpenFolder.onclick = handleOpenFolder;
  el.welcomeOpenFolder.onclick = handleOpenFolder;

  el.plClearBtn.onclick = () => {
    stopAllMedia();
    state.playlist = [];
    state.currentIndex = -1;
    renderPlaylist();
    showView('welcome');
  };

  el.btnLang.onclick = () => {
    const idx = (LANG_ORDER.indexOf(state.lang) + 1) % LANG_ORDER.length;
    state.lang = LANG_ORDER[idx];
    localStorage.setItem('uniplay_lang', state.lang);
    applyI18n();
  };

  el.btnPin.onclick = async () => {
    state.pinned = await api.setAlwaysOnTop(!state.pinned);
    el.btnPin.classList.toggle('active', state.pinned);
  };

  el.btnInfo.onclick = openInfoModal;
  el.btnRevealFolder.onclick = () => {
    if (state.currentInfo) api.revealInFolder(state.currentInfo.filePath);
  };
  el.btnShortcuts.onclick = () => el.shortcutsModal.classList.remove('hidden');

  el.btnTogglePlaylist.onclick = () => {
    el.playlistSidebar.classList.toggle('collapsed');
    el.btnTogglePlaylist.classList.toggle('active', !el.playlistSidebar.classList.contains('collapsed'));
  };

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.onclick = () => $(btn.getAttribute('data-close')).classList.add('hidden');
  });
  [el.infoModal, el.shortcutsModal].forEach((m) => {
    m.onclick = (e) => { if (e.target === m) m.classList.add('hidden'); };
  });

  // Window controls
  el.btnMin.onclick = () => api.winMinimize();
  el.btnMax.onclick = () => api.winMaximize();
  el.btnClose.onclick = () => api.winClose();

  // Playlist search & filter
  el.playlistSearch.oninput = (e) => {
    state.search = e.target.value;
    renderPlaylist();
  };
  document.querySelectorAll('.filter-tab').forEach((tab) => {
    tab.onclick = () => {
      document.querySelectorAll('.filter-tab').forEach((x) => x.classList.remove('active'));
      tab.classList.add('active');
      state.filter = tab.getAttribute('data-filter');
      renderPlaylist();
    };
  });

  // Video Controls
  function togglePlayPause() {
    if (state.activeType === 'video') {
      ensureAudioContext();
      if (el.videoEl.paused) {
        el.videoEl.play().catch(() => {});
        flashVideoCenter('▶');
      } else {
        el.videoEl.pause();
        flashVideoCenter('❚❚');
      }
    } else if (state.activeType === 'audio') {
      ensureAudioContext();
      if (el.audioEl.paused) el.audioEl.play().catch(() => {});
      else el.audioEl.pause();
    }
  }

  el.vPlay.onclick = togglePlayPause;
  el.videoEl.onclick = togglePlayPause;
  el.videoEl.ondblclick = () => api.toggleFullscreen();
  el.videoView.addEventListener('mousemove', resetHudIdle);
  el.videoContainer.addEventListener('wheel', (e) => {
    e.preventDefault();
    setVolume(state.volume + (e.deltaY < 0 ? 5 : -5));
    showToast(`${state.volume}%`, 900);
  }, { passive: false });

  el.vPrev.onclick = () => playNext(-1);
  el.vNext.onclick = () => playNext(1);
  el.vMute.onclick = toggleMute;
  el.vVol.oninput = (e) => setVolume(Number(e.target.value));
  el.vSeek.oninput = (e) => {
    const dur = getVideoDuration();
    if (dur > 0) {
      const target = (Number(e.target.value) / 1000) * dur;
      el.vSeekFill.style.width = `${Number(e.target.value) / 10}%`;
      el.vTimeCur.textContent = formatTime(target);
    }
  };
  el.vSeek.onchange = (e) => {
    const dur = getVideoDuration();
    if (dur > 0) seekVideo((Number(e.target.value) / 1000) * dur);
  };
  el.vSeekWrap.addEventListener('mousemove', (e) => {
    const dur = getVideoDuration();
    if (!dur) return;
    const rect = el.vSeekWrap.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    el.vSeekTooltip.textContent = formatTime(ratio * dur);
    el.vSeekTooltip.style.left = `${ratio * 100}%`;
    el.vSeekTooltip.classList.remove('hidden');
  });
  el.vSeekWrap.addEventListener('mouseleave', () => el.vSeekTooltip.classList.add('hidden'));

  el.vSubBtn.onclick = (e) => {
    e.stopPropagation();
    const show = el.vSubMenu.classList.contains('hidden');
    closeAllMenus();
    el.vSubMenu.classList.toggle('hidden', !show);
  };
  el.vAudioTrackBtn.onclick = (e) => {
    e.stopPropagation();
    const show = el.vAudioTrackMenu.classList.contains('hidden');
    closeAllMenus();
    el.vAudioTrackMenu.classList.toggle('hidden', !show);
  };
  el.vSpeedBtn.onclick = (e) => {
    e.stopPropagation();
    const show = el.vSpeedMenu.classList.contains('hidden');
    closeAllMenus();
    el.vSpeedMenu.classList.toggle('hidden', !show);
  };
  el.vAspectBtn.onclick = () => {
    el.videoEl.classList.remove(...ASPECTS.filter(Boolean));
    state.aspectIdx = (state.aspectIdx + 1) % ASPECTS.length;
    if (ASPECTS[state.aspectIdx]) el.videoEl.classList.add(ASPECTS[state.aspectIdx]);
    const names = [t('aspectContain'), t('aspectCover'), t('aspectFill')];
    showToast(names[state.aspectIdx]);
  };
  el.vScreenshotBtn.onclick = captureScreenshot;
  el.vPipBtn.onclick = async () => {
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await el.videoEl.requestPictureInPicture();
    } catch (_) {}
  };
  el.vFullscreenBtn.onclick = () => api.toggleFullscreen();

  // Image Controls
  el.imgPrevBtn.onclick = () => navigateImage(-1);
  el.imgNextBtn.onclick = () => navigateImage(1);
  el.imgZoomIn.onclick = () => { state.imgScale = Math.min(12, state.imgScale * 1.25); applyImageTransform(); };
  el.imgZoomOut.onclick = () => { state.imgScale = Math.max(0.1, state.imgScale / 1.25); applyImageTransform(); };
  el.imgZoomPct.onclick = resetImageTransform;
  el.imgFit.onclick = resetImageTransform;
  el.imgOneToOne.onclick = () => {
    if (!el.imgEl.naturalWidth || !el.imgEl.clientWidth) return;
    state.imgScale = el.imgEl.naturalWidth / el.imgEl.clientWidth;
    state.imgTx = 0;
    state.imgTy = 0;
    applyImageTransform();
  };
  el.imgRotL.onclick = () => { state.imgRot -= 90; applyImageTransform(); };
  el.imgRotR.onclick = () => { state.imgRot += 90; applyImageTransform(); };
  el.imgFlipH.onclick = () => { state.imgFlipH *= -1; applyImageTransform(); };
  el.imgFlipV.onclick = () => { state.imgFlipV *= -1; applyImageTransform(); };
  el.imgSlideshow.onclick = toggleSlideshow;
  el.imgFullscreenBtn.onclick = () => api.toggleFullscreen();
  el.imgFilterBtn.onclick = (e) => {
    e.stopPropagation();
    const show = el.imgFilterMenu.classList.contains('hidden');
    closeAllMenus();
    el.imgFilterMenu.classList.toggle('hidden', !show);
  };
  [el.fBright, el.fContrast, el.fSat, el.fGray].forEach((inp) => {
    inp.oninput = applyImageFilters;
  });
  el.fReset.onclick = resetImageFilters;

  // Audio Controls
  el.aPlay.onclick = togglePlayPause;
  el.aPrev.onclick = () => playNext(-1);
  el.aNext.onclick = () => playNext(1);
  el.aMute.onclick = toggleMute;
  el.aVol.oninput = (e) => setVolume(Number(e.target.value));
  el.aSeek.oninput = (e) => {
    const dur = getAudioDuration();
    if (dur > 0) {
      const target = (Number(e.target.value) / 1000) * dur;
      el.aSeekFill.style.width = `${Number(e.target.value) / 10}%`;
      el.aTimeCur.textContent = formatTime(target);
    }
  };
  el.aSeek.onchange = (e) => {
    const dur = getAudioDuration();
    if (dur > 0) seekAudio((Number(e.target.value) / 1000) * dur);
  };
  el.aShuffle.onclick = () => {
    state.shuffle = !state.shuffle;
    el.aShuffle.classList.toggle('active', state.shuffle);
    showToast(`${t('shuffle')}: ${state.shuffle ? 'ON' : 'OFF'}`);
  };
  el.aRepeat.onclick = () => {
    const order = ['off', 'all', 'one'];
    state.repeat = order[(order.indexOf(state.repeat) + 1) % order.length];
    el.aRepeat.classList.toggle('active', state.repeat !== 'off');
    const key = state.repeat === 'off' ? 'repeatOff' : state.repeat === 'all' ? 'repeatAll' : 'repeatOne';
    el.aRepeat.title = t(key);
    showToast(t(key));
  };
  el.aSpeedBtn.onclick = (e) => {
    e.stopPropagation();
    const show = el.aSpeedMenu.classList.contains('hidden');
    closeAllMenus();
    el.aSpeedMenu.classList.toggle('hidden', !show);
  };
  el.vizModeBtn.onclick = () => {
    state.vizMode = (state.vizMode + 1) % 3;
    const names = ['Bars', 'Wave', 'Mirror'];
    showToast(`${t('visualizer')}: ${names[state.vizMode]}`);
  };
  el.eqToggleBtn.onclick = () => {
    el.eqPanel.classList.toggle('hidden');
    el.eqToggleBtn.classList.toggle('active', !el.eqPanel.classList.contains('hidden'));
  };

  document.querySelectorAll('.eq-slider').forEach((slider) => {
    slider.oninput = () => {
      ensureAudioContext();
      const idx = Number(slider.getAttribute('data-band'));
      if (state.eqFilters[idx]) state.eqFilters[idx].gain.value = Number(slider.value);
      document.querySelectorAll('.eq-preset').forEach((b) => b.classList.remove('active'));
    };
  });
  document.querySelectorAll('.eq-preset').forEach((btn) => {
    btn.onclick = () => {
      ensureAudioContext();
      const preset = EQ_PRESETS[btn.getAttribute('data-preset')] || EQ_PRESETS.flat;
      document.querySelectorAll('.eq-preset').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.eq-slider').forEach((slider, idx) => {
        slider.value = preset[idx];
        if (state.eqFilters[idx]) state.eqFilters[idx].gain.value = preset[idx];
      });
    };
  });

  // Close menus on outside click
  window.addEventListener('click', (e) => {
    if (!e.target.closest('.popover-anchor')) closeAllMenus();
  });

  // ==================== DRAG & DROP ====================
  let dragDepth = 0;
  window.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragDepth++;
    el.dropOverlay.classList.remove('hidden');
  });
  window.addEventListener('dragover', (e) => {
    e.preventDefault();
  });
  window.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) el.dropOverlay.classList.add('hidden');
  });
  window.addEventListener('drop', async (e) => {
    e.preventDefault();
    dragDepth = 0;
    el.dropOverlay.classList.add('hidden');
    const files = Array.from(e.dataTransfer.files || []);
    const paths = files.map((f) => api.getPathForFile(f)).filter(Boolean);
    if (paths.length) await openPaths(paths, false);
  });

  // ==================== KEYBOARD SHORTCUTS ====================
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
      e.preventDefault();
      if (e.shiftKey) handleOpenFolder();
      else handleOpenFiles(false);
      return;
    }

    switch (e.key) {
      case ' ':
        e.preventDefault();
        if (state.activeType === 'image') toggleSlideshow();
        else togglePlayPause();
        break;
      case 'ArrowRight':
        e.preventDefault();
        if (state.activeType === 'video') seekVideo(getVideoCurrentTime() + 5);
        else if (state.activeType === 'audio') seekAudio(getAudioCurrentTime() + 5);
        else if (state.activeType === 'image') navigateImage(1);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        if (state.activeType === 'video') seekVideo(getVideoCurrentTime() - 5);
        else if (state.activeType === 'audio') seekAudio(getAudioCurrentTime() - 5);
        else if (state.activeType === 'image') navigateImage(-1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setVolume(state.volume + 5);
        showToast(`${state.volume}%`, 900);
        break;
      case 'ArrowDown':
        e.preventDefault();
        setVolume(state.volume - 5);
        showToast(`${state.volume}%`, 900);
        break;
      case 'm':
      case 'M':
        toggleMute();
        break;
      case 'f':
      case 'F':
        api.toggleFullscreen();
        break;
      case 'l':
      case 'L':
        el.btnTogglePlaylist.click();
        break;
      case 'i':
      case 'I':
        openInfoModal();
        break;
      case '?':
        el.shortcutsModal.classList.remove('hidden');
        break;
      case '+':
      case '=':
        if (state.activeType === 'image') el.imgZoomIn.click();
        break;
      case '-':
        if (state.activeType === 'image') el.imgZoomOut.click();
        break;
      case '0':
        if (state.activeType === 'image') resetImageTransform();
        break;
      case 'r':
      case 'R':
        if (state.activeType === 'image') el.imgRotR.click();
        break;
      case 's':
      case 'S':
        if (state.activeType === 'video') captureScreenshot();
        break;
      case 'Escape':
        el.infoModal.classList.add('hidden');
        el.shortcutsModal.classList.add('hidden');
        closeAllMenus();
        break;
    }
  });

  // ==================== INIT ====================
  async function init() {
    const env = await api.getEnv();
    document.body.classList.add(`platform-${env.platform}`);
    renderSpeedMenus();
    applyI18n();

    api.onOpenExternalFiles((files) => {
      if (files && files.length) openPaths(files, false);
    });
    api.onMenuAction((action) => {
      if (action === 'open-files') handleOpenFiles(false);
      else if (action === 'open-folder') handleOpenFolder();
    });
    api.onWindowState((st) => {
      if (typeof st.fullscreen === 'boolean') {
        document.body.classList.toggle('is-fullscreen', st.fullscreen);
      }
    });
  }

  init();
})();
