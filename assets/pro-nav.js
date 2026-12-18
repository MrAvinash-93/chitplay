(function () {
  function bindToggle(top, nav, btn, minDesktop) {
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
      if (window.innerWidth >= minDesktop && nav.classList.contains('is-open')) setOpen(false);
    });
  }

  function makeBtn(className, controlsId) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.setAttribute('aria-label', 'Open navigation menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', controlsId);
    btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>';
    return btn;
  }

  function initProNav() {
    var top = document.querySelector('.pro-top');
    var nav = top && top.querySelector('.pro-nav');
    if (top && nav && !top.querySelector('.pro-menu-btn')) {
      if (!nav.id) nav.id = 'pro-nav-drawer';
      var btn = makeBtn('pro-menu-btn', nav.id);
      var rightWrap = document.createElement('div');
      rightWrap.className = 'pro-top__actions';
      var cta = top.querySelector('.pro-cta');
      if (cta) rightWrap.appendChild(cta);
      rightWrap.appendChild(btn);
      top.appendChild(rightWrap);
      bindToggle(top, nav, btn, 860);
    }

    var cwTop = document.querySelector('.cw-top');
    var cwNav = cwTop && cwTop.querySelector('.cw-nav-links');
    var cwRight = cwTop && cwTop.querySelector('.cw-top__right');
    if (cwTop && cwNav && cwRight && !cwTop.querySelector('.cw-menu-btn')) {
      if (!cwNav.id) cwNav.id = 'cw-nav-drawer';
      var cwBtn = makeBtn('cw-menu-btn', cwNav.id);
      cwRight.appendChild(cwBtn);
      bindToggle(cwTop, cwNav, cwBtn, 900);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initProNav);
  else initProNav();
})();
