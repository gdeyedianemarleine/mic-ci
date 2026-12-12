const radians = Math.PI / 180;
const landPromise = fetch('/assets/land.json').then(response=>response.json()).catch(()=>[]);
const ivory = [-4.03,5.35];
const korea = [126.98,37.56];
const home = {longitude:34, latitude:13};

export function mountGlobe(root) {
  const canvas=root.querySelector('canvas');
  const ctx=canvas.getContext('2d');
  if (!ctx) return ()=>{};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let {longitude,latitude}=home;
  let anchor=home.longitude;
  let points=[], width=0, height=0, scale=1, frame, start, time=0, playing=!reduced, pointer=null, visible=true;
  const toggle=root.querySelector('[data-toggle-globe]');
  const reset=root.querySelector('[data-reset-globe]');
  const tags=[[ivory,root.querySelector('.globe-tag-ivory')],[korea,root.querySelector('.globe-tag-korea')]];
  const controller=new AbortController();
  const options={signal:controller.signal};
  function resize() {
    const box=canvas.getBoundingClientRect();
    scale=Math.min(devicePixelRatio,2);
    width=box.width;
    height=box.height;
    canvas.width=width*scale;
    canvas.height=height*scale;
    draw();
  }
  function draw() {
    if (!width || !height) return;
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,width,height);
    const cx=width*.5, cy=height*.478, radius=Math.min(width*.383,height*.401);
    const tilt=latitude*radians;
    const sinTilt=Math.sin(tilt);
    const cosTilt=Math.cos(tilt);

    function projection(lon,lat,alt=1) {
      const l=(lon-longitude)*radians;
      const p=lat*radians;
      const x=Math.cos(p)*Math.sin(l);
      const y=Math.sin(p);
      const z=Math.cos(p)*Math.cos(l);
      return [cx+radius*alt*x,cy-radius*alt*(y*cosTilt-z*sinTilt),z*cosTilt+y*sinTilt];
    }
    function circle(x,y,r) {ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);}
    function path(coords,stroke,lineWidth=1,frontOnly=true) {
      ctx.beginPath();
      let pen=false;
      for (const [lon,lat,alt] of coords) {
        const [x,y,z]=projection(lon,lat,alt);
        if (frontOnly && z<0) {pen=false;continue;}
        if (pen) ctx.lineTo(x,y);
        else ctx.moveTo(x,y);
        pen=true;
      }
      ctx.strokeStyle=stroke;
      ctx.lineWidth=lineWidth;
      ctx.stroke();
    }
    const halo=ctx.createRadialGradient(cx,cy,radius*.6,cx,cy,radius*1.35);
    halo.addColorStop(0,'rgba(76,155,119,.11)');
    halo.addColorStop(1,'rgba(30,100,74,0)');
    ctx.fillStyle=halo;
    ctx.fillRect(0,0,width,height);
    ctx.save();
    ctx.translate(cx,cy);
    ctx.rotate(-.35);
    ctx.setLineDash([2,6]);
    ctx.strokeStyle='rgba(151,206,172,.26)';
    ctx.beginPath();ctx.ellipse(0,0,radius*1.31,radius*.66,0,0,Math.PI*2);ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle='rgba(135,197,159,.15)';
    ctx.beginPath();ctx.ellipse(0,0,radius*1.18,radius*1.12,0,0,Math.PI*2);ctx.stroke();
    ctx.restore();
    const ocean=ctx.createRadialGradient(cx-radius*.32,cy-radius*.36,radius*.06,cx,cy,radius);
    ocean.addColorStop(0,'#275b46');
    ocean.addColorStop(.7,'#194536');
    ocean.addColorStop(1,'#10372c');
    circle(cx,cy,radius);
    ctx.fillStyle=ocean;ctx.fill();
    ctx.strokeStyle='rgba(163,218,180,.42)';ctx.lineWidth=1;ctx.stroke();
    for (let lat=-75;lat<=75;lat+=15) {
      path(Array.from({length:91},(_,i)=>[-180+i*4,lat]),'rgba(167,223,179,.14)',.7);
    }
    for (let lon=-180;lon<180;lon+=20) {
      path(Array.from({length:46},(_,i)=>[lon,-90+i*4]),'rgba(167,223,179,.14)',.7);
    }
    for (const [lon,lat] of points) {
      const [x,y,z]=projection(lon,lat);
      if (z<=0) continue;
      ctx.fillStyle=`rgba(159,216,172,${.14+z*.69})`;
      const size=Math.max(.6, radius*.0068)*(.55+z*.55);
      circle(x,y,size);
      ctx.fill();
    }
    function route(destination,lift,alpha) {
      const coords=Array.from({length:71},(_,i)=>{
        const t=i/70;
        return [ivory[0]+t*(destination[0]-ivory[0]),ivory[1]+t*(destination[1]-ivory[1])+12*Math.sin(t*Math.PI),1+lift*Math.sin(t*Math.PI)];
      });
      path(coords,`rgba(244,157,101,${alpha})`,1.35);
      const moving=coords[Math.floor((time%3400)/3400*70)];
      const [x,y,z]=projection(...moving);
      if (z>0) { circle(x,y,2.2);ctx.fillStyle='#f9cf9a';ctx.fill(); }
    }
    route(korea,.17,.94);
    route([-22,52],.13,.55);
    route([46,-18],.12,.43);
    for (const [lon,lat] of [ivory,korea,[-22,52],[46,-18]]) {
      const [x,y,z]=projection(lon,lat);
      if (z<0) continue;
      circle(x,y,9);ctx.fillStyle='rgba(249,150,91,.19)';ctx.fill();
      circle(x,y,4);ctx.fillStyle='#f7a46d';ctx.fill();
      circle(x,y,1.65);ctx.fillStyle='#fff3d7';ctx.fill();
    }
    for (const [coordinates,tag] of tags) {
      const [x,y,z]=projection(...coordinates);
      tag.hidden=z<=0;
      if (tag.hidden) continue;
      const offset=tag.classList.contains('globe-tag-ivory') ? -tag.offsetWidth+4 : 9;
      tag.style.left=`${Math.max(0,Math.min(width-tag.offsetWidth,x+offset))}px`;
      tag.style.top=`${y+13}px`;
    }
  }
  function tick(now) {
    frame=null;
    if (!playing || !visible) {start=undefined;return;}
    if (start!=null && !pointer) {
      const step=Math.min(32,now-start);
      time+=step;longitude=anchor+7*Math.sin(time/5300);
    }
    start=now;draw();frame=requestAnimationFrame(tick);
  }
  function play() {
    if (playing && visible && frame==null) frame=requestAnimationFrame(tick);
    if ((!playing || !visible) && frame!=null) {cancelAnimationFrame(frame);frame=null;start=undefined;}
    toggle.setAttribute('aria-pressed',String(!playing));
    toggle.setAttribute('aria-label',playing?'Mettre le globe en pause':'Animer le globe');
    toggle.classList.toggle('paused',!playing);
  }
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  const view=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;play();});
  view.observe(canvas);
  toggle.addEventListener('click',()=>{playing=!playing;play();},options);
  reset.addEventListener('click',()=>{({longitude,latitude}=home);anchor=longitude;time=0;draw();},options);
  canvas.addEventListener('pointerdown',event=>{
    pointer={x:event.clientX,y:event.clientY};canvas.setPointerCapture(event.pointerId);canvas.classList.add('dragging');
  },options);
  canvas.addEventListener('pointermove',event=>{
    if (!pointer) return;
    longitude-=(event.clientX-pointer.x)*.32;
    anchor=longitude-7*Math.sin(time/5300);
    latitude=Math.min(75,Math.max(-75,latitude+(event.clientY-pointer.y)*.28));
    pointer={x:event.clientX,y:event.clientY};draw();
  },options);
  for (const event of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(event,()=>{pointer=null;canvas.classList.remove('dragging');},options);
  canvas.addEventListener('keydown',event=>{
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    if (event.key==='ArrowLeft') longitude-=8;
    if (event.key==='ArrowRight') longitude+=8;
    if (event.key==='ArrowUp') latitude=Math.min(75,latitude+8);
    if (event.key==='ArrowDown') latitude=Math.max(-75,latitude-8);
    anchor=longitude-7*Math.sin(time/5300);
    draw();
  },options);
  landPromise.then(data=>{points=data;draw();});
  play();
  return ()=>{controller.abort();observer.disconnect();view.disconnect();if(frame!=null)cancelAnimationFrame(frame);};
}
