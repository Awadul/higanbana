"use client";

import { useEffect, useRef } from "react";
import { arc, smooth, waterPoint } from "./camera";

function drawWake(ctx:CanvasRenderingContext2D, width:number, height:number, top:number, chapter:number, time:number, narrow:boolean) {
  const strength = smooth(5.91,6,chapter)*(1-smooth(7.14,7.56,chapter));
  if (!strength) return;
  const {x,y} = waterPoint(chapter,narrow);
  const travel = arc(chapter,6,6.52,7);
  ctx.save();
  ctx.translate(x*width,y*height-top);
  const unit = Math.min(width,height) / 400;
  const shadow = ctx.createRadialGradient(0,0,0,0,0,47*unit);
  shadow.addColorStop(0,"#712c29");
  shadow.addColorStop(1,"rgba(81,35,37,0)");
  ctx.save();
  ctx.translate(0,8*unit);
  ctx.scale(1,.24);
  ctx.globalAlpha = strength * .64;
  ctx.fillStyle = shadow;
  ctx.fillRect(-50*unit,-50*unit,100*unit,100*unit);
  ctx.restore();
  ctx.scale(1,.17+.18*travel);
  const size = Math.min(width,height)*(.24+.32*travel);
  for(let i=0;i<7;i++){
    const age = (time*.16+i/7+chapter-6)%1;
    const r = size*(.06+age);
    ctx.globalAlpha = strength*Math.sin(Math.PI*age)*.86;
    ctx.beginPath();
    for(let j=0;j<=160;j++) {
      const a = j*Math.PI/80;
      const ripple = Math.sin(17*a+time)*.8+Math.cos(29*a-time*2)*.55;
      ctx.lineTo(Math.cos(a)*(r+ripple),Math.sin(a)*(r+ripple*3));
    }
    ctx.strokeStyle = "rgba(37,44,55,.83)";
    ctx.lineWidth = 2.4*unit;
    ctx.stroke();
    ctx.translate(0,-3*unit);
    ctx.strokeStyle = "#fff6e3";
    ctx.lineWidth = 1.8*unit;
    ctx.stroke();
    ctx.translate(0,3*unit);
  }
  ctx.restore();
}

