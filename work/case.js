/* case pages: language toggle + reading progress, same storage key as the home page */
(function () {
  var KEY = 'mohamed-lang';
  var html = document.documentElement;
  function applyLang(lang) {
    var en = lang === 'en';
    html.lang = en ? 'en' : 'ar';
    html.dir = en ? 'ltr' : 'rtl';
    document.body.classList.toggle('lang-en', en);
    var nodes = document.querySelectorAll('[data-en]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.dataset.ar === undefined) el.dataset.ar = el.textContent;
      el.textContent = en ? el.dataset.en : el.dataset.ar;
    }
    var btns = document.querySelectorAll('[data-lang]');
    for (var j = 0; j < btns.length; j++) {
      btns[j].setAttribute('aria-pressed', btns[j].dataset.lang === lang ? 'true' : 'false');
    }
    try { localStorage.setItem(KEY, lang); } catch (e) {}
  }
  var saved = 'ar';
  try { saved = localStorage.getItem(KEY) || 'ar'; } catch (e) {}
  if (saved === 'en') applyLang('en');
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-lang]') : null;
    if (!b) return;
    applyLang(b.dataset.lang);
  });

  var bar = document.querySelector('.bar');
  if (bar) {
    var el = document.createElement('span');
    el.className = 'bar-prog'; el.setAttribute('aria-hidden', 'true');
    bar.appendChild(el);
    var raf = 0;
    function upd() {
      raf = 0;
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var p = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
      el.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    }
    addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
    addEventListener('resize', upd); upd();
  }
})();

/* mobile menu: close the panel after tapping a link */
document.addEventListener('click', function (e) {
  var a = e.target.closest ? e.target.closest('.mnav-panel a') : null;
  if (!a) return;
  var d = a.closest('details');
  if (d) d.removeAttribute('open');
});
