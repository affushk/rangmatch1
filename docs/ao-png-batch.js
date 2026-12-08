(function(root){
'use strict';
// PNG is already compressed. Store it without a second compression pass.
const table=Uint32Array.from({length:256},(_,b)=>{
 for(let j=0;j<8;j++)b=(b>>>1)^((b&1)?0xedb88320:0);return b;
});
async function checksum(blob){
 let crc=0xffffffff;
 for await(const bytes of blob.stream())for(let i=0;i<bytes.length;i++)crc=(crc>>>8)^table[(crc^bytes[i])&255];
 return (crc^0xffffffff)>>>0;
}
function zipWriter({limit=160*1024*1024}={}){
 const files=[],central=[],names=new Set(),encoder=new TextEncoder();
 let offset=0,dirLen=0;
 return {
 async append(name,blob){
  if(!name||/[\\/\0]/u.test(name)||names.has(name)||names.size>=65535)throw Error('Invalid ZIP file name.');
  const path=encoder.encode(name);
  if(path.length>65535||offset+blob.size+dirLen+98+path.length*2>limit)throw Error('ZIP is too large for a safe browser download. Use a smaller tile or download individual PNGs.');
  const crc=await checksum(blob);
  const local=new Uint8Array(30+path.length),entry=new Uint8Array(46+path.length);
  const l=new DataView(local.buffer),e=new DataView(entry.buffer);
  l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);
  e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);
  for(const [d,p] of [[l,6],[e,8]]){
   d.setUint16(p,0x0800,true); // UTF-8 path
   d.setUint16(p+6,33,true); // DOS calendar date: Jan 1, 1980
   d.setUint32(p+8,crc,true);d.setUint32(p+12,blob.size,true);d.setUint32(p+16,blob.size,true);d.setUint16(p+20,path.length,true);
  }
  e.setUint32(42,offset,true);local.set(path,30);entry.set(path,46);
  files.push(local,blob);central.push(entry);names.add(name);offset+=local.length+blob.size;dirLen+=entry.length;
 },
 finish(){
  if(!central.length)throw Error('ZIP is empty.');
  const end=new Uint8Array(22),d=new DataView(end.buffer);
  d.setUint32(0,0x06054b50,true);d.setUint16(8,central.length,true);d.setUint16(10,central.length,true);d.setUint32(12,dirLen,true);d.setUint32(16,offset,true);
  return new Blob([...files,...central,end],{type:'application/zip'});
 }
 };
}
const api={zipWriter};if(typeof module==='object')module.exports=api;else root.AllOverPngBatch=api;
})(globalThis);
