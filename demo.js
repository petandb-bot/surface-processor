// 起動時の試し刷り用に、霧の山並みを固定シードで生成する。
export function demo() {
  const c = document.createElement("canvas");
  c.width = 1200;
  c.height = 900;
  const g = c.getContext("2d");
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sky = g.createLinearGradient(0, 0, 0, 620);
  sky.addColorStop(0, "#829596");
  sky.addColorStop(1, "#f9d9ab");
  g.fillStyle = sky;
  g.fillRect(0, 0, 1200, 900);
  g.fillStyle = "#ff692f";
  g.beginPath();
  g.arc(820, 310, 133, 0, 7);
  g.fill();
  for (let i = 0; i < 8; i++) {
    const y = 390 + i * 67;
    const mist = g.createLinearGradient(0, y - 65, 0, y + 125);
    mist.addColorStop(0, "hsl(186,20%," + (49 - i * 6) + "%)");
    mist.addColorStop(1, i < 6 ? "#d6cbbb" : "#102223");
    g.fillStyle = mist;
    g.beginPath();
    g.moveTo(0, 900);
    const waves = Array.from({ length: 10 }, (_, j) => [
      rand() * 7,
      ((1.65 + rand()) * 2 ** j) / 600,
      81 * 0.56 ** j,
    ]);
    for (let x = 0; x <= 1200; x++) {
      const v = waves.reduce(
        (sum, [p, f, a]) => sum + a * Math.sin(x * f + p),
        y,
      );
      g.lineTo(x, v - rand() ** 4 * i * 2);
    }
    g.lineTo(1200, 900);
    g.fill();
  }
  const im = g.getImageData(0, 0, 1200, 900);
  for (let i = 0; i < im.data.length; i += 4) {
    const n = (rand() - 0.5) * 20;
    for (let j = 0; j < 3; j++) im.data[i + j] += n;
  }
  g.putImageData(im, 0, 0);
  return c;
}
