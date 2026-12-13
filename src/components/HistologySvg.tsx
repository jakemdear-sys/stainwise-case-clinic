import { memo } from "react";
import { buildScene, type Pattern } from "@/lib/histology";

/** Schematic placeholder slide. Render on the client only: scenes hold thousands of shapes. */
export const HistologySvg = memo(function HistologySvg({
  pattern,
  view,
  className,
}: {
  pattern: Pattern;
  view: string;
  className?: string;
}) {
  const scene = buildScene(pattern, view);
  return (
    <svg
      viewBox="0 0 1000 750"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      role="img"
      aria-label="Placeholder histology graphic"
    >
      <rect width="1000" height="750" fill={scene.bg} />
      {scene.prims.map((p, i) => (
        <ellipse
          key={i}
          cx={p.cx}
          cy={p.cy}
          rx={p.rx}
          ry={p.ry}
          fill={p.fill}
          opacity={p.opacity}
          {...(p.stroke ? { stroke: p.stroke, strokeWidth: p.sw } : {})}
          {...(p.rot ? { transform: `rotate(${p.rot.toFixed(0)} ${p.cx.toFixed(1)} ${p.cy.toFixed(1)})` } : {})}
        />
      ))}
      {scene.paths.map((p) => (
        <path key={p.fill} d={p.d} fill={p.fill} />
      ))}
    </svg>
  );
});
