import { computeLevels, cumulativeBudget } from "../model/coverage";

const errorOptions = [0.005, 0.01, 0.02, 0.05];

export function SetupPanel({
  weightError,
  setWeightError,
  tiltBound,
  levelIndex,
}: {
  weightError: number;
  setWeightError: (value: number) => void;
  tiltBound: number;
  levelIndex: number;
}) {
  return (
    <section className="setup-panel">
      <h2>
        积分设定 <span>同一倾斜 · 整段成立</span>
      </h2>
      <label>
        积分权重误差
        <select
          aria-label="积分权重误差"
          value={weightError}
          onChange={(event) => setWeightError(+event.target.value)}
        >
          {errorOptions.map((option) => (
            <option key={option} value={option}>
              ±{option.toFixed(3)}
            </option>
          ))}
        </select>
      </label>
      <dl className="compact">
        <div>
          <dt>山脊倾斜上界</dt>
          <dd>±{tiltBound.toFixed(2)}°</dd>
        </div>
        <div>
          <dt>前台计算预算</dt>
          <dd>
            L{levelIndex + 1}/{computeLevels.length} · {cumulativeBudget(levelIndex).toLocaleString()} 步
          </dd>
        </div>
      </dl>
      <p>
        误差与预算都只影响「可证边界」的宽度：加大预算会使上下界逼近真实积分，却不会改变未被观测到的时段。
      </p>
    </section>
  );
}
