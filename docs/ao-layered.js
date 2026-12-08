(function(root){
'use strict';
const P=typeof module==='object'?require('./flower-palettes'):root.FloralPalette;
const blend=(m,g,a)=>Math.round((m*a+g*(255-a))/255);
function prepare(file,merged){
 const {bytes,w,h,layers}=file,n=w*h;
 if(file.depth!==8||layers?.length!==2||n>8000000)return null;
 if(!layers.every(q=>q.left===0&&q.top===0&&q.width===w&&q.height===h&&q.blend==='norm'&&q.opacity===255&&q.fillOpacity===255&&!q.adjustmentType&&!q.section&&!q.hidden&&!q.clipping&&q.channels.every(x=>x.compression===0)))return null;
 const [ground,motif]=layers;
 if(![3,4].includes(ground.channels.length)||motif.channels.length!==4||motif.planes[-1]===undefined||layers.some(q=>q.channels.some(c=>c.id < -1)))return null;
 if(!isNative(file)&&!canNormalize(file))return null;
 if(!ground||!motif||[0,1,2].some(k=>ground.planes[k]===undefined||motif.planes[k]===undefined))return null;
 const g=ground.planes,m=motif.planes,base=[0,1,2].map(k=>bytes[g[k]]);
 const pixels=new Uint8ClampedArray(n*4);
 let visible=false,transparent=false;
 for(let i=0,j=0;i<n;i++,j+=4){
  if(g[-1]!==undefined&&bytes[g[-1]+i]!==255)return null;
  const a=pixels[j+3]=bytes[m[-1]+i];
  visible||=a>0;transparent||=a===0;
  for(let k=0;k<3;k++){
   if(bytes[g[k]+i]!==base[k])return null;
   const p=pixels[j+k]=bytes[m[k]+i];
   // Refuse if the editable layers do not reproduce the uploaded composite.
   if(Math.abs(blend(p,base[k],a)-merged[j+k])>2)return null;
  }
 }
 if(!visible||!transparent)return null;
 return {file,ground,motif,base,pixels,info:roles(pixels,w,h)};
}
function roles(pixels,w,h){
 // The TIFF ground is already isolated. Never infer a second ground
 // from opaque patches of the artwork layer.
 return {...P.detect(pixels,w,h,{ground:'#000000'}),ground:null};
}
function match(layer,opts,estimated=layer.info,pixels=layer.pixels,w=layer.file.w,h=layer.file.h){
 const rgb=opts.inks?.[0]?.slice(1).match(/../g)?.map(s=>parseInt(s,16))||layer.base;
 const amount=opts.keepGround?0:opts.amount??1;
 const ground=layer.base.map((v,i)=>Math.round(v+(rgb[i]-v)*amount));
 const motif=P.recolour(pixels,w,h,{...opts,info:estimated,keepGround:true}).data;
 const data=new Uint8ClampedArray(motif.length);
 for(let j=0;j<data.length;j+=4){
  const a=motif[j+3];
  for(let k=0;k<3;k++)data[j+k]=blend(motif[j+k],ground[k],a);
  data[j+3]=255;
 }
 return {data,motif,ground};
}
function encode(layer,result){
 const {file,ground,motif}=layer,{bytes,w,h,rows,offsets}=file;
 if(result.data.length!==w*h*4||result.motif.length!==result.data.length)throw Error('Layer dimensions do not match.');
 const out=new Uint8Array(bytes);
 for(let k=0;k<3;k++)out.fill(result.ground[k],ground.planes[k],ground.planes[k]+w*h);
 for(let y=0,i=0,j=0;y<h;y++){
  let pos=offsets[Math.floor(y/rows)]+y%rows*w*3;
  for(let x=0;x<w;x++,i++,j+=4)for(let k=0;k<3;k++){
   out[motif.planes[k]+i]=result.motif[j+k];
   out[pos++]=result.data[j+k];
  }
 }
 return out;
}
const sigAt=(file,item)=>String.fromCharCode(...file.bytes.subarray(item.start+36,item.start+40));
function isNative(file){const t=file.tags.get(37724);return !!t&&sigAt(file,t)===(file.little?'MIB8':'8BIM');}
function canNormalize(file){
 const t=file.tags.get(37724),[a,b]=file.layers;
 if(!t||!file.little||sigAt(file,t)!=='8BIM'||a.name!=='Ground'||b.name!=='Watercolor Floral'||a.channels.length!==3||b.channels.length!==4||file.tags.has(34377))return false;
 if(t.start+t.n>file.bytes.length)return false;
 const tv=new DataView(file.bytes.buffer,file.bytes.byteOffset,file.bytes.byteLength), unit=file.tags.get(296);
 if(!unit||unit.type!==3||unit.n!==1||tv.getUint16(unit.start,true)!==2||![282,283].every(id=>{
  const q=file.tags.get(id);if(!q||q.type!==5||q.n!==1)return false;
  const den=tv.getUint32(q.start+4,true);return den>0&&tv.getUint32(q.start,true)===300*den;
 }))return false;
 const ph=new DataView(file.bytes.buffer,file.bytes.byteOffset+t.start,t.n),str=(p,s)=>Array.from(s).every((c,i)=>file.bytes[t.start+p+i]===c.charCodeAt(0));
 if(!str(40,'Layr')||ph.getUint32(44)!==t.n-48||ph.getInt16(48)!==2)return false;
 let p=50;
 for(const q of [a,b]){
  const z=p+18+6*q.channels.length,sz=(1+q.name.length+3)&~3;
  if(ph.getUint32(z+12)!==8+sz||ph.getUint32(z+16)||ph.getUint32(z+20)||!str(z+25,q.name))return false;
  p=z+24+sz;
 }
 return p===file.layers.layout?.headerEnd;
}
function cs6Repack(layer,pixels){
 const {file,ground,motif}=layer,{w,h,tags}=file,n=w*h,src=file.bytes;
 if(isNative(file))return pixels;
 if(!canNormalize(file))throw Error('Unsupported Photoshop layer encoding; choose PNG or Flat TIFF.');
 const enc=new TextEncoder(),profile=tags.get(34675);
 const layHeader=layerName=>{
  const name=enc.encode(layerName),size=(1+name.length+3)&~3,r=new Uint8Array(66+size),v=new DataView(r.buffer);
  v.setInt32(8,h,true);v.setInt32(12,w,true);v.setUint16(16,4,true);
  [-1,0,1,2].forEach((id,i)=>{v.setInt16(18+6*i,id,true);v.setUint32(20+6*i,n+2,true)});
  r.set(enc.encode('MIB8mron'),42);r[50]=255;r[52]=8;v.setUint32(54,8+size,true);r[66]=name.length;r.set(name,67);return r;
 };
 const headers=[layHeader(ground.name),layHeader(motif.name)],body=2+headers.reduce((s,p)=>s+p.length,0)+8*(n+2);
 const layerSize=48+((body+3)&~3),res=new Uint8Array(28),rv=new DataView(res.buffer);
 res.set(enc.encode('8BIM'));rv.setUint16(4,1005);rv.setUint32(8,16);rv.setUint32(12,300*65536);rv.setUint16(16,1);rv.setUint16(18,1);rv.setUint32(20,300*65536);rv.setUint16(24,1);rv.setUint16(26,1);
 const entries=[[256,4,1,w],[257,4,1,h],[258,3,3,0],[259,3,1,1],[262,3,1,2],[273,4,1,0],[277,3,1,3],[278,4,1,h],[279,4,1,3*n],[282,5,1,0],[283,5,1,0],[284,3,1,1],[296,3,1,2],[34377,7,res.length,0]];
 if(profile?.n>4)entries.push([34675,7,profile.n,0]);entries.push([37724,7,layerSize,0]);
 const extra=14+12*entries.length,bitsOff=extra,xOff=extra+6,yOff=xOff+8,resOff=yOff+8,iccOff=resOff+res.length,layOff=(iccOff+(profile?.n>4?profile.n:0)+3)&~3,pxOff=layOff+layerSize;
 const out=new Uint8Array(pxOff+3*n),v=new DataView(out.buffer);
 v.setUint16(0,0x4949);v.setUint16(2,42,true);v.setUint32(4,8,true);v.setUint16(8,entries.length,true);
 const offsets={258:bitsOff,273:pxOff,282:xOff,283:yOff,34377:resOff,34675:iccOff,37724:layOff};
 entries.forEach(([id,type,count,value],i)=>{const at=10+12*i;v.setUint16(at,id,true);v.setUint16(at+2,type,true);v.setUint32(at+4,count,true);v.setUint32(at+8,offsets[id]??value,true)});
 [0,2,4].forEach(i=>v.setUint16(bitsOff+i,8,true));[xOff,yOff].forEach(i=>{v.setUint32(i,300,true);v.setUint32(i+4,1,true)});
 out.set(res,resOff);if(profile?.n>4)out.set(src.subarray(profile.start,profile.start+profile.n),iccOff);
 out.set(enc.encode('Adobe Photoshop Document Data Block\x00MIB8ryaL'),layOff);v.setUint32(layOff+44,body,true);v.setInt16(layOff+48,2,true);
 let at=layOff+50;for(const r of headers){out.set(r,at);at+=r.length}
 for(const l of [ground,motif])for(const c of [-1,0,1,2]){
  at+=2;if(c===-1&&l===ground)out.fill(255,at,at+n);else{const p=l.planes[c];out.set(pixels.subarray(p,p+n),at)}at+=n;
 }
 for(let y=0;y<h;y++){const row=file.offsets[Math.floor(y/file.rows)]+(y%file.rows)*w*3;out.set(pixels.subarray(row,row+w*3),pxOff+y*w*3)}
 return out;
}
const api={prepare,match,encode,cs6Repack};if(typeof module==='object')module.exports=api;else root.AllOverLayered=api;
})(globalThis);
