import { setupViewer } from "./viewer.js";
import { profiles, labels, develop, analyse, target, vary } from "./latent.js";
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
const $ = (id) => document.getElementById(id);
const canvas = document.querySelector("canvas"),
  dialog = document.querySelector("dialog");
let original = document.querySelector("img");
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
let history = [],
  analysis,
  sampling = false;
const sessions = new Map();
function framing() {
  return { zoom: state.zoom, panX: state.panX, panY: state.panY };
}
// 別のエンジンで構図が変わったとき、古い構図を Undo で復活させない。
// 構図だけの履歴は取り除き、各エンジン固有の編集はそのまま残す。
function restoreHistory(previous, crop) {
  if (!previous) return [];
  const keys = Object.keys(crop);
  if (keys.every((key) => previous.state[key] === crop[key]))
    return previous.history;
  return previous.history
    .filter((entry, i, list) => {
      const next = list[i + 1] ?? previous.state;
      return Object.keys(entry).some(
        (key) => !keys.includes(key) && entry[key] !== next[key],
      );
    })
    .map((entry) => ({ ...entry, ...crop }));
}
function switchEngine(latent) {
  if (Boolean(state.latent) === latent) return;
  const crop = framing();
  sessions.set(Boolean(state.latent), { state, history });
  const previous = sessions.get(latent);
  history = restoreHistory(previous, crop);
  if (previous) state = { ...previous.state, ...crop };
  else if (latent) state = { ...develop("Density", analysis), ...crop };
  else return apply("Lost Frame", 318.75, true);
  sync();
}
$("latent").onclick = () => switchEngine(true);
$("deconstruct").onclick = () => switchEngine(false);
function samplingMode(on) {
  sampling = on;
  $("sample").setAttribute("aria-pressed", on);
  $("sample").textContent = on ? "Cancel" : "Sample";
  canvas.classList.toggle("sampling", on);
  if (on) note("Tap a point");
  else report();
}
$("sample").onclick = () => {
  compare(false);
  samplingMode(!sampling);
};

let gpu,
  source,
  state,
  group = "Frame",
  frame,
  loading = 0,
  busy = false;
const note = (text) => ($("status").textContent = text);
const report = () =>
  note(source ? source.width + " × " + source.height : "No image");
