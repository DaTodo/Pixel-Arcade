import {readFileSync,writeFileSync} from 'node:fs';
import {compileBellData,bellModule} from '../dist/after-bell-schema.js';
const read=name=>JSON.parse(readFileSync(new URL('../dist/after-bell-data/'+name+'.json',import.meta.url)));
const models=new Set(JSON.parse(readFileSync(new URL('../dist/assets/3d/models/catalog.json',import.meta.url))).filter(m=>m.pack==='characters').map(m=>m.id));
const {chapters,enemyStats}=compileBellData(read('campaign'),read('enemies'),models);
writeFileSync(new URL('../dist/after-bell-chapters.js',import.meta.url),bellModule({chapters,enemyStats}));
console.log('Validated After the Bell: '+chapters.length+' chapters, '+Object.keys(enemyStats).length+' enemy types.');
