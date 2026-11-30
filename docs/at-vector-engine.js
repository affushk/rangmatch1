(function(root){function trace(data,w,h,levels=6){if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||data.length!==w*h*4||!Number.isInteger(levels)||levels<2||levels>16)throw Error('Invalid image');const hist=new Map();for(let i=0;i<data.length;i+=4){if(data[i+3]<128)continue;const k=(data[i]<<16)|(data[i+1]<<8)|data[i+2];hist.set(k,(hist.get(k)||0)+1)}const rgb=k=>[k>>16,(k>>8)&255,k&255],dist=(a,b)=>{let x=rgb(a),y=rgb(b);return 2*(x[0]-y[0])**2+4*(x[1]-y[1])**2+3*(x[2]-y[2])**2};const sorted=[...hist].sort((a,b)=>b[1]-a[1]);const palette=[];if(sorted.length)palette.push(sorted[0][0]);while(palette.length<levels&&palette.length<sorted.length){let best=-1,key;for(const [k,n] of sorted){const d=Math.min(...palette.map(p=>dist(k,p)));const score=d*Math.pow(n,.30);if(score>best){best=score;key=k}}if(best<=0)break;palette.push(key)}
const lookup=new Map();for(const [k] of sorted){let best=palette[0],d=Infinity;for(const p of palette){const z=dist(k,p);if(z<d){d=z;best=p}}lookup.set(k,'#'+best.toString(16).padStart(6,'0'))}const groups=new Map(),labels=new Int16Array(w*h);labels.fill(-1);const hex=palette.map(k=>'#'+k.toString(16).padStart(6,'0')), ids=new Map(hex.map((c,i)=>[c,i]));for(let i=0;i<labels.length;i++){let p=i*4;if(data[p+3]>=128)labels[i]=ids.get(lookup.get((data[p]<<16)|(data[p+1]<<8)|data[p+2]))}// Resolve blended boundary pixels against locally supported source colors.
// Preserve narrow connected regions: only correct isolated ambiguous pixels.
const original=labels.slice();const counts=new Int32Array(palette.length);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,k=original[i];if(k<0)continue;const p=i*4,key=(data[p]<<16)|(data[p+1]<<8)|data[p+2];if(key===palette[k])continue;counts.fill(0);let support=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;let xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=w||yy>=h)continue;let l=original[yy*w+xx];if(l>=0)counts[l]++;if(l===k)support++}if(support>0)continue;let best=k;for(let l=0;l<palette.length;l++)if(counts[l]>=6&&dist(key,palette[l])<=dist(key,palette[k])*1.25)best=l;labels[i]=best}
const stride=w+1;for(let k=0;k<hex.length;k++){const edges=new Map();function add(x,y,d){let v=y*stride+x;edges.set(v,(edges.get(v)||0)|(1<<d))}for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=y*w+x;if(labels[i]!==k)continue;if(y===0||labels[i-w]!==k)add(x,y,0);if(x===w-1||labels[i+1]!==k)add(x+1,y,1);if(y===h-1||labels[i+w]!==k)add(x+1,y+1,2);if(x===0||labels[i-1]!==k)add(x,y+1,3)}const paths=[],delta=[1,stride,-1,-stride];while(edges.size){let start=edges.keys().next().value,v=start,d=0,pts=[];while(!(edges.get(v)&(1<<d)))d++;do{pts.push([v%stride,Math.floor(v/stride)]);let mask=edges.get(v)&~(1<<d);if(mask)edges.set(v,mask);else edges.delete(v);v+=delta[d];if(v===start)break;let m=edges.get(v)||0;let next=[(d+1)%4,d,(d+3)%4,(d+2)%4].find(j=>m&(1<<j));if(next===undefined)throw Error('Open contour');d=next}while(true);// Simplify pixel stairs before fitting smooth cubic segments.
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
const radius=Math.min(6,Math.max(1,Math.floor(N/24)),Math.max(1,Math.floor(Math.min(bw,bh)/5)));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1], sub=(a,b)=>[a[0]-b[0],a[1]-b[1]], unit=v=>{let l=Math.hypot(...v)||1;return v.map(x=>x/l)};
const strength=pts.map((p,i)=>1-dot(unit(sub(p,at(i-radius))),unit(sub(at(i+radius),p))));
const anchors=strength.map((s,i)=>s>.65&&Array.from({length:2*radius+1},(_,j)=>strength[(i+j-radius+N)%N]).every(v=>v<=s));
let smooth=pts.map((p,i)=>{if(anchors[i]||N<16)return p;let x=0,y=0,z=0;for(let j=-radius;j<=radius;j++){let q=at(i+j),a=radius+1-Math.abs(j);x+=q[0]*a;y+=q[1]*a;z+=a}return [x/z,y/z]});
let split=Math.floor(N/2),tol=N<30?.15:.30;
let cuts=[0,...anchors.flatMap((v,i)=>v&&i>0?[i]:[]),split,N].sort((a,b)=>a-b).filter((v,i,a)=>!i||v!==a[i-1]);
let corners=[];for(let i=1;i<cuts.length;i++)corners.push(...simplify(smooth.concat([smooth[0]]).slice(cuts[i-1],cuts[i]+1),tol).slice(0,-1));
if(corners.length<3)corners=pts;
const n=corners.length,sharp=i=>{let a=unit(sub(corners[i],corners[(i+n-1)%n])),b=unit(sub(corners[(i+1)%n],corners[i]));return dot(a,b)<.65},tangent=i=>unit(sub(corners[(i+1)%n],corners[(i+n-1)%n]));
// Precision 2.0: fit cubic handles to contour samples, with conservative error fallback.
let path='M'+fmt(corners[0]);let cursor=0;
for(let i=0;i<n;i++){let j=(i+1)%n,p=corners[i],q=corners[j],v=sub(q,p),l=Math.hypot(...v),u=unit(v),t=sharp(i)?u:tangent(i),z=sharp(j)?u:tangent(j);
let start=smooth.indexOf(p),end=smooth.indexOf(q);let samples=[];
if(start>=0&&end>=0){let k=start; samples.push(smooth[k]);while(k!==end&&samples.length<=N){k=(k+1)%N;samples.push(smooth[k])}}
let a=l/3,b=l/3;
if(samples.length>2){let lengths=[0];for(let k=1;k<samples.length;k++)lengths.push(lengths[k-1]+Math.hypot(...sub(samples[k],samples[k-1])));let total=lengths[lengths.length-1],aa=0,ab=0,bb=0,ar=0,br=0;
if(total>0){for(let k=1;k<samples.length-1;k++){let f=lengths[k]/total,g=1-f,A=t.map(x=>x*3*g*g*f),B=z.map(x=>-x*3*g*f*f),base=p.map((x,d)=>x*(g*g*g+3*g*g*f)+q[d]*(f*f*f+3*g*f*f)),R=sub(samples[k],base);aa+=dot(A,A);ab+=dot(A,B);bb+=dot(B,B);ar+=dot(A,R);br+=dot(B,R)}let det=aa*bb-ab*ab;if(det>1e-9){let x=(ar*bb-br*ab)/det,y=(br*aa-ar*ab)/det;if(x>=0&&y>=0&&x<=l*.8&&y<=l*.8){a=x;b=y}}}}
let c1=p.map((x,d)=>x+t[d]*a),c2=q.map((x,d)=>x-z[d]*b);path+='C'+fmt(c1)+' '+fmt(c2)+' '+fmt(q)}
paths.push(path+'Z')}if(paths.length)groups.set(hex[k],paths)}return groups}function svg(groups,w,h,palette={}){return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'">'+Array.from(groups,([c,p])=>'<path fill-rule="evenodd" fill="'+(/^#[0-9a-f]{6}$/i.test(palette[c]||'')?palette[c]:c)+'" d="'+p.join(' ')+'"/>').join('')+'</svg>'}const api={trace,svg};if(typeof module!=='undefined')module.exports=api;else root.ATVector=api})(globalThis);