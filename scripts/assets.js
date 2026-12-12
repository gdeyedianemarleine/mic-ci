import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';
import { build } from 'esbuild';

mkdirSync('public/assets/licenses', { recursive:true });
for (const family of ['inter','manrope','source-serif-4']) {
  copyFileSync(`node_modules/@fontsource-variable/${family}/files/${family}-latin-wght-normal.woff2`,`public/assets/${family}.woff2`);
  copyFileSync(`node_modules/@fontsource-variable/${family}/LICENSE`,`public/assets/licenses/${family}.txt`);
}
copyFileSync('node_modules/lucide-static/LICENSE','public/assets/licenses/lucide.txt');
const names = 'layout-grid heading type mouse-pointer-click music list quote list-collapse minus move-vertical chart-no-axes-column monitor tablet smartphone redo-2 undo-2 copy layers move-up move-down grip-vertical save arrow-right arrow-up-right eye file-up download menu x map-pin church graduation-cap book-open heart-handshake globe image layout-dashboard files images settings users inbox log-out circle-play pause rotate-ccw search chevron-right chevron-left plus check mail phone landmark heart-pulse coins school arrow-left image-plus send lock panel-left clock facebook youtube map building-2 pencil trash-2 instagram navigation hand-heart'.split(' ');
const icons = {};
for (const name of names) {
  let svg = readFileSync(`node_modules/lucide-static/icons/${name}.svg`,'utf8');
  icons[name] = svg.replace(/<!--[\s\S]*?-->/g,'').replace('<svg','<svg aria-hidden="true"').trim();
}
writeFileSync('public/icons.js', 'export default '+JSON.stringify(icons)+';\n');
const world=JSON.parse(readFileSync('node_modules/world-atlas/countries-110m.json','utf8'));
const countries=feature(world,world.objects.countries).features.map(({id,geometry})=>[Number(id),geometry]);
writeFileSync('public/assets/countries.json',JSON.stringify(countries,(k,v)=>typeof v==='number'?Math.round(v*100)/100:v));
await build({
  stdin:{contents:"export {geoOrthographic,geoPath,geoGraticule10} from 'd3-geo'",resolveDir:process.cwd()},
  bundle:true,minify:true,format:'esm',outfile:'public/assets/cartography.js'
});
for(const pkg of ['world-atlas','d3-geo','d3-array','internmap']){
  copyFileSync('node_modules/'+pkg+'/LICENSE','public/assets/licenses/'+pkg+'.txt');
}
