import type { Pointing } from "../../../shared/document";

export type SkyTarget = {
  id: string;
  name: string;
  pointing: Pointing;
  frequency: number;
  drift: number;
  period: number;
  strength: number;
  note: string;
};

export const skyTargets: SkyTarget[] = [
  {
    id: "west-band",
    name: "西带脉冲源",
    pointing: { ra: 105, dec: -5 },
    frequency: 1420.34,
    drift: 0.00035,
    period: 8,
    strength: 1.0,
    note: "主瓣先满曝后被山脊切掉，实际积分权重偏低",
  },
  {
    id: "mid-sky",
    name: "中天弱连续源",
    pointing: { ra: 66, dec: -14 },
    frequency: 1420.48,
    drift: 0.0001,
    period: 0,
    strength: 0.8,
    note: "穿过东侧山肩，末段完全沉入遮挡",
  },
  {
    id: "north-arc",
    name: "北弧参考星",
    pointing: { ra: 72, dec: 52 },
    frequency: 1420.52,
    drift: 0.0002,
    period: 6,
    strength: 1.0,
    note: "全程高仰角，权重下界接近 1",
  },
];

export const terrestrialCarrier = {
  frequency: 1420.62,
  note: "地面载波与指向无关，多个天区都会出现",
};
