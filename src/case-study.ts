import '@fontsource/bebas-neue';
import '@fontsource-variable/dm-sans';
import './case-study.css';

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.classList.add('case-motion-ready');
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -60px 0px', threshold: 0.05 },
  );
  document.querySelectorAll('.case-reveal').forEach((element) => observer.observe(element));
}
