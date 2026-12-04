(function(root){function trace(data,w,h,levels=0){if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||data.length!==w*h*4||!Number.isInteger(levels)||levels<0||levels===1||levels>16)throw Error('Invalid image');const hist=new Map();for(let i=0;i<data.length;i+=4){if(data[i+3]<128)continue;const k=(data[i]<<16)|(data[i+1]<<8)|data[i+2];hist.set(k,(hist.get(k)||0)+1)}const rgb=k=>[k>>16,(k>>8)&255,k&255],dist=(a,b)=>{let x=rgb(a),y=rgb(b);return 2*(x[0]-y[0])**2+4*(x[1]-y[1])**2+3*(x[2]-y[2])**2};const sorted=[...hist].sort((a,b)=>b[1]-a[1]);const palette=[];if(sorted.length)palette.push(sorted[0][0]);const auto=levels===0;
if(auto){const bins=new Map();for(const [k,n] of sorted){let [r,g,b]=rgb(k),id=(r>>4)*256+(g>>4)*16+(b>>4),v=bins.get(id)||[0,0,0,0];v[0]+=n;v[1]+=r*n;v[2]+=g*n;v[3]+=b*n;bins.set(id,v)}const candidates=[...bins.values()].filter(v=>v[0]>=Math.max(8,w*h*.000025)).map(v=>[(Math.round(v[1]/v[0])<<16)|(Math.round(v[2]/v[0])<<8)|Math.round(v[3]/v[0]),v[0]]).sort((a,b)=>b[1]-a[1]);for(const [k,n] of candidates){if(palette.length>=16)break;if(palette.some(p=>dist(k,p)<2400))continue;let mixed=false;const V=rgb(k);for(let a=0;a<palette.length;a++)for(let b=a+1;b<palette.length;b++){const A=rgb(palette[a]),B=rgb(palette[b]),D=B.map((v,j)=>v-A[j]),den=D.reduce((z,v)=>z+v*v,0);if(!den)continue;const t=D.reduce((z,v,j)=>z+v*(V[j]-A[j]),0)/den;if(t>.08&&t<.92&&D.reduce((z,v,j)=>z+(V[j]-A[j]-t*v)**2,0)<120&&n<w*h*.001)mixed=true}if(!mixed)palette.push(k)}}else{while(palette.length<levels&&palette.length<sorted.length){let best=-1,key;for(const [k,n] of sorted){const d=Math.min(...palette.map(p=>dist(k,p)));const score=d*Math.pow(n,.30);if(score>best){best=score;key=k}}if(best<=0)break;palette.push(key)}}
// Reject boundary-only palette shades, retaining colors with coherent interior evidence.
if(auto&&palette.length>2){const core=new Uint32Array(palette.length),total=new Uint32Array(palette.length),cache=new Map(),nearest=new Int16Array(w*h);nearest.fill(-1);for(let i=0;i<nearest.length;i++){let p=i*4;if(data[p+3]<128)continue;let key=(data[p]<<16)|(data[p+1]<<8)|data[p+2],k=cache.get(key);if(k===undefined){let d=Infinity;k=0;for(let j=0;j<palette.length;j++){let e=dist(key,palette[j]);if(e<d){d=e;k=j}}cache.set(key,k)}nearest[i]=k;total[k]++}for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){let i=y*w+x,k=nearest[i];if(k<0)continue;if(nearest[i-1]===k&&nearest[i+1]===k&&nearest[i-w]===k&&nearest[i+w]===k)core[k]++}for(let k=palette.length-1;k>=1;k--){if(core[k]>=Math.max(3,total[k]*.055))continue;let V=rgb(palette[k]),mixed=false;for(let a=0;a<palette.length;a++)for(let b=a+1;b<palette.length;b++){if(a===k||b===k||!core[a]||!core[b])continue;let A=rgb(palette[a]),B=rgb(palette[b]),D=B.map((v,j)=>v-A[j]),den=dot3(D,D);if(!den)continue;let R=V.map((v,j)=>v-A[j]),t=dot3(R,D)/den;if(t>.06&&t<.94&&R.reduce((z,v,j)=>z+(v-t*D[j])**2,0)<500)mixed=true}if(mixed)palette.splice(k,1),core.copyWithin(k,k+1),total.copyWithin(k,k+1)}}
// JPEG-only: ignore unsupported fringe swatches without merging continuous ink strokes.
if(auto&&arguments[5]?.jpeg&&palette.length>2){
  const size=w*h,len=palette.length,assigned=new Int16Array(size),near=new Uint8Array(size),cache=new Map();
  const total=new Uint32Array(len),core=new Uint32Array(len),deep=new Uint32Array(len),
    solid=new Uint32Array(len),ridge=new Uint32Array(len),largest=new Uint32Array(len);
  assigned.fill(-1);
  for(let i=0;i<size;i++){
    let p=i*4;if(data[p+3]<128)continue;
    const key=(data[p]<<16)|(data[p+1]<<8)|data[p+2];
    let v=cache.get(key);
    if(v===undefined){
      let best=0,score=Infinity;
      for(let j=0;j<len;j++){const d=dist(key,palette[j]);if(d<score){score=d;best=j}}
      v=best|(score<=600?32:0);cache.set(key,v);
    }
    const k=v&31;assigned[i]=k;near[i]=v>>5;total[k]++;
  }
  const dir=[[1,0,0,1],[0,1,1,0],[1,1,1,-1],[1,-1,1,1]];
  for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
    const i=y*w+x,k=assigned[i];if(k<0)continue;
    if(assigned[i-1]===k&&assigned[i+1]===k&&assigned[i-w]===k&&assigned[i+w]===k){
      core[k]++;solid[k]+=near[i];
      if(assigned[i-2]===k&&assigned[i+2]===k&&assigned[i-2*w]===k&&assigned[i+2*w]===k)deep[k]++;
    }
    for(const [dx,dy,sx,sy] of dir){
      const a=dy*w+dx,b=sy*w+sx;
      if(assigned[i-a]!==k||assigned[i+a]!==k)continue;
      const flank=assigned[i-2*b];
      if(flank<0||flank===k||assigned[i+2*b]!==flank)continue;
      if(near[i]||near[i-a]||near[i+a]){ridge[k]++;break}
    }
  }
  const seen=new Uint8Array(size),queue=new Int32Array(size);
  for(let i=0;i<size;i++){
    const k=assigned[i];if(k<0||seen[i])continue;
    let end=1;queue[0]=i;seen[i]=1;
    for(let j=0;j<end;j++){
      const q=queue[j],x=q%w;
      if(x>0&&assigned[q-1]===k&&!seen[q-1]){seen[q-1]=1;queue[end++]=q-1}
      if(x<w-1&&assigned[q+1]===k&&!seen[q+1]){seen[q+1]=1;queue[end++]=q+1}
      if(q>=w&&assigned[q-w]===k&&!seen[q-w]){seen[q-w]=1;queue[end++]=q-w}
      if(q<size-w&&assigned[q+w]===k&&!seen[q+w]){seen[q+w]=1;queue[end++]=q+w}
    }
    largest[k]=Math.max(largest[k],end);
  }
  for(let k=len-1;k>=1&&palette.length>2;k--){
    const n=total[k];
    const dense=solid[k]>=Math.min(30,Math.max(3,n*.10))||deep[k]>=Math.max(6,n*.035);
    const line=ridge[k]>=Math.max(5,n*.10)&&largest[k]>=Math.max(9,n*.19);
    const textured=n>=size*.012&&core[k]>=n*.11;
    if(!(dense||line||textured))palette.splice(k,1);
  }
}
const lookup=new Map();for(const [k] of sorted){let best=palette[0],d=Infinity;for(const p of palette){const z=dist(k,p);if(z<d){d=z;best=p}}lookup.set(k,'#'+best.toString(16).padStart(6,'0'))}const groups=new Map(),labels=new Int16Array(w*h);labels.fill(-1);const hex=palette.map(k=>'#'+k.toString(16).padStart(6,'0')), ids=new Map(hex.map((c,i)=>[c,i]));for(let i=0;i<labels.length;i++){let p=i*4;if(data[p+3]>=128)labels[i]=ids.get(lookup.get((data[p]<<16)|(data[p+1]<<8)|data[p+2]))}// Resolve blended boundary pixels against locally supported source colors.
// Preserve narrow connected regions: only correct isolated ambiguous pixels.
const original=labels.slice();const counts=new Int32Array(palette.length);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,k=original[i];if(k<0)continue;const p=i*4,key=(data[p]<<16)|(data[p+1]<<8)|data[p+2];if(key===palette[k])continue;counts.fill(0);let support=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;let xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=w||yy>=h)continue;let l=original[yy*w+xx];if(l>=0)counts[l]++;if(l===k)support++}if(support>0)continue;let best=k;for(let l=0;l<palette.length;l++)if(counts[l]>=6&&dist(key,palette[l])<=dist(key,palette[k])*1.25)best=l;labels[i]=best}
// Recover antialiased mixtures only when two locally supported colors explain the pixel.
const snapshot=labels.slice(), colors=palette.map(rgb), support2=new Int32Array(palette.length);
for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,k=snapshot[i];if(k<0)continue;const p=i*4;if(dist((data[p]<<16)|(data[p+1]<<8)|data[p+2],palette[k])<100)continue;let v=[data[p],data[p+1],data[p+2]];support2.fill(0);for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){let xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=w||yy>=h)continue;let j=yy*w+xx,l=snapshot[j];if(l>=0&&j!==i)support2[l]++}if(support2[k]>=10||dist((data[p]<<16)|(data[p+1]<<8)|data[p+2],palette[k])<100)continue;let best=-1,err=Infinity;for(let a=0;a<colors.length;a++)for(let b=a+1;b<colors.length;b++){if(a===k||b===k||support2[a]<3||support2[b]<3)continue;let A=colors[a],B=colors[b],D=B.map((z,j)=>z-A[j]),den=D.reduce((z,d)=>z+d*d,0);if(!den)continue;let t=D.reduce((z,d,j)=>z+d*(v[j]-A[j]),0)/den;if(t<.12||t>.88)continue;let e=D.reduce((z,d,j)=>z+(v[j]-A[j]-t*d)**2,0);if(e<err&&e<180){err=e;best=t>.5?b:a}}if(best>=0)labels[i]=best}
// Restore one-pixel interruptions only with opposite same-color neighbors and source evidence.
const bridge=labels.slice(), directions=[[1,0],[0,1],[1,1],[1,-1]];
for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){let i=y*w+x,k=bridge[i];if(k<0)continue;let p=i*4,key=(data[p]<<16)|(data[p+1]<<8)|data[p+2],best=k,score=Infinity;for(const [dx,dy] of directions){let a=bridge[i+dy*w+dx],b=bridge[i-dy*w-dx];if(a<0||a!==b||a===k)continue;let d=dist(key,palette[a]),base=dist(key,palette[k]);if(d<=base*1.8+100&&d<score){best=a;score=d}}labels[i]=best}
// Remove isolated color fragments only if surrounding source colors explain them.
const clean=labels.slice(), seen=new Uint8Array(w*h);
for(let i=0;i<clean.length;i++){if(seen[i]||clean[i]<0)continue;let k=clean[i],q=[i],border=new Map();seen[i]=1;for(let j=0;j<q.length;j++){let v=q[j],x=v%w,y=Math.floor(v/w);for(let u of [x>0?v-1:-1,x<w-1?v+1:-1,y>0?v-w:-1,y<h-1?v+w:-1]){if(u<0)continue;let l=clean[u];if(l===k){if(!seen[u]){seen[u]=1;q.push(u)}}else if(l>=0)border.set(l,(border.get(l)||0)+1)}}if(q.length>3||border.size!==1)continue;let l=border.keys().next().value;if(q.every(v=>{let p=v*4,key=(data[p]<<16)|(data[p+1]<<8)|data[p+2];return dist(key,palette[l])<=dist(key,palette[k])*1.6+80}))for(let v of q)labels[v]=l}
// Local two-color coverage recovery: retain thin source-supported strokes without global dilation.
const local=labels.slice(), pc=palette.map(rgb);
for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){let i=y*w+x,k=local[i];if(k<0)continue;let p=i*4;if(dist((data[p]<<16)|(data[p+1]<<8)|data[p+2],palette[k])<100)continue;let V=[data[p],data[p+1],data[p+2]],best=k,bestErr=Infinity;for(let a=0;a<pc.length;a++){if(a===k)continue;let count=0,opposite=false;for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]){let A=local[i+dy*w+dx],B=local[i-dy*w-dx];count+=(A===a)+(B===a);if(A===a&&B===a)opposite=true}if(!opposite||count<2)continue;let D=pc[a].map((v,j)=>v-pc[k][j]),den=dot3(D,D);if(!den)continue;let R=V.map((v,j)=>v-pc[k][j]),t=dot3(R,D)/den;if(t<.38||t>.85)continue;let e=R.reduce((sum,v,j)=>sum+(v-t*D[j])**2,0);if(e<100&&e<bestErr){best=a;bestErr=e}}labels[i]=best}
// Preserve faint, narrow ink strokes only where the source still shows a ridge.
const weakInk=new Int16Array(labels.length);weakInk.fill(-1);
const stable=labels.slice();
const fineSource=Math.max(w,h)>=1000;
const axes=[[1,0],[0,1],[1,1],[1,-1]];
const pairModels=pc.map((A,b)=>pc.map((B,k)=>{
  const D=B.map((v,j)=>v-A[j]),dd=dot3(D,D);
  return b!==k&&dd>700&&dd<26000?{A,D,dd}:null;
}));
function inkAt(i,model){
  const p=i*4;
  if(data[p+3]<128)return [-1,Infinity];
  const R=[data[p]-model.A[0],data[p+1]-model.A[1],data[p+2]-model.A[2]];
  const t=dot3(R,model.D)/model.dd;
  return [t,(R[0]-t*model.D[0])**2+(R[1]-t*model.D[1])**2+(R[2]-t*model.D[2])**2];
}
for(let y=3;y<h-3;y++)for(let x=3;x<w-3;x++){
  const i=y*w+x,b=stable[i],p=i*4;
  if(b<=0||data[p+3]<128||dist((data[p]<<16)|(data[p+1]<<8)|data[p+2],palette[b])<(fineSource?50:76))continue;
  // Search only near real traced ink; never expand into unrelated background or clear gaps.
  let best=-1,error=Infinity;
  for(let k=1;k<pc.length;k++){
    if(k===b)continue;
    const model=pairModels[b][k];if(!model)continue;
    const [t,e]=inkAt(i,model);if(t<(fineSource?.105:.13)||t>.78||e>(fineSource?120:95)||e>=error)continue;
    for(const [dx,dy] of axes){
      const side=dy*w+dx;
      if(stable[i-2*side]!==b||stable[i+2*side]!==b)continue;
      if(Math.max(inkAt(i-2*side,model)[0],inkAt(i+2*side,model)[0])>t-(fineSource?.055:.09))continue;
      if(Math.max(inkAt(i-side,model)[0],inkAt(i+side,model)[0])>t+(fineSource?.11:.06))continue;
      const along=dx*w-dy;
      const left=Math.max(inkAt(i-along,model)[0],inkAt(i-along-1,model)[0],inkAt(i-along+1,model)[0]);
      const right=Math.max(inkAt(i+along,model)[0],inkAt(i+along-1,model)[0],inkAt(i+along+1,model)[0]);
      if(Math.min(left,right)<(fineSource?.10:.12))continue;
      best=k;error=e;break;
    }
  }
  if(best>=0)weakInk[i]=best;
}
const depth=new Uint8Array(labels.length),queue=[];
for(let y=3;y<h-3;y++)for(let x=3;x<w-3;x++){
  const i=y*w+x,k=weakInk[i];if(k<0)continue;
  for(let dy=-1;dy<=1&&!depth[i];dy++)for(let dx=-1;dx<=1;dx++){
    if((dx||dy)&&stable[i+dy*w+dx]===k){depth[i]=1;queue.push(i);break;}
  }
}
for(let j=0;j<queue.length;j++){
  const i=queue[j],k=weakInk[i];labels[i]=k;
  if(depth[i]>=(fineSource?26:20))continue;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const q=i+dy*w+dx;
    if((dx||dy)&&!depth[q]&&weakInk[q]===k&&stable[q]===stable[i]){
      depth[q]=depth[i]+1;queue.push(q);
    }
  }
}
// Clean single-pixel kinks at shared colour boundaries. Leave transparent edges,
 // strong source colours and continuous one-pixel lines alone.
