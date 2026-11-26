window.drawBullfinch = (() => {
  const plumage = {
    h: ["#808a95", "#98afc4", "o", "%", "x"],
    k: ["#525965", "#667381", "%", "#", "o"],
    K: ["#373c46", "#383b40", "@", "#", "%"],
    s: ["#a2a5a9", "#a8b8c7", "o", "%", "x"],
    m: ["#818691", "#8090a2", "%", "o", "#"],
    r: ["#d45043", "#c93e46", "%", "@", "#"],
    R: ["#f16c59", "#ed555b", "o", "@", "%"],
    c: ["#ef8973", "#f18079", "o", "%", "*"],
    p: ["#c4b3a8", "#b7afaf", "%", "x", "o"],
    w: ["#efebe1", "#e7f3ff", "+", "#", "x"],
    a: ["#c9cccf", "#c3d9e9", "x", "+", "%"],
    b: ["#7a7b7e", "#88949d", "#", "x", "%"],
    e: ["#ffebcd", "#f7fcff", "o"],
  };

  function feathers(pattern, left, top, stepX = 4.2, stepY = 4.5) {
    return pattern.flatMap((row, rowIndex) =>
      Array.from(row, (tone, column) => {
        if (tone === " ") return null;
        const [color, nightColor, ...letters] = plumage[tone];
        return {
          x: left + column * stepX,
          y: top + rowIndex * stepY,
          color,
          nightColor,
          letter: letters[(column + rowIndex * 2) % letters.length],
        };
      }).filter(Boolean),
    );
  }

  const tail = feathers([
    "      kh",
    "    kKKh",
    "   kKKk ",
    "  kKKh  ",
    " kKkh   ",
    "hkh     ",
  ], -48, -30, 4.15, 3);

  const body = feathers([
    "      mssss   ",
    "    msssssmmr ",
    "  mssssmmrRccr",
    " mmsmmmrRRRRRr",
    "mmmwmmrRRRRRRr",
    " pwwrrrRRRRRRr",
    "  pwprrrRRRRr ",
    "   pwpprrRrr  ",
    "     wpprrr   ",
    "       ppp    ",
  ], -30, -49, 4.15, 4.25);

  const head = feathers([
    "   hkkk   ",
    "  kKKKKk  ",
    " hkKKKKKh ",
    " kKKKKKeK ",
    " rrkKKKKKb",
    " ccrrkkKb ",
    "  ccrrr   ",
  ], 5, -60, 3.85, 3.9);

  const wingFeathers = feathers([
    "      mmm ",
    "     smmsm",
    "    sssmmk",
    "   mwawwkk",
    "  hkkKkkk ",
    " hkKhKKk  ",
    " hkKKkh   ",
    " kkKkh    ",
    "hkkh      ",
    "hk        ",
  ], -34, -48, 3.8, 3.75);

  function drawFeathers(ctx, feathers, face, night) {
    ctx.save();
    ctx.scale(face, 1);
    for (const feather of feathers) {
      ctx.fillStyle = night ? feather.nightColor : feather.color;
      ctx.fillText(feather.letter, face * feather.x, feather.y);
    }
    ctx.restore();
  }

  function drawFeet(ctx, flight, face, night) {
    function legSegment(x1, y1, x2, y2) {
      const length = Math.hypot(x2 - x1, y2 - y1);
      const marks = Math.ceil(length / 4.3);
      ctx.save();
      ctx.translate(x1, y1);
      ctx.rotate(Math.atan2(x1 - x2, y2 - y1));
      for (let mark = 0; mark < marks; mark++) {
        ctx.fillText("|", 0, (mark + 0.5) * length / marks);
      }
      ctx.restore();
    }

    ctx.save();
    ctx.scale(face, 1);
    ctx.font = "500 5.9px ui-monospace, Menlo, Consolas, monospace";
    const nearLeg = night ? "#acaaac" : "#b6a095";
    const farLeg = night ? "#868991" : "#8e8180";
    for (const [hip, depth] of [[-8, 0.8], [5, 1]]) {
      const ankle = hip - 1.6 - flight * 8 * depth;
      const foot = hip + 0.5 - flight * 18 * depth;
      const toeHeight = -0.8 + flight * depth;
      ctx.fillStyle = depth === 1 ? nearLeg : farLeg;
      legSegment(face * hip, -12, face * ankle, -5);
      legSegment(face * ankle, -5, face * foot, toeHeight);
      ctx.fillText("-", face * (foot + 1.1), toeHeight);
      ctx.fillText(",", face * (foot + 2.5), toeHeight - 0.7);
    }
    ctx.restore();
  }

  return function drawBullfinch(ctx, { x, y, size, face = 1, peck = 0, flight = 0, wing = 0, tilt = 0 }, night = false) {
    const direction = face < 0 ? -1 : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(direction * size / 100, size / 100);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 7.6px ui-monospace, Menlo, Consolas, monospace";
    drawFeet(ctx, flight, direction, night);

    ctx.translate(-6.2 * peck, -11 + 0.8 * peck);
    ctx.rotate(0.88 * peck + 0.10 * flight);
    ctx.translate(0, 11);
    drawFeathers(ctx, tail, direction, night);
    drawFeathers(ctx, body, direction, night);

    ctx.save();
    ctx.translate(3 * flight, 0);
    drawFeathers(ctx, head, direction, night);
    ctx.fillStyle = night ? "#adbaca" : "#a0a0a0";
    ctx.font = "700 8px ui-monospace, Menlo, Consolas, monospace";
    ctx.fillText(">", 42, -43);
    ctx.restore();

    ctx.translate(-1, -43);
    ctx.rotate(flight * (0.67 + 1.15 * wing) - peck * 0.09);
    ctx.scale(1 + 0.22 * flight, 1 + 0.40 * flight);
    ctx.translate(1, 43);
    drawFeathers(ctx, wingFeathers, direction, night);
    ctx.restore();
  };
})();
