// [subject, left, top, right exclusive, bottom exclusive, optional ink threshold]
// Crops specify white margin only. Object bounds are detected during tracing.
export const sheets = {
  "instruments-line": [
    ["bulb", 1110, 0, 1602, 491], ["spectroscope", 1010, 491, 1602, 982],
  ],
  "rigs-line": [
    ["launcher", 578, 120, 954, 258], ["streetlight", 1024, 520, 1536, 1024],
  ],
  "environment-line": [
    ["cloud", 0, 0, 497, 512], ["coast", 497, 0, 1040, 512, 93], ["bark", 1040, 0, 1536, 512],
    ["sensor", 0, 512, 486, 1024, 75], ["crystals", 486, 512, 1024, 1024], ["supply", 1024, 512, 1536, 1024, 87],
  ],
  "specimens-line": [
    ["lightMoth", 0, 0, 512, 514, 142], ["rabbit", 512, 0, 1024, 514], ["fox", 1024, 0, 1536, 514],
    ["darkMoth", 0, 514, 512, 1024, 48], ["panel", 512, 514, 1024, 1024], ["rotor", 1024, 514, 1536, 1024],
  ],
  "habitats-line": [
    ["forest", 0, 317, 1774, 646], ["street", 0, 647, 1774, 887],
  ],
  "scale-line": [["scale", 0, 0, 1536, 1024, 74]],
};
