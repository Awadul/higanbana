"use client";

import Image from "next/image";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import LivingScene from "./living-scene";
import { Clock, River, wind } from "./atmosphere";
import { chapters, number } from "./chapters";

gsap.registerPlugin(ScrollTrigger, useGSAP);

// Each row is a camera stop. The same portrait and valley persist throughout.
const shots = [
  // portrait scale, x, y, image opacity, valley scale, y, haze, night, reflection, clock angle
  [1,0,0,1,1.22,0,1,0,0,0],
  [1.32,5,4,1,1.31,-2,.93,0,0,108],
  [1.14,10,-3,.86,1.17,-5,.56,.14,0,420],
  [1.87,14,-28,.48,1.25,-8,.14,.94,0,690],
  [2.26,27,-43,.08,1.45,-11,.12,.87,0,730],
  [1.48,18,-15,.025,1.15,-7,.16,.68,0,790],
  [.76,5,0,0,1.03,-9,.15,.06,.94,850],
  [.38,6,5,.96,1,-11,.33,0,.65,955],
  [.86,1,3,0,1.07,-12,.74,0,0,14],
];

export default function JourneyMotion() {
  const stage = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const sound = useRef<ReturnType<typeof wind> | null>(null);
  const [paused,setPaused] = useState(false);
  const [current,setCurrent] = useState(0);
  const [listening,setListening] = useState(false);
  const [cinema,setCinema] = useState(false);

  useEffect(()=>{
    const escape = (e:KeyboardEvent) => { if(e.key==="Escape") setCinema(false); };
    window.addEventListener("keydown",escape);
    return () => {
      window.removeEventListener("keydown",escape);
      void sound.current?.audio.close();
      sound.current=null;
    };
  },[]);
  useEffect(()=>{ sound.current?.change(current); },[current,listening]);
  function toggleSound() {
    const s = sound.current ??= wind();
    if(listening) void s.audio.suspend();
    else void s.audio.resume();
    setListening(!listening);
  }

  useGSAP(()=>{
    const world = stage.current!;
    const main = world.closest("main")!;
    const acts = Array.from(main.querySelectorAll<HTMLElement>(".act"));
    const media = gsap.matchMedia();
    const last = acts.length-1;
    media.add({reduce:"(prefers-reduced-motion: reduce)",all:"all"}, context=>{
      const reduced = context.conditions?.reduce;
      const tl = gsap.timeline({paused:true,defaults:{duration:1,ease:"sine.inOut"}});
      shots.forEach(([scale,xPercent,yPercent,opacity,zoom,pan,haze,night,reflection,angle],i)=>{
        if (!i) return;
        const at=i-1;
        tl.to(".portrait",{scale,xPercent,yPercent},at)
          .to(".portrait img",{opacity},at)
          .to(".hair",{opacity:i<3 ? .8 : 0},at)
          .to(".ash",{opacity:i===7 ? 1 : 0},at)
          .to(".valley",{scale:zoom,yPercent:pan},at)
          .to(".haze",{opacity:haze},at)
          .to(".night",{opacity:night},at)
          .to(".river",{opacity:reflection},at)
          .to(".dial",{"--angle":angle+"deg","--hour":(i===8 ? 90 : 206+angle/12)+"deg",opacity:[1,1,.95,.48,.1,0,0,0,.82][i]},at)
          .to(".dial svg",{opacity:[.12,.34,.48,.7,.5,0,0,0,.88][i]},at)
          .to(".numbers",{opacity:i===8?1:0},at)
          .to(".mist",{opacity:[1,1,.96,.04,.05,.12,.88,1,1][i]},at)
          .to(".dusk",{opacity:[0,0,.22,.11,.08,.28,.7,.28,0][i]},at)
          .to(".sun",{opacity:[0,0,.74,.05,0,.62,.9,.57,0][i],yPercent:i*14},at);
      });
      const cursor = {value:0};
      function paint() {
        const p = cursor.value;
        const chapter = Math.round(p);
        main.style.setProperty("--read",String(p/last));
        main.style.setProperty("--journey",String(p/last));
        main.classList.toggle("after-dark",!reduced && p>2.48 && p<5.43);
        world.classList.toggle("crossing",!reduced && p>=6);
        world.classList.toggle("meadow",!reduced && p>4.5 && p<6);
        setCurrent(chapter);
        if (!reduced) {
          tl.time(p);
          acts.forEach((act,i)=>{
            const delta=i-p;
            act.style.opacity = String(gsap.utils.clamp(0,1,(.68-Math.abs(delta))*2.45));
          });
        }
      }
      const move = gsap.quickTo(cursor,"value",{duration:.36,ease:"power2.out",onUpdate:paint});
      function update(scroll:number,instant=false) {
        const i = Math.max(0,acts.findLastIndex(a=>a.offsetTop<=scroll));
        const start = acts[i].offsetTop;
        const p = i===last ? last : i+Math.max(0,(scroll-start)/(acts[i+1].offsetTop-start));
        if (instant || reduced) {cursor.value=p;paint();}
        else move(p);
      }
      ScrollTrigger.create({trigger:main,start:"top top",end:"bottom bottom",
        onUpdate:self=>update(self.scroll()),onRefresh:self=>update(self.scroll(),true)});
      update(window.scrollY,true);
      return ()=>{
        acts.forEach(a=>a.style.removeProperty("opacity"));
        main.classList.remove("after-dark");
        world.classList.remove("crossing","meadow");
      };
    });
    return ()=>media.revert();
  },{scope:stage});

  return <>
    <div className="world" ref={stage} aria-hidden="true" data-paused={paused} data-cinema={cinema}>
      <div className="valley"><Image src="/other-shore.png" alt="" fill preload sizes="120vw"/></div>
      <River paused={paused}/>
      <div className="haze"/>
      <div className="sun"/>
      <div className="dusk"/>
      <div className="portrait">
        <Image src="/red-spider-lily.jpg" alt="" fill preload unoptimized/>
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
    <header>
      <a href="#top" className="brand"><Image src="/mon.svg" alt="" width="43" height="43"/>Higanbana</a>
      <button className="chapters" aria-haspopup="dialog" onClick={()=>menu.current?.showModal()}>Chapters <span aria-hidden="true"/></button>
    </header>
    <nav className="track" aria-label="Story progress">
      <span>{number(current)}</span>
      <div>{chapters.map(([id,title],i)=><a key={id} href={"#"+id} aria-current={i===current?"step":undefined} aria-label={title} title={title}/>)}</div>
      <span>{number(chapters.length-1)}</span>
    </nav>
    <div className="controls">
      <button className="playback" aria-pressed={paused} aria-label={paused?"Play animation":"Pause animation"} onClick={()=>setPaused(!paused)}>
        <svg width="44" height="44" viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="22.5" stroke="currentColor" strokeWidth=".8" fill="none"/>
          <path fill="currentColor" d={paused?"M20 17L31 24 20 31Z":"M19.5 18h2.5v12h-2.5zM26 18h2.5v12H26z"}/>
        </svg>
      </button>
      <button className="sound" aria-label={listening?"Mute ambience":"Play ambience"} title="Wind and water" aria-pressed={listening} onClick={toggleSound}>
        {[5,12,19,10,15,6].map((h,i)=><i key={i} style={{height:listening?h:i%2?7:3,animationDelay:-i*.18+"s"}}/>)}
      </button>
      <button className="cinema" title="Cinematic view" aria-pressed={cinema} aria-label={cinema?"Restore story":"Hide text and navigation"} onClick={()=>setCinema(!cinema)}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d={cinema?"M2 8h6V2m8 0v6h6M2 16h6v6m8 0v-6h6":"M3 9V4h6m6 0h6v5M3 15v5h6m6 0h6v-5"}/>
        </svg>
      </button>
    </div>
    <dialog ref={menu} aria-label="Chapters" onClick={e=>{if(e.target===menu.current)menu.current?.close();}}>
      <nav>
        <svg className="dialog-clock" viewBox="-100 -100 200 200" stroke="currentColor" fill="none" aria-hidden="true">
          <circle r="98" strokeWidth=".5"/><circle r="92" strokeDasharray=".6 4.217" strokeWidth="5"/>
          <circle r="73" strokeWidth=".35"/><path d="M-59 31L0 0V-90"/><circle r="2" fill="currentColor"/>
        </svg>
        <button onClick={()=>menu.current?.close()} aria-label="Close chapters">×</button>
        {chapters.map(([id,title],i)=><a key={id} href={"#"+id} aria-current={current===i?"step":undefined} onClick={()=>menu.current?.close()}>
          <small>{number(i)}</small>{title}
        </a>)}
      </nav>
    </dialog>
  </>;
}
