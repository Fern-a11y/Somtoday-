/* Som++ — leertimer
 *
 * Eén rustige timer voor je ogen: zwart scherm, warme cijfers, geen ruis.
 * Je opent hem vanaf de startpagina (tegel "Leer timer") of vanuit de
 * studiewijzer bij een toets ("Studeren"). Als de tijd om is flitst het
 * scherm eerst zacht en daarna steeds harder, en klinkt er een bel.
 *
 * Deze module zet zichzelf op window.__SCE_TIMER__ zodat start.js en
 * studiewijzer.js hem kunnen openen. Geen externe bestanden: geluid wordt
 * met de Web Audio API gemaakt.
 */
(() => {
  'use strict';

  const VERSION = '1.2.0';
  const PRESETS = [5, 10, 15, 25, 45];
  const DEFAULT_MIN = 25;
  const STORE_KEY = 'sceTimer';

  let root = null;
  let labelEl = null;
  let timeEl = null;
  let barEl = null;
  let controls = null;
  let startBtn = null;
  let state = {
    total: DEFAULT_MIN * 60,
    left: DEFAULT_MIN * 60,
    running: false,
    done: false,
    label: '',
  };
  let tick = 0;
  let flashTimers = [];
  let audioCtx = null;
  let hideTimer = 0;
  let flashEl = null;

  /* ------------------------------------------------------------------ */
  /* opslag van de laatst gekozen duur                                  */
  /* ------------------------------------------------------------------ */

  function remember(minutes) {
    const payload = { minutes };
    try {
      if (window.chrome && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ [STORE_KEY]: payload });
        return;
      }
    } catch (e) {
      /* localStorage als terugval */
    }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(payload));
    } catch (e) {
      /* niets aan de hand: de timer werkt gewoon */
    }
  }

  function recall() {
    return new Promise((resolve) => {
      try {
        if (window.chrome && chrome.storage && chrome.storage.local) {
          chrome.storage.local.get([STORE_KEY], (res) => {
            const m = res && res[STORE_KEY] && Number(res[STORE_KEY].minutes);
            resolve(m > 0 && m <= 180 ? m : DEFAULT_MIN);
          });
          return;
        }
      } catch (e) {
        /* valt terug */
      }
      try {
        const m = Number((JSON.parse(localStorage.getItem(STORE_KEY) || 'null') || {}).minutes);
        resolve(m > 0 && m <= 180 ? m : DEFAULT_MIN);
      } catch (e) {
        resolve(DEFAULT_MIN);
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* geluid                                                             */
  /* ------------------------------------------------------------------ */

  function audio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function bell(ctx, when) {
    [659.25, 987.77].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + when + i * 0.06;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.18, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 1.7);
    });
  }

  function chime(rounds) {
    const ctx = audio();
    if (!ctx) return;
    for (let i = 0; i < rounds; i += 1) bell(ctx, i * 2.6);
  }

  /* ------------------------------------------------------------------ */
  /* flitsen: eerst zacht, dan harder                                   */
  /* ------------------------------------------------------------------ */

  function clearFlash() {
    flashTimers.forEach((t) => clearTimeout(t));
    flashTimers = [];
    if (flashEl) {
      flashEl.getAnimations().forEach((a) => a.cancel());
      flashEl.style.opacity = '0';
    }
  }

  function pulse(peak, period, times = 1) {
    if (!flashEl) return;
    flashEl.animate(
      [
        { opacity: 0 },
        { opacity: peak },
        { opacity: 0 },
      ],
      { duration: period, iterations: times, easing: 'ease-in-out' }
    );
  }

  function startFlash() {
    clearFlash();
    const step = (delay, peak, period, times) => {
      flashTimers.push(
        setTimeout(() => {
          pulse(peak, period, times);
        }, delay)
      );
    };
    // 1: heel rustig — alsof het scherm ademt
    step(0, 0.1, 1800, 4);
    // 2: duidelijker
    step(7200, 0.3, 1100, 5);
    // 3: echt flitsen tot je hem wegklikt
    step(12700, 0.72, 480, 40);
    flashTimers.push(setTimeout(() => pulse(0.72, 480, 400), 32000));
  }

  /* ------------------------------------------------------------------ */
  /* de timer zelf                                                      */
  /* ------------------------------------------------------------------ */

  const mmss = (seconds) => {
    const s = Math.max(0, Math.round(seconds));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  function paint() {
    if (!root) return;
    timeEl.textContent = mmss(state.left);
    const pct = state.total ? 100 - (state.left / state.total) * 100 : 0;
    barEl.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    root.dataset.done = state.done ? 'yes' : 'no';
    root.dataset.running = state.running ? 'yes' : 'no';
    startBtn.textContent = state.done ? 'Opnieuw' : state.running ? 'Pauze' : 'Start';
    startBtn.setAttribute('aria-label', state.done ? 'Opnieuw beginnen' : state.running ? 'Pauzeren' : 'Starten');
    root.querySelectorAll('[data-preset]').forEach((b) => {
      b.setAttribute('aria-pressed', String(Number(b.dataset.preset) * 60 === state.total && !state.running));
    });
    if (root) root.dataset.time = mmss(state.left);
  }

  function stopClock() {
    if (tick) {
      clearInterval(tick);
      tick = 0;
    }
  }

  function finish() {
    stopClock();
    state.running = false;
    state.left = 0;
    state.done = true;
    paint();
    startFlash();
    chime(3);
    const live = root && root.querySelector('.sce-timer-live');
    if (live) live.textContent = 'Tijd is om';
  }

  function startClock() {
    stopClock();
    state.done = false;
    state.running = true;
    state.left = state.total;
    clearFlash();
    paint();
    audio();
    tick = window.setInterval(() => {
      state.left -= 1;
      if (state.left <= 0) {
        finish();
        return;
      }
      paint();
    }, 1000);
  }

  function toggle() {
    if (state.done) {
      state.total = state.total || DEFAULT_MIN * 60;
      startClock();
      return;
    }
    if (state.running) {
      state.running = false;
      stopClock();
      paint();
      return;
    }
    startClock();
  }

  function bump(minutes) {
    const next = Math.max(1, Math.min(180, Math.round(state.total / 60) + minutes));
    state.total = next * 60;
    state.left = state.done ? state.total : Math.min(state.total, Math.max(1, state.left + minutes * 60));
    state.done = false;
    if (!state.running) state.left = state.total;
    remember(next);
    clearFlash();
    paint();
  }

  function setMinutes(minutes) {
    state.total = Math.min(180, Math.max(1, Math.round(minutes))) * 60;
    state.left = state.total;
    state.done = false;
    state.running = false;
    stopClock();
    clearFlash();
    remember(state.total / 60);
    paint();
  }

  /* ------------------------------------------------------------------ */
  /* interface                                                          */
  /* ------------------------------------------------------------------ */

  function build() {
    root = document.createElement('div');
    root.className = 'sce-timer';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Leertimer');
    root.innerHTML = `
      <div class="sce-timer-glow" aria-hidden="true"></div>
      <div class="sce-timer-stage">
        <p class="sce-timer-label" data-role="label"></p>
        <div class="sce-timer-time" data-role="time">25:00</div>
        <div class="sce-timer-track" aria-hidden="true"><span class="sce-timer-bar" data-role="bar"></span></div>
        <div class="sce-timer-presets" role="group" aria-label="Duur">
          ${PRESETS.map(
            (m) => `<button type="button" class="sce-timer-chip" data-preset="${m}" aria-pressed="false">${m} min</button>`
          ).join('')}
        </div>
        <div class="sce-timer-controls">
          <button type="button" class="sce-timer-btn" data-act="less" aria-label="Vijf minuten korter">−5</button>
          <button type="button" class="sce-timer-btn sce-timer-btn--main" data-act="toggle">Start</button>
          <button type="button" class="sce-timer-btn" data-act="more" aria-label="Vijf minuten langer">+5</button>
          <button type="button" class="sce-timer-btn" data-act="close" aria-label="Sluiten">Sluiten</button>
        </div>
        <p class="sce-timer-hint">Rustig voor je ogen · <kbd>Esc</kbd> sluit · spatie start en pauzeert</p>
        <p class="sce-timer-live" role="status" aria-live="assertive"></p>
      </div>
      <div class="sce-timer-flash" aria-hidden="true"></div>`;

    labelEl = root.querySelector('[data-role="label"]');
    timeEl = root.querySelector('[data-role="time"]');
    barEl = root.querySelector('[data-role="bar"]');
    controls = root.querySelector('.sce-timer-controls');
    startBtn = root.querySelector('[data-act="toggle"]');
    flashEl = root.querySelector('.sce-timer-flash');

    root.addEventListener('click', (ev) => {
      const preset = ev.target.closest('[data-preset]');
      if (preset) {
        setMinutes(Number(preset.dataset.preset));
        return;
      }
      const act = ev.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'toggle') toggle();
      else if (act.dataset.act === 'less') bump(-5);
      else if (act.dataset.act === 'more') bump(5);
      else if (act.dataset.act === 'close') close();
    });

    root.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        close();
        return;
      }
      if (ev.key === ' ' && ev.target === root) {
        ev.preventDefault();
        toggle();
      }
    });

    root.addEventListener('mousemove', wake);
    root.addEventListener('touchstart', wake, { passive: true });

    return root;
  }

  /* de bediening dooft uit: geen felheden in je beeld als je aan het werk bent */
  function wake() {
    if (!root) return;
    root.classList.remove('sce-timer--calm');
    clearTimeout(hideTimer);
    if (state.running) {
      hideTimer = setTimeout(() => root && root.classList.add('sce-timer--calm'), 2600);
    }
  }

  function open(opts) {
    const options = opts || {};
    if (!root) build();
    if (!root.isConnected) document.body.appendChild(root);
    document.documentElement.classList.add('sce-timer-open');

    const minutes = Number(options.minutes);
    const wanted = minutes > 0 ? minutes : DEFAULT_MIN;
    state = { total: wanted * 60, left: wanted * 60, running: false, done: false, label: options.label || '' };
    labelEl.textContent = options.label || '';
    labelEl.hidden = !options.label;
    root.querySelector('.sce-timer-live').textContent = '';
    clearFlash();
    paint();
    requestAnimationFrame(() => root && root.classList.add('sce-timer--open'));
    root.tabIndex = -1;
    root.focus({ preventScroll: true });
    wake();

    if (options.autoStart) toggle();
    return true;
  }

  function close() {
    if (!root) return;
    stopClock();
    clearFlash();
    state.running = false;
    root.classList.remove('sce-timer--open', 'sce-timer--calm');
    document.documentElement.classList.remove('sce-timer-open');
    const node = root;
    // iets langer dan de fade (0.3s), zodat het element niet halverwege
    // verdwijnt en de overgang netjes afmaakt
    setTimeout(() => {
      if (node && !node.classList.contains('sce-timer--open') && node.isConnected) node.remove();
    }, 340);
  }

  const status = () => ({
    open: !!(root && root.classList.contains('sce-timer--open')),
    running: state.running,
    done: state.done,
    total: state.total,
    left: state.left,
    label: state.label,
    time: mmss(state.left),
  });

  window.__SCE_TIMER__ = {
    version: VERSION,
    open,
    close,
    toggle,
    bump,
    setMinutes,
    status,
    defaultMinutes: () => recall(),
  };

  // de laatst gekozen duur meteen klaarzetten voor de eerste keer
  recall().then((m) => {
    if (!root) {
      state.total = m * 60;
      state.left = m * 60;
    }
  });
})();
