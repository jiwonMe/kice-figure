/** A reproducible local stream. Each symbol owns its seed so editing one
 * object cannot reshuffle the textures elsewhere on the page. */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return (state + 0.5) / 4294967296;
  };
}
