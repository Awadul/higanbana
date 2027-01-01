import * as THREE from "three";
import { arc, smooth, waterPoint } from "./camera";
import { petalUV } from "./spider-lily";

const { sin, cos, PI } = Math;
const { lerp } = THREE.MathUtils;

// One curled blade of the flower, seen against the lens, in free fall,
// then almost edge-on as it settles on the water.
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

  function animate(time:number, distance:number, width:number, narrow:boolean) {
    mesh.visible = distance > 4.03 && distance < 7.24;
    if (!mesh.visible) return;
    if (distance < 4.96) {
      // The camera grazes a single tepal as it pulls back to reveal the bank.
      const turn = smooth(4.04,4.92,distance);
      const near = arc(distance,4.03,4.56,4.96);
      const size = near * Math.min(20, width * 1.65 + 4.3);
      const x = lerp(narrow ? .69 : .76, -.235, turn * turn);
      const y = lerp(narrow ? .31 : .57, .46, turn) + .084*sin(turn * PI);
      mesh.position.set(width*(x-.5),10*(.5-y),8.16);
      mesh.scale.setScalar(Math.max(.00001,size));
      mesh.rotation.set(.16 * cos(turn * 5), .21 * sin(turn * 6 + time*.3), -.53 - 1.71 * turn,"ZXY");
      return;
    }
    const fall = smooth(5,6,distance);
    const arcHeight = arc(distance,4.98,5.48,6);
    const lift = smooth(4.99,5.18,distance);
    const rest = smooth(5.78,6,distance);
    const glide = smooth(6,7.23,distance);
    const fade = 1 - smooth(6.96,7.23,distance);
    const at = waterPoint(Math.max(6, distance), narrow);
    const wind = sin(time * 1.28 + distance * 10);
    const x = lerp(narrow ? .857 : .8,at.x,fall)
      + arcHeight * (.143 * cos(4.5*fall+.44) + .014*wind);
    const y = lerp(narrow ? .39 : .727,at.y,fall)
      - arcHeight * ((narrow ? .186 : .334) + .018*wind);
    const size = (narrow ? .83 : 1.28) * lift * (1 + 1.48*arcHeight) * (1 - .84*glide);
    mesh.position.set((x-.5)*width,(.5-y)*10,6.2 + 2.6*arcHeight);
    mesh.scale.setScalar(Math.max(.00001,size*fade));
    mesh.rotation.set(
      (1-rest)*(.38 + .47 * cos(fall*5.8)) + .07 * glide * wind,
      lerp(.35 + 3.14*fall + .27*wind, PI + .88,rest) + .05*wind*rest,
      lerp(-.34 - 4.53*fall,-PI*1.5 + .13,rest) + .19*glide + .035*wind,"ZXY",
    );
  }
  return { mesh, animate };
}
