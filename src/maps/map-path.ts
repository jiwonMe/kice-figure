import {geoPath, geoStream, type GeoStream, type GeoStreamWrapper} from "d3-geo";

// Simplify after projection and clipping, never in degrees: an enlarged inlet
// must regain its vertices. Preserve short rings (islands) and line endpoints.
export function mapPath(projection: GeoStreamWrapper, tolerance = 0.08, minArea = 0, closedCoasts = false) {
  if (!tolerance && !minArea) return geoPath(projection).digits(3);
  const limit = tolerance * tolerance;
  return geoPath({
    stream(output: GeoStream) {
      const xs: number[] = [],
        ys: number[] = [];
      let polygon = false;
      function emit(i: number) {
        output.point(xs[i], ys[i]);
      }
      function flush() {
        const last = xs.length - 1;
        // A separately styled shore is a mesh of polylines. Apply the
        // polygon island threshold to complete coast rings only. An open
        // piece may be the mainland clipped by the edge of the map.
        const ring = polygon || (closedCoasts && last > 1 && xs[0] === xs[last] && ys[0] === ys[last]);
        if (ring && minArea) {
          let twiceArea = 0;
          for (let i = 0, j = last; i <= last; j = i++) twiceArea += xs[j] * ys[i] - xs[i] * ys[j];
          if (Math.abs(twiceArea) < 2 * minArea) return;
        }
        // Never emit an empty ring. geoPath would close it with a bare Z,
        // which invalidates the entire SVG path when the first island is small.
        if (last < 0) return;
        output.lineStart();
        if (last < 4 || !tolerance) {
          for (let i = 0; i <= last; i++) emit(i);
          output.lineEnd();
          return;
        }
        // Iterative Douglas-Peucker. Split the initial ring at least once
        // even if its entire projected area fits inside the tolerance.
        const ends = [last];
        let start = 0;
        emit(start);
        while (ends.length) {
          const end = ends[ends.length - 1];
          const vx = xs[end] - xs[start],
            vy = ys[end] - ys[start];
          const norm = vx * vx + vy * vy;
          let far = ring && start === 0 && end === last ? -1 : limit;
          let split = -1;
          for (let i = start + 1; i < end; i++) {
            const dx = xs[i] - xs[start],
              dy = ys[i] - ys[start];
            const t = norm ? Math.min(1, Math.max(0, (dx * vx + dy * vy) / norm)) : 0;
            const distance = (dx - t * vx) ** 2 + (dy - t * vy) ** 2;
            if (distance > far) {
              far = distance;
              split = i;
            }
          }
          if (split >= 0) ends.push(split);
          else {
            emit(end);
            start = end;
            ends.pop();
          }
        }
        output.lineEnd();
      }
      return projection.stream({
        polygonStart() {
          polygon = true;
          output.polygonStart();
        },
        polygonEnd() {
          polygon = false;
          output.polygonEnd();
        },
        lineStart() {
          xs.length = ys.length = 0;
        },
        point(x, y) {
          xs.push(x);
          ys.push(y);
        },
        lineEnd() {
          flush();
        },
      });
    },
  }).digits(2);
}

// Hit testing needs a path, its area and its centroid. Project, clip and
// simplify once. D3 then measures the same unrounded coordinates that it
// serializes, including holes and polygons split by the antimeridian.
export function measurePolygons(path: ReturnType<typeof mapPath>) {
  const projection = path.projection<GeoStreamWrapper>();
  const planar = geoPath().digits(path.digits());
  return (feature: Parameters<typeof geoStream>[0]) => {
    const coordinates: number[][][][] = [];
    let polygon: number[][][], ring: number[][];
    geoStream(feature, projection.stream({
      polygonStart() {
        polygon = [];
        coordinates.push(polygon);
      },
      lineStart() {
        ring = [];
        polygon.push(ring);
      },
      point(x, y) {
        ring.push([x, y]);
      },
      lineEnd() {
        if (ring.length) ring.push(ring[0]);
      },
      polygonEnd() {},
    }));
    const geometry = {type: "MultiPolygon" as const, coordinates};
    const d = planar(geometry);
    if (!d) return;
    return {d, area: planar.area(geometry), center: planar.centroid(geometry)};
  };
}