// Sample the live valley crop in horizontal strips. Small changes of slope
// move distant reflections less than the water close to the camera.
export function River({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const hold = useRef(paused);
  useEffect(()=>{ hold.current = paused; },[paused]);
  useEffect(() => {
    const canvas = ref.current!;
    const scene = canvas.closest("main")!;
    const image = scene.querySelector<HTMLImageElement>(".valley img")!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let frame = 0, last = 0, t = 0;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const render = (now: number) => {
      frame = requestAnimationFrame(render);
      if (document.hidden || now-last < 42) return;
      const dt = Math.min(60, now-last);
      last = now;
      const p = Number(scene.style.getPropertyValue("--journey"));
      if (!image.naturalWidth || p < .62 || p > .99 || reduced.matches) return;
      if (!hold.current) t += dt / 1000;
      const w = Math.min(1280, innerWidth*devicePixelRatio), h = Math.round(w * canvas.clientHeight / innerWidth);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const rect = image.getBoundingClientRect();
      const scale = Math.max(rect.width/image.naturalWidth, rect.height/image.naturalHeight);
      const sw = innerWidth/scale;
      const sx = image.naturalWidth/2 - (rect.left+rect.width/2)/scale;
      const top = canvas.getBoundingClientRect().top;
      const sy = image.naturalHeight/2 + (top-rect.top-rect.height/2)/scale;
      const glide = arc(p*8,6,6.46,7.15);
      ctx.clearRect(0,0,w,h);
      for(let y=0;y<h;y+=2) {
        const d = y/h;
        const wave = Math.sin(y*.57+t*2)+Math.cos(y*.18-t*1.6)+Math.sin(y*1.76-t*.7);
        const offset = (wave*4+Math.sin(d*50+t)*4)*d*(1+glide);
        ctx.drawImage(image,sx+offset,sy-d*sw*h/w*.54+offset*.24,sw,4,0,y,w,2);
        if(wave>1.3) {
          ctx.fillStyle = "rgba(255,235,199,.36)";
          ctx.fillRect(w*(.68+.03*Math.sin(y*74)) + offset, y, d*wave*w*.045, 1);
        }
      }
      const narrow = innerWidth/innerHeight<.7 || (innerWidth<=700 && innerWidth<innerHeight);
      drawWake(ctx,w,innerHeight*w/innerWidth,top*w/innerWidth,p*8,t,narrow);
    };
    frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
  },[]);
  return <canvas className="river" ref={ref} />;
}

function Wheel({teeth, radius, speed}: {teeth:number; radius:number; speed:number}) {
  const pitch = 360/teeth;
  return <g style={{transform:"rotate(calc(var(--angle) * "+speed+"))"}}>
    <circle r={radius-4} stroke="url(#brass)" strokeWidth="7"/>
    {Array.from({length:teeth},(_,i)=>
      <path key={i} transform={"rotate("+i*pitch+")"} d={"M-2 "+(1-radius)+"l.6 -5h2.8l.6 5"} fill="#ba8752" stroke="#674428" strokeWidth=".45"/>)}
    {Array.from({length:6},(_,i)=>
      <path key={i} transform={"rotate("+i*60+")"} d={"M-5 0L-2 "+(6-radius)+"h4L5 0Z"} fill="url(#brass)" stroke="#765139" strokeWidth=".6"/>)}
    <circle r="10" fill="url(#brass)" stroke="#3d231d"/>
    <circle r="5" fill="#392424" stroke="#ffe8be"/>
  </g>;
}

export function Clock() {
  const roman = "XII I II III IV V VI VII VIII IX X XI".split(" ");
  return <div className="dial">
    <svg viewBox="-200 -200 400 400" fill="none" stroke="currentColor">
      <defs>
        <linearGradient id="brass" x2=".82" y2="1">
          {["#563423","#d39458","#fff0c8","#906039","#4b2e23","#dfa766","#fff5d5","#70452e"].map((color,i)=>
            <stop key={color} offset={i/7} stopColor={color}/>)}
        </linearGradient>
        <radialGradient id="enamel" cx=".4" cy=".32" r=".7">
          <stop stopColor="#fffaf0"/><stop offset=".76" stopColor="#e9d8bd"/><stop offset="1" stopColor="#9b6946"/>
        </radialGradient>
      </defs>
      <g style={{opacity:"var(--approach)"}}>
        <circle r="193" fill="url(#enamel)" stroke="url(#brass)" strokeWidth="13"/>
        <circle r="184" stroke="#50352c" strokeWidth=".8"/>
        <circle r="148" stroke="url(#brass)" strokeWidth="3"/>
        <circle r="114" fill="#271c1a" stroke="url(#brass)" strokeWidth="6"/>
        <circle r="104" stroke="#966743" strokeDasharray=".6 2" strokeWidth="7"/>
        <g transform="translate(-61 44)"><Wheel radius={28} teeth={20} speed={-1.6}/></g>
        <g transform="translate(48 -65)"><Wheel radius={34} teeth={24} speed={-4/3}/></g>
        <g transform="translate(54 50)"><Wheel radius={25} teeth={18} speed={-16/9}/></g>
        <g className="watch-balance" stroke="url(#brass)">
          <circle cx="48" cy="-65" r="20" strokeWidth="2"/>
          <path d="M28 -65H68" strokeWidth="3"/>
          <circle cx="48" cy="-65" r="4" fill="#8a1815"/>
        </g>
        <Wheel radius={45} teeth={32} speed={1}/>
        <circle r="119" stroke="#946741"/>
        <circle r="125" stroke="#aa805e" strokeWidth="2" strokeDasharray=".6 3.327"/>
      </g>
      <circle r="197" strokeWidth=".6" />
      <circle r="188" strokeWidth="2" strokeDasharray=".6 3.337" />
      <circle r="150" strokeWidth=".4" />
      <g className="escapement" stroke="#81231e">
        <circle r="141" strokeDasharray="1 13.765" strokeWidth="6"/>
        <circle r="134" strokeWidth=".6"/>
        <path d="M0 -134 A134 134 0 0 1 134 0" strokeWidth="2"/>
        <circle cy="-134" r="3" fill="#ad211b"/>
      </g>
      <g className="numbers">
        {roman.map((n,i)=><g key={n} transform={`rotate(${i*30})`}>
          <path d="M0 -196v12" />
          <text y="-162" textAnchor="middle" fill="currentColor" stroke="none">{n}</text>
        </g>)}
      </g>
    </svg>
    <span className="hand short"/><span className="hand long"/><span className="pin"/>
  </div>;
}

// Two independently filtered streams of noise for wind and moving water.
export function wind() {
  const audio = new AudioContext();
  const noise = audio.createBuffer(1, audio.sampleRate*8, audio.sampleRate);
  const channel = noise.getChannelData(0);
  for(let i=0;i<channel.length;i++) channel[i] = Math.random()*2-1;
  const source = audio.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  function layer(hz: number, rate: number, depth: number) {
    const filter = audio.createBiquadFilter(), level = audio.createGain();
    filter.type = "bandpass";
    filter.frequency.value = hz;
    const breeze = audio.createOscillator(), amount = audio.createGain();
    breeze.frequency.value = rate;
    amount.gain.value = depth;
    breeze.connect(amount).connect(filter.frequency);
    breeze.start();
    level.gain.value = 0;
    source.connect(filter).connect(level).connect(audio.destination);
    return level.gain;
  }
  const low = layer(230,.093,98), high = layer(1460,.28,440);
  source.start();
  return {
    audio,
    change(chapter: number) {
      low.setTargetAtTime(chapter===3 ? .31 : .16,audio.currentTime,.55);
      high.setTargetAtTime(chapter===6 || chapter===7 ? .085 : .012,audio.currentTime,.6);
    }
  };
}
