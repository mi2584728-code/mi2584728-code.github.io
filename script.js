/* Language toggle + scroll reveals. */
(function () {
  var KEY = 'mohamed-lang';
  var html = document.documentElement;

  function applyLang(lang) {
    var en = lang === 'en';
    html.lang = en ? 'en' : 'ar';
    html.dir = en ? 'ltr' : 'rtl';
    document.body.classList.toggle('lang-en', en);
    document.title = en ? 'Mohamed Ibrahem · Web Developer' : 'محمد إبراهيم · مطور ويب';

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

  /* scroll reveals */
  var items = document.querySelectorAll('.reveal');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduce || !('IntersectionObserver' in window)) {
    for (var k = 0; k < items.length; k++) items[k].classList.add('in');
    return;
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) {
        en.target.classList.add('in');
        io.unobserve(en.target);
      }
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.06 });

  for (var m = 0; m < items.length; m++) io.observe(items[m]);
})();

/* mobile menu: close the panel after tapping a link */
document.addEventListener('click', function (e) {
  var a = e.target.closest ? e.target.closest('.mnav-panel a') : null;
  if (!a) return;
  var d = a.closest('details');
  if (d) d.removeAttribute('open');
});
