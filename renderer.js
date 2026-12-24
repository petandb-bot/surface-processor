import { latentFrag, profiles } from "./latent.js";
import { vert, frag } from "./shader.js";
import { controls } from "./settings.js";

export function createRenderer(canvas) {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    depth: false,
    antialias: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) throw Error("WebGL unavailable. Enable graphics acceleration.");
  const limit = Math.min(
    6000,
    gl.getParameter(gl.MAX_TEXTURE_SIZE),
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    ...gl.getParameter(gl.MAX_VIEWPORT_DIMS),
  );
  function link(fragment) {
    const program = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vert],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.bindAttribLocation(program, 0, "aPosition");
    gl.bindAttribLocation(program, 1, "aTexCoord");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program));
    return program;
  }
  // 同じテクスチャと頂点バッファを共有し、シェーダーだけを切り替える。
  const latent = link(latentFrag);
  let legacy;
  let program = latent;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 0, 1, 1, -1, 1, 1, -1, 1, 0, 0, 1, 1, 1, 0]),
    gl.STATIC_DRAW,
  );
  for (const [name, offset] of [
    ["aPosition", 0],
    ["aTexCoord", 8],
  ]) {
    const loc = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 16, offset);
  }
  // 操作中の毎フレームの再検索を避ける。コンテキスト再作成時には自動的に破棄される。
  const locations = new Map();
  function loc(name) {
    if (!locations.has(program)) locations.set(program, new Map());
    const cache = locations.get(program);
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));
    return cache.get(name);
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
  gl.uniform1i(loc("uTex"), 0);
  function check() {
    if (gl.isContextLost() || gl.getError())
      throw Error("GPU error. Try a smaller image.");
  }
  let dimensions;
  function upload(image) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    dimensions = [image.width, image.height];
    check();
  }
  function draw([w, h], state) {
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h)
      throw Error("Reduce output size.");
    gl.viewport(0, 0, w, h);
    program = state.latent ? latent : (legacy ??= link(frag));
    gl.useProgram(program);
    gl.uniform2f(loc("uImgRes"), ...dimensions);
    if (state.latent) {
      gl.uniform3f(
        loc("crop"),
        state.zoom / 100,
        state.panX / 100,
        state.panY / 100,
      );
      gl.uniform4f(
        loc("params"),
        state.p1 / 100,
        state.p2 / 100,
        state.p3 / 100,
        state.p4 / 100,
      );
      gl.uniform1f(loc("amount"), state.development / 100);
      gl.uniform1i(loc("mode"), Object.keys(profiles).indexOf(state.name));
    } else {
      gl.uniform2f(loc("uRes"), w, h);
      gl.uniform1f(loc("uSeed"), state.seed);
      // ガラスの色収差と反射を残し、光跡だけ自動の放射状亀裂を無効化する。
      gl.uniform1f(loc("uAutoStress"), state.name === "Long Exposure" ? 0 : 1);
      gl.uniform1f(loc("uMat"), state.material);
      gl.uniform1f(loc("uProc"), state.process);
      for (const [key, [, name]] of Object.entries(controls))
        gl.uniform1f(loc(name), state[key] / 100);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    check();
  }
  return { limit, upload, draw };
}
