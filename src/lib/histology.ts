// Procedural placeholder histology. Draws schematic lymph node sections so the starter
// cases work without uploaded slides. Deterministic per (pattern, view).

export const PATTERNS = ["rfh", "fl", "mcl", "cll", "nmzl"] as const;
export type Pattern = (typeof PATTERNS)[number];

export const PATTERN_LABELS: Record<Pattern, string> = {
  rfh: "Reactive follicles",
  fl: "Back-to-back follicles",
  mcl: "Diffuse, monotonous",
  cll: "Diffuse with pale centers",
  nmzl: "Expanded marginal zones",
};

export function isPattern(v: unknown): v is Pattern {
  return typeof v === "string" && (PATTERNS as readonly string[]).includes(v);
}

type Comp = "gc" | "mantle" | "tumor" | "pc" | "tz";

export interface Prim {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rot: number;
  fill: string;
  stroke: string | null;
  sw: number;
  opacity: number;
}
export interface Scene {
  bg: string;
  prims: Prim[];
  paths: { fill: string; d: string }[];
}

const W = 1000;
const H = 750;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function prim(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string,
  extra: Partial<Prim> = {},
): Prim {
  return { cx, cy, rx, ry, rot: 0, fill, stroke: null, sw: 0, opacity: 1, ...extra };
}

const inNode = (x: number, y: number, m = 0) =>
  ((x - 500) / (470 - m)) ** 2 + ((y - 375) / (345 - m)) ** 2 < 1;

interface Fol {
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** Outer to inner: radius fraction and compartment. */
  layers: { f: number; comp: Comp }[];
}

const ARCH: Record<
  Pattern,
  { n: number; rmin: number; rmax: number; gap: number; layers: Fol["layers"]; base: Comp }
> = {
  rfh: { n: 16, rmin: 36, rmax: 80, gap: 1.1, base: "tz", layers: [{ f: 1, comp: "mantle" }, { f: 0.68, comp: "gc" }] },
  fl: { n: 64, rmin: 36, rmax: 44, gap: 0.98, base: "tz", layers: [{ f: 1, comp: "mantle" }, { f: 0.9, comp: "gc" }] },
  mcl: { n: 3, rmin: 20, rmax: 26, gap: 4, base: "tumor", layers: [{ f: 1, comp: "gc" }] },
  cll: { n: 26, rmin: 18, rmax: 34, gap: 1.6, base: "tumor", layers: [{ f: 1, comp: "pc" }] },
  nmzl: {
    n: 12,
    rmin: 72,
    rmax: 104,
    gap: 0.9,
    base: "tz",
    layers: [{ f: 1, comp: "tumor" }, { f: 0.42, comp: "mantle" }, { f: 0.3, comp: "gc" }],
  },
};

function follicles(pattern: Pattern): Fol[] {
  const a = ARCH[pattern];
  const rand = rng(hash("arch-" + pattern));
  const out: (Fol & { r: number })[] = [];
  for (let tries = 0; tries < a.n * 80 && out.length < a.n; tries++) {
    const r = a.rmin + rand() * (a.rmax - a.rmin);
    const x = 30 + rand() * (W - 60);
    const y = 30 + rand() * (H - 60);
    if (!inNode(x, y, r + 8)) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.y - y) < (o.r + r) * a.gap)) continue;
    const wobble = pattern === "rfh" ? 0.3 : 0.1;
    out.push({
      x,
      y,
      r,
      rx: r * (1 - wobble / 2 + rand() * wobble),
      ry: r * (1 - wobble / 2 + rand() * wobble),
      layers: a.layers,
    });
  }
  return out;
}

function compAt(fols: Fol[], base: Comp, x: number, y: number): Comp {
  for (const f of fols) {
    const d = Math.hypot((x - f.x) / f.rx, (y - f.y) / f.ry);
    if (d < 1) {
      let comp: Comp = base;
      for (const l of f.layers) if (d < l.f) comp = l.comp;
      return comp;
    }
  }
  return base;
}

const HE_CELL: Record<Comp, string> = {
  gc: "#9a82c8",
  mantle: "#35286e",
  tumor: "#48388a",
  pc: "#b3a2d8",
  tz: "#6853a4",
};
const HE_UNDER: Record<Comp, string> = {
  gc: "#ead8ec",
  mantle: "#8b78be",
  tumor: "#a793cf",
  pc: "#decdea",
  tz: "#c7b1dc",
};
const TUMOR_TINT: Partial<Record<Pattern, { cell: string; under: string }>> = {
  cll: { cell: "#3d2f7e", under: "#9d89c8" },
  nmzl: { cell: "#a08dcd", under: "#e0d2ec" },
};