const finishing=labels.slice(), neighCount=new Uint8Array(palette.length);
for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x,b=finishing[i];if(b<=0||weakInk[i]>=0)continue;
  const p=i*4,key=(data[p]<<16)|(data[p+1]<<8)|data[p+2],originalError=dist(key,palette[b]);
  if(originalError<160)continue;
  const ring=[i-w-1,i-w,i-w+1,i+1,i+w+1,i+w,i+w-1,i-1];
  if(ring.some(q=>finishing[q]<=0))continue;
  neighCount.fill(0);
  for(const q of ring)neighCount[finishing[q]]++;
  if(neighCount[b]>3)continue;
  let keep=false;
  // Two runs of the original ink indicate a thin connection, not a kink.
  let runs=0;
  for(let j=0;j<8;j++)if(finishing[ring[j]]===b&&finishing[ring[(j+7)&7]]!==b)runs++;
  if(runs>1)continue;
  for(let j=0;j<4;j++)if(finishing[ring[j]]===b&&finishing[ring[j+4]]===b)keep=true;
  if(keep)continue;
  for(let q=1;q<palette.length;q++){
    if(q===b||neighCount[q]<5)continue;
    const nextError=dist(key,palette[q]);
    if(nextError>originalError*1.50+120){
      // Smooth a compressed two-ink fringe only when the original pixel is itself
      // a plausible mix, rather than erasing a sharply coloured mark.
      if(fineSource)continue;
      const model=pairModels[b][q];if(!model)continue;
      const [t,error]=inkAt(i,model);
      if(t<.28||t>.66||error>340)continue;
    }
    // Preserve a different ink's separation at multi-colour junctions.
    if(neighCount[q]+neighCount[b]!==8)continue;
    labels[i]=q;break;
  }
}
function dot3(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
// Shared subpixel vertices: use identical source-derived offsets on both sides of each interface.
const stride=w+1, vertexCache=new Map();
function vertex(x,y){if(x===0||y===0||x===w||y===h)return [x,y];let id=y*stride+x;if(vertexCache.has(id))return vertexCache.get(id);let ii=[(y-1)*w+x-1,(y-1)*w+x,y*w+x-1,y*w+x],ls=ii.map(i=>labels[i]),unique=[...new Set(ls)],out=[x,y];if(unique.length===2&&unique.every(k=>k>=0)){let A=rgb(palette[unique[0]]),B=rgb(palette[unique[1]]),D=B.map((v,j)=>v-A[j]),den=dot3(D,D);if(den){let t=ii.map(i=>Math.max(0,Math.min(1,dot3([data[i*4]-A[0],data[i*4+1]-A[1],data[i*4+2]-A[2]],D)/den))),gx=(t[1]+t[3]-t[0]-t[2])/2,gy=(t[2]+t[3]-t[0]-t[1])/2,g=gx*gx+gy*gy;if(g>.08){let d=(.5-t.reduce((a,b)=>a+b,0)/4)/g;out=[x+Math.max(-.35,Math.min(.35,d*gx)),y+Math.max(-.35,Math.min(.35,d*gy))]}}}vertexCache.set(id,out);return out}
for(let k=0;k<hex.length;k++){const edges=new Map();function add(x,y,d){let v=y*stride+x;edges.set(v,(edges.get(v)||0)|(1<<d))}for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=y*w+x;if(labels[i]!==k)continue;if(y===0||labels[i-w]!==k)add(x,y,0);if(x===w-1||labels[i+1]!==k)add(x+1,y,1);if(y===h-1||labels[i+w]!==k)add(x+1,y+1,2);if(x===0||labels[i-1]!==k)add(x,y+1,3)}const paths=[],delta=[1,stride,-1,-stride];while(edges.size){let start=edges.keys().next().value,v=start,d=0,pts=[];while(!(edges.get(v)&(1<<d)))d++;do{pts.push([v%stride,Math.floor(v/stride)]);let mask=edges.get(v)&~(1<<d);if(mask)edges.set(v,mask);else edges.delete(v);v+=delta[d];if(v===start)break;let m=edges.get(v)||0;let next=[(d+1)%4,d,(d+3)%4,(d+2)%4].find(j=>m&(1<<j));if(next===undefined)throw Error('Open contour');d=next}while(true);// Simplify pixel stairs before fitting smooth cubic segments.
const fmt=p=>p.map(x=>Math.round(x*1000)/1000).join(' ');
function simplify(arr,tol){if(arr.length<3)return arr;const a=arr[0],b=arr[arr.length-1],dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;let max=0,idx=0;for(let i=1;i<arr.length-1;i++){let p=arr[i],t=l?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l)):0;let d=Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);if(d>max){max=d;idx=i}}return max>tol?simplify(arr.slice(0,idx+1),tol).slice(0,-1).concat(simplify(arr.slice(idx),tol)):[a,b]}
// Smooth pixel-grid noise before curve fitting, preserving strong corners.
const N=pts.length, at=i=>pts[(i+N)%N];
let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;for(const [x,y] of pts){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)}
const bw=maxX-minX,bh=maxY-minY;let area=0;for(let i=0;i<N;i++){let a=at(i),b=at(i+1);area+=a[0]*b[1]-b[0]*a[1]}area=Math.abs(area)/2;
if(bw*bh&&area===bw*bh&&pts.every(([x,y])=>x===minX||x===maxX||y===minY||y===maxY)){paths.push('M'+minX+' '+minY+'H'+maxX+'V'+maxY+'H'+minX+'Z');continue;}

