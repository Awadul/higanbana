// All layers share a single distance along the journey. Catmull-Rom tangents
// keep the camera moving through chapter marks instead of easing to a halt.
// The valley is further from the lens, so its lateral travel is smaller.
const path = [
  // portrait scale, x, y, roll, valley zoom, x, y, minute hand
  [1,     0,   0,  0,    1.22,  0,   0,   0],
  [1.32,  5,   4, -2.6,  1.31, -3,  -2, 108],
  [1.14, 10,  -3,  1.2,  1.17, -1,  -5, 420],
  [1.87, 14, -28,  5.2,  1.25,  3,  -8, 690],
  [2.26, 27, -43, -3,    1.45,  5, -11, 730],
  [1.48, 18, -15, -1,    1.15,  1,  -7, 790],
  [.76,   5,   0,  2,    1.03, -3,  -9, 850],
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
  return {scale,x,y,roll,zoom,pan,tilt,angle};
}

export function smooth(start: number, end: number, t: number) {
  const x = Math.max(0, Math.min(1, (t-start)/(end-start)));
  return x*x*(3-2*x);
}
