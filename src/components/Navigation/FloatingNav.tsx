import { useEffect, useRef, useState, useCallback } from "react";
import gsap from "gsap";
import { useLenis } from "lenis/react";
import "./FloatingNav.scss";

interface NavItem {
  label: string;
  href: string;
  id: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Work", href: "#work", id: "work" },
  { label: "Craft", href: "#capabilities", id: "capabilities" },
  { label: "Journey", href: "#about", id: "about" },
  { label: "Connect", href: "#contact", id: "contact" },
];

/** Threshold in px from top before floating nav is revealed */
const SCROLL_THRESHOLD = 95;

export default function FloatingNav() {
  const navRef = useRef<HTMLElement>(null);
  const isVisibleRef = useRef(false);
  const [activeSection, setActiveSection] = useState<string>("");
  const lenis = useLenis();

  // ── GSAP Entrance & Exit Animations ──────────────────────────────
  const showNav = useCallback((immediate = false) => {
    if (!navRef.current) return;
    isVisibleRef.current = true;

    if (immediate) {
      gsap.set(navRef.current, {
        y: 0,
        autoAlpha: 1,
        pointerEvents: "auto",
      });
    } else {
      gsap.to(navRef.current, {
        y: 0,
        autoAlpha: 1,
        duration: 0.42,
        ease: "power3.out",
        overwrite: "auto",
        onStart: () => {
          if (navRef.current) navRef.current.style.pointerEvents = "auto";
        },
      });
    }
  }, []);

  const hideNav = useCallback((immediate = false) => {
    if (!navRef.current) return;
    isVisibleRef.current = false;

    if (immediate) {
      gsap.set(navRef.current, {
        y: -20,
        autoAlpha: 0,
        pointerEvents: "none",
      });
    } else {
      gsap.to(navRef.current, {
        y: -20,
        autoAlpha: 0,
        duration: 0.32,
        ease: "power2.in",
        overwrite: "auto",
        onComplete: () => {
          if (navRef.current) navRef.current.style.pointerEvents = "none";
        },
      });
    }
  }, []);

  // ── Scroll Listener (Lenis + Native fallback) ───────────────────
  useLenis(({ scroll }) => {
    if (scroll >= SCROLL_THRESHOLD) {
      if (!isVisibleRef.current) showNav();
    } else {
      if (isVisibleRef.current) hideNav();
    }
  });

  useEffect(() => {
    const handleNativeScroll = () => {
      const scrollY = window.scrollY || document.documentElement.scrollTop;
      if (scrollY >= SCROLL_THRESHOLD) {
        if (!isVisibleRef.current) showNav();
      } else {
        if (isVisibleRef.current) hideNav();
      }
    };

    // Immediate check on mount to prevent layout shift or flicker on refresh
    const initialScroll = window.scrollY || document.documentElement.scrollTop;
    if (initialScroll >= SCROLL_THRESHOLD) {
      showNav(true);
    } else {
      hideNav(true);
    }

    window.addEventListener("scroll", handleNativeScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleNativeScroll);
  }, [showNav, hideNav]);

  // ── Active Section Intersection Observer ─────────────────────────
  useEffect(() => {
    const sectionIds = ["work", "capabilities", "about", "contact"];
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      {
        rootMargin: "-25% 0px -55% 0px",
        threshold: 0,
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // ── Smooth Navigation Handlers ──────────────────────────────────
  const handleLogoClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setActiveSection("");
    if (lenis) {
      lenis.scrollTo(0, { duration: 1.2 });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
    id: string
  ) => {
    e.preventDefault();
    setActiveSection(id);
    const target = document.querySelector(href);
    if (!target) return;

    if (lenis) {
      lenis.scrollTo(target as HTMLElement, { offset: -35, duration: 1.2 });
    } else {
      target.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <header
      ref={navRef}
      className="floating-nav"
      aria-label="Floating navigation"
    >
      <nav className="floating-nav__pill" aria-label="Page navigation">
        {/* Monogram / Brand mark */}
        <a
          href="#hero"
          className="floating-nav__logo-link"
          onClick={handleLogoClick}
          aria-label="Return to top"
        >
          <svg
            viewBox="0 0 100 100"
            xmlns="http://www.w3.org/2000/svg"
            className="floating-nav__logo"
            aria-hidden="true"
          >
            <path
              fill="#fff"
              d="M29.8572 71.4001H17.9277L29.5316 28.6001H41.4677L29.8572 71.4001Z"
            />
            <path
              fill="#fff"
              d="M52.1668 28.6001H41.4668V71.4001H52.1668V28.6001Z"
            />
            <path
              fill="#fff"
              d="M64.0976 71.4001H52.168L63.7786 28.6001H75.708L64.0976 71.4001Z"
            />
            <path
              fill="#C96121"
              d="M82.0723 64.98L82.063 71.3035H82.0723L75.6523 71.4V64.98H82.0723Z"
            />
          </svg>
        </a>

        {/* Minimal Hairline Divider */}
        <div className="floating-nav__divider" aria-hidden="true" />

        {/* Navigation Destination Links */}
        <ul className="floating-nav__list" role="list">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <li key={item.id} className="floating-nav__item">
                <a
                  href={item.href}
                  className={`floating-nav__link${isActive ? " is-active" : ""}`}
                  onClick={(e) => handleLinkClick(e, item.href, item.id)}
                  aria-current={isActive ? "location" : undefined}
                >
                  <span className="floating-nav__label">{item.label}</span>
                  <span className="floating-nav__dot" aria-hidden="true" />
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
