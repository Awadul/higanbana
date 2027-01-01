"use client";

import { memo } from "react";

function Wheel({teeth, radius, speed, x=0, y=0}: {teeth:number; radius:number; speed:number; x?:number; y?:number}) {
  // A single compound path per material keeps the rotating layer small.
  function repeat(points: number[][], count: number) {
    return Array.from({length:count},(_,i)=>{
      const theta = 2*Math.PI*i/count, c = Math.cos(theta), s = Math.sin(theta);
      return "M"+points.map(([u,v])=>
        (u*c-v*s).toFixed(3)+" "+(u*s+v*c).toFixed(3)).join("L")+"Z";
    }).join("");
  }
  const r = radius+5;
  return <svg className="gear" viewBox={[-r,-r,2*r,2*r].join(" ")} fill="none"
    style={{left:(50+(x-r)/4)+"%",top:(50+(y-r)/4)+"%",width:r/2+"%",
      transform:"rotate(calc(var(--angle) * "+speed+"))"}}>
    <circle r={radius-4} stroke="url(#brass)" strokeWidth="7"/>
    <path d={repeat([[-2,1-radius],[-1.4,-4-radius],[1.4,-4-radius],[2,1-radius]],teeth)}
      fill="#ba8752" stroke="#674428" strokeWidth=".45"/>
    <path d={repeat([[-5,0],[-2,6-radius],[2,6-radius],[5,0]],6)}
      fill="url(#brass)" stroke="#765139" strokeWidth=".6"/>
    <circle r="10" fill="url(#brass)" stroke="#3d231d"/>
    <circle r="5" fill="#392424" stroke="#ffe8be"/>
  </svg>;
}

export const Clock = memo(function Clock() {
  const roman = "XII I II III IV V VI VII VIII IX X XI".split(" ");
  return <div className="dial">
    <div className="clock-face">
    <svg viewBox="-200 -200 400 400" fill="none" stroke="currentColor" style={{opacity:"var(--approach)"}}>
      <defs>
        <linearGradient id="brass" x2=".82" y2="1">
          {["#563423","#d39458","#fff0c8","#906039","#4b2e23","#dfa766","#fff5d5","#70452e"].map((color,i)=>
            <stop key={color} offset={i/7} stopColor={color}/>)}
        </linearGradient>
        <radialGradient id="enamel" cx=".4" cy=".32" r=".7">
          <stop stopColor="#fffaf0"/><stop offset=".76" stopColor="#e9d8bd"/><stop offset="1" stopColor="#9b6946"/>
        </radialGradient>
      </defs>
      <g>
        <circle r="193" fill="url(#enamel)" stroke="url(#brass)" strokeWidth="13"/>
        <circle r="184" stroke="#50352c" strokeWidth=".8"/>
        <circle r="148" stroke="url(#brass)" strokeWidth="3"/>
        <circle r="114" fill="#271c1a" stroke="url(#brass)" strokeWidth="6"/>
        <circle r="104" stroke="#966743" strokeDasharray=".6 2" strokeWidth="7"/>
        <circle r="119" stroke="#946741"/>
        <circle r="125" stroke="#aa805e" strokeWidth="2" strokeDasharray=".6 3.327"/>
      </g>
    </svg>
    <div className="movement">
        <Wheel x={-61} y={44} radius={28} teeth={20} speed={-1.6}/>
        <Wheel x={48} y={-65} radius={34} teeth={24} speed={-4/3}/>
        <Wheel x={54} y={50} radius={25} teeth={18} speed={-16/9}/>
        <svg viewBox="-200 -200 400 400" fill="none" className="watch-balance" stroke="url(#brass)">
          <circle cx="48" cy="-65" r="20" strokeWidth="2"/>
          <path d="M28 -65H68" strokeWidth="3"/>
          <circle cx="48" cy="-65" r="4" fill="#8a1815"/>
        </svg>
        <Wheel radius={45} teeth={32} speed={1}/>
    </div>
    <svg viewBox="-200 -200 400 400" fill="none" stroke="currentColor">
      <circle r="197" strokeWidth=".6" />
      <circle r="188" strokeWidth="2" strokeDasharray=".6 3.337" />
      <circle r="150" strokeWidth=".4" />
    </svg>
    <svg viewBox="-200 -200 400 400" fill="none" className="escapement" stroke="#81231e">
        <circle r="141" strokeDasharray="1 13.765" strokeWidth="6"/>
        <circle r="134" strokeWidth=".6"/>
        <path d="M0 -134 A134 134 0 0 1 134 0" strokeWidth="2"/>
        <circle cy="-134" r="3" fill="#ad211b"/>
    </svg>
    <svg viewBox="-200 -200 400 400" fill="none" stroke="currentColor" className="numbers">
        {roman.map((n,i)=><g key={n} transform={`rotate(${i*30})`}>
          <path d="M0 -196v12" />
          <text y="-162" textAnchor="middle" fill="currentColor" stroke="none">{n}</text>
        </g>)}
    </svg>
    </div>
    <span className="hand short"/><span className="hand long"/><span className="pin"/><span className="watch-glare"/>
  </div>;
});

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
