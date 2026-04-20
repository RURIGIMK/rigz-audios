
/* ── State variables ── */
let isLoaded  = false;
let isMuted   = false;
let isLooping = false;
let lastVol   = 0.8;
let animFrame = null;
let bars      = [];
let phase     = 0;
let toastTimer;

const BAR_COUNT = 32;

/* ── DOM references ── */
const audio      = document.getElementById('audio-engine');
const fileInput  = document.getElementById('file-input');
const loader     = document.getElementById('loader');
const trackInfo  = document.getElementById('track-info');
const trackName  = document.getElementById('track-name');
const trackMeta  = document.getElementById('track-meta');
const btnPlay    = document.getElementById('btn-play');
const iconPlay   = document.getElementById('icon-play');
const iconPause  = document.getElementById('icon-pause');
const btnMute    = document.getElementById('btn-mute');
const iconVol    = document.getElementById('icon-vol');
const iconMute   = document.getElementById('icon-mute');
const btnLoop    = document.getElementById('btn-loop');
const btnBack    = document.getElementById('btn-back');
const btnFwd     = document.getElementById('btn-fwd');
const seekBar    = document.getElementById('seek-bar');
const timeCur    = document.getElementById('time-cur');
const timeDur    = document.getElementById('time-dur');
const volSlider  = document.getElementById('vol-slider');
const volDisplay = document.getElementById('vol-display');
const speedPills = document.getElementById('speed-pills');
const speedDisp  = document.getElementById('speed-display');
const muteBadge  = document.getElementById('mute-badge');
const toastEl    = document.getElementById('toast');
const visualiser = document.getElementById('visualiser');


/* Build visualiser bar elements */
for (let i = 0; i < BAR_COUNT; i++) {
  const bar = document.createElement('div');
  bar.className = 'bar';
  visualiser.appendChild(bar);
  bars.push(bar);
}

/* Set initial volume slider gradient */
syncVolSlider();

/* Start bars in idle (flat) state */
idleVisualiser();



/* Show a brief notification toast */
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    toastEl.classList.remove('show');
  }, 1800);
}

/* Format seconds → m:ss string */
function fmt(seconds) {
  if (!isFinite(seconds)) return '0:00';
  const m   = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60);
  return m + ':' + String(sec).padStart(2, '0');
}

/* Sync volume slider fill gradient to current value */
function syncVolSlider() {
  const pct = volSlider.value + '%';
  volSlider.style.background =
    'linear-gradient(to right, var(--accent2) ' + pct + ', var(--surface3) ' + pct + ')';
}


/* Click-to-browse handler */
fileInput.addEventListener('change', function (e) {
  const file = e.target.files[0];
  if (file) loadFile(file);
});

/* Drag-over: highlight drop zone */
loader.addEventListener('dragover', function (e) {
  e.preventDefault();
  loader.classList.add('drag-over');
});

/* Drag-leave: remove highlight */
loader.addEventListener('dragleave', function () {
  loader.classList.remove('drag-over');
});

/* Drop handler */
loader.addEventListener('drop', function (e) {
  e.preventDefault();
  loader.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file && file.type.startsWith('audio/')) {
    loadFile(file);
  } else {
    toast('Please drop an audio file.');
  }
});

/* Core load function — creates an object URL and assigns it to the audio element */
function loadFile(file) {
  const url = URL.createObjectURL(file);
  audio.src = url;
  audio.load();
  isLoaded = true;

  /* Display track name (strip file extension) */
  const name = file.name.replace(/\.[^/.]+$/, '');
  trackName.textContent = name;

  /* Display format and size metadata */
  const ext  = file.name.split('.').pop().toUpperCase();
  const size = (file.size / (1024 * 1024)).toFixed(1);
  trackMeta.textContent = ext + ' · ' + size + ' MB';

  /* Show track info, hide drop zone */
  loader.style.display = 'none';
  trackInfo.classList.add('visible');
  toast('Track loaded — press Space to play');

  /* Restore last-used volume and restore loop / speed state */
  audio.volume      = lastVol;
  audio.loop        = isLooping;
  volSlider.value   = Math.round(lastVol * 100);
  volDisplay.textContent = Math.round(lastVol * 100) + '%';
  syncVolSlider();

  const activePill = speedPills.querySelector('.pill.active');
  audio.playbackRate = activePill ? parseFloat(activePill.dataset.speed) : 1;
}



function togglePlay() {
  if (!isLoaded) {
    toast('Load an audio file first.');
    return;
  }
  if (audio.paused) {
    audio.play();
    iconPlay.style.display  = 'none';
    iconPause.style.display = '';
    startVisualiser();
  } else {
    audio.pause();
    iconPlay.style.display  = '';
    iconPause.style.display = 'none';
    stopVisualiser();
  }
}

btnPlay.addEventListener('click', togglePlay);

/* Reset UI when track ends naturally (non-looping) */
audio.addEventListener('ended', function () {
  if (!isLooping) {
    iconPlay.style.display  = '';
    iconPause.style.display = 'none';
    stopVisualiser();
    idleVisualiser();
  }
});


