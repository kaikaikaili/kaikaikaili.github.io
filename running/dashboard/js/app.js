/* lkk · 2026 训练看板 —— 数据准备、图表渲染与交互 */
(function () {
  'use strict';

  const D = window.DASH_DATA;
  const C = window.Charts;
  const U = C.U;

  /* ================= 基础工具 ================= */
  const RUN = new Set(['outdoor', 'indoor', 'trail', 'track']);
  const TYPE_COLOR = { outdoor: '#c9f73a', track: '#56c8ff', indoor: '#a78bfa', trail: '#ffb454', bike: '#a78bfa', other: '#7d8ba1' };
  const ZONE_COLORS = ['#5b8def', '#3ddc97', '#ffd166', '#ff9f43', '#ff5d6c'];
  const ZONE_NAMES = D.zones.names;
  const LTHR = D.overview.thresholdHr;
  const ZB = D.zones.pct.map(p => Math.ceil((LTHR * p) / 100)); // [142,160,169,181]

  const zoneOf = hr => { const p = (hr / LTHR) * 100; return p < 80 ? 0 : p < 90 ? 1 : p < 95 ? 2 : p < 102 ? 3 : 4; };
  const zoneLabel = z => (z === 0 ? `<${ZB[0]}` : z === 4 ? `≥${ZB[3]}` : `${ZB[z - 1]}–${ZB[z] - 1}`);

  const utc = d => { const p = d.split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]); };
  const utcStr = t => { const dt = new Date(t); return dt.getUTCFullYear() + '-' + U.pad2(dt.getUTCMonth() + 1) + '-' + U.pad2(dt.getUTCDate()); };
  const mondayOf = d => { const t = utc(d); const wd = (new Date(t).getUTCDay() + 6) % 7; return t - wd * 86400000; };
  const fmtMD = d => Number(d.slice(5, 7)) + '/' + Number(d.slice(8, 10));
  const weekday = d => '周' + ['日', '一', '二', '三', '四', '五', '六'][new Date(utc(d)).getUTCDay()];
  const sum = (arr, f) => arr.reduce((s, x) => s + (f(x) || 0), 0);

  /* ================= 数据整理 ================= */
  const runs = D.activities.filter(a => RUN.has(a.type)).sort((a, b) => a.startTs - b.startTs);
  const allSorted = D.activities.slice().sort((a, b) => b.startTs - a.startTs);
  const lastDate = runs[runs.length - 1].date;

  const totalKm = sum(runs, r => r.distKm);
  const totalSec = sum(runs, r => r.durSec);
  const totalKcal = sum(runs, r => r.kcal);
  const avgHr = sum(runs, r => r.hr * r.durSec) / totalSec;
  const avgPace = totalSec / totalKm;
  const avgDist = totalKm / runs.length;

  function maxStreak(datesAsc) {
    let best = 0, cur = 0, prev = null;
    for (const d of datesAsc) {
      const t = utc(d);
      cur = prev != null && t - prev === 86400000 ? cur + 1 : 1;
      if (cur > best) best = cur;
      prev = t;
    }
    return best;
  }
  const streak = maxStreak([...new Set(runs.map(r => r.date))].sort());

  // 周 / 月聚合
  function aggBy(items, keyFn) {
    const map = new Map();
    for (const r of items) {
      const k = keyFn(r);
      let g = map.get(k);
      if (!g) map.set(k, g = { km: 0, n: 0, sec: 0, kcal: 0, parts: {} });
      g.km += r.distKm; g.n += 1; g.sec += r.durSec; g.kcal += r.kcal || 0;
      g.parts[r.type] = (g.parts[r.type] || 0) + r.distKm;
    }
    return map;
  }
  const weekMap = aggBy(runs, r => mondayOf(r.date));
  const weekKeys = [...weekMap.keys()].sort((a, b) => a - b);
  const weeks = [];
  for (let t = weekKeys[0]; t <= weekKeys[weekKeys.length - 1]; t += 7 * 86400000) {
    const g = weekMap.get(t) || { km: 0, n: 0, sec: 0, kcal: 0, parts: {} };
    weeks.push({ key: t, start: utcStr(t), end: utcStr(t + 6 * 86400000), km: g.km, n: g.n, sec: g.sec, kcal: g.kcal, parts: g.parts });
  }

  const monthMap = aggBy(runs, r => r.date.slice(0, 7));
  const monthKeys = [...monthMap.keys()].sort();
  const months = [];
  {
    let [y, m] = monthKeys[0].split('-').map(Number);
    const [ey, em] = monthKeys[monthKeys.length - 1].split('-').map(Number);
    while (y < ey || (y === ey && m <= em)) {
      const k = y + '-' + U.pad2(m);
      const g = monthMap.get(k) || { km: 0, n: 0, sec: 0, kcal: 0, parts: {} };
      months.push({ key: k, km: g.km, n: g.n, sec: g.sec, kcal: g.kcal, parts: g.parts });
      m += 1;
      if (m > 12) { m = 1; y += 1; }
    }
  }

  const evolabByDate = new Map(D.evolab.map(e => [e.date, e]));
  const recByDate = new Map(D.recovery.map(r => [r.date, r.recovery]));

  /* ================= 图标 ================= */
  const ICONS = {
    gauge: '<path d="M12 14l3.5-3.5"/><path d="M4.5 18.5a9 9 0 1 1 15 0"/><circle cx="12" cy="14" r="1.4" fill="currentColor" stroke="none"/>',
    heart: '<path d="M19.8 5.6a5 5 0 0 0-7.1 0L12 6.3l-.7-.7a5 5 0 1 0-7.1 7.1l.7.7L12 20.6l7.1-7.2.7-.7a5 5 0 0 0 0-7.1z"/>',
    flame: '<path d="M12 21c3.9 0 6.5-2.5 6.5-6 0-2.4-1.4-4.1-2.8-5.5-.5 1-1.1 1.7-1.9 2.2C13.9 9 13 5.2 9.8 3c.4 3.2-2.3 5.7-3.2 8.2-.5 1.2-.8 2.3-.8 3.5C5.8 18.5 8.4 21 12 21z"/>',
    route: '<circle cx="5.5" cy="18.5" r="2.2"/><circle cx="18.5" cy="5.5" r="2.2"/><path d="M7.7 18.5h6.8a3.5 3.5 0 0 0 0-7h-5a3.5 3.5 0 0 1 0-7h6.8"/>',
    mountain: '<path d="M3 19l6-10 4 6.5 2.5-3.5L21 19z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    zap: '<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8z"/>',
    trend: '<path d="M3 17l6-6 4 4 7-8"/><path d="M14 7h6v6"/>',
  };
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;

  /* ================= Hero ================= */
  function initHero() {
    document.getElementById('heroInline').innerHTML =
      `<span><b>${runs.length}</b> 次跑步</span><i></i>` +
      `<span><b>${(totalSec / 3600).toFixed(1)}</b> 小时</span><i></i>` +
      `<span>赛季起点 <b>${fmtMD(runs[0].date)}</b></span>`;
    const el = document.getElementById('heroTotalKm');
    const target = Math.round(totalKm * 10) / 10;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { el.textContent = U.fmtNum(target, 1); return; }
    const t0 = performance.now(), dur = 1200;
    const frame = now => {
      const p = Math.min(1, (now - t0) / dur);
      el.textContent = U.fmtNum(target * (1 - Math.pow(1 - p, 3)), 1);
      if (p < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  function renderSpark() {
    const el = document.getElementById('cumChart');
    el.innerHTML = '';
    const W = Math.max(260, el.clientWidth), H = el.clientHeight || 88;
    const svg = U.s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'chart-svg' });
    const d0 = utc(runs[0].date), d1 = utc(lastDate);
    const byDay = new Map();
    runs.forEach(r => byDay.set(r.date, (byDay.get(r.date) || 0) + r.distKm));
    const days = [...byDay.keys()].sort();
    let acc = 0;
    const pts = days.map(d => { acc += byDay.get(d); return [utc(d), acc]; });
    const X = t => 6 + ((t - d0) / (d1 - d0)) * (W - 12);
    const baseY = H - 18;
    const yMax = totalKm * 1.08;
    const Y = v => baseY - (v / yMax) * (H - 34);
    const line = pts.map(([t, v]) => [X(t), Y(v)]);
    const defs = U.s('defs');
    const grad = U.s('linearGradient', { id: 'sparkGrad', x1: 0, y1: 0, x2: 0, y2: 1 });
    grad.appendChild(U.s('stop', { offset: '0%', 'stop-color': '#c9f73a', 'stop-opacity': 0.32 }));
    grad.appendChild(U.s('stop', { offset: '100%', 'stop-color': '#c9f73a', 'stop-opacity': 0 }));
    defs.appendChild(grad);
    svg.appendChild(defs);
    svg.appendChild(U.s('line', { x1: 6, x2: W - 6, y1: baseY, y2: baseY, stroke: 'rgba(255,255,255,.08)' }));
    const lp = U.smoothPath(line);
    svg.appendChild(U.s('path', { d: lp + `L${line[line.length - 1][0].toFixed(1)},${baseY}L${line[0][0].toFixed(1)},${baseY}Z`, fill: 'url(#sparkGrad)', stroke: 'none' }));
    svg.appendChild(U.s('path', { d: lp, fill: 'none', stroke: '#c9f73a', 'stroke-width': 2, 'stroke-linecap': 'round' }));
    const lastP = line[line.length - 1];
    svg.appendChild(U.s('circle', { cx: lastP[0].toFixed(1), cy: lastP[1].toFixed(1), r: 3.5, fill: '#c9f73a', stroke: '#0a0f17', 'stroke-width': 2 }));
    const step = W < 520 ? 2 : 1;
    let k = 0;
    for (let mo = 3; mo <= 12; mo++) {
      const t = Date.UTC(2026, mo - 1, 1);
      if (t < d0 + 4 * 86400000 || t > d1 - 4 * 86400000) continue;
      if (k % step === 0) svg.appendChild(U.s('text', { x: X(t).toFixed(1), y: H - 4, class: 'axis-text', 'text-anchor': 'middle', text: mo + '月' }));
      k += 1;
    }
    el.appendChild(svg);
  }

  function renderFitness() {
    const now = D.recovery[D.recovery.length - 1].recovery;
    const R = 44, Cc = 2 * Math.PI * R;
    document.getElementById('recoveryRing').innerHTML = `
      <svg width="128" height="128" viewBox="0 0 128 128">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#e9ff85"/><stop offset="100%" stop-color="#82e65c"/>
          </linearGradient>
        </defs>
        <circle cx="64" cy="64" r="${R}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="9"/>
        <circle cx="64" cy="64" r="${R}" fill="none" stroke="url(#ringGrad)" stroke-width="9" stroke-linecap="round"
          stroke-dasharray="${Cc.toFixed(1)}" stroke-dashoffset="${(Cc * (1 - now / 100)).toFixed(1)}" transform="rotate(-90 64 64)"/>
        <text x="64" y="63" text-anchor="middle" class="ring-num">${now}%</text>
        <text x="64" y="81" text-anchor="middle" class="ring-sub">恢复状态</text>
      </svg>`;
    const lv = D.evolab.filter(e => e.level != null);
    const levelNow = lv[lv.length - 1].level;
    const tiles = [
      ['VO2max', D.overview.vo2max, ''],
      ['跑力等级', levelNow, ''],
      ['阈值配速', U.fmtPace(D.overview.thresholdPaceSec), '/km'],
      ['阈值心率', D.overview.thresholdHr, 'bpm'],
    ];
    document.getElementById('fitnessGrid').innerHTML = tiles.map(([k, v, u]) =>
      `<div class="ftile"><div class="ftile-lab">${k}</div><div class="ftile-val">${v}<small>${u}</small></div></div>`
    ).join('');
  }

  /* ================= KPI / 预测 / 年度之最 ================= */
  function renderKpi() {
    const longest = runs.reduce((a, b) => (b.distKm > a.distKm ? b : a), runs[0]);
    const items = [
      { icon: 'gauge', label: '平均配速', val: U.fmtPace(avgPace), unit: '/km', sub: '全年加权平均' },
      { icon: 'heart', label: '平均心率', val: String(Math.round(avgHr)), unit: 'bpm', sub: '按训练时长加权' },
      { icon: 'flame', label: '累计消耗', val: U.fmtNum(Math.round(totalKcal)), unit: 'kcal', sub: '跑步活动累计' },
      { icon: 'route', label: '平均单次', val: avgDist.toFixed(1), unit: 'km', sub: `${runs.length} 次跑步` },
      { icon: 'mountain', label: '单次最长', val: longest.distKm.toFixed(1), unit: 'km', sub: `${fmtMD(longest.date)} · ${U.fmtDur(longest.durSec)}` },
      { icon: 'calendar', label: '最长连跑', val: String(streak), unit: '天', sub: '连续每日打卡纪录' },
    ];
    document.getElementById('kpiGrid').innerHTML = items.map(t => `
      <div class="kpi">
        <div class="kpi-top"><span class="kpi-icon">${icon(t.icon)}</span>${t.label}</div>
        <div class="kpi-val">${t.val}<small>${t.unit}</small></div>
        <div class="kpi-sub">${t.sub}</div>
      </div>`).join('');
  }

  function renderPreds() {
    document.getElementById('predGrid').innerHTML = D.overview.predictions.map(p => `
      <div class="pred">
        <div class="pred-dist">${p.label}</div>
        <div class="pred-time">${p.time}</div>
        <div class="pred-pace">预测配速 ${U.fmtPace(p.sec / p.km)} /km</div>
      </div>`).join('');
    const lv = D.evolab.filter(e => e.level != null);
    document.getElementById('predBadge').innerHTML =
      `VO2max <b>${D.overview.vo2max}</b> · 跑力等级 <b>${lv[lv.length - 1].level}</b> · 阈值配速 <b>${U.fmtPace(D.overview.thresholdPaceSec)}</b> /km`;
  }

  function renderHighlights() {
    const bestWeek = weeks.reduce((a, b) => (b.km > a.km ? b : a), weeks[0]);
    const bestMonth = months.reduce((a, b) => (b.km > a.km ? b : a), months[0]);
    const fastest5 = runs.filter(r => r.distKm >= 5).sort((a, b) => a.paceSec - b.paceSec)[0];
    const burn = runs.reduce((a, b) => (b.kcal > a.kcal ? b : a), runs[0]);
    const tiles = [
      { icon: 'zap', label: '最快 5K+ 配速', val: U.fmtPace(fastest5.paceSec), unit: '/km', sub: `${fmtMD(fastest5.date)} · ${fastest5.distKm.toFixed(2)} km` },
      { icon: 'trend', label: '最大周跑量', val: bestWeek.km.toFixed(1), unit: 'km', sub: `${fmtMD(bestWeek.start)}–${fmtMD(bestWeek.end)} · ${bestWeek.n} 次` },
      { icon: 'calendar', label: '最高月跑量', val: bestMonth.km.toFixed(1), unit: 'km', sub: `${Number(bestMonth.key.slice(5))} 月 · ${bestMonth.n} 次` },
      { icon: 'flame', label: '单次最大消耗', val: U.fmtNum(burn.kcal), unit: 'kcal', sub: `${fmtMD(burn.date)} · ${burn.distKm.toFixed(1)} km` },
    ];
    document.getElementById('hlGrid').innerHTML = tiles.map(t => `
      <div class="hl">
        <div class="hl-icon">${icon(t.icon)}</div>
        <div>
          <div class="hl-lab">${t.label}</div>
          <div class="hl-val">${t.val}<small>${t.unit}</small></div>
          <div class="hl-sub">${t.sub}</div>
        </div>
      </div>`).join('');
  }

  /* ================= 跑量节奏（周/月切换） ================= */
  let volMode = 'week';

  function renderVolume() {
    const el = document.getElementById('volChart');
    const thisWeekKey = mondayOf(lastDate);
    let bars, ma, xTicks, tip, sub, note;

    if (volMode === 'week') {
      const vals = weeks.map(w => w.km);
      ma = vals.map((_, i) => (i >= 3 ? (vals[i] + vals[i - 1] + vals[i - 2] + vals[i - 3]) / 4 : null));
      bars = weeks.map(w => ({
        label: fmtMD(w.start),
        total: w.km,
        parts: [
          { value: w.km - (w.parts.track || 0), color: '#c9f73a' },
          { value: w.parts.track || 0, color: '#56c8ff' },
        ],
      }));
      xTicks = [];
      const stepW = el.clientWidth < 520 ? 8 : 4;
      for (let i = 0; i < weeks.length; i += stepW) xTicks.push(i);
      tip = i => {
        const w = weeks[i];
        const partial = w.key === thisWeekKey;
        const track = w.parts.track || 0;
        return `<div class="tt-title">${fmtMD(w.start)} – ${fmtMD(w.end)}${partial ? '<span class="tt-tag">本周进行中</span>' : ''}</div>
          <div class="tt-big">${w.km.toFixed(1)} <small>km</small></div>` +
          (w.n
            ? `<div class="tt-row"><span>跑步次数</span><b>${w.n} 次</b></div>
               <div class="tt-row"><span>训练时长</span><b>${U.fmtDur(w.sec)}</b></div>
               <div class="tt-row"><span>户外 / 操场</span><b>${(w.km - track).toFixed(1)} / ${track.toFixed(1)} km</b></div>`
            : '<div class="tt-row"><span>本周无训练记录</span><b>—</b></div>');
      };
      const best = weeks.reduce((a, b) => (b.km > a.km ? b : a), weeks[0]);
      sub = `最高周 ${best.km.toFixed(1)} km · ${fmtMD(best.start)}–${fmtMD(best.end)} · 共 ${weeks.length} 周`;
      note = '柱体按类型堆叠（黄绿 = 户外/室内/越野，青 = 操场）· 白色虚线为 4 周移动平均，含轮空周';
    } else {
      const vals = months.map(m => m.km);
      ma = vals.map((_, i) => (i >= 3 ? (vals[i] + vals[i - 1] + vals[i - 2] + vals[i - 3]) / 4 : null));
      bars = months.map(m => ({
        label: Number(m.key.slice(5)) + '月',
        total: m.km,
        parts: [
          { value: m.km - (m.parts.track || 0), color: '#c9f73a' },
          { value: m.parts.track || 0, color: '#56c8ff' },
        ],
      }));
      const stepM = el.clientWidth < 420 ? 2 : 1;
      xTicks = months.map((_, i) => i).filter(i => i % stepM === 0);
      tip = i => {
        const m = months[i];
        const track = m.parts.track || 0;
        return `<div class="tt-title">${m.key.slice(0, 4)} 年 ${Number(m.key.slice(5))} 月</div>
          <div class="tt-big">${m.km.toFixed(1)} <small>km</small></div>
          <div class="tt-row"><span>跑步次数</span><b>${m.n} 次</b></div>
          <div class="tt-row"><span>训练时长</span><b>${U.fmtDur(m.sec)}</b></div>
          <div class="tt-row"><span>户外 / 操场</span><b>${(m.km - track).toFixed(1)} / ${track.toFixed(1)} km</b></div>
          <div class="tt-row"><span>消耗</span><b>${U.fmtNum(m.kcal)} kcal</b></div>`;
      };
      const best = months.reduce((a, b) => (b.km > a.km ? b : a), months[0]);
      sub = `最高月 ${best.km.toFixed(1)} km · ${Number(best.key.slice(5))} 月 · 月均 ${(totalKm / months.length).toFixed(1)} km`;
      note = '柱体按类型堆叠（黄绿 = 户外/室内/越野，青 = 操场）· 白色虚线为 4 个月移动平均';
    }
    C.barChart(el, { bars, ma, xTicks, tip });
    document.getElementById('volSub').textContent = sub;
    document.getElementById('volNote').textContent = note;
  }

  /* ================= 配速-心率效率散点 ================= */
  function renderEff() {
    const pts = runs.filter(r => r.distKm >= 2 && r.paceSec && r.hr);
    const pxs = pts.map(p => p.paceSec), pys = pts.map(p => p.hr);
    const xDomain = [Math.min(...pxs) - 6, Math.max(...pxs) + 6];
    const yDomain = [Math.min(...pys) - 6, Math.max(...pys) + 6];
    C.bubbleScatter(document.getElementById('effChart'), {
      points: pts,
      getX: p => p.paceSec,
      getY: p => p.hr,
      invertX: true,
      xDomain, yDomain,
      xTicks: U.niceTicks(xDomain[0], xDomain[1], 6),
      yTicks: U.niceTicks(yDomain[0], yDomain[1], 5),
      xFmt: t => U.fmtPace(t),
      yFmt: t => String(t),
      r: p => 3.6 + 9.5 * Math.sqrt(p.distKm / 22),
      color: p => TYPE_COLOR[p.type] || '#c9f73a',
      opacity: 0.5,
      tipHtml: p => `<div class="tt-title">${p.date} · ${p.typeLabel}</div>
        <div class="tt-big">${U.fmtPace(p.paceSec)} <small>/km</small></div>
        <div class="tt-row"><span>平均心率</span><b>${p.hr} bpm</b></div>
        <div class="tt-row"><span>距离 / 用时</span><b>${p.distKm.toFixed(2)} km · ${U.fmtDur(p.durSec)}</b></div>
        <div class="tt-row"><span>消耗</span><b>${p.kcal} kcal</b></div>`,
    });
  }

  /* ================= 强度分布（按平均心率 → LTHR 区间） ================= */
  function renderZones() {
    const zc = [0, 0, 0, 0, 0], zkm = [0, 0, 0, 0, 0];
    runs.forEach(r => { const z = zoneOf(r.hr); zc[z] += 1; zkm[z] += r.distKm; });
    const total = runs.length;
    const slices = zc.map((c, z) => ({ z, value: c, color: ZONE_COLORS[z], count: c, km: zkm[z], pct: (c / total) * 100 }));
    C.donut(document.getElementById('zoneDonut'), {
      slices,
      centerTitle: String(total),
      centerSub: '次跑步',
      tipHtml: s => `<div class="tt-title">Z${s.z + 1} ${ZONE_NAMES[s.z]} · ${zoneLabel(s.z)} bpm</div>
        <div class="tt-big">${s.count} <small>次 · ${s.pct.toFixed(1)}%</small></div>
        <div class="tt-row"><span>累计距离</span><b>${s.km.toFixed(1)} km</b></div>`,
    });
    document.getElementById('zoneLegend').innerHTML = slices.map(s => `
      <div class="zrow">
        <span class="zdot" style="background:${s.color}"></span>
        <div class="zmain"><div class="zname">Z${s.z + 1} ${ZONE_NAMES[s.z]}</div><div class="zrange">${zoneLabel(s.z)} bpm</div></div>
        <div class="zstat"><b>${s.pct.toFixed(1)}%</b><span>${s.count} 次 · ${s.km.toFixed(0)} km</span></div>
      </div>`).join('');
  }

  /* ================= 训练负荷（180 天） ================= */
  const ratioText = r => (r < 0.8 ? '偏低' : r > 1.2 ? '偏高' : '适宜');

  function renderLoad() {
    const dates = D.evolab.map(e => e.date);
    const last = D.evolab[D.evolab.length - 1];
    C.timeSeries(document.getElementById('loadChart'), {
      id: 'load',
      dates,
      left: { min: 0, max: 100, ticks: [0, 25, 50, 75, 100] },
      right: { min: 0, max: 1.6, ticks: [0, 0.4, 0.8, 1.2, 1.6], fmt: v => v.toFixed(1) },
      bands: [{ axis: 'right', from: 0.8, to: 1.2, color: 'rgba(201,247,58,.07)', label: '负荷比适宜区间 0.8–1.2' }],
      series: [
        { name: '7天负荷', get: d => { const e = evolabByDate.get(d); return e ? e.load7d : null; }, axis: 'left', type: 'area', color: '#c9f73a', width: 2, fillOpacity: 0.22 },
        { name: '6周负荷', get: d => { const e = evolabByDate.get(d); return e ? e.load6w : null; }, axis: 'left', type: 'line', color: '#56c8ff', width: 2 },
        { name: '负荷比', get: d => { const e = evolabByDate.get(d); return e ? e.ratio : null; }, axis: 'right', type: 'line', color: '#ffb454', width: 1.5 },
      ],
      xTickCount: 7,
      tip: d => {
        const e = evolabByDate.get(d);
        if (!e) return '';
        return `<div class="tt-title">${d}</div>
          <div class="tt-row"><span><i class="dot" style="background:#c9f73a"></i>7 天负荷</span><b>${e.load7d}</b></div>
          <div class="tt-row"><span><i class="dot" style="background:#56c8ff"></i>6 周负荷</span><b>${e.load6w}</b></div>
          <div class="tt-row"><span><i class="dot" style="background:#ffb454"></i>负荷比</span><b>${e.ratio.toFixed(2)} · ${ratioText(e.ratio)}</b></div>`;
      },
    });
    document.getElementById('loadLegend').innerHTML =
      `<span class="lg"><i style="background:#c9f73a"></i>7天负荷 <b>${last.load7d}</b></span>` +
      `<span class="lg"><i style="background:#56c8ff"></i>6周负荷 <b>${last.load6w}</b></span>` +
      `<span class="lg"><i style="background:#ffb454"></i>负荷比 <b>${last.ratio.toFixed(2)}</b>（${ratioText(last.ratio)}）</span>`;
  }

  /* ================= 体能趋势（180 天） ================= */
  function renderFit() {
    const dates = D.evolab.map(e => e.date);
    const lv = D.evolab.filter(e => e.level != null);
    const firstL = lv[0], lastL = lv[lv.length - 1];
    let peak = lv[0];
    lv.forEach(e => { if (e.level > peak.level) peak = e; });
    const vs = D.evolab.filter(e => e.vo2max != null).map(e => e.vo2max);

    C.timeSeries(document.getElementById('fitChart'), {
      id: 'fit',
      dates,
      left: { min: 61.5, max: 65, ticks: [62, 63, 64] },
      right: { min: 88, max: 95, ticks: [88, 90, 92, 94] },
      series: [
        { name: 'VO2max', get: d => { const e = evolabByDate.get(d); return e ? e.vo2max : null; }, axis: 'left', type: 'step', color: '#c9f73a', width: 2 },
        { name: '跑力等级', get: d => { const e = evolabByDate.get(d); return e ? e.level : null; }, axis: 'right', type: 'line', color: '#56c8ff', width: 2 },
      ],
      xTickCount: 7,
      tip: d => {
        const e = evolabByDate.get(d);
        if (!e) return '';
        const rows = [];
        if (e.level != null) rows.push(`<div class="tt-row"><span><i class="dot" style="background:#56c8ff"></i>跑力等级</span><b>${e.level}</b></div>`);
        if (e.vo2max != null) rows.push(`<div class="tt-row"><span><i class="dot" style="background:#c9f73a"></i>VO2max</span><b>${e.vo2max}</b></div>`);
        if (e.thresholdPaceSec != null) rows.push(`<div class="tt-row"><span>阈值配速</span><b>${U.fmtPace(e.thresholdPaceSec)} /km</b></div>`);
        if (e.thresholdHr != null) rows.push(`<div class="tt-row"><span>阈值心率</span><b>${e.thresholdHr} bpm</b></div>`);
        if (!rows.length) rows.push('<div class="tt-row"><span>当日无体能指标更新</span><b>—</b></div>');
        return `<div class="tt-title">${d}</div>` + rows.join('');
      },
    });
    document.getElementById('fitLegend').innerHTML =
      `<span class="lg"><i style="background:#56c8ff"></i>跑力等级 <b>${firstL.level} → ${lastL.level}</b></span>` +
      `<span class="lg">峰值 <b>${peak.level}</b>（${fmtMD(peak.date)}）</span>` +
      `<span class="lg"><i style="background:#c9f73a"></i>VO2max <b>${Math.min(...vs)}–${Math.max(...vs)}</b>（现 ${vs[vs.length - 1]}）</span>`;
  }

  /* ================= 恢复状态（90 天） ================= */
  function renderRec() {
    const dates = D.recovery.map(r => r.date);
    const vals = D.recovery.map(r => r.recovery);
    const now = vals[vals.length - 1];
    const minV = Math.min(...vals);
    const lowDays = vals.filter(v => v < 70).length;
    C.timeSeries(document.getElementById('recChart'), {
      id: 'rec',
      dates,
      left: { min: 50, max: 100, ticks: [50, 60, 70, 80, 90, 100] },
      bands: [
        { axis: 'left', from: 85, to: 100, color: 'rgba(201,247,58,.05)', label: '良好 ≥85%' },
        { axis: 'left', from: 50, to: 70, color: 'rgba(255,107,107,.07)', label: '偏低 <70%', labelPos: 'bottom' },
      ],
      series: [{
        name: '恢复', get: d => { const v = recByDate.get(d); return v != null ? v : null; },
        axis: 'left', type: 'area', color: '#56c8ff', width: 2, fillOpacity: 0.2,
        dot: (d, v) => (v < 70 ? '#ff6b6b' : null),
      }],
      xTickCount: 6,
      tip: d => {
        const v = recByDate.get(d);
        if (v == null) return '';
        const st = v >= 85 ? '良好' : v >= 70 ? '一般' : '偏低';
        return `<div class="tt-title">${d}</div><div class="tt-big">${v}% <small>恢复</small></div><div class="tt-row"><span>状态</span><b>${st}</b></div>`;
      },
    });
    document.getElementById('recSub').textContent = `近 90 天 · 当前 ${now}% · 最低 ${minV}% · 低于 70% 共 ${lowDays} 天`;
  }

  /* ================= 全年配速轨迹 ================= */
  function renderPaceScatter() {
    const pts = runs.filter(r => r.distKm >= 2).map(r => ({ ...r, ts: utc(r.date) + (r.startTs % 86400) * 1000 }));
    const t0 = utc(pts[0].date), t1 = utc(lastDate);
    const xTicks = [];
    for (let m = 4; m <= 12; m++) {
      const t = Date.UTC(2026, m - 1, 1);
      if (t > t0 && t < t1) xTicks.push(t);
    }
    const pmin = Math.min(...pts.map(p => p.paceSec)), pmax = Math.max(...pts.map(p => p.paceSec));
    const yDomain = [Math.floor((pmin - 10) / 15) * 15, Math.ceil((pmax + 12) / 15) * 15];
    const yTicks = [];
    for (let v = Math.ceil(yDomain[0] / 30) * 30; v <= yDomain[1]; v += 30) yTicks.push(v);

    const annotations = [];
    const hm = pts.find(p => p.date === '2026-11-29' && p.distKm > 20);
    if (hm) annotations.push({ p: hm, label: `绍兴半马 1:21:51 · ${U.fmtPace(hm.paceSec)}/km`, anchor: 'end', dx: 10, dy: -14 });
    const longest = pts.reduce((a, b) => (b.distKm > a.distKm ? b : a), pts[0]);
    if (longest) annotations.push({ p: longest, label: `最长 ${longest.distKm.toFixed(1)} km`, anchor: 'end', dx: 10, dy: 24 });

    C.bubbleScatter(document.getElementById('paceChart'), {
      points: pts,
      getX: p => p.ts,
      getY: p => p.paceSec,
      invertY: true,
      xDomain: [t0, t1],
      yDomain,
      xTicks, yTicks,
      xFmt: t => new Date(t).getUTCMonth() + 1 + '月',
      yFmt: t => U.fmtPace(t),
      r: p => 3.2 + 8.5 * Math.sqrt(p.distKm / 22),
      color: p => TYPE_COLOR[p.type] || '#c9f73a',
      opacity: 0.5,
      tipHtml: p => `<div class="tt-title">${p.date} · ${p.typeLabel}</div>
        <div class="tt-big">${U.fmtPace(p.paceSec)} <small>/km</small></div>
        <div class="tt-row"><span>距离 / 用时</span><b>${p.distKm.toFixed(2)} km · ${U.fmtDur(p.durSec)}</b></div>
        <div class="tt-row"><span>平均心率</span><b>${p.hr} bpm</b></div>
        <div class="tt-row"><span>强度区</span><b>Z${zoneOf(p.hr) + 1} ${ZONE_NAMES[zoneOf(p.hr)]}</b></div>`,
      annotations,
    });
  }

  /* ================= 类型构成 ================= */
  function renderTypeDonut() {
    const groups = {};
    runs.forEach(r => {
      const g = groups[r.type] || (groups[r.type] = { label: r.typeLabel, n: 0, km: 0, color: TYPE_COLOR[r.type] });
      g.n += 1; g.km += r.distKm;
    });
    const arr = Object.values(groups).sort((a, b) => b.km - a.km);
    C.donut(document.getElementById('typeDonut'), {
      slices: arr.map(g => ({ value: g.km, color: g.color, g })),
      centerTitle: String(runs.length),
      centerSub: '次跑步',
      tipHtml: s => `<div class="tt-title">${s.g.label}</div>
        <div class="tt-big">${s.g.km.toFixed(1)} <small>km</small></div>
        <div class="tt-row"><span>次数</span><b>${s.g.n} 次</b></div>
        <div class="tt-row"><span>距离占比</span><b>${((s.g.km / totalKm) * 100).toFixed(1)}%</b></div>`,
    });
    document.getElementById('typeLegend').innerHTML = arr.map(g => `
      <div class="zrow">
        <span class="zdot" style="background:${g.color}"></span>
        <div class="zmain"><div class="zname">${g.label}</div><div class="zrange">${g.n} 次 · 均距 ${(g.km / g.n).toFixed(1)} km</div></div>
        <div class="zstat"><b>${((g.km / totalKm) * 100).toFixed(1)}%</b><span>${g.km.toFixed(1)} km</span></div>
      </div>`).join('');
  }

  /* ================= 训练明细表 ================= */
  const PAGE_SIZE = 12;
  const tableState = { filter: 'run', sortKey: 'startTs', sortDir: 'desc', page: 1 };
  const FILTERS = [
    { key: 'run', label: `全部跑步 ${runs.length}` },
    { key: 'outdoor', label: `户外跑 ${runs.filter(r => r.type === 'outdoor').length}` },
    { key: 'track', label: `操场跑 ${runs.filter(r => r.type === 'track').length}` },
    { key: 'other', label: `其他运动 ${D.activities.length - runs.length}` },
  ];
  const COLS = [
    { label: '日期', sort: 'startTs' },
    { label: '类型' },
    { label: '距离 km', sort: 'distKm' },
    { label: '用时', sort: 'durSec' },
    { label: '配速', sort: 'pace' },
    { label: '平均心率', sort: 'hr' },
    { label: '强度区' },
    { label: '消耗 kcal', sort: 'kcal' },
  ];

  function filteredRows() {
    let rows;
    if (tableState.filter === 'run') rows = allSorted.filter(a => RUN.has(a.type));
    else if (tableState.filter === 'other') rows = allSorted.filter(a => !RUN.has(a.type));
    else rows = allSorted.filter(a => a.type === tableState.filter);

    const key = tableState.sortKey;
    const dir = tableState.sortDir === 'asc' ? 1 : -1;
    const valOf = a => {
      if (key === 'startTs') return a.startTs;
      if (key === 'distKm') return a.distKm;
      if (key === 'durSec') return a.durSec;
      if (key === 'pace') return RUN.has(a.type) ? a.paceSec : null;
      if (key === 'hr') return a.hr;
      if (key === 'kcal') return a.kcal;
      return a.startTs;
    };
    return rows.slice().sort((x, y) => {
      const vx = valOf(x), vy = valOf(y);
      if (vx == null && vy == null) return 0;
      if (vx == null) return 1;
      if (vy == null) return -1;
      if (vx !== vy) return (vx - vy) * dir;
      return y.startTs - x.startTs;
    });
  }

  function renderFilters() {
    document.getElementById('tblFilters').innerHTML = FILTERS.map(f =>
      `<button class="fchip${tableState.filter === f.key ? ' active' : ''}" data-f="${f.key}">${f.label}</button>`
    ).join('');
  }

  function renderTable() {
    const rows = filteredRows();
    const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    tableState.page = U.clamp(tableState.page, 1, pages);
    const slice = rows.slice((tableState.page - 1) * PAGE_SIZE, tableState.page * PAGE_SIZE);

    const thead = '<thead><tr>' + COLS.map(c => {
      if (!c.sort) return `<th>${c.label}</th>`;
      const sorted = tableState.sortKey === c.sort;
      const arr = sorted ? `<span class="arr">${tableState.sortDir === 'asc' ? '▲' : '▼'}</span>` : '';
      return `<th class="sortable${sorted ? ' sorted' : ''}" data-sort="${c.sort}">${c.label}${arr}</th>`;
    }).join('') + '</tr></thead>';

    const tbody = '<tbody>' + slice.map(a => {
      const isRun = RUN.has(a.type);
      const z = isRun && a.hr != null ? zoneOf(a.hr) : null;
      const paceCell = isRun
        ? (a.paceSec ? U.fmtPace(a.paceSec) : '—')
        : (a.speedKmh ? a.speedKmh.toFixed(1) + ' km/h' : '—');
      return `<tr>
        <td><span class="tdate">${fmtMD(a.date)}</span><span class="twd">${weekday(a.date)}</span></td>
        <td><span class="chip ${a.type}">${a.typeLabel}</span></td>
        <td class="num">${a.distKm != null ? a.distKm.toFixed(2) : '—'}</td>
        <td class="num">${a.durSec != null ? U.fmtDur(a.durSec) : '—'}</td>
        <td class="num">${paceCell}</td>
        <td class="num">${a.hr != null ? a.hr : '—'}</td>
        <td>${z != null ? `<span class="zchip" style="color:${ZONE_COLORS[z]};background:${ZONE_COLORS[z]}24">Z${z + 1}</span>` : '—'}</td>
        <td class="num">${a.kcal != null ? U.fmtNum(a.kcal) : '—'}</td>
      </tr>`;
    }).join('') + '</tbody>';

    document.getElementById('actTable').innerHTML = thead + tbody;
    document.getElementById('tblFoot').innerHTML =
      `<span class="tbl-count">共 ${rows.length} 条 · 第 ${tableState.page} / ${pages} 页</span>
       <div class="pager">
         <button id="pgPrev"${tableState.page <= 1 ? ' disabled' : ''}>上一页</button>
         <button id="pgNext"${tableState.page >= pages ? ' disabled' : ''}>下一页</button>
       </div>`;
    document.getElementById('pgPrev').addEventListener('click', () => { tableState.page -= 1; renderTable(); });
    document.getElementById('pgNext').addEventListener('click', () => { tableState.page += 1; renderTable(); });
  }

  function bindTable() {
    document.getElementById('actTable').addEventListener('click', e => {
      const th = e.target.closest('th.sortable');
      if (!th) return;
      const key = th.dataset.sort;
      if (tableState.sortKey === key) {
        tableState.sortDir = tableState.sortDir === 'desc' ? 'asc' : 'desc';
      } else {
        tableState.sortKey = key;
        tableState.sortDir = key === 'pace' || key === 'hr' ? 'asc' : 'desc';
      }
      tableState.page = 1;
      renderTable();
    });
    document.getElementById('tblFilters').addEventListener('click', e => {
      const b = e.target.closest('.fchip');
      if (!b) return;
      tableState.filter = b.dataset.f;
      tableState.page = 1;
      renderFilters();
      renderTable();
    });
  }

  /* ================= 启动 ================= */
  function renderCharts() {
    renderSpark();
    renderVolume();
    renderEff();
    renderZones();
    renderLoad();
    renderFit();
    renderRec();
    renderPaceScatter();
    renderTypeDonut();
  }

  function init() {
    initHero();
    renderFitness();
    renderKpi();
    renderPreds();
    renderHighlights();
    renderFilters();
    bindTable();
    renderTable();
    document.querySelectorAll('#volToggle button').forEach(btn => {
      btn.addEventListener('click', () => {
        if (volMode === btn.dataset.mode) return;
        volMode = btn.dataset.mode;
        document.querySelectorAll('#volToggle button').forEach(b => b.classList.toggle('active', b === btn));
        renderVolume();
      });
    });
    renderCharts();
    document.querySelectorAll('.card, .kpi').forEach((c, i) => {
      c.style.animationDelay = Math.min(i * 45, 480) + 'ms';
    });
  }

  window.addEventListener('resize', U.debounce(renderCharts, 160));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
