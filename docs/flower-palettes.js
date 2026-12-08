(function(root){
'use strict';
const A=typeof module==='object'?require('./ao-core.js'):root.AllOver;
const palettes=[
 {id:'gulabi',name:'Gulabi Ivory',note:'Ivory ground · dusty rose bunch · sage',inks:['#F5EFDE','#D3849A','#748061','#DBAC67']},
 {id:'powder',name:'Powder Blue Lilac',note:'Powder blue ground · lilac bunch · eucalyptus',inks:['#DFEAF2','#9B69AA','#597E75','#D99B9D']},
 {id:'midnight',name:'Midnight Coral',note:'Ink ground · coral bunch · muted olive',inks:['#182843','#E0867F','#7D895B','#EDC383']},
 {id:'wine',name:'Jamuni Mauve',note:'Plum ground · pink mauve bunch · soft sage',inks:['#3D293D','#CA91AC','#78866E','#DDB19A']},
 {id:'sage',name:'Pista Peach',note:'Pista ground · peach bunch · forest green',inks:['#DCE4C9','#D98078','#516D55','#E5AE56']},
 {id:'cocoa',name:'Cocoa Terracotta',note:'Cocoa ground · clay bunch · antique olive',inks:['#4B3831','#D58569','#8E9165','#E3BA7B']},
 {id:'petrol',name:'Petrol Kesar',note:'Petrol ground · saffron bunch · muted green',inks:['#214448','#DCA557','#778466','#DD8E83']},
 {id:'indigo',name:'Chalk Indigo',note:'Chalk ground · indigo bunch · blue-grey green',inks:['#F3EFE4','#526FA5','#668177','#C58B53']},
];
const keys=['ground','flower','leaf','accent'], chr=q=>Math.hypot(q[1],q[2]), hex=k=>'#'+k.toString(16).padStart(6,'0').toUpperCase();
const key=(d,i)=>d[i]*65536+d[i+1]*256+d[i+2];
const memo=()=>{const m=new Map();return k=>{let x=m.get(k);if(x)return x;x=A.lab(A.linear[k>>16],A.linear[k>>8&255],A.linear[k&255]);if(m.size<150000)m.set(k,x);return x}};
const rgb=(L,a,b)=>{
 const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;
 return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s]
};
const encode=x=>Math.round(255*(x<=.0031308?12.92*x:1.055*Math.max(0,x)**(1/2.4)-.055));
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x)), valid=a=>a.every(x=>x>=0&&x<=1);
const distinct=(a,b)=>Math.hypot(a[1]-b[1],a[2]-b[2],(a[0]-b[0])*.4);
function fitRGB(L,a,b){
 let out=rgb(L,a,b);if(!valid(out)){let lo=0,hi=1;for(let i=0;i<10;i++){const mid=(lo+hi)/2;if(valid(rgb(L,a*mid,b*mid)))lo=mid;else hi=mid}out=rgb(L,a*lo,b*lo)}
 return out.map(x=>encode(clamp(x,0,1)));
}
function detect(d,w,h,overrides={}){
 const sample=new Map(),border=new Map(),flat=new Map(),color=memo();let edge=0,opaqueEdge=0;
 const stride=Math.max(1,Math.floor(Math.sqrt(w*h/35000)));
 function put(m,k){const bin=(k>>19)*1024+((k>>11)&31)*32+((k>>3)&31);let q=m.get(bin);if(!q)m.set(bin,q=[0,0,0,0]);q[0]++;q[1]+=k>>16;q[2]+=(k>>8)&255;q[3]+=k&255;}
 const rgbD=(i,j)=>Math.abs(d[i]-d[j])+Math.abs(d[i+1]-d[j+1])+Math.abs(d[i+2]-d[j+2]);
 for(let y=0;y<h;y+=stride)for(let x=0;x<w;x+=stride){let i=4*(y*w+x);if(d[i+3]<165)continue;
  put(sample,key(d,i));
  if(x>=3&&x<w-3&&y>=3&&y<h-3&&[i-12,i+12,i-12*w,i+12*w].every(j=>d[j+3]>=200&&rgbD(i,j)<=11))put(flat,key(d,i));
 }
 const push=i=>{edge++;if(d[i+3]<220)return;opaqueEdge++;put(border,key(d,i));};
 for(let x=0;x<w;x+=stride){push(4*x);push(4*((h-1)*w+x));}
 for(let y=0;y<h;y+=stride){push(4*y*w);push(4*(y*w+w-1));}
 const list=m=>Array.from(m.values(),([n,r,g,b])=>{const k=Math.round(r/n)*65536+Math.round(g/n)*256+Math.round(b/n),q=color(k);return {n,k,q,hue:(Math.atan2(q[2],q[1])*180/Math.PI+360)%360}}).sort((a,b)=>b.n-a.n);
 const hist=list(sample),ring=list(border);
 const dominant=(list,width=.054)=>list.slice(0,65).map(x=>({...x,mass:list.reduce((n,y)=>n+(distinct(x.q,y.q)<width?y.n:0),0)})).sort((x,y)=>y.mass-x.mass||y.n-x.n);
 const floor=hist.reduce((a,b)=>a+b.n,0);
 // A flat or gently textured ground has repeatable ink samples away from the edge too.
 const flats=list(flat);
 const poolEdge=dominant(ring).filter(q=>q.mass>=opaqueEdge*.04);
 const ranked=[...poolEdge,...flats.slice(0,12).filter(x=>x.n>=floor*.010)].map(x=>({...x,
  score:((x.mass??0)/Math.max(1,opaqueEdge))*.48+(hist.reduce((n,y)=>n+(distinct(x.q,y.q)<.032?y.n:0),0)/Math.max(1,floor))*.8
  +(flats.reduce((n,y)=>n+(distinct(x.q,y.q)<.026?y.n:0),0)/Math.max(1,floor))*5.0
 })).sort((x,y)=>y.score-x.score);
 const cand=ranked[0];
 const autoGround=opaqueEdge>=edge*.67&&cand?.score>=.18?cand:null;
 const custom=(k,auto)=>{if(!overrides[k])return auto??null;const v=parseInt(overrides[k].slice(1),16);return Number.isFinite(v)?{k:v,q:color(v),manual:true}:auto??null;};
 const ground=custom('ground',autoGround);
 const minCount=Math.max(4,hist.reduce((s,x)=>s+x.n,0)*.0012);
 const pool=hist.filter(x=>x.n>=minCount&&x.q[0]>.26&&x.q[0]<.94&&chr(x.q)>.030&&(!ground||distinct(x.q,ground.q)>.062));
 const green=x=>x.hue>=108&&x.hue<=177;
 const leaf=custom('leaf',pool.find(green));
 const flower=custom('flower',dominant(pool.filter(x=>!green(x)&&(!leaf||distinct(x.q,leaf.q)>.060)),.062)[0]);
 const accent=custom('accent',pool.find(x=>!green(x)&&flower&&(!leaf||distinct(x.q,leaf.q)>.070)&&Math.hypot(x.q[1]-flower.q[1],x.q[2]-flower.q[2])>.096));
 return {ground,flower,leaf,accent};
}
// Recolour mixed edge pixels using the same coverage as the source.
 // Only infer coverage where a nearby connected, nearly flat ground and a
 // contrasting motif bracket the pixel. Do not blur or grow the motif.
