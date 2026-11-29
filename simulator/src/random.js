export function createRandom(seed = 1) {
  let state = Number(seed) >>> 0;
  return function random() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
