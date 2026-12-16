import {generatePlan} from './studio-agent.js';
import places from './public/assets/cities-ci.json' with {type:'json'};
import {locate} from './public/locations.js';
import { normalizeLayout } from './public/layout.js';
import express from 'express';
import multer from 'multer';
const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { categories, defaultSettings, fields, fixedPages, schoolTypes, seed } from './seed.js';
import { DirectoryCsvError, directoryKinds, directoryLimit, directoryTemplate, parseDirectoryCsv, planDirectoryImport } from './directory-csv.js';

const rateWindows=new Map();

export function createApplication({directory,store,onPhoto}) {
  const app = express();
  const production=Boolean(store) || process.env.NODE_ENV==='production';
  const proxyHops=Number(process.env.MIC_TRUST_PROXY || 0);
  if (!Number.isInteger(proxyHops) || proxyHops<0) throw new Error('MIC_TRUST_PROXY doit être un nombre entier positif ou nul.');
  if (proxyHops) app.set('trust proxy',proxyHops);
  const isEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  const dataDir = resolve(directory);
  const uploadsDir = resolve(dataDir,'uploads');
  mkdirSync(uploadsDir,{recursive:true,mode:0o700});
  const db = new DatabaseSync(resolve(dataDir,'mic-ci.sqlite'));
  try {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS content (id INTEGER PRIMARY KEY, kind TEXT NOT NULL, slug TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP, version INTEGER NOT NULL DEFAULT 1, UNIQUE(kind,slug));
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT COLLATE NOCASE NOT NULL UNIQUE, password TEXT NOT NULL, role TEXT CHECK(role IN ('admin','member')) NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, subject TEXT NOT NULL, message TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS media (id INTEGER PRIMARY KEY, url TEXT NOT NULL UNIQUE, title TEXT NOT NULL, size INTEGER NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS studio_drafts (
      page_id INTEGER REFERENCES content(id) ON DELETE CASCADE,
      author INTEGER REFERENCES users(id) ON DELETE CASCADE,
      version INTEGER NOT NULL, payload TEXT NOT NULL, token TEXT NOT NULL,
      PRIMARY KEY(page_id,author)
    );
    CREATE TABLE IF NOT EXISTS revisions (id INTEGER PRIMARY KEY, content_id INTEGER NOT NULL REFERENCES content(id) ON DELETE CASCADE, payload TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  `);
  if (!db.prepare('PRAGMA table_info(content)').all().some(column=>column.name==='version')) {
    db.exec('ALTER TABLE content ADD COLUMN version INTEGER NOT NULL DEFAULT 1');
  }
  const insertContent = db.prepare('INSERT INTO content(kind,slug,payload) VALUES (?,?,?)');
  const findContent = db.prepare('SELECT * FROM content WHERE kind=? AND id=?');
  function transaction(work) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result=work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  function passwordHash(password, salt=randomBytes(16).toString('hex')) {
    return salt+':'+scryptSync(password,salt,64).toString('hex');
  }
  function matches(password, stored) {
    const [salt,key] = stored.split(':');
    return timingSafeEqual(Buffer.from(key,'hex'),Buffer.from(passwordHash(password,salt).split(':')[1],'hex'));
  }
  if (!db.prepare("SELECT value FROM settings WHERE key='site'").get()) {
    transaction(()=>{
      db.prepare("INSERT INTO settings VALUES ('site',?)").run(JSON.stringify(defaultSettings));
      for (const [kind, entries] of Object.entries(seed)) {
        for (const entry of entries) insertContent.run(kind,entry.slug,JSON.stringify(entry));
      }
    });
  }
  if (!db.prepare("SELECT id FROM users WHERE role='admin'").get()) {
    const configuredEmail=process.env.MIC_ADMIN_EMAIL?.trim();
    const configuredPassword=process.env.MIC_ADMIN_PASSWORD?.trim();
    if (production && (!configuredEmail || !configuredPassword)) {
      throw new Error('Configurez MIC_ADMIN_EMAIL et MIC_ADMIN_PASSWORD pour créer le compte initial en production.');
    }
    const email = configuredEmail || 'admin@mic-ci.test';
    const password = configuredPassword || randomBytes(15).toString('base64url');
    if (email.length>254 || !isEmail(email)) throw new Error('MIC_ADMIN_EMAIL doit être une adresse e-mail valide.');
    if (password.length<12 || password.length>256) throw new Error('MIC_ADMIN_PASSWORD doit contenir entre 12 et 256 caractères.');
    db.prepare('INSERT INTO users(name,email,password,role) VALUES (?,?,?,?)').run('Administration MIC-CI',email,passwordHash(password),'admin');
    if (!production) console.log(`Compte initial : ${email}`);
    if (!configuredPassword) console.log(`Mot de passe initial : ${password}`);
  }

  const unpack = row => ({...JSON.parse(row.payload),id:row.id,createdAt:row.created_at,updatedAt:row.updated_at,version:row.version});
  const list = kind => db.prepare('SELECT * FROM content WHERE kind=? ORDER BY id').all(kind).map(unpack);
  const settings = () => ({...defaultSettings,...JSON.parse(db.prepare("SELECT value FROM settings WHERE key='site'").get().value)});
  const plain = (value, length=200) => typeof value==='string' ? value.trim().slice(0,length) : '';
  const slugify = value => plain(value,150).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const safeUrl = value => {
    const url = plain(value,1500);
    if (/^\/(?:assets|media)\/[a-z0-9][a-z0-9._-]*$/i.test(url)) return url;
    try { const parsed = new URL(url); return ['http:', 'https:'].includes(parsed.protocol) ? parsed.toString() : ''; } catch { return ''; }
  };
  const mediaFile=/^[a-f0-9]{32}\.(?:jpg|png|webp|gif)$/;
  function imageUrl(value) {
    const url=safeUrl(value);
    if (url.startsWith('/media/')) {
      const filename=url.slice('/media/'.length);
      if (!mediaFile.test(filename)) return '';
      const found=store ? db.prepare('SELECT 1 FROM media WHERE url=?').get(url) : existsSync(resolve(uploadsDir,filename));
      return found ? url : '';
    }
    if (url.startsWith('/assets/')) {
      return /\.(?:jpe?g|png|webp|gif)$/i.test(url) && existsSync(resolve('public','.'+url)) ? url : '';
    }
    return url;
  }
  const fail = (res,status,message) => res.status(status).json({error:message});
  const hashToken = token => createHash('sha256').update(token).digest('hex');
  function session(req) {
    const token = (req.headers.cookie || '').match(/(?:^|;\s*)mic_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    if (!token) return null;
    const hash = hashToken(token);
    return db.prepare('SELECT users.id, name, email, role, sessions.token FROM sessions JOIN users ON users.id=sessions.user_id WHERE token=? AND expires>?').get(hash, Date.now()) || null;
  }
  function requireUser(req,res,next) {
    req.user=session(req);
    if (!req.user) return fail(res,401,'Connectez-vous pour accéder à cet espace.');
    next();
  }
  function admin(req,res,next) {
    if (req.user.role!=='admin') return fail(res,403,'Cet espace est réservé à l’administration.');
    next();
  }
  const userInfo = ({id,name,email,role}) => ({id,name,email,role});
  const cookie = req => ({httpOnly:true, sameSite:'lax', secure:production || req.secure || req.get('x-forwarded-proto')?.split(',')[0]==='https', path:'/'});
  app.disable('x-powered-by');
  app.use((req,res,next) => {
    res.set({'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Frame-Options':'SAMEORIGIN','Content-Security-Policy':"default-src 'self'; media-src 'self' https:; img-src 'self' https: http: data:; style-src 'self'; script-src 'self'; font-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'; object-src 'none'"});
    if (req.path.startsWith('/api/')) {
      res.set('Cache-Control','no-store');
      if (!['GET','HEAD','OPTIONS'].includes(req.method) && req.get('sec-fetch-site')==='cross-site') return fail(res,403,'Requête refusée.');
    }
    next();
  });
  app.use(express.json({limit:'1mb'}));
  const healthCheck=db.prepare("SELECT 1 FROM settings WHERE key='site'");
  app.get('/healthz',(_req,res)=>{
    const ready=Boolean(healthCheck.get());
    res.set('Cache-Control','no-store').status(ready?200:503).json({ok:ready});
  });
  const publishedMedia=db.prepare(`
    SELECT 1 FROM content
    WHERE kind IN ('actions','galleries','churches','schools')
      AND json_extract(payload,'$.status')='published'
      AND (
        json_extract(payload,'$.cover')=:url
        OR json_extract(payload,'$.website')=:url
        OR EXISTS (SELECT 1 FROM json_each(payload,'$.images') WHERE value=:url)
      )
    UNION ALL
    SELECT 1 FROM content, json_tree(content.payload,'$.layout') AS element
    WHERE content.kind IN ('pages','schools','churches','actions','galleries') AND json_extract(content.payload,'$.status')='published'
      AND element.key='images' AND EXISTS (SELECT 1 FROM json_each(element.value) WHERE value=:url)
    UNION ALL
    SELECT 1 FROM settings
    WHERE key='site' AND (json_extract(value,'$.facebook')=:url OR json_extract(value,'$.youtube')=:url
      OR json_extract(value,'$.presidentPhoto')=:url OR json_extract(value,'$.heroPhoto')=:url
      OR instr(json_extract(value,'$.leaders'),:url)>0)
    LIMIT 1
  `);
  const serveUpload=express.static(uploadsDir,{index:false,cacheControl:false});
  app.use('/media',async (req,res,next)=>{
    const filename=req.path.slice(1);
    if (!mediaFile.test(filename) || !['GET','HEAD'].includes(req.method)) return res.sendStatus(404);
    const published=Boolean(publishedMedia.get({url:'/media/'+filename}));
    res.vary('Cookie').set('Cache-Control',published?'public, max-age=0, must-revalidate':'private, no-store');
    if (!published && session(req)?.role!=='admin') return res.sendStatus(404);
    if (store) {
      const bytes=await store.get('photos/'+filename,{type:'arrayBuffer'});
      if (!bytes) return res.sendStatus(404);
      return res.type(filename.split('.').at(-1)).send(Buffer.from(bytes));
    }
    return serveUpload(req,res,next);
  },(_req,res)=>res.sendStatus(404));
  app.use(express.static('public',{maxAge:'5m',index:false,setHeaders:(res,path)=>{
    if (/\.(?:js|css|html)$/.test(path)) res.set('Cache-Control','no-cache');
  }}));


  function throttled(req,tag,limit,time) {
    const now=Date.now();
    for (const [key,item] of rateWindows) if (item.until<=now) rateWindows.delete(key);
    const key=tag+':'+req.ip;
    const item=rateWindows.get(key) || {until:now+time,count:0};
    item.count++;
    rateWindows.set(key,item);
    return item.count>limit;
  }
  app.get('/api/site',(_req,res) => {
    const published = Object.fromEntries(Object.keys(fields).filter(k=>k!=='posts').map(kind=>[kind,list(kind).filter(row=>row.status==='published')]));
    for(const entry of published.churches)entry.position=locate(entry,places);
    res.json({settings:settings(),categories,...published});
  });
  app.get('/api/session',(req,res) => {
    const user=session(req);
    res.json({user:user ? userInfo(user) : null});
  });
  app.post('/api/login',(req,res) => {
    if (throttled(req,'login',30,10*60*1000)) return fail(res,429,'Réessayez dans quelques minutes.');
    const email=plain(req.body?.email,254);
    const password=plain(req.body?.password,256);
    const user=db.prepare('SELECT * FROM users WHERE email=?').get(email);
    if (!user || !matches(password,user.password)) return fail(res,401,'Adresse e-mail ou mot de passe incorrect.');
    const token=randomBytes(32).toString('hex');
    const lifetime=12*60*60*1000;
    db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(hashToken(token),user.id,Date.now()+lifetime);
    res.cookie('mic_session',token,{...cookie(req),maxAge:lifetime}).json({user:userInfo(user)});
  });
  app.post('/api/logout',(req,res) => {
    const user=session(req);
    if (user) db.prepare('DELETE FROM sessions WHERE token=?').run(user.token);
    res.clearCookie('mic_session',cookie(req)).json({ok:true});
  });
  app.post('/api/account/password',requireUser,(req,res) => {
    const current=plain(req.body?.current,256);
    const next=plain(req.body?.password,256);
    const user=db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
    if (!matches(current,user.password) || next.length<12) return fail(res,400,'Vérifiez le mot de passe actuel et choisissez au moins 12 caractères.');
    db.prepare('UPDATE users SET password=? WHERE id=?').run(passwordHash(next),user.id);
    db.prepare('DELETE FROM sessions WHERE user_id=? AND token<>?').run(user.id,req.user.token);
    res.json({ok:true});
  });
  app.post('/api/contact',(req,res) => {
    if (throttled(req,'contact',15,60*60*1000)) return fail(res,429,'Réessayez dans une heure.');
    if (plain(req.body?.website)) return res.json({ok:true});
    const {name,email,subject,message} = Object.fromEntries(Object.entries({name:120,email:254,subject:180,message:5000}).map(([key,max])=>[key,plain(req.body?.[key],max)]));
    if (!name || !isEmail(email) || !subject || message.length<5) return fail(res,400,'Vérifiez les informations du formulaire.');
    db.prepare('INSERT INTO messages(name,email,subject,message) VALUES (?,?,?,?)').run(name,email,subject,message);
    res.status(201).json({ok:true});
  });
  app.get('/api/network',requireUser,(_req,res) => res.json({posts:list('posts').reverse()}));
  app.post('/api/network',requireUser,(req,res) => {
    const title=plain(req.body?.title);
    const body=plain(req.body?.body,6000);
    if (!title || !body) return fail(res,400,'Ajoutez un sujet et un message.');
    const slug=randomBytes(12).toString('hex');
    db.prepare("INSERT INTO content(kind,slug,payload) VALUES ('posts',?,?)").run(slug,JSON.stringify({title,body,author:req.user.name,authorId:req.user.id}));
    res.status(201).json({ok:true});
  });
  app.delete('/api/network/:id',requireUser,(req,res) => {
    const post=db.prepare("SELECT * FROM content WHERE kind='posts' AND id=?").get(req.params.id);
    if (!post) return fail(res,404,'Publication introuvable.');
    if (req.user.role!=='admin' && req.user.id!==unpack(post).authorId) return fail(res,403,'Vous ne pouvez supprimer que vos publications.');
    db.prepare("DELETE FROM content WHERE kind='posts' AND id=?").run(req.params.id);
    res.json({ok:true});
  });

  app.use('/api/admin',requireUser,admin);
  app.post('/api/admin/compose',async(req,res)=>{
    const prompt=plain(req.body?.prompt,2000);
    if(!prompt)return fail(res,400,'Décrivez votre projet.');
    const remote=req.body?.remote===true;
    if(remote&&throttled(req,'assistant',10,60000))return fail(res,429,'Réessayez dans une minute.');
    try{
      const blocks=await generatePlan(prompt,plain(req.body.title),remote,req.body.previous);
      res.json({blocks});
    } catch(error){
      return fail(res,422,/^(La clé|OpenAI|Composition invalide)/.test(error.message)?error.message:'Composition indisponible. Précisez la demande ou choisissez le mode local.');
    }
  });
  app.get('/api/admin',(_req,res) => {
    res.json({aiGateway:Boolean(process.env.OPENAI_BASE_URL?.includes('netlify')),aiEnabled:Boolean(process.env.OPENAI_API_KEY),settings:settings(),photoLimit,fields,fixedPages,...Object.fromEntries(Object.keys(fields).map(kind=>[kind,list(kind)])),
      users:db.prepare('SELECT id,name,email,role FROM users ORDER BY id').all(),
      messages:db.prepare('SELECT * FROM messages ORDER BY id DESC').all(),
      media:[
        ...db.prepare('SELECT id,url,title,size FROM media ORDER BY id DESC').all(),
        ...seed.galleries.map(({title,cover})=>({title,url:cover}))
      ]});
  });
  const isCollection=kind=>Object.hasOwn(fields,kind) && kind!=='posts';
  app.get('/api/admin/preview/:kind/:id',(req,res)=>{
    const {kind,id}=req.params;
    if (!isCollection(kind)) return fail(res,404,'Collection introuvable.');
    const entry=db.prepare('SELECT * FROM content WHERE kind=? AND id=?').get(kind,id);
    if (!entry) return fail(res,404,'Contenu introuvable.');
    res.json({kind,entry:unpack(entry)});
  });
  app.put('/api/admin/settings',(req,res) => {
    const next=settings();
    for (const key of Object.keys(defaultSettings)) {
      if (!Object.hasOwn(req.body || {},key)) continue;
      next[key]=['presidentPhoto','heroPhoto'].includes(key)?imageUrl(req.body[key]):['facebook','youtube'].includes(key) ? safeUrl(req.body[key]) : plain(req.body[key],['presidentText','faculty','faith','leaders'].includes(key)?20000:1000);
      if(['presidentPhoto','heroPhoto'].includes(key) && plain(req.body[key]) && !next[key])return fail(res,400,'Image invalide ou introuvable.');
    }
    if (!next.name || !next.shortName) return fail(res,400,'Le nom et le sigle de la mission sont requis.');
    if (next.email && !isEmail(next.email)) return fail(res,400,'L’adresse e-mail est invalide.');
    db.prepare("UPDATE settings SET value=? WHERE key='site'").run(JSON.stringify(next));
    res.json({ok:true});
  });
  app.post('/api/admin/users',(req,res) => {
    const name=plain(req.body?.name,120);
    const email=plain(req.body?.email,254).toLowerCase();
    const password=plain(req.body?.password,256);
    const role=req.body?.role==='admin'?'admin':'member';
    if (!name || !isEmail(email) || password.length<12) return fail(res,400,'Indiquez un nom, une adresse valide et un mot de passe d’au moins 12 caractères.');
    if (db.prepare('SELECT id FROM users WHERE email=?').get(email)) return fail(res,409,'Cette adresse est déjà utilisée.');
    db.prepare('INSERT INTO users(name,email,password,role) VALUES (?,?,?,?)').run(name,email,passwordHash(password),role);
    res.status(201).json({ok:true});
  });
  app.delete('/api/admin/users/:id',(req,res) => {
    if (req.user.id===Number(req.params.id)) return fail(res,400,'Vous ne pouvez pas supprimer votre propre compte.');
    db.prepare('DELETE FROM users WHERE id=?').run(req.params.id);
    res.json({ok:true});
  });
  app.put('/api/admin/messages/:id',(req,res) => {
    db.prepare('UPDATE messages SET read=? WHERE id=?').run(req.body?.read===true?1:0,req.params.id);
    res.json({ok:true});
  });
  app.delete('/api/admin/messages/:id',(req,res) => {
    db.prepare('DELETE FROM messages WHERE id=?').run(req.params.id);
    res.json({ok:true});
  });
  const photoLimit=store?4:8;
  const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:photoLimit*1024*1024,files:1}}).single('image');
  app.post('/api/admin/upload',upload,async (req,res) => {
    const data=req.file?.buffer;
    const signature=data?.subarray(0,12);
    const hex=signature?.toString('hex') || '';
    const ascii=signature?.toString('ascii') || '';
    const ext=hex.startsWith('ffd8ff')?'jpg':hex.startsWith('89504e470d0a1a0a')?'png':ascii.startsWith('RIFF') && ascii.endsWith('WEBP')?'webp':/^GIF8[79]a/.test(ascii)?'gif':'';
    if (!ext) return fail(res,400,'Choisissez une image JPEG, PNG, WebP ou GIF.');
    const name=randomBytes(16).toString('hex')+'.'+ext;
    if (store) {
      await store.set('photos/'+name,data);
      onPhoto(name);
    } else writeFileSync(resolve(uploadsDir,name),data,{flag:'wx',mode:0o600});
    const url='/media/'+name;
    const title=plain(req.file.originalname,150) || name;
    try {db.prepare('INSERT INTO media(url,title,size) VALUES (?,?,?)').run(url,title,data.length);}
    catch (error) {if (!store) unlinkSync(resolve(uploadsDir,name));throw error;}
    res.status(201).json({url,title,size:data.length});
  });
  function updateContent(entry,previous) {
    const serialized=JSON.stringify(entry);
    if (serialized===previous.payload) return;
    db.prepare('INSERT INTO revisions(content_id,payload) VALUES (?,?)').run(previous.id,previous.payload);
    db.prepare('UPDATE content SET slug=?,payload=?,updated_at=CURRENT_TIMESTAMP,version=version+1 WHERE id=?')
      .run(entry.slug,serialized,previous.id);
  }
  function storeContent(res,kind,entry,previous,expectedVersion) {
    if(kind==='churches'&&entry.status==='published'&&!locate(entry,places))return fail(res,400,'Indiquez une ville reconnue ou placez l’église sur la carte avant publication.');
    if (previous && expectedVersion!==undefined && expectedVersion!==previous.version) {
      return fail(res,409,'Ce contenu a été modifié depuis l’ouverture de l’éditeur. Copiez vos changements puis rechargez la page.');
    }
    const problem=transaction(()=>{
      const current=previous?findContent.get(kind,previous.id):null;
      if (previous && current?.version!==previous.version) return 'Le contenu a changé entre-temps. Rechargez l’éditeur.';
      const collision=db.prepare('SELECT id FROM content WHERE kind=? AND slug=?').get(kind,entry.slug);
      if (collision && collision.id!==current?.id) return 'Cette adresse est déjà utilisée.';
      if (current) updateContent(entry,current);
      else insertContent.run(kind,entry.slug,JSON.stringify(entry));
      return null;
    });
    if (problem) return fail(res,409,problem);
    const saved=db.prepare('SELECT * FROM content WHERE kind=? AND slug=?').get(kind,entry.slug);
    res.status(previous?200:201).json({ok:true,page:unpack(saved)});
  }
  function normalizeContent(kind,body,previous) {
    const entry={};
    for (const [key,label,type] of fields[kind]) {
      const value=body[key];
      if (type==='boolean') entry[key]=value===true;
      else if (type==='images') {
        const images=Array.isArray(value)?value:[];
        if (images.length>80) return {error:'Un album peut contenir jusqu’à 80 photos.'};
        entry[key]=[...new Set(images.map(imageUrl))];
        if (entry[key].includes('')) return {error:`${label} : une adresse d’image est invalide ou le fichier est introuvable.`};
      }
      else if (type==='image') {
        entry[key]=imageUrl(value);
        if (plain(value) && !entry[key]) return {error:`${label} : l’adresse est invalide ou le fichier est introuvable.`};
      }
      else if (type==='url') entry[key]=safeUrl(value);
      else if (type==='status') entry[key]=value==='published'?'published':'draft';
      else if (type==='category') entry[key]=categories.includes(value)?value:categories[0];
      else if (type==='school') entry[key]=schoolTypes.includes(value)?value:'Primaire';
      else if (type==='order') entry[key]=value!=null && value!=='' && Number.isInteger(Number(value)) ? Math.min(99999,Math.max(0,Number(value))) : null;
      else entry[key]=plain(value,type==='area'?20000:254);
    }
    if(directoryKinds.includes(kind) && plain(body.mapUrl) && !/^https:\/\/(?:www\.google\.com\/maps\/|maps\.app\.goo\.gl\/|maps\.google\.com\/)/i.test(entry.mapUrl))
      return {error:'Saisissez un lien Google Maps HTTPS valide.'};
    if(kind==='churches'&&(entry.latitude||entry.longitude)&&!locate(entry,places))return {error:'Saisissez une latitude et une longitude valides en Côte d’Ivoire.'};
    if(kind==='galleries' && body.video && !entry.video.startsWith('https://'))return {error:'Utilisez un lien vidéo HTTPS.'};
    if (isCollection(kind)) {
      const layout=body.layout===undefined && previous ? JSON.parse(previous.payload).layout : body.layout;
      if (layout!=null) {
        try {entry.layout=normalizeLayout(layout,imageUrl);}
        catch (error) {return {error:error.message};}
      }
    }
    if (!entry.title) return {error:'Ajoutez un titre.'};
    if (entry.email && !isEmail(entry.email)) return {error:'L’adresse e-mail est invalide.'};
    entry.slug=kind==='pages' && previous && fixedPages.includes(previous.slug) ? previous.slug : slugify(entry.slug || entry.title);
    if (!entry.slug) return {error:'Ajoutez une adresse valide composée de lettres ou de chiffres.'};
    if (kind==='pages' && entry.slug==='accueil') entry.status='published';
    return {entry};
  }
  const draftByAuthor=db.prepare('SELECT * FROM studio_drafts WHERE page_id=? AND author=?');
  app.get('/api/admin/studio/:id',(req,res)=>{
    const row=draftByAuthor.get(req.params.id,req.user.id);
    res.set('Cache-Control','no-store').json(row?{token:row.token,page:{...JSON.parse(row.payload),id:row.page_id,version:row.version}}:{});
  });
  app.put('/api/admin/studio/:id',(req,res)=>{
    const kind=req.query.kind||'pages';
    if(!isCollection(kind))return fail(res,400,'Type de contenu invalide.');
    const previous=findContent.get(kind,req.params.id);
    if(!previous)return fail(res,404,'Page introuvable.');
    const body=req.body||{};
    const {entry,error}=normalizeContent(kind,body,previous);
    if(error)return fail(res,400,error);
    const token=randomBytes(16).toString('hex');
    const saved=transaction(()=>{
      const latest=findContent.get(kind,previous.id);
      const draft=draftByAuthor.get(previous.id,req.user.id);
      if(latest?.version!==body.version||(draft?.token??null)!==(body.draftToken??null))return false;
      db.prepare('INSERT OR REPLACE INTO studio_drafts(page_id,author,version,payload,token) VALUES (?,?,?,?,?)')
        .run(previous.id,req.user.id,body.version,JSON.stringify(entry),token);
      return true;
    });
    if(!saved)return fail(res,409,'Page ou copie modifiée ailleurs. Exportez vos blocs avant de recharger.');
    res.json({token});
  });
  function saveContent(req,res) {
    const kind=req.params.kind;
    if (!isCollection(kind)) return fail(res,404,'Collection introuvable.');
    const id=req.params.id;
    const previous=id?findContent.get(kind,id):null;
    if (id && !previous) return fail(res,404,'Contenu introuvable.');
    const body=req.body || {};
    const {entry,error}=normalizeContent(kind,body,previous);
    if (error) return fail(res,400,error);
    if(previous&&body.draftToken){
      if(draftByAuthor.get(previous.id,req.user.id)?.token!==body.draftToken)return fail(res,409,'Votre copie a changé. Rechargez la page.');
      storeContent(res,kind,entry,previous,body.version);
      if(res.statusCode===200)db.prepare('DELETE FROM studio_drafts WHERE page_id=? AND author=? AND token=?').run(previous.id,req.user.id,body.draftToken);
      return;
    }
    return storeContent(res,kind,entry,previous,body.version);
  }
  app.post('/api/admin/content/:kind',saveContent);
  app.put('/api/admin/content/:kind/:id',saveContent);
  app.get('/api/admin/revisions/:kind/:id',(req,res)=>{
    const rows=db.prepare('SELECT revisions.id,revisions.created_at,revisions.payload FROM revisions JOIN content ON content.id=revisions.content_id WHERE content.kind=? AND content.id=? ORDER BY revisions.id DESC').all(req.params.kind,req.params.id);
    res.json({revisions:rows.map(row=>({id:row.id,createdAt:row.created_at,title:JSON.parse(row.payload).title}))});
  });
  app.post('/api/admin/revisions/:kind/:id/:revision',(req,res)=>{
    const {kind,id,revision}=req.params;
    const previous=db.prepare('SELECT * FROM content WHERE kind=? AND id=?').get(kind,id);
    const row=db.prepare('SELECT payload FROM revisions WHERE content_id=? AND id=?').get(id,revision);
    if (!previous || !row) return fail(res,404,'Version introuvable.');
    return storeContent(res,kind,JSON.parse(row.payload),previous,req.body?.version);
  });
  app.delete('/api/admin/content/:kind/:id',(req,res) => {
    const {kind,id}=req.params;
    const entry=db.prepare('SELECT slug FROM content WHERE kind=? AND id=?').get(kind,id);
    if (!entry) return fail(res,404,'Contenu introuvable.');
    if (kind==='pages' && fixedPages.includes(entry.slug)) return fail(res,400,'Les pages intégrées peuvent être modifiées dans l’éditeur.');
    db.prepare('DELETE FROM content WHERE id=?').run(id);
    res.json({ok:true});
  });
  app.use('/api/admin/directories/:kind',(req,res,next)=>{
    if (!directoryKinds.includes(req.params.kind)) return fail(res,404,'Annuaire introuvable.');
    next();
  });
  app.get('/api/admin/directories/:kind/template',(req,res)=>{
    const kind=req.params.kind;
    const name=kind==='churches'?'eglises':'etablissements';
    res.attachment('modele-'+name+'.csv').type('text/csv').send(directoryTemplate(kind));
  });
  const uploadDirectory=multer({
    storage:multer.memoryStorage(),
    limits:{fileSize:1024*1024,files:1,fields:1,fieldSize:1024}
  }).single('file');
  function readDirectory(req,res,next) {
    uploadDirectory(req,res,error=>{
      if (error) return fail(res,400,'Choisissez un seul fichier CSV de 1 Mo maximum.');
      try {
        req.directoryRows=parseDirectoryCsv(req.params.kind,req.file?.buffer,slugify);
        next();
      } catch (error) {
        if (error instanceof DirectoryCsvError) return fail(res,400,error.message);
        next(error);
      }
    });
  }
  function directoryPlan(kind,rows) {
    return planDirectoryImport(kind,rows,list(kind),slugify,normalizeContent);
  }
  app.post('/api/admin/directories/:kind/import/preview',readDirectory,(req,res)=>{
    const {rows,summary,token}=directoryPlan(req.params.kind,req.directoryRows);
    res.json({rows,summary,token});
  });
  app.post('/api/admin/directories/:kind/import',readDirectory,(req,res)=>{
    const kind=req.params.kind;
    const result=transaction(()=>{
      const plan=directoryPlan(kind,req.directoryRows);
      if (req.body?.token!==plan.token) return {status:409,error:'Le fichier ou l’annuaire a changé. Vérifiez de nouveau le fichier avant de l’importer.'};
      if (plan.summary.invalid || !plan.summary.ready) return {status:400,error:'Corrigez les lignes en erreur et fournissez au moins une nouvelle fiche.'};
      for (const entry of plan.accepted) insertContent.run(kind,entry.slug,JSON.stringify(entry));
      return {added:plan.summary.ready,skipped:plan.summary.duplicate};
    });
    if (result.error) return fail(res,result.status,result.error);
    res.status(201).json(result);
  });
  app.post('/api/admin/directories/:kind/publish',(req,res)=>{
    const kind=req.params.kind;
    const items=req.body?.items;
    if (!Array.isArray(items) || !items.length || items.length>directoryLimit ||
        items.some(item=>!Number.isSafeInteger(item?.id) || !Number.isSafeInteger(item?.version) || typeof item?.slug!=='string') ||
        new Set(items.map(item=>item.id)).size!==items.length) {
      return fail(res,400,`Sélectionnez de 1 à ${directoryLimit} fiches distinctes.`);
    }
    if(kind==='churches'){
      for(const item of items){
        const row=findContent.get(kind,item.id);
        if(row&&!locate(JSON.parse(row.payload),places))return fail(res,400,'Localisez « '+JSON.parse(row.payload).title+' » avant de publier la sélection.');
      }
    }
    const changed=transaction(()=>{
      const rows=[];
      for (const item of items) {
        const row=findContent.get(kind,item.id);
        if (!row || row.version!==item.version || row.slug!==item.slug) return false;
        const entry=JSON.parse(row.payload);
        if (entry.status!=='draft') return false;
        rows.push([row,entry]);
      }
      for (const [row,entry] of rows) updateContent({...entry,status:'published'},row);
      return true;
    });
    if (!changed) return fail(res,409,'Une des fiches a changé. Rechargez la liste avant de republier la sélection.');
    res.json({published:items.length});
  });
  app.use('/api',(_req,res)=>fail(res,404,'Adresse inconnue.'));
  const html=readFileSync(resolve('public/index.html'),'utf8');
  const escapeHtml=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const publicEntry=(kind,slug)=>list(kind).find(row=>row.slug===slug && row.status==='published');
  app.get(/.*/, (req,res) => {
    const parts=req.path.split('/').filter(Boolean).map(value=>{
      try {return decodeURIComponent(value);}
      catch {return value;}
    });
    const routes={mission:'pages',eglises:'churches',actions:'actions',galerie:'galleries',etablissements:'schools',contact:'pages',pages:'pages'};
    const [base,slug]=parts;
    const privateRoute=['admin','reseau'].includes(base);
    const overview=Object.hasOwn(routes,base) && base!=='pages' ? publicEntry('pages',base) : null;
    const entry=!base ? publicEntry('pages','accueil') : !slug ? overview
      : (base==='pages' || (overview && !['contact','mission'].includes(base))) ? publicEntry(routes[base],slug) : null;
    if (parts.length===2 && base==='pages' && entry && fixedPages.includes(slug)) {
      return res.redirect(308,slug==='accueil'?'/':'/'+slug);
    }
    const missing=parts.length>2 || (!privateRoute && !entry);
    if (missing) res.status(404);
    const site=settings();
    const title=missing ? `Page introuvable · ${site.shortName}`
      : entry?.metaTitle || (base==='admin'?`Administration · ${site.shortName}`
        : base==='reseau'?`Espace des églises · ${site.shortName}`
        : entry && base?`${entry.title} · ${site.shortName}`:site.name);
    const description=entry?.metaDescription || entry?.intro || (!base ? site.heroText : '');
    res.set('Cache-Control','no-cache').type('html').send(html
      .replace(/<title>.*?<\/title>/,()=>`<title>${escapeHtml(title)}</title>`)
      .replace(/<meta name="description" content="[^"]+">/,()=>`<meta name="description" content="${escapeHtml(description)}">${privateRoute || missing ? '<meta name="robots" content="noindex">' : ''}`));
  });
  app.use((error,_req,res,_next) => {
    if (error instanceof multer.MulterError) return fail(res,400,`Choisissez une image de ${photoLimit} Mo maximum.`);
    if (error.status===400) return fail(res,400,'Le format des données est invalide.');
    console.error(error);
    fail(res,error.status || 500,'Une erreur est survenue. Réessayez dans quelques instants.');
  });
    return {app,db};
  } catch (error) {
    db.close();
    throw error;
  }
}
