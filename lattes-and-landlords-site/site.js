/* Lattes and Landlords: scroll behaviour. Everything here is progressive enhancement:
   without JavaScript, or with reduced motion, the page is a plain, fully readable document. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var bar = document.getElementById('bar');
  var now = document.getElementById('now');
  var dots = [].slice.call(document.querySelectorAll('.awning-dots a'));
  var chapters = [].slice.call(document.querySelectorAll('[data-chapter]'));
  var pin = document.getElementById('turn');
  var pinLines = pin ? [].slice.call(pin.querySelectorAll('.pin-line')) : [];
  var pinImg = pin ? pin.querySelector('[data-pin-zoom]') : null;
  var drift = [].slice.call(document.querySelectorAll('[data-parallax]'));
  var ticking = false;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // hero entrance once fonts are in (or after a short timeout)
  function ready() { root.classList.add('ready'); }
  if (document.fonts && document.fonts.ready) {
    var done = false;
    var go = function () { if (!done) { done = true; requestAnimationFrame(ready); } };
    document.fonts.ready.then(go); setTimeout(go, 1200);
  } else { ready(); }

  function update() {
    ticking = false;
    var vh = window.innerHeight;
    var max = Math.max(1, root.scrollHeight - vh);
    if (bar) bar.style.clipPath = 'inset(0 ' + (100 - clamp(window.scrollY / max, 0, 1) * 100).toFixed(2) + '% 0 0)';

    // current chapter: the last section whose top has passed the middle of the viewport
    var cur = null, ref = vh * 0.45;
    chapters.forEach(function (c) { if (c.getBoundingClientRect().top <= ref) cur = c; });
    if (now) now.textContent = cur ? cur.getAttribute('data-chapter') : '';
    var fig = cur && cur.getAttribute('data-fig');
    dots.forEach(function (d, i) {
      if (fig && String(i + 1) === fig) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
    });

    if (reduce) return;

    // gentle photo drift
    drift.forEach(function (img) {
      var f = img.parentNode, r = f.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      var rel = clamp(((r.top + r.height / 2) - vh / 2) / (vh / 2 + r.height / 2), -1, 1);
      img.style.transform = 'translate3d(0,' + (-rel * 0.07 * r.height).toFixed(1) + 'px,0)';
    });

    // pinned interlude: lines appear and the photo settles as you scroll
    if (pin) {
      var pr = pin.getBoundingClientRect();
      var p = clamp(-pr.top / Math.max(1, pr.height - vh), 0, 1);
      pinLines.forEach(function (l, i) { l.classList.toggle('on', p >= 0.04 + i * 0.22); });
      if (pinImg) pinImg.parentNode.style.setProperty('--s', (1.12 - 0.12 * p).toFixed(3));
    }
  }

  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();

  // chart draw-in, once, when the chart scrolls into view
  if (reduce || !('IntersectionObserver' in window)) return;
  function prep(wrapId, setup) {
    var el = document.getElementById(wrapId);
    if (!el) return null;
    var items = setup(el);
    if (!items.length) return null;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.disconnect();
        items.forEach(function (fn) { fn(); });
      });
    }, { threshold: 0.35 });
    io.observe(el);
  }
  prep('lines-plot', function (el) {
    var fns = [];
    [].forEach.call(el.querySelectorAll('polyline'), function (pl, i) {
      var len = pl.getTotalLength ? pl.getTotalLength() : 0;
      if (!len) return;
      pl.style.strokeDasharray = len; pl.style.strokeDashoffset = len;
      pl.style.transition = 'stroke-dashoffset 1.4s cubic-bezier(.3,.6,.2,1) ' + (i * 0.18) + 's';
      fns.push(function () { pl.style.strokeDashoffset = 0; });
    });
    [].forEach.call(el.querySelectorAll('circle'), function (c, i) {
      c.style.opacity = 0; c.style.transition = 'opacity .5s ease ' + (0.9 + (i % 3) * 0.3) + 's';
      fns.push(function () { c.style.opacity = 1; });
    });
    return fns;
  });
  ['scatter-a', 'scatter-b'].forEach(function (id) {
    prep(id, function (el) {
      var fns = [], cs = [].slice.call(el.querySelectorAll('circle[fill]:not([fill="none"])'));
      cs.forEach(function (c, i) {
        c.style.opacity = 0; c.style.transition = 'opacity .5s ease ' + ((i % 25) * 0.025) + 's';
        fns.push(function () { c.style.opacity = 1; });
      });
      return fns;
    });
  });
})();
