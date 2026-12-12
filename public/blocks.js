import {types,sizes,validLink} from './layout.js';
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dynamic={churches:'eglises',actions:'actions',schools:'etablissements',galleries:'galerie'};
function rich(v){
  return esc(v).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/__(.+?)__/g,'<em>$1</em>').replace(/~~(.+?)~~/g,'<s>$1</s>');
}
function inner(b,site,page){
  const vars={titre:page.title,introduction:page.intro,mission:site.settings.name,eglises:site.churches.length,ecoles:site.schools.length,annee:new Date().getFullYear()};
  const text=(b.text||'').replace(/{{(\w+)}}/g,(m,k)=>Object.hasOwn(vars,k)?vars[k]:m);
  const lines=text.split('\n').filter(Boolean);
  const target=b.blank?' target="_blank" rel="noopener noreferrer"':'';
  const href=validLink(b.url)?esc(b.url):'#';
  const tag=['h1','h2','h3','h4'].includes(b.level)?b.level:'h2';
  const images=(b.images||[]).map(src=>'<img loading="lazy" src="'+esc(src)+'" alt="'+esc(b.alt)+'">');
  switch(b.type){
    case 'heading':return '<'+tag+'>'+rich(text)+'</'+tag+'>';
    case 'text':return '<p>'+rich(text)+'</p>';
    case 'button':return '<a class="pb-cta" href="'+href+'"'+target+'>'+esc(text)+'</a>';
    case 'quote':return '<blockquote>'+rich(text)+'<cite>'+esc(b.label)+'</cite></blockquote>';
    case 'list':return '<ul>'+lines.map(l=>'<li>'+rich(l)+'</li>').join('')+'</ul>';
    case 'faq':return lines.map(l=>{const [q,...a]=l.split('|');return '<details><summary>'+esc(q)+'</summary>'+rich(a.join('|'))+'</details>'}).join('');
    case 'image':return (b.url?'<a href="'+href+'"'+target+'>':'')+(images[0]||'')+(b.url?'</a>':'')+'<small>'+esc(b.label)+'</small>';
    case 'gallery':return '<div class="pb-grid">'+images.map((im,i)=>'<a href="'+esc(b.images[i])+'" target="_blank" rel="noopener">'+im+'</a>').join('')+'</div>';
    case 'audio':case 'video':return b.url?'<'+b.type+' controls preload="metadata" src="'+href+'"></'+b.type+'>':'';
    case 'line':return '<hr>';
    case 'progress':return esc(text)+' <b>'+(b.value||0)+' %</b><progress max="100" value="'+(b.value||0)+'"></progress>';
    case 'count':return esc(text)+' <strong data-count="'+esc(b.date)+'"></strong>';
    case 'form':{
      const extra=(b.questions||'').split('\n').filter(Boolean).map((line,i)=>{
        const [label,type]=line.split('|');
        return '<label>'+esc(label)+'<input type="'+esc(type)+'" maxlength="120" name="extra'+i+'"></label>';
      }).join('');
      return '<form class="form"><h3>'+esc(text)+'</h3><label>Nom<input name="name" required maxlength="120"></label><label>E-mail<input type="email" name="email" required maxlength="254"></label><label>Objet<input name="subject" required maxlength="180"></label>'+extra+'<label>Message<textarea name="message" minlength="5" maxlength="5000" required></textarea></label><button class="pb-cta">'+esc(b.label||'Envoyer')+'</button><output role="status"></output></form>';
    }
  }
  if(Object.hasOwn(dynamic,b.type)){
    const route=dynamic[b.type];
    const rows=site.pages.some(p=>p.slug===route)?site[b.type].filter(r=>[r.title,r.city,r.category,r.region,r.type].join(' ').toLowerCase().includes((b.filter||'').toLowerCase())).slice(0,b.value||12):[];
    return '<div class="pb-grid">'+(rows.map(r=>'<a class="pb-card" href="/'+route+'/'+encodeURIComponent(r.slug)+'">'+(r.cover?'<img loading="lazy" src="'+esc(r.cover)+'" alt="">':'')+'<strong>'+esc(r.title)+'</strong><small>'+esc(r.city||r.category)+'</small></a>').join('')||'Aucun résultat publié.')+'</div>';
  }
  return '';
}
export function mount(root,page,site,api,{editing=false,native}={}){
  root.classList.add('pb-root');
  root.replaceChildren();
  function draw(parent,b,path){
    const el=document.createElement('div');
    el.className='pb-block pb-'+b.type;
    el.dataset.path=path;
    if(b.anchor)el.id='bloc-'+b.anchor;
    parent.append(el);
    if(b.type==='native'&&native)el.append(...native);
    else if(b.children)b.children.forEach((c,i)=>draw(el,c,path+'.'+i));
    else el.innerHTML=inner(b,site,page);
    if(editing&&['audio','video'].includes(b.type)&&!b.url)el.textContent=types[b.type][0]+' · indiquez le lien du fichier';
    if(editing&&!el.textContent.trim()&&!el.children.length)el.textContent=types[b.type][0];
    if(editing&&b.type==='native')el.textContent='▤   Contenu classique · '+page.title;
    if(editing&&b.type==='count')el.querySelector('[data-count]').textContent=b.date?.replace('T',' ')||'';
    if(!editing && b.type==='form'){
      const form=el.querySelector('form');
      form.onsubmit=async e=>{
        e.preventDefault();form.querySelector('button').disabled=true;
        try{
          const data=Object.fromEntries(new FormData(form));
          const rows=(b.questions||'').split('\n').filter(Boolean);
          const answers=rows.map((row,i)=>data['extra'+i]?row.split('|')[0]+' — '+data['extra'+i]:'').filter(Boolean);
          data.message=[data.message,...answers,'Page — '+page.title].join('\n');
          if(data.message.length>5000)throw Error('Le message et les réponses dépassent 5 000 caractères.');
          await api('/api/contact',{method:'POST',body:data});form.reset();form.querySelector('output').textContent='Message envoyé.'}
        catch(err){form.querySelector('output').textContent=err.message}
        finally{form.querySelector('button').disabled=false}
      };
    }
  }
  page.layout.forEach((b,i)=>draw(root,b,String(i)));
  function update(){
    const width=root.clientWidth;
    const device=root.dataset.device||(width<=600?'mobile':width<=950?'tablet':'desktop');
    for(const el of root.querySelectorAll('[data-path]')){
      const raw=el.dataset.path.split('.').reduce((p,i)=>p.children[i],{children:page.layout});
      const b={...raw,...(device==='desktop'?{}:raw.tablet),...(device==='mobile'?raw.mobile:{})};
      el.removeAttribute('style');
      const hidden=device==='desktop'?raw.hidden:raw[device]?.hidden;
      el.hidden=!!hidden&&!editing;
      el.classList.toggle('pb-muted',!!hidden&&editing);
      const s=el.style;
      for(const k of Object.keys(sizes)){
        const v=b[k];
        if(v==null)continue;
        if(k==='duration'||k==='delay'){s[k==='duration'?'animationDuration':'animationDelay']=v+'ms';continue}
        if(k==='columns'){s.setProperty('--cols',v);continue}
        const prop={size:'fontSize',weight:'fontWeight',height:'minHeight',border:'borderWidth',radius:'borderRadius',margin:'marginBlock'}[k]||k;
        s[prop]=v+(k==='weight'?'':k==='width'?'%':'px');
      }
      if(device==='mobile'&&raw.mobile?.columns==null)s.setProperty('--cols',1);
      if(b.flow==='flex'&&b.type==='group')s.display='flex';
      if(b.height)s.setProperty('--photo',b.height+'px');
      if(b.gap!=null)s.setProperty('--space',b.gap+'px');
      if(b.accent)s.setProperty('--accent',b.accent);
      if(b.fit)s.setProperty('--fit',b.fit);
      if(b.border)s.borderStyle='solid';
      if(b.font)s.fontFamily=b.font;
      if(b.align)s.textAlign=b.align;
      if(b.background)s.backgroundColor=b.background;
      if(b.color)s.color=b.color;
      el.dataset.shadow=b.shadow||'';
      el.dataset.motion=b.motion||'';
    }
  }
  update();
  if(!editing){
    new ResizeObserver(update).observe(root);
    for(const el of root.querySelectorAll('[data-count]')){
      const tick=()=>{
        const s=Math.max(0,Math.floor((Date.parse(el.dataset.count)-Date.now())/1000));
        el.textContent=s?[Math.floor(s/86400)+' j',Math.floor(s/3600)%24+' h',Math.floor(s/60)%60+' min',s%60+' s'].join(' '):'Terminé';
        if(s&&el.isConnected)setTimeout(tick,1000);
      };tick();
    }
  }
}
