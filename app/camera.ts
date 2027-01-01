// All layers share a single distance along the journey. Catmull-Rom tangents
// keep the camera moving through chapter marks instead of easing to a halt.
// The valley is further from the lens, so its lateral travel is smaller.
const path = [
  // portrait scale, x, y, roll, valley zoom, x, y, minute hand
  [1,     0,   0,  0,    1.22,  0,   0,   0],
  [1.54,  8,   4, -6.5,  1.52, -5,  -3, 108],
  [.64,  1,   1,  0.4,  1.06,  2,  -1, 420],
  [1.87, 14, -28,  5.2,  1.25,  3,  -8, 690],
  [2.26, 27, -43, -3,    1.45,  5, -11, 730],
  [1.48, 18, -15, -1,    1.15,  1,  -7, 790],
  [.76,   5,   0,  2,    1.24, -4, -12, 850],
  [.38,   6,   5,  0,    1,    -1, -11, 955],
  [.86,   1,   3,  0,    1.07,  2, -12,1094],
];

// Follow the lit seam into the flower. Distance is in chapter intervals.
export function silkShot(distance: number) {
  const follow = arc(distance, 3, 3.53, 4.06);
  const contact = smooth(3.12, 3.46, distance);
  const turn = smooth(3.22, 3.58, distance);
  const bank = follow * (1 - 1.55 * turn);
  return { follow, contact, bank };
}

export const touchdown = 5.94;

export function riverShot(distance: number) {
  const fall = smooth(5, touchdown, distance);
  const dive = arc(distance, 5.06, 5.83, 6.6);
  const gust = arc(distance, 5, 5.34, touchdown);
  const sweep = Math.sin(fall * Math.PI) * Math.sin(fall * Math.PI * 2);
  const clear = smooth(5.05, 5.84, distance);
  return { fall, dive, gust, sweep, clear };
}

// Pull away fastest near the bloom, then settle above the ridge.
export function fieldShot(distance: number) {
  // Move at a steadier apparent speed as the lens leaves the macro shot.
  const pull = smooth(4, 5, distance);
  const lift = arc(distance, 4, 4.41, 4.87);
  const wide = 1 - riverShot(distance).clear;
  const lens = .32;
  const zoom = Math.pow(lens, pull * wide);
  return { pull, lift, wide, lens, zoom };
}

export function cameraAt(distance: number) {
  const end = path.length - 1;
  const i = Math.min(end - 1, Math.floor(distance));
  const t = distance - i;
  const a = path[Math.max(0,i-1)], b = path[i];
  const c = path[i+1], d = path[Math.min(end,i+2)];
  const [scale,x,y,roll,zoom,pan,tilt,angle] = b.map((v,k) => {
    const m = i === 0 ? 0 : (c[k] - a[k]) * .5;
    const n = i === end-1 ? 0 : (d[k] - v) * .5;
    return v + m*t + t*t*(3*(c[k]-v) - 2*m - n + t*(2*(v-c[k])+m+n));
  });
  // Fly in toward the pin, arc out into the light, then bank into the sleeve.
  const approach = smooth(.05,.88,distance)*(1-smooth(1.12,1.74,distance));
  const equinox = smooth(1.16,1.88,distance)*(1-smooth(2.08,2.72,distance));
  const sleeve = arc(distance,2,2.66,3.3);
  const { follow, bank } = silkShot(distance);
  const { lift } = fieldShot(distance);
  const { dive, sweep, gust } = riverShot(distance);
  const { close: glide, turn } = crossingShot(distance);
  return {
    scale: scale + .16*approach + .32*sleeve + .27*follow,
    x: x - 5*approach + 5*equinox + 3*sleeve - 8*follow,
    y: y + 3*approach - 8*sleeve + 5*bank,
    roll: roll - 2*approach + 9*sleeve - 6*bank,
    zoom: zoom + .34*arc(distance,7,7.53,8) + .13*approach + .095*follow - .036*lift + .5*dive + .46*glide,
    pan: pan - 2*approach - 2*follow - 2.4*lift + 4*dive + 3.6*sweep - 5*glide + 2.4*turn,
    tilt: tilt + equinox + 1.5*bank + 2*lift + 4*gust - 11*dive + 8*glide,
    angle, approach, equinox, glide,
  };
}

export function smooth(start: number, end: number, t: number) {
  const x = Math.max(0, Math.min(1, (t-start)/(end-start)));
  return x*x*(3-2*x);
}

export function arc(t:number, start:number, crest:number, end:number) {
  return smooth(start,crest,t)*(1-smooth(crest,end,t));
}

// Skim the surface, follow the bend, then lift to reveal the bank.
export function crossingShot(distance:number) {
  const travel = smooth(6,7,distance);
  const close = arc(distance,6,6.43,7);
  const turn = Math.sin(2*Math.PI*travel);
  const landing = smooth(6.52,7,distance);
  const size = (1-.38*landing)*(1-smooth(7.04,7.23,distance));
  return { travel, close, turn, landing, size };
}

// Screen coordinates shared by the falling petal, its wake and the clock.
export function waterPoint(chapter:number, narrow:boolean) {
  const { travel, close, turn } = crossingShot(chapter);
  return {
    x: (narrow ? .67-.05*travel : .69-.015*travel) - .15*close + .026*turn,
    y: narrow ? .425+.002*travel+.059*close-.022*turn : .62+.052*travel-.086*close-.028*turn,
  };
}
