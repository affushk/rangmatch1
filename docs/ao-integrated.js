(function(){
'use strict';
const g=id=>document.getElementById(id),home=g('easyHome'),tiles=home?.querySelector('.modeTiles');
if(!tiles||!window.FloralPalette||!window.AllOverColourways)return;
const P=FloralPalette,C=AllOverColourways,L=window.AllOverLayered,root=document.documentElement,active=()=>root.classList.contains('aoActive');
const tab=document.createElement('button');tab.type='button';tab.textContent='All Over';tab.id='allOverEntry';tab.setAttribute('aria-pressed','false');tiles.append(tab);
for(const button of tiles.querySelectorAll('button')){
 const automatic=button.dataset.mode==='auto',label=document.createElement('span');
 label.className='studioModeLabel';
 label.textContent=automatic?'Automatic':button.textContent;
 const mark=document.createElement('span');mark.className='studioModeCheck';mark.textContent='✓';mark.setAttribute('aria-hidden','true');
 button.replaceChildren(mark,label);
 if(automatic){
  button.setAttribute('aria-label','Automatic · Full Print');
  const hint=document.createElement('small');hint.className='studioModeDetail';hint.textContent='Full Print';hint.setAttribute('aria-hidden','true');button.append(hint);
 }
}

const panel=document.createElement('section');panel.id='allOverSettings';panel.hidden=true;
panel.innerHTML='<div class="aoFields"><label>Category<select id="aoCategory" aria-label="All Over category"><option value="light">Light · 16</option><option value="dark">Dark · 16</option><option value="tonal">Tonal Boutique · 16</option><option value="earthy">Earthy Heritage · 16</option></select></label><label>Matching<select id="aoPalette" aria-label="All Over matching"></select></label><label>Finish<select id="aoFinish" aria-label="All Over finish"><option value="shaded">Keep shading</option><option value="solid">Solid</option></select></label><label>Preview<select id="aoRepeat" aria-label="All Over repeat"><option value="single">Single repeat tile</option><option value="straight">3×3 · Straight</option><option value="brick">3×3 · Half brick</option><option value="drop">3×3 · Half drop</option></select></label></div><details><summary>All Over settings</summary><label class="aoCheck"><input id="aoKeepGround" type="checkbox"> Keep original ground</label><label>Strength <input type="range" id="aoAmount" min="0" max="100" value="100"> <output id="aoStrength">100%</output></label></details><button id="aoJump" type="button">View all 16 matchings</button><small id="aoNote" class="aoTip"></small><details class="aoGuide"><summary>All Over quick guide</summary><p>Choose Light or Dark by the ground, Tonal Boutique for one colour family, or Earthy Heritage for muted block-print colours. Keep shading for watercolor and Solid for flat artwork.</p><p>Use 3×3 to inspect repeats. In More formats, choose 16 PNG · ZIP to save the current category at full tile size. The repeat preview is not part of the download.</p><p>Layered TIFF appears for supported 8-bit, two-layer files with a solid ground and transparent artwork. It saves one matching at a time.</p></details>';
g('homeGenerate').before(panel);
const palette=g('aoPalette'),notes=g('aoNote'),meta=document.createElement('span');
meta.id='aoPreviewMeta';g('pcPreviewBar')?.prepend(meta);
const category=g('aoCategory'),categoryLabels={light:'Light',dark:'Dark',tonal:'Tonal Boutique',earthy:'Earthy Heritage'}, selection={light:'gulabi',dark:'midnight'};
const board=document.createElement('section');board.id='aoBoard';board.setAttribute('aria-label','All Over matching previews');board.hidden=true;
board.innerHTML='<div class="aoBoardTop"><strong id="aoBoardTitle"></strong><button id="aoGridToggle" type="button" aria-expanded="true" aria-controls="aoGrid">Hide previews</button></div><div id="aoGrid"></div>';
g('hero').after(board);
const stepper=document.createElement('div');stepper.id='aoStepper';stepper.hidden=true;
stepper.innerHTML='<button id="aoPrev" type="button">Previous</button><span id="aoPosition" aria-live="polite"></span><button id="aoNext" type="button">Next</button>';
g('hero').append(stepper);
const grid=g('aoGrid');
g('aoJump').onclick=()=>{if(!board.hidden){if(!gridOpen)g('aoGridToggle').click();board.scrollIntoView({block:'start'});}};let gridOpen=true,gridKey='',sourceVersion=0,thumbJob=0,thumbSource=null,thumbs=new Map();
const currentList=()=>C[category.value]||C.light;
const settings=()=>({finish:g('aoFinish').value,keepGround:g('aoKeepGround').checked,amount:Number(g('aoAmount').value)/100});
function syncOptions(){
 palette.replaceChildren(...currentList().map((p,i)=>Object.assign(new Option('M'+(i+1)+' · '+p.name,p.id),{selected:p.id===selection[category.value]})));
 if(!palette.value)palette.selectedIndex=0;
}
syncOptions();
function syncSelection(){
 const n=currentList().findIndex(x=>x.id===palette.value);
 g('aoPosition').textContent='M'+(n+1)+' / 16';
 g('aoPrev').disabled=n<=0;g('aoNext').disabled=n<0||n>=15;
 for(const b of grid.children)b.setAttribute('aria-pressed',String(b.dataset.id===palette.value));
}
function selectMatching(id,focusPreview=false){
 if(!currentList().some(x=>x.id===id))return;
 palette.value=id;selection[category.value]=id;syncSelection();
 if(focusPreview){g('viewMatching').click();g('hero').scrollIntoView({block:'nearest'});}
 run();
}
function step(n){const list=currentList(),i=list.findIndex(x=>x.id===palette.value);if(list[i+n])selectMatching(list[i+n].id);}
g('aoPrev').onclick=()=>step(-1);g('aoNext').onclick=()=>step(1);
g('aoGridToggle').onclick=()=>{
 gridOpen=!gridOpen;grid.hidden=!gridOpen;g('aoGridToggle').setAttribute('aria-expanded',String(gridOpen));g('aoGridToggle').textContent=gridOpen?'Hide previews':'Show 16 previews';if(gridOpen)refreshGrid();
};
function refreshGrid(){
 if(!active()||!input||!info||!gridOpen)return;
 const opts=settings(),key0=JSON.stringify([sourceVersion,category.value,opts]),list=currentList();
 if(gridKey===key0){syncSelection();return;}
 gridKey=key0;
 const generation=++thumbJob;
 if(!thumbSource){
  const sc=Math.min(1,150/Math.max(input.im.width,input.im.height));
  const x=c(Math.max(1,Math.round(input.im.width*sc)),Math.max(1,Math.round(input.im.height*sc))),ctx=x.getContext('2d');
  if(input.layered){
   const art=c(input.im.width,input.im.height);
   art.getContext('2d').putImageData(new ImageData(input.layered.pixels,art.width,art.height),0,0);
   ctx.drawImage(art,0,0,x.width,x.height);
  }else ctx.drawImage(originalCanvas,0,0,x.width,x.height);
  thumbSource=ctx.getImageData(0,0,x.width,x.height);
 }
 const im=thumbSource,estimated=info;
 g('aoBoardTitle').textContent=categoryLabels[category.value]+' · 16 matchings';
 const mk=document.createDocumentFragment(),jobs=[];
 for(const [i,p] of list.entries()){
  const b=document.createElement('button');b.type='button';b.dataset.id=p.id;b.title=p.name;b.setAttribute('aria-label','M'+(i+1)+' · '+p.name);
  b.setAttribute('aria-pressed',String(p.id===palette.value));b.onclick=()=>selectMatching(p.id,true);
  const img=c(im.width,im.height),line=document.createElement('span'),stripe=document.createElement('span');
  line.className='aoTileLabel';const index=document.createElement('strong'),name=document.createElement('span');
  index.textContent='M'+(i+1);name.textContent=p.name;line.append(index,name);stripe.className='aoInks';
  for(const colour of p.inks){const bit=document.createElement('i');bit.style.backgroundColor=colour;stripe.append(bit);}
  img.setAttribute('aria-hidden','true');const bitmapKey=key0+p.id, cached=thumbs.get(bitmapKey),ctx=img.getContext('2d');
  if(cached)ctx.putImageData(cached,0,0);else jobs.push([ctx,p,bitmapKey]);
  b.append(img,stripe,line);mk.append(b);
 }
 grid.replaceChildren(mk);
 function chunk(){
  if(generation!==thumbJob||!active())return;
  for(let i=0;i<2&&jobs.length;i++){
   const [ctx,p,bitmapKey]=jobs.shift(),q=input.layered?L.match(input.layered,{...opts,inks:p.inks},estimated,im.data,im.width,im.height):P.recolour(im.data,im.width,im.height,{...opts,inks:p.inks,info:estimated});
   const frame=new ImageData(q.data,im.width,im.height);if(thumbs.size>=64)thumbs.delete(thumbs.keys().next().value);thumbs.set(bitmapKey,frame);ctx.putImageData(frame,0,0);
  }
  if(jobs.length)requestAnimationFrame(chunk);
 }
 if(jobs.length)requestAnimationFrame(chunk);
}

const generate=g('homeGenerate'),legacyGenerate=generate.onclick,legacyDraw=drawHero,legacyOpenExport=g('pcExport').onclick,legacyDownload=g('previewDownload').onclick;
const upload=g('upload'),legacyUpload=upload.onchange;
let input=null,originalCanvas=null,matchedCanvas=null,result=null,info=null,job=0,buttonLabel='',downloadLabel='',previousPanelHidden=false,repeatViews=null,layerResult=null,batch=null;
const cap=8000000;
const c=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
function setMeta(text){meta.textContent=text}
function getInput(){
 const t=tiffSource;
 if(t){
  if(t.w*t.h>cap)throw Error('All Over preview supports up to 8 MP. For larger layered TIFFs use Automatic or Manual, or upload a smaller repeat tile.');
  const out=c(t.w,t.h),ctx=out.getContext('2d'),im=ctx.createImageData(t.w,t.h),bits=t.depth/8,v=new DataView(t.bytes.buffer);
  for(let y=0,i=0;y<t.h;y++){
   let p=t.offsets[Math.floor(y/t.rows)]+(y%t.rows)*t.w*3*bits;
   for(let x=0;x<t.w;x++,i+=4) {
    for(let k=0;k<3;k++,p+=bits)im.data[i+k]=bits===1?t.bytes[p]:Math.round(v.getUint16(p,t.little)/257);
    im.data[i+3]=255;
   }
  }
  return {im,name:t.name||'All-Over',tiff:true,layered:L?.prepare(t,im.data)};
 }
 const photo=(upload.files.length&&originalPhoto)||source,w=photo.naturalWidth||photo.width,h=photo.naturalHeight||photo.height;
 if(!w||!h||w*h>cap)throw Error('All Over supports repeat tiles up to 8 MP. Upload a smaller JPG, PNG or TIFF.');
 const out=c(w,h),ctx=out.getContext('2d');ctx.drawImage(photo,0,0);
 return {im:ctx.getImageData(0,0,w,h),name:upload.files[0]?.name.replace(/\.[^.]+$/,'')||'Floral-sample',tiff:false};
}
function previewViews(){
 const mode=g('aoRepeat').value;
 if(mode==='single')return [originalCanvas,matchedCanvas];
 if(repeatViews?.mode===mode)return repeatViews.views;
 const views=[originalCanvas,matchedCanvas].map(base=>{
  const scale=Math.min(1,1400/(3*Math.max(base.width,base.height)));
  const w=Math.max(1,Math.round(base.width*scale)),h=Math.max(1,Math.round(base.height*scale)),s=c(w*3,h*3),ctx=s.getContext('2d');
  for(let y=-1;y<3;y++)for(let x=-1;x<3;x++)ctx.drawImage(base,Math.round((x+(mode==='brick'?((y+2)%2)*.5:0))*w),Math.round((y+(mode==='drop'?((x+2)%2)*.5:0))*h),w,h);
  return s;
 });
 repeatViews={mode,views};return views;
}
function drawAO(){
 if(!active()||!matchedCanvas||g('hero').hidden)return;
 const views=previewViews(),w=views[0].width,h=views[0].height,vw=Math.max(1,g('stage').clientWidth),vh=Math.max(1,studioPreviewHeight());
 const fit=Math.min(vw/w,vh/h,1),scale=zoomPoint?Math.max(fit,zoomLevel/100):fit;
 const cw=zoomPoint?Math.min(w,Math.max(1,Math.round(vw/scale))):w,ch=zoomPoint?Math.min(h,Math.max(1,Math.round(vh/scale))):h;
 const sx=zoomPoint?Math.max(0,Math.min(w-cw,Math.round(zoomPoint.x*w-cw/2))):0,sy=zoomPoint?Math.max(0,Math.min(h-ch,Math.round(zoomPoint.y*h-ch/2))):0;
 visibleCrop={x:sx/w,y:sy/h,w:cw/w,h:ch/h};
 const sampling=zoomPoint&&scale>=1?1:Math.min(1,Math.max(.01,scale*2));
 for(const [i,id] of ['heroOrig','heroMatch'].entries()){
  const canvas=g(id);canvas.width=Math.max(1,Math.round(cw*sampling));canvas.height=Math.max(1,Math.round(ch*sampling));
  canvas.style.imageRendering=g('nativeZoomPixels').checked?'pixelated':'auto';canvas.getContext('2d').drawImage(views[i],sx,sy,cw,ch,0,0,canvas.width,canvas.height);
 }
 g('pair').style.width=Math.max(1,Math.round(cw*scale))+'px';
 g('zoomLevel').value=zoomLevel;g('zoomReadout').textContent=zoomLevel?Math.round(zoomLevel)+'%':'Fit';
 g('zoomHero').textContent=zoomPoint?'Fit design':'100% zoom';updateSplit();
}
drawHero=function(...args){return active()?drawAO():legacyDraw.apply(this,args)};
function reset(){if(batch)batch.cancelled=true;++job;++thumbJob;++sourceVersion;thumbSource=null;thumbs.clear();gridKey='';grid.replaceChildren();input=null;originalCanvas=matchedCanvas=result=info=layerResult=null;repeatViews=null;g('previewDownload').disabled=true;g('pcExport').disabled=true;}
function run(){
 if(!active()||upload.dataset.uploadState==='opening'||upload.dataset.uploadState==='failed')return;
 const seq=++job;generate.disabled=true;g('previewDownload').disabled=true;g('pcExport').disabled=true;g('homeStatus').textContent='Preparing All Over matching…';
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(seq!==job||!active())return;
  try{
   if(!input){input=getInput();originalCanvas=c(input.im.width,input.im.height);originalCanvas.getContext('2d').putImageData(input.im,0,0);}
   const im=input.im,selected=currentList().find(x=>x.id===palette.value);
   const opts={...settings(),inks:selected?.inks};
   layerResult=input.layered?L.match(input.layered,opts):null;
   const q=layerResult||P.recolour(im.data,im.width,im.height,{...opts,info});
   info=input.layered?.info||q.info;result=new ImageData(q.data,im.width,im.height);matchedCanvas=c(im.width,im.height);matchedCanvas.getContext('2d').putImageData(result,0,0);repeatViews=null;
   const [x,y]=AllOver.seam(im.data,im.width,im.height);
   notes.textContent=(input.layered?'2 editable layers detected: matching treats the ground and motifs separately. ':input.tiff?'This TIFF uses the merged preview. Layered export is only available for supported 2-layer RGB files. ':'')+(x>14||y>14?'Check the joins: original tile edges do not match closely.':'Check the joins in 3×3. Download saves the single tile.');
   setMeta(im.width+' × '+im.height+' px · '+(selected?.name||'Original'));
   g('homeStatus').textContent='All Over ready · '+(selected?.name||'Original');
   g('previewDownload').disabled=false;g('pcExport').disabled=false;board.hidden=false;stepper.hidden=false;syncSelection();openHero();refreshGrid();
  }catch(err){
   result=matchedCanvas=null;board.hidden=true;stepper.hidden=true;g('homeStatus').textContent=err.message;notes.textContent='Use Automatic or Manual to continue with the original artwork.';setMeta('All Over not available for this upload');
   for(const id of ['heroOrig','heroMatch']){const a=g(id);a.getContext('2d').clearRect(0,0,a.width,a.height);}
  }finally{generate.disabled=false;}
 }));
}
function onRepeat(){repeatViews=null;setZoom(0);drawAO();}
const slug=s=>s.normalize('NFKD').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').slice(0,55)||'All-Over';
const pausePaint=()=>new Promise(r=>setTimeout(r,25));
function saveBlob(blob,name){
 const href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(href),60000);
}
async function batchPNG(){
 if(batch||!result||!active())return;
 const state=batch={cancelled:false},snapshot=input,cat=category.value,list=currentList().slice(),opts=settings(),estimated=info;
 const {im}=snapshot,{width:w,height:h}=im,zip=AllOverPngBatch.zipWriter();
 const canvas=c(w,h),ctx=canvas.getContext('2d'),progress=g('aoBatchProgress'),status=g('aoBatchStatus');
 progress.hidden=false;progress.max=list.length;progress.value=0;
 for(const b of dialog.querySelectorAll('button'))b.disabled=b.value!=='close';
 g('aoExportClose').textContent='Cancel batch';
 try{
  for(const [i,p] of list.entries()){
   status.textContent='Preparing '+(i+1)+' of '+list.length+' · '+p.name;
   await pausePaint();if(state.cancelled)return;
   renderBatch(ctx,snapshot,{...opts,inks:p.inks},estimated);
   const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));
   if(!blob)throw Error('Could not encode '+p.name+'.');
   if(state.cancelled)return;
   await zip.append('M'+String(i+1).padStart(2,'0')+'-'+slug(p.name)+'.png',await png300(blob));
   progress.value=i+1;
  }
  if(state.cancelled)return;
  saveBlob(zip.finish(),slug(snapshot.name)+'-All-Over-'+slug(categoryLabels[cat])+'-16-PNG.zip');
  status.textContent='ZIP downloaded · '+list.length+' PNG · '+w+' × '+h+' px each';
  g('homeStatus').textContent='Downloaded '+list.length+' All Over PNG matchings';
 }catch(e){status.textContent='Batch export failed: '+e.message;}
 finally{
  canvas.width=canvas.height=1;
  batch=null;progress.hidden=true;
  for(const b of dialog.querySelectorAll('button'))b.disabled=false;
  g('aoExportClose').textContent='Close';
  if(state.cancelled)status.textContent='Batch cancelled. No ZIP was saved.';
 }
}
function renderBatch(ctx,input,opts,info){
 const {im,layered}=input;
 const res=layered?L.match(layered,opts):P.recolour(im.data,im.width,im.height,{...opts,info});
 ctx.putImageData(new ImageData(res.data,im.width,im.height),0,0);
}
async function download(format){
 if(!active()||!result)return;
 try{
  const img=result,mode=palette.value,nm=(input.name||'Altaf')+'-all-over-'+mode;
  if(format==='layers'&&!layerResult)return;
  let blob=format==='layers'?new Blob([L.cs6Repack(input.layered,L.encode(input.layered,layerResult))],{type:'image/tiff'}):format==='tif'?new Blob(rasterTiffParts(img),{type:'image/tiff'}):await new Promise(resolve=>matchedCanvas.toBlob(resolve,format==='jpg'?'image/jpeg':'image/png',.98));
  if(!blob)throw Error('Could not encode this file.');
  if(format==='png')blob=await png300(blob);
  const href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download=nm+(format==='tif'?'-flat':'')+(format==='layers'?'-2-layers.tif':'.'+format);a.click();setTimeout(()=>URL.revokeObjectURL(href),30000);
  if(active())g('homeStatus').textContent='Downloaded '+(format==='layers'?'layered TIFF (2 layers)':format==='tif'?'flat TIFF':format.toUpperCase())+' · '+img.width+' × '+img.height+' px';
 }catch(e){if(active())g('homeStatus').textContent='Export failed: '+e.message;}
}
const dialog=document.createElement('dialog');dialog.id='aoExport';dialog.className='aoExport';dialog.innerHTML='<strong>All Over export</strong><p id="aoExportNote">Download one tile at its original pixel size.</p><div><button type="button" value="png">PNG</button> <button type="button" value="jpg">JPG</button> <button type="button" value="tif">Flat TIFF</button> <button type="button" value="layers" id="aoExportLayered" hidden>Layered TIFF · 2 layers</button> <button type="button" value="close" id="aoExportClose">Close</button></div><div class="aoBatch"><button type="button" value="batch-png" id="aoBatchPng">Download 16 PNG · ZIP</button><progress id="aoBatchProgress" aria-label="All Over batch progress" hidden></progress><p id="aoBatchStatus" role="status"></p></div>';document.body.append(dialog);
dialog.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(batch){if(b.value==='close')batch.cancelled=true;return;}
 if(b.value==='batch-png'){batchPNG();return;}
 dialog.close();if(b.value!=='close')download(b.value);
});
dialog.addEventListener('cancel',e=>{if(batch){e.preventDefault();batch.cancelled=true;}});
function showExport(){
 if(!result||g('pcExport').disabled||dialog.open)return;
 g('aoExportLayered').hidden=!layerResult;
 g('aoBatchPng').textContent='Download 16 PNG · ZIP ('+categoryLabels[category.value]+')';
 g('aoBatchStatus').textContent='';
 g('aoExportNote').textContent=layerResult?'Layered TIFF keeps both editable layers. PNG, JPG and Flat TIFF save the merged image.':'Download one tile at original size. Layered TIFF requires a supported image with a solid ground and one transparent artwork layer.';
 dialog.showModal();
}
g('pcExport').onclick=function(...args){return active()?showExport():legacyOpenExport?.apply(this,args)};
g('previewDownload').onclick=function(...args){return active()?download('png'):legacyDownload?.apply(this,args)};
generate.onclick=function(...args){return active()?run():legacyGenerate?.apply(this,args)};
upload.onchange=async function(...args){if(active()){reset();notes.textContent='Opening artwork…';}const worked=await legacyUpload.apply(this,args);if(active()&&upload.dataset.uploadState==='ready'){g('viewMatching').click();run();}return worked;};
const auto=tiles.querySelector('[data-mode=auto]'),manual=tiles.querySelector('[data-mode=manual]');
function leave(){
 if(!active())return;
 root.classList.remove('aoActive');tab.setAttribute('aria-pressed','false');panel.hidden=true;board.hidden=true;stepper.hidden=true;reset();generate.disabled=false;g('previewDownload').disabled=false;g('pcExport').disabled=false;
 generate.textContent=buttonLabel;g('previewDownload').textContent=downloadLabel;
 g('homeStatus').textContent=upload.files[0]?'Design uploaded · '+upload.files[0].name:'Ready · Floral sample';

 if(previousPanelHidden)g('hero').hidden=true;
 queueMicrotask(()=>{if(!active()&&!g('hero').hidden)legacyDraw();});

}
for(const t of [auto,manual])t.addEventListener('click',leave,true);
for(const cmd of ['[data-cmd="layers"]','[data-side-cmd="layers"]'])document.querySelectorAll(cmd).forEach(e=>e.addEventListener('pointerdown',leave,true));
document.addEventListener('click',e=>{
 if(!active()||!e.target.closest?.('[data-cmd="export"]'))return;
 e.preventDefault();e.stopImmediatePropagation();showExport();
},true);
tab.onclick=()=>{
 if(active())return;
 auto.click();previousPanelHidden=g('hero').hidden;buttonLabel=generate.textContent;downloadLabel=g('previewDownload').textContent;
 root.classList.add('aoActive');auto.setAttribute('aria-pressed','false');manual.setAttribute('aria-pressed','false');tab.setAttribute('aria-pressed','true');
 panel.hidden=false;g('viewMatching').click();generate.textContent='Generate All Over Matching';g('previewDownload').textContent='Download PNG';setZoom(0);run();
};
palette.onchange=()=>selectMatching(palette.value);
category.onchange=()=>{syncOptions();syncSelection();gridKey='';++thumbJob;run();};
g('aoFinish').onchange=g('aoKeepGround').onchange=run;
document.addEventListener('keydown',e=>{if(active()&&result&&e.altKey&&!e.ctrlKey&&!e.metaKey&&['ArrowLeft','ArrowRight'].includes(e.key)&&!e.target.closest('input,textarea,select,dialog,[contenteditable]')){e.preventDefault();e.stopImmediatePropagation();step(e.key==='ArrowLeft'?-1:1);}},true);
g('aoRepeat').onchange=onRepeat;g('aoAmount').onchange=run;g('aoAmount').oninput=()=>{g('aoStrength').value=g('aoAmount').value+'%'};
const wanted=new URLSearchParams(location.search).get('mode');if(wanted==='all-over')tab.click();else if(wanted==='manual')manual.click();
})();
