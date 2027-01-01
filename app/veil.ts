import * as THREE from "three";

// A bias-cut panel above the simulated underlayer. Its centreline travels
// out from the cloak while the warp and weft roll through separate folds.
export function makeVeil() {
  const geo = new THREE.PlaneGeometry(1, 1, 156, 48);
  const uniforms = {
    uTime: { value: 0 }, uWidth: { value: 10 }, uSweep: { value: 0 },
    uNarrow: { value: 0 }, uProgress: { value: 0 }, uAlpha: { value: 0 },
  };
  const ribbon = `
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
        y += uNarrow * uSweep * (3.45 * (1. - r) - 1.42 * r);
        y += (1. - .22 * uNarrow) * (width * (v + .14 * crease) + .55 * tilt) + hem;
        float x = uWidth * (s - .5) - .55 * v * uSweep + .25 * z;
        return vec3(x, y, z + .7);
      }
  `;
  const shader = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float uTime, uWidth, uSweep, uNarrow, uProgress;
      varying vec2 tex;
      varying vec3 normalView;
      varying vec3 tangentView;
      varying float glint;
      ${ribbon}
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
      uniform float uAlpha, uNarrow, uSweep, uProgress;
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
        // The highlight glides down the bias to the first loose stitch.
        float stage = uProgress * 8. - 3.;
        float run = smoothstep(-.19,.06,stage);
        vec2 delta = tex - mix(vec2(.87,.41),vec2(.685,0.),run);
        float pool = exp(-110.*delta.x*delta.x - 19.*delta.y*delta.y);
        float flash = smoothstep(-.24,-.07,stage)*(1.-smoothstep(.05,.33,stage));
        ink += vec3(.37,.105,.043)*pool*flash*(.24 + sheen + trim);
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
  // Unpick the lower seam of this exact panel. Both surfaces evaluate the
  // same displacement at their point of contact, including while paused.
  const bud = new THREE.Vector3();
  const bend = new THREE.Vector3();
  const thread = new THREE.Mesh(
    new THREE.PlaneGeometry(1,1,190,4),
    new THREE.ShaderMaterial({
      uniforms: { ...uniforms, bud: { value: bud }, bend: { value: bend } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `
        uniform float uTime, uWidth, uSweep, uNarrow, uProgress;
        uniform vec3 bud, bend;
        varying vec2 coord;
        ${ribbon}
        vec3 looseEnd(float t) {
          float stage = uProgress * 8. - 3.;
          float released = smoothstep(.05,.46,stage);
          float pull = smoothstep(.49,.81,stage);
          // The tail stays stitched as the tip lifts, then slips free.
          vec3 root = ribbon(vec2(.685, 0.));
          vec3 stitch = ribbon(vec2(.685 - .213 * t, 0.));
          float s = pull + t * (1. - pull);
          float a = 1. - s;
          float swing = sin(1.37 * uTime + stage * 6.);
          vec3 c1 = root + vec3(-.31*uWidth, -1.65 + .52*swing, 1.2);
          vec3 c2 = bend;
          vec3 arc = a*a*a*root + 3.*a*a*s*c1 + 3.*a*s*s*c2 + s*s*s*bud;
          arc += sin(s*3.141593)*vec3(.24*cos(s*7.+stage*3.), .21*sin(9.*s+stage*3.+.84*uTime), .42*sin(6.*s+uTime));
          float peel = smoothstep(0.,1.,released - .36*(1.-t)*(1.-released));
          return mix(stitch,arc,peel);
        }
        void main() {
          float t = uv.x;
          vec3 c = looseEnd(t);
          vec2 d = normalize(looseEnd(t+.001).xy - c.xy + vec2(.000001,0.));
          float r = .013 + .006*sin(3.14159*t) + .002*cos(14.*t + .45*uTime);
          c.xy += vec2(-d.y,d.x) * (uv.y*2.-1.) * r * (1.-.7*smoothstep(.88,1.,t));
          coord = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(c,1.);
        }
      `,
      fragmentShader: `
        uniform float uProgress, uTime;
        varying vec2 coord;
        void main() {
          float stage = uProgress * 8. - 3.;
          float v = abs(coord.y * 2. - 1.);
          float glint = exp(-680. * pow(abs(coord.x - smoothstep(.03,.46,stage)),2.));
          float weave = .6 + .4 * cos(coord.x*327. - uTime);
          vec3 color = vec3(.31,.005,.003) + vec3(.32,.021,.009) * (1.-v) * weave + glint*vec3(.68,.32,.11);
          float alpha = smoothstep(-.16,.11,stage) * (1. - smoothstep(.63,.8,stage));
          gl_FragColor = vec4(color, alpha * (1.-smoothstep(.59,1.,v)));
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  thread.material.forceSinglePass = true;
  thread.renderOrder = 16;
  thread.frustumCulled = false;
  return {
    mesh, thread, bud, bend,
    animate(time: number, p: number, width: number, narrow: boolean, rewind: number) {
      const { smoothstep } = THREE.MathUtils;
      const sweep = smoothstep(p, .245, .379) * (1 - smoothstep(p * 8, 3.27, 3.98));
      thread.visible = p * 8 > 2.84 && p * 8 < 3.8;
      // Match the opening folds without replaying the stitch highlight.
      uniforms.uTime.value = time - rewind * 12 / .68;
      uniforms.uWidth.value = width;
      uniforms.uProgress.value = p;
      uniforms.uSweep.value = sweep;
      uniforms.uAlpha.value = .77 + .06 * rewind + .19 * sweep - .37 * smoothstep(p, .51, .6) + .31 * smoothstep(p, .8, .97);
      uniforms.uNarrow.value = narrow ? 1 : 0;
    },
  };
}
