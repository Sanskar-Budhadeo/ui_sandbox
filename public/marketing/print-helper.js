// Robust "Download as PDF" trigger — waits for every <img> to finish
// loading, then auto-shrinks each .sheet so content fits the page
// (prevents bottom clipping), then opens the print dialog.
(function () {
  function waitForImages() {
    var imgs = Array.from(document.images || []);
    return Promise.all(imgs.map(function (img) {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise(function (res) {
        img.addEventListener('load', res, { once: true });
        img.addEventListener('error', res, { once: true });
        setTimeout(res, 4000);
      });
    }));
  }

  // Wrap each sheet's children in a .sheet-inner div (idempotent) so we can
  // transform-scale the content to fit when it overflows.
  function ensureInner(sheet) {
    if (sheet.querySelector(':scope > .sheet-inner')) return sheet.querySelector(':scope > .sheet-inner');
    var inner = document.createElement('div');
    inner.className = 'sheet-inner';
    inner.style.transformOrigin = 'top left';
    inner.style.width = '100%';
    inner.style.height = '100%';
    while (sheet.firstChild) inner.appendChild(sheet.firstChild);
    sheet.appendChild(inner);
    return inner;
  }

  function fitSheet(sheet) {
    var inner = ensureInner(sheet);
    // reset any previous transform
    inner.style.transform = '';
    inner.style.width = '100%';
    inner.style.height = '100%';
    // temporarily allow overflow to measure true content size
    var prevOverflow = sheet.style.overflow;
    sheet.style.overflow = 'visible';
    inner.style.height = 'auto';
    var contentH = inner.scrollHeight;
    var pageH = sheet.clientHeight;
    if (contentH > pageH + 1) {
      // scale down so content fits within the page height
      var scale = Math.max(0.55, pageH / contentH);
      // give content the un-scaled width so layout doesn't reflow narrower
      inner.style.width = (100 / scale) + '%';
      inner.style.height = (100 / scale) + '%';
      inner.style.transform = 'scale(' + scale + ')';
    } else {
      inner.style.height = '100%';
    }
    sheet.style.overflow = prevOverflow || '';
  }

  function fitAll() {
    document.querySelectorAll('.sheet').forEach(fitSheet);
  }

  window.mediknoPrint = function () {
    var btn = document.querySelector('[data-print-btn]');
    if (btn) { btn.disabled = true; btn.textContent = 'Preparing PDF…'; }
    requestAnimationFrame(function () {
      waitForImages().then(function () {
        // two passes: first wrap+fit, second re-fit after fonts settle
        fitAll();
        setTimeout(function () {
          fitAll();
          setTimeout(function () {
            window.print();
            if (btn) {
              setTimeout(function () {
                btn.disabled = false;
                btn.textContent = 'Download as PDF';
              }, 800);
            }
          }, 200);
        }, 150);
      });
    });
  };

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-print-btn]').forEach(function (el) {
      el.addEventListener('click', function (e) { e.preventDefault(); window.mediknoPrint(); });
    });
    // also re-fit on window resize so screen preview stays usable
    window.addEventListener('beforeprint', fitAll);
    window.addEventListener('marketing-assets-applied', fitAll);
    window.addEventListener('load', function () { setTimeout(fitAll, 120); });
  });
})();
