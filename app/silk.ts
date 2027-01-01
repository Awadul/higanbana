import * as THREE from "three";

const { sin } = Math;

// Discretise a tensioned sheet. Transverse waves propagate to neighbours,
// with a softer cross-grain response and free top and bottom hems.
export function makeSilk(texture: THREE.Texture) {
  const cols = 90, rows = 18, count = cols * rows;
  const geometry = new THREE.PlaneGeometry(1, 1, cols - 1, rows - 1);
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  position.setUsage(THREE.DynamicDrawUsage);
  const material = new THREE.MeshPhysicalMaterial({
    map: texture, color: 0x7d818b, side: THREE.DoubleSide, transparent: true,
    roughness: .58, opacity: .89, sheen: .48, sheenColor: 0x7d8594, sheenRoughness: .48, depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -2;
  const offset = new Float32Array(count);
  const speed = new Float32Array(count);
  let balance = 0;
  let time = 0;
  const step = 1 / 60;

  function simulate(scroll: number, cursor: number, gust: number) {
    time += step;
    for (let j = 0; j < rows; j++) {
      for (let i = 1; i < cols - 1; i++) {
        const k = j * cols + i;
        const x = i / cols, s = j / rows;
        const along = offset[k + 1] + offset[k - 1] - 2 * offset[k];
        const across = (j ? offset[k - cols] : offset[k]) + (j < rows - 1 ? offset[k + cols] : offset[k]) - 2 * offset[k];
        const wind = 1.28 * sin(13 * x - time * 1.4 + s * 2.4 + scroll * 5)
          + .76 * sin(21 * x - 1.96 * time + s * 4.7) + .32 * sin(36 * x + time * 2.6 - 4.1 * s);
        const pressure = gust / (1 + 120 * (x - cursor) ** 2);
        const force = along * 126 + across * 68 - offset[k] * 4.6 + wind + pressure;
        speed[k] += step * (force - 1.82 * speed[k]);
      }
    }
    for (let k = 0; k < count; k++) offset[k] += speed[k] * step;
  }

  function animate(dt: number, progress: number, width: number, narrow: boolean, cursor: number, gust: number) {
    balance += dt;
    while (balance >= step) {
      simulate(progress, cursor, gust);
      balance -= step;
    }
    for (let i = 0; i < cols; i++) {
      const x = i / (cols - 1);
      const screen = x * 1.34 - .17;
      const lift = THREE.MathUtils.smoothstep(screen, narrow ? .63 : .31, 1.16);
      const crest = sin(x * 13 + progress * 5 - time * .63);
      const center = -4.74 + (narrow ? 1.85 : 2.6) * lift + crest * .16;
      for (let j = 0; j < rows; j++) {
        const k = j * cols + i;
        const v = j / (rows - 1);
        const fold = x * 17 - 1.45 * time + v * 5.3 + progress * 5;
        const d = offset[k] * (.44 + .86 * lift);
        const z = .48 * sin(fold) + .16 * sin(fold * 2.11 + 1.6 * v) + d;
        const y = center + (.5 - v) * (1.55 + lift * 2.45) + .16 * z + d;
        position.setXYZ(k, width * (screen - .5) + .15 * z, y, z - 1.85);
      }
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return { mesh, animate };
}



