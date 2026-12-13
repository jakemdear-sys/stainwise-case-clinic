import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HistologySvg } from "@/components/HistologySvg";
import type { Pattern } from "@/lib/histology";
import { cn } from "@/lib/utils";

export interface ViewerTab {
  key: string;
  label: string;
  kind: "he" | "ihc";
  baseMag: number;
  src: string | null;
  pattern: Pattern | null;
  view: string;
}

interface Transform {
  z: number;
  x: number;
  y: number;
}
const MIN_ZOOM = 1;
const MAX_ZOOM = 12;
const HOME: Transform = { z: 1, x: 0, y: 0 };

export function MicroscopeViewer({
  tabs,
  active,
  onActiveChange,
  credit,
}: {
  tabs: ViewerTab[];
  active: string;
  onActiveChange: (key: string) => void;
  credit: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [t, setT] = useState<Transform>(HOME);
  const tRef = useRef(t);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const [dragging, setDragging] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const apply = useCallback((next: Transform) => {
    const el = stage.current;
    const w = el?.clientWidth ?? 0;
    const h = el?.clientHeight ?? 0;
    const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next.z));
    const clamped = {
      z,
      x: Math.min(0, Math.max(w * (1 - z), next.x)),
      y: Math.min(0, Math.max(h * (1 - z), next.y)),
    };
    tRef.current = clamped;
    setT(clamped);
  }, []);

  const zoomAt = useCallback(
    (px: number, py: number, nextZ: number) => {
      const cur = tRef.current;
      const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZ));
      const k = z / cur.z;
      apply({ z, x: px - (px - cur.x) * k, y: py - (py - cur.y) * k });
    },
    [apply],
  );

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
      const rect = el.getBoundingClientRect();
      zoomAt(e.clientX - rect.left, e.clientY - rect.top, tRef.current.z * Math.exp(-dy * 0.0018));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const zoomCenter = (factor: number) => {
    const el = stage.current;
    if (!el) return;
    zoomAt(el.clientWidth / 2, el.clientHeight / 2, tRef.current.z * factor);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setDragging(true);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const all = [...pointers.current.entries()];
    const other = all.find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      const rect = e.currentTarget.getBoundingClientRect();
      if (before > 0)
        zoomAt(
          (e.clientX + other.x) / 2 - rect.left,
          (e.clientY + other.y) / 2 - rect.top,
          tRef.current.z * (after / before),
        );
    } else {
      const cur = tRef.current;
      apply({ z: cur.z, x: cur.x + e.clientX - prev.x, y: cur.y + e.clientY - prev.y });
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) setDragging(false);
  };

  const tab = tabs.find((x) => x.key === active) ?? tabs[0];

  return (
    <div className="flex flex-col gap-2">
      <div role="tablist" aria-label="Slide views" className="flex flex-wrap gap-1.5">
        {tabs.map((x) => (
          <button
            key={x.key}
            role="tab"
            aria-selected={x.key === tab?.key}
            onClick={() => onActiveChange(x.key)}
            className={cn(
              "rounded-md border px-2.5 py-1 font-mono text-xs transition-colors",
              x.key === tab?.key
                ? x.kind === "ihc"
                  ? "border-success bg-success/15 text-success"
                  : "border-primary bg-primary/15 text-primary"
                : "border-border text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {x.label}
          </button>
        ))}
      </div>

      <div
        ref={stage}
        data-testid="scope-stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        className={cn(
          "relative aspect-[4/3] w-full touch-none overflow-hidden rounded-lg border border-border bg-scope select-none",
          dragging ? "cursor-grabbing" : "cursor-grab",
        )}
      >
        <div
          data-testid="scope-slide"
          className="absolute inset-0 origin-top-left will-change-transform"
          style={{ transform: `translate(${t.x}px, ${t.y}px) scale(${t.z})` }}
        >
          {tab?.src ? (
            <img
              src={tab.src}
              alt={`${tab.label} slide`}
              draggable={false}
              decoding="async"
              className="pointer-events-none h-full w-full object-contain"
            />
          ) : tab?.pattern && mounted ? (
            <HistologySvg pattern={tab.pattern} view={tab.view} className="pointer-events-none h-full w-full" />
          ) : null}
        </div>
        {tab && !tab.src && !tab.pattern && (
          <p className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
            No image uploaded for this view.
          </p>
        )}

        <div className="pointer-events-none absolute left-3 top-3 rounded bg-background/80 px-2 py-1 font-mono text-xs text-primary">
          {tab ? `${tab.baseMag}x objective · zoom ${t.z.toFixed(1)}×` : ""}
        </div>
        <div
          className="absolute right-3 top-3 flex gap-1"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <Button size="icon" variant="secondary" aria-label="Zoom in" onClick={() => zoomCenter(1.5)}>
            <ZoomIn />
          </Button>
          <Button size="icon" variant="secondary" aria-label="Zoom out" onClick={() => zoomCenter(1 / 1.5)}>
            <ZoomOut />
          </Button>
          <Button size="sm" variant="secondary" className="h-9" onClick={() => apply(HOME)}>
            <Maximize /> Reset zoom
          </Button>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        <span className="font-medium text-foreground/80">Image credit / license:</span>{" "}
        {credit || "Not provided."}
      </p>
    </div>
  );
}
