export type Pointing = { ra: number; dec: number };
export type Receiver = { center: number; span: number; gain: number };
export type Filter = { smooth: number; notch: boolean; threshold: number };

/** Main lobe and first sidelobe ring of the finite beam. */
export type Beam = {
  mainSigma: number; // deg, Gaussian half-width of the main lobe
  sideRadius: number; // deg, angular radius of the first sidelobe ring
  sideLevelDb: number; // dB, peak power of the sidelobe ring
  sideSigma: number; // deg, angular width of the sidelobe ring
};

/** Local geometry: one fixed site and absolute UTC epoch per campaign. */
export type Site = {
  latitude: number;
  longitude: number;
  startIso: string; // absolute UTC instant of campaign T+0
  timeLapse: number; // sky-rotation multiplier at 45× for gameplay
};

export type Spectrum = {
  time: number;
  bins: number[];
  pointing: Pointing;
  receiver: Receiver;
  coverage: number;
};

export type Status = "valid" | "blocked" | "undecided";

export type Observation = {
  id: string;
  start: number;
  end: number;
  rows: Spectrum[];
  pointing: Pointing;
  receiver: Receiver;
  beam: Beam;
  site: Site;
  tiltBound: number;
  actualWeight: number;
  weightLow: number;
  weightHigh: number;
  status: Status;
  candidates: Candidate[];
};

export type Candidate = { frequency: number; strength: number; index: number };
export type Verdict = "celestial" | "terrestrial";
export type LogEntry = {
  id: string;
  time: number;
  text: string;
  result?: "correct" | "wrong";
  observation?: Observation;
};
export const budgetSeconds = 120;
