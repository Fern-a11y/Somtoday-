/* =====================================================================
   SOMtoday — Mod-instellingen (content script)

   Eén plek waar je alles van de extensie aan en uit zet: drie eigen
   tabbladen in SOMtoday's eigen instellingenvenster (sl-account-modal) —
   Rooster, Studiewijzer en Menu & weergave. Ze komen tussen SOMtoday's
   eigen tabbladen te staan en tonen hun inhoud rechts daarvan, precies
   waar SOMtoday de inhoud van Profiel en Weergave zet. In de studiewijzer
   zelf staat geen knop meer; je komt er via SOMtoday's menu →
   Instellingen, of via de knop Instellingen in de popup.

   De instellingen zelf staan in hetzelfde `settings`-blok in de opslag
   (`sceState`) als de rest: `pens`, `checkMode`, `swColors`, `swTests`,
   `swCounters`, `swDescriptions`, `swNotes`, `swStudy`, `roosterTaken`, `roosterStacks`,
   `roosterList`, `roosterListCheckbox`, `menuPositie`,
   `toonAvatar`, `toonTitel`, `roosterGroot`, `toonTijden`.
   Elk onderdeel van de extensie leest ze daar.

   Alles in SOMtoday's eigen tokens, dus ook donkere modus en de kleuren
   van je school. Zonder opgeslagen waarde staat alles aan.
   ===================================================================== */
