import svgpath from "svgpath";

const delta = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = (v) => Math.hypot(v[0], v[1]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const unit = (v) => scale(v, 1 / (len(v) || 1));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const scale = (v, t) => [v[0] * t, v[1] * t];
const add = (v, u) => [v[0] + u[0], v[1] + u[1]];
const line = (a, b, t) => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
const blend = (a, b, c, d, t) => {
  const s = 1 - t,
    u = s * s * s,
    v = 3 * s * s * t,
    w = 3 * s * t * t,
    z = t * t * t;
  return [u * a[0] + v * b[0] + w * c[0] + z * d[0], u * a[1] + v * b[1] + w * c[1] + z * d[1]];
};
const show = (p) => [+p[0].toFixed(2), +p[1].toFixed(2)].join(",");

function smooth(points, step, sigma) {
  const n = points.length;
  const at = (i) => points[(i + n) % n];
  const r = Math.min(Math.floor(n / 4), Math.ceil((sigma * 2.5) / step));
  if (r < 2) return points;
  const weights = Array.from({length: r + 1}, (_, i) => Math.exp(-0.5 * ((i * step) / sigma) ** 2));
  return points.map((p, i) => {
    let center = [0, 0],
      sum = 0;
    for (let j = -r; j <= r; j++) {
      const weight = weights[Math.abs(j)];
      sum += weight;
      center = add(center, scale(at(i + j), weight));
    }
    const left = unit(delta(p, at(i - r))),
      right = unit(delta(at(i + r), p));
    const relax = Math.min(1, Math.max(0.06, (dot(left, right) - 0.24) / 0.59));
    return line(p, scale(center, 1 / sum), relax);
  });
}

/** Fit a string of smooth cubic arcs. End tangent directions are shared
 * between neighbours. Solve the two handle lengths jointly rather than
 * letting small fluctuations in the PDF turn into knots. */
function segment(points, tangents, i, k, tolerance) {
  const a = points[i],
    d = points[k];
  const u = tangents[i].out,
    v = tangents[k].in;
  const arc = [0];
  for (let j = i + 1; j <= k; j++) arc.push(arc.at(-1) + dist(points[j - 1], points[j]));
  const length = arc.at(-1);
  if (k === i + 1 || !length) return "L" + show(d);
  let aa = 0,
    bb = 0,
    ab = 0,
    ac = 0,
    bc = 0;
  for (let j = i + 1; j < k; j++) {
    const t = arc[j - i] / length,
      s = 1 - t,
      ga = 3 * s * s * t,
      gb = 3 * t * t * s;
    const base = line(a, d, t * t * t + gb),
      relative = delta(points[j], base);
    aa += ga * ga;
    ab += ga * gb * dot(u, v);
    bb += gb * gb;
    ac += ga * dot(u, relative);
    bc += gb * dot(v, relative);
  }
  const determinant = aa * bb - ab * ab;
  let lu = (ac * bb - bc * ab) / determinant,
    lv = (bc * aa - ac * ab) / determinant;
  if (!(lu > 0 && lu < length && lv > 0 && lv < length)) lu = lv = length / 3;
  const b = add(a, scale(u, lu)),
    c = add(d, scale(v, lv));
  let peak = 0,
    middle = 0;
  for (let j = i + 1; j < k; j++) {
    const offset = dist(points[j], blend(a, b, c, d, arc[j - i] / length));
    if (offset > peak) {
      peak = offset;
      middle = j;
    }
  }
  if (peak > tolerance && k - i > 2) {
    const gap = Math.min(2, (k - i) >> 1);
    const at = Math.max(i + gap, Math.min(k - gap, middle));
    return segment(points, tangents, i, at, tolerance) + segment(points, tangents, at, k, tolerance);
  }
  const straight =
    dist(b, line(a, d, lu / length)) < tolerance * 0.4 && dist(c, line(a, d, 1 - lv / length)) < tolerance * 0.4;
  return straight ? "L" + show(d) : "C" + show(b) + " " + show(c) + " " + show(d);
}

function loop(vertices, {step = 0.16, sigma = 0.38, tolerance = 0.063, dust = 0.16} = {}) {
  if (vertices.length < 3) return "";
  if (dist(vertices[0], vertices.at(-1)) > 0.0001) vertices.push(vertices[0]);
  const arc = [0];
  let area = 0;
  for (let i = 1; i < vertices.length; i++) {
    const [a, b] = vertices[i - 1],
      [c, d] = vertices[i];
    area += a * d - b * c;
    arc.push(arc.at(-1) + dist(vertices[i - 1], vertices[i]));
  }
  const length = arc.at(-1);
  if (length < 0.6 || Math.abs(area) < dust * 2) return "";
  const n = Math.max(8, Math.ceil(length / step));
  const samples = [];
  for (let j = 0, k = 1; j < n; j++) {
    const s = (length * j) / n;
    while (k < arc.length - 1 && arc[k] < s) k++;
    samples.push(line(vertices[k - 1], vertices[k], (s - arc[k - 1]) / (arc[k] - arc[k - 1] || 1)));
  }
  const clean = smooth(samples, step, sigma);
  const at = (i) => clean[(i + n) % n];
  const tangents = clean.map((p, i) => {
    const u = unit(delta(at(i + 2), p)),
      v = unit(delta(at(i - 2), p));
    const direction = unit(delta(at(i + 2), at(i - 2)));
    const corner = dot(u, v) > -0.42;
    return {out: corner ? u : direction, in: corner ? v : scale(direction, -1), corner};
  });
  const bounds = [0];
  for (let i = 1; i < n; i++) if (tangents[i].corner && i - bounds.at(-1) > 1) bounds.push(i);
  if (bounds.length < 3) bounds.push(Math.floor(n / 2));
  bounds.push(n);
  bounds.sort((a, b) => a - b);
  clean.push(clean[0]);
  tangents.push(tangents[0]);
  let d = "M" + show(clean[0]);
  for (let j = 1; j < bounds.length; j++) d += segment(clean, tangents, bounds[j - 1], bounds[j], tolerance);
  return d + "Z";
}
export function fair(d, settings = {}) {
  const loops = [];
  let path = [];
  svgpath(d)
    .abs()
    .unshort()
    .iterate(([cmd, ...args], _, x, y) => {
      switch (cmd) {
        case "M":
          path = [args];
          break;
        case "L":
          path.push(args);
          break;
        case "H":
          path.push([args[0], y]);
          break;
        case "V":
          path.push([x, args[0]]);
          break;
        case "C": {
          const a = [x, y],
            b = args.slice(0, 2),
            c = args.slice(2, 4),
            end = args.slice(4);
          const n = Math.max(2, Math.ceil((dist(a, b) + dist(b, c) + dist(c, end)) / 0.12));
          for (let i = 1; i <= n; i++) path.push(blend(a, b, c, end, i / n));
          break;
        }
        case "Z":
        case "z":
          loops.push(loop(path, settings));
          break;
        default:
          throw Error("unexpected path command " + cmd);
      }
    });
  return svgpath(loops.join(""))
    .rel()
    .round(2)
    .toString()
    .replace(/(^|[^\d.])0\./g, "$1.");
}
