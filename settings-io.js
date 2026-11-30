/* =====================================================================
   SOMtoday + — Instellingen meenemen naar een ander apparaat

   Eén klein bestand (.json) met daarin alles wat je in de instellingen hebt
   aangezet: je weergave, je thema, je achtergrond, je studiewijzer-kleuren.
   Je vinkt zelf aan wat er meegaat — bijvoorbeeld wel je thema maar niet je
   zichtbaarheid — en op de andere computer lees je het bestand weer in.

   Wat er *niet* in zit: je cijfers, je taken, je notities en de foto's en
   video's die je als achtergrond hebt geüpload. Die horen bij jou (of bij een
   themapack), niet bij een stel instellingen. Wat je wél krijgt is de stand
   van je achtergrond: kleur, gradiënt, filters en de diavoorstelling.

   De opslag is dezelfde als die van de rest van de extensie: `sceState` in
   `chrome.storage.local`, met localStorage als terugval. Er gaat niets naar
   een server — het bestand wordt in je eigen browser gemaakt.
   ===================================================================== */
(() => {
  'use strict';

  if (window.__SCE_SET_IO__) return;

  const VERSION = '1.2.0';
  const STORE_KEY = 'sceState';
  const KIND = 'somtoday-plus-settings';
  const FORMAT = 1;

  /* ---------------------------------------------------------------- */
  /* opslag                                                           */
  /* ---------------------------------------------------------------- */

  const hasChromeStorage = () => {
    try {
      return !!(window.chrome && chrome.storage && chrome.storage.local);
    } catch (e) {
      return false;
    }
  };
  const storageKind = hasChromeStorage() ? 'chrome' : 'local';

  function readRaw() {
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

  function writeRaw(next) {
    if (storageKind === 'chrome') {
      return new Promise((resolve, reject) => {
        try {
          chrome.storage.local.set({ [STORE_KEY]: next }, () => {
            const error = chrome.runtime && chrome.runtime.lastError;
            if (error) reject(new Error(error.message || 'Instellingen konden niet worden opgeslagen.'));
            else resolve();
          });
        } catch (e) {
          reject(e);
        }
      });
    }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(next));
      return Promise.resolve();
    } catch (e) {
      return Promise.reject(new Error('Instellingen konden niet worden opgeslagen: ' + ((e && e.message) || e)));
    }
  }

  /* ---------------------------------------------------------------- */
  /* wat er mee kan                                                   */
  /* ---------------------------------------------------------------- */

  /* Elke groep zegt zelf waar hij woont: in het `settings`-blok (de
     schakelaars van de instellingen) of in het `mod`-blok (thema,
     achtergrond, extra's). Zo kan een bestand nooit per ongeluk iets
     anders overschrijven. */
  const GROUPS = [
    {
      id: 'weergave',
      label: 'Weergave en zichtbaarheid',
      hint: 'Waar het menu staat, de avatar, de paginatitel, de tijdkolom en grotere dagen.',
      where: 'settings',
      keys: ['menuPositie', 'miniPositie', 'toonAvatar', 'toonTitel', 'roosterGroot', 'toonTijden'],
      on: true,
    },
    {
      id: 'rooster',
      label: 'Rooster',
      hint: 'Bewerkmodus, taken op het rooster, kleuren en ingestelde pauzetijden.',
      where: 'settings',
      keys: ['pens', 'roosterEindtijd', 'roosterTaken', 'roosterStacks', 'roosterList', 'roosterListCheckbox', 'roosterPauze', 'roosterPauzeTijden'], 
      on: true,
    },
    {
      id: 'studiewijzer',
      label: 'Studiewijzer',
      hint: 'Statuskleuren, toetsen, tellers, beschrijvingen, notities, studie en de weergave.',
      where: 'settings',
      keys: ['swColors', 'swTests', 'swCounters', 'swDescriptions', 'swNotes', 'swStudy', 'swUi', 'swStatus', 'checkMode', 'swCompact'],
      on: true,
    },
    {
      id: 'cijfers',
      label: 'Cijfers',
      hint: 'Origineel of de nieuwe weergave met het Overzicht.',
      where: 'settings',
      keys: ['cijfersUi'],
      on: true,
    },
    {
      id: 'cijferregels',
      label: 'De ladder van je cijfers',
      hint: 'Vanaf welk cijfer een oordeel begint, wat een letter waard is en welke kleur elk oordeel krijgt.',
      where: 'top',
      keys: ['gradeScale'],
      on: true,
    },
    {
      id: 'thema',
      label: 'Thema en kleuren',
      hint: 'De preset, de primaire en secundaire kleur en de gradiënten.',
      where: 'mod',
      keys: ['theme'],
      on: true,
    },
    {
      id: 'achtergrond',
      label: 'Achtergrond',
      hint: 'Soort, kleur, gradiënt, filters en de diavoorstelling. Foto\'s en video\'s zelf niet — die horen in een themapack.',
      where: 'mod',
      keys: ['bg'],
      on: true,
    },
    {
      id: 'panelen',
      label: 'Doorzichtigheid van de panelen',
      hint: 'Hoeveel je van de achtergrond door de panelen heen ziet, en de zachte blur eronder.',
      where: 'mod',
      keys: ['ui'],
      on: true,
    },
    {
      id: 'extra',
      label: 'Extra',
      hint: 'Lettertype, eigen CSS, je naam in de balk, de titel en de docentnamen.',
      where: 'mod',
      keys: ['extras'],
      on: true,
    },
    {
      id: 'themapacks',
      label: 'Mijn themapacks',
      hint: 'De lijst met packs die je bewaarde en de naam die erop staat. De bestanden zelf zitten in de pack-ZIP.',
      where: 'mod',
      keys: ['packs', 'packMaker'],
      on: false,
    },
  ];

  const byId = (id) => GROUPS.find((g) => g.id === id) || null;

  const isPlain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

  /* alleen de eigen sleutels, nooit een gat in de opslag */
  function pick(source, keys) {
    const out = {};
    if (!isPlain(source)) return out;
    keys.forEach((key) => {
      if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined) out[key] = source[key];
    });
    return out;
  }

  function mergeSettings(target, patch) {
    const next = isPlain(target) ? { ...target } : {};
    Object.entries(patch || {}).forEach(([key, value]) => {
      if (value === undefined) return;
      next[key] = value;
    });
    return next;
  }

  /* diep samenvoegen, zodat een half thema het andere niet weggooit */
  function mergeDeep(target, patch) {
    if (!isPlain(patch)) return patch;
    const base = isPlain(target) ? { ...target } : {};
    Object.entries(patch).forEach(([key, value]) => {
      base[key] = isPlain(value) && isPlain(base[key]) ? mergeDeep(base[key], value) : value;
    });
    return base;
  }

  /* ---------------------------------------------------------------- */
  /* verzamelen                                                       */
  /* ---------------------------------------------------------------- */

  async function collect(selected) {
    const raw = await readRaw();
    const settings = isPlain(raw.settings) ? raw.settings : {};
    const mod = isPlain(raw.mod) ? raw.mod : {};
    const groups = {};

    GROUPS.forEach((group) => {
      if (selected && selected[group.id] === false) return;
      const source = group.where === 'mod' ? mod : group.where === 'top' ? raw : settings;
      const picked = pick(source, group.keys);
      if (Object.keys(picked).length) groups[group.id] = picked;
    });

    return {
      kind: KIND,
      format: FORMAT,
      version: VERSION,
      exportedAt: new Date().toISOString(),
      app: 'Som++',
      groups,
    };
  }

  function count(data) {
    const groups = (data && data.groups) || {};
    return {
      groups: Object.keys(groups).length,
      keys: Object.values(groups).reduce((n, group) => n + Object.keys(group || {}).length, 0),
    };
  }

  /* ---------------------------------------------------------------- */
  /* downloaden                                                       */
  /* ---------------------------------------------------------------- */

  function stamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function saveBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      link.remove();
      URL.revokeObjectURL(url);
    }, 4000);
  }

  async function download(selected) {
    const data = await collect(selected);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    saveBlob(blob, `somplusplus-instellingen-${stamp()}.json`);
    return data;
  }

  /* ---------------------------------------------------------------- */
  /* inlezen                                                          */
  /* ---------------------------------------------------------------- */

  async function readFile(file) {
    const text = await file.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return { ok: false, reason: 'json', message: 'Dit is geen leesbaar JSON-bestand.' };
    }
    return check(data);
  }

  function check(data) {
    if (!isPlain(data)) return { ok: false, reason: 'leeg', message: 'Het bestand is leeg.' };
    /* ook een kaal { settings, mod }-blok accepteren: dan is het een oude
       back-up van de hele opslag */
    if (!data.kind && (isPlain(data.settings) || isPlain(data.mod))) {
      data = {
        kind: KIND,
        format: FORMAT,
        version: VERSION,
        groups: {
          weergave: pick(data.settings, GROUPS.find((g) => g.id === 'weergave').keys),
          rooster: pick(data.settings, GROUPS.find((g) => g.id === 'rooster').keys),
          studiewijzer: pick(data.settings, GROUPS.find((g) => g.id === 'studiewijzer').keys),
          cijfers: pick(data.settings, GROUPS.find((g) => g.id === 'cijfers').keys),
          thema: pick(data.mod, ['theme']),
          achtergrond: pick(data.mod, ['bg']),
          panelen: pick(data.mod, ['ui']),
          extra: pick(data.mod, ['extras']),
          themapacks: pick(data.mod, ['packs', 'packMaker']),
        },
      };
    }
    if (data.kind !== KIND) {
      return { ok: false, reason: 'kind', message: 'Dit is geen bestand met Som++-instellingen.' };
    }
    if (!isPlain(data.groups) || !Object.keys(data.groups).length) {
      return { ok: false, reason: 'leeg', message: 'In dit bestand staan geen instellingen.' };
    }
    const groups = {};
    Object.entries(data.groups).forEach(([id, value]) => {
      const group = byId(id);
      if (group && isPlain(value)) groups[id] = pick(value, group.keys);
    });
    if (!Object.keys(groups).length) {
      return { ok: false, reason: 'onbekend', message: 'De instellingen in dit bestand kennen we niet.' };
    }
    return { ok: true, data: { ...data, groups } };
  }

  /* ---------------------------------------------------------------- */
  /* toepassen                                                        */
  /* ---------------------------------------------------------------- */

  async function apply(data, selected) {
    const checked = check(data);
    if (!checked.ok) return checked;
    const groups = checked.data.groups;
    const raw = await readRaw();
    const next = isPlain(raw) ? { ...raw } : {};

    const settingsPatch = {};
    let modPatch = null;
    /* de cijferladder woont bovenin de opslag (sceState.gradeScale), niet in
       het settings-blok: die zetten we er los bij */
    const topPatch = {};

    Object.entries(groups).forEach(([id, value]) => {
      if (selected && selected[id] === false) return;
      const group = byId(id);
      if (!group) return;
      if (group.where === 'mod') {
        modPatch = modPatch || {};
        group.keys.forEach((key) => {
          if (value[key] !== undefined) modPatch[key] = value[key];
        });
      } else if (group.where === 'top') {
        group.keys.forEach((key) => {
          if (value[key] !== undefined) topPatch[key] = value[key];
        });
      } else {
        Object.assign(settingsPatch, value);
      }
    });

    if (Object.keys(settingsPatch).length) {
      next.settings = mergeSettings(next.settings, settingsPatch);
    }
    if (modPatch) {
      const clean = {};
      Object.entries(modPatch).forEach(([key, value]) => {
        if (value !== undefined) clean[key] = value;
      });
      next.mod = mergeDeep(next.mod, clean);
    }
    Object.entries(topPatch).forEach(([key, value]) => {
      next[key] = isPlain(value) && isPlain(next[key]) ? mergeDeep(next[key], value) : value;
    });
    try {
      await writeRaw(next);
    } catch (error) {
      return { ok: false, reason: 'storage', message: (error && error.message) || 'Instellingen konden niet worden opgeslagen.' };
    }

    /* iedereen die meeleest met de opslag meteen bijwerken */
    document.dispatchEvent(new CustomEvent('sce:settings', { detail: { source: 'import' } }));
    document.dispatchEvent(new CustomEvent('sce:mod', { detail: { state: next.mod } }));

    return { ok: true, groups: Object.keys(groups), settings: next.settings || {}, mod: next.mod || {} };
  }

  async function install(file, selected) {
    const read = await readFile(file);
    if (!read.ok) return read;
    const result = await apply(read.data, selected);
    if (!result.ok) return result;
    return { ...result, data: read.data };
  }

  /* ---------------------------------------------------------------- */
  /* haakjes voor de instellingen en de tests                         */
  /* ---------------------------------------------------------------- */

  window.__SCE_SET_IO__ = {
    version: VERSION,
    kind: KIND,
    format: FORMAT,
    groups: () => GROUPS.map((g) => ({ ...g, keys: g.keys.slice() })),
    defaults: () => Object.fromEntries(GROUPS.map((g) => [g.id, g.on !== false])),
    collect,
    apply,
    install,
    download,
    readFile,
    check,
    count,
    saveBlob,
    stamp,
    storage: () => storageKind,
  };
})();
