// IMA ADPCM: 16 bit ses örneklerini 4 bit'e indirir (bir bayta iki örnek).
const INDEX = [-1, -1, -1, -1, 2, 4, 6, 8];
const STEPS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const limit = (v, min, max) => Math.min(max, Math.max(min, v));

function next(state, code) {
  const step = STEPS[state.index];
  let delta = step >> 3;
  if (code & 4) delta += step;
  if (code & 2) delta += step >> 1;
  if (code & 1) delta += step >> 2;
  state.value = limit(state.value + (code & 8 ? -delta : delta), -32768, 32767);
  state.index = limit(state.index + INDEX[code & 7], 0, STEPS.length - 1);
  return state.value;
}

export function encodeAdpcm(pcm, lowFirst) {
  const out = new Uint8Array(Math.ceil(pcm.length / 2));
  const state = { value: 0, index: 0 };
  for (let i = 0; i < pcm.length; i++) {
    let step = STEPS[state.index];
    let diff = pcm[i] - state.value;
    let code = 0;
    if (diff < 0) { code = 8; diff = -diff; }
    for (const bit of [4, 2, 1]) {
      if (diff >= step) { code |= bit; diff -= step; }
      step >>= 1;
    }
    next(state, code);
    out[i >> 1] |= (i % 2 === 0) === lowFirst ? code : code << 4;
  }
  return out;
}

export function decodeAdpcm(bytes, lowFirst) {
  const state = { value: 0, index: 0 };
  return Int16Array.from({ length: bytes.length * 2 }, (_, i) => {
    const byte = bytes[i >> 1];
    return next(state, (i % 2 === 0) === lowFirst ? byte & 15 : byte >> 4);
  });
}
