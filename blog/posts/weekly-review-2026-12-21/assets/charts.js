// COROS Weekly Review — Charts (2026-12-21 → 12-27)
(function() {
  var style = getComputedStyle(document.documentElement);
  var accent = style.getPropertyValue('--accent').trim();
  var accent2 = style.getPropertyValue('--accent2').trim();
  var ink = style.getPropertyValue('--ink').trim();
  var muted = style.getPropertyValue('--muted').trim();
  var rule = style.getPropertyValue('--rule').trim();
  var bg2 = style.getPropertyValue('--bg2').trim();

  // ===== Chart: Daily Sleep Duration (bar with phases stacked) =====
  // main sleep period incl awake; phases from COROS daily health data
  var sleepData = [
    { d:'12-21', total:482, deep:48, light:284, rem:128, awake:22, score:85 },
    { d:'12-22', total:466, deep:51, light:327, rem:45,  awake:43, score:78 },
    { d:'12-23', total:486, deep:54, light:279, rem:132, awake:21, score:84 },
    { d:'12-24', total:502, deep:52, light:303, rem:112, awake:35, score:88 },
    { d:'12-25', total:468, deep:34, light:287, rem:110, awake:37, score:79 },
    { d:'12-26', total:411, deep:73, light:230, rem:78,  awake:30, score:73 },
    { d:'12-27', total:515, deep:29, light:322, rem:135, awake:29, score:82 }
  ];

  var chartSleep = echarts.init(document.getElementById('chart-sleep'), null, { renderer: 'svg' });
  chartSleep.setOption({
    animation: false,
    tooltip: {
      trigger: 'axis',
      appendToBody: true,
      backgroundColor: bg2,
      borderColor: rule,
      textStyle: { color: ink, fontSize: 12 },
      axisPointer: { type: 'shadow' },
      formatter: function(p) {
        var d = p[0].axisValue;
        var row = sleepData.find(function(x){ return x.d === d; });
        if (!row) return d;
        var hrs = Math.floor(row.total/60), mins = row.total%60;
        return '<b>'+ d +'</b> 睡眠<br>'+
               '总时长：'+ hrs+'h '+mins+'min<br>'+
               '深睡：'+ row.deep+'min | 浅睡：'+ row.light+'min<br>'+
               'REM：'+ row.rem+'min | 清醒：'+ row.awake+'min<br>'+
               '睡眠评分：<b>'+ row.score+'</b>';
      }
    },
    legend: {
      data: ['深睡', '浅睡', 'REM', '清醒'],
      textStyle: { color: muted, fontSize: 11 },
      top: 0, right: 0
    },
    grid: { left: 36, right: 16, top: 40, bottom: 36 },
    xAxis: {
      type: 'category',
      data: sleepData.map(function(x){ return x.d; }),
      axisLine: { lineStyle: { color: rule } },
      axisLabel: { color: muted, fontSize: 11 }
    },
    yAxis: {
      type: 'value',
      name: '分钟',
      nameTextStyle: { color: muted, fontSize: 11, padding: [0,0,0,30] },
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: rule, type: 'dashed' } },
      axisLabel: { color: muted, fontSize: 11 }
    },
    series: [
      { name:'深睡', type:'bar', stack:'s', data: sleepData.map(function(x){ return x.deep; }), itemStyle:{ color: accent }, barMaxWidth: 28 },
      { name:'浅睡', type:'bar', stack:'s', data: sleepData.map(function(x){ return x.light; }), itemStyle:{ color: accent2 } },
      { name:'REM', type:'bar', stack:'s', data: sleepData.map(function(x){ return x.rem; }), itemStyle:{ color: accent2+'80' } },
      { name:'清醒', type:'bar', stack:'s', data: sleepData.map(function(x){ return x.awake; }), itemStyle:{ color: rule } }
    ]
  });
  window.addEventListener('resize', function(){ chartSleep.resize(); });

  // ===== Chart: Sleep Score (line) =====
  var chartScore = echarts.init(document.getElementById('chart-sleep-score'), null, { renderer: 'svg' });
  chartScore.setOption({
    animation: false,
    tooltip: {
      trigger: 'axis', appendToBody: true,
      backgroundColor: bg2, borderColor: rule, textStyle: { color: ink, fontSize: 12 }
    },
    grid: { left: 36, right: 16, top: 24, bottom: 28 },
    xAxis: {
      type: 'category',
      data: sleepData.map(function(x){ return x.d; }),
      axisLine: { lineStyle: { color: rule } },
      axisLabel: { color: muted, fontSize: 11 }
    },
    yAxis: {
      type: 'value', min: 70, max: 90,
      axisLine: { show: false }, axisTick: { show: false },
      splitLine: { lineStyle: { color: rule, type: 'dashed' } },
      axisLabel: { color: muted, fontSize: 11 }
    },
    series: [{
      type: 'line', smooth: true, showSymbol: true, symbolSize: 8,
      data: sleepData.map(function(x){ return x.score; }),
      lineStyle: { color: accent, width: 3 },
      itemStyle: { color: accent, borderColor: '#fff', borderWidth: 2 },
      areaStyle: { color: { type:'linear', x:0,y:0,x2:0,y2:1, colorStops:[
        {offset:0, color: accent+'40'}, {offset:1, color: accent+'05'}
      ]}},
      label: { show: true, position: 'top', color: accent, fontSize: 11, fontWeight: 600 }
    }]
  });
  window.addEventListener('resize', function(){ chartScore.resize(); });

  // ===== Chart: HRV Daily Average (bar + baseline) =====
  var hrvData = [
    { d:'12-21', val:91,  base:106, low:96, high:116, status:'偏低' },
    { d:'12-22', val:110, base:106, low:96, high:116, status:'正常' },
    { d:'12-23', val:93,  base:106, low:96, high:116, status:'偏低' },
    { d:'12-24', val:114, base:106, low:96, high:116, status:'正常' },
    { d:'12-25', val:127, base:106, low:96, high:116, status:'偏高' },
    { d:'12-26', val:92,  base:106, low:96, high:118, status:'偏低' },
    { d:'12-27', val:112, base:106, low:95, high:117, status:'正常' }
  ];

  var chartHrv = echarts.init(document.getElementById('chart-hrv'), null, { renderer: 'svg' });
  chartHrv.setOption({
    animation: false,
    tooltip: {
      trigger: 'axis', appendToBody: true,
      backgroundColor: bg2, borderColor: rule, textStyle: { color: ink, fontSize: 12 },
      formatter: function(p) {
        var row = hrvData.find(function(x){ return x.d === p[0].axisValue; });
        if (!row) return p[0].axisValue;
        return '<b>'+ row.d +'</b><br>HRV：<b>'+ row.val+' ms</b> ('+row.status+')<br>'+
               '基线：'+ row.base+' ms | 正常区间：'+ row.low+'–'+ row.high;
      }
    },
    grid: { left: 40, right: 16, top: 36, bottom: 36 },
    xAxis: {
      type: 'category',
      data: hrvData.map(function(x){ return x.d; }),
      axisLine: { lineStyle: { color: rule } },
      axisLabel: { color: muted, fontSize: 11 }
    },
    yAxis: {
      type: 'value', min: 80, max: 135, name: 'ms',
      nameTextStyle: { color: muted, fontSize: 11, padding: [0,0,0,30] },
      axisLine: { show: false }, axisTick: { show: false },
      splitLine: { lineStyle: { color: rule, type: 'dashed' } },
      axisLabel: { color: muted, fontSize: 11 }
    },
    series: [
      {
        name:'HRV', type:'bar', barMaxWidth: 24,
        data: hrvData.map(function(x){ return {
          value: x.val,
          itemStyle: {
            color: x.status === '偏高' ? accent : (x.status === '偏低' ? accent2 : accent+'cc')
          }
        }; }),
        label: { show: true, position: 'top', color: muted, fontSize: 10 },
        markLine: {
          silent: true, symbol: 'none',
          lineStyle: { color: rule, type: 'dashed', width: 1 },
          data: [{ yAxis: 106, label: { formatter: '基线 106ms', color: muted, fontSize: 10 } }]
        }
      }
    ]
  });
  window.addEventListener('resize', function(){ chartHrv.resize(); });

  // ===== Chart: RHR (line) =====
  var rhrData = [
    { d:'12-21', val:48 }, { d:'12-22', val:50 }, { d:'12-23', val:51 },
    { d:'12-24', val:46 }, { d:'12-25', val:47 }, { d:'12-26', val:49 },
    { d:'12-27', val:47 }
  ];
  var chartRhr = echarts.init(document.getElementById('chart-rhr'), null, { renderer: 'svg' });
  chartRhr.setOption({
    animation: false,
    tooltip: { trigger: 'axis', appendToBody: true, backgroundColor: bg2, borderColor: rule, textStyle: { color: ink, fontSize: 12 } },
    grid: { left: 36, right: 16, top: 24, bottom: 28 },
    xAxis: { type:'category', data: rhrData.map(function(x){ return x.d; }), axisLine:{ lineStyle:{ color: rule } }, axisLabel:{ color: muted, fontSize: 11 } },
    yAxis: { type:'value', min:40, max:55, axisLine:{ show:false }, axisTick:{ show:false }, splitLine:{ lineStyle:{ color: rule, type:'dashed' } }, axisLabel:{ color: muted, fontSize: 11 } },
    series: [{
      type:'line', smooth:true, symbolSize:8, showSymbol:true,
      data: rhrData.map(function(x){ return x.val; }),
      lineStyle:{ color: accent2, width:3 }, itemStyle:{ color: accent2, borderColor:'#fff', borderWidth:2 },
      areaStyle:{ color:{ type:'linear', x:0,y:0,x2:0,y2:1, colorStops:[{offset:0, color: accent2+'40'},{offset:1, color: accent2+'05'}] } },
      label:{ show:true, position:'top', color: accent2, fontSize:11, fontWeight:600, formatter:'{c} bpm' }
    }]
  });
  window.addEventListener('resize', function(){ chartRhr.resize(); });

  // ===== Chart: Training Load Ratio (12-21 无 EvoLab 记录) =====
  var loadData = [
    { d:'12-22', stl:59, ltl:62, ratio:0.95, comment:'Maintaining' },
    { d:'12-23', stl:51, ltl:60, ratio:0.85, comment:'Maintaining' },
    { d:'12-24', stl:44, ltl:60, ratio:0.73, comment:'Performance' },
    { d:'12-25', stl:58, ltl:62, ratio:0.93, comment:'Maintaining' },
    { d:'12-26', stl:55, ltl:61, ratio:0.90, comment:'Maintaining' },
    { d:'12-27', stl:72, ltl:64, ratio:1.12, comment:'Optimized' }
  ];

  var chartLoad = echarts.init(document.getElementById('chart-load'), null, { renderer: 'svg' });
  chartLoad.setOption({
    animation: false,
    tooltip: {
      trigger: 'axis', appendToBody: true,
      backgroundColor: bg2, borderColor: rule, textStyle: { color: ink, fontSize: 12 },
      formatter: function(p) {
        var row = loadData.find(function(x){ return x.d === p[0].axisValue; });
        if (!row) return p[0].axisValue;
        return '<b>'+ row.d +'</b><br>STL：'+ row.stl+' | LTL：'+ row.ltl+'<br>负荷比：<b>'+ row.ratio.toFixed(2)+'</b> ('+row.comment+')';
      }
    },
    legend: { data:['短期负荷 STL','长期负荷 LTL'], textStyle:{ color:muted, fontSize:11 }, top:0, right:0 },
    grid: { left: 40, right: 16, top: 40, bottom: 36 },
    xAxis: { type:'category', data: loadData.map(function(x){ return x.d; }), axisLine:{ lineStyle:{ color: rule } }, axisLabel:{ color: muted, fontSize: 11 } },
    yAxis: { type:'value', axisLine:{ show:false }, axisTick:{ show:false }, splitLine:{ lineStyle:{ color: rule, type:'dashed' } }, axisLabel:{ color: muted, fontSize: 11 } },
    series: [
      { name:'短期负荷 STL', type:'line', smooth:true, data: loadData.map(function(x){ return x.stl; }), lineStyle:{ color: accent, width:3 }, itemStyle:{ color: accent }, label:{ show:true, position:'top', color: muted, fontSize:10 } },
      { name:'长期负荷 LTL', type:'line', smooth:true, data: loadData.map(function(x){ return x.ltl; }), lineStyle:{ color: accent2, width:2, type:'dashed' }, itemStyle:{ color: accent2 } }
    ]
  });
  window.addEventListener('resize', function(){ chartLoad.resize(); });

  // ===== Chart: Stress Level =====
  var stressData = [
    { d:'12-21', v:37 }, { d:'12-22', v:39 }, { d:'12-23', v:38 },
    { d:'12-24', v:32 }, { d:'12-25', v:36 }, { d:'12-26', v:37 },
    { d:'12-27', v:39 }
  ];
  var chartStress = echarts.init(document.getElementById('chart-stress'), null, { renderer: 'svg' });
  chartStress.setOption({
    animation: false,
    tooltip: { trigger: 'axis', appendToBody: true, backgroundColor: bg2, borderColor: rule, textStyle: { color: ink, fontSize: 12 } },
    grid: { left: 36, right: 16, top: 24, bottom: 28 },
    xAxis: { type:'category', data: stressData.map(function(x){ return x.d; }), axisLine:{ lineStyle:{ color: rule } }, axisLabel:{ color: muted, fontSize: 11 } },
    yAxis: { type:'value', min:20, max:45, axisLine:{ show:false }, axisTick:{ show:false }, splitLine:{ lineStyle:{ color: rule, type:'dashed' } }, axisLabel:{ color: muted, fontSize: 11 } },
    visualMap: { show:false, min:20, max:45, inRange:{ color:[accent2, accent+'99', accent] } },
    series: [{
      type:'bar', barMaxWidth: 28,
      data: stressData.map(function(x){ return { value: x.v }; }),
      label:{ show:true, position:'top', color: muted, fontSize: 11, formatter:'{c}' }
    }]
  });
  window.addEventListener('resize', function(){ chartStress.resize(); });

  // ===== Chart: Run Pace per session (horizontal bar) =====
  // Sport records 12-21 to 12-27 (4 records)
  var runs = [
    { date:'12-27', time:'周日', type:'户外跑', dist:20.06, pace:282, hr:153, dur:'1:34:24' },
    { date:'12-26', time:'周六', type:'赛道跑', dist:5.20,  pace:310, hr:143, dur:'26:50' },
    { date:'12-25', time:'周五', type:'赛道跑', dist:10.06, pace:275, hr:158, dur:'46:09' },
    { date:'12-22', time:'周二', type:'户外跑', dist:15.01, pace:276, hr:157, dur:'1:09:03' }
  ];

  function paceStr(s) {
    var m = Math.floor(s/60), sec = s%60;
    return m+':'+(sec<10?'0':'')+sec;
  }

  var chartRuns = echarts.init(document.getElementById('chart-runs'), null, { renderer: 'svg' });
  chartRuns.setOption({
    animation: false,
    tooltip: {
      trigger: 'axis', axisPointer:{ type:'shadow' }, appendToBody: true,
      backgroundColor: bg2, borderColor: rule, textStyle: { color: ink, fontSize: 12 },
      formatter: function(p) {
        var row = runs[runs.length-1-p[0].dataIndex];
        return '<b>'+ row.date+'</b> '+ row.time+' · '+ row.type+'<br>'+
               '距离：'+ row.dist+' km<br>'+
               '配速：<b>'+ paceStr(row.pace)+' /km</b><br>'+
               '平均心率：'+ row.hr+' bpm<br>'+
               '时长：'+ row.dur;
      }
    },
    grid: { left: 40, right: 72, top: 12, bottom: 12 },
    xAxis: { show:false },
    yAxis: {
      type:'category',
      data: runs.slice().reverse().map(function(r){
        return r.date+' · '+ r.type;
      }),
      axisLine:{ show:false }, axisTick:{ show:false },
      axisLabel:{ color: muted, fontSize: 11 }
    },
    series: [{
      type:'bar', barMaxWidth: 16,
      data: runs.slice().reverse().map(function(r){ return r.pace; }),
      itemStyle: {
        color: function(p) {
          var v = p.value;
          return v <= 276 ? accent : (v <= 290 ? accent2+'cc' : accent2+'66');
        },
        borderRadius: [0, 4, 4, 0]
      },
      label: {
        show: true, position: 'right',
        formatter: function(p){ return paceStr(p.value)+' /km'; },
        color: ink, fontSize: 11, fontWeight: 600
      }
    }]
  });
  window.addEventListener('resize', function(){ chartRuns.resize(); });

})();
