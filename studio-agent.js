import {normalizeLayout,types} from './public/layout.js';

// Classification locale par similarité TF-IDF de mots et trigrammes.
const examples={
  churches:'église culte paroisse fidèles prière communauté églises annuaire pasteur',
  schools:'école écoles collège élève scolaire scolarité université formation établissement enseignement éducation',
  actions:'santé action projet humanitaire social solidarité aide bénévolat campagne',
  galleries:'photos galerie album images souvenirs reportage',
  form:'contact formulaire message écrire inscription réservation demande participation contacter rejoindre',
  faq:'faq question réponse accordéon questions fréquentes informations pratiques',
  zoom:'zoom agrandir grossissement échelle',
  slide:'glisser glissement latéral gauche droite défilement',
  fade:'fondu apparition douceur opacité progressive',
  rise:'monter entrée bas haut montée animation animations animer animé'
};
const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function features(s){
  const tokens=new Set();
  for(const word of clean(s).match(/[a-z]{3,}/g)||[]){
    tokens.add(word);
    for(let i=0;i<=word.length-3;i++)tokens.add(word.slice(i,i+3));
  }
  return tokens;
}
const corpus=Object.entries(examples).map(([key,str])=>[key,features(str)]);
const weights=new Map(corpus.flatMap(([,terms])=>[...terms]).map(t=>[t,Math.log((1+corpus.length)/(1+corpus.filter(([,v])=>v.has(t)).length))+1]));
function rank(prompt){
  const words=clean(prompt).match(/[a-z]{3,}/g)||[];
  const input=features(prompt);
  const norm=set=>Math.sqrt([...set].reduce((n,t)=>n+(weights.get(t)||0)**2,0));
  return corpus.map(([key,set])=>{
    const match=[...input].filter(t=>set.has(t));
    const score=match.reduce((n,t)=>n+weights.get(t)**2,0)/(norm(input)*norm(set)||1);
    // Ignore les fragments communs courts comme « tion ».
    const near=words.some(word=>{
      return clean(examples[key]).split(' ').some(term=>{
        if(term===word||term+'s'===word)return true;
        if(word.length<6||term.slice(0,3)!==word.slice(0,3))return false;
        const parts=features(word),other=features(term);
        return [...parts].filter(t=>other.has(t)).length/Math.max(parts.size,other.size)>=.55;
      });
    });
    return {key,score:near?score:0};
  }).sort((a,b)=>b.score-a.score);
}
export function localPlan(prompt,title){
  const ranked=rank(prompt);
  const best=keys=>ranked.find(r=>keys.includes(r.key)&&r.score>0)?.key;
  const domain=best(['schools','churches','actions','galleries']);
  const motion=/sans animation/i.test(prompt)?undefined:best(['zoom','slide','fade'])||best(['rise']);
  const form=best(['form']),faq=best(['faq']);
  const names={schools:'Nos établissements',churches:'Nos églises',actions:'Nos actions',galleries:'Nos albums'};
  const subject=prompt.match(/[«“"]([^»”"]+)[»”"]/)?.[1]?.trim()||names[domain]||title;
  const registration=/inscri|réserv|particip/i.test(prompt);
  const color=prompt.match(/#[a-f0-9]{6}\b/i)?.[0]||(/bleu/i.test(prompt)?'#193b67':'#103b37');
  const plan=[];
  if(domain||/page|banni[eè]re|titre|accueil/i.test(prompt)||(!form&&!faq)){
    const children=[{type:'heading',text:subject,level:'h2',size:48,mobile:{size:32}},
      {type:'text',text:'{{introduction}}',size:19}];
    if(form)children.push({type:'button',text:registration?'Demander une inscription':'Nous écrire',url:'#bloc-contact'});
    plan.push({type:'group',background:color,color:'#ffffff',padding:44,mobile:{padding:22},gap:16,radius:26,motion,children});
  }
  if(domain)plan.push({type:domain,columns:3,padding:20,motion});
  if(faq)plan.push({type:'faq',padding:24,motion,text:'Où obtenir des renseignements ?|Contactez la mission pour connaître les modalités.\nComment trouver une église ?|Consultez la carte dans la rubrique Églises.'});
  if(form)plan.push({type:'form',anchor:'contact',text:registration?'Demande d’inscription':'Nous écrire',label:registration?'Envoyer ma demande':'Envoyer',questions:registration?'Téléphone|tel\nÉtablissement souhaité|text':/téléphone/i.test(prompt)?'Téléphone|tel':'',padding:24,background:'#eff6f2',radius:24,motion});
  const timing=clean(prompt).match(/(\d+(?:[.,]\d+)?)\s*(ms|secondes?|s)\b/);
  if(motion&&timing){
    const duration=Math.round(Number(timing[1].replace(',','.'))*(timing[2]==='ms'?1:1000));
    plan.forEach((b,i)=>Object.assign(b,{duration:Math.min(5000,Math.max(100,duration)),delay:i*120}));
  }
  return normalizeLayout(plan);
}
export async function generatePlan(prompt,title,remote,previous){
  if(!remote)return localPlan(prompt,title);
  if(!process.env.OPENAI_API_KEY)throw Error('La clé OpenAI manque sur le serveur. Le mode local reste disponible.');
  const instructions=`Tu composes une page MIC-CI en français. Renvoie un objet JSON {"blocks":[...]} uniquement. Types permis : ${Object.keys(types).filter(t=>t!=='native').join(', ')}. Chaque bloc porte type. group contient children (liste), heading a text et level h1 à h4, text a text, button a text et url relative, faq a text (question|réponse par ligne), form a text, label, questions (chaîne, libellé|type par ligne, types text tel date number, 8 champs max, ne jamais répéter nom, e-mail, objet ni message déjà inclus, exemple "Téléphone|tel"). images est une liste de chemins /assets/education.webp, /assets/solidarite.webp, /assets/sante.webp, /assets/finances.webp ou /assets/theologie.webp. Utilise les collections dynamiques schools, churches, actions, galleries si demandé. Styles optionnels motion (rise zoom fade slide), color et background en hexadécimal 6 chiffres, duration (100 à 5000 ms), delay (0 à 5000 ms), radius, padding, size, columns entiers, mobile objet de styles. Aucun HTML, aucun script, aucune URL externe ni donnée inventée. Maximum 35 blocs. Si une proposition précédente est fournie, modifie-la en conservant les parties non concernées. Renvoie toujours la composition complète.`;
  const messages=[{role:'system',content:instructions}];
  if(previous){
    const source=JSON.stringify({blocks:validatePlan(previous)});
    if(source.length>16000)throw Error('Composition invalide. La proposition est trop longue pour une révision.');
    messages.push({role:'assistant',content:source});
  }
  messages.push({role:'user',content:JSON.stringify({title,prompt})});
  const {default:OpenAI}=await import('openai');
  const client=new OpenAI({timeout:35000,maxRetries:0});
  let answer;
  try{
    answer=await client.chat.completions.create({
      model:process.env.MIC_AI_MODEL||'gpt-4.1-mini',messages,
      response_format:{type:'json_object'},max_completion_tokens:2800,store:false
    });
  }catch(error){
    throw Error('OpenAI indisponible ('+(error.status||'connexion')+'). Essayez le mode local.');
  }
  return validatePlan(JSON.parse(answer.choices[0].message.content).blocks);
}
function validatePlan(blocks){
  let count=0;
  // Les quatre champs obligatoires sont déjà créés par le rendu des formulaires.
  const plan=normalizeLayout(blocks,v=>/^\/assets\/(education|solidarite|sante|finances|theologie)\.webp$/.test(v)&&v);
  function inspect(b){
    if(++count>35)throw Error('Composition invalide. Limitez la demande à 35 blocs.');
    if(b.type==='native'||(b.url&&!/^\/(?!\/)|^#/.test(b.url)))throw Error('Lien ou bloc inattendu.');
    if(b.type==='form'&&b.questions){
      const labels=new Set(['nom','nomcomplet','nometprenom','nometprenoms','prenometnom','email','adresseemail','courriel','adresseelectronique','objet','sujet','message']);
      const extra=b.questions.split('\n').filter(line=>{
        const label=clean(line.split('|')[0]).replace(/^(votre|ton) /,'').replace(/[^a-z0-9]/g,'');
        if(labels.has(label))return false;
        labels.add(label);
        return true;
      });
      if(extra.length)b.questions=extra.join('\n');
      else delete b.questions;
    }
    b.children?.forEach(inspect);
  }
  plan.forEach(inspect);
  if(!plan.length)throw Error('Proposition vide.');
  return plan;
}
