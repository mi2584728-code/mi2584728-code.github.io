(function () {
  var html = document.documentElement;
  var nodes = Array.prototype.slice.call(document.querySelectorAll('[data-en]'));
  var buttons = Array.prototype.slice.call(document.querySelectorAll('.lang button'));

  // keep the Arabic wording that is already in the page
  nodes.forEach(function (n) { n.dataset.ar = n.innerHTML; });

  var meta = {
    ar: {
      title: 'محمد إبراهيم · مطور ويب ومدرس ICT',
      desc: 'محمد إبراهيم: مطور ويب ومدرس ICT. مشاريع ويب كاملة، مشاريع WebGL، وتطبيقات Java، مع روابط شغالة لكل مشروع.'
    },
    en: {
      title: 'Mohamed Ibrahem · Web Developer & ICT Teacher',
      desc: 'Mohamed Ibrahem, web developer and ICT teacher. Full web apps, raw WebGL projects and Java desktop apps, each with a live link.'
    }
  };

  function setLang(lang) {
    var ar = lang !== 'en';

    html.lang = ar ? 'ar' : 'en';
    html.dir = ar ? 'rtl' : 'ltr';
    document.body.classList.toggle('lang-en', !ar);

    nodes.forEach(function (n) {
      n.innerHTML = ar ? n.dataset.ar : n.dataset.en;
    });

    buttons.forEach(function (b) {
      b.classList.toggle('on', b.dataset.lang === (ar ? 'ar' : 'en'));
    });

    document.title = meta[ar ? 'ar' : 'en'].title;
    var d = document.querySelector('meta[name="description"]');
    if (d) d.setAttribute('content', meta[ar ? 'ar' : 'en'].desc);

    try { localStorage.setItem('mohamed-lang', ar ? 'ar' : 'en'); } catch (e) {}
  }

  buttons.forEach(function (b) {
    b.addEventListener('click', function () { setLang(b.dataset.lang); });
  });

  var saved = null;
  try { saved = localStorage.getItem('mohamed-lang'); } catch (e) {}
  if (saved === 'en') setLang('en');
})();
