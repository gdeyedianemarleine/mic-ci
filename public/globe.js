import {geoOrthographic,geoPath,geoGraticule10} from './assets/cartography.js';

const africa=new Set([12,24,72,108,120,132,140,148,174,175,178,180,204,226,231,232,262,266,270,288,324,384,404,426,430,434,450,454,466,478,480,504,508,516,562,566,624,638,646,654,678,686,690,694,706,710,716,728,729,732,748,768,788,800,818,834,854,894]);
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>x<.5?4*clamp(x)**3:1-4*(1-clamp(x))**3;
export function flight(seconds){
  const t=seconds%24;
  if(t<9){
    const remaining=(1-t/9)**3;
    return {scale:1-.9*clamp(1-t/5.5)**3,lon:18-500*remaining,lat:4+20*remaining,
      gold:ease((t-6.2)/2.4),opacity:clamp(t/1.2)};
  }
  if(t<17)return {scale:1,lon:18+.55*(t-9),lat:4+.8*Math.sin((t-9)/2),gold:1,opacity:1};
  const departure=(t-17)/4.5,progress=ease(departure);
  return {scale:1-.9*progress,lon:22.4+120*progress,lat:4+14*progress,
    gold:1-ease(departure*1.6),opacity:1-ease((departure-.55)/.45)};
}
export async function mountGlobe(root){
  const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)return;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const proj=geoOrthographic().precision(.7);
  const trace=geoPath(proj,ctx),grid=geoGraticule10();
  const map=root.querySelector('.ci-fly');
  let focused=false;
  function focusMap(on){
    if(!map||focused===on)return;
    focused=on;

    root.classList.toggle('ci-close',on);
    map.inert=!on;
    if(!on)map.querySelector('.ci-popup').hidden=true;
  }
  if(map)map.inert=true;
  const data=await fetch('/assets/countries.json').then(r=>r.json());
  const countries=data.map(([id,shape])=>[id===384?2:africa.has(id)?1:0,shape]);
  const stars=Array.from({length:230},()=>[Math.random(),Math.random(),.25+Math.random()*1.25,Math.random()*6.28,.5+Math.random()*1.6]);
  let width,height,x,y,radius,small,visible=true,playing=!motion.matches;
  let time=playing?0:12,last=0,frame,offset=0,tilt=0,drag;
  const tour=map?.tour;
  let resume;
  function circle(a,b,r,fill,line){
    ctx.beginPath();ctx.arc(a,b,r,0,2*Math.PI);
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(line){ctx.strokeStyle=line;ctx.stroke()}
  }
  function gradient(r,dx,dy,inner,outer,colors){
    const g=ctx.createRadialGradient(x+r*dx,y+r*dy,r*inner,x,y,r*outer);
    for(const [fraction,color] of colors)g.addColorStop(fraction,color);
    return g;
  }
  function draw(){
    const span=tour?.duration||7;
    const phase=time%(17+span);
    const inMap=phase>=10&&phase<10+span;
    const travel=phase<10?phase:inMap?10+7*(phase-10)/span:phase-span+7;
    const {scale,lon,lat,gold,opacity}=flight(travel);
    focusMap(inMap&&!offset&&!tilt);
    if(focused)tour?.paint(phase-10);
    ctx.clearRect(0,0,width,height);
    const spread=1+(opacity>0?.22*scale:0);
    for(const [u,v,size,phase,speed] of stars){
      ctx.globalAlpha=.38+.47*Math.abs(Math.sin(phase+speed*time));
      circle(x+(u*width-x)*spread,y+(v*height-y)*spread,size,'white');
    }
    ctx.globalAlpha=1;
    if(opacity<.01)return;
    const r=radius*scale;
    proj.translate([x,y]).scale(r).rotate([-lon+offset,-lat+tilt]);
    ctx.globalAlpha=opacity*(small?.6:1);
    circle(x,y,r*1.45,gradient(r,0,0,.9,1.45,[[0,'rgba(90,150,255,'+(.38+.15*gold)+')'],[1,'#5a96ff00']]));
    circle(x,y,r,gradient(r,-.4,-.45,.1,1.05,[[0,'#2f67c0'],[.55,'#173a78'],[1,'#0a1f48']]));
    ctx.lineWidth=.7;ctx.strokeStyle='#ffffff1a';ctx.beginPath();trace(grid);ctx.stroke();
    const palette=['#4a76b4','rgb('+(84+110*gold)+','+(132+42*gold)+','+(196-90*gold)+')','#f38624'];
    ctx.lineWidth=.5;ctx.strokeStyle='#ffffff29';
    for(const [region,shape] of countries){
      ctx.beginPath();trace(shape);ctx.fillStyle=palette[region];ctx.fill();ctx.stroke();
    }
    ctx.lineWidth=1.6;
    circle(x,y,r,gradient(r,-.35,-.4,.25,1.04,[[0,'#02081800'],[1,'#02081873']]),'#8cbeff8c');
    if(gold>.35&&!focused){
      const city=proj([-4.02,5.35]),pulse=time*1.4%1;
      const strength=opacity*clamp((gold-.35)/.4);
      if(Math.cos((lon-offset+4.02)*Math.PI/180)>0){
        ctx.globalAlpha=strength*(1-pulse);ctx.lineWidth=1.4;
        circle(...city,3+pulse*r*.07,null,'white');
        ctx.globalAlpha=strength;circle(...city,Math.max(2,r*.012),'white');
      }
    }
    ctx.globalAlpha=1;
  }
  function size(){
    width=root.clientWidth;height=root.clientHeight;
    const ratio=Math.min(devicePixelRatio,2);
    canvas.width=width*ratio;canvas.height=height*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);
    small=width<=900;x=width*(small?.5:.74);y=height*.5;
    radius=small?Math.min(.44*width,.43*height):Math.min(.27*width,.46*height);
    draw();
  }
  function tick(now){
    if(now-last>=(small?32:15)){
      if(last)time+=Math.min(.1,(now-last)/1000);
      last=now;draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(frame);last=0;
    if(playing&&visible&&!document.hidden)frame=requestAnimationFrame(tick);
    else draw();
  }
  function continueAfter(ms){
    clearTimeout(resume);
    resume=setTimeout(()=>{
      if(drag||motion.matches)return;
      offset=tilt=0;playing=true;sync();
    },ms);
  }
  if(map){
    const pick=()=>{
      if(!tour)return;
      const begin=performance.now(),phase=time%(17+tour.duration)-10;
      playing=false;sync();clearTimeout(resume);
      function animate(now){
        if(!tour.selected)return;
        tour.paint(phase+(now-begin)/1000);
        if(now-begin<1600)requestAnimationFrame(animate);
      }
      requestAnimationFrame(animate);
    };
    map.addEventListener('mapfocus',pick);
    map.addEventListener('mapclose',()=>continueAfter(300));
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0)return;
    if(!focused)time=9;
    playing=false;sync();canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,offset,tilt};
  };
  canvas.onpointermove=e=>{
    if(!drag)return;
    offset=drag.offset+(e.clientX-drag.x)*90/radius;
    tilt=Math.max(-65,Math.min(65,drag.tilt-(e.clientY-drag.y)*90/radius));draw();
  };
  canvas.onlostpointercapture=()=>{drag=null;continueAfter(1600)};
  canvas.onkeydown=e=>{

    if(!e.key.startsWith('Arrow'))return;
    e.preventDefault();playing=false;time=9;continueAfter(1600);
    offset+=({ArrowLeft:-10,ArrowRight:10}[e.key]||0);
    tilt=Math.max(-65,Math.min(65,tilt+({ArrowUp:10,ArrowDown:-10}[e.key]||0)));sync();
  };
  motion.onchange=()=>{playing=!motion.matches;time=12;sync()};
  document.addEventListener('visibilitychange',sync);
  new ResizeObserver(size).observe(root);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(root);
  size();sync();
  if(tour)new ResizeObserver(()=>{if(focused)draw()}).observe(map);
}
