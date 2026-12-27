import { Minus, Plus, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { topVerbs, type Model, type Noun } from "./model";

interface Props {
  model: Model;
  noun: string | null;
  neuron: number | null;
  onSelect: (noun: string | null) => void;
}

interface View {
  k: number;
  x: number;
  y: number;
}

const PAD = 28;
const MAX_ZOOM = 8;
const HIT_RADIUS = 12;
const FONT = '500 12px "Geist Variable", system-ui, sans-serif';

export default function NounMap({ model, noun, neuron, onSelect }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  const [hover, setHover] = useState<{ noun: Noun; px: number; py: number } | null>(null);
  const [themeTick, setThemeTick] = useState(0);
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const nouns = model.data.nouns;
  const byActivation = useMemo(() => [...nouns].sort((a, b) => b.activation - a.activation), [nouns]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const w = el.clientWidth;
      setSize({ w, h: Math.round(Math.min(Math.max(w * 0.7, 320), 600)) });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const observer = new MutationObserver(() => setThemeTick((t) => t + 1));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  const project = useCallback((n: Noun, v: View = view) => ({
    x: (PAD + n.x * (size.w - 2 * PAD)) * v.k + v.x,
    y: (PAD + n.y * (size.h - 2 * PAD)) * v.k + v.y,
  }), [size, view]);

  const clampView = useCallback((v: View): View => {
    const k = Math.min(Math.max(v.k, 1), MAX_ZOOM);
    return {
      k,
      x: Math.min(0, Math.max(v.x, size.w * (1 - k))),
      y: Math.min(0, Math.max(v.y, size.h * (1 - k))),
    };
  }, [size]);

  const zoomAt = useCallback((factor: number, cx: number, cy: number) => {
    setView((v) => {
      const k = Math.min(Math.max(v.k * factor, 1), MAX_ZOOM);
      const ratio = k / v.k;
      return clampView({ k, x: cx - (cx - v.x) * ratio, y: cy - (cy - v.y) * ratio });
    });
  }, [clampView]);

  useEffect(() => {
    const target = noun ? model.nounByName.get(noun) : undefined;
    if (!target || !size.w) return;
    setView((v) => {
      const p = project(target, v);
      if (p.x > 40 && p.x < size.w - 40 && p.y > 40 && p.y < size.h - 40) return v;
      return clampView({ k: v.k, x: v.x + size.w / 2 - p.x, y: v.y + size.h / 2 - p.y });
    });
  }, [noun, size.w, size.h]);

  const hoverNeuron = hover?.noun.neuron ?? null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !size.w) return;
    const dpr = window.devicePixelRatio || 1;
    const backingWidth = Math.round(size.w * dpr);
    const backingHeight = Math.round(size.h * dpr);
    if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
      canvas.width = backingWidth;
      canvas.height = backingHeight;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);

    const css = getComputedStyle(document.documentElement);
    const color = (name: string) => css.getPropertyValue(name).trim();
    const ink = color("--ink");
    const ink2 = color("--ink-2");
    const faint = color("--dot");
    const fainter = color("--dot-dim");
    const accent = color("--accent");
    const bg = color("--bg");

    const dot = (n: Noun, r: number, fill: string) => {
      const p = project(n);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
    };

    const focused = neuron !== null;
    for (const n of nouns) {
      if (n.neuron === neuron || n.neuron === hoverNeuron) continue;
      dot(n, 2, focused ? fainter : faint);
    }
    if (hoverNeuron !== null && hoverNeuron !== neuron) for (const n of model.members.get(hoverNeuron) ?? []) dot(n, 2.5, ink);
    if (focused) for (const n of model.members.get(neuron) ?? []) dot(n, 3, accent);

    const selected = noun ? model.nounByName.get(noun) : undefined;
    if (selected) {
      const p = project(selected);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.font = FONT;
    ctx.textBaseline = "middle";
    const boxes: [number, number, number, number][] = [];
    const place = (n: Noun, fill: string, force = false) => {
      const p = project(n);
      if (p.x < 0 || p.x > size.w || p.y < 0 || p.y > size.h) return;
      const width = ctx.measureText(n.noun).width;
      const left = p.x + 6 + width > size.w - 2 ? p.x - 6 - width : p.x + 6;
      const box: [number, number, number, number] = [left - 2, p.y - 7, left + width + 2, p.y + 7];
      if (!force && boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return;
      boxes.push(box);
      ctx.lineWidth = 3;
      ctx.strokeStyle = bg;
      ctx.strokeText(n.noun, left, p.y);
      ctx.fillStyle = fill;
      ctx.fillText(n.noun, left, p.y);
    };
    if (selected) place(selected, accent, true);
    if (hover && hover.noun !== selected) place(hover.noun, ink, true);
    if (focused) for (const n of model.members.get(neuron) ?? []) if (n !== selected) place(n, ink);
    if (hoverNeuron !== null && hoverNeuron !== neuron) for (const n of model.members.get(hoverNeuron) ?? []) place(n, ink);
    if (!focused) {
      const limit = Math.round((size.w * size.h) / 9000 * view.k);
      for (const n of byActivation) {
        if (boxes.length >= limit) break;
        if (n.neuron !== hoverNeuron) place(n, ink2);
      }
    }
  }, [model, nouns, byActivation, size, view, noun, neuron, hover, hoverNeuron, project, themeTick]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX - rect.left, e.clientY - rect.top);
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const nearest = (px: number, py: number): Noun | null => {
    let best: Noun | null = null;
    let bestDistance = HIT_RADIUS * HIT_RADIUS;
    for (const n of nouns) {
      const p = project(n);
      const d = (p.x - px) ** 2 + (p.y - py) ** 2;
      if (d < bestDistance) {
        best = n;
        bestDistance = d;
      }
    }
    return best;
  };

  const local = (e: ReactPointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { px: e.clientX - rect.left, py: e.clientY - rect.top };
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (d && d.id === e.pointerId) {
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      d.moved = true;
      d.x = e.clientX;
      d.y = e.clientY;
      setHover(null);
      setView((v) => clampView({ k: v.k, x: v.x + dx, y: v.y + dy }));
      return;
    }
    const { px, py } = local(e);
    const hit = nearest(px, py);
    setHover(hit ? { noun: hit, px, py } : null);
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved) return;
    const { px, py } = local(e);
    onSelect(nearest(px, py)?.noun ?? null);
    if (e.pointerType !== "mouse") setHover(null);
  };

  useLayoutEffect(() => {
    const tip = tipRef.current;
    if (!tip || !hover) return;
    const { offsetWidth: w, offsetHeight: h } = tip;
    const below = hover.py + 16;
    tip.style.left = `${Math.max(4, Math.min(hover.px + 14, size.w - w - 4))}px`;
    tip.style.top = `${below + h <= size.h - 4 ? below : Math.max(4, hover.py - h - 10)}px`;
  }, [hover, size]);

  const center = () => [size.w / 2, size.h / 2] as const;
  const hoverCategory = hover ? model.neuronById.get(hover.noun.neuron) : undefined;

  return (
    <div className="map" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        className="map-canvas"
        style={{ width: size.w, height: size.h, touchAction: view.k > 1 ? "none" : "pan-y", cursor: hover ? "pointer" : view.k > 1 ? "grab" : "default" }}
        role="img"
        aria-label={`Mapa ${nouns.length} rzeczowników w rzucie t-SNE. Rzeczowniki można też wybierać w wyszukiwarce i na liście kategorii.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={() => setHover(null)}
        onPointerCancel={() => { drag.current = null; }}
      />
      <div className="map-controls">
        <button type="button" className="icon-button" aria-label="Przybliż" title="Przybliż" disabled={view.k >= MAX_ZOOM}
                onClick={() => zoomAt(1.6, ...center())}><Plus size={16} strokeWidth={1.5} /></button>
        <button type="button" className="icon-button" aria-label="Oddal" title="Oddal" disabled={view.k <= 1}
                onClick={() => zoomAt(1 / 1.6, ...center())}><Minus size={16} strokeWidth={1.5} /></button>
        <button type="button" className="icon-button" aria-label="Pokaż całą mapę" title="Pokaż całą mapę" disabled={view.k === 1}
                onClick={() => setView({ k: 1, x: 0, y: 0 })}><RotateCcw size={16} strokeWidth={1.5} /></button>
      </div>
      {hover && hoverCategory && (
        <div className="map-tooltip" role="tooltip" ref={tipRef} style={{ left: hover.px + 14, top: hover.py + 16 }}>
          <p className="map-tooltip-title">
            <span lang="es">{hover.noun.noun}</span>
            {hover.noun.gloss && <span className="gloss" lang="pl">{hover.noun.gloss}</span>}
          </p>
          <p lang="es">{hover.noun.collocations.slice(0, 4).map((c) => `${c.verb} ${c.count}×`).join(" · ")}</p>
          <p className="muted">kategoria {hover.noun.neuron}: <span lang="es">{topVerbs(hoverCategory)}</span></p>
        </div>
      )}
    </div>
  );
}