/* Keep seek bar and time display in sync during playback */
audio.addEventListener('timeupdate', function () {
  if (!audio.duration || audio.seeking) return;
  const pct = (audio.currentTime / audio.duration) * 100;
  seekBar.value = pct;
  seekBar.style.setProperty('--prog', pct + '%');
  timeCur.textContent = fmt(audio.currentTime);
});

/* Show total duration once metadata has loaded */
audio.addEventListener('loadedmetadata', function () {
  timeDur.textContent = fmt(audio.duration);
});

/* User scrubs the seek bar */
seekBar.addEventListener('input', function () {
  if (!isLoaded) return;
  const t = (seekBar.value / 100) * audio.duration;
  audio.currentTime = t;
  timeCur.textContent = fmt(t);
  seekBar.style.setProperty('--prog', seekBar.value + '%');
});



volSlider.addEventListener('input', function () {
  const v = volSlider.value / 100;
  audio.volume = v;
  lastVol = v;
  volDisplay.textContent = volSlider.value + '%';
  syncVolSlider();
  /* Auto-unmute if user drags volume up while muted */
  if (isMuted && v > 0) unmuteAudio();
});



function toggleMute() {
  if (!isLoaded) return;
  if (isMuted) {
    unmuteAudio();
  } else {
    muteAudio();
  }
}

function muteAudio() {
  isMuted = true;
  audio.volume = 0;
  iconVol.style.display  = 'none';
  iconMute.style.display = '';
  muteBadge.classList.add('show');
  toast('Muted');
}

function unmuteAudio() {
  isMuted = false;
  audio.volume = lastVol;
  iconVol.style.display  = '';
  iconMute.style.display = 'none';
  muteBadge.classList.remove('show');
  toast('Unmuted');
}

btnMute.addEventListener('click', toggleMute);



function toggleLoop() {
  isLooping  = !isLooping;
  audio.loop = isLooping;
  btnLoop.classList.toggle('active', isLooping);
  toast(isLooping ? 'Loop on' : 'Loop off');
}

btnLoop.addEventListener('click', toggleLoop);



function skip(seconds) {
  if (!isLoaded) return;
  audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + seconds));
  toast((seconds > 0 ? '+' : '') + seconds + 's');
}

btnBack.addEventListener('click', function () { skip(-10); });
btnFwd.addEventListener('click',  function () { skip(+10); });



speedPills.addEventListener('click', function (e) {
  const pill = e.target.closest('.pill');
  if (!pill) return;

  const rate = parseFloat(pill.dataset.speed);
  audio.playbackRate = rate;

  speedPills.querySelectorAll('.pill').forEach(function (p) {
    p.classList.remove('active');
  });
  pill.classList.add('active');
  speedDisp.textContent = rate + '×';
  toast('Speed: ' + rate + '×');
});



document.addEventListener('keydown', function (e) {
  /* Ignore shortcuts when focus is inside a text/range input */
  if (e.target.tagName === 'INPUT') return;

  switch (e.key) {
    case ' ':
      e.preventDefault();
      togglePlay();
      break;
    case 'm':
    case 'M':
      toggleMute();
      break;
    case 'l':
    case 'L':
      toggleLoop();
      break;
    case 'ArrowLeft':
      e.preventDefault();
      skip(-10);
      break;
    case 'ArrowRight':
      e.preventDefault();
      skip(+10);
      break;
    case 'ArrowUp':
      e.preventDefault();
      if (!isMuted) {
        const newVol = Math.min(100, parseInt(volSlider.value) + 5);
        volSlider.value = newVol;
        audio.volume    = newVol / 100;
        lastVol         = newVol / 100;
        volDisplay.textContent = newVol + '%';
        syncVolSlider();
      }
      break;
    case 'ArrowDown':
      e.preventDefault();
      if (!isMuted) {
        const newVol = Math.max(0, parseInt(volSlider.value) - 5);
        volSlider.value = newVol;
        audio.volume    = newVol / 100;
        lastVol         = newVol / 100;
        volDisplay.textContent = newVol + '%';
        syncVolSlider();
      }
      break;
    default:
      break;
  }
});



function animateBars() {
  phase += 0.06;
  bars.forEach(function (bar, i) {
    const wave  = Math.sin(phase + i * 0.4) * 0.5 + 0.5;
    const noise = Math.random() * 0.3;
    const h     = Math.max(4, Math.round((wave * 0.7 + noise) * 36));
    bar.style.height = h + 'px';
  });
  animFrame = requestAnimationFrame(animateBars);
}

function startVisualiser() {
  if (animFrame) cancelAnimationFrame(animFrame);
  visualiser.style.opacity = '1';
  animateBars();
}

function stopVisualiser() {
  if (animFrame) {
    cancelAnimationFrame(animFrame);
    animFrame = null;
  }
}

function idleVisualiser() {
  bars.forEach(function (bar) {
    bar.style.height = '8px';
  });
  visualiser.style.opacity = '0.3';
}
