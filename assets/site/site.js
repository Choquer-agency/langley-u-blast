const tabs = [...document.querySelectorAll('[data-tab]')];
for (const tab of tabs) tab.onclick = () => {
  for (const other of tabs) {
    const selected = other === tab;
    other.setAttribute('aria-expanded', String(selected));
    document.getElementById('image-' + other.dataset.tab).hidden = !selected;
    document.getElementById(other.getAttribute('aria-controls')).hidden = !selected;
  }
};
const frame = document.querySelector('#booking-widget');
const path = new URLSearchParams(location.search).get('path');
if (frame && ['diy','dropoff'].includes(path)) frame.src = '/booking-widget/?path=' + path;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const visit = document.querySelector('.visit-track');
if (visit) {
  const stage = visit.querySelector('.visit-stage');
  const slides = [...stage.children];
  const desktop = matchMedia('(min-width: 851px) and (min-height: 620px) and (prefers-reduced-motion: no-preference)');
  let queued = false;
  function syncVisit() {
    queued = false;
    const enabled = desktop.matches;
    visit.classList.toggle('pinned', enabled);
    const top = parseFloat(getComputedStyle(stage).top) || 0;
    const travel = Math.max(1, visit.offsetHeight - stage.offsetHeight);
    const progress = (top - visit.getBoundingClientRect().top) / travel;
    const position = Math.max(0, Math.min(slides.length - 1, progress * (slides.length - 1)));
    const active = Math.round(position);
    slides.forEach((slide, index) => {
      // Give each photo a reading interval before the next one rises into view.
      const reveal = index === 0 ? 1 : Math.max(0, Math.min(1, (position - index + 0.8) / 0.6));
      slide.style.setProperty('--crop-top', ((1 - reveal) * 100).toFixed(2) + '%');
      const nextReveal = Math.max(0, Math.min(1, (position - index - 0.2) / 0.6));
      slide.style.setProperty('--wash', String(0.62 * nextReveal));
      slide.classList.toggle('current', index === active);
      slide.inert = enabled && index !== active;
    });
  }
  function queueVisit() {
    if (!queued) { queued = true; requestAnimationFrame(syncVisit); }
  }
  syncVisit();
  desktop.addEventListener('change', queueVisit);
  window.addEventListener('resize', queueVisit);
  window.addEventListener('scroll', queueVisit, {passive:true});
}
const video = document.querySelector('#hero-video');
if (video) {
  const control = document.querySelector('.videobtn');
  const sync = () => { control.textContent = video.paused ? '▶' : 'Ⅱ'; control.setAttribute('aria-label',video.paused?'Play hero video':'Pause hero video'); };
  video.onplay = video.onpause = sync;
  control.onclick = () => video.paused ? video.play().catch(sync) : video.pause();
  if (!reduced) video.play().catch(sync);
}
if (frame) window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== frame.contentWindow || event.data?.type !== 'ublast_booking_height') return;
  const height = Number(event.data.height);
  if (Number.isFinite(height) && height > 0) frame.style.height = Math.min(6000, Math.max(500, height)) + 'px';
});
if (!reduced && 'IntersectionObserver' in window) {
  const textObserver = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) if (isIntersecting) {
      target.classList.add('reveal');
      textObserver.unobserve(target);
    }
  });
  document.querySelectorAll('.zone h2,.step h3').forEach(el => textObserver.observe(el));
}

const header = document.querySelector('.navshell');
if (header) {
  const syncHeader = () => header.classList.toggle('at-top', window.scrollY <= 1);
  syncHeader();
  window.addEventListener('scroll', syncHeader, {passive:true});
}
