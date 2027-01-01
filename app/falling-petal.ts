import * as THREE from "three";
import { crossingShot, riverShot, smooth, touchdown, waterPoint } from "./camera";
import { petalUV } from "./spider-lily";

const { sin, cos, PI } = Math;
const { lerp } = THREE.MathUtils;

// A single petal leaves the foreground lily and settles on the water.
export function makePetal(map: THREE.Texture) {
  const geo = new THREE.PlaneGeometry(1,1,24,80);
  const { position, uv } = geo.attributes;
  const colors = new Float32Array(position.count * 3);
  for (let i=0; i<position.count; i++) {
    const t = uv.getY(i), u = uv.getX(i), s = u * 2 - 1;
    const edge = Math.pow(sin(PI * t), .77);
    const r = .186 * edge * (1 + .108 * sin(17*t) + .032 * sin(37*t));
    const x = s * r + .057 * sin(PI * 2 * t);
    const y = .524 * sin((t - .5) * 2.64) + .012 * s * s * sin(21*t);
    const z = .15 * edge - .083 + .067 * s * sin(PI * 2 * t)
      + s * s * (.035 + .014 * sin(22*t)) * edge;
    position.setXYZ(i,x,y,z);
    uv.setXY(i,petalUV(u,t),.16 + .63 * t);
    colors.set([.96,.28+.44*s*s,.17+.36*s*s], i*3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const material = new THREE.MeshPhysicalMaterial({
    map, bumpMap:map, bumpScale:.022, vertexColors:true, roughness:.49, side:THREE.DoubleSide,
    sheen:.41, sheenColor:0xff7c63, sheenRoughness:.5, emissive:0x460703, emissiveIntensity:.39,
  });
  const mesh = new THREE.Mesh(geo,material);
  mesh.frustumCulled = false;

  function animate(time:number, distance:number, width:number, narrow:boolean, origin:THREE.Vector3) {
    mesh.visible = distance > 5 && distance < 7.24;
    if (!mesh.visible) return;
    const { fall, gust, sweep } = riverShot(distance);
    const release = smooth(5, 5.19, distance);
    const rest = smooth(5.73, touchdown, distance);
    const { travel, close, turn, size: afloat } = crossingShot(distance);
    const at = waterPoint(distance, narrow);
    const wind = sin(time * 1.28 + distance * 10);
    // Transfer from the rotating flower to the wind before the bank recedes.
    const startX = lerp(.5 + origin.x/width, .795, release);
    const startY = lerp(.5 - origin.y/10, narrow ? .348 : .71, release);
    const x = lerp(startX,at.x,fall) - gust * (.168 + .021*wind) + .076*sweep;
    const descent = Math.min(1,Math.max(0,(distance-5)/(touchdown-5)));
    // Ease the last few centimetres into the surface, then ride the current.
    const y = lerp(startY,at.y,lerp(descent*descent,1,rest))
      - gust * ((narrow ? .062 : .28) + .015*wind) - .055*sin(PI*descent)*(1-rest);
    const size = (narrow ? .78 : 1.25) * smooth(5,5.14,distance)
      * (1 + 1.07*gust + .38*sin(fall*PI)) * afloat;
    mesh.position.set((x-.5)*width,(.5-y)*10,6.2 + 2.6*gust);
    mesh.scale.setScalar(Math.max(.00001,size));
    mesh.rotation.set(
      (1-rest)*(.38 + .68 * cos(fall*9.8)) + .09 * travel * wind + .22*close,
      lerp(.35 + 3.14*fall + .27*wind, PI + 1.05,rest) + .05*wind*rest,
      lerp(-.34 - 4.53*fall + .46*sweep,-PI*1.5 + .065,rest) + .29*travel + .32*turn + .035*wind,"ZXY",
    );
  }
  return { mesh, animate };
}