// Fraction of positive cells per compartment: [gc, mantle, tumor, pc, tz].
type Fr = [number, number, number, number, number];
const COMP_INDEX: Record<Comp, number> = { gc: 0, mantle: 1, tumor: 2, pc: 3, tz: 4 };
const STAIN_FRACTIONS: Record<Pattern, Record<string, Fr>> = {
  rfh: {
    CD20: [0.95, 0.95, 0, 0, 0.08], CD3: [0.12, 0.05, 0, 0, 0.85], BCL2: [0.04, 0.9, 0, 0, 0.85],
    BCL6: [0.85, 0.02, 0, 0, 0.03], CD10: [0.85, 0.02, 0, 0, 0.02], CD5: [0.1, 0.04, 0, 0, 0.85],
    CD23: [0.5, 0.4, 0, 0, 0.02], CyclinD1: [0.01, 0.01, 0, 0, 0.01], LEF1: [0.08, 0.02, 0, 0, 0.5],
    SOX11: [0, 0, 0, 0, 0], Ki67: [0.82, 0.03, 0, 0, 0.07], MNDA: [0.02, 0.15, 0, 0, 0.05],
    KL_ISH: [0.03, 0.01, 0, 0, 0.04],
  },
  fl: {
    CD20: [0.95, 0.9, 0, 0, 0.12], CD3: [0.1, 0.05, 0, 0, 0.8], BCL2: [0.95, 0.9, 0, 0, 0.85],
    BCL6: [0.8, 0.02, 0, 0, 0.06], CD10: [0.85, 0.02, 0, 0, 0.08], CD5: [0.08, 0.04, 0, 0, 0.8],
    CD23: [0.45, 0.2, 0, 0, 0.02], CyclinD1: [0.01, 0.01, 0, 0, 0.01], LEF1: [0.05, 0.02, 0, 0, 0.5],
    SOX11: [0, 0, 0, 0, 0], Ki67: [0.14, 0.03, 0, 0, 0.07], MNDA: [0.02, 0.1, 0, 0, 0.05],
    KL_ISH: [0.02, 0.01, 0, 0, 0.03],
  },
  mcl: {
    CD20: [0.95, 0, 0.95, 0, 0], CD3: [0.1, 0, 0.1, 0, 0], BCL2: [0.04, 0, 0.95, 0, 0],
    BCL6: [0.85, 0, 0.01, 0, 0], CD10: [0.85, 0, 0.01, 0, 0], CD5: [0.1, 0, 0.9, 0, 0],
    CD23: [0.5, 0, 0.04, 0, 0], CyclinD1: [0.01, 0, 0.92, 0, 0], LEF1: [0.05, 0, 0.07, 0, 0],
    SOX11: [0, 0, 0.88, 0, 0], Ki67: [0.8, 0, 0.2, 0, 0], MNDA: [0.02, 0, 0.03, 0, 0],
    KL_ISH: [0.03, 0, 0.7, 0, 0],
  },
  cll: {
    CD20: [0, 0, 0.8, 0.9, 0], CD3: [0, 0, 0.08, 0.06, 0], BCL2: [0, 0, 0.95, 0.9, 0],
    BCL6: [0, 0, 0, 0.01, 0], CD10: [0, 0, 0, 0, 0], CD5: [0, 0, 0.9, 0.9, 0],
    CD23: [0, 0, 0.85, 0.97, 0], CyclinD1: [0, 0, 0, 0.06, 0], LEF1: [0, 0, 0.88, 0.97, 0],
    SOX11: [0, 0, 0, 0, 0], Ki67: [0, 0, 0.04, 0.36, 0], MNDA: [0, 0, 0.5, 0.4, 0],
    KL_ISH: [0, 0, 0.55, 0.6, 0],
  },
  nmzl: {
    CD20: [0.95, 0.95, 0.95, 0, 0.12], CD3: [0.1, 0.05, 0.1, 0, 0.85], BCL2: [0.04, 0.9, 0.9, 0, 0.85],
    BCL6: [0.8, 0.02, 0.01, 0, 0.02], CD10: [0.8, 0.02, 0.01, 0, 0.01], CD5: [0.08, 0.04, 0.05, 0, 0.85],
    CD23: [0.5, 0.3, 0.05, 0, 0.02], CyclinD1: [0.01, 0.01, 0.01, 0, 0.01], LEF1: [0.05, 0.02, 0.03, 0, 0.5],
    SOX11: [0, 0, 0, 0, 0], Ki67: [0.7, 0.04, 0.12, 0, 0.06], MNDA: [0.02, 0.2, 0.78, 0, 0.05],
    KL_ISH: [0.05, 0.02, 0.66, 0, 0.05],
  },
};

const BROWN = ["#6b3f1a", "#7d4c22", "#8a5a2b"];

function circlePath(x: number, y: number, r: number) {
  const f = (n: number) => n.toFixed(1);
  return `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`;
}

