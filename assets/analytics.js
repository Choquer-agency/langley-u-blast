(() => {
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  const page = location.pathname;
  let landing = page;
  try {
    landing = sessionStorage.getItem('ublast-landing') || page;
    sessionStorage.setItem('ublast-landing', landing);
    if (page === '/book/' && document.referrer) {
      const previous = new URL(document.referrer);
      if (previous.origin === location.origin && previous.pathname !== page) sessionStorage.setItem('ublast-book-from', previous.pathname);
      else if (previous.origin !== location.origin) sessionStorage.removeItem('ublast-book-from');
    } else if (page === '/book/') sessionStorage.removeItem('ublast-book-from');
    const journey = JSON.parse(sessionStorage.getItem('ublast-journey') || '[]');
    if (journey.at(-1) !== page) journey.push(page);
    sessionStorage.setItem('ublast-journey', JSON.stringify(journey.slice(-64)));
    if (!sessionStorage.getItem('ublast-referrer') && journey.length === 1 && document.referrer) {
      const referring = new URL(document.referrer);
      if (referring.origin !== location.origin) sessionStorage.setItem('ublast-referrer', referring.hostname);
    }
  } catch { /* Aggregate events still work without browser storage. */ }
  function record(event, detail = '') {
    const device = matchMedia('(max-width: 767px)').matches ? 'mobile' : 'desktop';
    fetch('/api/events', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({landing, page, event, detail, device}),
      credentials: 'omit',
      keepalive: true
    }).catch(() => {});
  }
  record('page_view');
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (link && link.origin === location.origin) {
      if (link.pathname === '/book/') {
        const placement = link.closest('header') ? 'header' : link.closest('footer') ? 'footer' :
          link.closest('.hero, [data-hero]') ? 'hero' : 'body';
        record('book_click', placement);
      }
      if (link.closest('header, nav')) record('menu_click', link.pathname);
    }
    const tab = event.target.closest('button[data-tab]');
    if (tab) record('service_tab', tab.dataset.tab);
  });
  window.addEventListener('message', (event) => {
    const frame = document.querySelector('iframe[src*="booking-widget"]');
    if (event.origin !== location.origin || !frame || frame.contentWindow !== event.source) return;
    const data = event.data;
    if (data?.type === 'ublast:event' && ['slot_selected', 'path_selected'].includes(data.event)) {
      record(data.event, data.path);
    }
  });
})();
