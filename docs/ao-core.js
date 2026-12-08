(function(root){
 'use strict';
 const modes={original:0,indigo:87,berry:153,moss:-63,plum:-141,teal:52,rust:-100};
 const matrix=(a,b,c,x,y,z)=>a*x+b*y+c*z;
 const linear=Array.from({length:256},(_,i)=>{let x=i/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});
 const encode=x=>Math.round(255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055));
 function lab(r,g,b){
  const l=Math.cbrt(matrix(.4122214708,.5363325363,.0514459929,r,g,b));
  const m=Math.cbrt(matrix(.2119034982,.6806995451,.1073969566,r,g,b));
  const s=Math.cbrt(matrix(.0883024619,.2817188376,.6299787005,r,g,b));
  return [matrix(.2104542553,.793617785,-.0040720468,l,m,s),matrix(1.9779984951,-2.428592205,.4505937099,l,m,s),matrix(.0259040371,.7827717662,-.808675766,l,m,s)]
 }
 function rgb(L,a,b){
  const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;
  return [matrix(4.0767416621,-3.3077115913,.2309699292,l,m,s),matrix(-1.2684380046,2.6097574011,-.3413193965,l,m,s),matrix(-.0041960863,-.7034186147,1.707614701,l,m,s)]
 }
 const inside=v=>v.every(x=>x>=0&&x<=1);
 const parse=s=>parseInt(String(s).replace('#',''),16);
 const blend=(a,b,c)=>a*(1-c)+b*c;
 function transform(data,opts={}){
  const delta=+opts.angle||0,amount=Math.min(1,Math.max(0,opts.amount??1));
  if((!delta&&!opts.source)||!amount)return new Uint8ClampedArray(data);
  const t=delta*Math.PI/180,c=Math.cos(t),s=Math.sin(t),result=new Uint8ClampedArray(data.length),cache=new Map();
  const source=opts.source&&parse(opts.source),target=opts.target&&parse(opts.target);
  const color=k=>lab(linear[k>>>16],linear[(k>>>8)&255],linear[k&255]);
  const A=Number.isFinite(source)&&opts.source?color(source):null,B=A&&opts.target&&Number.isFinite(target)?color(target):null;
  const soft=(n)=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n)};
  for(let i=0;i<data.length;i+=4){
   const k=(data[i]<<16)|(data[i+1]<<8)|data[i+2];let v=cache.get(k);
   if(v===undefined && data[i+3]){
    let [L,a,b]=color(k),ra=a*c-b*s,rb=a*s+b*c;
    let strength=amount;
    if(B){
     const d=Math.hypot(a-A[1],b-A[2]),h=Math.max(.005,opts.range??.075);
     strength*=1-soft((d-h*.3)/(h*.7));
     if(opts.finish==='solid') strength=k===source?amount:0;
     ra=a+B[1]-A[1];rb=b+B[2]-A[2];
    }
    if(!strength||(!B&&Math.hypot(a,b)<.002))v=k;
    else if(opts.finish==='solid'&&B&&strength===1)v=target;
    else{
     a=blend(a,ra,strength); b=blend(b,rb,strength);
     let q=rgb(L,a,b);
     if(!inside(q)){let lo=0,hi=1;for(let j=0;j<10;j++){const mid=(hi+lo)/2;if(inside(rgb(L,a*mid,b*mid)))lo=mid;else hi=mid}q=rgb(L,a*lo,b*lo)}
     const v3=q.map(x=>encode(Math.max(0,Math.min(1,x))));v=(v3[0]<<16)|(v3[1]<<8)|v3[2];
    }
    if(cache.size<250000)cache.set(k,v);
   }
   if(!data[i+3])v=k;
   result[i]=v>>16;result[i+1]=(v>>8)&255;result[i+2]=v&255;result[i+3]=data[i+3];
  }
  return result;
 }
 function seam(data,w,h){
  function dist(i,j){const a=data[i+3],b=data[j+3];return ((Math.abs(data[i]-data[j])+Math.abs(data[i+1]-data[j+1])+Math.abs(data[i+2]-data[j+2]))/3)*Math.min(a,b)/255+Math.abs(a-b)}
  let x=0,y=0;
  for(let j=0;j<h;j++)x+=dist(4*j*w,4*(j*w+w-1));
  for(let i=0;i<w;i++)y+=dist(4*i,4*((h-1)*w+i));
  return [+(x/h).toFixed(1),+(y/w).toFixed(1)];
 }
 const api={transform,seam,lab,linear,modes};if(typeof module!=='undefined')module.exports=api;else root.AllOver=api;
})(globalThis);