(() => {
  'use strict';

  if (window.__SCE_SETTINGS__) return;
  window.__SCE_SETTINGS__ = true;

  const VERSION = '1.2.0';
  const STORE_KEY = 'sceState';
  const EVENT = 'sce:settings';

  /* ---------------------------------------------------------------- */
  /* links                                                            */
  /* ---------------------------------------------------------------- */

  /* Eén plek voor de adressen van Som++. Het welkomstbericht noemt de
     issuespagina niet meer — dat is een kaart om te lezen; Instellingen →
     Extra heeft er de knop voor ("Bug melden") en Instellingen → Info de
     link naar de repo. Staat er niets, dan zegt de knop eerlijk dat de link
     nog volgt in plaats van naar niets te wijzen. */
  const LINKS = {
    repo: 'https://github.com/benjaminvijge/Somplusplus',
    issues: 'https://github.com/benjaminvijge/Somplusplus/issues',
    /* de twee makers, met hun eigen GitHub (Info toont ze allebei als link) */
    benjamin: 'https://github.com/benjaminvijge',
    daniel: 'https://github.com/danielkleingunnewiek',
  };
  window.__SCE_LINKS__ = LINKS;

  const ICONS = {
    gear:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.14 12.94a7.6 7.6 0 0 0 .05-.94 7.6 7.6 0 0 0-.05-.94l2.03-1.58a.5.5 0 0 0 .12-.62l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.3 7.3 0 0 0-1.62-.94l-.36-2.54a.5.5 0 0 0-.5-.42h-3.84a.5.5 0 0 0-.5.42l-.36 2.54c-.58.24-1.12.56-1.62.94l-2.39-.96a.5.5 0 0 0-.6.22L2.66 8.86a.5.5 0 0 0 .12.62l2.03 1.58c-.04.31-.06.62-.06.94 0 .32.02.63.06.94l-2.03 1.58a.5.5 0 0 0-.12.62l1.92 3.32c.12.22.38.3.6.22l2.39-.96c.5.39 1.04.7 1.62.94l.36 2.54c.04.24.25.42.5.42h3.84c.25 0 .46-.18.5-.42l.36-2.54c.58-.24 1.12-.55 1.62-.94l2.39.96c.22.08.48 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.62zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/></svg>',
    close:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>',
  };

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
      try {
        chrome.storage.local.set({ [STORE_KEY]: next });
      } catch (e) {
        /* niets aan te doen */
      }
      return;
    }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(next));
    } catch (e) {
      /* quota */
    }
  }

  /* lees → pas één sleutel aan → schrijf terug → zeg het tegen de rest van
     de pagina (in demo-modus is er geen storage-event) */
  async function update(key, value) {
    const raw = await readRaw();
    const state = raw && typeof raw === 'object' ? raw : {};
    state.settings = { ...(state.settings || {}), [key]: value };
    writeRaw(state);
    document.dispatchEvent(new CustomEvent(EVENT, { detail: { key, value } }));
    return value;
  }

  async function readSettings() {
    const raw = await readRaw();
    return (raw && raw.settings) || {};
  }

  /* ---------------------------------------------------------------- */
  /* wat er aan en uit te zetten is                                    */
  /* ---------------------------------------------------------------- */

  /* De indeling van de instellingen. Elke groep is één tabblad; items met een
     `sub` zetten daar een tussenkop boven (zoals "Weekplanner:"), items met
     `dependsOn` verschijnen pas als een andere schakelaar aan staat, en een
     groep met een `sysKey` begint met "Gebruik systeemvoorkeur" — staat die
     aan, dan volgt de hele groep je systeem (licht/donker) en de standaard. */
  const GROUPS = [
    {
      id: 'weergave',
      title: 'Menu & Layout',
      tab: 'Menu & Layout',
      icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13h18v-2H3v2zm0-4h18V7H3v2zm0-4h18V3H3v2zm0 16h18v-2H3v2z"/></svg>',
      hint: 'Het menu, de titel, het thema en hoe groot het rooster is.',
      sysKey: 'sysMenu',
      sysLabel: 'Gebruik systeemvoorkeur',
      sysHint: 'Volgt je systeem: licht of donker zoals je computer het doet, en de standaardindeling.',
      items: [
        {
          key: 'layoutStand',
          type: 'choice',
          label: 'Layout',
          hint: 'Waar het menu staat: <b>Zwevend (Standaard)</b> is het pilletje onderin met alleen profiel foto + hamburgermenu, op hover klapt het menu uit. <b>Mini</b> is een nog kleiner pilletje dat op hover uitvouwt. <b>Origineel</b> is de balk boven, en de twee sidebar-opties zetten het menu als rail links of rechts.',
          options: [
            { value: 'zwevend', label: 'Zwevend (Standaard)' },
            { value: 'mini', label: 'Mini' },
            { value: 'origineel', label: 'Origineel' },
            { value: 'zij-links', label: 'Sidebar links' },
            { value: 'zij-rechts', label: 'Sidebar rechts' },
          ],
        },
        {
          key: 'miniPositie',
          type: 'choice',
          label: 'Mini positie',
          hint: 'Waar het kleine pilletje staat: onderaan (standaard) of bovenaan het scherm.',
          options: [
            { value: 'beneden', label: 'Onderaan' },
            { value: 'boven', label: 'Bovenaan' },
          ],
          dependsOn: 'layoutStand',
          dependsOnValue: 'mini',
        },
        {
          key: 'miniGloed',
          label: 'Gloed mini-menu',
          hint: 'Toon een zachte gloed in de primaire kleur van je thema wanneer het Mini-menu uitvouwt.',
          dependsOn: 'layoutStand',
          dependsOnValue: 'mini',
        },
        {
          key: 'toonAvatar',
          label: 'Avatar',
          hint: 'De avatar linksboven in de balk van SOMtoday.',
        },
        {
          key: 'menuHover',
          label: 'Menu-items verbergen',
          hint: 'Verbergt de menu-items tot je met je muis over het menu gaat. Alleen bij een sidebar links of rechts.',
        },
        {
          key: 'toonTitel',
          label: 'Paginatitel',
          hint: 'De titel bovenaan elke pagina, zoals "Rooster" of "Cijfers".',
        },
        {
          key: 'roosterGroot',
          label: 'Grotere dagen in rooster',
          hint: 'Hogere dagen en iets grotere letters, zodat je alles rustiger leest.',
        },
        {
          key: 'animaties',
          label: 'Animatie bij het openen',
          hint: 'Een korte pop-up (0,35 s) als je een tabblad voor het eerst opent. Uit = alles staat er meteen, zonder beweging.',
        },
        { sub: 'Legacy', hint: 'De oude onderdelen, voor als je ze terug wilt.' },
        { key: 'legacyStudiewijzer', label: 'Classic studiewijzer', hint: 'De studiewijzer precies zoals SOMtoday hem zelf tekent.', also: 'swUi', alsoOn: 'origineel', alsoOff: 'nieuw2' },
        { key: 'legacyVakgemiddelden', label: 'Vakgemiddelden', hint: 'De klassieke pagina met één groot gemiddelde.', also: 'cijfersUi', alsoOn: 'vakgemiddelde', alsoOff: 'vakcijfers' },
        { key: 'roosterTaken', label: 'Taakbalk in rooster', hint: 'Toont je weektaken en dagtaken boven de dag in het rooster.' },
      ],
    },
    {
      id: 'rooster',
      title: 'Rooster',
      tab: 'Rooster',
      icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 18h2v-2h-2v2zm1-16C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 13 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8m-1-13h2v6h-2v-6zm0 8h2v2h-2v-2z"/></svg>',
      hint: 'Wat je op de roosterpagina ziet: de lessen, de taken en de tijdkolom.',
      sysKey: 'sysRooster',
      sysLabel: 'Gebruik systeemvoorkeur',
      sysHint: 'Volgt je systeem en de standaardinstellingen van Som++.',
      items: [
        {
          key: 'resetRooster',
          type: 'button',
          label: 'Reset rooster wijzigingen',
          hint: 'Zet alle lessen terug zoals SOMtoday ze geeft: elke wijziging die je met de bewerkingsmodus maakte is dan weg.',
          act: 'reset-rooster',
          buttonLabel: 'Reset rooster wijzigingen',
        },
        {
          key: 'highlightNu',
          label: 'Highlight huidige lesuur',
          hint: 'Het huidige lesuur pulseert op de juiste dag, zodat je meteen ziet waar je bent.'
        },
        {
          key: 'pens',
          label: 'Bewerkingsmodus',
          hint: 'Een potloodje op elke les om vak, lokaal, docent of uur te wijzigen.',
        },
        {
          key: 'roosterStacks',
          label: 'Kleur op de taken-balk',
          hint: 'De balk boven elke dag krijgt de kleur van je dringendste taak.',
        },
        {
          key: 'roosterList',
          label: 'Kleur in de takenlijst',
          hint: 'Klap je een dag open, dan staan dezelfde kleuren ook bij die taken.',
        },
        {
          key: 'roosterListCheckbox',
          label: 'Checkboxen weg in die lijst',
          hint: 'Alleen op het rooster, alleen in statusmodus. De studiewijzer houdt ze.',
        },
        {
          key: 'roosterEindtijd',
          label: 'Eindtijd bij elke les',
          hint: 'Achter de begintijd komt de eindtijd te staan, bijvoorbeeld <b>11:20–12:10</b>.',
        },
        {
          key: 'roosterPlanning',
          label: 'Planning in rooster',
          hint: 'De taken die je in de studiewijzer inplant, verschijnen ook in het rooster.',
        },
        {
          key: 'roosterPauze',
          type: 'choice',
          label: 'Pauze / tussenduur',
          hint: 'Toon de lengte van pauzes en tussenuren. Stel hieronder eerst het aantal pauzes en de tijden in.',
          options: [
            { value: 'uit', label: 'Uit' },
            { value: 'duur', label: 'Alleen duur' },
            { value: 'begin-eindtijd', label: 'Begin- en eindtijd' },
          ],
        },
        {
          key: 'roosterPauzeTijden',
          type: 'pause-times',
          label: 'Pauzes instellen',
          hint: 'Kies hoeveel pauzes je rooster heeft en vul per pauze de begin- en eindtijd in.',
        },
        {
          key: 'roosterToetsen',
          label: 'Toets uren rood weergeven',
          hint: 'Markeert aangevinkte toetsuren rood. Zet dit uit om alleen de (toets)-badge te houden. Standaard aan.',
        },
        {
          key: 'tijdkolom',
          type: 'choice',
          label: 'Tijdkolom',
          hint: 'Hoe de kolom links eruitziet: met tijden (24 of 12 uur), met lesnummers, of helemaal uit.',
          options: [
            { value: '24u', label: 'Tijd (24u)' },
            { value: '12u', label: 'Tijd (12u)' },
            { value: 'lesuren', label: 'Lesuren' },
            { value: 'uit', label: 'Uit' },
          ],
        },
      ],
    },
    {
      id: 'studiewijzer',
      title: 'Studiewijzer',
      tab: 'Studiewijzer',
      icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 21l4.243-4.243a1 1 0 0 1 1.414 0L9 21l4.243-4.243a1 1 0 0 1 1.414 0L16 21l4.243-4.243a1 1 0 0 1 1.414 0L20 15l-4.243-4.243a1 1 0 0 1 0-1.414L20 8l-4.243-4.243a1 1 0 0 1 0-1.414L20 3l-1.414 1.414a1 1 0 0 1-1.414 0L14 6l-4.243-4.243a1 1 0 0 1 0-1.414L14 1l-1.414 1.414a1 1 0 0 1-1.414 0L10 4l-4.243-4.243a1 1 0 0 1 0-1.414L10 1l-1.414 1.414a1 1 0 0 1-1.414 0L6 4l-4.243-4.243A1 1 0 0 1 0 6l4.243 4.243a1 1 0 0 1 0 1.414L2 10z"/></svg>',
      hint: 'De taken, de weekplanner en hoe de nieuwe weergave eruitziet.',
      sysKey: 'sysStudiewijzer',
      sysLabel: 'Gebruik systeemvoorkeur',
      sysHint: 'Volgt je systeem en de standaardinstellingen van Som++.',
      items: [
        {
          key: 'swUi',
          type: 'choice',
          label: 'Weergave',
          hint: 'Origineel is gewoon SOMtoday zoals je het kent. Planner is de nieuwe weekplanner met kaartjes — stel onder Weektaak kolom in hoeveel kaartjes naast elkaar staan.',
          options: [
            { value: 'origineel', label: 'Origineel' },
            { value: 'nieuw2', label: 'Planner' },
          ],
        },
        {
          key: 'swVoortgang',
          type: 'choice',
          label: 'Taken voortgang',
          hint: 'De teller rechtsboven: als breuk (3/10), als percentage, of helemaal uit.',
          options: [
            { value: 'teller', label: 'Teller (3/10)' },
            { value: 'percentage', label: 'Percentage' },
            { value: 'uit', label: 'Uit' },
          ],
        },
        { sub: 'Te doen:' },
        {
          key: 'swKolommen',
          type: 'choice',
          label: 'Weektaak kolom',
          hint: 'In de Planner-weergave: hoeveel kaartjes naast elkaar (1, 2 of 3). Op Origineel en Nieuw is dit altijd één kolom.',
          options: [
            { value: '1', label: 'Enkele kolom' },
            { value: '2', label: 'Dubbele kolom' },
            { value: '3', label: 'Drie kolommen' },
          ],
        },
        {
          key: 'swIcons',
          label: 'Taak icoontjes',
          hint: 'Toont een huiswerk- of toetsicoontje links van de titel van de taak.',
        },
        {
          key: 'swStatus',
          label: 'Taak status',
          hint: 'Geeft je de keuze uit vier statussen (nog niet begonnen, mee bezig, bijna klaar, klaar). Uit = alleen "nog niet klaar" en "klaar".',
        },
        {
          key: 'swSubtasks',
          label: 'Subtaken',
          hint: 'Geeft je de optie om zelf subtaken toe te voegen binnen een taak.',
        },
        {
          key: 'swSubtasksDone',
          label: 'Alle subtaken af = taak af',
          hint: 'Alleen zichtbaar als Subtaken aan staat. Vink je alle subtaken af, dan is de hele taak af.',
          dependsOn: 'swSubtasks',
        },
        {
          key: 'swTaskAdder',
          label: 'Taak toevoegen',
          hint: 'Een knop onderin je takenlijst om zelf een weektaak toe te voegen.',
        },
        {
          key: 'swTests',
          label: 'Toetsen rood weergeven',
          hint: 'Alle toetsen in de te-doen-lijst krijgen een rode tint.',
        },
        {
          key: 'swCompact',
          label: 'Kleine weergave',
          hint: 'De taakkaart is kleiner en toont alleen het vak, zonder het huiswerk eronder.',
        },
        { sub: 'Weekplanner:' },
        {
          key: 'swPlanner',
          label: 'Weekplanner',
          hint: 'Laat de weekplanner zien als je de studiewijzer opent.',
        },
        {
          key: 'swColors',
          label: 'Statuskleuren',
          hint: 'De vier kleuren op elke taak, met bolletje en linkerstreep.',
        },
        {
          key: 'swCounters',
          label: 'Tellers (3/8)',
          hint: 'Een klein tellertje bij de week en bij elke dag.',
        },
        {
          key: 'swDescriptions',
          label: 'Beschrijvingen onder de taak',
          hint: 'De tekst van SOMtoday onder elke taak. Uit = kleinere rijen, handig bij veel huiswerk.',
        },
        {
          key: 'swNotes',
          label: 'Notitieveld',
          hint: 'Onderaan het paneel rechts, per taak bewaard.',
        },
        {
          key: 'swStudy',
          label: 'Studieplanning bij toetsen',
          hint: 'Studeren en Plan studie bij een toets of grote toets.',
        },
        {
          key: 'swPlanuren',
          type: 'choice',
          label: 'Planuren',
          hint: 'Hoe lang een planuur duurt: 60 minuten, een halfuur of 45 minuten.',
          options: [
            { value: '60', label: '60 minuten' },
            { value: '45', label: '45 minuten' },
            { value: '30', label: '30 minuten (half uur)' },
          ],
        },
      ],
    },
    {
      id: 'cijfers',
      title: 'Cijfers',
      tab: 'Cijfers',
      icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6h-8l-1-1H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-1 5H9.9l-5-5H4v13c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2h-2v2z"/></svg>',
      hint: 'De cijferspagina, de kleuren en hoe streng je school rekent.',
      sysKey: 'sysCijfers',
      sysLabel: 'Gebruik systeemvoorkeur',
      sysHint: 'Volgt je systeem en de standaardinstellingen van Som++.',
      items: [
        {
          key: 'cijferKleuren',
          label: 'Cijferkleuren',
          hint: 'Uit verbergt ook zelfgekozen kleuren. Kies een kleur op het tabblad Cijfers om ze automatisch weer aan te zetten.'
        },
        {
          key: 'cijferReveal',
          label: 'Cijfer reveal',
          hint: 'Nieuwe cijfers zijn wazig; klik erop en het cijfer telt langzaam op tot het punt dat je haalde.',
        },
        {
          key: 'cijfersUi',
          type: 'choice',
          label: 'Vakcijfers of Vakgemiddelde',
          hint: '<b>Vakcijfers</b> is de vernieuwde pagina: elk vak met zijn gemiddelde en al je cijfers eronder, plus ons eigen tabblad Overzicht. <b>Vakgemiddelde</b> is de klassieke pagina met één groot gemiddelde.',
          options: [
            { value: 'vakcijfers', label: 'Vakcijfers' },
            { value: 'vakgemiddelde', label: 'Vakgemiddelde' },
          ],
        },
        {
          key: 'cijferPublicatie',
          label: '"Wanneer zie ik nieuwe cijfers?"',
          hint: 'Het uitklapblok boven je laatste cijfers. Uit = het blok verdwijnt en je cijfers schuiven een stuk omhoog.',
        },
        {
          key: 'koersMeetellen',
          label: 'Status “op koers” laten meetellen',
          hint: 'Als dit uit staat, tellen de SOMtoday-status op koers/niet op koers en de bijbehorende schatting niet mee in gemiddelden, kleuren en rapportages. De status blijft zichtbaar.',
        },
      ],
    },
  ];

  const DEFAULTS = {
    sysMenu: false,
    sysRooster: false,
    sysStudiewijzer: false,
    sysCijfers: false,
    layoutStand: 'zwevend',
    menuWidth: 110,
    miniPositie: 'beneden',
    miniGloed: true,
    menuHover: false,
    toonMenu: true,
    toonAvatar: true,
    toonTitel: true,
    roosterGroot: false,
    animaties: true,
    legacyStudiewijzer: true,
    legacyVakgemiddelden: false,
    resetRooster: false,
    highlightNu: false,
    pens: true,
    roosterTaken: false,
    roosterStacks: true,
    roosterList: true,
    roosterListCheckbox: true,
    roosterEindtijd: false,
    roosterPlanning: true,
    roosterPauze: 'uit',
    roosterPauzeTijden: [],
    roosterToetsen: true,
    tijdkolom: '24u',
    cijferPublicatie: false,
    cijferKleuren: true,
    cijferReveal: false,
    swColors: true,
    swTests: true,
    swCounters: true,
    swDescriptions: true,
    swSubtasks: true,
    swSubtasksDone: false,
    swNotes: true,
    swStudy: true,
    swVoortgang: 'teller',
    swKolommen: '1',
    swIcons: true,
    swStatus: false,
    swTaskAdder: true,
    swCompact: false,
    swPlanner: true,
    swPlanuren: '60',
    swUi: 'nieuw2',
    cijfersUi: 'vakcijfers',
    koersMeetellen: true,
  };

  /* Alles terugzetten hoort óók de opgeslagen compatibiliteits- en systeemkeys
     terug te zetten, niet alleen de zichtbare rij-items. */
  const ALL_KEYS = [...new Set([...Object.keys(DEFAULTS), ...GROUPS.flatMap((g) => g.items.map((i) => i.key))])];
  const ITEMS = new Map(GROUPS.flatMap((g) => g.items.map((i) => [i.key, i])));
  const isOn = (settings, key) => (typeof settings[key] === 'boolean' ? settings[key] : DEFAULTS[key] !== false);
  /* keuzes en schuifjes: de opgeslagen waarde, anders de standaard */
  const valueOf = (settings, key) => {
    const fallback = DEFAULTS[key];
    const value = settings[key];
    if (value === undefined || value === null || value === '') return fallback;
    return value;
  };
  /* wat er in de opslag moet staan (voor "Alles terugzetten") */
  const defaultFor = (key) => DEFAULTS[key];

  /* ---------------------------------------------------------------- */
  /* het paneel                                                        */
  /* ---------------------------------------------------------------- */

  let panel = null;
  let lastFocus = null;

  function buildPanel() {
    const wrap = document.createElement('div');
    wrap.className = 'sce-set-modal';
    wrap.setAttribute('data-sce-set', '1');
    wrap.innerHTML = `
      <div class="sce-set-backdrop" data-act="backdrop"></div>
      <div class="sce-set-card" role="dialog" aria-modal="true" aria-label="Mod-instellingen">
        <div class="sce-set-head">
          <span class="sce-set-logo" aria-hidden="true">${ICONS.gear}</span>
          <div class="sce-set-titles">
            <h2 class="sce-set-title">Instellingen</h2>
            <p class="sce-set-sub">Som++ · alles verdeeld over tabbladen.</p>
          </div>
          <button type="button" class="sce-set-close" data-act="close" aria-label="Sluiten">${ICONS.close}</button>
        </div>
        <div class="sce-set-tabs" data-role="tabs" role="tablist" aria-label="Onderdelen"></div>
        <div class="sce-set-body" data-role="body"></div>
        <div class="sce-set-foot">
          <span class="sce-set-saved" data-role="saved" aria-live="polite"></span>
          <button type="button" class="sce-btn sce-btn--danger" data-act="reset">Alles terugzetten</button>
          <button type="button" class="sce-btn sce-btn--primary" data-act="done">Klaar</button>
        </div>
      </div>`;

    wrap.addEventListener('click', (ev) => {
      if (ev.target === wrap || (ev.target.dataset && ev.target.dataset.act === 'backdrop')) closePanel();
    });
    wrap.querySelector('[data-act="close"]').addEventListener('click', closePanel);
    wrap.querySelector('[data-act="done"]').addEventListener('click', closePanel);
    wrap.querySelector('[data-act="reset"]').addEventListener('click', async () => {
      for (const key of ALL_KEYS) await update(key, defaultFor(key));
      await refresh();
      say('Alles staat weer aan');
    });
    // Escape werkt vanaf elke plek in het paneel (en vanaf de pagina zelf)
    const onKey = (ev) => {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      ev.stopPropagation();
      document.removeEventListener('keydown', onKey, true);
      closePanel();
    };
    wrap.addEventListener('keydown', onKey, true);
    document.addEventListener('keydown', onKey, true);
    wrap._sceOnKey = onKey;
    return wrap;
  }

  let savedTimer = 0;
  function say(text) {
    if (!panel) return;
    const el = panel.querySelector('[data-role="saved"]');
    if (!el) return;
    el.textContent = text;
    clearTimeout(savedTimer);
    savedTimer = window.setTimeout(() => {
      el.textContent = '';
    }, 2200);
  }

  /* een rij met knoppen, zoals SOMtoday's eigen segmented buttons */
  function buildChoice(item, settings, again) {
    /* een "legacy"-rij toont en schrijft de instelling waar hij bij hoort */
    const key = item.also || item.key;
    const value = valueOf(settings, key);
    const row = document.createElement('div');
    row.className = 'sce-set-row sce-set-row--stack';
    row.dataset.key = item.key;
    row.dataset.type = 'choice';
    const options = (item.options || [])
      .map(
        (o) =>
          `<button type="button" class="sce-set-opt${o.value === value ? ' is-on' : ''}" data-value="${o.value}" aria-pressed="${
            o.value === value
          }">${o.label}</button>`
      )
      .join('');
    row.innerHTML = `
      <span class="sce-set-text">
        <span class="sce-set-label">${item.label}</span>
        <span class="sce-set-hint">${item.hint}</span>
      </span>
      <span class="sce-set-opts" role="group" aria-label="${item.label}" data-key="${item.key}">${options}</span>`;
    row.querySelectorAll('.sce-set-opt').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const next = btn.dataset.value;
        if (!next) return;
        await update(key, next);
        row.querySelectorAll('.sce-set-opt').forEach((b) => {
          const on = b === btn;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-pressed', String(on));
        });
        const label = (item.options || []).find((o) => o.value === next);
        say(`${item.label}: ${label ? label.label : next}`);
        const hasDependent = GROUPS.some((group) => group.items.some((candidate) => candidate.dependsOn === item.key));
        if (hasDependent && again) await again();
      });
    });
    return row;
  }

  /* Pauzes zijn lokaal ingesteld: het aantal bepaalt hoeveel begin/eindtijdparen
     er zichtbaar zijn. De volledige lijst wordt als één setting opgeslagen. */
  function buildPauseTimes(item, settings, again) {
    const saved = Array.isArray(valueOf(settings, item.key)) ? valueOf(settings, item.key) : [];
    const pauses = saved.slice(0, 6).map((pause) => ({
      start: /^\d{2}:\d{2}$/.test(pause && pause.start || '') ? pause.start : '',
      end: /^\d{2}:\d{2}$/.test(pause && pause.end || '') ? pause.end : '',
    }));
    const row = document.createElement('div');
    row.className = 'sce-set-row sce-set-row--stack sce-set-pause-times';
    row.dataset.key = item.key;
    row.dataset.type = 'pause-times';
    const count = document.createElement('input');
    count.type = 'number';
    count.min = '0';
    count.max = '6';
    count.step = '1';
    count.value = String(pauses.length);
    count.className = 'sce-set-pause-count';
    count.dataset.key = item.key;
    count.setAttribute('aria-label', 'Aantal pauzes');
    const list = document.createElement('div');
    list.className = 'sce-set-pause-list';
    const renderList = () => {
      list.innerHTML = '';
      pauses.forEach((pause, index) => {
        const line = document.createElement('div');
        line.className = 'sce-set-pause-line';
        const title = document.createElement('span');
        title.className = 'sce-set-pause-name';
        title.textContent = `Pauze ${index + 1}`;
        line.appendChild(title);
        [['start', 'Van'], ['end', 'Tot']].forEach(([key, label]) => {
          const field = document.createElement('label');
          field.className = 'sce-set-pause-field';
          const caption = document.createElement('span');
          caption.textContent = label;
          const input = document.createElement('input');
          input.type = 'time';
          input.value = pause[key];
          input.setAttribute('aria-label', `Pauze ${index + 1} ${label.toLowerCase()}`);
          input.addEventListener('change', async () => {
            pause[key] = input.value;
            await update(item.key, pauses);
            say('Pauzetijden opgeslagen');
          });
          field.append(caption, input);
          line.appendChild(field);
        });
        list.appendChild(line);
      });
    };
    const text = document.createElement('span');
    text.className = 'sce-set-text';
    const label = document.createElement('span');
    label.className = 'sce-set-label';
    label.textContent = item.label;
    const hint = document.createElement('span');
    hint.className = 'sce-set-hint';
    hint.textContent = item.hint;
    text.append(label, hint);
    const countWrap = document.createElement('label');
    countWrap.className = 'sce-set-pause-count-wrap';
    const countCaption = document.createElement('span');
    countCaption.textContent = 'Aantal pauzes';
    countWrap.append(countCaption, count);
    row.append(text, countWrap, list);
    renderList();
    count.addEventListener('change', async () => {
      const nextCount = Math.max(0, Math.min(6, Number.parseInt(count.value, 10) || 0));
      count.value = String(nextCount);
      pauses.splice(nextCount);
      while (pauses.length < nextCount) pauses.push({ start: '', end: '' });
      await update(item.key, pauses);
      if (again) await again();
      say(`Aantal pauzes: ${nextCount}`);
    });
    return row;
  }

  /* een schuifje met de waarde ernaast */
  function buildRange(item, settings) {
    const value = Number(valueOf(settings, item.key));
    const row = document.createElement('div');
    row.className = 'sce-set-row sce-set-row--stack';
    row.dataset.key = item.key;
    row.dataset.type = 'range';
    row.innerHTML = `
      <span class="sce-set-text">
        <span class="sce-set-label">${item.label}</span>
        <span class="sce-set-hint">${item.hint}</span>
      </span>
      <span class="sce-set-slider">
        <input type="range" class="sce-set-range" data-key="${item.key}" min="${item.min}" max="${item.max}" step="${
          item.step
        }" value="${value}" aria-label="${item.label}">
        <output class="sce-set-out">${value}${item.unit || ''}</output>
      </span>`;
    const input = row.querySelector('input');
    const out = row.querySelector('output');
    let timer = 0;
    input.addEventListener('input', () => {
      out.textContent = `${input.value}${item.unit || ''}`;
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        update(item.key, Number(input.value));
      }, 60);
    });
    return row;
  }

  /* één groep tekenen in een willekeurige container: het eigen paneel
     gebruikt ze allemaal, SOMtoday's venster één per tabblad */
  function renderGroups(container, groups, settings) {
    container.innerHTML = '';
    groups.forEach((group) => {
      const section = document.createElement('section');
      section.className = 'sce-set-group';
      section.dataset.group = group.id;
      const icoon = group.icon ? `<span class="sce-set-group-icon">${group.icon}</span>` : '';
      section.innerHTML = `<h3 class="sce-set-group-title">${icoon} ${group.title}</h3><p class="sce-set-group-hint">${group.hint}</p>`;

      const sysOn = group.sysKey ? isOn(settings, group.sysKey) : false;
      let sysRow = null;
      if (group.sysKey) {
        sysRow = buildToggleRow(
          { key: group.sysKey, label: group.sysLabel || 'Gebruik systeemvoorkeur', hint: group.sysHint || '' },
          settings,
          async () => renderGroups(container, groups, await readSettings())
        );
        sysRow.dataset.sys = '1';
        section.appendChild(sysRow);
      }

      /* de rest van de groep: bij "gebruik systeemvoorkeur" is het lezen en
         niet het wijzigen — de waarden komen dan van je systeem */
      const body = document.createElement('div');
      body.className = 'sce-set-rows';
      section.appendChild(body);

      group.items.forEach((item) => {
        if (item.sub) {
          const head = document.createElement('div');
          head.className = 'sce-set-sub';
          head.innerHTML = `<h4>${item.sub}</h4>${item.hint ? `<p>${item.hint}</p>` : ''}`;
          body.appendChild(head);
          return;
        }
        if (item.dependsOnValue !== undefined) {
          const value = settings[item.dependsOn] ?? DEFAULTS[item.dependsOn];
          if (value !== item.dependsOnValue) return;
        } else if (item.dependsOn && !isOn(settings, item.dependsOn)) {
          return;
        }
        const type = item.type || 'toggle';
        if (type === 'choice') {
          body.appendChild(buildChoice(item, settings, async () => renderGroups(container, groups, await readSettings())));
          return;
        }
        if (type === 'range') {
          body.appendChild(buildRange(item, settings));
          return;
        }
        if (type === 'pause-times') {
          body.appendChild(buildPauseTimes(item, settings, async () => renderGroups(container, groups, await readSettings())));
          return;
        }
        if (type === 'button') {
          body.appendChild(buildActionRow(item, settings));
          return;
        }
        body.appendChild(buildToggleRow(item, settings, async () => renderGroups(container, groups, await readSettings())));
      });

      if (sysOn) {
        section.classList.add('is-sys');
        body.querySelectorAll('input, button, select').forEach((node) => {
          node.disabled = true;
        });
      }
      container.appendChild(section);
    });
  }

  /* een schakelaar als rij. `again` tekent de groep opnieuw: sommige
     schakelaars laten of verbergen een andere rij (Alle subtaken af). */
  function buildToggleRow(item, settings, again) {
    const source = item.also || item.key;
    const value = item.alsoOn && valueOf(settings, source) !== undefined ? valueOf(settings, source) : settings[source];
    const on = item.alsoOn
      ? value === item.alsoOn
      : typeof value === 'boolean'
        ? value
        : DEFAULTS[source] !== false;
    const row = document.createElement('label');
    row.className = 'sce-set-row';
    row.dataset.key = item.key;
    row.innerHTML = `
      <span class="sce-set-text">
        <span class="sce-set-label">${item.label}</span>
        ${item.hint ? `<span class="sce-set-hint">${item.hint}</span>` : ''}
      </span>
      <span class="sce-set-switch" aria-hidden="true"><span class="sce-set-knob"></span></span>
      <input type="checkbox" class="sce-set-input" ${on ? 'checked' : ''} data-key="${item.key}" aria-label="${item.label}">`;
    const input = row.querySelector('input');
    input.addEventListener('change', async () => {
      let next = input.checked;
      if (item.also && item.alsoOn) next = input.checked ? item.alsoOn : item.alsoOff;
      else if (item.also) next = input.checked;
      await update(source, next);
      row.classList.toggle('is-on', input.checked);
      say(input.checked ? `${item.label}: aan` : `${item.label}: uit`);
      if (again && (item.dependsOn || item.also)) again();
    });
    row.classList.toggle('is-on', on);
    return row;
  }

  /* een knop in de lijst, zoals "Reset rooster wijzigingen" */
  function buildActionRow(item, settings) {
    const row = document.createElement('div');
    row.className = 'sce-set-row sce-set-row--action';
    row.dataset.key = item.key;
    row.dataset.act = item.act || item.key;
    row.innerHTML = `
      <span class="sce-set-text">
        <span class="sce-set-label">${item.label}</span>
        ${item.hint ? `<span class="sce-set-hint">${item.hint}</span>` : ''}
      </span>`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sce-btn sce-btn--danger sce-btn--small';
    btn.textContent = item.buttonLabel || item.label;
    btn.addEventListener('click', async () => {
      if (item.act === 'reset-rooster') {
        const raw = await readRaw();
        const state = raw && typeof raw === 'object' ? raw : {};
        const pages = state.pages && typeof state.pages === 'object' ? state.pages : {};
        let weg = 0;
        Object.keys(pages).forEach((key) => {
          if (!/\/rooster/.test(key)) return;
          const page = pages[key] || {};
          weg += Object.keys(page.overrides || {}).length + (Array.isArray(page.added) ? page.added.length : 0);
          delete pages[key];
        });
        state.pages = pages;
        writeRaw(state);
        document.dispatchEvent(new CustomEvent(EVENT, { detail: { key: 'pages', value: pages } }));
        say(weg ? `Rooster teruggezet: ${weg} wijziging${weg === 1 ? '' : 'en'} weg` : 'Er waren geen roosterwijzigingen');
        return;
      }
      say('Deze knop doet hier nog niets');
    });
    row.appendChild(btn);
    return row;
  }

  let panelTab = 'rooster';

  /* één tabblad tekenen: een gewone groep, een aangemeld tabblad, of allebei */
  /* Een tabblad opent met een korte pop-up (0,35 s). Instellingen → Menu &
     weergave → "Animatie bij het openen" zet hem uit; dan staat alles er
     meteen. De klasse gaat er na de animatie weer af, zodat de lijst niet bij
     elke klik opnieuw "springt". */
  function popIn(node, settings) {
    if (!node) return;
    if ((settings || {}).animaties === false) return;
    node.classList.remove('sce-anim-pop');
    /* opnieuw starten kan alleen als de browser het echt als een nieuwe
       animatie ziet: één frame zonder de klasse is genoeg */
    void node.offsetWidth;
    node.classList.add('sce-anim-pop');
    window.setTimeout(() => node.classList.remove('sce-anim-pop'), 420);
  }

  function renderTab(container, tabId, settings) {
    container.innerHTML = '';
    const group = GROUPS.find((g) => g.id === tabId);
    if (group) renderGroups(container, [group], settings);
    const extension = EXTENSIONS.find((e) => e.id === tabId);
    if (extension) {
      const section = document.createElement('section');
      section.className = 'sce-set-group sce-set-group--ext';
      section.dataset.group = extension.id;
      section.dataset.tab = extension.id;
      container.appendChild(section);
      try {
        extension.render(section, {
          settings,
          read: readSettings,
          update,
          say,
          defaults: DEFAULTS,
          groups: GROUPS,
          renderGroups,
          rerender: () => renderTab(container, tabId, settings),
        });
      } catch (err) {
        const note = document.createElement('p');
        note.className = 'sce-set-error';
        note.textContent = 'Dit onderdeel kon niet geladen worden.';
        section.appendChild(note);
        if (window.console) console.warn('[sce] instellingen:', err);
      }
    }
    if (!group && !extension) {
      container.innerHTML = '<p class="sce-set-empty">Dit tabblad is er nog niet.</p>';
    }
  }

  async function refresh() {
    if (!panel) return;
    const settings = await readSettings();
    const bar = panel.querySelector('[data-role="tabs"]');
    const body = panel.querySelector('[data-role="body"]');
    if (!bar || !body) return;
    bar.innerHTML = '';
    TAB_DEFS().forEach((def) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'sce-set-tab' + (def.group === panelTab ? ' is-on' : '');
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-selected', def.group === panelTab ? 'true' : 'false');
      button.dataset.tab = def.group;
      button.textContent = def.label;
      button.addEventListener('click', () => {
        panelTab = def.group;
        refresh();
      });
      bar.appendChild(button);
    });
    body.scrollTop = 0;
    renderTab(body, panelTab, settings);
    popIn(body, settings);
  }

  function openPanel(tabId) {
    if (tabId) panelTab = canonical(tabId);
    if (panel) {
      refresh();
      return;
    }
    // het paneel van SOMtoday kan open staan: sluit dat niet, maar leg ons
    // paneel er bovenop
    lastFocus = document.activeElement;
    panel = buildPanel();
    document.body.appendChild(panel);
    refresh().then(() => {
      const first = panel.querySelector('.sce-set-input');
      if (first) first.focus({ preventScroll: true });
    });
    document.documentElement.dataset.sceSetOpen = '1';
    document.documentElement.dataset.scePanelTab = panelTab;
  }

  function closePanel() {
    if (!panel) return;
    if (panel._sceOnKey) document.removeEventListener('keydown', panel._sceOnKey, true);
    panel.remove();
    panel = null;
    delete document.documentElement.dataset.sceSetOpen;
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  const togglePanel = () => (panel ? closePanel() : openPanel());

  /* ---------------------------------------------------------------- */
  /* de weg naar SOMtoday's eigen instellingenvenster                  */
  /* ---------------------------------------------------------------- */

  /* Onze instellingen horen *in* dat venster, tussen Profiel en Weergave —
     niet in een eigen popup. We proberen het venster zelf open te krijgen:
     eerst via het menu achter de hamburger (daar staat "Instellingen"),
     daarna via de avatar. Lukt dat niet (of heeft SOMtoday geen venster),
     dan valt de extensie terug op het eigen paneel, zodat je nooit zonder
     instellingen zit. */
  const waitFor = (fn, timeout = 700) =>
    new Promise((resolve) => {
      const start = Date.now();
      const tick = () => {
        const found = fn();
        if (found) {
          resolve(found);
          return;
        }
        if (Date.now() - start > timeout) {
          resolve(null);
          return;
        }
        window.setTimeout(tick, 60);
      };
      tick();
    });

  /* SOMtoday kan een oud venster in de DOM laten staan (verborgen) als je
     van pagina wisselt. Alleen een venster dat je écht ziet telt, anders
     denken we dat de instellingen open zijn terwijl er niets te zien is. */
  const isShown = (el) => {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };

  const allModals = () => [...document.querySelectorAll('sl-account-modal')];
  const anyModal = () => allModals().find(isShown) || allModals()[0] || null;
  const modalNow = () => allModals().find(isShown) || null;

  const settingsEntry = () =>
    [...document.querySelectorAll('a, button, li, [role="menuitem"], [role="button"], span')].find((el) => {
      const text = (el.textContent || '').trim();
      return /^(instellingen|settings)$/i.test(text) && el.offsetParent !== null;
    });

  async function openNativeSettings() {
    if (modalNow()) return true;

    const hamburger = document.querySelector('sl-header .hamburger, sl-header [aria-label*="Menu"]');
    if (hamburger) {
      hamburger.click();
      const entry = await waitFor(settingsEntry, 600);
      if (entry) {
        entry.click();
        if (await waitFor(modalNow, 900)) return true;
      } else {
        // niets gevonden: het menu weer dichtklappen
        hamburger.click();
      }
    }

    const avatar = document.querySelector('sl-header .avatar, sl-header .menu-avatar [role="button"], .menu-avatar .avatar');
    if (avatar) {
      avatar.click();
      if (await waitFor(modalNow, 700)) return true;
    }
    return false;
  }

  let opening = false;

  /* de popupknop, de tabbladen en de testhaakjes komen hier binnen */
  async function openSettings(group) {
    if (opening) return false;
    opening = true;
    try {
      if (group) activeGroup = group;
      // onthoud wat er gevraagd is: het native venster kan tijdens het openen
      // weer sluiten (dan wist closeInline() activeGroup) en dan moet het eigen
      // paneel evengoed op dít tabblad beginnen
      const wanted = canonical(group || activeGroup || 'rooster');
      if (modalNow()) {
        const ok = await showGroup(wanted);
        if (ok) return true;
      } else if (await openNativeSettings()) {
        const ok = await waitFor(() => showGroup(wanted), 900);
        if (ok) return true;
      }
      // geen venster van SOMtoday: het eigen paneel, op het juiste tabblad
      openPanel(wanted);
      return false;
    } finally {
      opening = false;
    }
  }

  /* ---------------------------------------------------------------- */
  /* een tabblad in SOMtoday's eigen instellingenvenster               */
  /* ---------------------------------------------------------------- */

  /* Het venster is `sl-account-modal` met daarin `sl-account-modal-tab`
     elementen. We klonen het laatste tabblad — zo houdt het onze vorm, ons
     icoon en onze hover — en hangen er onze eigen titel op. Bestaat het
     venster (nog) niet, dan doen we niets tot het er is. */
  /* Onze eigen tabbladen, elk met één groep. Ze staan in hetzelfde rijtje als
     Profiel en Weergave en tonen hun instellingen *in* het venster — geen
     los popup-paneel, precies zoals SOMtoday's eigen instellingen werken. */
  const TAB_PREFIX = 'sce-settings-tab-';
  const TAB_ICON = {
    weergave: ['#4263eb', 'M3 4h8v7H3zM13 4h8v4h-8zM13 10h8v10h-8zM3 13h8v7H3z'],
    rooster: ['#16834a', 'M5 3v3m14-3v3M4 7h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1zm3 6h3m2 0h3m-8 4h3m2 0h3'],
    studiewijzer: ['#0f766e', 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21zm0 0V21m4-14h8m-8 4h8'],
    cijfers: ['#7c3aed', 'M4 20V11h4v9zm6 0V5h4v15zm6 0V8h4v12z'],
    sommy: ['#d97706', 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zm6 12 .9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z'],
    uiterlijk: ['#db2777', 'M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.4-3.4 1.8 1.8 0 0 1 1.3-3.1H18a3 3 0 0 0 3-3c0-4.7-4-8.5-9-8.5zM7.5 10h.1m3-3h.1m4 0h.1m3 3h.1'],
    privacy: ['#0891b2', 'M12 3 20 6v5c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6zm-3 9 2 2 4-4'],
    extra: ['#ea580c', 'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z'],
    exporteren: ['#2563eb', 'M12 3v12m-5-5 5 5 5-5M5 19v2h14v-2'],
    info: ['#64748b', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 8v5m0-9h.01'],
    addons: ['#16a34a', 'M4 4h6v6H4zm10 0h6v6h-6zm-10 10h6v6H4zm10 0h6v6h-6zM7 2v2m10-2v2M7 10v4m10-4v4'],
  };
  const tabIconMarkup = (group) => {
    const [color, path] = TAB_ICON[group] || ['#596579', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'];
    return { color, svg: `<svg class="sce-settings-tab-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>` };
  };

  /* Extra tabbladen komen van andere modules: settings-panels.js meldt
     "Achtergrond", "Thema", "Extra", "Exporteren" en "Info" aan, en die
     tekenen hun eigen inhoud. Zo blijft élke instelling op één plek staan
     (in SOMtoday's venster) zonder dat dit bestand alles hoeft te kennen. */
  const EXTENSIONS = [];

  function register(def) {
    if (!def || !def.id || typeof def.render !== 'function') return false;
    const index = EXTENSIONS.findIndex((x) => x.id === def.id);
    if (index >= 0) EXTENSIONS[index] = def;
    else EXTENSIONS.push(def);
    if (document.readyState !== 'loading') {
      mountAccountTabs();
      refresh();
    }
    return true;
  }

  /* Een module kan vragen om ná een bepaald tabblad te staan (`after`), zoals
     Sommy: die hoort naast Cijfers, niet achteraan. */
  const TAB_DEFS = () => {
    const lijst = [
      ...GROUPS.map((g) => ({ group: g.id, label: g.tab || g.title })),
      // verborgen groepen (zoals de oude namen van Uiterlijk) horen niet in de balk
      ...EXTENSIONS.filter((e) => !e.hidden).map((e) => ({ group: e.id, label: e.label, extension: e })),
    ];
    EXTENSIONS.filter((e) => !e.hidden && e.after).forEach((e) => {
      const van = lijst.findIndex((def) => def.group === e.id);
      if (van < 0) return;
      const [item] = lijst.splice(van, 1);
      const doel = lijst.findIndex((def) => def.group === e.after);
      lijst.splice(doel < 0 ? lijst.length : doel + 1, 0, item);
    });
    return lijst;
  };

  /* Een oud tabblad-id verwijst naar het tabblad waar het nu bij hoort:
     "achtergrond" en "thema" zijn samen "uiterlijk" geworden. */
  const ALIAS = { achtergrond: 'uiterlijk', thema: 'uiterlijk' };
  const canonical = (id) => {
    const target = ALIAS[id] || id;
    return TAB_DEFS().some((def) => def.group === target) ? target : id;
  };
  const tabDef = (id) => TAB_DEFS().find((def) => def.group === id) || null;
  const tabIdFor = (group) => `${TAB_PREFIX}${group}`;
  const isOurTab = (el) => !!el && !!el.id && el.id.startsWith(TAB_PREFIX);

  let inlineHost = null;
  let activeGroup = null;

  const nativeTabs = (modal) => [...modal.querySelectorAll('sl-account-modal-tab')].filter((t) => !isOurTab(t));

  /* ---------------------------------------------------------------- */
  /* SOMtoday's eigen venster: wat er weg mag, en de spoiler           */
  /* ---------------------------------------------------------------- */

  /* Het tabblad "Toestemmingen" is voor je ouders: in deze build staat het
     er niet meer. De gegevens van leerling en ouders horen bij *Mijn
     gegevens*, en daar staat alles wat privé is standaard achter een waas —
     behalve je naam. */
  const PERM_RE = /toestemming|permission/i;
  const DATA_RE = /^(mijn gegevens|persoonlijke gegevens|profiel|profile)$/i;
  const NAME_RE = /^(naam|name|volledige naam|je naam)\b/i;

  const labelOf = (tab) => {
    if (!tab) return '';
    const span = tab.querySelector('span');
    return ((span && span.textContent) || tab.textContent || '').replace(/\s+/g, ' ').trim();
  };
  const isActiveTab = (tab) =>
    !!tab && (tab.classList.contains('active') || tab.getAttribute('aria-selected') === 'true');

  /* Welk tabblad van SOMtoday staat er open? SOMtoday zet zelf `active` op
     zijn tabblad, maar onze eigen markering haalt die er weer af. Daarom
     onthouden we zelf welk native tabblad je hebt aangeraakt. */
  let nativeLabel = '';

  /* Deze build verbergt zowel Toestemmingen als de volledige native pagina
     Mijn gegevens. SOMtoday kan de tabs na een render terugzetten, dus we
     ruimen ze telkens opnieuw op en kiezen zo nodig een veilige resterende tab. */
  function pruneTabs(modal) {
    if (!modal) return 0;
    let removed = 0;
    let activeRemoved = false;
    nativeTabs(modal).forEach((tab) => {
      const label = labelOf(tab);
      if (!PERM_RE.test(label) && !DATA_RE.test(label)) return;
      activeRemoved = activeRemoved || isActiveTab(tab);
      tab.remove();
      removed += 1;
    });
    if (removed) {
      document.documentElement.dataset.sceNoPermissions = String(removed);
      document.documentElement.dataset.sceNoMyData = String(removed);
    }
    const remaining = nativeTabs(modal);
    if (remaining.length && (activeRemoved || !remaining.some(isActiveTab))) {
      nativeLabel = '';
      const next = remaining.find(isActiveTab) || remaining[0];
      if (next && !isActiveTab(next)) {
        next.click();
        /* Bij SOMtoday's eigen component wordt dit direct gezet; eenvoudige
           fixtures en varianten zonder tabhandler krijgen dezelfde veilige
           geselecteerde staat. */
        if (!isActiveTab(next)) {
          remaining.forEach((tab) => {
            tab.classList.remove('active');
            tab.setAttribute('aria-selected', 'false');
          });
          next.classList.add('active');
          next.setAttribute('aria-selected', 'true');
        }
      }
    }
    if (!remaining.length) {
      [...modal.querySelectorAll('h1, h2, h3')].forEach((heading) => {
        if (!DATA_RE.test((heading.textContent || '').trim())) return;
        const content = heading.closest('.content, [role="tabpanel"], main');
        if (content && content !== modal) content.remove();
      });
      nativeLabel = '';
    }
    return removed;
  }

  /* de inhoud van het gekozen SOMtoday-tabblad (het blok naast de kolom).
     We meten hem en bewaren de uitkomst: dit wordt elke seconde gevraagd en
     de hele pagina doorzoeken is te duur om te blijven herhalen. */
  const measureCache = new WeakMap();

  function nativeContent(modal) {
    const tabs = nativeTabs(modal);
    if (!tabs.length) return null;
    const win = `${window.innerWidth}x${window.innerHeight}`;
    const eerder = measureCache.get(modal);
    if (
      eerder &&
      eerder.win === win &&
      eerder.tabs.length === tabs.length &&
      eerder.tabs.every((tab, i) => tab === tabs[i]) &&
      eerder.column &&
      eerder.column.isConnected &&
      (!eerder.content || eerder.content.isConnected) &&
      (!!eerder.content || Date.now() - eerder.at < 900)
    ) {
      return eerder.content;
    }
    const column = tabColumn(modal, tabs);
    const content = column ? contentArea(modal, column) : null;
    measureCache.set(modal, { win, tabs: tabs.slice(), column, content, at: Date.now() });
    return content;
  }

  /* alle losse tekststukjes in de gegevens: label en waarde per rij */
  const LEAF_SKIP = /^(H1|H2|H3|H4|H5|H6|SVG|PATH|SCRIPT|STYLE|SL-ACCOUNT-MODAL-TAB)$/;

  function privRows(content) {
    const rows = new Map();
    if (!content) return rows;
    content.querySelectorAll('*').forEach((el) => {
      if (inlineHost && (el === inlineHost || inlineHost.contains(el))) return;
      if (el.children.length) return;
      if (LEAF_SKIP.test(el.tagName)) return;
      if (el.closest && el.closest('h1, h2, h3, h4, h5, h6')) return;
      if (!((el.textContent || '').replace(/\s+/g, ' ').trim())) return;
      const row = el.parentElement;
      if (!row || row === content) return;
      if (!rows.has(row)) rows.set(row, []);
      rows.get(row).push(el);
    });
    /* alleen de diepste rij telt: zit de ene in de andere, dan de binnenste */
    const keys = [...rows.keys()];
    const deepest = keys.filter((row) => !keys.some((other) => other !== row && row.contains(other)));
    const out = new Map();
    deepest.forEach((row) => out.set(row, rows.get(row)));
    return out;
  }

  /* ---------------------------------------------------------------- */
  /* adres en telefoonnummer: die moeten zéker achter de waas           */
  /* ---------------------------------------------------------------- */

  /* Soms staat zo'n gegeven niet als losse tekst in een rij: het adres kan
     over twee regels verdeeld zijn, of in een invoerveld staan. Daarom kijken
     we ook naar het label ("Adres", "Telefoonnummer") en naar de vorm van de
     waarde (een postcode, een telefoonnummer). Die rijen krijgen altijd de
     waas, ook als ze verder niet als rij herkend worden. */
  const FORCE_LABEL_RE =
    /^(adres|adresgegevens|woonadres|postadres|huisadres|telefoon|telefoonnummer|telefoonnummer\(s\)|mobiel|mobiele? telefoon|mobielnummer|gsm|phone|telephone|mobile)\b/i;
  const POSTCODE_RE = /\b\d{4}\s?[A-Z]{2}\b/;
  const PHONE_RE = /(?:\+31|0031|\b0)[\s.-]?\d[\d\s.-]{7,12}\d\b/;
  const FORCE_SKIP = /^(H1|H2|H3|H4|H5|H6|SVG|PATH|SL-ACCOUNT-MODAL-TAB)$/;
  const flat = (text) => (text || '').replace(/\s+/g, ' ').trim();

  function forcePrivacy(content) {
    if (!content) return 0;
    let hidden = 0;
    const mark = (row) => {
      if (!row || row === content || row === document.body) return false;
      if (row.dataset.scePriv === '1') return false;
      row.dataset.scePriv = '1';
      row.dataset.scePrivOpen = '0';
      row.classList.add('sce-priv-fog');
      delete row.dataset.scePrivName;
      hidden += 1;
      return true;
    };
    const nodes = [...content.querySelectorAll('*')];
    nodes.forEach((el) => {
      if (inlineHost && (el === inlineHost || inlineHost.contains(el))) return;
      if (FORCE_SKIP.test(el.tagName)) return;
      /* een invoerveld met een adres of telefoonnummer erin: het veld zelf
         wazig maken, ook als de rij eromheen al achter de waas zit */
      if (el.matches('input, textarea, select')) {
        const value = flat(el.value || '');
        const label = flat(
          `${el.getAttribute('aria-label') || ''} ${el.name || ''} ${el.placeholder || ''} ${el.id || ''}`
        );
        if (PHONE_RE.test(value) || POSTCODE_RE.test(value) || FORCE_LABEL_RE.test(label)) {
          mark(el.parentElement);
          el.classList.add('sce-priv-fog');
        }
        return;
      }
      if (el.closest('[data-sce-priv="1"]')) return;
      if (el.children.length > 2) return;
      const own = flat(el.textContent);
      if (!own || own.length > 120) return;
      /* het label "Adres" of "Telefoonnummer": de hele rij eromheen */
      if (own.length <= 40 && FORCE_LABEL_RE.test(own)) {
        const row =
          el.parentElement && el.parentElement.parentElement && el.parentElement.parentElement !== content
            ? el.parentElement.parentElement
            : el.parentElement;
        mark(row);
        return;
      }
      /* de waarde zelf: postcode of telefoonnummer */
      if (POSTCODE_RE.test(own) || PHONE_RE.test(own)) {
        const row = el.parentElement && el.parentElement !== content ? el.parentElement : el;
        if (!mark(row)) mark(el);
        el.classList.add('sce-priv-fog');
      }
    });
    return hidden;
  }

  function clearPrivacy(modal) {
    if (!modal) return;
    modal.querySelectorAll('[data-sce-priv]').forEach((node) => {
      delete node.dataset.scePriv;
      delete node.dataset.scePrivOpen;
      node.classList.remove('sce-priv-fog');
      node.querySelectorAll('.sce-priv-fog').forEach((leaf) => leaf.classList.remove('sce-priv-fog'));
    });
    modal.querySelectorAll('[data-sce-priv-name]').forEach((node) => delete node.dataset.scePrivName);
    delete document.documentElement.dataset.scePriv;
  }

  /* De waas over *Mijn gegevens*: elke rij behalve die met je naam. Een
     dubbelklik haalt de waas van die ene rij weer weg. Alleen op dat
     tabblad — op Weergave, Agenda of onze eigen tabbladen gebeurt niets. */
  function currentNativeLabel(modal) {
    const active = nativeTabs(modal).find(isActiveTab);
    return active ? labelOf(active) : nativeLabel;
  }

  function applyPrivacy(modal) {
    if (!modal) return 0;
    if (activeGroup || !DATA_RE.test(currentNativeLabel(modal))) {
      clearPrivacy(modal);
      return 0;
    }
    const content = nativeContent(modal);
    if (!content) {
      clearPrivacy(modal);
      return 0;
    }
    const rows = privRows(content);
    let nameRow = null;
    rows.forEach((leaves, row) => {
      if (nameRow) return;
      if (leaves.some((leaf) => NAME_RE.test((leaf.textContent || '').replace(/\s+/g, ' ').trim()))) nameRow = row;
    });
    let blurred = 0;
    rows.forEach((leaves, row) => {
      if (row === nameRow) {
        row.dataset.scePrivName = '1';
        return;
      }
      if (row.dataset.scePriv !== '1') {
        row.dataset.scePriv = '1';
        row.dataset.scePrivOpen = '0';
        leaves.forEach((leaf) => leaf.classList.add('sce-priv-fog'));
        blurred += 1;
      } else if (row.dataset.scePrivOpen !== '0' && row.dataset.scePrivOpen !== '1') {
        row.dataset.scePrivOpen = '0';
      }
    });
    /* en de twee die er altijd achter moeten: adres en telefoonnummer */
    const forced = forcePrivacy(content);
    if (!rows.size && !forced) {
      clearPrivacy(modal);
      return 0;
    }
    if (forced) blurred += forced;
    document.documentElement.dataset.scePriv = String(rows.size - (nameRow ? 1 : 0) + forced);
    return blurred;
  }

  /* Je komt standaard op *Mijn gegevens* uit. Staat er geen enkel tabblad
     actief (of was dat net het tabblad dat we weggehaald hebben), dan zetten
     we dat ene tabblad aan. */
  let lastDefaultTry = 0;

  function ensureDataTab(modal) {
    if (!modal || activeGroup) return false;
    const tabs = nativeTabs(modal);
    if (!tabs.length) return false;
    if (tabs.some(isActiveTab) || nativeLabel) return false;
    const data = tabs.find((tab) => DATA_RE.test(labelOf(tab)));
    if (!data) return false;
    const now = Date.now();
    if (now - lastDefaultTry < 1200) return false;
    lastDefaultTry = now;
    nativeLabel = labelOf(data);
    data.click();
    return true;
  }

  function nativeTick() {
    const modal = modalNow() || anyModal();
    if (!modal) return;
    pruneTabs(modal);
    /* De verwijderde profielpagina wordt niet opnieuw als standaardtab geopend. */
  }

  const CHROME_RE = /header|footer|close|back|breadcrumb/i;
  const isChrome = (el) =>
    CHROME_RE.test(el.tagName || '') ||
    CHROME_RE.test(String(el.className || '')) ||
    CHROME_RE.test(String(el.getAttribute('slot') || ''));

  const isTabish = (el) =>
    el.matches && (el.matches('sl-account-modal-tab') || !!el.querySelector('sl-account-modal-tab'));

  /* Waar staat wat in SOMtoday's instellingenvenster? We **meten** het op in
     plaats van het te gokken. De tabbladen staan in een smalle kolom links
     (of in een rij boven); de inhoud van het gekozen tabblad is het grote
     blok ernaast (of eronder). In de kolom van de tabbladen staat soms ook
     iets anders — de versie van SOMtoday bijvoorbeeld — en dat is géén
     inhoud: daar hoort ons paneel dus nooit terecht te komen. */
  const boxOf = (el) => {
    if (!el || !el.getBoundingClientRect) return null;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return null;
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0 ? box : null;
  };

  /* de kolom (of rij) met de tabbladen: de hoogste voorouder die ze allemaal
     bevat en die duidelijk smaller is dan het venster */
  function tabColumn(modal, tabs) {
    const modalBox = modal.getBoundingClientRect();
    let column = tabs[0].parentElement;
    let cur = column;
    let guard = 0;
    while (cur && cur !== modal && guard < 8) {
      if (tabs.every((t) => cur.contains(t))) {
        const box = boxOf(cur);
        if (box && box.width >= 40 && box.width < modalBox.width * 0.6) column = cur;
      }
      cur = cur.parentElement;
      guard += 1;
    }
    return column;
  }

  /* Alle elementen onder `root`, ook die in open shadow roots zitten.
     SOMtoday's venster bestaat uit webcomponenten en SOMtoday zet de inhoud
     van een tabblad soms in een eigen laag. Met één querySelectorAll op het
     venster zouden we die nooit vinden — en dan blijft SOMtoday's inhoud
     staan én komt ons paneel in de smalle tabkolom terecht. */
  function deepElements(root) {
    if (!root) return [];
    const out = [];
    const seen = new Set();
    const queue = [root];
    let guard = 0;
    while (queue.length && guard < 400) {
      const node = queue.shift();
      guard += 1;
      if (!node || seen.has(node)) continue;
      seen.add(node);
      let all = null;
      try {
        all = node.querySelectorAll('*');
      } catch (_) {
        all = null;
      }
      if (!all) continue;
      for (const el of all) {
        out.push(el);
        if (el.shadowRoot) queue.push(el.shadowRoot);
      }
      if (out.length > 20000) break;
    }
    return out;
  }

  /* het grote blok náást (of onder) die kolom: de inhoud van SOMtoday */
  function contentArea(modal, column) {
    if (!modal || !column) return null;
    const modalBox = modal.getBoundingClientRect();
    const colBox = column.getBoundingClientRect();

    const niet = (el) => {
      if (!el || el.nodeType !== 1) return true;
      if (el === inlineHost || (inlineHost && inlineHost.contains(el))) return true;
      if (el === column || column.contains(el) || el.contains(column)) return true;
      if (el.closest && el.closest('[data-sce-set-inline]')) return true;
      if (isOurTab(el)) return true;
      if (el.tagName === 'SL-ACCOUNT-MODAL-TAB') return true;
      if (el.querySelector && el.querySelector('sl-account-modal-tab')) return true;
      if (el === document.body || el === document.documentElement) return true;
      if (el === modal) return true;
      return false;
    };

    const overlap = (a, b) => {
      const dx = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const dy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      return dx > 0 && dy > 0 ? dx * dy : 0;
    };

    /* Het blok moet groot genoeg zijn, binnen het venster vallen en niet
       samenvallen met de kolom van de tabbladen — anders pikken we de
       pagina (of de tabkolom zelf) op. Een blok dat de kolom omsluit telt
       niet: daar zitten de tabbladen in. */
    const past = (el) => {
      const box = boxOf(el);
      if (!box) return false;
      if (box.width < Math.max(160, modalBox.width * 0.18)) return false;
      if (box.height < Math.max(90, modalBox.height * 0.18)) return false;
      if (modalBox.width > 0 && modalBox.height > 0) {
        const dx = Math.min(box.right, modalBox.right) - Math.max(box.left, modalBox.left);
        const dy = Math.min(box.bottom, modalBox.bottom) - Math.max(box.top, modalBox.top);
        if (dx < box.width * 0.5 || dy < box.height * 0.5) return false;
        // het hele venster zelf is geen inhoud
        if (box.width >= modalBox.width * 0.94 && box.height >= modalBox.height * 0.94) return false;
      }
      const omsluitKolom = box.left <= colBox.left + 1 && box.top <= colBox.top + 1 && box.right >= colBox.right - 1 && box.bottom >= colBox.bottom - 1;
      if (omsluitKolom) return false;
      if (overlap(box, colBox) > box.width * box.height * 0.3) return false;
      return box.width * box.height;
    };

    const kies = (lijst) => {
      const gevonden = [];
      for (const el of lijst) {
        if (niet(el)) continue;
        const area = past(el);
        if (!area) continue;
        gevonden.push({ el, area });
      }
      if (!gevonden.length) return null;
      // de buitenste wint: zit de een in de ander, dan telt de buitenste
      const buitenste = gevonden.filter((a) => !gevonden.some((b) => b !== a && b.el.contains(a.el)));
      const pool = buitenste.length ? buitenste : gevonden;
      pool.sort((a, b) => a.area - b.area);
      return pool[0].el;
    };

    const inVenster = kies(deepElements(modal));
    if (inVenster) return inVenster;

    /* Niets in het venster zelf: SOMtoday zet de inhoud van een tabblad soms
       in een eigen laag daarbuiten (een overlay). Die laag zoeken we wél,
       maar alleen als het echt een laag is (position: fixed of absolute) en
       het blok vrijwel helemaal binnen het venster valt. Zonder die eisen
       konden we de gewone pagina-inhoud voor "de inhoud" aanzien en die
       verbergen — en dan verdween er van alles buiten het venster. */
    const lagen = [];
    const wachtrij = [...document.body.children].filter((el) => el !== inlineHost && !modal.contains(el));
    let guard = 0;
    while (wachtrij.length && guard < 160) {
      const el = wachtrij.shift();
      guard += 1;
      if (!el || el.nodeType !== 1 || el === inlineHost) continue;
      if (el.closest && el.closest('[data-sce-set-inline]')) continue;
      const pos = window.getComputedStyle(el).position;
      if (pos === 'fixed' || pos === 'absolute') {
        lagen.push(el);
        continue;
      }
      // overlays zitten vaak één wikkel diep; verder kijken we niet
      if (el.parentElement === document.body) wachtrij.push(...el.children);
    }
    if (!lagen.length) return null;

    const buiten = [];
    lagen.forEach((laag) => {
      if (buiten.length > 4000) return;
      deepElements(laag).forEach((el) => buiten.push(el));
    });
    if (!buiten.length) return null;
    return kies(buiten);
  }

  /* ------------------------------------------------------------------ */
  /* SOMtoday's inhoud opzij zetten                                      */
  /* ------------------------------------------------------------------ */

  const HIDE_ATTR = 'data-sce-set-hide';

  /* Verbergen doen we met een eigen stijl op het element zelf, niet met een
     regel in ons stylesheet: SOMtoday zet de inhoud van een tabblad soms in
     een shadow root, en daar komt een stylesheet van buiten niet bij. Een
     `display:none` op het element zelf werkt overal — en is meteen weer weg
     te halen als je een eigen tabblad van SOMtoday opent. */
  function hideNative(node) {
    if (!node || node.nodeType !== 1) return false;
    if (inlineHost && (node === inlineHost || node.contains(inlineHost))) return false;
    if (node.getAttribute(HIDE_ATTR) === '1') return true;
    node.dataset.sceSetDisp = node.style.getPropertyValue('display') || '';
    node.style.setProperty('display', 'none', 'important');
    node.setAttribute(HIDE_ATTR, '1');
    return true;
  }

  function showNative(node) {
    if (!node || node.nodeType !== 1) return;
    node.style.removeProperty('display');
    if (node.dataset.sceSetDisp) node.style.setProperty('display', node.dataset.sceSetDisp);
    delete node.dataset.sceSetDisp;
    node.removeAttribute(HIDE_ATTR);
  }

  function allHiddenNative() {
    return deepElements(document.body).filter((el) => el.getAttribute(HIDE_ATTR) === '1');
  }

  /* De indeling van het venster verandert niet elke seconde. We meten hem
     daarom één keer en bewaren hem; opnieuw meten gebeurt alleen als de
     tabbladen of de gevonden blokken uit de pagina verdwenen zijn, of als
     het venster van formaat is veranderd. Zonder deze greep ging het paneel
     elke seconde heen en weer en flikkerde het hele venster. */
  const layoutCache = new WeakMap();

  function layoutModal(modal, force) {
    const out = { column: null, content: null, hidden: [] };
    const tabs = nativeTabs(modal);
    if (!tabs.length) return out;

    const win = `${window.innerWidth}x${window.innerHeight}`;
    let cache = layoutCache.get(modal);
    const bruikbaar =
      !force &&
      cache &&
      cache.win === win &&
      cache.tabs.length === tabs.length &&
      cache.tabs.every((tab, i) => tab === tabs[i]) &&
      !!cache.column &&
      cache.column.isConnected &&
      (!cache.content || cache.content.isConnected) &&
      // vonden we de vorige keer geen inhoud, dan kijken we het zo weer: die
      // kan net gebouwd zijn toen we keken
      (!!cache.content || Date.now() - cache.at < 400);

    if (!bruikbaar) {
      const column = tabColumn(modal, tabs);
      const content = column ? contentArea(modal, column) : null;
      const kandidaten = [];
      if (!content && column) {
        // geen duidelijk inhoudsblok: alles wat ná de kolom komt, is het
        let node = column;
        let guard = 0;
        while (node && node.parentElement && guard < 6) {
          const parent = node.parentElement;
          let sib = node.nextElementSibling;
          while (sib) {
            if (!isChrome(sib) && !isTabish(sib) && !isOurTab(sib) && sib !== inlineHost && !(inlineHost && sib.contains(inlineHost))) {
              kandidaten.push(sib);
            }
            sib = sib.nextElementSibling;
          }
          if (parent === modal) break;
          node = parent;
          guard += 1;
        }
      }
      cache = { win, tabs: tabs.slice(), column, content, kandidaten, at: Date.now() };
      layoutCache.set(modal, cache);
    }

    out.column = cache.column;
    out.content = cache.content;
    if (cache.content) {
      if (hideNative(cache.content)) out.hidden.push(cache.content);
    } else {
      cache.kandidaten.forEach((sib) => {
        if (sib.isConnected && hideNative(sib)) out.hidden.push(sib);
      });
    }
    return out;
  }

  function buildInline() {
    const wrap = document.createElement('div');
    wrap.className = 'sce-set-inline';
    wrap.setAttribute('data-sce-set-inline', '1');
    wrap.innerHTML = `
      <div class="sce-set-inline-body" data-role="inline-body"></div>
      <div class="sce-set-inline-foot">
        <span class="sce-set-saved" data-role="inline-saved" aria-live="polite"></span>
        <button type="button" class="sce-btn sce-btn--tertiary" data-act="reset-group">Deze instellingen terugzetten</button>
      </div>`;
    wrap.querySelector('[data-act="reset-group"]').addEventListener('click', async () => {
      const group = GROUPS.find((g) => g.id === activeGroup);
      if (!group) return;
      for (const item of group.items) await update(item.key, defaultFor(item.key));
      await showGroup(activeGroup);
      const note = wrap.querySelector('[data-role="inline-saved"]');
      if (note) {
        note.textContent = 'Teruggezet';
        window.setTimeout(() => {
          note.textContent = '';
        }, 2000);
      }
    });
    return wrap;
  }

  /* Zit dit element in een shadow root? Daar komt ons stylesheet niet bij,
     dus daar zetten we ons paneel niet in (het zou er onopgemaakt uitzien). */
  function inShadow(el) {
    if (!el || !el.getRootNode) return false;
    const root = el.getRootNode();
    return !!root && root.nodeType === 11 && !!root.host;
  }

  /* Geen duidelijke plek voor ons paneel (de inhoud zit bijvoorbeeld in een
     shadow root, of SOMtoday bouwt zijn venster anders op dan we kunnen
     meten): dan tekenen we het paneel óp de inhoud. Zo staat het nooit in de
     smalle kolom van de tabbladen en bedekt het SOMtoday's eigen inhoud in
     plaats van er tussen te schuiven. */
  function coverHost(modal, column, content, opBody) {
    if (!inlineHost || !modal || !column) return;
    const ouder = opBody ? document.body : modal;
    if (inlineHost.parentElement !== ouder) ouder.appendChild(inlineHost);

    const modalBox = modal.getBoundingClientRect();
    const colBox = column.getBoundingClientRect();
    const doel = content && content.isConnected ? content.getBoundingClientRect() : null;
    const gap = 10;
    const rand = 8;

    let top;
    let left;
    let right;
    let bottom;
    if (doel && doel.width > 80 && doel.height > 80) {
      top = doel.top;
      left = doel.left;
      right = doel.right;
      bottom = doel.bottom;
    } else {
      const boven = colBox.width >= modalBox.width * 0.5;
      top = (boven ? colBox.bottom : colBox.top) + gap;
      left = boven ? modalBox.left + rand : colBox.right + gap;
      right = modalBox.right - rand;
      bottom = modalBox.bottom - rand;
    }

    // binnen het venster houden
    left = Math.max(left, modalBox.left + rand);
    top = Math.max(top, modalBox.top + rand);
    right = Math.min(right, modalBox.right - rand);
    bottom = Math.min(bottom, modalBox.bottom - rand);

    /* Nooit over de tabbladen heen: dan kun je niet meer van tabblad
       wisselen. Is er naast de kolom te weinig ruimte, dan gaan we eronder. */
    const raaktKolom = left < colBox.right - 2 && top < colBox.bottom - 2 && right > colBox.left + 2;
    if (raaktKolom) {
      left = colBox.right + gap;
      if (right - left < 240) {
        left = Math.max(modalBox.left + rand, Math.min(colBox.left, modalBox.left + rand));
        top = colBox.bottom + gap;
        right = Math.max(left + 240, modalBox.right - rand);
        bottom = Math.max(top + 160, modalBox.bottom - rand);
      }
    }
    if (right - left < 200) right = Math.min(modalBox.right - rand, left + 240);
    if (bottom - top < 120) bottom = Math.min(modalBox.bottom - rand, top + 160);

    const vast = !opBody && window.getComputedStyle(modal).position !== 'static';
    const dx = vast ? modalBox.left : 0;
    const dy = vast ? modalBox.top : 0;
    const zet = (k, v) => {
      if (inlineHost.style[k] !== v) inlineHost.style[k] = v;
    };
    zet('position', vast ? 'absolute' : 'fixed');
    zet('left', `${Math.round(left - dx)}px`);
    zet('top', `${Math.round(top - dy)}px`);
    zet('width', `${Math.round(right - left)}px`);
    zet('height', `${Math.round(bottom - top)}px`);
    zet('maxHeight', 'none');
    zet('margin', '0');
    zet('flex', '0 0 auto');
    // op documentniveau moet het paneel bóven SOMtoday's venster liggen
    zet('zIndex', opBody ? '2147482000' : '5');
    zet('borderRadius', '12px');
    inlineHost.dataset.sceMode = 'cover';
    document.documentElement.dataset.sceSetMode = left >= colBox.right - 12 ? 'rechts' : 'eronder';
  }

  function clearCover() {
    if (!inlineHost) return;
    ['position', 'left', 'top', 'width', 'height', 'maxHeight', 'margin', 'zIndex', 'borderRadius', 'flex'].forEach((k) => {
      if (inlineHost.style[k]) inlineHost.style[k] = '';
    });
    inlineHost.dataset.sceMode = 'inline';
  }

  /* Ons paneel komt precies op de plek van SOMtoday's eigen inhoud: rechts
     van de tabbladen (of eronder, als de tabbladen boven staan). Is er geen
     inhoud te vinden, dan komt het direct ná de kolom met tabbladen — en
     lukt zelfs dat niet, dan bovenop de inhoud. Nooit ín de kolom: daar
     wordt het zo smal als de tabbladen en staan de twee door elkaar. */
  function ensureInline(modal, layout) {
    if (!inlineHost) inlineHost = buildInline();

    // er mag maar één paneel in de pagina staan
    const dubbel = [...document.querySelectorAll('[data-sce-set-inline]')].filter((node) => node !== inlineHost);
    dubbel.forEach((node) => node.remove());

    const { column, content, hidden } = layout;
    if (!column) return null;

    const inKolom = (el) => !!el && (el === column || column.contains(el));

    const bruikbaarAlsOuder = (el) => !!el && modal.contains(el) && !inKolom(el) && !inShadow(el);

    let parent = null;
    let before = null;
    if (content && content.parentElement && bruikbaarAlsOuder(content.parentElement)) {
      parent = content.parentElement;
      before = content;
    } else if (hidden.length && hidden[0].parentElement && bruikbaarAlsOuder(hidden[0].parentElement)) {
      parent = hidden[0].parentElement;
      before = hidden[0];
    } else if (!content) {
      // geen inhoud gevonden: alleen naast de kolom gaan staan als daar
      // ruimte is (een rij of raster), anders dekken we het venster
      const naast = column.parentElement || modal;
      parent = bruikbaarAlsOuder(naast) ? naast : null;
      before = column.nextElementSibling;
      while (before && (isOurTab(before) || before === inlineHost)) before = before.nextElementSibling;
    }

    // nooit tussen of onder de tabbladen belanden
    if (parent && inKolom(parent)) parent = null;

    if (!parent) {
      /* De veilige fallback is nog steeds onderdeel van SOMtoday's venster.
         Alleen positioneren is niet genoeg: bij een afwijkende DOM-layout kan
         de host anders detached blijven en zijn tab/knoppen onbereikbaar. */
      if (!modal.contains(inlineHost)) modal.appendChild(inlineHost);
      coverHost(modal, column, content);
      return inlineHost;
    }

    const alGoed = inlineHost.parentElement === parent && (!before || inlineHost.nextElementSibling === before);
    if (!alGoed) {
      if (before && before.parentElement === parent) parent.insertBefore(inlineHost, before);
      else parent.appendChild(inlineHost);
    }

    /* De stijlen van de vangnet-stand eerst weg: anders meten we hier de
       oude, absolute plek in plaats van de nieuwe. */
    if (inlineHost.dataset.sceMode === 'cover') clearCover();

    /* Vangnet: staat het paneel alsnog in de kolom of valt het buiten het
       venster, dan dekken we het venster in plaats van er tussen te schuiven. */
    const hostBox = inlineHost.getBoundingClientRect();
    const mBox = modal.getBoundingClientRect();
    const buiten =
      mBox.width > 0 &&
      mBox.height > 0 &&
      (hostBox.top >= mBox.bottom - 2 || hostBox.bottom <= mBox.top + 2 || hostBox.left >= mBox.right - 2 || hostBox.right <= mBox.left + 2);

    /* SOMtoday's venster is een webcomponent: staat ons paneel er wel in maar
       toont de layout het niet (geen plek in de shadow-layout), dan zetten we
       het op documentniveau bovenop de inhoud. */
    if (hostBox.width === 0 && hostBox.height === 0) {
      coverHost(modal, column, content);
      return inlineHost;
    }
    if (inKolom(inlineHost.parentElement) || buiten) {
      coverHost(modal, column, content);
      return inlineHost;
    }

    /* In een rij of raster naast de kolom moet ons paneel de rest van de
       breedte pakken; staat het gewoon onder elkaar, dan de volle breedte. */
    const display = window.getComputedStyle(parent).display || '';
    const rij = /flex|grid/.test(display);
    const zet = (k, v) => {
      if (inlineHost.style[k] !== v) inlineHost.style[k] = v;
    };
    zet('flex', rij ? '1 1 auto' : '');
    zet('minWidth', rij ? '0' : '');
    zet('width', rij ? 'auto' : '100%');

    // de stand voor de tests: staat het paneel rechts van de tabbladen of eronder?
    const panelBox = inlineHost.getBoundingClientRect();
    const colBox = column.getBoundingClientRect();
    document.documentElement.dataset.sceSetMode =
      panelBox.left >= colBox.right - 12 ? 'rechts' : panelBox.top >= colBox.bottom - 12 ? 'eronder' : 'anders';
    return inlineHost;
  }

  function showNativeContent() {
    allHiddenNative().forEach(showNative);
  }

  function markTabs() {
    const modal = modalNow() || anyModal();
    if (!modal) return;
    /* Only mark Som++ tabs. Rewriting `active`/`aria-selected` on SOMtoday's
       own tabs can undo its Agenda/Weergave navigation after its click handler
       has run and make the native page fall back to a previous tab. */
    modal.querySelectorAll('sl-account-modal-tab').forEach((tab) => {
      if (!isOurTab(tab)) return;
      const on = tab.dataset.sceSetGroup === activeGroup;
      tab.classList.toggle('active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  let lastShownGroup = '';

  async function showGroup(groupId) {
    const modal = modalNow() || anyModal();
    if (!modal) return false;
    const tabs = nativeTabs(modal);
    if (!tabs.length) return false;
    const host = ensureInline(modal, layoutModal(modal));
    if (!host) return false;
    const settings = await readSettings();
    const body = host.querySelector('[data-role="inline-body"]');
    renderTab(body, groupId, settings);
    /* SOMtoday's account-modal content is measured and placed beside its own
       tabs. Animating that inner body with translate/opacity made some native
       tabs jump or flash while the dialog recomputed its layout. Keep the
       inline tabs steady; the standalone Som++ settings panel can still use
       the optional pop-in animation in refresh(). */
    body.classList.remove('sce-anim-pop');
    lastShownGroup = groupId;
    host.hidden = false;
    activeGroup = groupId;
    markTabs();
    document.documentElement.dataset.sceSetTab = groupId;
    return true;
  }

  function closeInline() {
    if (inlineHost) {
      inlineHost.hidden = true;
      if (inlineHost.parentElement) inlineHost.remove();
      clearCover();
    }
    activeGroup = null;
    showNativeContent();
    markTabs();
    document.documentElement.dataset.sceSetTab = 'dicht';
  }

  /* Zelfherstellend: SOMtoday bouwt zijn venster af en toe opnieuw op (na een
     klik, na een paginawissel, als je van een ander tabblad komt) en dan kan
     ons paneel losraken of kan SOMtoday's eigen inhoud terugkomen. In plaats
     van te hopen dat het goed blijft, kijken we na elke wijziging opnieuw. */
  let refreshing = false;

  /* Staat alles nog precies zoals we het hebben neergezet? Dan raken we de
     pagina niet aan. Elke seconde opnieuw indelen, verbergen en verplaatsen
     is precies wat het venster liet flikkeren. */
  function inlineStillGood(modal) {
    if (!inlineHost || !inlineHost.isConnected || inlineHost.hidden) return false;
    // in de vangnet-stand staat het paneel op documentniveau
    if (!modal.contains(inlineHost) && inlineHost.dataset.sceMode !== 'cover') return false;
    const cache = layoutCache.get(modal);
    if (!cache || !cache.column || !cache.column.isConnected) return false;
    if (cache.column === inlineHost || cache.column.contains(inlineHost)) return false;
    if (inlineHost.dataset.sceMode === 'cover') {
      const box = inlineHost.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    }
    /* Geen inhoudsblok gevonden: dan hebben we de blokken ná de kolom
       opzijgezet. Zolang die markering er nog staat is het goed — is er
       intussen een nieuw blok voor in de plaats gekomen, dan kijken we
       opnieuw. En af en toe (elke vijf seconden) kijken we hoe dan ook of er
       inmiddels wél een inhoudsblok is. */
    if (!cache.content) {
      const levend = (cache.kandidaten || []).filter((el) => el.isConnected);
      if (!levend.length) return false;
      if (!levend.every((el) => el.getAttribute(HIDE_ATTR) === '1')) return false;
      return Date.now() - cache.at < 5000;
    }
    return cache.content.isConnected && cache.content.getAttribute(HIDE_ATTR) === '1';
  }

  async function refreshInline() {
    if (!activeGroup || refreshing) return;
    refreshing = true;
    try {
      const modal = modalNow();
      if (!modal) {
        // het venster is weg (paginawissel): niets open laten staan
        closeInline();
        return;
      }
      const tabs = nativeTabs(modal);
      if (!tabs.length) return;
      const ontbreekt = TAB_DEFS().some((def) => !document.getElementById(tabIdFor(def.group)));
      if (ontbreekt) mountAccountTabs(tabs);

      if (!ontbreekt && inlineStillGood(modal)) {
        markTabs();
        return;
      }

      // onze eigen tabbladen zijn opnieuw opgebouwd: de actieve stand terug
      markTabs();

      const layout = layoutModal(modal);
      const host = ensureInline(modal, layout);
      if (!host || !inlineHost.isConnected) {
        // SOMtoday heeft het venster opnieuw opgebouwd: alles terugzetten
        await showGroup(activeGroup);
        return;
      }
      if (inlineHost.hidden) inlineHost.hidden = false;
    } finally {
      refreshing = false;
    }
  }

  /* de klikken: ons tabblad toont onze groep, een native tabblad sluit ons
     weer af (dan komt SOMtoday's eigen inhoud terug).

     We luisteren op het venster én op het document (in de capture-fase). Soms
     houdt SOMtoday een klik tegen voordat hij bij het venster is — dan mist
     onze tabblad-klik en lijkt het net of de extensie niets doet. Door op
     document-niveau mee te kijken, komt de klik hoe dan ook bij ons aan. */
  let lastTabClick = 0;

  function handleTabClick(ev) {
    const tab = ev.target && ev.target.closest && ev.target.closest('sl-account-modal-tab');
    if (!tab) return false;
    if (isOurTab(tab)) {
      const now = Date.now();
      if (now - lastTabClick < 120) return true; // hetzelfde klikje, tweede keer
      lastTabClick = now;
      ev.preventDefault();
      ev.stopPropagation();
      showGroup(tab.dataset.sceSetGroup);
      return true;
    }
    /* SOMtoday zelf en onze veilige fallback activeren native tabbladen soms
       met .click(). Dat is geen gebruikersnavigatie en mag een open eigen
       paneel niet meteen sluiten; alleen een echte gebruikersklik doet dat. */
    if (!ev.isTrusted) return false;
    nativeLabel = labelOf(tab);
    if (activeGroup) {
      /* Let SOMtoday's own tab handler receive the click before removing our
         inline panel. Closing during document capture occasionally interfered
         with native tabs that rebuild their page (for example Agenda) and
         they could fall back to the previously active Weergave page. */
      const closingGroup = activeGroup;
      queueMicrotask(() => {
        if (activeGroup === closingGroup) closeInline();
      });
    }
    return false;
  }

  function bindModal(modal) {
    if (modal._sceBound) return;
    modal._sceBound = true;
    modal.addEventListener('click', handleTabClick, true);
    /* dubbelklik op een wazige rij: die rij wordt weer leesbaar (en nog een
       keer dubbelklikken zet de waas terug) */
    modal.addEventListener(
      'dblclick',
      (ev) => {
        const row = ev.target && ev.target.closest && ev.target.closest('[data-sce-priv="1"]');
        if (!row) return;
        ev.preventDefault();
        ev.stopPropagation();
        row.dataset.scePrivOpen = row.dataset.scePrivOpen === '1' ? '0' : '1';
      },
      true
    );
    // onze tabbladen zijn eigen elementen: met het toetsenbord moeten ze ook
    // werken, net als de tabbladen van SOMtoday zelf
    modal.addEventListener(
      'keydown',
      (ev) => {
        if (ev.key !== 'Enter' && ev.key !== ' ' && ev.key !== 'Spacebar') return;
        const tab = ev.target && ev.target.closest && ev.target.closest('sl-account-modal-tab');
        if (!tab || !isOurTab(tab)) return;
        ev.preventDefault();
        ev.stopPropagation();
        showGroup(tab.dataset.sceSetGroup);
      },
      true
    );
  }

  let docBound = false;
  function bindDocument() {
    if (docBound) return;
    docBound = true;
    document.addEventListener('click', (ev) => handleTabClick(ev), true);
  }

  function mountAccountTabs(givenTabs) {
    const modal = modalNow() || anyModal();
    if (!modal) return false;
    /* het tabblad voor je ouders hoort er niet in */
    pruneTabs(modal);
    let tabs = givenTabs && givenTabs.length ? givenTabs : nativeTabs(modal);
    tabs = tabs.filter((tab) => tab.isConnected && !PERM_RE.test(labelOf(tab)));
    if (!tabs.length) return false;
    bindModal(modal);

    let anchor = tabs[tabs.length - 1];
    let added = 0;
    TAB_DEFS().forEach((def) => {
      if (document.getElementById(tabIdFor(def.group))) return;
      const tab = anchor.cloneNode(true);
      tab.id = tabIdFor(def.group);
      tab.dataset.sceSetGroup = def.group;
      const tabIcon = tabIconMarkup(def.group);
      const iconNode = tab.querySelector('i.svg');
      if (iconNode) {
        iconNode.dataset.sceIcon = def.group;
        iconNode.style.setProperty('--sce-tab-icon-color', tabIcon.color);
        iconNode.innerHTML = tabIcon.svg;
      }
      tab.classList.remove('active');
      tab.setAttribute('aria-selected', 'false');
      tab.removeAttribute('data-gtm');
      const span = tab.querySelector('span');
      if (span) span.textContent = def.label;
      else tab.textContent = def.label;
      tab.setAttribute('aria-label', `${def.label}-instellingen`);
      tab.setAttribute('role', 'tab');
      // met het toetsenbord te bereiken, net als de tabbladen van SOMtoday
      if (!tab.hasAttribute('tabindex')) tab.setAttribute('tabindex', '200');
      anchor.insertAdjacentElement('afterend', tab);
      anchor = tab;
      added += 1;
    });

    // onze actieve stand terugzetten: SOMtoday kan de balk opnieuw opbouwen
    markTabs();
    if (added || activeGroup) document.documentElement.dataset.sceSetTab = activeGroup || 'ready';
    return added > 0;
  }

  /* ---------------------------------------------------------------- */
  /* start                                                            */
  /* ---------------------------------------------------------------- */

  let started = false;

  function start() {
    if (started) return;
    started = true;

    mountAccountTabs();
    bindDocument();

    // de studiewijzer bouwt zijn balk opnieuw op, en SOMtoday's
    // instellingenvenster komt pas als je op je naam klikt — en na een
    // paginawissel kan alles er weer anders uitzien
    let queued = false;
    const sync = () => {
      if (queued) return;
      queued = true;
      window.setTimeout(() => {
        queued = false;
        mountAccountTabs();
        nativeTick();
        refreshInline();
      }, 60);
    };

    const mo = new MutationObserver((records) => {
      // wat wij zelf doen (paneel, tabbladen) hoeft geen nieuwe ronde
      const own = (node) => !!node && !!inlineHost && (node === inlineHost || inlineHost.contains(node));
      const isOurs = records.every((r) => {
        const el = r.target && r.target.nodeType === 1 ? r.target : r.target && r.target.parentElement;
        if (own(el)) return true;
        return !!(el && el.closest && el.closest(`[id^="${TAB_PREFIX}"]`));
      });
      if (!isOurs) sync();
    });
    mo.observe(document.body, { childList: true, subtree: true });

    // van pagina wisselen zonder herladen (SOMtoday's eigen menu) en
    // terugkeren uit de geschiedenis: opnieuw kijken of alles er nog staat
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    window.addEventListener('pageshow', (ev) => {
      if (ev.persisted) sync();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) sync();
    });

    // SOMtoday wisselt van pagina zonder de geschiedenis-API te gebruiken.
    // Eén keer per seconde kijken kost niets en vangt de gevallen waarin er
    // geen DOM-wijziging te zien was.
    window.setInterval(sync, 1000);

    // de popup van de extensie mag hetzelfde paneel openen
    if (window.chrome && chrome.runtime && chrome.runtime.onMessage) {
      chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
        if (msg && msg.type === 'sce:open-settings') {
          openSettings(msg.tab || null).then((inline) => respond && respond({ ok: true, inline }));
          return true;
        }
        return undefined;
      });
    }

    document.documentElement.dataset.sceSet = 'ready';
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }

  /* ---------------------------------------------------------------- */
  /* haakjes voor de tests                                            */
  /* ---------------------------------------------------------------- */

  window.__SCE_SET__ = {
    version: VERSION,
    open: openPanel,
    close: closePanel,
    toggle: togglePanel,
    isOpen: () => !!panel,
    gear: () => !!document.querySelector('.sce-sw-settings'), // hoort er niet meer te zijn
    tab: () => !!document.querySelector(`[id^="${TAB_PREFIX}"]`),
    mountTab: mountAccountTabs,
    openSettings,
    openNative: openNativeSettings,
    hiddenNative: () => document.querySelectorAll('[data-sce-set-hide="1"]').length,
    nativeLabels: () => [...document.querySelectorAll('sl-account-modal-tab')].map(labelOf),
    tick: nativeTick,
    privacy: () => {
      const rows = [...document.querySelectorAll('[data-sce-priv="1"]')];
      return {
        rows: rows.length,
        open: rows.filter((n) => n.dataset.scePrivOpen === '1').length,
        name: document.querySelectorAll('[data-sce-priv-name="1"]').length,
        fog: document.querySelectorAll('.sce-priv-fog').length,
        attr: document.documentElement.dataset.scePriv || '',
      };
    },
    reveal: (row) => {
      if (!row) return false;
      row.dataset.scePrivOpen = row.dataset.scePrivOpen === '1' ? '0' : '1';
      return true;
    },
    accountTabs: () =>
      [...document.querySelectorAll(`[id^="sce-settings-tab-"]`)].map((t) => ({
        id: t.id,
        group: t.dataset.sceSetGroup,
        label: (t.querySelector('span') || t).textContent.trim(),
        active: t.classList.contains('active'),
      })),
    activeGroup: () => activeGroup,
    inline: () => ({
      open: !!activeGroup,
      inModal: !!(inlineHost && inlineHost.closest('sl-account-modal')),
      visible: !!(inlineHost && !inlineHost.hidden),
      rows: inlineHost ? inlineHost.querySelectorAll('.sce-set-row').length : 0,
      hidden: document.querySelectorAll('[data-sce-set-hide="1"]').length,
    }),
    groups: () => GROUPS.map((g) => ({ id: g.id, title: g.title, items: g.items.map((i) => i.key) })),
    tabs: () => TAB_DEFS().map((def) => ({ id: def.group, label: def.label, kind: def.extension ? 'ext' : 'groep' })),
    register,
    showTab: (id) => {
      if (panel) {
        panelTab = canonical(id);
        refresh();
        return true;
      }
      return showGroup(canonical(id));
    },
    panelTab: () => panelTab,
    read: readSettings,
    set: (key, value) => update(key, value),
    /* alleen de rijen van de schakelaars en keuzes zelf: een eigen tabblad
       (zoals Cijfers) mag extra regels tekenen — de cijferladder en de
       kleurkeuze — zonder dat die als instelling van ons meetellen */
    rows: () =>
      panel
        ? [...panel.querySelectorAll('.sce-set-row')]
            .filter((r) => r.querySelector('[data-key]'))
            .filter((r) => r.querySelector('input[type="checkbox"], input[type="range"], input.sce-set-pause-count, .sce-set-opt'))
            .map((r) => {
              const input = r.querySelector('input[type="checkbox"][data-key]');
              if (input) return { key: input.dataset.key, on: input.checked, type: 'toggle' };
              const range = r.querySelector('input[type="range"][data-key]');
              if (range) return { key: range.dataset.key, value: Number(range.value), type: 'range' };
              const pauseCount = r.querySelector('input.sce-set-pause-count');
              if (pauseCount) return { key: r.dataset.key, value: Number(pauseCount.value), type: 'pause-times' };
              const on = r.querySelector('.sce-set-opt.is-on');
              return { key: r.dataset.key, value: on ? on.dataset.value : null, type: 'choice' };
            })
        : [],
    defaults: () => ({ ...DEFAULTS }),
  };
})();
