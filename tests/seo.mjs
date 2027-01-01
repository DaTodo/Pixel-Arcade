import assert from 'node:assert/strict';import fs from 'node:fs';import {gamePages,gamePath} from '../dist/game-pages.js';import {games} from '../dist/games.js';
const origin='https://retroplayforge.com',read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
assert.deepEqual(gamePages.map(g=>g.id),games.map(g=>g.id));assert.equal(new Set(gamePages.map(g=>g.slug)).size,games.length);
const home=read('dist/index.html'),map=read('dist/sitemap.xml');
for(const g of gamePages){
 const url=gamePath(g.id),page=read('dist'+url+'index.html');
 assert(home.includes('href="'+url+'"'));assert(map.includes('<loc>'+origin+url+'</loc>'));
 assert(page.includes('rel="canonical" href="'+origin+url+'"'));assert(page.includes('data-game-page="'+g.id+'"'));assert(page.includes('<h1 id="gameTitle">'+g.name+'</h1>'));
 assert(page.includes('id="game">'));assert(page.includes('src="/main.js"'));assert(page.includes('href="/style.css"'));
 assert(page.includes('name="description"'));assert(page.includes('property="og:image"'));
 for(const other of gamePages.filter(x=>x.id!==g.id))assert(page.includes('href="'+gamePath(other.id)+'"'));
 assert(fs.existsSync(new URL('../dist/social/'+g.slug+'.png',import.meta.url)));
}
assert(map.includes('<loc>'+origin+'/</loc>'));assert(!map.includes('admin'));assert(read('dist/admin.html').includes('noindex'));assert(read('dist/robots.txt').includes('Sitemap: '+origin+'/sitemap.xml'));
console.log('SEO: all '+gamePages.length+' game pages, static links, metadata, sitemap, asset paths and admin noindex verified.');