// Recognize genuinely circular contours, not rounded squares.
const cx=(minX+maxX)/2,cy=(minY+maxY)/2,rr=(bw+bh)/4;
if(rr>=4&&Math.abs(bw-bh)<=Math.max(1,rr*.06)&&Math.abs(area-Math.PI*rr*rr)<=Math.PI*rr*rr*.10&&pts.every(([x,y])=>Math.abs(Math.hypot(x-cx,y-cy)-rr)<=Math.max(1.1,rr*.045))){
paths.push('M'+fmt([cx+rr,cy])+'A'+rr+' '+rr+' 0 1 0 '+fmt([cx-rr,cy])+'A'+rr+' '+rr+' 0 1 0 '+fmt([cx+rr,cy])+'Z');continue;}
const radius=Math.min(area/Math.max(N,1)<1.2?1:6,Math.max(1,Math.floor(N/24)),Math.max(1,Math.floor(Math.min(bw,bh)/7)));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1], sub=(a,b)=>[a[0]-b[0],a[1]-b[1]], unit=v=>{let l=Math.hypot(...v)||1;return v.map(x=>x/l)};
const strength=pts.map((p,i)=>1-dot(unit(sub(p,at(i-radius))),unit(sub(at(i+radius),p))));
const anchors=strength.map((s,i)=>s>.85&&Array.from({length:2*radius+1},(_,j)=>strength[(i+j-radius+N)%N]).every(v=>v<=s));
let smooth=pts.map((p,i)=>{if(anchors[i]||N<16||area/Math.max(N,1)<.65)return vertex(...p);let x=0,y=0,z=0;for(let j=-radius;j<=radius;j++){let q=vertex(...at(i+j)),a=radius+1-Math.abs(j);x+=q[0]*a;y+=q[1]*a;z+=a}return [x/z,y/z]});
let split=Math.floor(N/2),tol=Math.min(N<30?.18:.48,Math.max(.12,area/Math.max(N,1)*.18));
let cuts=[0,...anchors.flatMap((v,i)=>v&&i>0?[i]:[]),split,N].sort((a,b)=>a-b).filter((v,i,a)=>!i||v!==a[i-1]);
let corners=[],closed=smooth.concat([smooth[0]]);for(let i=1;i<cuts.length;i++)corners.push(...simplify(closed.slice(cuts[i-1],cuts[i]+1),tol).slice(0,-1));
if(corners.length<3)corners=pts;
const n=corners.length,sharp=i=>{let a=unit(sub(corners[i],corners[(i+n-1)%n])),b=unit(sub(corners[(i+1)%n],corners[i]));return dot(a,b)<.65},tangent=i=>unit(sub(corners[(i+1)%n],corners[(i+n-1)%n]));
// Precision 2.0: fit cubic handles to contour samples, with conservative error fallback.
let path='M'+fmt(corners[0]);let cursor=0;
for(let i=0;i<n;i++){let j=(i+1)%n,p=corners[i],q=corners[j],v=sub(q,p),l=Math.hypot(...v),u=unit(v),t=sharp(i)?u:tangent(i),z=sharp(j)?u:tangent(j);
let start=smooth.indexOf(p),end=smooth.indexOf(q);let samples=[];
if(start>=0&&end>=0){let k=start; samples.push(smooth[k]);while(k!==end&&samples.length<=N){k=(k+1)%N;samples.push(smooth[k])}}
let a=l/3,b=l/3;
if(samples.length>2){let lengths=[0];for(let k=1;k<samples.length;k++)lengths.push(lengths[k-1]+Math.hypot(...sub(samples[k],samples[k-1])));let total=lengths[lengths.length-1],aa=0,ab=0,bb=0,ar=0,br=0;
if(total>0){for(let k=1;k<samples.length-1;k++){let f=lengths[k]/total,g=1-f,A=t.map(x=>x*3*g*g*f),B=z.map(x=>-x*3*g*f*f),base=p.map((x,d)=>x*(g*g*g+3*g*g*f)+q[d]*(f*f*f+3*g*f*f)),R=sub(samples[k],base);aa+=dot(A,A);ab+=dot(A,B);bb+=dot(B,B);ar+=dot(A,R);br+=dot(B,R)}let det=aa*bb-ab*ab;if(det>1e-9){let x=(ar*bb-br*ab)/det,y=(br*aa-ar*ab)/det;if(x>=0&&y>=0&&x<=l*.55&&y<=l*.55){a=x;b=y}}}}
let c1=p.map((x,d)=>x+t[d]*a),c2=q.map((x,d)=>x-z[d]*b);if(samples.length>2){let arc=[0];for(let k=1;k<samples.length;k++)arc.push(arc[k-1]+Math.hypot(...sub(samples[k],samples[k-1])));let max=0;for(let k=1;k<samples.length-1;k++){let f=arc[k]/arc[arc.length-1],g=1-f;let P=p.map((v,d)=>g*g*g*v+3*g*g*f*c1[d]+3*g*f*f*c2[d]+f*f*f*q[d]);max=Math.max(max,Math.hypot(...sub(P,samples[k])))}if(max>Math.min(1.0,Math.max(.45,l*.06))){c1=p.map((v,d)=>v+(q[d]-v)/3);c2=p.map((v,d)=>v+2*(q[d]-v)/3)}}path+='C'+fmt(c1)+' '+fmt(c2)+' '+fmt(q)}
paths.push(path+'Z')}if(paths.length)groups.set(hex[k],paths)}if(arguments[4])return {groups,labels,hex};return groups}function svg(groups,w,h,palette={}){return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'">'+Array.from(groups,([c,p])=>'<path fill-rule="evenodd" fill="'+(/^#[0-9a-f]{6}$/i.test(palette[c]||'')?palette[c]:c)+'" d="'+p.join(' ')+'"/>').join('')+'</svg>'}const api={trace,svg};if(typeof module!=='undefined')module.exports=api;else root.ATVector=api})(globalThis);