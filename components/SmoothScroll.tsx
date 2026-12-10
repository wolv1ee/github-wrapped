"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

// Smooth wheel scrolling (Lenis) for the pages that scroll: landing, privacy and cookie policy.
// Not used on the story, which doesn't scroll and whose card slide scrolls inside itself.
// Touch scrolling stays native, and it's off entirely for people who ask for reduced motion.
export default function SmoothScroll() {
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | null = null;
    const start = () => {
      lenis?.destroy();
      lenis = motion.matches ? null : new Lenis({ autoRaf: true, lerp: 0.12 });
    };
    start();
    // Follow the setting if it changes while the page is open.
    motion.addEventListener("change", start);
    return () => {
      motion.removeEventListener("change", start);
      lenis?.destroy();
    };
  }, []);
  return null;
}
