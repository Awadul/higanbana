import * as THREE from "three";
import { arc, smooth, touchdown, waterPoint } from "./camera";

// Render the current valley crop on the same frame as the falling petal.
// Coordinates run down from the top of the viewport, in units of its height.
export function makeRiver(image: HTMLImageElement) {
  const reflection = new THREE.Texture(image);
  reflection.colorSpace = THREE.SRGBColorSpace;
  const uniforms = {
    valley: { value: reflection },
    crop: { value: new THREE.Vector4() },
    centre: { value: new THREE.Vector2() },
    clock: { value:0 }, age: { value:-1 }, aspect: { value:1 },
    level: { value:0 }, opacity: { value:0 }, tilt: { value:0 },
    petalSize: { value:0 }, approach: { value:0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, depthTest:true,
    vertexShader: `
      varying vec2 screen;
      void main() {
        screen = vec2(uv.x, 1.-uv.y);
        gl_Position = vec4(position.xy*2., .99, 1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D valley;
      uniform vec4 crop;
      uniform vec2 centre;
      uniform float aspect, level, clock, age, tilt, opacity, petalSize, approach;
      varying vec2 screen;

      // A packet of capillary waves disperses and loses energy with radius.
      float slope(float r, float t) {
        float front = .02 + .20*t;
        float width = .018 + .032*t;
        float q = (r - front)/width;
        float phase = (r - front)*191./(1.+.34*t) - .45*q*q;
        return sin(phase)*exp(-q*q*.58 - .84*t)*smoothstep(0.,.04,t);
      }

      void main() {
        float depth = screen.y - level;
        if (depth < 0.) discard;
        vec2 p = (screen-centre)*vec2(aspect,1.);
        float chop = sin(screen.y*271.+clock*1.6+sin(screen.x*16.))
                   + .46*sin(screen.y*603.-clock*2.1+screen.x*33.)
                   + .24*sin(screen.y*960.+screen.x*64.+clock);
        vec2 radial = vec2(p.x,p.y/tilt);
        float r = length(radial);
        float dist = r + .0028*chop + .003*sin(p.x*54.+clock) + .002*cos(p.x*123.-clock);
        float wave = 0.;
        if (age >= 0.) {
          wave = slope(dist,age) + .51*slope(dist,max(0.,age-.19));
          // A much smaller wake survives as the petal drifts.
          wave += .11*sin(125.*dist-clock*5.)*exp(-11.*r)*smoothstep(.2,1.3,age);
        }
        vec2 normal = radial/max(.001,r);
        vec2 mirror = vec2(screen.x,level-depth*.63);
        mirror += vec2(.005,.012)*chop*(.3+depth) + .081*normal*wave;
        vec2 uv = crop.xy + mirror*crop.zw;
        vec3 reflected = texture2D(valley,vec2(uv.x,1.-uv.y)).rgb;
        vec3 water = mix(reflected*vec3(.69,.85,.96),vec3(.40,.49,.55),.45);
        float facing = dot(normal,vec2(-.43,-.90));
        float light = wave*(.25+.75*abs(facing))*(.74+.26*chop);
        water *= 1.-.54*max(0.,-light);
        water += vec3(1.,.93,.84)*max(0.,light)*.34;
        water += vec3(.8,.68,.5)*pow(max(0.,chop*.57),8.)*.07;
        // A broken red reflection closes up under the petal at contact.
        vec2 shadow = vec2(p.x+.009*chop,p.y-.022*petalSize-.065*(1.-approach)+.006*chop+.014*wave);
        shadow /= max(.001,petalSize);
        float tint = exp(-dot(shadow*vec2(18.,68.),shadow*vec2(18.,68.)));
        water = mix(water, vec3(.23,.021,.015),tint*approach*.67);
        float mask = smoothstep(0.,.088,depth)*(1.-smoothstep(.32,.68,depth));
        mask *= smoothstep(.15,.55,screen.x) * (1.-.48*smoothstep(.15,.41,depth));
        gl_FragColor = vec4(water, opacity*mask);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1,1),material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -6;
  let hit: number | null = null;
  let src = "";
  function animate(distance:number, time:number, width:number, narrow:boolean, changed:boolean) {
    if (distance < touchdown) hit = null;
    else if (hit === null) hit = time;
    mesh.visible = distance > 5.38 && distance < 7.34 && !!image.naturalWidth;
    if (!mesh.visible) return;
    if (src !== image.currentSrc) {
      src = image.currentSrc;
      reflection.needsUpdate = true;
      changed = true;
    }
    const aspect = width/10;
    if (changed) {
      const rect = image.getBoundingClientRect();
      const scale = Math.max(rect.width/image.naturalWidth, rect.height/image.naturalHeight);
      const w = image.naturalWidth*scale, h = image.naturalHeight*scale;
      const view = image.closest(".world")!.getBoundingClientRect();
      uniforms.crop.value.set(.5+(view.left-rect.left-rect.width/2)/w,
        .5+(view.top-rect.top-rect.height/2)/h,view.width/w,view.height/h);
    }
    const at = waterPoint(distance,narrow);
    const glide = arc(distance,6,6.46,7.15);
    uniforms.centre.value.set(at.x,at.y+.009);
    uniforms.clock.value = time;
    uniforms.aspect.value = aspect;
    uniforms.level.value = (narrow ? .306 : .457)-.13*glide;
    uniforms.tilt.value = .235 + .14*glide;
    uniforms.age.value = hit === null ? -1 : time-hit + .55*smooth(touchdown,6.24,distance);
    uniforms.opacity.value = .78*smooth(5.38,5.91,distance)*(1-smooth(6.37,7.34,distance));
    uniforms.approach.value = smooth(5.72,touchdown,distance);
    uniforms.petalSize.value = (narrow ? .62 : 1)*(1-smooth(6,7.23,distance));
  }
  return { mesh, animate, reflection };
}
