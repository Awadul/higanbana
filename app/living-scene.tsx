"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import gsap from "gsap";
import { crossingShot, fieldShot, riverShot, silkShot } from "./camera";
import { makeSilk } from "./silk";
import { spiderLily } from "./spider-lily";
import { makeVeil } from "./veil";
import { makePassage } from "./passage";
import { makeRiver } from "./river";
import { makePetal } from "./falling-petal";
import { meadow, loosePetals } from "./meadow";

const { smoothstep, lerp } = THREE.MathUtils;

function createScene(host: HTMLDivElement, paused: { current: boolean }) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  } catch {
    return;
  }
  const main = host.closest("main")!;
  const world = host.closest<HTMLElement>(".world")!;
  const mobile = window.matchMedia("(max-width:700px)");
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, .1, 80);
  camera.position.z = 15;
  scene.add(new THREE.HemisphereLight(0xfff5e6, 0x846d75, 1.5));
  const key = new THREE.DirectionalLight(0xfff0de, 2.05);
  key.position.set(-2, 5, 4);
  const rim = new THREE.DirectionalLight(0xffdfd3, 1.8);
  rim.position.set(1, 4, -3);
  scene.add(key, rim);
  let texturesReady = 0;
  const texture = (file: string) => {
    const t = new THREE.TextureLoader().load(file, () => { texturesReady++; });
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const weave = texture("/silk.png");
  const petal = texture("/petal.png");
  const silk = makeSilk(weave);
  silk.mesh.material.forceSinglePass = true;
  const veil = makeVeil();
  const passage = makePassage(host.clientWidth <= 700);
  const field = meadow();
  const surface = makeRiver(main.querySelector<HTMLImageElement>(".valley img")!);
  const falling = makePetal(petal);
  const leaves = loosePetals(petal);
  // Silk and drifting petals are close to the lens. The meadow and the
  // original flower share a fixed world position during the pullback.
  const foreground = new THREE.Group();
  foreground.add(silk.mesh, veil.mesh, leaves.mesh, passage.mesh, veil.thread, falling.mesh);
  scene.add(foreground, field.mesh, surface.mesh);
  // Apply the mobile text clearance in the existing framebuffer. The
  // destination-out blend preserves premultiplied colour and alpha together.
  const clearance = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    uniforms:{ strength:{value:0} },
    transparent:true, depthTest:false, depthWrite:false,
    blending:THREE.CustomBlending, blendSrc:THREE.ZeroFactor, blendDst:THREE.OneMinusSrcAlphaFactor,
    vertexShader:`
      varying vec2 point;
      void main(){
        point=vec2(uv.x,1.-uv.y);
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      varying vec2 point;
      uniform float strength;
      void main(){
        float r=length((point-vec2(.02,.68))/vec2(.96,.28));
        gl_FragColor=vec4(0.,0.,0.,strength*(1.-clamp((r-.66)/.23,0.,1.)));
      }`,
  }));
  clearance.visible=false;
  clearance.frustumCulled=false;
  clearance.renderOrder=100;
  scene.add(clearance);
  const launch = new THREE.Vector3();
  const lilies = [spiderLily(petal, 1.16), spiderLily(petal, 2.48)];
  lilies.forEach(({ group }) => scene.add(group));

  let width = 10, narrow = false, time = 0, last = 0, lost = false, dirty = true;
  let quality = 1;
  let previousTick = 0, lastMotion = 0, samples = 0, missed = 0;
  let refresh = 1000/60, lastAdjustment = -Infinity;
  const idleTicks: number[] = [];
  let viewportWidth = 0, pendingResize = false;
  const resize = (settled = false) => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    surface.measure(w,h);
    width = 10 * w / h;
    narrow = width < 7 || (w <= 700 && width < 10);
    const ratio = quality * Math.min(window.devicePixelRatio || 1, 1.6, Math.sqrt(1500000/(w*h)));
    const x = Math.round(w*ratio), y = Math.round(h*ratio);
    // A mobile toolbar can change height every tick of a swipe. Update
    // projection immediately and size the backing store once at rest.
    pendingResize = !settled && mobile.matches && viewportWidth === w;
    viewportWidth = w;
    if (!pendingResize && (renderer.domElement.width !== x || renderer.domElement.height !== y)) {
      renderer.setSize(x,y,false);
    }
    camera.right = width / 2;
    camera.left = -width / 2;
    camera.updateProjectionMatrix();
    dirty = true;
  };
  const observer = new ResizeObserver(()=>resize());
  let cursor = .5, gust = 0;
  const breeze = (event: PointerEvent) => {
    if (paused.current) return;
    cursor = (event.clientX / window.innerWidth + .17) / 1.34;
    gust = THREE.MathUtils.clamp(gust + (event.movementX - event.movementY) * .044, -4, 4);
  };
  window.addEventListener("pointermove", breeze, { passive: true });
  const cinemaChange = new MutationObserver(()=>{ dirty=true; });
  cinemaChange.observe(world,{attributes:true,attributeFilter:["data-cinema"]});
  observer.observe(host);
  resize();
  let first = true, lastProgress = -1, lastWindPhase = -1;
  // Render after Lenis and ScrollTrigger have advanced the camera this frame.
  function draw() {
    const now = performance.now();
    const elapsed = now - previousTick;
    previousTick = now;
    const loop = Number(main.style.getPropertyValue("--loop"));
    const rewind = smoothstep(loop,0,1);
    const p = Number.parseFloat(main.style.getPropertyValue("--journey")) || 0;
    const strength = mobile.matches && world.dataset.cinema==="false"
      ? 1-Number(main.style.getPropertyValue("--pass")) : 0;
    if (strength !== clearance.material.uniforms.strength.value) {
      clearance.material.uniforms.strength.value = strength;
      clearance.visible = strength > 0;
    }
    if (pendingResize && !loop && p === lastProgress && now-lastMotion>500) resize(true);
    if (texturesReady < 2 || lost || document.hidden || (!loop && paused.current && !dirty && p === lastProgress)) { last = now; return; }
    // Sample the display ticker before any idle draw is skipped. Never
    // reallocate the drawing buffer while the camera or replay is moving.
    const moving = loop > 0 || p !== lastProgress;
    if (elapsed >= 5 && elapsed < 100) {
      if (!moving && !dirty && now-lastMotion > 500) {
        idleTicks.push(elapsed);
        if (idleTicks.length === 60) {
          idleTicks.sort((a,b)=>a-b);
          refresh = idleTicks[10];
          idleTicks.length = 0;
        }
      }
      if (moving && !dirty && !paused.current && now-lastMotion < 100) {
        samples++;
        if (elapsed > Math.max(20,refresh*1.6)) missed++;
      }
    }
    if (moving || dirty) lastMotion = now;
    else if (now-lastMotion > 500) {
      if (samples >= 30 && now-lastAdjustment > 3000) {
        const change = missed > samples*.45 ? -.1 : missed < samples*.08 ? .1 : 0;
        const next = THREE.MathUtils.clamp(quality+change,.7,1);
        if (Math.abs(next-quality) > .001) { quality = next; lastAdjustment = now; resize(true); }
      }
      samples = missed = 0;
      if (!dirty && now-last < 31) return;
    }
    const dt = paused.current ? 0 : Math.min(.05, (now - (last || now)) / 1000);
    time += dt;
    last = now;

    const gather = smoothstep(p, .035, .21);
    const sweep = smoothstep(p, .242, .343);
    const approach = smoothstep(p, .348, .5);
    const distance = p * 8;
    const shot = fieldShot(distance);
    const retreat = shot.pull;
    const river = 1 - shot.wide;
    const returnHome = smoothstep(distance, 7.16, 7.62);
    const macro = approach * (1 - retreat);

    const windPhase = p-rewind;
    if (lastWindPhase >= 0 && dt) {
      gust = THREE.MathUtils.clamp(gust * Math.exp(-4 * dt) + (windPhase-lastWindPhase)*32, -4, 4);
    }
    lastWindPhase = windPhase;
    silk.animate(dt, windPhase, width, narrow, cursor, gust);
    veil.animate(time, p, width, narrow, rewind);
    passage.animate(time, p, width, gust);
    const fieldView = retreat * (1 - river);
    const crossing = crossingShot(distance);
    // Let the near hem overtake the distant bank, with both ends of the
    // loop at rest. The tracked petal stays in its own coordinate system.
    const slide = .045 * shot.lift - .062 * crossing.turn + .035 * Math.sin(Math.PI * gather);
    silk.mesh.position.x = width * slide;
    veil.mesh.position.x = width * slide * .54;
    silk.mesh.position.y = -2.45 * fieldView;
    veil.mesh.position.y = -3.15 * fieldView;
    leaves.animate(time, p, width, narrow, rewind);

    const sunset = smoothstep(p,.145,.236)*(1-smoothstep(p,.26,.35));
    key.color.setRGB(1,.87-.36*sunset,.73-.51*sunset);
    rim.color.setRGB(1-.55*sunset,.74,.65+.35*sunset);
    rim.intensity = 1.8 + sunset * 2.2 + macro * 1.15 + .7 * returnHome;
    key.position.x = -2 + 8*sunset + 3 * approach - 4 * retreat;
    // The opening stem drifts under the veil. The smaller bud behind it
    // becomes the macro subject, then recedes into the flowering bank.
    const [opening, bud] = lilies;
    const heroX = narrow ? .87 + gather * .23 : .815 - .066 * gather;
    const heroY = narrow ? .818 - .086 * gather : .875 - .072 * gather;
    opening.group.visible = sweep < 1 || loop > .32;
    if (opening.group.visible) {
      opening.group.position.set((heroX + .115*sunset + .51 * sweep - .5) * width, (.5 - heroY - .087*sunset - .58 * sweep) * 10, 2);
      opening.group.scale.setScalar((1-.29*sunset)*(narrow ? Math.min(width, 6) * .126 : Math.min(width * .073, 1.16)));
      if (!loop) opening.animate(.48 + .42 * gather, time, .15 * gather);
    }
    const tablet = !narrow && width < 12.5;
    const release = 1 - shot.wide;
    const closeX = narrow ? .598 : tablet ? .813 : .761;
    const closeY = narrow ? .306 : .605;
    const { follow, contact, bank } = silkShot(distance);
    const moveUp = smoothstep(distance, 2.64, 3.56);
    const moveIn = smoothstep(distance, 2.96, 3.59);

    const reappear = smoothstep(distance, 7.15, 7.57);
    const budX = narrow
      ? 1.24 - (1.24 - closeX) * moveIn + .502 * release - .405 * reappear
      : .635 + (closeX - .635) * approach + .059 * release + .21 * river * release - .27 * returnHome + (tablet ? .156 * (1 - approach) : 0);
    const budY = narrow
      ? 1.22 - (1.22 - closeY) * moveUp + .83 * release - .83 * smoothstep(p, .777, .903)
      : .971 - (.971 - closeY) * approach + .204 * release + .571 * river * release - .755 * returnHome;
    const mobileSize = Math.min(width, 5.85) * (.123 + lerp(.051, .064, retreat) * macro + .021 * returnHome);
    const desktopSize = Math.min(width * (tablet ? .069 : .077), 1.35)
      * (.47 + 1.20 * macro + .426 * retreat - .38 * river + .79 * returnHome);
    bud.group.position.set((budX - .5) * width, (.5 - budY) * 10, 1.66 + 1.84 * approach * (1 - release));
    const size = narrow ? mobileSize : desktopSize;
    const closeSize = narrow ? Math.min(width,5.85)*.174 : Math.min(width*(tablet ? .069 : .077),1.35)*1.67;
    const fieldSize = lerp(closeSize * shot.lens, size, release) / shot.zoom;
    bud.group.scale.setScalar(distance < 4 ? size : distance < 5 ? closeSize : fieldSize);
    // The final bloom grows out of the watch rather than entering from off screen.
    if (distance > 7) {
      const unfold = smoothstep(distance,7.48,8);
      bud.group.scale.multiplyScalar(1-smoothstep(distance,7,7.22)+unfold);
      bud.group.position.x += width * (.045*unfold - .09*(1-unfold)*smoothstep(distance,7.22,7.58));
      bud.group.position.y -= narrow ? .29*unfold : .65*unfold;
    }
    const open = smoothstep(distance, 3.46, 4.02);
    const bloom = lerp(.16, 1, open) - .70 * smoothstep(p, .734, .818) + .70 * smoothstep(distance, 7.55, 8);
    bud.group.visible = bud.group.scale.x > .0001;
    if (!loop && bud.group.visible) bud.animate(bloom, time, -.24 + .86 * approach - .37 * follow + .42 * retreat - 1.16 * returnHome);
    // Carry the same bloom down to the small second stem on the cover.
    if (loop > 0) {
      const drift = smoothstep(loop,.04,.94);
      const lift = Math.sin(Math.PI*drift);
      const coverSize = narrow ? Math.min(width,5.85)*.123 : Math.min(width*(tablet ? .069 : .077),1.35)*.47;
      bud.group.position.x = lerp(bud.group.position.x, (narrow ? .74 : .135+(tablet ? .156 : 0))*width,drift)-.09*width*lift;
      bud.group.position.y = lerp(bud.group.position.y,narrow ? -7.2 : -4.71,drift)+.65*lift;
      bud.group.scale.setScalar(lerp(bud.group.scale.x,coverSize,drift));
      bud.animate(1-.84*drift,time,lerp(-.12,-.24,drift));
      opening.group.position.set((narrow ? .37 : .315)*width,narrow ? -3.18 : -3.75,2);
      opening.group.scale.multiplyScalar(smoothstep(loop,.32,.94));
      if (opening.group.visible) opening.animate(.48,time,0);
      rim.intensity -= .7*rewind;
      key.position.x += rewind;
    }
    // The local throat moves with the flower's bend, scale and rotation.
    bud.group.localToWorld(veil.bud.set(0, .32, 0));
    const swing = Math.sin(1.37*time + (distance-3)*6);
    veil.bend.copy(veil.bud);
    veil.bend.x -= width * (narrow ? .18 : .23);
    veil.bend.y += 1.55 + .52*swing;
    veil.bend.z += 1.7;
    // Bank along the hem, then bring the point of contact toward frame centre.
    // Zoom around the moving subject so the push never crops the bud.
    const { gust: updraft, sweep: crosswind } = riverShot(distance);
    const zoom = (1 + .78*crossing.close) * shot.zoom * (1 + (narrow ? .24 : .34) * follow + .15 * updraft);
    const aimX = lerp(veil.bend.x, veil.bud.x, contact);
    const aimY = lerp(veil.bend.y, veil.bud.y, contact);
    camera.position.x = follow * aimX * (narrow ? .82 : .72);
    camera.position.y = follow * (aimY * .64 + (narrow ? .42 : -.46)) - .52 * bank;
    rim.intensity += follow * contact * 1.45 + fieldView * 1.25;
    key.position.x += 3.8 * bank;
    camera.rotation.z = bank * (narrow ? .105 : .18);
    if (distance >= 4 && shot.wide > 0) {
      // Place the meadow around the original stem. Solve the camera centre
      // from its desired framing instead of sliding a second flower into view.
      const startX = closeX - .5;
      const startY = .5 - closeY;
      const endX = narrow ? .307 : .298;
      const endY = narrow ? .138 : -.245;
      const span = 1 / shot.lens;
      const frameX = lerp(startX,endX,retreat) - .095 * shot.lift;
      const frameY = lerp(startY,endY,retreat) - .036 * shot.lift;
      const lock = shot.wide;
      camera.position.x += (startX - frameX / shot.zoom) * width * lock;
      camera.position.y += (startY - frameY / shot.zoom) * 10 * lock;
      camera.rotation.z += .048 * shot.lift;
      field.mesh.position.set((startX-endX*span)*width*lock,(startY-endY*span)*10*lock,0);
      field.mesh.scale.set(lerp(1,span,lock),lerp(1,span,lock),1);
      foreground.position.set(camera.position.x,camera.position.y,0);
      foreground.scale.set(1/shot.zoom,1/shot.zoom,1);
    } else {
      field.mesh.position.set(0,0,0);
      field.mesh.scale.setScalar(1);
      foreground.position.set(0,0,0);
      foreground.scale.setScalar(1);
    }
    const clothScale = 1-.06*(1-shot.zoom)*fieldView;
    silk.mesh.scale.setScalar(clothScale);
    veil.mesh.scale.setScalar(clothScale);
    silk.mesh.position.x -= .08*camera.position.x*shot.zoom*fieldView;
    veil.mesh.position.x -= .045*camera.position.x*shot.zoom*fieldView;
    // The opening stem has already passed behind the lens. Reuse its rig
    // as a close bank flower, passing the frame edge on the way to the water.
    if (distance > 4.25 && distance < 5.62) {
      const enter = smoothstep(distance,4.25,4.96);
      const exit = smoothstep(distance,5,5.62);
      const x = .5 + (narrow ? .48 : .22)*(1-enter) - (narrow ? .035 : .055)*enter + .24*exit;
      const y = (narrow ? -.72 : -4.58) - 3.8*(1-enter) - 4.5*exit;
      opening.group.visible = true;
      opening.group.position.set(camera.position.x+x*width/shot.zoom,camera.position.y+y/shot.zoom,6);
      opening.group.scale.setScalar((narrow ? .52 : 1.06)*(1+.4*exit)/shot.zoom
        * smoothstep(enter,0,.32) * (1-smoothstep(exit,.72,1)));
      opening.animate(.87,time,-1.25+.29*enter);
    }
    // Follow the crosswind, then level out above the water before contact.
    camera.rotation.z += .074 * crosswind;
    camera.position.x += (.044 * updraft + .04 * crosswind)*width/shot.zoom;
    camera.position.y += (narrow ? .68 : .36)*updraft/shot.zoom;
    field.animate(time, width, narrow, shot, camera, zoom);
    // Let the stalk disappear into the bank as the camera rises.
    bud.stem.scale.y = 1 - (narrow ? .94 : .62) * fieldView;
    bud.group.localToWorld(launch.set(.36,.44,.28));
    foreground.worldToLocal(launch);
    falling.animate(time,distance,width,narrow,launch);
    if (crossing.close > 0) {
      // Dolly toward the petal as it moves upstream. Keep its projected
      // centre locked to the same coordinates as the wake and clock.
      const focus = falling.mesh.position;
      camera.position.x = focus.x*(1-1/zoom) + width*.085*crossing.turn;
      camera.position.y = focus.y*(1-1/zoom) + 1.42*crossing.close;
      focus.x += width*.085*crossing.turn;
      focus.y += 1.42*crossing.close;
      rim.intensity += crossing.close;
    }
    if (camera.zoom !== zoom) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
    surface.animate(distance,time,width,narrow,dirty || p !== lastProgress);
    renderer.render(scene, camera);
    lastProgress = p;
    dirty = false;
    if (first) {
      host.classList.add("is-ready");
      first = false;
      // Prepare materials for later chapters before they enter the frame.
      void renderer.compileAsync(scene, camera);
    }
  }
  const contextLost = (event: Event) => { event.preventDefault(); lost = true; host.classList.remove("is-ready"); };
  const contextRestored = () => { lost = false; dirty = true; first = true; };
  renderer.domElement.addEventListener("webglcontextlost", contextLost);
  renderer.domElement.addEventListener("webglcontextrestored", contextRestored);
  gsap.ticker.add(draw);
  return () => {
    gsap.ticker.remove(draw);
    observer.disconnect();
    cinemaChange.disconnect();
    window.removeEventListener("pointermove", breeze);
    renderer.domElement.removeEventListener("webglcontextlost", contextLost);
    renderer.domElement.removeEventListener("webglcontextrestored", contextRestored);
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      if (object instanceof THREE.InstancedMesh) object.dispose();
      object.geometry.dispose();
      object.material.dispose();
    });
    surface.reflection.dispose();
    surface.figure.dispose();
    weave.dispose();
    petal.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    host.classList.remove("is-ready");
  };
}

export default function LivingScene({ paused }: { paused: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(paused);
  useEffect(() => { pausedRef.current = paused; }, [paused]);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let cleanup: (() => void) | undefined;
    const update = () => {
      cleanup?.();
      cleanup = preference.matches ? undefined : createScene(container, pausedRef);
    };
    preference.addEventListener("change", update);
    update();
    return () => {
      preference.removeEventListener("change", update);
      cleanup?.();
    };
  }, []);
  return <div ref={host} className="living-scene" aria-hidden="true" />;
}
