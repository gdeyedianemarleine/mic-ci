import {placeArt,churchRail,wireRail} from './places.js';
import {networkMap,drawChurches,editMap} from './church-map.js';
import { mount as mountLayout } from './blocks.js';
import icons from './icons.js';
import { homepage,siteFrame } from './home.js';

const app=document.querySelector('#app');
const icon=name=>icons[name] || '';
const esc=value=>String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const formData=form=>Object.fromEntries(new FormData(form));
const formatDate=value=>new Intl.DateTimeFormat('fr-CI',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(value.replace(' ','T')+'Z'));
const sections={mission:'La mission',eglises:'Nos églises',actions:'Nos actions',galerie:'Galerie',etablissements:'Établissements',contact:'Contact'};
const kindIcons={Solidarité:'heart-handshake',Éducation:'graduation-cap',Théologie:'book-open',Santé:'heart-pulse',Finances:'coins'};
const colorClass={Solidarité:'orange',Éducation:'green',Théologie:'gold',Santé:'green',Finances:'gold'};
const pathParts=location.pathname.split('/').filter(Boolean).map(value=>{try{return decodeURIComponent(value);}catch{return value;}});
const [route='',slug='']=pathParts;
const query=new URLSearchParams(location.search);
let site,user,adminData,previewContext;
const lookup=(kind,id)=>site[kind].find(item=>item.slug===id);
const pagePath=page=>page.slug==='accueil'?'/':Object.hasOwn(sections,page.slug)?'/'+page.slug:'/pages/'+encodeURIComponent(page.slug);
const link=(url,label,style='primary',end='arrow-right',start='')=>`<a class="button ${style}" href="${esc(url)}">${start?icon(start):''}<span>${esc(label)}</span>${end?icon(end):''}</a>`;
const getPage=(id)=>lookup('pages',id);
const badge=(text)=>`<span class="badge ${colorClass[text]||'green'}"><span></span>${esc(text)}</span>`;
const brand=()=>`<a class="brand" href="/" aria-label="MIC-CI · Accueil"><span class="brand-mark"><span></span></span><span><strong>${esc(site.settings.shortName)}</strong><small>${esc(site.settings.name)}</small></span></a>`;

