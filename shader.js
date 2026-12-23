const vert = `
#ifdef GL_ES
precision mediump float;
precision mediump int;
#endif

attribute vec3 aPosition;
attribute vec2 aTexCoord;
varying vec2 vUv;

void main(){
  vUv = aTexCoord;
  gl_Position = vec4(aPosition.xy, 0.0, 1.0);
}
`;

const frag = `
#ifdef GL_ES
precision highp float;
precision highp int;
#endif

uniform sampler2D uTex;
uniform vec2 uRes;
uniform vec2 uImgRes;
uniform float uSeed;
uniform float uReaction;
uniform float uLoss,uFields,uSpill,uDropout,uTrace;
uniform float uZoom,uPanX,uPanY,uSlip,uDrag,uFlare,uGrit;
uniform float uDist;
uniform float uCor;
uniform float uMelt;
uniform float uScr;
uniform float uEmb;
uniform float uGrain;
uniform float uCrack;
uniform float uAutoStress;
uniform float uMat;
uniform float uProc;
uniform float uProcAmt;
uniform float uPreserve;
uniform float uDetail;
uniform float uSurface;
uniform float uDelam;
uniform float uPatina;
uniform float uBleach;
uniform float uEdgeWear;
uniform float uGlassSplit;

varying vec2 vUv;

float pick(float v, float id){
  return 1.0 - step(0.5, abs(v - id));
}

float h21(vec2 p){
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float n2(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = h21(i);
  float b = h21(i + vec2(1.0, 0.0));
  float c = h21(i + vec2(0.0, 1.0));
  float d = h21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm2(vec2 p){
  float v = 0.0;
  float a = 0.5;

  v += a * n2(p);
  p = p * 2.02 + uSeed * 0.011;
  a *= 0.5;

  v += a * n2(p);
  p = p * 2.02 + uSeed * 0.011;
  a *= 0.5;

  v += a * n2(p);
  p = p * 2.02 + uSeed * 0.011;
  a *= 0.5;

  v += a * n2(p);
  p = p * 2.02 + uSeed * 0.011;
  a *= 0.5;

  v += a * n2(p);

  return v;
}

float ridge2(vec2 p){
  float n = fbm2(p);
  return 1.0 - abs(n * 2.0 - 1.0);
}

float lum(vec3 c){
  return dot(c, vec3(0.299, 0.587, 0.114));
}

vec2 safeUv(vec2 uv){
  return max(min(uv, vec2(0.999)), vec2(0.001));
}

vec3 imgAt(vec2 uv){
  return texture2D(uTex, safeUv(uv)).rgb;
}

float brushLines(vec2 uv){
  float y = uv.y * 1250.0 + fbm2(uv * 7.0 + uSeed * 0.02) * 18.0;
  float l = 1.0 - smoothstep(0.0, 0.075, abs(fract(y) - 0.5));
  float gate = smoothstep(0.28, 0.9, fbm2(vec2(uv.x * 3.0, uv.y * 10.0) + uSeed * 0.04));
  return l * gate;
}

float rustIslands(vec2 uv){
  float a = fbm2(uv * 5.5 + uSeed * 0.015);
  float b = ridge2(uv * 17.0 - uSeed * 0.025);
  float c = n2(uv * 80.0 + uSeed * 0.03);
  return smoothstep(0.48, 0.88, a * 0.55 + b * 0.35 + c * 0.10);
}

float pitting(vec2 uv){
  float p = n2(uv * 180.0 + uSeed * 0.05);
  float g = smoothstep(0.45, 0.95, fbm2(uv * 18.0 - uSeed * 0.01));
  return smoothstep(0.78, 0.98, p) * g;
}

float glassStress(vec2 uv){
  vec2 c = vec2(0.48 + h21(vec2(uSeed, 1.0)) * 0.12, 0.46 + h21(vec2(uSeed, 2.0)) * 0.16);
  vec2 d = uv - c;
  float r = length(d);
  float a = atan(d.y, d.x);
  float rays = 1.0 - smoothstep(0.0, 0.026, abs(sin(a * 9.0 + fbm2(uv * 6.0) * 4.0)) * max(r, 0.05));
  float ring = 1.0 - smoothstep(0.0, 0.018, abs(fract(r * 9.0 + fbm2(uv * 3.0)) - 0.5));
  return max(rays * smoothstep(0.06, 0.75, r), ring * 0.35);
}

float emulsionMask(vec2 uv){
  float a = fbm2(uv * 6.0 + uSeed * 0.021);
  float b = ridge2(uv * 13.0 - uSeed * 0.018);
  float edge = smoothstep(0.54, 0.90, a * 0.65 + b * 0.35);
  float inner = smoothstep(0.22, 0.9, fbm2(uv * 35.0 + uSeed * 0.04));
  return edge * inner;
}

float glazeCrackle(vec2 uv){
  float n = abs(ridge2(uv * 36.0 + uSeed * 0.02) - 0.52);
  float fine = 1.0 - smoothstep(0.0, 0.027, n);
  float gate = smoothstep(0.35, 0.88, fbm2(uv * 5.0 - uSeed * 0.01));
  return fine * gate;
}

float burnMask(vec2 uv){
  float y = smoothstep(0.05, 0.95, uv.y);
  float a = fbm2(uv * 4.0 + uSeed * 0.01);
  float b = ridge2(uv * 11.0 - uSeed * 0.02);
  return smoothstep(0.50, 0.92, a * 0.55 + b * 0.35 + y * 0.10);
}

float solventRuns(vec2 uv){
  float col = fbm2(vec2(uv.x * 18.0 + uSeed * 0.02, uSeed * 0.04));
  float trail = smoothstep(0.55, 0.95, col);
  float fade = smoothstep(0.05, 1.0, uv.y);
  float wav = fbm2(vec2(uv.x * 9.0, uv.y * 2.5) + uSeed * 0.02);
  return trail * fade * smoothstep(0.28, 0.92, wav);
}

vec2 warp(vec2 uv){
  float pMelt = pick(uProc, 4.0);
  float pGlass = pick(uProc, 5.0);

  float a = fbm2(uv * 5.0 + uSeed * 0.01);
  float b = fbm2(uv * 9.0 - uSeed * 0.02);
  float r = ridge2(uv * 13.0 + uSeed * 0.015);

  vec2 o = vec2(a - 0.5, b - 0.5);
  o += vec2(r - 0.5, a - 0.5) * 0.6;
  o *= uDist * 0.13;

  float run = solventRuns(uv);
  o.y += pow(fbm2(vec2(uv.x * 10.0 + uSeed, uv.y * 1.4)), 3.0) * (uMelt + pMelt * uProcAmt * 0.8) * 0.16;
  o.y += run * pMelt * uProcAmt * 0.09;

  vec2 glassOff = vec2(ridge2(uv * 18.0) - 0.5, fbm2(uv * 16.0) - 0.5) * pGlass * uProcAmt * 0.025;
  o += glassOff;

  return uv + o;
}

float corrosion(vec2 uv){
  float pRust = pick(uProc, 2.0);
  float pBurn = pick(uProc, 6.0);
  float mSteel = pick(uMat, 0.0);
  float mOx = pick(uMat, 1.0);

  float a = fbm2(uv * 8.0 + uSeed * 0.01);
  float b = ridge2(uv * 22.0 - uSeed * 0.02);
  float c = n2(uv * 90.0 + uSeed * 0.03);
  float base = smoothstep(0.55, 0.92, a * 0.55 + b * 0.35 + c * 0.10);

  float islands = rustIslands(uv);
  float burn = burnMask(uv);

  float matBoost = 1.0 + mSteel * 0.65 + mOx * 0.55;
  float procBoost = 1.0 + pRust * uProcAmt * 1.15 + pBurn * uProcAmt * 0.60;

  return clamp((base * 0.55 + islands * 0.45) * uCor * matBoost * procBoost + burn * pBurn * uProcAmt * 0.45, 0.0, 1.0);
}

float cracks(vec2 uv){
  float pGlass = pick(uProc, 5.0);
  float pCer = pick(uProc, 8.0);
  float mGlass = pick(uMat, 2.0);
  float mCer = pick(uMat, 4.0);

  float n = abs(fbm2(uv * 28.0 + uSeed * 0.011) - 0.5);
  float base = 1.0 - smoothstep(0.0, 0.018, n);
  float stress = glassStress(uv);
  float glaze = glazeCrackle(uv);

  float glassAmt = max(mGlass * 0.55 * uAutoStress, pGlass * uProcAmt);
  float cerAmt = max(mCer * 0.55, pCer * uProcAmt);

  return clamp(base * uCrack + stress * glassAmt * 0.8 + glaze * cerAmt * 0.55, 0.0, 1.0);
}

float scratches(vec2 uv){
  float pBrush = pick(uProc, 1.0);
  float mAl = pick(uMat, 3.0);

  float n1 = n2(vec2(uv.x * 900.0 + uSeed, uv.y * 8.0));
  float s1 = 1.0 - smoothstep(0.0, 0.018, abs(n1 - 0.5));
  float n2v = n2(vec2((uv.x + uv.y) * 700.0 - uSeed, uv.y * 15.0));
  float s2 = 1.0 - smoothstep(0.0, 0.014, abs(n2v - 0.5));
  float gate = smoothstep(0.45, 0.9, n2(uv * 45.0 + uSeed));
  float randomScr = max(s1, s2) * gate;

  float brush = brushLines(uv) * (0.45 + pBrush * uProcAmt * 1.35 + mAl * 0.75);

  return clamp(randomScr * uScr + brush * uScr * 0.75, 0.0, 1.0);
}

vec3 sharpen(vec2 uv, vec3 col){
  vec2 px = 1.0 / uImgRes;
  vec3 b = imgAt(uv + vec2(px.x, 0.0));
  b += imgAt(uv - vec2(px.x, 0.0));
  b += imgAt(uv + vec2(0.0, px.y));
  b += imgAt(uv - vec2(0.0, px.y));
  b *= 0.25;
  return clamp(col + (col - b) * uDetail * 1.8, 0.0, 1.0);
}

vec3 materialize(vec3 col, vec2 uv, float cor, float pit, float brush, float glaze, float emu, float burn){
  float l = lum(col);

  float mSteel = pick(uMat, 0.0);
  float mOx = pick(uMat, 1.0);
  float mGlass = pick(uMat, 2.0);
  float mAl = pick(uMat, 3.0);
  float mCer = pick(uMat, 4.0);

  vec3 steel = mix(col, vec3(l) * vec3(0.88, 0.91, 0.96), 0.34 * uSurface);
  vec3 ox = mix(col, vec3(l) * vec3(0.70, 0.58, 0.42), 0.52 * uSurface);
  vec3 glass = mix(col, vec3(l) * vec3(0.78, 0.90, 1.0), 0.32 * uSurface);
  vec3 aluminum = mix(col, vec3(l) * vec3(0.95, 0.96, 0.98), 0.48 * uSurface);
  vec3 ceramic = mix(col, vec3(l) * vec3(0.90, 0.88, 0.82), 0.34 * uSurface);

  col = steel * mSteel + ox * mOx + glass * mGlass + aluminum * mAl + ceramic * mCer;

  vec3 rust = vec3(0.58, 0.31, 0.12);
  vec3 deepRust = vec3(0.18, 0.08, 0.035);
  vec3 dark = vec3(0.07, 0.065, 0.06);
  vec3 whiteOx = vec3(0.86, 0.87, 0.84);
  vec3 patina = vec3(0.08, 0.45, 0.39);
  vec3 frost = vec3(0.86, 0.93, 1.0);
  vec3 ceramicBase = vec3(0.90, 0.86, 0.76);

  col = mix(col, rust, cor * (mSteel * 0.42 + mOx * 0.50));
  col = mix(col, deepRust, pit * (mSteel * 0.58 + mOx * 0.35));
  col = mix(col, whiteOx, brush * mAl * 0.26);
  col = mix(col, dark, cor * mSteel * 0.22);

  float p = smoothstep(0.52, 0.92, fbm2(uv * 16.0 - uSeed * 0.03));
  col = mix(col, patina, p * uPatina * (mSteel * 0.20 + mOx * 0.55 + mAl * 0.18));

  float f = smoothstep(0.45, 0.9, fbm2(uv * 26.0 + uSeed));
  col = mix(col, frost, f * mGlass * 0.22 * uSurface);

  col = mix(col, ceramicBase, mCer * glaze * 0.26);
  col = mix(col, vec3(0.05, 0.045, 0.04), burn * 0.50);
  col = mix(col, vec3(l) * vec3(1.05, 0.96, 0.82), emu * mOx * 0.30);

  return col;
}

// 画像を読む位置をずらす。段差の境界は元写真の明暗と低周波のうねりで乱す。
vec2 slipImage(vec2 uv){
  vec2 ratio=min(uImgRes.x,uImgRes.y)/uImgRes;
  float light=lum(imgAt(uv));
  vec2 field=uv/ratio + uSeed*.001;
  float wave=n2(field*6.0);
  vec2 cell=floor(field*vec2(16.,31.)+vec2(wave,light)*.22);
  float offset=h21(cell)-.5;
  float band=h21(vec2(floor(field.y*19.+wave*.2),3.))-.5;
  float gate=smoothstep(.29,.83,h21(cell+12.)*.62+wave*.38);
  return uv+ratio*vec2(offset*gate+.42*band, .28*gate*(h21(cell-8.)-.5))*uSlip*.094;
}

// 写真の明るい断片を露光の軌跡として重ね、暗部には色の粒を残す。
vec3 expose(vec2 p, vec3 base){
  vec2 ratio=min(uImgRes.x,uImgRes.y)/uImgRes;
  vec2 field=p/ratio+uSeed*.001;
  float phase=n2(field*8.);
  vec2 dir=normalize(vec2(1.,(h21(vec2(uSeed,2.))-.5)*.85+(phase-.5)*.3));
  vec2 stepUV=dir*ratio*(.006+.105*uDrag*uDrag)*(.45+phase);
  vec3 trail=vec3(0.),hot=vec3(0.);
  float jitter=h21(floor(field*750.))-.5;
  for(int i=0;i<13;i++){
    float t=(float(i)+jitter*.8)/12.-.33;
    vec3 sampleColor=imgAt(p+t*stepUV);
    trail+=sampleColor;
    hot+=sampleColor*smoothstep(.46,.94,lum(sampleColor));
  }
  trail/=13.;
  hot/=13.;
  vec3 c=mix(base,trail,min(1.,uDrag*1.18));
  vec2 halo=ratio*(.002+.017*uFlare);
  vec3 around=(imgAt(p+halo)+imgAt(p-halo)+imgAt(p+halo*vec2(1.,-1.))+imgAt(p-halo*vec2(1.,-1.)))*.25;
  c+=uFlare*(hot*.89+around*pow(lum(around),3.)*.61);
  float edge=length(trail-around);
  float dust=n2(field*410.)-.5;
  float tooth=n2(field*133.)-.5;
  float grain=(dust*.44+tooth*.23+jitter*.15)*(.28+edge+abs(lum(base)-.5));
  c+=uGrit*(grain+(base-around)*(.24+phase)*.5);
  return c;
}

// 拡大後の短辺を基準にして、保存時も欠損位置と色面の大きさを維持する。
vec3 decay(vec3 colour, vec2 p, vec2 uv, vec3 original){
  vec2 scale=min(uImgRes.x,uImgRes.y)/uImgRes/(1.+11.*uZoom);
  vec2 q=vUv*uImgRes/min(uImgRes.x,uImgRes.y);
  vec2 seed=vec2(uSeed*.013,uSeed*.027);
  float paper=n2(q*6.+seed);
  float l=lum(imgAt(p));

  // 元画像の階調に沿って、局所的にサンプル間隔が飛ぶ。
  if(uLoss>0.){
    float region=n2(q*12.+seed)*.47+paper*.33+.2*(1.-l);
    float failure=smoothstep(.73,.94,region+.6*uLoss);
    float stepSize=exp2(floor(1.+5.*uLoss+region*1.7))/1650.;
    vec2 pitch=stepSize*vec2(1.3,.79);
    vec2 cell=floor(q/pitch);
    vec2 delta=((cell+.5)*pitch-q)*scale;
    vec3 coarse=imgAt(p+delta);
    colour=mix(colour,coarse,failure*(.57+.38*uLoss));
  }

  // 読み飛ばした帯を別の行の色で埋める。帯ごとに複製元を変える。
  if(uDropout>0.){
    float row=floor(q.y*41.+seed.x);
    float noise=h21(vec2(row,seed.y));
    float gate=smoothstep(.88,1.,noise+.47*uDropout+.12*paper);
    float phase=h21(vec2(row,seed.x+1.));
    vec2 offset=vec2((phase-.5)*.54,(noise-.76)*.42);
    offset.y+=(row+.5-seed.x)/41.-q.y;
    vec2 donor=p+offset*scale;
    vec3 echo=mix(imgAt(donor),imgAt(donor+vec2(.023*scale.x,0.)),phase*.6);
    colour=mix(colour,echo,gate*uDropout*.95);
  }

  if(uFields+uSpill>0.){
    // 同じ近傍を色の統合と光の侵食に使い、明部の色相を保つ。
    vec3 mass=imgAt(p), light=vec3(0.);
    float weight=1., power=0.;
    vec2 direction=vec2(.82,.57236);
    for(int i=0;i<20;i++){
      float r=(float(i)+.5)/20.;
      direction=mat2(-.73737,.67549,-.67549,-.73737)*direction;
      vec2 delta=scale*direction*r;
      vec3 tap=imgAt(p+delta*(.018+.16*uFields));
      float w=1./(1.+length(tap-imgAt(p))*(9.-7.*uFields));
      mass+=tap*w;
      weight+=w;
      vec3 nearLight=imgAt(p+delta*(.018+.23*uSpill)*vec2(1.35,.79));
      float energy=smoothstep(.77-.36*uSpill,.97,lum(nearLight))*(1.-r*.75);
      power+=energy;
      light+=energy*nearLight;
    }
    mass/=weight;
    float levels=4.+30.*(1.-uFields)*(1.-uFields);
    float y=lum(mass);
    float band=floor(y*levels+.5+.13*(paper-.5))/levels;
    mass+=(band-y)*.68;
    colour=mix(colour,mass,uFields*.94);
    float fog=1.-exp(-power*uSpill*uSpill*.44);
    colour=mix(colour,light/max(.001,power)*1.18,fog);
  }
  if(uTrace>0.){
    // 輪郭の一部だけ元の座標に戻し、周辺の情報を薄くする。
    vec2 d=scale*.008;
    vec3 local=(imgAt(uv+vec2(d.x,0.))+imgAt(uv-vec2(d.x,0.))+
                imgAt(uv+vec2(0.,d.y))+imgAt(uv-vec2(0.,d.y)))*.25;
    vec3 detail=original-local;
    float edge=smoothstep(.018,.19,length(detail)) * smoothstep(.19,.67,paper);
    colour=mix(colour,original+detail*.65,uTrace*edge);
    colour+=detail*paper*uTrace*.38;
  }
  return colour;
}

void main(){
  vec2 uv = vUv;
  if(uZoom>0.)uv=mix(vec2(uPanX,uPanY),uv,1./(1.+11.*uZoom));
  vec2 wuv = warp(uv);
  if(uSlip>0.) wuv=slipImage(wuv);
  vec2 px = 1.0 / uRes;

  float pChem = pick(uProc, 3.0);
  float pMelt = pick(uProc, 4.0);
  float pGlass = pick(uProc, 5.0);
  float pBurn = pick(uProc, 6.0);
  float pEmu = pick(uProc, 7.0);
  float pCer = pick(uProc, 8.0);

  vec3 original = imgAt(uv);
  vec3 col = imgAt(wuv);
  col = sharpen(wuv, col);

  float cor = corrosion(wuv);
  float cra = cracks(wuv);
  float scr = scratches(uv);
  float pit = pitting(wuv) * (pick(uMat, 0.0) * 0.75 + pick(uProc, 2.0) * uProcAmt + pick(uMat, 1.0) * 0.35);
  float brush = brushLines(uv) * (pick(uMat, 3.0) * 0.85 + pick(uProc, 1.0) * uProcAmt);
  float emu = emulsionMask(wuv) * (pick(uMat, 1.0) * 0.45 + pChem * uProcAmt * 0.70 + pEmu * uProcAmt);
  float glaze = glazeCrackle(wuv) * (pick(uMat, 4.0) * 0.75 + pCer * uProcAmt);
  float burn = burnMask(wuv) * pBurn * uProcAmt;
  float run = solventRuns(wuv) * pMelt * uProcAmt;

  float del = smoothstep(0.58, 0.90, fbm2(wuv * 10.0 + uSeed * 0.05)) * uDelam;
  del = clamp(del + emu * 0.42 + run * 0.20, 0.0, 1.0);

  float bleach = smoothstep(0.60, 0.96, ridge2(wuv * 18.0 - uSeed * 0.04)) * uBleach;
  bleach = clamp(bleach + pChem * uProcAmt * emu * 0.45 + pBurn * burn * 0.18, 0.0, 1.0);

  // 元写真の暗部に腐食を集め、境界では乳剤が剥がれる。ゼロなら旧版の計算を維持。
  if(uReaction > 0.0){
    vec2 d = 0.004 * min(uImgRes.x,uImgRes.y) / uImgRes;
    float gx = lum(imgAt(uv+vec2(d.x,0.0))) - lum(imgAt(uv-vec2(d.x,0.0)));
    float gy = lum(imgAt(uv+vec2(0.0,d.y))) - lum(imgAt(uv-vec2(0.0,d.y)));
    float border = smoothstep(0.035,0.36,length(vec2(gx,gy)));
    float shade = 1.0-smoothstep(0.08,0.73,lum(original));
    float field = fbm2(uv*21.0 + uSeed*0.013);
    float loss = smoothstep(0.47,0.92,field*0.60+shade*0.34+border*0.48);
    cor = mix(cor,clamp(cor*(0.28+shade*1.9)+loss*uCor,0.0,1.0),uReaction);
    del = mix(del,clamp(del*(0.25+loss)+loss*(0.42+uDelam*0.58),0.0,1.0),uReaction);
    bleach = mix(bleach,clamp(bleach*(1.6-shade)+border*field*uBleach,0.0,1.0),uReaction);
  }

  float glassAmt = max(pGlass * uProcAmt, pick(uMat, 2.0) * 0.55);
  if(glassAmt > 0.001){
    vec2 ca = vec2(0.0035 * (uGlassSplit + glassAmt * 0.75), -0.0025 * (uGlassSplit + glassAmt * 0.75));
    col.r = imgAt(wuv + ca).r;
    col.b = imgAt(wuv - ca).b;
  }

  if(uDrag+uFlare+uGrit>0.) col=expose(wuv,col);
  float h = lum(imgAt(wuv)) + ridge2(wuv * 14.0 + uSeed) * uDist * 0.45 + cor * 0.35 + del * 0.25 + glaze * 0.20;
  float hx = lum(imgAt(wuv + vec2(px.x, 0.0))) + ridge2((wuv + vec2(px.x, 0.0)) * 14.0 + uSeed) * uDist * 0.45;
  float hy = lum(imgAt(wuv + vec2(0.0, px.y))) + ridge2((wuv + vec2(0.0, px.y)) * 14.0 + uSeed) * uDist * 0.45;

  vec3 nor = normalize(vec3((h - hx) * uEmb * 9.0, (h - hy) * uEmb * 9.0, 1.0));
  vec3 light = normalize(vec3(-0.5, -0.7, 1.0));

  float diff = clamp(dot(nor, light) * 0.5 + 0.5, 0.0, 1.0);
  float specPow = mix(14.0, 38.0, uEmb);
  specPow = mix(specPow, 46.0, pick(uMat, 4.0) * 0.45 + pick(uMat, 2.0) * 0.35);
  float spec = pow(max(dot(reflect(-light, nor), vec3(0.0, 0.0, 1.0)), 0.0), specPow);

  col = materialize(col, wuv, cor, pit, brush, glaze, emu, burn);
  col *= mix(0.75, 1.20, diff);

  float specAmt = 0.28 + pick(uMat, 2.0) * 0.16 + pick(uMat, 4.0) * 0.18 - pick(uMat, 1.0) * 0.10;
  col += spec * specAmt;

  float edge = smoothstep(0.10, 0.85, abs(h - hx) + abs(h - hy)) * uEdgeWear;
  col = mix(col, vec3(0.96, 0.93, 0.84), edge * 0.34);

  col = mix(col, vec3(1.0), scr * 0.22);
  col *= 1.0 - scr * 0.28;
  col *= 1.0 - cra * 0.82;
  col *= 1.0 - pit * 0.28;

  vec3 substrate = vec3(0.11, 0.105, 0.095);
  substrate = mix(substrate, vec3(0.74, 0.80, 0.86), pick(uMat, 2.0));
  substrate = mix(substrate, vec3(0.82, 0.78, 0.68), pick(uMat, 4.0));
  col = mix(col, substrate, del * 0.52);

  col = mix(col, vec3(0.92, 0.90, 0.84), bleach * 0.40);
  col = mix(col, col * vec3(1.06, 0.92, 0.72), run * 0.38);

  float gr = h21(gl_FragCoord.xy + uSeed) - 0.5;
  col += vec3(gr * uGrain * 0.15);

  float structure = clamp(uPreserve + pick(uProc, 0.0) * 0.04 - pBurn * 0.10 - pMelt * 0.08, 0.0, 0.85);
  col = mix(col, original, structure);

  if(uLoss+uFields+uSpill+uDropout+uTrace>0.) col=decay(col,wuv,uv,original);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export {vert, frag};
