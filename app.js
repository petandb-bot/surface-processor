import { createRenderer } from "./renderer.js";
import {
  neutralFrame,
  studies,
  cleanSignal,
  frames,
  presets,
  materials,
  processes,
  controls,
} from "./settings.js";
import { demo } from "./demo.js";
const $ = (id) => document.getElementById(id);
const canvas = document.querySelector("canvas"),
  original = document.querySelector("img"),
  dialog = document.querySelector("dialog");
const groups = {
  Frame: ["zoom", "slip", "drag", "flare", "grit", "panX", "panY"],
  Signal: Object.keys(cleanSignal),
  Mix: ["reaction", "processamt", "preserve", "surface", "detail"],
  Wear: [
    "corrosion",
    "cracks",
    "scratches",
    "edgewear",
    "delam",
    "patina",
    "bleach",
    "melt",
  ],
  Optics: ["emboss", "distortion", "grain", "glasssplit"],
};
// 通常画面で見せる調整と乱数の幅を同じ定義で管理。先頭は各モードの主効果。
const modes = {
  "Lost Frame": [
    "Fragment",
    { slip: [42, 95], distortion: [21, 64], drag: [18, 67], flare: [25, 77] },
  ],
  "Long Exposure": [
    "Light trails",
    { drag: [76, 100], flare: [50, 94], spill: [12, 61], grain: [7, 36] },
  ],
  "Last Detail": [
    "Resolution loss",
    { loss: [72, 100], grit: [12, 54], trace: [23, 80], slip: [6, 42] },
  ],
  "Distant Colour": [
    "Colour fields",
    { fields: [82, 100], trace: [5, 72], distortion: [6, 43], grain: [5, 41] },
  ],
  "Missing Lines": [
    "Dropout",
    { dropout: [73, 100], loss: [13, 63], slip: [7, 51], trace: [8, 61] },
  ],
  "Rusted Steel": [
    "Corrosion",
    {
      corrosion: [61, 100],
      emboss: [33, 84],
      patina: [12, 72],
      reaction: [14, 84],
    },
  ],
};
let advanced = false;
const history = [];
let gpu,
  source,
  state,
  group = "Frame",
  frame,
  loading = 0,
  busy = false,
  isDemo = true;
const note = (text) => ($("status").textContent = text);
const report = () =>
  note((isDemo ? "Demo · " : "") + source.width + " × " + source.height);
function options(id, items) {
  $(id).replaceChildren(...items.map((item) => new Option(item, item)));
}
function refreshModes() {
  const names = advanced ? Object.keys(presets) : Object.keys(modes);
  if (!names.includes(state.name)) names.unshift(state.name);
  $("preset").replaceChildren(
    ...names.map(
      (name) =>
        new Option(
          advanced
            ? name
            : modes[name]
              ? name + " · " + modes[name][0]
              : name + " · Custom",
          name,
        ),
    ),
  );
  $("preset").value = state.name;
}
options("material", materials);
options("process", processes);

