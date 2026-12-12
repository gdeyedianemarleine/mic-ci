import {drawChurches,mapMarkup} from './church-map.js';
import {mountGlobe} from './globe.js';
import {esc} from './blocks.js';

export function siteFrame({site,getPage,icon,pagePath,safeContact},landing=false){
  const lang=new URLSearchParams(location.search).get('lang');
  const tr=(fr,en,ko)=>lang==='en'?en:lang==='ko'?ko:fr;
  const s=site.settings,mission=getPage('mission'),schools=getPage('etablissements'),network=getPage('eglises');
  const label={
    mission:tr('Mission','Mission','선교'),actions:tr('Nos actions','Our work','활동'),
    chiffres:tr('En chiffres','Overview','주요 수치'),formation:tr('Formation','Education','교육'),
    galerie:tr('Galerie','Gallery','갤러리'),reseau:tr('Églises','Churches','교회'),
    apropos:tr('À propos','About','소개'),contact:tr('Contact','Contact','연락처'),
    direction:tr('Direction','Leadership','임원진'),foi:tr('Notre foi','Our faith','신앙'),
    message:tr('Message de la présidence','President’s message','회장 인사말'),
    professeurs:tr('Enseignants','Faculty','교수진')
  };
  const entries=[
    mission&&'mission',getPage('actions')&&'actions',schools&&'formation',getPage('galerie')&&'galerie',
    s.leaders&&'direction',s.faith&&'foi',network&&'reseau',mission&&'apropos',getPage('contact')&&'contact'
  ].filter(Boolean);
  const paths={mission:'/mission',actions:'/actions',formation:'/etablissements',galerie:'/galerie',reseau:'/eglises',contact:'/contact'};
  const jump=k=>{
    const url=landing?'#'+k:paths[k]||'/#'+k;
    return '<a href="'+url+'">'+label[k]+'</a>';
  };
  const extra=site.pages.filter(p=>p.navigation&&!['accueil','mission','eglises','actions','etablissements','galerie','contact'].includes(p.slug)).sort((a,b)=>a.order-b.order).map(p=>'<a href="'+esc(pagePath(p))+'">'+esc(p.title)+'</a>').join('');
  const brand='<a class="mh-brand" href="/"><img src="/assets/icon.png" alt=""><span>'+esc(s.name)+'<small>'+esc(s.shortName)+'</small></span></a>';
  const languages=['fr','en','ko'].map((l,i)=>{
    const url=new URL(location.href);url.searchParams.set('lang',l);
    return '<a lang="'+l+'" href="'+esc(url.pathname+url.search)+'" '+(l===(lang||'fr')?'aria-current="true"':'')+'>'+['FR','EN','한'][i]+'</a>';
  }).join('');
  const header=`<a href="#contenu" class="skip">Aller au contenu</a>
  <header class="mh-head"><div class="mh-width nav-wrap ${extra||entries.length>7?'mh-many':''}">
    ${brand}<nav id="navigation">${entries.map(jump).join('')}${extra}</nav>
    <div class="mh-lang">${languages}</div>
    <button type="button" class="menu-button" aria-controls="navigation" aria-label="Menu" aria-expanded="false">${icon('menu')}</button>
  </div></header>`;
  const footer=`<footer class="mh-footer"><div class="mh-width"><div class="mh-cols">
    <div>${brand}<p>${esc(s.footerText)}</p><p>${esc(s.address||s.country)}</p>${safeContact(s.email,s.phone)}</div>
    <div><strong>${tr('Explorer','Explore','둘러보기')}</strong>${entries.map(jump).join('')}${extra}</div>
    <div><strong>${esc(s.shortName)}</strong>${[mission,network,schools,getPage('actions'),getPage('galerie'),getPage('contact')].filter(Boolean).map(p=>'<a href="'+pagePath(p)+'">'+esc(p.title)+'</a>').join('')}
    <a href="/reseau">Espace des églises</a><a href="/admin">Administration</a>
    ${s.facebook?'<a href="'+esc(s.facebook)+'">Facebook</a>':''}${s.youtube?'<a href="'+esc(s.youtube)+'">YouTube</a>':''}</div>
    </div><div class="mh-end"><span>© ${new Date().getFullYear()} ${esc(s.name)}</span><a href="#contenu">${tr('Haut de page','Back to top','맨 위로')} ↑</a></div></div></footer>`;
  return {header,footer,label};
}

