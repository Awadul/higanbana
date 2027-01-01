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
  [.86,   1,   3,  0,    1.07,  2, -12,  14],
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
  const pull = smooth(4, 4.93, distance);
  const lift = arc(distance, 4, 4.41, 4.87);
  const wide = 1 - riverShot(distance).clear;
  const lens = .32;
  const zoom = 1 / (1 + (1/lens - 1) * pull * wide);
  return { pull, lift, wide, lens, zoom };
}

export function cameraAt(distance: number) {
  const end = path.length - 1;
  const i = Math.min(end - 1, Math.floor(distance));
  const t = distance - i;
  const a = path[Math.max(0,i-1)], b = path[i];
  const c = path[i+1], d = path[Math.min(end,i+2)];
  const [scale,x,y,roll,zoom,pan,tilt,angle] = b.map((v,k) => {
    const m = (c[k] - a[k]) * .5;
    const n = (d[k] - v) * .5;
    return v + m*t + t*t*(3*(c[k]-v) - 2*m - n + t*(2*(v-c[k])+m+n));
  });
  // Fly in toward the pin, arc out into the light, then bank into the sleeve.
  const approach = smooth(.05,.88,distance)*(1-smooth(1.12,1.74,distance));
  const equinox = smooth(1.16,1.88,distance)*(1-smooth(2.08,2.72,distance));
  const sleeve = arc(distance,2,2.66,3.3);
  const { follow, bank } = silkShot(distance);
  const { lift } = fieldShot(distance);
  const { dive, sweep, gust } = riverShot(distance);
  const glide = arc(distance,6,6.46,7.15);
  return {
    scale: scale + .16*approach + .32*sleeve + .27*follow,
    x: x - 5*approach + 5*equinox + 3*sleeve - 8*follow,
    y: y + 3*approach - 8*sleeve + 5*bank,
    roll: roll - 2*approach + 9*sleeve - 6*bank,
    zoom: zoom + .13*approach + .095*follow - .036*lift + .5*dive + .22*glide,
    pan: pan - 2*approach - 2*follow - 2.4*lift + 4*dive + 5*sweep - 5*glide,
    tilt: tilt + equinox + 1.5*bank + 2*lift + 4*gust - 11*dive + 5*glide,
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

// Screen coordinates shared by the falling petal, its wake and the clock.
export function waterPoint(chapter:number, narrow:boolean) {
  const t = smooth(6,7,chapter);
  const bend = Math.sin(t*Math.PI);
  return {
    x: narrow ? .67-.05*t-.18*bend : .69-.015*t-.13*bend,
    y: narrow ? .425+.04*t-.1*bend : .62+.1*t-.09*bend,
  };
}
