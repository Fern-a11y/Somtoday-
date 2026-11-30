/* =====================================================================
   Som++ — page-console (page context)
   Console-commando's die zichtbaar zijn in de page-console van de browser.
   Content scripts draaien in een geïsoleerde wereld, dus deze functies
   moeten op het echte page-window staan.
   ===================================================================== */

(function () {
  'use strict';

  if (window.__SCE_PAGE_CONSOLE__) return;
  window.__SCE_PAGE_CONSOLE__ = true;

  /* Deze functies worden aangeroepen via custom events die mod.js opvangt.
     We zetten ze op het page window zodat ze in de console werken. */
  window.startkerst = function () {
    document.dispatchEvent(new Event('sce:startkerst'));
  };

  window.stopkerst = function () {
    document.dispatchEvent(new Event('sce:stopkerst'));
  };

  console.log('[Som++] page-console geladen: startkerst() / stopkerst() beschikbaar');
})();
