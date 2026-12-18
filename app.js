(function () {
  'use strict';

  const STORAGE_BLUR_KEY = 'cinespotle_bg_blur_v1';
  const STORAGE_SOUND_KEY = 'cinespotle_sound_enabled_v1';
  const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm', 'video/ogg']);
  const MAX_CUSTOM_VIDEO_BYTES = 250 * 1024 * 1024; // 250 MB safety cap

  const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let prefersReducedMotion = Boolean(motionQuery && motionQuery.matches);
  const isCoarseTouch = Boolean(
    window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches
  );

  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_err) {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_err) {
      // Ignore storage quota or private-mode errors
    }
  }

  function isSafeHttpsUrl(rawUrl) {
    try {
      const parsed = new URL(rawUrl, window.location.origin);
      return parsed.protocol === 'https:';
    } catch (_err) {
      return false;
    }
  }

  // =========================================================================
  // 0. Mobile Viewport & Keyboard Stability Guard
  // =========================================================================
  let lastStableWidth = window.innerWidth || document.documentElement.clientWidth || 0;
  let savedScrollY = 0;

  function isTextInputElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.isContentEditable) return true;
    const tag = el.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (tag === 'INPUT') {
      const type = (el.type || 'text').toLowerCase();
      return !['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'file', 'color'].includes(type);
    }
    return false;
  }

  function updateStableVh(force) {
    const curWidth = window.innerWidth || document.documentElement.clientWidth || 0;
    if (!force && curWidth === lastStableWidth) return;
    if (!force && isTextInputElement(document.activeElement)) return;
    lastStableWidth = curWidth;
    const vh = (window.innerHeight || document.documentElement.clientHeight || 0) * 0.01;
    if (vh > 0) {
      document.documentElement.style.setProperty('--stable-vh', `${vh.toFixed(4)}px`);
    }
  }

  updateStableVh(true);

  document.addEventListener('focusin', (e) => {
    if (isTextInputElement(e.target)) {
      savedScrollY = window.scrollY || window.pageYOffset || 0;
    }
  });

  document.addEventListener('focusout', (e) => {
    if (isTextInputElement(e.target)) {
      window.setTimeout(() => {
        if (!isTextInputElement(document.activeElement)) {
          const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
          const targetY = Math.min(savedScrollY, maxScroll);
          if (Math.abs((window.scrollY || 0) - targetY) > 2) {
            window.scrollTo({ top: targetY, behavior: 'auto' });
          }
        }
      }, 120);
    }
  });

  // =========================================================================
  // 1. Toast Notification Helper (Pauses Timer When Tab Hidden)
  // =========================================================================
  const statusToast = document.getElementById('status-toast');
  const statusToastText = document.getElementById('status-toast-text');
  let toastTimer = null;
  let toastRemaining = 0;
  let toastStartedAt = 0;

  function hideToast() {
    if (!statusToast) return;
    statusToast.classList.remove('is-open');
    window.clearTimeout(toastTimer);
    toastTimer = null;
    toastRemaining = 0;
  }

  function scheduleToastHide(ms) {
    window.clearTimeout(toastTimer);
    toastRemaining = Math.max(0, ms);
    toastStartedAt = performance.now();
    if (!document.hidden && toastRemaining > 0) {
      toastTimer = window.setTimeout(hideToast, toastRemaining);
    }
  }

  function showToast(message, duration = 2100) {
    if (!statusToast || !statusToastText) return;
    statusToastText.textContent = String(message);
    statusToast.classList.add('is-open');
    scheduleToastHide(duration);
  }

  // =========================================================================
  // 2. Subtle Web Audio Cosmic Hover & Launch Chimes
  // =========================================================================
  const soundToggle = document.getElementById('sound-toggle');
  const soundIconOn = document.getElementById('sound-icon-on');
  const soundIconOff = document.getElementById('sound-icon-off');
  const savedSound = safeStorageGet(STORAGE_SOUND_KEY);
  let soundEnabled = savedSound === null ? true : savedSound === 'true';
  let audioCtx = null;

  function syncSoundUi() {
    if (!soundToggle) return;
    soundToggle.setAttribute('aria-pressed', String(soundEnabled));
    soundToggle.setAttribute(
      'aria-label',
      soundEnabled ? 'Mute hover chimes' : 'Enable hover chimes'
    );
    soundToggle.classList.toggle('pill-btn-muted', !soundEnabled);
    if (soundIconOn) soundIconOn.classList.toggle('is-hidden', !soundEnabled);
    if (soundIconOff) soundIconOff.classList.toggle('is-hidden', soundEnabled);
  }

  syncSoundUi();

  function getAudioContext() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch (_err) {
      return null;
    }
  }

  function playCosmicTone(freq = 587.33, volume = 0.02, duration = 0.18) {
    if (!soundEnabled) return;
    try {
      const ctx = getAudioContext();
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, now + duration);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (_err) {
      // Ignore autoplay restrictions
    }
  }

  window.addEventListener('pointerdown', () => getAudioContext(), { once: true });

  if (soundToggle) {
    soundToggle.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      safeStorageSet(STORAGE_SOUND_KEY, String(soundEnabled));
      syncSoundUi();
      if (soundEnabled) {
        getAudioContext();
        playCosmicTone(659.25, 0.024, 0.18);
      }
      showToast(soundEnabled ? 'Hover chimes enabled' : 'Hover chimes muted', 1400);
    });
  }

  // =========================================================================
  // 3. Background Galaxy Video Loader, Canvas Fallback & Blur Slider
  // =========================================================================
  const bgVideo = document.getElementById('bg-video');
  const bgMediaFiltered = document.getElementById('bg-media-filtered');
  const galaxyFallbackCanvas = document.getElementById('galaxy-fallback-canvas');
  const galaxyFallbackCtx = galaxyFallbackCanvas ? galaxyFallbackCanvas.getContext('2d') : null;
  const blurSlider = document.getElementById('blur-slider');
  const blurValue = document.getElementById('blur-value');
  const videoFileInput = document.getElementById('video-file-input');
  const videoPickerBtn = document.getElementById('video-picker-btn');
  const videoDropOverlay = document.getElementById('video-drop-overlay');
  const backdropModeLabel = document.getElementById('backdrop-mode-label');

  let customVideoObjectUrl = null;
  let bgVideoActive = false;
  let galaxyRafId = null;

  function updateBlur(val, persist = false) {
    const numeric = parseFloat(val);
    const clamped = Number.isNaN(numeric) ? 9 : Math.max(0, Math.min(24, numeric));
    document.documentElement.style.setProperty('--bg-blur', `${clamped}px`);
    if (blurSlider && String(blurSlider.value) !== String(clamped)) {
      blurSlider.value = String(clamped);
    }
    if (blurValue) blurValue.textContent = `${clamped}px`;
    if (persist) {
      safeStorageSet(STORAGE_BLUR_KEY, String(clamped));
    }
  }

  if (blurSlider) {
    const savedBlur = safeStorageGet(STORAGE_BLUR_KEY);
    updateBlur(savedBlur !== null ? savedBlur : blurSlider.value, false);
    blurSlider.addEventListener('input', (e) => updateBlur(e.target.value, true));
  }

  let galW = 1;
  let galH = 1;
  const galArms = Array.from({ length: 140 }, (_, i) => {
    const arm = i % 3;
    const frac = i / 140;
    const angle = arm * ((Math.PI * 2) / 3) + frac * 5.2 + Math.sin(i * 12.9898) * 0.45;
    const palette = [
      [255, 226, 150],
      [56, 218, 248],
      [217, 70, 239],
      [165, 180, 252],
    ];
    return {
      angle,
      radius: 0.05 + frac * 0.44,
      size: 1.4 + (1 - frac) * 3.8,
      col: palette[i % palette.length],
      alpha: 0.25 + (1 - frac) * 0.55,
    };
  });

  function resizeGalaxyFallback() {
    if (!galaxyFallbackCanvas || !galaxyFallbackCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    galW = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1);
    galH = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 1);
    galaxyFallbackCanvas.width = Math.floor(galW * dpr);
    galaxyFallbackCanvas.height = Math.floor(galH * dpr);
    galaxyFallbackCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function renderGalaxyFallback(ts) {
    galaxyRafId = null;
    if (!galaxyFallbackCtx || bgVideoActive) return;
    if (galW <= 1 || galH <= 1) resizeGalaxyFallback();
    const t = (ts || performance.now()) * 0.00018;
    const cx = galW * 0.5;
    const cy = galH * 0.48;
    const span = Math.min(galW, galH);

    galaxyFallbackCtx.globalCompositeOperation = 'source-over';
    galaxyFallbackCtx.fillStyle = '#03040a';
    galaxyFallbackCtx.fillRect(0, 0, galW, galH);

    galaxyFallbackCtx.globalCompositeOperation = 'screen';
    const blobs = [
      { x: cx, y: cy, r: span * 0.42, c0: 'rgba(255, 224, 152, 0.45)', c1: 'rgba(245, 158, 11, 0.16)' },
      { x: cx - span * 0.22 * Math.cos(t), y: cy - span * 0.12 * Math.sin(t), r: span * 0.46, c0: 'rgba(34, 211, 238, 0.34)', c1: 'rgba(59, 130, 246, 0.1)' },
      { x: cx + span * 0.24 * Math.cos(t * 0.9), y: cy + span * 0.14 * Math.sin(t * 0.9), r: span * 0.48, c0: 'rgba(217, 70, 239, 0.32)', c1: 'rgba(129, 140, 248, 0.12)' },
    ];
    blobs.forEach((b) => {
      const g = galaxyFallbackCtx.createRadialGradient(b.x, b.y, 4, b.x, b.y, b.r);
      g.addColorStop(0, b.c0);
      g.addColorStop(0.5, b.c1);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      galaxyFallbackCtx.fillStyle = g;
      galaxyFallbackCtx.fillRect(0, 0, galW, galH);
    });

    for (let i = 0; i < galArms.length; i++) {
      const st = galArms[i];
      const a = st.angle + (prefersReducedMotion ? 0 : t * 0.55);
      const x = cx + Math.cos(a) * st.radius * galW * 0.86;
      const y = cy + Math.sin(a) * st.radius * galH * 0.72;
      const g = galaxyFallbackCtx.createRadialGradient(x, y, 0, x, y, st.size * 3.5);
      g.addColorStop(0, `rgba(${st.col[0]}, ${st.col[1]}, ${st.col[2]}, ${st.alpha.toFixed(2)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      galaxyFallbackCtx.fillStyle = g;
      galaxyFallbackCtx.beginPath();
      galaxyFallbackCtx.arc(x, y, st.size * 3.5, 0, Math.PI * 2);
      galaxyFallbackCtx.fill();
    }

    if (!prefersReducedMotion && !document.hidden) {
      galaxyRafId = window.requestAnimationFrame(renderGalaxyFallback);
    }
  }

  function markVideoReady(labelText) {
    if (!bgVideo) return;
    bgVideo.classList.add('is-playing');
    bgVideoActive = true;
    if (prefersReducedMotion) {
      bgVideo.pause();
    } else if (!document.hidden) {
      bgVideo.play().catch(() => {});
    }
    if (backdropModeLabel && labelText) {
      backdropModeLabel.textContent = labelText;
    }
  }

  if (bgVideo) {
    bgVideo.addEventListener('playing', () => {
      markVideoReady('Live Galaxy Video · 17 Destinations');
    });
    bgVideo.addEventListener('loadeddata', () => {
      markVideoReady(
        prefersReducedMotion
          ? 'Still Galaxy Backdrop · 17 Destinations'
          : 'Live Galaxy Video · 17 Destinations'
      );
    });
    bgVideo.addEventListener('canplay', () => {
      markVideoReady(
        prefersReducedMotion
          ? 'Still Galaxy Backdrop · 17 Destinations'
          : 'Live Galaxy Video · 17 Destinations'
      );
    });
    bgVideo.addEventListener('error', () => {
      bgVideoActive = false;
      bgVideo.classList.remove('is-playing');
      if (backdropModeLabel) {
        backdropModeLabel.textContent = 'Cosmic Galaxy Hub · 17 Destinations';
      }
      if (!galaxyRafId) {
        resizeGalaxyFallback();
        galaxyRafId = window.requestAnimationFrame(renderGalaxyFallback);
      }
    });
    if (bgVideo.readyState >= 2) {
      markVideoReady(
        prefersReducedMotion
          ? 'Still Galaxy Backdrop · 17 Destinations'
          : 'Live Galaxy Video · 17 Destinations'
      );
    }
  }

  function loadLocalVideoFile(file) {
    if (!file || !bgVideo) return;
    const mime = (file.type || '').toLowerCase();
    if (!ALLOWED_VIDEO_MIMES.has(mime)) {
      showToast('Please select an .mp4, .webm, or .ogg video file', 2400);
      return;
    }
    if (file.size > MAX_CUSTOM_VIDEO_BYTES) {
      showToast('Video file is too large (max 250 MB)', 2400);
      return;
    }
    try {
      if (customVideoObjectUrl) {
        URL.revokeObjectURL(customVideoObjectUrl);
      }
      customVideoObjectUrl = URL.createObjectURL(file);
      bgVideo.src = customVideoObjectUrl;
      bgVideo.load();
      const safeName = Array.from(
        String(file.name || 'video').replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069\u061c]/g, '')
      ).slice(0, 80).join('') || 'video';
      if (prefersReducedMotion) {
        markVideoReady('Custom Video Loaded · 17 Destinations');
        showToast(`Loaded "${safeName}"`, 2100);
        return;
      }
      bgVideo
        .play()
        .then(() => {
          markVideoReady('Custom Video Active · 17 Destinations');
          showToast(`Loaded "${safeName}"`, 2100);
        })
        .catch(() => {
          markVideoReady('Custom Video Ready · 17 Destinations');
        });
    } catch (_err) {
      showToast('Could not load that video file', 2200);
    }
  }

  window.addEventListener('pagehide', () => {
    if (customVideoObjectUrl) {
      URL.revokeObjectURL(customVideoObjectUrl);
      customVideoObjectUrl = null;
    }
  });

  if (videoPickerBtn && videoFileInput) {
    videoPickerBtn.addEventListener('click', () => {
      videoFileInput.click();
    });
    videoFileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) loadLocalVideoFile(file);
      e.target.value = '';
    });
  }

  // Drag-and-drop video replacement
  let dragDepth = 0;
  window.addEventListener('dragenter', (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
      dragDepth++;
      if (videoDropOverlay) {
        videoDropOverlay.classList.add('is-visible');
        videoDropOverlay.setAttribute('aria-hidden', 'false');
      }
    }
  });

  window.addEventListener('dragover', (e) => {
    e.preventDefault();
  });

  window.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0 && videoDropOverlay) {
      videoDropOverlay.classList.remove('is-visible');
      videoDropOverlay.setAttribute('aria-hidden', 'true');
    }
  });

  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    if (videoDropOverlay) {
      videoDropOverlay.classList.remove('is-visible');
      videoDropOverlay.setAttribute('aria-hidden', 'true');
    }
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) loadLocalVideoFile(file);
  });

  // =========================================================================
  // 4. Subtle Shooting Stars Canvas (Pauses When Hidden or Reduced Motion)
  // =========================================================================
  const shootingCanvas = document.getElementById('shooting-stars-canvas');
  const shootingCtx = shootingCanvas ? shootingCanvas.getContext('2d') : null;
  let shootW = 1;
  let shootH = 1;
  let shootingStars = [];
  let nextShootDelay = 2400;
  let lastShootTimestamp = 0;
  let shootRafId = null;

  function resizeShootingCanvas() {
    if (!shootingCanvas || !shootingCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    shootW = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1);
    shootH = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 1);
    shootingCanvas.width = Math.floor(shootW * dpr);
    shootingCanvas.height = Math.floor(shootH * dpr);
    shootingCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnShootingStar() {
    const fromLeft = Math.random() < 0.6;
    const startX = fromLeft ? Math.random() * shootW * 0.65 : shootW * (0.35 + Math.random() * 0.65);
    const startY = Math.random() * shootH * 0.42;
    const angle = fromLeft ? 0.34 + Math.random() * 0.28 : Math.PI - (0.34 + Math.random() * 0.28);
    const speed = 520 + Math.random() * 360;
    shootingStars.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      length: 95 + Math.random() * 90,
      life: 0,
      maxLife: 0.72 + Math.random() * 0.45,
      width: 1.2 + Math.random() * 0.9,
    });
  }

  function renderShootingStars(timestamp) {
    shootRafId = null;
    if (!shootingCtx || document.hidden || prefersReducedMotion) return;

    const safeTime = Number.isFinite(timestamp) ? timestamp : performance.now();
    const dt = lastShootTimestamp
      ? Math.min(0.05, Math.max(0.001, (safeTime - lastShootTimestamp) / 1000))
      : 0.016;
    lastShootTimestamp = safeTime;

    if (shootW <= 1 || shootH <= 1) {
      resizeShootingCanvas();
    }

    shootingCtx.clearRect(0, 0, shootW, shootH);

    nextShootDelay -= dt * 1000;
    if (nextShootDelay <= 0 && shootingStars.length < 2) {
      spawnShootingStar();
      nextShootDelay = 4200 + Math.random() * 5600;
    }

    for (let i = shootingStars.length - 1; i >= 0; i--) {
      const s = shootingStars[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        shootingStars.splice(i, 1);
        continue;
      }

      s.x += s.vx * dt;
      s.y += s.vy * dt;

      const progress = s.life / s.maxLife;
      const fade = Math.sin(progress * Math.PI);
      const mag = Math.hypot(s.vx, s.vy) || 1;
      const tailX = s.x - (s.vx / mag) * s.length;
      const tailY = s.y - (s.vy / mag) * s.length;

      if (!Number.isFinite(s.x) || !Number.isFinite(s.y) || !Number.isFinite(tailX) || !Number.isFinite(tailY)) {
        shootingStars.splice(i, 1);
        continue;
      }

      const grad = shootingCtx.createLinearGradient(s.x, s.y, tailX, tailY);
      grad.addColorStop(0, `rgba(255, 250, 232, ${(0.82 * fade).toFixed(3)})`);
      grad.addColorStop(0.3, `rgba(253, 214, 138, ${(0.38 * fade).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(253, 214, 138, 0)');

      shootingCtx.strokeStyle = grad;
      shootingCtx.lineWidth = s.width;
      shootingCtx.lineCap = 'round';
      shootingCtx.beginPath();
      shootingCtx.moveTo(s.x, s.y);
      shootingCtx.lineTo(tailX, tailY);
      shootingCtx.stroke();

      const headGrad = shootingCtx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 5.5);
      headGrad.addColorStop(0, `rgba(255, 253, 245, ${(0.75 * fade).toFixed(3)})`);
      headGrad.addColorStop(1, 'rgba(255, 253, 245, 0)');
      shootingCtx.fillStyle = headGrad;
      shootingCtx.beginPath();
      shootingCtx.arc(s.x, s.y, 5.5, 0, Math.PI * 2);
      shootingCtx.fill();
    }

    shootRafId = window.requestAnimationFrame(renderShootingStars);
  }

  // =========================================================================
  // 5. Leaf-Element Cursor Aura, Dust Trail & Parallax (Zero :root Thrash)
  // =========================================================================
  const cursorAura = document.getElementById('cursor-aura');
  const ambientEdgeWash = document.querySelector('.ambient-edge-wash');
  const magicRing = document.getElementById('magic-cursor-ring');
  const magicDot = document.getElementById('magic-cursor-dot');
  const sparkleCanvas = document.getElementById('sparkle-canvas');
  const sparkleCtx = sparkleCanvas ? sparkleCanvas.getContext('2d') : null;

  let sparkleW = 1;
  let sparkleH = 1;
  let dustParticles = [];
  let interactiveRafId = null;

  const pointer = {
    x: window.innerWidth * 0.5,
    y: window.innerHeight * 0.5,
    visible: false,
  };

  const smoothAura = { x: pointer.x, y: pointer.y };
  const smoothRing = { x: pointer.x, y: pointer.y };
  const smoothDot = { x: pointer.x, y: pointer.y };
  const smoothParallax = { x: 0, y: 0 };

  const colorState = {
    auraR: 245, auraG: 185, auraB: 95, auraA: 0.14,
    targetAuraR: 245, targetAuraG: 185, targetAuraB: 95, targetAuraA: 0.14,
    edgeR: 129, edgeG: 140, edgeB: 248, edgeA: 0.06,
    targetEdgeR: 129, targetEdgeG: 140, targetEdgeB: 248, targetEdgeA: 0.06,
  };

  function parseRgba(str, fallback) {
    if (!str || typeof str !== 'string') return fallback;
    const match = str.match(/[\d.]+/g);
    if (!match || match.length < 3) return fallback;
    return {
      r: Number(match[0]) || fallback.r,
      g: Number(match[1]) || fallback.g,
      b: Number(match[2]) || fallback.b,
      a: match[3] !== undefined ? Number(match[3]) : fallback.a,
    };
  }

  function setAmbientTargets(auraStr, edgeStr) {
    const a = parseRgba(auraStr, { r: 245, g: 185, b: 95, a: 0.14 });
    const e = parseRgba(edgeStr, { r: 129, g: 140, b: 248, a: 0.06 });
    colorState.targetAuraR = a.r;
    colorState.targetAuraG = a.g;
    colorState.targetAuraB = a.b;
    colorState.targetAuraA = Math.min(0.22, a.a);
    colorState.targetEdgeR = e.r;
    colorState.targetEdgeG = e.g;
    colorState.targetEdgeB = e.b;
    colorState.targetEdgeA = Math.min(0.14, e.a);
    wakeInteractiveLoop();
  }

  function resetAmbientTargets() {
    colorState.targetAuraR = 245;
    colorState.targetAuraG = 185;
    colorState.targetAuraB = 95;
    colorState.targetAuraA = 0.14;
    colorState.targetEdgeR = 129;
    colorState.targetEdgeG = 140;
    colorState.targetEdgeB = 248;
    colorState.targetEdgeA = 0.06;
    wakeInteractiveLoop();
  }

  function resizeSparkleCanvas() {
    if (!sparkleCanvas || !sparkleCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    sparkleW = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1);
    sparkleH = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 1);
    sparkleCanvas.width = Math.floor(sparkleW * dpr);
    sparkleCanvas.height = Math.floor(sparkleH * dpr);
    sparkleCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnDustMote(x, y, count = 1, burst = false) {
    if (prefersReducedMotion || isCoarseTouch || dustParticles.length > 48) return;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = burst ? 0.5 + Math.random() * 1.6 : 0.12 + Math.random() * 0.42;
      dustParticles.push({
        x: x + (Math.random() - 0.5) * (burst ? 8 : 10),
        y: y + (Math.random() - 0.5) * (burst ? 8 : 10),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (burst ? 0.15 : 0.12),
        radius: burst ? 2.2 + Math.random() * 2.4 : 1.6 + Math.random() * 2.2,
        alpha: burst ? 0.42 : 0.28,
        decay: burst ? 0.016 + Math.random() * 0.01 : 0.012 + Math.random() * 0.008,
        r: Math.round(colorState.auraR),
        g: Math.round(colorState.auraG),
        b: Math.round(colorState.auraB),
      });
    }
    wakeInteractiveLoop();
  }

  let lastDustX = 0;
  let lastDustY = 0;

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      if (!pointer.visible) {
        pointer.visible = true;
        smoothAura.x = pointer.x;
        smoothAura.y = pointer.y;
        smoothRing.x = pointer.x;
        smoothRing.y = pointer.y;
        smoothDot.x = pointer.x;
        smoothDot.y = pointer.y;
        if (cursorAura) cursorAura.style.opacity = '1';
        if (magicRing) magicRing.style.opacity = '1';
        if (magicDot) magicDot.style.opacity = '1';
      }

      const dist = Math.hypot(pointer.x - lastDustX, pointer.y - lastDustY);
      if (dist > 26) {
        spawnDustMote(pointer.x, pointer.y, 1, false);
        lastDustX = pointer.x;
        lastDustY = pointer.y;
      }
      wakeInteractiveLoop();
    },
    { passive: true }
  );

  document.addEventListener('pointerleave', () => {
    pointer.visible = false;
    if (cursorAura) cursorAura.style.opacity = '0';
    if (magicRing) magicRing.style.opacity = '0';
    if (magicDot) magicDot.style.opacity = '0';
    wakeInteractiveLoop();
  });

  window.addEventListener(
    'pointerdown',
    (e) => {
      if (magicRing) magicRing.classList.add('is-clicking');
      if (e.pointerType !== 'touch') {
        spawnDustMote(e.clientX, e.clientY, 5, true);
      }
    },
    { passive: true }
  );

  window.addEventListener(
    'pointerup',
    () => {
      if (magicRing) magicRing.classList.remove('is-clicking');
    },
    { passive: true }
  );

  // =========================================================================
  // 6. Smooth 3D Pop-Up Card State & Damped Hover Physics
  // =========================================================================
  const portalCards = Array.from(document.querySelectorAll('.portal-card'));
  const cardStates = new Map();

  portalCards.forEach((card) => {
    const state = {
      el: card,
      hovered: false,
      tiltX: 0,
      tiltY: 0,
      targetTiltX: 0,
      targetTiltY: 0,
      liftY: 0,
      targetLiftY: 0,
      scale: 1,
      targetScale: 1,
    };
    cardStates.set(card, state);

    card.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      state.hovered = true;
      state.targetLiftY = prefersReducedMotion ? 0 : -6;
      state.targetScale = prefersReducedMotion ? 1 : 1.022;
      if (magicRing) magicRing.classList.add('is-hovering');
      if (magicDot) magicDot.classList.add('is-hovering');

      setAmbientTargets(card.dataset.aura, card.dataset.edge);

      const note = parseFloat(card.dataset.note);
      if (Number.isFinite(note)) {
        playCosmicTone(note, 0.015, 0.17);
      }
      wakeInteractiveLoop();
    });

    card.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const rect = card.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const relX = (e.clientX - rect.left) / rect.width;
      const relY = (e.clientY - rect.top) / rect.height;

      card.style.setProperty('--mouse-x', `${(relX * 100).toFixed(1)}%`);
      card.style.setProperty('--mouse-y', `${(relY * 100).toFixed(1)}%`);

      if (!prefersReducedMotion) {
        state.targetTiltY = (relX - 0.5) * 7.5;
        state.targetTiltX = (0.5 - relY) * 7.5;
      }
      wakeInteractiveLoop();
    });

    card.addEventListener('pointerleave', () => {
      state.hovered = false;
      state.targetTiltX = 0;
      state.targetTiltY = 0;
      state.targetLiftY = 0;
      state.targetScale = 1;
      if (magicRing) magicRing.classList.remove('is-hovering');
      if (magicDot) magicDot.classList.remove('is-hovering');
      resetAmbientTargets();
      wakeInteractiveLoop();
    });

    card.addEventListener('focus', () => {
      state.targetLiftY = prefersReducedMotion ? 0 : -6;
      state.targetScale = prefersReducedMotion ? 1 : 1.018;
      setAmbientTargets(card.dataset.aura, card.dataset.edge);
      wakeInteractiveLoop();
    });

    card.addEventListener('blur', () => {
      if (!state.hovered) {
        state.targetLiftY = 0;
        state.targetScale = 1;
        resetAmbientTargets();
        wakeInteractiveLoop();
      }
    });

    card.addEventListener('click', () => {
      const name = card.dataset.name || 'portal';
      const note = parseFloat(card.dataset.note) || 659.25;
      playCosmicTone(note * 1.25, 0.022, 0.2);
      showToast(`Opening ${name}...`, 1800);
    });
  });

  const lastLeafVars = {
    auraRgb: '',
    auraAlpha: '',
    edgeRgb: '',
    edgeAlpha: '',
    parallaxTransform: '',
  };

  function wakeInteractiveLoop() {
    if (document.hidden || interactiveRafId !== null) return;
    interactiveRafId = window.requestAnimationFrame(renderInteractiveLoop);
  }

  function renderInteractiveLoop() {
    interactiveRafId = null;
    if (document.hidden) return;

    let keepRunning = false;

    // 1. Lerp ambient aura & edge colors (written only to leaf elements, never :root)
    const colorLerp = 0.08;
    colorState.auraR += (colorState.targetAuraR - colorState.auraR) * colorLerp;
    colorState.auraG += (colorState.targetAuraG - colorState.auraG) * colorLerp;
    colorState.auraB += (colorState.targetAuraB - colorState.auraB) * colorLerp;
    colorState.auraA += (colorState.targetAuraA - colorState.auraA) * colorLerp;

    colorState.edgeR += (colorState.targetEdgeR - colorState.edgeR) * colorLerp;
    colorState.edgeG += (colorState.targetEdgeG - colorState.edgeG) * colorLerp;
    colorState.edgeB += (colorState.targetEdgeB - colorState.edgeB) * colorLerp;
    colorState.edgeA += (colorState.targetEdgeA - colorState.edgeA) * colorLerp;

    const colorDelta =
      Math.abs(colorState.targetAuraR - colorState.auraR) +
      Math.abs(colorState.targetAuraG - colorState.auraG) +
      Math.abs(colorState.targetAuraB - colorState.auraB) +
      Math.abs(colorState.targetEdgeR - colorState.edgeR) +
      Math.abs(colorState.targetEdgeG - colorState.edgeG) +
      Math.abs(colorState.targetEdgeB - colorState.edgeB);
    if (colorDelta > 0.35) keepRunning = true;

    const nextAuraRgb = `${Math.round(colorState.auraR)}, ${Math.round(colorState.auraG)}, ${Math.round(colorState.auraB)}`;
    const nextAuraAlpha = colorState.auraA.toFixed(3);
    const nextEdgeRgb = `${Math.round(colorState.edgeR)}, ${Math.round(colorState.edgeG)}, ${Math.round(colorState.edgeB)}`;
    const nextEdgeAlpha = colorState.edgeA.toFixed(3);

    if (nextAuraRgb !== lastLeafVars.auraRgb) {
      if (cursorAura) cursorAura.style.setProperty('--aura-rgb', nextAuraRgb);
      if (magicRing) magicRing.style.setProperty('--aura-rgb', nextAuraRgb);
      if (magicDot) magicDot.style.setProperty('--aura-rgb', nextAuraRgb);
      lastLeafVars.auraRgb = nextAuraRgb;
    }
    if (nextAuraAlpha !== lastLeafVars.auraAlpha) {
      if (cursorAura) cursorAura.style.setProperty('--aura-alpha', nextAuraAlpha);
      lastLeafVars.auraAlpha = nextAuraAlpha;
    }
    if (nextEdgeRgb !== lastLeafVars.edgeRgb) {
      if (ambientEdgeWash) ambientEdgeWash.style.setProperty('--edge-rgb', nextEdgeRgb);
      lastLeafVars.edgeRgb = nextEdgeRgb;
    }
    if (nextEdgeAlpha !== lastLeafVars.edgeAlpha) {
      if (ambientEdgeWash) ambientEdgeWash.style.setProperty('--edge-alpha', nextEdgeAlpha);
      lastLeafVars.edgeAlpha = nextEdgeAlpha;
    }

    // 2. Smoothly follow mouse with blurred aura, blurred circle & core
    if (pointer.visible && !isCoarseTouch) {
      const dxAura = pointer.x - smoothAura.x;
      const dyAura = pointer.y - smoothAura.y;
      const dxRing = pointer.x - smoothRing.x;
      const dyRing = pointer.y - smoothRing.y;
      const dxDot = pointer.x - smoothDot.x;
      const dyDot = pointer.y - smoothDot.y;

      smoothAura.x += dxAura * 0.09;
      smoothAura.y += dyAura * 0.09;
      smoothRing.x += dxRing * 0.16;
      smoothRing.y += dyRing * 0.16;
      smoothDot.x += dxDot * 0.36;
      smoothDot.y += dyDot * 0.36;

      if (cursorAura) {
        cursorAura.style.transform = `translate3d(${smoothAura.x.toFixed(1)}px, ${smoothAura.y.toFixed(1)}px, 0) translate3d(-50%, -50%, 0)`;
      }
      if (magicRing) {
        magicRing.style.transform = `translate3d(${smoothRing.x.toFixed(1)}px, ${smoothRing.y.toFixed(1)}px, 0) translate3d(-50%, -50%, 0)`;
      }
      if (magicDot) {
        magicDot.style.transform = `translate3d(${smoothDot.x.toFixed(1)}px, ${smoothDot.y.toFixed(1)}px, 0) translate3d(-50%, -50%, 0)`;
      }

      if (Math.abs(dxAura) + Math.abs(dyAura) + Math.abs(dxRing) + Math.abs(dyRing) > 0.35) {
        keepRunning = true;
      }
    }

    // 3. Subtle mouse-driven parallax written directly to .bg-media-filtered transform
    if (!prefersReducedMotion && !isCoarseTouch && bgMediaFiltered && window.innerWidth > 0 && window.innerHeight > 0) {
      const targetPx = pointer.visible ? (pointer.x / window.innerWidth - 0.5) * -16 : 0;
      const targetPy = pointer.visible ? (pointer.y / window.innerHeight - 0.5) * -12 : 0;
      const dPx = targetPx - smoothParallax.x;
      const dPy = targetPy - smoothParallax.y;
      smoothParallax.x += dPx * 0.06;
      smoothParallax.y += dPy * 0.06;

      const nextTransform = `translate3d(${smoothParallax.x.toFixed(2)}px, ${smoothParallax.y.toFixed(2)}px, 0) scale(1.03)`;
      if (nextTransform !== lastLeafVars.parallaxTransform) {
        bgMediaFiltered.style.transform = nextTransform;
        lastLeafVars.parallaxTransform = nextTransform;
      }
      if (Math.abs(dPx) + Math.abs(dPy) > 0.06) {
        keepRunning = true;
      }
    }

    // 4. Damped 3D card tilt & lift physics
    if (!isCoarseTouch && !prefersReducedMotion) {
      cardStates.forEach((st) => {
        const lerp = st.hovered ? 0.16 : 0.12;
        st.tiltX += (st.targetTiltX - st.tiltX) * lerp;
        st.tiltY += (st.targetTiltY - st.tiltY) * lerp;
        st.liftY += (st.targetLiftY - st.liftY) * lerp;
        st.scale += (st.targetScale - st.scale) * lerp;

        const active =
          Math.abs(st.targetTiltX - st.tiltX) > 0.02 ||
          Math.abs(st.targetTiltY - st.tiltY) > 0.02 ||
          Math.abs(st.targetLiftY - st.liftY) > 0.04 ||
          Math.abs(st.targetScale - st.scale) > 0.0004;

        if (
          active ||
          Math.abs(st.tiltX) > 0.01 ||
          Math.abs(st.tiltY) > 0.01 ||
          Math.abs(st.liftY) > 0.01 ||
          Math.abs(st.scale - 1) > 0.0004
        ) {
          st.el.style.setProperty('--tilt-x', `${st.tiltX.toFixed(2)}deg`);
          st.el.style.setProperty('--tilt-y', `${st.tiltY.toFixed(2)}deg`);
          st.el.style.setProperty('--lift-y', `${st.liftY.toFixed(2)}px`);
          st.el.style.setProperty('--card-scale', st.scale.toFixed(4));
        }
        if (active) keepRunning = true;
      });
    }

    // 5. Whisper cursor dust trail
    if (sparkleCtx && !isCoarseTouch && dustParticles.length > 0) {
      if (sparkleW <= 1 || sparkleH <= 1) resizeSparkleCanvas();
      sparkleCtx.clearRect(0, 0, sparkleW, sparkleH);

      for (let i = dustParticles.length - 1; i >= 0; i--) {
        const p = dustParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.98;
        p.vy *= 0.98;
        p.alpha -= p.decay;

        if (p.alpha <= 0.005 || !Number.isFinite(p.x) || !Number.isFinite(p.y)) {
          dustParticles.splice(i, 1);
          continue;
        }

        const g = sparkleCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 2.2);
        g.addColorStop(0, `rgba(255, 252, 240, ${(p.alpha * 0.9).toFixed(3)})`);
        g.addColorStop(0.5, `rgba(${p.r}, ${p.g}, ${p.b}, ${(p.alpha * 0.55).toFixed(3)})`);
        g.addColorStop(1, `rgba(${p.r}, ${p.g}, ${p.b}, 0)`);
        sparkleCtx.fillStyle = g;
        sparkleCtx.beginPath();
        sparkleCtx.arc(p.x, p.y, p.radius * 2.2, 0, Math.PI * 2);
        sparkleCtx.fill();
      }

      if (dustParticles.length > 0) {
        keepRunning = true;
      } else {
        sparkleCtx.clearRect(0, 0, sparkleW, sparkleH);
      }
    }

    if (keepRunning) {
      interactiveRafId = window.requestAnimationFrame(renderInteractiveLoop);
    }
  }

  // =========================================================================
  // 7. Instant Category Filtering & Quick Search (Zero-Lag Keyboard UX)
  // =========================================================================
  const filterButtons = Array.from(document.querySelectorAll('.filter-pill'));
  const searchInput = document.getElementById('portal-search');
  const searchClear = document.getElementById('portal-search-clear');
  const searchShortcutHint = document.getElementById('portal-search-shortcut');
  const emptyState = document.getElementById('portal-empty-state');
  const emptyResetBtn = document.getElementById('portal-reset-filters');
  const filterStatusLive = document.getElementById('filter-status-live');

  let activeCategory = 'all';
  let searchQuery = '';

  function applyFilters() {
    const q = searchQuery.trim().toLowerCase();
    let visibleCount = 0;

    portalCards.forEach((card) => {
      const cats = (card.dataset.categories || '').split(' ');
      const matchesCat = activeCategory === 'all' || cats.includes(activeCategory);
      const haystack = `${card.dataset.name || ''} ${card.dataset.keywords || ''}`.toLowerCase();
      const matchesSearch = !q || haystack.includes(q);
      const visible = matchesCat && matchesSearch;
      card.classList.toggle('is-hidden', !visible);
      if (visible) visibleCount++;
    });

    if (emptyState) {
      emptyState.classList.toggle('is-hidden', visibleCount > 0);
    }
    if (searchClear) {
      searchClear.classList.toggle('is-hidden', q.length === 0);
    }
    if (searchShortcutHint) {
      searchShortcutHint.classList.toggle('is-hidden', q.length > 0);
    }
    if (filterStatusLive) {
      filterStatusLive.textContent =
        visibleCount === portalCards.length
          ? `Showing all ${visibleCount} destinations`
          : `Showing ${visibleCount} of ${portalCards.length} destinations`;
    }
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.filter || 'all';
      filterButtons.forEach((other) => {
        other.setAttribute('aria-pressed', String(other === btn));
      });
      applyFilters();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value || '';
      applyFilters();
    });

    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (searchInput.value) {
          searchInput.value = '';
          searchQuery = '';
          applyFilters();
        } else {
          searchInput.blur();
        }
      } else if (e.key === 'Enter') {
        const firstVisible = portalCards.find((card) => !card.classList.contains('is-hidden'));
        if (firstVisible) {
          e.preventDefault();
          launchPortalCard(firstVisible);
        }
      }
    });
  }

  function resetAllFilters() {
    activeCategory = 'all';
    searchQuery = '';
    if (searchInput) searchInput.value = '';
    filterButtons.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.filter === 'all'));
    });
    applyFilters();
  }

  if (searchClear) {
    searchClear.addEventListener('click', () => {
      if (searchInput) {
        searchInput.value = '';
        searchQuery = '';
        applyFilters();
        searchInput.focus();
      }
    });
  }

  if (emptyResetBtn) {
    emptyResetBtn.addEventListener('click', () => {
      resetAllFilters();
      if (searchInput) searchInput.focus();
    });
  }

  // =========================================================================
  // 8. Instant Keyboard Shortcuts (1–9, 0, -, =, G, M, A, T, Z, and /)
  // =========================================================================
  const SHORTCUT_MAP = {
    '1': 'portal-1',
    '2': 'portal-2',
    '3': 'portal-3',
    '4': 'portal-4',
    '5': 'portal-5',
    '6': 'portal-6',
    '7': 'portal-7',
    '8': 'portal-8',
    '9': 'portal-9',
    '0': 'portal-10',
    '-': 'portal-11',
    '=': 'portal-12',
    g: 'portal-13',
    m: 'portal-14',
    a: 'portal-15',
    t: 'portal-16',
    z: 'portal-17',
  };

  function launchPortalCard(card) {
    if (!card || !isSafeHttpsUrl(card.href)) return;
    const name = card.dataset.name || 'portal';
    const note = parseFloat(card.dataset.note) || 659.25;
    const st = cardStates.get(card);

    card.classList.add('is-highlighted');
    if (st && !prefersReducedMotion) {
      st.targetLiftY = -8;
      st.targetScale = 1.022;
    }
    setAmbientTargets(card.dataset.aura, card.dataset.edge);
    playCosmicTone(note * 1.2, 0.024, 0.2);

    const popup = window.open(card.href, '_blank', 'noopener,noreferrer');
    if (popup) {
      showToast(`Opening ${name}...`, 1900);
    } else {
      showToast(`Pop-up blocked — click "${name}" directly to open`, 2800);
    }

    window.setTimeout(() => {
      card.classList.remove('is-highlighted');
      if (st && !st.hovered) {
        st.targetLiftY = 0;
        st.targetScale = 1;
        resetAmbientTargets();
      }
    }, 520);
  }

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isTextInputElement(e.target)) return;

    if (e.key === '/') {
      if (searchInput) {
        e.preventDefault();
        searchInput.focus();
      }
      return;
    }

    const key = e.key.toLowerCase();
    const id = Object.prototype.hasOwnProperty.call(SHORTCUT_MAP, key) ? SHORTCUT_MAP[key] : null;
    if (id) {
      e.preventDefault();
      launchPortalCard(document.getElementById(id));
    }
  });

  // =========================================================================
  // 9. Lifecycle, Visibility & Reduced-Motion Sync
  // =========================================================================
  let visualsStarted = false;

  function startVisuals() {
    if (visualsStarted) return;
    visualsStarted = true;
    resizeGalaxyFallback();
    resizeShootingCanvas();
    if (!isCoarseTouch) resizeSparkleCanvas();

    if (!bgVideoActive) {
      galaxyRafId = window.requestAnimationFrame(renderGalaxyFallback);
    }
    if (!prefersReducedMotion && !document.hidden) {
      shootRafId = window.requestAnimationFrame(renderShootingStars);
    }
    wakeInteractiveLoop();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (toastTimer && toastRemaining > 0) {
        toastRemaining = Math.max(0, toastRemaining - (performance.now() - toastStartedAt));
        window.clearTimeout(toastTimer);
        toastTimer = null;
      }
      if (bgVideo && !bgVideo.paused) bgVideo.pause();
      if (galaxyRafId) { window.cancelAnimationFrame(galaxyRafId); galaxyRafId = null; }
      if (shootRafId) { window.cancelAnimationFrame(shootRafId); shootRafId = null; }
      if (interactiveRafId) { window.cancelAnimationFrame(interactiveRafId); interactiveRafId = null; }
    } else {
      if (toastRemaining > 0 && statusToast && statusToast.classList.contains('is-open')) {
        scheduleToastHide(toastRemaining);
      }
      if (bgVideo && bgVideoActive && !prefersReducedMotion) {
        bgVideo.play().catch(() => {});
      }
      lastShootTimestamp = 0;
      if (!bgVideoActive && !galaxyRafId) {
        galaxyRafId = window.requestAnimationFrame(renderGalaxyFallback);
      }
      if (!prefersReducedMotion && !shootRafId) {
        shootRafId = window.requestAnimationFrame(renderShootingStars);
      }
      wakeInteractiveLoop();
    }
  });

  if (motionQuery && typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', (e) => {
      prefersReducedMotion = e.matches;
      if (prefersReducedMotion) {
        if (bgVideo && !bgVideo.paused) bgVideo.pause();
        if (shootRafId) { window.cancelAnimationFrame(shootRafId); shootRafId = null; }
        if (shootingCtx) shootingCtx.clearRect(0, 0, shootW, shootH);
        if (bgMediaFiltered) {
          bgMediaFiltered.style.transform = 'translate3d(0px, 0px, 0) scale(1.03)';
          lastLeafVars.parallaxTransform = '';
        }
      } else if (!document.hidden) {
        if (bgVideo && bgVideoActive) bgVideo.play().catch(() => {});
        if (!shootRafId) shootRafId = window.requestAnimationFrame(renderShootingStars);
        wakeInteractiveLoop();
      }
    });
  }

  let lastResizeWidth = window.innerWidth || document.documentElement.clientWidth || 0;

  window.addEventListener(
    'orientationchange',
    () => {
      window.setTimeout(() => {
        updateStableVh(true);
        if (!bgVideoActive) resizeGalaxyFallback();
        resizeShootingCanvas();
        if (!isCoarseTouch) resizeSparkleCanvas();
      }, 220);
    },
    { passive: true }
  );

  window.addEventListener(
    'resize',
    () => {
      const curWidth = window.innerWidth || document.documentElement.clientWidth || 0;
      const widthChanged = curWidth !== lastResizeWidth;
      if (!widthChanged && isTextInputElement(document.activeElement)) {
        return;
      }
      if (widthChanged) {
        lastResizeWidth = curWidth;
        updateStableVh(false);
      } else if (isCoarseTouch) {
        return;
      }
      if (!bgVideoActive) resizeGalaxyFallback();
      resizeShootingCanvas();
      if (!isCoarseTouch) resizeSparkleCanvas();
    },
    { passive: true }
  );

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', startVisuals);
  } else {
    startVisuals();
  }
})();
