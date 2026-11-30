/* =====================================================================
   SOMtoday — de mod (content script)

   Het hart van de "all in one"-extensie: alles wat Somtoday Mod deed,
   maar in onze eigen stijl en met onze eigen opslag.

   Wat deze module doet:
     · achtergrond   — foto's, GIF's (cyclen), video's tot 40 seconden en
                       een diavoorstelling met een eigen duur per beeld,
                       plus filters en een dimlaag eroverheen;
     · kleuren       — primaire en secundaire kleur, elk ook als gradiënt,
                       met thema's die je in één klik zet;
     · uiterlijk     — UI-transparantie en blur, lettertype, paginatitel,
                       eigen CSS, nicknames, je eigen naam en profielfoto;
     · de laag zelf  — een eigen <div> achter de pagina die blijft staan als
                       Angular opnieuw rendert.

   De bestanden (foto's, GIF's, video's) staan in IndexedDB: te groot voor
   chrome.storage, en zo blijven ze ook na een herstart staan. De
   instellingen zelf staan in `sceState.mod`, net als de rest van de
   extensie.

   De instellingen-UI staat in settings-panels.js; die roept de API hier
  onder aan (window.__SCE_MOD__), zodat er één plek is die écht schildert.
   ===================================================================== */
(() => {
  'use strict';

  if (window.__SCE_MOD__) return;

  const VERSION = '1.2.0';
  const STORE_KEY = 'sceState';
  const EVENT = 'sce:settings';
  const MOD_EVENT = 'sce:mod';

  const VIDEO_MAX_SECONDS = 40; // harde grens: langer mag niet
  const FILE_MAX_BYTES = 160 * 1024 * 1024; // 160 MB per bestand
  const SLIDE_MIN = 2;
  const SLIDE_MAX = 120;
  const SLIDE_DEFAULT = 20;

  /* ------------------------------------------------------------------ */
  /* wat er standaard staat                                             */
  /* ------------------------------------------------------------------ */

  const DEFAULTS = {
    bg: {
      type: 'none', // none | image | slideshow | color | live
      items: [], // [{ id, name, kind, duration }]  (kind: image | gif | video | url)
      active: '',
      shuffle: false,
      color: '#0b1220',
      color2: '#243b6b',
      colorGradient: false,
      gradientAngle: 135,
      filters: {
        brightness: 100,
        contrast: 100,
        saturate: 100,
        opacity: 100,
        huerotate: 0,
        grayscale: 0,
        sepia: 0,
        invert: 0,
        blur: 0,
      },
      dim: 0,
      live: { c1: '#003c8f', c2: '#7b2ff7', c3: '#00b3a4' },
    },
    ui: { transparency: 0, blur: 0 },
    theme: {
      preset: 'standaard',
      autoColors: true,
      primary: '#0067c2',
      secondary: '#e69b22',
      primaryGrad: { on: false, from: '#0067c2', to: '#00c2a8', angle: 135 },
      secondaryGrad: { on: false, from: '#e69b22', to: '#ff5f6d', angle: 135 },
    },
    extras: {
      font: '',
      title: '',
      hideMessageCount: false,
      hideGegevens: false,
      username: '',
      nicknames: [],
      customCss: '',
      profilePicture: '',
      favicon: '',
      christmas: { snow: true, tree: true, sommy: true, managed: false },
    },
    /* de themapacks die je zelf maakte of importeerde (zie themepacks.js) */
    packs: [],
    packMaker: '',
  };

  /* ------------------------------------------------------------------ */
  /* de thema's                                                         */
  /* ------------------------------------------------------------------ */

  /* Dezelfde thema's als Somtoday Mod bij zich had: de foto's zaten daar al
     in de extensie (Pexels, vrij te gebruiken) en hier dus ook — in
     `themes/`, met een kleine versie ernaast voor de kiezer. De kleuren zijn
     de kleuren die Somtoday Mod er zelf bij zette. */
  const resourceURL = (path) => {
    try {
      if (window.chrome && chrome.runtime && chrome.runtime.getURL) return chrome.runtime.getURL(path);
    } catch (e) {
      /* geen extensie: dan is het een gewoon pad */
    }
    return path;
  };

  /* Letterlijk de lijst uit Somtoday Mod (addTheme in main_functions.js):
     naam, Pexels-foto en de twee kleuren die Mod er zelf bij zette. Bij de
     meeste thema's zijn dat dezelfde twee kleuren — Mod gebruikt de tweede
     alleen voor de groene, gele, paarse en oranje tinten. */
  const THEMES = [
    { id: 'standaard', name: 'Standaard', primary: '#0067c2', secondary: '#e69b22' },
    { id: 'bergen', name: 'Bergen', photo: 'themes/bergen.jpg', primary: '#3b4117', secondary: '#3b4117' },
    { id: 'eiland', name: 'Eiland', photo: 'themes/eiland.jpg', primary: '#2a83b1', secondary: '#2a83b1' },
    { id: 'zee', name: 'Zee', photo: 'themes/zee.jpg', primary: '#173559', secondary: '#173559' },
    { id: 'bergmeer', name: 'Bergmeer', photo: 'themes/bergmeer.jpg', primary: '#4a6a2f', secondary: '#4a6a2f' },
    { id: 'rivieruitzicht', name: 'Rivieruitzicht', photo: 'themes/rivieruitzicht.jpg', primary: '#526949', secondary: '#526949' },
    { id: 'ruimte', name: 'Ruimte', photo: 'themes/ruimte.jpg', primary: '#0d0047', secondary: '#0d0047' },
    { id: 'bergen-en-ruimte', name: 'Bergen en ruimte', photo: 'themes/bergen-en-ruimte.jpg', primary: '#6489a0', secondary: '#6489a0' },
    { id: 'stad', name: 'Stad', photo: 'themes/stad.jpg', primary: '#18202d', secondary: '#18202d' },
    { id: 'weg', name: 'Weg', photo: 'themes/weg.jpg', primary: '#de3c22', secondary: '#de3c22' },
    { id: 'woestijn', name: 'Woestijn', photo: 'themes/woestijn.jpg', primary: '#ac7a0d', secondary: '#ac7a0d' },
    { id: 'kronkelweg', name: 'Kronkelweg', photo: 'themes/kronkelweg.jpg', primary: '#ee8317', secondary: '#ee8317' },
    { id: 'kat', name: 'Kat', photo: 'themes/kat.jpg', primary: '#2b2d36', secondary: '#ffffff' },
    { id: 'honden', name: 'Honden', photo: 'themes/honden.jpg', primary: '#ee8317', secondary: '#ee8317' },
    { id: 'gamen', name: 'Gamen', photo: 'themes/gamen.jpg', primary: '#1100ff', secondary: '#ffffff' },
    { id: 'biljard', name: 'Biljard', photo: 'themes/biljard.jpg', primary: '#27f56c', secondary: '#13bd4c' },
    { id: 'arcade', name: 'Arcade', photo: 'themes/arcade.jpg', primary: '#fd4ff4', secondary: '#fd4ff4' },
    { id: 'skis', name: "Ski's", photo: 'themes/skis.jpg', primary: '#f71111', secondary: '#f71111' },
    { id: 'schaken', name: 'Schaken', photo: 'themes/schaken.jpg', primary: '#514642', secondary: '#e8e8e8' },
    { id: 'kerstmis', name: 'Kerstmis', photo: 'themes/kerstmis.jpg', primary: '#0dac0d', secondary: '#a50c0c' },
    /* de kleurenthema's die deze extensie al had (zonder foto) */
    { id: 'zonsondergang', name: 'Zonsondergang', primary: '#ff7b54', secondary: '#6a4c93', grad: true, from: '#ff7b54', to: '#ffb26b' },
    { id: 'oceaan', name: 'Oceaan', primary: '#0066ff', secondary: '#0f766e', grad: true, from: '#0066ff', to: '#00c2a8' },
    { id: 'bos', name: 'Bos', primary: '#2f5d3a', secondary: '#b5651d', grad: true, from: '#2f5d3a', to: '#7fb069' },
    { id: 'roze', name: 'Roze', primary: '#d6336c', secondary: '#7048e8', grad: true, from: '#d6336c', to: '#f783ac' },
    { id: 'middernacht', name: 'Middernacht', primary: '#1b2a4a', secondary: '#7aa2f7', grad: true, from: '#0b1020', to: '#26324d' },
    { id: 'monochroom', name: 'Monochroom', primary: '#2b2f36', secondary: '#8a929c', grad: true, from: '#2b2f36', to: '#7a828c' },
    { id: 'herfst', name: 'Herfst', primary: '#b7410e', secondary: '#6b705c', grad: true, from: '#b7410e', to: '#f4a261' },
  ].map((theme) => ({
    ...theme,
    thumb: theme.photo ? theme.photo.replace(/\.jpg$/, '-thumb.jpg') : '',
    photo: theme.photo || '',
  }));

  /* voor de kiezer: hetzelfde pad, maar als echte URL */
  const themeImage = (name) => (name ? resourceURL(`themes/${name}.jpg`) : '');
  const themeThumb = (name) => (name ? resourceURL(`themes/${name}-thumb.jpg`) : '');

  const FONTS = [
    { id: '', name: 'SOMtoday (Open Sans)' },
    { id: 'Gabarito', name: 'Gabarito' },
    { id: 'Inter', name: 'Inter' },
    { id: 'Poppins', name: 'Poppins' },
    { id: 'Montserrat', name: 'Montserrat' },
    { id: 'Nunito', name: 'Nunito' },
    { id: 'Rubik', name: 'Rubik' },
    { id: 'Work Sans', name: 'Work Sans' },
    { id: 'Lora', name: 'Lora' },
    { id: 'Merriweather', name: 'Merriweather' },
    { id: 'Bebas Neue', name: 'Bebas Neue (compact)' },
    { id: 'Oswald', name: 'Oswald (compact)' },
    { id: 'Permanent Marker', name: 'Permanent Marker (handgeschreven)' },
    { id: 'Quicksand', name: 'Quicksand' },
    { id: 'Space Mono', name: 'Space Mono (mono)' },
  ];

  /* ------------------------------------------------------------------ */
  /* kleine helpers                                                     */
  /* ------------------------------------------------------------------ */

  const n = (value) => value === undefined || value === null || value === '';
  const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const deepMerge = (base, patch) => {
    const out = Array.isArray(base) ? base.slice() : { ...(base || {}) };
    if (!patch || typeof patch !== 'object') return out;
    for (const [key, value] of Object.entries(patch)) {
      if (value && typeof value === 'object' && !Array.isArray(value) && base && typeof base[key] === 'object' && !Array.isArray(base[key])) {
        out[key] = deepMerge(base[key], value);
      } else if (Array.isArray(value)) {
        out[key] = value.slice();
      } else {
        out[key] = value;
      }
    }
    return out;
  };
  const normalize = (raw) => {
    const base = deepMerge(DEFAULTS, raw && typeof raw === 'object' ? raw : {});
    // een paar harde randen, zodat een oude of kapotte opslag nooit raar doet
    if (!['none', 'image', 'slideshow', 'color', 'live'].includes(base.bg.type)) base.bg.type = 'none';
    base.bg.items = (Array.isArray(base.bg.items) ? base.bg.items : []).filter((item) => item && item.id);
    base.bg.items.forEach((item) => {
      if (!['image', 'gif', 'video', 'url'].includes(item.kind)) item.kind = 'image';
      item.duration = clamp(item.duration || SLIDE_DEFAULT, SLIDE_MIN, SLIDE_MAX);
    });
    base.bg.filters.brightness = clamp(base.bg.filters.brightness, 0, 200);
    base.bg.filters.opacity = clamp(base.bg.filters.opacity, 0, 100);
    base.bg.dim = clamp(base.bg.dim, 0, 90);
    base.ui.transparency = clamp(base.ui.transparency, 0, 100);
    base.ui.blur = clamp(base.ui.blur, 0, 40);
    base.packs = (Array.isArray(base.packs) ? base.packs : []).filter((pack) => pack && pack.id && pack.name);
    base.packMaker = String(base.packMaker || '').slice(0, 40);
    /* The font selector only supports these bundled choices; also keep an
       imported/custom value from injecting malformed CSS into the style tag. */
    if (!FONTS.some((font) => font.id === String(base.extras.font || ''))) base.extras.font = '';
    base.extras.nicknames = (Array.isArray(base.extras.nicknames) ? base.extras.nicknames : [])
      .filter((x) => x && (x.teacher || x.nick))
      .slice(0, 60)
      .map((x) => ({ teacher: String(x.teacher || '').slice(0, 80), abbr: String(x.abbr || '').slice(0, 12), nick: String(x.nick || '').slice(0, 80) }));
    const christmas = base.extras.christmas || {};
    base.extras.christmas = {
      snow: christmas.snow !== false,
      tree: christmas.tree !== false,
      sommy: christmas.sommy !== false,
      managed: christmas.managed === true,
    };
    return base;
  };

  /* ------------------------------------------------------------------ */
  /* opslag: het hele `sceState`, met ons blok erin                     */
  /* ------------------------------------------------------------------ */

  const hasChromeStorage = () => {
    try {
      return !!(window.chrome && chrome.storage && chrome.storage.local);
    } catch (e) {
      return false;
    }
  };
  const storageKind = hasChromeStorage() ? 'chrome' : 'local';

  function readState() {
    return new Promise((resolve) => {
      if (storageKind === 'chrome') {
        try {
          chrome.storage.local.get(STORE_KEY, (value) => {
            if (chrome.runtime && chrome.runtime.lastError) return resolve({});
            resolve((value && value[STORE_KEY]) || {});
          });
          return;
        } catch (e) {
          resolve({});
          return;
        }
      }
      try {
        resolve(JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {});
      } catch (e) {
        resolve({});
      }
    });
  }

  function writeState(state) {
    if (storageKind === 'chrome') {
      try {
        chrome.storage.local.set({ [STORE_KEY]: state });
      } catch (e) {
        /* niets aan te doen */
      }
      return;
    }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (e) {
      /* quota */
    }
  }

  let state = normalize(null);

  /* De instellingen uit Instellingen → Menu & Layout en → Privacy staan in
     dezelfde opslag maar niet in `mod`: we lezen ze hier mee, zodat het thema
     en de privacy-schakelaars meteen doorwerken. */
  let uiPrefs = {};

  async function load() {
    const raw = await readState();
    state = normalize(raw && raw.mod);
    uiPrefs = (raw && raw.settings) || {};
    return state;
  }

  /* alles wat de UI wijzigt komt hier langs: lezen, samenvoegen, bewaren */
  async function save(patch, options = {}) {
    const raw = await readState();
    const next = raw && typeof raw === 'object' ? raw : {};
    next.mod = deepMerge(normalize(next.mod), patch || {});
    next.mod = normalize(next.mod);
    writeState(next);
    state = next.mod;
    if (!options.silent) {
      paintAll();
      document.dispatchEvent(new CustomEvent(MOD_EVENT, { detail: { state } }));
    }
    return state;
  }

  /* ------------------------------------------------------------------ */
  /* bestanden: IndexedDB                                               */
  /* ------------------------------------------------------------------ */

  const DB_NAME = 'sceModMedia';
  const DB_STORE = 'files';
  let dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      let done = false;
      const fail = () => {
        if (!done) {
          done = true;
          resolve(null);
        }
      };
      try {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE, { keyPath: 'id' });
        };
        request.onsuccess = () => {
          if (done) return;
          done = true;
          resolve(request.result);
        };
        request.onerror = fail;
        request.onblocked = fail;
      } catch (e) {
        fail();
      }
    });
    return dbPromise;
  }

  async function dbPut(record) {
    const db = await openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(record);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  }

  async function dbGet(id) {
    const db = await openDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(DB_STORE, 'readonly');
        const req = tx.objectStore(DB_STORE).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function dbAll() {
    const db = await openDb();
    if (!db) return [];
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(DB_STORE, 'readonly');
        const req = tx.objectStore(DB_STORE).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      } catch (e) {
        resolve([]);
      }
    });
  }

  async function dbDelete(id) {
    const db = await openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  }

  const urlCache = new Map();
  const objectUrl = (id, blob) => {
    if (!blob) return '';
    const hit = urlCache.get(id);
    if (hit && hit.blob === blob) return hit.url;
    if (hit) URL.revokeObjectURL(hit.url);
    const url = URL.createObjectURL(blob);
    urlCache.set(id, { blob, url });
    return url;
  };

  const kindOf = (mime, name) => {
    const type = String(mime || '').toLowerCase();
    const ext = String(name || '').toLowerCase().split('.').pop();
    if (type.startsWith('video/') || ['mp4', 'webm', 'mov', 'm4v'].includes(ext)) return 'video';
    if (type === 'image/gif' || ext === 'gif') return 'gif';
    return 'image';
  };

  /* de duur van een video uitlezen (vóór we hem bewaren) */
  function readVideoDuration(file) {
    return new Promise((resolve) => {
      let settled = false;
      const done = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      try {
        const url = URL.createObjectURL(file);
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.muted = true;
        video.onloadedmetadata = () => {
          const value = Number.isFinite(video.duration) ? video.duration : 0;
          URL.revokeObjectURL(url);
          done(value);
        };
        video.onerror = () => {
          URL.revokeObjectURL(url);
          done(0);
        };
        window.setTimeout(() => done(0), 4000);
        video.src = url;
      } catch (e) {
        done(0);
      }
    });
  }

  const media = {
    validate({ kind, duration, size, name }) {
      if (size > FILE_MAX_BYTES) {
        return { ok: false, reason: 'too-big', message: `Dit bestand is groter dan ${Math.round(FILE_MAX_BYTES / 1024 / 1024)} MB.` };
      }
      if (kind === 'video' && duration > VIDEO_MAX_SECONDS + 0.5) {
        return {
          ok: false,
          reason: 'too-long',
          message: `Deze video duurt ${Math.round(duration)} seconden — video's mogen tot ${VIDEO_MAX_SECONDS} seconden duren.`,
        };
      }
      if (kind === 'video' && duration <= 0) {
        return { ok: false, reason: 'no-duration', message: `Van "${name || 'deze video'}" konden we de duur niet lezen.` };
      }
      return { ok: true };
    },

    /* een bestand erbij: eerst controleren, dan bewaren */
    async add(file) {
      if (!file) return { ok: false, reason: 'empty' };
      const kind = kindOf(file.type, file.name);
      const duration = kind === 'video' ? await readVideoDuration(file) : 0;
      const check = media.validate({ kind, duration, size: file.size, name: file.name });
      if (!check.ok) return check;
      const id = `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
      const stored = await dbPut({ id, name: file.name, mime: file.type, kind, duration, size: file.size, blob: file, added: Date.now() });
      if (!stored) return { ok: false, reason: 'storage', message: 'Bewaren lukte niet (de opslag van de browser is vol?).' };
      const item = {
        id,
        name: file.name,
        kind,
        duration: kind === 'video' ? Math.min(Math.round(duration) || SLIDE_DEFAULT, SLIDE_MAX) : SLIDE_DEFAULT,
        size: file.size,
        mime: file.type,
      };
      return { ok: true, item };
    },

    /* voor de diavoorstelling en de tests: een item zonder bestand (bijv. een link) */
    addUrl(url, name, duration = SLIDE_DEFAULT) {
      const clean = String(url || '').trim();
      if (!/^https?:\/\//i.test(clean)) return { ok: false, reason: 'url', message: 'Een achtergrondlink moet met http(s):// beginnen.' };
      return {
        ok: true,
        item: {
          id: `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
          name: name || clean.replace(/^https?:\/\//i, '').slice(0, 40),
          kind: 'url',
          duration: clamp(duration, SLIDE_MIN, SLIDE_MAX),
          url: clean,
          mime: 'image/*',
        },
      };
    },

    async list() {
      const rows = await dbAll();
      return rows.map((row) => ({ id: row.id, name: row.name, kind: row.kind, duration: row.duration, size: row.size, mime: row.mime }));
    },

    async url(id) {
      const row = await dbGet(id);
      return row ? objectUrl(id, row.blob) : '';
    },

    async blob(id) {
      const row = await dbGet(id);
      return row ? row.blob : null;
    },

    async remove(id) {
      const hit = urlCache.get(id);
      if (hit) {
        URL.revokeObjectURL(hit.url);
        urlCache.delete(id);
      }
      return dbDelete(id);
    },

    async clear() {
      const rows = await dbAll();
      for (const row of rows) await dbDelete(row.id);
      for (const [, hit] of urlCache) URL.revokeObjectURL(hit.url);
      urlCache.clear();
    },

    maxSeconds: VIDEO_MAX_SECONDS,
    maxBytes: FILE_MAX_BYTES,
  };

  /* ------------------------------------------------------------------ */
  /* de laag achter de pagina                                           */
  /* ------------------------------------------------------------------ */

  let layer = null;
  let mediaHost = null;
  let dimHost = null;
  let liveCanvas = null;
  let liveFrame = 0;
  let slideTimer = 0;
  let slideIndex = 0;
  let currentItem = null;
  let imageRequestId = 0;

  function ensureLayer() {
    if (layer && layer.isConnected) return layer;
    layer = document.getElementById('sce-mod-bg');
    if (!layer) {
      layer = el('div');
      layer.id = 'sce-mod-bg';
      layer.setAttribute('aria-hidden', 'true');
      layer.innerHTML = '<div class="sce-mod-bg-media"></div><canvas class="sce-mod-bg-live" hidden></canvas><div class="sce-mod-bg-dim"></div>';
      document.body.appendChild(layer);
    }
    mediaHost = layer.querySelector('.sce-mod-bg-media');
    dimHost = layer.querySelector('.sce-mod-bg-dim');
    liveCanvas = layer.querySelector('.sce-mod-bg-live');
    return layer;
  }

  const filtersOf = (filters) =>
    [
      `brightness(${filters.brightness}%)`,
      `contrast(${filters.contrast}%)`,
      `saturate(${filters.saturate}%)`,
      `opacity(${filters.opacity}%)`,
      `hue-rotate(${filters.huerotate}deg)`,
      `grayscale(${filters.grayscale}%)`,
      `sepia(${filters.sepia}%)`,
      `invert(${filters.invert}%)`,
      `blur(${filters.blur}px)`,
    ].join(' ');

  function stopLive() {
    if (liveFrame) cancelAnimationFrame(liveFrame);
    liveFrame = 0;
    if (liveCanvas) liveCanvas.hidden = true;
  }

  function stopSlideshow() {
    if (slideTimer) window.clearTimeout(slideTimer);
    slideTimer = 0;
  }

  /* één beeld neerzetten (foto, GIF, video of een link). Laad het volgende
     beeld eerst buiten beeld in en wissel daarna pas; zo ontstaat geen zwart
     gat wanneer de netwerk- of IndexedDB-afbeelding nog niet klaar is. */
  async function showItem(item, { slideshow = false } = {}) {
    if (!mediaHost || !item) return;
    const requestId = ++imageRequestId;
    currentItem = item;
    let url = item.kind === 'url' ? item.url : await media.url(item.id);
    if (requestId !== imageRequestId || !mediaHost) return;
    if (!url) {
      if (!mediaHost.querySelector('img, video')) mediaHost.dataset.kind = 'missing';
      return;
    }
    if (item.kind === 'video') {
      const video = el('video', 'sce-mod-bg-video');
      video.muted = true;
      video.loop = true;
      video.autoplay = true;
      video.playsInline = true;
      video.setAttribute('muted', '');
      video.setAttribute('aria-hidden', 'true');
      video.src = url;
      if (requestId !== imageRequestId || !mediaHost) return;
      mediaHost.replaceChildren(video);
      mediaHost.dataset.kind = 'video';
      const playing = video.play();
      if (playing && playing.catch) playing.catch(() => {});
    } else {
      const img = el('img', 'sce-mod-bg-img');
      img.alt = '';
      img.decoding = 'async';
      img.src = url;
      try {
        await img.decode();
      } catch (e) {
        /* Houd het vorige beeld vast zolang het nieuwe niet geladen is. */
        if (requestId === imageRequestId && !mediaHost.querySelector('img, video')) mediaHost.dataset.kind = 'missing';
        return;
      }
      if (requestId !== imageRequestId || !mediaHost) return;
      const previous = [...mediaHost.querySelectorAll('img, video')];
      mediaHost.appendChild(img);
      mediaHost.dataset.kind = item.kind === 'url' ? 'url' : item.kind === 'gif' ? 'gif' : 'image';
      measureImage(img);
      window.setTimeout(() => previous.forEach((node) => node.remove()), 700);
    }
    if (slideshow && layer) layer.dataset.slide = item.id;
  }

  function startSlideshow() {
    if (!state.bg.items.length) return;
    stopSlideshow();
    const pick = () => {
      const items = state.bg.items;
      if (!items.length) return null;
      if (state.bg.shuffle) {
        let next = slideIndex;
        if (items.length > 1) {
          while (next === slideIndex) next = Math.floor(Math.random() * items.length);
        }
        slideIndex = next;
      } else {
        slideIndex = slideIndex % items.length;
      }
      return items[slideIndex];
    };
    const step = () => {
      const item = pick();
      if (!item) return;
      showItem(item, { slideshow: true }).then(() => {
        if (!mediaHost || state.bg.type !== 'slideshow') return;
        mediaHost.style.filter = filtersOf(state.bg.filters);
        const seconds = clamp(item.duration || SLIDE_DEFAULT, SLIDE_MIN, SLIDE_MAX);
        slideIndex = (slideIndex + 1) % state.bg.items.length;
        slideTimer = window.setTimeout(step, seconds * 1000);
      });
    };
    step();
  }

  /* de "live" achtergrond: drie kleuren die rustig door elkaar bewegen */
  function startLive() {
    if (!liveCanvas) return;
    const colors = [state.bg.live.c1, state.bg.live.c2, state.bg.live.c3].map((c) => c || '#000');
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canvas = liveCanvas;
    canvas.hidden = false;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
    };
    resize();
    const blobs = [
      { x: 0.25, y: 0.3, r: 0.75, dx: 0.00013, dy: 0.00021, phase: 0 },
      { x: 0.75, y: 0.6, r: 0.8, dx: -0.00017, dy: 0.00014, phase: 2 },
      { x: 0.5, y: 0.85, r: 0.65, dx: 0.00011, dy: -0.00019, phase: 4 },
    ];
    let started = 0;
    const draw = (time) => {
      if (!started) started = time;
      const t = time - started;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, w, h);
      blobs.forEach((blob, index) => {
        const x = (blob.x + Math.sin(t * blob.dx + blob.phase) * 0.22) * w;
        const y = (blob.y + Math.cos(t * blob.dy + blob.phase) * 0.18) * h;
        const radius = Math.min(w, h) * (blob.r + Math.sin(t * 0.0002 + blob.phase) * 0.08);
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, radius));
        const color = colors[(index + 1) % colors.length];
        gradient.addColorStop(0, color);
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, w, h);
      });
      ctx.globalAlpha = 1;
      if (!reduce) liveFrame = requestAnimationFrame(draw);
    };
    liveFrame = requestAnimationFrame(draw);
    window.addEventListener('resize', resize, { passive: true });
  }

  /* De kleur of gradiënt van de achtergrond: hij staat zowel op de laag als
     op <html> zelf. Zo blijft hij zichtbaar, ook als een paginaonderdeel van
     SOMtoday met een eigen achtergrond eroverheen ligt. */
  function paintPageColor(bg) {
    const root = document.documentElement;
    if (bg && bg.type === 'color') {
      const image = bg.colorGradient
        ? `linear-gradient(${bg.gradientAngle || 135}deg, ${bg.color}, ${bg.color2})`
        : 'none';
      root.style.setProperty('--sce-page-bg-image', image);
      root.style.setProperty('--sce-page-bg-color', bg.colorGradient ? 'transparent' : bg.color);
      return;
    }
    root.style.removeProperty('--sce-page-bg-image');
    root.style.removeProperty('--sce-page-bg-color');
  }

  /* ------------------------------------------------------------------ */
  /* licht of donker?                                                   */
  /* ------------------------------------------------------------------ */

  /* Onze eigen onderdelen (het instellingenpaneel, de cijferspagina) moeten
     weten of de ondergrond licht of donker is. SOMtoday's eigen donkere modus
     is de eerste bron; een donkere kleur of foto van het thema de tweede. */
  const SCHEME_LUM = 118;
  let photoLum = null; // gemiddelde helderheid van de foto-achtergrond

  function somIsDark() {
    const root = document.documentElement;
    return root.classList.contains('dark') || root.classList.contains('night');
  }

  function setSchema(dark) {
    const root = document.documentElement;
    const value = dark ? 'dark' : 'light';
    if (root.dataset.sceSchema === value) return;
    root.dataset.sceSchema = value;
    root.dataset.sceDark = dark ? '1' : '0';
  }

  /* Licht, Donker, Night of Auto — en "Gebruik systeemvoorkeur" laat het
     hele menu je systeem volgen. Auto kijkt naar de systeeminstelling van de
     computer (prefers-color-scheme). */
  function themaStand() {
    if (uiPrefs.sysMenu === true) return 'auto';
    const stand = uiPrefs.themaStand;
    return stand === 'donker' || stand === 'night' || stand === 'auto' || stand === 'licht' ? stand : 'licht';
  }

  const osDonker = () => {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    } catch (e) {
      return false;
    }
  };

  function paintSchema(bg) {
    const stand = themaStand();
    let dark = somIsDark();
    if (stand === 'donker' || stand === 'night') dark = true;
    else if (stand === 'auto') dark = dark || osDonker();
    const rootEl = document.documentElement;
    rootEl.dataset.sceNight = stand === 'night' ? '1' : '0';
    rootEl.dataset.sceThema = stand;
    if (bg && bg.type === 'color') {
      const a = hexToRgb(bg.color || '#ffffff');
      const b = bg.colorGradient ? hexToRgb(bg.color2 || bg.color) : a;
      const lum = (luminance(a) + luminance(b)) / 2;
      dark = dark || lum < SCHEME_LUM;
      photoLum = null;
    } else if (bg && (bg.type === 'image' || bg.type === 'slideshow' || bg.type === 'live')) {
      /* een donkere foto of een flink verduisterde foto maakt de pagina donker */
      if (typeof photoLum === 'number') dark = dark || photoLum < SCHEME_LUM;
      dark = dark || clamp(bg.dim, 0, 90) >= 45;
    }
    setSchema(dark);
  }

  /* de helderheid van een foto, één keer bij het laden (32 × 32 is genoeg) */
  function measureImage(img) {
    try {
      const data = drawToCanvas(img, 32, 32);
      if (!data) return;
      let sum = 0;
      let n = 0;
      for (let i = 0; i < data.length; i += 4) {
        sum += luminance([data[i], data[i + 1], data[i + 2]]);
        n += 1;
      }
      if (!n) return;
      photoLum = sum / n;
      paintSchema(state.bg);
    } catch (e) {
      /* niets: dan blijft het schema zoals het was */
    }
  }

  /* de achtergrond helemaal opnieuw opbouwen */
  function paintBackground() {
    const bg = state.bg;
    imageRequestId += 1;
    stopSlideshow();
    stopLive();
    const root = document.documentElement;
    paintPageColor(bg);
    paintSchema(bg);

    if (bg.type === 'none') {
      if (layer) {
        layer.hidden = true;
        layer.style.background = '';
        if (mediaHost) mediaHost.innerHTML = '';
      }
      root.dataset.sceBg = '0';
      root.dataset.sceBgType = 'none';
      return;
    }

    ensureLayer();
    layer.hidden = false;
    root.dataset.sceBg = '1';
    root.dataset.sceBgType = bg.type;
    if (dimHost) {
      dimHost.style.opacity = String(clamp(bg.dim, 0, 90) / 100);
      dimHost.hidden = clamp(bg.dim, 0, 90) === 0;
    }

    if (bg.type === 'color') {
      const paint = bg.colorGradient
        ? `linear-gradient(${bg.gradientAngle || 135}deg, ${bg.color}, ${bg.color2})`
        : bg.color;
      if (layer) layer.style.background = paint;
      if (mediaHost) {
        mediaHost.innerHTML = '';
        mediaHost.dataset.kind = 'color';
        mediaHost.style.filter = 'none';
        mediaHost.style.background = paint;
      }
      return;
    }
    if (layer) layer.style.background = '';

    if (bg.type === 'live') {
      if (mediaHost) {
        mediaHost.innerHTML = '';
        mediaHost.dataset.kind = 'live';
        mediaHost.style.background = '';
      }
      startLive();
      return;
    }

    if (mediaHost) {
      mediaHost.style.background = '';
      mediaHost.style.filter = filtersOf(bg.filters);
    }

    if (bg.type === 'image') {
      const item = bg.items.find((x) => x.id === bg.active) || bg.items[0];
      if (item) showItem(item).then(() => mediaHost && (mediaHost.style.filter = filtersOf(bg.filters)));
      return;
    }

    if (bg.type === 'slideshow') {
      slideIndex = 0;
      startSlideshow();
    }
  }

  /* ------------------------------------------------------------------ */
  /* kleuren en thema's                                                 */
  /* ------------------------------------------------------------------ */

  /* De elf helderheden die Somtoday zelf gebruikt voor elke kleurfamilie.
     Deze getallen komen letterlijk uit Somtoday Mod (main_functions.js,
     updateCssVariables); ze zijn niet door ons gekozen. */
  const BLUE_RAMP = [241, 220, 198, 169, 140, 115, 89, 81, 56, 52, 48];
  const GREEN_RAMP = [245, 228, 209, 200, 192, 183, 160, 137, 114, 68, 46];
  const YELLOW_RAMP = [241, 220, 198, 190, 180, 173, 162, 137, 114, 68, 46];
  const PURPLE_RAMP = [231, 201, 170, 126, 100, 88, 77, 65, 53, 50, 41];
  const ORANGE_RAMP = [241, 220, 198, 180, 168, 155, 141, 90, 56, 52, 48];

  const hexToRgb = (hex) => {
    const clean = String(hex || '').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    if (!/^[0-9a-f]{6}$/i.test(full)) return [0, 103, 194];
    return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
  };
  const rgbToHex = (rgb) =>
    '#' +
    rgb
      .map((v) => {
        const h = Math.max(0, Math.min(255, Math.round(v))).toString(16);
        return h.length === 1 ? '0' + h : h;
      })
      .join('');
  const luminance = (rgb) => Math.round(0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]);

  /* --- de kleurmachine van Somtoday Mod, functie voor functie ---------- */
  /* `adjust` telt bij elke kleurcomponent hetzelfde op (en klemt op 0..255),
     precies zoals colors.js in Somtoday Mod. */
  function adjust(color, amount) {
    const hex = String(color).replace(/^#/, '');
    const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
    const parts = full.match(/.{2}/g).map((pair) => {
      const value = Math.max(Math.min(255, parseInt(pair, 16) + amount), 0);
      const out = value.toString(16);
      return out.length < 2 ? '0' + out : out;
    });
    return '#' + parts.join('');
  }

  function adjustColorChannel(channel, color, value) {
    const rgb = hexToRgb(color);
    rgb[channel] = Math.min(Math.max(rgb[channel] + value, 0), 255);
    return rgbToHex(rgb);
  }

  /* Schuif een kleur naar een bepaalde helderheid. Somtoday Mod doet dit in
     vijf stappen (en daarna een correctie voor kleuren die op één kanaal veel
     feller zijn, zoals het standaardblauw); dat gedrag nemen we over. */
  function toBrightness(color, target) {
    const goal = Number(target);
    const startColor = color;
    let current = String(color);
    for (let i = 1; i <= 5; i++) {
      const brightness = Math.round(luminance(hexToRgb(current)));
      current = adjust(current, goal - brightness);
    }
    const rgbcolor = hexToRgb(startColor);
    const factor = Math.round(goal * -0.15);
    if (rgbcolor[2] > rgbcolor[0] && rgbcolor[2] > rgbcolor[1] && rgbcolor[2] + 50 > rgbcolor[0] + rgbcolor[1]) {
      current = adjustColorChannel(1, adjustColorChannel(0, current, factor), factor);
    } else if (rgbcolor[0] > rgbcolor[2] && rgbcolor[0] > rgbcolor[1] && rgbcolor[0] + 50 > rgbcolor[1] + rgbcolor[2]) {
      current = adjustColorChannel(2, adjustColorChannel(1, current, factor), factor);
    } else if (rgbcolor[1] > rgbcolor[0] && rgbcolor[1] > rgbcolor[2] && rgbcolor[1] + 50 > rgbcolor[0] + rgbcolor[2]) {
      current = adjustColorChannel(2, adjustColorChannel(0, current, factor), factor);
    }
    return current;
  }

  /* De standaardkleuren van Somtoday zelf: staan die erop, dan hoeft er niets
     overschreven te worden (Somtoday Mod doet dat ook zo). */
  const DEFAULT_PRIMARY = '#0067c2';
  const DEFAULT_SECONDARY = '#e69b22';

  const normalizeHex = (value, fallback) => {
    const clean = String(value || '').trim().toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(clean)) return clean;
    if (/^#[0-9a-f]{3}$/.test(clean)) {
      return '#' + clean.slice(1).split('').map((c) => c + c).join('');
    }
    return fallback;
  };

  /* De kleuren van een thema toepassen. Dit is precies wat Somtoday Mod doet:
     we vervangen niet hun `--action-primary-*` of `--bg-neutral-*`, maar de
     vijf kleurkolommen die Somtoday zelf overal gebruikt (`--blue-0` t/m
     `--blue-100`, en dezelfde reeks voor groen, geel, paars en oranje). De
     blauwe reeks komt uit de primaire kleur, de andere vier uit de secundaire.
     Doordat elke kolom dezelfde elf helderheden heeft, blijven lichte vlakken
     licht en donkere vlakken donker — en de tekst die Somtoday erop zet,
     verwijst naar zo'n stap, dus die klopt automatisch. */
  function colorPalette(primary, secondary) {
    const ramps = [
      ['blue', BLUE_RAMP, primary],
      ['green', GREEN_RAMP, secondary],
      ['yellow', YELLOW_RAMP, secondary],
      ['purple', PURPLE_RAMP, secondary],
      ['orange', ORANGE_RAMP, secondary],
    ];
    const out = {};
    for (const [name, steps, base] of ramps) {
      out[name] = steps.map((target) => toBrightness(base, target));
    }
    return out;
  }

  function paintColors() {
    const theme = state.theme;
    let style = document.getElementById('sce-mod-colors');
    if (!style) {
      style = el('style');
      style.id = 'sce-mod-colors';
      document.head.appendChild(style);
    }
    const solidPrimary = normalizeHex(theme.primary, DEFAULT_PRIMARY);
    const secondary = normalizeHex(theme.secondary, DEFAULT_SECONDARY);
    const pg = theme.primaryGrad || DEFAULTS.theme.primaryGrad;
    const sg = theme.secondaryGrad || DEFAULTS.theme.secondaryGrad;
    /* Als de primaire gradiënt aan staat, is zijn eerste kleur de basis van
       het primaire palet; de oude effen kleur mag hem niet overschrijven. */
    const primary = pg.on ? normalizeHex(pg.from, solidPrimary) : solidPrimary;
    const gradFrom = normalizeHex(pg.from, primary);
    const gradTo = normalizeHex(pg.to, primary);
    const gradAngle = clamp(pg.angle, 0, 360);
    const secondaryFrom = normalizeHex(sg.from, secondary);
    const secondaryTo = normalizeHex(sg.to, secondary);
    const secondaryAngle = clamp(sg.angle, 0, 360);
    const primaryGrad = `linear-gradient(${gradAngle}deg, ${gradFrom}, ${gradTo})`;
    const secondaryGrad = `linear-gradient(${secondaryAngle}deg, ${secondaryFrom}, ${secondaryTo})`;
    const palette = colorPalette(primary, secondary);

    /* `:root, :root.dark.dark` — dezelfde selectors als Somtoday Mod, zodat
       ook de donkere variant van Somtoday onze kolommen gebruikt. */
    let columns = '';
    if (primary !== DEFAULT_PRIMARY || secondary !== DEFAULT_SECONDARY) {
      columns = ':root, :root.dark.dark {\n';
      for (const [name, steps] of Object.entries(palette)) {
        steps.forEach((value, index) => {
          columns += `  --${name}-${index * 10}: ${value};\n`;
        });
      }
      columns += '}\n';
    }

    style.textContent = `
      ${columns}
      /* Onze eigen onderdelen (knoppen, tabbladen, het instellingenpaneel)
         gebruiken dezelfde stappen als Somtoday: --blue-60 is de primaire
         kleur met tekst in --blue-0, net als in Somtoday's eigen knoppen. */
      :root {
        /* These tokens are consumed as text/icon colors throughout the app,
           so they must remain solid colors even when the visual accent is a gradient. */
        --sce-primary: ${primary};
        --sce-primary-strong: ${palette.blue[8]};
        --sce-primary-grad: ${primaryGrad};
        --sce-secondary-grad: ${secondaryGrad};
        --sce-theme-primary: ${primary};
        --sce-theme-secondary: ${secondary};
      }
      ${
        pg.on
          ? `:root { --sce-primary-grad-on: 1; }
             .sce-btn--primary, .sce-lm-add, .sce-links-add, .sce-tab.is-on,
             .sce-set-opt.is-on, .sce-set-tab.is-on, .sce-set-switch.is-on .sce-set-knob {
               background-image: ${primaryGrad};
               background-color: transparent !important;
             }`
          : ''
      }
      ${
        sg.on
          ? `.sce-btn--secondary { background-image: ${secondaryGrad}; }`
          : ''
      }
    `;
    const root = document.documentElement;
    root.dataset.sceGradPrimary = pg.on ? '1' : '0';
    root.dataset.sceGradSecondary = sg.on ? '1' : '0';
    root.dataset.sceOnPrimary = luminance(hexToRgb(primary)) > 150 ? 'dark' : 'light';
    root.dataset.sceTheme = theme.preset || 'eigen';
    root.dataset.scePalette = primary === DEFAULT_PRIMARY && secondary === DEFAULT_SECONDARY ? 'standaard' : 'eigen';
  }

  function applyTheme(theme) {
    return save({ theme: deepMerge(state.theme, theme || {}) });
  }

  /* De achtergrond die bij een thema hoort: de foto als het thema er een
     heeft, anders de kleur — en bij de kleurenthema's de gradiënt die je op
     de kaart ziet. `Standaard` haalt de achtergrond weg. */
  function backgroundFor(preset) {
    if (!preset) return null;
    if (preset.id === 'standaard') return { type: 'none' };
    if (preset.photo) {
      return {
        type: 'image',
        active: `theme-${preset.id}`,
        items: [{ id: `theme-${preset.id}`, name: preset.name, kind: 'url', url: themeImage(preset.id), duration: SLIDE_DEFAULT }],
      };
    }
    if (preset.grad) {
      return {
        type: 'color',
        color: preset.from || preset.primary,
        color2: preset.to || preset.secondary,
        colorGradient: true,
        gradientAngle: 135,
      };
    }
    return { type: 'color', color: preset.primary, color2: preset.secondary, colorGradient: false, gradientAngle: 135 };
  }

  /* Een thema toepassen: de kleuren, en — tenzij je `background: false`
     meegeeft — ook de achtergrond die erbij hoort. Zo werkt een kleurenthema
     ook echt als achtergrond en niet alleen als accentkleur. */
  function usePreset(id, options = {}) {
    const preset = THEMES.find((t) => t.id === id) || (id === 'somtoday' ? THEMES[0] : null);
    if (!preset) return Promise.resolve(state.theme);
    const theme = {
      preset: preset.id,
      primary: preset.primary,
      secondary: preset.secondary,
      primaryGrad: {
        /* een thema met een gradiënt zet hem aan (dat is wat je op de kaart
           ziet); de schakelaar blijft daarna gewoon van jou */
        on: !!preset.grad,
        from: preset.from || preset.primary,
        to: preset.to || toBrightness(preset.primary, 120),
        angle: 135,
      },
      secondaryGrad: { on: false, from: preset.secondary, to: toBrightness(preset.secondary, 120), angle: 135 },
    };
    const patch = { theme };
    if (preset.id === 'kerstmis') {
      patch.extras = { christmas: { snow: true, tree: true, sommy: true, managed: true } };
    }
    if (options.background !== false) {
      const bg = backgroundFor(preset);
      if (bg) patch.bg = bg;
    }
    return save(patch);
  }

  /* ------------------------------------------------------------------ */
  /* kleuren uit een foto halen                                         */
  /* ------------------------------------------------------------------ */

  /* We verkleinen de foto tot een postzegel, tellen de kleuren in blokjes en
     kiezen de twee die het beeld het beste samenvatten: de meest voorkomende
     kleur met genoeg kleur (primair) en de meest voorkomende kleur die daar
     ver genoeg vanaf staat (secundair). Zo voelt het thema bij de foto in
     plaats van bij een willekeurige kleur. */
  function colorsFromPixels(data) {
    const buckets = new Map();
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      const lum = luminance([r, g, b]);
      // bijna wit en bijna zwart zeggen niets over de sfeer
      if (lum > 236 || lum < 22) continue;
      if (sat < 0.12) continue;
      const key = `${r >> 4}-${g >> 4}-${b >> 4}`;
      const hit = buckets.get(key);
      const weight = 1 + sat * 2 + (1 - Math.abs(lum - 128) / 128);
      if (hit) {
        hit.n += weight;
        hit.r += r * weight;
        hit.g += g * weight;
        hit.b += b * weight;
      } else {
        buckets.set(key, { n: weight, r: r * weight, g: g * weight, b: b * weight, sat, lum });
      }
    }
    const list = [...buckets.values()]
      .map((b) => ({
        hex: rgbToHex([b.r / b.n, b.g / b.n, b.b / b.n]),
        n: b.n,
        sat: b.sat,
        lum: b.lum,
      }))
      .sort((a, b) => b.n - a.n);
    if (!list.length) return { primary: '', secondary: '' };

    const primary = list[0].hex;
    const p = hexToRgb(primary);
    const distance = (hex) => {
      const c = hexToRgb(hex);
      const dr = c[0] - p[0];
      const dg = c[1] - p[1];
      const db = c[2] - p[2];
      return Math.sqrt(dr * dr + dg * dg + db * db);
    };
    const second = list.find((c) => distance(c.hex) > 90) || list[1] || list[0];
    return {
      primary,
      secondary: second.hex,
      /* de tekst op deze kleur: wit op donker, donker op licht */
      onPrimary: readableOn(primary),
      onSecondary: readableOn(second.hex),
    };
  }

  /* wit of bijna-zwart, wie het beste leest op deze kleur */
  function readableOn(color) {
    const rgb = hexToRgb(color);
    return luminance(rgb) > 150 ? '#14181d' : '#ffffff';
  }

  function drawToCanvas(source, width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    try {
      ctx.drawImage(source, 0, 0, width, height);
      return ctx.getImageData(0, 0, width, height).data;
    } catch (e) {
      return null; // een foto van een andere site mag niet in een canvas
    }
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      if (/^https?:/i.test(src)) img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  /* de kleuren van een foto, een GIF of het eerste beeld van een video */
  async function colorsOf(item) {
    if (!item) return null;
    if (item.colors && item.colors.primary) return item.colors;
    try {
      if (item.kind === 'video') {
        const blob = await media.blob(item.id);
        if (!blob) return null;
        const url = URL.createObjectURL(blob);
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.src = url;
        const ready = await new Promise((resolve) => {
          video.onloadeddata = () => resolve(true);
          video.onerror = () => resolve(false);
          window.setTimeout(() => resolve(false), 2500);
        });
        if (!ready) {
          URL.revokeObjectURL(url);
          return null;
        }
        try {
          video.currentTime = Math.min(0.4, (video.duration || 1) / 2);
        } catch (e) {
          /* niets */
        }
        await new Promise((resolve) => window.setTimeout(resolve, 220));
        const data = drawToCanvas(video, 48, 48);
        URL.revokeObjectURL(url);
        return data ? colorsFromPixels(data) : null;
      }
      let src = item.url || '';
      let objectUrl = '';
      if (!src) {
        const blob = await media.blob(item.id);
        if (!blob) return null;
        objectUrl = URL.createObjectURL(blob);
        src = objectUrl;
      }
      const img = await loadImage(src);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (!img) return null;
      const data = drawToCanvas(img, 48, 48);
      return data ? colorsFromPixels(data) : null;
    } catch (e) {
      return null;
    }
  }

  /* en meteen toepassen: dit is wat "automatisch de kleuren eruit pikken" doet */
  async function themeFromItem(item, options = {}) {
    if (!item) return null;
    const colors = await colorsOf(item);
    if (!colors || !colors.primary) return null;
    const patch = {
      theme: {
        preset: 'eigen',
        primary: colors.primary,
        secondary: colors.secondary || colors.primary,
      },
    };
    if (options.withBackground !== false) {
      patch.bg = { type: state.bg.type === 'none' ? 'image' : state.bg.type, active: item.id };
    }
    await save(patch);
    return colors;
  }

  /* ------------------------------------------------------------------ */
  /* de rest van de look: transparantie, blur, font, titel, css         */
  /* ------------------------------------------------------------------ */

  let originalNames = new WeakMap();
  let nicknameTick = 0;

  /* Adapted from browserSettings() in Jona Zwetsloot's Somtoday-Mod Chromium
     source (CC BY-NC-SA 4.0): https://github.com/Jona-Zwetsloot/Somtoday-Mod .
     Like upstream, write the actual <title> element; also reapply on SOMtoday
     client-side navigation, which replaces that value without a full reload. */
  function applyBrowserTitle() {
    const titleNode = document.querySelector('head title, title');
    if (!titleNode) return;
    const customTitle = String((state.extras && state.extras.title) || '').trim();
    if (customTitle) {
      if (titleNode.textContent !== customTitle) {
        if (titleNode.textContent !== titleNode.dataset.sceAppliedTitle) {
          titleNode.dataset.sceOriginalTitle = titleNode.textContent || '';
        }
        titleNode.textContent = customTitle;
      }
      titleNode.dataset.sceAppliedTitle = customTitle;
    } else if (titleNode.hasAttribute('data-sce-original-title')) {
      titleNode.textContent = titleNode.dataset.sceOriginalTitle || '';
      delete titleNode.dataset.sceOriginalTitle;
      delete titleNode.dataset.sceAppliedTitle;
    }
  }

  /* The favicon half follows browserSettings() from the Chromium source. */
  function applyBrowserFavicon() {
    const customIcon = String((state.extras && state.extras.favicon) || '');
    const isIconLink = (link) => (link.getAttribute('rel') || '').toLowerCase().split(/\s+/).includes('icon');
    const faviconLinks = [...document.querySelectorAll('link[rel]')].filter(isIconLink);
    if (customIcon) {
      let links = faviconLinks;
      if (!links.length) {
        let fallback = document.getElementById('sce-mod-favicon');
        if (!fallback) {
          fallback = document.createElement('link');
          fallback.id = 'sce-mod-favicon';
          fallback.rel = 'icon';
          document.head.appendChild(fallback);
        }
        links = [fallback];
      }
      links.forEach((link) => {
        if (!link.hasAttribute('data-sce-original-href')) {
          link.setAttribute('data-sce-original-href', link.getAttribute('href') || '');
        }
        if (link.getAttribute('href') !== customIcon) link.setAttribute('href', customIcon);
      });
    } else {
      document.querySelectorAll('link[data-sce-original-href]').forEach((link) => {
        const original = link.getAttribute('data-sce-original-href');
        if (original) link.setAttribute('href', original);
        else link.removeAttribute('href');
        link.removeAttribute('data-sce-original-href');
      });
      const fallback = document.getElementById('sce-mod-favicon');
      if (fallback) fallback.remove();
    }
  }

  function applyBrowserSettings() {
    applyBrowserTitle();
    applyBrowserFavicon();
  }

  /* "rgb(255, 255, 255)" of "rgba(18, 22, 26, 0.8)" → { r, g, b } */
  function parseColor(value) {
    const match = String(value || '')
      .trim()
      .match(/^rgba?\(([^)]+)\)$/i);
    if (!match) return null;
    const parts = match[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    if (parts.length < 3 || parts.slice(0, 3).some((n) => Number.isNaN(n))) return null;
    return { r: parts[0], g: parts[1], b: parts[2] };
  }

  function paintExtras() {
    const extras = state.extras;
    const root = document.documentElement;
    let style = document.getElementById('sce-mod-extras');
    if (!style) {
      style = el('style');
      style.id = 'sce-mod-extras';
      document.head.appendChild(style);
    }
    const surfaces = ['--bg-neutral-none', '--bg-neutral-weakest', '--bg-neutral-weak', '--bg-elevated-none', '--bg-elevated-weakest'];

    /* De kleur van de kaarten halen we uit SOMtoday zelf in plaats van uit
       een geraden wit of donker: zo klopt het ook in de nachtmodus van de
       school. We lezen hem voordat onze eigen regel er staat — anders lees je
       je eigen doorzichtigheid terug. */
    style.textContent = '';
    const base = {};
    const computed = getComputedStyle(root);
    surfaces.forEach((name) => {
      base[name] = parseColor(computed.getPropertyValue(name));
    });

    /* Staat er een foto, video of diavoorstelling achter de pagina, dan moet
       die te zien zijn. Zonder extra doorzichtigheid is elke kaart potdicht,
       dus laten we er altijd minstens een kwart door. */
    const behind = state.bg.type === 'image' || state.bg.type === 'slideshow' || state.bg.type === 'cover' || state.bg.type === 'live';
    let alpha = 1 - clamp(state.ui.transparency, 0, 100) / 100;
    if (behind && alpha > 0.78) alpha = 0.78;
    const blur = clamp(state.ui.blur, 0, 40);

    style.textContent = `
      ${
        extras.font
          ? `@import url("https://fonts.googleapis.com/css2?family=${encodeURIComponent(extras.font).replace(/%20/g, '+')}:wght@300;400;600;700&display=swap");`
          : ''
      }
      ${
        alpha < 1
          ? `:root, :root.dark.dark {
              ${surfaces
                .map((name) => {
                  const c = base[name];
                  return c ? `${name}: rgba(${c.r}, ${c.g}, ${c.b}, ${alpha});` : '';
                })
                .filter(Boolean)
                .join('')}
            }`
          : ''
      }
      ${blur > 0 ? `sl-header, .headers-container, .tabs, sl-home > * > sl-tab-bar.show, .sce-tile, .sce-card, .content { backdrop-filter: blur(${blur}px); }` : ''}
      ${state.bg.type !== 'none' ? 'html[data-sce-bg="1"] body, html[data-sce-bg="1"] sl-root, html[data-sce-bg="1"] sl-home, html[data-sce-bg="1"] main { background-color: transparent !important; }' : ''}
      ${state.bg.type !== 'none' ? 'html[data-sce-bg="1"] body::before, html[data-sce-bg="1"] body::after { background: none !important; }' : ''}
      ${extras.hideMessageCount ? 'hmy-notification-counter { display: none !important; }' : ''}
      ${
        extras.font
          ? `html, body, body *:not(code):not(pre):not(svg) { font-family: "${extras.font}", "Open Sans", sans-serif !important; }`
          : ''
      }
      ${extras.profilePicture ? `/* Adapted from profilePicture() in Jona Zwetsloot's Somtoday-Mod Chromium source (CC BY-NC-SA 4.0): https://github.com/Jona-Zwetsloot/Somtoday-Mod */ hmy-avatar > .container { border-radius: var(--border-radius); background: url("${extras.profilePicture}") center / cover no-repeat !important; } hmy-avatar .foto, hmy-avatar .initials { opacity: 0 !important; }` : ''}
      ${uiPrefs.verbergFoto === true ? 'html[data-sce-no-photo="1"] hmy-avatar > .container { background-image: none !important; } html[data-sce-no-photo="1"] hmy-avatar .initials { opacity: 1 !important; }' : ''}
      ${
        clamp(extras.nicknames.length, 0, 1) === 0 && state.bg.dim === 0
          ? ''
          : ''
      }
    `;

    if (extras.customCss) {
      let custom = document.getElementById('sce-mod-custom-css');
      if (!custom) {
        custom = el('style');
        custom.id = 'sce-mod-custom-css';
        document.head.appendChild(custom);
      }
      custom.textContent = extras.customCss
        .replace(/javascript:[^'"]+/gi, '')
        .replace(/@import[^;\n]+/gi, '');
    } else {
      const custom = document.getElementById('sce-mod-custom-css');
      if (custom) custom.remove();
    }

    // Browser title + icon behavior follows the original Somtoday-Mod
    // browserSettings() implementation and is also watched through SPA routes.
    applyBrowserSettings();

    root.dataset.sceFont = extras.font ? '1' : '0';
    root.dataset.sceTransparency = String(clamp(state.ui.transparency, 0, 100));
    /* Instellingen → Privacy */
    root.dataset.sceBlur = uiPrefs.blurGegevens === true ? '1' : '0';
    root.dataset.sceNoPhoto = uiPrefs.verbergFoto === true ? '1' : '0';

    /* Verberg het tabblad "Mijn gegevens" uit het profielmenu van SOMtoday */
    if (extras.hideGegevens) {
      document.querySelectorAll('sl-account-modal-tab, sl-tab, hmy-tab').forEach((tab) => {
        const txt = (tab.textContent || '').trim();
        if (/mijn\s*gegevens/i.test(txt)) tab.style.display = 'none';
      });
      document.querySelectorAll('[role="tab"]').forEach((tab) => {
        const txt = (tab.textContent || '').trim();
        if (/mijn\s*gegevens/i.test(txt)) tab.style.display = 'none';
      });
    }
  }

  /* je eigen naam in de balk en in de avatar */
  function paintUsername() {
    const wanted = state.extras.username;
    const nodes = document.querySelectorAll(
      'sl-header .menu-avatar .name, sl-header .menu-avatar .naam, sl-header .name, .menu-avatar .name, .profiel-naam, .profielnaam'
    );
    nodes.forEach((node) => {
      if (!originalNames.has(node)) originalNames.set(node, node.textContent);
      node.textContent = wanted || originalNames.get(node) || node.textContent;
    });
  }

  /* docentnamen vervangen (nicknames) — alleen tekstknopen, en met een
     maximum, zodat een enorme pagina niet traag wordt */
  function paintNicknames() {
    const list = state.extras.nicknames;
    if (!list.length) return;
    const map = new Map();
    list.forEach((row) => {
      const from = (row.teacher || '').trim();
      if (from && row.nick) map.set(from, row.nick);
    });
    if (!map.size) return;
    const hosts = document.querySelectorAll('sl-studiewijzer, sl-rooster, .berichten-lijst, .content');
    let budget = 4000;
    hosts.forEach((host) => {
      const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, {
        acceptNode: (node) =>
          node.nodeValue && node.nodeValue.trim() && !node.parentElement.closest('[data-sce-tile], .sce-set, .sce-lm, #sce-mod-bg')
            ? NodeFilter.FILTER_ACCEPT
            : NodeFilter.FILTER_REJECT,
      });
      let node = walker.nextNode();
      while (node && budget > 0) {
        budget -= 1;
        const text = node.nodeValue;
        let next = text;
        map.forEach((nick, teacher) => {
          if (next.includes(teacher)) next = next.split(teacher).join(nick);
        });
        if (next !== text) node.nodeValue = next;
        node = walker.nextNode();
      }
    });
  }

  let lastPaintedBackground = null;
  let lastPaintedSlideMedia = null;

  const slideMediaKey = (bg) =>
    bg && bg.type === 'slideshow'
      ? JSON.stringify((bg.items || []).map((item) => ({ id: item.id, kind: item.kind, url: item.url || '' })))
      : null;

  function refreshSlideshowAppearance(bg) {
    const root = document.documentElement;
    paintPageColor(bg);
    paintSchema(bg);
    if (layer) {
      layer.hidden = false;
      root.dataset.sceBg = '1';
      root.dataset.sceBgType = 'slideshow';
    }
    if (dimHost) {
      dimHost.style.opacity = String(clamp(bg.dim, 0, 90) / 100);
      dimHost.hidden = clamp(bg.dim, 0, 90) === 0;
    }
    if (mediaHost) mediaHost.style.filter = filtersOf(bg.filters);
  }

  function paintAll(forceBackground = false) {
    /* Theme-, font- and privacy-settings are saved in the same state store as
       the background. Rebuilding the media layer for those unrelated saves
       restarted a slideshow at slide zero, repeatedly faded the image in,
       and made the theme picker feel unusable. Only rebuild media when the
       background itself changes; still refresh the page's light/dark schema. */
    const backgroundKey = JSON.stringify(state.bg);
    const mediaKey = slideMediaKey(state.bg);
    if (forceBackground || backgroundKey !== lastPaintedBackground) {
      const canKeepCurrentSlide = !forceBackground && mediaKey !== null && mediaKey === lastPaintedSlideMedia && layer;
      lastPaintedBackground = backgroundKey;
      lastPaintedSlideMedia = mediaKey;
      if (canKeepCurrentSlide) refreshSlideshowAppearance(state.bg);
      else paintBackground();
    } else {
      paintSchema(state.bg);
    }
    paintColors();
    paintExtras();
    paintUsername();
    paintNicknames();
    syncChristmasMode();
    document.documentElement.dataset.sceMod = 'ready';
  }

  /* ------------------------------------------------------------------ */
  /* starten en bijhouden                                                */
  /* ------------------------------------------------------------------ */

  async function reload() {
    await load();
    paintAll();
    return state;
  }

  function watch() {
    // Angular haalt de laag soms weg; we zetten hem terug
    let queued = false;
    const observer = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      window.setTimeout(() => {
        queued = false;
        if (state.bg.type !== 'none' && !document.getElementById('sce-mod-bg')) {
          layer = null;
          paintBackground();
        }
        if (state.extras.username) paintUsername();
        if (state.extras.nicknames.length) {
          nicknameTick += 1;
          if (nicknameTick % 4 === 0) paintNicknames();
        }
        if (state.theme.preset === 'kerstmis' && state.extras.christmas.tree !== false && (!christmasTreeButton || !christmasTreeButton.isConnected)) {
          syncChristmasTree(true);
        }
      }, 120);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    // SOMtoday wijzigt de <title> en soms de favicon zelf zonder page reload
    // (bijvoorbeeld bij wisselen naar Cijfers of de Studiewijzer). Volg die
    // head-mutaties en herstel daarna direct onze ingestelde browserwaarden.
    if (document.head) {
      const browserSettingsObserver = new MutationObserver(() => applyBrowserSettings());
      browserSettingsObserver.observe(document.head, { childList: true, subtree: true });
    }

    // een paginawissel zonder reload: hetzelfde als opnieuw beginnen
    window.addEventListener('popstate', () => reload());
    window.addEventListener('hashchange', () => reload());
  }

  function boot() {
    reload().then(() => watch());
    document.addEventListener(EVENT, () => reload());
    document.addEventListener(MOD_EVENT, (ev) => {
      if (ev.detail && ev.detail.state) {
        state = normalize(ev.detail.state);
        paintAll();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }

  /* ------------------------------------------------------------------ */
  /* feestelijke sneeuw (december)                                      */
  /* ------------------------------------------------------------------ */

  const SNOW_KEY = 'sce-snow';
  const SNOW_MAX = 40; // maximum hoeveel vlokken tegelijk, zodat het scherm niet vol raakt
  const SNOW_COLORS = ['#ffffff', '#f0f8ff', '#e6f3ff']; // wittinten
  let snowActive = false;
  let snowFrame = 0;
  let snowFlakes = [];
  let snowStyle = null;
  let snowGround = null;
  let snowGroundDepth = 0;
  let snowGroundHills = Array.from({ length: 33 }, () => 0);
  let snowGroundDirty = false;
  let snowLastFrameAt = 0;
  let snowPointer = { x: 0, y: 0, lastAt: -Infinity };
  let snowGroundDrag = null;
  let snowLastThrowAt = 0;
  let snowPointerListener = null;

  function isDecember() {
    const m = new Date().getMonth(); // 0 = januari, 11 = december
    return m === 11;
  }

  function snowCss() {
    if (snowStyle) return;
    snowStyle = document.createElement('style');
    snowStyle.id = SNOW_KEY + '-css';
    snowStyle.textContent = `
      .${SNOW_KEY}-flake {
        position: fixed;
        display: grid;
        place-items: center;
        pointer-events: none;
        z-index: 2147483646;
        color: #f8fcff;
        opacity: .94;
        filter: drop-shadow(0 0 3px rgba(218,239,255,.9));
        will-change: transform, opacity;
      }
      .${SNOW_KEY}-flake svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
      }
      .${SNOW_KEY}-ground {
        position: fixed;
        z-index: 2147483644;
        left: 0;
        right: 0;
        bottom: 0;
        pointer-events: auto;
        cursor: grab;
        touch-action: none;
        user-select: none;
        background: radial-gradient(ellipse at 18% 100%, rgba(255,255,255,.98), transparent 65%), radial-gradient(ellipse at 76% 100%, rgba(255,255,255,.96), transparent 62%), linear-gradient(180deg, rgba(239,248,255,.96), #fff 76%);
        clip-path: polygon(0 100%, 100% 100%);
        box-shadow: 0 -5px 20px rgba(220,238,255,.55);
        will-change: height, clip-path;
      }
      .${SNOW_KEY}-ground.is-dragging {
        cursor: grabbing;
        filter: brightness(1.04) drop-shadow(0 -2px 5px rgba(215,238,255,.8));
      }
    `;
    (document.head || document.documentElement).appendChild(snowStyle);
  }

  function removeSnowCss() {
    if (snowStyle) {
      snowStyle.remove();
      snowStyle = null;
    }
    if (snowGround) snowGround.remove();
    snowGround = null;
    snowGroundDepth = 0;
    snowGroundHills = Array.from({ length: 33 }, () => 0);
    snowGroundDirty = false;
    snowLastFrameAt = 0;
    snowPointer = { x: 0, y: 0, lastAt: -Infinity };
    snowGroundDrag = null;
    snowLastThrowAt = 0;
    if (snowPointerListener) window.removeEventListener('pointermove', snowPointerListener);
    snowPointerListener = null;
    document.body.classList.remove(SNOW_KEY + '-active');
  }

  function randomRange(min, max) {
    return Math.random() * (max - min) + min;
  }

  function newFlake() {
    return {
      x: randomRange(0, window.innerWidth),
      y: randomRange(-50, -5),
      vx: randomRange(-0.35, 0.35),
      vy: randomRange(0.75, 2.1),
      size: randomRange(9, 18),
      opacity: randomRange(0.68, 0.98),
      rotation: randomRange(0, 360),
      rotationSpeed: randomRange(-0.7, 0.7),
      sway: randomRange(0, Math.PI * 2),
      swaySpeed: randomRange(0.02, 0.08),
      mousePhase: randomRange(0, Math.PI * 2),
      color: SNOW_COLORS[Math.floor(Math.random() * SNOW_COLORS.length)],
      thrown: false,
      el: null,
    };
  }

  function createFlakeEl(f) {
    const el = document.createElement('div');
    el.className = SNOW_KEY + '-flake';
    el.style.width = f.size + 'px';
    el.style.height = f.size + 'px';
    el.style.color = f.color;
    el.style.opacity = String(f.opacity);
    el.style.left = '0';
    el.style.top = '0';
    el.style.transform = `translate3d(${f.x}px, ${f.y}px, 0) rotate(${f.rotation}deg)`;
    el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2v20M3.34 7l17.32 10M3.34 17l17.32-10M12 2l-2.5 3M12 2l2.5 3M12 22l-2.5-3M12 22l2.5-3M3.34 7l3.7-.2M3.34 7l1.6 3.2M20.66 17l-3.7.2M20.66 17l-1.6-3.2M3.34 17l3.7.2M3.34 17l1.6-3.2M20.66 7l-3.7-.2M20.66 7l-1.6 3.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return el;
  }

  function addSnowToGround(x, size) {
    if (!snowGroundHills.length) return;
    const center = Math.max(0, Math.min(snowGroundHills.length - 1, Math.round((x / Math.max(1, window.innerWidth)) * (snowGroundHills.length - 1))));
    const amount = 0.25 + size * 0.04;
    for (let offset = -2; offset <= 2; offset += 1) {
      const index = center + offset;
      if (index < 0 || index >= snowGroundHills.length) continue;
      const weight = Math.exp(-(offset * offset) / 1.5);
      snowGroundHills[index] = Math.min(42, snowGroundHills[index] + amount * weight);
    }
    snowGroundDepth = Math.max(...snowGroundHills);
    snowGroundDirty = true;
  }

  function takeSnowFromGround(x, amount) {
    const center = Math.max(0, Math.min(snowGroundHills.length - 1, Math.round((x / Math.max(1, window.innerWidth)) * (snowGroundHills.length - 1))));
    let moved = 0;
    for (let offset = -2; offset <= 2; offset += 1) {
      const index = center + offset;
      if (index < 0 || index >= snowGroundHills.length) continue;
      const weight = Math.exp(-(offset * offset) / 1.7);
      const amountHere = Math.min(snowGroundHills[index], amount * weight);
      snowGroundHills[index] -= amountHere;
      moved += amountHere;
    }
    snowGroundDepth = Math.max(...snowGroundHills);
    if (moved > 0) snowGroundDirty = true;
    return { center, moved };
  }

  function shoveSnowAlongGround(x, dx, dy) {
    const amount = Math.min(1.5, 0.25 + (Math.abs(dx) + Math.abs(dy)) * 0.014);
    const { center, moved } = takeSnowFromGround(x, amount);
    if (moved < 0.04) return;
    const direction = Math.sign(Math.abs(dx) > 1 ? dx : -dy) || 1;
    const target = Math.max(0, Math.min(snowGroundHills.length - 1, center + direction * 3));
    snowGroundHills[target] = Math.min(42, snowGroundHills[target] + moved * 0.66);
    if (target > 0) snowGroundHills[target - 1] = Math.min(42, snowGroundHills[target - 1] + moved * 0.17);
    if (target < snowGroundHills.length - 1) snowGroundHills[target + 1] = Math.min(42, snowGroundHills[target + 1] + moved * 0.17);
    snowGroundDepth = Math.max(...snowGroundHills);
    snowGroundDirty = true;
    if (snowGround) snowGround.dataset.sceSnowInteraction = 'scoop';
  }

  function throwSnowUpward(x, dx, dy) {
    if (snowFlakes.length >= SNOW_MAX + 12) return false;
    const { center, moved } = takeSnowFromGround(x, 1.7);
    if (moved < 0.08) return false;
    const groundY = window.innerHeight - snowGroundHills[center];
    const count = Math.max(1, Math.min(3, Math.ceil(moved * 2.2)));
    for (let i = 0; i < count && snowFlakes.length < SNOW_MAX + 12; i += 1) {
      const flake = newFlake();
      flake.x = x + randomRange(-16, 16);
      flake.y = groundY - randomRange(4, 12);
      flake.vx = Math.max(-5, Math.min(5, dx * 0.035 + randomRange(-1.6, 1.6)));
      flake.vy = -randomRange(4.5, 7.5) - Math.min(2, Math.abs(dy) * 0.012);
      flake.thrown = true;
      flake.el = createFlakeEl(flake);
      flake.el.dataset.sceSnowThrown = '1';
      document.body.appendChild(flake.el);
      snowFlakes.push(flake);
    }
    if (snowGround) snowGround.dataset.sceSnowInteraction = 'throw';
    return true;
  }

  function bindSnowGroundInteraction(ground) {
    ground.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || snowGroundDepth < 0.6) return;
      snowGroundDrag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() };
      ground.classList.add('is-dragging');
      try { ground.setPointerCapture(event.pointerId); } catch (e) { /* touch fallback */ }
      event.preventDefault();
      event.stopPropagation();
    });
    ground.addEventListener('pointermove', (event) => {
      if (!snowGroundDrag || snowGroundDrag.pointerId !== event.pointerId) return;
      const now = performance.now();
      const dx = event.clientX - snowGroundDrag.x;
      const dy = event.clientY - snowGroundDrag.y;
      const elapsed = Math.max(1, now - snowGroundDrag.time);
      const speed = Math.hypot(dx, dy) / elapsed;
      if (Math.hypot(dx, dy) >= 2) {
        if (dy < -3 && speed > 0.08 && now - snowLastThrowAt > 70) {
          if (throwSnowUpward(event.clientX, dx, dy)) snowLastThrowAt = now;
        } else {
          shoveSnowAlongGround(event.clientX, dx, dy);
        }
      }
      snowGroundDrag.x = event.clientX;
      snowGroundDrag.y = event.clientY;
      snowGroundDrag.time = now;
      event.preventDefault();
      event.stopPropagation();
    });
    const endDrag = (event) => {
      if (!snowGroundDrag || snowGroundDrag.pointerId !== event.pointerId) return;
      snowGroundDrag = null;
      ground.classList.remove('is-dragging');
    };
    ground.addEventListener('pointerup', endDrag);
    ground.addEventListener('pointercancel', endDrag);
    ground.addEventListener('lostpointercapture', endDrag);
  }

  function renderSnowGround() {
    if (!snowGround || !snowGroundDirty) return;
    snowGroundDirty = false;
    const height = Math.max(2, snowGroundDepth);
    snowGround.style.height = `${height}px`;
    const top = snowGroundHills.map((depth, index) => {
      const x = (index / (snowGroundHills.length - 1)) * 100;
      const y = height - Math.min(height, depth);
      return `${x.toFixed(2)}% ${y.toFixed(2)}px`;
    });
    top.push(`100% ${height}px`, `0% ${height}px`);
    snowGround.style.clipPath = `polygon(${top.join(',')})`;
  }

  function removeFlake(flake) {
    if (flake.el && flake.el.parentNode) flake.el.remove();
    flake.el = null;
  }

  function snowStep(timestamp) {
    if (!snowActive) return;
    const now = Number.isFinite(timestamp) ? timestamp : performance.now();
    const frameScale = snowLastFrameAt ? Math.max(0.5, Math.min(2, (now - snowLastFrameAt) / 16.67)) : 1;
    snowLastFrameAt = now;
    const h = window.innerHeight;
    const w = window.innerWidth;

    // Houd het aantal vlokken constant en vervang alleen vlokken die zijn geland.
    snowFlakes = snowFlakes.filter((f) => {
      const stillOnscreen = f.y < h + 20 && (!f.thrown || f.y > -35);
      if (stillOnscreen && f.el && f.el.isConnected) return true;
      removeFlake(f);
      return false;
    });
    while (snowFlakes.length < SNOW_MAX) {
      const f = newFlake();
      f.el = createFlakeEl(f);
      document.body.appendChild(f.el);
      snowFlakes.push(f);
    }

    for (const f of snowFlakes) {
      const oldY = f.y;
      if (f.thrown) f.vy = Math.min(2.4, f.vy + 0.16 * frameScale);
      f.y += f.vy * frameScale;
      f.x += (f.vx + Math.sin(f.sway) * 0.8) * frameScale;
      f.sway += f.swaySpeed * frameScale;
      f.mousePhase += 0.035 * frameScale;

      // Vlokken in de buurt deinen duidelijk mee met de muis, maar blijven vrij vallen.
      const pointerAge = now - snowPointer.lastAt;
      if (pointerAge < 850) {
        const dx = snowPointer.x - f.x;
        const dy = snowPointer.y - f.y;
        const reach = 220;
        const distance = Math.hypot(dx, dy);
        const influence = Math.max(0, 1 - distance / reach) * (1 - pointerAge / 850);
        if (influence > 0) {
          const targetX = snowPointer.x + Math.sin(f.sway + f.mousePhase) * 30;
          const targetY = snowPointer.y + Math.cos(f.sway * 1.4 + f.mousePhase) * 20;
          f.x += (targetX - f.x) * 0.11 * influence * frameScale;
          const verticalNudge = Math.max(-1.1, Math.min(1.1, (targetY - f.y) * 0.045 * influence));
          f.y += verticalNudge * frameScale;
          if (f.el) f.el.dataset.mouseFollow = '1';
        } else if (f.el) delete f.el.dataset.mouseFollow;
      } else if (f.el) delete f.el.dataset.mouseFollow;
      if (f.x < -10) f.x = w + 8;
      else if (f.x > w + 10) f.x = -8;

      // Vlokken vallen door het rooster heen en verzamelen zich alleen op de grond.
      const hillIndex = Math.max(0, Math.min(snowGroundHills.length - 1, Math.round((f.x / Math.max(1, w)) * (snowGroundHills.length - 1))));
      const groundLine = h - snowGroundHills[hillIndex];
      const landed = oldY + f.size <= groundLine && f.y + f.size >= groundLine;
      if (landed) {
        addSnowToGround(f.x, f.size);
        removeFlake(f);
        f.y = h + 30;
      } else if (f.el) {
        f.rotation += f.rotationSpeed * frameScale;
        f.el.style.opacity = String(f.opacity * (0.86 + 0.14 * Math.sin(f.sway * 1.7)));
        f.el.style.transform = `translate3d(${f.x}px, ${f.y}px, 0) rotate(${f.rotation}deg)`;
      }
    }

    snowFlakes = snowFlakes.filter((f) => f.el);
    renderSnowGround();
    snowFrame = requestAnimationFrame(snowStep);
  }

  function startSnow() {
    if (snowActive) return;
    snowActive = true;
    snowCss();
    document.body.classList.add(SNOW_KEY + '-active');
    snowGround = document.createElement('div');
    snowGround.className = SNOW_KEY + '-ground';
    snowGround.setAttribute('aria-hidden', 'true');
    snowGround.style.height = '2px';
    bindSnowGroundInteraction(snowGround);
    document.body.appendChild(snowGround);
    snowGroundDirty = true;
    renderSnowGround();
    snowPointerListener = (event) => {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      snowPointer.x = event.clientX;
      snowPointer.y = event.clientY;
      snowPointer.lastAt = performance.now();
    };
    window.addEventListener('pointermove', snowPointerListener, { passive: true });
    snowLastFrameAt = 0;
    snowStep();
    console.log('[Som++] Kerst: sneeuw gestart (stop met stopkerst)');
  }

  function stopSnow() {
    if (!snowActive) return;
    snowActive = false;
    if (snowFrame) {
      cancelAnimationFrame(snowFrame);
      snowFrame = 0;
    }
    snowFlakes.forEach((f) => {
      if (f.el && f.el.parentNode) f.el.parentNode.removeChild(f.el);
    });
    snowFlakes = [];
    removeSnowCss();
    console.log('[Som++] Kerst: sneeuw gestopt');
  }

  const CHRISTMAS_CODES = Object.freeze([]); // geheime codes worden later toegevoegd
  let christmasTreeButton = null;
  let christmasCodePanel = null;
  let christmasClickCount = 0;
  let christmasLastClick = 0;
  let christmasModeSignature = '';

  function christmasUiCss() {
    if (document.getElementById('sce-christmas-ui-css')) return;
    const style = document.createElement('style');
    style.id = 'sce-christmas-ui-css';
    style.textContent = `
      .sce-christmas-tree-button { position: fixed !important; z-index: 2147483645 !important; display: grid; place-items: center; width: 44px; height: 46px; padding: 0; border: 0; border-radius: 12px; background: transparent; font: 30px/1 system-ui, sans-serif; cursor: pointer; filter: drop-shadow(0 1px 2px rgba(0,0,0,.2)); }
      .sce-christmas-tree-button:hover, .sce-christmas-tree-button:focus-visible { background: rgba(255,255,255,.2); outline: 2px solid rgba(20,120,65,.45); }
      .sce-christmas-code-panel { position: fixed; z-index: 2147483647; width: min(300px, calc(100vw - 24px)); box-sizing: border-box; padding: 15px; border: 1px solid #d9e5dc; border-radius: 14px; background: #fff; color: #17251c; box-shadow: 0 12px 36px rgba(10,30,18,.24); font: 13px/1.45 system-ui, sans-serif; }
      .sce-christmas-code-panel h3 { margin: 0 25px 5px 0; font-size: 15px; }
      .sce-christmas-code-panel p { margin: 0 0 10px; }
      .sce-christmas-code-panel input { box-sizing: border-box; width: 100%; min-height: 38px; padding: 8px 10px; border: 1px solid #aebfb2; border-radius: 8px; font: inherit; }
      .sce-christmas-code-panel button { min-height: 34px; padding: 6px 10px; border: 0; border-radius: 8px; background: #187a43; color: #fff; font: 650 12px system-ui, sans-serif; cursor: pointer; }
      .sce-christmas-code-panel [data-act="close"] { position: absolute; top: 8px; right: 8px; width: 28px; min-height: 28px; padding: 0; background: transparent; color: inherit; font-size: 18px; }
      .sce-christmas-code-panel [data-role="feedback"] { min-height: 18px; margin-top: 8px; color: #8a2631; }
      @media (prefers-reduced-motion: reduce) { .sce-christmas-tree-button { scroll-behavior: auto; } }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function positionChristmasUi() {
    const bar = document.querySelector('sl-tab-bar:first-of-type');
    if (!bar || !christmasTreeButton || !christmasTreeButton.isConnected) return;
    const rect = bar.getBoundingClientRect();
    christmasTreeButton.style.top = `${Math.max(0, Math.round(rect.top + (rect.height - 46) / 2))}px`;
    /* Houd het boompje aan de uiterste rechterkant van het venster, niet
       binnen de tabtekst; de extra breedte geeft een ruim klikdoel. */
    christmasTreeButton.style.right = '8px';
    if (christmasCodePanel && christmasCodePanel.isConnected) {
      const panelRect = christmasCodePanel.getBoundingClientRect();
      christmasCodePanel.style.top = `${Math.max(8, Math.min(window.innerHeight - panelRect.height - 8, rect.bottom + 8))}px`;
      christmasCodePanel.style.right = '8px';
    }
  }

  function closeChristmasCodePanel() {
    if (christmasCodePanel) christmasCodePanel.remove();
    christmasCodePanel = null;
  }

  function openChristmasCodePanel() {
    if (christmasCodePanel && christmasCodePanel.isConnected) {
      christmasCodePanel.querySelector('input')?.focus();
      return;
    }
    christmasUiCss();
    const panel = document.createElement('form');
    panel.className = 'sce-christmas-code-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Geheime kerstcode invoeren');
    panel.innerHTML = '<button type="button" data-act="close" aria-label="Sluiten">×</button><h3>Een geheime kerstcode?</h3><p>Voer je code in. De codes worden later toegevoegd.</p><input type="text" maxlength="40" autocomplete="off" autocapitalize="characters" aria-label="Kerstcode" placeholder="Typ hier je code"><button type="submit">Code controleren</button><p data-role="feedback" aria-live="polite"></p>';
    panel.addEventListener('submit', (event) => {
      event.preventDefault();
      const code = panel.querySelector('input').value.trim();
      const feedback = panel.querySelector('[data-role="feedback"]');
      if (CHRISTMAS_CODES.includes(code.toUpperCase())) {
        feedback.textContent = 'Code herkend.';
        document.dispatchEvent(new CustomEvent('sce:christmas-code', { detail: { code: code.toUpperCase() } }));
      } else {
        feedback.textContent = 'Deze code is nog niet actief.';
      }
    });
    panel.querySelector('[data-act="close"]').addEventListener('click', closeChristmasCodePanel);
    document.body.appendChild(panel);
    christmasCodePanel = panel;
    positionChristmasUi();
    panel.querySelector('input').focus();
  }

  function syncChristmasTree(show) {
    const bar = document.querySelector('sl-tab-bar:first-of-type');
    if (!show || !bar) {
      christmasTreeButton?.remove();
      christmasTreeButton = null;
      closeChristmasCodePanel();
      return;
    }
    christmasUiCss();
    if (christmasTreeButton && christmasTreeButton.isConnected) {
      if (christmasTreeButton.parentElement !== bar) bar.appendChild(christmasTreeButton);
      positionChristmasUi();
      return;
    }
    christmasTreeButton = document.createElement('button');
    christmasTreeButton.type = 'button';
    christmasTreeButton.className = 'sce-christmas-tree-button';
    christmasTreeButton.textContent = '🎄';
    christmasTreeButton.setAttribute('aria-label', 'Kerstboompje; klik drie keer voor een geheime code');
    christmasTreeButton.title = 'Klik drie keer voor een geheime code';
    christmasTreeButton.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const now = Date.now();
      christmasClickCount = now - christmasLastClick < 1400 ? christmasClickCount + 1 : 1;
      christmasLastClick = now;
      if (christmasClickCount >= 3) {
        christmasClickCount = 0;
        openChristmasCodePanel();
      }
    });
    bar.appendChild(christmasTreeButton);
    positionChristmasUi();
  }

  function syncChristmasMode() {
    const active = state.theme.preset === 'kerstmis';
    const prefs = state.extras.christmas || DEFAULTS.extras.christmas;
    const root = document.documentElement;
    const snowAllowed = active
      ? prefs.snow !== false
      : isDecember() && prefs.managed !== true && localStorage.getItem(SNOW_KEY) !== '0';
    if (snowAllowed) startSnow(); else stopSnow();
    syncChristmasTree(active && prefs.tree !== false);
    root.dataset.sceChristmas = active ? '1' : '0';
    root.dataset.sceChristmasSommy = active && prefs.sommy !== false ? '1' : '0';
    const signature = `${active ? 1 : 0}:${active && prefs.snow !== false ? 1 : 0}:${active && prefs.tree !== false ? 1 : 0}:${active && prefs.sommy !== false ? 1 : 0}`;
    if (signature !== christmasModeSignature) {
      christmasModeSignature = signature;
      document.dispatchEvent(new CustomEvent('sce:christmas-mode', {
        detail: {
          active,
          snow: active && prefs.snow !== false,
          tree: active && prefs.tree !== false,
          sommy: active && prefs.sommy !== false,
        },
      }));
    }
    positionChristmasUi();
  }

  window.addEventListener('resize', positionChristmasUi, { passive: true });
  window.addEventListener('scroll', positionChristmasUi, { passive: true, capture: true });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeChristmasCodePanel();
  });

  /* console-commando's: content scripts draaien in een geïsoleerde wereld,
     dus window.startkerst hier zou niet zichtbaar zijn in de page-console.
     We laden een apart page-context script dat de commando's op het echte
     window zet via custom events, die mod.js hier opvangt. Via
     chrome.runtime.getURL wordt het als extensie-resource geladen, wat wel
     door de Content Security Policy wordt toegestaan. */
  function loadPageConsole() {
    try {
      const url = chrome.runtime && chrome.runtime.getURL
        ? chrome.runtime.getURL('page-console.js')
        : null;
      if (url) {
        const snowScript = document.createElement('script');
        snowScript.src = url;
        snowScript.onload = () => snowScript.remove();
        snowScript.onerror = () => {
          /* bestand niet gevonden (bijv. in tests): fallback naar direct */
          window.startkerst = startSnow;
          window.stopkerst = stopSnow;
        };
        (document.head || document.documentElement).appendChild(snowScript);
        return;
      }
    } catch (e) {
      /* geen extensie-context */
    }
    /* fallback: we zijn al in de page context (tests), zet direct */
    window.startkerst = startSnow;
    window.stopkerst = stopSnow;
  }
  loadPageConsole();

  document.addEventListener('sce:startkerst', startSnow);
  document.addEventListener('sce:stopkerst', stopSnow);

  /* December-sneeuw en kerstthema worden na het laden van opgeslagen
     instellingen samen afgehandeld door syncChristmasMode(). */

  /* ------------------------------------------------------------------ */
  /* haakjes voor de instellingen en de tests                           */
  /* ------------------------------------------------------------------ */

  window.__SCE_MOD__ = {
    version: VERSION,
    themes: THEMES.map((t) => ({
      ...t,
      photo: themeImage(t.photo ? t.id : ''),
      thumb: themeThumb(t.photo ? t.id : ''),
    })),
    fonts: FONTS,
    defaults: () => JSON.parse(JSON.stringify(DEFAULTS)),
    state: () => JSON.parse(JSON.stringify(state)),
    save,
    refresh: reload,
    paint: paintAll,
    media,
    usePreset,
    applyTheme,
    themeFromItem,
    colorsOf,
    readableOn,
    palette: () => colorPalette(normalizeHex(state.theme.primary, DEFAULT_PRIMARY), normalizeHex(state.theme.secondary, DEFAULT_SECONDARY)),
    toBrightness: (color, target) => toBrightness(color, target),
    autoColors: () => !!state.theme.autoColors,
    setAutoColors: (value) => save({ theme: { autoColors: !!value } }),
    setBackground: (type, patch = {}) => save({ bg: deepMerge(state.bg, { ...patch, type }) }),
    addBackground: (item) => save({ bg: { ...state.bg, items: [...state.bg.items, item], active: state.bg.active || item.id } }),
    removeBackground: async (id) => {
      await media.remove(id);
      const items = state.bg.items.filter((x) => x.id !== id);
      return save({ bg: { ...state.bg, items, active: state.bg.active === id ? '' : state.bg.active } });
    },
    setDuration: (id, seconds) =>
      save({
        bg: {
          ...state.bg,
          items: state.bg.items.map((x) => (x.id === id ? { ...x, duration: clamp(seconds, SLIDE_MIN, SLIDE_MAX) } : x)),
        },
      }),
    filters: () => JSON.parse(JSON.stringify(state.bg.filters)),
    setFilters: (patch) => save({ bg: { ...state.bg, filters: deepMerge(state.bg.filters, patch || {}) } }),
    current: () => (currentItem ? { ...currentItem } : null),
    layer: () => document.getElementById('sce-mod-bg'),
    videoLimit: VIDEO_MAX_SECONDS,
    fileLimit: FILE_MAX_BYTES,
    slideMin: SLIDE_MIN,
    slideMax: SLIDE_MAX,
  };
})();
