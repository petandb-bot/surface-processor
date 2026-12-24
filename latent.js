// 解析は入力ごとに一度。縮小画像から実在する濃度・色・局所差を採取する。
export function analyse(image) {
  const c = document.createElement("canvas");
  const k = Math.min(1, 256 / Math.max(image.width, image.height));
  c.width = Math.max(1, Math.round(image.width * k));
  c.height = Math.max(1, Math.round(image.height * k));
  const g = c.getContext("2d");
  g.drawImage(image, 0, 0, c.width, c.height);
  const data = g.getImageData(0, 0, c.width, c.height).data;
  const tones = [];
  const bound = (x, n) => Math.max(0, Math.min(n - 1, Math.floor(x)));
  const pixel = (x, y) =>
    4 * (bound(y, c.height) * c.width + bound(x, c.width));
  const luma = (i) =>
    (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
  function sample(u, v) {
    const x = u * c.width,
      y = v * c.height,
      i = pixel(x, y);
    const tone = luma(i),
      a = data[i] - data[i + 1],
      b = data[i + 2] - data[i + 1];
    const diff = Math.hypot(
      luma(pixel(x + 1, y)) - luma(pixel(x - 1, y)),
      luma(pixel(x, y + 1)) - luma(pixel(x, y - 1)),
    );
    return {
      tone,
      axis: ((Math.atan2(b, a) / Math.PI) * 0.5 + 1) % 1,
      contrast: Math.min(1, 3 * diff),
    };
  }
  for (let i = 0; i < data.length; i += 4) tones.push(luma(i));
  tones.sort((a, b) => a - b);
  return { sample, median: tones[Math.floor(tones.length / 2)] };
}
export const profiles = {
  Density: ["Density", "Width", "Gain", "Fade"],
  Chromatic: ["Axis", "Separation", "Gain", "Neutral"],
  Residue: ["Scale", "Sensitivity", "Amplify", "Structure"],
  Accumulation: ["Reach", "Direction", "Accumulate", "Threshold"],
};
export const labels = { development: "Development", zoom: "Zoom" };
export function develop(name, analysis) {
  const defaults = {
    Density: [Math.round(100 * (analysis?.median ?? 0.5)), 42, 56, 64],
    Chromatic: [13, 68, 64, 31],
    Residue: [43, 55, 64, 32],
    Accumulation: [65, 82, 78, 46],
  };
  const [p1, p2, p3, p4] = defaults[name];
  return {
    latent: true,
    name,
    development: 64,
    p1,
    p2,
    p3,
    p4,
    zoom: 0,
    panX: 50,
    panY: 50,
  };
}
export function target(s, { tone, axis, contrast }) {
  if (s.name === "Density") s.p1 = Math.round(tone * 100);
  if (s.name === "Chromatic") s.p1 = Math.round(axis * 100);
  if (s.name === "Residue") s.p2 = Math.round(95 - contrast * 80);
  if (s.name === "Accumulation") s.p4 = Math.round(tone * 100);
}
export function vary(s, analysis) {
  const roll = (lo, hi) => Math.round(lo + Math.random() * (hi - lo));
  const z = 1 + 0.11 * s.zoom;
  const pick = (p) => ((1 - 1 / z) * p) / 100 + Math.random() / z;
  Object.assign(s, {
    development: roll(44, 92),
    p1: roll(12, 90),
    p2: roll(20, 86),
    p3: roll(40, 92),
    p4: roll(14, 77),
  });
  target(s, analysis.sample(pick(s.panX), pick(s.panY)));
}

// 全モードが元のテクスチャを直接参照する。現像量は抽出帯域や増幅率にも作用する。
export const latentFrag = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uImgRes;
uniform vec3 crop;
uniform vec4 params;
uniform float amount;
uniform int mode;
vec3 readAt(vec2 p){return texture2D(uTex,p).rgb;}
float grey(vec3 c){return dot(c,vec3(.299,.587,.114));}
float tone(vec2 p){return grey(readAt(p));}
vec3 compress(vec3 x){return x/(1.+abs(x));}
void main(){
 vec2 uv=mix(crop.yz,vUv,1./(1.+crop.x*11.));
 vec3 src=readAt(uv);
 float t=amount;
 if(t<=0.){gl_FragColor=vec4(src,1.);return;}
 float a=params.x,b=params.y,c=params.z,d=params.w;
 float y=grey(src);
 vec2 px=1./uImgRes;
 vec3 developed;
 if(mode==0){
   // 狭い濃度帯を広げ、過現像域では明部から階調を反転させる。
   float width=(.018+.6*b*b)*(1.5-.85*t);
   float x=(y-a)/width;
   float band=exp(-.52*x*x);
   float slope=x*(.38+c*2.4)*t;
   float level=.5+.54*slope/(1.+abs(slope));
   level=mix(level,1.-level,smoothstep(.74,1.,t)*smoothstep(.0,1.4,x));
   vec3 tint=compress((src-y)*(1.+c*t*5.));
   developed=mix(src*.08,vec3(level)+tint, mix(1.,band,d));
 }else if(mode==1){
   // 輝度を除いた二つの色差を任意の軸に射影し、灰色に近い領域ほど増幅する。
   vec2 axis=vec2(cos(a*6.283185),sin(a*6.283185));
   vec2 chroma=src.rb-src.gg;
   vec2 v=vec2(dot(chroma,axis),dot(chroma,vec2(-axis.y,axis.x)));
   v*=vec2(1.+b*2.,1.-b*.94)*(1.+t*t*c*39.);
   vec2 delta=axis*v.x+vec2(-axis.y,axis.x)*v.y;
   vec3 ink=vec3(delta.x,0.,delta.y);
   ink-=grey(ink);
   developed=vec3(mix(.48,y,.25+.75*d))+compress(ink)*(.9-.55*d);
 }else if(mode==2){
   // 二つの半径の平均との差を使い、入力に存在する粒や圧縮痕を抽出する。
   vec2 r=px*exp2(6.*a);
   vec3 fine=vec3(0.),wide=vec3(0.);
   for(int i=0;i<8;i++){
     float angle=float(i)*.785398;
     vec2 v=vec2(cos(angle),sin(angle))*r;
     fine+=readAt(uv+v*.36);
     wide+=readAt(uv+v);
   }
   vec3 residual=src*.45+fine*(.55/8.)-wide/8.;
   residual*=smoothstep(0.,.001+.1*(1.-b)*(1.-b),length(residual));
   developed=mix(vec3(.44),src,d)+compress(residual*(2.+65.*c*c*t*t))*.83;
 }else{
   // 輝度勾配に直交する方向へ積算し、閾値に近い像だけを集める。
   vec2 dx=vec2(px.x*2.,0.),dy=vec2(0.,px.y*2.);
   vec2 grad=vec2(tone(uv+dx)-tone(uv-dx),tone(uv+dy)-tone(uv-dy));
   vec2 tangent=vec2(-grad.y,grad.x);
   if(tangent.x<0.)tangent=-tangent;
   vec2 dir=normalize(mix(vec2(1.,0.),tangent/max(length(tangent),.0001),b)+vec2(.0001,0.));
   vec2 reach=dir*px*min(uImgRes.x,uImgRes.y)*(.002+.14*a*a)*(.45+.75*t);
   vec3 sum=vec3(0.);
   float mass=0.;
   for(int i=-12;i<=12;i++){
     float f=float(i)/12.;
     vec3 tap=readAt(uv+reach*f);
     float gap=(grey(tap)-d)*mix(3.,10.,t);
     float w=exp(-gap*gap)*(1.-abs(f)*.72);
     sum+=tap*w;mass+=w;
   }
   float exposure=1.-exp(-mass*(.02+.38*c*t));
   developed=src*(.65-.4*t)+exposure*(sum/max(.001,mass)+vec3(.14))*(.7+.8*c);
 }
 gl_FragColor=vec4(mix(src,developed,1.-pow(1.-t,2.)),1.);
}
`;
