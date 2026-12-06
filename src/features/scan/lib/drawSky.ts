import type { Beam, Pointing, Site } from "../../../shared/document";
import { altAz, parseUtc, siderealAt } from "../model/geom";
import { ridgeHullHeight } from "../model/ridge";
import { skyTargets } from "../model/targets";
import { campaignSeconds } from "../model/constants";

const DEG = Math.PI / 180;
export const skyWidth = 960;
export const skyHeight = 390;

type SceneInput = {
  pointing: Pointing;
  site: Site;
  beam: Beam;
  tiltBound: number;
  second: number;
};

function xOf(azimuth: number) {
  return (azimuth / 360) * skyWidth;
}
function yOf(altitude: number) {
  return ((90 - altitude) / 90) * skyHeight;
}

export function drawSky(context: CanvasRenderingContext2D, scene: SceneInput) {
  context.fillStyle = "#0b1628";
  context.fillRect(0, 0, skyWidth, skyHeight);
  // alt-az grid
  context.strokeStyle = "#22344e";
  context.lineWidth = 1;
  for (let az = 0; az <= 360; az += 30) {
    context.beginPath();
    context.moveTo(xOf(az), 0);
    context.lineTo(xOf(az), skyHeight);
    context.stroke();
  }
  for (let alt = 0; alt <= 90; alt += 15) {
    context.beginPath();
    context.moveTo(0, yOf(alt));
    context.lineTo(skyWidth, yOf(alt));
    context.stroke();
  }
  context.fillStyle = "#5c6f88";
  context.font = "10px monospace";
  for (let az = 0; az <= 360; az += 90) {
    context.fillText(`${az}°`, Math.min(skyWidth - 26, xOf(az) + 3), skyHeight - 8);
  }
  context.fillText("AZ", 6, skyHeight - 8);
  context.fillText("ALT 90°", 6, 16);

  // stars (fixed decorative field)
  for (let star = 0; star < 180; star++) {
    const x = (star * 119.3 + 17) % skyWidth;
    const y = (star * 71.17 + 37) % skyHeight;
    context.fillStyle = star % 7 ? "#5f7793" : "#b8c6d4";
    context.beginPath();
    context.arc(x, y, star % 7 ? 0.7 : 1.5, 0, Math.PI * 2);
    context.fill();
  }

  // ridge uncertainty band: a single rigid tilt, unknown within ±bound
  const bandPoints = 361;
  const upper: number[] = [];
  const lower: number[] = [];
  const center: number[] = [];
  for (let index = 0; index <= bandPoints; index++) {
    const az = (index / bandPoints) * 360;
    const hull = ridgeHullHeight(az);
    const swing = Math.abs(scene.tiltBound * Math.sin(az * DEG));
    upper.push(yOf(hull + swing));
    lower.push(yOf(hull - swing));
    center.push(yOf(hull));
  }
  context.beginPath();
  upper.forEach((y, index) => (index ? context.lineTo(xOf((index / bandPoints) * 360), y) : context.moveTo(0, y)));
  for (let index = lower.length - 1; index >= 0; index--) {
    context.lineTo(xOf((index / bandPoints) * 360), lower[index]);
  }
  context.closePath();
  context.fillStyle = "rgba(152, 96, 64, 0.28)";
  context.fill();
  context.strokeStyle = "#a5714d";
  context.lineWidth = 1;
  context.beginPath();
  center.forEach((y, index) =>
    index ? context.lineTo(xOf((index / bandPoints) * 360), y) : context.moveTo(0, y),
  );
  context.stroke();
  context.fillStyle = "#c99a72";
  context.font = "10px monospace";
  context.fillText(`山脊 τ∈[-${scene.tiltBound.toFixed(1)}, ${scene.tiltBound.toFixed(1)}] (°)`, 8, 30);

  // Target tracks across the campaign. Visibility is judged against the
  // whole tilt band: green = clears the highest ridge in the band, red =
  // below the lowest, amber = depends on the unknown tilt.
  const band = (az: number) =>
    Math.abs(scene.tiltBound * Math.sin(az * DEG));
  const kind = (alt: number, az: number) => {
    const hull = ridgeHullHeight(az);
    if (alt >= hull + band(az)) return "clear";
    if (alt <= hull - band(az)) return "blocked";
    return "depends";
  };
  for (const target of skyTargets) {
    const start = parseUtc(scene.site.startIso);
    const points: { az: number; alt: number; kind: string }[] = [];
    for (let second = 0; second <= campaignSeconds; second += 3) {
      const sky = altAz(
        target.pointing,
        scene.site.latitude,
        siderealAt(start, scene.site.longitude, second, scene.site.timeLapse),
      );
      points.push({ az: sky.az, alt: sky.alt, kind: kind(sky.alt, sky.az) });
    }
    points.forEach((point, index) => {
      context.strokeStyle =
        point.kind === "clear" ? "#7fd1a0" : point.kind === "blocked" ? "#c26b5a" : "#d1a35c";
      context.lineWidth = index === points.length - 1 ? 2.4 : 1.2;
      if (index > 0) {
        context.beginPath();
        context.moveTo(xOf(points[index - 1].az), yOf(points[index - 1].alt));
        context.lineTo(xOf(point.az), yOf(point.alt));
        context.stroke();
      }
    });
    const now = altAz(
      target.pointing,
      scene.site.latitude,
      siderealAt(start, scene.site.longitude, scene.second, scene.site.timeLapse),
    );
    const nowKind = kind(now.alt, now.az);
    context.fillStyle =
      nowKind === "clear" ? "#8fe3b4" : nowKind === "blocked" ? "#e08a76" : "#e6bb7a";
    context.beginPath();
    context.arc(xOf(now.az), yOf(now.alt), 3.2, 0, Math.PI * 2);
    context.fill();
    context.font = "10px monospace";
    context.fillText(
      target.name,
      Math.min(skyWidth - 60, xOf(now.az) + 7),
      Math.max(12, yOf(now.alt) - 6),
    );
  }

  // instrument pointing at the scene instant
  const lst = siderealAt(
    parseUtc(scene.site.startIso),
    scene.site.longitude,
    scene.second,
    scene.site.timeLapse,
  );
  const sky = altAz(scene.pointing, scene.site.latitude, lst);
  const x = xOf(sky.az);
  const y = yOf(sky.alt);
  const sx = (scene.beam.mainSigma / 360) * skyWidth;
  const sy = (scene.beam.mainSigma / 90) * skyHeight;
  // pointing cross plus the two 1σ axes of the main lobe. A closed ellipse
  // on the 360°/90° map would read as a ~50° beam, so only the axes are drawn.
  context.strokeStyle = "#e4c17366";
  context.setLineDash([4, 4]);
  context.lineWidth = 1.2;
  context.beginPath();
  context.moveTo(x - sx, y);
  context.lineTo(x + sx, y);
  context.moveTo(x, y - sy);
  context.lineTo(x, y + sy);
  context.stroke();
  context.setLineDash([]);
  context.strokeStyle = "#e4c173";
  context.lineWidth = 1.8;
  context.beginPath();
  context.moveTo(x - 8, y);
  context.lineTo(x + 8, y);
  context.moveTo(x, y - 8);
  context.lineTo(x, y + 8);
  context.stroke();
  context.fillStyle = "#e4c173";
  context.font = "11px monospace";
  context.fillText(
    `RA ${scene.pointing.ra.toFixed(0)}° / DEC ${scene.pointing.dec.toFixed(0)}°`,
    Math.min(760, x + 10),
    Math.max(20, y - 10),
  );
  context.fillStyle = "#9baac0";
  context.fillText(
    `ALT ${sky.alt.toFixed(1)}° / AZ ${sky.az.toFixed(1)}° · T+${scene.second.toFixed(0)} s`,
    8,
    skyHeight - 22,
  );
}

