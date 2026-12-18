(function () {
  function initProNav() {
    var top = document.querySelector('.pro-top');
    var nav = top && top.querySelector('.pro-nav');
    if (!top || !nav || top.querySelector('.pro-menu-btn')) return;
    if (!nav.id) nav.id = 'pro-nav-drawer';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pro-menu-btn';
    btn.setAttribute('aria-label', 'Open navigation menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', nav.id);
    btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>';

    var rightWrap = document.createElement('div');
    rightWrap.className = 'pro-top__actions';
    var cta = top.querySelector('.pro-cta');
    if (cta) rightWrap.appendChild(cta);
    rightWrap.appendChild(btn);
    top.appendChild(rightWrap);

    function setOpen(open) {
      nav.classList.toggle('is-open', open);
      btn.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    }

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      setOpen(!nav.classList.contains('is-open'));
    });
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });
    document.addEventListener('click', function (e) {
      if (nav.classList.contains('is-open') && !top.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) setOpen(false);
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 860 && nav.classList.contains('is-open')) setOpen(false);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initProNav);
  else initProNav();
})();
