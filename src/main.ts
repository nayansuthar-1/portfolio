import "@fontsource/bebas-neue";
import "@fontsource-variable/dm-sans";
import { animate, inView, scroll, stagger } from "motion";
import "./styles.css";
import "./audit";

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
let ticking = false;
let previousScrollY = window.scrollY;
const hero = document.querySelector<HTMLElement>("#home")!;
const desktopNav = header.querySelector<HTMLElement>(".desktop-nav");
const socialNav = header.querySelector<HTMLElement>(".social-nav");
let navHideTimer: number | undefined;

function clearNavHideTimer(): void {
  window.clearTimeout(navHideTimer);
  navHideTimer = undefined;
}

function navIsInUse(): boolean {
  return [desktopNav, socialNav].some(
    (nav) => nav && (nav.matches(":hover") || nav.contains(document.activeElement)),
  );
}

function scheduleNavHide(): void {
  clearNavHideTimer();
  if (!desktopBreakpoint.matches || window.scrollY < hero.offsetHeight - 20) return;

  navHideTimer = window.setTimeout(() => {
    navHideTimer = undefined;
    if (desktopBreakpoint.matches && window.scrollY >= hero.offsetHeight - 20 && !navIsInUse()) {
      header!.classList.add("header-offscreen");
    }
  }, 1500);
}

for (const nav of [desktopNav, socialNav]) {
  nav?.addEventListener("pointerenter", clearNavHideTimer);
  nav?.addEventListener("pointerleave", scheduleNavHide);
  nav?.addEventListener("focusin", clearNavHideTimer);
  nav?.addEventListener("focusout", scheduleNavHide);
}

desktopBreakpoint.addEventListener("change", (event) => {
  clearNavHideTimer();
  header!.classList.remove("header-offscreen");
  if (event.matches) closeMenu();
  updateNavigation();
});

function updateNavigation(): void {
  const y = window.scrollY;
  header!.classList.toggle("scrolled", y > 40);
  if (!desktopBreakpoint.matches || y < hero.offsetHeight - 20) {
    clearNavHideTimer();
    header!.classList.remove("header-offscreen");
  } else if (y > previousScrollY + 3) {
    clearNavHideTimer();
    if (!navIsInUse()) header!.classList.add("header-offscreen");
  } else if (y < previousScrollY - 3) {
    header!.classList.remove("header-offscreen");
    scheduleNavHide();
  } else if (!header!.classList.contains("header-offscreen")) {
    scheduleNavHide();
  }
  previousScrollY = y;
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
    if (!ticking) {
      window.requestAnimationFrame(updateNavigation);
      ticking = true;
    }
  },
  { passive: true },
);
updateNavigation();

const reveals = document.querySelectorAll<HTMLElement>(".reveal");
function animateHeroEntrance(): void {
  animate(
    ".hero h1 > span",
    { opacity: [0, 1], transform: ["translateY(35px)", "translateY(0px)"] },
    { duration: 0.9, delay: stagger(0.12), ease: [0.2, 0.75, 0.2, 1] },
  );
}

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

  const progress = document.querySelector<HTMLElement>(".scroll-progress");
  if (progress) {
    scroll(animate(progress, { scaleX: [0, 1] }, { ease: "linear" }));
  }
}

document.querySelectorAll<HTMLElement>("[data-year]").forEach((year) => {
  year.textContent = String(new Date().getFullYear());
});

const avatarWidget = document.querySelector<HTMLElement>("#avatar-widget");
const avatarTrigger = document.querySelector<HTMLButtonElement>("#avatar-trigger");
const avatarMessage = document.querySelector<HTMLElement>("#avatar-message");
const introScreen = document.querySelector<HTMLElement>("#intro-screen");
const introLogo = document.querySelector<HTMLElement>("#intro-logo");

async function playIntro(): Promise<void> {
  const backdrop = introScreen?.querySelector<HTMLElement>(".intro-backdrop");
  const colorLogo = introLogo?.querySelector<HTMLImageElement>(".intro-logo-color");

  try {
    if (!introScreen || !introLogo || !backdrop || !colorLogo || !avatarTrigger) {
      return;
    }

    header!.inert = true;
    main!.inert = true;
    if (avatarWidget) avatarWidget.inert = true;
    document.body.setAttribute("aria-busy", "true");

    await Promise.all(
      [...introLogo.querySelectorAll("img")].map((image) => image.decode()),
    );

    await introLogo.animate(
      [
        { opacity: 0, transform: "translateY(20px) scale(0.86)" },
        { opacity: 1, transform: "translateY(0) scale(1)" },
      ],
      { duration: 450, easing: "cubic-bezier(0.2, 0.75, 0.2, 1)", fill: "forwards" },
    ).finished;

    await colorLogo.animate(
      [
        { clipPath: "inset(0 0 100% 0)" },
        { clipPath: "inset(0 0 0% 0)" },
      ],
      { duration: 1250, easing: "ease-in-out", fill: "forwards" },
    ).finished;

    const from = introLogo.getBoundingClientRect();
    const to = avatarTrigger.getBoundingClientRect();
    const moveX = to.left + to.width / 2 - (from.left + from.width / 2);
    const moveY = to.top + to.height / 2 - (from.top + from.height / 2);
    const scale = to.width / from.width;

    document.documentElement.classList.add("intro-revealing");
    const flight = introLogo.animate(
      [
        { transform: "translate(0, 0) scale(1)" },
        { transform: `translate(${moveX}px, ${moveY}px) scale(${scale})` },
      ],
      { duration: 850, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
    );
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 850,
      easing: "ease-in-out",
      fill: "forwards",
    });
    document.querySelector<HTMLElement>(".hero-image")?.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: 850, fill: "forwards" },
    );
    document.querySelector<HTMLElement>(".hero-content")?.animate(
      [
        { opacity: 0, transform: "translateY(25px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 850, easing: "cubic-bezier(0.2, 0.75, 0.2, 1)", fill: "forwards" },
    );
    document.querySelector<HTMLElement>(".hero-bottom")?.animate(
      [
        { opacity: 0, transform: "translateY(20px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 850, delay: 120, easing: "ease-out", fill: "forwards" },
    );
    header!.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 750,
      delay: 180,
      fill: "forwards",
    });
    animateHeroEntrance();
    await flight.finished;
  } catch {
    // Always reveal the portfolio if an image or animation cannot load.
  } finally {
    document.documentElement.classList.remove("intro-pending", "intro-revealing");
    introScreen?.remove();
    header!.inert = false;
    main!.inert = false;
    if (avatarWidget) avatarWidget.inert = false;
    document.body.removeAttribute("aria-busy");
  }
}

if (document.documentElement.classList.contains("intro-pending")) {
  void playIntro();
} else {
  introScreen?.remove();
  if (!reducedMotion.matches) animateHeroEntrance();
}

if (avatarWidget && avatarTrigger && avatarMessage) {
  const closeGreeting = () => {
    avatarMessage.hidden = true;
    avatarTrigger.setAttribute("aria-expanded", "false");
  };

  avatarTrigger.addEventListener("click", () => {
    const opening = avatarMessage.hidden;
    avatarMessage.hidden = !opening;
    avatarTrigger.setAttribute("aria-expanded", String(opening));
  });

  document.addEventListener("pointerdown", (event) => {
    if (!avatarWidget.contains(event.target as Node)) closeGreeting();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeGreeting();
  });
}
