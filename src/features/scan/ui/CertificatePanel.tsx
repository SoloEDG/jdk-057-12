import type { IntervalAnalysis } from "../model/coverage";

function statusLabel(status: string) {
  if (status === "valid") return "已证有效";
  if (status === "blocked") return "已证被遮挡";
  return "尚未判明";
}

export function CertificatePanel({
  analysis,
  campaignLow,
  campaignHigh,
  levelIndex,
  levelCount,
  weightError,
  tiltBound,
  title,
  hint,
  onRefine,
  onReset,
  canRefine,
  windowStart,
  windowEnd,
}: {
  analysis?: IntervalAnalysis;
  campaignLow: number;
  campaignHigh: number;
  levelIndex: number;
  levelCount: number;
  weightError: number;
  tiltBound: number;
  title: string;
  hint: string;
  onRefine: () => void;
  onReset: () => void;
  canRefine: boolean;
  windowStart: number;
  windowEnd: number;
}) {
  const analysisStart = windowStart;
  const analysisEnd = windowEnd;
  const windowLabel = windowEnd - windowStart >= 120 ? "整段" : "所选窗口";
  if (!analysis) {
    return (
      <section className="certificate">
        <h2>{title}</h2>
        <p>先在星图上指向一个天区，再点击「积分观测」以取得该时段的积分权重证书。</p>
      </section>
    );
  }
  const width = Math.min(1, Math.max(0, analysis.high - analysis.low));
  return (
    <section className="certificate">
      <h2>
        {title} <span>预算 L{levelIndex + 1}/{levelCount}</span>
      </h2>
      <dl>
        <div>
          <dt>可证积分权重下界</dt>
          <dd data-testid="weight-low">{analysis.low.toFixed(4)}</dd>
        </div>
        <div>
          <dt>可证积分权重上界</dt>
          <dd data-testid="weight-high">{analysis.high.toFixed(4)}</dd>
        </div>
        <div>
          <dt>整段可证下界</dt>
          <dd>{campaignLow.toFixed(4)}</dd>
        </div>
        <div>
          <dt>整段可证上界</dt>
          <dd>{campaignHigh.toFixed(4)}</dd>
        </div>
        <div>
          <dt>判据门槛</dt>
          <dd>{analysis.threshold.toFixed(3)}</dd>
        </div>
        <div>
          <dt>共享倾斜范围</dt>
          <dd>τ ∈ [−{tiltBound.toFixed(2)}, +{tiltBound.toFixed(2)}]，整段一致</dd>
        </div>
        <div>
          <dt>积分权重误差</dt>
          <dd>{weightError.toFixed(3)}</dd>
        </div>
        <div>
          <dt>结论</dt>
          <dd className={`verdict-${analysis.status}`} data-testid="verdict">
            {statusLabel(analysis.status)}
          </dd>
        </div>
        <div>
          <dt>已用计算预算</dt>
          <dd data-testid="budget">{analysis.cumulativeBudget.toLocaleString()} 步</dd>
        </div>
        <div>
          <dt>区间宽度</dt>
          <dd data-testid="width">{(analysis.high - analysis.low).toFixed(4)}</dd>
        </div>
        <div>
          <dt>当前窗口</dt>
          <dd data-testid="window">
            T+{analysisStart}–{analysisEnd} s · {windowLabel}
          </dd>
        </div>
      </dl>
      <div className="bar" aria-label="权重区间">
        <span className="bar-full" />
        <span
          className="bar-band"
          style={{ left: `${analysis.low * 100}%`, width: `${Math.max(1, width * 100)}%` }}
        />
        <span className="bar-threshold" style={{ left: `${analysis.threshold * 100}%` }} />
      </div>
      <p className="hint">{hint}</p>
      <div className="certificate-actions">
        <button onClick={onReset}>重置预算</button>
        <button disabled={!canRefine} onClick={onRefine}>
          扩大计算预算 · 收窄边界
        </button>
      </div>
      {analysis.status === "undecided" ? (
        <p className="warning">
          精度不足，结论保留为「尚未判明」；扩大预算只会收窄边界，不能把未被观察的部分补回来。
        </p>
      ) : null}
    </section>
  );
}
