import assert from 'node:assert/strict';
import {deflateRawSync} from 'node:zlib';
import {makeZip,unpackZip,classify,crc32} from '../dist/level-editor/asset-import.js';
const names=['Bricks060_1K-JPG_Color.jpg','Bricks060_1K-JPG_NormalDX.jpg','Bricks060_1K-JPG_NormalGL.jpg','Bricks060_1K-JPG_Roughness.jpg','Bricks060_1K-JPG_AmbientOcclusion.jpg','Bricks060_1K-JPG_Displacement.jpg','Bricks060.png','Bricks060_1K-JPG.blend','sound.ogg','model.glb'];
const bytes=new Uint8Array([1,2,3,4,5]);
const zip=makeZip(names.map(name=>({name,data:bytes}))),{entries,ignored}=await unpackZip(new File([zip],'assets.zip'));
assert(ignored.includes('Bricks060_1K-JPG.blend'));
const result=classify(entries,{archive:true});assert.equal(result.items.length,3);const m=result.items.find(i=>i.kind==='material');assert.deepEqual(Object.keys(m.files).sort(),['color','normal','roughness']);assert.match(m.files.normal.name,/NormalGL/);assert(result.ignored.some(n=>n.includes('DirectX')));assert(result.ignored.some(n=>n.includes('preview')));
const a=classify(['brick_diff_1k.jpg','brick_nor_gl_1k.png','brick_rough_1k.jpg'].map(name=>({file:new File([bytes],name)})));assert.equal(a.items.length,1);
const bad=new Uint8Array(await zip.arrayBuffer());bad[30+names[0].length]^=1;await assert.rejects(unpackZip(new File([bad],'bad.zip')),/checksum/);
assert.throws(()=>makeZip([{name:'../escape.png',data:bytes}]),/Unsafe/);
assert.equal(crc32(new TextEncoder().encode('123456789')),0xcbf43926);
// A conventional ZIP with a DEFLATE entry, not only our store-mode exporter.
const payload=new TextEncoder().encode('compressed test data '.repeat(60)),p=deflateRawSync(payload),name=new TextEncoder().encode('test.png'),h=new Uint8Array(30+name.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(8,8,true);v.setUint32(14,crc32(payload),true);v.setUint32(18,p.length,true);v.setUint32(22,payload.length,true);v.setUint16(26,name.length,true);h.set(name,30);
const c=new Uint8Array(46+name.length),w=new DataView(c.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(10,8,true);w.setUint32(16,crc32(payload),true);w.setUint32(20,p.length,true);w.setUint32(24,payload.length,true);w.setUint16(28,name.length,true);c.set(name,46);
const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,1,true);e.setUint16(10,1,true);e.setUint32(12,c.length,true);e.setUint32(16,h.length+p.length,true);
const deflated=await unpackZip(new File([h,p,c,end],'compressed.zip'));assert.deepEqual(new Uint8Array(await deflated.entries[0].file.arrayBuffer()),payload);
console.log('ZIP: ambientCG grouping, NormalGL priority, preview/AO/displacement filtering, Poly Haven names, deflate, CRC and unsafe path verified.');
