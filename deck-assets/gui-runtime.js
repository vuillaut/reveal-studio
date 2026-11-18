/* reveal-studio — lance reveal.js avec la configuration du deck. Fichier réécrit par reveal-studio. */
(function () {
  var cfg = {};
  var el = document.getElementById('reveal-config');
  try {
    cfg = JSON.parse((el && el.textContent) || '{}');
  } catch (e) {
    console.error('reveal-studio : configuration invalide', e);
  }
  var plugins = [];
  if (window.RevealNotes) plugins.push(window.RevealNotes);
  if (window.RevealHighlight) plugins.push(window.RevealHighlight);
  cfg.plugins = plugins;
  if (cfg.center === undefined) cfg.center = false;
  Reveal.initialize(cfg).then(function () {
    if (/[?&]autoprint\b/.test(location.search)) {
      setTimeout(function () { window.print(); }, 1200);
    }
  });
})();
