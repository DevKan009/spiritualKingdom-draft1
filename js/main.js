(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const status = $('#status');
  const announce = (msg) => { status.textContent = msg; };

  /* Announcement rotator */
  const bar = $('.announce');
  const messages = $$('.announce-vp a');
  let m = 0;
  const showMessage = (i) => {
    messages[m].hidden = true;
    m = (i + messages.length) % messages.length;
    messages[m].hidden = false;
  };
  $('[data-aprev]').addEventListener('click', () => showMessage(m - 1));
  $('[data-anext]').addEventListener('click', () => showMessage(m + 1));
  if (!reduced) setInterval(() => { if (!bar.matches(':hover, :focus-within')) showMessage(m + 1); }, 4000);

  /* Menus */
  const mega = $('.nav-mega');
  const megaBtn = $('button', mega);
  const setMega = (open) => { mega.classList.toggle('open', open); megaBtn.setAttribute('aria-expanded', open); };
  megaBtn.addEventListener('click', () => setMega(!mega.classList.contains('open')));
  document.addEventListener('click', (e) => { if (!mega.contains(e.target)) setMega(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    setMega(false);
    if (document.activeElement.closest('.nav')) document.activeElement.blur();
  });

  const drawer = $('.drawer');
  $('[data-open-menu]').addEventListener('click', () => drawer.showModal());
  $('[data-close-menu]').addEventListener('click', () => drawer.close());
  drawer.addEventListener('click', (e) => { if (e.target === drawer) drawer.close(); });

  /* Hero carousel */
  const hero = $('[data-hero]');
  const track = $('.hero-track', hero);
  const slides = $$('.slide', hero);
  const dots = $('.dots', hero);
  let h = 0;
  const dotButtons = slides.map((_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', `Go to offer ${i + 1}`);
    b.addEventListener('click', () => go(i));
    dots.append(b);
    return b;
  });
  function go(i) {
    h = (i + slides.length) % slides.length;
    track.style.transform = `translateX(-${h * 100}%)`;
    slides.forEach((s, k) => { s.inert = k !== h; });
    dotButtons.forEach((b, k) => b.setAttribute('aria-current', k === h));
    /* load the neighbours before they slide in */
    [h, h + 1].forEach((k) => $('img', slides[k % slides.length]).loading = 'eager');
  }
  go(0);
  $('[data-prev]', hero).addEventListener('click', () => go(h - 1));
  $('[data-next]', hero).addEventListener('click', () => go(h + 1));
  if (!reduced) setInterval(() => { if (!hero.matches(':hover, :focus-within') && !document.hidden) go(h + 1); }, 5000);
  let startX = null;
  track.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
  track.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 40) go(h + (dx < 0 ? 1 : -1));
  });

  /* Tabs: bestsellers and shop-by */
  $$('[data-tabs]').forEach((root) => {
    const buttons = $$('[data-tab]', root);
    const link = $('[data-tab-more]', root);
    buttons.forEach((btn) => btn.addEventListener('click', () => {
      buttons.forEach((b) => b.setAttribute('aria-pressed', b === btn));
      $$('[data-panel]', root).forEach((p) => { p.hidden = p.dataset.panel !== btn.dataset.tab; });
      $('span', link).textContent = btn.dataset.more;
      link.href = btn.dataset.url;
      if (btn.dataset.desc) $('.sb-sub', root).textContent = btn.dataset.desc;
    }));
  });

  /* Cart (front end only) */
  const cart = $('.cart');
  const badge = $('.cart-n');
  let count = 0;
  try { count = Number(localStorage.getItem('cartCount')) || 0; } catch { /* storage blocked */ }
  const paintCart = () => {
    badge.hidden = !count;
    badge.textContent = count;
    cart.setAttribute('aria-label', `Cart, ${count} items`);
  };
  paintCart();
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-add]');
    if (!btn) return;
    count += 1;
    try { localStorage.setItem('cartCount', count); } catch { /* storage blocked */ }
    paintCart();
    const card = btn.closest('article');
    announce(`${$('h3', card).textContent} added to cart`);
    btn.classList.add('done');
    btn.textContent = 'Added';
    clearTimeout(btn.timer);
    btn.timer = setTimeout(() => { btn.classList.remove('done'); btn.textContent = 'Add to cart'; }, 1600);
  });

  /* Stories */
  const reels = $$('.reel');
  reels.forEach((reel) => {
    const video = $('video', reel);
    const play = $('.reel-play', reel);
    play.addEventListener('click', () => {
      if (!video.paused) return video.pause();
      reels.forEach((r) => $('video', r).pause());
      video.play().catch(() => announce('This video could not be played.'));
    });
    video.addEventListener('play', () => { reel.classList.add('playing'); play.firstElementChild.style.opacity = 0; });
    video.addEventListener('pause', () => { reel.classList.remove('playing'); play.firstElementChild.style.opacity = ''; });
    $('[data-like]', reel).addEventListener('click', (e) => {
      const b = e.currentTarget;
      b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
    });
    $('[data-share]', reel).addEventListener('click', () => {
      if (navigator.share) navigator.share({ url: video.src }).catch(() => {});
      else navigator.clipboard?.writeText(video.src).then(() => announce('Video link copied'));
    });
  });

  /* Promise section: scroll position drives the active step */
  const why = $('[data-why]');
  const grid = why.firstElementChild;
  const points = $$('.wp', why);
  const media = $$('.med-media', why);
  const bars = $$('.med-steps i', why);
  let step = -1;
  let whyVisible = false;
  const setStep = (i) => {
    if (i === step) return;
    step = i;
    points.forEach((p) => {
      const on = Number(p.dataset.step) === i;
      p.classList.toggle('on', on);
      p.setAttribute('aria-current', on);
    });
    bars.forEach((b, k) => b.classList.toggle('on', k === i));
    media.forEach((el, k) => el.classList.toggle('on', k === i));
    playStep();
  };
  const playStep = () => media.forEach((el, k) => {
    const v = $('video', el);
    if (!v) return;
    if (k === step && whyVisible && !reduced) v.play().catch(() => {});
    else v.pause();
  });
  const travel = () => why.offsetHeight - grid.offsetHeight;
  const onScroll = () => {
    const stickTop = parseFloat(getComputedStyle(grid).top) || 0;
    const done = (stickTop - why.getBoundingClientRect().top) / travel();
    setStep(Math.min(3, Math.max(0, Math.floor(done * 4))));
  };
  addEventListener('scroll', onScroll, { passive: true });
  new IntersectionObserver(([entry]) => { whyVisible = entry.isIntersecting; playStep(); }).observe(grid);
  points.forEach((p) => p.addEventListener('click', () => {
    const i = Number(p.dataset.step);
    const stickTop = parseFloat(getComputedStyle(grid).top) || 0;
    scrollTo({ top: why.getBoundingClientRect().top + scrollY - stickTop + travel() * (i + 0.5) / 4, behavior: reduced ? 'auto' : 'smooth' });
  }));
  onScroll();

  /* Sliders: new launches and reviews */
  $$('[data-slider]').forEach((root) => {
    const vp = $('.slider-vp', root);
    const prev = $('[data-prev]', root);
    const next = $('[data-next]', root);
    const fill = $('.progress i', root);
    const stepWidth = () => vp.firstElementChild.firstElementChild.offsetWidth + parseFloat(getComputedStyle(vp.firstElementChild).columnGap);
    const update = () => {
      const max = vp.scrollWidth - vp.clientWidth;
      prev.disabled = vp.scrollLeft <= 2;
      next.disabled = vp.scrollLeft >= max - 2;
      if (fill) fill.style.width = `${Math.min(100, ((vp.scrollLeft + vp.clientWidth) / vp.scrollWidth) * 100)}%`;
    };
    prev.addEventListener('click', () => vp.scrollBy({ left: -stepWidth(), behavior: 'smooth' }));
    next.addEventListener('click', () => vp.scrollBy({ left: stepWidth(), behavior: 'smooth' }));
    vp.addEventListener('scroll', update, { passive: true });
    new ResizeObserver(update).observe(vp);
  });

  /* All products: filter, sort, view more */
  const all = $('[data-all]');
  const page = Number(all.dataset.page);
  const productGrid = $('.all-grid', all);
  const products = $$('.pc', productGrid);
  const chips = $$('.chip', all);
  const select = $('select', all);
  const loadMore = $('[data-more]', all);
  let types = [];
  let limit = page;
  const sorters = {
    featured: (a, b) => products.indexOf(a) - products.indexOf(b),
    low: (a, b) => a.dataset.price - b.dataset.price,
    high: (a, b) => b.dataset.price - a.dataset.price,
    disc: (a, b) => b.dataset.off - a.dataset.off,
  };
  const render = () => {
    const sorted = [...products].sort(sorters[select.value]);
    const matches = sorted.filter((p) => !types.length || types.includes(p.dataset.type));
    products.forEach((p) => { p.hidden = true; });
    matches.slice(0, limit).forEach((p) => { p.hidden = false; });
    productGrid.append(...sorted);
    $('.count', all).textContent = `Showing ${Math.min(limit, matches.length)} of ${matches.length}`;
    $('.empty', all).hidden = matches.length > 0;
    loadMore.hidden = limit >= matches.length;
  };
  chips.forEach((chip) => chip.addEventListener('click', () => {
    chips.forEach((c) => c.setAttribute('aria-pressed', c === chip));
    types = chip.dataset.values.split(' ').filter(Boolean);
    limit = page;
    render();
  }));
  select.addEventListener('change', render);
  loadMore.addEventListener('click', () => { limit += page; render(); });
  render();

  /* Footer columns collapse on phones only */
  const phone = matchMedia('(max-width: 700px)');
  const syncFooter = () => $$('[data-fcol]').forEach((d) => { d.open = !phone.matches; });
  phone.addEventListener('change', syncFooter);
  syncFooter();

  /* SEO read more */
  const readMore = $('[data-readmore]');
  readMore.addEventListener('click', () => {
    const body = $('#seo-more');
    body.hidden = !body.hidden;
    readMore.setAttribute('aria-expanded', !body.hidden);
    readMore.textContent = body.hidden ? 'Read More' : 'Read Less';
  });
})();
