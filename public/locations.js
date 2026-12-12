import rings from './assets/ivory.json' with {type:'json'};

export const keyFor=value=>String(value||'').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'');
export const project=(lat,lon)=>[(lon+9)*100,(11.6-lat)*100];
export const outline=rings.map(ring=>'M'+ring.map(([lon,lat])=>project(lat,lon).map(Math.round).join(',')).join('L')+'Z').join('');

// Natural Earth simplifies the coast and borders. Allow 2 km around the outline.
export function inside(lat,lon){
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<4.3||lat>10.8||lon< -8.7||lon> -2.4)return false;
  return rings.some(ring=>{
    let hit=false;
    for(let i=1;i<ring.length;i++){
      const [a,b]=ring[i-1],[x,y]=ring[i],dx=x-a,dy=y-b;
      if((b>lat)!==(y>lat)&&lon<a+dx*(lat-b)/dy)hit=!hit;
      const t=Math.min(1,Math.max(0,((lon-a)*dx+(lat-b)*dy)/(dx*dx+dy*dy||1)));
      if((lon-a-t*dx)**2+(lat-b-t*dy)**2<.018**2)return true;
    }
    return hit;
  });
}
export function locate({latitude,longitude,city},places){
  const coords=[latitude,longitude].map(v=>String(v??'').trim().replace(',','.'));
  if(coords.some(Boolean)){
    if(!coords.every(v=>/^-?\d+(?:\.\d+)?$/.test(v)))return null;
    const [lat,lon]=coords.map(Number);
    return inside(lat,lon)?{lat,lon,approximate:false}:null;
  }
  const key=keyFor(city);
  if(key==='abobodokui'||key==='plateaudokui')return {name:'Plateau Dokui',lat:5.3961725,lon:-4.0009567,approximate:true};
  const aliases={atiekoi:'attiekoi',bebakoi:'bebakoua',akekoi:'akekoua'};
  if(Object.hasOwn(aliases,key))return locate({city:aliases[key]},places);
  if(!Object.hasOwn(places,key))return null;
  const [name,lat,lon]=places[key];
  return inside(lat,lon)?{lat,lon,approximate:true,name}:null;
}
