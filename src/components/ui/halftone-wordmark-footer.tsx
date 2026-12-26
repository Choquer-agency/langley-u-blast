"use client";

import * as React from "react";
import "./halftone-wordmark-footer.css";

export interface HalftonePalette {
  background: string;
  ink: string;
  warm: string;
}
export type HalftonePreset = "night" | "paper" | "ember" | "cobalt";
export interface FooterLink {
  label: string;
  href?: string;
}
export interface FooterColumn {
  title: string;
  links: FooterLink[];
}
export interface HalftoneWordmarkFooterProps {
  children?: React.ReactNode;
  wordmark?: string;
  label?: string;
  meta?: string;
  columns?: FooterColumn[];
  backToTop?: boolean;
  preset?: HalftonePreset;
  palette?: Partial<HalftonePalette>;
  dotGap?: number;
  radius?: number;
  crop?: number;
  grain?: number;
  interactive?: boolean;
  fontFamily?: string;
  fontWeight?: number;
  monoFamily?: string;
  height?: string;
  className?: string;
}
const presets: Record<HalftonePreset, HalftonePalette> = {
  night: { background: "#0c0c0b", ink: "#e9e4da", warm: "#e9762b" },
  paper: { background: "#efebe3", ink: "#17150f", warm: "#c2361c" },
  ember: { background: "#160a06", ink: "#f2c48c", warm: "#ff5a1f" },
  cobalt: { background: "#0d1b4d", ink: "#dfe7ff", warm: "#ffcd3c" },
};
const defaultColumns: FooterColumn[] = [
  {
    title: "The shop",
    links: [
      { label: "Services", href: "/services/" },
      { label: "Rates", href: "/rates/" },
      { label: "DIY cabinets", href: "/the-shop/" },
      { label: "Staffed drop-off", href: "/we-blast/" },
      { label: "Big Bay blasting", href: "/big-bay/" },
    ],
  },
  {
    title: "Projects",
    links: [
      { label: "Project gallery", href: "/examples/" },
      { label: "Automotive parts", href: "/services/automotive-parts/" },
      { label: "Rust & paint removal", href: "/services/rust-paint-removal/" },
      { label: "Wood & furniture", href: "/services/wood-furniture/" },
      { label: "Glass etching", href: "/services/glass-etching/" },
    ],
  },
  {
    title: "Blasting media",
    links: [
      { label: "Compare media", href: "/media-types/" },
      { label: "Glass bead", href: "/media-types/glass-bead-blasting/" },
      { label: "Soda", href: "/media-types/soda-blasting/" },
      { label: "Walnut shell", href: "/media-types/walnut-shell-blasting/" },
    ],
  },
  {
    title: "Your visit",
    links: [
      { label: "Book a time slot", href: "/book/" },
      { label: "Cabinet fit", href: "/the-shop-tour/" },
      { label: "First visit FAQ", href: "/faq/" },
      { label: "Shop safety", href: "/health-and-safety/" },
      { label: "Hours & directions", href: "/location/" },
    ],
  },
  {
    title: "Contact",
    links: [
      { label: "604-530-0866", href: "tel:+16045300866" },
      { label: "info@ublast.ca", href: "mailto:info@ublast.ca" },
      { label: "Contact the shop", href: "/contact/" },
      { label: "Privacy", href: "/privacy-policy/" },
    ],
  },
];

export function hwfHex(hex: string) {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const h =
    match[1].length === 3 ? [...match[1]].map((c) => c + c).join("") : match[1];
  return [0, 2, 4].map((start) => parseInt(h.slice(start, start + 2), 16));
}
export function hwfRadius(coverage: number, gap: number) {
  return Math.sqrt(Math.min(1, Math.max(0, coverage))) * gap * 0.56;
}
export function hwfStep(
  x: number,
  y: number,
  vx: number,
  vy: number,
  hx: number,
  hy: number,
  px: number,
  py: number,
  r: number,
) {
  const dx = x - px,
    dy = y - py,
    distance = Math.hypot(dx, dy);
  if (r > 0 && distance < r) {
    const force = ((1 - distance / r) * 2.6) / (distance + 0.001);
    vx += dx * force;
    vy += dy * force;
  }
  vx = (vx + (hx - x) * 0.05) * 0.84;
  vy = (vy + (hy - y) * 0.05) * 0.84;
  return [x + vx, y + vy, vx, vy];
}
export function hwfWarmth(
  x: number,
  y: number,
  hx: number,
  hy: number,
  span: number,
) {
  return span > 0 ? Math.min(1, Math.hypot(x - hx, y - hy) / span) : 0;
}
export function hwfFitSize(measured: number, width: number) {
  return measured > 0 ? (width * 100) / measured : 0;
}

