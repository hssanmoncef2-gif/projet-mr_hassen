"use client";

import { useEffect } from "react";

/**
 * Delegated smooth scrolling for in-page anchors (header nav keys, footer
 * links): a rAF ease-out tween instead of relying on the CSS
 * scroll-behavior property, so the glide is guaranteed even when the CSS is
 * stale, overridden, or unsupported. Instant jump for users who prefer
 * reduced motion. The URL hash updates without a native jump.
 */
export function AnchorSmoothScroll() {
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const a = (e.target as HTMLElement | null)?.closest?.("a[href*='#']");
      if (!(a instanceof HTMLAnchorElement)) return;
      const url = new URL(a.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname) return;
      const id = url.hash.slice(1);
      if (!id) return;
      const target = document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      e.stopPropagation();

      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)")
        .matches;
      // Sticky floating header clearance, matches scroll-margin-top in CSS.
      const top = Math.max(
        0,
        target.getBoundingClientRect().top + window.scrollY - 104,
      );

      if (reduce) {
        window.scrollTo({ top, behavior: "instant" });
      } else {
        const start = window.scrollY;
        const delta = top - start;
        const dur = Math.min(900, Math.max(450, Math.abs(delta) * 0.5));
        const t0 = performance.now();
        const ease = (t: number) => 1 - Math.pow(1 - t, 3);
        const step = (now: number) => {
          const p = Math.min(1, (now - t0) / dur);
          // "instant" per frame: the CSS scroll-behavior:smooth on <html>
          // would otherwise re-smooth every tween step into a crawl.
          window.scrollTo({ top: start + delta * ease(p), behavior: "instant" });
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
      history.pushState(null, "", `#${id}`);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}