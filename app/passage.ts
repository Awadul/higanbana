import * as THREE from "three";

// The camera skims the black sleeve between the equinox and the thorn.
export function makePassage(compact: boolean) {
  const mesh = new THREE.Group();
  const clock = { value: 0 };
  const travel = { value: 0 };
  const width = { value: 10 };
  const seed = { value: 0 };
  const drift = { value: 0 };
  const gust = { value: 0 };
  const exposure = { value: 0 };
  const twist = { value: 0 };
  const vertexShader = `
    uniform float clock, travel, width, seed, drift, gust, gauze, twist;
    varying vec2 coord;
    varying vec3 normalView;
    varying vec3 warp;
    varying float ridge;
    vec3 silk(vec2 p) {
      float u = (p.x - .5) * 1.64;
      float v = p.y * 2. - 1.;
      float t = clock * .76 + seed + travel * 3.8 - gauze * .66;
      float bow = sin(6.7 * u - t + .5 * sin(u * 4. + t * .67));
      float eddy = .76 * sin(u * 9.5 - t * 1.39 + 1.4 * v) + .34 * cos(u * 13. + t * .56 - v);
      float fan = .83 + .23 * cos(5.2 * u + t * .81);
      float roll = sin(u * 6.7 - t * .67 + v * 1.33);
      float fold = v * 8.5 * fan + 3.4 * u + t + .57 * roll + eddy;
      float flute = fold * 2.23 - .7 * bow + .75 * v + .44 * t;
      float ripple = sin(flute * 1.77 + roll + 1.45 * sin(u * 7. + t * .9));
      float pinch = .60 + .4 * cos(3.9 * u + .36 * t - 1.29 * v);
      float relief = cos(fold) + .238 * cos(flute) + .032 * ripple;
      float height = (.54 + .47 * pinch) * relief + .71 * roll;
      float spread = 3.48 + .69 * bow + .41 * sin(u * 8. + t * .4) + .95 * gauze;
      float y = travel * (26. + .8 * cos(seed)) + twist * u + 1.26 * bow;
      y += v * spread + .62 * eddy + .43 * roll + .17 * height;
      y += gauze * (1.42 * cos(t * .44 + u * 4.8) - .22) + gust * .13 * bow;
      float x = u * width + (.16 * height + .74 * roll + drift * v + .22 * eddy) * min(1.,width * .11);
      return vec3(x, y, 10.1 + height - gauze * 2.8);
    }
    void main() {
      coord = uv;
      vec3 point = silk(uv);
      vec3 ds = silk(uv + vec2(.0028,0.)) - silk(uv - vec2(.0028,0.));
      vec3 dv = silk(uv + vec2(0.,.003)) - silk(uv - vec2(0.,.003));
      warp = ds;
      normalView = cross(ds,dv);
      ridge = point.z - 10.1 + gauze * 2.8;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 1.);
    }
  `;
  const fragmentShader = `
    uniform float seed, gauze, exposure;
    varying vec2 coord;
    varying vec3 normalView;
    varying vec3 warp;
    varying float ridge;
    void main() {
      vec3 n = normalize(normalView);
      vec3 tangent = normalize(warp);
      vec3 across = normalize(cross(n,tangent));
      vec3 key = normalize(vec3(-.25 + .22 * sin(seed), .77, .70));
      vec3 halfVector = normalize(key + vec3(0.,0.,1.));
      float perpendicular = dot(across,halfVector);
      float parallel = dot(tangent,halfVector);
      float specular = exp(-9.5 * perpendicular * perpendicular - 4. * parallel * parallel);
      float shine = exp(-31. * perpendicular * perpendicular - 15. * parallel * parallel);
      float light = abs(dot(n,key));
      float edge = pow(max(0., 1. - abs(n.z)), 3.);
      float fibrePhase = coord.y * 1430. + 2. * sin(coord.x * 26.);
      float thread = sin(fibrePhase) * (1. - smoothstep(.5, 3.1, fwidth(fibrePhase)));
      float occlusion = smoothstep(-1.6,1.05,ridge);
      float satin = (.7 * specular + .32 * shine) * (.93 + .07 * thread);
      vec3 ink = mix(vec3(.002,.0016,.003),vec3(.017,.018,.026),light * light);
      ink += vec3(.145,.168,.204) * satin * (.21 + .79 * occlusion);
      ink += vec3(.07,.063,.078) * edge;
      float hem = min(1. - coord.y,coord.y);
      float pixel = max(.0001,fwidth(hem));
      float seam = 1. - smoothstep(.0012,.0012 + pixel,hem);
      float piped = 1. - smoothstep(.00035, .00035 + pixel,abs(hem - .006));
      float bounce = exp(-11. * hem) * (.17 + satin) * (.28 + occlusion);
      ink += vec3(.315,.006,.003) * (bounce + .81 * seam + .25 * piped);
      ink += vec3(.155,.035,.01) * seam * light;
      float alpha = mix(.91 + .08 * occlusion,.29 + .32 * edge + .17 * satin,gauze);
      gl_FragColor = vec4(ink, alpha * exposure);
      #include <colorspace_fragment>
    }
  `;
  for (const gauze of [1, 0]) {
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthTest: false, depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { clock, travel, width, seed, drift, gust, exposure, twist, gauze: { value: gauze } },
    });
    material.forceSinglePass = true;
    const columns = compact ? (gauze ? 68 : 128) : (gauze ? 104 : 196);
    const rows = compact ? (gauze ? 44 : 104) : (gauze ? 64 : 160);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, columns, rows), material);
    panel.renderOrder = 20 - gauze;
    panel.frustumCulled = false;
    mesh.add(panel);
  }
  function animate(seconds: number, progress: number, span: number, wind: number) {
    const t = progress * 8 - 2;
    mesh.visible = t > .04 && t < 1;
    if (!mesh.visible) return;
    const { smoothstep } = THREE.MathUtils;
    const follow = smoothstep(t, .04, 1);
    exposure.value = smoothstep(t, .04, .37) * (1 - smoothstep(t, .63, 1));
    travel.value = -.41 + .68 * follow;
    clock.value = seconds;
    twist.value = 6.6 + 2.4 * Math.sin(Math.PI * follow);
    drift.value = .67 - follow;
    seed.value = 4.5;
    width.value = span;
    gust.value = wind;
  }
  return { mesh, animate };
}