async function api(url,options={}) {
  const {body,...rest}=options;
  const response=await fetch(url,{...rest,...(body instanceof FormData?{body}:body!==undefined?{body:JSON.stringify(body),headers:{'Content-Type':'application/json'}}:{})});
  const data=await response.json();
  if (!response.ok) {
    const error=new Error(data.error || 'Une erreur est survenue.');
    error.status=response.status;
    throw error;
  }
  return data;
}
function textBlock(value='') {
  return value.trim().split(/\n\s*\n/).filter(Boolean).map(part=>{
    const lines=part.split('\n');
    if (lines.every(line=>/^[-*] /.test(line))) return `<ul>${lines.map(line=>`<li>${esc(line.slice(2))}</li>`).join('')}</ul>`;
    if (lines.length===1 && /^#{1,3} /.test(part)) return `<h2>${esc(part.replace(/^#{1,3} /,''))}</h2>`;
    return `<p>${lines.map(esc).join('<br>')}</p>`;
  }).join('');
}
const image=(url,alt)=>url?`<img src="${esc(url)}" alt="${esc(alt)}" loading="lazy">`:'';
const photo=(url,alt,type)=>url?image(url,alt):`<span class="picture-placeholder">${icon(kindIcons[type]||'image')}</span>`;
const safeContact=(email,phone)=>`${email?`<a href="mailto:${esc(email)}">${icon('mail')}${esc(email)}</a>`:''}${phone?`<a href="tel:${esc(phone.replace(/[^+\d]/g,''))}">${icon('phone')}${esc(phone)}</a>`:''}`;
function showPublic(content,title='',chrome={}) {
  document.title=title?`${title} · ${site.settings.shortName}`:`${site.settings.name} · ${site.settings.shortName}`;
  const previewBar=previewContext?`<aside class="preview-bar"><div class="wrap"><p><strong>${slug==='simulation'?'Simulation · formulaires désactivés':'Aperçu de la version enregistrée'}</strong> <span>${previewContext.status==='draft'?'Brouillon':'Publié'}</span></p>${link(previewContext.editor,'Retour à l’éditeur','light-outline','arrow-left')}</div></aside>`:'';
  if(!chrome.header)chrome=siteFrame({site,getPage,icon,pagePath,safeContact});
  app.innerHTML=previewBar+chrome.header+`<main id="contenu" tabindex="-1">${content}</main>`+chrome.footer;
  const menu=app.querySelector('.menu-button');
  const nav=app.querySelector('.nav-wrap');
  const isOpen=()=>menu.getAttribute('aria-expanded')==='true';
  function setMenu(open) {
    menu.setAttribute('aria-expanded',String(open));
    menu.setAttribute('aria-label',open?'Fermer le menu':'Ouvrir le menu');
    menu.innerHTML=icon(open?'x':'menu');
    nav.classList.toggle('menu-open',open);
  }
  menu.addEventListener('click',()=>setMenu(!isOpen()));
  document.addEventListener('click',event=>{
    if (isOpen() && !event.composedPath().includes(nav)) setMenu(false);
  });
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape' && isOpen()) {
      setMenu(false);
      menu.focus();
    }
  });
}
function actionCard(item) {
  return `<article class="action-card" data-category="${esc(item.category)}">
    <a class="card-picture" href="/actions/${encodeURIComponent(item.slug)}" aria-label="${esc(item.title)}">${photo(item.cover,item.title,item.category)}</a>
    <div class="card-copy">${badge(item.category)}<h3><a href="/actions/${encodeURIComponent(item.slug)}">${esc(item.title)}</a></h3><p>${esc(item.intro)}</p>
    <a class="text-link" href="/actions/${encodeURIComponent(item.slug)}">En savoir plus ${icon('arrow-right')}</a></div></article>`;
}
function home(page=getPage('accueil')) {
  homepage({page,site,showPublic,getPage,icon,textBlock,safeContact,pagePath,placeCards});
}
function banner(page,back='') {
  return `<section class="sub-hero"><div class="wrap">${back?`<a class="back-link" href="${back}">${icon('arrow-left')} Retour</a>`:''}${page.eyebrow?`<p class="eyebrow"><span></span>${esc(page.eyebrow)}</p>`:''}<h1>${esc(page.title)}</h1>${page.intro?`<p>${esc(page.intro)}</p>`:''}</div></section>`;
}
const empty=(title,text='',symbol='search')=>`<div class="empty"><span>${icon(symbol)}</span><h2>${esc(title)}</h2>${text?`<p>${esc(text)}</p>`:''}</div>`;
const bodyBlock=page=>page.body?`<div class="prose section-prose">${textBlock(page.body)}</div>`:'';
function filters(values) {
  return `<div class="filters" role="group" aria-label="Filtrer les résultats"><button class="filter active" type="button" data-filter="" aria-pressed="true">Tous</button>${values.map(item=>`<button class="filter" data-filter="${esc(item)}" type="button" aria-pressed="false">${esc(item)}</button>`).join('')}</div>`;
}
function wireFilters(scope=app) {
  let category='';
  const filterButtons=[...scope.querySelectorAll('[data-filter]')];
  const search=scope.querySelector('[data-search]');
  const group=scope.querySelector('[data-results]');
  const noResults=scope.querySelector('[data-empty-results]');
  if (!group) return;
  const normalize=text=>text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  function apply() {
    let shown=0;
    const term=normalize(search?.value.trim() || '');
    for (const item of group.children) {
      item.hidden=(category && item.dataset.category!==category) || (term && !normalize(item.dataset.searchable || item.textContent).includes(term));
      if (!item.hidden) shown++;
    }
    if(group.classList.contains('church-track')){
      group.scrollLeft=0;
      group.parentElement.hidden=!shown;
    }
    const map=scope.querySelector('.ci-directory .ci-static');
    if(map)drawChurches(map,site.churches.filter((_,i)=>!group.children[i].hidden));
    if (noResults) noResults.hidden=Boolean(shown);
  }
  for (const button of filterButtons) button.addEventListener('click',()=>{
    category=button.dataset.filter;
    for (const other of filterButtons) {other.classList.toggle('active',button===other);other.setAttribute('aria-pressed',String(button===other));}
    apply();
  });
  search?.addEventListener('input',apply);
  apply();
}
const noResults=(title='Aucun résultat pour ce filtre.')=>`<div data-empty-results hidden>${empty(title)}</div>`;
function actions(page) {
  showPublic(banner(page)+`<section class="wrap section compact">${bodyBlock(page)}${filters(site.categories)}<div class="cards" data-results>${site.actions.map(actionCard).join('')}</div>${noResults()}</section>`,page.title);
  wireFilters();
}
function actionDetail(item) {
  const associated=item.category==='Éducation' || item.category==='Théologie';
  showPublic(banner({...item,eyebrow:item.category},'/actions')+`<article class="wrap section compact detail">${item.cover?`<div class="detail-image">${image(item.cover,item.title)}</div>`:''}${bodyBlock(item)}${associated && getPage('etablissements')?link('/etablissements','Voir les établissements','light-outline'):''}</article>`,item.title);
}
function placeKey(kind,item) {
  return [kind,item.id,item.createdAt].join('/');
}
function placePhotos(kind,item) {
  const albums=getPage('galerie')?site.galleries.filter(a=>a.place===placeKey(kind,item)):[];
  const urls=[item.cover,...(item.images||[]),...albums.flatMap(a=>[a.cover,...a.images])];
  return [...new Set(urls.filter(Boolean))];
}
function placeCards(kind){
  const churches=kind==='churches';
  return site[kind].map(item=>{
    const url=placePhotos(kind,item)[0];
    const title=churches&&item.title===item.title.toUpperCase()&&item.title.startsWith('EGLISE MIC-CI ')?'Église MIC-CI · '+item.city:item.title;
    return `<article class="directory-card" data-category="${esc(churches?item.region:item.type)}" data-searchable="${esc([item.title,item.city,item.region,item.type,item.address].filter(Boolean).join(' '))}">
      <a class="place-link" href="/${churches?'eglises':'etablissements'}/${encodeURIComponent(item.slug)}">
        <div class="place-visual">${url?image(url,item.title):placeArt(item,!churches)}</div>
        <div class="place-info"><span>${icon(churches?'map-pin':'graduation-cap')}${esc(churches?item.city:item.type)}</span>
        <h3>${esc(title)}</h3><span class="text-link">Voir la fiche ${icon('arrow-right')}</span></div>
      </a></article>`;
  }).join('');
}
function directory(page,kind) {
  const churches=kind==='churches';
  const entries=site[kind];
  const tags=churches?[...new Set(entries.map(item=>item.region).filter(Boolean))].sort():['Primaire','Collège','Université','Théologie'];
  const cards=placeCards(kind);
  showPublic(banner(page)+`<section class="wrap section compact">${bodyBlock(page)}${churches?'<div class="ci-directory">'+networkMap(entries)+'</div>':''}${entries.length?`
    <label class="search">${icon('search')}<input type="search" data-search placeholder="${churches?'Nom d’église, ville ou région':'Nom d’établissement ou ville'}" aria-label="Rechercher dans l’annuaire"></label>
    ${tags.length?filters(tags):''}${churches?churchRail(cards,icon,true):'<div class="cards" data-results>'+cards+'</div>'}${noResults()}`:
    empty(churches?'L’annuaire des églises est en préparation.':'L’annuaire des établissements est en préparation.',churches?'Les fiches des églises apparaîtront ici après leur publication.':'Les fiches des établissements apparaîtront ici après leur publication.',churches?'church':'school')}
    ${churches?`<div class="directory-link">${link('/reseau','Accéder à l’espace des églises','light-outline','arrow-right','users')}</div>`:''}</section>`,page.title);
  wireFilters();
  if(churches)wireRail(app);
  if(churches&&!entries.length)drawChurches(app.querySelector('.ci-directory .ci-static'),entries);
}
function photoDialog(){
  return `<dialog class="lightbox"><div><button class="close-modal" type="button" aria-label="Fermer">${icon('x')}</button><button class="prev-photo" type="button" aria-label="Photo précédente">${icon('chevron-left')}</button><img alt=""><button class="next-photo" type="button" aria-label="Photo suivante">${icon('chevron-right')}</button><p aria-live="polite"></p></div></dialog>`;
}
// Modèle commun, alimenté par la fiche et les albums de chaque établissement.
function schoolPage(item,photos,gallery){
  const map=item.mapUrl?`<a class="campus-map" href="${esc(item.mapUrl)}" target="_blank" rel="noopener noreferrer">Voir sur Google Maps ${icon('arrow-up-right')}</a>`:'';
  const ask=getPage('contact')?`<a class="campus-ask" href="/contact?ecole=${encodeURIComponent(item.slug)}#contact-form">Demander des renseignements ${icon('arrow-right')}</a>`:'';
  const description=(item.body||'').split(/\n(?=#{1,3} )/);
  const lead=description[0].trim().startsWith('#')?'':description.shift()?.trim();
  const others=site.schools.filter(s=>s.slug!==item.slug);
  const contact=safeContact(item.email,item.phone);
  const hero=photos.length?`<button class="campus-cover" data-photo="0" aria-label="Agrandir la photo de l’établissement">${image(photos[0],item.title)}</button>`:placeArt(item,true);
  showPublic(`<div class="campus">
    <a class="campus-back" href="/etablissements">${icon('arrow-left')} Tous les établissements</a>
    <header class="campus-hero">
      <div class="campus-intro"><span>${icon('graduation-cap')}${esc(item.type)} · ${esc(site.settings.shortName)}</span>
        <h1>${esc(item.title)}</h1>
        ${item.city?`<p>${icon('map-pin')} ${esc(item.city)}</p>`:''}
        ${ask}
      </div><div class="campus-scene">${hero}</div>
    </header>
    <div class="campus-body">
      <div class="campus-copy">
        <div class="mh-kicker">L’établissement</div>
        <h2>Présentation</h2>
        <div class="prose">${textBlock(lead||item.title)}</div>
        ${description.map(part=>`<div class="campus-section prose">${textBlock(part)}</div>`).join('')}
      </div>
      <aside class="campus-practical"><h2>Informations pratiques</h2>
        <div class="campus-row">${icon('map-pin')}<div><strong>Localisation</strong><p>${esc(item.address||item.city||site.settings.country)}</p>${map}</div></div>
        <div class="campus-row">${icon('book-open')}<div><strong>Enseignement</strong><p>${esc(item.type)}</p></div></div>
        ${contact||item.website?`<div class="campus-row">${icon('mail')}<div><strong>Contact</strong>${contact}${item.website?`<a href="${esc(item.website)}">Site web ↗</a>`:''}</div></div>`:''}
        ${photos.length?'<a href="#photos">Voir les photos ↓</a>':''}
      </aside>
    </div>
    ${gallery}
    ${others.length?`<section class="campus-more"><h2>Les autres établissements</h2>${others.map(s=>`<a href="/etablissements/${encodeURIComponent(s.slug)}">${esc(s.title)}${icon('arrow-right')}</a>`).join('')}</section>`:''}
    </div>`,item.title);
  wirePhotos(item,photos);
}
function directoryDetail(item,churches) {
  const photos=placePhotos(churches?'churches':'schools',item);
  const pos=item.position;
  const heading=churches?'Église':item.type;
  const location=[item.city,item.region].filter(Boolean).join(' · ');
  const contact=safeContact(item.email,item.phone);
  const details=item.body?`<article class="place-panel"><h2>Présentation</h2>${bodyBlock(item)}</article>`:'';
  const map=item.mapUrl?`<a href="${esc(item.mapUrl)}" target="_blank" rel="noopener noreferrer">Lieu et photos sur Google Maps ↗</a>`:'';
  const gps=pos?`<p class="ci-address">${pos.approximate?'Centre de la localité · position approximative':'Position GPS de l’église'}<br><a href="https://www.openstreetmap.org/?mlat=${pos.lat}&amp;mlon=${pos.lon}">${pos.lat}, ${pos.lon} · OpenStreetMap ↗</a></p>`:'';
  const gallery=photos.length?`<section id="photos" class="place-panel place-album"><h2>En images · ${photos.length}</h2>
    <div class="cards album">${photos.map((url,i)=>`<button type="button" data-photo="${i}" aria-label="Agrandir la photo ${i+1}">${image(url,item.title+' · Photo '+(i+1))}</button>`).join('')}</div>${photoDialog()}</section>`:'';
  if(!churches)return schoolPage(item,photos,gallery);
  showPublic(banner({...item,eyebrow:heading,intro:location},churches?'/eglises':'/etablissements')+`
    <div class="wrap place-layout">${details}
    <section class="place-panel"><h2>Informations pratiques</h2>
    <div class="contact-lines">${location?`<p>${icon('map-pin')}${esc(location)}</p>`:''}
    ${item.address?`<p>${esc(item.address)}</p>`:''}${map}${gps}${contact}
    ${item.website?`<a href="${esc(item.website)}">${icon('arrow-up-right')}Site ou lien de contact</a>`:''}
    ${!contact&&getPage('contact')?'<a href="/contact">Contacter la mission →</a>':''}</div></section>
    ${gallery}</div>`,item.title);
  wirePhotos(item,photos);
}
function gallery(page) {
  showPublic(banner(page)+`<section class="wrap section compact">${bodyBlock(page)}${filters(site.categories)}<div class="cards" data-results>${site.galleries.map(item=>`<article class="action-card" data-category="${esc(item.category)}">
    <a class="card-picture" href="/galerie/${encodeURIComponent(item.slug)}" aria-label="${esc(item.title)}">${photo(item.cover || item.images[0],item.title,item.category)}</a>
    <div class="card-copy">${badge(item.category)}<h3><a href="/galerie/${encodeURIComponent(item.slug)}">${esc(item.title)}</a></h3><p>${item.images.length} photo${item.images.length===1?'':'s'}${item.video?' · 1 vidéo':''}</p>
    <a class="text-link" href="/galerie/${encodeURIComponent(item.slug)}">Voir l’album ${icon('arrow-right')}</a></div></article>`).join('')}</div>${noResults()}</section>`,page.title);
  wireFilters();
}
function album(item) {
  const photos=item.images.length?item.images:item.cover?[item.cover]:[];
  showPublic(banner({...item,eyebrow:item.category},'/galerie')+`<section class="wrap section compact">${item.video?'<video class="mh-album-video" controls preload="metadata" src="'+esc(item.video)+'"></video>':''}<div class="cards album">${photos.map((url,index)=>`<button type="button" data-photo="${index}" aria-label="Agrandir la photo ${index+1}">${image(url,item.title+' · Photo '+(index+1))}</button>`).join('')}</div>${photos.length||item.video?'':empty('Cet album est en préparation.','','image')}</section>
  ${photoDialog()}`,item.title);
  wirePhotos(item,photos);
}
function wirePhotos(item,photos) {
  if (!photos.length) return;
  const dialog=app.querySelector('.lightbox');
  let current=0;
  function setPhoto(index) {
    current=(index+photos.length)%photos.length;
    dialog.querySelector('img').src=photos[current];
    dialog.querySelector('img').alt=item.title+' · Photo '+(current+1);
    dialog.querySelector('p').textContent=`${current+1} / ${photos.length}`;
  }
  for (const button of app.querySelectorAll('[data-photo]')) button.addEventListener('click',()=>{setPhoto(Number(button.dataset.photo));dialog.showModal();});
  dialog.querySelector('.close-modal').onclick=()=>dialog.close();
  dialog.querySelector('.prev-photo').onclick=()=>setPhoto(current-1);
  dialog.querySelector('.next-photo').onclick=()=>setPhoto(current+1);
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
  dialog.addEventListener('keydown',event=>{if(event.key==='ArrowLeft')setPhoto(current-1);if(event.key==='ArrowRight')setPhoto(current+1);});
}
function statusBox() {return '<p class="form-status" role="status" aria-live="polite"></p>';}
function setStatus(form,message,error=false) {
  const status=form.querySelector('.form-status');
  status.classList.toggle('error',error);
  status.textContent=message;
}
function onSubmit(form,handler) {
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if (form.dataset.pending) return;
    const buttons=[...form.querySelectorAll('button[type="submit"]')];
    form.dataset.pending='true';
    for (const button of buttons) button.disabled=true;
    setStatus(form,'');
    try {await handler(form);}
    catch (error) {setStatus(form,error.message,true);}
    finally {delete form.dataset.pending;for (const button of buttons) button.disabled=false;}
  });
}
const field=(label,name,type='text',attrs='')=>`<label>${label}<input type="${type}" name="${name}" ${attrs}></label>`;
const submit=(label,symbol='arrow-right')=>`<button type="submit" class="button primary">${esc(label)}${icon(symbol)}</button>`;
function contact(page) {
  const s=site.settings;
  showPublic(banner(page)+`<section class="wrap section compact contact-layout">
    <div>${bodyBlock(page)}<p class="eyebrow section-kicker">${esc(s.shortName)}</p><h2>Coordonnées</h2><div class="contact-lines detail-contact"><p>${icon('map-pin')}${esc(s.address || s.country)}</p>${safeContact(s.email,s.phone)}</div></div>
    <form id="contact-form" class="form panel"><h2>Envoyer un message</h2><div class="form-grid">${field('Nom complet','name','text','required maxlength="120" autocomplete="name"')}${field('Adresse e-mail','email','email','required maxlength="254" autocomplete="email"')}</div>
    ${field('Objet','subject','text','required maxlength="180"')}<label>Message<textarea name="message" rows="6" minlength="5" maxlength="5000" required></textarea></label>
    <label class="honey" aria-hidden="true">Site web<input type="text" name="website" tabindex="-1" autocomplete="off"></label>
    ${submit('Envoyer le message','send')}${statusBox()}</form></section>`,page.title);
  const form=app.querySelector('#contact-form');
  const school=site.schools.find(s=>s.slug===query.get('ecole'));
  if(school){
    form.elements.subject.value=('Renseignements — '+school.title).slice(0,180);
    form.scrollIntoView({block:'center'});
  }
  if (previewContext) {
    for (const control of form.elements) control.disabled=true;
    setStatus(form,'Formulaire désactivé pendant l’aperçu.');
    return;
  }
  onSubmit(form,async form=>{await api('/api/contact',{method:'POST',body:formData(form)});form.reset();setStatus(form,'Votre message a été transmis à la mission.');});
}
function mission(page) {
  showPublic(banner(page)+`<section class="wrap section compact detail">${bodyBlock(page)}<div class="hero-buttons mission-links">${getPage('eglises')?link('/eglises','Découvrir nos églises'):''}${getPage('etablissements')?link('/etablissements','Voir nos établissements','light-outline'):''}</div></section>`,page.title);
}
function notFound() {
  showPublic(banner({title:'Page introuvable',eyebrow:'MIC-CI'})+`<section class="wrap section compact">${link('/','Revenir à l’accueil','light-outline','arrow-left')}</section>`,'Page introuvable');
}

