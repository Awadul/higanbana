import * as THREE from "three";
import { cameraAt, crossingShot, smooth, touchdown, waterPoint } from "./camera";

// Render the current valley crop on the same frame as the falling petal.
// Coordinates run down from the top of the viewport, in units of its height.
export function makeRiver(image: HTMLImageElement) {
  const reflection = new THREE.Texture(image);
  reflection.colorSpace = THREE.SRGBColorSpace;
  const loader = new THREE.TextureLoader();
  const figure = loader.load("/red-spider-lily.jpg");
  figure.colorSpace = THREE.SRGBColorSpace;
  const uniforms = {
    figure: {value:figure}, memory: {value:0}, impact: {value:new THREE.Vector2()},
    valley: { value: reflection },
    crop: { value: new THREE.Vector4() },
    centre: { value: new THREE.Vector2() },
    clock: { value:0 }, age: { value:-1 }, aspect: { value:1 },
    level: { value:0 }, opacity: { value:0 }, tilt: { value:0 },
    travel: { value:0 }, bend: { value:0 }, crossing: { value:0 },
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
      uniform sampler2D valley, figure;
      uniform float memory;
      uniform vec2 impact;
      uniform vec4 crop;
      uniform vec2 centre;
      uniform float travel, bend, crossing;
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
        float bank = travel*(.018*sin(screen.x*8.+1.) + .007*sin(screen.x*19.) + .003*sin(screen.x*43.));
        float depth = screen.y - level - bank;
        if (depth < 0.) discard;
        vec2 p = (screen-centre)*vec2(aspect,1.);
        // Foreshorten distant ripples and let the near water flow faster.
        float flow = depth*(1.12-.38*depth) + level - travel*(.48+.18*depth);
        float chop = sin(flow*271.+clock*1.6+sin(screen.x*16.))
                   + .46*sin(screen.y*603.-clock*2.1+screen.x*33.)
                   + .24*sin(flow*960.+screen.x*64.+clock);
        vec2 radial = vec2(p.x,p.y/tilt);
        float r = length(radial);
        float dist = r + .0028*chop + .003*sin(p.x*54.+clock) + .002*cos(p.x*123.-clock);
        float wave = 0.;
        if (age >= 0.) {
          float origin = length((screen-impact)*vec2(aspect,1./tilt)) + .0028*chop;
          wave = (slope(origin,age) + .51*slope(origin,max(0.,age-.19)))*(1.-smoothstep(0.,.24,travel));
          // Two trailing wave fronts shear with the current behind the blade.
          float aft = p.y/tilt;
          float side = abs(p.x + aft*bend*.32 + .006*chop);
          float edge = side - .045*petalSize - .47*aft;
          float wake = exp(-abs(edge)*27.-max(0.,aft)*4.) * smoothstep(0.,.05,aft);
          wave += crossing*wake*1.38*sin(119.*edge + 4.*clock);
          // A much smaller wake survives as the petal drifts.
          wave += .11*sin(125.*dist-clock*5.)*exp(-11.*r)*smoothstep(.2,1.3,age);
        }
        vec2 normal = radial/max(.001,r);
        vec2 mirror = vec2(screen.x,level+bank-depth*.63);
        mirror += vec2(.005,.012)*chop*(.3+depth) + .081*normal*wave;
        vec2 uv = crop.xy + mirror*crop.zw;
        vec3 reflected = texture2D(valley,vec2(uv.x,1.-uv.y)).rgb;
        vec3 water = mix(reflected*vec3(.69,.85,.96),vec3(.40,.49,.55),.45);
        if (memory > 0.) {
          vec2 q = vec2((screen.x-.625)*aspect,depth);
          q.x += .011*chop+.019*wave;
          vec2 portrait = vec2(.366,.23) + vec2(q.x,-(depth-.13+.005*chop)*.82)*1.14;
          float silhouette = texture2D(figure,vec2(portrait.x,1.-portrait.y)).r;
          float veil = 1.-smoothstep(.08,.28,length(vec2(q.x,depth-.12)));
          water *= 1.-.57*memory*veil*(.75+.21*chop)*(1.-smoothstep(.03,.78,silhouette));
        }
        float facing = dot(normal,vec2(-.43,-.90));
        float light = wave*(.25+.75*abs(facing))*(.74+.26*chop);
        water *= 1.-.54*max(0.,-light);
        water += vec3(1.,.93,.84)*max(0.,light)*.34;
        water *= 1.-.24*smoothstep(.04,.48,depth);
        water += vec3(.8,.68,.5)*pow(max(0.,chop*.57),8.)*.07;
        // A broken red reflection closes up under the petal at contact.
        vec2 shadow = vec2(p.x+.009*chop,p.y-.022*petalSize-.065*(1.-approach)+.006*chop+.014*wave);
        shadow /= max(.001,petalSize);
        float tint = exp(-dot(shadow*vec2(18.,68.),shadow*vec2(18.,68.)));
        water = mix(water, vec3(.23,.021,.015),tint*approach*.67);
        float mask = smoothstep(0.,mix(.088,.055,travel),depth)*(1.-smoothstep(.32,.68,depth));
        mask *= smoothstep(.15-.42*crossing,.55-.38*crossing,screen.x) * (1.-.48*smoothstep(.15,.41,depth));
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
  const valley = image.parentElement!;
  let vw=0, vh=0, left=0, top=0, viewWidth=0, viewHeight=0;
  function measure(w:number,h:number) {
    viewWidth=w; viewHeight=h;
    vw=valley.offsetWidth; vh=valley.offsetHeight;
    left=valley.offsetLeft; top=valley.offsetTop;
  }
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
      // Apply the valley's CSS transform about its 60% 70% origin
      // without forcing layout after ScrollTrigger writes its styles.
      const {zoom,pan,tilt} = cameraAt(distance);
      const scale = zoom*Math.max(vw/image.naturalWidth,vh/image.naturalHeight);
      const w = image.naturalWidth*scale, h = image.naturalHeight*scale;
      const cx = left + vw*(.6-.1*zoom+pan/100);
      const cy = top + vh*(.7-.2*zoom+tilt/100);
      uniforms.crop.value.set(.5-cx/w,.5-cy/h,viewWidth/w,viewHeight/h);
    }
    const at = waterPoint(distance,narrow);
    const { close: glide, travel, turn, landing, size } = crossingShot(distance);
    const hitPoint = waterPoint(6,narrow);
    uniforms.impact.value.set(hitPoint.x,hitPoint.y+.009);
    uniforms.memory.value = smooth(6.08,6.39,distance)*(1-smooth(6.46,6.81,distance));
    uniforms.travel.value = travel;
    uniforms.bend.value = turn;
    uniforms.crossing.value = glide;
    uniforms.centre.value.set(at.x,at.y+.009);
    uniforms.clock.value = time;
    uniforms.aspect.value = aspect;
    uniforms.level.value = (narrow ? .306 : .457)-.105*glide + (narrow ? .085 : .174)*landing;
    uniforms.tilt.value = .235 + .19*glide - .065*landing;
    uniforms.age.value = hit === null ? -1 : time-hit + .55*smooth(touchdown,6.24,distance);
    uniforms.opacity.value = .78*smooth(5.38,5.91,distance)*(1-smooth(6.76,7.34,distance));
    uniforms.approach.value = smooth(5.72,touchdown,distance);
    uniforms.petalSize.value = (narrow ? .62 : 1)*size*(1+.78*glide);
  }
  return { mesh, animate, measure, reflection, figure };
}