export default function HalftoneWordmarkFooter({
  children,
  wordmark = "U-BLAST",
  label = "Langley U-Blast",
  meta = "20677 Langley By-Pass · Langley, BC V3A 5E8\nMon–Sat · 8:30 am–4:30 pm",
  columns = defaultColumns,
  backToTop = true,
  preset = "night",
  palette,
  dotGap = 6,
  radius = 80,
  crop = 0.2,
  grain = 0.5,
  interactive = true,
  fontFamily = '"Helvetica Neue", Arial, sans-serif',
  fontWeight = 800,
  monoFamily = "ui-monospace, Menlo, Consolas, monospace",
  height = "clamp(400px, 37vw, 660px)",
  className = "",
}: HalftoneWordmarkFooterProps) {
  const { background, ink, warm } = { ...presets[preset], ...palette };
  const rootRef = React.useRef<HTMLElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    const root = rootRef.current,
      canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!root || !canvas || !ctx) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const base = hwfHex(ink) ?? [233, 228, 218],
      hot = hwfHex(warm) ?? [233, 118, 43];
    let dots = new Float32Array(0),
      width = 0,
      height = 0,
      dpr = 1,
      raf = 0;
    let px = Infinity,
      py = Infinity,
      ringX = 0,
      ringY = 0,
      ringTime = -Infinity;
    let visible = true,
      alive = true;
    const tile = document.createElement("canvas");
    tile.width = tile.height = 256;
    const grainContext = tile.getContext("2d");
    if (grainContext && grain > 0) {
      const noise = grainContext.createImageData(256, 256);
      for (let i = 0; i < noise.data.length; i += 4) {
        noise.data[i] =
          noise.data[i + 1] =
          noise.data[i + 2] =
            Math.random() * 255;
        noise.data[i + 3] = Math.random() < 0.5 ? 0 : 255;
      }
      grainContext.putImageData(noise, 0, 0);
    }
    const pattern = grain > 0 ? ctx.createPattern(tile, "repeat") : null;

    function draw(now: number) {
      raf = 0;
      if (!ctx || !visible) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
      const animate = interactive && !motion.matches;
      const age = now - ringTime;
      let moving = false;
      for (let i = 0; i < dots.length; i += 7) {
        let [x, y, vx, vy] = [dots[i], dots[i + 1], dots[i + 2], dots[i + 3]];
        const hx = dots[i + 4],
          hy = dots[i + 5];
        if (animate) {
          if (age < 900) {
            const dx = hx - ringX,
              dy = hy - ringY,
              d = Math.hypot(dx, dy) + 0.001;
            const band = Math.max(0, 1 - Math.abs(d - age * 0.9) / 26);
            const force = (band * 3.2 * (1 - age / 900)) / d;
            vx += dx * force;
            vy += dy * force;
          }
          [x, y, vx, vy] = hwfStep(x, y, vx, vy, hx, hy, px, py, radius);
          if (
            Math.abs(vx) + Math.abs(vy) > 0.02 ||
            Math.abs(x - hx) + Math.abs(y - hy) > 0.05
          )
            moving = true;
          else {
            x = hx;
            y = hy;
            vx = vy = 0;
          }
        } else {
          x = hx;
          y = hy;
          vx = vy = 0;
        }
        dots[i] = x;
        dots[i + 1] = y;
        dots[i + 2] = vx;
        dots[i + 3] = vy;
        const k = hwfWarmth(x, y, hx, hy, 28);
        ctx.fillStyle =
          k > 0.02
            ? "rgb(" +
              base.map((v, j) => Math.round(v + (hot[j] - v) * k)).join(",") +
              ")"
            : ink;
        ctx.beginPath();
        ctx.arc(x, y, dots[i + 6], 0, 2 * Math.PI);
        ctx.fill();
      }
      if (pattern) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, grain)) * 0.09;
        ctx.globalCompositeOperation = "overlay";
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
      if (animate && (moving || age < 900)) wake();
    }
    function wake() {
      if (alive && visible && !raf) raf = requestAnimationFrame(draw);
    }
    function layout() {
      if (!root || !canvas || !ctx) return;
      width = Math.max(1, Math.round(root.clientWidth));
      height = Math.max(1, Math.round(root.clientHeight));
      dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const mask = document.createElement("canvas");
      mask.width = width;
      mask.height = height;
      const m = mask.getContext("2d", { willReadFrequently: true });
      if (!m) return;
      m.font = fontWeight + " 100px " + fontFamily;
      const fit = hwfFitSize(m.measureText(wordmark).width, width * 1.02);
      m.font = fontWeight + " " + fit + "px " + fontFamily;
      const box = m.measureText(wordmark),
        cap = box.actualBoundingBoxAscent || fit * 0.72;
      m.fillText(
        wordmark,
        (width - box.width) / 2,
        height + cap * Math.min(0.6, Math.max(0, crop)),
      );
      const pixels = m.getImageData(0, 0, width, height).data;
      const gap = Math.max(3, dotGap),
        cells: number[] = [];
      for (let y = 0; y < height; y += gap)
        for (let x = 0; x < width; x += gap) {
          let sum = 0;
          for (let sy = 0; sy < 3; sy++)
            for (let sx = 0; sx < 3; sx++) {
              const row = Math.min(
                height - 1,
                Math.floor(y + ((sy + 0.5) * gap) / 3),
              );
              const col = Math.min(
                width - 1,
                Math.floor(x + ((sx + 0.5) * gap) / 3),
              );
              sum += pixels[(row * width + col) * 4 + 3];
            }
          const coverage = sum / (9 * 255);
          if (coverage < 0.06) continue;
          const hx = x + gap / 2,
            hy = y + gap / 2;
          cells.push(hx, hy, 0, 0, hx, hy, hwfRadius(coverage, gap));
        }
      dots = new Float32Array(cells);
      root.dataset.printed = "true";
      wake();
    }
    function move(e: PointerEvent) {
      if (!interactive || motion.matches) return;
      const bounds = canvas!.getBoundingClientRect();
      px = e.clientX - bounds.left;
      py = e.clientY - bounds.top;
      wake();
    }
    function leave() {
      px = py = Infinity;
      wake();
    }
    function down(e: PointerEvent) {
      if (
        !interactive ||
        motion.matches ||
        (e.target instanceof Element && e.target.closest("a,button"))
      )
        return;
      move(e);
      ringX = px;
      ringY = py;
      ringTime = performance.now();
      wake();
    }
    const size = new ResizeObserver(layout);
    size.observe(root);
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    view.observe(root);
    root.addEventListener("pointermove", move);
    root.addEventListener("pointerleave", leave);
    root.addEventListener("pointerdown", down);
    root.addEventListener("pointercancel", leave);
    motion.addEventListener("change", leave);
    layout();
    document.fonts.ready.then(() => {
      if (alive) layout();
    });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      size.disconnect();
      view.disconnect();
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      root.removeEventListener("pointerdown", down);
      root.removeEventListener("pointercancel", leave);
      motion.removeEventListener("change", leave);
    };
  }, [
    background,
    ink,
    warm,
    dotGap,
    radius,
    crop,
    grain,
    interactive,
    fontFamily,
    fontWeight,
    wordmark,
  ]);
  return (
    <footer
      id="site-footer"
      ref={rootRef}
      className={"hwf-root " + className}
      style={
        {
          "--hwf-bg": background,
          "--hwf-ink": ink,
          "--hwf-mono": monoFamily,
          "--hwf-height": height,
        } as React.CSSProperties
      }
    >
      <canvas ref={canvasRef} aria-hidden="true" />
      <span className="hwf-fallback" aria-hidden="true">
        {wordmark}
      </span>
      <div className="hwf-top">
        <div className="hwf-brand">
          {children}
          <strong>{label}</strong>
          <a className="hwf-address" aria-label={"Open Langley U-Blast in Google Maps: " + meta}
             href="https://www.google.com/maps/search/?api=1&query=20677%20Langley%20By-Pass%2C%20Langley%2C%20BC%20V3A%205E8"
             target="_blank" rel="noopener noreferrer">
            <img src="/assets/site/google-maps-pin.svg" width="20" height="29" alt="" />
            <span>{meta}</span>
          </a>
        </div>
        {columns.map((col) => (
          <nav key={col.title} className="hwf-col" aria-label={col.title}>
            <h3>{col.title}</h3>
            <ul>
              {col.links.map((l) => (
                <li key={l.label}>
                  {l.href ? <a href={l.href}>{l.label}</a> : l.label}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      {backToTop && (
        <div className="hwf-rule">
          <a
            className="hwf-up"
            href="#page-top"
            onClick={(e) => {
              e.preventDefault();
              document
                .getElementById("page-top")
                ?.focus({ preventScroll: true });
              window.scrollTo({
                top: 0,
                behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                  ? "instant"
                  : "smooth",
              });
            }}
          >
            Back to top ↑
          </a>
        </div>
      )}
    </footer>
  );
}
