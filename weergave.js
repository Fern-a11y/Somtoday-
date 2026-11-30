/* =====================================================================
   SOMtoday — Menu & weergave (content script)

   Zet de weergave-schakelaars uit de instellingen op het <html>-element.
   De CSS (weergave.css) doet de rest: waar het menu staat, wat je ziet en
   hoe groot de dagen in het rooster zijn.

   Waarom via attributen en niet via klassen op elk component? Angular
   bouwt de pagina steeds opnieuw op; het <html>-element blijft staan. Zo
   is één schrijfactie genoeg en raakt de rest van de DOM ons niet.

   Attributen:
     html[data-sce-menu]             boven | zij | zwevend
     html[data-sce-toon-menu]        0 of 1
     html[data-sce-toon-avatar]      0 of 1
     html[data-sce-toon-titel]       0 of 1
     html[data-sce-rooster-groot]    0 of 1
     html[data-sce-rooster-tijden]   0 of 1
   ===================================================================== */
(() => {
  'use strict';

  if (window.__SCE_WEERGAVE__) return;

  const VERSION = '1.2.0';
  const STORE_KEY = 'sceState';
  const EVENT = 'sce:settings';

  const DEFAULTS = {
    menuPositie: 'boven',
    roosterPauze: 'uit',
    roosterEindtijd: false,
    toonAvatar: true,
    toonTitel: true,
    roosterGroot: false,
    toonTijden: true,
    animaties: true,
    menuHover: false,
    highlightNu: false,
    tijdkolom: '24u',
    /* De indeling die je zonder instellingen krijgt: de balk boven, precies
       zoals SOMtoday hem tekent. "Standaard (zwevend)" blijft een keuze. */
    layoutStand: 'origineel',
    miniPositie: 'beneden',
    miniGloed: true,
  };

  const MENUS = ['boven', 'zij', 'zij-rechts', 'zwevend', 'mini'];

  /* Instellingen → Menu & Layout noemt de indeling naar wat je ziet; hier
     vertalen we die namen naar de standen van dit bestand. De oude namen
     (boven/zij/zwevend) blijven werken, zodat een bewaarde stand nooit
     zomaar verdwijnt. */
  const LAYOUTS = {
    origineel: 'boven',
    zwevend: 'zwevend',
    mini: 'mini',
    'zij-links': 'zij',
    'zij-rechts': 'zij-rechts',
    boven: 'boven',
    zij: 'zij',
  };
  const layoutVan = (stand) => LAYOUTS[stand] || LAYOUTS[DEFAULTS.layoutStand || 'zwevend'] || 'zwevend';
  const TIJDKOLOMMEN = ['24u', '12u', 'lesuren', 'uit'];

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

  function readSettings() {
    return new Promise((resolve) => {
      if (storageKind === 'chrome') {
        try {
          chrome.storage.local.get(STORE_KEY, (value) => {
            if (chrome.runtime && chrome.runtime.lastError) return resolve({});
            resolve(((value && value[STORE_KEY]) || {}).settings || {});
          });
          return;
        } catch (e) {
          resolve({});
          return;
        }
      }
      try {
        const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {};
        resolve((raw && raw.settings) || {});
      } catch (e) {
        resolve({});
      }
    });
  }

  /* ---------------------------------------------------------------- */
  /* de attributen                                                    */
  /* ---------------------------------------------------------------- */

  const flag = (value, fallback) => {
    const v = typeof value === 'boolean' ? value : fallback;
    return v ? '1' : '0';
  };

  function normalize(settings) {
    const s = settings || {};
    /* Volgt deze groep je systeem (Instellingen → Menu & Layout)? Dan is de
       indeling de standaard en telt de opgeslagen keuze niet mee. */
    const systeem = s.sysMenu === true;
    /* Behoud de oude opslagkeys voor bestaande installaties en fixturedata;
       het huidige instellingenpaneel schrijft layoutStand/toonAvatar. */
    const stand = systeem ? 'zwevend' : s.layoutStand || s.menuPositie;
    const menu = layoutVan(stand);
    /* de tijdkolom: de nieuwe keuze (24u/12u/lesuren/uit) gaat voor; de oude
       schakelaar toonTijden blijft werken voor wie hem al om had */
    const kolom = TIJDKOLOMMEN.includes(s.tijdkolom)
      ? s.tijdkolom
      : typeof s.toonTijden === 'boolean'
        ? s.toonTijden
          ? '24u'
          : 'uit'
        : DEFAULTS.tijdkolom;
    return {
      menu: MENUS.includes(menu) ? menu : 'boven',
      mini: stand === 'mini',
      miniPositie: s.miniPositie || DEFAULTS.miniPositie,
      miniGloed: s.miniGloed !== false,
      menuOn: typeof s.toonMenu === 'boolean' ? s.toonMenu : true,
      avatarOn: typeof s.toonAvatar === 'boolean' ? s.toonAvatar : DEFAULTS.toonAvatar,
      titelOn: typeof s.toonTitel === 'boolean' ? s.toonTitel : DEFAULTS.toonTitel,
      groot: typeof s.roosterGroot === 'boolean' ? s.roosterGroot : DEFAULTS.roosterGroot,
      tijdenOn: kolom !== 'uit',
      tijdkolom: kolom,
      roosterPauze: s.roosterPauze || DEFAULTS.roosterPauze,
      roosterPauzeTijden: Array.isArray(s.roosterPauzeTijden)
        ? s.roosterPauzeTijden.slice(0, 6).map((pause) => ({
            start: /^\d{2}:\d{2}$/.test(pause && pause.start || '') ? pause.start : '',
            end: /^\d{2}:\d{2}$/.test(pause && pause.end || '') ? pause.end : '',
          }))
        : [],
      roosterEindtijd: s.roosterEindtijd === true,
      menuHover: s.menuHover === true,
      highlightNu: systeem ? false : s.highlightNu === true,
      animOn: typeof s.animaties === 'boolean' ? s.animaties : DEFAULTS.animaties,
      menuWidth: Math.max(50, Math.min(700, Number(s.menuWidth) || 110)),
    };
  }

  let current = normalize(DEFAULTS);

  /* Bewaar de laatste stand in localStorage. Bij het laden van een pagina
     staat die er meteen, dus je ziet geen flits van de oude stand voordat
     de opslag is uitgelezen. */
  const MIRROR_KEY = 'sceWeergaveLast';

  function remember(values) {
    try {
      localStorage.setItem(MIRROR_KEY, JSON.stringify(values));
    } catch (e) {
      /* quota */
    }
  }

  function recall() {
    try {
      const raw = JSON.parse(localStorage.getItem(MIRROR_KEY) || 'null');
      return raw && typeof raw === 'object' ? normalize(raw) : null;
    } catch (e) {
      return null;
    }
  }

  let resizeObserver = null;
  let boundResizeBar = null;
  let boundResizeSide = '';
  let resizeController = null;
  let resizeListenersReady = false;
  let lastWidthSavedAt = 0;

  function saveMenuWidth(width) {
    const now = Date.now();
    if (now - lastWidthSavedAt < 120) return;
    lastWidthSavedAt = now;
    if (storageKind === 'chrome') {
      try {
        chrome.storage.local.get(STORE_KEY, (stored) => {
          const state = stored && stored[STORE_KEY] && typeof stored[STORE_KEY] === 'object' ? stored[STORE_KEY] : {};
          state.settings = { ...(state.settings || {}), menuWidth: width };
          chrome.storage.local.set({ [STORE_KEY]: state });
        });
        return;
      } catch (e) {
        /* val terug op lokale opslag */
      }
    }
    try {
      const state = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {};
      state.settings = { ...(state.settings || {}), menuWidth: width };
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (e) {
      /* quota of opslag uitgeschakeld */
    }
  }

  /* Sidebarbreedte en sleper volgens Somtoday Mod van Jona Zwetsloot:
     safe-area-inset links/rechts, een standaardbreedte van 110 px en een
     resize-bereik van 50–700 px. De Mod-resizer-id blijft behouden zodat de
     sidebar dezelfde integratiepunten gebruikt. */
  function syncModSidebar(menu, width) {
    const side = menu === 'zij' ? 'left' : menu === 'zij-rechts' ? 'right' : '';
    const body = document.body;
    if (!body) return;
    const bar = document.querySelector('sl-tab-bar:first-of-type');
    if (!side) {
      body.style.removeProperty('--safe-area-inset-left');
      body.style.removeProperty('--safe-area-inset-right');
      document.querySelectorAll('#mod-menu-resizer').forEach((node) => node.remove());
      if (resizeController) resizeController.abort();
      resizeController = null;
      boundResizeBar = null;
      boundResizeSide = '';
      return;
    }
    const bounded = Math.max(50, Math.min(700, Number(width) || 110));
    const applyWidth = (next) => {
      const value = Math.round(Math.max(50, Math.min(700, next)));
      body.style.setProperty(`--safe-area-inset-${side}`, `${value}px`);
      saveMenuWidth(value);
    };
    body.style.setProperty(`--safe-area-inset-${side}`, `${bounded}px`);
    body.style.removeProperty(`--safe-area-inset-${side === 'left' ? 'right' : 'left'}`);
    if (bar && (boundResizeBar !== bar || boundResizeSide !== side)) {
      if (resizeController) resizeController.abort();
      resizeController = new AbortController();
      const signal = resizeController.signal;
      document.querySelectorAll('#mod-menu-resizer').forEach((node) => node.remove());
      const resizer = document.createElement('div');
      resizer.id = 'mod-menu-resizer';
      resizer.setAttribute('role', 'separator');
      resizer.setAttribute('aria-orientation', 'vertical');
      resizer.setAttribute('aria-label', 'Breedte van het zijmenu aanpassen');
      resizer.tabIndex = 0;
      bar.appendChild(resizer);
      boundResizeBar = bar;
      boundResizeSide = side;
      let moving = false;
      const move = (event) => {
        if (!moving) return;
        const clientX = event.touches?.[0]?.clientX ?? event.clientX;
        applyWidth(side === 'right' ? document.documentElement.clientWidth - clientX : clientX);
      };
      const stop = () => { moving = false; };
      resizer.addEventListener('mousedown', (event) => { event.preventDefault(); moving = true; }, { signal });
      resizer.addEventListener('touchstart', () => { moving = true; }, { passive: true, signal });
      resizer.addEventListener('keydown', (event) => {
        if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        const delta = event.key === 'ArrowRight' ? 10 : -10;
        const currentWidth = Number.parseFloat(getComputedStyle(body).getPropertyValue(`--safe-area-inset-${side}`)) || bounded;
        applyWidth(currentWidth + (side === 'right' ? -delta : delta));
      }, { signal });
      document.addEventListener('mousemove', move, { signal });
      document.addEventListener('touchmove', move, { passive: true, signal });
      document.addEventListener('mouseup', stop, { signal });
      document.addEventListener('touchend', stop, { signal });
    }
    if (!resizeListenersReady) {
      resizeListenersReady = true;
      resizeObserver = new MutationObserver(() => {
        if (current && (current.menu === 'zij' || current.menu === 'zij-rechts')) {
          syncModSidebar(current.menu, current.menuWidth);
        }
      });
      resizeObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  function paint(values) {
    current = values;
    syncModSidebar(values.menu, values.menuWidth);
    remember(values);
    const d = document.documentElement.dataset;

    d.sceMenu = values.menu;
    d.sceMini = values.mini === true ? '1' : '0';
    d.sceMiniPositie = values.miniPositie || 'beneden';
    d.sceMiniGloed = flag(values.miniGloed, true);
    d.sceToonMenu = flag(values.menuOn);
    d.sceToonAvatar = flag(values.avatarOn);
    d.sceToonTitel = flag(values.titelOn);
    d.sceRoosterGroot = flag(values.groot);
    d.sceRoosterTijden = flag(values.tijdenOn);
    d.sceTijdkolom = values.tijdkolom || '24u';
    d.sceRoosterPauze = values.roosterPauze || 'uit';
    d.sceEindtijd = values.roosterEindtijd === true ? '1' : '0';
    d.sceMenuHover = flag(values.menuHover);
    d.sceNu = flag(values.highlightNu);
    /* de korte pop-up als je een tabblad voor het eerst opent (Instellingen →
       Menu & weergave). Uit = alles staat er meteen. */
    d.sceAnim = flag(values.animOn);

    if (document.body) {
      watchPopups();
      paintClock();
    }
  }

  /* ---------------------------------------------------------------- */
  /* de tijdkolom en het lesuur van nu                                 */
  /* ---------------------------------------------------------------- */

  /* De roosterkaarten van SOMtoday dragen hun tijd in de aria-label
     ("Act, 5e uur, 12:40 tot 13:30, Locatie: 211"). Daarmee weten we welk
     blok nu bezig is — zonder de opbouw van de pagina te hoeven raden. */
  const TIJD = /(\d{1,2}):(\d{2})\s*(?:tot|-|–|t\/m)\s*(\d{1,2}):(\d{2})/i;

  function lokaleIsoDatum(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function lesRamen() {
    return [...document.querySelectorAll('sl-rooster-item, sl-rooster-dag [role="button"], .les')].filter(
      (node) => !node.dataset.sceNuChecked || true
    );
  }

  function schilderNu() {
    const aan = current.highlightNu;
    const nu = new Date();
    const minuten = nu.getHours() * 60 + nu.getMinutes();
    const vandaag = lokaleIsoDatum(nu);
    document.querySelectorAll('[data-sce-nu]').forEach((node) => {
      if (!aan) node.removeAttribute('data-sce-nu');
    });
    if (!aan) return;
    lesRamen().forEach((node) => {
      const label = node.getAttribute && node.getAttribute('aria-label');
      const m = label ? label.match(TIJD) : null;
      if (!m) return;
      const van = Number(m[1]) * 60 + Number(m[2]);
      const tot = Number(m[3]) * 60 + Number(m[4]);
      if (tot <= van) return;
      const bezig = minuten >= van && minuten < tot;
      /* Alleen markeren als de les aantoonbaar in de dagkolom van vandaag
         staat. Geen header of onbekende datum betekent nadrukkelijk: niet pulsen. */
      const dagHeader = node.closest('sl-rooster-dag[data-sce-dag]');
      const dagIsVandaag = !!dagHeader && dagHeader.dataset.sceDag === vandaag;
      if (bezig && dagIsVandaag) node.setAttribute('data-sce-nu', '1');
      else if (node.getAttribute('data-sce-nu') === '1') node.removeAttribute('data-sce-nu');
    });
  }

  /* 12-uursklok: de tijdkolom en de pilletjes op de kaarten ("12:40" wordt
     "12:40" 's middags, "8:30" wordt "8:30" 's ochtends) */
  const naar12 = (tekst) =>
    tekst.replace(/\b(\d{1,2}):(\d{2})\b/g, (heel, uur, min) => {
      const h = Number(uur);
      if (!Number.isFinite(h) || h > 23) return heel;
      const suffix = h < 12 ? 'a.m.' : 'p.m.';
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return `${h12}:${min} ${suffix}`;
    });

  let klokTimer = 0;

  /* Koppel de dagkoppen aan de roosterkolommen op volgorde. De naam/datum
     staat in de header (.dagen .dag), niet in sl-rooster-dag zelf. Alleen de
     kolom waarvan de toegankelijke datum overeenkomt met vandaag krijgt de
     markering die schilderNu() vereist. */
  function markDagen() {
    const vandaag = new Date();
    const iso = lokaleIsoDatum(vandaag);
    const dagNamen = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
    const maanden = {
      januari: 0, februari: 1, maart: 2, april: 3, mei: 4, juni: 5,
      juli: 6, augustus: 7, september: 8, oktober: 9, november: 10, december: 11,
    };
    const headers = [...document.querySelectorAll('sl-rooster-week-header .dagen .dag p[aria-label]')];
    const allDays = [...document.querySelectorAll('sl-rooster sl-rooster-dag')];
    allDays.forEach((day) => day.removeAttribute('data-sce-dag'));
    /* De rooster-DOM bevat de vorige, zichtbare en volgende week tegelijk.
       Koppel dagkoppen daarom aan de weekkolom die horizontaal onder de kop
       ligt, niet aan het eerste sl-rooster-dag element in de volledige DOM. */
    const headerX = headers[0] ? headers[0].closest('.dag').getBoundingClientRect().left : 0;
    const weekNodes = [...document.querySelectorAll('sl-rooster-weken sl-rooster-week')];
    const week = weekNodes
      .map((node) => ({
        node,
        left: (() => {
          const first = node.querySelector('sl-rooster-dag');
          return first ? first.getBoundingClientRect().left : Infinity;
        })(),
      }))
      .sort((a, b) => Math.abs(a.left - headerX) - Math.abs(b.left - headerX))[0]?.node;
    const dagen = week ? [...week.querySelectorAll('sl-rooster-dag')] : [];
    headers.forEach((header, index) => {
      const dag = dagen[index];
      if (!dag) return;
      const match = String(header.getAttribute('aria-label') || '').toLowerCase()
        .match(/^(maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)\s+(\d{1,2})[-\s]+([a-z]+)(?:[-\s]+(\d{4}))?$/);
      if (!match) return;
      const [, naam, nummer, maandNaam, jaar] = match;
      const maand = maanden[maandNaam];
      const jaarKlopt = !jaar || Number(jaar) === vandaag.getFullYear();
      if (naam === dagNamen[vandaag.getDay()] && Number(nummer) === vandaag.getDate() && maand === vandaag.getMonth() && jaarKlopt) {
        dag.dataset.sceDag = iso;
      }
    });
  }

  function paintClock() {
    if (klokTimer) {
      clearInterval(klokTimer);
      klokTimer = 0;
    }
    if (!document.body) return;
    markDagen();
    schilderNu();
    schilderTijden();
    schilderPauzes();
    schilderEindtijd();
    schilderToetsen();
    /* elke minuut opnieuw: het lesuur van nu schuift vanzelf door */
    if (current.highlightNu) klokTimer = setInterval(() => {
      markDagen();
      schilderNu();
      if (current.tijdkolom === '12u') schilderTijden();
      schilderPauzes();
      schilderEindtijd();
      schilderToetsen();
    }, 60000);
  }

  const TIJD_NODES = 'sl-rooster-tijden, .tijden, .uren, sl-rooster-tijd';

  function lesuurBijTijd(tijd) {
    const match = String(tijd || '').match(/(\d{1,2}):(\d{2})/);
    if (!match) return '';
    const minuten = Number(match[1]) * 60 + Number(match[2]);
    const starts = [];
    document.querySelectorAll('sl-rooster-item').forEach((item) => {
      const label = item.getAttribute('aria-label') || '';
      const m = label.match(/(?:^|,\s*)(\d{1,2})e?\s*uur,?\s*(\d{1,2}):(\d{2})/i);
      if (!m) return;
      const slot = Number(m[1]);
      const start = Number(m[2]) * 60 + Number(m[3]);
      if (slot > 0 && !starts.some((entry) => entry.slot === slot)) starts.push({ slot, start });
    });
    if (!starts.length) return '';
    const closest = starts.reduce((best, next) =>
      Math.abs(next.start - minuten) < Math.abs(best.start - minuten) ? next : best
    );
    return Math.abs(closest.start - minuten) <= 60 ? `${closest.slot}e uur` : '';
  }

  function schilderTijden() {
    const kolom = current.tijdkolom;
    document.querySelectorAll(TIJD_NODES).forEach((host) => {
      host.querySelectorAll('*').forEach((node) => {
        if (node.children.length) return;
        const tekst = node.textContent || '';
        if (!/\d{1,2}:\d{2}/.test(tekst)) return;
        if (!node.dataset.sceOrigineel) node.dataset.sceOrigineel = tekst;
        const origineel = node.dataset.sceOrigineel;
        if (kolom === '12u') {
          const nieuw = naar12(origineel);
          if (node.textContent !== nieuw) node.textContent = nieuw;
        } else if (kolom === 'lesuren') {
          /* De tijdkolom staat los van de leskaarten. Koppel daarom het
             zichtbare tijdstip aan het dichtstbijzijnde echte lesbegin. */
          const nieuw = lesuurBijTijd(origineel);
          if (nieuw && node.textContent !== nieuw) node.textContent = nieuw;
          else if (!nieuw && node.textContent !== origineel) node.textContent = origineel;
        } else if (node.textContent !== origineel) {
          node.textContent = origineel;
        }
      });
    });
  }

  /* ---------------------------------------------------------------- */
  /* Pauze / tussenduur: toon duur of begin-eindtijd van pauzes         */
  /* ---------------------------------------------------------------- */

  /* Tijdpatroon: "12:40 tot 13:30" of "12:40-13:30" of "12:40 t/m 13:30" */
  const TIJDPAAR = /(\d{1,2}):(\d{2})\s*(?:tot|-|–|t\/m|tm)\s*(\d{1,2}):(\d{2})/i;

  function minutenVan(tijd) {
    const m = String(tijd).match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  }

  function formatDuur(minuten) {
    const u = Math.floor(minuten / 60);
    const m = minuten % 60;
    if (u > 0) return `${u}u ${m} min`;
    return `${m} min`;
  }

  function schilderPauzes() {
    const modus = current.roosterPauze; // 'uit', 'duur' of 'begin-eindtijd'
    /* Verwijder onze vorige labels voordat we de generieke SOMtoday-selectors scannen. */
    document.querySelectorAll('.sce-pauze-tijden').forEach((node) => node.remove());
    const selector = '[class*="pauze"], [class*="break"], [class*="tussen"]';
    const matches = [...document.querySelectorAll(selector)];
    /* Alleen de buitenste pauze-elementen tellen mee: schoolroosters kunnen
       dezelfde pauzeklasse ook op hun titel en binnenste tijdlabel zetten. */
    const nodes = matches.filter((node) => !matches.some((other) => other !== node && other.contains(node)));
    const configured = Array.isArray(current.roosterPauzeTijden) ? current.roosterPauzeTijden : [];
    if (modus === 'uit') return;

    const makeLabel = (van, tot, extraClass = '') => {
      const vanMin = minutenVan(van);
      const totMin = minutenVan(tot);
      if (vanMin === null || totMin === null || totMin <= vanMin) return null;
      const span = document.createElement('span');
      span.className = `sce-pauze-tijden sce-fade-in${extraClass ? ` ${extraClass}` : ''}`;
      span.setAttribute('aria-label', `Pauze ${van} tot ${tot}: ${formatDuur(totMin - vanMin)}`);
      span.textContent = modus === 'begin-eindtijd' ? ` (${van}–${tot})` : ` (${formatDuur(totMin - vanMin)})`;
      return span;
    };

    nodes.forEach((node, index) => {
      let van = '';
      let tot = '';
      const custom = configured[index];
      if (custom && custom.start && custom.end) {
        van = custom.start;
        tot = custom.end;
      } else if (configured.length === 0) {
        /* Compatibiliteit met oudere installaties: zolang er geen tijden zijn
           ingesteld blijft herkenning van de SOMtoday-tekst beschikbaar. */
        const m = (node.getAttribute('aria-label') || node.textContent || '').match(TIJDPAAR);
        if (m) { van = `${m[1]}:${m[2]}`; tot = `${m[3]}:${m[4]}`; }
      }
      const span = makeLabel(van, tot);
      if (span) node.appendChild(span);
    });

    /* Sommige SOMtoday-roosters tekenen helemaal geen element met 'pauze' in
       de klassenaam. Gebruik dan het ingestelde tijdvak en de lege ruimte
       tussen twee leskaarten: zet de duur zichtbaar op de eerstvolgende les. */
    const missing = configured.slice(nodes.length).filter((pause) => pause && pause.start && pause.end);
    if (!missing.length) return;
    const buckets = new Map();
    document.querySelectorAll('sl-rooster-item').forEach((item) => {
      const group = item.closest('sl-rooster-dag') || item.parentElement;
      if (!group) return;
      if (!buckets.has(group)) buckets.set(group, []);
      const match = String(item.getAttribute('aria-label') || '').match(TIJDPAAR);
      if (!match) return;
      buckets.get(group).push({
        item,
        start: Number(match[1]) * 60 + Number(match[2]),
        end: Number(match[3]) * 60 + Number(match[4]),
      });
    });
    buckets.forEach((items) => {
      items.sort((a, b) => a.start - b.start);
      missing.forEach((pause) => {
        const from = minutenVan(pause.start);
        const to = minutenVan(pause.end);
        if (from === null || to === null || to <= from) return;
        const previous = [...items].reverse().find((lesson) => lesson.end <= from);
        const next = items.find((lesson) => lesson.start >= to);
        if (!previous || !next || next.start <= previous.end) return;
        const chip = makeLabel(pause.start, pause.end, 'sce-pauze-tijden--kaart');
        if (!chip) return;
        chip.style.cssText = 'display:inline-block; position:absolute; z-index:8; top:-18px; left:2px; margin:0; padding:1px 5px; border-radius:6px; background:var(--background,#fff); color:var(--text-color,#263238); box-shadow:0 1px 4px rgb(0 0 0 / 16%); font-size:11px; font-weight:600; line-height:1.4; white-space:nowrap; pointer-events:none;';
        next.item.appendChild(chip);
      });
    });
  }

  /* ---------------------------------------------------------------- */
  /* Eindtijd bij elke les: toon eindtijd naast begintijd              */
  /* ---------------------------------------------------------------- */

  function schilderEindtijd() {
    if (current.roosterEindtijd !== true) return;
    document.querySelectorAll('sl-rooster-item').forEach((item) => {
      if (item.dataset.sceEindtijdGedaan === '1') return;
      const label = item.getAttribute('aria-label') || '';
      const m = label.match(TIJDPAAR);
      if (!m) return;
      const eindtijd = `${m[3]}:${m[4]}`;
      const tijdEl = item.querySelector('.uur, .tijd, [class*="tijd"], sl-rooster-tijd');
      if (tijdEl && !tijdEl.querySelector('.sce-endtime')) {
        const endSpan = document.createElement('span');
        endSpan.className = 'sce-endtime sce-fade-in';
        endSpan.textContent = `–${eindtijd}`;
        endSpan.style.cssText = 'margin-left: 6px; font-size: 0.85em; opacity: 0.7; white-space: nowrap;';
        tijdEl.appendChild(endSpan);
      }
      item.dataset.sceEindtijdGedaan = '1';
    });
  }

  /* Toets uren rood weergeven: een les met een toets krijgt een rode tint
     en een klein rood badge met "(toets)" naast de vaknaam. */
  const TEST_WORDS = /(toets|proefwerk|repetitie|examen|mondeling|practicum)/i;

  function schilderToetsen() {
    const rood = current.roosterToetsen === true;
    document.documentElement.dataset.sceRoosterToetsen = flag(rood);
    document.querySelectorAll('sl-rooster-item').forEach((item) => {
      /* content.js kan per les een expliciete keuze opslaan. Alleen als die
         module de les niet beheert, raden we aan de hand van de tekst. */
      if (item.dataset.sceToetsManaged !== '1') {
        const label = item.getAttribute('aria-label') || item.textContent || '';
        item.dataset.sceToets = TEST_WORDS.test(label) ? '1' : '0';
      }
      const isToets = item.dataset.sceToets === '1';
      item.classList.toggle('sce-toets-uur', rood && isToets);
      /* Oude '(toets)'-badges opruimen; de markering is nu een rustige
         rode gloed op de leskaart zelf. */
      item.querySelectorAll('.sce-toets-badge').forEach((badge) => badge.remove());
    });
  }

  /* ---------------------------------------------------------------- */
  /* uitklapvensters van SOMtoday                                      */
  /* ---------------------------------------------------------------- */

  /* SOMtoday's eigen vensters (de takenlijst, een datumkiezer) hangen aan de
     body en zetten zelf `left` en `top`. Staat de rail links, dan valt zo'n
     venster precies achter de rail. We schuiven alleen die vensters op die
     écht onder de rail zouden beginnen — de rest blijft bij zijn pijltje. */
  const RAIL = 124;

  const nudged = new Set();
  let nudgeObserver = null;
  let nudgeFrame = 0;

  function resetNudges() {
    nudged.forEach((el) => {
      el.style.marginLeft = '';
    });
    nudged.clear();
  }

  function nudgePopups() {
    if (current.menu !== 'zij') return;
    document.querySelectorAll('sl-popup, .cdk-overlay-pane').forEach((el) => {
      const left = Number.parseFloat(el.style.left || '0') || 0;
      const want = Math.round(RAIL - left + 10);
      if (want > 0) {
        el.style.marginLeft = `${want}px`;
        nudged.add(el);
      } else if (nudged.has(el)) {
        el.style.marginLeft = '';
        nudged.delete(el);
      }
    });
  }

  const scheduleNudge = () => {
    if (nudgeFrame) return;
    nudgeFrame = requestAnimationFrame(() => {
      nudgeFrame = 0;
      nudgePopups();
    });
  };

  function watchPopups() {
    if (current.menu !== 'zij') {
      if (nudgeObserver) {
        nudgeObserver.disconnect();
        nudgeObserver = null;
      }
      resetNudges();
      return;
    }
    if (nudgeObserver) return;
    nudgeObserver = new MutationObserver((mutations) => {
      const relevant = mutations.some(
        (m) =>
          m.type === 'childList' ||
          (m.target &&
            ((m.target.matches && m.target.matches('sl-popup, .cdk-overlay-pane')) ||
              (m.target.parentElement &&
                m.target.parentElement.matches &&
                m.target.parentElement.matches('sl-popup, .cdk-overlay-pane'))))
      );
      if (relevant) scheduleNudge();
    });
    nudgeObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style'],
    });
    scheduleNudge();
  }

  /* ---------------------------------------------------------------- */
  /* panelen die SOMtoday opent: altijd een dicht vlak                 */
  /* ---------------------------------------------------------------- */

  /* Staat er een foto, kleur of gradiënt achter de pagina (of heb je zelf
     doorzichtigheid aangezet), dan maakt de themalaag van Somtoday Mod de
     vlakken van SOMtoday half doorzichtig — en dus ook het hamburgermenu,
     de uitklapmenu's en de zijbalk. Die hebben geen eigen naam die we kunnen
     raden: SOMtoday's componenten heten nu eens `sl-popup`, dan weer iets
     anders. Daarom zoeken we ze op: alles wat als een zwevend paneel over de
     pagina ligt en doorzichtig is, krijgt `data-sce-solid="1"` en daarmee het
     donkere, dichte vlak uit weergave.css (`@layer sce-solid`).

     We kijken alleen op het moment dat er iets gebeurt (een klik of een
     nieuwe node), nooit in een lus: dit mag geen werk kosten als je niets
     doet. */

  /* De panelen die we bij naam kennen — en de namen die SOMtoday's eigen
     componenten zouden kúnnen hebben: hij wisselt ze per versie. */
  const SOLID_TAGS =
    'sl-popup, sl-account-modal, .cdk-overlay-pane, sl-menu, sl-popup-menu, sl-dropdown, sl-sheet, ' +
    'sl-dialog, sl-modal, sl-sidebar, sl-sidenav, sl-drawer, sl-overlay-pane';
  const SOLID_HINTS = [
    '[role="menu"]',
    '[role="dialog"]',
    '[role="alertdialog"]',
    '[role="listbox"]',
    '[role="navigation"]',
    '[aria-modal="true"]',
    '[class*="sidebar"]',
    '[class*="sidenav"]',
    '[class*="drawer"]',
    '[class*="dropdown"]',
    '[class*="popup"]',
    '[class*="popover"]',
    '[class*="menu"]',
    '[class*="overlay-pane"]',
    '[class*="modal"]',
    '[class*="sheet"]',
  ];
  const SOLID_SKIP = '#sce-welcome, .sce-set-modal, .sce-set-inline, [data-sce-grades], [data-sce-swui], .sce-mod-bg, .sce-swui-ghost, .sce-status-menu, #sce-mod-bg';

  const isMine = (node) => {
    if (!node || node.nodeType !== 1) return false;
    const id = node.id || '';
    const cls = typeof node.className === 'string' ? node.className : '';
    if (/^sce-/.test(id) || /^sce-/.test(cls)) return true;
    return !!(node.closest && node.closest(SOLID_SKIP));
  };

  /* de achtergrondlaag is de reden dat dit nodig is: zonder die laag (en
     zonder eigen doorzichtigheid) is elk vlak van SOMtoday al potdicht */
  function solidWanted() {
    const root = document.documentElement;
    if (root.dataset.sceBg === '1') return true;
    const t = Number.parseFloat(root.dataset.sceTransparency || '0');
    return Number.isFinite(t) && t > 0;
  }

  /* SOMtoday zet zijn zijbalk (de taak die je openklikt) in een laag over het
     hele scherm: <sl-sidebar> met daarin een doorzichtig masker en het echte
     paneel. Verven we die buitenste laag dicht, dan dekken we de hele pagina
     af — en dan is het scherm links ineens zwart in plaats van de pagina met
     een schaduw erover. Daarom nooit een laag dichten die het hele venster
     vult: die is een houder, geen paneel. */
  const coversScreen = (node, vw, vh) => {
    const r = node.getBoundingClientRect();
    return r.width >= vw * 0.92 && r.height >= vh * 0.92;
  };

  /* en in zo'n houder zoeken we het paneel zelf op: het vlak waar de tekst in
     staat, smaller dan het venster */
  const INNER_SEL = 'sl-sidebar-page, .content-container, [class*="content-container"], [class*="sidebar-page"], [class*="sidebar-content"]';
  function markInnerPanel(container, vw, vh, hits) {
    let kandidaten = [...container.querySelectorAll(INNER_SEL)].filter((n) => !isMine(n));
    if (!kandidaten.length) {
      kandidaten = [...container.querySelectorAll('div, section, aside')].filter((n) => {
        if (isMine(n)) return false;
        if (!(n.textContent || '').trim()) return false;
        const r = n.getBoundingClientRect();
        return r.width >= 220 && r.width <= vw * 0.9 && r.height >= vh * 0.5;
      });
    }
    kandidaten.slice(0, 3).forEach((n) => {
      if (!coversScreen(n, vw, vh)) hits.add(n);
    });
  }

  /* Een paneel dat de moeite is: het zweeft (fixed of absolute), het is groot
     genoeg om een menu of een zijbalk te zijn, er staat tekst in, en het ligt
     bovenop de rest (z-index) of het heet iets met menu/popup/dialog. */
  function looksLikePanel(node, vw, vh) {
    const style = getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
    const rect = node.getBoundingClientRect();
    if (rect.width < 150 || rect.height < 120) return false;
    if (rect.width * rect.height < 45000) return false;
    /* een laag over het hele venster is een houder met een masker erin, geen
       paneel: die dichten we niet (anders dekt hij de pagina af en flitst
       het scherm zwart bij UI-interactie) */
    if (coversScreen(node, vw, vh)) return false;
    /* een laag die bijna het hele venster vult is ook een houder, geen paneel:
       voorkom zwart flitsen bij het openen van menu's en dialogen */
    if (rect.width >= vw * 0.75 && rect.height >= vh * 0.75) return false;
    if (style.position !== 'fixed' && style.position !== 'absolute') return false;
    /* de pagina zelf (of een laag die alles omsluit) nooit dichtsmeren */
    if (node.querySelector('sl-header, sl-home, sl-rooster, sl-cijfers, sl-studiewijzer, sl-start, main, [role="main"]')) {
      return false;
    }
    const cls = typeof node.className === 'string' ? node.className : '';
    if (/backdrop|scrim|mask(?!-)|overlay-backdrop/i.test(cls)) return false;
    if (!(node.textContent || '').trim()) return false;
    const z = Number.parseInt(style.zIndex, 10);
    const named = /menu|popup|dialog|sidebar|drawer|sidenav|dropdown|popover|modal|sheet|account/i.test(cls) ||
      ['MENU', 'DIALOG', 'NAVIGATION', 'LISTBOX'].includes(node.getAttribute('role') || '') ||
      node.getAttribute('aria-modal') === 'true';
    /* een groot paneel zonder z-index telt ook: SOMtoday zet zijn zijbalk
       vaak absoluut in een eigen stapellaag */
    const tall = rect.height >= vh * 0.5 || rect.width >= vw * 0.5;
    return named || (Number.isFinite(z) && z > 0) || tall;
  }

  let solidFrame = 0;
  let solidSeen = 0;

  function markSolids() {
    solidFrame = 0;
    if (!solidWanted()) return 0;
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const hits = new Set();

    /* 1. de panelen die we bij naam kennen: altijd, ook als het vlak zelf
          doorzichtig is (de verf zit dan in een kind) */
    document.querySelectorAll(SOLID_TAGS).forEach((node) => {
      if (isMine(node)) return;
      if (coversScreen(node, vw, vh)) {
        markInnerPanel(node, vw, vh, hits);
        return;
      }
      hits.add(node);
    });

    /* 2. alles wat er als een zwevend paneel uitziet (het hamburgermenu,
          een zijbalk, een uitklapmenu) */
    const hints = document.body ? document.body.querySelectorAll(SOLID_HINTS.join(',')) : [];
    hints.forEach((node) => {
      if (hits.has(node) || isMine(node)) return;
      if (!looksLikePanel(node, vw, vh)) {
        if (coversScreen(node, vw, vh) && (node.textContent || '').trim()) markInnerPanel(node, vw, vh, hits);
        return;
      }
      hits.add(node);
    });

    /* 3. wat er binnen de kop van SOMtoday uitklapt: daar hangt het
          hamburgermenu als het geen eigen venster is */
    const header = document.querySelector('sl-header');
    if (header) {
      header.querySelectorAll('div, section, nav, aside, ul').forEach((node) => {
        if (hits.has(node) || isMine(node)) return;
        const style = getComputedStyle(node);
        if (style.position !== 'fixed' && style.position !== 'absolute') return;
        const rect = node.getBoundingClientRect();
        if (rect.width < 150 || rect.height < 120) return;
        if (node.closest('.menu-avatar') === node) return;
        /* minstens een paar regels tekst: een menu, geen los label */
        const rows = node.querySelectorAll('a, button, li, [role="menuitem"], hmy-button').length;
        if (rows < 2 && (node.textContent || '').trim().length < 40) return;
        if (!(node.textContent || '').trim()) return;
        hits.add(node);
      });
    }

    /* 4. de directe kinderen van de body: daar hangen de meeste vensters */
    if (document.body) {
      [...document.body.children].forEach((node) => {
        if (hits.has(node) || isMine(node) || node.tagName === 'SCRIPT' || node.tagName === 'STYLE') return;
        if (!looksLikePanel(node, vw, vh)) return;
        /* een laag die zelf niets tekent (alleen kinderen) slaan we over */
        const style = getComputedStyle(node);
        if (style.backgroundColor === 'rgba(0, 0, 0, 0)' && style.backgroundImage === 'none' && node.children.length > 2) {
          return;
        }
        hits.add(node);
      });
    }

    hits.forEach((node) => {
      if (node.dataset.sceSolid !== '1') node.dataset.sceSolid = '1';
    });
    solidSeen = hits.size;
    return solidSeen;
  }

  const scheduleSolids = () => {
    if (solidFrame) return;
    solidFrame = requestAnimationFrame(markSolids);
  };

  let solidObserver = null;

  function watchSolids() {
    if (solidObserver) return;
    solidObserver = new MutationObserver((mutations) => {
      /* alleen als er iets bijkomt of zichtbaar wordt */
      const relevant = mutations.some((m) => m.type === 'childList' && m.addedNodes.length);
      if (relevant) scheduleSolids();
    });
    solidObserver.observe(document.body, { childList: true, subtree: true });

    /* een klik opent meestal een menu, en dan verandert er soms niets in de
       DOM (alleen een class of `hidden`) — dus kijken we na elke klik */
    document.addEventListener(
      'click',
      () => {
        window.setTimeout(scheduleSolids, 40);
        window.setTimeout(scheduleSolids, 220);
      },
      true
    );
    document.addEventListener(
      'keydown',
      (ev) => {
        if (ev.key === 'Escape' || ev.key === 'Enter' || ev.key === ' ') window.setTimeout(scheduleSolids, 60);
      },
      true
    );

    /* de achtergrond of de doorzichtigheid kan aan- of uitgaan */
    const mo = new MutationObserver(() => scheduleSolids());
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-sce-bg', 'data-sce-transparency'] });
    scheduleSolids();
  }

  /* ---------------------------------------------------------------- */
  /* start                                                            */
  /* ---------------------------------------------------------------- */

  let applied = false;

  async function apply() {
    // eerst de laatst bekende stand (geen flits), dan de echte
    const cached = recall();
    if (cached && !applied) paint(cached);
    const settings = await readSettings();
    paint(normalize(settings));
    applied = true;
    document.documentElement.dataset.sceWeergave = 'ready';
    return current;
  }

  // het paneel schrijft en roept dit event: meteen bijwerken
  document.addEventListener(EVENT, () => {
    apply();
  });

  if (storageKind === 'chrome') {
    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' || !changes[STORE_KEY]) return;
        const next = (changes[STORE_KEY].newValue || {}).settings || {};
        paint(normalize(next));
      });
    } catch (e) {
      /* geen bereik */
    }
  }

  // een tweede tabblad dat iets wijzigt, of hetzelfde tabblad via localStorage
  window.addEventListener('storage', (ev) => {
    if (ev.key !== STORE_KEY) return;
    try {
      const next = (JSON.parse(ev.newValue || '{}') || {}).settings || {};
      paint(normalize(next));
    } catch (e) {
      /* niets aan te doen */
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        apply();
        if (document.body) watchSolids();
      },
      { once: true }
    );
  } else {
    apply();
    if (document.body) watchSolids();
  }

  /* ---------------------------------------------------------------- */
  /* haakjes voor de tests                                            */
  /* ---------------------------------------------------------------- */

  window.__SCE_WEERGAVE__ = {
    version: VERSION,
    apply,
    ready: () => applied,
    settings: () => ({ ...current }),
    set: async (patch) => {
      const raw = (() => {
        try {
          return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {};
        } catch (e) {
          return {};
        }
      })();
      const state = raw && typeof raw === 'object' ? raw : {};
      state.settings = { ...(state.settings || {}), ...patch };
      if (storageKind === 'local') {
        try {
          localStorage.setItem(STORE_KEY, JSON.stringify(state));
        } catch (e) {
          /* quota */
        }
      }
      const next = await readSettings();
      paint(normalize(next));
      return { ...current };
    },
    normalize,
    /* de dichte panelen: om te testen en om te kunnen kijken wat er staat */
    solids: () => ({
      wanted: solidWanted(),
      marked: document.querySelectorAll('[data-sce-solid="1"]').length,
      last: solidSeen,
      scan: markSolids(),
    }),
  };
})();
