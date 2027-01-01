"use client";

import Image from "next/image";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { arc, cameraAt, smooth } from "./camera";
import SilkCursor from "./silk-cursor";
import LivingScene from "./living-scene";
import { Clock } from "./atmosphere";
import { chapters, number } from "./chapters";

gsap.registerPlugin(ScrollTrigger, useGSAP);

// The sky, valley and river are lit independently from the foreground.
const light = [
  // portrait, haze, night
  [1,1,0], [.26,.84,0], [1,.15,.02],
  [.48,.14,.94], [.08,.12,.87], [0,.16,.68],
  [0,.15,.06], [0,.33,0], [0,.74,0],
];

export default function JourneyMotion() {
  const stage = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const sound = useRef<HTMLAudioElement>(null);
  const [paused,setPaused] = useState(false);
  const [current,setCurrent] = useState(0);
  const [listening,setListening] = useState(false);
  const [soundError,setSoundError] = useState(false);
  const [cinema,setCinema] = useState(false);

  useEffect(()=>{
    const escape = (e:KeyboardEvent) => { if(e.key==="Escape") setCinema(false); };
    window.addEventListener("keydown",escape);
    return () => {
      window.removeEventListener("keydown",escape);
    };
  },[]);
  async function toggleSound() {
    const player = sound.current;
    if (!player) return;
    if (!player.paused) {
      player.pause();
      return;
    }
    setSoundError(false);
    if (player.error) player.load();
    try {
      await player.play();
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setSoundError(true);
    }
  }

  useGSAP(()=>{
    const world = stage.current!;
    const main = world.closest("main")!;
    const acts = Array.from(main.querySelectorAll<HTMLElement>(".act"));
    const panels = acts.map(act=>act.querySelector<HTMLElement>(".shot")!);
    const portrait = world.querySelector<HTMLElement>(".portrait")!;
    const figure = world.querySelector<HTMLElement>(".homecoming")!;
    const valley = world.querySelector<HTMLElement>(".valley")!;
    const fog = world.querySelector<HTMLElement>(".fog")!;
    const sun = world.querySelector<HTMLElement>(".sun")!;
    const dial = world.querySelector<HTMLElement>(".dial")!;
    const media = gsap.matchMedia();
    const last = acts.length-1;
    media.add({reduce:"(prefers-reduced-motion: reduce)",all:"all"}, context=>{
      const reduced = context.conditions?.reduce;
      const tl = gsap.timeline({paused:true,defaults:{duration:1,ease:"sine.inOut"}});
      light.forEach(([opacity,haze,night],i)=>{
        if (!i) return;
        const at=i-1;
        tl.to(".portrait-art",{opacity},at)
          .to(".hair",{opacity:i<3 ? .8 : 0},at)
          .to(".ash",{opacity:i===7 ? 1 : 0,duration:i===7 ? .22:1},at+(i===7 ? .78:0))
          .to(".haze",{opacity:haze},at)
          .to(".night",{opacity:night},at)
          .to(".dial",{opacity:[1,1,0,.48,.1,0,0,.55,.88][i],duration:i===7 ? .18:1},at+(i===7 ? .82:0))
          .to(".clock-face",{opacity:[.12,1,.48,.7,.5,0,0,.86,.88][i]},at)
          .to(".numbers",{opacity:i===8||i===1?1:0},at)
          .to(".mist",{opacity:[1,1,.9,.04,.05,.12,.72,.87,1][i]},at)
          .to(".dusk",{opacity:[0,0,.22,.11,.08,.28,.7,.28,0][i]},at)
          .to(".sun",{opacity:[0,0,1,.05,0,.52,.14,0,0][i],duration:i===7 ? .48:1},at);
      });

      // One extra interval beyond the scroll range returns to the cover.
      tl.to(".numbers",{opacity:0,duration:.46},8.12)
        .to(".clock-face",{opacity:.12,duration:.52},8.32)
        .to(".portrait-art",{opacity:1,duration:.48},8.33)
        .to(".hair",{opacity:.8,duration:.36},8.55)
        .to(".haze",{opacity:1,duration:.72},8.16);
      let replay: gsap.core.Tween | undefined;
      const lenis = reduced ? null : new Lenis({
        // Lenis damps by elapsed time. Reach half the wheel distance in ~68ms.
        lerp:.17, smoothWheel:true, syncTouch:false,
        prevent:node=>node===menu.current,
        virtualScroll:()=>!menu.current?.open,
      });
      // Lenis advances before GSAP's timeline and the WebGL draw on each refresh.
      let pendingPose: number | undefined;
      const tick = (seconds:number)=>{
        lenis?.raf(seconds*1000);
        if (pendingPose !== undefined && !replay) {
          paint(pendingPose);
          pendingPose = undefined;
        }
      };
      if (lenis) {
        main.classList.add("scroll-scene");
        gsap.ticker.add(tick,false,true);
        lenis.on("scroll",()=>ScrollTrigger.update());
      }
      const dialog = menu.current!;
      const trigger = main.querySelector<HTMLButtonElement>("header .chapters")!;
      const closeButton = dialog.querySelector("button")!;
      let pending: HTMLElement | null = null;
      function restart() {
        if (!lenis || replay) return;
        lenis.stop();
        pendingPose = undefined;
        const clock = {t:0};
        const start = Number(main.style.getPropertyValue("--journey"))*last;
        const settle = Math.min(.07,Math.max(0,last-start)*.25);
        const from = cameraAt(last), to = cameraAt(0);
        const mix = gsap.utils.interpolate;
        const render = () => {
          if (clock.t < settle) return paint(mix(start,last,1-(1-clock.t/settle)**2));
          const t = (clock.t-settle)/(1-settle);
          const turn = smooth(0,.94,t), push = arc(t,0,.435,1);
          const reveal = smooth(.27,.65,t);
          tl.time(last+t);
          main.style.setProperty("--loop",String(t));
          main.style.setProperty("--pass",String(push));
          // Reset the marker out of sight, without implying a reverse journey.
          track.style.opacity = String(1-smooth(0,.22,t)+smooth(.68,.95,t));
          main.style.setProperty("--read",t>.46 ? "0":"1");
          world.style.setProperty("--turn",String(1-turn));
          world.style.setProperty("--approach",String(.65*push));
          world.style.setProperty("--sun-travel",String(1-turn));
          world.classList.toggle("crossing",t<.32);
          dial.classList.toggle("winding",push>0);
          dial.style.setProperty("--enamel",String(1-reveal));
          world.classList.add("replaying");
          dial.style.setProperty("--angle",(14+346*turn+5*(1-Math.exp(-45*t))*(1-turn))+"deg");
          dial.style.setProperty("--hour",(90+116*turn)+"deg");
          dial.style.opacity = String(.77+.23*smooth(0,.3,t));
          dial.style.transform = "none";
          portrait.style.transform = "translate3d("+((1-turn)*from.x-14*push)+"%,"+((1-turn)*from.y-2*push)+"%,0) rotate("+(-6*push)+"deg) scale("+(mix(from.scale,to.scale,turn)+.66*push)+")";
          valley.style.transform = "translate3d("+(from.pan*(1-turn)-4*push)+"%,"+(from.tilt*(1-turn))+"%,0) scale("+(mix(from.zoom,to.zoom,turn)+.2*push)+")";
          showAct(acts[last],1-smooth(0,.25,t));
          showAct(acts[0],smooth(.63,.97,t));
          panels[0].style.transform = "translateY("+(4*(1-smooth(.62,1,t)))+"svh)";
          if (t>.46 && active!==0) { active=0; setCurrent(0); }
        };
        replay = gsap.to(clock,{t:1,duration:2.55,ease:"none",onUpdate:render,onComplete:()=>{
          replay=undefined;
          track.style.opacity = "";
          main.style.removeProperty("--loop");
          world.classList.remove("replaying"); dial.style.removeProperty("--enamel");
          lenis.scrollTo(0,{immediate:true,force:true});
          lenis.start();
          paint(0);
          history.replaceState(null,"","#top");
          acts[0].querySelector("a")?.focus({preventScroll:true});
        }});
      }
      function visit(target: HTMLElement) {
        if (replay) replay.progress(1);
        const hash = "#"+target.id;
        if (location.hash!==hash) history.pushState(null,"",hash);
        if (!lenis) return target.scrollIntoView({behavior:"instant"});
        const screens = Math.abs(target.offsetTop-window.scrollY) / window.innerHeight;
        lenis.scrollTo(target,{duration:Math.min(1.65,.48+.23*screens),
          easing:t=>t*t*(3-2*t)+.55*t*(1-t)**2});
      }
      function finishClose() {
        dialog.close();
        lenis?.start();
        if (pending) visit(pending);
        pending = null;
      }
      // A single playhead lets Escape reverse even a partially opened panel.
      const drawer = gsap.timeline({paused:true,onReverseComplete:finishClose})
        .fromTo(trigger,{opacity:1},{opacity:0,duration:.12},0)
        .fromTo(closeButton,{opacity:0},{opacity:1,duration:.12},0)
        .fromTo(closeButton.querySelector("b"),{opacity:0,y:5},{opacity:1,y:0,duration:.24,ease:"power2.out"},.14)
        .fromTo(closeButton.querySelectorAll("i"),
          {y:i=>i ? 4 : -4,rotation:0},
          {y:0,rotation:i=>i ? -45 : 45,duration:.34,ease:"power2.inOut"},.09)
        .fromTo(dialog.querySelector(".scrim"),{opacity:0},{opacity:1,duration:.52,ease:"sine.inOut"},0)
        .fromTo(dialog.querySelector(".chapter-panel"),{xPercent:101},{xPercent:0,duration:.58,ease:"power2.inOut"},0)
        .fromTo(dialog.querySelector(".dialog-clock"),{rotate:-28},{rotate:0,duration:.56,ease:"power2.out"},.1)
        .fromTo(dialog.querySelectorAll("a"),{x:22,opacity:0},{x:0,opacity:1,duration:.26,stagger:.024,ease:"power2.out"},.2);
      function openMenu() {
        replay?.progress(1);
        pending = null;
        lenis?.stop();
        if (!dialog.open) dialog.showModal();
        if (reduced) drawer.progress(1).pause();
        else drawer.timeScale(1).play();
      }
      function closeMenu() {
        if (!dialog.open) return;
        if (reduced || drawer.progress()===0) {
          drawer.pause(0,true);
          finishClose();
        } else drawer.timeScale(1.35).reverse();
      }
      function cancelMenu(event: Event) {
        event.preventDefault();
        closeMenu();
      }
      function navigate(event:MouseEvent){
        if (event.target===dialog) return closeMenu();
        if (event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href^="#"]');
        if (!link || !link.hash) return;
        const target = document.getElementById(link.hash.slice(1));
        if (!target || !main.contains(target)) return;
        if (dialog.contains(link)) {
          event.preventDefault();
          pending = target;
          closeMenu();
        } else if (lenis) {
          event.preventDefault();
          if (target===main && acts[last].contains(link)) restart();
          else visit(target);
        }
      }
      trigger.addEventListener("click",openMenu);
      closeButton.addEventListener("click",closeMenu);
      dialog.addEventListener("cancel",cancelMenu);
      main.addEventListener("click",navigate);
      if (dialog.open) openMenu();
      let offsets = acts.map(a=>a.offsetTop);
      // Map the nine marks to the measured chapter positions, including
      // chapters taller than the viewport. Dragging bypasses wheel inertia.
      const track = main.querySelector<HTMLElement>(".track")!;
      const rail = track.querySelector<HTMLElement>("div")!;
      function resumeFromCover() {
        if (replay && !acts[0].inert) replay.progress(1);
      }
      window.addEventListener("wheel",resumeFromCover,{capture:true,passive:true});
      window.addEventListener("touchmove",resumeFromCover,{capture:true,passive:true});
      let startY = 0, dragged = false;
      function grab(e:PointerEvent) {
        if (!lenis || e.button !== 0 || e.pointerType !== "mouse" || rail.clientHeight <= 48) return;
        replay?.progress(1);
        startY = e.clientY;
        dragged = false;
        (e.target as Element).setPointerCapture(e.pointerId);
      }
      function scrub(e:PointerEvent) {
        if (!(e.target as Element).hasPointerCapture(e.pointerId) || !lenis) return;
        if (!dragged && Math.abs(e.clientY-startY)<3) return;
        dragged = true;
        rail.classList.add("scrubbing");
        const rect = rail.getBoundingClientRect();
        const pos = last * Math.max(0, Math.min(1, (e.clientY-rect.top)/rect.height));
        const i = Math.min(last-1,Math.floor(pos));
        lenis.scrollTo(offsets[i]+(offsets[i+1]-offsets[i])*(pos-i),{immediate:true});
      }
      function release() { rail.classList.remove("scrubbing"); }
      function suppressClick(e:MouseEvent) {
        if (dragged && e.detail) e.preventDefault();
        dragged = false;
      }
      rail.addEventListener("pointerdown",grab);
      rail.addEventListener("pointermove",scrub);
      rail.addEventListener("lostpointercapture",release);
      rail.addEventListener("click",suppressClick);
      function measure(){
        rail.style.setProperty("--rail-height",rail.clientHeight+"px");
        const w = world.clientWidth, h = world.clientHeight;
        const pw = portrait.offsetWidth, ph = portrait.offsetHeight;
        return {w,h,pw,ph,side:figure.offsetWidth,fx:figure.offsetLeft,fy:figure.offsetTop,sunSize:sun.offsetWidth,sunLeft:sun.offsetLeft,sunTop:sun.offsetTop,left:portrait.offsetLeft,top:portrait.offsetTop,
          narrow:w/h<.7 || (w<=700 && w<h)};
      }
      let box = measure();
      let active = -1;
      function showAct(act:HTMLElement,opacity:number) {
        if (act.inert !== (opacity < .1)) act.inert = opacity < .1;
        act.style.opacity = String(opacity);
        act.style.pointerEvents = opacity < .1 ? "none" : "";
      }
      function paint(p:number) {
        const chapter = Math.round(p);
        main.style.setProperty("--read",String(p/last));
        main.style.setProperty("--journey",String(p/last));
        if (chapter !== active) { setCurrent(chapter); active = chapter; }
        if (reduced) return;
        const {scale,x,y,roll,zoom,pan,tilt,angle,approach,equinox} = cameraAt(p);
        // Separate the moving mist from the distant terrain. These offsets
        // taper away at the opening and closing clock frames.
        const depth = smooth(.1,1.8,p)*(1-smooth(6.9,8,p));
        fog.style.translate = (pan*1.35*depth)+"% "+((tilt+5)*.8*depth)+"%";
        fog.style.opacity = String(.24+.19*arc(p,3.2,4,4.95)+.24*arc(p,5.25,6.42,7.3));
        const phase = p - Math.floor(p);
        const pass = smooth(.14,.48,Math.min(phase,1-phase));
        const dark = smooth(2.31,2.67,p)*(1-smooth(5.31,5.67,p));
        main.style.setProperty("--dark",String(dark));
        main.style.setProperty("--pass",String(pass));
        world.style.setProperty("--approach",String(approach));
        world.style.setProperty("--equinox",String(equinox));
        world.style.setProperty("--sun-travel",String(smooth(1.18,1.97,p)));
        world.style.setProperty("--eclipse",String(.58*arc(p,1.17,1.55,1.91)));
        const reveal = smooth(1.08,1.63,p)*(1-smooth(2.2,2.69,p));
        world.style.setProperty("--backdrop",String(1-reveal));
        world.style.setProperty("--turn",String(smooth(.12,1.7,p)));
        world.classList.toggle("crossing", p>=5.6);
        portrait.style.transform = "translate3d("+x+"%,"+y+"%,0) rotate("+roll+"deg) scale("+scale+")";
        valley.style.transform = "translate3d("+pan+"%,"+tilt+"%,0) scale("+zoom+")";
        dial.classList.toggle("winding",approach>0);
        dial.style.setProperty("--angle",angle+"deg");
        if (p<=0 || p>=2.8) {
          sun.style.removeProperty("--sun-x");
          sun.style.removeProperty("--sun-y");
        }
        if (p>0 && p<2.8) {
          // Project the spindle onto the sun's path, independent of portrait aspect.
          const {w,h,pw,ph,left,top,narrow} = box;
          const lock = smooth(0,.82,p)*(1-smooth(2.06,2.8,p));
          const pull = smooth(1.09,1.96,p);
          const cx = w*((narrow ? .62:.735) + (narrow ? .12:.07)*pull);
          const cy = h*((narrow ? .266:.485) - (narrow ? .076:.21)*pull);
          const {sunLeft,sunTop,sunSize} = box;
          const release = smooth(2.12,2.8,p);
          sun.style.setProperty("--sun-x",((cx-sunLeft-sunSize/2)*(1-release))+"px");
          sun.style.setProperty("--sun-y",((cy-sunTop-sunSize/2)*(1-release)+release*sunSize*1.12*p/last)+"px");
          const rad = roll*Math.PI/180;
          const dx = (cx-left-pw*(.39+x/100))/scale;
          const dy = (cy-top-ph*(.28+y/100))/scale;
          const tx = (dx*Math.cos(rad)+dy*Math.sin(rad)-pw*.11)*lock;
          const ty = (dy*Math.cos(rad)-dx*Math.sin(rad)-pw*.395+ph*.213)*lock;
          const diameter = narrow ? Math.min(w*.95,h*.44) : Math.min(w*.55,h*.94);
          const size = 1+lock*(diameter*(1-.71*pull)/(.79*pw*scale)-1);
          const bank = approach*(22-46*smooth(.68,1.59,p));
          dial.style.transform = "translate3d("+tx+"px,"+ty+"px,0) perspective("+pw*1.65+"px) rotateY("+bank+"deg) rotateX("+(-11*approach)+"deg) scale("+size+")";
        } else if (p>=5.6) {
          // Register the spindle to the painted pocket watch, then move both
          // toward the resting dial centre in viewport coordinates.
          const {pw,ph,left,top,side,fx,fy} = box;
          const land = smooth(6.39,7,p);
          const push = smooth(7,7.68,p);
          const open = smooth(7.38,7.9,p);
          const travel = smooth(7,7.84,p);
          const magnification = .66+.34*land+3.8*push;
          const ox = left+pw*(.39+x/100), oy = top+ph*(.28+y/100);
          const rad = roll*Math.PI/180, c=Math.cos(rad), s=Math.sin(rad);
          const u = pw*.11, v = pw*.395-ph*.213;
          const watchX = fx-side*.2, watchY = fy+side*.22;
          const mx = (ox+scale*(u*c-v*s)-watchX)*travel;
          const my = (oy+scale*(u*s+v*c)-watchY)*travel+side*.06*(1-land);
          figure.style.transform = "translate3d("+mx+"px,"+my+"px,0) scale("+magnification+")";
          figure.style.opacity = String(land*(1-smooth(7.49,7.79,p)));
          const dx = (watchX+mx-ox)/scale, dy = (watchY+my-oy)/scale;
          const tx = dx*c+dy*s-u, ty = dy*c-dx*s-v;
          const ratio = .029*side*magnification/(.79*pw*scale);
          const size = ratio+(1-ratio)*open;
          dial.style.transform = "translate3d("+tx+"px,"+ty+"px,0) rotate("+(-roll)+"deg) scale("+size+")";
          dial.style.setProperty("--hands",String(smooth(7.32,7.52,p)));
        } else {
          dial.style.transform = "";
          dial.style.removeProperty("--hands");
        }
        const hour = 206+angle/12;
        dial.style.setProperty("--hour",(hour+(90-hour)*smooth(7,8,p))+"deg");
        tl.time(Math.floor(p)+smooth(0,1,phase));
        if (p<5.6) figure.style.opacity = "0";
        if (p>=5.6) dial.style.opacity = String(smooth(7.22,7.42,p)*(1-.23*smooth(7.67,8,p)));
        acts.forEach((act,i)=>{
          const delta = i-p;
          const opacity = 1-smooth(.14,.5,Math.abs(delta));
          if (!opacity && act.style.opacity==="0" && act.inert) return;
          showAct(act,opacity);
          // Keep the anchors in document flow. Only move their fixed titles.
          panels[i].style.transform = opacity > 0
            ? "translate3d("+(delta*3)+"vw,"+(delta*14)+"svh,0)" : "";
        });
      }
      function update(scroll:number) {
        if (replay) return;
        const i = Math.max(0,offsets.findLastIndex(top=>top<=scroll));
        const start = offsets[i];
        const p = i===last ? last : i+Math.max(0,(scroll-start)/(offsets[i+1]-start));
        if (lenis) pendingPose = p;
        else paint(p);
      }
      ScrollTrigger.create({trigger:main,start:"top top",end:"bottom bottom",
        onUpdate:self=>update(self.scroll()),onRefresh:self=>{box=measure();offsets=acts.map(a=>a.offsetTop);update(self.scroll());}});
      update(window.scrollY);
      if (pendingPose !== undefined) paint(pendingPose);
      return ()=>{
        replay?.kill();
        window.removeEventListener("wheel",resumeFromCover,true);
        window.removeEventListener("touchmove",resumeFromCover,true);
        track.style.opacity = "";
        rail.style.removeProperty("--rail-height");
        main.style.removeProperty("--loop");
        world.classList.remove("replaying"); dial.style.removeProperty("--enamel");
        rail.removeEventListener("pointerdown",grab);
        rail.removeEventListener("pointermove",scrub);
        rail.removeEventListener("lostpointercapture",release);
        rail.removeEventListener("click",suppressClick);
        release();
        trigger.removeEventListener("click",openMenu);
        closeButton.removeEventListener("click",closeMenu);
        dialog.removeEventListener("cancel",cancelMenu);
        main.removeEventListener("click",navigate);
        main.classList.remove("scroll-scene");
        gsap.ticker.remove(tick);
        lenis?.destroy();
        acts.forEach((a,i)=>{a.inert=false;a.style.opacity="";panels[i].style.transform="";a.style.pointerEvents="";});
        main.style.removeProperty("--dark");
        main.style.removeProperty("--pass");
        figure.style.transform = figure.style.opacity = "";
        fog.style.translate = fog.style.opacity = "";
        portrait.style.transform = valley.style.transform = "";
        sun.style.removeProperty("--sun-x");
        sun.style.removeProperty("--sun-y");
        dial.classList.remove("winding");
        dial.style.removeProperty("--angle");
        dial.style.removeProperty("--hour");
        dial.style.removeProperty("--hands");
        dial.style.transform = "";
        for(const name of ["approach","equinox","sun-travel","eclipse","backdrop","turn"]) world.style.removeProperty("--"+name);
        world.classList.remove("crossing");
      };
    });
    return ()=>media.revert();
  },{scope:stage});

  return <>
    <div className="world" ref={stage} aria-hidden="true" data-paused={paused} data-cinema={cinema}>
      <div className="valley"><Image src="/other-shore.png" alt="" fill preload sizes="120vw"/></div>
      <div className="haze"/>
      <div className="sun"/>
      <div className="dusk"/>
      <div className="daybreak"/>
      <div className="horizon"/>
      <div className="homecoming"><Image src="/homecoming.png" alt="" fill unoptimized loading="eager"/></div>
      <div className="portrait">
        <div className="portrait-art">
          <Image src="/red-spider-lily.jpg" alt="" fill preload unoptimized/>
        </div>
        <svg className="hair" viewBox="0 0 734 1068" fill="none" stroke="#181820">
          {Array.from({length:12},(_,i)=><path key={i} style={{animationDelay:-i*.61+"s"}} opacity=".55"
            d={`M281 226 Q342 ${274+i*3} 401 ${249+i*2} T${492+i*5} ${264+i*4} Q576 ${360-i*5} 613 ${235-i*9}`} strokeWidth={i%3===0?1.8:.7}/>)}
        </svg>
        <Clock/>
      </div>
      <div className="ash">{Array.from({length:58},(_,i)=>
        <span key={i} style={{"--dx":(8+i*7%30)+"vw","--dy":(-5-i*13%38)+"vh",animationDelay:-i*.37+"s"} as CSSProperties}/>)}</div>
      <div className="mist"/>
      <div className="night"/>
      <div className="fog"/>
      <LivingScene paused={paused}/>
      <div className="grain"/>
    </div>
    <SilkCursor paused={paused}/>
    <header>
      <a href="#top" className="brand"><Image src="/mon.svg" alt="" width="43" height="43"/>Higanbana</a>
      <button className="chapters" aria-haspopup="dialog">Chapters <span aria-hidden="true"/></button>
    </header>
    <nav className="track" aria-label="Story progress">
      <span>{number(current)}</span>
      <div>{chapters.map(([id,title],i)=><a key={id} href={"#"+id} aria-current={i===current?"step":undefined} aria-label={title} draggable={false}><span aria-hidden="true">{number(i)}　{title}</span></a>)}
        <svg className="spindle" aria-hidden="true" viewBox="-12 -24 24 48">
          <path d="M0 -23Q1 -7 7 0Q1 7 0 23Q-1 7 -7 0Q-1 -7 0 -23Z" fill="#c6261c" stroke="#ffe0ac" strokeWidth=".85"/>
          <circle r="2.1" fill="#ffdeb4"/>
        </svg>
      </div>
      <span>{number(chapters.length-1)}</span>
    </nav>
    <div className="controls">
      <button className="playback" aria-pressed={paused} aria-label={paused?"Play animation":"Pause animation"} onClick={()=>setPaused(!paused)}>
        <svg width="44" height="44" viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="22.5" stroke="currentColor" strokeWidth=".8" fill="none"/>
          <path fill="currentColor" d={paused?"M20 17L31 24 20 31Z":"M19.5 18h2.5v12h-2.5zM26 18h2.5v12H26z"}/>
        </svg>
      </button>
      <audio ref={sound} src="/anju-higanbana.mp3" preload="none" loop
        onPlay={()=>setListening(true)} onPause={()=>setListening(false)}
        onError={()=>{ setListening(false); setSoundError(true); }}/>
      <button className="sound" aria-label={soundError?"Retry music":listening?"Pause music":"Play music"}
        title={soundError?"Music unavailable. Retry":"AnJu — HIGANBANA"} aria-pressed={listening} onClick={toggleSound}>
        {[5,12,19,10,15,6].map((h,i)=><i key={i} style={{height:listening?h:i%2?7:3,animationDelay:-i*.18+"s"}}/>)}
      </button>
      <button className="cinema" title="Cinematic view" aria-pressed={cinema} aria-label={cinema?"Restore story":"Hide text and navigation"} onClick={()=>setCinema(!cinema)}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d={cinema?"M2 8h6V2m8 0v6h6M2 16h6v6m8 0v-6h6":"M3 9V4h6m6 0h6v5M3 15v5h6m6 0h6v-5"}/>
        </svg>
      </button>
    </div>
    <dialog ref={menu} aria-label="Chapters">
      <div className="scrim"/>
      <button className="chapters chapters-close" aria-label="Close chapters">
        <b>Close</b><span aria-hidden="true"><i/><i/></span>
      </button>
      <div className="chapter-panel">
        <div className="chapter-list">
          <nav>
            <svg className="dialog-clock" viewBox="-100 -100 200 200" stroke="currentColor" fill="none" aria-hidden="true">
              <circle r="98" strokeWidth=".5"/><circle r="92" strokeDasharray=".6 4.217" strokeWidth="5"/>
              <circle r="73" strokeWidth=".35"/><path d="M-59 31L0 0V-90"/><circle r="2" fill="currentColor"/>
            </svg>
            {chapters.map(([id,title],i)=><a key={id} href={"#"+id} aria-current={current===i?"step":undefined}>
              <small>{number(i)}</small>{title}
            </a>)}
          </nav>
        </div>
      </div>
    </dialog>
  </>;
}