function fit(w, h, limit, area = Infinity) {
  const k = Math.min(1, limit / Math.max(w, h), Math.sqrt(area / (w * h)));
  return [w, h].map((x) => Math.max(1, Math.round(x * k)));
}
function preview(fast = false) {
  if (!original.hidden) compare(false);
  cancelAnimationFrame(frame);
  if (!gpu || busy || !source) return;
  frame = requestAnimationFrame(() => {
    try {
      gpu.draw(fit(source.width, source.height, fast ? 768 : 1440), state);
    } catch (e) {
      note(e.message);
    }
  });
}
function remember() {
  if (history.length >= 50) history.shift();
  history.push({ ...state });
  $("undo").disabled = false;
}
function apply(name, seed = state?.seed ?? 318.75, keepCrop = false) {
  const crop = keepCrop
    ? { zoom: state.zoom, panX: state.panX, panY: state.panY }
    : advanced
      ? {}
      : { zoom: 0, panX: 50, panY: 50 };
  const p = presets[name];
  state = {
    name,
    seed,
    material: materials.indexOf(p[16]),
    process: processes.indexOf(p[17]),
  };
  Object.keys(controls)
    .slice(0, 16)
    .forEach((key, i) => (state[key] = p[i]));
  state.reaction = 0;
  // 光跡の初期状態では細かな亀裂も消す。詳細画面で手動調整は可能。
  if (name === "Long Exposure") state.cracks = 0;
  const { base = name, ...overrides } = studies[name] ?? {};
  Object.assign(
    state,
    neutralFrame,
    cleanSignal,
    frames[base],
    overrides,
    crop,
  );
  group = studies[name] ? "Signal" : frames[name] ? "Frame" : "Mix";
  sync();
}
function sync() {
  refreshModes();
  $("material").selectedIndex = state.material;
  $("process").selectedIndex = state.process;
  $("undo").disabled = !history.length;
  renderControls();
  preview();
}
function display(key) {
  return key === "zoom"
    ? (1 + state.zoom * 0.11).toFixed(2) + "×"
    : Math.round(state[key]);
}
function renderControls() {
  for (const b of document.querySelectorAll("nav button"))
    b.setAttribute("aria-pressed", b.textContent === group);
  $("sliders").replaceChildren(
    ...(advanced
      ? groups[group]
      : ["zoom", ...Object.keys(ranges()), "preserve"]
    ).map((key) => {
      const label = document.createElement("label"),
        input = document.createElement("input"),
        out = document.createElement("output");
      label.textContent = controls[key][0];
      label.append(out, input);
      input.type = "range";
      input.value = state[key];
      out.value = display(key);
      input.id = key;
      let changing = false;
      input.oninput = () => {
        if (!changing) remember();
        changing = true;
        state[key] = +input.value;
        out.value = display(key);
        preview(true);
      };
      input.onchange = () => {
        changing = false;
        preview();
      };
      return label;
    }),
  );
}
for (const name of Object.keys(groups)) {
  const b = document.createElement("button");
  b.textContent = name;
  b.onclick = () => {
    group = name;
    renderControls();
    document.querySelector("aside").scrollTop = 0;
  };
  document.querySelector("nav").append(b);
}
$("preset").onchange = () => {
  remember();
  apply($("preset").value, state.seed, !advanced);
};
for (const id of ["material", "process"])
  $(id).onchange = () => {
    remember();
    state[id] = $(id).selectedIndex;
    preview();
  };
