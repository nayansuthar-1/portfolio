const header = document.getElementById('site-header');
const menuButton = document.querySelector('.menu-toggle');
const mobileNav = document.getElementById('mobile-nav');
const navLinks = [...document.querySelectorAll('.desktop-nav a')];
const sections = [...document.querySelectorAll('main section[id]')];

function closeMenu() {
  mobileNav.hidden = true;
  document.body.classList.remove('menu-open');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Open menu');
}

menuButton.addEventListener('click', () => {
  const opening = mobileNav.hidden;
  mobileNav.hidden = !opening;
  document.body.classList.toggle('menu-open', opening);
  menuButton.setAttribute('aria-expanded', String(opening));
  menuButton.setAttribute('aria-label', opening ? 'Close menu' : 'Open menu');
});
mobileNav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });

let lastScroll = window.scrollY;
let scrollStopTimer;
function onScroll() {
  const y = window.scrollY;
  header.classList.toggle('scrolled', y > 40);
  if (!document.body.classList.contains('menu-open')) {
    header.classList.toggle('nav-hidden', y > 300 && y > lastScroll + 4);
    if (y < lastScroll - 4) header.classList.remove('nav-hidden');
    clearTimeout(scrollStopTimer);
    scrollStopTimer = setTimeout(() => header.classList.remove('nav-hidden'), 450);
  }
  lastScroll = y;
  const active = [...sections].reverse().find(section => section.getBoundingClientRect().top <= window.innerHeight * .42);
  navLinks.forEach(link => link.classList.toggle('active', link.dataset.nav === active?.id));
}
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: .1, rootMargin: '0px 0px -30px 0px' });
  document.querySelectorAll('.reveal').forEach((element, index) => {
    element.style.transitionDelay = `${Math.min(index % 3, 2) * 90}ms`;
    observer.observe(element);
  });
} else {
  document.querySelectorAll('.reveal').forEach(element => element.classList.add('visible'));
}

document.getElementById('year').textContent = new Date().getFullYear();
