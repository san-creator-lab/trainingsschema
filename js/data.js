// Standaard trainingsschema van Sander (A/B-split, 4x per week)
// plus eerste logboek-invoer zodat bestaande historie direct behouden blijft.

export const DAYS = ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'];
export const DEFAULT_SCHEDULE = ['A', 'B', '', 'A', 'B', '', ''];

export const DEFAULT_PLAN = {
  A: {
    t: 'Borst, schouders, triceps',
    ex: [
      { id: 'a1', n: 'Incline chest press Smith', s: 3, lo: 8, hi: 10, kg: 61.3, st: 2.5, c: 1, r: 150 },
      { id: 'a2', n: 'Shoulder press Smith', s: 3, lo: 8, hi: 10, kg: 31.3, st: 2.5, c: 1, r: 150 },
      { id: 'a3', n: 'Cable lateral raise', s: 4, lo: 10, hi: 15, kg: 8, st: 1, r: 90, note: 'Pulley 7, kabel achterlangs' },
      { id: 'a4', n: 'Vertical chest press', s: 3, lo: 8, hi: 12, kg: 74.5, st: 2.5, c: 1, r: 150, note: 'Stoel 3' },
      { id: 'a5', n: 'Pec fly machine', s: 2, lo: 10, hi: 15, kg: 66, st: 2.5, r: 90, note: 'Zeine, stoel 5' },
      { id: 'a6', n: 'Triceps cable, rechte stang', s: 3, lo: 10, hi: 15, kg: null, st: 2.5, r: 90, note: 'Middengreep, ellebogen naar buiten bij de finish' }
    ]
  },
  B: {
    t: 'Rug, biceps, benen',
    ex: [
      { id: 'b1', n: 'Neutral-grip pull-ups', s: 3, lo: 6, hi: 10, kg: 0, bw: 1, st: 2.5, c: 1, r: 150, note: 'Matrix, parallelle grepen, handpalmen naar elkaar' },
      { id: 'b2', n: 'Romanian deadlift', s: 3, lo: 8, hi: 10, kg: null, st: 2.5, c: 1, r: 150, note: 'Lichte kniebuiging, heupen naar achteren' },
      { id: 'b3', n: 'Seated row wide grip', s: 3, lo: 8, hi: 12, kg: 39, st: 2.5, c: 1, r: 150, note: 'Waalwijk: borst 5, stoel 6' },
      { id: 'b4', n: 'Lat pulldown, brede greep', s: 3, lo: 10, hi: 12, kg: null, st: 2.5, c: 1, r: 150, note: 'Bovenhands, trek naar de bovenkant van je borst' },
      { id: 'b5', n: 'Rear delt machine', s: 3, lo: 10, hi: 15, kg: 27, st: 2.5, r: 0, note: 'Stoel 3, bovenrug licht gebold', ss: 'Superset: direct door naar lateral raise' },
      { id: 'b6', n: 'Seated dumbbell lateral raise', s: 4, lo: 12, hi: 20, kg: null, st: 1, r: 90, ss: 'Superset met rear delt, 60–90 s rust na het paar' },
      { id: 'b7', n: 'Leg extension', s: 3, lo: 10, hi: 15, kg: null, st: 2.5, r: 90 },
      { id: 'b8', n: 'Incline dumbbell biceps curl', s: 3, lo: 8, hi: 12, kg: null, st: 1, r: 90 },
      { id: 'b9', n: 'Cable biceps curl V-grip', s: 2, lo: 10, hi: 12, kg: null, st: 2.5, r: 90 }
    ]
  }
};

export const INITIAL_SEED_LOG = [
  {
    d: '2026-11-30',
    t: 'A',
    ex: {
      a4: [[68, 8]],
      a5: [[66, 10], [66, 10], [73, 10]],
      a3: [[6.8, 12], [6.8, 12], [6.8, 10], [6.8, 9]],
      a1: [[51, 10], [51.3, 10], [51, 10]]
    }
  }
];

export const INITIAL_NAMES = {
  a4: 'Vertical chest press',
  a5: 'Pec fly machine',
  a3: 'Cable lateral raise',
  a1: 'Incline chest press Smith'
};
