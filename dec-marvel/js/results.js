// Table I of the paper, parsed from the LaTeX source. 100 held-out trials per budget and team size.
// RESULTS[budget in m][team size][metric] = one entry per method, in METHODS order.
//   v: mean, sd: standard deviation where the paper reports one, best: bold in the paper.
export const METHODS = [
  { name: "Nearest" },
  { name: "SMMR-Explore", adapted: true },
  { name: "NBVP" },
  { name: "MARVEL", adapted: true },
  { name: "Dec-MARVEL", ours: true },
];

export const METRICS = [
  { key: "exp", label: "Avg. exploration rate", better: "up", digits: 3 },
  { key: "succ", label: "Success rate (%)", better: "up", digits: 1 },
  { key: "dist", label: "Distance to 99% (m)", better: "down", digits: 2 },
  { key: "overlap", label: "Overlap ratio", better: "down", digits: 3 },
];

export const RESULTS = {
  720: {
    2: {
      exp: [{ v: 0.769 }, { v: 0.842 }, { v: 0.809 }, { v: 0.88 }, { v: 0.945, best: true }],
      succ: [{ v: 7 }, { v: 9 }, { v: 8 }, { v: 17 }, { v: 46, best: true }],
      dist: [{ v: 576.15, sd: 60.59 }, { v: 540.63, sd: 52.64 }, { v: 556.05, sd: 43.32 }, { v: 536.2, sd: 70.71 }, { v: 487.63, sd: 102.67, best: true }],
      overlap: [{ v: 0.687, sd: 0.245 }, { v: 0.595, sd: 0.221 }, { v: 0.586, sd: 0.283 }, { v: 0.799, sd: 0.248 }, { v: 0.549, sd: 0.299, best: true }],
    },
    4: {
      exp: [{ v: 0.865 }, { v: 0.96 }, { v: 0.923 }, { v: 0.913 }, { v: 0.989, best: true }],
      succ: [{ v: 13 }, { v: 57 }, { v: 41 }, { v: 35 }, { v: 84, best: true }],
      dist: [{ v: 492.32, sd: 84.88 }, { v: 469.28, sd: 87 }, { v: 441.62, sd: 77.69 }, { v: 477.66, sd: 83.13 }, { v: 379.41, sd: 90.79, best: true }],
      overlap: [{ v: 0.793, sd: 0.147 }, { v: 0.692, sd: 0.158 }, { v: 0.742, sd: 0.169 }, { v: 0.859, sd: 0.153 }, { v: 0.688, sd: 0.159, best: true }],
    },
    8: {
      exp: [{ v: 0.937 }, { v: 0.991 }, { v: 0.983 }, { v: 0.938 }, { v: 0.997, best: true }],
      succ: [{ v: 36 }, { v: 85 }, { v: 85 }, { v: 46 }, { v: 94, best: true }],
      dist: [{ v: 473.96, sd: 92.63 }, { v: 406.65, sd: 85.92 }, { v: 397.81, sd: 92.1 }, { v: 462.38, sd: 81.99 }, { v: 344.83, sd: 95.41, best: true }],
      overlap: [{ v: 0.853, sd: 0.118 }, { v: 0.792, sd: 0.12, best: true }, { v: 0.801, sd: 0.115 }, { v: 0.906, sd: 0.113 }, { v: 0.848, sd: 0.114 }],
    },
  },
  800: {
    2: {
      exp: [{ v: 0.823 }, { v: 0.884 }, { v: 0.854 }, { v: 0.92 }, { v: 0.962, best: true }],
      succ: [{ v: 8 }, { v: 20 }, { v: 20 }, { v: 31 }, { v: 67, best: true }],
      dist: [{ v: 581.74, sd: 63.52 }, { v: 605.89, sd: 74.1 }, { v: 617.76, sd: 63.69 }, { v: 597.06, sd: 90.1 }, { v: 531.83, sd: 117.21, best: true }],
      overlap: [{ v: 0.692, sd: 0.239 }, { v: 0.608, sd: 0.228 }, { v: 0.592, sd: 0.288 }, { v: 0.737, sd: 0.26 }, { v: 0.561, sd: 0.297, best: true }],
    },
    4: {
      exp: [{ v: 0.91 }, { v: 0.978 }, { v: 0.948 }, { v: 0.956 }, { v: 0.996, best: true }],
      succ: [{ v: 23 }, { v: 68 }, { v: 56 }, { v: 53 }, { v: 92, best: true }],
      dist: [{ v: 560.63, sd: 112.62 }, { v: 498.53, sd: 104.09 }, { v: 490.55, sd: 108.13 }, { v: 525.24, sd: 106.49 }, { v: 403.56, sd: 113.49, best: true }],
      overlap: [{ v: 0.79, sd: 0.147 }, { v: 0.693, sd: 0.159 }, { v: 0.739, sd: 0.168 }, { v: 0.811, sd: 0.16 }, { v: 0.689, sd: 0.161, best: true }],
    },
    8: {
      exp: [{ v: 0.963 }, { v: 0.997 }, { v: 0.991 }, { v: 0.972 }, { v: 0.999, best: true }],
      succ: [{ v: 56 }, { v: 93 }, { v: 90 }, { v: 71 }, { v: 98, best: true }],
      dist: [{ v: 527.65, sd: 108.73 }, { v: 423.69, sd: 100.33 }, { v: 407.9, sd: 99.1 }, { v: 484.63, sd: 125.48 }, { v: 353.63, sd: 111.01, best: true }],
      overlap: [{ v: 0.853, sd: 0.12 }, { v: 0.792, sd: 0.12, best: true }, { v: 0.8, sd: 0.114 }, { v: 0.855, sd: 0.136 }, { v: 0.845, sd: 0.11 }],
    },
  },
  1024: {
    2: {
      exp: [{ v: 0.938 }, { v: 0.965 }, { v: 0.94 }, { v: 0.973 }, { v: 0.986, best: true }],
      succ: [{ v: 38 }, { v: 62 }, { v: 51 }, { v: 87, best: true }, { v: 87, best: true }],
      dist: [{ v: 769.59, sd: 117.94 }, { v: 726.13, sd: 117.81 }, { v: 727.67, sd: 123.99 }, { v: 730.08, sd: 134.79 }, { v: 592.06, sd: 149.17, best: true }],
      overlap: [{ v: 0.702, sd: 0.239 }, { v: 0.61, sd: 0.231 }, { v: 0.589, sd: 0.287 }, { v: 0.755, sd: 0.289 }, { v: 0.554, sd: 0.287, best: true }],
    },
    4: {
      exp: [{ v: 0.977 }, { v: 0.998 }, { v: 0.988 }, { v: 0.971 }, { v: 0.999, best: true }],
      succ: [{ v: 70 }, { v: 95 }, { v: 85 }, { v: 88 }, { v: 99, best: true }],
      dist: [{ v: 705.74, sd: 136.03 }, { v: 573.06, sd: 155.49 }, { v: 574.78, sd: 166.39 }, { v: 697.05, sd: 146.13 }, { v: 429.39, sd: 142.77, best: true }],
      overlap: [{ v: 0.794, sd: 0.149 }, { v: 0.691, sd: 0.157, best: true }, { v: 0.731, sd: 0.161 }, { v: 0.87, sd: 0.156 }, { v: 0.695, sd: 0.16 }],
    },
    8: {
      exp: [{ v: 0.993 }, { v: 1, best: true }, { v: 0.999 }, { v: 0.975 }, { v: 1, best: true }],
      succ: [{ v: 87 }, { v: 100, best: true }, { v: 98 }, { v: 92 }, { v: 100, best: true }],
      dist: [{ v: 603.94, sd: 141.14 }, { v: 445.11, sd: 125.29 }, { v: 428.74, sd: 121.12 }, { v: 613.14, sd: 176.28 }, { v: 379.25, sd: 135.15, best: true }],
      overlap: [{ v: 0.855, sd: 0.12 }, { v: 0.792, sd: 0.12, best: true }, { v: 0.8, sd: 0.113 }, { v: 0.884, sd: 0.128 }, { v: 0.868, sd: 0.106 }],
    },
  },
};
