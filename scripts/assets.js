import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';
import { geoContains } from 'd3-geo';

mkdirSync('public/assets/licenses', { recursive:true });
for (const family of ['inter','manrope']) {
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
const world = JSON.parse(readFileSync('node_modules/world-atlas/land-110m.json','utf8'));
const land = feature(world,world.objects.land);
const points = [];
for (let lat=-59;lat<84;lat+=1.75) {
  const step=1.75/Math.cos(lat*Math.PI/180);
  for (let lon=-180;lon<180;lon+=step) {
    if (geoContains(land,[lon,lat])) points.push([Math.round(lon*100)/100,lat]);
  }
}
writeFileSync('public/assets/land.json',JSON.stringify(points));
