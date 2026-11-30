/* Geheim consolecommando voor Sommy.
 * Dit script draait in de MAIN-world zodat het commando in de gewone DevTools-
 * console beschikbaar is. Het leest of verstuurt geen pagina- of roosterdata.
 */
(() => {
  'use strict';
  const FLAG = '__SCE_SUPERSECRET_INSTALLED__';
  if (window[FLAG]) return;
  try {
    Object.defineProperty(window, FLAG, { value: true, configurable: false, enumerable: false });
    Object.defineProperty(window, 'supersecret', {
      configurable: false,
      enumerable: false,
      get() {
        try { window.dispatchEvent(new Event('sce:sommy-secret')); } catch (e) { /* no-op */ }
        return '🎉 Sommy heeft een geheime feestmodus geopend.';
      },
    });
  } catch (e) {
    /* Een al bestaand site-eigendom nooit overschrijven. */
  }
})();
