import { useRef, useCallback } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export interface UseHeroAnimationReturn {
  heroRef: React.RefObject<HTMLElement | null>;
  apertureRef: React.RefObject<HTMLDivElement | null>;
  videoRef: React.RefObject<HTMLDivElement | null>;
  headerRef: React.RefObject<HTMLElement | null>;
  subtitleRef: React.RefObject<HTMLDivElement | null>;
  nameRef: React.RefObject<HTMLHeadingElement | null>;
  floatRef: React.RefObject<HTMLSpanElement | null>;
  /** Call this when the preloader releases to run the optical aperture reveal */
  triggerHeroReveal: (reducedMotion?: boolean) => void;
}

export function useHeroAnimation(): UseHeroAnimationReturn {
  const heroRef = useRef<HTMLElement | null>(null);
  const apertureRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const subtitleRef = useRef<HTMLDivElement | null>(null);
  const nameRef = useRef<HTMLHeadingElement | null>(null);
  const floatRef = useRef<HTMLSpanElement | null>(null);
  const revealCtxRef = useRef<gsap.Context | null>(null);

  /**
   * Optical aperture hero reveal — opens from a centered 3:4 editorial frame
   * into full-bleed viewport via hardware-composited clip-path while the
   * headline lines rise from masked containers.
   */
  const triggerHeroReveal = useCallback((reducedMotion = false) => {
    revealCtxRef.current?.revert();

    const ctx = gsap.context(() => {
      const headlineLines = heroRef.current?.querySelectorAll('.hero__headline-text');
      const dashes = subtitleRef.current?.querySelectorAll('.hero__designation-dash');

      if (reducedMotion) {
        if (apertureRef.current) {
          gsap.set(apertureRef.current, { autoAlpha: 1, clipPath: 'none' });
        }
        if (videoRef.current) {
          gsap.set(videoRef.current, { autoAlpha: 1, scale: 1, clearProps: 'filter' });
        }
        if (headlineLines?.length) {
          gsap.fromTo(
            headlineLines,
            { opacity: 0, yPercent: 0 },
            { opacity: 1, duration: 0.2, ease: 'power2.out', clearProps: 'transform,opacity,will-change' }
          );
        }
        if (dashes?.length) {
          gsap.set(dashes, { scaleX: 1, clearProps: 'transform,will-change' });
        }
        if (subtitleRef.current) {
          gsap.fromTo(
            subtitleRef.current,
            { opacity: 0, y: 0 },
            { opacity: 1, duration: 0.2, ease: 'power2.out', clearProps: 'transform,opacity,will-change' }
          );
        }
        return;
      }

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const frameW = Math.min(vw * 0.68, Math.max(240, vw * 0.25));
      const frameH = Math.min(vh * 0.54, frameW * 1.35);
      const insetX = Math.max(0, Math.round((vw - frameW) / 2));
      const insetY = Math.max(0, Math.round((vh - frameH) / 2));
      const startInset = `inset(${insetY}px ${insetX}px ${insetY}px ${insetX}px round 10px)`;

      const tl = gsap.timeline({
        defaults: {
          ease: 'expo.out',
          force3D: true,
        },
      });

      if (apertureRef.current) {
        gsap.set(apertureRef.current, {
          autoAlpha: 1,
          clipPath: startInset,
          willChange: 'clip-path',
        });

        tl.to(
          apertureRef.current,
          {
            clipPath: 'inset(0px 0px 0px 0px round 0px)',
            duration: 1.05,
            ease: 'expo.out',
            clearProps: 'clip-path,will-change',
          },
          0.12
        );
      }

      if (videoRef.current) {
        gsap.set(videoRef.current, {
          autoAlpha: 1,
          scale: 1.07,
          willChange: 'transform',
        });

        tl.to(
          videoRef.current,
          {
            scale: 1,
            duration: 1.15,
            ease: 'expo.out',
            clearProps: 'transform,will-change',
          },
          0.12
        );
      }

      if (headlineLines?.length) {
        tl.fromTo(
          headlineLines,
          {
            yPercent: 105,
            opacity: 0,
          },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.9,
            stagger: 0.08,
            ease: 'power4.out',
            clearProps: 'transform,opacity,will-change',
          },
          0.38
        );
      }

      if (subtitleRef.current) {
        tl.fromTo(
          subtitleRef.current,
          {
            opacity: 0,
            y: 14,
          },
          {
            opacity: 1,
            y: 0,
            duration: 0.7,
            ease: 'power3.out',
            clearProps: 'transform,opacity,will-change',
          },
          0.62
        );
      }

      if (dashes && dashes.length >= 2) {
        tl.fromTo(
          dashes[0],
          { scaleX: 0, transformOrigin: 'right center' },
          { scaleX: 1, duration: 0.65, ease: 'power3.out', clearProps: 'transform,will-change' },
          0.7
        );
        tl.fromTo(
          dashes[1],
          { scaleX: 0, transformOrigin: 'left center' },
          { scaleX: 1, duration: 0.65, ease: 'power3.out', clearProps: 'transform,will-change' },
          0.7
        );
      }
    }, heroRef);

    revealCtxRef.current = ctx;
  }, []);

  return {
    heroRef,
    apertureRef,
    videoRef,
    headerRef,
    subtitleRef,
    nameRef,
    floatRef,
    triggerHeroReveal,
  };
}
