// All layers share a single distance along the journey. Catmull-Rom tangents
// keep the camera moving through chapter marks instead of easing to a halt.
// The valley is further from the lens, so its lateral travel is smaller.
const path = [
  // portrait scale, x, y, roll, valley zoom, x, y, minute hand
  [1,     0,   0,  0,    1.22,  0,   0,   0],
  [1.39,  4,   4, -3.6,  1.31, -3,  -2, 108],
  [1.14, 10,  -3,  1.2,  1.17, -1,  -5, 420],
  [1.87, 14, -28,  5.2,  1.25,  3,  -8, 690],
  [2.26, 27, -43, -3,    1.45,  5, -11, 730],
  [1.48, 18, -15, -1,    1.15,  1,  -7, 790],
  [.76,   5,   0,  2,    1.24, -4, -12, 850],
  [.38,   6,   5,  0,    1,    -1, -11, 955],
  [.86,   1,   3,  0,    1.07,  2, -12,  14],
];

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
  const approach = arc(distance,0,.62,1.12);
  const equinox = arc(distance,1,1.56,2.1);
  const sleeve = arc(distance,2,2.66,3.3);
  const field = arc(distance,4.2,4.8,5.52);
  const dive = arc(distance,5.02,5.74,6.6);
  const glide = arc(distance,6,6.46,7.15);
  return {
    scale: scale + .45*approach + .18*equinox + .32*sleeve,
    x: x - 5*approach - 9*equinox + 3*sleeve,
    y: y + 3*approach + 5*equinox - 8*sleeve,
    roll: roll - 7*approach + 6*equinox + 9*sleeve,
    zoom: zoom + .19*approach + .11*equinox + .21*field + .5*dive + .22*glide,
    pan: pan - 4*approach + 5*equinox - 6*field + 6*dive - 5*glide,
    tilt: tilt + 3*equinox - 5*field - 11*dive + 5*glide,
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
    y: narrow ? .46+.04*t-.1*bend : .62+.1*t-.09*bend,
  };
}
