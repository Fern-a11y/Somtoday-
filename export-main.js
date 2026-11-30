/* =====================================================================
   SOMtoday — bijlagen vangen (main world)

   SOMtoday geeft het echte adres van een bijlage pas als je erop klikt:
   de pagina roept dan window.open() aan, of klikt zelf een <a> aan. In de
   "isolated world" van een content script kunnen we die twee niet
   onderscheppen — daarom draait dit kleine bestand in de wereld van de
   pagina zelf (manifest: "world": "MAIN").

   Het doet één ding: zolang de export aan staat, het adres oppakken en
   doorgeven aan export.js. De klik zelf wordt tegengehouden, zodat er
   geen tien tabbladen opengaan.
   ===================================================================== */
(() => {
  'use strict';

  const enabled = () => {
    try {
      return localStorage.getItem('somtodayExportEnabled') === 'true';
    } catch (e) {
      return false;
    }
  };

  const report = (url) => {
    if (!url) return;
    window.dispatchEvent(new CustomEvent('ATTACHMENT_CAPTURED', { detail: { url: String(url) } }));
  };

  if (!window.__sceExportHooked) {
    window.__sceExportHooked = true;

    const originalOpen = window.open;
    window.open = function (url, target, features) {
      if (enabled()) {
        report(url);
        return null;
      }
      return originalOpen.apply(this, arguments);
    };

    const originalClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (enabled()) {
        report(this.href);
        return undefined;
      }
      return originalClick.apply(this, arguments);
    };
  }
})();
