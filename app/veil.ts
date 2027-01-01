import * as THREE from "three";

// A bias-cut panel above the simulated underlayer. Its centreline travels
// out from the cloak while the warp and weft roll through separate folds.
export function makeVeil() {
  const geo = new THREE.PlaneGeometry(1, 1, 156, 48);
  const uniforms = {
    uTime: { value: 0 }, uWidth: { value: 10 }, uSweep: { value: 0 },
    uNarrow: { value: 0 }, uProgress: { value: 0 }, uAlpha: { value: 0 },
  };
  const shader = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float uTime, uWidth, uSweep, uNarrow, uProgress;
      varying vec2 tex;
      varying vec3 normalView;
      varying vec3 tangentView;
      varying float glint;
      vec3 ribbon(vec2 p) {
        float s = p.x * 1.4 - .2, v = p.y * 2. - 1.;
        float t = uTime * .68 + uProgress * 12.;
        float r = smoothstep(.34 - .23 * uNarrow, 1.02, s);
        float tilt = .58 * sin(s * 7. + t + .8 * v) + .28 * sin(s * 13. - t * .9);
        float width = (.42 + r * .88 + (1.45 + .65 * r) * uSweep) * (.8 + tilt * .28);
        float fold = v * 5.3 + 4.9 * s + t * .88 + .9 * sin(t + s * 10. - 2. * v);
        float crease = cos(fold) + .3 * cos(2.31 * fold + 2.1 * v + .26 * t);
        float hem = .025 * sin(s * 36. - t * 1.55 + v * 2.);
        float z = .8 * sin(7.5 * s - t) + tilt * v * width + .27 * crease + hem;
        float y = -4.95 + 2.42 * r + .31 * sin(10. * s - t * .76);
        y += uSweep * (1.55 + r * 5.65 + .57 * sin(8. * s - t));
        y += uNarrow * uSweep * (4.1 * (1. - r) - 1.1 * r);
        y += width * (v + .14 * crease) + .55 * tilt + hem;
        float x = uWidth * (s - .5) - .55 * v * uSweep + .25 * z;
        return vec3(x, y, z + .7);
      }
      void main() {
        vec3 pos = ribbon(uv);
        vec3 ds = ribbon(uv + vec2(.001, 0.)) - pos;
        vec3 dv = ribbon(uv + vec2(0., .001)) - pos;
        normalView = normalize(cross(ds, dv));
        tangentView = normalize(ds);
        glint = pos.z;
        tex = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.);
      }
    `,
    fragmentShader: `
      uniform float uAlpha, uNarrow, uSweep;
      varying vec2 tex;
      varying vec3 normalView;
      varying vec3 tangentView;
      varying float glint;
      void main() {
        vec3 n = normalize(normalView);
        vec3 light = normalize(vec3(-.25, .79, .64));
        vec3 halfVector = normalize(light + vec3(0., 0., 1.));
        float angle = abs(dot(n, light));
        float edge = pow(1. - abs(n.z), 2.);
        float sheen = pow(abs(dot(n, halfVector)), 12.) * (1. - abs(dot(tangentView, halfVector)));
        float fibers = .5 + .5 * sin(tex.y * 540. + .8 * sin(tex.x * 27.));
        float weave = mix(.94, 1.05, fibers);
        float trim = smoothstep(.988, 1., abs(tex.y * 2. - 1.));
        vec3 ink = mix(vec3(.0025,.0029,.0041), vec3(.034,.041,.052), angle * angle);
        ink += vec3(.085,.091,.11) * sheen * weave + vec3(.055,.058,.068) * edge;
        ink += vec3(.17,.015,.006) * (1. - smoothstep(.002,.006, tex.y)) * (.5 + .5 * uSweep);
        ink += vec3(.042,.038,.033) * trim * smoothstep(.1, 2., glint);
        float alpha = uAlpha * (.69 + .28 * edge + .08 * sheen + .09 * trim);
        float reveal = smoothstep(.39, .595, tex.x);
        alpha *= 1. - uSweep * (1. - reveal) * (.99 - .48 * uNarrow);
        gl_FragColor = vec4(ink, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, shader);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  shader.forceSinglePass = true;
  return {
    mesh,
    animate(time: number, p: number, width: number, narrow: boolean) {
      const { smoothstep } = THREE.MathUtils;
      const sweep = smoothstep(p, .245, .379) * (1 - smoothstep(p, .38, .505));
      uniforms.uTime.value = time;
      uniforms.uWidth.value = width;
      uniforms.uProgress.value = p;
      uniforms.uSweep.value = sweep;
      uniforms.uAlpha.value = .77 + .19 * sweep - .37 * smoothstep(p, .51, .6) + .31 * smoothstep(p, .8, .97);
      uniforms.uNarrow.value = narrow ? 1 : 0;
    },
  };
}
