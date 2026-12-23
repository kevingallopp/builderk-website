// Design and real house slider, photos in build order, and the front of each plan.
// Every photo and caption is already in the page, so it all reads without this file. Videos start and stop from a5.js.
(function () {
  'use strict';
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var each = function (selector, scope, fn) { Array.prototype.forEach.call((scope || document).querySelectorAll(selector), fn); };

  // ---- slider ----
  each('[data-rb-pair]', null, function (box) {
    var pair = box.querySelector('.rb-pair'), range = pair.querySelector('input');
    var set = function (value) { pair.style.setProperty('--x', value + '%'); };
    range.addEventListener('input', function () { pair.classList.remove('slide'); set(range.value); });
    each('[data-to]', box, function (button) {
      button.addEventListener('click', function () { pair.classList.add('slide'); range.value = button.dataset.to; set(button.dataset.to); });
    });
  });

  // ---- photos in build order ----
  each('[data-rb-film]', null, function (box) {
    var film = box.querySelector('.rb-film'), prev = box.querySelector('[data-step="-1"]'), next = box.querySelector('[data-step="1"]');
    var step = function (way) { film.scrollBy({left: way * (film.firstElementChild.offsetWidth + 16), behavior: calm ? 'auto' : 'smooth'}); };
    var ends = function () { prev.disabled = film.scrollLeft < 8; next.disabled = film.scrollLeft > film.scrollWidth - film.clientWidth - 8; };
    prev.addEventListener('click', function () { step(-1); });
    next.addEventListener('click', function () { step(1); });
    film.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1);
    });
    film.addEventListener('scroll', ends, {passive: true});
    window.addEventListener('resize', ends);
    ends();
  });

  // ---- one plan, several fronts ----
  each('[data-rb-looks]', null, function (box) {
    // The styles page images come in 900 and 2000 px. A plan with its own fronts gives a full path and its sizes.
    var img = box.querySelector('img'), buttons = box.querySelectorAll('[data-look]'), sizes = (box.dataset.sizes || '900,2000').split(',');
    Array.prototype.forEach.call(buttons, function (button) {
      var url = function (size) { return (button.dataset.look.charAt(0) === '/' ? '' : '/images/facades/') + button.dataset.look + '-' + size + '.webp'; };
      button.addEventListener('click', function () {
        img.srcset = url(sizes[0]) + ' ' + sizes[0] + 'w, ' + url(sizes[1]) + ' ' + sizes[1] + 'w';
        img.src = url(sizes[1]);
        img.alt = button.dataset.alt;
        Array.prototype.forEach.call(buttons, function (b) { b.setAttribute('aria-pressed', b === button ? 'true' : 'false'); });
      });
    });
  });

  // With reduced motion the videos do not start alone, so they get their own controls.
  if (calm) each('.rb video', null, function (video) { video.controls = true; });
})();