const loginForm=()=>`<form class="form panel login-form"><h2>Connexion</h2>${field('Adresse e-mail','email','email','required autocomplete="username"')}${field('Mot de passe','password','password','required autocomplete="current-password"')}${submit('Se connecter','lock')}${statusBox()}</form>`;
function wireLogin(to) {
  onSubmit(app.querySelector('.login-form'),async form=>{
    const {user:account}=await api('/api/login',{method:'POST',body:formData(form)});
    location.assign(to.startsWith('/admin') && account.role!=='admin'?'/reseau':to);
  });
}
const signOutButton=()=>`<button type="button" class="button light-outline" data-logout>${icon('log-out')}Déconnexion</button>`;
function wireLogout(to='/') {
  const button=app.querySelector('[data-logout]');
  if (!button) return;
  button.onclick=async()=>{try{await api('/api/logout',{method:'POST'});location.assign(to);}catch(error){alert(error.message);}};
}
function accountForm() {
  return `<form class="form panel account-form"><h2>Modifier le mot de passe</h2>${field('Mot de passe actuel','current','password','required autocomplete="current-password"')}${field('Nouveau mot de passe','password','password','required minlength="12" autocomplete="new-password"')}<p class="field-hint">Utilisez au moins 12 caractères.</p>${submit('Enregistrer','check')}${statusBox()}</form>`;
}
function wireAccount() {
  onSubmit(app.querySelector('.account-form'),async form=>{
    await api('/api/account/password',{method:'POST',body:formData(form)});
    form.reset();setStatus(form,'Le mot de passe a été mis à jour.');
  });
}
function wireDelete(scope=app) {
  for (const button of scope.querySelectorAll('[data-delete]')) button.addEventListener('click',async()=>{
    if (!confirm(button.dataset.prompt || 'Supprimer définitivement cet élément ?')) return;
    button.disabled=true;
    try {await api(button.dataset.delete,{method:'DELETE'});location.reload();}
    catch (error) {alert(error.message);button.disabled=false;}
  });
}
async function network() {
  const page={title:'Espace des églises',eyebrow:'RÉSEAU MIC-CI',intro:'Un espace d’échange réservé aux églises de la mission.'};
  if (!user) {
    showPublic(banner(page)+`<section class="wrap section compact centered-form"><p>Les comptes sont créés par l’administration de la mission.</p>${loginForm()}</section>`,page.title);
    wireLogin('/reseau');return;
  }
  if (slug==='compte') {
    showPublic(banner({...page,title:'Mon compte'},'/reseau')+`<section class="wrap section compact centered-form">${accountForm()}</section>`,'Mon compte');
    wireAccount();return;
  }
  const {posts}=await api('/api/network');
  showPublic(banner(page)+`<section class="wrap section compact">
    <div class="network-tools"><p>Connecté en tant que <strong>${esc(user.name)}</strong></p><div>${link('/reseau/compte','Mon compte','light-outline','')}${user.role==='admin'?link('/admin','Administration','light-outline',''):''}${signOutButton()}</div></div>
    <div class="network-layout"><div class="post-list"><h2>Publications du réseau</h2>${posts.map(post=>`<article class="panel post"><div class="post-meta">${esc(post.author)} · ${formatDate(post.createdAt)}</div><h3>${esc(post.title)}</h3><div class="prose">${textBlock(post.body)}</div>${user.role==='admin'||user.id===post.authorId?`<button class="danger icon-button" type="button" aria-label="Supprimer la publication" data-delete="/api/network/${post.id}">${icon('trash-2')}</button>`:''}</article>`).join('') || empty('Aucune publication.','Les échanges entre églises apparaîtront ici.','users')}</div>
    <form id="network-form" class="form panel"><h2>Publier un message</h2>${field('Sujet','title','text','required maxlength="200"')}<label>Message<textarea name="body" rows="6" maxlength="6000" required></textarea></label>${submit('Publier','send')}${statusBox()}</form></div></section>`,page.title);
  wireLogout();wireDelete();
  onSubmit(app.querySelector('#network-form'),async form=>{await api('/api/network',{method:'POST',body:formData(form)});location.reload();});
}

