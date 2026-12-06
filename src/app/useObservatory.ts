import { useEffect, useMemo, useState } from "react";
import type {
  Beam,
  Candidate,
  Filter,
  LogEntry,
  Observation,
  Pointing,
  Receiver,
  Site,
  Verdict,
} from "../shared/document";
import { budgetSeconds } from "../shared/document";
import { averageSpectrum } from "../features/filtering";
import { judge } from "../features/analysis";
import { appendLog } from "../features/log";
import {
  analyzeInterval,
  campaignSeconds,
  campaignTilt,
  computeLevels,
  defaultBeam,
  defaultSite,
  defaultThreshold,
  coverageThreshold,
  defaultTiltBound,
  defaultWeightError,
  integrationSeconds,
  makeObservation,
  reviewSeconds,
  type IntervalAnalysis,
} from "../features/scan";

const initialSite = defaultSite;

function runCertificate(
  pointing: Pointing,
  site: Site,
  beam: Beam,
  tiltBound: number,
  levelIndex: number,
  threshold: number,
  weightError: number,
  start: number,
  end: number,
  withSegments: boolean,
): IntervalAnalysis {
  return analyzeInterval(pointing, site, beam, tiltBound, {
    levelIndex,
    threshold,
    weightError,
    start,
    end,
    withSegments,
  });
}

export function useObservatory() {
  // Dismissing the accepted exposure is deliberate: the campaign starts on
  // the target whose late wash-out puts gain on full display.
  const [pointing, setPointing] = useState<Pointing>({ ra: 66, dec: -14 });
  const [receiver, setReceiver] = useState<Receiver>({ center: 1420, span: 2, gain: 1 });
  const [filter, setFilter] = useState<Filter>({ smooth: 0, notch: false, threshold: defaultThreshold });
  const [beam, setBeam] = useState<Beam>(defaultBeam);
  const [site, setSite] = useState<Site>(initialSite);
  const [tiltBound, setTiltBound] = useState(defaultTiltBound);
  const [weightError, setWeightError] = useState(defaultWeightError);
  const [levelIndex, setLevelIndex] = useState(4);
  const [elapsed, setElapsed] = useState(0);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [selected, setSelected] = useState<Observation>();
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [claims, setClaims] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [windowRange, setWindowRange] = useState({ start: 0, end: campaignSeconds });
  const [campaignCertificate, setCampaignCertificate] = useState<IntervalAnalysis>(() =>
    runCertificate(
      { ra: 66, dec: -14 },
      initialSite,
      defaultBeam,
      defaultTiltBound,
      4,
      coverageThreshold,
      defaultWeightError,
      0,
      campaignSeconds,
      true,
    ),
  );
  const [windowCertificate, setWindowCertificate] = useState<IntervalAnalysis | undefined>();

  const bins = useMemo(
    () => (selected ? averageSpectrum(selected, filter) : []),
    [selected, filter],
  );
  const candidates = useMemo(() => (selected ? selected.candidates : []), [selected]);

  // Certificates are recomputed off the render path with a short debounce so
  // dragging the pointing control stays responsive even at large budgets.
  useEffect(() => {
    const timer = setTimeout(() => {
      setCampaignCertificate(
        runCertificate(pointing, site, beam, tiltBound, levelIndex, coverageThreshold, weightError, 0, campaignSeconds, true),
      );
      if (windowRange.start !== 0 || windowRange.end !== campaignSeconds) {
        setWindowCertificate(
          runCertificate(
            pointing,
            site,
            beam,
            tiltBound,
            levelIndex,
            coverageThreshold,
            weightError,
            windowRange.start,
            windowRange.end,
            false,
          ),
        );
      } else {
        setWindowCertificate(undefined);
      }
    }, 140);
    return () => clearTimeout(timer);
  }, [pointing, site, beam, tiltBound, levelIndex, weightError, windowRange]);

  const certificate = windowCertificate ?? campaignCertificate;
  const wholeCampaign = windowRange.start === 0 && windowRange.end === campaignSeconds;

  /**
   * Integrate at the selected pointing. The certificate shown for the
   * observation is stamped with the campaign-wide tilt bound and the
   * computation budget in force when the integration was taken; later
   * budget changes re-certify the same stored window instead of widening
   * what was claimed at capture time.
   */
  function observe() {
    if (elapsed + integrationSeconds > budgetSeconds) return;
    const observation = makeObservation(
      pointing,
      receiver,
      beam,
      site,
      tiltBound,
      campaignTilt,
      elapsed,
      levelIndex,
      filter.threshold,
    );
    setElapsed((value) => value + integrationSeconds);
    setObservations((previous) => [...previous, observation]);
    setSelected(observation);
    setWindowRange({ start: observation.start, end: observation.end });
    setEntries((previous) =>
      appendLog(
        previous,
        `积分 ${integrationSeconds} s · RA ${pointing.ra.toFixed(0)}° / DEC ${pointing.dec.toFixed(0)}° · ${receiver.center.toFixed(2)} MHz · ` +
          `权重 ∈ [${observation.weightLow.toFixed(3)}, ${observation.weightHigh.toFixed(3)}] ` +
          `${observation.status === "valid" ? "已证有效" : observation.status === "blocked" ? "已证被遮挡" : "未判明"}`,
        observation.end,
        { observation },
      ),
    );
  }

  function claim(candidate: Candidate, verdict: Verdict) {
    if (!selected || elapsed + reviewSeconds > budgetSeconds) return;
    const key = selected.id + "/" + candidate.index;
    if (claims.includes(key)) return;
    const correct = judge(selected, candidate.frequency, verdict);
    setClaims((previous) => [...previous, key]);
    setElapsed((value) => value + reviewSeconds);
    setScore((value) => value + (correct ? 10 : -5));
    setEntries((previous) =>
      appendLog(
        previous,
        `${candidate.frequency.toFixed(4)} MHz 判为${verdict === "celestial" ? "天体" : "地面"}，` +
          `${correct ? "验证正确 +10" : "判断有误 -5"}，复核占用 ${reviewSeconds} s`,
        elapsed + reviewSeconds,
        { result: correct ? "correct" : "wrong", observation: selected },
      ),
    );
  }

  return {
    pointing,
    setPointing,
    receiver,
    setReceiver,
    filter,
    setFilter,
    beam,
    setBeam,
    site,
    setSite,
    tiltBound,
    setTiltBound,
    weightError,
    setWeightError,
    levelIndex,
    setLevelIndex,
    elapsed,
    observations,
    selected,
    setSelected,
    entries,
    score,
    bins,
    candidates,
    observe,
    claim,
    remaining: budgetSeconds - elapsed,
    certificate,
    campaignCertificate,
    wholeCampaign,
    levelCount: computeLevels.length,
    windowRange,
    setWindowRange,
    filterThreshold: filter.threshold,
  };
}
