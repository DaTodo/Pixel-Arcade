import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MATERIALS,MaterialLibrary} from '../dist/assets/3d/material-library.js';
import {SCHOOL_PROPS,placeSchoolProp} from '../dist/assets/3d/prefabs/school-props.js';
const requests=[];
class TextureLoader{load(url,success,progress,error){const texture={dispose(){this.disposed=true}};requests.push({url,success,error,texture});return texture}}
class MeshStandardMaterial{constructor(options){Object.assign(this,options);this.color={value:options.color,set(v){this.value=v}}}dispose(){this.disposed=true}}
const T={TextureLoader,MeshStandardMaterial,Vector2:class{constructor(x,y){this.x=x;this.y=y}},SRGBColorSpace:'srgb',NoColorSpace:'linear',RepeatWrapping:'repeat'};
for(const id of Object.keys(MATERIALS))for(const map of ['color','normal','roughness']){
 const image=readFileSync(new URL('../dist/assets/3d/materials/'+id+'/'+map+'.webp',import.meta.url));
 assert.equal(image.toString('ascii',0,4),'RIFF');assert.equal(image.toString('ascii',8,12),'WEBP');
}
assert.equal(Object.keys(MATERIALS).length,5);
const library=new MaterialLibrary(T,32),fallback={old:true};
const material=library.material('school-painted-wall',{fallbackMap:fallback});
assert.equal(library.material('school-painted-wall'),material);
assert.equal(requests.length,3);assert.equal(material.map,fallback);
requests[0].error();assert.equal(material.map,fallback);
for(const r of requests)r.success(r.texture);
assert.equal(material.map.colorSpace,'srgb');assert.equal(material.normalMap.colorSpace,'linear');assert.equal(material.roughnessMap.colorSpace,'linear');
assert.equal(material.map.anisotropy,8);assert.equal(material.roughness,1);
const second=library.material('school-varnished-wood');assert.equal(requests.length,6);
assert.throws(()=>library.material('bad'));
library.dispose();assert.ok(material.disposed&&second.disposed);
assert.ok(requests.every(r=>r.texture.disposed));assert.equal(second.map,null);
requests[3].success(requests[3].texture);assert.equal(second.map,null);
assert.throws(()=>library.material('school-painted-wall'));
const parts=[],renderer={put(...args){parts.push(args)}};
placeSchoolProp(renderer,'locker',{metal:'M',dark:'D',trim:'T'},10,20,Math.PI/2);
assert.equal(parts.length,SCHOOL_PROPS.locker.length);
assert.deepEqual(parts[0].slice(0,7),['M',10,1.08,20,.68,2.16,.49]);
assert.ok(Math.abs(parts[1][1]-10.253)<1e-8);
assert.ok(Math.abs(parts[1][3]-20)<1e-8);
parts.length=0;placeSchoolProp(renderer,'desk',{wood:'W',trim:'T',paper:'P'},3,4);
assert.deepEqual(parts[0].slice(0,7),['W',3,.81,4,.68,.11,1.12]);
console.log('Asset library: 15 WebP maps, loading/cache/fallback/cleanup, and prefab placements passed');
