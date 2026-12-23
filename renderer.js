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
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, frag],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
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
  const loc = (name) => gl.getUniformLocation(program, name);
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
  function upload(image) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.uniform2f(loc("uImgRes"), image.width, image.height);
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
    gl.uniform2f(loc("uRes"), w, h);
    gl.uniform1f(loc("uSeed"), state.seed);
    // ガラスの色収差と反射を残し、光跡だけ自動の放射状亀裂を無効化する。
    gl.uniform1f(loc("uAutoStress"), state.name === "Long Exposure" ? 0 : 1);
    gl.uniform1f(loc("uMat"), state.material);
    gl.uniform1f(loc("uProc"), state.process);
    for (const [key, [, name]] of Object.entries(controls))
      gl.uniform1f(loc(name), state[key] / 100);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    check();
  }
  return { limit, upload, draw };
}
