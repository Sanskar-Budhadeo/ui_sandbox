// Offline sandbox stub: no remote marketing asset overrides fetched.
(function () {
  function applyDefaults() {
    var imgs = document.querySelectorAll('img[data-marketing-asset="medikno-logo.png"]');
    imgs.forEach(function (img) {
      if (!img.getAttribute('src')) {
        img.setAttribute('src', '/medikno-logo.png');
      }
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyDefaults);
  } else {
    applyDefaults();
  }
})();