function cleanGroundEdge(d,out,w,h,connected,ink){
 const n=w*h, ground=new Uint8Array(n), edits=[];
 const [rr,gg,bb]=[ink>>16,ink>>8&255,ink&255];
 const dirs=[[1,0],[0,1],[1,1],[1,-1]],signs=[-1,1],steps=[2,3];
 for(let i=0,j=0;i<n;i++,j+=4){
  if(connected[i]===1&&d[j+3]===255&&Math.abs(d[j]-rr)+Math.abs(d[j+1]-gg)+Math.abs(d[j+2]-bb)<23)ground[i]=1;
 }
 for(let y=3;y<h-3;y++)for(let x=3;x<w-3;x++){
  const i=y*w+x,j=i*4;
  if(ground[i]||d[j+3]!==255)continue;
  if(!(ground[i-1]||ground[i+1]||ground[i-w]||ground[i+w]))continue;
  let best=null;
  for(const [dx,dy] of dirs)for(const sign of signs){
   const u=dx*sign,v=dy*sign;
   const at=(step)=>i+(v*w+u)*step;
   const g=at(-1),guard=at(-2);
   if(!ground[g]||!ground[guard])continue;
   const a=g*4;
   for(const step of steps){
    const f=at(step),b=f*4;
    if(connected[f]===1||d[b+3]!==255)continue;
    const r=d[b]-d[a],s=d[b+1]-d[a+1],t=d[b+2]-d[a+2],norm=r*r+s*s+t*t;
    if(norm<2200)continue;
    const R=d[j]-d[a],S=d[j+1]-d[a+1],T=d[j+2]-d[a+2];
    const mix=(r*R+s*S+t*T)/norm;
    if(mix<.11||mix>.68)continue;
    const er=R-mix*r,es=S-mix*s,et=T-mix*t,err=er*er+es*es+et*et;
    if(err>90)continue;
    const rank=err+step*3;
    if(!best||rank<best.rank)best={a,b,mix,rank,er,es,et};
   }
  }
  if(!best)continue;
  const {a,b,mix,er,es,et}=best;
  const blend=(k,res)=>out[a+k]*(1-mix)+out[b+k]*mix+res*.5;
  const R=blend(0,er),G=blend(1,es),B=blend(2,et);
  // Correct protruding light fringes only; never brighten an already dark edge.
  const excess=(out[j]-R)*.213+(out[j+1]-G)*.715+(out[j+2]-B)*.072;
  if(excess<4)continue;
  const strength=clamp((excess-4)/16,0,1)*.83;
  edits.push(j,out[j]+(R-out[j])*strength,out[j+1]+(G-out[j+1])*strength,out[j+2]+(B-out[j+2])*strength);
 }
 for(let k=0;k<edits.length;k+=4){const i=edits[k];out[i]=edits[k+1];out[i+1]=edits[k+2];out[i+2]=edits[k+3]}
}
function recolour(d,w,h,opts={}){
 const {inks,finish='shaded',amount=1,keepGround=false,overrides={}}=opts;
 const info=opts.info??detect(d,w,h,overrides),out=new Uint8ClampedArray(d);
 if(!inks||amount===0)return {data:out,info};
 const color=memo();
 const roles=keys.flatMap((name,i)=>info[name]?[{name,i,k:info[name].k,source:info[name].q,target:color(parseInt(inks[i].slice(1),16))}]:[]);
 const ground=roles.find(x=>x.i===0),near=new Map(),changed=new Map();
 const groundMask=opts.protectPale!==false && finish==='shaded' && ground && roles.some(x=>x.name==='flower') && !keepGround && ground.source[0]>.78 && ground.source[0]-ground.target[0]>.24;
 const motifColor=(q,cFirst,mix)=>{
  const ds=[0,0,0];let sum=0;
  for(const f of roles){
   if(f===ground)continue;
   const dist=distinct(q,f.source),weight=Math.exp(-(dist*dist-cFirst*cFirst)/(2*.053*.053));
   const gain=f.name==='accent'?.62:1;sum+=weight;
   for(let j=0;j<3;j++)ds[j]+=(f.target[j]-f.source[j])*weight*gain;
  }
  return [clamp(q[0]+clamp(ds[0]/sum,-.14,.14)*mix*.47,.045,.985),q[1]+ds[1]/sum*mix*.84,q[2]+ds[2]/sum*mix*.84];
 };
 const classify=(k)=>{
  if(near.has(k))return near.get(k);
  const q=color(k);let first=1e5,second=1e5,r=null;
  for(const v of roles){const diff=distinct(q,v.source);if(diff<first){second=first;first=diff;r=v;}else if(diff<second)second=diff;}
  const v={q,r,first,second};if(near.size<200000)near.set(k,v);return v;
 };
 // Ground is restricted to pixels connected to tile edges (four neighbours).
 // The same ink inside a separate motif is not assumed to be ground.
 let connected;
 if(ground){
  const n=w*h,queue=new Int32Array(n);connected=new Uint8Array(n);
  let head=0,tail=0;
  function visit(i){if(connected[i]||d[i*4+3]<80)return;const c=classify(key(d,i*4));if(c.r!==ground||c.first>.14)return;connected[i]=1;queue[tail++]=i;}
  for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x)}
  for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1)}
  function walk(){while(head<tail){let i=queue[head++],x=i%w;if(x>0)visit(i-1);if(x<w-1)visit(i+1);if(i>=w)visit(i-w);if(i<n-w)visit(i+w);}}
  walk();
  const minIsland=Math.max(32,Math.round(n*.0015));
  // Fenced ground in repeat islands is eligible only if substantial; a small same-ink bud is not.
  for(let i=0;i<n;i++){
   if(connected[i]||d[i*4+3]<155)continue;
   const p=classify(key(d,i*4));if(p.r!==ground||p.first>.035)continue;
   head=tail=0;visit(i);walk();
   if(tail<minIsland)for(let j=0;j<tail;j++)connected[queue[j]]=2;
  }
 }
 for(let i=0;i<d.length;i+=4){
  if(!d[i+3])continue;
  const k=key(d,i),c=classify(k),r=c.r,q=c.q;
  if(!r||c.first>.23||(r===ground&&(keepGround||connected[i/4]!==1)))continue;
  // Protect neutral dark centres and fine outlines, except a selected dark ground.
  if(r!==ground&&q[0]<.29&&q[0]<r.source[0]-.11)continue;
  let v=changed.get(k);
  if(!v){
   const s=r.source,t=r.target,low=clamp((.23-c.first)/.10,0,1);
   let mix=amount*low;
   if(r===ground&&finish==='shaded'){
    const u=clamp((.105-c.first)/.077,0,1);
    mix*=u*u*(3-2*u);
   }
   if(finish==='shaded'&&r!==ground){
    v=fitRGB(...motifColor(q,c.first,mix));
   }else{
    const l=clamp(t[0]+(q[0]-s[0]),.062,.981),trim=r.i===0?.55:.68;
    let shade=[q[0]+(l-q[0])*mix,q[1]+(t[1]+(q[1]-s[1])*trim-q[1])*mix,q[2]+(t[2]+(q[2]-s[2])*trim-q[2])*mix];
    if(r===ground&&groundMask){
     // A cream field and a pale petal can share a hue but not the same
     // tone. Keep a smooth transition instead of dropping the petal to dark.
     const diff=Math.hypot((q[0]-s[0])*.84,q[1]-s[1],q[2]-s[2]),u=clamp((diff-.024)/.022,0,1),protect=u*u*(3-2*u);
     if(protect){
      const closest=Math.min(...roles.filter(x=>x!==ground).map(x=>distinct(x.source,q)));
      const pale=q[0]>s[0]+.022&&chr(q)<chr(s)*.78;
      const motif=pale?q:motifColor(q,closest,amount);
      shade=shade.map((v,i)=>v+(motif[i]-v)*protect);
     }
    }
    v=fitRGB(...shade);
   }
   if(changed.size<200000)changed.set(k,v);
  }
  out[i]=v[0];out[i+1]=v[1];out[i+2]=v[2];
 }
 if(finish==='shaded'&&ground&&roles.length>1&&!keepGround&&ground.target[0]<ground.source[0]-.14&&w>=8&&h>=8)
  cleanGroundEdge(d,out,w,h,connected,ground.k);
 return {data:out,info};
}
const api={keys,palettes,detect,recolour,hex};if(typeof module==='object')module.exports=api;else root.FloralPalette=api;
})(globalThis);