export function homepage({page,site,showPublic,getPage,icon,textBlock,safeContact,pagePath,illustration}){
  const lang=new URLSearchParams(location.search).get('lang');
  const tr=(fr,en,ko)=>lang==='en'?en:lang==='ko'?ko:fr;
  const s=site.settings,mission=getPage('mission'),schools=getPage('etablissements'),network=getPage('eglises');
  const actions=getPage('actions')?site.actions:[];
  const albums=getPage('galerie')?site.galleries:[];
  const art={'Solidarité':'solidarite','Éducation':'education','Santé':'sante','Théologie':'theologie','Finances':'finances'};
  const slides=actions.map(a=>({...a,cover:a.cover||'/assets/'+(art[a.category]||'solidarite')+'.webp'}));
  const cards=slides.filter(a=>a.featured);
  const photos=albums.flatMap(a=>{
    const shared={title:a.title,category:a.category,album:a.slug};
    const items=[...new Set([...a.images,...(!a.images.length&&!a.video?[a.cover]:[])].filter(Boolean))]
      .map(src=>({...shared,src,type:'photo',caption:illustration(src)?' · Illustration':''}));
    if(a.video)items.push({...shared,type:'video',src:a.video,cover:a.cover,caption:' · Vidéo'});
    return items;
  });
  const attributes=[['churchCount','churchLabel'],['schoolCount','schoolLabel'],['theologyCount','theologyLabel'],['domainCount','domainLabel']];
  const {header,footer,label}=siteFrame({site,getPage,icon,pagePath,safeContact},true);
  function section(id,title,body,white=false,kicker=label[id]){
    return `<section id="${id}" class="mh-part ${white?'mh-paper':''}"><div class="mh-width"><div class="mh-kicker">${esc(kicker)}</div><h2>${esc(title)}</h2>${body}</div></section>`;
  }
  const info=(title,desc)=>'<div><h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p></div>';
  const actionUrl=a=>'/actions/'+encodeURIComponent(a.slug);
  const carousel=slides.length?`<div class="mh-show" aria-label="Diaporama">
    ${slides.map((a,i)=>`<a class="mh-slide" href="${actionUrl(a)}" ${i?'hidden':''}><div><span class="mh-num">${String(i+1).padStart(2,'0')}</span><div class="mh-kicker">${esc(a.category)}</div><h3>${esc(a.title)}</h3><p>${esc(a.intro)}</p>${illustration(a.cover)?'<small>Image d’illustration</small>':''}</div><img src="${esc(a.cover)}" alt="" loading="lazy"></a>`).join('')}
    ${slides.length>1?`<button data-step="-1" aria-label="Précédent">‹</button><button data-step="1" aria-label="Suivant">›</button><div class="mh-dots">${slides.map((a,i)=>'<button data-to="'+i+'" aria-label="'+esc(a.title)+'"></button>').join('')}<button data-stop aria-label="Pause du diaporama">Ⅱ</button></div>`:''}</div>`:'';
  const stats=attributes.map(([v,k])=>`<div><b>${esc(s[v])}</b>${esc(s[k])}</div>`).join('');
  const counts=[['churches',network],['schools',schools],['actions',getPage('actions')],['galleries',getPage('galerie')]].filter(([k,p])=>p&&site[k].length);
  const max=Math.max(...counts.map(([k])=>site[k].length));
  const bars=counts.map(([k,p])=>`<a href="${pagePath(p)}">${esc(p.title)}<progress value="${site[k].length}" max="${max}"></progress>${site[k].length}</a>`).join('');
  const filters=(key,items)=>`<div class="mh-filter" data-filter="${key}"><span>${key==='type'?tr('Type','Type','종류'):key==='category'?tr('Domaine','Category','분야'):tr('Album','Album','앨범')}</span>${[['',tr('Tous','All','전체')],...items].map(([v,title])=>`<button aria-pressed="${!v}" data-value="${esc(v)}">${esc(title)} <small>${photos.filter(f=>!v||f[key]===v).length}</small></button>`).join('')}</div>`;
  const gallery=filters('category',[...new Set(photos.map(p=>p.category))].map(c=>[c,c]))+filters('album',albums.map(a=>[a.slug,a.title]))+filters('type',[['photo',tr('Photos','Photos','사진')],['video',tr('Vidéos','Videos','동영상')]])+
    `<p role="status" id="mh-result"></p><div class="mh-photos"></div><button class="mh-more">${tr('Voir plus','Show more','더 보기')}</button>
    <a class="mh-link" href="/galerie">${tr('Ouvrir la galerie','Open gallery','갤러리 보기')} →</a>
    <dialog class="mh-zoom" aria-label="Galerie"><button aria-label="Fermer" data-close>×</button><button aria-label="Photo précédente" data-skip="-1">‹</button><img alt=""><video hidden controls playsinline></video><button aria-label="Photo suivante" data-skip="1">›</button><p></p></dialog>`;
  const roster=(value,portrait)=>value.split('\n').filter(Boolean).map(row=>{
    const [name,role,src]=row.split('|').map(x=>x.trim());
    const photo=portrait&&/^(?:https:\/\/|\/(?:media|assets)\/)/.test(src||'');
    return '<div>'+(photo?'<img loading="lazy" src="'+esc(src)+'" alt="">':'')+'<h3>'+esc(name)+'</h3><p>'+esc(role)+'</p></div>';
  }).join('');
  const body=`<div class="mh-home">
  <section class="spotlight" aria-label="À la une">
    ${[{cover:s.heroPhoto||'/assets/education.webp',title:page.title},...slides].map((a,i)=>`<img class="story-photo" alt="" src="${esc(a.cover)}" ${i?'hidden':'fetchpriority="high"'}>`).join('')}
    <small class="story-credit" ${s.heroPhoto&&!illustration(s.heroPhoto)?'hidden':''}>Image d’illustration</small>
    <div class="mh-width mh-title"><div class="mh-story"><div class="mh-kicker">${esc(page.eyebrow)}</div>
      <h1>${esc(tr(s.heroTitle,'One faith that unites. One mission that transforms.','하나로 모으는 믿음, 세상을 변화시키는 선교.'))}${lang==='en'||lang==='ko'?'':' <em>'+esc(s.heroAccent)+'</em>'}</h1>
      <p>${esc(tr(page.intro||s.heroText,'Serving God and communities through faith, education and solidarity across Côte d’Ivoire.','코트디부아르 전역에서 신앙과 교육, 나눔을 통해 하나님과 지역사회를 섬깁니다.'))}</p>
      <div class="mh-buttons">${network?'<a href="/eglises">'+esc(tr(s.secondaryCta,'Find a church','교회 찾기'))+'</a>':''}${mission?'<a href="#mission">'+esc(tr(s.primaryCta,'Our mission','선교 소개'))+'</a>':''}</div>
      </div>
      ${slides.map(a=>`<div class="mh-story" inert><div class="mh-kicker">${esc(s.shortName)} &nbsp; / &nbsp; ${esc(a.category)}</div>
        <h1>${esc(a.title)}</h1><p>${esc(a.intro)}</p><div class="mh-buttons"><a href="${actionUrl(a)}">${tr('Découvrir','Explore','더 보기')} →</a>
        <a href="#actions">${label.actions}</a></div></div>`).join('')}
      ${slides.length?`<div class="mh-steps"><button data-turn="-1" aria-label="Bannière précédente">${icon('chevron-left')}</button>
        ${[page,...slides].map((a,i)=>'<button data-story="'+i+'" aria-label="'+esc(a.title)+'"></button>').join('')}
        <button data-turn="1" aria-label="Bannière suivante">${icon('chevron-right')}</button></div>`:''}
    </div>
  </section>
  ${mission?section('mission',tr(s.missionHeading,'Our mission and commitments','우리의 사명과 헌신'),`
    <p>${esc(tr(mission.intro,'The Ivorian-Korean Mission brings together more than 29 churches and serves communities through education and solidarity.','한·코트디부아르 선교회는 29개가 넘는 교회와 함께 교육과 나눔으로 지역사회를 섬깁니다.'))}</p>
    <div class="mh-cols mh-pillars">${info(tr(s.pillarChurch,'Connecting churches','교회 연합'),tr(s.pillarChurchText,'A network of communities across Côte d’Ivoire.','코트디부아르 전역의 교회 네트워크입니다.'))}
    ${info(tr(s.pillarEducation,'Teaching and training','교육과 훈련'),tr(s.pillarEducationText,'From primary school to university and theological education.','초등학교부터 대학교와 신학교까지 함께합니다.'))}
    ${info(tr(s.pillarHelp,'Serving communities','지역사회 봉사'),tr(s.pillarHelpText,'Solidarity, health and community support.','나눔과 보건, 지역사회 지원에 힘씁니다.'))}</div>
    ${page.body?textBlock(page.body):'<p>'+esc(s.footerText)+'</p>'}
    <a class="mh-link" href="/mission">${esc(mission.title)} →</a>`):''}
  ${network?`<div id="reseau">  <section class="mh-space"><div class="globe mh-world"><canvas tabindex="0" aria-label="Globe animé. Flèches pour tourner. Défilement automatique."></canvas>
    ${mapMarkup(true)}</div>

    <div class="mh-width network-text"><div class="mh-kicker">${esc(s.networkLabel)}</div>
      <h2>${esc(s.networkTitle)}</h2><p>${esc(s.networkText)}</p>
      <div class="mh-buttons"><a href="/eglises">${esc(s.secondaryCta)} →</a></div></div>
    </section><div class="mh-width"><div class="mh-roster">${site.churches.slice(0,24).map(c=>'<a href="/eglises/'+encodeURIComponent(c.slug)+'">'+info(c.title,c.city)+'</a>').join('')}</div></div></div>`:''}
  ${getPage('actions')?section('actions',s.featuredTitle,carousel+'<div class="mh-cols mh-cards">'+cards.map(a=>`<a href="${actionUrl(a)}">${a.cover?'<img loading="lazy" alt="" src="'+esc(a.cover)+'">':''}<div><small>${esc(a.category)}</small><h3>${esc(a.title)}</h3><p>${esc(a.intro)}</p><b>${tr('En savoir plus','Learn more','더 보기')} →</b></div></a>`).join('')+'</div><a class="mh-link" href="/actions">'+esc(getPage('actions').title)+' →</a>',true,s.featuredLabel):''}
  ${section('chiffres',s.statsTitle,`<div class="mh-stats">${stats}</div><div class="mh-bars">${bars}</div>${bars?'<small>'+tr('Fiches publiées sur le site','Published entries','게시된 항목')+'</small>':''}`)}
  ${schools?section('formation',tr(s.schoolHeading,'Education and theological training','교육 및 신학 훈련'),`<p>${esc(schools.intro)}</p><div class="mh-table">${['Primaire','Collège','Université','Théologie'].map((t,i)=>'<a href="/etablissements"><b>'+t+'</b><span>'+esc(['Écoles primaires','Enseignement secondaire','Enseignement supérieur','École de théologie'][i])+' →</span></a>').join('')}</div>${textBlock(schools.body)}<div class="mh-roster school-roster">${site.schools.map(c=>`<a href="/etablissements/${encodeURIComponent(c.slug)}">${info(c.title,c.city+' →')}</a>`).join('')}</div><a class="mh-link" href="/etablissements">${esc(schools.title)} →</a>`,true):''}
  ${getPage('galerie')?section('galerie',tr(s.galleryHeading,'Photo gallery','사진 갤러리'),'<p>'+esc(getPage('galerie').intro)+'</p>'+gallery,true):''}
  ${mission?section('apropos',s.name,`<div class="mh-about"><div>${textBlock(mission.body)}<a class="mh-link" href="/mission">${esc(mission.title)} →</a></div><div>${info(s.country,s.networkTitle)}${info(s.featuredTitle,s.featuredText)}</div></div>`):''}
  ${s.presidentText?section('message',s.presidentTitle||label.message,'<div class="mh-message">'+(s.presidentPhoto?'<img src="'+esc(s.presidentPhoto)+'" alt="">':'')+'<div>'+textBlock(s.presidentText)+'<h3>'+esc(s.presidentName)+'</h3></div></div>',true):''}
  ${s.faculty?section('professeurs',label.professeurs,'<div class="mh-roster">'+roster(s.faculty,false)+'</div>'):''}
  ${s.faith?section('foi',label.foi,textBlock(s.faith),true):''}
  ${s.leaders?section('direction',label.direction,'<div class="mh-roster mh-team">'+roster(s.leaders,true)+'</div>',true):''}
  <div class="mh-verse"><div class="mh-kicker">${esc(s.shortName)}</div><q>${esc(s.motto||s.heroTitle+' '+s.heroAccent)}</q></div>
  ${getPage('contact')?section('contact',tr(s.contactHeading,'Write to us','문의하기'),`<p>${esc(getPage('contact').intro)}</p><div class="mh-table">${safeContact(s.email,s.phone)}<a href="/contact"><b>${esc(s.address||s.country)}</b><span>${esc(getPage('contact').title)} →</span></a></div>`):''}
  </div>`;
  showPublic(body,page.metaTitle||'',{header,footer});
  const root=document.querySelector('.mh-home');
  if(network)for(const map of root.querySelectorAll('.ci-map')){
    drawChurches(map,site.churches);
  }
  if(network)mountGlobe(root.querySelector('.mh-world'));
  if(slides.length)wireStories(root.querySelector('.mh-title'),illustration);
  document.querySelector('.mh-head nav').onclick=()=>{const b=document.querySelector('.menu-button');if(b.getAttribute('aria-expanded')==='true')b.click()};
  if(slides.length>1)wireSlides(root.querySelector('.mh-show'));
  if(getPage('galerie'))wireGallery(root,photos,tr);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const observer=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return;
      observer.disconnect();
      const numbers=[...entry.target.querySelectorAll('b')].map(el=>[el,el.textContent]).filter(([,v])=>/^\d+\+?$/.test(v));
      const start=performance.now();
      function count(now){
        const t=Math.min(1,Math.max(0,(now-start)/1200));
        for(const [el,v] of numbers)el.textContent=Math.round(parseInt(v,10)*(1-(1-t)**3))+(v.endsWith('+')?'+':'');
        if(t<1)requestAnimationFrame(count);
      }
      requestAnimationFrame(count);
    });
    observer.observe(root.querySelector('.mh-stats'));
  }
  if(location.hash)requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView());
}

