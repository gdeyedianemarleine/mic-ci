import {outline,project,locate,keyFor,inside} from './locations.js';
import {esc} from './blocks.js';

const landmarks=[
  ['Korhogo',9.46,-5.63],['Man',7.41,-7.55],['Bouaké',7.69,-5.03],
  ['Yamoussoukro',6.82,-5.27],['San-Pédro',4.75,-6.64],['Abidjan',5.35,-4.01]
];
let serial=0;
function chart(){
  const id='coast'+(++serial);
  return `<div class="ci-chart">
    <svg aria-hidden="true" viewBox="0 0 800 800">
      <defs><linearGradient id="${id}" x2=".85" y2="1">
        <stop stop-color="#336cb1"/><stop offset=".57" stop-color="#164679"/><stop offset="1" stop-color="#0b2548"/>
      </linearGradient></defs>
      <path d="${outline}" fill="url(#${id})" stroke="#f4cb73" stroke-width="3.5"/>
      <image href="/assets/ci-detail.svg" width="800" height="800"/>
      ${landmarks.map(([name,lat,lon])=>{const [x,y]=project(lat,lon);return `<g transform="translate(${x} ${y})"><circle r="4" fill="#a7cdfc"/><text y="-43" text-anchor="middle">${name}</text></g>`}).join('')}
    </svg><div class="ci-pins"></div>
  </div>`;
}
export function mapMarkup(hero=false){
  return `<div class="ci-map ${hero?'ci-fly':'ci-static'}" aria-label="Carte des églises en Côte d’Ivoire" role="region">
    ${chart()}<span class="ci-caption"></span>
    <div class="ci-popup" hidden><button type="button" aria-label="Fermer la liste">×</button><div></div></div>
  </div>`;
}
function pinAt(node,x,y){
  node.style.left=(x/8)+'%';node.style.top=(y/8)+'%';
}
export function drawChurches(root,entries){
  root.entriesOnMap=entries;
  if(!root.watchSize){
    let previousWidth=root.querySelector('.ci-chart').clientWidth;
    root.watchSize=new ResizeObserver(()=>{
      const width=root.querySelector('.ci-chart').clientWidth;
      if(width!==previousWidth){previousWidth=width;drawChurches(root,root.entriesOnMap)}
    });
    root.watchSize.observe(root);
  }
  const pins=root.querySelector('.ci-pins'),popup=root.querySelector('.ci-popup');
  const located=entries.filter(e=>e.position);
  const groups=[];
  const threshold=800*32/(root.querySelector('.ci-chart').clientWidth||400);
  for(const entry of located){
    const [x,y]=project(entry.position.lat,entry.position.lon);
    const group=groups.find(g=>Math.hypot(g.x-x,g.y-y)<threshold);
    if(group)group.items.push(entry);
    else groups.push({x,y,items:[entry]});
  }
  const caption=root.querySelector('.ci-caption');
  caption.textContent='Côte d’Ivoire'+(located.length?'  ·  '+located.length+' église'+(located.length===1?'':'s'):'');
  popup.hidden=true;
  pins.replaceChildren();
  for(const [i,{x,y,items}] of groups.entries()){
    const marker=document.createElement('button');
    marker.type='button';marker.className='ci-marker';
    const label=items.length>1?items.length+' églises · '+[...new Set(items.map(e=>e.city).filter(Boolean))].slice(0,3).join(', '):items[0].title;
    marker.setAttribute('aria-label',label);marker.title=label;
    marker.textContent=items.length>1?String(items.length):'';
    marker.style.setProperty('--delay',Math.min(i*85,1400)+'ms');
    pinAt(marker,x,y);
    marker.onclick=()=>{
      root.dispatchEvent(new Event('mapfocus'));
      popup.querySelector('div').innerHTML=items.map(e=>`<a href="/eglises/${encodeURIComponent(e.slug)}"><b>${esc(e.title)} ↗</b><small>${e.city?esc(e.city)+' · ':''}${e.position.approximate?'Centre de la localité · position approximative':'Coordonnées GPS'}</small></a>`).join('');
      popup.hidden=false;
      popup.querySelector('button').focus({preventScroll:true});
      popup.querySelector('button').onclick=()=>{popup.hidden=true;marker.focus({preventScroll:true})};
    };
    pins.append(marker);
  }
  root.onkeydown=e=>{if(e.key==='Escape'&&!popup.hidden)popup.querySelector('button').click()};
}
export function networkMap(entries){
  return `<div class="ci-network">${mapMarkup()}
    <div class="ci-guide"><span>MIC-CI &nbsp; / &nbsp; CÔTE D’IVOIRE</span>
    <h3>${entries.length?'Explorer les églises':'Notre territoire'}</h3>
    <p>${entries.length?'Sélectionnez une croix pour ouvrir la fiche d’une église. Un chiffre regroupe les églises proches.':'Les repères apparaîtront dès la publication des premières fiches.'}</p>
    ${entries.some(e=>e.position?.approximate)?'<p>Les repères sans GPS indiquent le centre de la localité.</p>':''}
    <small>Localités · <a href="https://www.geonames.org/">GeoNames</a> · <a href="/assets/licenses/ci.txt">Sources</a></small></div>
  </div>`;
}
export function editMap(form){
  const wrap=document.createElement('section');
  wrap.className='ci-picker';
  wrap.innerHTML=`${chart()}<div><h3>Position de l’église</h3>
    <p>Choisissez la ville ou cliquez sur la carte. Pour un emplacement précis, saisissez les coordonnées GPS du lieu de culte.</p>
    <button type="button" data-locate>Utiliser ma position actuelle</button>
    <button type="button" data-clear>Revenir au centre de la ville</button>
    <output aria-live="polite"></output><small>Les coordonnées seront publiques. Utilisez la géolocalisation uniquement sur place.</small></div>`;
  const {latitude,longitude,city}=form.elements;
  longitude.closest('label').after(wrap);
  const board=wrap.querySelector('.ci-chart'),output=wrap.querySelector('output');
  const point=document.createElement('span');point.className='ci-marker';
  board.append(point);
  let places={};
  function render(){
    const p=locate({city:city.value,latitude:latitude.value,longitude:longitude.value},places);
    point.hidden=!p;
    if(p)pinAt(point,...project(p.lat,p.lon));
    output.textContent=p?(p.approximate?'Position approximative · '+p.name:'GPS · '+p.lat+', '+p.lon):
      latitude.value||longitude.value?'Vérifiez les deux coordonnées GPS.':'Ville non localisée. Cliquez sur la carte pour placer l’église.';
  }
  function set(lat,lon){
    if(!inside(lat,lon)){output.textContent='Choisissez un point en Côte d’Ivoire.';return}
    latitude.value=lat.toFixed(6);longitude.value=lon.toFixed(6);render();
  }
  board.onclick=e=>{
    const r=board.getBoundingClientRect();
    set(11.6-8*(e.clientY-r.top)/r.height,8*(e.clientX-r.left)/r.width-9);
  };
  wrap.querySelector('[data-clear]').onclick=()=>{latitude.value=longitude.value='';render()};
  wrap.querySelector('[data-locate]').onclick=()=>{
    if(!navigator.geolocation){output.textContent='Géolocalisation indisponible.';return}
    output.textContent='Recherche de la position…';
    navigator.geolocation.getCurrentPosition(({coords})=>set(coords.latitude,coords.longitude),()=>{
      output.textContent='Position indisponible. Saisissez les coordonnées ou cliquez sur la carte.';
    },{enableHighAccuracy:true,timeout:12000});
  };
  for(const field of [latitude,longitude,city])field.addEventListener('input',render);
  render();
  fetch('/assets/cities-ci.json').then(r=>r.json()).then(data=>{
    places=data;render();
    const list=document.createElement('datalist');list.id='ci-places';form.append(list);
    city.setAttribute('list',list.id);
    city.addEventListener('input',()=>{
      const q=keyFor(city.value);
      list.innerHTML=q.length<2?'':Object.keys(data).filter(k=>k.startsWith(q)).slice(0,12).map(k=>'<option value="'+esc(data[k][0])+'"></option>').join('');
    });
  }).catch(()=>{if(!latitude.value)output.textContent='Localités indisponibles. Utilisez les coordonnées GPS.'});
}
