// Compact deterministic DEFLATE (fixed Huffman + bounded LZ77) for original PNGs.
// No third-party encoder, canvas or network fetch required for synchronous export.
export function deflateFixed(raw){
 const out=[0x78,0x01];let bits=0,n=0;const put=(v,k)=>{bits|=v<<n;n+=k;while(n>=8){out.push(bits&255);bits>>>=8;n-=8}};
 const rev=(v,k)=>{let r=0;while(k--){r=(r<<1)|(v&1);v>>>=1}return r};
 const literal=x=>x<144?put(rev(48+x,8),8):x<256?put(rev(400+x-144,9),9):x<280?put(rev(x-256,7),7):put(rev(192+x-280,8),8);
 const lengths=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],le=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0],dist=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
 const last=new Int32Array(65536).fill(-1),hash=i=>((raw[i]*251+raw[i+1])*251+raw[i+2])&65535;
 const remember=i=>{if(i+2<raw.length)last[hash(i)]=i};
 put(1,1);put(1,2);
 for(let i=0;i<raw.length;){let length=0,d=0;if(i+2<raw.length){const p=last[hash(i)];d=i-p;if(p>=0&&d<=32768){const max=Math.min(258,raw.length-i);while(length<max&&raw[p+length]===raw[i+length])length++}}
  if(length>=3){let j=lengths.length-1;while(lengths[j]>length)j--;literal(257+j);put(length-lengths[j],le[j]);let k=dist.length-1;while(dist[k]>d)k--;put(rev(k,5),5);put(d-dist[k],k<4?0:(k>>1)-1);for(let t=0;t<length;t++)remember(i+t);i+=length}
  else{literal(raw[i]);remember(i);i++}
 }
 literal(256);if(n)out.push(bits&255);let a=1,b=0;for(const x of raw){a=(a+x)%65521;b=(b+a)%65521}out.push(b>>8,b&255,a>>8,a&255);return new Uint8Array(out);
}
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),gauss=(x,s)=>Math.exp(-((x/s)**2));
const grain=(x,y)=>{let h=Math.imul(x+51,374761393)^Math.imul(y+73,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295};
const q=(x,step=4)=>Math.min(255,Math.round(clamp(x,0,255)/step)*step);
// Head-specific UV maps. Face is centered at u=.25 (front +Z), eyes at v~.60.
// Quantized microdetail preserves the small-asset budget and reduces shimmering.
export function facialMaps(c,size,png){
 const color=new Uint8Array(size*size*3),normal=new Uint8Array(color.length),rough=new Uint8Array(color.length),height=new Float32Array(size*size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size,v=y/size,front=gauss(u-.25,.15),lateral=Math.abs(u-.25),eye=gauss(lateral-.075,.048)*gauss(v-.61,.075)*front*c.eyeShadows;
  const mouth=gauss(u-.25,.095)*gauss(v-.28,.045)*c.lipTint,wr=gauss(v-.75,.13)*front*Math.sin(v*111+Math.sin(u*69)*.4)*c.wrinkles;
  const scar=gauss(u-.318-(v-.45)*.13,.007)*gauss(v-.48,.18)*c.scars,blotch=(Math.sin(u*98+Math.sin(v*31))*Math.sin(v*83)+1)*.5*c.blemishes;
  const pore=(grain(x>>1,y>>1)-.5)*c.pores,shade=240-eye*71-blotch*18-scar*25+wr*8+pore*12;
  const i=y*size+x,j=i*3;color[j]=q(shade+mouth*11+scar*11);color[j+1]=q(shade-mouth*24-scar*16);color[j+2]=q(shade-mouth*15+eye*7);
  height[i]=wr*.12-scar*.22+pore*.07;rough[j]=255;rough[j+1]=q(255*clamp(c.roughness+pore*.08-eye*.06-mouth*.23),8);rough[j+2]=0;
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const at=(a,b)=>height[((b+size)%size)*size+(a+size)%size],dx=(at(x+1,y)-at(x-1,y))*2,dy=(at(x,y+1)-at(x,y-1))*2,n=Math.hypot(dx,dy,1),j=(y*size+x)*3;normal[j]=q(128-127*dx/n,8);normal[j+1]=q(128-127*dy/n,8);normal[j+2]=q(127+128/n,4)}
 // Color conveys the most visible detail. Cap supporting maps at 256².
 const detailSize=Math.min(size,256),reduce=arr=>{if(detailSize===size)return arr;const out=new Uint8Array(detailSize*detailSize*3),step=size/detailSize;for(let y=0;y<detailSize;y++)for(let x=0;x<detailSize;x++)for(let k=0;k<3;k++){let sum=0;for(let dy=0;dy<step;dy++)for(let dx=0;dx<step;dx++)sum+=arr[((y*step+dy)*size+x*step+dx)*3+k];out[(y*detailSize+x)*3+k]=Math.round(sum/(step*step))}return out};
 return [png(size,size,color,true),png(detailSize,detailSize,reduce(normal),true),png(detailSize,detailSize,reduce(rough),true)];
}