function wireStories(box,illustration){
  const images=box.parentElement.querySelectorAll('.story-photo');
  const credit=box.parentElement.querySelector('.story-credit');
  const slides=[...box.querySelectorAll('.mh-story')],buttons=[...box.querySelectorAll('[data-story]')];

  let index=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  function show(n){
    index=(n+slides.length)%slides.length;
    images.forEach((image,i)=>image.hidden=i!==index);
    credit.hidden=!illustration(images[index].getAttribute('src'));
    slides.forEach((slide,i)=>{slide.inert=index!==i;buttons[i].setAttribute('aria-pressed',String(index===i))});

  }
  box.querySelector('.mh-steps').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    next=performance.now()+6000;
    show(b.dataset.story!==undefined?Number(b.dataset.story):index+Number(b.dataset.turn||0));
  };
  let start,next=performance.now()+6000;
  box.ontouchstart=e=>{start=e.touches[0].clientX};
  box.ontouchend=e=>{const d=e.changedTouches[0].clientX-start;if(Math.abs(d)>55){next=performance.now()+6000;show(index+Math.sign(d))}};
  show(0);
  setInterval(()=>{
    if(playing&&performance.now()>=next&&!document.hidden&&!box.querySelector('.mh-story:focus-within,.mh-story a:hover')&&box.getBoundingClientRect().bottom>0){show(index+1);next=performance.now()+6000}
  },500);
}
function wireSlides(box){
  const slides=[...box.querySelectorAll('.mh-slide')],dots=[...box.querySelectorAll('[data-to]')];
  const stop=box.querySelector('[data-stop]');
  let index=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  function show(n){
    index=(n+slides.length)%slides.length;
    slides.forEach((el,i)=>{el.hidden=i!==index;dots[i].setAttribute('aria-pressed',String(i===index))});
    stop.textContent=playing?'Ⅱ':'▶';stop.setAttribute('aria-label',playing?'Pause du diaporama':'Lire le diaporama');
  }
  box.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    playing=b===stop?!playing:false;
    show(b.dataset.to!==undefined?Number(b.dataset.to):index+Number(b.dataset.step||0));
  };
  let start;
  box.ontouchstart=e=>{start=e.touches[0].clientX};
  box.ontouchend=e=>{const d=e.changedTouches[0].clientX-start;if(Math.abs(d)>55){playing=false;show(index-Math.sign(d))}};
  show(0);
  setInterval(()=>{if(playing&&!document.hidden&&!box.matches(':hover')&&!box.querySelector('.mh-slide:focus-within'))show(index+1)},6000);
}
function wireGallery(root,photos,tr){
  const dialog=root.querySelector('dialog'),grid=root.querySelector('.mh-photos'),more=root.querySelector('.mh-more');
  const active={category:'',album:'',type:''};
  let results=[],limit=12,index=0;
  function render(){
    results=photos.filter(p=>Object.entries(active).every(([k,v])=>!v||p[k]===v));
    root.querySelector('#mh-result').textContent=results.length+' '+tr('image(s)','image(s)','사진');
    grid.innerHTML=results.slice(0,limit).map((p,i)=>`<button data-photo="${i}">${p.type==='photo'||p.cover?'<img loading="lazy" src="'+esc(p.cover||p.src)+'" alt="">':''}<span>${p.type==='video'?'▶ ':''}${esc(p.title+p.caption)}</span></button>`).join('');
    more.hidden=limit>=results.length;
  }
  for(const filter of root.querySelectorAll('.mh-filter'))filter.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const key=filter.dataset.filter;
    active[key]=b.dataset.value;
    if(key==='category')active.album='';
    if(key==='album'&&active.album)active.category='';
    root.querySelectorAll('.mh-filter button').forEach(el=>el.setAttribute('aria-pressed',String(active[el.parentNode.dataset.filter]===el.dataset.value)));
    limit=12;render();
  };
  function zoom(n){
    index=(n+results.length)%results.length;
    const item=results[index],img=dialog.querySelector('img');
    const video=dialog.querySelector('video');
    video.pause();video.removeAttribute('src');video.load();
    img.hidden=item.type==='video';video.hidden=!img.hidden;
    if(img.hidden)video.src=item.src;
    else {img.src=item.src;img.alt=item.title;}
    dialog.querySelector('p').textContent=item.title+item.caption+' · '+(index+1)+' / '+results.length;
    if(!dialog.open)dialog.showModal();
  }
  more.onclick=()=>{limit+=12;render()};
  grid.onclick=e=>{const b=e.target.closest('button');if(b)zoom(+b.dataset.photo)};
  dialog.onclose=()=>dialog.querySelector('video').pause();
  dialog.onclick=e=>{
    if(e.target===dialog||e.target.hasAttribute('data-close'))dialog.close();
    else if(e.target.dataset.skip)zoom(index+Number(e.target.dataset.skip));
  };
  dialog.onkeydown=e=>{if(e.key==='ArrowLeft')zoom(index-1);if(e.key==='ArrowRight')zoom(index+1)};
  render();
}
