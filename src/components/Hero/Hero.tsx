import { useEffect, useLayoutEffect, useRef, useState, useCallback } from "react";
import gsap from "gsap";
import { useLenis } from "lenis/react";
import { useHeroAnimation } from "../../hooks/useHeroAnimation";
import HeroCanvas from "./HeroCanvas";

// ── Data ───────────────────────────────────────────────────────
const NAV_LEFT = [
  { label: "Work", href: "#work" },
  { label: "Craft", href: "#capabilities" },
];

const NAV_RIGHT = [
  { label: "Journey", href: "#about" },
  { label: "Connect", href: "#contact" },
];

const SOCIAL = [
  { label: "Email", href: "mailto:nityavariya045@gmail.com" },
  { label: "In", href: "https://www.linkedin.com/in/nitya-web-designer/" },
];

// Preloader logo display size (px).
// Centering CSS uses half this value (80px = 160 / 2).
const PRELOADER_LOGO_SIZE = 160;

// ── Hero Component ─────────────────────────────────────────────
export default function Hero() {
  const {
    heroRef,
    apertureRef,
    videoRef,
    headerRef,
    subtitleRef,
    nameRef,
    floatRef,
    triggerHeroReveal,
  } = useHeroAnimation();

  // ── Preloader overlay refs ─────────────────────────────────────
  const loaderBgRef = useRef<HTMLDivElement>(null);
  const loaderGlowRef = useRef<HTMLDivElement>(null);
  const sceneReadyRef = useRef(false);
  const sceneReadyResolveRef = useRef<(() => void) | null>(null);

  const handleSceneReady = useCallback(() => {
    sceneReadyRef.current = true;
    sceneReadyResolveRef.current?.();
    sceneReadyResolveRef.current = null;
  }, []);

  // Logo refs
  // logoWrapRef    → centered animated SVG in fs_loader_bg (becomes the header logo)
  // logoSpacerRef  → empty div in header nav that reserves the slot & gives us the FLIP target rect
  const logoWrapRef = useRef<HTMLDivElement>(null);
  const logoSpacerRef = useRef<HTMLDivElement>(null);

  // Stacked GPU-composited monogram layers (15.17deg angled clip wrappers + ghost frame)
  const ghostPartRef = useRef<SVGSVGElement>(null);
  const leftClipRef = useRef<HTMLDivElement>(null);
  const middleClipRef = useRef<HTMLDivElement>(null);
  const rightClipRef = useRef<HTMLDivElement>(null);
  const squarePartRef = useRef<SVGSVGElement>(null);

  // Get lenis instance for scroll locking without re-triggering preloader on hydration
  const lenis = useLenis();
  const lenisRef = useRef(lenis);
  const isLoadingRef = useRef(true);

  useEffect(() => {
    lenisRef.current = lenis;
    if (lenis && isLoadingRef.current) {
      lenis.stop();
    }
  }, [lenis]);

  // ── Mobile nav menu ────────────────────────────────────────────
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const toggleMobileMenu = useCallback(() => {
    setMobileMenuOpen((prev) => {
      const next = !prev;
      if (next) {
        lenis?.stop();
        document.body.style.overflow = "hidden";
      } else {
        lenis?.start();
        document.body.style.overflow = "";
      }
      return next;
    });
  }, [lenis]);

  const closeMobileMenu = useCallback(() => {
    setMobileMenuOpen(false);
    lenis?.start();
    document.body.style.overflow = "";
  }, [lenis]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMobileMenu();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen, closeMobileMenu]);

  // ── GSAP Precision Monogram + Optical Aperture Preloader ───────
  useLayoutEffect(() => {
    const loaderBg = loaderBgRef.current;
    const loaderGlow = loaderGlowRef.current;
    const logoWrap = logoWrapRef.current;
    const logoSpacer = logoSpacerRef.current;
    const ghostPart = ghostPartRef.current;
    const leftClip = leftClipRef.current;
    const middleClip = middleClipRef.current;
    const rightClip = rightClipRef.current;
    const squarePart = squarePartRef.current;

    if (
      !loaderBg || !loaderGlow || !logoWrap || !logoSpacer ||
      !ghostPart || !leftClip || !middleClip || !rightClip || !squarePart
    ) return;

    let cancelled = false;
    isLoadingRef.current = true;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Lock scrolling while the preloader is active (native + lenis)
    document.body.style.overflow = "hidden";
    lenisRef.current?.stop();

    if (headerRef.current) {
      gsap.set(headerRef.current, { autoAlpha: 1, y: 0 });
    }
    gsap.set(
      [".hero__nav-link", ".hero__wordmark", ".hero__social-link", ".hero__social:not(.mobile-menu-btn)"],
      { opacity: 0 }
    );

    const headlineTexts = heroRef.current?.querySelectorAll(".hero__headline-text");
    if (headlineTexts?.length) {
      gsap.set(headlineTexts, { yPercent: 105, opacity: 0 });
    }
    if (subtitleRef.current) {
      gsap.set(subtitleRef.current, { y: 14, opacity: 0 });
      const dashes = subtitleRef.current.querySelectorAll(".hero__designation-dash");
      if (dashes.length) {
        gsap.set(dashes, { scaleX: 0 });
      }
    }

    const waitForReadiness = (timeoutMs: number) => {
      const fontsReady = document.fonts?.ready ?? Promise.resolve();
      const sceneReady = sceneReadyRef.current
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            sceneReadyResolveRef.current = resolve;
          });
      const cap = new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs));
      return Promise.race([Promise.all([fontsReady, sceneReady]).then(() => undefined), cap]);
    };

    const readinessPromise = waitForReadiness(prefersReducedMotion ? 400 : 900);
    let exitTl: gsap.core.Timeline | null = null;

    const unlockScroll = () => {
      isLoadingRef.current = false;
      document.body.style.overflow = "";
      lenisRef.current?.start();
    };

    const runExit = () => {
      if (cancelled) return;

      if (prefersReducedMotion) {
        exitTl = gsap.timeline({
          onComplete: () => {
            loaderBg.style.display = "none";
            gsap.set(logoWrap, { display: "none" });
            unlockScroll();
          },
        });
        gsap.set(".hero__static-logo", { opacity: 1 });
        exitTl
          .to([loaderBg, logoWrap], {
            opacity: 0,
            duration: 0.2,
            ease: "power2.out",
            onStart: () => {
              loaderBg.style.pointerEvents = "none";
              triggerHeroReveal(true);
            },
          })
          .to(
            [".hero__wordmark", ".hero__nav-link", ".hero__social-link", ".hero__social:not(.mobile-menu-btn)"],
            { opacity: 1, pointerEvents: "auto", duration: 0.2, ease: "power2.out" },
            0
          );
        return;
      }

      // Measure FLIP destination right before exit so resize during load stays exact
      const spacerRect = logoSpacer.getBoundingClientRect();
      const targetCX = spacerRect.left + spacerRect.width / 2;
      const targetCY = spacerRect.top + spacerRect.height / 2;
      const flipX = targetCX - window.innerWidth / 2;
      const flipY = targetCY - window.innerHeight / 2;
      const logoRect = logoWrap.getBoundingClientRect();
      const flipScale = spacerRect.width / (logoRect.width || PRELOADER_LOGO_SIZE);

      exitTl = gsap.timeline();

      // 1. Subtle micro-anticipation breath before launch
      exitTl.to(logoWrap, {
        scale: 1.035,
        duration: 0.14,
        ease: "power2.out",
      }, 0);

      // 2. Fade matte and immediately trigger the 3:4 -> fullscreen optical aperture
      exitTl.to(loaderBg, {
        opacity: 0,
        duration: 0.38,
        ease: "power3.inOut",
        onStart: () => {
          loaderBg.style.pointerEvents = "none";
          triggerHeroReveal(false);
        },
        onComplete: () => {
          loaderBg.style.display = "none";
        },
      }, 0.08);

      // 3. Synchronized FLIP handoff of the NV monogram into header slot
      exitTl.to(logoWrap, {
        x: flipX,
        y: flipY,
        scale: flipScale,
        duration: 0.92,
        ease: "power3.inOut",
        force3D: true,
        onComplete: () => {
          gsap.set(".hero__static-logo", { opacity: 1 });
          gsap.set(logoWrap, { display: "none" });
        },
      }, 0.1);

      // 4. Stagger header nav items (tight 40ms cadence)
      exitTl.to(
        [".hero__wordmark", ".hero__nav-link", ".hero__social-link", ".hero__social:not(.mobile-menu-btn)"],
        {
          opacity: 1,
          pointerEvents: "auto",
          duration: 0.55,
          stagger: 0.04,
          ease: "power3.out",
        },
        0.38
      );

      // 5. Release scroll lock once aperture is actively opening
      exitTl.call(unlockScroll, [], 0.48);
    };

    if (prefersReducedMotion) {
      gsap.set(ghostPart, { opacity: 0 });
      gsap.set(leftClip, { clipPath: "inset(30% 0% 20% 0%)" });
      gsap.set(middleClip, { clipPath: "inset(27% 0% 27% 0%)" });
      gsap.set(rightClip, { clipPath: "inset(22% 0% 29% 0%)" });
      gsap.set(squarePart, { opacity: 1, scale: 1 });
      gsap.set(loaderGlow, { opacity: 0.8 });
      gsap.set(logoWrap, { x: 0, y: 0, scale: 1 });
      readinessPromise.then(runExit);
      return () => {
        cancelled = true;
        exitTl?.kill();
        unlockScroll();
      };
    }

    // ── Init angled 15.17deg GPU-composited monogram layers ────────
    gsap.set(ghostPart, { opacity: 0 });
    gsap.set(loaderGlow, { opacity: 0 });
    gsap.set(leftClip, { clipPath: "inset(80% 0% 20% 0%)" });
    gsap.set(middleClip, { clipPath: "inset(27% 0% 73% 0%)" });
    gsap.set(rightClip, { clipPath: "inset(71% 0% 29% 0%)" });
    gsap.set(squarePart, { opacity: 0, scale: 0.88, transformOrigin: "79% 68%", force3D: true });
    gsap.set(logoWrap, { x: 0, y: 0, scale: 1, transformOrigin: "center center", force3D: true });

    const INITIAL_DELAY = 0.25;
    const STROKE_DUR = 0.42;
    const STEP_GAP = 0.32;
    const SQUARE_DUR = 0.34;

    const tl = gsap.timeline({
      defaults: { ease: "power3.inOut" },
      onComplete: () => {
        readinessPromise.then(() => {
          if (!cancelled) runExit();
        });
      },
    });

    // 0. Draft subtle architectural ghost blueprint during lead-in
    tl.to(ghostPart, { opacity: 1, duration: INITIAL_DELAY, ease: "power2.out" }, 0);

    // 1. Left diagonal: 15.17deg perpendicular sweep bottom -> top
    tl.fromTo(
      leftClip,
      { clipPath: "inset(80% 0% 20% 0%)" },
      { clipPath: "inset(30% 0% 20% 0%)", duration: STROKE_DUR, ease: "power3.inOut" },
      INITIAL_DELAY
    );

    // 2. Middle vertical: top -> bottom
    tl.fromTo(
      middleClip,
      { clipPath: "inset(27% 0% 73% 0%)" },
      { clipPath: "inset(27% 0% 27% 0%)", duration: STROKE_DUR, ease: "power3.inOut" },
      INITIAL_DELAY + STEP_GAP
    );

    // 3. Right diagonal: 15.17deg perpendicular sweep bottom -> top
    tl.fromTo(
      rightClip,
      { clipPath: "inset(71% 0% 29% 0%)" },
      { clipPath: "inset(22% 0% 29% 0%)", duration: STROKE_DUR, ease: "power3.inOut" },
      INITIAL_DELAY + STEP_GAP * 2
    );

    // 4. Accent square settles + ember glow ignites + ghost blueprint dissolves
    const squareAt = INITIAL_DELAY + STEP_GAP * 3;
    tl.to(
      squarePart,
      { opacity: 1, scale: 1, duration: SQUARE_DUR, ease: "power3.inOut" },
      squareAt
    );
    tl.to(
      loaderGlow,
      { opacity: 1, duration: 0.4, ease: "power3.out" },
      squareAt
    );
    tl.to(
      ghostPart,
      { opacity: 0, duration: 0.24, ease: "power2.out" },
      squareAt + 0.08
    );

    return () => {
      cancelled = true;
      tl.kill();
      exitTl?.kill();
      unlockScroll();
    };
  }, [headerRef, heroRef, subtitleRef, triggerHeroReveal]);

  // ── Mouse-parallax light on hero name ─────────────────────────
  useEffect(() => {
    const isDesktop = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!isDesktop) return;

    const el = nameRef.current;
    if (!el) return;

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let currentX = targetX;
    let currentY = targetY;

    const handleMouseMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
    };
    window.addEventListener("mousemove", handleMouseMove, { passive: true });

    const tick = () => {
      const ease = 0.07;
      currentX += (targetX - currentX) * ease;
      currentY += (targetY - currentY) * ease;
      const r = el.getBoundingClientRect();
      gsap.set(el, {
        "--light-x": `${currentX - r.left}px`,
        "--light-y": `${currentY - r.top}px`,
      });
    };
    gsap.ticker.add(tick);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      gsap.ticker.remove(tick);
    };
  }, [nameRef]);

  // ── Smooth nav scroll handler ────────────────────────────────
  const handleNavClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
      e.preventDefault();
      const target = document.querySelector(href);
      if (!target) return;
      if (lenis) {
        lenis.scrollTo(target as HTMLElement, { offset: -35, duration: 1.2 });
      } else {
        target.scrollIntoView({ behavior: "smooth" });
      }
    },
    [lenis]
  );

  return (
    <section
      ref={heroRef}
      className="hero"
      id="hero"
      aria-label="Hero — Crafting Digital Worlds With Purpose"
    >
      {/* ── PRELOADER ─────────────────────────────────────────────── */}
      <div className="fs_loader_bg" ref={loaderBgRef}>
        <div className="fs_loader_glow" ref={loaderGlowRef} aria-hidden="true" />
      </div>

      <div className="fs_logo_center_wrap" ref={logoWrapRef}>
        <div className="fs_actual_logo" role="img" aria-label="Nitya Variya logo">
          {/* Ghost blueprint wireframe */}
          <svg
            ref={ghostPartRef}
            viewBox="0 0 100 100"
            xmlns="http://www.w3.org/2000/svg"
            className="fs_logo_part"
            aria-hidden="true"
          >
            <g fill="none" stroke="rgba(245, 241, 232, 0.14)" strokeWidth="0.75">
              <path d="M29.8572 71.4001H17.9277L29.5316 28.6001H41.4677L29.8572 71.4001Z" />
              <path d="M52.1668 28.6001H41.4668V71.4001H52.1668V28.6001Z" />
              <path d="M64.0976 71.4001H52.168L63.7786 28.6001H75.708L64.0976 71.4001Z" />
              <path stroke="rgba(201, 97, 33, 0.25)" d="M82.0723 64.98L82.063 71.3035H82.0723L75.6523 71.4V64.98H82.0723Z" />
            </g>
          </svg>

          {/* Line 1: 15.17deg angle-matched clip */}
          <div ref={leftClipRef} className="fs_logo_clip fs_logo_clip--angled">
            <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" className="fs_logo_part" aria-hidden="true">
              <path fill="#fff" d="M29.8572 71.4001H17.9277L29.5316 28.6001H41.4677L29.8572 71.4001Z" />
            </svg>
          </div>

          {/* Line 2: 0deg vertical clip */}
          <div ref={middleClipRef} className="fs_logo_clip">
            <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" className="fs_logo_part" aria-hidden="true">
              <path fill="#fff" d="M52.1668 28.6001H41.4668V71.4001H52.1668V28.6001Z" />
            </svg>
          </div>

          {/* Line 3: 15.17deg angle-matched clip */}
          <div ref={rightClipRef} className="fs_logo_clip fs_logo_clip--angled">
            <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" className="fs_logo_part" aria-hidden="true">
              <path fill="#fff" d="M64.0976 71.4001H52.168L63.7786 28.6001H75.708L64.0976 71.4001Z" />
            </svg>
          </div>

          {/* Accent square */}
          <svg
            ref={squarePartRef}
            viewBox="0 0 100 100"
            xmlns="http://www.w3.org/2000/svg"
            className="fs_logo_part"
            aria-hidden="true"
          >
            <path fill="#C96121" d="M82.0723 64.98L82.063 71.3035H82.0723L75.6523 71.4V64.98H82.0723Z" />
          </svg>
        </div>
      </div>

      {/* ── Mobile Nav Overlay ─────────────────────────────────── */}
      <div
        className={`mobile-nav-overlay${mobileMenuOpen ? " is-open" : ""}`}
        aria-hidden={!mobileMenuOpen}
        role="dialog"
        aria-label="Mobile navigation"
        id="mobile-nav"
      >
        {[...NAV_LEFT, ...NAV_RIGHT].map((link) => (
          <a
            key={link.label}
            href={link.href}
            onClick={(e) => {
              closeMobileMenu();
              handleNavClick(e, link.href);
            }}
          >
            {link.label}
          </a>
        ))}
        {SOCIAL.map((link) => (
          <a
            key={link.label}
            href={link.href}
            onClick={closeMobileMenu}
            style={{ fontSize: "clamp(1rem, 5vw, 1.4rem)", opacity: 0.45, letterSpacing: "0.08em" }}
          >
            {link.label}
          </a>
        ))}
      </div>

      {/* ── Optical Aperture Stage (2.5D WebGL Scene + Overlay) ─ */}
      <div ref={apertureRef} className="hero__aperture">
        <div ref={videoRef} className="hero__video-container">
          <HeroCanvas onReady={handleSceneReady} />
        </div>

        {/* ── Cinematic Overlay ─────────────────────────────────── */}
        <div className="hero__overlay" aria-hidden="true" />
      </div>

      {/* ── Top Header ────────────────────────────────────────── */}
      <header ref={headerRef} className={`hero__header${mobileMenuOpen ? " is-menu-open" : ""}`}>
        <span className="hero__wordmark">Nitya Variya</span>

        <nav className="hero__nav" aria-label="Primary navigation">
          {NAV_LEFT.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="hero__nav-link"
              onClick={(e) => handleNavClick(e, link.href)}
            >
              {link.label}
            </a>
          ))}

          <div className="hero__nav-logo" ref={logoSpacerRef} aria-hidden="true">
            <svg
              viewBox="0 0 100 100"
              xmlns="http://www.w3.org/2000/svg"
              className="fs_actual_logo hero__static-logo"
              aria-label="Nitya Variya logo"
              style={{ opacity: 0, width: "100%", height: "100%", display: "block" }}
            >
              <path fill="#fff" d="M29.8572 71.4001H17.9277L29.5316 28.6001H41.4677L29.8572 71.4001Z" />
              <path fill="#fff" d="M52.1668 28.6001H41.4668V71.4001H52.1668V28.6001Z" />
              <path fill="#fff" d="M64.0976 71.4001H52.168L63.7786 28.6001H75.708L64.0976 71.4001Z" />
              <path fill="#C96121" d="M82.0723 64.98L82.063 71.3035H82.0723L75.6523 71.4V64.98H82.0723Z" />
            </svg>
          </div>

          {NAV_RIGHT.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="hero__nav-link"
              onClick={(e) => handleNavClick(e, link.href)}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hero__social">
          {SOCIAL.map((link) => (
            <a key={link.label} href={link.href} className="hero__social-link">
              {link.label}
            </a>
          ))}
        </div>

        {/* Mobile hamburger button */}
        <button
          className={`mobile-menu-btn${mobileMenuOpen ? " is-open" : ""}`}
          onClick={toggleMobileMenu}
          aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-nav"
          style={{ opacity: 1 }}
        >
          <span />
          <span />
          <span />
        </button>
      </header>

      {/* ── Bottom: Headline + Subheadline ────────────────────── */}
      <div className="hero__bottom">
        <div className="hero__name-row">
          <h1 ref={nameRef} className="hero__name hero-name">
            <span ref={floatRef} className="hero-name__float">
              <span className="hero__headline">
                <span className="hero__headline-line">
                  <span className="hero__headline-text">Exploring New</span>
                </span>
                <span className="hero__headline-line">
                  <span className="hero__headline-text">Realms Through Code</span>
                </span>
              </span>
            </span>
          </h1>
        </div>

        {/* ── Subheadline ────────────────────────────────────── */}
        <div ref={subtitleRef} className="hero__designation">
          <span className="hero__designation-dash" />
          <span className="hero__designation-text">
            Frontend developer crafting motion-driven interfaces — new industries, new problems, same standard of craft.
          </span>
          <span className="hero__designation-dash" />
        </div>
      </div>
    </section>
  );
}
