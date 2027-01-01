"use client";

import { useEffect, useRef } from "react";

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
      const w = Math.min(1050, innerWidth), h = Math.round(w * canvas.clientHeight / innerWidth);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const rect = image.getBoundingClientRect();
      const scale = Math.max(rect.width/image.naturalWidth, rect.height/image.naturalHeight);
      const sw = innerWidth/scale;
      const sx = image.naturalWidth/2 - (rect.left+rect.width/2)/scale;
      const sy = image.naturalHeight/2 + (canvas.getBoundingClientRect().top-rect.top-rect.height/2)/scale;
      for(let y=0;y<h;y+=2) {
        const d = y/h;
        const wave = Math.sin(y*.57+t*2)+Math.cos(y*.18-t*1.6)+Math.sin(y*1.76-t*.7);
        const offset = (wave*5+Math.sin(d*50+t)*4)*d;
        ctx.drawImage(image,sx+offset,sy-d*sw*h/w*.74+offset,sw,3,0,y,w,2);
        if(wave>1.3) {
          ctx.fillStyle = "rgba(255,235,199,.36)";
          ctx.fillRect(w*(.68+.03*Math.sin(y*74)) + offset, y, d*wave*w*.045, 1);
        }
      }
    };
    frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
  },[]);
  return <canvas className="river" ref={ref} />;
}

export function Clock() {
  const roman = "XII I II III IV V VI VII VIII IX X XI".split(" ");
  return <div className="dial">
    <svg viewBox="-200 -200 400 400" fill="none" stroke="currentColor">
      <circle r="197" strokeWidth=".6" />
      <circle r="188" strokeWidth="2" strokeDasharray=".6 3.337" />
      <circle r="150" strokeWidth=".4" />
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
