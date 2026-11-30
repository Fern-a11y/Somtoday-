/* =====================================================================
   SOMtoday + — het welkomstbericht

   De eerste keer dat je Som++ gebruikt, staat er één kaart in beeld:
   wie we zijn en meteen de twee dingen die je dan wilt doen — je instellingen
   van je andere computer halen, of een themapack van iemand inladen. Daarna
   nooit meer vanzelf; terugkijken
   kan altijd via Instellingen → Info.

   De kaart staat in een eigen laag met een eigen id (sce-welcome), zodat
   de achtergrond-laag van de mod hem nooit doorschijnend maakt.
   ===================================================================== */
(() => {
  'use strict';

  if (window.__SCE_WELCOME__) return;

  /* Clean up leftover closed-beta credentials on upgrade; release builds no
     longer read, store, or transmit these values. */
  try {
    ['somppBetaToken', 'somppBetaDevice', 'somppBetaTestingAgreement'].forEach((key) => localStorage.removeItem(key));
  } catch (e) {
    /* storage can be unavailable in a restricted page context */
  }

  const STORE_KEY = 'sceState';
  const FALLBACK_VERSION = '1.2.0';
  const SHOW_AFTER = 900; // ms: eerst SOMtoday laten tekenen

  let card = null;
  let busy = false;

  const version = () => {
    try {
      const made = chrome.runtime && chrome.runtime.getManifest && chrome.runtime.getManifest();
      if (made && (made.version_name || made.version)) return made.version_name || made.version;
    } catch (e) {
      /* geen extensie-omgeving */
    }
    const appVersion = window.__SCE_SET__ && window.__SCE_SET__.version;
    return appVersion || FALLBACK_VERSION;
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

  function writeState(next) {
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
      /* vol: dan komt hij volgende keer nog een keer */
    }
  }

  async function seen() {
    const raw = await readState();
    return !!(raw && raw.welcome && raw.welcome.seen);
  }

  async function markSeen(how) {
    const raw = await readState();
    const next = raw && typeof raw === 'object' ? { ...raw } : {};
    next.welcome = { ...(next.welcome || {}), seen: true, at: new Date().toISOString(), how: how || 'closed' };
    writeState(next);
  }

  async function forget() {
    const raw = await readState();
    const next = raw && typeof raw === 'object' ? { ...raw } : {};
    if (next.welcome) delete next.welcome.seen;
    writeState(next);
  }

  /* ---------------------------------------------------------------- */
  /* de kaart                                                         */
  /* ---------------------------------------------------------------- */

  const TITLE = 'Welkom bij Som++';
  /* De namen staan niet meer ín de zin: die krijgen hun eigen regel, groter
     en vet — een handtekening onder het bericht. */
  const BODY =
    'Bedankt voor het installeren van Som++ versie {version}. ' +
    'Check onze GitHub voor updates en meer.';

  /* De twee dingen die je moet weten voordat je iets vreemds ziet: we
     schuiven vaak een nieuwe versie naar buiten, en een bug meld je op de
     issuespagina van onze GitHub. Die link staat sinds 4.9.6 niet meer ín
     deze kaart — een welkomstbericht is om te lezen, niet om dingen in op te
     zoeken. De knop woont in Instellingen → Extra, onder "Bug melden"; het
     adres zelf staat op één plek (settings.js, `__SCE_LINKS__`). */
  const ISSUES_URL = String((window.__SCE_LINKS__ && window.__SCE_LINKS__.issues) || '');
  const TICKER_UPDATE =
    'We werken er bijna elke dag aan, dus het kan zomaar gebeuren dat er ' +
    '<b>meer dan twee updates in één week</b> langskomen. Je hoeft niets te doen: ' +
    'de volgende keer dat je SOMtoday opent, heb je de nieuwste versie.';
  const TICKER_BUG =
    'Loopt er iets mis? Meld de bug dan op de <b>issuespagina van onze GitHub</b> — ' +
    'de knop daarvoor staat in <b>Instellingen → Extra → Bug melden</b>, daar zien we hem het snelst.';

  const SIGN = 'Benjamin &amp; Daniël';

  /* van de twee regels hierboven een leesbare zin maken (voor de API en
     voor het exportbestand), zonder de opmaak mee te slepen */
  const plain = (html) =>
    String(html || '')
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim();

  function build() {
    const overlay = document.createElement('div');
    overlay.id = 'sce-welcome';
    overlay.dataset.test = 'welcome';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'sce-welcome-title');

    overlay.innerHTML = `
      <div class="sce-welcome-card" tabindex="-1">
        <button type="button" class="sce-welcome-x" data-act="welcome-close" aria-label="Sluiten">&times;</button>

        <div class="sce-welcome-head">
          <span class="sce-welcome-logo" aria-hidden="true">
            <svg viewBox="0 0 500 500" fill-rule="evenodd"><path d="M290.0 499.5 Q289.5 499.5 289.5 499.5 L285.4 498.5 Q283.6 498.1 284.9 498.5 L277.5 496.0 Q277.6 496.0 277.1 495.6 L272.2 491.7 Q271.9 491.5 271.9 491.4 L270.4 488.9 Q266.2 481.7 270.1 488.6 L266.2 481.7 Q265.7 480.9 265.8 481.3 L264.5 475.4 Q264.5 475.4 264.5 474.9 L263.5 419.3 Q263.5 418.8 263.5 418.8 L262.5 415.7 Q262.2 414.9 262.5 415.2 L260.5 413.0 Q259.1 411.5 260.5 412.5 L258.5 411.0 Q257.8 410.4 258.1 410.6 L253.6 408.1 Q252.9 407.7 253.3 407.8 L250.9 407.5 Q250.9 407.5 250.4 407.5 L247.9 407.5 Q247.4 407.5 247.4 407.5 L243.8 408.5 Q242.6 408.8 243.3 408.5 L241.2 409.5 Q240.8 409.7 240.8 409.7 L239.4 411.1 Q239.0 411.5 239.0 411.5 L236.9 414.6 Q236.4 415.3 236.6 414.9 L235.5 418.0 Q235.9 416.8 235.5 418.5 L234.5 422.6 Q234.5 422.5 234.5 423.1 L233.5 477.2 Q233.5 477.7 233.5 477.7 L232.5 481.8 Q232.5 481.9 232.3 482.2 L228.1 489.4 Q228.0 489.5 227.7 489.8 L222.2 494.5 Q222.5 494.2 221.8 494.7 L217.9 497.5 Q218.3 497.2 217.4 497.5 L210.7 499.5 Q210.7 499.5 210.2 499.5 L170.7 499.5 Q170.2 499.5 170.2 499.5 L166.1 498.5 Q165.1 498.3 165.6 498.5 L158.6 495.1 Q158.7 495.1 158.2 494.7 L152.6 490.1 Q152.3 489.9 152.3 489.8 L149.1 484.6 Q148.4 483.6 148.7 484.2 L147.5 481.2 Q147.2 480.6 147.3 480.8 L145.5 473.5 Q145.5 473.6 145.5 473.0 L145.2 429.7 Q145.2 430.4 144.8 429.3 L142.7 423.2 Q142.6 422.9 142.5 422.8 L139.2 417.7 Q139.2 417.7 138.8 417.3 L133.5 412.0 Q133.1 411.6 133.1 411.6 L131.1 410.6 Q131.5 410.8 130.6 410.5 L123.6 408.1 Q122.1 407.6 123.3 407.8 L106.7 405.5 Q106.0 405.4 106.2 405.5 L98.5 401.0 Q185.3 451.7 98.2 400.7 L95.8 399.3 Q95.7 399.3 95.5 398.9 L92.2 393.7 Q91.5 392.6 91.9 393.4 L89.5 388.4 Q89.5 388.4 89.4 387.9 L87.5 379.7 Q87.5 379.7 87.5 379.2 L86.6 341.1 Q86.6 340.8 86.5 340.6 L85.5 336.5 Q85.3 335.6 85.5 336.0 L83.4 331.9 Q83.4 331.9 83.0 331.5 L78.5 327.0 Q78.1 326.6 78.1 326.6 L71.3 321.5 Q71.2 321.5 70.8 321.3 L67.8 320.3 Q66.5 319.8 67.4 319.9 L32.3 316.5 Q32.0 316.5 31.9 316.4 L25.6 312.1 Q25.5 312.0 25.3 311.8 L21.5 307.3 Q23.1 309.3 21.4 306.9 L18.6 303.1 Q18.8 303.3 18.5 302.6 L17.1 298.6 Q16.8 297.6 16.8 298.3 L15.5 205.8 Q15.5 205.3 15.5 205.3 L17.1 197.4 Q16.3 201.2 17.4 197.1 L18.5 193.0 Q18.4 193.2 18.8 192.7 L23.1 186.4 Q23.2 186.2 23.4 186.1 L26.9 183.5 Q27.0 183.4 27.3 183.2 L33.2 179.5 Q32.6 179.9 33.7 179.5 L39.4 177.5 Q39.3 177.5 39.9 177.5 L68.1 175.5 Q68.6 175.5 68.6 175.5 L75.6 171.9 Q75.1 172.2 75.9 171.6 L79.4 169.1 Q79.6 168.9 79.8 168.7 L84.0 162.5 Q84.4 161.9 84.4 162.1 L85.5 158.1 Q91.4 137.4 85.8 157.7 L87.5 151.4 Q87.5 151.5 87.5 150.9 L88.5 115.8 Q88.5 115.3 88.5 115.3 L90.5 109.2 Q90.8 108.2 90.5 108.7 L93.9 103.6 Q93.9 103.6 94.3 103.2 L99.6 97.9 Q99.9 97.6 99.9 97.6 L104.1 95.5 Q102.9 96.1 104.6 95.5 L110.2 93.5 Q110.2 93.5 110.7 93.5 L174.9 91.5 Q175.5 91.5 175.4 91.5 L183.5 88.0 Q183.3 88.1 183.8 87.7 L189.4 83.1 Q189.7 82.9 189.8 82.7 L193.5 77.7 Q193.2 78.1 193.5 77.2 L194.5 74.1 Q195.1 72.3 194.7 73.8 L196.5 66.5 Q196.5 66.5 196.5 66.0 L196.9 22.6 Q196.9 23.4 197.2 22.3 L199.5 15.2 Q199.6 15.0 199.7 14.8 L201.8 11.7 Q201.8 11.7 202.2 11.3 L208.6 4.9 Q208.9 4.6 208.9 4.6 L211.0 3.5 Q246.9 -15.0 211.5 3.5 L217.2 0.5 Q217.2 0.5 217.7 0.5 L270.8 -0.5 Q271.2 -0.5 271.3 -0.5 L281.9 0.5 Q281.6 0.5 282.3 0.8 L286.1 2.5 Q287.5 3.2 286.6 2.5 L294.4 7.9 Q294.6 8.0 294.7 8.2 L296.5 11.0 Q297.2 12.0 296.8 11.3 L301.5 20.4 Q301.1 19.6 301.5 20.9 L302.5 24.0 Q302.5 24.0 302.5 24.5 L303.5 69.6 Q303.5 70.1 303.5 70.1 L306.5 78.3 Q306.8 79.3 306.5 78.8 L311.3 84.8 Q311.3 84.8 311.7 85.2 L313.8 87.3 Q313.8 87.3 314.2 87.5 L321.4 90.9 Q322.4 91.4 321.7 91.2 L327.7 92.5 Q327.6 92.5 328.2 92.5 L391.2 93.7 Q390.8 93.7 391.5 94.0 L399.4 97.9 Q399.0 97.7 399.8 98.3 L403.3 100.8 Q403.5 100.9 403.6 101.1 L405.7 104.2 Q406.4 105.2 406.1 104.6 L409.5 111.7 Q409.6 111.8 409.6 112.1 L411.5 120.4 Q411.5 120.3 411.5 120.9 L412.5 155.0 Q412.5 155.4 412.5 155.5 L413.5 159.5 Q413.7 160.2 413.5 160.0 L418.5 167.0 Q419.3 168.2 418.5 167.5 L421.6 170.1 Q422.5 170.8 422.0 170.5 L425.8 173.3 Q425.9 173.4 426.2 173.5 L432.3 175.8 Q433.6 176.3 432.6 176.1 L441.5 177.5 Q441.8 177.5 442.0 177.5 L447.1 176.5 Q447.3 176.5 447.6 176.5 L464.3 178.5 Q465.0 178.6 464.8 178.5 L471.1 181.6 Q471.1 181.6 471.4 181.9 L476.7 187.2 Q477.1 187.6 477.1 187.6 L479.2 190.7 Q479.6 191.3 479.5 191.1 L481.7 197.2 Q482.2 198.6 482.0 197.5 L482.5 200.8 Q482.5 200.8 482.5 201.3 L482.4 297.1 Q482.4 296.5 482.0 297.5 L479.9 303.6 Q480.0 303.2 479.5 304.0 L477.8 306.7 Q477.7 306.9 477.5 307.1 L474.9 310.6 Q474.8 310.8 474.6 310.9 L466.4 316.5 Q466.6 316.4 465.9 316.6 L462.8 317.5 Q465.1 316.8 462.3 317.5 L458.2 318.5 Q458.3 318.5 457.7 318.5 L432.6 319.5 Q432.1 319.5 432.1 319.5 L430.1 320.5 Q431.0 320.0 429.7 320.8 L422.4 325.1 Q422.4 325.1 422.1 325.4 L418.3 329.2 Q417.9 329.6 417.9 329.6 L413.5 336.3 Q413.9 335.7 413.5 336.8 L411.5 342.5 Q411.5 342.4 411.5 343.0 L410.5 385.0 Q410.5 385.6 410.5 385.5 L407.5 393.8 Q407.4 394.1 407.3 394.2 L402.7 399.8 Q402.5 400.1 402.3 400.2 L396.1 404.4 Q396.3 404.3 395.6 404.5 L391.7 405.8 Q390.0 406.4 391.3 406.2 L370.7 409.5 Q369.9 409.6 370.2 409.5 L366.0 411.5 Q366.0 411.5 365.7 411.8 L360.4 417.1 Q360.0 417.5 360.0 417.5 L356.5 422.6 Q356.8 422.2 356.5 423.0 L355.4 426.1 Q354.7 428.1 355.0 426.5 L353.5 433.8 Q353.5 433.8 353.5 434.3 L352.5 476.9 Q352.5 477.5 352.5 477.4 L351.5 481.5 Q351.3 482.5 351.5 482.0 L348.3 488.2 Q348.3 488.2 348.0 488.5 L343.7 492.8 Q343.4 493.1 343.4 493.1 L338.3 496.5 Q338.2 496.5 337.8 496.7 L334.8 497.7 Q331.7 498.8 334.4 498.1 L330.4 499.1 Q329.0 499.5 330.0 499.5 ZM258.4 360.5 Q261.0 359.5 258.9 360.5 L261.0 359.5 Q261.0 359.5 261.3 359.2 L265.6 354.9 Q265.9 354.6 265.9 354.6 L268.0 351.5 Q268.8 350.4 268.4 351.1 L269.5 349.0 Q269.4 349.2 269.5 348.6 L270.5 342.5 Q270.5 342.5 270.5 342.0 L270.5 284.0 Q270.5 281.6 272.8 281.5 L341.7 279.8 Q341.5 279.8 342.0 279.5 L347.2 276.3 Q347.2 276.3 347.6 275.9 L349.0 274.5 Q349.3 274.2 349.3 274.2 L351.4 271.1 Q351.9 270.4 351.8 270.7 L353.9 264.6 Q354.3 263.5 354.3 264.2 L354.5 258.8 Q354.5 258.4 354.5 258.3 L353.7 255.2 Q353.6 255.1 353.5 254.7 L351.5 249.6 Q351.1 248.6 351.5 249.1 L347.3 243.8 Q347.1 243.6 346.9 243.5 L345.6 243.1 Q347.0 243.5 345.2 242.7 L338.1 239.5 Q337.1 239.1 337.7 239.2 L334.5 238.5 Q334.5 238.5 334.0 238.5 L273.0 238.5 Q270.6 238.5 270.5 236.2 L268.5 169.5 Q268.5 169.0 268.5 169.0 L266.7 166.2 Q267.3 167.2 266.4 165.9 L263.5 162.0 Q263.4 161.8 263.2 161.7 L260.1 159.6 Q259.4 159.1 259.7 159.2 L253.6 157.1 Q252.5 156.7 253.2 156.7 L247.8 156.5 Q247.4 156.5 247.3 156.5 L244.2 157.3 Q244.3 157.3 243.7 157.5 L238.6 159.5 Q237.7 159.8 238.1 159.5 L235.9 161.6 Q235.9 161.6 235.6 161.9 L231.7 165.8 Q231.7 165.8 231.5 166.2 L229.2 171.3 Q228.8 172.3 228.9 171.6 L228.5 174.0 Q228.5 174.0 228.5 174.5 L228.5 236.0 Q228.5 238.5 226.6 238.5 L225.6 238.5 Q225.1 238.5 225.1 238.5 L161.0 239.5 Q160.5 239.5 160.5 239.5 L153.3 242.5 Q152.8 242.7 152.8 242.7 L151.4 244.1 Q151.1 244.4 151.1 244.4 L146.5 250.6 Q146.7 250.2 146.5 251.0 L145.4 254.1 Q144.8 255.7 145.0 254.5 L144.5 257.7 Q144.5 257.8 144.5 258.2 L144.7 265.2 Q144.6 264.6 145.0 265.5 L146.5 269.4 Q147.4 271.9 146.5 269.9 L147.5 272.0 Q147.5 272.0 147.8 272.3 L152.1 276.6 Q152.4 276.9 152.4 276.9 L155.6 279.1 Q156.2 279.5 155.9 279.4 L160.0 280.5 Q164.3 281.6 160.3 280.8 L163.6 281.5 Q163.6 281.5 164.1 281.5 L225.1 281.5 Q226.6 281.5 226.6 281.5 L227.4 281.9 Q227.2 281.8 227.8 284.3 L228.5 287.5 Q228.5 287.4 228.5 288.0 L228.8 347.3 Q228.8 346.7 229.2 347.7 L230.2 350.7 Q230.2 350.7 230.5 351.1 L233.8 356.3 Q233.9 356.5 234.1 356.6 L236.9 358.5 Q237.2 358.7 237.3 358.8 L241.4 360.9 Q242.6 361.5 241.7 361.2 L245.7 362.5 Q245.7 362.5 246.2 362.5 L251.7 362.5 Q252.2 362.5 252.2 362.5 L254.1 362.4 Q253.4 362.4 254.5 362.0 Z"/></svg>
          </span>
          <div class="sce-welcome-head-text">
            <p class="sce-welcome-eyebrow">JOUW PERSOONLIJKE START</p>
            <h2 class="sce-welcome-title" id="sce-welcome-title">${TITLE}</h2>
            <p class="sce-welcome-version">versie ${version()} <span>· klaar in ongeveer één minuut</span></p>
          </div>
        </div>

        <p class="sce-welcome-body">${BODY.replace('{version}', `<b>${version()}</b>`)}</p>
        <ul class="sce-welcome-points">
          <li><span aria-hidden="true">✓</span><div><b>Alles op jouw manier</b><small>Kies de cijferpagina, menu-indeling en planning die bij je passen.</small></div></li>
          <li><span aria-hidden="true">✓</span><div><b>Je gegevens blijven van jou</b><small>Je keuzes en lokale cijferaanpassingen blijven in Som++.</small></div></li>
          <li><span aria-hidden="true">✓</span><div><b>Later altijd aan te passen</b><small>Je vindt alle keuzes terug in Instellingen.</small></div></li>
        </ul>

        <p class="sce-welcome-sign" data-role="welcome-sign">
          <span class="sce-welcome-sign-name">${SIGN}</span>
          <span class="sce-welcome-sign-role">de bedenkers van Som++</span>
        </p>

        <div class="sce-setup" data-role="setup">
          <div class="sce-setup-progress">
            <div class="sce-setup-progress-top"><span data-role="setup-step-label">STAP 1 VAN 5</span><span>JE KUNT DIT LATER WIJZIGEN</span></div>
            <ol class="sce-setup-step-list" aria-label="Setupstappen">
              <li data-step-indicator="0"><span>1</span><small>Import</small></li>
              <li data-step-indicator="1"><span>2</span><small>Weergave</small></li>
              <li data-step-indicator="2"><span>3</span><small>Cijfers</small></li>
              <li data-step-indicator="3"><span>4</span><small>Menu</small></li>
              <li data-step-indicator="4"><span>5</span><small>Planner</small></li>
            </ol>
            <i><b data-role="setup-progress"></b></i>
          </div>
          <section class="sce-setup-page" data-step="0">
            <h3>Maak Som++ eigen</h3><p>Importeer desgewenst je instellingen of een themapack. Je kunt dit ook later doen.</p>
            <div class="sce-welcome-actions">
              <button type="button" class="sce-welcome-btn sce-welcome-btn--primary" data-act="welcome-import-settings"><span class="sce-welcome-btn-title">Instellingen importeren</span><span class="sce-welcome-btn-hint">Een instellingenbestand (.json)</span></button>
              <button type="button" class="sce-welcome-btn" data-act="welcome-import-pack"><span class="sce-welcome-btn-title">Themapack importeren</span><span class="sce-welcome-btn-hint">Een themapack (.zip)</span></button>
            </div>
            <aside class="sce-setup-compat-warning" role="note" data-testid="old-mod-warning">
              <strong>Let op: oude Somtoday Mod</strong>
              <span>Verwijder de oude Somtoday Mod-extensie of schakel die uit. Twee mods tegelijk kunnen problemen veroorzaken.</span>
            </aside>
          </section>
          <section class="sce-setup-page" data-step="1" hidden>
            <h3>Cijferconfiguratie</h3><p>Kies hoe je de cijfers wilt bekijken; dit kun je altijd wijzigen.</p>
            <fieldset class="sce-setup-choice-group">
              <legend>Cijferpagina</legend>
              <label class="sce-setup-option"><input type="radio" name="sce-cijfers-ui" data-setting="cijfersUi" value="vakcijfers" checked><span class="sce-setup-option-text"><b>Vakcijfers en Overzicht</b><small>Je cijfers per vak, met een persoonlijk overzicht.</small></span></label>
              <label class="sce-setup-option"><input type="radio" name="sce-cijfers-ui" data-setting="cijfersUi" value="vakgemiddelde"><span class="sce-setup-option-text"><b>Klassiek gemiddelde</b><small>Een rustige pagina met je gemiddelde centraal.</small></span></label>
            </fieldset>
            <div class="sce-setup-choice-preview" data-role="cijfers-preview" aria-live="polite"><b>Vakcijfers en Overzicht</b><span>Je ziet je cijfers per vak, met een persoonlijk Overzicht erbij.</span></div>
            <label class="sce-setup-choice"><input type="checkbox" data-setting="koersMeetellen" checked> <span>SOMtoday-status “op koers” laten meetellen</span></label>
          </section>
          <section class="sce-setup-page" data-step="2" hidden>
            <h3>Hoe werken cijfers op jouw school?</h3><p>Stel hier in welk cijfer letters en taalniveaus op jouw school voorstellen. De waarden tellen mee in gemiddelden en Vakcijfers; je kunt ze later altijd aanpassen.</p>
            <div class="sce-grade-values" data-role="grade-values">
              <label><span><b>A1</b><small>ERK-niveau</small></span><input type="text" inputmode="decimal" data-grade-letter="A1" value="3,0"></label>
              <label><span><b>A2</b><small>ERK-niveau</small></span><input type="text" inputmode="decimal" data-grade-letter="A2" value="5,0"></label>
              <label><span><b>B1</b><small>ERK-niveau</small></span><input type="text" inputmode="decimal" data-grade-letter="B1" value="6,5"></label>
              <label><span><b>B2</b><small>ERK-niveau</small></span><input type="text" inputmode="decimal" data-grade-letter="B2" value="7,5"></label>
              <label><span><b>C1</b><small>ERK-niveau</small></span><input type="text" inputmode="decimal" data-grade-letter="C1" value="8,5"></label>
              <label><span><b>C2</b><small>ERK-niveau</small></span><input type="text" inputmode="decimal" data-grade-letter="C2" value="9,5"></label>
              <label><span><b>O</b><small>Onvoldoende</small></span><input type="text" inputmode="decimal" data-grade-letter="O" value="4,0"></label>
              <label><span><b>V</b><small>Voldoende</small></span><input type="text" inputmode="decimal" data-grade-letter="V" value="6,8"></label>
              <label><span><b>G</b><small>Goed</small></span><input type="text" inputmode="decimal" data-grade-letter="G" value="8,5"></label>
              <label><span><b>ZG</b><small>Zeer goed</small></span><input type="text" inputmode="decimal" data-grade-letter="ZG" value="9,5"></label>
              <label><span><b>1F</b><small>Referentieniveau</small></span><input type="text" inputmode="decimal" data-grade-letter="1F" value="4,5"></label>
              <label><span><b>2F</b><small>Referentieniveau</small></span><input type="text" inputmode="decimal" data-grade-letter="2F" value="5,5"></label>
              <label><span><b>3F</b><small>Referentieniveau</small></span><input type="text" inputmode="decimal" data-grade-letter="3F" value="7,0"></label>
              <label><span><b>4F</b><small>Referentieniveau</small></span><input type="text" inputmode="decimal" data-grade-letter="4F" value="8,5"></label>
            </div>
          </section>
          <section class="sce-setup-page" data-step="3" hidden>
            <h3>Kies je menu-layout</h3><p>Probeer een indeling uit. De voorbeeldkaart verandert meteen.</p>
            <div class="sce-setup-layout-options" role="radiogroup" aria-label="Menu-layout">
              <label class="sce-setup-layout-option"><input type="radio" name="sce-layout" data-setting="layoutStand" value="zwevend" checked><span class="sce-setup-layout-icon" aria-hidden="true">▰</span><span><b>Zwevend</b><small>Compact menu onderin</small></span></label>
              <label class="sce-setup-layout-option"><input type="radio" name="sce-layout" data-setting="layoutStand" value="mini"><span class="sce-setup-layout-icon" aria-hidden="true">◧</span><span><b>Mini</b><small>Klein uitklapmenu</small></span></label>
              <label class="sce-setup-layout-option"><input type="radio" name="sce-layout" data-setting="layoutStand" value="origineel"><span class="sce-setup-layout-icon" aria-hidden="true">▤</span><span><b>Bovenbalk</b><small>Menu bovenaan</small></span></label>
              <label class="sce-setup-layout-option"><input type="radio" name="sce-layout" data-setting="layoutStand" value="zij-links"><span class="sce-setup-layout-icon" aria-hidden="true">◧</span><span><b>Sidebar links</b><small>Menu links in beeld</small></span></label>
              <label class="sce-setup-layout-option"><input type="radio" name="sce-layout" data-setting="layoutStand" value="zij-rechts"><span class="sce-setup-layout-icon" aria-hidden="true">◨</span><span><b>Sidebar rechts</b><small>Menu rechts in beeld</small></span></label>
            </div>
            <div class="sce-setup-preview" data-role="layout-preview"><span>Som++</span><b>Rooster　 Cijfers　 Planner</b></div>
          </section>
          <section class="sce-setup-page" data-step="4" hidden>
            <h3>Hoe wil je plannen?</h3><p>Kies je startweergave van de Studiewijzer.</p>
            <label class="sce-setup-choice"><input type="radio" name="sce-start-view" value="planner" checked> Planner <small>taken plannen in een overzichtelijke planner</small></label>
            <label class="sce-setup-choice"><input type="radio" name="sce-start-view" value="normaal"> Normale Studiewijzer <small>de vertrouwde lijstweergave</small></label>
          </section>
          <div class="sce-setup-nav"><button type="button" class="sce-setup-skip" data-act="setup-skip">Overslaan</button><button type="button" class="sce-setup-back" data-act="setup-back" hidden>← Terug</button><span data-role="setup-message"></span><button type="button" class="sce-welcome-start" data-act="setup-next">Verder</button></div>
        </div>

        <div class="sce-welcome-ticker" data-role="welcome-ticker">
          <p class="sce-welcome-ticker-row" data-role="welcome-ticker-update">
            <span class="sce-welcome-ticker-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20.4 12a8.4 8.4 0 1 1-2.6-6.1"/><path d="M20.6 4.2v5.2h-5.2"/>
              </svg>
            </span>
            <span class="sce-welcome-ticker-text"><b>Vaak een update.</b> ${TICKER_UPDATE}</span>
          </p>
          <p class="sce-welcome-ticker-row" data-role="welcome-ticker-bug">
            <span class="sce-welcome-ticker-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                <rect x="7.6" y="7.6" width="8.8" height="11" rx="4.4"/><path d="M7.6 11.4H4.6M19.4 11.4h-3M7.6 15.2H4.6M19.4 15.2h-3M9.2 7.9 7.4 5.4M14.8 7.9l1.8-2.5M12 7.6V4.8"/>
              </svg>
            </span>
            <span class="sce-welcome-ticker-text">${TICKER_BUG}</span>
          </p>
        </div>

        <p class="sce-welcome-note" data-role="welcome-note" hidden></p>

        <input type="file" class="sce-welcome-file" data-role="welcome-file-settings" accept=".json,application/json" hidden>
        <input type="file" class="sce-welcome-file" data-role="welcome-file-pack" accept=".zip,application/zip" hidden>
      </div>`;

    /* ---- de meldingen binnen de kaart ---- */
    const note = overlay.querySelector('[data-role="welcome-note"]');
    const say = (text, kind) => {
      note.textContent = text;
      note.dataset.kind = kind || 'info';
      note.hidden = false;
    };

    const settingsInput = overlay.querySelector('[data-role="welcome-file-settings"]');
    const packInput = overlay.querySelector('[data-role="welcome-file-pack"]');

    /* ---- instellingen inlezen ---- */
    overlay.querySelector('[data-act="welcome-import-settings"]').addEventListener('click', () => {
      settingsInput.value = '';
      settingsInput.click();
    });
    settingsInput.addEventListener('change', async () => {
      const file = settingsInput.files && settingsInput.files[0];
      settingsInput.value = '';
      if (!file || busy) return;
      const io = window.__SCE_SET_IO__;
      if (!io) {
        say('De module voor instellingen is nog niet geladen. Probeer het zo nog eens.', 'error');
        return;
      }
      busy = true;
      say(`Bezig met inlezen: ${file.name}…`, 'busy');
      try {
        const result = await io.install(file);
        if (!result.ok) {
          say(result.message || 'Dit bestand konden we niet lezen.', 'error');
        } else {
          const how = io.count(result.data);
          say(`Gelukt: ${how.keys} instellingen uit ${how.groups} onderdelen staan erin. Klaar om te beginnen.`, 'ok');
        }
      } catch (err) {
        say(String((err && err.message) || err), 'error');
      }
      busy = false;
    });

    /* ---- themapack inlezen ---- */
    overlay.querySelector('[data-act="welcome-import-pack"]').addEventListener('click', () => {
      packInput.value = '';
      packInput.click();
    });
    packInput.addEventListener('change', async () => {
      const file = packInput.files && packInput.files[0];
      packInput.value = '';
      if (!file || busy) return;
      const packs = window.__SCE_PACKS__;
      if (!packs) {
        say('De themapack-module is nog niet geladen. Probeer het zo nog eens.', 'error');
        return;
      }
      busy = true;
      say(`Bezig met inlezen: ${file.name}…`, 'busy');
      try {
        const data = await packs.read(file);
        const { pack, warnings } = await packs.install(data);
        const extra = warnings && warnings.length ? ` Niet meegenomen: ${warnings.slice(0, 3).join(', ')}.` : '';
        say(`"${pack.name}" van ${pack.maker} is geïnstalleerd en toegepast.${extra}`, warnings && warnings.length ? 'warn' : 'ok');
      } catch (err) {
        say(String((err && err.message) || err), 'error');
      }
      busy = false;
    });

    /* ---- eerste-installatie setupwizard ---- */
    let step = 0;
    const pages = [...overlay.querySelectorAll('.sce-setup-page')];
    const stepLabel = overlay.querySelector('[data-role="setup-step-label"]');
    const progress = overlay.querySelector('[data-role="setup-progress"]');
    const back = overlay.querySelector('[data-act="setup-back"]');
    const next = overlay.querySelector('[data-act="setup-next"]');
    let setupSettingsLoaded = false;
    const paintRadioCards = () => {
      overlay.querySelectorAll('[data-setting][type="radio"]').forEach((field) => {
        const label = field.closest('label');
        if (label) label.classList.toggle('is-on', field.checked);
      });
    };
    const updateCijfersPreview = () => {
      const value = overlay.querySelector('[data-setting="cijfersUi"]:checked').value;
      const preview = overlay.querySelector('[data-role="cijfers-preview"]');
      preview.querySelector('b').textContent = value === 'vakgemiddelde' ? 'Klassiek gemiddelde' : 'Vakcijfers en Overzicht';
      preview.querySelector('span').textContent = value === 'vakgemiddelde'
        ? 'Een rustige cijferpagina met je gemiddelde centraal.'
        : 'Je cijfers per vak, met een persoonlijk Overzicht erbij.';
    };
    const loadSetupSettings = async () => {
      if (setupSettingsLoaded) return;
      const raw = await readState();
      const saved = (raw && raw.settings) || {};
      const settingFields = [...overlay.querySelectorAll('[data-setting]')];
      const settingKeys = [...new Set(settingFields.map((field) => field.dataset.setting))];
      settingKeys.forEach((key) => {
        if (!Object.prototype.hasOwnProperty.call(saved, key)) return;
        const fields = settingFields.filter((field) => field.dataset.setting === key);
        if (fields[0].type === 'radio') fields.forEach((field) => { field.checked = field.value === String(saved[key]); });
        else if (fields[0].type === 'checkbox') fields[0].checked = saved[key] === true;
      });
      if (Object.prototype.hasOwnProperty.call(saved, 'swUi')) {
        const planner = saved.swUi === 'nieuw' || saved.swUi === 'nieuw2';
        const startChoice = overlay.querySelector(`input[name="sce-start-view"][value="${planner ? 'planner' : 'normaal'}"]`);
        if (startChoice) startChoice.checked = true;
      }
      setupSettingsLoaded = true;
      updateCijfersPreview();
    };
    let gradeValuesLoaded = false;
    const loadGradeValues = async () => {
      if (gradeValuesLoaded) return;
      const raw = await readState();
      const letters = (raw && raw.gradeScale && raw.gradeScale.letters) || {};
      overlay.querySelectorAll('[data-grade-letter]').forEach((input) => {
        const saved = Number(letters[input.dataset.gradeLetter]);
        if (Number.isFinite(saved) && saved >= 1 && saved <= 10) input.value = String(saved).replace('.', ',');
      });
      gradeValuesLoaded = true;
    };
    const paintStep = () => {
      pages.forEach((page, index) => { page.hidden = index !== step; });
      stepLabel.textContent = `STAP ${step + 1} VAN ${pages.length}`;
      progress.style.width = `${((step + 1) / pages.length) * 100}%`;
      overlay.querySelectorAll('[data-step-indicator]').forEach((item) => {
        const index = Number(item.dataset.stepIndicator);
        item.classList.toggle('is-current', index === step);
        item.classList.toggle('is-complete', index < step);
        if (index === step) item.setAttribute('aria-current', 'step');
        else item.removeAttribute('aria-current');
      });
      back.hidden = step === 0;
      next.textContent = step === pages.length - 1 ? 'Aan de slag' : 'Verder';
      const layout = overlay.querySelector('[data-setting="layoutStand"]:checked').value;
      overlay.querySelector('[data-role="layout-preview"]').dataset.layout = layout;
      updateCijfersPreview();
      if (step === 2) loadGradeValues();
    };
    const saveSetup = async () => {
      await loadGradeValues();
      const patch = {};
      const settingFields = [...overlay.querySelectorAll('[data-setting]')];
      const settingKeys = [...new Set(settingFields.map((field) => field.dataset.setting))];
      settingKeys.forEach((key) => {
        const fields = settingFields.filter((field) => field.dataset.setting === key);
        if (fields[0].type === 'radio') {
          const selected = fields.find((field) => field.checked);
          if (selected) patch[key] = selected.value;
        } else if (fields[0].type === 'checkbox') patch[key] = fields[0].checked;
      });
      patch.swUi = overlay.querySelector('input[name="sce-start-view"]:checked').value === 'planner' ? 'nieuw2' : 'origineel';
      const raw = await readState();
      const gradeLetters = {};
      overlay.querySelectorAll('[data-grade-letter]').forEach((input) => {
        const value = Number(input.value.trim().replace(',', '.'));
        if (Number.isFinite(value) && value >= 1 && value <= 10) {
          gradeLetters[input.dataset.gradeLetter] = Math.round(value * 10) / 10;
        }
      });
      const oldScale = (raw && raw.gradeScale) || {};
      const merged = {
        ...(raw || {}),
        settings: { ...((raw && raw.settings) || {}), ...patch },
        gradeScale: { ...oldScale, letters: { ...(oldScale.letters || {}), ...gradeLetters } },
      };
      writeState(merged);
      document.dispatchEvent(new CustomEvent('sce:settings', { detail: { key: 'setup', value: patch } }));
    };
    overlay.querySelectorAll('[data-setting="layoutStand"]').forEach((field) => field.addEventListener('change', () => { paintRadioCards(); paintStep(); }));
    overlay.querySelectorAll('[data-setting="cijfersUi"]').forEach((field) => field.addEventListener('change', () => { paintRadioCards(); updateCijfersPreview(); }));
    paintRadioCards();
    overlay.querySelector('[data-act="setup-skip"]').addEventListener('click', () => hide('skipped'));
    back.addEventListener('click', () => { step = Math.max(0, step - 1); paintStep(); });
    next.addEventListener('click', async () => {
      if (step < pages.length - 1) {
        if (step === 0) await loadSetupSettings();
        if (step === 1) await loadGradeValues();
        step += 1; paintStep(); return;
      }
      await saveSetup(); hide('setup-complete');
    });
    paintStep();

    /* ---- sluiten ---- */
    const close = (how) => hide(how);
    overlay.querySelector('[data-act="welcome-close"]').addEventListener('click', () => close('x'));
    overlay.addEventListener('mousedown', (ev) => {
      if (ev.target === overlay) close('backdrop');
    });
    return overlay;
  }

  function onKey(ev) {
    if (ev.key === 'Escape' && card) {
      ev.stopPropagation();
      hide('escape');
    }
  }

  function show(options) {
    if (card) return card;
    if (!document.body) return null;
    card = build();
    document.body.appendChild(card);
    document.documentElement.dataset.sceWelcome = '1';
    document.addEventListener('keydown', onKey, true);
    /* de kaart zelf krijgt de focus: geen blauwe ring meteen bij het openen,
       maar met Tab kom je wel bij de knoppen */
    const box = card.querySelector('.sce-welcome-card');
    if (box && !(options && options.quiet)) box.focus({ preventScroll: true });
    return card;
  }

  function hide(how) {
    if (!card) return;
    document.removeEventListener('keydown', onKey, true);
    const node = card;
    card = null;
    node.dataset.leaving = '1';
    delete document.documentElement.dataset.sceWelcome;
    window.setTimeout(() => node.remove(), 160);
    markSeen(how);
  }

  /* ---------------------------------------------------------------- */
  /* wanneer vanzelf?                                                 */
  /* ---------------------------------------------------------------- */

  let checked = false;

  async function maybeShow() {
    if (checked || card) return;
    checked = true;
    /* in een iframe of op een lege pagina niets doen */
    if (window.top !== window.self) return;
    if (await seen()) return;
    /* niet meteen bovenop een pagina die nog aan het laden is */
    const wait = document.readyState === 'complete' ? 0 : SHOW_AFTER;
    window.setTimeout(() => {
      if (!card) show();
    }, wait);
  }

  function boot() {
    maybeShow();
    /* de eerste keer kan de opslag nog leeg zijn terwijl een andere module
       hem net vult; één rustige herkansing is genoeg */
    window.setTimeout(() => {
      if (!card && !checked) maybeShow();
    }, 2500);
  }

  window.__SCE_WELCOME__ = {
    version: version,
    text: () =>
      `${BODY.replace('{version}', version())} ${plain(TICKER_UPDATE)} ${plain(TICKER_BUG)} ${SIGN}`.replace('&amp;', '&'),
    body: () => BODY.replace('{version}', version()),
    sign: () => SIGN.replace('&amp;', '&'),
    /* de twee regels over updates en bugs, als platte tekst */
    ticker: () => ({ update: plain(TICKER_UPDATE), bug: plain(TICKER_BUG), issues: ISSUES_URL }),
    show: () => show({ quiet: true }),
    hide,
    seen,
    forget,
    reset: async () => {
      await forget();
      checked = false;
      hide('reset');
      show({ quiet: true });
    },
    isOpen: () => !!card,
    element: () => card,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
