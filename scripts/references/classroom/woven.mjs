import svgpath from "svgpath";

// The weave is a pair of independent threads. Project the brightness of
// the original warp and weft onto the axes, not a posterized set of dots.
// Smooth panels follow the seam at the neckline, cuffs, belt and hem.
const fabric = [
  "M662.2 240.7 C653.2 242.5 646.6 245.4 642.9 247.5 C638.8 250.7 640.7 261.8 638.7 264.9 C635.8 268.7 636.6 278.8 635.5 286 Q632.2 289 632.3 294.5 L628.5 292.1 C628.2 288.8 640.6 297.7 636.4 307.4 C634.4 313 629.2 319.2 618.4 319.8 Q620.2 324.2 626.4 328.1 C634.5 332.8 641.3 328.6 647.5 323.4 C661 328.9 686.9 330.5 708.4 328.8 Q708.9 335.4 706.3 339.7 Q703.7 346 705.7 350.5 C711.1 349.1 724.2 351.6 728.4 355.6 C729.2 345.5 732.7 332.4 732.7 324.7 C732.7 312.9 730 294 729.5 271 C729.4 260.1 730 253.6 723.7 248.2 Q720.5 245.7 705.4 239.9 Q695 251.7 681.5 251.9 Q663.4 251.8 662.2 244.4 Z",
  "M645.4 332.5 Q663.2 339.3 707 337.9 Q703.3 345.8 705.6 351.3 C702.6 355 703.7 361.9 700.8 365.1 Q700 368.5 708 371.6 L707.8 375.9 Q701.1 381.2 700.1 384.4 L699.7 393.7 Q704.1 404.7 705.6 396.8 Q703.2 410.2 706.5 409.7 Q710 410.1 710.3 405.5 L714 405.3 L715.3 402.9 L717.6 402.5 L719 400 Q718 416 719.1 440 Q703 439.4 695.4 440.8 Q678.1 443.1 668.8 443.1 Q652.2 442.4 629.1 432.7 C632.4 395.1 637.8 362.2 645.4 332.5 Z",
].join("");
const limits = [
  [618.4, 732.7],
  [239.9, 443.1],
];

export function woven(scan, body, origin) {
  const {w, h, xs, ys, gray} = scan;
  const d = svgpath(fabric).translate(-origin[0], -origin[1]).round(2).toString();
  function gradient(direction) {
    const [min, max] = limits[direction];
    const axis = direction ? ys : xs,
      across = direction ? xs : ys;
    const shades = [];
    for (let i = 0; i < axis.length; i++) {
      const position = axis[i];
      if (position < min || position > max) continue;
      let total = 0,
        n = 0;
      for (let j = 0; j < across.length; j++) {
        const x = direction ? j : i,
          y = direction ? i : j,
          k = y * w + x,
          g = gray[k];
        if (
          !body[k] ||
          xs[x] < 619 ||
          ys[y] < 242 ||
          ys[y] > 443 ||
          g < 193 ||
          g > 245 ||
          (ys[y] > 331 && ys[y] < 339) ||
          (ys[y] > 351 && ys[y] < 376 && xs[x] > 700)
        )
          continue;
        n++;
        total += g;
      }
      shades.push([
        +((position - min) / (max - min)).toFixed(5),
        n > 7 ? Math.min(248, Math.max(199, Math.round((2 * total) / n - 225.2))) : 224,
      ]);
    }
    // Preserve extrema. Linear runs need just their end stops.
    return shades.filter((s, i, v) => !i || i === v.length - 1 || Math.abs(2 * s[1] - v[i - 1][1] - v[i + 1][1]) > 1);
  }
  return [
    {part: "weave", fill: "#e0e0e0", d, stops: gradient(0)},
    {part: "weave", fill: "#e0e0e0", d, stops: gradient(1), vertical: true, opacity: 0.5},
  ];
}
