let cnv, sh, img, fileInput, presetSel, matSel, procSel, exportSel, statusDiv;
let seedValue = Math.random() * 10000;
let ui = {};
const MAX_SIDE = 6000;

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
uniform float uDist;
uniform float uCor;
uniform float uMelt;
uniform float uScr;
uniform float uEmb;
uniform float uGrain;
uniform float uCrack;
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

  float glassAmt = max(mGlass * 0.55, pGlass * uProcAmt);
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

void main(){
  vec2 uv = vUv;
  vec2 wuv = warp(uv);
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

  float glassAmt = max(pGlass * uProcAmt, pick(uMat, 2.0) * 0.55);
  if(glassAmt > 0.001){
    vec2 ca = vec2(0.0035 * (uGlassSplit + glassAmt * 0.75), -0.0025 * (uGlassSplit + glassAmt * 0.75));
    col.r = imgAt(wuv + ca).r;
    col.b = imgAt(wuv - ca).b;
  }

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

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

const presets = {
  "Natural Photo Plate": [28,14,6,20,38,8,6,68,34,38,4,4,6,0,4,35,"Steel","Balanced"],
  "Rusted Steel": [58,76,12,32,64,28,22,36,24,82,12,8,18,0,28,78,"Steel","Rust Bloom"],
  "Brushed Aluminum": [22,12,4,82,52,14,6,46,32,72,2,8,34,0,0,82,"Aluminum","Brushed"],
  "Broken Glass": [42,14,16,12,72,10,42,44,22,60,28,10,12,64,0,74,"Glass","Broken Glass"],
  "Chemical Print": [34,42,12,24,48,20,14,54,30,56,22,48,12,0,32,76,"Oxidized","Chemical Bloom"],
  "Solvent Melt": [38,28,72,18,54,16,10,38,22,54,18,24,8,18,10,86,"Oxidized","Solvent Melt"],
  "Burnt Plate": [36,48,8,30,60,26,16,30,18,76,10,12,20,0,8,82,"Steel","Burnt Plate"],
  "Emulsion Lift": [32,30,18,18,44,14,10,62,34,46,54,22,8,0,18,88,"Oxidized","Emulsion Lift"],
  "Ceramic Glaze": [24,12,4,18,76,10,48,50,26,64,8,6,16,0,0,82,"Ceramic","Cracked Glaze"]
};

const materials = ["Steel", "Oxidized", "Glass", "Aluminum", "Ceramic"];
const processes = ["Balanced", "Brushed", "Rust Bloom", "Chemical Bloom", "Solvent Melt", "Broken Glass", "Burnt Plate", "Emulsion Lift", "Cracked Glaze"];

function setup(){
  setAttributes("version", 1);
  cnv = createCanvas(900, 600, WEBGL);
  pixelDensity(1);
  textureMode(NORMAL);
  noStroke();
  noLoop();
  sh = createShader(vert, frag);
  buildUI();
  background(15);
}

function draw(){
  background(15);
  if(!img || !sh) return;
  renderMain();
}

function setUniforms(shaderObj, w, h){
  shaderObj.setUniform("uTex", img);
  shaderObj.setUniform("uRes", [w, h]);
  shaderObj.setUniform("uImgRes", [img.width, img.height]);
  shaderObj.setUniform("uSeed", seedValue);
  shaderObj.setUniform("uDist", val("distortion"));
  shaderObj.setUniform("uCor", val("corrosion"));
  shaderObj.setUniform("uMelt", val("melt"));
  shaderObj.setUniform("uScr", val("scratches"));
  shaderObj.setUniform("uEmb", val("emboss"));
  shaderObj.setUniform("uGrain", val("grain"));
  shaderObj.setUniform("uCrack", val("cracks"));
  shaderObj.setUniform("uPreserve", val("preserve"));
  shaderObj.setUniform("uDetail", val("detail"));
  shaderObj.setUniform("uSurface", val("surface"));
  shaderObj.setUniform("uDelam", val("delam"));
  shaderObj.setUniform("uPatina", val("patina"));
  shaderObj.setUniform("uBleach", val("bleach"));
  shaderObj.setUniform("uEdgeWear", val("edgewear"));
  shaderObj.setUniform("uGlassSplit", val("glasssplit"));
  shaderObj.setUniform("uProcAmt", val("processamt"));
  shaderObj.setUniform("uMat", matValue());
  shaderObj.setUniform("uProc", procValue());
}

function renderMain(){
  shader(sh);
  setUniforms(sh, width, height);
  fullQuadGlobal();
  resetShader();
}

function fullQuadGlobal(){
  beginShape(TRIANGLE_STRIP);
  vertex(-1, -1, 0, 0, 1);
  vertex( 1, -1, 0, 1, 1);
  vertex(-1,  1, 0, 0, 0);
  vertex( 1,  1, 0, 1, 0);
  endShape();
}

function fullQuadPg(pg){
  pg.beginShape(TRIANGLE_STRIP);
  pg.vertex(-1, -1, 0, 0, 1);
  pg.vertex( 1, -1, 0, 1, 1);
  pg.vertex(-1,  1, 0, 0, 0);
  pg.vertex( 1,  1, 0, 1, 0);
  pg.endShape();
}

function buildUI(){
  const panel = createDiv("").class("panel");
  createDiv("Surface Processor").class("title").parent(panel);

  const rf = createDiv("").class("row").parent(panel);
  createElement("label", "Image").parent(rf);
  fileInput = createFileInput(handleFile);
  fileInput.parent(rf);

  const rp = createDiv("").class("row").parent(panel);
  createElement("label", "Preset").parent(rp);
  presetSel = createSelect();
  presetSel.parent(rp);
  Object.keys(presets).forEach(k => presetSel.option(k));
  presetSel.changed(() => applyPreset(presetSel.value()));

  const rm = createDiv("").class("row").parent(panel);
  createElement("label", "Material").parent(rm);
  matSel = createSelect();
  matSel.parent(rm);
  materials.forEach(m => matSel.option(m));
  matSel.changed(renderNow);

  const rpr = createDiv("").class("row").parent(panel);
  createElement("label", "Process").parent(rpr);
  procSel = createSelect();
  procSel.parent(rpr);
  processes.forEach(p => procSel.option(p));
  procSel.changed(renderNow);

  const re = createDiv("").class("row").parent(panel);
  createElement("label", "Export Scale").parent(re);
  exportSel = createSelect();
  exportSel.parent(re);
  ["1x","1.5x","2x","3x","4x"].forEach(s => exportSel.option(s));
  exportSel.selected("2x");

  addSlider(panel, "processamt", "Process Amount", 0, 100, 60);
  addSlider(panel, "preserve", "Photo Preserve", 0, 100, 42);
  addSlider(panel, "detail", "Local Detail", 0, 100, 28);
  addSlider(panel, "surface", "Surface Mix", 0, 100, 60);
  addSlider(panel, "distortion", "Distortion", 0, 100, 42);
  addSlider(panel, "corrosion", "Corrosion", 0, 100, 28);
  addSlider(panel, "melt", "Melt", 0, 100, 18);
  addSlider(panel, "scratches", "Scratches", 0, 100, 34);
  addSlider(panel, "emboss", "Emboss", 0, 100, 58);
  addSlider(panel, "grain", "Grain", 0, 100, 18);
  addSlider(panel, "cracks", "Cracks", 0, 100, 16);
  addSlider(panel, "delam", "Delamination", 0, 100, 12);
  addSlider(panel, "patina", "Patina", 0, 100, 8);
  addSlider(panel, "bleach", "Bleach", 0, 100, 10);
  addSlider(panel, "edgewear", "Edge Wear", 0, 100, 18);
  addSlider(panel, "glasssplit", "Glass Split", 0, 100, 0);

  addButton(panel, "Render", renderNow);
  addButton(panel, "Randomize", () => {
    seedValue = random(100000);
    renderNow();
  });
  addButton(panel, "Save Preview PNG", () => {
    if(img) saveCanvas("surface_preview_" + Date.now(), "png");
  });
  addButton(panel, "Export High-Res PNG", exportHighRes);

  statusDiv = createDiv("").class("status").parent(panel);
  status("No image loaded");

  applyPreset("Natural Photo Plate");
}

function addSlider(parent, key, label, min, max, start){
  const r = createDiv("").class("row").parent(parent);
  const lab = createElement("label", label);
  lab.parent(r);
  const span = createSpan(start);
  span.class("value");
  span.parent(lab);
  ui[key] = createSlider(min, max, start, 1);
  ui[key].parent(r);
  ui[key].input(() => span.html(ui[key].value()));
  ui[key].changed(renderNow);
  ui[key + "_value"] = span;
}

function addButton(parent, label, fn){
  const r = createDiv("").class("row").parent(parent);
  const b = createButton(label);
  b.parent(r);
  b.mousePressed(fn);
}

function handleFile(file){
  if(file.type !== "image") return;
  loadImage(file.data, loaded => {
    img = fitImageToGpu(loaded);
    resizeCanvas(img.width, img.height);
    pixelDensity(1);
    textureMode(NORMAL);
    sh = createShader(vert, frag);
    status(img.width + " × " + img.height);
    renderNow();
  });
}

function fitImageToGpu(src){
  const gl = drawingContext;
  const gpuMax = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const maxSide = min(MAX_SIDE, gpuMax);
  const side = max(src.width, src.height);
  if(side <= maxSide) return src;

  const s = maxSide / side;
  const w = floor(src.width * s);
  const h = floor(src.height * s);
  const pg = createGraphics(w, h);
  pg.pixelDensity(1);
  pg.image(src, 0, 0, w, h);
  const out = pg.get();
  pg.remove();
  return out;
}

function applyPreset(name){
  if(!ui.distortion || !matSel || !procSel) return;
  const p = presets[name];

  setv("distortion", p[0]);
  setv("corrosion", p[1]);
  setv("melt", p[2]);
  setv("scratches", p[3]);
  setv("emboss", p[4]);
  setv("grain", p[5]);
  setv("cracks", p[6]);
  setv("preserve", p[7]);
  setv("detail", p[8]);
  setv("surface", p[9]);
  setv("delam", p[10]);
  setv("bleach", p[11]);
  setv("edgewear", p[12]);
  setv("glasssplit", p[13]);
  setv("patina", p[14]);
  setv("processamt", p[15]);
  matSel.selected(p[16]);
  procSel.selected(p[17]);

  renderNow();
}

function setv(key, n){
  ui[key].value(n);
  ui[key + "_value"].html(n);
}

function renderNow(){
  if(img) redraw();
}

function val(key){
  return ui[key].value() / 100;
}

function matValue(){
  const m = matSel.value();
  if(m === "Steel") return 0.0;
  if(m === "Oxidized") return 1.0;
  if(m === "Glass") return 2.0;
  if(m === "Aluminum") return 3.0;
  return 4.0;
}

function procValue(){
  const p = procSel.value();
  if(p === "Balanced") return 0.0;
  if(p === "Brushed") return 1.0;
  if(p === "Rust Bloom") return 2.0;
  if(p === "Chemical Bloom") return 3.0;
  if(p === "Solvent Melt") return 4.0;
  if(p === "Broken Glass") return 5.0;
  if(p === "Burnt Plate") return 6.0;
  if(p === "Emulsion Lift") return 7.0;
  return 8.0;
}

function exportScale(){
  return parseFloat(exportSel.value().replace("x",""));
}

function exportHighRes(){
  if(!img) return;

  const s = exportScale();
  const gl = drawingContext;
  const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const maxRb = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
  const limit = min(MAX_SIDE, maxTex, maxRb);

  let ew = floor(width * s);
  let eh = floor(height * s);
  const side = max(ew, eh);

  if(side > limit){
    const k = limit / side;
    ew = floor(ew * k);
    eh = floor(eh * k);
  }

  status("Exporting " + ew + " × " + eh);

  const pg = createGraphics(ew, eh, WEBGL);
  pg.pixelDensity(1);
  pg.textureMode(NORMAL);
  pg.noStroke();

  const exSh = pg.createShader(vert, frag);
  pg.shader(exSh);
  setUniforms(exSh, ew, eh);
  fullQuadPg(pg);
  pg.resetShader();

  save(pg, "surface_export_" + ew + "x" + eh + "_" + Date.now() + ".png");

  pg.remove();
  status(img.width + " × " + img.height + " / exported " + ew + " × " + eh);
}

function status(txt){
  if(statusDiv) statusDiv.html(txt);
}