/** Map a canvas click (viewport coordinates) to the fixed RA/DEC pointing. */
export function pointingFromCanvas(
  clientX: number,
  clientY: number,
  box: { left: number; top: number; width: number; height: number },
  scene: { site: Site; second: number },
): Pointing {
  const az = ((clientX - box.left) / box.width) * 360;
  const altitude = Math.max(0, Math.min(90, 90 - ((clientY - box.top) / box.height) * 90));
  const lst = siderealAt(
    parseUtc(scene.site.startIso),
    scene.site.longitude,
    scene.second,
    scene.site.timeLapse,
  );
  const sinDec =
    Math.sin(altitude * DEG) * Math.sin(scene.site.latitude * DEG) +
    Math.cos(altitude * DEG) * Math.cos(scene.site.latitude * DEG) * Math.cos(az * DEG);
  const dec = Math.asin(Math.max(-1, Math.min(1, sinDec)));
  const cosDec = Math.cos(dec);
  let hourAngle = 0;
  if (Math.abs(cosDec) > 1e-6) {
    hourAngle = Math.atan2(
      -Math.sin(az * DEG) * Math.cos(altitude * DEG),
      (Math.sin(altitude * DEG) - Math.sin(scene.site.latitude * DEG) * sinDec) / cosDec,
    );
  }
  return {
    ra: ((lst - hourAngle / DEG) % 360 + 360) % 360,
    dec: Math.max(-89.9, Math.min(89.9, dec / DEG)),
  };
}
