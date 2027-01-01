"use client";

import { useEffect, useRef } from "react";

// The native jewel remains the exact hotspot. Only its filaments have inertia.
export default function SilkCursor({ paused }: { paused: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = ref.current!;
    const silk = svg.querySelector("path")!;
    const bead = svg.querySelector("circle")!;
    const media = matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)");
    let x = 0, y = 0, a = 0, b = 0, c = 0, d = 0, last = 0, frame = 0;
    function hide() {
      svg.style.visibility = "hidden";
      silk.removeAttribute("d");
      bead.style.opacity = "0";
      cancelAnimationFrame(frame);
      frame = last = 0;
    }
    function draw(now: number) {
      const dt = Math.min(60, Math.max(1, now - last));
      last = now;
      const fast = 1 - Math.exp(-dt / 34), slow = 1 - Math.exp(-dt / 66);
      a += (x-a)*fast;
      b += (y-b)*fast;
      c += (a-c)*slow;
      d += (b-d)*slow;
      const length = Math.hypot(c-x,d-y);
      const k = Math.min(1, 68 / Math.max(1,length));
      const u = (a-x)*k, v = (b-y)*k, w = (c-x)*k, h = (d-y)*k;
      svg.style.transform = "translate3d("+x+"px,"+y+"px,0)";
      silk.setAttribute("d", "M0 0 Q"+(u-h*.19)+" "+(v+w*.19)+" "+w+" "+h+
        " M0 0 Q"+(u+h*.13)+" "+(v-w*.13)+" "+w*.8+" "+h*.8);
      bead.setAttribute("cx", String(w));
      bead.setAttribute("cy", String(h));
      bead.style.opacity = String(Math.min(1,length/16));
      frame = length > .4 || Math.hypot(a-x,b-y) > .4 ? requestAnimationFrame(draw) : 0;
    }
    function move(e: PointerEvent) {
      if (e.pointerType !== "mouse" || !(e.target instanceof Element) ||
        e.target.closest("dialog,.track,.copy h1,.copy h2,.copy p")) return hide();
      x = e.clientX;
      y = e.clientY;
      if (!last) {
        a = c = x;
        b = d = y;
        last = performance.now();
        svg.style.transform = "translate3d("+x+"px,"+y+"px,0)";
        svg.style.visibility = "visible";
      }
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function toggle() {
      hide();
      if (media.matches && !paused) window.addEventListener("pointermove",move);
      else window.removeEventListener("pointermove",move);
    }
    toggle();
    media.addEventListener("change",toggle);
    window.addEventListener("blur",hide);
    document.documentElement.addEventListener("pointerleave",hide);
    document.addEventListener("keydown",hide);
    return () => {
      hide();
      media.removeEventListener("change",toggle);
      window.removeEventListener("pointermove",move);
      window.removeEventListener("blur",hide);
      document.documentElement.removeEventListener("pointerleave",hide);
      document.removeEventListener("keydown",hide);
    };
  },[paused]);

  return <svg ref={ref} className="silk-cursor" viewBox="-75 -75 150 150" aria-hidden="true">
    <path stroke="currentColor" fill="none" strokeWidth="1.15"/>
    <circle r="1.9" fill="currentColor"/>
    <g className="cursor-dial" fill="none" stroke="currentColor">
      <circle r="13" strokeDasharray="32 8.84"/>
      <circle r="16" strokeDasharray="1 7.378" strokeWidth="2.6"/>
      <path d="M0 -13V-18M0 13V18"/>
      <circle cy="-18" r="1.65" fill="currentColor"/>
    </g>
  </svg>;
}
