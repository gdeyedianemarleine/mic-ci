import {mount,esc} from './blocks.js';
import {normalizeLayout,types,sizes,options} from './layout.js';

function block(type,extra={}){
  const defaults={
    group:{children:[],columns:1,padding:28,gap:18,background:'#f5f6f0'},
    text:{text:'Écrivez votre texte ici.',size:17},heading:{text:'Votre titre',level:'h2',size:42,mobile:{size:30}},
    button:{text:'Découvrir',url:'/mission'},image:{images:['/assets/solidarite.webp'],alt:'Illustration de solidarité'},
    gallery:{images:['/assets/education.webp','/assets/sante.webp','/assets/theologie.webp'],columns:3},
    list:{text:'Premier élément\nDeuxième élément'},quote:{text:'Une parole à partager',label:'Source'},
    faq:{text:'Comment nous rejoindre ?|Contactez la mission.\nOù sommes-nous ?|En Côte d’Ivoire.'},
    progress:{value:70,text:'Objectif'},count:{text:'Prochaine rencontre',date:new Date(Date.now()+86400000).toISOString().slice(0,16)},
    form:{text:'Nous écrire',label:'Envoyer'},space:{height:60},line:{margin:12}
  };
  return {type,...defaults[type],...extra};
}
const hero=()=>block('group',{background:'#153e35',color:'#ffffff',padding:60,mobile:{padding:24},children:[
  block('text',{text:'{{mission}}   /   Côte d’Ivoire',color:'#ffb687',weight:700}),
  block('heading',{level:'h1',text:'{{titre}}',size:56}),
  block('text',{text:'{{introduction}}'}),block('button',{text:'Nous contacter',url:'/contact'})
]});
const models={
  'Bannière':()=>[hero()],
  'Deux colonnes':()=>[block('group',{columns:2,children:[block('image'),block('group',{children:[block('heading'),block('text'),block('button')]})]})],
  'Réseau de la mission':()=>[hero(),block('group',{children:[block('heading',{text:'Les églises'}),block('churches'),block('heading',{text:'Les établissements'}),block('schools')]})],
  'Projet solidaire':()=>[hero(),block('group',{children:[block('gallery'),block('progress'),block('actions',{filter:'Solidarité'}),block('form')]})],
  'Événement':()=>[hero(),block('group',{children:[block('count',{size:24}),block('image'),block('faq'),block('form')]})]
};
const names={duration:'Durée (ms)',delay:'Délai (ms)',size:'Taille du texte',weight:'Graisse',padding:'Marge interne',margin:'Marge verticale',height:'Hauteur min.',width:'Largeur (%)',radius:'Arrondi',gap:'Espacement',columns:'Colonnes',border:'Bordure',align:'Alignement',font:'Police',motion:'Animation',shadow:'Ombre',level:'Balise',fit:'Cadrage',flow:'Disposition'};
const translations={left:'Gauche',center:'Centre',right:'Droite',justify:'Justifié',fade:'Fondu',rise:'Montée',zoom:'Zoom',slide:'Glissement',soft:'Douce',deep:'Forte',cover:'Remplir',contain:'Ajuster',grid:'Grille',flex:'Flexible'};
const clone=structuredClone;
export async function studio({app,site,adminData,api,icon,user,id,kind,contentLink,renderEditorInput,bindMedia,settingGroups}){
  const css=document.createElement('link');css.rel='stylesheet';css.href='/studio.css';document.head.append(css);
  if(!['pages','actions','schools','churches','galleries'].includes(kind))throw Error('Rubrique inconnue.');
  const config=adminData.fields[kind];
  const original=id?adminData[kind].find(p=>p.id===Number(id)):{
    title:kind==='pages'?'Nouvelle page':'Nouvelle fiche',status:'draft',
    ...(kind==='pages'?{intro:'Découvrez la vie de la mission.',layout:[hero()]}:{images:[],category:site.categories[0],type:'Primaire'})
  };
  if(!original)throw Error('Page introuvable.');
  let page=clone(original);
  if(!page.layout?.length)page.layout=[block('native')];
  let selected='0',device='desktop',tab='blocks',panel='content',drag,clipboard,dirty=false,saving=false;
  const undo=[],redo=[];

  const key='mic-studio-'+user.id+'-'+kind+'-'+(id||'new');
  const libraryKey='mic-models-'+user.id;
  const library=JSON.parse(localStorage.getItem(libraryKey)||'[]');
  const draft=id?await api('/api/admin/studio/'+id):{};
  let draftToken=draft.token;
  const snapshot=JSON.parse(sessionStorage.getItem(key)||'null');
  const cached=snapshot?.page;
  if(cached&&snapshot.draftToken!==draftToken)alert('Une copie plus récente existe sur le serveur.');
  if(cached&&snapshot.draftToken===draftToken&&cached.version===page.version&&confirm('Reprendre la copie automatique de cet onglet ?')){
    try{cached.layout=normalizeLayout(cached.layout);page=cached;dirty=true;}
    catch{alert('La copie locale est invalide. La version du serveur sera utilisée.')}
  }
  if(!dirty&&draft.page){
    if(draft.page.version===page.version&&confirm('Reprendre votre copie privée du serveur ?'))page=draft.page;
    else if(draft.page.version!==page.version&&confirm('La page en ligne a changé. Charger seulement les blocs de votre ancienne copie pour les comparer avec la page publiée ?')){
      page.layout=draft.page.layout;dirty=true;
    }
  }
  const btn=(action,label,symbol='',compact=false)=>'<button type="button" data-act="'+action+'" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+icon(symbol)+(compact?'':esc(label))+'</button>';
  app.innerHTML=`<div class="studio">
  <header><a href="/admin/${kind}" title="Retour à la liste">${icon('arrow-left')} <b>MIC·CI</b> Studio</a>
    <div>${btn('undo','Annuler','undo-2',true)}${btn('redo','Rétablir','redo-2',true)}</div>
    <div>${btn('desktop','Ordinateur','monitor',true)}${btn('tablet','Tablette','tablet',true)}${btn('mobile','Téléphone','smartphone',true)}</div>
    <div>${btn('assistant','Assistant IA')}${btn('preview','Aperçu','eye')}${btn('draft',original.status==='published'?'Copie privée':'Brouillon')}${btn('publish',original.status==='published'?'Mettre à jour':'Publier','check')}</div>
  </header>
  <aside class="library"><nav>${btn('blocks','Blocs')}${btn('models','Modèles')}${btn('layers','Plan')}</nav><section></section></aside>
  <section class="workbench"><div class="paper"><div id="canvas"></div><button class="append" data-act="append">${icon('plus')} Ajouter une section</button></div></section>
  <aside class="inspector"><nav>${btn('content','Bloc')}${btn('style','Style')}${btn('page','Page')}</nav><section></section></aside>
  <footer><span></span><output role="status"></output></footer></div>`;
  const $=s=>app.querySelector(s),canvas=$('#canvas'),paper=$('.paper'),left=$('.library section'),right=$('.inspector section');
  const notify=msg=>$('footer output').textContent=msg;
  const parts=p=>p===''?[]:p.split('.').map(Number);
  const parent=p=>parts(p).slice(0,-1).join('.');
  const index=p=>parts(p).at(-1);
  const at=p=>parts(p).reduce((n,i)=>n?.children?.[i],{children:page.layout});
  const path=(p,i)=>p?p+'.'+i:String(i);
  const current=()=>selected===''?null:at(selected);
  function remember(){
    undo.push({page:clone(page),selected});if(undo.length>60)undo.shift();redo.length=0;
  }
  function backup(){
    dirty=true;
    try{sessionStorage.setItem(key,JSON.stringify({page,draftToken}));notify('Copie automatique dans cet onglet')}
    catch{notify('Copie locale indisponible. Enregistrez la page.')}
    bar();
  }
  function bar(){
    $('footer span').textContent=page.title+'  ·  '+(page.status==='published'?'En ligne':'Brouillon')+(dirty?'  • Modifié':'');
    for(const b of app.querySelectorAll('button[data-act]'))b.classList.toggle('active',[tab,device,panel].includes(b.dataset.act));
    $('[data-act=undo]').disabled=!undo.length;$('[data-act=redo]').disabled=!redo.length;
  }
  function paint(){
    canvas.dataset.device=device;
    paper.dataset.size=device;
    mount(canvas,page,site,api,{editing:true});
    for(const el of canvas.querySelectorAll('[data-path]')){
      el.draggable=true;
      el.classList.toggle('picked',el.dataset.path===selected);
    }
    canvas.querySelectorAll('input,button,textarea').forEach(e=>e.disabled=true);
  }
  function layers(arr,p=''){
    return arr.map((b,i)=>{
      const k=path(p,i);
      return `<button draggable="true" data-layer="${k}" class="${k===selected?'active':''}">${'　'.repeat(parts(p).length)}${icon(types[b.type][1])}${esc(b.text?.slice(0,18)||types[b.type][0])}</button>`+(b.children?layers(b.children,k):'');
    }).join('');
  }
  function libraryView(){
    if(tab==='layers')left.innerHTML='<h3>Structure</h3><div class="tree">'+layers(page.layout)+'</div><small>Glissez un bloc sur un autre pour le placer avant. Sur une section, il est ajouté à l’intérieur.</small>';
    if(tab==='blocks')left.innerHTML='<input placeholder="Rechercher un bloc" aria-label="Rechercher un bloc" id="search"><h3>Éléments</h3><div class="tiles">'+Object.entries(types).map(([k,[label,i]])=>'<button draggable="true" data-add="'+k+'">'+icon(i)+label+'</button>').join('')+'</div><small>Cliquez ou glissez sur la page. Double-cliquez sur un texte pour le modifier.</small>';
    if(tab==='models')left.innerHTML='<h3>Compositions</h3>'+Object.keys(models).map((m,i)=>btn('model'+i,m,'plus')).join('')+'<h3>Mes modèles</h3><small>Sur ce navigateur</small>'+btn('keep','Mémoriser la sélection','save')+library.map((o,i)=>'<div class="tools">'+btn('load'+i,o.name,'plus')+btn('forget'+i,'Supprimer','trash-2',true)+'</div>').join('')+'<h3>Transférer la page</h3>'+btn('export','Exporter en JSON','download')+'<label>Importer des blocs JSON<input type="file" id="import" accept=".json"></label>';
  }
  function inspect(){
    const b=current();
    const src=panel==='page'?page:panel==='style'&&device!=='desktop'?b?.[device]||{}:b;
    function field(k,label,type='text',attrs=''){
      const v=src?.[k]??'';
      const control=type==='area'?'<textarea rows="4">'+esc(v)+'</textarea>':type==='select'?'<select><option value="">Par défaut</option>'+options[k].map(o=>'<option value="'+o+'" '+(o===v?'selected':'')+'>'+(translations[o]||o)+'</option>').join('')+'</select>':'<input type="'+type+'" '+(type==='checkbox'?(v?'checked':''):'value="'+esc(v||(v===0?0:type==='color'?'#17392f':''))+'"')+' '+attrs+'>';
      return '<label>'+esc(label)+control.replace(/^<(\w+)/,'<$1 data-key="'+k+'"')+'</label>';
    }
    if(panel==='page'){
      right.innerHTML='<h3>Informations</h3><form class="studio-fields">'+config.filter(([key])=>key!=='status').map(f=>renderEditorInput(f,page,kind)).join('')+'<p class="form-status" role="status"></p><button type="submit" hidden></button></form>'+
        btn('duplicatePage','Dupliquer en brouillon','copy')+(id?'<a href="/admin/'+kind+'?edit='+Number(id)+'">Éditeur classique et révisions ↗</a>':'')+
        (page.status==='published'?'<a target="_blank" rel="noopener" href="'+esc(contentLink(kind,original))+'">Voir en ligne ↗</a>':'')+
        '<hr>'+btn('settings','Réglages du site');
      const form=right.querySelector('form');
      form.onsubmit=e=>e.preventDefault();
      for(const input of form.querySelectorAll('[name]'))input.dataset.key=input.name;
      bindMedia(form);
      return;
    }
    if(!b){right.innerHTML='<h3>Choisissez un bloc</h3>';return}
    const t=b.type;
    let h='<h3>'+icon(types[t][1])+types[t][0]+'</h3><div class="tools">'+btn('up','Monter','move-up',true)+btn('down','Descendre','move-down',true)+btn('duplicate','Dupliquer','copy',true)+btn('remove','Retirer','trash-2',true)+'</div><div class="tools">'+btn('copy','Copier')+btn('paste','Coller')+btn('outside','Sortir')+'</div>';
    if(panel==='style'){
      h+='<small>Écran · '+({desktop:'ordinateur',tablet:'tablette',mobile:'téléphone'})[device]+' — les valeurs vides héritent du format supérieur.</small>'+field('hidden','Masquer sur cet écran','checkbox');
      for(const k of ['color','background','accent'])h+='<div class="color">'+field(k,{color:'Texte',background:'Fond',accent:'Accent'}[k],'color')+btn('clear-'+k,'Réinitialiser','x',true)+'</div>';
      h+='<div class="pairs">'+Object.entries(sizes).map(([k,[min,max]])=>field(k,names[k],'number','min="'+min+'" max="'+max+'"')).join('')+'</div>'+Object.keys(options).filter(k=>k!=='level').map(k=>field(k,names[k],'select')).join('')+btn('reset','Réinitialiser les styles','rotate-ccw');
    }else{
      if(t==='native')h+='<p>Ce bloc affiche la page classique et ses fonctions interactives. Utilisez Aperçu pour la voir.</p>';
      if(t==='group')h+=btn('inside','Ajouter dans cette section','plus')+'<small>Choisissez un bloc à gauche. Réglez le nombre de colonnes dans Style.</small>';
      if(t==='heading')h+=field('level','Balise','select');
      if('text' in b||['heading','text','button','quote','list','faq','progress','count','form'].includes(t))h+=field('text',t==='faq'?'Question | réponse par ligne':t==='list'?'Un élément par ligne':'Texte','area')+'<small>**gras** · __italique__ · ~~barré~~<br>{{titre}} · {{mission}} · {{introduction}} · {{eglises}} · {{ecoles}} · {{annee}}</small>';
      if(['button','image','video','audio'].includes(t))h+=field('url',['video','audio'].includes(t)?'Fichier multimédia direct':'Lien ou #bloc-identifiant','url');
      if(['button','image'].includes(t))h+=field('blank','Nouvel onglet','checkbox');
      if(['quote','image','form'].includes(t))h+=field('label',t==='form'?'Bouton':t==='quote'?'Auteur':'Légende');
      if(t==='form')h+=field('questions','Champs complémentaires','area')+'<small>Une ligne par champ, maximum 8. Types disponibles • text, tel, date, number. Exemple • Téléphone|tel</small>';
      if(t==='count')h+=field('date','Échéance locale','datetime-local');
      if(t==='progress')h+=field('value','Pourcentage','number','min="0" max="100"');
      if(['actions','churches','schools','galleries'].includes(t))h+=field('filter','Ville, catégorie ou mot-clé')+field('value','Nombre maximum (12 par défaut)','number','min="1" max="100"');
      if(['image','gallery'].includes(t)){
        h+=field('alt','Texte alternatif')+'<label>Importer une photo<input id="upload" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label><div class="thumbs">'+adminData.media.map((m,i)=>'<button data-act="media'+i+'"><img src="'+esc(m.url)+'" alt="'+esc(m.title)+'"></button>').join('')+'</div><small>Photos choisies · cliquez pour retirer</small><div class="thumbs">'+(b.images||[]).map((u,i)=>'<button data-act="drop'+i+'"><img src="'+esc(u)+'" alt="Retirer"></button>').join('')+'</div>';
      }
      h+=field('anchor','Ancre (préfixe bloc-)');
    }
    right.innerHTML=h;
  }
  function refresh(changed=false){
    if(changed)backup();
    libraryView();inspect();paint();bar();
  }
  function select(p){
    selected=p;panel='content';refresh();
    canvas.querySelector('.picked')?.scrollIntoView({block:'nearest'});
  }
  function insert(items,target=selected,drop=false,move=null,sibling=false){
    if(move!==null&&(target===move||target.startsWith(move+'.')))return;
    const container=target===''||(!sibling&&at(target)?.children);
    const dest=container?at(target).children:at(parent(target)).children;
    const ref=at(target);
    const before=clone(page.layout);
    remember();
    if(move!==null)items=at(parent(move)).children.splice(index(move),1);
    const i=container?dest.length:dest.indexOf(ref)+(drop?0:1);
    dest.splice(i,0,...items);
    try{normalizeLayout(page.layout)}catch(e){page.layout=before;undo.pop();throw e}
    function find(arr,p=''){
      if(arr===dest)return path(p,i);
      for(const [j,b] of arr.entries())if(b.children){const match=find(b.children,path(p,j));if(match)return match}
    }
    backup();select(find(page.layout));
  }
  async function save(status,duplicate=false){
    if(saving)return;
    if(right.querySelector('[data-pending]'))throw Error('Importation en cours.');
    const body={...page,status,layout:normalizeLayout(page.layout)};
    if(!body.title?.trim())throw Error('Indiquez un titre dans Page.');
    if(!body.layout.length)throw Error('Ajoutez un bloc ou le contenu classique.');
    if(duplicate){body.title+=' – Copie';body.slug='';body.navigation=false;delete body.version}
    const privateSave=!duplicate&&original.status==='published'&&status==='draft';
    if(!duplicate&&draftToken)body.draftToken=draftToken;
    const update=id&&!duplicate;
    saving=true;$('.studio').inert=true;notify('Enregistrement…');
    try{
      if(privateSave){
        const result=await api('/api/admin/studio/'+id+'?kind='+kind,{method:'PUT',body:{...body,status:'published'}});
        draftToken=result.token;dirty=false;sessionStorage.removeItem(key);bar();
        notify('Copie privée enregistrée sur le serveur. Le site reste inchangé.');return;
      }
      const result=await api('/api/admin/content/'+kind+(update?'/'+id:''),{method:update?'PUT':'POST',body});
      if(duplicate){notify('Copie enregistrée dans la rubrique.');return}
      dirty=false;sessionStorage.removeItem(key);
      if(!id){location.replace('/admin/studio?id='+result.page.id+'&kind='+kind);return}
      draftToken=undefined;Object.assign(original,result.page);page=clone(result.page);
      undo.length=redo.length=0;refresh();
      if(status==='published'){
        $('[data-act=publish]').textContent='Mettre à jour';
        $('[data-act=draft]').textContent='Copie privée';
      }
      notify(status==='published'?'Page publiée.':'Brouillon enregistré.');
    }finally{saving=false;$('.studio').inert=false}
  }
  function openTool(title,content){
    const dialog=document.createElement('dialog');
    dialog.className='studio-tool';
    dialog.innerHTML='<header><h2>'+esc(title)+'</h2><button type="button" aria-label="Fermer">×</button></header>'+content;
    dialog.querySelector('button').onclick=()=>dialog.close();
    dialog.onclose=()=>dialog.remove();
    document.body.append(dialog);dialog.showModal();return dialog;
  }
  function globalSettings(){
    const fields=Object.entries(settingGroups).map(([group,entries])=>'<details><summary>'+esc(group)+'</summary>'+Object.entries(entries).map(([k,label])=>'<label>'+esc(label)+'<textarea name="'+k+'" rows="2">'+esc(site.settings[k])+'</textarea></label>').join('')+'</details>').join('');
    const d=openTool('Réglages du site','<p>Ces réglages sont communs à toutes les pages. Leur enregistrement met à jour le site public immédiatement.</p><form>'+fields+'<button>Enregistrer les réglages du site</button><output></output></form>');
    const form=d.querySelector('form');
    form.onsubmit=async e=>{
      e.preventDefault();
      const body=Object.fromEntries([...new FormData(form)].filter(([k,v])=>v!==String(site.settings[k]??'')));
      if(!Object.keys(body).length){d.close();return}
      try{
        await api('/api/admin/settings',{method:'PUT',body});
        Object.assign(site.settings,body);paint();d.close();notify('Réglages du site enregistrés.');
      }catch(err){form.querySelector('output').textContent=err.message}
    };
  }
  function assistant(){
    const d=openTool('Assistant IA',`<form><label>Décrivez la page ou la section<textarea required maxlength="2000" rows="4" placeholder="Une page sur les écoles, avec un formulaire d’inscription, une FAQ et une animation en fondu"></textarea></label>
      <select aria-label="Moteur"><option value="local">Local · composition guidée</option><option value="remote" ${adminData.aiEnabled?'':'disabled'}>${adminData.aiGateway?'Netlify AI Gateway · OpenAI':'OpenAI'} · rédaction libre ${adminData.aiEnabled?'':'(clé serveur requise)'}</option></select>
      <p>Le mode local assemble des modèles selon les thèmes détectés. Placez le titre entre guillemets. Avec OpenAI, le titre et votre consigne sont envoyés au service. Chaque génération peut consommer des crédits.</p>
      <label class="refine" hidden><input type="checkbox"> Retravailler la proposition affichée en la transmettant à OpenAI</label>
      <button>Proposer une composition</button><output role="status"></output></form>
      <div class="proposal" inert></div><button class="animate-only" hidden>Appliquer seulement l’animation au bloc sélectionné</button> <button class="apply"  hidden>Ajouter à la page</button>`);
    const form=d.querySelector('form'),out=d.querySelector('output'),apply=d.querySelector('.apply'),preview=d.querySelector('.proposal');
    const animate=d.querySelector('.animate-only');
    const refine=d.querySelector('.refine'),engine=form.querySelector('select');
    let previous;
    engine.onchange=()=>{refine.hidden=!previous||engine.value!=='remote'};
    form.oninput=()=>{out.textContent=''};
    form.onsubmit=async e=>{
      e.preventDefault();animate.disabled=apply.disabled=true;out.textContent='Création en cours…';
      const body={prompt:form.querySelector('textarea').value,title:page.title,remote:form.querySelector('select').value==='remote'};
      if(body.remote&&refine.querySelector('input').checked)body.previous=previous;
      form.inert=true;
      try{
        const result=await api('/api/admin/compose',{method:'POST',body});
        const layout=normalizeLayout(result.blocks);
        previous=layout;
        refine.hidden=engine.value!=='remote';
        refine.querySelector('input').checked=false;
        animate.hidden=true;
        mount(preview,{...page,layout},site,api,{editing:true});
        out.textContent='Vérifiez la proposition. Vous pourrez modifier chaque bloc dans le Studio.';
        const motion=layout.find(b=>b.motion);
        if(motion&&current()){
          animate.hidden=false;
          animate.onclick=()=>{
            remember();
            const target=current();
            target.motion=motion.motion;
            target.duration=motion.duration||700;target.delay=motion.delay||0;
            panel='style';refresh(true);d.close();
          };
        }
        apply.hidden=false;
        apply.onclick=()=>{try{insert(layout,'');d.close()}catch(err){out.textContent=err.message}};
      }catch(err){out.textContent=err.message}
      finally{form.inert=animate.disabled=apply.disabled=false}
    };
  }
  async function action(a){
    if(a==='assistant')return assistant();
    if(a==='settings')return globalSettings();
    if(right.querySelector('[data-pending]'))throw Error('Importation en cours.');
    const b=current(),p=parent(selected),arr=at(p).children,i=index(selected);
    if(['blocks','layers','models'].includes(a)){tab=a;libraryView();bar();return}
    if(['content','style','page'].includes(a)){panel=a;inspect();bar();return}
    if(['desktop','mobile','tablet'].includes(a)){device=a;paint();inspect();bar();return}
    if(['undo','redo'].includes(a)){
      const from=a==='undo'?undo:redo,to=a==='undo'?redo:undo;
      if(!from.length)return;
      to.push({page,selected});({page,selected}=from.pop());refresh(true);return;
    }
    if(a==='publish'||a==='draft'||a==='duplicatePage')return save(a==='publish'?'published':'draft',a==='duplicatePage');
    if(a==='preview'){if(!page.layout.length)throw Error('Ajoutez un bloc pour prévisualiser.');sessionStorage.setItem('mic-preview',JSON.stringify({...page,previewKind:kind,layout:normalizeLayout(page.layout)}));window.open('/admin/simulation','_blank');return}
    if(a==='append')return insert([block('group')],'');
    if(a==='inside'){tab='blocks';libraryView();bar();$('#search').focus();return}
    if(a==='copy'){clipboard=clone(b);notify('Bloc copié.');return}
    if(a==='paste'){if(clipboard)insert([clone(clipboard)]);else notify('Copiez un bloc au préalable.');return}
    if(a==='duplicate'&&b.type==='native')throw Error('Une seule page classique est autorisée.');
    if(a==='duplicate')return insert([clone(b)],selected,false,null,true);
    if(a==='outside'){if(!p)return;remember();arr.splice(i,1);page.layout.push(b);selected=String(page.layout.length-1);refresh(true);return}
    if(a==='remove'){remember();arr.splice(i,1);selected=arr.length?path(p,Math.min(i,arr.length-1)):p;refresh(true);return}
    if(a==='up'||a==='down'){
      const j=i+(a==='up'?-1:1);if(!arr[j])return;
      remember();[arr[i],arr[j]]=[arr[j],arr[i]];selected=path(p,j);refresh(true);return;
    }
    if(a==='export'){
      const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(normalizeLayout(page.layout),null,2)],{type:'application/json'}));
      link.download='studio-mic-ci.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);return;
    }
    if(a==='keep'){
      if(!b)return notify('Sélectionnez un bloc.');
      const name=prompt('Nom du modèle');if(!name)return;
      library.push({name,blocks:normalizeLayout([b])});localStorage.setItem(libraryKey,JSON.stringify(library));libraryView();return;
    }
    const n=Number(a.match(/\d+$/)?.[0]);
    if(a.startsWith('model'))return insert(Object.values(models)[n](),'');
    if(a.startsWith('load'))return insert(normalizeLayout(library[n].blocks),'');
    if(a.startsWith('forget')){library.splice(n,1);localStorage.setItem(libraryKey,JSON.stringify(library));libraryView();return}
    if(a.startsWith('media')||a.startsWith('drop')){
      remember();
      if(a.startsWith('drop'))b.images.splice(n,1);
      else{const url=adminData.media[n].url;b.images=b.type==='gallery'?[...(b.images||[]),url]:[url]}
      refresh(true);return;
    }
    if(a==='reset'||a.startsWith('clear-')){
      remember();const dst=device==='desktop'?b:(b[device]??={});
      for(const k of a==='reset'?[...Object.keys(sizes),...Object.keys(options).filter(k=>k!=='level'),'background','color','accent','hidden']:[a.slice(6)])delete dst[k];
      refresh(true);
    }
  }
  const report=e=>notify(e.message);
  app.onclick=e=>{
    try{
      const el=e.target.closest('[data-act],[data-add],[data-layer],[data-path]');
      if(!el)return;
      const d=el.dataset;
      if(d.act)action(d.act).catch(report);
      if(d.add)insert([block(d.add)],d.add==='native'?'':selected);
      if(d.layer)select(d.layer);
      if(d.path){e.preventDefault();if(selected!==d.path){selected=d.path;panel="content";inspect();bar();if(tab==="layers")libraryView();canvas.querySelector(".picked")?.classList.remove("picked");el.classList.add("picked")}}
    }catch(err){report(err)}
  };
  canvas.ondblclick=e=>{
    const el=e.target.closest('[data-path]');
    if(!el||el.dataset.path!==selected||!['text','heading','quote','button'].includes(current()?.type))return;
    const b=current();el.draggable=false;el.contentEditable='plaintext-only';el.textContent=b.text||'';el.focus();
    el.onblur=()=>{const v=el.innerText;if(v!==b.text){remember();b.text=v;refresh(true)}else paint()};
  };
  let lastField;
  app.onfocusout=()=>{lastField=null};
  app.oninput=e=>{
    const el=e.target,k=el.dataset.key;
    if(el.id==='search'){for(const tile of left.querySelectorAll('[data-add]'))tile.hidden=!tile.textContent.toLowerCase().includes(el.value.toLowerCase());return}
    if(!k)return;
    if(lastField!==el)remember();lastField=el;
    const b=current(),dst=panel==='page'?page:panel==='style'&&device!=='desktop'?(b[device]??={}):b;
    if(panel==='page'&&k==='images')dst[k]=el.value.split('\n').map(v=>v.trim()).filter(Boolean);
    else if(el.type==='checkbox')dst[k]=el.checked;
    else if(el.type==='number'&&el.value!=='')dst[k]=el.valueAsNumber;
    else if(el.value===''&&panel!=='page')delete dst[k];
    else dst[k]=el.value;
    backup();paint();if(tab==='layers')libraryView();
  };
  app.onchange=async e=>{
    if(e.target.closest('.studio-fields'))return;
    const f=e.target.files?.[0];if(!f)return;
    try{
      if(e.target.id==='import'){
        if(f.size>1000000)throw Error('Fichier trop volumineux.');
        const blocks=normalizeLayout(JSON.parse(await f.text()));
        if(blocks.length)insert(blocks,'');
      }else{
        const target=current();const body=new FormData();body.set('image',f);notify('Importation…');
        const media=await api('/api/admin/upload',{method:'POST',body});adminData.media.unshift(media);
        if(current()===target)await action('media0');else notify('Photo importée dans la médiathèque.');
      }
    }catch(err){report(err)}
  };
  app.ondragstart=e=>{
    const el=e.target.closest('[data-add],[data-path],[data-layer]');if(!el)return;
    drag=el.dataset;e.dataTransfer.setData('text/plain',drag.add||drag.path||drag.layer);
  };
  const clearDrop=()=>app.querySelector('.dropping')?.classList.remove('dropping');
  app.ondragover=e=>{
    if(!drag)return;
    const el=e.target.closest('[data-path],[data-layer],.paper');clearDrop();
    if(el){e.preventDefault();el.classList.add('dropping')}
  };
  app.ondragend=()=>{clearDrop();drag=null};
  app.ondrop=e=>{
    e.preventDefault();const el=e.target.closest('[data-path],[data-layer],.paper');if(!drag||!el)return;
    const d=drag;drag=null;clearDrop();
    try{insert(d.add?[block(d.add)]:[],el.dataset.path||el.dataset.layer||'',true,d.path??d.layer??null)}catch(err){report(err)}
  };
  window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true}};
  window.onkeydown=e=>{
    if(saving||document.querySelector('dialog[open]')||!(e.ctrlKey||e.metaKey))return;
    if(e.key==='s'){e.preventDefault();action('draft').catch(report);return}
    if(e.target.closest('input,textarea,select,[contenteditable]'))return;
    if(e.key.toLowerCase()==='z'){e.preventDefault();action(e.shiftKey?'redo':'undo').catch(report)}
  };
  refresh();notify(dirty?'Copie récupérée.':'Prêt');
}
