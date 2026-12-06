import type { Candidate, Observation, Status, Verdict } from "../../../shared/document";
import { useEffect, useRef } from "react";

function statusLabel(status?: Status) {
  if (status === "valid") return "积分权重已证有效";
  if (status === "blocked") return "积分权重已证被遮挡";
  if (status === "undecided") return "积分权重尚未判明";
  return "等待观测";
}

export function AnalysisPanel({
  observation,
  bins,
  candidates,
  claim,
  remaining,
}: {
  observation?: Observation;
  bins: number[];
  candidates: Candidate[];
  claim: (candidate: Candidate, verdict: Verdict) => void;
  remaining: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const context = element.getContext("2d")!;
    context.clearRect(0, 0, 640, 130);
    context.strokeStyle = "#efc76e";
    context.lineWidth = 2;
    context.beginPath();
    bins.forEach((value, index) => {
      const x = (index / Math.max(1, bins.length - 1)) * 640;
      const y = 122 - (Math.min(5, value) / 5) * 112;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.stroke();
  }, [bins]);
  return (
    <section className="event-analysis">
      <h2>
        事件分析{" "}
        <span>
          {observation
            ? `T+${observation.start}–${observation.end} s · ${statusLabel(observation.status)}`
            : "等待观测"}
        </span>
      </h2>
      <canvas ref={canvas} width="640" height="130" aria-label="平均频谱" />
      {observation ? (
        <p className="coverage-note">
          本次积分权重证书：{observation.weightLow.toFixed(3)} ≤ W̄ ≤ {observation.weightHigh.toFixed(3)}
          ，整个观测窗口共用同一山脊倾斜。隐藏真值不参与任何显示或评分；
          增益 {observation.receiver.gain.toFixed(1)}× 只放大未遮挡部分，无法补回被山脊挡住的时间。
        </p>
      ) : null}
      <div className="candidate-list">
        {candidates.length ? (
          candidates.map((candidate) => (
            <div key={candidate.index}>
              <span className="mono">{candidate.frequency.toFixed(4)} MHz</span>
              <span>强度 {candidate.strength.toFixed(2)}</span>
              <button disabled={remaining < 8} onClick={() => claim(candidate, "celestial")}>
                判为天体
              </button>
              <button disabled={remaining < 8} onClick={() => claim(candidate, "terrestrial")}>
                判为地面
              </button>
            </div>
          ))
        ) : (
          <p>没有超过门槛的局部峰。调整指向，连续观测检查变化。</p>
        )}
      </div>
    </section>
  );
}
