import "@fontsource/bebas-neue";
import "@fontsource-variable/dm-sans";
import { animate, inView, scroll, stagger } from "motion";
import "./styles.css";

const header = document.querySelector<HTMLElement>("#site-header");
const menuButton = document.querySelector<HTMLButtonElement>(".menu-toggle");
const mobileNav = document.querySelector<HTMLElement>("#mobile-nav");
const main = document.querySelector<HTMLElement>("main");
const navLinks = [
  ...document.querySelectorAll<HTMLAnchorElement>(".desktop-nav a"),
];
const sections = [
  ...document.querySelectorAll<HTMLElement>("main section[id]"),
];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

if (!header || !menuButton || !mobileNav || !main) {
  throw new Error("Portfolio navigation markup is missing.");
}

function closeMenu(restoreFocus = false): void {
  mobileNav!.hidden = true;
  main!.inert = false;
  document.body.classList.remove("menu-open");
  menuButton!.setAttribute("aria-expanded", "false");
  menuButton!.setAttribute("aria-label", "Open menu");
  if (restoreFocus) menuButton!.focus();
}

function openMenu(): void {
  mobileNav!.hidden = false;
  main!.inert = true;
  document.body.classList.add("menu-open");
  menuButton!.setAttribute("aria-expanded", "true");
  menuButton!.setAttribute("aria-label", "Close menu");
  mobileNav!.querySelector<HTMLAnchorElement>("a")?.focus();
}

menuButton.addEventListener("click", () => {
  if (mobileNav.hidden) openMenu();
  else closeMenu();
});
mobileNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => closeMenu());
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !mobileNav.hidden) closeMenu(true);
});
const desktopBreakpoint = window.matchMedia("(min-width: 901px)");
desktopBreakpoint.addEventListener("change", (event) => {
  if (event.matches) closeMenu();
});

let ticking = false;
let scrollIdleTimer: number | undefined;

function updateNavigation(): void {
  const y = window.scrollY;
  header!.classList.toggle("scrolled", y > 40);
  const active = [...sections]
    .reverse()
    .find(
      (section) =>
        section.getBoundingClientRect().top <= window.innerHeight * 0.42,
    );

  navLinks.forEach((link) => {
    const activeSection = active?.id === "home" ? "about" : active?.id;
    const isActive = link.dataset.nav === activeSection;
    link.classList.toggle("active", isActive);
    if (isActive) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
  ticking = false;
}

window.addEventListener(
  "scroll",
  () => {
    if (desktopBreakpoint.matches) {
      header.classList.add("is-scrolling");
      window.clearTimeout(scrollIdleTimer);
      scrollIdleTimer = window.setTimeout(() => {
        header.classList.remove("is-scrolling");
      }, 320);
    }
    if (!ticking) {
      window.requestAnimationFrame(updateNavigation);
      ticking = true;
    }
  },
  { passive: true },
);
updateNavigation();

const reveals = document.querySelectorAll<HTMLElement>(".reveal");
if (reducedMotion.matches) {
  reveals.forEach((element) => element.classList.add("visible"));
} else {
  document.documentElement.classList.add("motion-ready");
  inView(
    [...reveals],
    (element) => {
      element.classList.add("visible");
    },
    { margin: "0px 0px -40px 0px" },
  );

  animate(
    ".hero h1 > span",
    { opacity: [0, 1], transform: ["translateY(35px)", "translateY(0px)"] },
    { duration: 0.9, delay: stagger(0.12), ease: [0.2, 0.75, 0.2, 1] },
  );

  const progress = document.querySelector<HTMLElement>(".scroll-progress");
  if (progress) {
    scroll(animate(progress, { scaleX: [0, 1] }, { ease: "linear" }));
  }
}

document.querySelectorAll<HTMLElement>("[data-year]").forEach((year) => {
  year.textContent = String(new Date().getFullYear());
});