const adminMenu=[
  ['','Tableau de bord','layout-dashboard'],['pages','Pages','files'],['actions','Actions','heart-handshake'],
  ['churches','Églises','church'],['schools','Établissements','graduation-cap'],['galleries','Galeries','images'],
  ['media','Médiathèque','image'],['messages','Messages reçus','inbox'],['users','Comptes','users'],['settings','Réglages','settings'],['account','Mon compte','lock']
];
const adminLabel=key=>adminMenu.find(item=>item[0]===key)?.[1] || 'Administration';
const adminSubtitles={pages:'Créez des pages et gérez leur publication et leur présence dans le menu.',actions:'Publiez des actions et choisissez celles mises à la une.',churches:'Gérez les fiches des églises qui apparaissent dans l’annuaire public.',schools:'Publiez les fiches des écoles, collèges, universités et centres de théologie.',galleries:'Créez des albums classés par domaine et ajoutez leurs photos.',messages:'Consultez les messages envoyés depuis le formulaire de contact.',users:'Créez les accès des églises et de l’équipe d’administration.',settings:'Personnalisez l’accueil, les chiffres clés et les coordonnées de la mission.'};
function showAdmin(title,content,subtitle='') {
  document.title=`${title} · Administration ${site.settings.shortName}`;
  app.innerHTML=`<div class="admin-layout"><aside class="admin-side" id="admin-navigation">${brand()}<p class="admin-caption">Administration</p><nav aria-label="Menu d’administration">${adminMenu.map(([key,label,symbol])=>`<a href="/admin${key?'/'+key:''}" ${slug===key?'aria-current="page"':''}>${icon(symbol)}${label}${key==='messages'&&adminData.messages.some(m=>!m.read)?'<i></i>':''}</a>`).join('')}</nav><a class="admin-site-link" href="/">${icon('arrow-up-right')}Voir le site public</a></aside>
  <div class="admin-main"><header class="admin-top"><button class="icon-button admin-menu-toggle" type="button" aria-label="Ouvrir le menu d’administration" aria-expanded="false" aria-controls="admin-navigation">${icon('menu')}</button><span>${esc(user.name)}</span>${signOutButton()}</header><main id="contenu" class="admin-content"><div class="admin-heading"><h1>${esc(title)}</h1>${subtitle?`<p>${esc(subtitle)}</p>`:''}</div>${content}</main></div></div>`;
  wireLogout('/admin');
  const toggle=app.querySelector('.admin-menu-toggle');
  const layout=app.querySelector('.admin-layout');
  const drawer=app.querySelector('.admin-side');
  const isOpen=()=>toggle.getAttribute('aria-expanded')==='true';
  function setDrawer(open) {
    layout.classList.toggle('admin-nav-open',open);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open?'Fermer le menu d’administration':'Ouvrir le menu d’administration');
    toggle.innerHTML=icon(open?'x':'menu');
    if (open) (drawer.querySelector('nav a[aria-current]') || drawer.querySelector('nav a')).focus();
  }
  toggle.addEventListener('click',()=>setDrawer(!isOpen()));
  document.addEventListener('click',event=>{
    const path=event.composedPath();
    if (isOpen() && !path.includes(drawer) && !path.includes(toggle)) setDrawer(false);
  });
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape' && isOpen()) {
      setDrawer(false);
      toggle.focus();
    }
  });
}
function overview() {
  const stats=['pages','churches','actions','galleries','schools','messages'];
  showAdmin('Tableau de bord',`<div class="admin-stats">${stats.map(key=>`<a class="panel admin-stat" href="/admin/${key}"><span class="stat-icon">${icon(adminMenu.find(item=>item[0]===key)[2])}</span><div><strong>${adminData[key].length}</strong><span>${adminLabel(key)}</span></div>${icon('arrow-up-right')}</a>`).join('')}</div>
    <div class="panel admin-quick"><h2>Accès rapides</h2><div>${link('/admin/pages?edit=new','Créer une page','light-outline','plus')}${link('/admin/churches?edit=new','Ajouter une église','light-outline','plus')}${link('/admin/galleries?edit=new','Créer un album','light-outline','plus')}${link('/reseau','Espace des églises','light-outline')}</div></div>`,'Gérez les contenus et les accès de la Mission Ivoiro-Coréenne.');
}
function contentLink(kind,item) {
  const paths={pages:pagePath(item),actions:'/actions/'+item.slug,churches:'/eglises/'+item.slug,schools:'/etablissements/'+item.slug,galleries:'/galerie/'+item.slug};
  return paths[kind];
}
const previewLink=(kind,id)=>`/admin/apercu?kind=${kind}&id=${id}`;
const editorLink=(kind,id)=>`/admin/${kind}?edit=${id}`;
function canViewPublic(kind,item) {
  const parent={actions:'actions',churches:'eglises',schools:'etablissements',galleries:'galerie'}[kind];
  return item.status==='published' && (!parent || getPage(parent));
}
const directoryKinds=['churches','schools'];
const directoryBatchLimit=500;
const directoryApi=kind=>'/api/admin/directories/'+kind;
function adminDirectoryImport(kind) {
  const isChurch=kind==='churches';
  const root=directoryApi(kind);
  showAdmin(isChurch?'Importer des églises':'Importer des établissements',`
    <div class="admin-bar">
      ${link('/admin/'+kind,'Retour aux fiches','light-outline','arrow-left')}
      ${link(root+'/template','Télécharger le modèle CSV','light-outline','download')}
    </div>
    <form id="directory-import" class="form panel editor-panel">
      <h2>Sélectionner le fichier</h2>
      <label>Fichier CSV<input name="file" type="file" accept=".csv,text/csv" aria-describedby="csv-requirements" required></label>
      <p id="csv-requirements" class="field-hint">Maximum 500 fiches et 1 Mo. ${isChurch?'Le nom est obligatoire.':'Le nom et le type sont obligatoires. Indiquez Primaire, Collège, Université ou Théologie.'} Si le slug est vide, il est généré à partir du nom et de la ville.</p>
      ${submit('Vérifier le fichier','search')}${statusBox()}
    </form>
    <section class="import-review" aria-label="Résultat de la vérification" hidden></section>
  `,'Vérifiez les lignes du fichier avant d’ajouter les nouvelles fiches en brouillon.');
  const form=app.querySelector('#directory-import');
  const upload=form.elements.file;
  const review=app.querySelector('.import-review');
  const clearReview=()=>{review.hidden=true;review.replaceChildren();};
  const contents=(file,token)=>{
    const body=new FormData();
    body.set('file',file);
    if (token) body.set('token',token);
    return body;
  };
  upload.addEventListener('change',()=>{clearReview();setStatus(form,'');});
  onSubmit(form,async()=>{
    clearReview();
    const file=upload.files[0];
    upload.disabled=true;
    try {
      const {rows,summary,token}=await api(root+'/import/preview',{method:'POST',body:contents(file)});
      showReview({rows,summary,token,file});
    } finally {upload.disabled=false;}
  });
  function showReview({rows,summary,token,file}) {
    const states={ready:'Prête à importer',duplicate:'Doublon ignoré',invalid:'À corriger'};
    review.innerHTML=`<div class="import-summary">
      <h2 tabindex="-1">Vérification du fichier</h2>
      <p>${summary.ready} à importer · ${summary.duplicate} doublon${summary.duplicate===1?'':'s'} · ${summary.invalid} ligne${summary.invalid===1?'':'s'} en erreur</p>
      ${summary.invalid?'<p class="form-status error">Corrigez les lignes signalées, puis vérifiez de nouveau votre fichier.</p>':''}
      </div>
      <div class="panel table-wrap" tabindex="0" aria-label="Lignes du fichier"><table><thead><tr><th scope="col">Ligne</th><th scope="col">Nom</th><th scope="col">Ville</th><th scope="col">Résultat</th></tr></thead><tbody>
      ${rows.map(row=>`<tr><td>${row.line}</td><td>${esc(row.title || '—')}</td><td>${esc(row.city || '—')}</td>
        <td><span class="state ${row.state==='ready'?'published':row.state==='invalid'?'invalid':''}">${states[row.state]}</span>${row.message?`<small>${esc(row.message)}</small>`:''}</td></tr>`).join('')}
      </tbody></table></div>
      <button class="button primary" type="button" ${summary.ready && !summary.invalid?'':'disabled'}>${icon('plus')}Importer en brouillon</button>
      ${statusBox()}`;
    review.hidden=false;
    review.querySelector('h2').focus();
    const commit=review.querySelector('button');
    commit.addEventListener('click',async()=>{
      commit.disabled=true;
      upload.disabled=true;
      const verify=form.querySelector('button[type=submit]');
      verify.disabled=true;
      setStatus(review,'Enregistrement des fiches…');
      try {
        const {added,skipped}=await api(root+'/import',{method:'POST',body:contents(file,token)});
        location.assign('/admin/'+kind+`?imported=${added}&skipped=${skipped}`);
      } catch (error) {
        setStatus(review,error.message,true);
        commit.disabled=error.status===409;
      } finally {
        upload.disabled=false;
        verify.disabled=false;
      }
    });
  }
}
function wireDirectoryPublication(kind,rows) {
  const form=app.querySelector('#directory-publish');
  if (!form) return;
  const choices=[...app.querySelectorAll('[data-draft-id]')];
  const all=app.querySelector('[data-select-drafts]');
  const details=new Map(rows.map(({id,version,slug})=>[id,{id,version,slug}]));
  const submitButton=form.querySelector('button[type=submit]');
  const selected=()=>choices.filter(choice=>choice.checked);
  function updateSelection() {
    const count=selected().length;
    form.querySelector('[data-selection-count]').textContent=`${count} fiche${count===1?'':'s'} sélectionnée${count===1?'':'s'}`;
    if (all) {
      all.checked=count===choices.length;
      all.indeterminate=count>0 && !all.checked;
    }
    submitButton.disabled=!count || count>directoryBatchLimit;
    setStatus(form,count>directoryBatchLimit?`Sélectionnez au maximum ${directoryBatchLimit} fiches.`:'',count>directoryBatchLimit);
  }
  for (const choice of choices) choice.addEventListener('change',updateSelection);
  all?.addEventListener('change',()=>{
    for (const choice of choices) choice.checked=all.checked;
    updateSelection();
  });
  onSubmit(form,async()=>{
    const items=selected().map(choice=>details.get(Number(choice.dataset.draftId)));
    const label=items.length===1?'cette fiche':`ces ${items.length} fiches`;
    if (!confirm(`Publier ${label} ?`)) return;
    for (const control of [...choices,all].filter(Boolean)) control.disabled=true;
    try {
      const {published}=await api(directoryApi(kind)+'/publish',{method:'POST',body:{items}});
      location.assign('/admin/'+kind+`?published=${published}`);
    } finally {
      for (const control of [...choices,all].filter(Boolean)) control.disabled=false;
    }
  });
  updateSelection();
}
function adminCollection(kind) {
  const directory=directoryKinds.includes(kind);
  if (directory && query.get('import')==='1') return adminDirectoryImport(kind);
  const edit=query.get('edit');
  if (edit) {
    const item=edit==='new'?{}:adminData[kind].find(row=>row.id===Number(edit));
    if (item) return adminEdit(kind,item);
  }
  const rows=adminData[kind];
  const drafts=directory?rows.filter(row=>row.status==='draft').length:0;
  const title=adminLabel(kind);
  const imported=directory?Number(query.get('imported')):0;
  const skipped=directory?Number(query.get('skipped')):0;
  const published=directory?Number(query.get('published')):0;
  const importedNotice=Number.isInteger(imported) && imported>0?`${imported} fiche${imported===1?' importée':'s importées'} en brouillon.${Number.isInteger(skipped) && skipped>0?` ${skipped} doublon${skipped===1?' ignoré':'s ignorés'}.`:''}`:'';
  const publishedNotice=Number.isInteger(published) && published>0?`${published} fiche${published===1?' publiée':'s publiées'}.`:'';
  showAdmin(title,`<div class="admin-bar"><span>${rows.length} élément${rows.length===1?'':'s'}</span><div class="row-actions">
    ${directory?link('/admin/'+kind+'?import=1','Importer un CSV','light-outline','file-up'):''}
    ${link('/admin/studio?kind='+kind,'Créer avec Studio','light-outline','layout-grid')}
    ${link('/admin/'+kind+'?edit=new','Ajouter','primary','plus')}</div></div>
    ${importedNotice || publishedNotice?`<p class="save-notice" role="status">${importedNotice || publishedNotice}</p>`:''}
    ${drafts?`<form id="directory-publish" class="panel directory-publish"><div><strong>Publication des brouillons</strong><p data-selection-count aria-live="polite"></p></div>
      ${submit('Publier la sélection','check')}${statusBox()}</form>`:''}
    ${rows.length?`<div class="panel table-wrap"><table><thead><tr>${drafts?`<th scope="col" class="selection-cell">${drafts<=directoryBatchLimit?'<input type="checkbox" data-select-drafts aria-label="Sélectionner tous les brouillons">':'Sélection'}</th>`:''}<th>Titre</th><th>Visibilité</th><th>Dernière modification</th><th>Actions</th></tr></thead><tbody>
      ${rows.map(item=>`<tr>${drafts?`<td class="selection-cell">${item.status==='draft'?`<input type="checkbox" data-draft-id="${item.id}" aria-label="Sélectionner ${esc(item.title)}">`:''}</td>`:''}<td><strong>${esc(item.title)}</strong><small>${esc(item.slug)}</small></td><td><span class="state ${item.status==='published'?'published':''}">${item.status==='published'?'Publié':'Brouillon'}</span></td>
      <td>${formatDate(item.updatedAt)}</td><td><div class="row-actions">${link('/admin/studio?id='+item.id+'&kind='+kind,'Studio','light-outline','layout-grid')}<a class="icon-button" title="Modifier"  aria-label="Modifier ${esc(item.title)}" href="${editorLink(kind,item.id)}">${icon('pencil')}</a>
      <a class="icon-button" title="Aperçu" aria-label="Aperçu de ${esc(item.title)}" href="${previewLink(kind,item.id)}">${icon('eye')}</a>
      ${canViewPublic(kind,item)?`<a class="icon-button" title="Voir sur le site" aria-label="Voir ${esc(item.title)} sur le site" href="${esc(contentLink(kind,item))}">${icon('arrow-up-right')}</a>`:''}
      ${kind==='pages' && adminData.fixedPages.includes(item.slug)?'':`<button type="button" class="icon-button danger" aria-label="Supprimer ${esc(item.title)}" data-delete="/api/admin/content/${kind}/${item.id}">${icon('trash-2')}</button>`}</div></td></tr>`).join('')}
    </tbody></table></div>`:empty('Aucun élément dans cette rubrique.','Utilisez Ajouter pour créer la première fiche.','files')}`,adminSubtitles[kind]);
  wireDelete();
  if (drafts) wireDirectoryPublication(kind,rows);
}
function select(label,name,choices,value) {
  return `<label>${label}<select name="${name}">${choices.map(([key,text])=>`<option value="${esc(key)}" ${value===key?'selected':''}>${esc(text)}</option>`).join('')}</select></label>`;
}
function renderEditorInput([key,label,type],item,kind) {
  const value=item[key] ?? '';
  if (type==='area') return `<label>${label}<textarea name="${key}" rows="${key==='body'?8:3}" maxlength="20000">${esc(value)}</textarea>${key==='body'?'<small>Utilisez une ligne vide entre les paragraphes, « # » pour un titre et « - » pour une liste.</small>':''}</label>`;
  if (type==='boolean') return `<label class="check"><input type="checkbox" name="${key}" ${value?'checked':''}>${label}</label>`;
  if (type==='status') return select(label,key,[['draft','Brouillon'],['published','Publié']],value);
  if (type==='category') return select(label,key,site.categories.map(item=>[item,item]),value);
  if (type==='place') {
    const choices=directoryKinds.flatMap(k=>adminData[k].map(row=>[placeKey(k,row),row.title+' · '+row.city]));
    return select(label,key,[['','Aucune association'],...choices],value);
  }
  if (type==='school') return select(label,key,['Primaire','Collège','Université','Théologie'].map(item=>[item,item]),value);
  if (type==='order') return field(label,key,'number',`value="${esc(value)}" min="0" max="99999" step="1" placeholder="${esc(item.id?item.id*10:'')}"`);
  if (type==='image' || type==='images') {
    const values=type==='images'?(Array.isArray(value)?value.join('\n'):''):value;
    return `<div class="media-field" data-media-field="${key}"><label>${label}${type==='images'?`<textarea name="${key}" rows="4" placeholder="Une URL par ligne">${esc(values)}</textarea>`:`<input name="${key}" value="${esc(values)}" placeholder="URL de l’image">`}</label>
      <div class="media-actions"><label class="upload-button">${icon('image-plus')}<span>Téléverser ${type==='images'?'des photos':'une image'}</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" ${type==='images'?'multiple':''}></label>
      <button type="button" class="button light-outline" data-media-picker>${icon('image')}Médiathèque</button></div><div class="media-preview"></div></div>`;
  }
  const locked=key==='slug' && kind==='pages' && adminData.fixedPages.includes(item.slug);
  return field(label,key,type==='email'?'email':type==='url'?'url':'text',`value="${esc(value)}" maxlength="254" ${key==='title'?'required':''} ${locked?'readonly':''}`);
}
async function uploadImages(files,onUpload) {
  const errors=[];
  for (const file of files) {
    if (file.size>(adminData.photoLimit || 8)*1024*1024) {
      errors.push(`${file.name} · Maximum ${adminData.photoLimit || 8} Mo par image.`);
      continue;
    }
    const body=new FormData();
    body.append('image',file);
    let uploaded;
    try {uploaded=await api('/api/admin/upload',{method:'POST',body});}
    catch (error) {errors.push(`${file.name} · ${error.message}`);continue;}
    adminData.media.unshift(uploaded);
    onUpload(uploaded);
  }
  if (errors.length) throw new Error(errors.join(' | '));
}
function bindMedia(form) {
  for (const media of form.querySelectorAll('[data-media-field]')) {
    const field=media.querySelector('[name]');
    const files=media.querySelector('input[type=file]');
    const preview=media.querySelector('.media-preview');
    function showImages() {
      preview.replaceChildren();
      for (const url of field.value.split('\n').map(line=>line.trim()).filter(line=>/^https?:\/\/|^\/(assets|media)\//.test(line)).slice(0,80)) {
        const img=document.createElement('img');
        img.src=url;img.alt='Aperçu de l’image';img.loading='lazy';preview.append(img);
      }
    }
    showImages();
    field.addEventListener('change',showImages);
    const place=url=>{
      if (field.tagName==='TEXTAREA') {
        const existing=field.value.trim().split('\n').filter(Boolean);
        field.value=[...new Set([...existing,url])].join('\n');
      } else field.value=url;
      field.dispatchEvent(new Event('input',{bubbles:true}));
      showImages();
    };
    media.querySelector('[data-media-picker]').onclick=()=>openMediaPicker(place);
    files.addEventListener('change',async()=>{
      const submitButton=form.querySelector('button[type=submit]');
      if (form.dataset.pending) return;
      form.dataset.pending='true';
      for (const input of form.querySelectorAll('input[type=file]')) input.disabled=true;
      submitButton.disabled=true;
      setStatus(form,'Téléversement des images…');
      try {
        if (field.tagName==='TEXTAREA' && field.value.split('\n').filter(line=>line.trim()).length+files.files.length>80) {
          throw new Error('Un album peut contenir jusqu’à 80 photos.');
        }
        await uploadImages(files.files,asset=>place(asset.url));
        setStatus(form,'Images prêtes. Enregistrez pour appliquer les changements.');
      } catch (error) {setStatus(form,error.message,true);}
      finally {
        files.value='';
        for (const input of form.querySelectorAll('input[type=file]')) input.disabled=false;
        submitButton.disabled=false;
        delete form.dataset.pending;
      }
    });
  }
}
const mediaSearch=()=>`<label class="search">${icon('search')}<input type="search" data-search placeholder="Nom de l’image" aria-label="Rechercher une image"></label>`;
function openMediaPicker(place) {
  const dialog=document.createElement('dialog');
  dialog.className='media-dialog';
  dialog.innerHTML=`<div class="media-picker-head"><h2>Choisir une image</h2><button class="icon-button" type="button" aria-label="Fermer">${icon('x')}</button></div>
    ${mediaSearch()}<div class="media-library" data-results>${adminData.media.map((asset,index)=>`<button type="button" class="media-tile" data-media-index="${index}">${image(asset.url,asset.title)}<span>${esc(asset.title)}</span></button>`).join('')}</div>${noResults('Aucune image trouvée.')}`;
  dialog.querySelector('[aria-label="Fermer"]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  for (const button of dialog.querySelectorAll('[data-media-index]')) button.onclick=()=>{
    place(adminData.media[Number(button.dataset.mediaIndex)].url);
    dialog.close();
  };
  document.body.append(dialog);
  wireFilters(dialog);
  dialog.showModal();
}
const mediaCard=asset=>`<article class="panel media-tile" data-searchable="${esc(asset.title)}">${image(asset.url,asset.title)}
  <div><strong>${esc(asset.title)}</strong><a class="text-link" href="${esc(asset.url)}" target="_blank" rel="noopener">Ouvrir l’image ${icon('arrow-up-right')}</a></div></article>`;
function adminMedia() {
  showAdmin('Médiathèque',`<form id="media-upload" class="form panel editor-panel">
    <h2>Ajouter des images</h2><label>Images à téléverser<input name="files" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple required><small>JPEG, PNG, WebP ou GIF. Maximum ${adminData.photoLimit || 8} Mo par fichier.</small></label>
    ${submit('Téléverser','image-plus')}${statusBox()}</form>
    ${mediaSearch()}<div class="media-library" data-results>${adminData.media.map(mediaCard).join('')}</div>${noResults('Aucune image trouvée.')}`,'Retrouvez les images du site et réutilisez-les depuis l’éditeur.');
  wireFilters();
  const search=app.querySelector('[data-search]');
  const results=app.querySelector('[data-results]');
  onSubmit(app.querySelector('#media-upload'),async form=>{
    const files=form.elements.files;
    const selected=[...files.files];
    files.disabled=true;
    setStatus(form,'Téléversement des images…');
    try {
      let count=0;
      await uploadImages(selected,asset=>{
        results.insertAdjacentHTML('afterbegin',mediaCard(asset));
        search.dispatchEvent(new Event('input'));
        count++;
      });
      form.reset();
      setStatus(form,count===1?'Image ajoutée.':`${count} images ajoutées.`);
    } finally {files.value='';files.disabled=false;}
  });
}
async function adminEdit(kind,item) {
  const config=adminData.fields[kind];
  const revisions=item.id?(await api('/api/admin/revisions/'+kind+'/'+item.id)).revisions:[];
  const versionDate=value=>new Intl.DateTimeFormat('fr-CI',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(new Date(value.replace(' ','T')+'Z'));
  showAdmin(item.id?'Modifier le contenu':'Ajouter un contenu',`<div class="admin-bar">${link('/admin/'+kind,'Retour à '+adminLabel(kind).toLowerCase(),'light-outline','arrow-left')}${item.id?link(previewLink(kind,item.id),'Aperçu enregistré','light-outline','eye'):''}</div>
    ${item.id?link('/admin/studio?id='+item.id+'&kind='+kind,'Ouvrir dans Studio','light-outline','layout-grid'):''}
    <form id="editor"  class="form panel editor-panel">${config.map(input=>renderEditorInput(input,item,kind)).join('')}
    ${kind==='pages' && item.slug==='accueil'?`<p class="field-hint">Les titres, boutons et chiffres clés de l’accueil sont modifiables dans <a href="/admin/settings">Réglages</a>.</p>`:''}
    ${submit('Enregistrer','check')}${statusBox()}</form>
    ${revisions.length?`<details class="panel revision-panel"><summary>Historique des versions (${revisions.length})</summary><ul>${revisions.map(version=>`<li><div><strong>${esc(version.title)}</strong><small>${versionDate(version.createdAt)} UTC</small></div><button type="button" class="button light-outline" data-revision="${version.id}">${icon('rotate-ccw')}Restaurer</button></li>`).join('')}</ul></details>`:''}`);
  const form=app.querySelector('#editor');
  bindMedia(form);
  if(kind==='churches')editMap(form);
  onSubmit(form,async()=>{
    const values=formData(form);
    for (const [key,,type] of config) {
      if (type==='boolean') values[key]=Boolean(values[key]);
      if (type==='images') values[key]=values[key].split('\n').map(line=>line.trim()).filter(Boolean);
    }
    if (item.id) values.version=item.version;
    await api('/api/admin/content/'+kind+(item.id?'/'+item.id:''),{method:item.id?'PUT':'POST',body:values});
    location.assign('/admin/'+kind+'?saved=1');
  });
  for (const button of app.querySelectorAll('[data-revision]')) button.onclick=async()=>{
    if (!confirm('Restaurer cette version du contenu ?')) return;
    button.disabled=true;
    try {await api('/api/admin/revisions/'+kind+'/'+item.id+'/'+button.dataset.revision,{method:'POST',body:{version:item.version}});location.assign(editorLink(kind,item.id)+'&saved=1');}
    catch (error) {button.disabled=false;setStatus(form,error.message,true);}
  };
}
const settingGroups={
  'Identité et coordonnées':{name:'Nom de la mission',shortName:'Sigle',country:'Pays',email:'Adresse e-mail',phone:'Téléphone',address:'Adresse',facebook:'URL Facebook',youtube:'URL YouTube',footerText:'Texte du pied de page'},
  'Sections de l’accueil':{missionHeading:"Titre de la mission",pillarChurch:"Églises · titre",pillarChurchText:"Églises · présentation",pillarEducation:"Formation · titre",pillarEducationText:"Formation · présentation",pillarHelp:"Solidarité · titre",pillarHelpText:"Solidarité · présentation",schoolHeading:"Titre des écoles",galleryHeading:"Titre de la galerie",contactHeading:"Titre du contact"},
  'Accueil':{heroPhoto:'Image principale (URL ou médiathèque)',heroTitle:'Titre principal',heroAccent:'Suite du titre',heroText:'Introduction',primaryCta:'Bouton de présentation',secondaryCta:'Bouton de l’annuaire',featuredLabel:'Surtitre des actions',featuredTitle:'Titre des actions',featuredText:'Introduction des actions'},
  'Présentation institutionnelle':{presidentTitle:'Titre du message',presidentName:'Signature',presidentPhoto:'Portrait (URL HTTPS ou médiathèque)',presidentText:'Message de la présidence',faculty:'Enseignants, une ligne par personne (nom | matière)',faith:'Profession de foi',leaders:'Direction, une ligne par personne (nom | fonction | URL du portrait)',motto:'Devise ou verset'},
  'Chiffres clés':{statsTitle:'Libellé de la section',churchCount:'Nombre d’églises',churchLabel:'Libellé des églises',schoolCount:'Nombre de niveaux',schoolLabel:'Libellé des niveaux',theologyCount:'Nombre d’écoles de théologie',theologyLabel:'Libellé de la théologie',domainCount:'Nombre de domaines',domainLabel:'Libellé des domaines'},
  'Réseau':{networkLabel:'Surtitre',networkTitle:'Titre',networkText:'Présentation'}
};
function adminSettings() {
  const values=adminData.settings;
  showAdmin('Réglages',`<form id="settings" class="form settings-form">${Object.entries(settingGroups).map(([group,pairs])=>`<fieldset class="panel"><legend>${group}</legend><div class="form-grid">${Object.entries(pairs).map(([key,label])=>['presidentText','faculty','faith','leaders'].includes(key)?'<label>'+esc(label)+'<textarea name="'+key+'" rows="6" maxlength="20000">'+esc(values[key])+'</textarea></label>':field(label,key,key==='email'?'email':['facebook','youtube'].includes(key)?'url':'text',`value="${esc(values[key])}" maxlength="1000"`)).join('')}</div></fieldset>`).join('')}${submit('Enregistrer les réglages','check')}${statusBox()}</form>`,adminSubtitles.settings);
  onSubmit(app.querySelector('#settings'),async form=>{await api('/api/admin/settings',{method:'PUT',body:formData(form)});setStatus(form,'Réglages enregistrés.');});
}
function adminMessages() {
  showAdmin('Messages reçus',`<div class="post-list">${adminData.messages.map(message=>`<article class="panel post"><div class="post-meta"><span class="state ${message.read?'published':''}">${message.read?'Lu':'Nouveau'}</span> ${formatDate(message.created_at)}</div><h2>${esc(message.subject)}</h2><p><strong>${esc(message.name)}</strong> · <a href="mailto:${esc(message.email)}">${esc(message.email)}</a></p>
    <div class="prose">${textBlock(message.message)}</div><div class="row-actions"><button class="button light-outline" type="button" data-message="${message.id}" data-read="${message.read?0:1}">${icon('check')}${message.read?'Marquer comme non lu':'Marquer comme lu'}</button><button type="button" class="icon-button danger" aria-label="Supprimer le message" data-delete="/api/admin/messages/${message.id}">${icon('trash-2')}</button></div></article>`).join('') || empty('Aucun message reçu.','','inbox')}</div>`,adminSubtitles.messages);
  wireDelete();
  for (const button of app.querySelectorAll('[data-message]')) button.onclick=async()=>{
    try {await api('/api/admin/messages/'+button.dataset.message,{method:'PUT',body:{read:button.dataset.read==='1'}});location.reload();}
    catch (error) {alert(error.message);}
  };
}
function adminUsers() {
  showAdmin('Comptes',`<div class="panel table-wrap"><table><thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Actions</th></tr></thead>
    <tbody>${adminData.users.map(account=>`<tr><td><strong>${esc(account.name)}</strong></td><td>${esc(account.email)}</td><td>${account.role==='admin'?'Administration':'Membre du réseau'}</td><td>${account.id===user.id?'Compte actuel':`<button class="icon-button danger" type="button" aria-label="Supprimer le compte de ${esc(account.name)}" data-delete="/api/admin/users/${account.id}">${icon('trash-2')}</button>`}</td></tr>`).join('')}</tbody></table></div>
    <form id="user-form" class="form panel editor-panel"><h2>Créer un compte</h2><div class="form-grid">${field('Nom affiché','name','text','required maxlength="120"')}${field('Adresse e-mail','email','email','required maxlength="254"')}${field('Mot de passe initial','password','password','required minlength="12" autocomplete="new-password"')}${select('Rôle','role',[['member','Membre du réseau'],['admin','Administration']],'member')}</div>${submit('Créer le compte','plus')}${statusBox()}</form>`,adminSubtitles.users);
  wireDelete();
  onSubmit(app.querySelector('#user-form'),async form=>{await api('/api/admin/users',{method:'POST',body:formData(form)});location.reload();});
}
const publicRoutes={
  mission:['pages',mission],
  eglises:['churches',page=>directory(page,'churches'),item=>directoryDetail(item,true)],
  actions:['actions',actions,actionDetail],
  galerie:['galleries',gallery,album],
  contact:['pages',contact],
  etablissements:['schools',page=>directory(page,'schools'),item=>directoryDetail(item,false)],
  pages:['pages',null,custom]
};
function display(entry,render) {
  if(entry.layout?.length) {
    if(entry.layout.some(b=>b.type==='native'))render(entry);
    else showPublic('',entry.title);
    const main=app.querySelector('#contenu');
    mountLayout(main,entry,site,api,{native:[...main.childNodes]});
  } else render(entry);
  if (entry.metaTitle) document.title=entry.metaTitle;
}
async function adminPreview() {
  const kind=query.get('kind');
  const id=query.get('id');
  const collection=Object.entries(publicRoutes).find(([,config])=>config[0]===kind && config[2]);
  if (!collection || !/^\d+$/.test(id || '')) {notFound();return;}
  let entry;
  try {({entry}=await api(`/api/admin/preview/${kind}/${id}`));}
  catch {
    showPublic(banner({title:'Aperçu indisponible',eyebrow:'ADMINISTRATION'})+`<section class="wrap section compact">${link('/admin/'+kind,'Retour à la liste','light-outline','arrow-left')}</section>`,'Aperçu indisponible');
    return;
  }
  previewContext={status:entry.status,editor:editorLink(kind,id)};
  const render=kind==='pages'
    ? entry.slug==='accueil'?home: (Object.hasOwn(sections,entry.slug)?publicRoutes[entry.slug][1]:custom)
    : collection[1][2];
  display(entry,render);
}
async function administration() {
  if (!user || user.role!=='admin') {
    showPublic(banner({title:'Administration',eyebrow:'MIC-CI',intro:'Gérez les pages, les actions et les galeries de la mission.'})+`<section class="wrap section compact centered-form">${user?empty('Accès réservé à l’administration.','','lock')+link('/reseau','Ouvrir l’espace des églises','light-outline'):loginForm()}</section>`,'Administration');
    if (!user) wireLogin('/admin'+(slug?'/'+encodeURIComponent(slug):'')+location.search);
    return;
  }
  if(slug==='simulation'){
    const entry=JSON.parse(sessionStorage.getItem('mic-preview'));
    if(!entry)return notFound();
    const {normalizeLayout}=await import('./layout.js');
    entry.layout=normalizeLayout(entry.layout);
    const kind=entry.previewKind||'pages';
    if(kind==='churches'){
      const {locate}=await import('./locations.js');
      entry.position=locate(entry,await fetch('/assets/cities-ci.json').then(r=>r.json()));
    }
    const detail=Object.values(publicRoutes).find(([k,,fn])=>k===kind&&fn)?.[2];
    previewContext={status:'draft',editor:'/admin/studio?kind='+encodeURIComponent(kind)+(entry.id?'&id='+Number(entry.id):'')};
    display(entry,kind!=='pages'?detail:entry.slug==='accueil'?home:Object.hasOwn(sections,entry.slug)?publicRoutes[entry.slug][1]:custom);
    app.querySelectorAll('main form').forEach(f=>f.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation()},true));
    return;
  }
  if (slug==='apercu') {await adminPreview();return;}
  adminData=await api('/api/admin');
  if(slug==='studio'){
    const {studio}=await import('./studio.js');
    return studio({app,api,site,adminData,user,icon,id:query.get('id'),kind:query.get('kind')||'pages',contentLink,renderEditorInput,bindMedia,settingGroups});
  }
  if (['pages','actions','churches','schools','galleries'].includes(slug)) await adminCollection(slug);
  else if (slug==='media') adminMedia();
  else if (slug==='settings') adminSettings();
  else if (slug==='messages') adminMessages();
  else if (slug==='users') adminUsers();
  else if (slug==='account') {showAdmin('Mon compte',accountForm());wireAccount();}
  else overview();
  if (query.get('saved')==='1') app.querySelector('.admin-heading').insertAdjacentHTML('afterend','<p class="save-notice" role="status">Contenu enregistré.</p>');
}
async function init() {
  site=await api('/api/site');
  if (pathParts.length>2) {notFound();return;}
  if (route==='admin' || route==='reseau') {
    ({user}=await api('/api/session'));
    await (route==='admin'?administration():network());
    return;
  }
  if (!route) {display(getPage('accueil'),home);return;}
  if (!Object.hasOwn(publicRoutes,route)) {notFound();return;}
  const [kind,overview,detail]=publicRoutes[route];
  const entry=slug?lookup(kind,slug):getPage(route);
  const rootPage=route==='pages'?true:getPage(route);
  const render=slug?detail:overview;
  if (!entry || !render || !rootPage) {notFound();return;}
  display(entry,render);
}
function custom(page) {showPublic(banner(page)+`<article class="wrap section compact detail">${bodyBlock(page)}</article>`,page.title);}
init().catch(error=>{app.innerHTML=`<div class="loading"><p>${esc(error.message)}</p><a href="/">Réessayer</a></div>`;});
