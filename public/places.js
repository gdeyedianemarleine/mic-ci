import {esc} from './blocks.js';

// Paysages symboliques. Les photos du CMS sont toujours prioritaires.
const themes=[
  ['#8ecbc8','#ffe9ac','#d56436','#376f58','#163f39'],
  ['#f7a36d','#fff0b6','#206964','#796d48','#303f35'],
  ['#8fb3d9','#ffe2c9','#a44935','#507582','#223c52'],
  ['#89b1ce','#ffe7ac','#bc5a2e','#526e76','#153c41'],
  ['#7ccad6','#fff3c4','#12778b','#228c8d','#134754'],
  ['#e9a890','#f9dfaa','#854454','#627e59','#263e3d'],
  ['#adc6ab','#ffe6ba','#c35332','#588366','#163d34']
];
function palm(x,y,k,ink){
  return `<g transform="translate(${x} ${y}) scale(${k})" fill="${ink}">
    <path d="M-9 0Q20 -130 0 -218Q31 -145 8 0Z"/>
    ${[-92,-59,-28,12,45,78].map(a=>`<path transform="translate(0 -211) rotate(${a})" d="M0 0Q-12 -66 92 -86Q48 -63 38 -36L37 -49L27 -27L26 -40L16 -16L16 -27Z"/>`).join('')}
    </g>`;
}
function chapel(i,roof,ink){
  const tower=i%3!==0;
  const left=i%2===0;
  const windows=Array.from({length:4},(_,j)=>`<path d="M${320+41*j} 246v-39a10 10 0 0 1 20 0v39z" fill="${ink}"/>`).join('');
  return `<g transform="${left?'translate(652 0) scale(-1 1)':''}">
    <path d="M166 279V173L237 111L310 173V279Z" fill="#fff3d1"/>
    <path d="M310 173H487V279H310Z" fill="#dfb788"/>
    <path d="M229 111H417L503 183H305Z" fill="${roof}"/>
    <path d="M151 184L237 106L317 181" fill="none" stroke="${ink}" stroke-width="10"/>
    <path d="M179 279H483" stroke="${roof}" stroke-width="14"/>
    ${windows}
    <path d="M211 280V222A26 26 0 0 1 263 222V280" fill="${ink}"/>
    <circle cx="237" cy="168" r="15" fill="${roof}"/>
    <path d="M237 155v26m-13-13h26" stroke="#fff3d1" stroke-width="4"/>
    ${tower?`<path d="M139 280V128H199V280" fill="#ffedc0"/><path d="M199 128H214V280H199" fill="#d5a078"/>
    <path d="M130 132L175 ${i%2?52:79}L222 132Z" fill="${roof}"/>
    <path d="M155 192v-32a13 13 0 0 1 26 0v32z" fill="${ink}"/>`:''}
    <path transform="translate(${tower?175:237} ${tower?(i%2?53:80):108})" d="M0 0V-39M-13 -26H13" stroke="${ink}" stroke-width="6"/>
  </g>`;
}
function campus(roof,ink){
  return `<path fill="#ffedc5" d="M84 128H550V279H84Z"/>
  <path fill="${roof}" d="M52 132L119 82H511L582 132Z"/>
  ${[148,217].map(y=>`<g transform="translate(0 ${y})">
    <path fill="#bd754c" d="M89 0H545V51H89Z"/>
    ${Array.from({length:9},(_,j)=>`<path fill="${ink}" d="M${98+j*50} 4h36v32h-36z"/>`).join('')}
    <path stroke="#ffdfac" stroke-width="5" d="M84 31H550M84 43H550"/>
    <path stroke="${roof}" stroke-width="7" d="M75 52H559"/></g>`).join('')}
  ${[90,190,290,340,440,540].map(x=>`<path d="M${x} 134v143" stroke="#fff5d5" stroke-width="10"/>`).join('')}
  <path fill="#fff5d5" d="M269 275V114L316 85L363 114V275Z"/>
  <circle cx="316" cy="137" r="20" fill="#fff" stroke="${ink}" stroke-width="4"/>
  <path stroke="${ink}" stroke-width="3" d="M316 122V137L327 143"/>
  <path fill="${ink}" d="M289 278v-56a27 27 0 0 1 54 0v56Z"/>
  <path stroke="${ink}" stroke-width="4" d="M316 87V21"/>
  <path fill="#f68034" d="M318 21h18v32h-18z"/><path fill="white" d="M336 21h18v32h-18z"/><path fill="#29966c" d="M354 21h18v32h-18z"/>`;
}
export function placeArt(item,school=false){
  const i=(item.id??0)%themes.length;
  const [sky,light,roof,trees,ink]=themes[i];
  const coast=item.city==='Port-Bouët',mountains=item.city==='Man';
  const uid='land-'+(school?'s':'c')+Number(item.id||0);
  const sun=i%2?496:134;
  return `<svg class="place-art" role="img" aria-label="${school?'Campus':'Église'} stylisé${school?'':'e'} · ${esc(item.city)}" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice">
    <defs><linearGradient id="${uid}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".68" stop-color="${light}"/></linearGradient></defs>
    <rect width="640" height="360" fill="url(#${uid})"/>
    <circle cx="${sun}" cy="92" r="59" fill="#fff4c8"/>
    <path d="M-30 97H143Q120 86 97 87Q68 54 31 84ZM420 63H670V36Q583 24 572 55Q533 36 513 57Z" fill="#fff" opacity=".45"/>
    <path d="M366 67q10 -3 15 6q4 -10 17 -11m9 -15q8 -3 12 4q4 -8 12 -10" stroke="${ink}" stroke-width="3" fill="none"/>
    <path d="${mountains?'M0 165L89 52L185 154L248 95L358 192L493 57L544 100L580 72L640 147':'M0 194Q117 122 285 205T640 162'}V360H0Z" fill="${trees}" opacity=".58"/>
    <path d="M0 240Q135 175 279 230T640 188V360H0Z" fill="${trees}"/>
    ${coast?'<path fill="#8edadd" d="M0 209H640V263H0Z"/>':''}
    <path d="M0 293Q332 234 640 288V360H0Z" fill="#9da959"/>
    ${school?campus(roof,ink):chapel(i,roof,ink)}
    <path d="M${school?290:i%2?209:385} 279h58L480 360H142Z" fill="#eec48b"/>
    ${palm(54,306,.87,ink)}${palm(587,311,1.1,ink)}
    <path d="M0 360V214Q65 213 76 271Q126 237 155 296Q183 286 228 360ZM640 360V207Q572 215 564 267Q507 232 480 297Q439 296 406 360Z" fill="${ink}"/>
    <path d="M0 360V304Q47 266 111 360ZM640 360V288Q583 295 537 360Z" fill="${trees}"/>
  </svg>`;
}

