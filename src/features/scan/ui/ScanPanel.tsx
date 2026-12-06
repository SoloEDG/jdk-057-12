import type { Beam, Pointing, Site } from "../../../shared/document";
import { beamPresets } from "../model/beam";
import { scanFields } from "../model/sky";

export function ScanPanel({
  pointing,
  update,
  observe,
  remaining,
  beam,
  setBeam,
  site,
  setSite,
}: {
  pointing: Pointing;
  update: (pointing: Pointing) => void;
  observe: () => void;
  remaining: number;
  beam: Beam;
  setBeam: (beam: Beam) => void;
  site: Site;
  setSite: (site: Site) => void;
}) {
  return (
    <section>
      <h2>天区扫描</h2>
      <div className="field-buttons">
        {scanFields.map((field) => (
          <button key={field.name} onClick={() => update({ ...field.pointing })}>
            {field.name}
          </button>
        ))}
      </div>
      <label>
        主瓣半宽 <output>{beam.mainSigma.toFixed(1)}°</output>
        <select
          aria-label="主旁瓣响应"
          value={beam.mainSigma}
          onChange={(event) => {
            const preset = beamPresets.find((item) => item.beam.mainSigma === +event.target.value)!;
            setBeam({ ...preset.beam });
          }}
        >
          {beamPresets.map((preset) => (
            <option key={preset.name} value={preset.beam.mainSigma}>
              {preset.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        绝对时刻 T+ <output>{site.startIso}</output>
        <input
          aria-label="绝对时刻"
          type="text"
          value={site.startIso}
          onChange={(event) => setSite({ ...site, startIso: event.target.value })}
        />
      </label>
      <label>
        纬度 <output>{site.latitude.toFixed(1)}°</output>
        <input
          aria-label="观测纬度"
          type="range"
          min="-80"
          max="80"
          step=".5"
          value={site.latitude}
          onChange={(event) => setSite({ ...site, latitude: +event.target.value })}
        />
      </label>
      <label>
        赤经 <output>{pointing.ra.toFixed(0)}°</output>
        <input
          aria-label="赤经"
          type="range"
          min="0"
          max="360"
          value={pointing.ra}
          onChange={(event) => update({ ...pointing, ra: +event.target.value })}
        />
      </label>
      <label>
        赤纬 <output>{pointing.dec.toFixed(0)}°</output>
        <input
          aria-label="赤纬"
          type="range"
          min="-90"
          max="90"
          value={pointing.dec}
          onChange={(event) => update({ ...pointing, dec: +event.target.value })}
        />
      </label>
      <button className="primary full" disabled={remaining < 4} onClick={observe}>
        积分观测 4 s
      </button>
    </section>
  );
}
