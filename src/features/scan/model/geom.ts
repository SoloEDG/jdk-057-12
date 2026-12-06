import type { Pointing } from "../../../shared/document";
const DEG = Math.PI / 180;
export const siderealRate = 360.98564736629 / 86400; // deg per real second
export function parseUtc(iso: string) {
  const value = iso.trim();
  const date = new Date(/^\d{4}-\d{2}-\d{2}T/.test(value) ? value : "2026-12-06T18:00:00Z");
  return Number.isNaN(date.getTime()) ? new Date("2026-12-06T18:00:00Z") : date;
}
export function siderealFromDate(date: Date, longitude: number) {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const gmst = (280.46061837 + 360.98564736629 * (jd - 2451545.0)) % 360;
  return (gmst + longitude + 360) % 360;
}
export function siderealAt(start: Date, longitude: number, second: number, timeLapse = 1) {
  return (siderealFromDate(start, longitude) + siderealRate * timeLapse * second) % 360;
}
export function altAz(pointing: Pointing, latitude: number, lst: number) {
  const H = (lst - pointing.ra) * DEG;
  const sinAlt =
    Math.sin(latitude * DEG) * Math.sin(pointing.dec * DEG) +
    Math.cos(latitude * DEG) * Math.cos(pointing.dec * DEG) * Math.cos(H);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt))) / DEG;
  const azRaw =
    Math.atan2(
      -Math.sin(H) * Math.cos(pointing.dec * DEG),
      Math.sin(pointing.dec * DEG) * Math.cos(latitude * DEG) -
        Math.sin(latitude * DEG) * Math.cos(H) * Math.cos(pointing.dec * DEG),
    ) / DEG;
  const az = ((azRaw % 360) + 360) % 360;
  return { alt, az };
}
export function horizonPointing(azimuth: number, altitude: number, latitude: number, lst: number): Pointing {
  const sinDec =
    Math.sin(altitude * DEG) * Math.sin(latitude * DEG) +
    Math.cos(altitude * DEG) * Math.cos(latitude * DEG) * Math.cos(azimuth * DEG);
  const dec = Math.asin(Math.max(-1, Math.min(1, sinDec)));
  const cosDec = Math.cos(dec);
  let hourAngle = 0;
  if (Math.abs(cosDec) > 1e-6) {
    hourAngle = Math.atan2(
      -Math.sin(azimuth * DEG) * Math.cos(altitude * DEG),
      (Math.sin(altitude * DEG) - Math.sin(latitude * DEG) * sinDec) / cosDec,
    );
  }
  return { ra: (((lst - hourAngle / DEG) % 360) + 360) % 360, dec: dec / DEG };
}
export function wrapDifference(a: number, b: number) {
  return ((a - b + 540) % 360) - 180;
}
export function angularDistance(first: Pointing, last: Pointing) {
  const radians = Math.PI / 180;
  const cosine =
    Math.sin(first.dec * radians) * Math.sin(last.dec * radians) +
    Math.cos(first.dec * radians) *
      Math.cos(last.dec * radians) *
      Math.cos((first.ra - last.ra) * radians);
  return Math.acos(Math.max(-1, Math.min(1, cosine))) / radians;
}
