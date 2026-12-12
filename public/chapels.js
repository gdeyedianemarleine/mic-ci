// Orthographic 3D camera. The ground plane is geographic and z is altitude.
// The buildings are symbols, scaled independently from the map.
import {outline,project} from './locations.js';
import {esc} from './blocks.js';

const coast=new Path2D(outline);
const details=new Image();
details.src='/assets/ci-detail.svg';
const clamp=n=>Math.min(1,Math.max(0,n));
const ease=n=>{const t=clamp(n);return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;

function chapel(c,x,y,size,angle){
  const cos=Math.cos(angle),sin=Math.sin(angle);
  function vertex([a,b,z]){
    return [x+size*(a*cos-b*sin),y+size*((b*cos+a*sin)*.48-z*.88)];
  }
  const surfaces=[];
  function face(color,...vertices){
    const pts=vertices.map(vertex);
    const depth=vertices.reduce((sum,[a,b,z])=>sum+(b*cos+a*sin)*.88+z*.48,0)/pts.length;
    surfaces.push({depth,pts,color});
  }
  function tower(a,b,w,d,bottom,h,wall,shade,cap){
    const l=a-w,r=a+w,f=b+d,k=b-d;
    face(wall,[l,f,bottom],[r,f,bottom],[r,f,h],[l,f,h]);
    face(shade,[r,f,bottom],[r,k,bottom],[r,k,h],[r,f,h]);
    face(cap,[l,k,h],[l,f,h],[r,f,h],[r,k,h]);
  }
  c.save();c.translate(x,y);c.scale(1,.5);
  c.fillStyle='#05193266';c.beginPath();c.ellipse(-size*.15,0,size*1.36,size*.8,0,0,Math.PI*2);c.fill();c.restore();
  tower(0,0,.91,1.26,-.08,.04,'#d0a55c','#96613f','#ffdf95');
  tower(0,0,.72,1.06,.04,1.13,'#fff8e4','#e3be8d','#fcdfbc');
  face('#ffedca',[-.72,1.06,1.13],[0,1.06,1.76],[.72,1.06,1.13]);
  for(const side of [-1,1]){
    face(side===1?'#c54c29':'#ff9861',[0,-1.18,1.86],[side*.86,-1.18,1.08],[side*.86,1.18,1.08],[0,1.18,1.86]);
    for(const b of [-.68,0,.68])face('#334975',[.731,b-.12,.33],[.731,b+.12,.33],[.731,b+.12,.84],[.731,b,.99],[.731,b-.12,.84]);
  }
  tower(0,.92,.33,.37,.04,2.12,'#fff8e4','#edc489','#faecc2');
  const top=[0,.92,2.85];
  face('#ff9b4e',[-.42,1.37,2.11],[.42,1.37,2.11],top);
  face('#ba4322',[.42,1.37,2.11],[.42,.47,2.11],top);
  for(const [a,z] of [[.2,.04],[.13,1.5]]){
    const h=z+.52;
    face('#263454',[-a,1.31,z],[a,1.31,z],[a,1.31,h],[0,1.31,h+.11],[-a,1.31,h]);
  }
  tower(0,.92,.035,.04,2.8,3.47,'#ffde81','#f1a72f','#fff6ba');
  tower(0,.92,.22,.04,3.19,3.27,'#ffe698','#efb451','#fff9cc');
  for(const {pts,color} of surfaces.sort((a,b)=>a.depth-b.depth)){
    c.beginPath();pts.forEach(([u,v],i)=>i?c.lineTo(u,v):c.moveTo(u,v));c.closePath();
    c.fillStyle=color;c.fill();c.lineWidth=.4;c.strokeStyle=color;c.stroke();
  }
}

export function buildScene(root,entries){
  const all=entries.filter(e=>e.position).map(e=>{
    const [x,y]=project(e.position.lat,e.position.lon);
    return {e,x,y};
  }).sort((a,b)=>a.x-b.x);
  const canvas=root.querySelector('canvas'),c=canvas.getContext('2d');
  const hero=root.classList.contains('ci-fly');
  const caption=root.querySelector('.ci-caption');
  const popup=root.querySelector('.ci-popup');
  const hits=root.querySelector('.ci-hits');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const world={x:370,y:398,k:1};
  const groups=[];
  for(const item of all){
    const near=groups.find(g=>Math.hypot(g.x-item.x,g.y-item.y)<85);
    if(near)near.items.push(item);
    else groups.push({...item,items:[item]});
  }
  const stages=[{...world,caption:'Côte d’Ivoire',items:groups}];
  for(const group of groups){
    if(group.items.length>1){
      const xs=group.items.map(v=>v.x),ys=group.items.map(v=>v.y);
      const x=(Math.min(...xs)+Math.max(...xs))/2,y=(Math.min(...ys)+Math.max(...ys))/2;
      const k=Math.min(42,480/Math.max(1,Math.max(...xs)-Math.min(...xs)),680/Math.max(1,Math.max(...ys)-Math.min(...ys)));
      stages.push({x,y,k,caption:group.items.length+' églises proches',items:group.items});
    }
    for(const item of group.items){
      stages.push({...item,k:group.items.length===1?4:78,caption:item.e.city||item.e.title,items:[item],local:true});
    }
  }
  const duration=stages.length*3.45+1.7;
  let width=0,stage=-1,clock=0,origin=world,camera=world,started=0,selected=false;
  const title=item=>item.items?.length>1?item.items.length+' églises':item.e.city||item.e.title;
  function close(){
    selected=false;popup.hidden=true;stage=-1;root.dispatchEvent(new Event('mapclose'));paint(clock);
  }
  function choose(item){
    const nearby=item.items||all.filter(o=>o.x===item.x&&o.y===item.y);
    root.dispatchEvent(new Event('mapfocus'));
    const target=stages.findIndex(s=>s.local&&s.e===item.e);
    setStage(target,clock);
    selected=true;
    popup.querySelector('div').innerHTML=nearby.map(({e})=>`<a href="/eglises/${encodeURIComponent(e.slug)}"><b>${esc(e.title)} ↗</b><small>${e.position.approximate?'Centre de la localité · position approximative':'Coordonnées GPS'}</small></a>`).join('');
    popup.hidden=false;popup.querySelector('button').focus({preventScroll:true});
  }
  popup.querySelector('button').onclick=close;
  root.onkeydown=e=>{if(e.key==='Escape')close()};
  function setStage(n,now){
    origin=camera;started=now;stage=n;
    const scene=stages[n];
    caption.textContent=scene.local?'MIC-CI  ·  '+scene.caption:scene.caption+(n===0&&all.length?'  ·  '+all.length+' église'+(all.length===1?'':'s'):'');
    hits.replaceChildren();
    for(const item of scene.items){
      const b=document.createElement('button');
      b.type='button';b.className='ci-town';
      b.textContent=title(item);b.title=item.e.title;
      b.onclick=()=>choose(item);
      hits.append(b);
    }
  }
  function paint(t){
    clock=t;
    const n=motion.matches?0:Math.floor(t/3.45)%stages.length;
    if(!selected&&stage!==n)setStage(n,t);
    const scene=stages[stage],elapsed=t-started;
    const f=motion.matches?1:ease(elapsed/1.24);
    const k=1/mix(1/origin.k,1/scene.k,f);
    const x=mix(origin.x,scene.x,f),y=mix(origin.y,scene.y,f);
    camera={x,y,k};
    const w=canvas.clientWidth;
    if(!w)return;
    if(width!==w){width=w;canvas.width=canvas.height=Math.round(width*Math.min(2,devicePixelRatio))}
    const scale=canvas.width/800;
    const theta=motion.matches?0:.065*Math.sin(t*.49);
    const cs=Math.cos(theta),sn=Math.sin(theta);
    const pitch=.87-(k>1?.12*clamp((k-1)/4):0);
    const cx=400,cy=420+clamp((k-1)/3)*40;
    const point=(a,b)=>[cx+k*(cs*(a-x)-sn*(b-y)),cy+pitch*k*(sn*(a-x)+cs*(b-y))];
    c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,800,800);
    const gradient=c.createLinearGradient(60,20,720,780);
    gradient.addColorStop(0,'#397dae');gradient.addColorStop(.64,'#184776');gradient.addColorStop(1,'#0a2549');
    const [tx,ty]=point(0,0);
    c.save();
    c.transform(k*cs,k*sn*pitch,-k*sn,k*cs*pitch,tx,ty);
    c.fillStyle='#091b35';
    c.save();c.translate(sn*20/k,cs*20/k);c.fill(coast);c.restore();
    c.fillStyle=gradient;c.fill(coast);
    c.lineWidth=3/k;c.strokeStyle='#f2c36d';c.stroke(coast);
    c.clip(coast);
    if(details.complete&&details.naturalWidth)c.drawImage(details,0,0,800,800);
    c.strokeStyle='#9bcfff23';c.lineWidth=1/k;c.beginPath();
    const step=80/Math.pow(2,Math.round(Math.log2(k)));
    for(let i=Math.floor((x-850/k)/step)*step;i<x+850/k;i+=step){c.moveTo(i,0);c.lineTo(i,800)}
    for(let i=Math.floor((y-850/k)/step)*step;i<y+850/k;i+=step){c.moveTo(0,i);c.lineTo(800,i)}
    c.stroke();c.restore();
    const big=scene.local;
    const labels=[];
    const items=scene.items.map((item,i)=>({item,i,p:point(item.x,item.y)})).sort((a,b)=>a.p[1]-b.p[1]);
    for(const {item,i,p:[a,b]} of items){
      const btn=hits.children[i];
      const rise=motion.matches?1:ease((elapsed-(stage ? .72 : .1)-Math.min(.7,i*.035))/.45);
      const unit=(big?50:stage?16:23)*rise;
      if(unit>.1){
        c.beginPath();c.ellipse(a,b,unit*1.65,unit*.78,theta,0,Math.PI*2);
        c.strokeStyle='#ffdc87';c.lineWidth=2;c.stroke();
        chapel(c,a,b,unit,-.54+(motion.matches?0:.18*Math.sin(t*1.15)));
      }
      const compact=stage>0&&!big;
      const side=compact?(a<400?-1:1):0;
      let u=side?400+side*247:Math.max(158,Math.min(642,a)),v=clamp((b+(compact?-10:36))/800)*800;
      v=Math.min(750,Math.max(50,v));
      if(side){
        const prev=labels.findLast(o=>o.side===side);
        if(prev)v=Math.min(756,Math.max(prev.v+68,v));
        labels.push({side,v});
        c.globalAlpha=rise;c.beginPath();c.moveTo(a,b-8);c.lineTo(u,v);c.strokeStyle='#ffdd91';c.lineWidth=1.5;c.stroke();c.globalAlpha=1;
      }
      btn.style.left=u/8+'%';btn.style.top=v/8+'%';
      btn.style.opacity=rise;btn.style.pointerEvents=rise>.5?'auto':'none';
      btn.tabIndex=rise>.5?0:-1;
    }
  }
  root.tour={duration,paint,close,get selected(){return selected}};
  if(!hero){
    let last=0,id=0,time=0;
    const loop=now=>{
      if(!last||now-last>=32){
        if(last)time+=Math.min(.1,(now-last)/1000);
        last=now;paint(time);
      }
      id=requestAnimationFrame(loop);
    };
    const observer=new IntersectionObserver(([entry])=>{
      cancelAnimationFrame(id);last=0;
      if(entry.isIntersecting)id=requestAnimationFrame(loop);
    });
    observer.observe(root);
    root.stopTour=()=>{observer.disconnect();cancelAnimationFrame(id)};
    const list=root.closest('.ci-network').querySelector('.ci-index');
    list.innerHTML=all.map(({e})=>'<button type="button">'+esc(e.city||e.title)+'</button>').join('');
    [...list.children].forEach((b,i)=>b.onclick=()=>choose(all[i]));
  }
  paint(0);
}
