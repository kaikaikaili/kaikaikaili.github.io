/* 轻量 SVG 图表库（零依赖）：工具函数 + 柱状图 / 气泡散点 / 时间序列 / 环形图 */
(function () {
  const NS = 'http://www.w3.org/2000/svg';

  const U = {
    s(tag, attrs, children) {
      const node = document.createElementNS(NS, tag);
      if (attrs) {
        for (const k in attrs) {
          const v = attrs[k];
          if (v == null) continue;
          if (k === 'text') node.textContent = v;
          else node.setAttribute(k, v);
        }
      }
      if (children) for (const c of children) if (c != null) node.appendChild(c);
      return node;
    },
    pad2(n) { return String(n).padStart(2, '0'); },
    fmtPace(sec) { sec = Math.round(sec); return Math.floor(sec / 60) + ':' + U.pad2(sec % 60); },
    fmtDur(sec) {
      sec = Math.round(sec);
      const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
      return h ? h + ':' + U.pad2(m) + ':' + U.pad2(s) : m + ':' + U.pad2(s);
    },
    fmtNum(n, d) { d = d || 0; return Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); },
    clamp(v, a, b) { return Math.max(a, Math.min(b, v)); },
    debounce(fn, ms) {
      let t;
      return function () { clearTimeout(t); t = setTimeout(() => fn.apply(this, arguments), ms); };
    },
    niceTicks(min, max, count) {
      count = count || 5;
      if (min === max) max = min + 1;
      const raw = (max - min) / count;
      const mag = Math.pow(10, Math.floor(Math.log10(raw)));
      const norm = raw / mag;
      const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
      const start = Math.ceil(min / step - 1e-9) * step;
      const ticks = [];
      for (let v = start; v <= max + step * 1e-6; v += step) ticks.push(Number(v.toFixed(6)));
      return ticks;
    },
    linePath(pts) {
      return pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
    },
    smoothPath(pts) {
      if (!pts.length) return '';
      if (pts.length === 1) return 'M' + pts[0][0].toFixed(1) + ',' + pts[0][1].toFixed(1);
      let d = 'M' + pts[0][0].toFixed(1) + ',' + pts[0][1].toFixed(1);
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
        const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
        d += 'C' + c1x.toFixed(1) + ',' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ',' + c2y.toFixed(1) + ' ' + p2[0].toFixed(1) + ',' + p2[1].toFixed(1);
      }
      return d;
    },
    showTip(html, evt) {
      const t = document.getElementById('tooltip');
      t.innerHTML = html;
      t.classList.add('show');
      U.moveTip(evt);
    },
    moveTip(evt) {
      const t = document.getElementById('tooltip');
      const pad = 14;
      const w = t.offsetWidth, h = t.offsetHeight;
      let x = evt.clientX + pad, y = evt.clientY + pad;
      if (x + w > window.innerWidth - 8) x = evt.clientX - w - pad;
      if (y + h > window.innerHeight - 8) y = evt.clientY - h - pad;
      if (x < 8) x = 8;
      if (y < 8) y = 8;
      t.style.left = x + 'px';
      t.style.top = y + 'px';
    },
    hideTip() {
      const t = document.getElementById('tooltip');
      t.classList.remove('show');
    },
  };

  /* ---------------- 柱状图（可堆叠 + 移动平均线） ---------------- */
  function barChart(container, spec) {
    container.innerHTML = '';
    const W = Math.max(300, container.clientWidth), H = container.clientHeight || 300;
    const m = { l: 38, r: 12, t: 16, b: 28 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const bars = spec.bars, n = bars.length;
    const maxVal = Math.max(1e-9, ...bars.map(b => b.total));
    let yTicks, yMax;
    if (spec.yTicks) {
      yTicks = spec.yTicks;
      yMax = spec.yMax || yTicks[yTicks.length - 1];
    } else {
      yTicks = U.niceTicks(0, maxVal * 1.05, 4);
      yMax = yTicks[yTicks.length - 1] || 1;
      if (yMax < maxVal) {
        const step = yTicks.length > 1 ? yTicks[1] - yTicks[0] : yMax;
        yMax += step;
        yTicks.push(yMax);
      }
    }
    const Y = v => m.t + ih - (v / yMax) * ih;
    const slot = iw / n;
    const cx = i => m.l + slot * (i + 0.5);
    const barW = Math.max(3, Math.min(22, slot * 0.62));

    const svg = U.s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'chart-svg' });

    for (const t of yTicks) {
      const y = Y(t);
      svg.appendChild(U.s('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, class: 'grid-line' }));
      svg.appendChild(U.s('text', { x: m.l - 8, y: y + 3.5, class: 'axis-text', 'text-anchor': 'end', text: spec.yFmt ? spec.yFmt(t) : String(t) }));
    }
    for (const idx of (spec.xTicks || [])) {
      svg.appendChild(U.s('text', { x: cx(idx), y: H - 8, class: 'axis-text', 'text-anchor': 'middle', text: bars[idx].label }));
    }

    const hover = U.s('rect', { x: m.l, y: m.t, width: slot, height: ih, rx: 6, class: 'hover-band', visibility: 'hidden' });
    svg.appendChild(hover);

    const gBars = U.s('g');
    bars.forEach((b, i) => {
      let acc = 0;
      for (const part of (b.parts || [{ value: b.total, color: '#c9f73a' }])) {
        if (!part.value) continue;
        const yTop = Y(acc + part.value), yBot = Y(acc);
        const h = yBot - yTop;
        if (h > 0.35) {
          gBars.appendChild(U.s('rect', {
            x: cx(i) - barW / 2, y: yTop, width: barW, height: h,
            rx: Math.min(3, barW / 2), fill: part.color, opacity: part.opacity || 0.92,
          }));
        }
        acc += part.value;
      }
    });
    svg.appendChild(gBars);

    if (spec.ma) {
      const pts = [];
      spec.ma.forEach((v, i) => { if (v != null) pts.push([cx(i), Y(v)]); });
      if (pts.length > 1) {
        svg.appendChild(U.s('path', {
          d: U.smoothPath(pts), fill: 'none', stroke: spec.maColor || 'rgba(238,242,248,.8)',
          'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-dasharray': '5 4',
        }));
      }
    }

    const overlay = U.s('rect', { x: m.l, y: m.t, width: iw, height: ih, fill: 'transparent', style: 'cursor:crosshair' });
    overlay.addEventListener('mousemove', evt => {
      const rect = svg.getBoundingClientRect();
      const mx = evt.clientX - rect.left;
      const idx = U.clamp(Math.floor((mx - m.l) / slot), 0, n - 1);
      hover.setAttribute('x', cx(idx) - slot / 2);
      hover.setAttribute('visibility', 'visible');
      U.showTip(spec.tip(idx), evt);
    });
    overlay.addEventListener('mouseleave', () => { hover.setAttribute('visibility', 'hidden'); U.hideTip(); });
    svg.appendChild(overlay);
    container.appendChild(svg);
  }

  /* ---------------- 气泡散点 ---------------- */
  function bubbleScatter(container, spec) {
    container.innerHTML = '';
    const W = Math.max(300, container.clientWidth), H = container.clientHeight || 320;
    const m = { l: 44, r: 14, t: 16, b: 40 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const xs = spec.points.map(spec.getX), ys = spec.points.map(spec.getY);
    let xmin = spec.xDomain ? spec.xDomain[0] : Math.min(...xs);
    let xmax = spec.xDomain ? spec.xDomain[1] : Math.max(...xs);
    let ymin = spec.yDomain ? spec.yDomain[0] : Math.min(...ys);
    let ymax = spec.yDomain ? spec.yDomain[1] : Math.max(...ys);
    if (!spec.xDomain) { const p = (xmax - xmin) * 0.07 || 1; xmin -= p; xmax += p; }
    if (!spec.yDomain) { const p = (ymax - ymin) * 0.09 || 1; ymin -= p; ymax += p; }
    const xt = spec.xTicks || U.niceTicks(xmin, xmax, spec.xTickCount || 5);
    const yt = spec.yTicks || U.niceTicks(ymin, ymax, spec.yTickCount || 5);
    const X = v => { let t = (v - xmin) / (xmax - xmin); if (spec.invertX) t = 1 - t; return m.l + t * iw; };
    const Y = v => { let t = (v - ymin) / (ymax - ymin); if (spec.invertY) t = 1 - t; return m.t + ih - t * ih; };

    const svg = U.s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'chart-svg' });
    container.appendChild(svg);

    for (const t of yt) {
      const y = Y(t);
      if (y < m.t - 1 || y > m.t + ih + 1) continue;
      svg.appendChild(U.s('line', { x1: m.l, x2: m.l + iw, y1: y, y2: y, class: 'grid-line' }));
      svg.appendChild(U.s('text', { x: m.l - 8, y: y + 3.5, class: 'axis-text', 'text-anchor': 'end', text: (spec.yFmt || String)(t) }));
    }
    for (const t of xt) {
      const x = X(t);
      if (x < m.l - 1 || x > m.l + iw + 1) continue;
      svg.appendChild(U.s('line', { x1: x, x2: x, y1: m.t, y2: m.t + ih, class: 'grid-line' }));
      svg.appendChild(U.s('text', { x: x, y: H - 20, class: 'axis-text', 'text-anchor': 'middle', text: (spec.xFmt || String)(t) }));
    }
    if (spec.xAxisRight) svg.appendChild(U.s('text', { x: m.l + iw, y: H - 4, class: 'band-label', 'text-anchor': 'end', text: spec.xAxisRight }));

    const pts = [...spec.points].sort((a, b) => spec.r(b) - spec.r(a));
    for (const p of pts) {
      const col = spec.color(p);
      const baseR = spec.r(p);
      const c = U.s('circle', {
        cx: X(spec.getX(p)).toFixed(1), cy: Y(spec.getY(p)).toFixed(1), r: baseR.toFixed(1),
        fill: col, 'fill-opacity': spec.opacity != null ? spec.opacity : 0.5,
        stroke: col, 'stroke-opacity': 0.9, 'stroke-width': 1.1,
      });
      c.style.transition = 'r .12s ease, fill-opacity .12s ease';
      c.addEventListener('mouseenter', evt => {
        c.setAttribute('r', (baseR + 2.5).toFixed(1));
        c.setAttribute('fill-opacity', 0.88);
        c.setAttribute('stroke-width', 2);
        svg.appendChild(c);
        U.showTip(spec.tipHtml(p), evt);
      });
      c.addEventListener('mousemove', evt => U.moveTip(evt));
      c.addEventListener('mouseleave', () => {
        c.setAttribute('r', baseR.toFixed(1));
        c.setAttribute('fill-opacity', spec.opacity != null ? spec.opacity : 0.5);
        c.setAttribute('stroke-width', 1.1);
        U.hideTip();
      });
      svg.appendChild(c);
    }

    for (const a of (spec.annotations || [])) {
      const x = X(spec.getX(a.p)), y = Y(spec.getY(a.p));
      const tx = x + (a.dx != null ? a.dx : 0), ty = y + (a.dy != null ? a.dy : -12);
      const g = U.s('g', { class: 'anno' });
      g.appendChild(U.s('line', { x1: x, y1: y, x2: tx, y2: ty, stroke: 'rgba(255,255,255,.4)', 'stroke-width': 1, 'stroke-dasharray': '2 3' }));
      svg.appendChild(g);
      const text = U.s('text', { x: tx, y: ty, 'text-anchor': a.anchor || 'start', class: 'anno-text', text: a.label });
      g.appendChild(text);
      try {
        const bb = text.getBBox();
        const rect = U.s('rect', { x: bb.x - 6, y: bb.y - 4, width: bb.width + 12, height: bb.height + 8, rx: 6, class: 'anno-bg' });
        g.insertBefore(rect, text);
      } catch (e) { /* 忽略测量失败 */ }
    }
  }

  /* ---------------- 时间序列（折线 / 面积 / 阶梯 + 双轴 + 区间带） ---------------- */
  function timeSeries(container, spec) {
    container.innerHTML = '';
    const W = Math.max(300, container.clientWidth), H = container.clientHeight || 280;
    const m = { l: 40, r: spec.right ? 42 : 16, t: 16, b: 28 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const dates = spec.dates, n = dates.length;
    const X = i => m.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
    const YL = v => m.t + ih - ((v - spec.left.min) / (spec.left.max - spec.left.min)) * ih;
    const YR = spec.right ? (v => m.t + ih - ((v - spec.right.min) / (spec.right.max - spec.right.min)) * ih) : null;

    const svg = U.s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'chart-svg' });
    const defs = U.s('defs');
    svg.appendChild(defs);
    container.appendChild(svg);

    // 区间带
    for (const b of (spec.bands || [])) {
      const isRight = b.axis === 'right';
      const yFn = isRight ? YR : YL;
      const cfg = isRight ? spec.right : spec.left;
      if (!yFn) continue;
      const y1 = yFn(Math.min(b.to, cfg.max)), y2 = yFn(Math.max(b.from, cfg.min));
      svg.appendChild(U.s('rect', { x: m.l, y: y1, width: iw, height: Math.max(0, y2 - y1), fill: b.color }));
      if (b.label) {
        const ty = b.labelPos === 'bottom' ? y2 - 6 : y1 + 13;
        svg.appendChild(U.s('text', { x: m.l + 8, y: ty, class: 'band-label', text: b.label }));
      }
    }

    // 坐标
    for (const t of spec.left.ticks) {
      const y = YL(t);
      if (y < m.t - 1 || y > m.t + ih + 1) continue;
      svg.appendChild(U.s('line', { x1: m.l, x2: m.l + iw, y1: y, y2: y, class: 'grid-line' }));
      svg.appendChild(U.s('text', { x: m.l - 8, y: y + 3.5, class: 'axis-text', 'text-anchor': 'end', text: (spec.left.fmt || String)(t) }));
    }
    if (spec.right) {
      for (const t of spec.right.ticks) {
        const y = YR(t);
        if (y < m.t - 1 || y > m.t + ih + 1) continue;
        svg.appendChild(U.s('text', { x: m.l + iw + 8, y: y + 3.5, class: 'axis-text', 'text-anchor': 'start', text: (spec.right.fmt || String)(t) }));
      }
    }
    const xN = spec.xTickCount || 6;
    const seen = new Set();
    for (let k = 0; k < xN; k++) {
      const i = Math.round((k / (xN - 1)) * (n - 1));
      if (seen.has(i)) continue;
      seen.add(i);
      const d = dates[i];
      const label = spec.xFmt ? spec.xFmt(d) : `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
      const anchor = k === 0 ? 'start' : (i === n - 1 ? 'end' : 'middle');
      svg.appendChild(U.s('text', { x: X(i), y: H - 8, class: 'axis-text', 'text-anchor': anchor, text: label }));
    }

    const crossDots = [];
    spec.series.forEach((sr, si) => {
      const yFn = sr.axis === 'right' ? YR : YL;
      if (!yFn) return;
      const pts = [];
      dates.forEach((d, i) => { const v = sr.get(d); if (v != null) pts.push([i, v]); });
      if (!pts.length) return;

      // 连续段
      const segs = [];
      let cur = [];
      pts.forEach((p, k) => { if (k && p[0] !== pts[k - 1][0] + 1) { segs.push(cur); cur = []; } cur.push(p); });
      if (cur.length) segs.push(cur);

      if (sr.type === 'area') {
        const gid = (spec.id || 'ts') + '-grad-' + si;
        const grad = U.s('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 });
        grad.appendChild(U.s('stop', { offset: '0%', 'stop-color': sr.color, 'stop-opacity': sr.fillOpacity != null ? sr.fillOpacity : 0.22 }));
        grad.appendChild(U.s('stop', { offset: '100%', 'stop-color': sr.color, 'stop-opacity': 0 }));
        defs.appendChild(grad);
        const base = m.t + ih;
        for (const seg of segs) {
          if (seg.length < 2) continue;
          const p2 = seg.map(([i, v]) => [X(i), yFn(v)]);
          const d = U.linePath(p2) + 'L' + p2[p2.length - 1][0].toFixed(1) + ',' + base + 'L' + p2[0][0].toFixed(1) + ',' + base + 'Z';
          svg.appendChild(U.s('path', { d, fill: `url(#${gid})`, stroke: 'none' }));
        }
      }

      let d = '';
      if (sr.type === 'step') {
        const p2 = pts.map(([i, v]) => [X(i), yFn(v)]);
        d = 'M' + p2[0][0].toFixed(1) + ',' + p2[0][1].toFixed(1);
        for (let k = 1; k < p2.length; k++) d += 'H' + p2[k][0].toFixed(1) + 'V' + p2[k][1].toFixed(1);
      } else {
        d = segs.map(seg => U.linePath(seg.map(([i, v]) => [X(i), yFn(v)]))).join(' ');
      }
      svg.appendChild(U.s('path', {
        d, fill: 'none', stroke: sr.color, 'stroke-width': sr.width || 2,
        'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': sr.dash || null,
        opacity: sr.opacity != null ? sr.opacity : 1,
      }));

      if (sr.dot) {
        pts.forEach(([i, v]) => {
          const col = sr.dot(dates[i], v);
          if (col) svg.appendChild(U.s('circle', { cx: X(i).toFixed(1), cy: yFn(v).toFixed(1), r: 2.6, fill: col, stroke: '#0b1119', 'stroke-width': 1 }));
        });
      }
      crossDots.push({ sr, yFn, dot: U.s('circle', { r: 4.5, fill: sr.color, stroke: '#0b1119', 'stroke-width': 2, visibility: 'hidden' }) });
    });

    const cross = U.s('line', { y1: m.t, y2: m.t + ih, stroke: 'rgba(255,255,255,.35)', 'stroke-width': 1, 'stroke-dasharray': '3 3', visibility: 'hidden' });
    svg.appendChild(cross);
    crossDots.forEach(c => svg.appendChild(c.dot));

    const overlay = U.s('rect', { x: m.l, y: m.t, width: iw, height: ih, fill: 'transparent', style: 'cursor:crosshair' });
    overlay.addEventListener('mousemove', evt => {
      const rect = svg.getBoundingClientRect();
      const mx = evt.clientX - rect.left;
      const idx = U.clamp(Math.round(((mx - m.l) / iw) * (n - 1)), 0, n - 1);
      const x = X(idx);
      cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible');
      crossDots.forEach(c => {
        const v = c.sr.get(dates[idx]);
        if (v == null) { c.dot.setAttribute('visibility', 'hidden'); return; }
        c.dot.setAttribute('cx', x); c.dot.setAttribute('cy', c.yFn(v)); c.dot.setAttribute('visibility', 'visible');
      });
      const html = spec.tip(dates[idx], idx);
      if (html) U.showTip(html, evt); else U.hideTip();
    });
    overlay.addEventListener('mouseleave', () => {
      cross.setAttribute('visibility', 'hidden');
      crossDots.forEach(c => c.dot.setAttribute('visibility', 'hidden'));
      U.hideTip();
    });
    svg.appendChild(overlay);
  }

  /* ---------------- 环形图 ---------------- */
  function donut(container, spec) {
    container.innerHTML = '';
    const W = container.clientWidth || 220, H = container.clientHeight || 220;
    const cx = W / 2, cy = H / 2;
    const R = Math.min(W, H) / 2 - 4;
    const r = R * (spec.innerRatio || 0.66);
    const svg = U.s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'chart-svg' });
    const total = spec.slices.reduce((s, x) => s + x.value, 0) || 1;
    const pad = spec.padAngle != null ? spec.padAngle : 0.03;
    const polar = (rad, ang) => [cx + rad * Math.cos(ang), cy + rad * Math.sin(ang)];
    let a = -Math.PI / 2;
    spec.slices.forEach(sl => {
      if (!sl.value) return;
      const frac = sl.value / total;
      const a0 = a + pad / 2;
      const a1 = a + frac * Math.PI * 2 - pad / 2;
      a += frac * Math.PI * 2;
      const sweep = Math.max(a1 - a0, 0.002);
      const large = sweep > Math.PI ? 1 : 0;
      const [x0o, y0o] = polar(R, a0), [x1o, y1o] = polar(R, a0 + sweep);
      const [x0i, y0i] = polar(r, a0 + sweep), [x1i, y1i] = polar(r, a0);
      const arcO = Math.abs(sweep - Math.PI * 2) < 1e-3
        ? `M${(cx).toFixed(1)},${(cy - R).toFixed(1)} A${R},${R} 0 1 1 ${(cx - 0.1).toFixed(1)},${(cy - R).toFixed(1)} `
        : `M${x0o.toFixed(1)},${y0o.toFixed(1)} A${R},${R} 0 ${large} 1 ${x1o.toFixed(1)},${y1o.toFixed(1)} `;
      const path = U.s('path', {
        d: arcO + `L${x0i.toFixed(1)},${y0i.toFixed(1)} A${r},${r} 0 ${large} 0 ${x1i.toFixed(1)},${y1i.toFixed(1)} Z`,
        fill: sl.color, stroke: 'none', class: 'donut-slice',
      });
      path.addEventListener('mouseenter', evt => { path.style.opacity = 1; U.showTip(spec.tipHtml(sl), evt); });
      path.addEventListener('mousemove', evt => U.moveTip(evt));
      path.addEventListener('mouseleave', () => { path.style.opacity = 0.92; U.hideTip(); });
      svg.appendChild(path);
    });
    if (spec.centerTitle != null) {
      svg.appendChild(U.s('text', { x: cx, y: cy - (spec.centerSub ? 2 : -8), 'text-anchor': 'middle', class: 'donut-title', text: spec.centerTitle }));
      if (spec.centerSub) svg.appendChild(U.s('text', { x: cx, y: cy + 18, 'text-anchor': 'middle', class: 'donut-sub', text: spec.centerSub }));
    }
    container.appendChild(svg);
  }

  window.Charts = { U, barChart, bubbleScatter, timeSeries, donut };
})();
