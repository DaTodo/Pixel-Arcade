import {readFileSync,writeFileSync} from 'node:fs';
import {compileDungeonData,dungeonModule} from '../dist/dungeon-schema.js';
const file=name=>new URL('../dist/dungeon-data/'+name,import.meta.url);
const models=new Set(JSON.parse(readFileSync(new URL('../dist/assets/3d/models/catalog.json',import.meta.url))).filter(m=>m.pack==='monsters').map(m=>m.id));
const {chapters,enemyStats}=compileDungeonData(JSON.parse(readFileSync(file('campaign.json'))),JSON.parse(readFileSync(file('enemies.json'))),models);
writeFileSync(new URL('../dist/dungeon-chapters.js',import.meta.url),dungeonModule({chapters,enemyStats}));
console.log('Validated '+chapters.length+' chapters, '+chapters.reduce((n,c)=>n+c.floors.length,0)+' floors, '+Object.keys(enemyStats).length+' enemy types.');
