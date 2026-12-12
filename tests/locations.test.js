import test from 'node:test';
import assert from 'node:assert/strict';
import {locate,project} from '../public/locations.js';
import places from '../public/assets/cities-ci.json' with {type:'json'};
import {directoryTemplate,parseDirectoryCsv} from '../directory-csv.js';

test('La recherche locale tolère les variantes et distingue les positions approximatives',()=>{
  for(const city of ['Bouake','San Pedro','Grand-Bassam','Yamoussoukro','Abidjan','Korhogo','Daloa','Man']){
    const position=locate({city},places);
    assert.equal(position?.approximate,true,city);
    assert.ok(project(position.lat,position.lon).every(x=>x>0&&x<800));
  }
  assert.equal(locate({city:'inconnue XYZ'},places),null);
});
test('Le GPS prime sur la localité. Les positions incomplètes ou hors pays sont refusées',()=>{
  const church={city:'Man',latitude:'5,35',longitude:'-4.01'};
  assert.deepEqual(locate(church,places),{lat:5.35,lon:-4.01,approximate:false});
  for(const change of [{latitude:''},{longitude:'4'},{latitude:'48.8'},{latitude:'5n'},{latitude:'4.5',longitude:'-3.5'}]){
    assert.equal(locate({...church,...change},places),null);
  }
});
test('Import de coordonnées CSV avec virgule décimale et compatibilité des anciens fichiers',()=>{
  const slug=s=>s.toLowerCase();
  assert.match(directoryTemplate('churches'),/latitude;longitude/);
  assert.doesNotMatch(directoryTemplate('schools'),/latitude/);
  const data=parseDirectoryCsv('churches',Buffer.from('nom;latitude;longitude\nSite;5,35;-4,01'),slug);
  assert.equal(locate(data[0].values,places).lat,5.35);
  const old=parseDirectoryCsv('churches',Buffer.from('nom;ville\nSite;Man'),slug);
  assert.equal(locate(old[0].values,places).approximate,true);
});

test('Les sept localités MIC-CI restent distinctes et approximatives sans GPS',()=>{
  const names=['Atiekoi','Brofodoumé','Abobo Dokui','Man','Port-Bouët','Akekoi','Bébakoi'];
  const points=names.map(city=>locate({city},places));
  assert.ok(points.every(p=>p?.approximate));
  assert.equal(new Set(points.map(p=>p.lat+','+p.lon)).size,7);
  assert.equal(points[0].name,'Attiékoi');
  assert.equal(points[5].name,'Akékoua');
  assert.equal(points[6].name,'Bébakoua');
});

test('Les deux annuaires acceptent une couverture et plusieurs photos',()=>{
  for(const kind of ['churches','schools']){
    assert.match(directoryTemplate(kind),/photo;/);
    assert.match(directoryTemplate(kind),/photos;/);
    const rows=parseDirectoryCsv(kind,Buffer.from('nom;type;photo;photos\nSite;Primaire;a.webp;b.webp|c.webp'.replace(kind==='churches'?/;type|;Primaire/g:/^$/g,'')),s=>s);
    assert.equal(rows[0].values.cover,'a.webp');
    assert.equal(rows[0].values.images,'b.webp|c.webp');
  }
});
