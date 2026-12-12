// Schéma partagé par le serveur, l’import et l’éditeur.
export const types={
  group:['Section','layout-grid'],heading:['Titre','heading'],text:['Texte','type'],button:['Bouton','mouse-pointer-click'],
  image:['Image','image'],gallery:['Galerie','images'],video:['Vidéo','circle-play'],audio:['Audio','music'],
  list:['Liste','list'],quote:['Citation','quote'],faq:['Accordéon','list-collapse'],line:['Séparateur','minus'],space:['Espace','move-vertical'],
  progress:['Progression','chart-no-axes-column'],count:['Compte à rebours','clock'],form:['Contact','mail'],
  actions:['Actions','heart-handshake'],churches:['Églises','church'],schools:['Écoles','school'],galleries:['Albums','images'],
  native:['Page classique','files']
};
export const sizes={duration:[100,5000],delay:[0,5000],size:[10,150],padding:[0,200],gap:[0,150],columns:[1,6],radius:[0,180],width:[10,100],height:[0,1400],margin:[0,200],border:[0,16],weight:[100,900]};
export const options={align:['left','center','right','justify'],font:['Nunito','Baloo 2','Inter','Manrope','Georgia','monospace'],motion:['fade','rise','zoom','slide'],shadow:['soft','deep'],level:['h1','h2','h3','h4'],fit:['cover','contain'],flow:['grid','flex']};
export function validLink(v){
  return typeof v==='string' && v.length<=1500 && /^(?:https?:\/\/|\/(?!\/)|#|mailto:|tel:)/i.test(v) && !/[\\\s<>"']/.test(v);
}
export function normalizeLayout(layout,image=v=>/^https?:\/\/|^\/(assets|media)\//i.test(v)&&v){
  let count=0,native=0;
  function check(ok){if(!ok)throw Error('Composition invalide. Vérifiez les liens, les médias et les dimensions (150 blocs, 6 niveaux maximum).')}
  check(Array.isArray(layout)&&JSON.stringify(layout).length<=180000);
  function style(raw){
    check(raw && typeof raw==='object'&&!Array.isArray(raw));
    const out={};
    for(const [k,[lo,hi]] of Object.entries(sizes))if(raw[k]!=null){
      check(Number.isInteger(raw[k])&&raw[k]>=lo&&raw[k]<=hi);
      out[k]=raw[k];
    }
    for(const [k,allowed] of Object.entries(options))if(raw[k]){check(allowed.includes(raw[k]));out[k]=raw[k]}
    for(const k of ['color','background','accent'])if(raw[k]){check(/^#[a-f0-9]{6}$/i.test(raw[k])&&typeof raw[k]==='string');out[k]=raw[k]}
    if(typeof raw.hidden==='boolean')out.hidden=raw.hidden;
    return out;
  }
  function block(b,depth){
    check(depth<=6 && ++count<=150 && typeof b?.type==='string' && Object.hasOwn(types,b.type));
    const out={type:b.type,...style(b)};
    if(b.type==='native')check(++native===1 && depth===1);
    for(const k of ['tablet','mobile'])if(b[k])out[k]=style(b[k]);
    for(const k of ['text','label','alt','filter','date','anchor'])if(b[k]){
      check(typeof b[k]==='string'&&b[k].length<=(k==='text'?20000:250));out[k]=b[k];
    }
    if(b.type==='form'&&b.questions){
      check(typeof b.questions==='string'&&b.questions.length<=900);
      const rows=b.questions.trim().split('\n');
      check(rows.length<=8&&rows.every(line=>/^[^|\r\n]{1,80}\|(text|number|date|tel)$/.test(line)));
      out.questions=rows.join('\n');
    }
    if(b.anchor)check(/^[a-z][a-z0-9_-]*$/i.test(b.anchor));
    if(b.date)check(Number.isFinite(Date.parse(b.date)));
    if(b.url){check(validLink(b.url));out.url=b.url}
    if(b.blank===true)out.blank=true;
    if(b.value!=null){check(Number.isInteger(b.value)&&b.value>=0&&b.value<=100);out.value=b.value}
    if(b.images){
      check(Array.isArray(b.images)&&b.images.length<=80);
      out.images=b.images.map(v=>{check(typeof v==='string' && v.length<=1500);const src=image(v);check(src);return src});
    }
    if(b.type==='group'){
      check(Array.isArray(b.children));out.children=b.children.map(c=>block(c,depth+1));
    }
    return out;
  }
  return layout.map(b=>block(b,1));
}
