/* Facturi — mobile interactions & entrance motion */

// Hamburger toggle
const toggle = document.getElementById('navToggle');
const menu = document.getElementById('navMenu');
if (toggle && menu) {
  toggle.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    toggle.classList.toggle('active', open);
    toggle.setAttribute('aria-expanded', String(open));
  });
  // Close on link click
  menu.querySelectorAll('a, button').forEach((el) => {
    el.addEventListener('click', () => {
      menu.classList.remove('open');
      toggle.classList.remove('active');
      toggle.setAttribute('aria-expanded', 'false');
    });
  });
  // Close when tapping outside
  document.addEventListener('click', (e) => {
    if (!toggle.contains(e.target) && !menu.contains(e.target)) {
      menu.classList.remove('open');
      toggle.classList.remove('active');
      toggle.setAttribute('aria-expanded', 'false');
    }
  });
}

// Staggered entrance for reveal cards
const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('reveal');
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.12 }
);
document.querySelectorAll('.stat, .step, .plan, .card, .feature-row').forEach((el) => observer.observe(el));

// Toast helper
window.showToast = function (message, type = 'ok') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.className = `alert alert-${type} toast`;
  toast.style.cssText =
    'position:fixed; top:1rem; left:50%; transform:translateX(-50%); z-index:100; min-width:260px; max-width:92vw; text-align:center; box-shadow:var(--shadow-lg); animation:fadeIn 0.3s ease both';
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
};

// Auto-dismiss server flash messages (msg / err in query) -> toast
const params = new URLSearchParams(window.location.search);
const msg = params.get('msg') || params.get('err');
if (msg) {
  try { window.showToast(decodeURIComponent(msg), params.get('err') ? 'err' : 'ok'); } catch {}
  // clean URL without reloading
  window.history.replaceState({}, document.title, window.location.pathname);
}