function options(id, items) {
  $(id).replaceChildren(...items.map((item) => new Option(item, item)));
}
function refreshModes() {
  if (state.latent) {
    options("preset", Object.keys(profiles));
    $("preset").value = state.name;
    return;
  }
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
  const active = !!state.latent;
  if (sampling) samplingMode(false);
  $("sample").hidden = !active;
  $("seed").hidden = active;
  $("advanced").hidden = active;
  $("latent").setAttribute("aria-pressed", active);
  $("deconstruct").setAttribute("aria-pressed", !active);
  document
    .querySelector("aside")
    .classList.toggle("advanced", !active && advanced);
  refreshModes();
  $("material").selectedIndex = state.material ?? 0;
  $("process").selectedIndex = state.process ?? 0;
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
    ...(state.latent
      ? ["development", "p1", "p2", "p3", "p4", "zoom"]
      : advanced
        ? groups[group]
        : ["zoom", ...Object.keys(ranges()), "preserve"]
    ).map((key) => {
      const label = document.createElement("label"),
        input = document.createElement("input"),
        out = document.createElement("output");
      label.textContent = state.latent
        ? (labels[key] ?? profiles[state.name][Number(key[1]) - 1])
        : controls[key][0];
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
  if (state.latent) {
    state = {
      ...develop($("preset").value, analysis),
      ...framing(),
      development: state.development,
    };
    return sync();
  }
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
  if (state.latent) {
    vary(state, analysis);
    return sync();
  }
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
  if (state.latent) {
    state = develop(state.name, analysis);
    return sync();
  }
  apply(state.name, 318.75);
};
$("undo").onclick = () => {
  if (history.length) {
    state = history.pop();
    sync();
  }
};
function compare(on) {
  if (on && sampling) samplingMode(false);
  original.hidden = !on;
  canvas.hidden = on;
  $("compare").textContent = on ? "Back to Edit" : "Full Image";
  $("compare").setAttribute("aria-pressed", on);
}
$("compare").onclick = () => compare(original.hidden);
// 実際に表示された写真の幅と高さから、余白を除いて移動量を求める。
let pan = null;
const closeViewer = setupViewer(() => {
  if (pan || busy || !gpu || !source) return null;
  return original.hidden ? canvas : original;
});
canvas.onpointerdown = (e) => {
  if (!source || !e.isPrimary || e.button !== 0 || busy) return;
  const scale = Math.min(
    canvas.clientWidth / source.width,
    canvas.clientHeight / source.height,
  );
  if (sampling && state.latent) {
    // タップ位置から余白を除き、拡大前の画像座標へ逆変換する。
    const box = canvas.getBoundingClientRect();
    const x =
      0.5 + (e.clientX - box.left - box.width / 2) / (scale * source.width);
    const y =
      0.5 + (e.clientY - box.top - box.height / 2) / (scale * source.height);
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    const zoom = 1 + state.zoom * 0.11;
    const map = (x, pan) => x / zoom + ((1 - 1 / zoom) * pan) / 100;
    remember();
    target(state, analysis.sample(map(x, state.panX), map(y, state.panY)));
    sync();
    return;
  }
  if (!state.zoom) return;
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
function install(image, url) {
  closeViewer();
  const stats = analyse(image);
  try {
    gpu.upload(image);
  } catch (error) {
    if (source) gpu.upload(source);
    throw error;
  }
  if (original.src?.startsWith("blob:")) URL.revokeObjectURL(original.src);
  // 縮小済みキャンバスをそのまま比較表示に使い、巨大なJPEG文字列の生成を避ける。
  const view = image instanceof HTMLCanvasElement ? image : new Image();
  view.hidden = true;
  if (view instanceof HTMLImageElement) {
    view.alt = "Original";
    view.src = url;
  } else {
    view.setAttribute("aria-label", "Original");
  }
  original.replaceWith(view);
  original = view;
  source = image;
  analysis = stats;
  history.length = 0;
  sessions.clear();
  if (state.latent) state = develop(state.name, analysis);
  document.body.classList.remove("empty");
  document.querySelector("aside").inert = false;
  compare(false);
  report();
  sync();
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
    if (!gpu) return note("Graphics unavailable. Reload the page.");
    if (sampling) samplingMode(false);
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
      if (!gpu) throw Error("Graphics interrupted. Try again.");
      const w = image.naturalWidth,
        h = image.naturalHeight;
      const [x, y] = fit(w, h, gpu.limit, 13000000);
      let next = image;
      if (x !== w || y !== h) {
        next = document.createElement("canvas");
        next.width = x;
        next.height = y;
        next.getContext("2d").drawImage(image, 0, 0, x, y);
        URL.revokeObjectURL(url);
      }
      install(next, url);
    } catch (e) {
      URL.revokeObjectURL(url);
      if (token === loading) {
        note(
          e.name === "EncodingError"
            ? "Cannot read image. Try JPEG or PNG."
            : e.message,
        );
      }
    } finally {
      if (token === loading) $("save").disabled = !source || !gpu;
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
    const renderer = gpu;
    if (!renderer) throw Error("Graphics unavailable. Try again.");
    renderer.draw(sizes[$("size").selectedIndex], state);
    const blob = await new Promise((r) =>
      canvas.toBlob(r, "image/" + ext, 0.95),
    );
    if (gpu !== renderer) throw Error("Graphics interrupted. Render again.");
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
  closeViewer();
  gpu = null;
  loading++;
  cancelAnimationFrame(frame);
  $("save").disabled = true;
  note("Graphics interrupted. Waiting for recovery…");
});
canvas.addEventListener("webglcontextrestored", () => {
  try {
    gpu = createRenderer(canvas);
    if (source) gpu.upload(source);
    $("save").disabled = !source;
    report();
    preview();
  } catch (e) {
    note(e.message);
  }
});
try {
  state = develop("Density");
  sync();
  gpu = createRenderer(canvas);
  report();
} catch (e) {
  note(e.message);
  console.error(e);
}
