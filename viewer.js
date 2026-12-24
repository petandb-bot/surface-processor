// 編集中の画像をそのまま表示し、確認用の拡大と移動は CSS 内で完結させる。
export function setupViewer(getImage) {
  const stage = document.getElementById("stage");
  const overlay = document.getElementById("viewer");
  const expand = document.getElementById("expand");
  const exit = document.getElementById("closePreview");
  const background = document.querySelectorAll("header, footer, aside");
  const pointers = new Map();
  let image, scale, x, y, tap, previousTap;

  function reset() {
    pointers.clear();
    tap = previousTap = null;
    scale = 1;
    x = y = 0;
    overlay.classList.remove("magnified");
    image.style.removeProperty("transform");
  }
  function close() {
    if (!image) return;
    reset();
    image = null;
    overlay.hidden = true;
    stage.classList.remove("inspecting");
    background.forEach(el => el.inert = false);
    expand.focus({ preventScroll: true });
  }
  expand.onclick = () => {
    image = getImage();
    if (!image) return;
    reset();
    stage.classList.add("inspecting");
    overlay.hidden = false;
    background.forEach(el => el.inert = true);
    exit.focus({ preventScroll: true });
  };
  exit.onclick = close;
  window.addEventListener("keydown", e => {
    if (image && e.key === "Escape") close();
  });
  // 回転後も全体が見える状態から再開する。
  window.addEventListener("resize", () => { if (image) reset(); });

  const distance = (a, b) => Math.hypot(a.x-b.x, a.y-b.y);
  function gesture() {
    const [a,b] = pointers.values();
    return b ? {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:distance(a,b)} : a;
  }
  function transform(from, to, zoom) {
    const w = stage.clientWidth, h = stage.clientHeight;
    const iw = image.naturalWidth || image.width;
    const ih = image.naturalHeight || image.height;
    if (!iw || !ih) return;
    const ratio = zoom / scale;
    const fit = Math.min(w/iw, h/ih) * zoom;
    // object-fit: contain の余白を除き、指の中心にある点を固定して拡大する。
    function shift(offset, start, end, viewport, size) {
      const limit = Math.max(0, (size*fit-viewport)/2);
      const next = end-viewport/2-(start-viewport/2-offset)*ratio;
      return Math.max(-limit, Math.min(limit, next));
    }
    x = shift(x,from.x,to.x,w,iw);
    y = shift(y,from.y,to.y,h,ih);
    scale = zoom;
    image.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    overlay.classList.toggle("magnified", scale > 1);
  }
  overlay.onpointerdown = e => {
    if (e.target !== overlay || e.button !== 0 || pointers.size >= 2) return;
    overlay.setPointerCapture(e.pointerId);
    const point = {x:e.clientX,y:e.clientY,time:e.timeStamp};
    pointers.set(e.pointerId,point);
    tap = pointers.size === 1 ? point : null;
    if (!tap) previousTap = null;
  };
  overlay.onpointermove = e => {
    if (!pointers.has(e.pointerId)) return;
    const from = gesture();
    const point = {x:e.clientX,y:e.clientY};
    if (tap && distance(tap,point)>7) tap = previousTap = null;
    pointers.set(e.pointerId,point);
    const to = gesture();
    const zoom = from.span ? scale*to.span/from.span : scale;
    transform(from,to,Math.max(1,Math.min(5,zoom)));
  };
  overlay.onpointerup = e => {
    if (!pointers.delete(e.pointerId) || !tap || e.timeStamp-tap.time>300) return;
    if (previousTap && tap.time-previousTap.time<350 && distance(previousTap,tap)<32) {
      transform(tap,tap,scale>1?1:2.5);
      previousTap = null;
    } else previousTap = tap;
    tap = null;
  };
  overlay.onpointercancel = overlay.onlostpointercapture = e => {
    if (pointers.delete(e.pointerId)) tap = previousTap = null;
  };
  return close;
}
