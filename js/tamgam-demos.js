// TamgamCAD Web İnteraktif Demo Motoru + Çift Dilli (TR / EN) Arama & Platform Filtresi
(function () {
  const IS_EN = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  const L = (tr, en) => (IS_EN ? en : tr);

  const TAU = Math.PI * 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const ease = (t) => {
    const x = clamp(t, 0, 1);
    return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  };

  function normTR(str) {
    return (str || '')
      .replace(/İ/g, 'i')
      .replace(/I/g, 'i')
      .replace(/ı/g, 'i')
      .toLowerCase()
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function drawGrid(ctx, w, h, light) {
    ctx.fillStyle = light ? '#f8fafc' : '#0f172a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = light ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.10)';
    ctx.lineWidth = 1;
    const step = 20;
    ctx.beginPath();
    for (let x = step; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = step; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }

  function drawPointer(ctx, x, y, pressing, rippleP) {
    if (rippleP > 0 && rippleP < 1) {
      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${1 - rippleP})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 6 + rippleP * 16, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    const r = pressing ? 7.5 : 9.5;
    ctx.save();
    ctx.fillStyle = '#0284c7';
    ctx.shadowColor = 'rgba(2, 132, 199, 0.55)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawPill(ctx, cx, cy, text, bg) {
    ctx.save();
    ctx.font = 'bold 10.5px Inter, sans-serif';
    const tw = ctx.measureText(text).width;
    const bw = tw + 12;
    const bh = 20;
    const bx = cx - bw / 2;
    const by = cy - bh / 2;
    ctx.fillStyle = bg || '#0284c7';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 7);
    else ctx.rect(bx, by, bw, bh);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy + 0.5);
    ctx.restore();
  }

  function drawDot(ctx, x, y, color = '#10b981') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 3.6, 0, TAU);
    ctx.fill();
  }

  function draw3DBox(ctx, cx, cy, hw, hd, height, rotX, rotY, sc, baseColor, wireOnly) {
    const cyA = Math.cos(rotY), syA = Math.sin(rotY);
    const cxA = Math.cos(rotX), sxA = Math.sin(rotX);
    const raw = [
      [-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd],
      [-hw, height, -hd], [hw, height, -hd], [hw, height, hd], [-hw, height, hd]
    ];
    const pts = [];
    const depths = [];
    for (const v of raw) {
      const x = v[0], y = v[1] - height * 0.35, z = v[2];
      const x1 = x * cyA - z * syA;
      const z1 = x * syA + z * cyA;
      const y2 = y * cxA - z1 * sxA;
      const z2 = y * sxA + z1 * cxA;
      pts.push([cx + x1 * sc, cy - y2 * sc]);
      depths.push(z2);
    }
    const faces = [
      { idx: [4, 5, 6, 7], col: baseColor.top },
      { idx: [0, 1, 5, 4], col: baseColor.side },
      { idx: [2, 3, 7, 6], col: baseColor.front },
      { idx: [1, 2, 6, 5], col: baseColor.dark },
      { idx: [3, 0, 4, 7], col: baseColor.side }
    ];
    faces.sort((a, b) => {
      const za = a.idx.reduce((s, i) => s + depths[i], 0);
      const zb = b.idx.reduce((s, i) => s + depths[i], 0);
      return za - zb;
    });
    for (const f of faces) {
      ctx.beginPath();
      ctx.moveTo(pts[f.idx[0]][0], pts[f.idx[0]][1]);
      for (let k = 1; k < 4; k++) ctx.lineTo(pts[f.idx[k]][0], pts[f.idx[k]][1]);
      ctx.closePath();
      if (!wireOnly) {
        ctx.fillStyle = f.col;
        ctx.fill();
      }
      ctx.strokeStyle = wireOnly ? '#38bdf8' : 'rgba(255,255,255,0.65)';
      ctx.lineWidth = wireOnly ? 1.5 : 1.1;
      ctx.stroke();
    }
  }

  const demos = {
    theme_grid(ctx, w, h, t) {
      const isLight = t > 0.5;
      drawGrid(ctx, w, h, isLight);
      ctx.strokeStyle = isLight ? '#2563eb' : '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(w * 0.24, h * 0.24, w * 0.52, h * 0.44);
      drawPill(
        ctx, w * 0.5, h * 0.84,
        isLight ? L('Açık Tema + Izgara', 'Light Theme + Grid') : L('Koyu Tema + Izgara', 'Dark Theme + Grid'),
        isLight ? '#2563eb' : '#0284c7'
      );
    },

    iso_grid(ctx, w, h, t) {
      const cx = w * 0.5, cy = h * 0.54;
      ctx.strokeStyle = 'rgba(56,189,248,0.22)';
      ctx.lineWidth = 1;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 24 - 80, cy - 46);
        ctx.lineTo(cx + i * 24 + 80, cy + 46);
        ctx.moveTo(cx + i * 24 + 80, cy - 46);
        ctx.lineTo(cx + i * 24 - 80, cy + 46);
        ctx.stroke();
      }
      const p = ease(clamp(t / 0.75, 0, 1));
      const s = 34 * p;
      const pts = [
        [cx, cy - s], [cx + s * 0.86, cy - s * 0.5], [cx + s * 0.86, cy + s * 0.5],
        [cx, cy + s], [cx - s * 0.86, cy + s * 0.5], [cx - s * 0.86, cy - s * 0.5]
      ];
      if (s > 3) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        pts.slice(1).forEach((pt) => ctx.lineTo(pt[0], pt[1]));
        ctx.closePath();
        ctx.moveTo(cx, cy); ctx.lineTo(pts[1][0], pts[1][1]);
        ctx.moveTo(cx, cy); ctx.lineTo(pts[3][0], pts[3][1]);
        ctx.moveTo(cx, cy); ctx.lineTo(pts[5][0], pts[5][1]);
        ctx.stroke();
      }
      drawPill(ctx, w * 0.5, h * 0.88, L('30° / 150° İzometrik', '30° / 150° Isometric'), '#0284c7');
    },

    snap(ctx, w, h, t) {
      const a = [w * 0.22, h * 0.66], b = [w * 0.78, h * 0.34];
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      const target = t < 0.5 ? mid : b;
      const start = t < 0.5 ? [w * 0.34, h * 0.28] : [w * 0.64, h * 0.74];
      const p = ease((t % 0.5) / 0.32);
      const fx = lerp(start[0], target[0], clamp(p, 0, 1));
      const fy = lerp(start[1], target[1], clamp(p, 0, 1));
      if (p > 0.85) {
        ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.2;
        ctx.strokeRect(target[0] - 7, target[1] - 7, 14, 14);
        drawPill(
          ctx, w * 0.5, h * 0.86,
          t < 0.5 ? L('Orta Nokta Yakalandı', 'Midpoint Snapped') : L('Uç Nokta Yakalandı', 'Endpoint Snapped'),
          '#059669'
        );
      }
      drawPointer(ctx, fx, fy, p > 0.85, 0);
    },

    scale_calibrate(ctx, w, h, t) {
      const p1 = [w * 0.20, h * 0.52], p2 = [w * 0.80, h * 0.52];
      const p = ease(clamp(t / 0.65, 0, 1));
      const curX = lerp(p1[0], p2[0], p);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(curX, p1[1]); ctx.stroke();
      drawDot(ctx, p1[0], p1[1]);
      if (p > 0.9) {
        drawDot(ctx, p2[0], p2[1]);
        drawPill(ctx, w * 0.5, h * 0.32, L('Gerçek Ölçü: 400 cm', 'Actual Size: 400 cm'), '#059669');
      }
      drawPointer(ctx, curX, p1[1], p < 0.95, 0);
    },

    dim_input(ctx, w, h, t) {
      const p1 = [w * 0.18, h * 0.58], p2 = [w * 0.80, h * 0.58];
      const p = ease(clamp(t / 0.65, 0, 1));
      const curX = lerp(p1[0], p2[0], p);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(curX, p1[1]); ctx.stroke();
      drawDot(ctx, p1[0], p1[1]);
      drawPill(ctx, w * 0.5, h * 0.28, `${L('Uzunluk', 'Length')}: ${Math.round(p * 350)} mm`, '#2563eb');
      drawPointer(ctx, curX, p1[1], p < 0.9, 0);
    },

    ortho(ctx, w, h, t) {
      const o = [w * 0.24, h * 0.70];
      const horiz = t < 0.5;
      const p = ease((t % 0.5) / 0.42);
      const ex = horiz ? lerp(o[0], w * 0.80, p) : o[0];
      const ey = horiz ? o[1] : lerp(o[1], h * 0.22, p);
      ctx.strokeStyle = '#10b981'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(ex, ey); ctx.stroke();
      drawDot(ctx, o[0], o[1]);
      drawPill(
        ctx, w * 0.58, h * 0.24,
        horiz ? L('Orto: 0° (F8)', 'Ortho: 0° (F8)') : L('Orto: 90° (F8)', 'Ortho: 90° (F8)'),
        '#059669'
      );
      drawPointer(ctx, ex, ey, true, 0);
    },

    magnifier(ctx, w, h, t) {
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.6;
      ctx.strokeRect(w * 0.18, h * 0.28, w * 0.64, h * 0.46);
      ctx.beginPath(); ctx.moveTo(w * 0.18, h * 0.51); ctx.lineTo(w * 0.82, h * 0.51); ctx.stroke();
      const lx = lerp(w * 0.28, w * 0.72, Math.sin(t * Math.PI));
      const ly = h * 0.51;
      ctx.save();
      ctx.beginPath(); ctx.arc(lx, ly, 26, 0, TAU); ctx.clip();
      ctx.fillStyle = '#1e293b'; ctx.fillRect(lx - 26, ly - 26, 52, 52);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(lx - 26, ly); ctx.lineTo(lx + 26, ly);
      ctx.moveTo(lx, ly - 26); ctx.lineTo(lx, ly + 26); ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(lx, ly, 26, 0, TAU); ctx.stroke();
    },

    mobile_ui(ctx, w, h, t) {
      const side = t > 0.5;
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.22, h * 0.12, w * 0.56, h * 0.76);
      ctx.fillStyle = '#0284c7';
      if (side) ctx.fillRect(w * 0.24, h * 0.16, 16, h * 0.68);
      else ctx.fillRect(w * 0.26, h * 0.74, w * 0.48, 14);
      drawPill(
        ctx, w * 0.5, h * 0.46,
        side ? L('Sol Yan Menü', 'Left Side Panel') : L('Alt Yüzen Menü', 'Bottom Floating Menu'),
        '#059669'
      );
    },

    dxf_io(ctx, w, h, t) {
      const p = ease(clamp(t / 0.75, 0, 1));
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.2;
      ctx.strokeRect(w * 0.16, h * 0.26, 44, 52);
      ctx.strokeRect(w * 0.68, h * 0.26, 44, 52);
      ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 10px Inter'; ctx.textAlign = 'center';
      ctx.fillText('DXF', w * 0.16 + 22, h * 0.54);
      ctx.fillText('PDF', w * 0.68 + 22, h * 0.54);
      const ax = lerp(w * 0.36, w * 0.64, p);
      ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(w * 0.36, h * 0.52); ctx.lineTo(ax, h * 0.52); ctx.stroke();
      drawDot(ctx, ax, h * 0.52, '#10b981');
    },

    tracing(ctx, w, h, t) {
      ctx.fillStyle = 'rgba(148,163,184,0.18)';
      ctx.fillRect(w * 0.18, h * 0.20, w * 0.64, h * 0.60);
      ctx.strokeStyle = 'rgba(148,163,184,0.45)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(w * 0.26, h * 0.30, w * 0.48, h * 0.40);
      const p = ease(clamp(t / 0.78, 0, 1));
      const perim = [
        [w * 0.26, h * 0.30], [w * 0.74, h * 0.30],
        [w * 0.74, h * 0.70], [w * 0.26, h * 0.70], [w * 0.26, h * 0.30]
      ];
      const segF = p * 4;
      const seg = Math.min(3, Math.floor(segF));
      const frac = segF - seg;
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(perim[0][0], perim[0][1]);
      for (let i = 1; i <= seg; i++) ctx.lineTo(perim[i][0], perim[i][1]);
      const fx = lerp(perim[seg][0], perim[seg + 1][0], frac);
      const fy = lerp(perim[seg][1], perim[seg + 1][1], frac);
      ctx.lineTo(fx, fy); ctx.stroke();
      drawPointer(ctx, fx, fy, true, 0);
    },

    cloud_sync(ctx, w, h, t) {
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.14, h * 0.36, 46, 32);
      ctx.strokeRect(w * 0.72, h * 0.32, 24, 40);
      drawPill(ctx, w * 0.5, h * 0.22, '☁ Tamgam Cloud', '#0284c7');
      const p = (t * 1.4) % 1;
      const dx = lerp(w * 0.30, w * 0.70, p);
      const dy = h * 0.50 - Math.sin(p * Math.PI) * 26;
      drawDot(ctx, dx, dy, '#38bdf8');
      drawPill(ctx, w * 0.5, h * 0.84, 'Windows ⇄ Android', '#059669');
    },

    line(ctx, w, h, t) {
      const p1 = [w * 0.18, h * 0.68], p2 = [w * 0.82, h * 0.34];
      let fx = p1[0], fy = p1[1], press = false, rp = 0;
      if (t < 0.15) { press = true; rp = t / 0.15; }
      else if (t < 0.72) {
        const p = ease((t - 0.15) / 0.57);
        fx = lerp(p1[0], p2[0], p); fy = lerp(p1[1], p2[1], p); press = true;
      } else if (t < 0.86) { fx = p2[0]; fy = p2[1]; press = true; rp = (t - 0.72) / 0.14; }
      else { fx = p2[0]; fy = p2[1]; }

      drawDot(ctx, p1[0], p1[1]);
      if (t >= 0.15) {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(fx, fy); ctx.stroke();
        if (t >= 0.72) drawDot(ctx, p2[0], p2[1]);
        drawPill(ctx, (p1[0] + fx) / 2, (p1[1] + fy) / 2 - 16, 'L: 240 mm', '#0284c7');
      }
      drawPointer(ctx, fx, fy, press, rp);
    },

    polyline(ctx, w, h, t) {
      const pts = [[w * 0.18, h * 0.76], [w * 0.18, h * 0.28], [w * 0.80, h * 0.28], [w * 0.80, h * 0.76]];
      let fx = pts[0][0], fy = pts[0][1], press = false, rp = 0, seg = 0;
      if (t < 0.12) { press = true; rp = t / 0.12; }
      else if (t < 0.35) { const p = ease((t - 0.12) / 0.23); fx = lerp(pts[0][0], pts[1][0], p); fy = lerp(pts[0][1], pts[1][1], p); seg = 1; }
      else if (t < 0.43) { fx = pts[1][0]; fy = pts[1][1]; press = true; rp = (t - 0.35) / 0.08; seg = 1; }
      else if (t < 0.65) { const p = ease((t - 0.43) / 0.22); fx = lerp(pts[1][0], pts[2][0], p); fy = lerp(pts[1][1], pts[2][1], p); seg = 2; }
      else if (t < 0.73) { fx = pts[2][0]; fy = pts[2][1]; press = true; rp = (t - 0.65) / 0.08; seg = 2; }
      else if (t < 0.88) { const p = ease((t - 0.73) / 0.15); fx = lerp(pts[2][0], pts[3][0], p); fy = lerp(pts[2][1], pts[3][1], p); seg = 3; }
      else { fx = pts[3][0]; fy = pts[3][1]; press = true; rp = ((t - 0.88) / 0.06) % 1; seg = 4; }

      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.6; ctx.lineJoin = 'miter';
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      if (seg >= 1) ctx.lineTo(seg === 1 ? fx : pts[1][0], seg === 1 ? fy : pts[1][1]);
      if (seg >= 2) ctx.lineTo(seg === 2 ? fx : pts[2][0], seg === 2 ? fy : pts[2][1]);
      if (seg >= 3) ctx.lineTo(seg === 3 ? fx : pts[3][0], seg === 3 ? fy : pts[3][1]);
      ctx.stroke();
      drawDot(ctx, pts[0][0], pts[0][1]);
      if (t >= 0.35) drawDot(ctx, pts[1][0], pts[1][1]);
      if (t >= 0.65) drawDot(ctx, pts[2][0], pts[2][1]);
      if (t >= 0.88) drawDot(ctx, pts[3][0], pts[3][1]);
      drawPointer(ctx, fx, fy, press, rp);
    },

    smart_wall(ctx, w, h, t) {
      const pts = [[w * 0.20, h * 0.74], [w * 0.20, h * 0.28], [w * 0.80, h * 0.28]];
      const p = ease(clamp(t / 0.78, 0, 1));
      ctx.strokeStyle = 'rgba(217,119,6,0.38)'; ctx.lineWidth = 14; ctx.lineJoin = 'miter';
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      if (p < 0.5) ctx.lineTo(pts[0][0], lerp(pts[0][1], pts[1][1], p * 2));
      else { ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(lerp(pts[1][0], pts[2][0], (p - 0.5) * 2), pts[2][1]); }
      ctx.stroke();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2; ctx.stroke();
      drawPill(ctx, w * 0.56, h * 0.64, L('Duvar: 20 cm • H: 280', 'Wall: 20 cm • H: 280'), '#b45309');
    },

    circle(ctx, w, h, t) {
      const c = [w * 0.5, h * 0.52];
      const maxR = Math.min(w, h) * 0.31;
      const p = ease(clamp((t - 0.10) / 0.62, 0, 1));
      const r = maxR * p;
      drawDot(ctx, c[0], c[1]);
      if (r > 2) {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, TAU); ctx.stroke();
        ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(c[0] + r, c[1]); ctx.stroke();
        ctx.restore();
        drawPill(ctx, c[0], c[1] - r - 12, `R: ${Math.round(p * 120)}`, '#0284c7');
      }
      drawPointer(ctx, c[0] + r, c[1], t > 0.1 && t < 0.74, 0);
    },

    arc(ctx, w, h, t) {
      const p1 = [w * 0.18, h * 0.72], p2 = [w * 0.82, h * 0.72], peak = [w * 0.5, h * 0.25];
      let fx = p1[0], fy = p1[1], press = false, rp = 0;
      if (t < 0.12) { press = true; rp = t / 0.12; }
      else if (t < 0.45) { const p = ease((t - 0.12) / 0.33); fx = lerp(p1[0], p2[0], p); fy = p1[1]; press = true; }
      else if (t < 0.54) { fx = p2[0]; fy = p2[1]; rp = (t - 0.45) / 0.09; }
      else if (t < 0.80) { const p = ease((t - 0.54) / 0.26); fx = lerp(p2[0], peak[0], p); fy = lerp(p2[1], peak[1], p); }
      else { fx = peak[0]; fy = peak[1]; press = t < 0.92; rp = clamp((t - 0.80) / 0.12, 0, 1); }

      drawDot(ctx, p1[0], p1[1]);
      if (t >= 0.12 && t < 0.45) {
        ctx.strokeStyle = 'rgba(56,189,248,0.5)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(fx, fy); ctx.stroke();
      } else if (t >= 0.45) {
        drawDot(ctx, p2[0], p2[1]);
        ctx.strokeStyle = 'rgba(148,163,184,0.35)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
        const cy = t < 0.80 ? fy : peak[1];
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.quadraticCurveTo(w * 0.5, cy - 24, p2[0], p2[1]); ctx.stroke();
      }
      drawPointer(ctx, fx, fy, press, rp);
    },

    rectangle(ctx, w, h, t) {
      const x1 = w * 0.22, y1 = h * 0.26;
      const p = ease(clamp((t - 0.10) / 0.62, 0, 1));
      const rw = w * 0.56 * p, rh = h * 0.48 * p;
      drawDot(ctx, x1, y1);
      if (rw > 2) {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.6;
        ctx.strokeRect(x1, y1, rw, rh);
        drawPill(ctx, x1 + rw / 2, y1 + rh / 2, `${Math.round(p * 200)}×${Math.round(p * 140)}`, '#0284c7');
      }
      drawPointer(ctx, x1 + rw, y1 + rh, t > 0.1 && t < 0.74, 0);
    },

    ellipse(ctx, w, h, t) {
      const c = [w * 0.5, h * 0.52];
      const p = ease(clamp(t / 0.72, 0, 1));
      const rx = w * 0.34 * p, ry = h * 0.24 * p;
      drawDot(ctx, c[0], c[1]);
      if (rx > 2) {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.ellipse(c[0], c[1], rx, ry, 0, 0, TAU); ctx.stroke();
      }
      drawPointer(ctx, c[0] + rx, c[1] + ry * 0.3, p < 0.95, 0);
    },

    polygon(ctx, w, h, t) {
      const c = [w * 0.5, h * 0.52];
      const p = ease(clamp(t / 0.72, 0, 1));
      const r = Math.min(w, h) * 0.32 * p;
      const sides = 6;
      drawDot(ctx, c[0], c[1]);
      if (r > 2) {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= sides; i++) {
          const a = (i / sides) * TAU - Math.PI / 2;
          const x = c[0] + Math.cos(a) * r, y = c[1] + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      drawPointer(ctx, c[0] + r, c[1], p < 0.95, 0);
    },

    donut(ctx, w, h, t) {
      const c = [w * 0.5, h * 0.52];
      const p = ease(clamp(t / 0.72, 0, 1));
      const rOut = Math.min(w, h) * 0.32 * p;
      const rIn = rOut * 0.54;
      if (rOut > 3) {
        ctx.fillStyle = 'rgba(56,189,248,0.28)';
        ctx.beginPath();
        ctx.arc(c[0], c[1], rOut, 0, TAU);
        ctx.arc(c[0], c[1], rIn, 0, TAU, true);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(c[0], c[1], rOut, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(c[0], c[1], rIn, 0, TAU); ctx.stroke();
      }
      drawDot(ctx, c[0], c[1]);
    },

    ttr(ctx, w, h, t) {
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(w * 0.22, h * 0.18); ctx.lineTo(w * 0.22, h * 0.80);
      ctx.moveTo(w * 0.22, h * 0.80); ctx.lineTo(w * 0.82, h * 0.80);
      ctx.stroke();
      const p = ease(clamp((t - 0.2) / 0.55, 0, 1));
      const r = Math.min(w, h) * 0.24;
      if (p > 0.05) {
        ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(w * 0.22 + r, h * 0.80 - r, r * p, 0, TAU); ctx.stroke();
        drawDot(ctx, w * 0.22, h * 0.80 - r);
        drawDot(ctx, w * 0.22 + r, h * 0.80);
      }
      drawPill(ctx, w * 0.64, h * 0.30, L('Teğet R: 40', 'Tangent R: 40'), '#059669');
    },

    tangent(ctx, w, h, t) {
      const c1 = [w * 0.28, h * 0.56], r1 = 22;
      const c2 = [w * 0.72, h * 0.48], r2 = 16;
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(c1[0], c1[1], r1, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(c2[0], c2[1], r2, 0, TAU); ctx.stroke();
      const p = ease(clamp((t - 0.15) / 0.6, 0, 1));
      const x1 = c1[0] - 2, y1 = c1[1] - r1;
      const x2 = c2[0] - 1, y2 = c2[1] - r2;
      const ex = lerp(x1, x2, p), ey = lerp(y1, y2, p);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(ex, ey); ctx.stroke();
      drawDot(ctx, x1, y1);
      if (p > 0.9) drawDot(ctx, x2, y2);
    },

    freehand(ctx, w, h, t) {
      const p = clamp(t / 0.82, 0, 1);
      const count = 32;
      const n = Math.max(1, Math.floor(p * count));
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
      ctx.beginPath();
      let lx = w * 0.16, ly = h * 0.52;
      for (let i = 0; i <= n; i++) {
        const u = i / count;
        const x = lerp(w * 0.16, w * 0.84, u);
        const y = h * 0.52 + Math.sin(u * Math.PI * 2.5) * (h * 0.22);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        lx = x; ly = y;
      }
      ctx.stroke();
      drawPointer(ctx, lx, ly, p < 0.95, 0);
    },

    smart_pen(ctx, w, h, t) {
      const l = w * 0.24, r = w * 0.76, tp = h * 0.24, bt = h * 0.76;
      const pts = [];
      const steps = 10;
      for (let i = 0; i <= steps; i++) { const p = i / steps; pts.push([lerp(l, r, p), tp + Math.sin(p * Math.PI) * 6]); }
      for (let i = 1; i <= steps; i++) { const p = i / steps; pts.push([r + Math.sin(p * Math.PI) * 5, lerp(tp, bt, p)]); }
      for (let i = 1; i <= steps; i++) { const p = i / steps; pts.push([lerp(r, l, p), bt - Math.sin(p * Math.PI) * 6]); }
      for (let i = 1; i <= steps; i++) { const p = i / steps; pts.push([l - Math.sin(p * Math.PI) * 5, lerp(bt, tp, p)]); }
      const p = clamp((t - 0.05) / 0.65, 0, 1);
      const idx = Math.round(p * (pts.length - 1));
      if (t >= 0.72) {
        ctx.strokeStyle = '#10b981'; ctx.lineWidth = 3;
        ctx.strokeRect(l, tp, r - l, bt - tp);
        drawPill(ctx, w * 0.5, h * 0.5, '□ 160×100 mm', '#10b981');
      } else if (p > 0) {
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i <= idx; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
        if (p > 0.55) {
          ctx.strokeStyle = 'rgba(56,189,248,0.65)'; ctx.lineWidth = 2;
          ctx.strokeRect(l, tp, r - l, bt - tp);
        }
      }
      drawPointer(ctx, pts[idx][0], pts[idx][1], t >= 0.05 && t < 0.70, t >= 0.72 ? clamp((t - 0.72) / 0.18, 0, 1) : 0);
    },

    quick_room(ctx, w, h, t) {
      const p = ease(clamp((t - 0.10) / 0.48, 0, 1));
      const rw = w * 0.56 * p, rh = h * 0.54 * p;
      const x = w * 0.5 - rw / 2, y = h * 0.52 - rh / 2;
      if (p > 0.05) {
        ctx.strokeStyle = '#10b981'; ctx.lineWidth = 8;
        ctx.strokeRect(x, y, rw, rh);
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(w * 0.5 - rw * 0.2, y); ctx.lineTo(w * 0.5 + rw * 0.2, y); ctx.stroke();
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.moveTo(w * 0.5 - rw * 0.15, y + rh); ctx.lineTo(w * 0.5 + rw * 0.15, y + rh); ctx.stroke();
        if (p > 0.85) drawPill(ctx, w * 0.5, h * 0.52, L('Salon • 14.0 m²', 'Living Room • 14.0 m²'), '#059669');
      }
      if (t < 0.22) drawPointer(ctx, w * 0.5, h * 0.52, true, t / 0.22);
    },

    grid_axis(ctx, w, h, t) {
      const p = ease(clamp(t / 0.65, 0, 1));
      const xs = [w * 0.24, w * 0.42, w * 0.60, w * 0.78];
      const ys = [h * 0.30, h * 0.54, h * 0.78];
      ctx.save(); ctx.setLineDash([7, 4, 2, 4]); ctx.strokeStyle = 'rgba(239,68,68,0.8)'; ctx.lineWidth = 1.4;
      xs.forEach((x, i) => {
        if (p > i * 0.15) {
          ctx.beginPath(); ctx.moveTo(x, h * 0.18); ctx.lineTo(x, h * 0.88); ctx.stroke();
          ctx.fillStyle = '#ef4444'; ctx.font = 'bold 10px Inter'; ctx.textAlign = 'center';
          ctx.fillText(String.fromCharCode(65 + i), x, h * 0.14);
        }
      });
      ys.forEach((y, i) => {
        if (p > 0.3 + i * 0.15) {
          ctx.beginPath(); ctx.moveTo(w * 0.14, y); ctx.lineTo(w * 0.86, y); ctx.stroke();
          ctx.fillStyle = '#ef4444'; ctx.font = 'bold 10px Inter'; ctx.textAlign = 'center';
          ctx.fillText(String(i + 1), w * 0.10, y + 3);
        }
      });
      ctx.restore();
      if (p > 0.75) {
        ctx.fillStyle = '#e2e8f0';
        for (const x of xs) for (const y of ys) ctx.fillRect(x - 4, y - 5, 8, 10);
      }
    },

    trim(ctx, w, h, t) {
      const cutX = w * 0.56, midY = h * 0.52;
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cutX, h * 0.16); ctx.lineTo(cutX, h * 0.86);
      ctx.moveTo(w * 0.14, midY); ctx.lineTo(cutX, midY);
      ctx.stroke();
      const target = [w * 0.74, midY], start = [w * 0.84, h * 0.80];
      let fx = target[0], fy = target[1], press = false, rp = 0;
      if (t < 0.35) { const p = ease(t / 0.35); fx = lerp(start[0], target[0], p); fy = lerp(start[1], target[1], p); }
      else if (t < 0.52) { press = true; rp = (t - 0.35) / 0.17; }
      if (t < 0.48) {
        ctx.strokeStyle = t > 0.32 ? '#ef4444' : '#e2e8f0'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(cutX, midY); ctx.lineTo(w * 0.88, midY); ctx.stroke();
      } else if (t < 0.68) {
        ctx.save(); ctx.setLineDash([5, 4]);
        ctx.strokeStyle = `rgba(239,68,68,${1 - (t - 0.48) / 0.20})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cutX, midY); ctx.lineTo(w * 0.88, midY); ctx.stroke();
        ctx.restore();
      }
      drawPointer(ctx, fx, fy, press, rp);
    },

    extend(ctx, w, h, t) {
      const wallX = w * 0.80, shortX = w * 0.46, midY = h * 0.52;
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(wallX, h * 0.16); ctx.lineTo(wallX, h * 0.86);
      ctx.moveTo(w * 0.16, midY); ctx.lineTo(shortX, midY);
      ctx.stroke();
      const target = [shortX, midY], start = [w * 0.26, h * 0.80];
      let fx = target[0], fy = target[1], press = false, rp = 0;
      if (t < 0.32) { const p = ease(t / 0.32); fx = lerp(start[0], target[0], p); fy = lerp(start[1], target[1], p); }
      else if (t < 0.50) { press = true; rp = (t - 0.32) / 0.18; }
      if (t >= 0.46) {
        const p = ease((t - 0.46) / 0.32);
        const curX = lerp(shortX, wallX, p);
        ctx.strokeStyle = '#10b981'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(shortX, midY); ctx.lineTo(curX, midY); ctx.stroke();
        if (p > 0.95) drawDot(ctx, wallX, midY);
      }
      drawPointer(ctx, fx, fy, press, rp);
    },

    offset(ctx, w, h, t) {
      const p = ease(clamp((t - 0.15) / 0.55, 0, 1));
      const pad = 16 * p;
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.4;
      ctx.strokeRect(w * 0.28, h * 0.30, w * 0.44, h * 0.40);
      if (pad > 1) {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.4;
        ctx.strokeRect(w * 0.28 - pad, h * 0.30 - pad, w * 0.44 + pad * 2, h * 0.40 + pad * 2);
      }
      drawPill(ctx, w * 0.5, h * 0.5, `+${Math.round(p * 20)} cm`, '#0284c7');
    },

    rotate(ctx, w, h, t) {
      const cx = w * 0.5, cy = h * 0.52;
      const deg = ease(clamp(t / 0.72, 0, 1)) * 45;
      ctx.save(); ctx.translate(cx, cy);
      ctx.strokeStyle = 'rgba(148,163,184,0.35)'; ctx.lineWidth = 1.6;
      ctx.strokeRect(-36, -18, 72, 36);
      ctx.rotate(-deg * Math.PI / 180);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.6;
      ctx.strokeRect(-36, -18, 72, 36);
      ctx.restore();
      drawPill(ctx, cx, h * 0.86, `${Math.round(deg)}°`, '#0284c7');
    },

    mirror(ctx, w, h, t) {
      const cx = w * 0.5;
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(w * 0.20, h * 0.76); ctx.lineTo(cx - 24, h * 0.76); ctx.lineTo(cx - 24, h * 0.26); ctx.closePath();
      ctx.stroke();
      const pTop = [cx, h * 0.16], pBot = [cx, h * 0.86];
      let fx = pTop[0], fy = pTop[1], press = false, rp = 0;
      if (t < 0.18) { press = true; rp = t / 0.18; }
      else if (t < 0.56) { const p = ease((t - 0.18) / 0.38); fy = lerp(pTop[1], pBot[1], p); }
      else if (t < 0.72) { fy = pBot[1]; press = true; rp = (t - 0.56) / 0.16; }
      else { fy = pBot[1]; }
      if (t >= 0.16) {
        ctx.save(); ctx.setLineDash([6, 4]); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(pTop[0], pTop[1]); ctx.lineTo(cx, t < 0.56 ? fy : pBot[1]); ctx.stroke();
        ctx.restore();
        drawDot(ctx, pTop[0], pTop[1]);
      }
      if (t >= 0.56) {
        drawDot(ctx, pBot[0], pBot[1]);
        const alpha = clamp((t - 0.56) / 0.18, 0, 1);
        ctx.strokeStyle = `rgba(16,185,129,${alpha})`; ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(w * 0.80, h * 0.76); ctx.lineTo(cx + 24, h * 0.76); ctx.lineTo(cx + 24, h * 0.26); ctx.closePath();
        ctx.stroke();
      }
      drawPointer(ctx, fx, fy, press, rp);
    },

    array(ctx, w, h, t) {
      const p = ease(clamp(t / 0.75, 0, 1));
      const total = Math.max(1, Math.ceil(p * 6));
      for (let i = 0; i < total; i++) {
        const col = i % 3, row = Math.floor(i / 3);
        const x = w * 0.22 + col * (w * 0.28);
        const y = h * 0.32 + row * (h * 0.36);
        ctx.strokeStyle = i === 0 ? '#e2e8f0' : '#38bdf8';
        ctx.lineWidth = 2.4;
        ctx.strokeRect(x - 14, y - 10, 28, 20);
      }
    },

    chamfer(ctx, w, h, t) {
      const p = ease(clamp((t - 0.18) / 0.55, 0, 1));
      const cut = 28 * p;
      const x = w * 0.28, y = h * 0.24, r = w * 0.76, b = h * 0.78;
      ctx.strokeStyle = 'rgba(148,163,184,0.35)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x, b); ctx.lineTo(x, y); ctx.lineTo(r, y); ctx.stroke();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(x, b); ctx.lineTo(x, y + cut); ctx.lineTo(x + cut, y); ctx.lineTo(r, y); ctx.stroke();
    },

    fillet(ctx, w, h, t) {
      const p = ease(clamp((t - 0.18) / 0.55, 0, 1));
      const rad = 28 * p;
      const x = w * 0.28, y = h * 0.24, r = w * 0.76, b = h * 0.78;
      ctx.strokeStyle = 'rgba(148,163,184,0.35)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x, b); ctx.lineTo(x, y); ctx.lineTo(r, y); ctx.stroke();
      ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(x, b); ctx.lineTo(x, y + rad);
      if (rad > 1) ctx.arcTo(x, y, x + rad, y, rad);
      ctx.lineTo(r, y); ctx.stroke();
    },

    scale_obj(ctx, w, h, t) {
      const cx = w * 0.5, cy = h * 0.52;
      const sc = 1 + ease(clamp(t / 0.72, 0, 1)) * 0.65;
      ctx.strokeStyle = 'rgba(148,163,184,0.35)'; ctx.lineWidth = 1.6;
      ctx.strokeRect(cx - 24, cy - 18, 48, 36);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.6;
      ctx.strokeRect(cx - 24 * sc, cy - 18 * sc, 48 * sc, 36 * sc);
      drawPill(ctx, cx, h * 0.86, `${sc.toFixed(1)}×`, '#0284c7');
    },

    lengthen(ctx, w, h, t) {
      const p = ease(clamp(t / 0.70, 0, 1));
      const x1 = w * 0.18, xMid = w * 0.52, x2 = lerp(xMid, w * 0.84, p), y = h * 0.52;
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(xMid, y); ctx.stroke();
      ctx.strokeStyle = '#10b981'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(xMid, y); ctx.lineTo(x2, y); ctx.stroke();
      drawPill(ctx, w * 0.5, h * 0.30, `L: ${Math.round(100 + p * 100)} mm`, '#059669');
    },

    align_move(ctx, w, h, t) {
      const p = ease(clamp((t - 0.15) / 0.55, 0, 1));
      const targetX = w * 0.24;
      ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(targetX, h * 0.16); ctx.lineTo(targetX, h * 0.86); ctx.stroke();
      ctx.restore();
      const x1 = lerp(w * 0.38, targetX, p);
      const x2 = lerp(w * 0.56, targetX, p);
      ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.4;
      ctx.strokeRect(x1, h * 0.26, 46, 20);
      ctx.strokeRect(x2, h * 0.56, 36, 20);
    },

    group(ctx, w, h, t) {
      const p = ease(clamp(t / 0.72, 0, 1));
      const shift = p * 34;
      ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.6;
      ctx.strokeRect(w * 0.18 + shift, h * 0.26, 74, 48);
      ctx.restore();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.2;
      ctx.strokeRect(w * 0.22 + shift, h * 0.34, 24, 30);
      ctx.beginPath(); ctx.arc(w * 0.22 + shift + 48, h * 0.49, 13, 0, TAU); ctx.stroke();
    },

    explode_join(ctx, w, h, t) {
      const sep = Math.sin(t * Math.PI) * 10;
      const l = w * 0.32, r = w * 0.68, tp = h * 0.28, bt = h * 0.72;
      ctx.strokeStyle = sep > 2 ? '#f59e0b' : '#10b981'; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(l, tp - sep); ctx.lineTo(r, tp - sep);
      ctx.moveTo(l, bt + sep); ctx.lineTo(r, bt + sep);
      ctx.moveTo(l - sep, tp); ctx.lineTo(l - sep, bt);
      ctx.moveTo(r + sep, tp); ctx.lineTo(r + sep, bt);
      ctx.stroke();
      drawPill(ctx, w * 0.5, h * 0.5, sep > 2 ? 'Explode' : 'Join', sep > 2 ? '#d97706' : '#059669');
    },

    wrap(ctx, w, h, t) {
      const show = t > 0.45;
      ctx.strokeStyle = show ? 'rgba(148,163,184,0.35)' : '#e2e8f0'; ctx.lineWidth = 1.8;
      ctx.strokeRect(w * 0.24, h * 0.30, 56, 44);
      ctx.strokeRect(w * 0.42, h * 0.42, 56, 36);
      if (show) {
        ctx.strokeStyle = '#10b981'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(w * 0.24, h * 0.30); ctx.lineTo(w * 0.24 + 56, h * 0.30);
        ctx.lineTo(w * 0.24 + 56, h * 0.42); ctx.lineTo(w * 0.42 + 56, h * 0.42);
        ctx.lineTo(w * 0.42 + 56, h * 0.42 + 36); ctx.lineTo(w * 0.42, h * 0.42 + 36);
        ctx.lineTo(w * 0.42, h * 0.30 + 44); ctx.lineTo(w * 0.24, h * 0.30 + 44);
        ctx.closePath(); ctx.stroke();
      }
    },

    bool_union(ctx, w, h, t) {
      const merged = t > 0.45;
      const c1 = [w * 0.40, h * 0.52], c2 = [w * 0.60, h * 0.52], r = 28;
      ctx.fillStyle = merged ? 'rgba(16,185,129,0.42)' : 'rgba(56,189,248,0.22)';
      ctx.beginPath(); ctx.arc(c1[0], c1[1], r, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(c2[0], c2[1], r, 0, TAU); ctx.fill();
      ctx.strokeStyle = merged ? '#10b981' : '#38bdf8'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(c1[0], c1[1], r, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(c2[0], c2[1], r, 0, TAU); ctx.stroke();
      drawPill(ctx, w * 0.5, h * 0.86, merged ? 'Union (A ∪ B)' : L('İki Kapalı Şekil', 'Two Closed Shapes'), '#059669');
    },

    bool_diff(ctx, w, h, t) {
      const done = t > 0.45;
      const c1 = [w * 0.40, h * 0.52], c2 = [w * 0.58, h * 0.52], r = 28;
      ctx.save();
      ctx.fillStyle = 'rgba(56,189,248,0.35)';
      ctx.beginPath(); ctx.arc(c1[0], c1[1], r, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.2; ctx.stroke();
      if (done) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(c2[0], c2[1], r, 0, TAU); ctx.fill();
      }
      ctx.setLineDash([4, 3]); ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(c2[0], c2[1], r, 0, TAU); ctx.stroke();
      ctx.restore();
      drawPill(ctx, w * 0.5, h * 0.86, done ? 'Difference (A − B)' : L('Çıkarılacak Alan', 'Area to Subtract'), '#dc2626');
    },

    bool_inter(ctx, w, h, t) {
      const done = t > 0.45;
      const c1 = [w * 0.42, h * 0.52], c2 = [w * 0.58, h * 0.52], r = 28;
      ctx.strokeStyle = 'rgba(148,163,184,0.45)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(c1[0], c1[1], r, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(c2[0], c2[1], r, 0, TAU); ctx.stroke();
      if (done) {
        ctx.save();
        ctx.beginPath(); ctx.arc(c1[0], c1[1], r, 0, TAU); ctx.clip();
        ctx.fillStyle = 'rgba(16,185,129,0.55)';
        ctx.beginPath(); ctx.arc(c2[0], c2[1], r, 0, TAU); ctx.fill();
        ctx.restore();
      }
      drawPill(ctx, w * 0.5, h * 0.86, done ? 'Intersection (A ∩ B)' : L('Ortak Alan', 'Common Area'), '#059669');
    },

    bool_xor(ctx, w, h, t) {
      const done = t > 0.45;
      const c1 = [w * 0.42, h * 0.52], c2 = [w * 0.58, h * 0.52], r = 28;
      ctx.fillStyle = 'rgba(139,92,246,0.42)';
      ctx.beginPath(); ctx.arc(c1[0], c1[1], r, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(c2[0], c2[1], r, 0, TAU); ctx.fill();
      if (done) {
        ctx.save();
        ctx.beginPath(); ctx.arc(c1[0], c1[1], r, 0, TAU); ctx.clip();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(c2[0], c2[1], r, 0, TAU); ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(c1[0], c1[1], r, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(c2[0], c2[1], r, 0, TAU); ctx.stroke();
      drawPill(
        ctx, w * 0.5, h * 0.86,
        done ? L('XOR (Sadece Farklar)', 'XOR (Differences Only)') : L('Çakışan Şekiller', 'Overlapping Shapes'),
        '#7c3aed'
      );
    },

    dim_smart(ctx, w, h, t) {
      const l = w * 0.20, r = w * 0.80, tp = h * 0.54, bt = h * 0.82;
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.4;
      ctx.strokeRect(l, tp, r - l, bt - tp);
      const start = [w * 0.70, h * 0.88], target = [w * 0.50, tp];
      let fx = target[0], fy = target[1], press = false, rp = 0;
      if (t < 0.32) { const p = ease(t / 0.32); fx = lerp(start[0], target[0], p); fy = lerp(start[1], target[1], p); }
      else if (t < 0.50) { press = true; rp = (t - 0.32) / 0.18; }
      if (t >= 0.44) {
        const p = ease((t - 0.44) / 0.22);
        const y = tp - 32 * p;
        ctx.strokeStyle = 'rgba(6,182,212,0.65)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(l, tp); ctx.lineTo(l, y); ctx.moveTo(r, tp); ctx.lineTo(r, y); ctx.stroke();
        ctx.strokeStyle = '#06b6d4'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(l, y); ctx.lineTo(r, y); ctx.stroke();
        drawPill(ctx, w * 0.5, y - 13, '360 cm', '#059669');
      }
      drawPointer(ctx, fx, fy, press, rp);
    },

    dim_angular(ctx, w, h, t) {
      const o = [w * 0.24, h * 0.74];
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(o[0], o[1]); ctx.lineTo(w * 0.82, o[1]);
      ctx.moveTo(o[0], o[1]); ctx.lineTo(w * 0.66, h * 0.22);
      ctx.stroke();
      const p = ease(clamp(t / 0.65, 0, 1));
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(o[0], o[1], 36, -0.88 * p, 0); ctx.stroke();
      if (p > 0.6) drawPill(ctx, o[0] + 62, o[1] - 24, '50°', '#0284c7');
    },

    quick_measure(ctx, w, h, t) {
      const p1 = [w * 0.20, h * 0.72], p2 = [w * 0.78, h * 0.28];
      const p = ease(clamp(t / 0.68, 0, 1));
      const fx = lerp(p1[0], p2[0], p), fy = lerp(p1[1], p2[1], p);
      ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.strokeStyle = 'rgba(16,185,129,0.5)';
      ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(fx, p1[1]); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.restore();
      if (p > 0.5) drawPill(ctx, w * 0.5, h * 0.16, 'L: 312 • ΔX: 250 • 35°', '#059669');
      drawPointer(ctx, fx, fy, p < 0.9, 0);
    },

    area_calc(ctx, w, h, t) {
      const l = w * 0.22, tp = h * 0.24, bw = w * 0.56, bh = h * 0.52;
      const p = ease(clamp(t / 0.55, 0, 1));
      ctx.fillStyle = `rgba(16,185,129,${0.28 * p})`;
      ctx.fillRect(l, tp, bw, bh);
      ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.6;
      ctx.strokeRect(l, tp, bw, bh);
      if (p > 0.5) drawPill(ctx, w * 0.5, h * 0.5, L('Alan: 24.50 m²', 'Area: 24.50 m²'), '#059669');
    },

    hatch(ctx, w, h, t) {
      const l = w * 0.22, tp = h * 0.22, bw = w * 0.56, bh = h * 0.56;
      ctx.save();
      ctx.beginPath(); ctx.rect(l, tp, bw, bh); ctx.clip();
      const p = ease(clamp(t / 0.72, 0, 1));
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.6;
      const lines = Math.floor(p * 18);
      for (let i = -4; i < lines; i++) {
        ctx.beginPath();
        ctx.moveTo(l + i * 12, tp);
        ctx.lineTo(l + i * 12 - bh, tp + bh);
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.4;
      ctx.strokeRect(l, tp, bw, bh);
    },

    text_leader(ctx, w, h, t) {
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2.2;
      ctx.strokeRect(w * 0.16, h * 0.44, 52, 36);
      const p = ease(clamp(t / 0.65, 0, 1));
      const sx = w * 0.34, sy = h * 0.54, mx = w * 0.54, my = h * 0.30, ex = w * 0.80;
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(sx, sy);
      if (p < 0.5) ctx.lineTo(lerp(sx, mx, p * 2), lerp(sy, my, p * 2));
      else { ctx.lineTo(mx, my); ctx.lineTo(lerp(mx, ex, (p - 0.5) * 2), my); }
      ctx.stroke();
      drawDot(ctx, sx, sy, '#38bdf8');
      if (p > 0.8) drawPill(ctx, w * 0.68, my - 14, L('Ø12 Donatı', 'Ø12 Rebar'), '#0284c7');
    },

    table(ctx, w, h, t) {
      const x = w * 0.18, y = h * 0.22, cw = w * 0.64 / 3, ch = h * 0.56 / 3;
      ctx.fillStyle = 'rgba(37,99,235,0.35)';
      ctx.fillRect(x, y, cw * 3, ch);
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.6;
      for (let r = 0; r <= 3; r++) {
        ctx.beginPath(); ctx.moveTo(x, y + r * ch); ctx.lineTo(x + cw * 3, y + r * ch); ctx.stroke();
      }
      for (let c = 0; c <= 3; c++) {
        ctx.beginPath(); ctx.moveTo(x + c * cw, y); ctx.lineTo(x + c * cw, y + ch * 3); ctx.stroke();
      }
      const step = Math.floor(t * 4);
      ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 9.5px Inter'; ctx.textAlign = 'center';
      ctx.fillText(L('Parça', 'Part'), x + cw * 0.5, y + ch * 0.62);
      ctx.fillText(L('Adet', 'Qty'), x + cw * 1.5, y + ch * 0.62);
      ctx.fillText(L('Ölçü', 'Size'), x + cw * 2.5, y + ch * 0.62);
      if (step >= 1) { ctx.fillText(L('Kapı', 'Door'), x + cw * 0.5, y + ch * 1.62); ctx.fillText('3', x + cw * 1.5, y + ch * 1.62); }
      if (step >= 2) { ctx.fillText('90×210', x + cw * 2.5, y + ch * 1.62); }
    },

    layers(ctx, w, h, t) {
      const showFurniture = t < 0.55;
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
      ctx.strokeRect(w * 0.18, h * 0.22, w * 0.64, h * 0.52);
      if (showFurniture) {
        ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2;
        ctx.strokeRect(w * 0.28, h * 0.34, 34, 24);
        ctx.beginPath(); ctx.arc(w * 0.64, h * 0.46, 14, 0, TAU); ctx.stroke();
      }
      drawPill(
        ctx, w * 0.5, h * 0.86,
        showFurniture ? L('Mobilya Katmanı: Açık', 'Furniture Layer: On') : L('Mobilya Katmanı: Gizli', 'Furniture Layer: Hidden'),
        showFurniture ? '#059669' : '#475569'
      );
    },

    properties(ctx, w, h, t) {
      const phase = Math.floor(t * 3) % 3;
      const colors = ['#38bdf8', '#f59e0b', '#10b981'];
      const widths = [2, 4, 3];
      ctx.save();
      if (phase === 1) ctx.setLineDash([8, 5]);
      ctx.strokeStyle = colors[phase];
      ctx.lineWidth = widths[phase];
      ctx.beginPath(); ctx.moveTo(w * 0.18, h * 0.48); ctx.lineTo(w * 0.82, h * 0.48); ctx.stroke();
      ctx.restore();
      const labels = IS_EN
        ? ['Solid • 2px', 'Dashed • 4px', 'Green • 3px']
        : ['Sürekli • 2px', 'Kesik • 4px', 'Yeşil • 3px'];
      drawPill(ctx, w * 0.5, h * 0.78, labels[phase], '#0284c7');
    },

    match_prop(ctx, w, h, t) {
      const copied = t > 0.52;
      ctx.save(); ctx.setLineDash([7, 4]); ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(w * 0.16, h * 0.34); ctx.lineTo(w * 0.84, h * 0.34); ctx.stroke();
      ctx.restore();
      ctx.save();
      if (copied) { ctx.setLineDash([7, 4]); ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3.5; }
      else { ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; }
      ctx.beginPath(); ctx.moveTo(w * 0.16, h * 0.66); ctx.lineTo(w * 0.84, h * 0.66); ctx.stroke();
      ctx.restore();
      const fy = lerp(h * 0.34, h * 0.66, ease(clamp((t - 0.15) / 0.4, 0, 1)));
      drawPointer(ctx, w * 0.5, fy, t > 0.45 && t < 0.65, 0);
    },

    blocks(ctx, w, h, t) {
      const count = t < 0.33 ? 1 : (t < 0.66 ? 2 : 3);
      for (let i = 0; i < count; i++) {
        const bx = w * 0.18 + i * (w * 0.24), by = h * 0.34;
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(bx, by + 32); ctx.lineTo(bx, by);
        ctx.arc(bx, by + 32, 32, -Math.PI / 2, 0);
        ctx.stroke();
      }
      drawPill(ctx, w * 0.5, h * 0.86, `${L('Kapı Bloğu', 'Door Block')} × ${count}`, '#0284c7');
    },

    selection(ctx, w, h, t) {
      const sq = [w * 0.20, h * 0.34, 42, 42];
      const cc = [w * 0.72, h * 0.54], cr = 22;
      let fx, fy, press = false, leftSel = false, rightSel = false;
      if (t < 0.44) {
        const p = ease(clamp(t / 0.36, 0, 1));
        const sx = w * 0.10, sy = h * 0.16;
        fx = lerp(sx, w * 0.62, p); fy = lerp(sy, h * 0.84, p);
        press = t < 0.38;
        leftSel = fx >= sq[0] + sq[2] && fy >= sq[1] + sq[3];
        ctx.fillStyle = 'rgba(59,130,246,0.20)'; ctx.fillRect(sx, sy, fx - sx, fy - sy);
        ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 1.6; ctx.strokeRect(sx, sy, fx - sx, fy - sy);
      } else if (t < 0.52) {
        const p = ease((t - 0.44) / 0.08);
        fx = lerp(w * 0.62, w * 0.90, p); fy = lerp(h * 0.84, h * 0.16, p);
      } else {
        const p = ease(clamp((t - 0.52) / 0.36, 0, 1));
        const sx = w * 0.90, sy = h * 0.16;
        fx = lerp(sx, w * 0.46, p); fy = lerp(sy, h * 0.84, p);
        press = t < 0.90;
        rightSel = fx <= cc[0] + cr;
        leftSel = fx <= sq[0] + sq[2];
        ctx.fillStyle = 'rgba(16,185,129,0.20)'; ctx.fillRect(fx, sy, sx - fx, fy - sy);
        ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = '#10b981'; ctx.lineWidth = 1.6;
        ctx.strokeRect(fx, sy, sx - fx, fy - sy); ctx.restore();
      }
      ctx.strokeStyle = leftSel ? '#38bdf8' : '#cbd5e1'; ctx.lineWidth = leftSel ? 3 : 2;
      ctx.strokeRect(sq[0], sq[1], sq[2], sq[3]);
      ctx.strokeStyle = rightSel ? '#10b981' : '#cbd5e1'; ctx.lineWidth = rightSel ? 3 : 2;
      ctx.beginPath(); ctx.arc(cc[0], cc[1], cr, 0, TAU); ctx.stroke();
      drawPointer(ctx, fx, fy, press, 0);
    },

    studio_3d(ctx, w, h, t) {
      let rotY = 0.65, bh = 0.75, fx = w * 0.5, fy = h * 0.56, press = true;
      let col = { top: '#7ea2d6', front: '#5b82b8', side: '#466899', dark: '#37547d' };
      let label = '3D Orbit';
      if (t < 0.52) {
        const p = t / 0.52;
        rotY = 0.65 + Math.sin(p * TAU) * 0.85;
        fx = w * 0.5 + Math.sin(p * TAU) * (w * 0.22);
        fy = h * 0.64;
      } else {
        const p = (t - 0.52) / 0.48;
        const wave = Math.sin(p * Math.PI);
        bh = 0.45 + wave * 1.15;
        col = { top: '#34d399', front: '#10b981', side: '#059669', dark: '#047857' };
        fx = w * 0.60;
        fy = lerp(h * 0.66, h * 0.24, wave);
        label = `Push/Pull • H: ${Math.round(120 + wave * 180)}`;
      }
      draw3DBox(ctx, w * 0.5, h * 0.58, 0.75, 0.55, bh, 0.52, rotY, Math.min(w, h) * 0.24, col, false);
      drawPill(ctx, w * 0.5, h * 0.88, label, t < 0.52 ? '#0284c7' : '#059669');
      drawPointer(ctx, fx, fy, press, 0);
    },

    cabinet_3d(ctx, w, h, t) {
      const open = Math.sin(t * Math.PI);
      const cw = w * 0.42, ch = h * 0.66, x = w * 0.29, y = h * 0.14;
      ctx.fillStyle = '#92623a'; ctx.fillRect(x, y, cw, ch);
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.6; ctx.strokeRect(x, y, cw, ch);
      const upperH = ch * 0.58;
      ctx.fillStyle = '#1e293b'; ctx.fillRect(x + 4, y + 4, cw - 8, upperH - 6);
      const doorW = (cw - 8) * 0.52;
      ctx.fillStyle = '#c89f72'; ctx.fillRect(x + cw - 4 - doorW, y + 4, doorW, upperH - 6);
      const slideX = x + 4 + open * (cw - 8 - doorW) * 0.85;
      ctx.fillStyle = '#deb887'; ctx.fillRect(slideX, y + 4, doorW, upperH - 6);
      ctx.strokeStyle = '#0f172a'; ctx.strokeRect(slideX, y + 4, doorW, upperH - 6);
      ctx.fillStyle = '#334155'; ctx.fillRect(slideX + 6, y + upperH * 0.35, 3, upperH * 0.30);
      const drY = y + upperH + 2, drH = (ch - upperH - 6) / 2;
      for (let i = 0; i < 2; i++) {
        const shift = open * (i === 0 ? 14 : 6);
        const dy = drY + i * drH + shift * 0.35;
        ctx.fillStyle = '#c89f72';
        ctx.fillRect(x + 4 + shift * 0.2, dy, cw - 8, drH - 3);
        ctx.strokeStyle = '#0f172a';
        ctx.strokeRect(x + 4 + shift * 0.2, dy, cw - 8, drH - 3);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(w * 0.5 - 12 + shift * 0.2, dy + drH * 0.45, 24, 3);
      }
      const pct = Math.round(open * 100);
      drawPill(ctx, w * 0.5, h * 0.90, L(`Sürgü + Çekmece %${pct}`, `Sliding + Drawer ${pct}%`), '#b45309');
    },

    sheet_metal(ctx, w, h, t) {
      const ang = Math.sin(t * Math.PI) * (Math.PI / 2);
      const bx = w * 0.42, by = h * 0.66, len = 56;
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx - len * 0.85, by); ctx.lineTo(bx, by);
      ctx.lineTo(bx + Math.cos(ang) * len, by - Math.sin(ang) * len);
      ctx.stroke();
      drawDot(ctx, bx, by, '#f59e0b');
      drawPill(ctx, w * 0.5, h * 0.88, `${L('Büküm', 'Bend')}: ${Math.round(ang * 180 / Math.PI)}°`, '#0f766e');
    },

    stl_viewer(ctx, w, h, t) {
      const wire = t > 0.5;
      const rotY = t * TAU;
      const col = { top: '#93c5fd', front: '#3b82f6', side: '#2563eb', dark: '#1d4ed8' };
      draw3DBox(ctx, w * 0.5, h * 0.54, 0.72, 0.72, 0.92, 0.52, rotY, Math.min(w, h) * 0.24, col, wire);
      drawPill(
        ctx, w * 0.5, h * 0.88,
        wire ? L('STL • Tel Kafes', 'STL • Wireframe') : L('STL • Katı Model', 'STL • Solid Model'),
        '#0284c7'
      );
    },

    site_pin(ctx, w, h, t) {
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.16, h * 0.22, w * 0.68, h * 0.58);
      ctx.beginPath(); ctx.moveTo(w * 0.50, h * 0.22); ctx.lineTo(w * 0.50, h * 0.80); ctx.stroke();
      const px = w * 0.34, py = h * 0.48;
      if (t >= 0.35) {
        const s = ease(clamp((t - 0.35) / 0.18, 0, 1));
        ctx.fillStyle = 'rgba(239,68,68,0.35)';
        ctx.beginPath(); ctx.arc(px, py, 11 * s, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.2; ctx.stroke();
        if (s > 0.8) drawPill(ctx, px + 52, py - 14, L('Kolon + Foto', 'Column + Photo'), '#dc2626');
      }
      const fx = t < 0.35 ? lerp(w * 0.72, px, ease(t / 0.35)) : px;
      const fy = t < 0.35 ? lerp(h * 0.76, py, ease(t / 0.35)) : py;
      drawPointer(ctx, fx, fy, t >= 0.30 && t < 0.48, t >= 0.35 ? clamp((t - 0.35) / 0.18, 0, 1) : 0);
    },

    pdf_report(ctx, w, h, t) {
      const x = w * 0.26, y = h * 0.14, bw = w * 0.48, bh = h * 0.72;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, bw, bh);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(x, y, bw, 18);
      const rows = Math.max(1, Math.ceil(ease(t) * 4));
      ctx.fillStyle = '#cbd5e1';
      for (let i = 0; i < rows; i++) {
        ctx.fillRect(x + 10, y + 26 + i * 14, bw - 20, 7);
      }
      drawPill(ctx, w * 0.5, h * 0.86, L('PDF Teklif & Rapor', 'PDF Proposal & Report'), '#dc2626');
    },

    photo_markup(ctx, w, h, t) {
      ctx.fillStyle = '#1e293b'; ctx.fillRect(w * 0.16, h * 0.18, w * 0.68, h * 0.62);
      ctx.strokeStyle = '#64748b'; ctx.strokeRect(w * 0.24, h * 0.28, w * 0.52, h * 0.42);
      const p = ease(clamp(t / 0.7, 0, 1));
      const ex = lerp(w * 0.24, w * 0.76, p);
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(w * 0.24, h * 0.50); ctx.lineTo(ex, h * 0.50); ctx.stroke();
      if (p > 0.6) drawPill(ctx, w * 0.5, h * 0.40, '240 cm', '#d97706');
    },

    boq_drc(ctx, w, h, t) {
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.2;
      ctx.strokeRect(w * 0.18, h * 0.24, w * 0.64, h * 0.48);
      if (t < 0.5) {
        drawPill(ctx, w * 0.5, h * 0.48, L('Metraj: 42.6 m²', 'BOQ: 42.6 m²'), '#059669');
      } else {
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(w * 0.50, h * 0.48, 16, 0, TAU); ctx.stroke();
        drawPill(ctx, w * 0.5, h * 0.84, L('Denetim: 1 Uyarı', 'Rule Check: 1 Warning'), '#e11d48');
      }
    },

    cut_opt(ctx, w, h, t) {
      const x = w * 0.16, y = h * 0.18, bw = w * 0.68, bh = h * 0.58;
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.strokeRect(x, y, bw, bh);
      const blocks = [
        [0, 0, 0.55, 0.52, '#3b82f6'],
        [0.57, 0, 0.43, 0.52, '#10b981'],
        [0, 0.55, 0.38, 0.45, '#f59e0b'],
        [0.40, 0.55, 0.50, 0.45, '#8b5cf6']
      ];
      const shown = Math.max(1, Math.ceil(ease(t) * blocks.length));
      for (let i = 0; i < shown; i++) {
        const b = blocks[i];
        ctx.fillStyle = b[4];
        ctx.fillRect(x + b[0] * bw + 2, y + b[1] * bh + 2, b[2] * bw - 4, b[3] * bh - 4);
      }
      drawPill(ctx, w * 0.5, h * 0.88, L('Verimlilik: %94', 'Efficiency: 94%'), '#4f46e5');
    },

    tlib_share(ctx, w, h, t) {
      const p = ease(clamp(t / 0.75, 0, 1));
      ctx.strokeStyle = '#8b5cf6'; ctx.lineWidth = 2.2;
      ctx.strokeRect(w * 0.14, h * 0.28, 46, 44);
      ctx.strokeStyle = '#38bdf8';
      ctx.strokeRect(w * 0.68, h * 0.28, 46, 44);
      ctx.fillStyle = '#c4b5fd'; ctx.font = 'bold 10px Inter'; ctx.textAlign = 'center';
      ctx.fillText('.tlib', w * 0.14 + 23, h * 0.54);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(L('Bloklar', 'Blocks'), w * 0.68 + 23, h * 0.54);
      const bx = lerp(w * 0.36, w * 0.64, p);
      ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(w * 0.36, h * 0.50); ctx.lineTo(bx, h * 0.50); ctx.stroke();
      drawDot(ctx, bx, h * 0.50, '#10b981');
      drawPill(ctx, w * 0.5, h * 0.86, L('Blok Paketi Aktarımı', 'Block Pack Transfer'), '#7c3aed');
    },

    cli_input(ctx, w, h, t) {
      const cmd = '> rec 400x300';
      const typed = cmd.slice(0, Math.max(2, Math.floor(clamp(t / 0.52, 0, 1) * cmd.length)));
      ctx.fillStyle = '#020617';
      ctx.fillRect(w * 0.12, h * 0.68, w * 0.76, 24);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.4;
      ctx.strokeRect(w * 0.12, h * 0.68, w * 0.76, 24);
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'left';
      ctx.fillText(typed + (t < 0.55 ? '_' : ''), w * 0.16, h * 0.68 + 15);
      if (t >= 0.55) {
        const p = ease((t - 0.55) / 0.35);
        ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.6;
        ctx.strokeRect(w * 0.28, h * 0.16, w * 0.44 * p, h * 0.40 * p);
      }
    },

    cli_macro(ctx, w, h, t) {
      const cmd = L('> oda 400x350 20', '> room 400x350 20');
      const typed = cmd.slice(0, Math.max(2, Math.floor(clamp(t / 0.45, 0, 1) * cmd.length)));
      ctx.fillStyle = '#020617';
      ctx.fillRect(w * 0.10, h * 0.70, w * 0.80, 22);
      ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 1.4;
      ctx.strokeRect(w * 0.10, h * 0.70, w * 0.80, 22);
      ctx.fillStyle = '#c4b5fd'; ctx.font = 'bold 10.5px monospace'; ctx.textAlign = 'left';
      ctx.fillText(typed, w * 0.14, h * 0.70 + 14);
      if (t >= 0.48) {
        const p = ease((t - 0.48) / 0.35);
        const rw = w * 0.48 * p, rh = h * 0.42 * p;
        ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 5;
        ctx.strokeRect(w * 0.5 - rw / 2, h * 0.38 - rh / 2, rw, rh);
      }
    },

    task_tracker(ctx, w, h, t) {
      const x = w * 0.14, bw = w * 0.72;
      const done = Math.min(3, Math.floor(t * 3.8));
      const labels = IS_EN
        ? ['Column Check', 'Cable Takeoff', 'Site Report']
        : ['Kolon Kontrolü', 'Kablo Metrajı', 'Saha Raporu'];
      for (let i = 0; i < 3; i++) {
        const y = h * 0.16 + i * 26;
        const ok = i < done;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x, y, bw, 20);
        ctx.strokeStyle = ok ? '#10b981' : '#475569'; ctx.lineWidth = 1.4;
        ctx.strokeRect(x, y, bw, 20);
        drawDot(ctx, x + 12, y + 10, ok ? '#10b981' : '#f59e0b');
        ctx.fillStyle = '#e2e8f0'; ctx.font = '600 9.5px Inter'; ctx.textAlign = 'left';
        ctx.fillText(labels[i], x + 22, y + 13);
      }
      drawPill(ctx, w * 0.5, h * 0.88, `${L('Tamamlanan', 'Completed')}: ${done}/3`, '#0f766e');
    },

    construction_calc(ctx, w, h, t) {
      const p = ease(clamp(t / 0.65, 0, 1));
      const x = w * 0.18, y = h * 0.20, bw = 54, bh = 54;
      ctx.fillStyle = 'rgba(148,163,184,0.22)';
      ctx.fillRect(x, y, bw, bh);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
      ctx.strokeRect(x, y, bw, bh);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x + 10, y + 10, 8, 34);
      ctx.fillRect(x + 36, y + 10, 8, 34);
      ctx.fillRect(x + 10, y + 23, 34, 8);
      drawPill(ctx, w * 0.68, h * 0.34, `${L('Beton', 'Concrete')}: ${(12.4 * p).toFixed(1)} m³`, '#0284c7');
      drawPill(ctx, w * 0.68, h * 0.62, `${L('Çelik', 'Steel')}: ${Math.round(420 * p)} kg`, '#059669');
    },

    cnc_machining(ctx, w, h, t) {
      const cx = w * 0.34, cy = h * 0.50, r = 24;
      const rot = t * TAU;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, TAU); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.restore();
      drawPill(ctx, w * 0.72, h * 0.36, '3820 RPM', '#0f766e');
      drawPill(ctx, w * 0.72, h * 0.64, 'M10 • Ø8.5', '#4f46e5');
    },

    electrical_calc(ctx, w, h, t) {
      const l = w * 0.16, tp = h * 0.16, bw = w * 0.68, bh = h * 0.56;
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2;
      ctx.strokeRect(l, tp, bw, bh);
      const glow = 0.4 + 0.6 * Math.sin(t * Math.PI);
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          const lx = l + (c + 0.5) * (bw / 3);
          const ly = tp + (r + 0.5) * (bh / 2);
          ctx.fillStyle = `rgba(251,191,36,${0.28 * glow})`;
          ctx.beginPath(); ctx.arc(lx, ly, 11, 0, TAU); ctx.fill();
          drawDot(ctx, lx, ly, '#f59e0b');
        }
      }
      drawPill(ctx, w * 0.5, h * 0.86, L('6 Armatür • 2.5 mm² Cu', '6 Fixtures • 2.5 mm² Cu'), '#d97706');
    },

    home_2d3d(ctx, w, h, t) {
      const cx = w * 0.5, cy = h * 0.52;

      if (t < 0.45) {
        const p = ease(clamp(t / 0.34, 0, 1));
        const rw = Math.min(w * 0.56, 260), rh = Math.min(h * 0.48, 160);
        const x = cx - rw / 2, y = cy - rh / 2;

        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3.2;
        ctx.strokeRect(x, y, rw * p, rh * p);

        if (p > 0.55) {
          const ip = ease((p - 0.55) / 0.45);
          ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(x + rw * 0.52, y);
          ctx.lineTo(x + rw * 0.52, y + rh * ip);
          ctx.moveTo(x + rw * 0.52, y + rh * 0.52);
          ctx.lineTo(x + rw * (0.52 + 0.48 * ip), y + rh * 0.52);
          ctx.stroke();

          ctx.strokeStyle = '#10b981'; ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(x + rw * 0.22, y + rh, 22 * ip, -Math.PI / 2, 0);
          ctx.stroke();
        }

        if (p > 0.85) {
          ctx.strokeStyle = 'rgba(6, 182, 212, 0.75)'; ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(x, y - 16); ctx.lineTo(x + rw, y - 16);
          ctx.moveTo(x - 16, y); ctx.lineTo(x - 16, y + rh);
          ctx.stroke();
          drawPill(ctx, cx, y - 24, '640 cm', '#0284c7');
          drawPill(ctx, x + rw * 0.26, cy, L('Salon • 22.4 m²', 'Living Room • 22.4 m²'), '#059669');
        }
        drawPill(ctx, cx, h - 22, L('2D Hassas Kat Planı & Ölçülendirme', 'Precision 2D Floor Plan & Dimensions'), '#0284c7');
      } else {
        const p3 = (t - 0.45) / 0.55;
        const rise = ease(clamp(p3 / 0.28, 0, 1));
        const rotY = 0.55 + p3 * 2.2;
        const sc = Math.min(w, h) * 0.24;
        const bh = 0.25 + rise * 0.85;

        draw3DBox(ctx, cx - sc * 0.28, cy + 18, 0.72, 0.62, bh, 0.50, rotY, sc,
          { top: '#7dd3fc', front: '#0284c7', side: '#0369a1', dark: '#075985' }, false);
        draw3DBox(ctx, cx + sc * 0.46, cy + 18, 0.42, 0.50, bh * 0.78, 0.50, rotY, sc,
          { top: '#6ee7b7', front: '#10b981', side: '#059669', dark: '#047857' }, false);

        drawPill(ctx, cx, h - 22, `${L('3D Stüdyo • Yükseklik', '3D Studio • Height')}: ${Math.round(rise * 280)} cm`, '#059669');
      }
    },

    home_workflow(ctx, w, h, t) {
      const midY = h * 0.50;
      const mobX = w * 0.19, cloudX = w * 0.50, pcX = w * 0.80;

      // 1. Mobile (Field)
      const mw = 68, mh = 114;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(mobX - mw / 2, midY - mh / 2, mw, mh);
      ctx.strokeStyle = t < 0.35 ? '#10b981' : '#475569';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(mobX - mw / 2, midY - mh / 2, mw, mh);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.6;
      ctx.strokeRect(mobX - 20, midY - 26, 40, 34);
      drawDot(ctx, mobX + 6, midY - 12, '#ef4444');
      drawPill(ctx, mobX, midY + mh / 2 + 18, L('1. Saha (Mobil)', '1. Field (Mobile)'), '#059669');

      // 2. Tamgam Cloud
      const pulse = 1 + Math.sin(t * TAU * 2) * 0.08;
      ctx.save();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
      ctx.fillStyle = 'rgba(2, 132, 199, 0.20)';
      ctx.beginPath(); ctx.arc(cloudX, midY - 6, 28 * pulse, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 11px Inter'; ctx.textAlign = 'center';
      ctx.fillText('CLOUD', cloudX, midY - 2);
      drawPill(ctx, cloudX, midY + 46, '2. Tamgam Cloud', '#0284c7');

      // 3. Desktop Monitor (Office)
      const pw = 116, ph = 78;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(pcX - pw / 2, midY - ph / 2 - 8, pw, ph);
      ctx.strokeStyle = t > 0.62 ? '#38bdf8' : '#475569';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(pcX - pw / 2, midY - ph / 2 - 8, pw, ph);
      ctx.fillStyle = '#475569';
      ctx.fillRect(pcX - 18, midY + ph / 2 - 4, 36, 6);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5;
      ctx.strokeRect(pcX - 44, midY - 32, 52, 42);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(pcX + 16, midY - 30, 30, 8);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(pcX + 16, midY - 16, 26, 6);
      ctx.fillRect(pcX + 16, midY - 4, 30, 6);
      drawPill(ctx, pcX, midY + ph / 2 + 22, L('3. Ofis (DXF/PDF)', '3. Office (DXF/PDF)'), '#4f46e5');

      // Flow Arrows & Data Packets
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(mobX + mw / 2 + 6, midY - 6); ctx.lineTo(cloudX - 32, midY - 6);
      ctx.moveTo(cloudX + 32, midY - 6); ctx.lineTo(pcX - pw / 2 - 6, midY - 6);
      ctx.stroke();
      ctx.restore();

      const p1 = (t * 2) % 1;
      const dot1X = lerp(mobX + mw / 2 + 8, cloudX - 34, p1);
      const dot2X = lerp(cloudX + 34, pcX - pw / 2 - 8, p1);
      drawDot(ctx, dot1X, midY - 6, '#10b981');
      drawDot(ctx, dot2X, midY - 6, '#38bdf8');
    }
  };

  const IDLE_FRAME = {
    theme_grid: 0.25, iso_grid: 0.90, snap: 0.42, scale_calibrate: 0.92,
    dim_input: 0.72, ortho: 0.38, magnifier: 0.25, mobile_ui: 0.25,
    dxf_io: 0.78, tracing: 0.82, cloud_sync: 0.50,
    line: 0.85, polyline: 0.90, smart_wall: 0.85, circle: 0.78, arc: 0.85,
    rectangle: 0.82, ellipse: 0.80, polygon: 0.82, donut: 0.80, ttr: 0.78,
    tangent: 0.82, freehand: 0.85, smart_pen: 0.80, quick_room: 0.90, grid_axis: 0.88,
    trim: 0.40, extend: 0.82, offset: 0.78, rotate: 0.75, mirror: 0.80,
    array: 0.82, chamfer: 0.82, fillet: 0.82, scale_obj: 0.78, lengthen: 0.78, align_move: 0.80,
    group: 0.78, explode_join: 0.45, wrap: 0.75, bool_union: 0.75, bool_diff: 0.75,
    bool_inter: 0.75, bool_xor: 0.75,
    dim_smart: 0.78, dim_angular: 0.80, quick_measure: 0.78, area_calc: 0.80,
    hatch: 0.82, text_leader: 0.85, table: 0.75,
    layers: 0.30, properties: 0.45, match_prop: 0.75, blocks: 0.80,
    selection: 0.35, studio_3d: 0.76, cabinet_3d: 0.50, sheet_metal: 0.45,
    stl_viewer: 0.25, site_pin: 0.70, pdf_report: 0.80, photo_markup: 0.80,
    boq_drc: 0.25, cut_opt: 0.85,
    tlib_share: 0.80, cli_input: 0.85, cli_macro: 0.85,
    task_tracker: 0.65, construction_calc: 0.85, cnc_machining: 0.25, electrical_calc: 0.50,
    home_2d3d: 0.72, home_workflow: 0.50
  };

  let redrawAllVisibleFn = null;

  function renderCanvasAt(cv, t) {
    const fn = demos[cv.dataset.demo];
    if (!fn) return;
    const rect = cv.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (cv.width !== targetW || cv.height !== targetH) {
      cv.width = targetW;
      cv.height = targetH;
    }
    const ctx = cv.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    drawGrid(ctx, rect.width, rect.height, false);
    fn(ctx, rect.width, rect.height, t);
    ctx.restore();
  }

  function setupCanvasDemos() {
    const canvases = Array.from(document.querySelectorAll('canvas[data-demo]'));
    if (!canvases.length) return;

    let activeCv = null;
    let activeWrap = null;
    let startTime = 0;
    let rafId = null;

    function drawIdle(cv) {
      const idleT = IDLE_FRAME[cv.dataset.demo] !== undefined ? IDLE_FRAME[cv.dataset.demo] : 0.80;
      renderCanvasAt(cv, idleT);
    }

    function stopActive() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (activeWrap) activeWrap.classList.remove('is-playing');
      if (activeCv) drawIdle(activeCv);
      activeCv = null;
      activeWrap = null;
    }

    function loop(now) {
      if (!activeCv) return;
      const t = ((now - startTime) % 3200) / 3200;
      renderCanvasAt(activeCv, t);
      rafId = requestAnimationFrame(loop);
    }

    function startDemo(cv, wrap) {
      if (activeCv === cv) return;
      stopActive();
      activeCv = cv;
      activeWrap = wrap;
      if (activeWrap) activeWrap.classList.add('is-playing');
      startTime = performance.now();
      rafId = requestAnimationFrame(loop);
    }

    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting && e.target !== activeCv) {
          requestAnimationFrame(() => drawIdle(e.target));
        }
      });
    }, { rootMargin: '180px 0px', threshold: 0.01 });

    canvases.forEach((cv) => {
      if (cv.dataset.autoplay === 'true') return;
      const wrap = cv.closest('.mini-demo-wrap, .demo-stage');
      const triggerEl = cv.closest('.guide-tool-card, .feature-card, .demo-split-card') || wrap || cv;

      io.observe(cv);

      triggerEl.addEventListener('mouseenter', () => startDemo(cv, wrap));
      triggerEl.addEventListener('mouseleave', () => {
        if (activeCv === cv) stopActive();
      });

      if (wrap) {
        wrap.addEventListener('click', (e) => {
          e.stopPropagation();
          if (activeCv === cv) stopActive();
          else startDemo(cv, wrap);
        });
      }
    });

    // Ana sayfadaki büyük vitrin demolarını ekranda göründükçe otomatik oynat
    const autoCanvases = canvases.filter((cv) => cv.dataset.autoplay === 'true');
    if (autoCanvases.length) {
      const visibleAuto = new Set();
      let autoRaf = null;
      const autoStart = performance.now();

      function autoLoop(now) {
        if (!visibleAuto.size) {
          autoRaf = null;
          return;
        }
        const t = ((now - autoStart) % 5200) / 5200;
        visibleAuto.forEach((cv) => renderCanvasAt(cv, t));
        autoRaf = requestAnimationFrame(autoLoop);
      }

      const autoIo = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) visibleAuto.add(e.target);
          else visibleAuto.delete(e.target);
        });
        if (visibleAuto.size && !autoRaf) {
          autoRaf = requestAnimationFrame(autoLoop);
        }
      }, { threshold: 0.1 });

      autoCanvases.forEach((cv) => autoIo.observe(cv));
    }

    redrawAllVisibleFn = () => {
      requestAnimationFrame(() => {
        canvases.forEach((cv) => {
          if (cv === activeCv || cv.dataset.autoplay === 'true') return;
          const r = cv.getBoundingClientRect();
          if (r.width > 10 && r.bottom > -120 && r.top < window.innerHeight + 120) {
            drawIdle(cv);
          }
        });
      });
    };

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (redrawAllVisibleFn) redrawAllVisibleFn();
      }, 150);
    });
  }

  function setupPlatformFilters() {
    const pills = Array.from(document.querySelectorAll('[data-platform-filter]'));
    const searchInput = document.getElementById('guide-search-input');
    const searchBtn = document.getElementById('guide-search-btn');
    const statusBar = document.getElementById('guide-filter-status');
    const statusText = document.getElementById('guide-filter-status-text');
    const emptyState = document.getElementById('guide-empty-state');
    const resetBtns = Array.from(document.querySelectorAll('[data-reset-filters]'));

    if (!pills.length && !searchInput) return;

    let activePlatform = 'all';

    const leafItems = Array.from(document.querySelectorAll('[data-platform]')).filter(
      (el) => !el.querySelector('[data-platform]')
    );

    const searchIndex = leafItems.map((el) => ({
      el,
      plat: (el.getAttribute('data-platform') || 'both').toLowerCase(),
      text: normTR(el.textContent)
    }));

    function matchesPlatform(itemPlat, filter) {
      if (filter === 'all') return true;
      if (filter === 'desktop-only') return itemPlat === 'desktop';
      if (filter === 'mobile-only') return itemPlat === 'mobile';
      if (filter === 'both-only') return itemPlat === 'both';
      if (filter === 'desktop') return itemPlat === 'desktop' || itemPlat === 'both';
      if (filter === 'mobile') return itemPlat === 'mobile' || itemPlat === 'both';
      return true;
    }

    function applyFilter(scrollToFirst) {
      const rawQ = searchInput ? searchInput.value.trim() : '';
      const q = normTR(rawQ);
      let visibleCount = 0;
      let firstVisibleEl = null;

      searchIndex.forEach((item) => {
        const okPlat = matchesPlatform(item.plat, activePlatform);
        const okQuery = !q || item.text.includes(q);
        const show = okPlat && okQuery;
        item.el.classList.toggle('platform-hidden', !show);
        if (show) {
          visibleCount++;
          if (!firstVisibleEl) firstVisibleEl = item.el;
        }
      });

      document.querySelectorAll('.content-box-style').forEach((box) => {
        const inner = box.querySelectorAll('[data-platform]');
        if (!inner.length) return;
        const anyVisible = Array.from(inner).some((el) => !el.classList.contains('platform-hidden'));
        box.classList.toggle('platform-hidden', !anyVisible);
      });

      document.querySelectorAll('[data-category-group]').forEach((grp) => {
        const anyVisible = Array.from(grp.querySelectorAll('[data-platform]')).some(
          (el) => !el.querySelector('[data-platform]') && !el.classList.contains('platform-hidden')
        );
        grp.classList.toggle('platform-hidden', !anyVisible);

        if (grp.id) {
          const navLink = document.querySelector(`.docs-nav a[href="#${grp.id}"]`);
          if (navLink && navLink.parentElement) {
            navLink.parentElement.classList.toggle('platform-hidden', !anyVisible);
          }
        }
      });

      const isFiltered = activePlatform !== 'all' || q.length > 0;
      if (statusBar && statusText) {
        statusBar.classList.toggle('visible', isFiltered);
        const filterNames = IS_EN
          ? {
              'all': 'All',
              'desktop-only': 'Desktop Only',
              'mobile-only': 'Mobile Only',
              'both-only': 'Shared Tools',
              'desktop': 'Desktop (Windows)',
              'mobile': 'Mobile (Android)'
            }
          : {
              'all': 'Tümü',
              'desktop-only': 'Masaüstüne Özel',
              'mobile-only': 'Mobile Özel',
              'both-only': 'Ortak Araçlar',
              'desktop': 'Masaüstü (Windows)',
              'mobile': 'Mobil (Android)'
            };
        const label = filterNames[activePlatform] || L('Filtre', 'Filter');
        statusText.textContent = q
          ? (IS_EN
              ? `Found ${visibleCount} result(s) for "${rawQ}" (${label})`
              : `"${rawQ}" (${label}) için ${visibleCount} sonuç bulundu`)
          : (IS_EN
              ? `${label}: showing ${visibleCount} tools/sections`
              : `${label}: ${visibleCount} araç/bölüm gösteriliyor`);
      }

      if (emptyState) {
        emptyState.classList.toggle('visible', isFiltered && visibleCount === 0);
      }

      if (window.AOS) {
        document.querySelectorAll('[data-aos]').forEach((el) => el.classList.add('aos-animate'));
        try { window.AOS.refresh(); } catch (_) {}
      }

      if (redrawAllVisibleFn) redrawAllVisibleFn();

      if (scrollToFirst && firstVisibleEl) {
        const y = firstVisibleEl.getBoundingClientRect().top + window.scrollY - 120;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    }

    function resetAll() {
      activePlatform = 'all';
      if (searchInput) searchInput.value = '';
      pills.forEach((p) => p.classList.toggle('active', p.getAttribute('data-platform-filter') === 'all'));
      applyFilter(false);
    }

    pills.forEach((btn) => {
      btn.addEventListener('click', () => {
        activePlatform = btn.getAttribute('data-platform-filter') || 'all';
        pills.forEach((p) => p.classList.toggle('active', p === btn));
        applyFilter(false);
      });
    });

    if (searchInput) {
      let debounceTimer = null;
      searchInput.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => applyFilter(false), 120);
      });
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          applyFilter(true);
        }
      });
    }

    if (searchBtn) {
      searchBtn.addEventListener('click', () => applyFilter(true));
    }

    resetBtns.forEach((b) => b.addEventListener('click', resetAll));
  }

  function boot() {
    try { setupPlatformFilters(); } catch (e) { console.error('TamgamCAD filter error:', e); }
    try { setupCanvasDemos(); } catch (e) { console.error('TamgamCAD demo error:', e); }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();