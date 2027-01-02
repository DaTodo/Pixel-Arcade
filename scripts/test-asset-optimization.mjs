// Optional real-browser test; requires Chromium and Playwright.
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const server=http.createServer(async(req,res)=>{
 if(req.url==='/asset-import.js'){res.setHeader('Content-Type','text/javascript');res.end(await fs.readFile(new URL('../dist/level-editor/asset-import.js',import.meta.url)));return}
 res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Image optimization test</title>');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);
 const results=await page.evaluate(async()=>{
  const {optimizeTexture,optimizeAsset}=await import('/asset-import.js');
  const c=document.createElement('canvas');c.width=c.height=2048;const x=c.getContext('2d'),img=x.createImageData(2048,2048);let rng=123;
  // Synthetic textured bricks; no copyrighted test assets.
  for(let y=0;y<2048;y++)for(let xx=0;xx<2048;xx++){rng=(Math.imul(rng,1664525)+1013904223)>>>0;const i=(y*2048+xx)*4,seam=y%128<8||(xx+((y>>7)%2)*128)%256<8,g=rng>>>26;img.data[i]=seam?90+g:130+g;img.data[i+1]=seam?90+g:65+g;img.data[i+2]=seam?86+g:42+g;img.data[i+3]=255}x.putImageData(img,0,0);
  const png=await new Promise(resolve=>c.toBlob(resolve,'image/png')),file=new File([png],'bricks_Color.png',{type:'image/png'}),optimized=await optimizeTexture(file,'color'),bitmap=await createImageBitmap(optimized);const dimensions=[bitmap.width,bitmap.height];bitmap.close();
  const rough=await optimizeTexture(file,'roughness'),b=await createImageBitmap(rough),roughDimensions=[b.width,b.height];b.close();
  const asset=await optimizeAsset({kind:'material',name:'Bricks',files:{color:file,roughness:file}});return {original:file.size,optimized:optimized.size,type:optimized.type,dimensions,roughDimensions,before:asset.before,after:asset.after};
 });
 assert(results.optimized<results.original);assert(results.type==='image/webp');assert(Math.max(...results.dimensions)<=1024);assert(Math.max(...results.roughDimensions)<=512);assert(results.after<results.before);console.log('Browser texture optimization verified:',results);
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