function lowPower(pattern: Pattern, stain: string | null): Scene {
  const a = ARCH[pattern];
  const fols = follicles(pattern);
  const rand = rng(hash(`low-${pattern}-${stain ?? "he"}`));
  const fr = stain ? (STAIN_FRACTIONS[pattern][stain] ?? null) : null;
  const tint = TUMOR_TINT[pattern];
  const under = (c: Comp) => (c === "tumor" && tint ? tint.under : HE_UNDER[c]);
  const cell = (c: Comp) => (c === "tumor" && tint ? tint.cell : HE_CELL[c]);
  const frac = (c: Comp) => (fr ? (fr[COMP_INDEX[c]] ?? 0) : 0);
  const ihc = stain !== null;

  const prims: Prim[] = [];
  // Perinodal fat
  for (let i = 0; i < 70; i++) {
    const x = rand() * W;
    const y = rand() * H;
    if (inNode(x, y, -22)) continue;
    const r = 16 + rand() * 14;
    prims.push(prim(x, y, r, r, ihc ? "#f7f9fc" : "#fffdfb", { stroke: ihc ? "#d5deea" : "#ecd6d2", sw: 1.5 }));
  }
  const region = (x: number, y: number, rx: number, ry: number, c: Comp, extra: Partial<Prim> = {}) => {
    if (!ihc) {
      prims.push(prim(x, y, rx, ry, under(c), extra));
      return;
    }
    prims.push(prim(x, y, rx, ry, "#e2e9f4", extra));
    const f = frac(c);
    if (f > 0.02) prims.push(prim(x, y, rx, ry, "#8a5a2b", { opacity: f * 0.5 }));
  };
  region(500, 375, 470, 345, a.base, { stroke: ihc ? "#b9c6da" : "#e39ab6", sw: 6 });
  for (const f of fols) for (const l of f.layers) region(f.x, f.y, f.rx * l.f, f.ry * l.f, l.comp);

  const groups = new Map<string, string[]>();
  const add = (fill: string, d: string) => {
    const g = groups.get(fill);
    if (g) g.push(d);
    else groups.set(fill, [d]);
  };
  const s = 10;
  for (let gy = 0; gy < H / s; gy++) {
    for (let gx = 0; gx < W / s; gx++) {
      const x = gx * s + rand() * s;
      const y = gy * s + rand() * s;
      const roll = rand();
      const pick = rand();
      const size = rand();
      if (!inNode(x, y, 6)) continue;
      const c = compAt(fols, a.base, x, y);
      if (ihc) {
        if (roll < frac(c)) add(BROWN[Math.floor(pick * 3)] ?? "#7d4c22", circlePath(x, y, 2.7 + size * 0.9));
        else add("#9fb5d8", circlePath(x, y, 2.2 + size * 0.6));
        continue;
      }
      if (c === "gc" || c === "pc") {
        if (roll < 0.28) continue;
        if (pattern === "rfh" && c === "gc" && roll > 0.965) {
          add("#fff6fa", circlePath(x, y, 4.2));
          continue;
        }
      }
      add(cell(c), circlePath(x, y, 2.4 + size * 0.8));
    }
  }
  return {
    bg: ihc ? "#f1f4f9" : "#fbf3f1",
    prims,
    paths: [...groups].map(([fill, ds]) => ({ fill, d: ds.join("") })),
  };
}

