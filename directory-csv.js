import { parse } from 'csv-parse/sync';
import { createHash } from 'node:crypto';
import { fields, schoolTypes } from './seed.js';

export const directoryKinds = ['churches', 'schools'];
export const directoryLimit = 500;
const labels = {
  title:'nom', slug:'slug', city:'ville', region:'région', address:'adresse',latitude:'latitude',longitude:'longitude',
  phone:'téléphone', email:'email', website:'site', mapUrl:'google maps', cover:'photo', images:'photos', body:'description', type:'type'
};

export class DirectoryCsvError extends Error {}

const columnsFor = kind => fields[kind].filter(([key])=>key!=='status');
export function directoryTemplate(kind) {
  return '\uFEFF'+columnsFor(kind).map(([key])=>labels[key]).join(';')+'\r\n';
}

function csvString(buffer) {
  if (buffer[0]===0xff && buffer[1]===0xfe) return new TextDecoder('utf-16le').decode(buffer);
  if (buffer[0]===0xfe && buffer[1]===0xff) return new TextDecoder('utf-16be').decode(buffer);
  try {return new TextDecoder('utf-8',{fatal:true}).decode(buffer);}
  catch {return new TextDecoder('windows-1252').decode(buffer);}
}

export function parseDirectoryCsv(kind, buffer, slugify) {
  if (!buffer?.length) throw new DirectoryCsvError('Choisissez un fichier CSV.');
  let content=csvString(buffer).replace(/\r\n?/g,'\n');
  const separator=content.match(/^sep=([;,\t])\n/i);
  if (separator) content=content.slice(separator[0].length);
  const heading=content.split('\n').find(line=>line.trim()) || '';
  if (!heading || content.includes('\0')) throw new DirectoryCsvError('Le fichier ne contient pas d’en-tête CSV lisible.');
  const delimiter=separator?.[1] || [';',',','\t'].reduce((chosen,option)=>
    heading.split(option).length>heading.split(chosen).length?option:chosen, ';');
  let records;
  try {
    records=parse(content,{delimiter,skip_empty_lines:true,relax_column_count:true,trim:true,max_record_size:64000,raw:true});
  } catch (error) {
    const location=Number.isInteger(error.lines)?` à la ligne ${error.lines+Number(Boolean(separator))}`:'';
    throw new DirectoryCsvError(`Format CSV illisible${location}. Vérifiez les séparateurs et les guillemets.`);
  }
  const [header,...rows]=records;
  if (!header || !rows.length) throw new DirectoryCsvError('Ajoutez au moins une ligne de données sous les en-têtes.');
  if (rows.length>directoryLimit) throw new DirectoryCsvError(`Importez au maximum ${directoryLimit} fiches par fichier.`);
  const aliases=new Map();
  for (const [key,fieldLabel] of columnsFor(kind)) {
    for (const value of [key,fieldLabel,labels[key]]) aliases.set(slugify(value),key);
  }
  for (const [name,key] of [['titre','title'],['courriel','email'],['e-mail','email'],['site-web','website'],['nom-de-la-ville','city']]) {
    if (columnsFor(kind).some(([column])=>column===key)) aliases.set(name,key);
  }
  const columns=header.record.map(value=>{
    const column=aliases.get(slugify(value));
    if (!column) throw new DirectoryCsvError(`Colonne inconnue « ${String(value).slice(0,70)} ». Utilisez les en-têtes du modèle.`);
    return column;
  });
  if (new Set(columns).size!==columns.length) throw new DirectoryCsvError('Des colonnes sont présentes plusieurs fois dans l’en-tête.');
  if (!columns.includes('title') || (kind==='schools' && !columns.includes('type'))) {
    throw new DirectoryCsvError(kind==='schools'?'Les colonnes « nom » et « type » sont obligatoires.':'La colonne « nom » est obligatoire.');
  }
  let nextLine=1+Number(Boolean(separator))+(header.raw.match(/\n/g)?.length || 0);
  return rows.map(({record,raw})=>{
    const precedingBlankLines=raw.match(/^(?:[^\S\n]*\n)*/)[0];
    const line=nextLine+(precedingBlankLines.match(/\n/g)?.length || 0);
    nextLine+=raw.match(/\n/g)?.length || 0;
    const values=Object.fromEntries(columns.map((column,index)=>[column,record[index] || '']));
    return {line,values,wrongWidth:record.length!==columns.length};
  });
}

function identity(entry, slugify) {
  return [entry.title,entry.city].map(slugify).join(':');
}

export function planDirectoryImport(kind, source, existing, slugify, normalizeContent) {
  const slugs=new Set(existing.map(entry=>entry.slug));
  const identities=new Set(existing.map(entry=>identity(entry,slugify)));
  const accepted=[];
  const rows=[];
  const options=columnsFor(kind);
  for (const {line,values,wrongWidth} of source) {
    const result={line,title:values.title?.slice(0,254) || '',city:values.city?.slice(0,254) || ''};
    const rowResult=(state,message)=>rows.push({...result,state,message});
    if (wrongWidth) {
      rowResult('invalid','Le nombre de cellules ne correspond pas aux en-têtes.');
      continue;
    }
    if (values.images) values.images=values.images.split('|').map(url=>url.trim()).filter(Boolean);
    const tooLong=options.find(([key,,type])=>(values[key]?.length || 0)>(type==='area'?20000:['url','image'].includes(type)?1500:254));
    if (tooLong) {
      rowResult('invalid',`La valeur « ${labels[tooLong[0]]} » est trop longue.`);
      continue;
    }
    const type=kind==='schools'?schoolTypes.find(name=>slugify(name)===slugify(values.type)):'';
    if (kind==='schools' && !type) {
      rowResult('invalid','Précisez un type parmi Primaire, Collège, Université ou Théologie.');
      continue;
    }
    const draft={...values,type,slug:values.slug || [values.title,values.city].filter(Boolean).join('-'),status:'draft'};
    const {entry,error}=normalizeContent(kind,draft);
    if (error || (values.website && !/^https?:\/\//.test(entry.website))) {
      rowResult('invalid',error || 'Le site web doit commencer par http:// ou https://.');
      continue;
    }
    const key=identity(entry,slugify);
    if (slugs.has(entry.slug) || identities.has(key)) {
      rowResult('duplicate','Le nom et la ville, ou l’adresse de la fiche, sont déjà utilisés.');
      continue;
    }
    slugs.add(entry.slug);
    identities.add(key);
    accepted.push(entry);
    rowResult('ready','');
  }
  const summary={ready:accepted.length,duplicate:rows.filter(row=>row.state==='duplicate').length,invalid:rows.filter(row=>row.state==='invalid').length};
  const token=createHash('sha256').update(JSON.stringify({kind,rows,accepted})).digest('base64url');
  return {rows,summary,accepted,token};
}
