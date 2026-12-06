import { useEffect, useRef } from "react";
import type { Beam, Pointing, Site } from "../../../shared/document";
import { drawSky, pointingFromCanvas, skyHeight, skyWidth } from "../lib/drawSky";

export function SkyCanvas({
  pointing,
  update,
  site,
  beam,
  tiltBound,
  second,
}: {
  pointing: Pointing;
  update: (value: Pointing) => void;
  site: Site;
  beam: Beam;
  tiltBound: number;
  second: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    canvas.width = skyWidth;
    canvas.height = skyHeight;
    drawSky(canvas.getContext("2d")!, { pointing, site, beam, tiltBound, second });
  }, [pointing, site, beam, tiltBound, second]);
  return (
    <canvas
      ref={ref}
      aria-label="天区扫描图"
      onClick={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        update(pointingFromCanvas(event.clientX, event.clientY, box, { site, second }));
      }}
    />
  );
}