function highPower(pattern: Pattern): Scene {
  const rand = rng(hash("high-" + pattern));
  const prims: Prim[] = [];
  const blockers: { x: number; y: number; r: number }[] = [];
  const rot = () => rand() * 180;
  const spot = (r: number) => {
    const b = { x: 60 + rand() * (W - 120), y: 60 + rand() * (H - 120), r };
    blockers.push(b);
    return b;
  };

  if (pattern === "rfh") {
    for (let i = 0; i < 9; i++) {
      const b = spot(30);
      prims.push(prim(b.x, b.y, 27, 27, "#fdf0f5"));
      prims.push(prim(b.x + 9, b.y - 8, 8, 6, "#b9a6d6", { rot: rot() }));
      for (let k = 0; k < 4; k++)
        prims.push(prim(b.x - 12 + rand() * 20, b.y - 6 + rand() * 18, 2 + rand() * 1.6, 2 + rand() * 1.6, "#2a1d55"));
    }
  }
  if (pattern === "mcl") {
    for (let i = 0; i < 7; i++) {
      const b = spot(19);
      prims.push(prim(b.x, b.y, 17, 15, "#f4a9c4", { rot: rot() }));
      prims.push(prim(b.x + 3, b.y - 2, 7, 5, "#8e79bf", { rot: rot() }));
    }
    for (let i = 0; i < 3; i++) {
      const b = spot(26);
      prims.push(prim(b.x, b.y, 24, 22, "#f7b3c8"));
      prims.push(prim(b.x, b.y, 9, 8, "#fdf3f6"));
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + rand();
        prims.push(prim(b.x + Math.cos(ang) * 12, b.y + Math.sin(ang) * 11, 4.5, 2, "#6d5aa8", { rot: (ang * 180) / Math.PI + 90 }));
      }
    }
  }

  const spacing = { rfh: 25, fl: 21, mcl: 20, cll: 18, nmzl: 27 }[pattern];
  const centrocyte = (x: number, y: number) =>
    prims.push(prim(x, y, 7.5 + rand() * 2.5, 4.2 + rand() * 1.4, "#4d3c90", { rot: rot() }));
  const centroblast = (x: number, y: number) => {
    const r = 10.5 + rand() * 2.5;
    prims.push(prim(x, y, r, r * 0.92, "#c3b4e2", { stroke: "#4d3c90", sw: 1.6, rot: rot() }));
    const n = 2 + Math.floor(rand() * 2);
    for (let k = 0; k < n; k++) {
      const ang = rand() * Math.PI * 2;
      prims.push(prim(x + Math.cos(ang) * r * 0.62, y + Math.sin(ang) * r * 0.58, 1.7, 1.7, "#5a2a6e"));
    }
  };
  const small = (x: number, y: number, fill = "#33276b") => {
    const r = 5.6 + rand() * 0.9;
    prims.push(prim(x, y, r, r, fill));
  };

  for (let gy = 0; gy < H / spacing + 1; gy++) {
    for (let gx = 0; gx < W / spacing + 1; gx++) {
      const x = gx * spacing + (rand() - 0.5) * spacing * 0.7;
      const y = gy * spacing + (rand() - 0.5) * spacing * 0.7;
      const roll = rand();
      if (blockers.some((b) => Math.hypot(b.x - x, b.y - y) < b.r + 6)) continue;
      switch (pattern) {
        case "rfh":
          if (roll < 0.42) centrocyte(x, y);
          else if (roll < 0.8) centroblast(x, y);
          else if (roll < 0.96) small(x, y);
          else prims.push(prim(x, y, 9, 2.6, "#1f1646", { rot: rot() }));
          break;
        case "fl":
          if (roll < 0.91) centrocyte(x, y);
          else if (roll < 0.95) centroblast(x, y);
          else small(x, y);
          break;
        case "mcl":
          prims.push(prim(x, y, 7.6 + rand() * 1.6, 6 + rand() * 1.4, roll < 0.5 ? "#55449b" : "#5d4ca3", { rot: rot() }));
          break;
        case "cll": {
          const inPc = Math.hypot(x - 660, y - 350) < 175;
          if (inPc && roll < 0.55) {
            const r = 8 + rand() * 1.6;
            prims.push(prim(x, y, r, r, "#9382cb", { stroke: "#5b4a9f", sw: 1 }));
            prims.push(prim(x, y, 1.9, 1.9, "#4a1f63"));
          } else {
            small(x, y, "#372a72");
            prims.push(prim(x - 2, y - 1.5, 1.1, 1.1, "#6f5eb0"));
            prims.push(prim(x + 2, y + 1.8, 1.1, 1.1, "#6f5eb0"));
          }
          break;
        }
        case "nmzl":
          if (roll < 0.07) {
            prims.push(prim(x, y, 11, 8, "#d9a8d0", { rot: 30 }));
            prims.push(prim(x - 4, y - 2, 5, 5, "#2f2363"));
          } else if (roll < 0.12) {
            prims.push(prim(x, y, 11, 10.5, "#b5a5dc", { stroke: "#4d3c90", sw: 1.5 }));
            prims.push(prim(x + 1, y, 2, 2, "#5a2a6e"));
          } else {
            prims.push(prim(x, y, 12.5, 12.5, "#fdeef4", { opacity: 0.95 }));
            prims.push(prim(x, y, 6.6 + rand() * 1.2, 5.6 + rand() * 1.2, "#6252a6", { rot: rot() }));
          }
          break;
      }
    }
  }
  const bg = { rfh: "#f0d3e4", fl: "#ecd0e3", mcl: "#eccbe0", cll: "#e6c9e2", nmzl: "#f1cfe0" }[pattern];
  return { bg, prims, paths: [] };
}

const cache = new Map<string, Scene>();

/** view: "he4", "he40" or a stain key. */
export function buildScene(pattern: Pattern, view: string): Scene {
  const id = `${pattern}:${view}`;
  let scene = cache.get(id);
  if (!scene) {
    scene = view === "he40" ? highPower(pattern) : lowPower(pattern, view === "he4" ? null : view);
    cache.set(id, scene);
  }
  return scene;
}
