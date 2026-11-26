window.createSnowSurface = function createSnowSurface(ctx, width, height, sites, night) {
  const scaleX = ctx.canvas.width / width;
  const scaleY = ctx.canvas.height / height;
  function layer(alpha) {
    const canvas = document.createElement("canvas");
    canvas.width = ctx.canvas.width;
    canvas.height = ctx.canvas.height;
    const context = canvas.getContext("2d", { alpha });
    context.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    context.textAlign = "center";
    context.textBaseline = "middle";
    return context;
  }

  const base = layer(false);
  const foreground = layer(true);
  const resting = layer(false);
  const grains = [];
  const cellSize = 32;
  const columns = Math.ceil(width / cellSize);
  const rows = Math.ceil(height / cellSize);
  const cells = Array.from({ length: columns * rows }, () => []);
  const column = x => Math.min(columns - 1, Math.max(0, Math.floor(x / cellSize)));
  const row = y => Math.min(rows - 1, Math.max(0, Math.floor(y / cellSize)));
  let padding = 0;
  let impacts = [];

  function paint(context, grain, dx = 0, dy = 0) {
    context.font = grain.font;
    context.fillStyle = grain.color;
    context.fillText(grain.glyph, grain.x + dx, grain.y + dy);
  }

  window.drawSnowfield(base, width, height, sites, night, {
    foreground,
    onGrain(glyph, x, y, font, color) {
      const grain = { glyph, x, y, font, color, order: grains.length, dx: 0, dy: 0 };
      grains.push(grain);
      cells[row(y) * columns + column(x)].push(grain);
      const ink = base.measureText(glyph);
      padding = Math.max(padding, ink.actualBoundingBoxLeft, ink.actualBoundingBoxRight,
        ink.actualBoundingBoxAscent, ink.actualBoundingBoxDescent);
    },
  });
  padding = Math.ceil(padding) + 5;
  resting.drawImage(base.canvas, 0, 0, width, height);
  for (const grain of grains) paint(resting, grain);
  resting.drawImage(foreground.canvas, 0, 0, width, height);

  function land(x, y, depth, speed, time) {
    const radius = 10 + 8 * depth;
    const strength = Math.min(3.3, 1.05 + depth + speed * 0.035);
    const left = Math.floor((x - radius - padding) * scaleX) / scaleX;
    const top = Math.floor((y - radius - padding) * scaleY) / scaleY;
    const right = Math.ceil((x + radius + padding) * scaleX) / scaleX;
    const bottom = Math.ceil((y + radius + padding) * scaleY) / scaleY;
    const nearby = [];
    const pushes = [];
    for (let cy = row(top - padding); cy <= row(bottom + padding); cy++) {
      for (let cx = column(left - padding); cx <= column(right + padding); cx++) {
        for (const grain of cells[cy * columns + cx]) {
          if (grain.x < left - padding || grain.x > right + padding ||
              grain.y < top - padding || grain.y > bottom + padding) continue;
          nearby.push(grain);
          const nx = (grain.x - x) / radius;
          const ny = (grain.y - y) / (radius * 0.76);
          const distance = Math.hypot(nx, ny);
          if (distance >= 1) continue;
          const pressure = strength * (1 - distance * distance) ** 2;
          pushes.push({ grain, dx: pressure * nx * 2.8, dy: pressure * (1 - 1.55 * distance + ny * 0.45) });
        }
      }
    }
    if (pushes.length) impacts.push({ left, top, right, bottom, nearby, pushes, time });
  }

  function draw(time) {
    ctx.drawImage(resting.canvas, 0, 0, width, height);
    impacts = impacts.filter(impact => time - impact.time < 0.64);
    if (!impacts.length) return;
    const repaint = new Set();
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.beginPath();
    for (const impact of impacts) {
      const age = time - impact.time;
      const weight = age < 0.08 ? Math.sin(age / 0.08 * Math.PI / 2)
        : (1 + Math.cos((age - 0.08) / 0.56 * Math.PI)) * 0.5;
      ctx.rect(impact.left, impact.top, impact.right - impact.left, impact.bottom - impact.top);
      for (const grain of impact.nearby) repaint.add(grain);
      for (const { grain, dx, dy } of impact.pushes) {
        grain.dx += dx * weight;
        grain.dy += dy * weight;
      }
    }
    ctx.clip();
    ctx.drawImage(base.canvas, 0, 0, width, height);
    for (const grain of Array.from(repaint).sort((a, b) => a.order - b.order)) {
      const limit = Math.max(1, Math.hypot(grain.dx, grain.dy) / 3.4);
      paint(ctx, grain, grain.dx / limit, grain.dy / limit);
      grain.dx = grain.dy = 0;
    }
    ctx.drawImage(foreground.canvas, 0, 0, width, height);
    ctx.restore();
  }

  return { land, draw };
};