// 詳細設定を閉じても加工中の値を保持する。
function ranges() {
  return (
    modes[state.name]?.[1] ?? {
      distortion: [12, 56],
      grain: [4, 36],
      emboss: [9, 66],
      reaction: [5, 69],
    }
  );
}
$("advanced").onclick = () => {
  advanced = !advanced;
  document.querySelector("aside").classList.toggle("advanced", advanced);
  $("advanced").textContent = advanced ? "Simple" : "Advanced";
  $("advanced").setAttribute("aria-expanded", advanced);
  refreshModes();
  renderControls();
};
$("random").onclick = () => {
  remember();
  state.seed = Math.random() * 10000;
  for (const [key, [min, max]] of Object.entries(ranges())) {
    state[key] = min + Math.floor(Math.random() * (max - min + 1));
  }
  sync();
};
$("seed").onclick = () => {
  remember();
  state.seed = Math.random() * 10000;
  preview();
};
$("reset").onclick = () => {
  remember();
  apply(state.name, 318.75);
};
$("undo").onclick = () => {
  if (history.length) {
    state = history.pop();
    sync();
  }
};
function compare(on) {
  original.hidden = !on;
  canvas.hidden = on;
  $("compare").textContent = on ? "Back to Edit" : "Full Image";
  $("compare").setAttribute("aria-pressed", on);
}
$("compare").onclick = () => compare(original.hidden);
// 実際に表示された写真の幅と高さから、余白を除いて移動量を求める。
let pan = null;
canvas.onpointerdown = (e) => {
  if (!source || !state.zoom || !e.isPrimary || e.button !== 0 || busy) return;
  const scale = Math.min(
    canvas.clientWidth / source.width,
    canvas.clientHeight / source.height,
  );
  const factor = 100 / (scale * state.zoom * 0.11);
  pan = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    a: state.panX,
    b: state.panY,
    dx: factor / source.width,
    dy: factor / source.height,
  };
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (!pan || pan.id !== e.pointerId) return;
  const dx = e.clientX - pan.x,
    dy = e.clientY - pan.y;
  if (!pan.moved) {
    if (Math.hypot(dx, dy) < 2) return;
    remember();
    pan.moved = true;
  }
  const clamp = (x) => Math.max(0, Math.min(100, x));
  state.panX = clamp(pan.a - dx * pan.dx);
  state.panY = clamp(pan.b - dy * pan.dy);
  for (const key of ["panX", "panY"])
    if ($(key)) {
      $(key).value = state[key];
      $(key).previousElementSibling.value = Math.round(state[key]);
    }
  preview(true);
};
canvas.onlostpointercapture = (e) => {
  if (pan?.id === e.pointerId) {
    pan = null;
    preview();
  }
};
function install(image, url, demoMode) {
  gpu.upload(image);
  if (original.src.startsWith("blob:")) URL.revokeObjectURL(original.src);
  original.src = url;
  source = image;
  isDemo = demoMode;
  compare(false);
  report();
  preview();
}
for (const [button, id] of [
  ["camera", "capture"],
  ["import", "file"],
]) {
  $(button).onclick = () => $(id).click();
  $(id).onchange = async () => {
    const file = $(id).files[0];
    $(id).value = "";
    if (!file) return;
    const token = ++loading;
    let url = URL.createObjectURL(file);
    note("Loading…");
    $("save").disabled = true;
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (token !== loading) {
        URL.revokeObjectURL(url);
        return;
      }
      const w = image.naturalWidth,
        h = image.naturalHeight;
      const [x, y] = fit(w, h, gpu.limit, 13000000);
      let next = image;
      if (x !== w || y !== h) {
        next = document.createElement("canvas");
        next.width = x;
        next.height = y;
        next.getContext("2d").drawImage(image, 0, 0, x, y);
        // 比較用の原画も縮小し、巨大なデコード画像を保持しない。
        URL.revokeObjectURL(url);
        url = next.toDataURL("image/jpeg", 0.98);
      }
      install(next, url, false);
    } catch (e) {
      URL.revokeObjectURL(url);
      if (token === loading) {
        note(
          e.name === "EncodingError"
            ? "Cannot read image. Try JPEG or PNG."
            : e.message,
        );
        if (source && gpu) gpu.upload(source);
      }
    } finally {
      if (token === loading) $("save").disabled = false;
    }
  };
}
let sizes, output;
function clearOutput() {
  if (output) URL.revokeObjectURL($("download").href);
  output = null;
  $("download").removeAttribute("href");
  $("result").hidden = true;
  $("prepare").hidden = false;
  $("message").textContent = "";
}
dialog.onclose = clearOutput;
dialog.oncancel = (e) => {
  if (busy) e.preventDefault();
};
$("size").onchange = $("format").onchange = clearOutput;
$("save").onclick = () => {
  if (!source || !gpu) return;
  compare(false);
  const w = source.width,
    h = source.height;
  const side = Math.max(w, h);
  sizes = [...new Set([side, 2048, 1440, 960].filter((n) => n <= side))].map(
    (n) => fit(w, h, n),
  );
  for (const scale of [1.5, 2, 3, 4]) {
    const x = Math.floor(w * scale),
      y = Math.floor(h * scale);
    if (Math.max(x, y) <= gpu.limit && x * y <= 13000000) sizes.push([x, y]);
  }
  options(
    "size",
    sizes.map(([x, y]) => x + " × " + y + (x > w ? " · Upscale" : "")),
  );
  dialog.showModal();
};
// 同一の描画バッファを一時的に出力解像度に切り替え、失敗時もプレビューに戻す。
$("prepare").onclick = async () => {
  busy = true;
  cancelAnimationFrame(frame);
  dialog.querySelectorAll("select,button").forEach((b) => (b.disabled = true));
  $("message").textContent = "Rendering…";
  try {
    await new Promise((r) => setTimeout(r, 40));
    const ext = $("format").value;
    gpu.draw(sizes[$("size").selectedIndex], state);
    const blob = await new Promise((r) =>
      canvas.toBlob(r, "image/" + ext, 0.95),
    );
    if (!blob) throw Error("Encoding failed. Try a smaller size.");
    output = new File([blob], "surface-" + Date.now() + "." + ext, {
      type: blob.type,
    });
    $("download").href = URL.createObjectURL(output);
    $("download").download = output.name;
    $("result").hidden = false;
    $("prepare").hidden = true;
    $("share").hidden = !navigator.canShare?.({ files: [output] });
    $("message").textContent = (blob.size / 1e6).toFixed(2) + " MB";
  } catch (e) {
    $("message").textContent = e.message;
  } finally {
    dialog
      .querySelectorAll("select,button")
      .forEach((b) => (b.disabled = false));
    busy = false;
    preview();
  }
};
$("share").onclick = async () => {
  try {
    await navigator.share({ files: [output] });
  } catch (e) {
    if (e.name !== "AbortError")
      $("message").textContent = "Sharing unavailable. Use Download.";
  }
};
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  gpu = null;
  note("Graphics interrupted. Waiting for recovery…");
});
canvas.addEventListener("webglcontextrestored", () => {
  try {
    gpu = createRenderer(canvas);
    gpu.upload(source);
    report();
    preview();
  } catch (e) {
    note(e.message);
  }
});
try {
  apply(Object.keys(presets)[0]);
  gpu = createRenderer(canvas);
  const sample = demo();
  install(sample, sample.toDataURL("image/jpeg", 0.96), true);
} catch (e) {
  note(e.message);
  console.error(e);
}
