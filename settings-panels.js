/* =====================================================================
   SOMtoday — de nieuwe instellingen-tabbladen (content script)

   Dit bestand tekent de vijf tabbladen die er in 4.0 bij kwamen:

     Achtergrond  foto's, GIF's, video's (tot 40 s) en een diavoorstelling
                  met een eigen duur per beeld, plus filters en dimlaag;
     Thema        primaire en secundaire kleur, allebei ook als gradiënt,
                  met een rij thema's die je in één klik zet;
     Extra        titel, je eigen naam, nicknames, profielfoto, eigen CSS en
                  de spelletjes uit Somtoday Mod;
     Exporteren   de export van ExportToday (cijfers, berichten,
                  studiemateriaal, inleveropdrachten);
     Info         wie dit gemaakt heeft, de licentie en de vrijwaring.

   De instellingen zelf staan in `sceState.mod` (zie mod.js) en
   `sceState.settings` (de schakelaars uit settings.js). Elk tabblad tekent
   zichzelf en gebruikt dezelfde rij-, schakelaar- en schuifjesklassen als
   de bestaande instellingen, zodat het één geheel blijft.
   ===================================================================== */
(() => {
  'use strict';

  if (window.__SCE_SET_PANELS__) return;
  window.__SCE_SET_PANELS__ = true;

  /* Het adres van onze GitHub-Issues-pagina staat op één plek: settings.js
     zet `window.__SCE_LINKS__`. Leeg = de knop zegt eerlijk dat de link nog
     volgt, in plaats van naar niets te wijzen. */
  const issuesUrl = () => String((window.__SCE_LINKS__ && window.__SCE_LINKS__.issues) || '');

  /* Dit bestand en settings.js zijn twee losse content scripts. Chrome zet ze
     normaal in de volgorde van de manifest neer, maar daar kun je niet op
     bouwen: wacht dus tot het instellingen-script zich heeft gemeld en meld
     onze tabbladen daarna aan. Zo blijven ze ook staan als settings.js later
     pas klaar is. */
  function boot(attempt) {
    const api = window.__SCE_SET__;
    if (!api || !api.register) {
      if (attempt < 400) setTimeout(() => boot(attempt + 1), 25);
      return;
    }
    init(api);
  }

  function init(api) {
  const mod = () => window.__SCE_MOD__ || null;

  /* ------------------------------------------------------------------ */
  /* de kleine plaatjes (bovenaan, zodat elke tekening ze al heeft)                                                 */
  /* ------------------------------------------------------------------ */

  const ICONS = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>',
    trash:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6l1 2h4v2H4V5h4zm-3 6h12l-1 12H7zm3 2v8h2v-8zm4 0v8h2v-8z"/></svg>',
    user: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5z"/></svg>',
    pack: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 3 6.7v10.6L12 22l9-4.7V6.7zm0 2.3 6.4 3.4L12 11.1 5.6 7.7zM5 9.4l6 3.2v6.9l-6-3.2zm8 10.1v-6.9l6-3.2v6.9z"/></svg>',
    download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 3h2v9.2l3.3-3.3 1.4 1.4L12 16 6.3 10.3l1.4-1.4L11 12.2zM5 18h14v2H5z"/></svg>',
    upload: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l5.7 5.7-1.4 1.4L13 6.8V16h-2V6.8L7.7 10.1 6.3 8.7zM5 18h14v2H5z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 17.5-5-5 1.4-1.4 3.6 3.6 8-8L19 8.1z"/></svg>',
    /* hetzelfde merkteken als in de popup en het app-icoon: één plus */
    logo:
      '<svg viewBox="0 0 500 500" fill-rule="evenodd" aria-hidden="true">' +
      '<path d="M290.0 499.5 Q289.5 499.5 289.5 499.5 L285.4 498.5 Q283.6 498.1 284.9 498.5 L277.5 496.0 Q277.6 496.0 277.1 495.6 L272.2 491.7 Q271.9 491.5 271.9 491.4 L270.4 488.9 Q266.2 481.7 270.1 488.6 L266.2 481.7 Q265.7 480.9 265.8 481.3 L264.5 475.4 Q264.5 475.4 264.5 474.9 L263.5 419.3 Q263.5 418.8 263.5 418.8 L262.5 415.7 Q262.2 414.9 262.5 415.2 L260.5 413.0 Q259.1 411.5 260.5 412.5 L258.5 411.0 Q257.8 410.4 258.1 410.6 L253.6 408.1 Q252.9 407.7 253.3 407.8 L250.9 407.5 Q250.9 407.5 250.4 407.5 L247.9 407.5 Q247.4 407.5 247.4 407.5 L243.8 408.5 Q242.6 408.8 243.3 408.5 L241.2 409.5 Q240.8 409.7 240.8 409.7 L239.4 411.1 Q239.0 411.5 239.0 411.5 L236.9 414.6 Q236.4 415.3 236.6 414.9 L235.5 418.0 Q235.9 416.8 235.5 418.5 L234.5 422.6 Q234.5 422.5 234.5 423.1 L233.5 477.2 Q233.5 477.7 233.5 477.7 L232.5 481.8 Q232.5 481.9 232.3 482.2 L228.1 489.4 Q228.0 489.5 227.7 489.8 L222.2 494.5 Q222.5 494.2 221.8 494.7 L217.9 497.5 Q218.3 497.2 217.4 497.5 L210.7 499.5 Q210.7 499.5 210.2 499.5 L170.7 499.5 Q170.2 499.5 170.2 499.5 L166.1 498.5 Q165.1 498.3 165.6 498.5 L158.6 495.1 Q158.7 495.1 158.2 494.7 L152.6 490.1 Q152.3 489.9 152.3 489.8 L149.1 484.6 Q148.4 483.6 148.7 484.2 L147.5 481.2 Q147.2 480.6 147.3 480.8 L145.5 473.5 Q145.5 473.6 145.5 473.0 L145.2 429.7 Q145.2 430.4 144.8 429.3 L142.7 423.2 Q142.6 422.9 142.5 422.8 L139.2 417.7 Q139.2 417.7 138.8 417.3 L133.5 412.0 Q133.1 411.6 133.1 411.6 L131.1 410.6 Q131.5 410.8 130.6 410.5 L123.6 408.1 Q122.1 407.6 123.3 407.8 L106.7 405.5 Q106.0 405.4 106.2 405.5 L98.5 401.0 Q185.3 451.7 98.2 400.7 L95.8 399.3 Q95.7 399.3 95.5 398.9 L92.2 393.7 Q91.5 392.6 91.9 393.4 L89.5 388.4 Q89.5 388.4 89.4 387.9 L87.5 379.7 Q87.5 379.7 87.5 379.2 L86.6 341.1 Q86.6 340.8 86.5 340.6 L85.5 336.5 Q85.3 335.6 85.5 336.0 L83.4 331.9 Q83.4 331.9 83.0 331.5 L78.5 327.0 Q78.1 326.6 78.1 326.6 L71.3 321.5 Q71.2 321.5 70.8 321.3 L67.8 320.3 Q66.5 319.8 67.4 319.9 L32.3 316.5 Q32.0 316.5 31.9 316.4 L25.6 312.1 Q25.5 312.0 25.3 311.8 L21.5 307.3 Q23.1 309.3 21.4 306.9 L18.6 303.1 Q18.8 303.3 18.5 302.6 L17.1 298.6 Q16.8 297.6 16.8 298.3 L15.5 205.8 Q15.5 205.3 15.5 205.3 L17.1 197.4 Q16.3 201.2 17.4 197.1 L18.5 193.0 Q18.4 193.2 18.8 192.7 L23.1 186.4 Q23.2 186.2 23.4 186.1 L26.9 183.5 Q27.0 183.4 27.3 183.2 L33.2 179.5 Q32.6 179.9 33.7 179.5 L39.4 177.5 Q39.3 177.5 39.9 177.5 L68.1 175.5 Q68.6 175.5 68.6 175.5 L75.6 171.9 Q75.1 172.2 75.9 171.6 L79.4 169.1 Q79.6 168.9 79.8 168.7 L84.0 162.5 Q84.4 161.9 84.4 162.1 L85.5 158.1 Q91.4 137.4 85.8 157.7 L87.5 151.4 Q87.5 151.5 87.5 150.9 L88.5 115.8 Q88.5 115.3 88.5 115.3 L90.5 109.2 Q90.8 108.2 90.5 108.7 L93.9 103.6 Q93.9 103.6 94.3 103.2 L99.6 97.9 Q99.9 97.6 99.9 97.6 L104.1 95.5 Q102.9 96.1 104.6 95.5 L110.2 93.5 Q110.2 93.5 110.7 93.5 L174.9 91.5 Q175.5 91.5 175.4 91.5 L183.5 88.0 Q183.3 88.1 183.8 87.7 L189.4 83.1 Q189.7 82.9 189.8 82.7 L193.5 77.7 Q193.2 78.1 193.5 77.2 L194.5 74.1 Q195.1 72.3 194.7 73.8 L196.5 66.5 Q196.5 66.5 196.5 66.0 L196.9 22.6 Q196.9 23.4 197.2 22.3 L199.5 15.2 Q199.6 15.0 199.7 14.8 L201.8 11.7 Q201.8 11.7 202.2 11.3 L208.6 4.9 Q208.9 4.6 208.9 4.6 L211.0 3.5 Q246.9 -15.0 211.5 3.5 L217.2 0.5 Q217.2 0.5 217.7 0.5 L270.8 -0.5 Q271.2 -0.5 271.3 -0.5 L281.9 0.5 Q281.6 0.5 282.3 0.8 L286.1 2.5 Q287.5 3.2 286.6 2.5 L294.4 7.9 Q294.6 8.0 294.7 8.2 L296.5 11.0 Q297.2 12.0 296.8 11.3 L301.5 20.4 Q301.1 19.6 301.5 20.9 L302.5 24.0 Q302.5 24.0 302.5 24.5 L303.5 69.6 Q303.5 70.1 303.5 70.1 L306.5 78.3 Q306.8 79.3 306.5 78.8 L311.3 84.8 Q311.3 84.8 311.7 85.2 L313.8 87.3 Q313.8 87.3 314.2 87.5 L321.4 90.9 Q322.4 91.4 321.7 91.2 L327.7 92.5 Q327.6 92.5 328.2 92.5 L391.2 93.7 Q390.8 93.7 391.5 94.0 L399.4 97.9 Q399.0 97.7 399.8 98.3 L403.3 100.8 Q403.5 100.9 403.6 101.1 L405.7 104.2 Q406.4 105.2 406.1 104.6 L409.5 111.7 Q409.6 111.8 409.6 112.1 L411.5 120.4 Q411.5 120.3 411.5 120.9 L412.5 155.0 Q412.5 155.4 412.5 155.5 L413.5 159.5 Q413.7 160.2 413.5 160.0 L418.5 167.0 Q419.3 168.2 418.5 167.5 L421.6 170.1 Q422.5 170.8 422.0 170.5 L425.8 173.3 Q425.9 173.4 426.2 173.5 L432.3 175.8 Q433.6 176.3 432.6 176.1 L441.5 177.5 Q441.8 177.5 442.0 177.5 L447.1 176.5 Q447.3 176.5 447.6 176.5 L464.3 178.5 Q465.0 178.6 464.8 178.5 L471.1 181.6 Q471.1 181.6 471.4 181.9 L476.7 187.2 Q477.1 187.6 477.1 187.6 L479.2 190.7 Q479.6 191.3 479.5 191.1 L481.7 197.2 Q482.2 198.6 482.0 197.5 L482.5 200.8 Q482.5 200.8 482.5 201.3 L482.4 297.1 Q482.4 296.5 482.0 297.5 L479.9 303.6 Q480.0 303.2 479.5 304.0 L477.8 306.7 Q477.7 306.9 477.5 307.1 L474.9 310.6 Q474.8 310.8 474.6 310.9 L466.4 316.5 Q466.6 316.4 465.9 316.6 L462.8 317.5 Q465.1 316.8 462.3 317.5 L458.2 318.5 Q458.3 318.5 457.7 318.5 L432.6 319.5 Q432.1 319.5 432.1 319.5 L430.1 320.5 Q431.0 320.0 429.7 320.8 L422.4 325.1 Q422.4 325.1 422.1 325.4 L418.3 329.2 Q417.9 329.6 417.9 329.6 L413.5 336.3 Q413.9 335.7 413.5 336.8 L411.5 342.5 Q411.5 342.4 411.5 343.0 L410.5 385.0 Q410.5 385.6 410.5 385.5 L407.5 393.8 Q407.4 394.1 407.3 394.2 L402.7 399.8 Q402.5 400.1 402.3 400.2 L396.1 404.4 Q396.3 404.3 395.6 404.5 L391.7 405.8 Q390.0 406.4 391.3 406.2 L370.7 409.5 Q369.9 409.6 370.2 409.5 L366.0 411.5 Q366.0 411.5 365.7 411.8 L360.4 417.1 Q360.0 417.5 360.0 417.5 L356.5 422.6 Q356.8 422.2 356.5 423.0 L355.4 426.1 Q354.7 428.1 355.0 426.5 L353.5 433.8 Q353.5 433.8 353.5 434.3 L352.5 476.9 Q352.5 477.5 352.5 477.4 L351.5 481.5 Q351.3 482.5 351.5 482.0 L348.3 488.2 Q348.3 488.2 348.0 488.5 L343.7 492.8 Q343.4 493.1 343.4 493.1 L338.3 496.5 Q338.2 496.5 337.8 496.7 L334.8 497.7 Q331.7 498.8 334.4 498.1 L330.4 499.1 Q329.0 499.5 330.0 499.5 ZM258.4 360.5 Q261.0 359.5 258.9 360.5 L261.0 359.5 Q261.0 359.5 261.3 359.2 L265.6 354.9 Q265.9 354.6 265.9 354.6 L268.0 351.5 Q268.8 350.4 268.4 351.1 L269.5 349.0 Q269.4 349.2 269.5 348.6 L270.5 342.5 Q270.5 342.5 270.5 342.0 L270.5 284.0 Q270.5 281.6 272.8 281.5 L341.7 279.8 Q341.5 279.8 342.0 279.5 L347.2 276.3 Q347.2 276.3 347.6 275.9 L349.0 274.5 Q349.3 274.2 349.3 274.2 L351.4 271.1 Q351.9 270.4 351.8 270.7 L353.9 264.6 Q354.3 263.5 354.3 264.2 L354.5 258.8 Q354.5 258.4 354.5 258.3 L353.7 255.2 Q353.6 255.1 353.5 254.7 L351.5 249.6 Q351.1 248.6 351.5 249.1 L347.3 243.8 Q347.1 243.6 346.9 243.5 L345.6 243.1 Q347.0 243.5 345.2 242.7 L338.1 239.5 Q337.1 239.1 337.7 239.2 L334.5 238.5 Q334.5 238.5 334.0 238.5 L273.0 238.5 Q270.6 238.5 270.5 236.2 L268.5 169.5 Q268.5 169.0 268.5 169.0 L266.7 166.2 Q267.3 167.2 266.4 165.9 L263.5 162.0 Q263.4 161.8 263.2 161.7 L260.1 159.6 Q259.4 159.1 259.7 159.2 L253.6 157.1 Q252.5 156.7 253.2 156.7 L247.8 156.5 Q247.4 156.5 247.3 156.5 L244.2 157.3 Q244.3 157.3 243.7 157.5 L238.6 159.5 Q237.7 159.8 238.1 159.5 L235.9 161.6 Q235.9 161.6 235.6 161.9 L231.7 165.8 Q231.7 165.8 231.5 166.2 L229.2 171.3 Q228.8 172.3 228.9 171.6 L228.5 174.0 Q228.5 174.0 228.5 174.5 L228.5 236.0 Q228.5 238.5 226.6 238.5 L225.6 238.5 Q225.1 238.5 225.1 238.5 L161.0 239.5 Q160.5 239.5 160.5 239.5 L153.3 242.5 Q152.8 242.7 152.8 242.7 L151.4 244.1 Q151.1 244.4 151.1 244.4 L146.5 250.6 Q146.7 250.2 146.5 251.0 L145.4 254.1 Q144.8 255.7 145.0 254.5 L144.5 257.7 Q144.5 257.8 144.5 258.2 L144.7 265.2 Q144.6 264.6 145.0 265.5 L146.5 269.4 Q147.4 271.9 146.5 269.9 L147.5 272.0 Q147.5 272.0 147.8 272.3 L152.1 276.6 Q152.4 276.9 152.4 276.9 L155.6 279.1 Q156.2 279.5 155.9 279.4 L160.0 280.5 Q164.3 281.6 160.3 280.8 L163.6 281.5 Q163.6 281.5 164.1 281.5 L225.1 281.5 Q226.6 281.5 226.6 281.5 L227.4 281.9 Q227.2 281.8 227.8 284.3 L228.5 287.5 Q228.5 287.4 228.5 288.0 L228.8 347.3 Q228.8 346.7 229.2 347.7 L230.2 350.7 Q230.2 350.7 230.5 351.1 L233.8 356.3 Q233.9 356.5 234.1 356.6 L236.9 358.5 Q237.2 358.7 237.3 358.8 L241.4 360.9 Q242.6 361.5 241.7 361.2 L245.7 362.5 Q245.7 362.5 246.2 362.5 L251.7 362.5 Q252.2 362.5 252.2 362.5 L254.1 362.4 Q253.4 362.4 254.5 362.0 Z"/>' +
      '</svg>',
  };

  const EXPORT_ICONS = {
    grades:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2h13l3 3v17H4zm3 5v2h9V7zm0 4v2h9v-2zm0 4v2h6v-2z"/></svg>',
    messages:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5h20v14H2zm2 2v.2l8 5 8-5V7z"/></svg>',
    study_materials:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2h13a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm2 4v2h9V6zm0 4v2h9v-2zm0 4v2h6v-2z"/></svg>',
    assignments:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2h2v2h4V2h2v2a2 2 0 0 1 2 2v16H6V6a2 2 0 0 1 2-2zm-1 8v2h10v-2zm0 4v2h7v-2z"/></svg>',
  };


  /* ------------------------------------------------------------------ */
  /* kleine bouwstenen                                                  */
  /* ------------------------------------------------------------------ */

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  /* Tekst wordt altijd als tekst gezet; een icoon is echte markup en gaat
     er via deze weg in. Zo kan een SVG nooit als tekst op het scherm
     belanden. */
  const iconButton = (cls, svg, label) => {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = cls;
    node.innerHTML = svg;
    if (label) node.setAttribute('aria-label', label);
    return node;
  };

  function block(title, hint, className) {
    const section = el('section', 'sce-panel' + (className ? ' ' + className : ''));
    if (title) section.appendChild(el('h3', 'sce-set-group-title', title));
    if (hint) {
      const p = el('p', 'sce-set-group-hint');
      p.innerHTML = hint;
      section.appendChild(p);
    }
    return section;
  }

  function row(label, hint) {
    const node = el('div', 'sce-set-row sce-set-row--stack');
    const text = el('span', 'sce-set-text');
    text.appendChild(el('span', 'sce-set-label', label));
    if (hint) text.appendChild(el('span', 'sce-set-hint', hint));
    node.appendChild(text);
    return node;
  }

  function toggle(label, hint, value, onChange) {
    const node = row(label, hint);
    /* geen gestapelde rij: een schakelaar hoort rechts naast de tekst, zoals
       in de rest van de instellingen (in een gestapelde rij zou het knopje
       inklappen tot een stip) */
    node.classList.remove('sce-set-row--stack');
    node.classList.add('sce-row-toggle');
    const wrap = el('span', 'sce-set-switch');
    const knob = el('span', 'sce-set-knob');
    wrap.appendChild(knob);
    const input = el('input', 'sce-set-input');
    input.type = 'checkbox';
    input.checked = !!value;
    input.setAttribute('aria-label', label);
    node.appendChild(wrap);
    node.appendChild(input);
    node.classList.toggle('is-on', !!value);
    input.addEventListener('change', () => {
      node.classList.toggle('is-on', input.checked);
      onChange(input.checked);
    });
    /* de hele regel is de schakelaar: je hoeft niet op het kleine knopje te
       mikken. Een klik op het vinkje zelf doet het al via 'change'. */
    node.addEventListener('click', (ev) => {
      if (ev.target === input) return;
      ev.preventDefault();
      input.checked = !input.checked;
      node.classList.toggle('is-on', input.checked);
      onChange(input.checked);
    });
    return node;
  }

  function slider(label, hint, { min, max, step = 1, value, unit = '', onInput }) {
    const node = row(label, hint);
    const wrap = el('span', 'sce-set-slider');
    const input = el('input', 'sce-set-range');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    input.setAttribute('aria-label', label);
    const out = el('output', 'sce-set-out', `${value}${unit}`);
    wrap.appendChild(input);
    wrap.appendChild(out);
    node.appendChild(wrap);
    input.addEventListener('input', () => {
      out.textContent = `${input.value}${unit}`;
      onInput(Number(input.value));
    });
    return node;
  }

  function choice(label, hint, options, value, onChange) {
    const node = row(label, hint);
    const wrap = el('span', 'sce-set-opts');
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', label);
    options.forEach((option) => {
      const button = el('button', 'sce-set-opt' + (option.value === value ? ' is-on' : ''), option.label);
      button.type = 'button';
      button.dataset.value = option.value;
      button.setAttribute('aria-pressed', String(option.value === value));
      button.addEventListener('click', () => {
        wrap.querySelectorAll('.sce-set-opt').forEach((b) => {
          const on = b === button;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-pressed', String(on));
        });
        onChange(option.value);
      });
      wrap.appendChild(button);
    });
    node.appendChild(wrap);
    return node;
  }

  function colorField(label, value, onChange) {
    const wrap = el('span', 'sce-colorfield');
    const picker = el('input', 'sce-colorfield-picker');
    picker.type = 'color';
    picker.value = /^#[0-9a-f]{6}$/i.test(value) ? value : '#0067c2';
    picker.setAttribute('aria-label', label);
    const text = el('input', 'sce-colorfield-text');
    text.type = 'text';
    text.value = value || '';
    text.spellcheck = false;
    text.setAttribute('aria-label', `${label} als hexcode`);
    const commit = (next) => {
      const clean = String(next || '').trim();
      if (!/^#[0-9a-f]{6}$/i.test(clean)) return;
      picker.value = clean;
      text.value = clean;
      onChange(clean.toLowerCase());
    };
    /* Do not save/rerender on `input`: native colour dialogs emit many input
       events while the user is still choosing, and removing the input closes
       the picker immediately. Preview the value locally, then commit once the
       picker sends `change` (or the text field is committed). */
    picker.addEventListener('input', () => {
      text.value = picker.value;
    });
    picker.addEventListener('change', () => commit(picker.value));
    text.addEventListener('change', () => commit(text.value));
    wrap.appendChild(picker);
    wrap.appendChild(text);
    return wrap;
  }

  const fmtSize = (bytes) => {
    const value = Number(bytes) || 0;
    if (value > 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB`;
    if (value > 1024) return `${Math.round(value / 1024)} kB`;
    return `${value} B`;
  };

  const kindLabel = { image: 'foto', gif: 'GIF', video: 'video', url: 'link' };
  const say = (text) => {
    try {
      api.showTab(api.panelTab ? api.panelTab() : 'achtergrond');
    } catch (e) {
      /* niets */
    }
  };

  /* een klein berichtje binnen het paneel */
  function note(node, text, kind) {
    let line = node.querySelector('.sce-panel-note');
    if (!line) {
      line = el('p', 'sce-panel-note');
      node.appendChild(line);
    }
    line.textContent = text;
    line.dataset.kind = kind || 'info';
    window.clearTimeout(line._timer);
    line._timer = window.setTimeout(() => {
      line.textContent = '';
      delete line.dataset.kind;
    }, 4200);
  }

  /* ------------------------------------------------------------------ */
  /* ACHTERGROND                                                        */
  /* ------------------------------------------------------------------ */

  async function renderBackground(host, ctx) {
    /* Opnieuw tekenen gebeurt in dezelfde sectie: eerst leegmaken, anders
       komt elk blok er een tweede keer onder te staan. */
    host.innerHTML = '';
    const engine = mod();
    if (!engine) {
      host.appendChild(el('p', 'sce-set-empty', 'De achtergrondmodule is niet geladen.'));
      return;
    }
    let state = engine.state();
    const rerender = () => renderBackground(host, ctx);
    const save = async (patch) => {
      await engine.save(patch);
      state = engine.state();
      rerender();
    };

    /* ---- het type ---- */
    const typeBlock = block('Wat staat er achter je SOMtoday?', 'Kies een foto, een GIF, een video, een diavoorstelling of een kleur.');
    typeBlock.dataset.test = 'bg-types';
    typeBlock.appendChild(
      choice(
        'Soort achtergrond',
        '',
        [
          { value: 'none', label: 'Geen' },
          { value: 'image', label: 'Afbeelding' },
          { value: 'slideshow', label: 'Diavoorstelling' },
          { value: 'color', label: 'Kleur' },
          { value: 'live', label: 'Live' },
        ],
        state.bg.type,
        (value) => save({ bg: { type: value } })
      )
    );
    host.appendChild(typeBlock);

    if (state.bg.type === 'none') {
      const hint = block('', 'Je kunt hier ook een thema kiezen: <b>Thema</b> zet kleur en achtergrond in één klik.');
      host.appendChild(hint);
      return;
    }

    /* ---- bestanden ---- */
    if (state.bg.type === 'image' || state.bg.type === 'slideshow') {
      const mediaBlock = block(
        'Je eigen beelden',
        `Sleep foto's, GIF's en video's hierheen. <b>Video's mogen tot ${engine.videoLimit} seconden duren</b>; een GIF speelt vanzelf en wisselt in een diavoorstelling na zijn eigen tijd.`
      );
      mediaBlock.dataset.test = 'bg-media';
      mediaBlock.insertAdjacentHTML(
        'beforeend',
        `<div class="sce-drop" data-test="bg-drop">
           <div class="sce-drop-icon" aria-hidden="true">${ICONS.plus}</div>
           <div class="sce-drop-text">
             <b>Sleep hier je bestanden</b>
             <span>of</span>
           </div>
           <button type="button" class="sce-btn sce-btn--tertiary" data-act="pick">Bestanden kiezen</button>
           <input type="file" accept="image/*,video/*" multiple hidden data-act="file">
         </div>`
      );

      const grid = el('div', 'sce-media-grid');
      mediaBlock.appendChild(grid);

      const items = state.bg.items;
      if (!items.length) {
        grid.appendChild(
          el('p', 'sce-media-empty', 'Nog niets toegevoegd. Een foto is genoeg om te beginnen — een link mag ook.')
        );
      }

      for (const item of items) {
        const card = el('div', 'sce-media' + (state.bg.type === 'image' && (state.bg.active === item.id || (!state.bg.active && items[0].id === item.id)) ? ' is-active' : ''));
        card.dataset.id = item.id;
        card.dataset.test = 'bg-item';
        const thumb = el('div', 'sce-media-thumb');
        thumb.dataset.kind = item.kind;
        if (item.kind === 'url') {
          const img = el('img');
          img.src = item.url;
          img.alt = '';
          img.loading = 'lazy';
          thumb.appendChild(img);
        } else {
          const url = await engine.media.url(item.id);
          if (url && item.kind === 'video') {
            const video = el('video');
            video.src = url;
            video.muted = true;
            video.playsInline = true;
            video.preload = 'metadata';
            thumb.appendChild(video);
          } else if (url) {
            const img = el('img');
            img.src = url;
            img.alt = '';
            img.loading = 'lazy';
            thumb.appendChild(img);
          }
          if (!url) thumb.appendChild(el('span', 'sce-media-missing', '?'));
        }
        thumb.appendChild(el('span', 'sce-media-kind', kindLabel[item.kind] || item.kind));
        card.appendChild(thumb);

        const meta = el('div', 'sce-media-meta');
        meta.appendChild(el('span', 'sce-media-name', item.name || 'Zonder naam'));
        meta.appendChild(el('span', 'sce-media-sub', item.kind === 'url' ? 'link' : fmtSize(item.size)));
        card.appendChild(meta);

        const actions = el('div', 'sce-media-actions');
        if (state.bg.type === 'image') {
          const use = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', card.classList.contains('is-active') ? 'In gebruik' : 'Gebruiken');
          use.type = 'button';
          use.dataset.act = 'use';
          use.addEventListener('click', () => save({ bg: { active: item.id, type: 'image' } }));
          actions.appendChild(use);
        }
        const pick = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', 'Kleuren');
        pick.type = 'button';
        pick.dataset.act = 'colors';
        pick.title = 'Haal de primaire en secundaire kleur uit dit beeld';
        pick.addEventListener('click', async () => {
          const colors = await engine.themeFromItem(item, { withBackground: false });
          state = engine.state();
          rerender();
          const line = host.querySelector('[data-test="bg-media"]') || host;
          note(line, colors ? `Kleuren uit ${item.name || 'dit beeld'} overgenomen.` : 'Uit dit beeld konden we geen kleuren halen.', colors ? 'info' : 'error');
        });
        actions.appendChild(pick);
        const del = iconButton('sce-icon-btn', ICONS.trash, 'Verwijderen');
        del.type = 'button';
        del.dataset.act = 'remove';
        del.setAttribute('aria-label', `${item.name || 'dit beeld'} verwijderen`);
        del.addEventListener('click', async () => {
          if (item.kind !== 'url') await engine.media.remove(item.id);
          const rest = state.bg.items.filter((x) => x.id !== item.id);
          await save({ bg: { items: rest, active: state.bg.active === item.id ? '' : state.bg.active } });
        });
        actions.appendChild(del);
        card.appendChild(actions);

        if (state.bg.type === 'slideshow') {
          const duration = el('label', 'sce-media-duration');
          duration.innerHTML = '<span>Blijft staan</span>';
          const input = el('input', 'sce-set-range');
          input.type = 'range';
          input.min = String(engine.slideMin);
          input.max = String(engine.slideMax);
          input.step = '1';
          input.value = String(item.duration);
          input.setAttribute('aria-label', `Duur van ${item.name || 'dit beeld'}`);
          const out = el('output', 'sce-set-out', `${item.duration}s`);
          input.addEventListener('input', () => {
            out.textContent = `${input.value}s`;
          });
          input.addEventListener('change', async () => {
            await engine.setDuration(item.id, Number(input.value));
            state = engine.state();
          });
          duration.appendChild(input);
          duration.appendChild(out);
          card.appendChild(duration);
        }
        grid.appendChild(card);
      }

      /* bestanden toevoegen */
      const input = mediaBlock.querySelector('[data-act="file"]');
      const pick = mediaBlock.querySelector('[data-act="pick"]');
      const drop = mediaBlock.querySelector('[data-test="bg-drop"]');
      pick.addEventListener('click', () => input.click());
      input.addEventListener('change', () => {
        addFiles([...input.files]);
        input.value = '';
      });
      ['dragenter', 'dragover'].forEach((type) =>
        drop.addEventListener(type, (ev) => {
          ev.preventDefault();
          drop.classList.add('is-over');
        })
      );
      ['dragleave', 'drop'].forEach((type) =>
        drop.addEventListener(type, (ev) => {
          ev.preventDefault();
          drop.classList.remove('is-over');
        })
      );
      drop.addEventListener('drop', (ev) => {
        const files = ev.dataTransfer && ev.dataTransfer.files ? [...ev.dataTransfer.files] : [];
        addFiles(files);
      });

      async function addFiles(files) {
        if (!files.length) return;
        let added = 0;
        let firstItem = null;
        const problems = [];
        for (const file of files) {
          const result = await engine.media.add(file);
          if (!result.ok) {
            problems.push(result.message || `${file.name} kon niet toegevoegd worden.`);
            continue;
          }
          const fresh = engine.state().bg;
          const nextItems = [
            ...fresh.items.filter((x) => x.id !== result.item.id),
            { id: result.item.id, name: result.item.name, kind: result.item.kind, duration: result.item.duration, size: result.item.size },
          ];
          await engine.save({ bg: { items: nextItems, active: fresh.active || result.item.id, type: fresh.type === 'none' ? 'image' : fresh.type } });
          if (!firstItem) firstItem = result.item;
          added += 1;
        }
        /* De kleuren van de foto worden meteen de kleuren van de extensie:
           dat is wat "automatisch de primaire en secundaire kleur eruit
           pikken" betekent. Staat de schakelaar uit, dan slaan we het over. */
        let colors = null;
        if (firstItem && engine.autoColors()) colors = await engine.themeFromItem(firstItem);
        state = engine.state();
        rerender();
        if (problems.length) {
          const line = host.querySelector('[data-test="bg-media"]') || host;
          note(line, problems.join(' '), 'error');
        } else if (added) {
          const line = host.querySelector('[data-test="bg-media"]') || host;
          note(
            line,
            added === 1 ? 'Toegevoegd.' : `${added} beelden toegevoegd.`,
            'info'
          );
          if (colors) note(line, 'De kleuren komen nu uit je achtergrond.', 'info');
        }
      }

      if (state.bg.type === 'slideshow') {
        mediaBlock.appendChild(
          toggle('In willekeurige volgorde', 'Elke keer een andere foto in plaats van op volgorde.', state.bg.shuffle, (value) =>
            save({ bg: { shuffle: value } })
          )
        );
        mediaBlock.appendChild(
          slider(
            'Alle beelden even lang',
            'Zet in één keer de tijd van elk beeld in de diavoorstelling.',
            {
              min: engine.slideMin,
              max: engine.slideMax,
              value: items[0] ? items[0].duration : 20,
              unit: 's',
              onInput: (value) => {
                const timerKey = '_allDuration';
                window.clearTimeout(mediaBlock[timerKey]);
                mediaBlock[timerKey] = window.setTimeout(async () => {
                  for (const item of engine.state().bg.items) await engine.setDuration(item.id, value);
                  state = engine.state();
                  rerender();
                }, 260);
              },
            }
          )
        );
      }
      host.appendChild(mediaBlock);
    }

    /* ---- kleur ---- */
    if (state.bg.type === 'color') {
      const colorBlock = block('Welke kleur?', 'Een effen kleur, of een rustige gradiënt tussen twee kleuren.');
      colorBlock.dataset.test = 'bg-color';
      const first = row('Eerste kleur', '');
      first.appendChild(colorField('Eerste kleur', state.bg.color, (value) => save({ bg: { color: value } })));
      colorBlock.appendChild(first);
      colorBlock.appendChild(
        toggle('Gradiënt', 'Laat de kleur langzaam overlopen in een tweede kleur.', state.bg.colorGradient, (value) =>
          save({ bg: { colorGradient: value } })
        )
      );
      if (state.bg.colorGradient) {
        const second = row('Tweede kleur', '');
        second.appendChild(colorField('Tweede kleur', state.bg.color2, (value) => save({ bg: { color2: value } })));
        colorBlock.appendChild(second);
        colorBlock.appendChild(
          slider('Hoek van de gradiënt', '', {
            min: 0,
            max: 360,
            value: state.bg.gradientAngle || 135,
            unit: '°',
            onInput: (value) => {
              window.clearTimeout(colorBlock._angle);
              colorBlock._angle = window.setTimeout(() => save({ bg: { gradientAngle: value } }), 120);
            },
          })
        );
      }
      host.appendChild(colorBlock);
    }

    /* ---- live ---- */
    if (state.bg.type === 'live') {
      const liveBlock = block('Live achtergrond', 'Drie kleuren die langzaam door elkaar heen bewegen — nooit twee keer hetzelfde.');
      liveBlock.dataset.test = 'bg-live';
      [['c1', 'Kleur 1'], ['c2', 'Kleur 2'], ['c3', 'Kleur 3']].forEach(([key, label]) => {
        const line = row(label, '');
        line.appendChild(colorField(label, state.bg.live[key], (value) => save({ bg: { live: { [key]: value } } })));
        liveBlock.appendChild(line);
      });
      const actions = el('div', 'sce-panel-actions');
      const random = el('button', 'sce-btn sce-btn--tertiary', 'Verras me');
      random.type = 'button';
      random.dataset.act = 'live-random';
      random.addEventListener('click', () => {
        const hue = () => Math.floor(Math.random() * 360);
        const hsl = (h, s = 62, l = 42) => {
          const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
          const f = (n) => {
            const k = (n + h / 30) % 12;
            const color = l / 100 - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
            return Math.round(255 * color)
              .toString(16)
              .padStart(2, '0');
          };
          return `#${f(0)}${f(8)}${f(4)}`;
        };
        const base = hue();
        save({ bg: { live: { c1: hsl(base), c2: hsl((base + 40) % 360), c3: hsl((base + 80) % 360) } } });
      });
      actions.appendChild(random);
      liveBlock.appendChild(actions);
      host.appendChild(liveBlock);
    }

    /* ---- filters ---- */
    const filterBlock = block(
      'Filters',
      'Pas het beeld aan je smaak aan. Alles geldt voor foto\'s, GIF\'s én video\'s.'
    );
    filterBlock.dataset.test = 'bg-filters';
    const filters = state.bg.filters;
    const filterDefs = [
      ['brightness', 'Helderheid', 0, 200, '%'],
      ['contrast', 'Contrast', 0, 200, '%'],
      ['saturate', 'Kleuren', 0, 200, '%'],
      ['opacity', 'Zichtbaarheid', 0, 100, '%'],
      ['huerotate', 'Kleurtint', 0, 360, '°'],
      ['grayscale', 'Zwart-wit', 0, 100, '%'],
      ['sepia', 'Sepia', 0, 100, '%'],
      ['invert', 'Omgekeerd', 0, 100, '%'],
      ['blur', 'Wazig', 0, 20, 'px'],
    ];
    const grid = el('div', 'sce-filter-grid');
    filterDefs.forEach(([key, label, min, max, unit]) => {
      const line = slider(label, '', {
        min,
        max,
        value: filters[key],
        unit,
        onInput: (value) => {
          const next = { ...filters, [key]: value };
          engine.save({ bg: { filters: next } }, { silent: true }).then(() => engine.paint());
        },
      });
      line.classList.add('sce-filter');
      line.dataset.filter = key;
      grid.appendChild(line);
    });
    filterBlock.appendChild(grid);
    const resetFilters = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', 'Filters terugzetten');
    resetFilters.type = 'button';
    resetFilters.dataset.act = 'reset-filters';
    resetFilters.addEventListener('click', () => {
      engine.save({ bg: { filters: engine.defaults().bg.filters } }).then(() => rerender());
    });
    filterBlock.appendChild(resetFilters);
    host.appendChild(filterBlock);

    /* ---- dim ---- */
    const dimBlock = block('Leesbaarheid', 'Een donkere laag over de achtergrond, zodat tekst altijd leesbaar blijft.');
    dimBlock.dataset.test = 'bg-dim';
    dimBlock.appendChild(
      slider('Donkerder', '0 = geen laag, 90 = bijna zwart.', {
        min: 0,
        max: 90,
        value: state.bg.dim,
        unit: '%',
        onInput: (value) => {
          window.clearTimeout(dimBlock._dim);
          dimBlock._dim = window.setTimeout(() => engine.save({ bg: { dim: value } }, { silent: true }).then(() => engine.paint()), 100);
        },
      })
    );
    dimBlock.appendChild(
      slider('Doorzichtigheid van de kaarten', 'Hoe meer, hoe meer je van de achtergrond ziet.', {
        min: 0,
        max: 90,
        value: state.ui.transparency,
        unit: '%',
        onInput: (value) => {
          window.clearTimeout(dimBlock._trans);
          dimBlock._trans = window.setTimeout(() => engine.save({ ui: { transparency: value } }, { silent: true }).then(() => engine.paint()), 100);
        },
      })
    );
    dimBlock.appendChild(
      slider('Wazigheid van de kaarten', 'Een glasachtige laag over de kaarten heen.', {
        min: 0,
        max: 30,
        value: state.ui.blur,
        unit: 'px',
        onInput: (value) => {
          window.clearTimeout(dimBlock._blur);
          dimBlock._blur = window.setTimeout(() => engine.save({ ui: { blur: value } }, { silent: true }).then(() => engine.paint()), 100);
        },
      })
    );
    host.appendChild(dimBlock);
  }

  /* ------------------------------------------------------------------ */
  /* UITERLIJK: thema's, achtergrond en kleuren in één tabblad          */
  /* ------------------------------------------------------------------ */

  /* Achtergrond en thema horen bij elkaar: je kiest een sfeer en ziet meteen
     de foto én de kleuren. Daarom één tabblad, in die volgorde. */
  async function renderUiterlijk(host, ctx) {
    host.innerHTML = '';
    const themeHost = el('div', 'sce-uiterlijk-themas');
    const bgHost = el('div', 'sce-uiterlijk-bg');
    host.appendChild(themeHost);
    host.appendChild(bgHost);
    await renderTheme(themeHost, ctx);
    await renderBackground(bgHost, ctx);

    /* Themapacks is sinds 5.5 geen eigen tabblad meer maar een subkop onder
       Uiterlijk: importeren, exporteren en je packs staan tussen de rest van
       je uiterlijk, waar je ze zoekt. */
    const packs = el('section', 'sce-uiterlijk-packs-blok');
    packs.dataset.test = 'packs-block';
    const head = el('div', 'sce-set-sub');
    head.innerHTML =
      '<h4>Themapacks</h4><p>Je hele uiterlijk in één ZIP: je foto\'s, video\'s, kleuren, lettertype en eigen CSS. ' +
      'Importeren pakt niets uit en overschrijft alleen wat je zelf kiest.</p>';
    packs.appendChild(head);
    const inner = el('div', 'sce-uiterlijk-packs-inner');
    packs.appendChild(inner);
    host.appendChild(packs);
    await renderPacksTab(inner, ctx);
  }

  /* ------------------------------------------------------------------ */
  /* THEMAPACKS: een eigen tabblad                                      */
  /* ------------------------------------------------------------------ */

  /* Importeren en exporteren op één plek, met de uitleg erboven: dit is het
     tabblad waar je komt als je iets van iemand krijgt of je eigen uiterlijk
     wilt bewaren. De kaartenlijst eronder is dezelfde als altijd. */
  async function renderPacksTab(host, ctx) {
    host.innerHTML = '';

    const intro = block(
      'Themapacks: je hele uiterlijk in één bestand',
      'Een themapack is één ZIP met je foto\'s, video\'s, kleuren, je lettertype en je eigen CSS. ' +
        'Iemand anders hoeft alleen maar op <b>Themapack importeren</b> te klikken — er wordt niets uitgepakt en niets overschreven wat je niet wilt.'
    );
    intro.dataset.test = 'packs-intro';
    host.appendChild(intro);

    const tools = el('div', 'sce-pack-big-actions');
    tools.dataset.test = 'packs-actions';

    const importBtn = el('button', 'sce-btn sce-btn--primary sce-btn--large');
    importBtn.type = 'button';
    importBtn.dataset.act = 'pack-import-tab';
    importBtn.innerHTML = `${ICONS.upload}<span>Themapack importeren</span><small>Kies de ZIP die je kreeg</small>`;

    const makeBtn = el('button', 'sce-btn sce-btn--tertiary sce-btn--large');
    makeBtn.type = 'button';
    makeBtn.dataset.act = 'pack-create-tab';
    makeBtn.innerHTML = `${ICONS.download}<span>Mijn uiterlijk exporteren</span><small>Maak er een ZIP van</small>`;

    const fileInput = el('input');
    fileInput.type = 'file';
    fileInput.accept = '.zip,application/zip';
    fileInput.hidden = true;
    fileInput.dataset.act = 'pack-file-tab';
    fileInput.setAttribute('aria-label', 'Kies een themapack (ZIP)');

    tools.appendChild(importBtn);
    tools.appendChild(makeBtn);
    tools.appendChild(fileInput);
    host.appendChild(tools);

    /* Een bericht hoort bij de plek waar je klikte: de grote knoppen hier
       hebben hun eigen vak, de kaartenlijst eronder het hare. */
    const note = el('p', 'sce-pack-note');
    note.dataset.role = 'pack-note-tab';
    note.hidden = true;
    if (packFlash && packFlash.where === 'tab') {
      note.textContent = packFlash.text;
      note.dataset.kind = packFlash.kind || 'info';
      note.hidden = false;
      packFlash = null;
    }
    host.appendChild(note);

    const packsHost = el('div', 'sce-uiterlijk-packs');
    host.appendChild(packsHost);
    renderPacks(packsHost, ctx, { bare: true });

    /* de kaartenlijst heeft geen eigen knoppenrij meer: de twee grote
       knoppen bovenaan doen hetzelfde werk */
    const openForm = () => {
      const section = packsHost.querySelector('[data-test="packs"]');
      if (section && section.sceOpenForm) section.sceOpenForm();
    };
    importBtn.addEventListener('click', () => {
      if (fileInput.files && fileInput.files.length) fileInput.value = '';
      fileInput.click();
    });
    makeBtn.addEventListener('click', openForm);

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!file) return;
      const packs = window.__SCE_PACKS__;
      const say = (text, kind) => {
        note.textContent = text;
        note.dataset.kind = kind || 'info';
        note.hidden = false;
      };
      if (!packs) {
        say('De themapack-module is niet geladen.', 'error');
        return;
      }
      importBtn.disabled = true;
      say(`Bezig met inlezen: ${file.name}…`, 'busy');
      try {
        const data = await packs.read(file);
        const { pack, warnings } = await packs.install(data);
        const extra = warnings && warnings.length ? ` Niet meegenomen: ${warnings.slice(0, 3).join(', ')}.` : '';
        packFlash = {
          where: 'tab',
          text: `Themapack "${pack.name}" van ${pack.maker} staat erbij — klik op Gebruiken om hem te gebruiken.${extra}`,
          kind: warnings && warnings.length ? 'warn' : 'info',
        };
        await renderPacksTab(host, ctx);
      } catch (err) {
        importBtn.disabled = false;
        say(String((err && err.message) || err), 'error');
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* THEMA                                                              */
  /* ------------------------------------------------------------------ */

  async function renderTheme(host, ctx) {
    /* Opnieuw tekenen gebeurt in dezelfde sectie: eerst leegmaken, anders
       komt elk blok er een tweede keer onder te staan. */
    host.innerHTML = '';
    const engine = mod();
    if (!engine) {
      host.appendChild(el('p', 'sce-set-empty', 'De themamodule is niet geladen.'));
      return;
    }
    let state = engine.state();
    const rerender = () => renderTheme(host, ctx);
    const save = async (patch) => {
      await engine.save(patch);
      state = engine.state();
      rerender();
    };

    /* ---- thema's ---- */
    const themes = block(
      'Thema\'s',
      'Kies een thema en druk op <b>Toepassen</b>: je krijgt de kleuren én de achtergrond die erbij horen (de foto, of het kleurverloop dat je op de kaart ziet). De eerste tien zie je meteen; de rest komt tevoorschijn met <b>Meer bekijken</b>.'
    );
    themes.dataset.test = 'theme-presets';
    const chosen = host.dataset.selectedTheme || state.theme.preset;
    themes.dataset.selected = chosen;
    const grid = el('div', 'sce-theme-grid');
    let shown = Number(host.parentElement && host.parentElement.dataset.themeShown) || 10;
    engine.themes.forEach((theme, index) => {
      const card = el(
        'button',
        'sce-theme' +
          (state.theme.preset === theme.id ? ' is-active' : '') +
          (chosen === theme.id ? ' is-selected' : '')
      );
      card.type = 'button';
      card.dataset.theme = theme.id;
      card.dataset.test = 'theme-card';
      card.setAttribute('aria-pressed', String(chosen === theme.id));
      if (index >= shown) card.hidden = true;
      const swatch = el('span', 'sce-theme-swatch');
      if (theme.thumb) {
        const img = el('img');
        img.src = theme.thumb;
        img.alt = '';
        img.loading = 'lazy';
        swatch.appendChild(img);
      } else {
        swatch.style.background =
          theme.grad && theme.from
            ? `linear-gradient(135deg, ${theme.from}, ${theme.to})`
            : `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})`;
      }
      // het kleurtje van het thema eronder, zodat je ziet wat je kiest
      const dots = el('span', 'sce-theme-dots');
      const dotA = el('span', 'sce-theme-dot');
      dotA.style.background = theme.primary;
      const dotB = el('span', 'sce-theme-dot');
      dotB.style.background = theme.secondary;
      dots.appendChild(dotA);
      dots.appendChild(dotB);
      card.appendChild(swatch);
      const footer = el('span', 'sce-theme-foot');
      footer.appendChild(el('span', 'sce-theme-name', theme.name));
      footer.appendChild(dots);
      card.appendChild(footer);
      card.addEventListener('click', () => {
        /* eerst kiezen, dan pas toepassen: zo zie je wat je kiest en zet je
           niet per ongeluk een ander thema over je hele SOMtoday */
        host.dataset.selectedTheme = theme.id;
        grid.querySelectorAll('.sce-theme').forEach((other) => {
          const on = other === card;
          other.classList.toggle('is-selected', on);
          other.setAttribute('aria-pressed', String(on));
        });
        themes.dataset.selected = theme.id;
        renderBar();
        /* de balk staat onder de galerij: breng hem in beeld */
        if (bar.scrollIntoView) bar.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
      grid.appendChild(card);
    });
    themes.appendChild(grid);
    if (engine.themes.length > shown) {
      const more = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', `Meer bekijken (${engine.themes.length - shown})`);
      more.type = 'button';
      more.dataset.act = 'more-themes';
      more.addEventListener('click', () => {
        const hostParent = host.parentElement || host;
        hostParent.dataset.themeShown = String(engine.themes.length);
        more.remove();
        grid.querySelectorAll('.sce-theme').forEach((card) => {
          card.hidden = false;
        });
      });
      themes.appendChild(more);
    }

    /* ---- de balk met Toepassen ---- */
    /* When a slideshow is active, preserve it by default while applying a
       different colour theme. The user can still explicitly turn this on to
       replace the slideshow with the preset's own background. */
    let withBackground = host.dataset.themeWithBg !== '0' && (host.dataset.themeWithBg === '1' || state.bg.type !== 'slideshow');
    const bar = el('div', 'sce-theme-apply');
    bar.dataset.test = 'theme-apply-bar';

    const renderBar = () => {
      bar.innerHTML = '';
      const picked = host.dataset.selectedTheme || state.theme.preset;
      const presetNow = engine.themes.find((t) => t.id === picked);
      const applied = picked === state.theme.preset;
      bar.hidden = !presetNow || applied;
      if (bar.hidden) return;

      const head = el('div', 'sce-theme-apply-head');
      const mark = el('span', 'sce-theme-apply-mark');
      mark.style.background =
        presetNow.grad && presetNow.from
          ? `linear-gradient(135deg, ${presetNow.from}, ${presetNow.to})`
          : `linear-gradient(135deg, ${presetNow.primary}, ${presetNow.secondary})`;
      head.appendChild(mark);
      const text = el('span', 'sce-theme-apply-text');
      text.innerHTML = `<b>${presetNow.name}</b> is gekozen`;
      head.appendChild(text);
      bar.appendChild(head);

      bar.appendChild(
        toggle(
          'Achtergrond meenemen',
          'Zet ook de foto — of het kleurverloop dat je op de kaart ziet — achter je pagina.',
          withBackground,
          (value) => {
            withBackground = value;
            host.dataset.themeWithBg = value ? '1' : '0';
          }
        )
      );

      const actions = el('div', 'sce-theme-apply-actions');
      const apply = el('button', 'sce-btn sce-btn--primary sce-btn--small', 'Toepassen');
      apply.type = 'button';
      apply.dataset.act = 'theme-apply';
      apply.addEventListener('click', async () => {
        apply.disabled = true;
        await engine.usePreset(presetNow.id, { background: withBackground });
        state = engine.state();
        host.dataset.selectedTheme = state.theme.preset;
        themeFlash = {
          text: withBackground
            ? `“${presetNow.name}” staat erop — de kleuren én de achtergrond.`
            : `“${presetNow.name}” staat erop (alleen de kleuren).`,
          kind: 'info',
        };
        rerender();
      });
      const cancel = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', 'Annuleren');
      cancel.type = 'button';
      cancel.dataset.act = 'theme-cancel';
      cancel.addEventListener('click', () => {
        host.dataset.selectedTheme = state.theme.preset;
        rerender();
      });
      actions.appendChild(apply);
      actions.appendChild(cancel);
      bar.appendChild(actions);
    };
    renderBar();
    themes.appendChild(bar);

    if (themeFlash) {
      const line = el('p', 'sce-panel-note');
      line.dataset.test = 'theme-note';
      line.dataset.kind = themeFlash.kind;
      line.textContent = themeFlash.text;
      themes.appendChild(line);
      themeFlash = null;
    }

    host.appendChild(themes);

    if (state.theme.preset === 'kerstmis') {
      const kerst = block('Kerstinstellingen', 'Pas de extra kerstsfeer aan. Deze opties verschijnen alleen zolang het kerstthema actief is.');
      kerst.dataset.test = 'christmas-settings';
      const prefs = state.extras.christmas || { snow: true, tree: true, sommy: true };
      const saveChristmas = async (key, value) => {
        await engine.save({ extras: { christmas: { ...prefs, [key]: value, managed: true } } });
        state = engine.state();
        rerender();
      };
      kerst.appendChild(toggle('Sneeuw laten vallen', 'Zet de sneeuwanimatie aan of uit.', prefs.snow !== false, (value) => saveChristmas('snow', value)));
      kerst.appendChild(toggle('Kerstboompje en geheime codeknop', 'Toon het boompje rechtsboven; drie snelle klikken openen het codeveld.', prefs.tree !== false, (value) => saveChristmas('tree', value)));
      kerst.appendChild(toggle('Sommy in feeststemming', 'Geef Sommy een kerstmuts en een subtiel feestelijkere toon.', prefs.sommy !== false, (value) => saveChristmas('sommy', value)));
      host.appendChild(kerst);
    }

    /* ---- kleuren automatisch uit de achtergrond ---- */
    const autoBlock = block(
      'Kleuren uit je achtergrond',
      'Zet je een foto of video neer, dan zoekt Som++ de twee mooiste kleuren erin en gebruikt die meteen voor de knoppen en accenten.'
    );
    autoBlock.dataset.test = 'theme-auto';
    autoBlock.appendChild(
      toggle('Kleuren automatisch uit de achtergrond halen', '', state.theme.autoColors !== false, (value) => {
        engine.setAutoColors(value);
        state = engine.state();
      })
    );
    const current = state.bg.items.find((item) => item.id === state.bg.active) || state.bg.items[0];
    if (current) {
      const again = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', 'Haal ze nu opnieuw uit deze achtergrond');
      again.type = 'button';
      again.dataset.act = 'colors-again';
      again.addEventListener('click', async () => {
        const colors = await engine.themeFromItem(current, { withBackground: false });
        state = engine.state();
        rerender();
        note(autoBlock, colors ? 'De kleuren komen nu uit je achtergrond.' : 'Uit dit beeld konden we geen kleuren halen.', colors ? 'info' : 'error');
      });
      autoBlock.appendChild(again);
    }
    host.appendChild(autoBlock);

    /* ---- primaire kleur ---- */
    const primary = block(
      'Primaire kleur',
      'De kleur van knoppen, tabbladen en alles wat de aandacht vraagt. Met een gradiënt wordt het rustiger en frisser.'
    );
    primary.dataset.test = 'theme-primary';
    const primaryBase = state.theme.primaryGrad.on ? state.theme.primaryGrad.from : state.theme.primary;
    const pRow = row('Kleur', '');
    pRow.appendChild(colorField('Primaire kleur', primaryBase, (value) => save({
      theme: {
        primary: value,
        preset: 'eigen',
        ...(state.theme.primaryGrad.on ? { primaryGrad: { from: value } } : {}),
      },
    })));
    primary.appendChild(pRow);
    primary.appendChild(
      toggle('Gradiënt op de primaire kleur', 'Met de gradiënt aan is de eerste gradiëntkleur ook de primaire kleur.', state.theme.primaryGrad.on, (value) =>
        save({ theme: { primary: state.theme.primaryGrad.from, preset: 'eigen', primaryGrad: { on: value } } })
      )
    );
    if (state.theme.primaryGrad.on) {
      const from = row('Van', '');
      from.appendChild(
        colorField('Eerste kleur van de gradiënt', state.theme.primaryGrad.from, (value) => save({ theme: { primary: value, primaryGrad: { from: value } } }))
      );
      primary.appendChild(from);
      const to = row('Naar', '');
      to.appendChild(
        colorField('Tweede kleur van de gradiënt', state.theme.primaryGrad.to, (value) => save({ theme: { primaryGrad: { to: value } } }))
      );
      primary.appendChild(to);
      primary.appendChild(
        slider('Hoek', '', {
          min: 0,
          max: 360,
          value: state.theme.primaryGrad.angle,
          unit: '°',
          onInput: (value) => {
            window.clearTimeout(primary._angle);
            const angle = Number(value);
            const preview = host.querySelector('[data-test="theme-primary-preview"]');
            if (preview) preview.style.background = `linear-gradient(${angle}deg, ${state.theme.primaryGrad.from}, ${state.theme.primaryGrad.to})`;
            primary._angle = window.setTimeout(() => engine.save({ theme: { primaryGrad: { angle } } }, { silent: true }).then(() => engine.paint()), 120);
          },
        })
      );
    }
    const preview = el('div', 'sce-grad-preview');
    preview.dataset.test = 'theme-primary-preview';
    preview.style.background = state.theme.primaryGrad.on
      ? `linear-gradient(${state.theme.primaryGrad.angle}deg, ${state.theme.primaryGrad.from}, ${state.theme.primaryGrad.to})`
      : state.theme.primary;
    primary.appendChild(preview);

    /* dezelfde kleuren met één klik als achtergrond van de pagina */
    const asBg = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', 'Gebruik deze kleuren als achtergrond');
    asBg.type = 'button';
    asBg.dataset.act = 'theme-as-background';
    asBg.addEventListener('click', async () => {
      /* altijd de állerlaatste stand lezen: de kleuren kunnen net gewijzigd
         zijn zonder dat dit blok opnieuw is getekend */
      const theme = engine.state().theme;
      const grad = theme.primaryGrad || {};
      await engine.save({
        bg: grad.on
          ? { type: 'color', color: grad.from, color2: grad.to, colorGradient: true, gradientAngle: grad.angle }
          : { type: 'color', color: theme.primary, color2: theme.secondary, colorGradient: false },
      });
      state = engine.state();
      rerender();
    });
    const asBgRow = el('div', 'sce-inline-actions');
    asBgRow.appendChild(asBg);
    primary.appendChild(asBgRow);
    host.appendChild(primary);

    /* ---- secundaire kleur ---- */
    const secondary = block('Secundaire kleur', 'De tweede kleur: accenten, grafieken en de kleine dingen.');
    secondary.dataset.test = 'theme-secondary';
    const sRow = row('Kleur', '');
    sRow.appendChild(colorField('Secundaire kleur', state.theme.secondary, (value) => save({ theme: { secondary: value, preset: 'eigen' } })));
    secondary.appendChild(sRow);
    secondary.appendChild(
      toggle('Gradiënt op de secundaire kleur', '', state.theme.secondaryGrad.on, (value) =>
        save({ theme: { preset: 'eigen', secondaryGrad: { on: value } } })
      )
    );
    if (state.theme.secondaryGrad.on) {
      const from = row('Van', '');
      from.appendChild(
        colorField('Eerste kleur van de gradiënt', state.theme.secondaryGrad.from, (value) => save({ theme: { secondaryGrad: { from: value } } }))
      );
      secondary.appendChild(from);
      const to = row('Naar', '');
      to.appendChild(
        colorField('Tweede kleur van de gradiënt', state.theme.secondaryGrad.to, (value) => save({ theme: { secondaryGrad: { to: value } } }))
      );
      secondary.appendChild(to);
      secondary.appendChild(
        slider('Hoek', '', {
          min: 0,
          max: 360,
          value: state.theme.secondaryGrad.angle,
          unit: '°',
          onInput: (value) => {
            window.clearTimeout(secondary._angle);
            const angle = Number(value);
            const preview = host.querySelector('[data-test="theme-secondary-preview"]');
            if (preview) preview.style.background = `linear-gradient(${angle}deg, ${state.theme.secondaryGrad.from}, ${state.theme.secondaryGrad.to})`;
            secondary._angle = window.setTimeout(() => engine.save({ theme: { secondaryGrad: { angle } } }, { silent: true }).then(() => engine.paint()), 120);
          },
        })
      );
    }
    const preview2 = el('div', 'sce-grad-preview');
    preview2.dataset.test = 'theme-secondary-preview';
    preview2.style.background = state.theme.secondaryGrad.on
      ? `linear-gradient(${state.theme.secondaryGrad.angle}deg, ${state.theme.secondaryGrad.from}, ${state.theme.secondaryGrad.to})`
      : state.theme.secondary;
    secondary.appendChild(preview2);
    host.appendChild(secondary);

    const actions = el('div', 'sce-panel-actions');
    const reset = el('button', 'sce-btn sce-btn--tertiary', 'Terug naar de SOMtoday-kleuren');
    reset.type = 'button';
    reset.dataset.act = 'theme-reset';
    reset.addEventListener('click', async () => {
      await engine.usePreset('standaard', { background: false });
      state = engine.state();
      host.dataset.selectedTheme = state.theme.preset;
      rerender();
    });
    actions.appendChild(reset);
    host.appendChild(actions);
  }

  /* ------------------------------------------------------------------ */
  /* EXTRA                                                              */
  /* ------------------------------------------------------------------ */

  async function renderExtra(host, ctx) {
    /* Opnieuw tekenen gebeurt in dezelfde sectie: eerst leegmaken, anders
       komt elk blok er een tweede keer onder te staan. */
    host.innerHTML = '';
    const engine = mod();
    if (!engine) {
      host.appendChild(el('p', 'sce-set-empty', 'De mod-module is niet geladen.'));
      return;
    }
    let state = engine.state();
    let uiSettings = await ctx.read();
    const rerender = () => renderExtra(host, ctx);
    const save = async (patch) => {
      await engine.save(patch);
      state = engine.state();
    };

    /* ---- lettertype ---- */
    const font = block('Lettertype', 'Geldt voor de hele pagina. "SOMtoday" laat alles zoals het hoort.');
    font.dataset.test = 'extra-font';
    const options = engine.fonts.map((f) => ({ value: f.id, label: f.name }));
    let fontValue = state.extras.font || '';
    const fontRow = row('Lettertype', '');
    const select = el('select', 'sce-select');
    select.setAttribute('aria-label', 'Lettertype');
    options.forEach((option) => {
      const opt = el('option', '', option.label);
      opt.value = option.value;
      if (option.value === fontValue) opt.selected = true;
      select.appendChild(opt);
    });
    select.addEventListener('change', () => save({ extras: { font: select.value } }));
    fontRow.appendChild(select);
    window.__SCE_DROPDOWNS__?.mount(select);
    font.appendChild(fontRow);
    host.appendChild(font);

    /* titel */
    const titleBlock = block('Titel van het tabblad', 'Wat er bovenaan je browservenster staat. Leeg = wat SOMtoday zelf zet.');
    titleBlock.dataset.test = 'extra-title';
    const titleRow = row('Titel', '');
    const titleInput = el('input', 'sce-text');
    titleInput.type = 'text';
    titleInput.placeholder = 'SOMtoday';
    titleInput.value = state.extras.title;
    titleInput.setAttribute('aria-label', 'Titel van het tabblad');
    titleInput.addEventListener('change', () => save({ extras: { title: titleInput.value.trim() } }));
    titleRow.appendChild(titleInput);
    titleBlock.appendChild(titleRow);
    host.appendChild(titleBlock);

    /* favicon */
    const faviconBlock = block(
      'Favicon van het tabblad',
      'Kies het kleine pictogram dat naast de titel in je browsertab staat. Leeg laten herstelt het SOMtoday-pictogram.'
    );
    faviconBlock.dataset.test = 'extra-favicon';
    const faviconRow = el('div', 'sce-panel-actions');
    const faviconPreview = el('img', 'sce-avatar-preview');
    faviconPreview.alt = 'Voorbeeld favicon';
    faviconPreview.style.cssText = 'width:40px;height:40px;object-fit:contain;padding:6px;';
    faviconPreview.hidden = !state.extras.favicon;
    if (state.extras.favicon) faviconPreview.src = state.extras.favicon;
    const faviconPick = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', 'Pictogram kiezen');
    faviconPick.type = 'button';
    const faviconClear = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', 'Standaard herstellen');
    faviconClear.type = 'button';
    const faviconInput = el('input');
    faviconInput.type = 'file';
    faviconInput.accept = 'image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon,image/vnd.microsoft.icon';
    faviconInput.hidden = true;
    faviconPick.addEventListener('click', () => faviconInput.click());
    faviconClear.addEventListener('click', async () => {
      await save({ extras: { favicon: '' } });
      rerender();
    });
    faviconInput.addEventListener('change', () => {
      const file = faviconInput.files && faviconInput.files[0];
      faviconInput.value = '';
      if (!file) return;
      const isImage = file.type.startsWith('image/') || /\.ico$/i.test(file.name);
      if (!isImage || file.size > 2 * 1024 * 1024) {
        note(faviconBlock, 'Kies een afbeeldingsbestand van maximaal 2 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        const data = String(reader.result || '');
        if (!data.startsWith('data:image/')) {
          note(faviconBlock, 'Dit afbeeldingsbestand kon niet worden gelezen.');
          return;
        }
        await save({ extras: { favicon: data } });
        faviconPreview.src = data;
        faviconPreview.hidden = false;
        note(faviconBlock, 'Favicon ingesteld.');
      };
      reader.onerror = () => note(faviconBlock, 'Dit afbeeldingsbestand kon niet worden gelezen.');
      reader.readAsDataURL(file);
    });
    faviconRow.append(faviconPreview, faviconPick, faviconClear, faviconInput);
    faviconBlock.appendChild(faviconRow);
    host.appendChild(faviconBlock);

    /* naam */
    const nameBlock = block('Je naam in de balk', 'Vervangt je eigen naam in het menu. Leeg = je echte naam.');
    nameBlock.dataset.test = 'extra-name';
    const nameRow = row('Naam', '');
    const nameInput = el('input', 'sce-text');
    nameInput.type = 'text';
    nameInput.placeholder = 'Bijv. Benjamin';
    nameInput.value = state.extras.username;
    nameInput.setAttribute('aria-label', 'Je naam in de balk');
    nameInput.addEventListener('change', () => save({ extras: { username: nameInput.value.trim() } }));
    nameRow.appendChild(nameInput);
    nameBlock.appendChild(nameRow);
    host.appendChild(nameBlock);

    /* nicknames */
    const nickBlock = block('Nicknames voor docenten', 'Vul de naam in zoals die in SOMtoday staat, en hoe je hem wilt zien. Werkt in de studiewijzer, het rooster en je berichten.');
    nickBlock.dataset.test = 'extra-nicknames';
    const list = el('div', 'sce-nick-list');
    const rows = state.extras.nicknames.length ? state.extras.nicknames : [{ teacher: '', abbr: '', nick: '' }];
    rows.forEach((item, index) => {
      const line = el('div', 'sce-nick-row');
      const fields = [
        ['teacher', 'Docentnaam', 'Dhr. E.X. Ample'],
        ['abbr', 'Afkorting (mag leeg)', 'EAM'],
        ['nick', 'Nickname', 'de baas'],
      ];
      fields.forEach(([key, label, placeholder]) => {
        const input = el('input', 'sce-text');
        input.type = 'text';
        input.placeholder = placeholder;
        input.value = item[key] || '';
        input.dataset.field = key;
        input.setAttribute('aria-label', `${label} ${index + 1}`);
        line.appendChild(input);
      });
      const del = iconButton('sce-icon-btn', ICONS.trash, 'Verwijderen');
      del.type = 'button';
      del.setAttribute('aria-label', 'Deze nickname verwijderen');
      del.addEventListener('click', () => {
        line.remove();
      });
      line.appendChild(del);
      list.appendChild(line);
    });
    nickBlock.appendChild(list);
    const nickActions = el('div', 'sce-panel-actions');
    const addNick = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', '+ Nickname');
    addNick.type = 'button';
    addNick.addEventListener('click', () => {
      const line = el('div', 'sce-nick-row');
      [['teacher', 'Docentnaam', 'Dhr. E.X. Ample'], ['abbr', 'Afkorting (mag leeg)', 'EAM'], ['nick', 'Nickname', 'de baas']].forEach(
        ([key, label, placeholder]) => {
          const input = el('input', 'sce-text');
          input.type = 'text';
          input.placeholder = placeholder;
          input.dataset.field = key;
          input.setAttribute('aria-label', label);
          line.appendChild(input);
        }
      );
      const del = iconButton('sce-icon-btn', ICONS.trash, 'Verwijderen');
      del.type = 'button';
      del.setAttribute('aria-label', 'Deze nickname verwijderen');
      del.addEventListener('click', () => line.remove());
      line.appendChild(del);
      list.appendChild(line);
    });
    const saveNicks = el('button', 'sce-btn sce-btn--primary sce-btn--small', 'Nicknames bewaren');
    saveNicks.type = 'button';
    saveNicks.dataset.act = 'save-nicknames';
    saveNicks.addEventListener('click', async () => {
      const next = [...list.querySelectorAll('.sce-nick-row')]
        .map((line) => {
          const get = (key) => (line.querySelector(`[data-field="${key}"]`) || {}).value || '';
          return { teacher: get('teacher').trim(), abbr: get('abbr').trim(), nick: get('nick').trim() };
        })
        .filter((x) => x.teacher && x.nick);
      await save({ extras: { nicknames: next } });
      note(nickBlock, next.length ? `${next.length} nickname${next.length === 1 ? '' : 's'} bewaard.` : 'Nicknames uitgezet.');
    });
    nickActions.appendChild(addNick);
    nickActions.appendChild(saveNicks);
    nickBlock.appendChild(nickActions);
    host.appendChild(nickBlock);

    /* profielfoto */
    const avatarBlock = block(
      'Je eigen profielfoto',
      'Vervangt de avatar in de balk van SOMtoday door je eigen foto. Een vierkant plaatje is genoeg; we maken hem klein genoeg voor de opslag.'
    );
    avatarBlock.dataset.test = 'extra-avatar';
    avatarBlock.insertAdjacentHTML(
      'beforeend',
      `<div class="sce-avatar-row">
         <span class="sce-avatar-preview" data-role="avatar-preview">${state.extras.profilePicture ? '' : ICONS.user}</span>
         <div class="sce-avatar-actions">
           <button type="button" class="sce-btn sce-btn--tertiary sce-btn--small" data-act="avatar-pick">Foto kiezen</button>
           <button type="button" class="sce-btn sce-btn--tertiary sce-btn--small" data-act="avatar-clear">Foto weghalen</button>
         </div>
         <input type="file" accept="image/*" hidden data-act="avatar-file">
       </div>`
    );

    const previewNode = avatarBlock.querySelector('[data-role="avatar-preview"]');
    if (state.extras.profilePicture) previewNode.style.backgroundImage = `url("${state.extras.profilePicture}")`;
    const avatarInput = avatarBlock.querySelector('[data-act="avatar-file"]');
    avatarBlock.querySelector('[data-act="avatar-pick"]').addEventListener('click', () => avatarInput.click());
    avatarBlock.querySelector('[data-act="avatar-clear"]').addEventListener('click', async () => {
      await save({ extras: { profilePicture: '' } });
      rerender();
    });
    avatarInput.addEventListener('change', () => {
      const file = avatarInput.files && avatarInput.files[0];
      avatarInput.value = '';
      if (!file) return;
      if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) {
        note(avatarBlock, 'Kies een afbeeldingsbestand van maximaal 8 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = 128;
            canvas.height = 128;
            const box = canvas.getContext('2d');
            if (!box) throw new Error('Canvas niet beschikbaar');
            const side = Math.min(img.width, img.height);
            box.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 128, 128);
            save({ extras: { profilePicture: canvas.toDataURL('image/png') } }).then(rerender);
          } catch (error) {
            note(avatarBlock, 'Deze afbeelding kon niet worden verwerkt.');
          }
        };
        img.onerror = () => note(avatarBlock, 'Deze afbeelding kon niet worden gelezen.');
        img.src = String(reader.result || '');
      };
      reader.onerror = () => note(avatarBlock, 'Deze afbeelding kon niet worden gelezen.');
      reader.readAsDataURL(file);
    });
    host.appendChild(avatarBlock);

    /* Profielfoto verbergen: dezelfde SOMtoday-Mod-intentie als de privacyoptie,
       maar op verzoek direct naast de eigen profielfoto in Extra. */
    const hidePhotoBlock = block(
      'Verberg profielfoto',
      'Verbergt de foto lokaal en laat SOMtoday’s eigen initialen in het avatar zien. Je schoolfoto zelf wordt niet aangepast.'
    );
    hidePhotoBlock.dataset.test = 'extra-hide-photo';
    hidePhotoBlock.appendChild(
      toggle('Verberg profielfoto', 'Toon in plaats van de foto je voorletter(s).', uiSettings.verbergFoto === true, async (value) => {
        await ctx.update('verbergFoto', value);
        uiSettings = await ctx.read();
      })
    );
    host.appendChild(hidePhotoBlock);

    /* eigen css */
    const cssBlock = block('Eigen CSS', 'Voor wie nog meer wil. Wordt als laatste toegevoegd, dus het wint van alles.');
    cssBlock.dataset.test = 'extra-css';
    const area = el('textarea', 'sce-textarea');
    area.rows = 6;
    area.spellcheck = false;
    area.placeholder = '.bijvoorbeeld { color: red; }';
    area.value = state.extras.customCss;
    area.setAttribute('aria-label', 'Eigen CSS');
    cssBlock.appendChild(area);
    const cssActions = el('div', 'sce-panel-actions');
    const applyCss = el('button', 'sce-btn sce-btn--primary sce-btn--small', 'Toepassen');
    applyCss.type = 'button';
    applyCss.dataset.act = 'apply-css';
    applyCss.addEventListener('click', async () => {
      await save({ extras: { customCss: area.value } });
      note(cssBlock, 'Toegepast.');
    });
    const clearCss = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', 'Wissen');
    clearCss.type = 'button';
    clearCss.addEventListener('click', async () => {
      area.value = '';
      await save({ extras: { customCss: '' } });
      note(cssBlock, 'Eigen CSS weg.');
    });
    cssActions.appendChild(applyCss);
    cssActions.appendChild(clearCss);
    cssBlock.appendChild(cssActions);
    host.appendChild(cssBlock);

    /* teller */
    const counterBlock = block('Kleine dingen', '');
    counterBlock.dataset.test = 'extra-small';
    counterBlock.appendChild(
      toggle('Berichtenteller verbergen', 'Het rode rondje met het aantal ongelezen berichten.', state.extras.hideMessageCount, (value) =>
        save({ extras: { hideMessageCount: value } })
      )
    );
    host.appendChild(counterBlock);

    /* bug melden — de link naar onze GitHub-Issues-pagina woont hier sinds
       4.9.6, niet meer in het welkomstbericht */
    const issuesBlock = block(
      'Bug melden',
      'Loopt er iets mis? Zet het op de issuespagina van onze GitHub — daar zien we hem het snelst. Zet er je versie bij en wat je deed toen het misging.'
    );
    issuesBlock.dataset.test = 'extra-issues';
    const issuesActions = el('div', 'sce-panel-actions');
    const issuesHref = issuesUrl();
    if (issuesHref) {
      const issuesLink = el('a', 'sce-btn sce-btn--tertiary sce-btn--small', 'GitHub Issues openen');
      issuesLink.href = issuesHref;
      issuesLink.target = '_blank';
      issuesLink.rel = 'noopener noreferrer';
      issuesLink.dataset.act = 'issues-link';
      issuesActions.appendChild(issuesLink);
    } else {
      const issuesSoon = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', 'GitHub Issues openen');
      issuesSoon.type = 'button';
      issuesSoon.disabled = true;
      issuesSoon.dataset.act = 'issues-link';
      issuesSoon.setAttribute('aria-disabled', 'true');
      issuesActions.appendChild(issuesSoon);
      issuesActions.appendChild(el('span', 'sce-set-hint', '(de link volgt nog)'));
    }
    issuesBlock.appendChild(issuesActions);
    host.appendChild(issuesBlock);

    /* games */
    const gamesBlock = block('Spelletjes uit Somtoday Mod', 'Drie kleine spellen om even te niksen. Ze spelen over de hele pagina.');
    gamesBlock.dataset.test = 'extra-games';
    const games = el('div', 'sce-games');
    [
      ['the-dungeon', 'The Dungeon', 'Platformer met levels, munten en codes.', 'startTheDungeon'],
      ['the-escape', 'The Escape', 'Ren weg van je docent — twaalf levels.', 'startTheEscape'],
      ['grade-defender', 'Grade Defender', 'Verdedig je cijfers tegen onvoldoendes.', 'startGradeDefender'],
    ].forEach(([id, name, hint, fn]) => {
      const card = el('button', 'sce-game');
      card.type = 'button';
      card.dataset.game = id;
      card.innerHTML = `<span class="sce-game-name">${name}</span><span class="sce-game-hint">${hint}</span>`;
      card.addEventListener('click', () => {
        const start = window[fn];
        if (typeof start !== 'function') {
          note(gamesBlock, 'Dit spel is niet geladen.', 'error');
          return;
        }
        /* eerst het paneel dicht: een spel hoort het hele scherm te hebben */
        api.close();
        start();
      });
      games.appendChild(card);
    });
    gamesBlock.appendChild(games);
    host.appendChild(gamesBlock);

    /* import van Somtoday Mod */
    const importBlock = block(
      'Instellingen van Somtoday Mod overnemen',
      'Je oude Somtoday Mod-instellingen (het JSON-bestand dat hij zelf exporteert) worden omgezet naar de onze.'
    );
    importBlock.dataset.test = 'extra-import';
    importBlock.insertAdjacentHTML(
      'beforeend',
      `<div class="sce-panel-actions">
         <button type="button" class="sce-btn sce-btn--tertiary sce-btn--small" data-act="import-pick">Bestand kiezen</button>
         <input type="file" accept="application/json,.json" hidden data-act="import-file">
       </div>`
    );
    const importInput = importBlock.querySelector('[data-act="import-file"]');
    importBlock.querySelector('[data-act="import-pick"]').addEventListener('click', () => importInput.click());
    importInput.addEventListener('change', () => {
      const file = importInput.files && importInput.files[0];
      importInput.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const data = JSON.parse(String(reader.result || '{}'));
          const patch = { theme: {}, ui: {}, extras: {}, bg: {} };
          const hex = (value) => (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : '');
          if (hex(data.primarycolor)) patch.theme.primary = hex(data.primarycolor);
          if (hex(data.secondarycolor)) patch.theme.secondary = hex(data.secondarycolor);
          if (Number.isFinite(Number(data.ui))) patch.ui.transparency = Math.max(0, 100 - Number(data.ui));
          if (Number.isFinite(Number(data.uiblur))) patch.ui.blur = Number(data.uiblur);
          if (typeof data.fontname === 'string') patch.extras.font = data.fontname;
          if (typeof data.customcss === 'string') patch.extras.customCss = data.customcss;
          if (typeof data.username === 'string') patch.extras.username = data.username;
          if (typeof data.title === 'string') patch.extras.title = data.title;
          if (hex(data.backgroundcolor)) {
            patch.bg.type = 'color';
            patch.bg.color = hex(data.backgroundcolor);
          }
          await save(patch);
          note(importBlock, 'Overgenomen. Kijk even bij Thema en Achtergrond.');
          rerender();
        } catch (err) {
          note(importBlock, 'Dit lijkt geen JSON-bestand van Somtoday Mod.', 'error');
        }
      };
      reader.readAsText(file);
    });
    host.appendChild(importBlock);
  }

  /* ------------------------------------------------------------------ */
  /* EXPORTEREN                                                         */
  /* ------------------------------------------------------------------ */

  const EXPORTS = [
    {
      id: 'grades',
      name: 'Cijfers',
      hint: 'Alle jaren, alle periodes, met weging en beschrijving. Plus de cijferoverzichten als losse JSON.',
      url: 'https://leerling.somtoday.nl/cijfers/overzicht',
    },
    {
      id: 'messages',
      name: 'Berichten',
      hint: 'Postvak IN en Verzonden, met de volledige tekst en alle bijlagen.',
      url: 'https://leerling.somtoday.nl/berichten/postvak-in',
    },
    {
      id: 'study_materials',
      name: 'Studiemateriaal',
      hint: 'Per vak: bestanden, links, leermiddelen en leerdoelen.',
      url: 'https://leerling.somtoday.nl/studiewijzer',
    },
    {
      id: 'assignments',
      name: 'Inleveropdrachten',
      hint: 'Per map: opdrachten, deadlines, omschrijvingen en wat je hebt ingeleverd.',
      url: 'https://leerling.somtoday.nl/studiewijzer',
    },
  ];

  /* ------------------------------------------------------------------ */
  /* JE INSTELLINGEN MEE NEMEN                                          */
  /* ------------------------------------------------------------------ */

  /* Dit gaat over de schakelaars, niet over je cijfers: een handvol kilobyte
     JSON waarmee je op je laptop verdergaat waar je op je telefoon was
     gebleven. Je vinkt zelf aan wat er meegaat — de rest blijft staan. */
  function settingsIO() {
    const io = window.__SCE_SET_IO__;
    const section = block(
      'Je instellingen meenemen naar een andere computer',
      'Een klein bestand met alleen je schakelaars: weergave, rooster, studiewijzer, thema en achtergrond. ' +
        'Vink aan wat meegaat — je cijfers, taken en notities zitten er nooit in. Je foto\'s en video\'s ook niet; die horen in een themapack.'
    );
    section.dataset.test = 'settings-io';

    const note = el('p', 'sce-pack-note');
    note.dataset.role = 'settings-io-note';
    note.hidden = true;
    const say = (text, kind) => {
      note.textContent = text;
      note.dataset.kind = kind || 'info';
      note.hidden = false;
    };

    if (!io) {
      section.appendChild(el('p', 'sce-set-empty', 'De module voor instellingen is niet geladen.'));
      return section;
    }

    const groups = io.groups();
    const boxes = {};

    const head = el('div', 'sce-io-head');
    head.appendChild(el('span', 'sce-io-head-label', 'Wat gaat er mee?'));
    const pickAll = el('button', 'sce-btn sce-btn--ghost sce-btn--small', 'Alles');
    pickAll.type = 'button';
    pickAll.dataset.act = 'settings-io-all';
    const pickNone = el('button', 'sce-btn sce-btn--ghost sce-btn--small', 'Niets');
    pickNone.type = 'button';
    pickNone.dataset.act = 'settings-io-none';
    head.appendChild(pickAll);
    head.appendChild(pickNone);
    section.appendChild(head);

    const list = el('div', 'sce-io-list');
    list.dataset.test = 'settings-io-list';
    groups.forEach((group) => {
      const label = el('label', 'sce-io-item');
      label.dataset.group = group.id;
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.className = 'sce-io-box';
      input.checked = group.on !== false;
      input.dataset.act = 'settings-io-box';
      input.dataset.group = group.id;
      boxes[group.id] = input;
      const text = el('span', 'sce-io-text');
      text.appendChild(el('span', 'sce-io-name', group.label));
      text.appendChild(el('span', 'sce-io-hint', group.hint));
      label.appendChild(input);
      label.appendChild(text);
      list.appendChild(label);
    });
    section.appendChild(list);

    const setAll = (value) => {
      Object.values(boxes).forEach((box) => {
        box.checked = value;
      });
      updateCount();
    };
    pickAll.addEventListener('click', () => setAll(true));
    pickNone.addEventListener('click', () => setAll(false));

    const chosen = () => {
      const out = {};
      Object.entries(boxes).forEach(([id, box]) => {
        out[id] = box.checked;
      });
      return out;
    };

    const countLine = el('p', 'sce-io-count');
    const updateCount = () => {
      const n = Object.values(boxes).filter((box) => box.checked).length;
      countLine.textContent =
        n === 0 ? 'Niets aangevinkt — vink minstens één onderdeel aan.' : `${n} van ${groups.length} onderdelen gaan mee.`;
      countLine.classList.toggle('is-warn', n === 0);
      exportBtn.disabled = n === 0;
      importBtn.disabled = n === 0;
    };
    Object.values(boxes).forEach((box) => box.addEventListener('change', updateCount));

    const actions = el('div', 'sce-panel-actions');
    const exportBtn = el('button', 'sce-btn sce-btn--primary sce-btn--small');
    exportBtn.type = 'button';
    exportBtn.dataset.act = 'settings-export';
    exportBtn.innerHTML = `${ICONS.download}<span>Instellingen exporteren</span>`;

    const importBtn = el('button', 'sce-btn sce-btn--tertiary sce-btn--small');
    importBtn.type = 'button';
    importBtn.dataset.act = 'settings-import';
    importBtn.innerHTML = `${ICONS.upload}<span>Instellingen importeren</span>`;

    const fileInput = el('input');
    fileInput.type = 'file';
    fileInput.accept = '.json,application/json';
    fileInput.hidden = true;
    fileInput.dataset.act = 'settings-io-file';

    actions.appendChild(exportBtn);
    actions.appendChild(importBtn);
    actions.appendChild(fileInput);
    section.appendChild(actions);
    section.appendChild(countLine);
    section.appendChild(note);
    updateCount();

    exportBtn.addEventListener('click', async () => {
      try {
        const data = await io.download(chosen());
        const how = io.count(data);
        say(
          `Klaar: ${how.keys} instellingen uit ${how.groups} onderdelen zitten in het bestand. Open het op je andere computer bij Instellingen → Exporteren → Instellingen importeren.`,
          'ok'
        );
      } catch (err) {
        say(String((err && err.message) || err), 'error');
      }
    });

    importBtn.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!file) return;
      importBtn.disabled = true;
      say(`Bezig met inlezen: ${file.name}…`, 'busy');
      try {
        const result = await io.install(file, chosen());
        if (!result.ok) {
          say(result.message || 'Dit bestand konden we niet lezen.', 'error');
          importBtn.disabled = false;
          return;
        }
        const how = io.count(result.data);
        say(
          `Gelukt: ${how.keys} instellingen uit ${how.groups} onderdelen staan erin. Alles is al toegepast — staat er nog iets oud op het scherm, herlaad dan even.`,
          'ok'
        );
        const reload = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', 'Pagina herladen');
        reload.type = 'button';
        reload.dataset.act = 'settings-io-reload';
        reload.addEventListener('click', () => location.reload());
        note.after(reload);
        importBtn.disabled = false;
      } catch (err) {
        importBtn.disabled = false;
        say(String((err && err.message) || err), 'error');
      }
    });

    return section;
  }

  async function renderExport(host) {
    const intro = block(
      'Alles wat je in SOMtoday hebt, in één bestand',
      'De export opent SOMtoday in een nieuw tabblad, loopt zelf door je gegevens heen en zet alles in een ZIP: JSON-bestanden, een HTML-pagina die je gewoon kunt openen, en alle bijlagen. Alles gebeurt in je eigen browser — er gaat niets naar een server.'
    );
    intro.dataset.test = 'export-intro';
    host.appendChild(intro);

    host.appendChild(settingsIO());

    const engine = window.__SCE_EXPORT__;
    const grid = el('div', 'sce-export-grid');
    EXPORTS.forEach((item) => {
      const card = el('div', 'sce-export-card');
      card.dataset.export = item.id;
      card.innerHTML = `
        <span class="sce-export-icon">${EXPORT_ICONS[item.id] || ''}</span>
        <span class="sce-export-name">${item.name}</span>
        <span class="sce-export-hint">${item.hint}</span>`;
      const button = el('button', 'sce-btn sce-btn--primary sce-btn--small', 'Exporteren');
      button.type = 'button';
      button.dataset.act = 'start-export';
      button.addEventListener('click', async () => {
        if (!engine) {
          note(grid, 'De exportmodule is niet geladen.', 'error');
          return;
        }
        await engine.start(item.id, item.url);
        note(grid, `${item.name}: de export begint in een nieuw tabblad. Laat dat tabblad openstaan tot hij klaar is.`);
      });
      card.appendChild(button);
      grid.appendChild(card);
    });
    grid.dataset.test = 'export-cards';
    host.appendChild(grid);

    if (!engine) {
      host.appendChild(el('p', 'sce-set-empty', 'De exportmodule is niet geladen.'));
      return;
    }

    const history = await engine.history();
    const last = block('Je laatste exports', 'Ze staan alleen op dit apparaat.');
    last.dataset.test = 'export-history';
    if (!history.length) {
      last.appendChild(el('p', 'sce-media-empty', 'Nog niets geëxporteerd.'));
    } else {
      const list = el('ul', 'sce-export-history');
      history.slice(0, 6).forEach((row) => {
        const li = el('li');
        const when = new Date(row.at);
        li.textContent = `${row.name} — ${when.toLocaleDateString('nl-NL')} ${when.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}`;
        list.appendChild(li);
      });
      last.appendChild(list);
    }
    host.appendChild(last);

    const footer = block('', 'Wat je exporteert kan persoonlijke informatie van anderen bevatten (docenten, klasgenoten). Deel het niet zomaar.');
    footer.appendChild(
      el('p', 'sce-set-hint', 'Tip: de ZIP opent met een eigen pagina — dubbelklik op het HTML-bestand en je leest alles terug zoals in SOMtoday.')
    );
    host.appendChild(footer);
  }

  /* ------------------------------------------------------------------ */
  /* THEMAPACKS                                                         */
  /* ------------------------------------------------------------------ */

  /* een berichtje dat één keer na het opnieuw tekenen van de lijst komt */
  let packFlash = null;
  let themeFlash = null;

  const packCounts = (pack) => {
    const items = (pack && pack.media) || [];
    const photos = items.filter((item) => item.kind === 'image').length;
    const gifs = items.filter((item) => item.kind === 'gif').length;
    const videos = items.filter((item) => item.kind === 'video').length;
    const links = items.filter((item) => item.kind === 'url').length;
    const parts = [];
    if (photos) parts.push(`${photos} foto${photos === 1 ? '' : "'s"}`);
    if (gifs) parts.push(`${gifs} GIF${gifs === 1 ? '' : "'s"}`);
    if (videos) parts.push(`${videos} video${videos === 1 ? '' : "'s"}`);
    if (links) parts.push(`${links} link${links === 1 ? '' : 's'}`);
    if (pack && pack.look && pack.look.extras && pack.look.extras.customCss) parts.push('eigen CSS');
    return parts.join(' · ') || 'alleen kleuren';
  };

  /* `bare` laat de kop en de kleine knoppenrij weg: het tabblad Themapacks
     heeft die al groot bovenaan staan. */
  function renderPacks(host, ctx, options) {
    const bare = !!(options && options.bare);
    host.innerHTML = '';
    const packs = window.__SCE_PACKS__;
    const engine = mod();
    if (!packs || !engine) {
      host.appendChild(el('p', 'sce-set-empty', 'De themapack-module is niet geladen.'));
      return;
    }

    const section = block(
      bare
        ? ''
        : 'Themapacks',
      bare
        ? ''
        : 'Eén ZIP met je hele uiterlijk: je achtergrond (foto\'s, GIF\'s en video\'s), je kleuren, je lettertype en je eigen CSS. Zet hem op je andere apparaten of geef hem aan een vriend — niemand hoeft iets uit te pakken.'
    );
    section.dataset.test = 'packs';
    host.appendChild(section);

    const state = engine.state();
    const list = packs.list();

    /* ---- de knoppen ---- */
    const tools = el('div', 'sce-pack-tools');
    const importBtn = el('button', 'sce-btn sce-btn--tertiary sce-btn--small');
    importBtn.type = 'button';
    importBtn.dataset.act = 'pack-import';
    importBtn.innerHTML = `${ICONS.upload}<span>Themapack importeren</span>`;
    const makeBtn = el('button', 'sce-btn sce-btn--primary sce-btn--small');
    makeBtn.type = 'button';
    makeBtn.dataset.act = 'pack-create';
    makeBtn.innerHTML = `${ICONS.download}<span>Maak een themapack</span>`;
    const fileInput = el('input');
    fileInput.type = 'file';
    fileInput.accept = '.zip,application/zip';
    fileInput.hidden = true;
    fileInput.dataset.act = 'pack-file';
    fileInput.setAttribute('aria-label', 'Kies een themapack (ZIP)');
    tools.appendChild(importBtn);
    tools.appendChild(makeBtn);
    tools.appendChild(fileInput);
    if (!bare) section.appendChild(tools);

    /* ---- het berichtje van de vorige stap ---- */
    const message = el('p', 'sce-pack-note');
    message.dataset.role = 'pack-note';
    message.dataset.test = 'pack-note';
    message.hidden = true;
    if (packFlash && packFlash.where !== 'tab') {
      message.textContent = packFlash.text;
      message.dataset.kind = packFlash.kind || 'info';
      message.hidden = false;
      packFlash = null;
    }
    section.appendChild(message);

    const say = (text, kind) => {
      message.textContent = text;
      message.dataset.kind = kind || 'info';
      message.hidden = !text;
    };

    /* ---- het formulier om er zelf een te maken ---- */
    const form = el('div', 'sce-pack-form');
    form.hidden = true;
    form.dataset.test = 'pack-form';
    form.innerHTML = `
      <div class="sce-pack-form-row">
        <label class="sce-pack-field">
          <span>Naam van je themapack</span>
          <input class="sce-text" type="text" maxlength="48" placeholder="Bijvoorbeeld: Noorderlicht" data-field="name">
        </label>
      </div>
      <div class="sce-pack-form-row">
        <label class="sce-pack-field">
          <span>Jouw naam (de maker)</span>
          <input class="sce-text" type="text" maxlength="40" placeholder="Zoals je op de kaart wilt staan" data-field="maker">
        </label>
      </div>
      <div class="sce-pack-form-row">
        <span class="sce-pack-field-label">De foto's en video's zijn…</span>
        <div class="sce-set-opts sce-pack-photos" role="group" aria-label="Van wie zijn de beelden?">
          <button type="button" class="sce-set-opt is-on" data-photos="own" aria-pressed="true">Van mij</button>
          <button type="button" class="sce-set-opt" data-photos="other" aria-pressed="false">Van iemand anders</button>
        </div>
      </div>
      <div class="sce-pack-form-row" data-role="credit-row" hidden>
        <label class="sce-pack-field">
          <span>Wie heeft de beelden gemaakt?</span>
          <input class="sce-text" type="text" maxlength="160" placeholder="Naam of link — dit komt als credit in het pack" data-field="credit">
        </label>
      </div>
      <div class="sce-panel-actions">
        <button type="button" class="sce-btn sce-btn--primary sce-btn--small" data-act="pack-make">Themapack downloaden (.zip)</button>
        <button type="button" class="sce-btn sce-btn--tertiary sce-btn--small" data-act="pack-cancel">Annuleren</button>
      </div>
      <p class="sce-pack-hint">Je hoeft niets uit te pakken: een vriend opent Som++, gaat naar <b>Uiterlijk → Themapacks</b> en kiest <b>Themapack importeren</b>. Alles staat dan meteen goed.</p>`;
    section.appendChild(form);

    const nameField = form.querySelector('[data-field="name"]');
    const makerField = form.querySelector('[data-field="maker"]');
    const creditField = form.querySelector('[data-field="credit"]');
    const creditRow = form.querySelector('[data-role="credit-row"]');
    let photos = 'own';

    const preset = (engine.themes || []).find((theme) => theme.id === state.theme.preset);
    nameField.value = preset && preset.id !== 'standaard' ? preset.name : 'Mijn thema';
    makerField.value = state.packMaker || '';

    form.querySelectorAll('[data-photos]').forEach((button) => {
      button.addEventListener('click', () => {
        photos = button.dataset.photos;
        form.querySelectorAll('[data-photos]').forEach((other) => {
          const on = other === button;
          other.classList.toggle('is-on', on);
          other.setAttribute('aria-pressed', String(on));
        });
        creditRow.hidden = photos !== 'other';
      });
    });

    const openForm = (open) => {
      form.hidden = !open;
      makeBtn.classList.toggle('is-on', !!open);
      if (open) nameField.focus();
    };
    makeBtn.addEventListener('click', () => openForm(form.hidden));
    /* het tabblad opent hetzelfde formulier met zijn eigen grote knop */
    section.sceOpenForm = () => {
      openForm(true);
      form.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    form.querySelector('[data-act="pack-cancel"]').addEventListener('click', () => openForm(false));

    /* ---- importeren ---- */
    importBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!file) return;
      say(`Bezig met inlezen: ${file.name}…`, 'busy');
      importBtn.disabled = true;
      try {
        const data = await packs.read(file);
        const { pack, warnings } = await packs.install(data);
        const extra = warnings && warnings.length ? ` Niet meegenomen: ${warnings.slice(0, 3).join(', ')}.` : '';
        packFlash = {
          text: `Themapack "${pack.name}" van ${pack.maker} geïmporteerd — klik op Gebruiken om hem te gebruiken.${extra}`,
          kind: warnings && warnings.length ? 'warn' : 'info',
        };
        renderPacks(host, ctx, options);
      } catch (err) {
        importBtn.disabled = false;
        say(String((err && err.message) || err), 'error');
      }
    });

    /* ---- zelf een pack maken ---- */
    form.querySelector('[data-act="pack-make"]').addEventListener('click', async () => {
      const name = String(nameField.value || '').trim();
      const maker = String(makerField.value || '').trim();
      if (!name) {
        say('Geef je themapack eerst een naam.', 'error');
        nameField.focus();
        return;
      }
      if (!maker) {
        say('Vul je naam in — die komt op de kaart van je themapack te staan.', 'error');
        makerField.focus();
        return;
      }
      const makeButton = form.querySelector('[data-act="pack-make"]');
      makeButton.disabled = true;
      say('Bezig met inpakken…', 'busy');
      try {
        await engine.save({ packMaker: maker }, { silent: true });
        const record = await packs.registerCurrent({
          name,
          maker,
          photos,
          credit: photos === 'other' ? creditField.value : '',
        });
        const file = await packs.download(record.id);
        packs.downloadBlob(file.blob, file.filename);
        packFlash = {
          text: `"${record.name}" is gedownload als ${file.filename} — en staat nu ook in je lijst, dus je kunt hem hier op je andere apparaten zo weer gebruiken.`,
          kind: 'info',
        };
        renderPacks(host, ctx, options);
      } catch (err) {
        makeButton.disabled = false;
        say(String((err && err.message) || err), 'error');
      }
    });

    /* ---- de lijst met pakketten ---- */
    const grid = el('div', 'sce-pack-grid');
    grid.dataset.test = 'pack-list';
    section.appendChild(grid);

    if (!list.length) {
      const empty = el('div', 'sce-pack-empty');
      empty.innerHTML = `
        <span class="sce-pack-empty-icon" aria-hidden="true">${ICONS.pack}</span>
        <b>Nog geen themapacks</b>
        <span>Importeer er een van iemand anders, of maak er zelf een van je huidige uiterlijk.</span>`;
      grid.appendChild(empty);
      return;
    }

    list.forEach((pack) => {
      const card = el('article', 'sce-pack' + (pack.applied ? ' is-applied' : ''));
      card.dataset.pack = pack.id;
      card.dataset.test = 'pack-card';

      const preview = el('div', 'sce-pack-preview');
      if (pack.preview) {
        const img = el('img');
        img.src = pack.preview;
        img.alt = `Voorbeeld van ${pack.name}`;
        img.loading = 'lazy';
        preview.appendChild(img);
      } else {
        const fallback = el('span', 'sce-pack-nopreview');
        fallback.style.background = `linear-gradient(135deg, ${(pack.look && pack.look.theme && pack.look.theme.primary) || '#0067c2'}, ${
          (pack.look && pack.look.theme && pack.look.theme.secondary) || '#12b6a4'
        })`;
        fallback.appendChild(el('span', 'sce-pack-nopreview-mark', 'Som++'));
        preview.appendChild(fallback);
      }
      if (pack.applied) {
        const badge = el('span', 'sce-pack-badge');
        badge.innerHTML = `${ICONS.check}<span>In gebruik</span>`;
        preview.appendChild(badge);
      }
      card.appendChild(preview);

      const body = el('div', 'sce-pack-body');
      body.appendChild(el('h4', 'sce-pack-name', pack.name));
      body.appendChild(el('p', 'sce-pack-maker', `van ${pack.maker}`));
      body.appendChild(el('p', 'sce-pack-meta', packCounts(pack)));
      if (pack.photos === 'other') {
        body.appendChild(el('p', 'sce-pack-credit', pack.credit ? `Beelden van iemand anders: ${pack.credit}` : 'Beelden van iemand anders.'));
      }
      card.appendChild(body);

      const actions = el('div', 'sce-pack-actions');
      const use = el('button', 'sce-btn sce-btn--primary sce-btn--small', 'Gebruiken');
      use.type = 'button';
      use.dataset.act = 'pack-apply';
      use.addEventListener('click', async () => {
        use.disabled = true;
        try {
          await packs.apply(pack.id);
          packFlash = { text: `"${pack.name}" staat nu op je SOMtoday.`, kind: 'info' };
          ctx.rerender();
        } catch (err) {
          use.disabled = false;
          say(String((err && err.message) || err), 'error');
        }
      });

      const down = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', 'Downloaden');
      down.type = 'button';
      down.dataset.act = 'pack-download';
      down.addEventListener('click', async () => {
        down.disabled = true;
        try {
          const file = await packs.download(pack.id);
          packs.downloadBlob(file.blob, file.filename);
          say(`"${pack.name}" is gedownload als ${file.filename}.`, 'info');
        } catch (err) {
          say(String((err && err.message) || err), 'error');
        }
        down.disabled = false;
      });

      const remove = el('button', 'sce-btn sce-btn--tertiary sce-btn--small is-danger', 'Verwijderen');
      remove.type = 'button';
      remove.dataset.act = 'pack-remove';
      let armed = false;
      remove.addEventListener('click', async () => {
        if (!armed) {
          armed = true;
          remove.textContent = 'Zeker weten?';
          window.setTimeout(() => {
            armed = false;
            remove.textContent = 'Verwijderen';
          }, 4000);
          return;
        }
        remove.disabled = true;
        try {
          await packs.remove(pack.id);
          packFlash = { text: `"${pack.name}" is verwijderd.`, kind: 'info' };
          ctx.rerender();
        } catch (err) {
          remove.disabled = false;
          say(String((err && err.message) || err), 'error');
        }
      });

      actions.appendChild(use);
      actions.appendChild(down);
      actions.appendChild(remove);
      card.appendChild(actions);
      grid.appendChild(card);
    });
  }

  /* ------------------------------------------------------------------ */
  /* INFO                                                               */
  /* ------------------------------------------------------------------ */

  const CREDITS = [
    ['Jona Zwetsloot', 'Somtoday Mod & ExportToday', 'https://github.com/Jona-Zwetsloot'],
    ['Wokki20', 'Somtoday Mod', 'https://github.com/levkris'],
    ['timmah12341', 'Somtoday Mod', 'https://github.com/timmah12341'],
    ['minionguyjpro', 'Somtoday Mod', 'https://github.com/Minionguyjpro'],
    ['JxxIT', 'Somtoday Mod', 'https://github.com/JxxIT'],
  ];

  async function renderInfo(host) {
    const card = el('div', 'sce-info');
    card.dataset.test = 'info';
    /* de adressen staan op één plek (settings.js); hier vallen we terug op
       dezelfde twee als die er niet zijn */
    const LINKS = Object.assign(
      {
        benjamin: 'https://github.com/benjaminvijge',
        daniel: 'https://github.com/danielkleingunnewiek',
      },
      window.__SCE_LINKS__ && typeof window.__SCE_LINKS__ === 'object' ? window.__SCE_LINKS__ : {}
    );
    let releaseVersion = window.__SCE_SET__.version || '1.2.0';
    try {
      const manifest = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest && chrome.runtime.getManifest();
      if (manifest && (manifest.version_name || manifest.version)) releaseVersion = manifest.version_name || manifest.version;
    } catch (e) {
      /* fixture/non-extension context: use the current release fallback */
    }

    card.innerHTML = `
      <div class="sce-info-head">
        <span class="sce-info-logo" aria-hidden="true">${ICONS.logo}</span>
        <div>
          <h3 class="sce-info-name">Som<span class="sce-info-plus">++</span></h3>
          <p class="sce-info-version">versie ${releaseVersion} · met geïntegreerde <b>Somtoday Mod</b> van Jona Zwetsloot</p>
        </div>
      </div>

      <div class="sce-info-text">
        <p>
          <b>Som++</b> heeft <b>absoluut niets te maken</b> met Topicus Learning B.V. of SOMtoday.
          Alle logo's en merken zijn van hun respectvolle eigenaren.
        </p>
        <p class="sce-info-warn">
          <b>Heb je voor Som++ betaald? Dan ben je opgelicht.</b>
          Som++ is gratis. Iemand die er geld voor vraagt, doet dat zonder toestemming.
        </p>
        <p>
          Som++ gebruikt dezelfde originele licentie als Somtoday Mod:
          <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.nl" target="_blank" rel="noopener noreferrer">
            Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International Public License
          </a> (CC BY-NC-SA 4.0).
        </p>
        <p>Som++ is compleet vrij van trackers, advertenties en dergelijke.</p>
      </div>

      <!-- de makers van Som++ staan bovenaan en groot; de mensen van
           Somtoday Mod daaronder, kleiner — zij bouwden de basis waar wij
           op verder zijn gegaan. -->
      <h4 class="sce-info-sub sce-info-sub--makers">Som++ is gemaakt door</h4>
      <ul class="sce-info-credits sce-info-credits--makers" data-test="makers">
        <li>
          <a href="${LINKS.benjamin}" target="_blank" rel="noopener noreferrer">
            <span class="sce-info-avatar">B</span>
            <span class="sce-info-credit-text"><b>Benjamin Vijge / Roboben</b><span>github.com/benjaminvijge</span></span>
          </a>
        </li>
        <li>
          <a href="${LINKS.daniel}" target="_blank" rel="noopener noreferrer">
            <span class="sce-info-avatar">D</span>
            <span class="sce-info-credit-text"><b>Daniel Klein Gunnewiek</b><span>github.com/danielkleingunnewiek</span></span>
          </a>
        </li>
      </ul>

      <h4 class="sce-info-sub sce-info-sub--basis">Somtoday Mod is gemaakt door</h4>
      <ul class="sce-info-credits sce-info-credits--basis" data-test="credits">
        ${CREDITS.map(
          ([name, what, url]) => `
          <li>
            <a href="${url}" target="_blank" rel="noopener noreferrer">
              <span class="sce-info-avatar">${name.slice(0, 1)}</span>
              <span class="sce-info-credit-text"><b>${name}</b><span>${what}</span></span>
            </a>
          </li>`
        ).join('')}
      </ul>

      <div class="sce-info-foot">
        <a class="sce-btn sce-btn--tertiary sce-btn--small" href="${(window.__SCE_LINKS__ && window.__SCE_LINKS__.repo) || 'https://github.com/benjaminvijge/Somplusplus'}" target="_blank" rel="noopener noreferrer">Som++ op GitHub</a>
        <a class="sce-btn sce-btn--tertiary sce-btn--small" href="https://github.com/Jona-Zwetsloot/Somtoday-Mod" target="_blank" rel="noopener noreferrer">Somtoday Mod op GitHub</a>
        <a class="sce-btn sce-btn--tertiary sce-btn--small" href="https://github.com/Jona-Zwetsloot/ExportToday" target="_blank" rel="noopener noreferrer">ExportToday op GitHub</a>
      </div>
    `;
    host.appendChild(card);

    /* het welkomstbericht nog eens willen lezen (of de importknoppen
       opnieuw willen gebruiken) */
    const again = el('div', 'sce-info-foot sce-info-foot--welcome');
    const welcomeBtn = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', 'Welkomstbericht opnieuw bekijken');
    welcomeBtn.type = 'button';
    welcomeBtn.dataset.act = 'welcome-again';
    welcomeBtn.addEventListener('click', () => {
      const welcome = window.__SCE_WELCOME__;
      if (!welcome) {
        welcomeBtn.textContent = 'Het welkomstbericht is niet geladen.';
        welcomeBtn.disabled = true;
        return;
      }
      api.close();
      welcome.show();
    });
    again.appendChild(welcomeBtn);
    host.appendChild(again);
  }

  /* ---------------------------------------------------------------- */
  /* Addons — preview van de manager, beschikbaarheid in december     */
  /* ---------------------------------------------------------------- */

  async function renderAddons(host) {
    host.innerHTML = '';
    const card = el('div', 'sce-set-group sce-addon-page');
    card.dataset.group = 'addons';
    card.innerHTML = `
      <h3 class="sce-set-group-title">Add-ons</h3>
      <p class="sce-set-group-hint">Beheer straks extra functies voor Som++ vanuit één plek.</p>
      <section class="sce-addon-stage" aria-label="Voorbeeld van addonbeheer">
        <div class="sce-addon-manager" aria-hidden="true">
          <div class="sce-addon-manager-head">
            <div><strong>Add-onbeheer</strong><span>Je uitbreidingen</span></div>
            <button type="button" disabled>+ Add-on toevoegen</button>
          </div>
          <div class="sce-addon-row">
            <span class="sce-addon-mark">S</span><span class="sce-addon-copy"><strong>Voorbeeld-add-on</strong><small>Een extra functie voor SOMtoday</small></span>
            <span class="sce-addon-enabled">Ingeschakeld</span><button type="button" disabled>Laden</button>
          </div>
          <div class="sce-addon-row">
            <span class="sce-addon-mark sce-addon-mark--blue">✦</span><span class="sce-addon-copy"><strong>Handige uitbreiding</strong><small>Wordt hier straks beheerd</small></span>
            <span class="sce-addon-disabled">Uit</span><button type="button" disabled>Inschakelen</button>
          </div>
          <div class="sce-addon-row">
            <span class="sce-addon-mark sce-addon-mark--orange">↻</span><span class="sce-addon-copy"><strong>Update beschikbaar</strong><small>Beheer updates en laden</small></span>
            <span class="sce-addon-enabled">Bijwerken</span><button type="button" disabled>Update</button>
          </div>
        </div>
        <div class="sce-addon-coming">
          <span class="sce-addon-coming-label">Binnenkort</span>
          <h4>Add-ons komen eraan</h4>
          <p>Add-ons verschijnen waarschijnlijk in december. Dan kun je ze hier inschakelen en beheren.</p>
          <a class="sce-btn sce-btn--primary" href="https://github.com/benjaminvijge/somplusplus-addons" target="_blank" rel="noopener noreferrer">
            Bekijk de add-ons op GitHub <span aria-hidden="true">↗</span>
          </a>
        </div>
      </section>
    `;
    host.appendChild(card);
  }

  /* ------------------------------------------------------------------ */
  /* CIJFERS: hoe jouw school rekent én welke kleur elk oordeel krijgt   */
  /* ------------------------------------------------------------------ */

  /* Dit stond tot 5.4.8 achter een tandwiel op de cijferpagina zelf. Het
     hoort bij de instellingen: daar zoek je het, daar staat de rest ook.
     De ladder, de letters en de kleuren bewaren we in `sceState.gradeScale`
     (dezelfde sleutel als de cijferpagina leest). */

  const SCE_KEY = 'sceState';
  const SCE_HAS_CHROME = () => !!(typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local);

  function readWholeState() {
    return new Promise((resolve) => {
      if (SCE_HAS_CHROME()) {
        try {
          chrome.storage.local.get(SCE_KEY, (value) => {
            if (chrome.runtime && chrome.runtime.lastError) return resolve({});
            resolve((value && value[SCE_KEY]) || {});
          });
          return;
        } catch (e) {
          resolve({});
          return;
        }
      }
      try {
        resolve(JSON.parse(localStorage.getItem(SCE_KEY) || '{}') || {});
      } catch (e) {
        resolve({});
      }
    });
  }

  function writeWholeState(state) {
    if (SCE_HAS_CHROME()) {
      try {
        chrome.storage.local.set({ [SCE_KEY]: state });
      } catch (e) {
        /* niets aan te doen */
      }
    } else {
      try {
        localStorage.setItem(SCE_KEY, JSON.stringify(state));
      } catch (e) {
        /* vol */
      }
    }
    /* de cijferpagina (en de startpagina) lezen meteen opnieuw */
    try {
      document.dispatchEvent(new CustomEvent('sce:settings'));
    } catch (e) {
      /* geen CustomEvent */
    }
  }

  const fmtCijfer = (n) => String(Number(n).toFixed(1)).replace('.', ',');

  /* de hele schaal zoals hij in de opslag staat, met onze standaard eronder */
  function scaleOrDefault(raw, base) {
    const block = raw && typeof raw === 'object' ? raw[base.key] : null;
    const out = {
      bands: { ...base.starts },
      enabled: { ...(base.enabled || Object.fromEntries(base.bands.map((band) => [band.id, true]))) },
      letters: { ...base.letters },
      customGrades: (base.customGrades || []).map((item) => ({ ...item })),
      colors: { ...base.defaults },
      koers: base.koers,
      koersCijfer: base.koersCijfer,
    };
    if (!block || typeof block !== 'object') return out;
    if (block.bands && typeof block.bands === 'object') {
      Object.keys(base.starts).forEach((id) => {
        const n = Number(block.bands[id]);
        if (Number.isFinite(n)) out.bands[id] = Math.min(10, Math.max(1, Math.round(n * 100) / 100));
      });
    }
    if (block.enabled && typeof block.enabled === 'object') {
      Object.keys(out.enabled).forEach((id) => {
        if (typeof block.enabled[id] === 'boolean') out.enabled[id] = block.enabled[id];
      });
    }
    if (!Object.values(out.enabled).some(Boolean)) out.enabled = { ...(base.enabled || Object.fromEntries(base.bands.map((band) => [band.id, true]))) };
    if (block.letters && typeof block.letters === 'object') {
      Object.keys(out.letters).forEach((key) => {
        const n = Number(block.letters[key]);
        if (Number.isFinite(n) && n >= 1 && n <= 10) out.letters[key] = Math.round(n * 10) / 10;
      });
    }
    if (Array.isArray(block.customGrades)) {
      const seen = new Set();
      out.customGrades = block.customGrades.slice(0, 40).map((item) => {
        if (!item || typeof item !== 'object') return null;
        const label = String(item.label || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        const value = Number(item.value);
        const key = label.toLocaleUpperCase('nl-NL');
        if (!label || seen.has(key) || !Number.isFinite(value) || value < 1 || value > 10) return null;
        seen.add(key);
        return { label, value: Math.round(value * 10) / 10, good: item.good === true };
      }).filter(Boolean);
    }
    if (block.colors && typeof block.colors === 'object') {
      Object.keys(out.colors).forEach((id) => {
        const naam = String(block.colors[id] || '');
        if (base.colors[naam]) out.colors[id] = naam;
      });
    }
    if (typeof block.koers === 'boolean') out.koers = block.koers;
    const k = Number(block.koersCijfer);
    if (Number.isFinite(k) && k >= 1 && k <= 10) out.koersCijfer = Math.round(k * 10) / 10;
    /* de treden moeten klimmen */
    const order = ['matig', 'voldoende', 'ruim', 'goed', 'uitstekend'];
    for (let i = 1; i < order.length; i += 1) {
      if (out.bands[order[i]] < out.bands[order[i - 1]]) out.bands[order[i]] = out.bands[order[i - 1]];
    }
    return out;
  }

  /* De cijferpagina levert de ladder en de kleuren aan (window.__SCE_BANDS__).
     Is die module er niet — bijvoorbeeld op een pagina waar de cijfers nog
     niet geladen zijn — dan gebruiken we deze kopie, zodat de instellingen er
     altijd staan. De waarden zijn exact dezelfde. */
  const BANDS_FALLBACK = {
    bands: [
      { id: 'onvoldoende', name: 'Onvoldoende' },
      { id: 'matig', name: 'Matig' },
      { id: 'voldoende', name: 'Voldoende' },
      { id: 'ruim', name: 'Ruim voldoende' },
      { id: 'goed', name: 'Goed' },
      { id: 'uitstekend', name: 'Uitstekend' },
    ],
    starts: { matig: 5.0, voldoende: 5.5, ruim: 7.0, goed: 8.0, uitstekend: 9.0 },
    enabled: { onvoldoende: true, matig: true, voldoende: true, ruim: true, goed: true, uitstekend: true },
    colors: {
      rood: { label: 'Rood', light: '#d32f0d', dark: '#ff7a63' },
      oranje: { label: 'Oranje', light: '#da6710', dark: '#f2a24d' },
      amber: { label: 'Amber', light: '#b8860b', dark: '#e0b23a' },
      groen: { label: 'Groen', light: '#2f7d32', dark: '#5ec46b' },
      donkergroen: { label: 'Donkergroen', light: '#1f6b3f', dark: '#4fb87a' },
      blauw: { label: 'Blauw', light: '#0059b3', dark: '#6cb2ff' },
      teal: { label: 'Teal', light: '#0f7a86', dark: '#4fc3d4' },
      paars: { label: 'Paars', light: '#6a3fb5', dark: '#b393e8' },
      grijs: { label: 'Grijs', light: '#576275', dark: '#a9b4bf' },
    },
    colorIds: ['rood', 'oranje', 'amber', 'groen', 'donkergroen', 'blauw', 'teal', 'paars', 'grijs'],
    defaults: { onvoldoende: 'rood', matig: 'oranje', voldoende: 'amber', ruim: 'groen', goed: 'donkergroen', uitstekend: 'teal' },
    letters: { A1: 3.0, A2: 5.0, B1: 6.5, B2: 7.5, C1: 8.5, C2: 9.5, O: 4.0, V: 6.8, RV: 7.5, G: 8.5, U: 9.0, ZG: 9.5, '1F': 4.5, '2F': 5.5, '3F': 7.0, '4F': 8.5 },
    customGrades: [{ label: '<2F', value: 4.0, good: false }, { label: 'Op weg naar <2F', value: 4.5, good: false }, { label: 'Op weg naar 2F', value: 5.0, good: false }],
    letterGroups: [
      { id: 'erk', title: 'ERK-niveaus (talen)', hint: 'A1 tot en met C2, zoals SOMtoday ze bij een taaltoets zet.', letters: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
      { id: 'nl', title: 'Letters van je school', hint: 'O, V, RV (ruim voldoende), G, U (uitstekend) en ZG.', letters: ['O', 'V', 'RV', 'G', 'U', 'ZG'] },
      { id: 'referentieniveau', title: 'Referentieniveaus (taal)', hint: '1F, 2F, 3F en 4F — de niveaus die je school bij Nederlands en de talen gebruikt.', letters: ['1F', '2F', '3F', '4F'] },
    ],
    koers: true,
    koersCijfer: 6.8,
    key: 'gradeScale',
  };

  async function renderCijfers(host, ctx) {
    host.innerHTML = '';
    const base = window.__SCE_BANDS__ || BANDS_FALLBACK;
    const raw = await readWholeState();
    let scale = scaleOrDefault(raw, base);
    const rerender = () => renderCijfers(host, ctx);

    /* Cijfereditor en op-koerskeuzes horen bij Instellingen, niet bij het
       SOMtoday-cijferoverzicht. De cijfermodule bewaart deze waarden samen
       met de bestaande cijfercache. */
    const tools = block('Cijfers aanpassen', 'Pas cijfers en de op-koersstatus per vak aan. Een eigen keuze vervangt de status van SOMtoday.');
    tools.dataset.test = 'grade-tools';
    const edit = el('button', 'sce-set-button', 'Cijfers aanpassen');
    edit.type = 'button';
    edit.addEventListener('click', () => {
      const api = window.__SCE_CIJFERS__;
      if (api && api.edit) api.edit();
    });
    tools.appendChild(edit);
    tools.appendChild(el('p', 'sce-set-hint', 'In de editor kun je ook per vak SOMtoday’s op-koersstatus overschrijven.'));
    host.appendChild(tools);

    const save = async (patch) => {
      const vers = await readWholeState();
      const next = vers && typeof vers === 'object' ? vers : {};
      /* Een kleur kiezen hoort de kleuren zichtbaar te maken, ook als de
         globale cijferkleuren-schakelaar eerder uit is gezet. */
      if (patch.colors) next.settings = { ...(next.settings || {}), cijferKleuren: true };
      const huidig = next[base.key] && typeof next[base.key] === 'object' ? next[base.key] : {};
      const samen = { ...huidig, ...patch };
      if (patch.bands) samen.bands = { ...(huidig.bands || {}), ...patch.bands };
      if (patch.enabled) samen.enabled = { ...(huidig.enabled || {}), ...patch.enabled };
      if (patch.letters) samen.letters = { ...(huidig.letters || {}), ...patch.letters };
      if (patch.customGrades) samen.customGrades = patch.customGrades.map((item) => ({ ...item }));
      if (patch.colors) samen.colors = { ...(huidig.colors || {}), ...patch.colors };
      next[base.key] = samen;
      writeWholeState(next);
      scale = scaleOrDefault(next, base);
      rerender();
    };

    /* ---- de ladder ---- */
    const ladder = block(
      'Zo werken cijfers op jouw school',
      'Elke school rekent anders. Zet hier de ladder van jouw school neer: bij welk cijfer begint een trede? Het geldt meteen voor je gemiddelde, het rondje, de grafiek en alle kleuren.'
    );
    ladder.dataset.test = 'grade-ladder';

    const rows = el('ul', 'sce-band-list');
    base.bands.forEach((band, index) => {
      const li = el('li', 'sce-band-row');
      li.dataset.band = band.id;
      const enabled = scale.enabled[band.id] !== false;
      if (!enabled) li.dataset.disabled = '1';
      /* het rondje laat meteen de gekozen kleur zien — ook als de cijferpagina
         zelf niet geladen is */
      const dotKleur = base.colors[scale.colors[band.id]] || base.colors[base.defaults[band.id]];
      li.style.setProperty('--sce-band-dot', dotKleur.light);
      li.style.setProperty('--sce-band-dot-dark', dotKleur.dark);

      const dot = el('span', 'sce-band-dot');
      dot.setAttribute('aria-hidden', 'true');
      li.appendChild(dot);

      const text = el('span', 'sce-band-text');
      text.appendChild(el('b', 'sce-band-name', band.name));
      const from = index === 0 ? 1 : scale.bands[band.id];
      const next = base.bands[index + 1];
      const to = next ? scale.bands[next.id] : 10;
      const bereik = !enabled
        ? 'Niet meegenomen in uitleg en verdeling'
        : !next
          ? `vanaf ${fmtCijfer(from)}`
          : `${fmtCijfer(from)} t/m ${fmtCijfer(Math.max(from, Math.round((to - 0.1) * 10) / 10))}`;
      text.appendChild(el('span', 'sce-band-range', bereik));
      li.appendChild(text);

      if (index === 0) {
        li.appendChild(el('span', 'sce-band-fixed', enabled ? 'onder 5,0' : 'uitgeschakeld'));
      } else {
        const field = el('label', 'sce-band-field');
        field.appendChild(el('span', '', 'vanaf'));
        const input = el('input', 'sce-band-input');
        input.type = 'number';
        input.min = '1';
        input.max = '10';
        input.step = '0.1';
        input.inputMode = 'decimal';
        input.value = Number(scale.bands[band.id]).toFixed(1);
        input.disabled = !enabled;
        input.dataset.band = band.id;
        input.dataset.act = 'band';
        input.setAttribute('aria-label', `Vanaf welk cijfer begint ${band.name}`);
        input.addEventListener('change', () => {
          const v = Number(String(input.value).replace(',', '.'));
          if (!Number.isFinite(v)) return rerender();
          save({ bands: { [band.id]: Math.min(10, Math.max(1, Math.round(v * 10) / 10)) } });
        });
        field.appendChild(input);
        li.appendChild(field);
      }
      const include = el('label', 'sce-band-include');
      const includeInput = el('input');
      includeInput.type = 'checkbox';
      includeInput.checked = enabled;
      includeInput.dataset.act = 'band-enabled';
      includeInput.dataset.band = band.id;
      includeInput.setAttribute('aria-label', `${enabled ? 'Mee' : 'Neem niet mee'} tellen: ${band.name}`);
      includeInput.addEventListener('change', () => save({ enabled: { [band.id]: includeInput.checked } }));
      include.appendChild(includeInput);
      include.appendChild(el('span', '', 'Meerekenen'));
      li.appendChild(include);
      rows.appendChild(li);
    });
    ladder.appendChild(rows);
    host.appendChild(ladder);

    /* ---- de kleur van elk oordeel ---- */
    const kleuren = block(
      'Kleur bij elk oordeel',
      'Kies zelf hoe een onvoldoende, een voldoende of een 9 eruitziet — rood, groen, blauw, wat jij prettig vindt. Het geldt voor je cijfers, de balkjes, het rondje, de legenda en de grafiek, ook in donkere modus. Het rondje met voldoende/onvoldoende pakt de kleur van <b>Ruim voldoende</b> en die van <b>Onvoldoende</b>.'
    );
    kleuren.dataset.test = 'grade-colors';

    base.bands.forEach((band) => {
      const line = el('div', 'sce-set-row sce-set-row--stack sce-band-color');
      line.dataset.band = band.id;
      const text = el('span', 'sce-set-text');
      text.appendChild(el('span', 'sce-set-label', band.name));
      text.appendChild(el('span', 'sce-set-hint', 'Welke kleur hoort bij dit oordeel?'));
      line.appendChild(text);

      const swatches = el('span', 'sce-band-swatches');
      swatches.setAttribute('role', 'group');
      swatches.setAttribute('aria-label', `Kleur voor ${band.name}`);
      base.colorIds.forEach((id) => {
        const kleur = base.colors[id];
        const button = el('button', 'sce-band-swatch' + (scale.colors[band.id] === id ? ' is-on' : ''));
        button.type = 'button';
        button.dataset.color = id;
        button.dataset.band = band.id;
        button.style.setProperty('--swatch', kleur.light);
        button.style.setProperty('--swatch-dark', kleur.dark);
        button.setAttribute('aria-pressed', String(scale.colors[band.id] === id));
        button.setAttribute('aria-label', `${kleur.label} voor ${band.name}`);
        button.title = kleur.label;
        button.addEventListener('click', () => save({ colors: { [band.id]: id } }));
        swatches.appendChild(button);
      });
      line.appendChild(swatches);
      kleuren.appendChild(line);
    });

    const kleurActions = el('div', 'sce-panel-actions');
    const kleurReset = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', 'Standaardkleuren');
    kleurReset.type = 'button';
    kleurReset.addEventListener('click', () => save({ colors: { ...base.defaults } }));
    kleurActions.appendChild(kleurReset);
    kleuren.appendChild(kleurActions);
    host.appendChild(kleuren);

    /* ---- letters en niveaus ---- */
    const letters = block(
      'Letters en niveaus',
      'Krijg je een letter in plaats van een cijfer? Zet hier wat die waard is. Dan doen ze gewoon mee in je gemiddelde en in je overzicht.'
    );
    letters.dataset.test = 'grade-letters';
    base.letterGroups.forEach((group) => {
      const wrap = el('div', 'sce-band-letters');
      wrap.dataset.group = group.id;
      const head = el('div', 'sce-band-letter-head');
      head.appendChild(el('b', '', group.title));
      head.appendChild(el('span', '', group.hint));
      wrap.appendChild(head);
      const grid = el('div', 'sce-band-letter-grid');
      group.letters.forEach((letter) => {
        const field = el('label', 'sce-band-letter');
        field.appendChild(el('span', 'sce-band-letter-key', letter));
        const input = el('input', 'sce-band-input');
        input.type = 'number';
        input.min = '1';
        input.max = '10';
        input.step = '0.1';
        input.inputMode = 'decimal';
        input.value = Number(scale.letters[letter]).toFixed(1);
        input.dataset.letter = letter;
        input.dataset.act = 'letter';
        input.setAttribute('aria-label', `${letter} telt als cijfer`);
        input.addEventListener('change', () => {
          const v = Number(String(input.value).replace(',', '.'));
          if (!Number.isFinite(v)) return rerender();
          save({ letters: { [letter]: Math.min(10, Math.max(1, Math.round(v * 10) / 10)) } });
        });
        field.appendChild(input);
        grid.appendChild(field);
      });
      wrap.appendChild(grid);
      letters.appendChild(wrap);
    });
    host.appendChild(letters);

    /* ---- eigen beoordelingstypes, bijvoorbeeld <2F of "op weg naar 2F" ---- */
    const customGrades = block(
      'Eigen beoordelingstypes',
      'Voeg labels toe die jouw school gebruikt. Kies de cijferwaarde voor gemiddelden en vink aan of Som++ dit type als goed/voldoende moet tellen.'
    );
    customGrades.dataset.test = 'grade-custom-types';
    const customHelp = el('p', 'sce-custom-grade-help', 'Voorbeelden: <2F, Op weg naar <2F, Op weg naar 2F. Bestaande niveaus zoals 1F–4F kun je hierboven instellen.');
    customGrades.appendChild(customHelp);
    const customList = el('div', 'sce-custom-grade-list');
    const updateCustomTypes = (next) => save({ customGrades: next });
    const showCustomError = (message) => {
      customHelp.textContent = message;
      customHelp.dataset.kind = 'error';
    };
    scale.customGrades.forEach((item, index) => {
      const row = el('div', 'sce-custom-grade-row');
      row.dataset.index = String(index);
      const labelField = el('label', 'sce-custom-grade-label');
      labelField.appendChild(el('span', '', 'Label zoals SOMtoday het toont'));
      const labelInput = el('input', 'sce-custom-grade-name');
      labelInput.type = 'text';
      labelInput.maxLength = 40;
      labelInput.value = item.label;
      labelInput.placeholder = 'bijv. Op weg naar <2F';
      labelInput.setAttribute('aria-label', `Naam van beoordelingstype ${item.label}`);
      labelInput.addEventListener('change', () => {
        const label = String(labelInput.value || '').replace(/\\s+/g, ' ').trim().slice(0, 40);
        const key = label.toLocaleUpperCase('nl-NL');
        const exists = scale.customGrades.some((other, otherIndex) => otherIndex !== index && other.label.toLocaleUpperCase('nl-NL') === key);
        const builtIn = Object.keys(scale.letters).some((letter) => letter.toLocaleUpperCase('nl-NL') === key.replace(/\\s+/g, ''));
        if (!label || exists || builtIn) {
          showCustomError(!label ? 'Vul een label in.' : 'Dit label bestaat al bij de ingebouwde niveaus of in deze lijst.');
          return;
        }
        const next = scale.customGrades.map((entry, entryIndex) => entryIndex === index ? { ...entry, label } : { ...entry });
        updateCustomTypes(next);
      });
      labelField.appendChild(labelInput);
      row.appendChild(labelField);

      const valueField = el('label', 'sce-custom-grade-value');
      valueField.appendChild(el('span', '', 'Telt mee als cijfer'));
      const valueInput = el('input', 'sce-custom-grade-number');
      valueInput.type = 'text';
      valueInput.inputMode = 'decimal';
      valueInput.value = fmtCijfer(item.value);
      valueInput.setAttribute('aria-label', `Cijferwaarde voor ${item.label}`);
      valueInput.addEventListener('change', () => {
        const value = Number(String(valueInput.value).trim().replace(',', '.'));
        if (!Number.isFinite(value) || value < 1 || value > 10) {
          showCustomError('De cijferwaarde moet tussen 1,0 en 10,0 liggen.');
          return;
        }
        const next = scale.customGrades.map((entry, entryIndex) => entryIndex === index ? { ...entry, value: Math.round(value * 10) / 10 } : { ...entry });
        updateCustomTypes(next);
      });
      valueField.appendChild(valueInput);
      row.appendChild(valueField);

      const goodLabel = el('label', 'sce-custom-grade-good');
      const goodInput = el('input');
      goodInput.type = 'checkbox';
      goodInput.checked = item.good === true;
      goodInput.setAttribute('aria-label', `Tel ${item.label} als goed/voldoende`);
      goodInput.addEventListener('change', () => {
        const next = scale.customGrades.map((entry, entryIndex) => entryIndex === index ? { ...entry, good: goodInput.checked } : { ...entry });
        updateCustomTypes(next);
      });
      goodLabel.append(goodInput, el('span', '', 'Goed / voldoende'));
      row.appendChild(goodLabel);

      const remove = el('button', 'sce-btn sce-btn--tertiary sce-btn--small sce-custom-grade-remove', 'Verwijderen');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Verwijder beoordelingstype ${item.label}`);
      remove.addEventListener('click', () => updateCustomTypes(scale.customGrades.filter((_, entryIndex) => entryIndex !== index)));
      row.appendChild(remove);
      customList.appendChild(row);
    });
    customGrades.appendChild(customList);
    const addCustom = el('button', 'sce-btn sce-btn--secondary sce-btn--small sce-custom-grade-add', '＋ Eigen type toevoegen');
    addCustom.type = 'button';
    addCustom.addEventListener('click', () => {
      let n = scale.customGrades.length + 1;
      let label = `Eigen type ${n}`;
      while (scale.customGrades.some((item) => item.label.toLocaleUpperCase('nl-NL') === label.toLocaleUpperCase('nl-NL'))) {
        n += 1;
        label = `Eigen type ${n}`;
      }
      updateCustomTypes([...scale.customGrades, { label, value: 5.5, good: false }]);
    });
    customGrades.appendChild(addCustom);
    host.appendChild(customGrades);

    /* ---- op koers ---- */
    const koers = block('Lig je op koers', 'SOMtoday zegt bij elk vak of je op koers ligt. Bepaal hier of dat zwaarder weegt dan het cijfer.');
    koers.dataset.test = 'grade-koers';
    koers.appendChild(
      toggle(
        'Laat "op koers" zwaarder wegen dan het cijfer',
        'Zegt SOMtoday <b>ja</b>, dan is dat vak goed; bij <b>nee</b> niet — ook als het cijfer er anders over denkt.',
        scale.koers,
        (aan) => save({ koers: !!aan })
      )
    );
    const koersRow = row('Een vak dat alleen "op koers" heeft, telt als', 'Zo telt het mee in je gemiddelde.');
    const koersField = el('label', 'sce-band-field sce-band-field--koers');
    const koersInput = el('input', 'sce-band-input');
    koersInput.type = 'number';
    koersInput.min = '1';
    koersInput.max = '10';
    koersInput.step = '0.1';
    koersInput.inputMode = 'decimal';
    koersInput.value = Number(scale.koersCijfer).toFixed(1);
    koersInput.setAttribute('aria-label', 'Een vak dat alleen op koers heeft telt als');
    koersInput.addEventListener('change', () => {
      const v = Number(String(koersInput.value).replace(',', '.'));
      if (!Number.isFinite(v)) return rerender();
      save({ koersCijfer: Math.min(10, Math.max(1, Math.round(v * 10) / 10)) });
    });
    koersField.appendChild(koersInput);
    koersRow.appendChild(koersField);
    koers.appendChild(koersRow);

    const reset = el('div', 'sce-panel-actions');
    const resetBtn = el('button', 'sce-btn sce-btn--tertiary sce-btn--small', 'Alles terug naar de standaard');
    resetBtn.type = 'button';
    resetBtn.dataset.act = 'grade-reset';
    resetBtn.addEventListener('click', () => save({ bands: { ...base.starts }, letters: { ...base.letters }, customGrades: (base.customGrades || []).map((item) => ({ ...item })), colors: { ...base.defaults }, koers: base.koers, koersCijfer: base.koersCijfer }));
    reset.appendChild(resetBtn);
    koers.appendChild(reset);
    host.appendChild(koers);
  }

  /* ------------------------------------------------------------------ */
  /* PRIVACY                                                            */
  /* ------------------------------------------------------------------ */

  /* Privacy-instelling voor persoonlijke gegevens. De profielfoto-schakelaar
     staat bij de eigen avatar-instellingen onder Extra. */
  async function renderPrivacy(host, ctx) {
    host.innerHTML = '';
    let settings = await ctx.read();

    const schakel = (key, label, hint, blokHint, test) => {
      const section = block(label, blokHint);
      section.dataset.test = test;
      const node = toggle(label, hint, settings[key] === true, async (value) => {
        await ctx.update(key, value);
        settings = await ctx.read();
        document.dispatchEvent(new CustomEvent('sce:settings'));
      });
      node.dataset.key = key;
      section.appendChild(node);
      return section;
    };

    host.appendChild(
      schakel(
        'blurGegevens',
        'Blur persoonlijke gegevens',
        'Je naam, je leerlingnummer, je e-mailadres en de gegevens van je ouders komen achter een waas te staan; je leest ze pas als je er met je muis over gaat.',
        'Handig als je een scherm deelt of in de klas zit.',
        'privacy-blur'
      )
    );
  }

  /* ------------------------------------------------------------------ */
  /* melden bij settings.js                                             */
  /* ------------------------------------------------------------------ */

  api.register({ id: 'uiterlijk', label: 'Uiterlijk', render: renderUiterlijk });
  /* hidden: dit is geen eigen tabblad — het hangt onder de bestaande groep
     Cijfers, zodat de instellingen daar staan waar je ze zoekt */
  api.register({ id: 'cijfers', label: 'Cijfers', render: renderCijfers, hidden: true });
  /* Themapacks staat sinds 5.5 onder Uiterlijk (subkop). De id blijft
     bestaan zodat oude links en knoppen er nog komen. */
  api.register({ id: 'themapacks', label: 'Themapacks', render: renderPacksTab, hidden: true });
  api.register({ id: 'privacy', label: 'Privacy', render: renderPrivacy, after: 'uiterlijk' });
  api.register({
    id: 'games', label: 'Games', after: 'cijfers',
    render: async (host) => {
      host.innerHTML = '';
      const section = block('Website Classics', 'Klassieke browsergames, los van de spellen uit Somtoday Mod.');
      section.dataset.test = 'website-classics';
      const cards = el('div', 'sce-games');
      const detention = el('a', 'sce-game sce-classic-game');
      detention.dataset.game = 'detention-dash';
      detention.href = window.__SCE_GAMES_API__ && window.__SCE_GAMES_API__.detentionDashUrl
        ? window.__SCE_GAMES_API__.detentionDashUrl()
        : '#';
      detention.target = '_blank';
      detention.rel = 'noopener noreferrer';
      detention.innerHTML = '<span class="sce-game-name">Detention Dash</span><span class="sce-game-hint">Ontsnap uit het huiswerklokaal in deze 2.5D-platformgame. Opent in een nieuw tabblad.</span>';
      detention.addEventListener('click', (event) => {
        if (detention.getAttribute('href') === '#') {
          event.preventDefault();
          note(section, 'Detention Dash is nog niet geladen. Herlaad Somtoday en probeer opnieuw.', 'error');
        }
      });
      cards.appendChild(detention);
      section.appendChild(cards);
      host.appendChild(section);
    },
  });
  /* oude namen blijven werken: een link of een oude knop naar "achtergrond"
     of "thema" komt gewoon op Uiterlijk uit */
  api.register({ id: 'achtergrond', label: 'Achtergrond', render: renderUiterlijk, hidden: true });
  api.register({ id: 'thema', label: 'Thema', render: renderUiterlijk, hidden: true });
  api.register({ id: 'extra', label: 'Extra', render: renderExtra });
  api.register({ id: 'exporteren', label: 'Exporteren', render: renderExport });
  api.register({ id: 'info', label: 'Info', render: renderInfo });
  api.register({ id: 'addons', label: 'Addons', render: renderAddons });
  }

  boot(0);

})();