export function churchRail(content,icon,filterable=false){
  return `<section class="church-rail" aria-label="Églises de la mission" aria-roledescription="carrousel">
    <div class="rail-head"><h2>Nos églises</h2><div>
    <button aria-label="Église précédente" data-step="-1">${icon('chevron-left')}</button>
    <button aria-label="Église suivante" data-step="1">${icon('chevron-right')}</button></div></div>
    <div class="church-track" ${filterable?'data-results':''}>${content}</div></section>`;
}
export function wireRail(root){
  const track=root.querySelector('.church-track');
  if(!track)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const rail=track.parentElement;
  let visible=false,timer,hold=0;
  function move(dir){
    const first=track.querySelector(':scope > :not([hidden])');
    if(!first)return;
    const end=track.scrollWidth-track.clientWidth;
    const x=track.scrollLeft+dir*(first.offsetWidth+20);
    const left=dir>0&&track.scrollLeft>=end-2?0:dir<0&&track.scrollLeft<=2?end:x;
    track.scrollTo({left,behavior:reduce.matches?'instant':'smooth'});
  }
  for(const b of rail.querySelectorAll('button'))b.onclick=()=>move(Number(b.dataset.step));
  function sync(){
    clearInterval(timer);
    if(!visible||reduce.matches)return;
    timer=setInterval(()=>{
      if(!rail.isConnected){clearInterval(timer);observer.disconnect();return}
      if(document.hidden||performance.now()<hold||rail.matches(':focus-within'))return;
      if(matchMedia('(hover:hover)').matches&&rail.matches(':hover'))return;
      move(1);
    },3600);
  }
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()});
  observer.observe(rail);reduce.addEventListener('change',sync);
  for(const type of ['touchstart','wheel','pointerdown'])track.addEventListener(type,()=>hold=performance.now()+6000,{passive:true});
}
