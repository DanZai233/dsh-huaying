// Each instance owns its textures, seeded random stream and offscreen canvas.
// The host controls playback. No DOM outside the supplied canvas is changed.
function createGarden(scene) {
const W = 914, H = W * 9/16;

const ctx = scene.getContext('2d',{alpha:false});
const {PI,abs,max,min,sin,cos,pow,sqrt,floor,round,exp} = Math, TAU=2*PI;
const clamp = (n,l=0,h=1) => min(h,max(l,n));
const ease = n => (n=clamp(n),n*n*(3-2*n));
const fract = n => n-floor(n);
function rng(a){
  return function(){
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a>>>15,1|a);
    t ^= t + Math.imul(t ^ t>>>7,61|t);
    return ((t ^ t>>>14)>>>0)/4294967296;
  }
}
let random=rng(17);
const range=(a,b)=>a+(b-a)*random(), pick=ar=>ar[floor(random()*ar.length)];
const gauss=()=> (random()+random()+random()+random()-2)*1.73205;
const surface=(w,h=w)=>{
  const el=document.createElement('canvas'); el.width=w;el.height=h;return el;
};
const dot=(c,x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
const rgb=(color,a)=>'rgba('+color.join(',')+','+a+')';
const gradient=(c,x,y,r,stops)=>{
  const g=c.createRadialGradient(x,y,0,x,y,r);
  stops.forEach(([s,col])=>g.addColorStop(s,col));
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
};
// 蓝黑、群青、月白。每个色阶有不同的冷暖和亮度。
const palette=[
  [10,14,37],[18,25,54],[25,34,66],[31,44,83],[37,54,103],
  [50,65,106],[56,79,135],[70,87,151],[79,91,133],[72,94,150],
  [88,111,169],[106,125,179],[116,130,169],[117,143,192],[151,162,198],
  [181,197,224],[208,219,241],[223,228,249],[199,223,240],[162,162,197],
  [127,118,156],[81,78,125],[42,44,76],[72,86,154],[55,76,143],
  [99,113,181],[91,98,158],[147,148,186],[75,66,96],[40,47,88],
  [58,71,128],[125,153,214],[104,121,167],[143,150,201]
];
// 花瓣的边缘、褶皱、纤维及水彩颗粒。先生成高度和色调纹理，再为每瓣分别着色。
const petals=[], blossoms=[], glows=new Map();
const PX=78, PW=84, PH=86, ORIGIN=PH-3;
function petalTexture(i){
  const r=rng(33479+i*23951),field=Float32Array.from({length:16384},()=>r()-.5);
  const at=(x,y)=>field[(x&127)+((y&127)<<7)];
  function noise(x,y){
    const u=floor(x),v=floor(y),a=ease(x-u),b=ease(y-v);
    return (at(u,v)*(1-a)+at(u+1,v)*a)*(1-b)+(at(u,v+1)*(1-a)+at(u+1,v+1)*a)*b;
  }
  const tex=new Float32Array(PW*PH*4);
  const skew=(r()-.5)*.146, notch=.059+r()*.102, V=.063+r()*.099, slope=(r()-.5)*.42;
  const width=.253+r()*.060, rib=(r()-.5)*.8, curve=(r()-.5)*.19, fray=.009+.014*r();
  const phase=r()*TAU;
  for(let j=0;j<PH;j++) {
    const h=(ORIGIN-j+.5)/PX;
    if(h<=0||h>1.035) continue;
    const bend=skew*h*h+curve*h*(1-h);
    const section=width*pow(max(.00001,sin(PI*pow(min(h,.999),1.59))),.590);
    for(let k=0;k<PW;k++) {
      const u=(k-PW*.5+.5)/PX-bend;
      if(abs(u)>.45)continue;
      const n=noise(u*13+37,h*16+5)*.52 + noise(u*43+11,h*38+21)*.26 + (r()-.5)*.22;
      const shift = fray*(n*2.8 + noise(40+9*u,8*h+6));
      const q = u + (u>0 ? shift:-shift) + .007*sin(19*h+phase);
      const cleft=1-notch*max(0,1-abs(u+.03*rib)/V)+slope*u*.25;
      const edge = min(section-abs(q),cleft-h+shift,h-.016);
      if(edge<-.013)continue;
      const radial = (u/(pow(h,.79)+.026))+.014*sin(4*h+phase)+.008*n;
      const stria = noise(20+radial*17,h*2.1+2)*.20+noise(33+radial*73,2+h*5)*.108;
      const vein = abs(radial+.013*cos(6*h));
      const tone = .925+.07*sin(4.2*h-1.16)+.058*sin(18*radial+phase+3*h)+stria+.19*n+(r()-.5)*.082
               + slope*u+.069*sin(h*5+phase)+.064*(1-clamp(edge*23))
               - .22*(1-ease(h*4.5)) - .19*(1-ease(vein/.014)) + (.052*exp(-80*abs(vein-.023)));
      const a=clamp(edge*PX+.62) * (.96 + n*.075);
      const g=4*(j*PW+k);
      tex[g]=tone;tex[g+1]=a;tex[g+2]=.06*noise(u*5+6,h*5+2)+.035*sin(h*4+phase);
      tex[g+3]=(r()>.978 ? (r()**3)*55:0)+4.1*n;
    }
  }
  return tex;
}
function tintedPetal(src,color,light,heat){
  const petal=surface(PW,PH), c=petal.getContext('2d'), pixels=c.createImageData(PW,PH), a=pixels.data;
  const cr=color[0]*light*(1+heat),cg=color[1]*light,cb=color[2]*light*(1-heat*.56);
  for(let i=0;i<a.length;i+=4){
    if(src[i+1]===0)continue;
    const v=src[i],h=src[i+2],f=src[i+3];
    a[i]=cr*(v+h)+f;a[i+1]=cg*v+f;a[i+2]=cb*(v-h*.8)+f;
    a[i+3]=src[i+1]*255;
  }
  c.putImageData(pixels,0,0);
  return petal;
}
// 各花独立组合。花丝从深色花心发散，沿花瓣中轴向外分枝。
function bloom(id){
  const sz=180, el=surface(sz), c=el.getContext('2d'), color=palette[id];
  const heat=range(-.041,.05), width=range(.91,1.07), light=range(.933,1.032);
  const start=range(0,TAU), silvery=color[1]>149;
  c.translate(sz/2,sz/2);
  for(let p=0;p<5;p++){
    const scale=range(.912,1.08), rot=start+TAU*p/5+range(-.079,.079);
    const petal=tintedPetal(pick(petals),color,light*range(.87,1.13),heat+range(-.055,.05));
    c.save();c.rotate(rot);c.scale(width*range(.93,1.07),scale);
    c.drawImage(petal,-PW*.5,-ORIGIN);
    c.scale(1,-1);
    for(let n=-2;n<=2;n++){
      const v=n*range(5.8,8.4), reach=range(28,52)-abs(n)*4, bias=range(-1.8,1.8);
      c.beginPath();c.moveTo(0,3);c.bezierCurveTo(.2*v,13,.62*v+bias,reach*.65,v+bias,reach);
      c.lineWidth=range(.47,1.02);
      c.strokeStyle='rgba(11,16,44,'+(silvery?.3:.2)+')';c.stroke();
      if(random()<.65){
        c.lineWidth=.7;c.strokeStyle='rgba(217,232,255,.13)';
        c.beginPath();c.moveTo(0,6);c.quadraticCurveTo(.54*v+bias-1,reach*.5,v+bias-1.25,reach);c.stroke();
      }
    }
    c.restore();
  }
  gradient(c,0,0,22,[[0,'#111024dc'],[.22,'#23244181'],[1,'#0d143100']]);
  let count=9+floor(random()*10);
  for(let f=0;f<count;f++){
    const a=TAU*f/count+range(-.21,.21),d=range(7,19);
    const x=cos(a)*d,y=sin(a)*d;
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(x*.53+range(-2.6,2.6),y*.55,x,y);
    c.strokeStyle=silvery?'rgba(18,22,46,.75)':'rgba(13,11,32,.69)';
    c.lineWidth=range(.78,1.54);c.stroke();
    dot(c,x,y,range(.65,1.9),random()<.67?'rgba(21,18,44,.77)':'rgba(236,213,174,.85)');
  }
  for(let i=0;i<6;i++)dot(c,range(-4,4),range(-4,4),range(.6,1.65),pick(['#f1d6a4c4','#8d6b5ab0','#2f1a37','#c6b3a7c0']));
  // Dew near the edges catches the light.
  c.globalCompositeOperation='source-atop';
  for(let p=0;p<35;p++){
    let a=random()*TAU,d=range(8,77);
    dot(c,d*cos(a),d*sin(a),range(.27,1.45),rgb([229,239,255],range(.1,.71)));
  }
  c.globalCompositeOperation='source-over';
  return el;
}
function prepareFlowers(){
  random=rng(1491);
  for(let i=0;i<19;i++)petals.push(petalTexture(i));
  for(let j=0;j<palette.length;j++)blossoms[j]=Array.from({length:3},()=>bloom(j));
  petals.length=0;
}
let left=0, right=W, scale, pageScale, worldX, worldW, base, g, starField, falls;
const SQ=1.167;
const haze=[85,131,238], ice=[181,205,255], blush=[198,163,248], gold=[255,213,151], white=[255,249,239];
function starSprite(color,kind=0){
  const key=color.join('.')+':'+kind;
  if(glows.has(key))return glows.get(key);
  const n=kind===2?128:48;
  const star=surface(n),c=star.getContext('2d'),data=c.createImageData(n,n),p=data.data;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const u=(i+.5)*2/n-1,v=(j+.5)*2/n-1,r=sqrt(u*u+v*v);
    let alpha=exp(-6.8*r*r)*.4;
    if(kind===1)alpha=.134*exp(-r*r*5)+.47*exp(-r*r*42)+.96*exp(-r*r*230);
    if(kind===2){
      const x=abs(u),y=abs(v);
      alpha=.097*exp(-r*r*4)+.19*exp(-r*r*15)+.52*exp(-r*r*66)+.87*exp(-r*r*318)
         +.62*(exp(-y*71-3.5*x)+exp(-x*67-3.7*y))+.077*exp(-abs(x-y)*68-r*6.5);
    }
    const k=(i+j*n)*4;
    const hot=kind?clamp(alpha*1.1):0;
    for(let l=0;l<3;l++)p[k+l]=color[l]+(255-color[l])*hot*hot;
    p[k+3]=255*alpha*clamp((1-r)*7);
  }
  c.putImageData(data,0,0);glows.set(key,star);return star;
}
function shine(c,x,y,r,color,intensity,kind=0){
  c.globalAlpha=clamp(intensity);c.drawImage(starSprite(color,kind),x-r,y-r,2*r,2*r);
}
function makeFlower(x,y,d,id,opacity=1,sy=range(.795,1),rot=range(0,TAU)){
  return {x,y,d,id,img:pick(blossoms[id]),opacity,sy,rot};
}
function paint(c,f,dx=0,dy=0,da=0,h=1,tilt=1,opacity=1){
  const d=f.d*SQ*h*1.069;
  c.save();c.translate(f.x+dx,f.y+dy);c.rotate(f.rot+da);c.scale(1,f.sy*tilt);
  c.globalAlpha=clamp(f.opacity*opacity);
  c.drawImage(f.img,-.5*d,-.5*d,d,d);c.restore();
}
function field(b=pageScale){
  const canvas=surface(Math.ceil(worldW*b),Math.ceil(H*b)),c=canvas.getContext('2d');
  c.setTransform(b,0,0,b,-worldX*b,0);return c;
}
function scatter(c,t,amount=0,opacity=1){
  c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=opacity;
  if(amount)c.filter='blur('+(amount*pageScale)+'px)';
  c.drawImage(t.canvas,0,0,c.canvas.width,c.canvas.height);
  c.restore();
}
function border(x) {
  return 238+sin(x*.054+.47)*12+cos(.083*x-.4)*9+13*sin(x*.021-1.3)+6*cos(x*.15)+6*cos(x*.31);
}
function dapple(x,y) {
  return sin(x*.023+y*.041)*.34 + cos(y*.06-x*.058)*.19 + sin(y*.019-x*.036)*.24 + cos(.026*y+.065*x)*.15 + cos(.084*x-.099*y)*.1;
}
function canopyColor(x,y,z){
  const rank=clamp(1-y/324+dapple(x,y)*.25+gauss()*.17+.19*z,.015,.99);
  return pick([
   [0,0,1,1,2,22],[1,1,2,2,3,29,22],[2,3,3,4,5,22,29,21],
   [3,4,5,5,6,8,21,30,8],[4,6,6,7,8,9,10,21,24,26,30,32],
   [5,7,8,9,9,10,11,12,13,20,25,26,32],[7,9,10,10,11,12,13,13,14,20,27,31,33],
   [10,11,11,12,13,13,14,14,19,27,31,33,32]
  ][floor(rank*8)]);
}
function underpainting(){
  random=rng(22911);
  const c=g;
  c.fillStyle='#000';c.fillRect(worldX-1,-1,worldW+2,H+2);
  const wash=c.createLinearGradient(0,0,0,312);
  [[0,'#1c2d5e'],[.44,'#142245'],[.68,'#080e23'],[.95,'#010108'],[1,'#000']].forEach(s=>wash.addColorStop(...s));
  c.fillStyle=wash;c.fillRect(worldX-1,-1,worldW+2,314);
  c.globalCompositeOperation='lighter';
  for(let i=0;i<68*worldW/W;i++){
    const x=range(worldX,worldX+worldW),y=range(-31,219);
    shine(c,x,y,range(48,181),pick([haze,blush,ice]),range(.025,.2)*(1-y/320));
  }
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
  // The lowest layer sits behind gaps in the canopy, out of focus.
  let b=field(min(1.15,pageScale));
  for(let i=0;i<3400*worldW/W;i++){
    const x=range(worldX,worldX+worldW), y=range(-20,border(x)+gauss()*15), d=range(9,26);
    paint(b,makeFlower(x,y,d,canopyColor(x,y,-.55),range(.46,.91),range(.52,1)));
  }
  for(let i=0;i<125*worldW/W;i++){
    const x=range(worldX,worldX+worldW),y=range(120,291);
    for(let j=0;j<7;j++){
      let u=x+gauss()*9,v=y+gauss()*13;
      paint(b,makeFlower(u,v,range(5,18),pick([1,2,3,4,8,9,12,25]),range(.11,.56)));
    }
  }
  scatter(c,b,.89,.71);
  b.canvas.width=1;
  // Small sprays hanging below the canopy and drifting into the distance.
  b=field(min(1.45,pageScale));
  const sprays=[[17,234],[77,267],[154,210],[226,246],[312,204],[326,290],[419,258],[508,258],[589,215],[690,240],[774,216],[883,266],
    [33,321],[155,384],[206,348],[237,366],[310,401],[382,446],[440,329],[458,411],[512,403],[543,448],[615,409],[672,500],[750,446],[815,386],[877,433],[913,341]];
  for(const [x,y] of sprays){
    const upper=y<310, count=upper?38:floor(range(4,13));
    for(let j=0;j<count;j++){
      const u=x+gauss()*(upper?12:9),v=y+gauss()*(upper?16:8);
      const id=pick(upper?[1,2,3,4,4,6,7,8,11,13,21,23,25]:[1,2,3,4,8,10,21,23,24]);
      paint(b,makeFlower(u,v,range(5,upper?21:15),id,range(.13,upper?.61:.38)));
    }
    shine(b,x,y,range(14,27),haze,upper?.26:.19);b.globalAlpha=1;
  }
  const distant=[[87,297,16,10],[155,315,24,10],[302,311,21,13],[325,274,13,7],[384,444,24,8],[460,411,22,6],[520,389,19,13],[547,450,34,4],[588,438,20,11],[747,313,12,8],[671,253,18,10],[887,410,29,6],[617,506,58,9],[598,496,24,24]];
  for(const [x,y,d,id] of distant)paint(b,makeFlower(x,y,d,id,.76));
  scatter(c,b,1.04,.79);b.canvas.width=1;
}
// Focal blossoms and suspended sprays in the central 16:9 composition.
// [centre x, centre y, diameter, tint, opacity, foreshortening]
const accents=[
  [25,14,27,15],[70,40,27,12],[94,23,29,10],[118,4,27,16],[127,32,31,13],[164,38,34,16],
  [196,30,40,13],[217,7,22,11],[238,12,36,14],[277,21,33,13],[310,5,32,16],[332,50,34,13],
  [349,18,28,10],[375,3,26,16],[401,21,43,15],[441,35,43,13],[470,5,32,17],[505,33,46,13],
  [522,3,33,16],[565,29,40,14],[593,35,34,14],[636,9,31,12],[667,23,35,11],[689,4,26,12],
  [723,20,29,13],[756,36,39,10],[800,27,30,11],[823,4,30,17],[862,28,39,27],[904,3,32,14],
  [5,80,30,8],[64,94,39,17],[85,67,32,10],[111,116,36,12],[149,111,35,11],[176,123,38,8],
  [205,74,31,13],[227,93,44,9],[257,72,37,11],[296,84,42,17],[325,90,37,11],[350,91,41,7],
  [406,100,39,14],[440,66,41,19],[469,83,32,13],[508,72,30,9],[535,66,35,11],[570,72,36,12],
  [608,109,32,12],[626,60,32,13],[672,84,37,10],[716,70,42,16],[761,59,39,12],[787,81,32,9],
  [814,102,46,15],[841,69,43,11],[872,90,32,9],[895,72,32,11],
  [15,157,38,6],[60,145,28,4],[109,167,36,6],[120,198,40,13],[165,186,43,15],[181,155,29,9],
  [224,130,39,14],[238,175,37,5],[279,130,46,15],[313,148,30,8],[336,177,39,28],
  [367,146,45,18],[394,143,33,12],[420,97,23,17],[437,126,25,13],[459,190,44,15],
  [484,116,26,9],[504,166,38,16],[542,182,44,17],[552,135,35,8],[581,127,29,10],
  [616,159,42,8],[665,206,44,15],[669,139,33,12],[705,182,40,5],[727,163,32,11],[753,115,36,6],
  [790,180,41,5],[833,161,36,4],[863,178,45,15],[894,134,35,5],
  [25,248,34,11],[71,217,38,3],[103,243,26,5],[151,254,45,24],[183,271,35,5],[225,232,34,4],
  [278,244,30,5],[302,237,42,6],[349,227,43,3],[376,260,39,14],[421,251,32,9],[455,238,26,5],
  [514,263,39,4],[564,237,34,3],[575,277,49,23],[629,272,44,2],[693,240,32,3],[730,265,45,1],
  [779,232,35,3],[809,275,52,23],[858,234,33,2],[896,271,36,3],
  [39,335,32,2],[136,325,44,5],[201,305,41,33],[254,328,42,2],[355,307,40,4],
  [436,309,42,1],[499,308,44,23],[713,322,48,23],[897,315,36,4],
  [34,411,48,5],[123,380,42,2],[343,370,52,2,.87],[601,366,43,2],[821,425,37,2],[900,427,55,6],
  [386,430,22,4],[619,506,54,6,.72],[716,506,19,3]
];
function canopy(){
  random=rng(945710);
  const c=g;
  // Petals overlap in uneven clusters. Keep periodic gaps down the edge.
  const group=field(min(1.52,pageScale));
  for(let k=0;k<390*worldW/W;k++){
    const xx=range(worldX,worldX+worldW), yy=range(-15,border(xx)-6);
    const d=range(8,22);
    for(let j=0;j<6;j++){
      let x=xx+gauss()*15,y=yy+gauss()*14;
      if(y>border(x)+32)continue;
      paint(group,makeFlower(x,y,d*range(.61,1.43),canopyColor(x,y,.06),range(.57,.98),range(.5,1)));
    }
  }
  scatter(c,group,.22,.74);group.canvas.width=1;
  const places=[];
  for(let i=0;i<1480*worldW/W;i++){
    const x=range(worldX,worldX+worldW), y=range(-20,border(x)-2), d=range(17,38);
    if(places.some(a=>(x-a.x)**2+(y-a.y)**2<(d+a.d)**2*.050))continue;
    const id=canopyColor(x,y,-.27);
    places.push(makeFlower(x,y,d,id,range(.88,1),range(.68,1)));
  }
  for(const f of places){
    shine(c,f.x+1,f.y+2,f.d*.85,[0,1,10],.95);c.globalAlpha=1;paint(c,f);
  }
  // Small hanging fringes have much softer contrast.
  for(let i=0;i<50*worldW/W;i++){
    const x=range(worldX,worldX+worldW),y=border(x)-range(-30,26);
    for(let k=0;k<6;k++){
      let u=x+gauss()*11,v=y+gauss()*10;
      paint(c,makeFlower(u,v,range(7,19),canopyColor(u,v,-.33),range(.33,.79)));
    }
  }
  const shade=c.createLinearGradient(0,0,0,340);
  [[0,'#01022508'],[.34,'#03062615'],[.68,'#02051a41'],[.84,'#00010d52'],[1,'#00000000']].forEach(s=>shade.addColorStop(...s));
  c.fillStyle=shade;c.fillRect(worldX-1,0,worldW+2,340);
  const anchors=accents.map(a=>makeFlower(...a));
  for(let f of anchors){
    if(f.y<246){
      shine(c,f.x+1.45,f.y+2.9,f.d*.87,[0,1,10],1);
      shine(c,f.x+.5,f.y+.6,f.d*.55,[0,0,6],.86);
    }
    if(f.id>=14&&f.id<=18){
      c.globalCompositeOperation='lighter';shine(c,f.x-5,f.y-5,f.d*1.08,ice,.29);
      c.globalCompositeOperation='source-over';
    }
    c.globalAlpha=1;paint(c,f);
  }
}
const brightStars=[[91,472,14],[113,410,6],[369,420,10],[469,488,11],[532,317,15],[702,365,10],[762,293,13],[766,405,9],[727,489,6],[377,403,5],[299,418,7],[458,426,6],[511,415,8],[175,386,7],[54,298,4],[346,179,6],[580,122,10],[403,195,5],[854,208,5],[310,275,7]];
function sky(){
  random=rng(250);
  const c=g;
  c.globalCompositeOperation='lighter';
  const num=worldW/W;
  starField=[];
  function spark(x,y,power=1,blue=false){
    const color=pick(blue?[haze,haze,ice,ice,white]:[gold,white,ice,gold,white,ice,white]);
    const bright=pow(random(),5), halo=range(.4,1.04)+bright*1.08;
    const alpha=clamp((range(.073,.51)+bright*.65)*power);
    if(random()<.106&&alpha>.12)starField.push([x,y,halo*2.75,color,alpha,random()*TAU,pick([2,3,4,5,6]),1]);
    if(halo>.83){
      shine(c,x,y,halo*3.3,color,1.13*alpha,1);
    }else{
      c.globalAlpha=alpha;c.fillStyle=rgb(color,1);c.fillRect(x,y,halo,halo);
    }
  }
  // A meandering stream of pale gold specks crosses the dark space.
  for(let j=0;j<3840*num;j++){
    const x=range(worldX,worldX+worldW),y=range(0,H);
    spark(x,y,y>260?.82:1.41,y<160||random()<.12);
  }
  for(let k=0;k<50*num;k++){
    const x=range(worldX,worldX+worldW),y=border(x)+gauss()*28-27;
    for(let i=0;i<60;i++)spark(x+gauss()*18,y+gauss()*24,range(.5,1.15));
  }
  for(let i=0;i<1490;i++){
    const y=range(189,535),x=388+sin(y*.045)*23+gauss()*(47+23*cos(y*.045));
    spark(x,y,range(.51,1.21));
  }
  for(const [cx,cy,r,n] of [[229,93,9,47],[583,125,10,82],[430,125,13,42],[412,208,20,98],[31,19,16,93],[684,479,14,99],[170,390,12,94],[518,415,6,75],[385,446,8,91],[462,411,9,98],[493,217,6,61],[896,404,6,80],[641,84,9,41],[548,234,11,47],[376,487,17,70]]){
    shine(c,cx,cy,2.4*r,haze,.28);
    for(let i=0;i<n;i++)spark(cx+gauss()*r,cy+gauss()*r,range(.29,1.27),true);
  }
  for(let i=0;i<233*num;i++){
    const x=range(worldX,worldX+worldW),y=range(0,291),col=pick([haze,ice,white,gold]);
    const r=range(2,8),phase=random()*TAU;
    starField.push([x,y,r,col,range(.65,1),phase,pick([2,3,4,5]),1]);
  }
  for(const [x,y,r] of brightStars)starField.push([x,y,r*1.46,pick([gold,white,white,ice]),range(.82,1),random()*TAU,pick([2,3,4]),2]);
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
}
const LOOP=14;
function wind(){
  random=rng(8812);
  falls=[];
  const tracks=[
    [60,29,8],[88,29,12],[139,23,6],[162,43,7],[198,24,4],[233,45,23],[278,36,6],[324,23,8],
    [352,32,12],[399,28,26],[434,33,12],[480,25,5],[526,37,27],[542,44,7],[579,25,12],[612,36,3],
    [656,25,5],[700,26,2],[743,36,12],[772,22,6],[794,21,26],[843,35,19],[866,41,27],[893,38,27],
    [17,27,21],[308,30,3],[668,23,7],[760,36,12],[156,39,3],[578,37,8],[529,25,19],[899,23,23]
  ];
  if(worldW>W+80)for(let i=0;i<round(31*(worldW-W)/W);i++)tracks.push([i%2?range(worldX,-12):range(W+12,worldX+worldW),range(18,45),pick([6,7,12,19,25,27])]);
  for(const [x,d,id] of tracks){
    const front=d>32,start=range(129,247),span=H+42-start,rate=front?pick([2,2,3]):pick([1,2,2]);
    const f=makeFlower(x,0,d,id,range(.54,.92),range(.77,1));
    falls.push({...f,start,span,rate,phase:random(),swing:range(6,22),wx:range(0,TAU),direction:pick([-1,1]),
      flip:range(.051,.21),twist:range(1.78,4.82),stagger:range(-13,16),cycles:pick([1,1,2])});
  }
  falls.sort((a,b)=>a.d-b.d);
}
function drifting(c,t){
  for(const f of falls){
    const q=fract(t*f.rate/LOOP+f.phase), a=q*TAU, sway=a*f.cycles+f.wx;
    const y=f.start+q*f.span+sin(a+f.wx)*4.25;
    const x=f.swing*(.76*sin(sway)+.24*cos(sway*2))+f.stagger*(q-.5);
    const rotate=f.direction*(f.twist*q+.33*sin(sway+.9));
    const tilt=1-f.flip*(.5+.5*cos(sway+1.42));
    const alpha=(.64+.36*ease((y-180)/100))*ease(q/.21)*ease((1-q)/.046)*(.84+.16*sin(a-f.wx));
    if(f.x+x<left-40||f.x+x>right+40)continue;

    paint(c,f,x,y,rotate,.965-.045*cos(sway),tilt,alpha);
  }
}
function starlight(c,t){
  const time=TAU*t/LOOP;
  c.globalCompositeOperation='lighter';
  for(let i=0;i<starField.length;i++){
    const [x,y,r,col,alpha,p,k,type]=starField[i];
    if(x<left-20||x>right+20)continue;
    const u=time*k+p, beat=.5+.5*sin(u*2+.57*sin(u)), v=beat*beat;
    if(type===2){
      shine(c,x,y,r*(.94+.15*v),col,alpha*(.73+.26*v),2);
      shine(c,x,y,r*.56,white,.58+.36*beat,1);
    }else{
      const fire=.09+v*(.57+.34*cos(time*3+p));
      if(alpha*fire>.026)shine(c,x,y,r*(.74+.48*beat),col,alpha*fire,1);
    }
  }
  c.globalAlpha=1;c.globalCompositeOperation='source-over';
}

  function resize(w,h,dpr) {
    const resolution=min(dpr || 1,2,2880/w,1800/h,sqrt(2850000/(w*h)));
    scene.width=max(1,round(w*resolution));
    scene.height=max(1,round(h*resolution));
    // Very wide windows crop the lower edge rather than stretching the petals.
    scale=max(scene.height/H,scene.width/(W*1.52));
    const width=scene.width/scale;
    left=(W-width)*.5; right=left+width;
    const space=max(W,Math.ceil(width/96)*96);
    if(base && worldW>=width+48 && worldW<=space+192 && pageScale>=min(scale,2.35)-.15)return;
    worldX=(W-space)*.5-36;worldW=space+72;
    pageScale=min(2.5,max(scale,1.64),3800/worldW);
    if (base) base.width=1;
    g=field();base=g.canvas;underpainting();canopy();sky();wind();
  }
  function drawAt(t, twinkle=true) {
    const c=ctx;
    c.save();
    c.setTransform(scale,0,0,scale,-left*scale,0);
    const phase=t*TAU/LOOP, zoom=1.0046+.0043*sin(phase-.65);
    c.translate(W*.5,190);c.scale(zoom,zoom);c.translate(-W*.5+.81*cos(phase),-190);
    c.drawImage(base,worldX,0,worldW,H);
    drifting(c,t);
    starlight(c,twinkle?t:1.8);
    c.restore();
  }
  if (!ctx) throw new Error('Canvas 2D unavailable');
  prepareFlowers();
  return { resize, drawAt };
}
