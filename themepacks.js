/* =====================================================================
   Som++ — themapacks

   Een themapack is één ZIP met alles wat je SOMtoday eruit laat zien:

     · je achtergrond  — foto's, GIF's en video's (de echte bestanden);
     · je kleuren      — primair en secundair, met of zonder gradiënt;
     · je uiterlijk    — filters, dim, transparantie, blur, lettertype,
                         paginatitel en je eigen CSS;
     · een voorbeeld   — zodat je meteen ziet wat je in huis haalt, en de
                         naam en de maker erop.

   Je hoeft de ZIP nooit open te maken: importeren is één knop, en bij het
   maken vul je alleen je naam in en vink je aan of de foto's van jou zijn
   of van iemand anders. De rest gaat vanzelf.

   De bestanden zelf belanden bij het importeren in dezelfde IndexedDB als
   je eigen achtergronden (`sceModMedia`), zodat de achtergrond gewoon
   blijft werken als je SOMtoday opnieuw opent. De pakketten zelf staan in
   `sceState.mod.packs` — net als de rest van de instellingen.

   De instellingen-UI staat in settings-panels.js; die roept de API hier
   onderaan aan (window.__SCE_PACKS__).
   ===================================================================== */
(() => {
  'use strict';

  if (window.__SCE_PACKS__) return;

  const VERSION = '1.2.0';
  const FORMAT = 'somtoday-plus-themepack';
  const FORMAT_VERSION = 1;

  const MAX_FILES = 60; // meer beelden in één pack is geen thema meer
  const MAX_TOTAL = 220 * 1024 * 1024; // en dit past nog in de opslag
  const MAX_CSS = 200 * 1024; // eigen CSS van een pack
  const PREVIEW_W = 640;
  const PREVIEW_H = 360;
  const PREVIEW_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

  const engine = () => window.__SCE_MOD__ || null;
  const norm = (value) => String(value == null ? '' : value).replace(/\s+/g, ' ').trim();

  /* ------------------------------------------------------------------ */
  /* zip.js, pas als je hem nodig hebt                                  */
  /* ------------------------------------------------------------------ */

  let zipPromise = null;

  const zipUrl = () => {
    try {
      if (window.chrome && chrome.runtime && chrome.runtime.getURL) return chrome.runtime.getURL('zip.min.js');
    } catch (e) {
      /* geen extensie */
    }
    return 'zip.min.js';
  };

  const hasZip = (lib) => !!(lib && lib.ZipReader && lib.ZipWriter);

  /* geen losse workers: inpakken gebeurt in de pagina zelf, dat is sneller
     klaar en werkt ook waar workers geblokkeerd zijn */
  const ready = (lib) => {
    try {
      if (lib.configure && !lib.__sceConfigured) lib.configure({ useWebWorkers: false });
      lib.__sceConfigured = true;
    } catch (e) {
      /* niets */
    }
    return lib;
  };

  function loadZip() {
    /* normaal staat zip.min.js al klaar: hij wordt samen met deze module
       als content script geladen. Anders halen we hem er zelf bij. */
    if (hasZip(window.zip)) return Promise.resolve(ready(window.zip));
    if (zipPromise) return zipPromise;
    zipPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = zipUrl();
      script.async = true;
      script.onload = () => {
        if (!hasZip(window.zip)) {
          reject(new Error('zip.js is geladen maar niet gevonden'));
          return;
        }
        resolve(ready(window.zip));
      };
      script.onerror = () => reject(new Error('zip.js kon niet geladen worden'));
      (document.head || document.documentElement).appendChild(script);
    });
    return zipPromise;
  }

  /* ------------------------------------------------------------------ */
  /* kleine helpers                                                     */
  /* ------------------------------------------------------------------ */

  const slug = (text, fallback = 'themapack') => {
    const clean = norm(text)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    return clean || fallback;
  };

  const newId = () => `pack-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const bytes = (value) => {
    const size = Number(value) || 0;
    if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
    if (size >= 1024) return `${Math.round(size / 1024)} kB`;
    return `${size} B`;
  };

  const clone = (value) => JSON.parse(JSON.stringify(value == null ? null : value));

  const decode = (buffer) => {
    if (!buffer) return '';
    if (typeof buffer === 'string') return buffer;
    try {
      return new TextDecoder('utf-8').decode(buffer);
    } catch (e) {
      return '';
    }
  };

  const fileExt = (name, mime) => {
    const ext = String(name || '').toLowerCase().match(/\.([a-z0-9]{2,5})$/);
    if (ext) return ext[1];
    const map = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/gif': 'gif',
      'image/webp': 'webp',
      'image/avif': 'avif',
      'video/mp4': 'mp4',
      'video/webm': 'webm',
      'video/quicktime': 'mov',
    };
    return map[String(mime || '').toLowerCase()] || 'bin';
  };

  /* ------------------------------------------------------------------ */
  /* wat er nú op het scherm staat                                      */
  /* ------------------------------------------------------------------ */

  function currentLook() {
    const api = engine();
    if (!api) return null;
    const state = api.state();
    return {
      theme: {
        primary: state.theme.primary,
        secondary: state.theme.secondary,
        primaryGrad: clone(state.theme.primaryGrad),
        secondaryGrad: clone(state.theme.secondaryGrad),
        autoColors: state.theme.autoColors !== false,
      },
      bg: {
        type: state.bg.type,
        shuffle: !!state.bg.shuffle,
        color: state.bg.color,
        color2: state.bg.color2,
        colorGradient: !!state.bg.colorGradient,
        gradientAngle: state.bg.gradientAngle,
        filters: clone(state.bg.filters),
        dim: state.bg.dim,
        live: clone(state.bg.live),
      },
      ui: { transparency: state.ui.transparency, blur: state.ui.blur },
      extras: {
        font: state.extras.font || '',
        title: state.extras.title || '',
        customCss: state.extras.customCss || '',
      },
    };
  }

  /* de beelden die nú in de achtergrond zitten, met hun echte bestand */
  async function currentMedia() {
    const api = engine();
    if (!api) return [];
    const items = api.state().bg.items || [];
    const out = [];
    for (const item of items) {
      if (!item || !item.id) continue;
      if (item.kind === 'url') {
        out.push({ from: 'url', id: item.id, name: item.name || 'achtergrond', kind: 'url', url: item.url, duration: item.duration || 20 });
        continue;
      }
      const blob = await api.media.blob(item.id);
      if (!blob) continue;
      out.push({
        from: 'file',
        id: item.id,
        name: item.name || `achtergrond.${fileExt('', blob.type)}`,
        kind: item.kind,
        duration: item.duration || 20,
        mime: blob.type || '',
        blob,
      });
    }
    return out;
  }

  /* een link naar een eigen themafoto of een http-adres: kunnen we hem
     meenemen als bestand, dan doen we dat; anders bewaren we de link */
  async function fetchAsBlob(url) {
    if (!url) return null;
    if (!/^(https?:|chrome-extension:)/i.test(url)) return null;
    try {
      const response = await fetch(url);
      if (!response.ok) return null;
      const blob = await response.blob();
      return blob && blob.size ? blob : null;
    } catch (e) {
      return null;
    }
  }

  async function resolveUrlMedia(item) {
    const blob = await fetchAsBlob(item.url);
    if (blob) {
      return {
        from: 'file',
        id: item.id,
        name: `${slug(item.name || 'achtergrond')}.${fileExt('', blob.type)}`,
        kind: String(blob.type).startsWith('video/') ? 'video' : 'image',
        duration: item.duration || 20,
        mime: blob.type || '',
        blob,
      };
    }
    return item;
  }

  /* ------------------------------------------------------------------ */
  /* het voorbeeld                                                      */
  /* ------------------------------------------------------------------ */

  function coverRect(sw, sh, dw, dh) {
    if (!sw || !sh) return [0, 0, dw, dh];
    const scale = Math.max(dw / sw, dh / sh);
    const w = sw * scale;
    const h = sh * scale;
    return [(dw - w) / 2, (dh - h) / 2, w, h];
  }

  function loadBitmap(blob) {
    return new Promise((resolve) => {
      let url = '';
      try {
        url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(url);
          resolve(img);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(null);
        };
        img.src = url;
      } catch (e) {
        resolve(null);
      }
    });
  }

  function videoFrame(blob) {
    return new Promise((resolve) => {
      let url = '';
      let settled = false;
      const done = (value) => {
        if (settled) return;
        settled = true;
        if (url) URL.revokeObjectURL(url);
        resolve(value);
      };
      try {
        url = URL.createObjectURL(blob);
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.onloadeddata = () => {
          try {
            video.currentTime = Math.min(0.4, (video.duration || 1) / 3);
          } catch (e) {
            done(video);
          }
        };
        video.onseeked = () => done(video);
        video.onerror = () => done(null);
        window.setTimeout(() => done(video.readyState >= 2 ? video : null), 2500);
        video.src = url;
      } catch (e) {
        done(null);
      }
    });
  }

  /* Het voorbeeld: het eerste beeld van de achtergrond (of een gradiënt
     van je kleuren), met daaroverheen de naam en de maker. Zo zie je in de
     kieslijst meteen wat een pack doet. */
  async function makePreview({ name, maker, look, media }, options = {}) {
    const source = options.source || media || [];
    const canvas = document.createElement('canvas');
    canvas.width = PREVIEW_W;
    canvas.height = PREVIEW_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { dataUrl: '', blob: null };

    const theme = (look && look.theme) || {};
    const primary = /^#[0-9a-f]{6}$/i.test(theme.primary || '') ? theme.primary : '#0067c2';
    const secondary = /^#[0-9a-f]{6}$/i.test(theme.secondary || '') ? theme.secondary : '#12b6a4';

    /* 1. de achtergrond */
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);
    const gradient = ctx.createLinearGradient(0, 0, PREVIEW_W, PREVIEW_H);
    gradient.addColorStop(0, primary);
    gradient.addColorStop(1, secondary);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);

    const first = source.find((m) => m && (m.kind === 'image' || m.kind === 'gif')) || source.find((m) => m && m.kind === 'video');
    if (first && first.blob) {
      const img = first.kind === 'video' ? await videoFrame(first.blob) : await loadBitmap(first.blob);
      const width = img ? img.naturalWidth || img.videoWidth || 0 : 0;
      const height = img ? img.naturalHeight || img.videoHeight || 0 : 0;
      if (img && width && height) {
        try {
          ctx.drawImage(img, ...coverRect(width, height, PREVIEW_W, PREVIEW_H));
        } catch (e) {
          /* dan blijft de gradiënt staan */
        }
      }
    }

    /* 2. een donkere voet, zodat de tekst altijd leesbaar is */
    const scrim = ctx.createLinearGradient(0, PREVIEW_H, 0, PREVIEW_H * 0.35);
    scrim.addColorStop(0, 'rgba(6, 12, 20, 0.82)');
    scrim.addColorStop(1, 'rgba(6, 12, 20, 0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);

    /* 3. de kleuren van het pack, als twee stipjes */
    const dot = (x, color) => {
      ctx.beginPath();
      ctx.arc(x, 40, 13, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.stroke();
    };
    dot(PREVIEW_W - 70, primary);
    dot(PREVIEW_W - 38, secondary);

    /* 4. de naam en de maker */
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.font = '700 34px "Open Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textBaseline = 'alphabetic';
    const title = norm(name || 'Themapack').slice(0, 34);
    ctx.fillText(title, 34, PREVIEW_H - 58);
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '600 19px "Open Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillText(`van ${norm(maker || 'onbekend').slice(0, 34)}`, 34, PREVIEW_H - 30);

    /* 5. het merkje linksboven */
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    const markX = 40;
    const markY = 40;
    ctx.fillRect(markX - 11, markY - 3, 22, 6);
    ctx.fillRect(markX - 3, markY - 11, 6, 22);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    const blob = await new Promise((resolve) => {
      try {
        canvas.toBlob((value) => resolve(value), 'image/jpeg', 0.82);
      } catch (e) {
        resolve(null);
      }
    });
    return { dataUrl, blob, width: PREVIEW_W, height: PREVIEW_H };
  }

  /* een geïmporteerd voorbeeld mag best groot zijn; bewaar er een kleine
     versie van, zodat de opslag niet volloopt */
  async function shrinkPreview(blob) {
    if (!blob) return '';
    const img = await loadBitmap(blob);
    if (!img || !img.naturalWidth) return '';
    const canvas = document.createElement('canvas');
    canvas.width = PREVIEW_W;
    canvas.height = PREVIEW_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);
    try {
      ctx.drawImage(img, ...coverRect(img.naturalWidth, img.naturalHeight, PREVIEW_W, PREVIEW_H));
    } catch (e) {
      /* niets */
    }
    return canvas.toDataURL('image/jpeg', 0.82);
  }

  /* ------------------------------------------------------------------ */
  /* het pakket zelf                                                    */
  /* ------------------------------------------------------------------ */

  const packs = () => {
    const api = engine();
    if (!api) return [];
    const list = api.state().packs;
    return Array.isArray(list) ? list.filter((p) => p && p.id) : [];
  };

  async function savePacks(next) {
    const api = engine();
    if (!api) return [];
    await api.save({ packs: next }, { silent: true });
    return packs();
  }

  /* de media van een pakket klaarzetten voor de ZIP */
  async function mediaForZip(media) {
    const out = [];
    let index = 0;
    for (const item of media) {
      index += 1;
      if (!item) continue;
      if (item.from === 'url' && !item.blob) {
        const resolved = await resolveUrlMedia(item);
        if (resolved && resolved.blob) Object.assign(item, resolved);
      }
      const prefix = String(index).padStart(2, '0');
      const ext = fileExt(item.name, item.mime || (item.blob && item.blob.type));
      const file = `media/${prefix}-${slug(item.name || 'beeld', 'beeld')}.${ext}`;
      out.push({
        file,
        name: item.name || `${prefix}.${ext}`,
        kind: item.kind === 'video' ? 'video' : item.kind === 'gif' ? 'gif' : 'image',
        duration: item.duration || 20,
        mime: item.mime || (item.blob ? item.blob.type : ''),
        blob: item.blob || null,
        url: item.blob ? '' : item.url || '',
      });
    }
    return out;
  }

  const readme = (manifest) => {
    const lines = [
      `${manifest.name} — een themapack voor Som++`,
      '='.repeat(Math.min(56, 24 + String(manifest.name).length)),
      '',
      `Maker:      ${manifest.maker}`,
      `Gemaakt op: ${new Date(manifest.created).toLocaleString('nl-NL')}`,
      `Foto's:     ${manifest.photos === 'own' ? 'van de maker zelf' : 'van iemand anders'}`,
    ];
    if (manifest.credit) lines.push(`Credit:     ${manifest.credit}`);
    lines.push(
      '',
      'In dit bestand:',
      '  themepack.json  ← de kleuren, de achtergrondkeuze en de instellingen',
      '  preview.jpg     ← het voorbeeld dat je in de kiezer ziet',
      '  media/          ← de foto\'s, GIF\'s en video\'s van de achtergrond',
      '',
      'Je hoeft dit bestand niet open te maken: ga in Som++ naar',
      'Instellingen → Uiterlijk → Themapacks en kies "Themapack importeren".',
      'Alles wordt dan vanzelf op zijn plek gezet.',
      '',
      manifest.photos === 'own'
        ? 'De maker heeft aangegeven dat de beelden van hem of haar zelf zijn.'
        : 'De maker heeft aangegeven dat de beelden van iemand anders zijn — deel dit pack',
      manifest.photos === 'own' ? '' : 'alleen met de credit die hierboven staat.',
      ''
    );
    return lines.filter((line) => line !== undefined).join('\n');
  };

  async function buildZip({ manifest, media, css, previewBlob }) {
    const zipLib = await loadZip();
    const blobWriter = new zipLib.BlobWriter('application/zip');
    const writer = new zipLib.ZipWriter(blobWriter);
    await writer.add('themepack.json', new zipLib.TextReader(JSON.stringify(manifest, null, 2)));
    if (previewBlob) await writer.add('preview.jpg', new zipLib.BlobReader(previewBlob), { level: 0 });
    if (css) await writer.add('custom.css', new zipLib.TextReader(css));
    for (const item of media) {
      if (!item.blob) continue;
      await writer.add(item.file, new zipLib.BlobReader(item.blob), { level: 0 });
    }
    await writer.add('LEESMIJ.txt', new zipLib.TextReader(readme(manifest)));
    await writer.close();
    return blobWriter.getData();
  }

  function manifestOf({ name, maker, photos, credit, look, media, created }) {
    return {
      format: FORMAT,
      version: FORMAT_VERSION,
      name,
      maker,
      photos: photos === 'other' ? 'other' : 'own',
      credit: credit || '',
      created: created || new Date().toISOString(),
      generator: `Som++ ${VERSION}`,
      look: clone(look),
      media: media.map((item) => ({
        file: item.file,
        name: item.name,
        kind: item.kind,
        duration: item.duration,
        mime: item.mime,
        url: item.url || '',
      })),
      includes: {
        css: !!(look && look.extras && look.extras.customCss),
        media: media.filter((m) => m.blob).length,
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* downloaden                                                         */
  /* ------------------------------------------------------------------ */

  function downloadBlob(blob, filename) {
    if (!blob) return false;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    return true;
  }

  /* een pakket van de lijst opnieuw inpakken (delen met een vriend) */
  async function download(id) {
    const pack = packs().find((p) => p.id === id);
    if (!pack) throw new Error('Dit themapack bestaat niet meer.');
    const api = engine();
    const media = [];
    for (const item of pack.media || []) {
      const blob = item.storedId && api ? await api.media.blob(item.storedId) : null;
      if (!blob) continue;
      media.push({ ...item, blob, mime: blob.type, from: 'file' });
    }
    const zipped = await mediaForZip(media);
    const manifest = manifestOf({
      name: pack.name,
      maker: pack.maker,
      photos: pack.photos,
      credit: pack.credit,
      look: pack.look,
      media: zipped,
      created: pack.created,
    });
    const previewBlob = pack.preview ? await (await fetch(pack.preview)).blob() : null;
    const blob = await buildZip({ manifest, media: zipped, css: pack.look && pack.look.extras && pack.look.extras.customCss, previewBlob });
    const filename = `${slug(pack.name, 'themapack')}-themapack.zip`;
    return { blob, filename, manifest };
  }

  /* de look van nu als pakket in de lijst zetten (en dus ook kunnen delen) */
  async function registerCurrent(options = {}) {
    const api = engine();
    if (!api) throw new Error('De themamodule is niet geladen.');
    const name = norm(options.name || '').slice(0, 48) || 'Mijn thema';
    const maker = norm(options.maker || '').slice(0, 40);
    if (!maker) throw new Error('Vul je naam in — die komt op de kaart te staan.');

    const look = currentLook();
    const raw = await currentMedia();
    const media = [];
    for (const item of raw) {
      const resolved = item.kind === 'url' ? await resolveUrlMedia(item) : item;
      if (!resolved) continue;
      const storedId = resolved.blob ? item.id : '';
      media.push({
        storedId,
        name: resolved.name || item.name || 'achtergrond',
        kind: resolved.kind === 'url' ? 'url' : resolved.kind,
        duration: resolved.duration || 20,
        url: resolved.blob ? '' : resolved.url || '',
      });
    }

    const preview = await makePreview({ name, maker, look, media: raw });

    const pack = {
      id: newId(),
      name,
      maker,
      photos: options.photos === 'other' ? 'other' : 'own',
      credit: norm(options.credit || '').slice(0, 160),
      created: new Date().toISOString(),
      preview: preview.dataUrl,
      media,
      look,
      applied: false,
      bytes: 0,
    };
    await savePacks([pack, ...packs()]);
    return pack;
  }

  /* ------------------------------------------------------------------ */
  /* lezen                                                              */
  /* ------------------------------------------------------------------ */

  const baseOf = (path) => {
    const clean = String(path || '').replace(/\\/g, '/');
    const cut = clean.lastIndexOf('/');
    return cut < 0 ? '' : clean.slice(0, cut + 1);
  };

  async function read(file) {
    if (!file) throw new Error('Geen bestand gekozen.');
    const zipLib = await loadZip();
    let reader;
    let entries;
    try {
      reader = new zipLib.ZipReader(new zipLib.BlobReader(file));
      entries = await reader.getEntries();
    } catch (e) {
      throw new Error('Dit is geen ZIP-bestand dat we kunnen lezen.');
    }

    try {
      if (!entries || !entries.length) throw new Error('Deze ZIP is leeg.');
      if (entries.length > MAX_FILES + 40) throw new Error('Deze ZIP bevat te veel bestanden voor een themapack.');

      /* een themapack mag ook in een mapje zitten (sommige programma's
         pakken het zo in) — we zoeken het manifest overal */
      const manifestEntry = entries.find((entry) => /(^|\/)themepack\.json$/i.test(entry.filename));
      if (!manifestEntry) {
        throw new Error('In deze ZIP zit geen themepack.json — is dit wel een themapack van Som++?');
      }
      const base = baseOf(manifestEntry.filename);
      const raw = decode(await manifestEntry.getData(new zipLib.Uint8ArrayWriter()));
      let manifest;
      try {
        manifest = JSON.parse(raw);
      } catch (e) {
        throw new Error('De themepack.json in deze ZIP is niet leesbaar.');
      }
      if (!manifest || manifest.format !== FORMAT) {
        throw new Error('Deze ZIP is geen themapack van Som++.');
      }
      if (Number(manifest.version) > FORMAT_VERSION) {
        throw new Error('Dit themapack is gemaakt met een nieuwere versie van Som++.');
      }

      const find = (path) => {
        if (!path) return null;
        const clean = String(path).replace(/^\.\//, '');
        return (
          entries.find((entry) => entry.filename === `${base}${clean}`) ||
          entries.find((entry) => entry.filename.toLowerCase().endsWith(`/${clean.toLowerCase()}`)) ||
          null
        );
      };

      /* de beelden */
      const media = [];
      let total = 0;
      for (const item of Array.isArray(manifest.media) ? manifest.media : []) {
        const entry = find(item.file);
        if (!entry) continue;
        total += entry.uncompressedSize || 0;
        if (total > MAX_TOTAL) throw new Error('Dit themapack is te groot (meer dan 220 MB).');
        const buffer = await entry.getData(new zipLib.Uint8ArrayWriter());
        if (!buffer || !buffer.length) continue;
        const mime = item.mime || '';
        const blob = new Blob([buffer], { type: mime || 'application/octet-stream' });
        media.push({
          name: item.name || item.file.split('/').pop(),
          kind: item.kind === 'video' ? 'video' : item.kind === 'gif' ? 'gif' : 'image',
          duration: Number(item.duration) || 20,
          mime: blob.type,
          url: item.url || '',
          blob,
        });
      }
      /* beelden die alleen een link zijn (bijv. een externe URL) */
      for (const item of Array.isArray(manifest.media) ? manifest.media : []) {
        if (find(item.file)) continue;
        if (/^https?:\/\//i.test(item.url || '')) {
          media.push({ name: item.name || 'achtergrond', kind: 'url', duration: Number(item.duration) || 20, url: item.url, blob: null });
        }
      }

      /* een pack met alleen kleuren en CSS mag ook — maar als er wél beelden
         in het manifest staan en we vinden ze niet, dan is de ZIP stuk */
      const declared = Array.isArray(manifest.media) ? manifest.media.length : 0;
      if (!media.length && declared) throw new Error('In dit themapack zitten geen beelden die we kunnen lezen.');

      /* de eigen CSS: liever het losse bestand, anders wat er in het manifest staat */
      let css = '';
      const cssEntry = find('custom.css');
      if (cssEntry) css = decode(await cssEntry.getData(new zipLib.Uint8ArrayWriter()));
      if (!css && manifest.look && manifest.look.extras) css = String(manifest.look.extras.customCss || '');
      if (css.length > MAX_CSS) css = css.slice(0, MAX_CSS);

      /* het voorbeeld */
      let previewBlob = null;
      const previewEntry = find(manifest.preview || 'preview.jpg') || entries.find((entry) => /\/(preview|voorbeeld)\.(jpe?g|png|webp)$/i.test(entry.filename));
      if (previewEntry) {
        const buffer = await previewEntry.getData(new zipLib.Uint8ArrayWriter());
        if (buffer && buffer.length) {
          const type = /\.png$/i.test(previewEntry.filename) ? 'image/png' : /\.webp$/i.test(previewEntry.filename) ? 'image/webp' : 'image/jpeg';
          previewBlob = new Blob([buffer], { type: PREVIEW_TYPES.includes(type) ? type : 'image/jpeg' });
        }
      }

      const look = manifest.look && typeof manifest.look === 'object' ? manifest.look : {};
      look.extras = { ...(look.extras || {}), customCss: css };

      return {
        manifest: {
          ...manifest,
          name: norm(manifest.name || '').slice(0, 48) || 'Themapack',
          maker: norm(manifest.maker || '').slice(0, 40) || 'onbekend',
          photos: manifest.photos === 'other' ? 'other' : 'own',
          credit: norm(manifest.credit || '').slice(0, 160),
          created: manifest.created || new Date().toISOString(),
        },
        look,
        media,
        css,
        previewBlob,
      };
    } finally {
      try {
        if (reader && reader.close) await reader.close();
      } catch (e) {
        /* niets */
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* installeren (en dus bewaren)                                       */
  /* ------------------------------------------------------------------ */

  async function install(data) {
    const api = engine();
    if (!api) throw new Error('De themamodule is niet geladen.');
    const warnings = [];
    const stored = [];

    for (const item of data.media) {
      if (item.kind === 'url' && !item.blob) {
        const made = api.media.addUrl(item.url, item.name, item.duration);
        if (made.ok) stored.push({ storedId: made.item.id, name: made.item.name, kind: 'url', duration: made.item.duration, url: made.item.url });
        else warnings.push(item.name || 'een link');
        continue;
      }
      if (!item.blob) continue;
      const file = new File([item.blob], item.name || 'achtergrond', { type: item.mime || item.blob.type || 'application/octet-stream' });
      const added = await api.media.add(file);
      if (!added.ok) {
        warnings.push(`${item.name || 'een beeld'} (${added.message || added.reason || 'niet gelukt'})`);
        continue;
      }
      stored.push({ storedId: added.item.id, name: added.item.name, kind: added.item.kind, duration: added.item.duration });
    }

    if (!stored.length && data.media.length) throw new Error('Geen van de beelden uit dit pack kon worden bewaard.');

    const preview = data.previewBlob
      ? await shrinkPreview(data.previewBlob)
      : (await makePreview({ name: data.manifest.name, maker: data.manifest.maker, look: data.look, media: data.media })).dataUrl;

    const pack = {
      id: newId(),
      name: data.manifest.name,
      maker: data.manifest.maker,
      photos: data.manifest.photos,
      credit: data.manifest.credit,
      created: data.manifest.created,
      preview,
      media: stored,
      look: data.look,
      applied: false,
      bytes: data.media.reduce((sum, item) => sum + (item.blob ? item.blob.size : 0), 0),
    };
    await savePacks([pack, ...packs()]);
    return { pack, warnings };
  }

  /* ------------------------------------------------------------------ */
  /* toepassen                                                          */
  /* ------------------------------------------------------------------ */

  async function apply(id) {
    const api = engine();
    if (!api) throw new Error('De themamodule is niet geladen.');
    const list = packs();
    const pack = list.find((p) => p.id === id);
    if (!pack) throw new Error('Dit themapack bestaat niet meer.');

    const look = pack.look || {};
    const items = (pack.media || [])
      .filter((item) => item.storedId)
      .map((item) => ({ id: item.storedId, name: item.name, kind: item.kind === 'url' ? 'url' : item.kind, duration: item.duration || 20, ...(item.url ? { url: item.url } : {}) }));

    let type = (look.bg && look.bg.type) || 'image';
    if (!['none', 'image', 'slideshow', 'color', 'live'].includes(type)) type = 'image';
    if ((type === 'image' || type === 'slideshow') && !items.length) type = 'color';
    if ((type === 'image' || type === 'slideshow') && items.length === 1) type = look.bg && look.bg.type === 'slideshow' ? 'slideshow' : 'image';

    const bg = {
      ...(look.bg || {}),
      type,
      items,
      active: items.length ? items[0].id : '',
    };

    const theme = {
      ...(look.theme || {}),
      preset: 'themapack',
    };

    const nextPacks = list.map((p) => ({ ...p, applied: p.id === id }));
    await api.save(
      {
        theme,
        bg,
        ui: look.ui || { transparency: 0, blur: 0 },
        extras: {
          font: (look.extras && look.extras.font) || '',
          title: (look.extras && look.extras.title) || '',
          customCss: (look.extras && look.extras.customCss) || '',
        },
        packs: nextPacks,
      },
      { silent: false }
    );
    return packs().find((p) => p.id === id) || null;
  }

  async function remove(id) {
    const api = engine();
    const list = packs();
    const pack = list.find((p) => p.id === id);
    if (!pack) return packs();
    for (const item of pack.media || []) {
      if (!item.storedId || !api) continue;
      /* staat dit beeld nú als achtergrond? dan eerst de achtergrond leegmaken */
      try {
        await api.media.remove(item.storedId);
      } catch (e) {
        /* niets */
      }
    }
    if (pack.applied && api) {
      const state = api.state();
      const ids = new Set((pack.media || []).map((item) => item.storedId));
      const keep = (state.bg.items || []).filter((item) => !ids.has(item.id));
      await api.save(
        {
          bg: { ...state.bg, items: keep, type: keep.length ? state.bg.type : 'none', active: keep.length ? state.bg.active : '' },
          theme: { ...state.theme, preset: 'standaard' },
        },
        { silent: false }
      );
    }
    return savePacks(list.filter((p) => p.id !== id));
  }

  function describe(pack) {
    const items = pack.media || [];
    const photos = items.filter((item) => item.kind === 'image').length;
    const gifs = items.filter((item) => item.kind === 'gif').length;
    const videos = items.filter((item) => item.kind === 'video').length;
    const parts = [];
    if (photos) parts.push(`${photos} foto${photos === 1 ? '' : "'s"}`);
    if (gifs) parts.push(`${gifs} GIF${gifs === 1 ? '' : "'s"}`);
    if (videos) parts.push(`${videos} video${videos === 1 ? '' : "'s"}`, );
    if (pack.look && pack.look.extras && pack.look.extras.customCss) parts.push('eigen CSS');
    return parts.join(' · ');
  }

  window.__SCE_PACKS__ = {
    version: VERSION,
    format: FORMAT,
    formatVersion: FORMAT_VERSION,
    list: packs,
    currentLook,
    currentMedia,
    makePreview,
    registerCurrent,
    download,
    downloadBlob,
    read,
    install,
    apply,
    remove,
    describe,
    bytes,
    slug,
    loadZip,
  };
})();
