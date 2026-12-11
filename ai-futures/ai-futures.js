/* AI Futures side project. Renders ./data/ai-futures.json */
(function () {
  "use strict";
  var DATA_URL = "./data/ai-futures.json";
  var MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  var charts = [];
  var D = null;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = String(text); return n; }
  function link(href, text, cls) { var a = el("a", cls, text); a.href = href; a.target = "_blank"; a.rel = "noopener"; return a; }
  function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  function alpha(hex, a) {
    var h = hex.replace("#", ""); if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join("");
    var n = parseInt(h, 16); return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")";
  }
  function decToLabel(v) { var y = Math.floor(v + 1e-9); var m = Math.min(11, Math.max(0, Math.floor((v - y) * 12 + 1e-6))); return MONTHS[m] + " " + y; }
  function dateToDec(s) { var p = s.split("-").map(Number); return p[0] + (p[1] - 1) / 12 + (p[2] - 1) / 365; }
  function fmtDate(s) { var p = s.split("-").map(Number); return p[2] + " " + MONTHS[p[1] - 1] + " " + p[0]; }
  function fmtMinutes(m) {
    if (m < 1) return Math.round(m * 60) + " sec";
    if (m < 60) return (m < 10 ? m.toFixed(1) : Math.round(m)) + " min";
    var h = m / 60; return (h < 10 ? h.toFixed(1) : Math.round(h)) + " hr";
  }
  var PC = { aifp: "--c-aifp", labs: "--c-labs", crowd: "--c-crowd", research: "--c-research", skeptic: "--c-skeptic" };
  var RC = { deception: "--r-deception", reward: "--r-reward", goals: "--r-goals", control: "--r-control" };
  var NC = { forecast: "--c-aifp", capabilities: "--progress-c", safety: "--r-deception", policy: "--c-crowd" };

  function legend(container, items) {
    container.textContent = "";
    items.forEach(function (it) { var k = el("span", "key" + (it.cls ? " " + it.cls : ""), it.label); if (it.color) k.style.setProperty("--kc", it.color); container.appendChild(k); });
  }

  // ---------- theme ----------
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem("hermit-theme"); } catch (e) {}
    if (saved === "dark" || saved === "light") document.documentElement.setAttribute("data-theme", saved);
    $("theme-toggle").addEventListener("click", function () {
      var cur = document.documentElement.getAttribute("data-theme");
      if (!cur) cur = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      var next = cur === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("hermit-theme", next); } catch (e) {}
      renderAllDynamic();
    });
    if (window.matchMedia) { var mq = window.matchMedia("(prefers-color-scheme: dark)"); if (mq.addEventListener) mq.addEventListener("change", renderAllDynamic); }
  }

  function chartDefaults() {
    if (!window.Chart) return false;
    Chart.defaults.color = css("--muted");
    Chart.defaults.borderColor = css("--border");
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    Chart.defaults.plugins.legend.display = false;
    Chart.defaults.maintainAspectRatio = false;
    Chart.defaults.animation = false;
    return true;
  }
  function mk(id, cfg) { var c = $(id); if (!c) return; charts.push(new Chart(c, cfg)); }

  // vertical "today" marker plugin
  var todayPlugin = {
    id: "todayLine",
    afterDraw: function (chart, args, opts) {
      if (opts.value == null) return;
      var scale = chart.scales[opts.axis || "x"]; if (!scale) return;
      var ctx = chart.ctx, a = chart.chartArea, x = scale.getPixelForValue(opts.value);
      if (x < a.left || x > a.right) return;
      ctx.save(); ctx.strokeStyle = css("--text"); ctx.globalAlpha = .45; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, a.top); ctx.lineTo(x, a.bottom); ctx.stroke();
      ctx.globalAlpha = .8; ctx.setLineDash([]); ctx.fillStyle = css("--text"); ctx.font = "600 11px " + Chart.defaults.font.family;
      if (opts.pos === "top") { ctx.textAlign = "right"; ctx.fillText(opts.label || "Today", x - 4, a.top + 10); } else { ctx.textAlign = "left"; ctx.fillText(opts.label || "Today", x + 4, a.bottom - 6); } ctx.restore();
    }
  };

  // ---------- static sections ----------
  function renderStatic() {
    $("updated").textContent = fmtDate(D.updated);
    // KPIs
    var kc = { aifp: "--c-aifp", progress: "--progress-c", crowd: "--c-crowd" };
    var k = $("kpis"); k.textContent = "";
    D.kpis.forEach(function (x) {
      var a = link(x.src, null, "kpi"); a.style.setProperty("--kc", "var(" + kc[x.cat] + ")");
      a.appendChild(el("div", "v", x.value)); a.appendChild(el("div", "l", x.label)); a.appendChild(el("div", "n", x.note + " ↗"));
      k.appendChild(a);
    });
    // W26 + AI2027
    $("w26-date").textContent = "· " + D.w26.published;
    var ul = $("w26-summary"); D.w26.summary.forEach(function (s) { ul.appendChild(el("li", null, s)); });
    $("ai27-date").textContent = "· " + D.ai2027.published;
    $("ai27-authors").textContent = D.ai2027.authors;
    var ol = $("ai27-timeline");
    D.ai2027.milestones.forEach(function (m) {
      var li = el("li"); li.appendChild(el("div", "ms-date", m.date)); li.appendChild(el("div", "ms-name", m.name));
      li.appendChild(el("span", "ms-mult", m.mult)); li.appendChild(el("p", "ms-desc", m.desc)); ol.appendChild(li);
    });
    var en = $("ai27-endings");
    D.ai2027.endings.forEach(function (e) { var d = el("div", "ending " + e.tone); d.appendChild(el("b", null, e.name)); d.appendChild(document.createTextNode(e.text)); en.appendChild(d); });
    var src = el("p", "caption"); src.appendChild(document.createTextNode("Source: ")); src.appendChild(link(D.ai2027.src_summary, "AI 2027 summary")); src.appendChild(document.createTextNode(" · ")); src.appendChild(link(D.ai2027.src, "full scenario and takeoff forecast"));
    en.parentNode.appendChild(src);
    var n = $("evo-note"); n.textContent = D.evolution.note + " Sources: "; n.appendChild(link("https://blog.aifutures.org/p/q1-2026-timelines-update", "Q1")); n.appendChild(document.createTextNode(", ")); n.appendChild(link("https://blog.aifutures.org/p/q25-2026-timelines-update-uplift", "Q2.5")); n.appendChild(document.createTextNode(", ")); n.appendChild(link("https://blog.aifutures.org/p/q35-timelines-update-looks-like-the", "Q3.5 updates")); n.appendChild(document.createTextNode(" (AI Futures Project)."));

    // scorecard
    var t = $("tally-note"); t.textContent = D.scoreTally.note + " Totals: 19 correct, 8 partial, 6 wrong. "; t.appendChild(link(D.scoreTally.src, "Source"));
    var sl = $("scorecard-list");
    D.scorecard.forEach(function (s) {
      var li = el("li", "score-item"); li.appendChild(el("span", "score-year", s.year));
      var b = el("div"); b.appendChild(el("div", "score-claim", "“" + s.claim + "”"));
      var w = el("p", "score-why", s.why + " "); w.appendChild(link(s.src, "source ↗")); b.appendChild(w); li.appendChild(b);
      li.appendChild(el("span", "grade " + s.grade, s.grade)); sl.appendChild(li);
    });

    // progress
    var mn = $("metr-note"); mn.textContent = D.metr.note + " "; mn.appendChild(link(D.metr.src, "METR")); mn.appendChild(document.createTextNode(" · ")); mn.appendChild(link(D.metr.raw, "raw data"));
    var dbl = $("doubling"); dbl.appendChild(el("span", "muted small", "Doubling time:"));
    D.metr.doubling.forEach(function (x) { var a = link(x.src, null, "chip"); var b = el("b", null, x.days + " days"); a.appendChild(b); a.appendChild(document.createTextNode(" · " + x.label)); dbl.appendChild(a); });
    var an = $("al4-note"); an.textContent = D.al4.note + " "; an.appendChild(link(D.al4.src2, "Anthropic")); an.appendChild(document.createTextNode(" · ")); an.appendChild(link(D.al4.src, "AI Futures Project"));
    var f = $("rsi-facts"); D.rsiFacts.forEach(function (x) { var a = link(x.src, null, "fact"); a.appendChild(el("div", "v", x.value)); a.appendChild(el("div", "l", x.label)); f.appendChild(a); });
    var ins = $("rsi-insights"); D.rsiInsights.forEach(function (s) { ins.appendChild(el("li", null, s)); });

    // risks
    legend($("risk-legend"), Object.keys(D.riskCats).map(function (c) { return { label: D.riskCats[c], color: "var(" + RC[c] + ")" }; }));
    var rg = $("risk-groups");
    Object.keys(D.riskCats).forEach(function (c) {
      var g = el("div", "risk-group"); g.style.setProperty("--rc", "var(" + RC[c] + ")");
      g.appendChild(el("h3", null, D.riskCats[c]));
      var cards = el("div", "risk-cards");
      D.risks.filter(function (r) { return r.cat === c; }).forEach(function (r) {
        var cd = el("article", "risk-card"); cd.appendChild(el("h4", null, r.title));
        cd.appendChild(el("div", "risk-meta", r.date + " · " + r.who)); cd.appendChild(el("p", null, r.finding));
        cd.appendChild(link(r.src, "Read source ↗")); cards.appendChild(cd);
      });
      g.appendChild(cards); rg.appendChild(g);
    });

    // perspectives list
    legend($("persp-legend"), Object.keys(D.perspCats).map(function (c) { return { label: D.perspCats[c], color: "var(" + PC[c] + ")" }; }));
    var pl = $("persp-list");
    D.perspectives.slice().sort(function (a, b) { return b.aggr - a.aggr; }).forEach(function (p) {
      var d = el("div", "persp"); d.style.setProperty("--pc", "var(" + PC[p.cat] + ")");
      var top = el("div", "persp-top"); top.appendChild(el("span", "persp-who", p.who));
      var dots = el("span", "dots", "●●●●●".slice(0, p.aggr) + "○○○○○".slice(0, 5 - p.aggr)); dots.title = "Aggressiveness " + p.aggr + "/5"; dots.setAttribute("aria-label", "Aggressiveness " + p.aggr + " of 5");
      top.appendChild(dots); d.appendChild(top);
      d.appendChild(el("div", "persp-label", p.label)); d.appendChild(el("div", "persp-ms", p.milestone + " · said " + p.said));
      d.appendChild(el("p", "persp-why", p.why)); d.appendChild(link(p.src, "Source ↗")); pl.appendChild(d);
    });
    var mt = $("meta-note"); mt.textContent = D.metaculusHistory.note + " "; mt.appendChild(link(D.metaculusHistory.src, "Compiled data")); mt.appendChild(document.createTextNode(" · ")); mt.appendChild(link(D.metaculusHistory.q, "Metaculus question"));

    // news
    legend($("news-legend"), Object.keys(D.newsTags).map(function (t) { return { label: D.newsTags[t], color: "var(" + NC[t] + ")" }; }));
    var nf = $("news-feed");
    D.news.forEach(function (n) {
      var li = el("li"); var tm = el("time", null, fmtDate(n.date)); tm.setAttribute("datetime", n.date); li.appendChild(tm);
      var body = el("div"); var tg = el("span", "ntag", D.newsTags[n.tag]); tg.style.setProperty("--nc", "var(" + NC[n.tag] + ")"); body.appendChild(tg);
      body.appendChild(link(n.src, n.title)); li.appendChild(body); nf.appendChild(li);
    });
  }

  // ---------- charts ----------
  function renderCharts() {
    charts.forEach(function (c) { c.destroy(); }); charts = [];
    if (!chartDefaults()) return;
    var narrow = window.innerWidth < 600;
    var today = 2026 + 11 / 12 + 10 / 365;

    // 1. forecast evolution
    var aifp = css("--c-aifp");
    var dash = { "AC": [], "SAR": [6, 4], "TED-AI": [2, 3] };
    legend($("evo-legend"), [
      { label: "Daniel Kokotajlo", color: aifp }, { label: "Eli Lifland", color: alpha(aifp, .45) },
      { label: "Automated coder", cls: "line-key" }, { label: "Superhuman AI researcher", cls: "line-key dash" }, { label: "TED-AI", cls: "line-key dot" }
    ]);
    var evoSets = D.evolution.series.map(function (s) {
      var col = s.who === "Daniel" ? aifp : alpha(aifp, .45);
      return { label: s.who + " · " + s.milestone, data: s.points.map(function (p) { return { x: p[0], y: p[1], t: p[2] }; }),
        borderColor: col, backgroundColor: col, borderDash: dash[s.milestone], showLine: true, borderWidth: 2.5,
        pointRadius: 5, pointHoverRadius: 7, pointStyle: s.who === "Daniel" ? "circle" : "triangle" };
    });
    evoSets.push({ label: "Arrival = forecast date", data: [{ x: 2027.0, y: 2027.0 }, { x: 2027.33, y: 2027.33 }], borderColor: css("--muted"), borderDash: [2, 2], borderWidth: 1, pointRadius: 0, showLine: true, fill: false });
    mk("evo-chart", { type: "scatter", data: { datasets: evoSets }, options: {
      scales: { x: { type: "linear", min: 2025.9, max: 2027.0, title: { display: !narrow, text: "When the forecast was made" }, afterBuildTicks: function (ax) { ax.ticks = (narrow ? [2025.917, 2026.417, 2026.917] : [2025.917, 2026.083, 2026.25, 2026.417, 2026.583, 2026.75, 2026.917]).map(function (v) { return { value: v }; }); }, ticks: { callback: function (v) { return decToLabel(v + 0.01); } } } },
                y: { type: "linear", min: 2027, max: 2033.3, title: { display: !narrow, text: "Median arrival date" }, afterBuildTicks: function (ax) { ax.ticks = [2027,2028,2029,2030,2031,2032,2033].map(function (v) { return { value: v }; }); }, ticks: { callback: function (v) { return String(Math.round(v)); } } },
      plugins: { tooltip: { callbacks: { label: function (c) { return c.raw.t ? c.dataset.label + ": " + c.raw.t : c.dataset.label; } } } }
    } });

    // 2. tally
    var hit = css("--hit"), part = css("--partial"), miss = css("--miss");
    mk("tally-chart", { type: "bar", data: { labels: D.scoreTally.years, datasets: [
      { label: "Correct", data: D.scoreTally.hit, backgroundColor: hit, borderRadius: 4 },
      { label: "Partial / ambiguous", data: D.scoreTally.partial, backgroundColor: part, borderRadius: 4 },
      { label: "Wrong", data: D.scoreTally.miss, backgroundColor: miss, borderRadius: 4 } ] },
      options: { indexAxis: "y", scales: { x: { stacked: true, title: { display: true, text: "Number of predictions" } }, y: { stacked: true, grid: { display: false } } },
        plugins: { legend: { display: true, position: "bottom", labels: { boxWidth: 12 } } } } });

    // 3. METR
    var pc = css("--progress-c");
    var pts = D.metr.points.map(function (p) { return { x: dateToDec(p.date), y: p.minutes, name: p.name }; });
    var labelSet = { "GPT-2": [1, 1], "GPT-4": [1, 1], "o1": [1, 1], "GPT-5": [1, 1], "Claude Opus 4.6": [-1, 1], "Claude Mythos Preview (early)": [-1, -1], "Claude 3.7 Sonnet": [-1, -1] };
    var labelPlugin = { id: "ptLabels", afterDatasetsDraw: function (chart) {
      var ctx = chart.ctx, meta = chart.getDatasetMeta(0); ctx.save(); ctx.font = "600 10.5px " + Chart.defaults.font.family; ctx.fillStyle = css("--text");
      meta.data.forEach(function (pt, i) { var r = pts[i]; if (!labelSet[r.name]) return; if (narrow && !(r.name === "GPT-4" || r.name === "GPT-5" || r.name.indexOf("Mythos") > -1 || r.name === "GPT-2")) return;
        var txt = r.name.replace(" Preview (early)", " Preview"); var side = labelSet[r.name];
        ctx.textAlign = side[0] < 0 ? "right" : "left"; ctx.textBaseline = side[1] < 0 ? "bottom" : "top";
        ctx.fillText(txt, pt.x + side[0] * 8, pt.y + (side[1] < 0 ? -7 : 7)); });
      ctx.restore(); } };
    mk("metr-chart", { type: "scatter", data: { datasets: [{ label: "50% time horizon", data: pts, backgroundColor: alpha(pc, .85), borderColor: pc, pointRadius: 5, pointHoverRadius: 7, showLine: true, borderWidth: 1.5, tension: 0 }] },
      options: { scales: {
        x: { type: "linear", min: 2019, max: 2026.6, ticks: { stepSize: 1, callback: function (v) { return Math.round(v); } } },
        y: { type: "logarithmic", min: 0.02, max: 2400, title: { display: !narrow, text: "Task length (human time)" },
             afterBuildTicks: function (ax) { ax.ticks = [1 / 60 * 2, 1, 10, 60, 240, 960, 1920].map(function (v) { return { value: v }; }); },
             ticks: { callback: function (v) { var m = { 0.0333: "2 sec", 1: "1 min", 10: "10 min", 60: "1 hr", 240: "4 hr", 960: "16 hr", 1920: "32 hr" }; var key = Math.abs(v - 0.0333) < 0.001 ? 0.0333 : v; return m[key] || ""; } } } },
        plugins: { tooltip: { callbacks: { label: function (c) { return c.raw.name + ": " + fmtMinutes(c.raw.y); } } } } },
      plugins: [labelPlugin] });

    // 4. AL4
    mk("al4-chart", { type: "bar", data: { labels: D.al4.points.map(function (p) { return p[0].replace(" 2026", ""); }), datasets: [{ label: "% of R&D tasks AI leads", data: D.al4.points.map(function (p) { return p[1]; }), backgroundColor: D.al4.points.map(function (p, i) { return alpha(pc, .35 + i * .15); }), borderRadius: 6 }] },
      options: { scales: { y: { min: 0, max: 30, ticks: { callback: function (v) { return v + "%"; } } }, x: { grid: { display: false }, title: { display: true, text: "2026" } } },
        plugins: { tooltip: { callbacks: { label: function (c) { return "≈" + c.raw + "% of tasks led by AI"; } } } } } });

    // 5. perspectives timeline
    var P = D.perspectives, XMAX = 2050;
    var labels = P.map(function (p) { return narrow ? p.who.replace(/ \(.*\)/, "") : p.who; });
    var barData = P.map(function (p) {
      var lo = p.low != null ? p.low : today; var hi = p.high != null ? p.high : XMAX;
      if (hi - lo < 0.15) { lo -= 0.08; hi += 0.08; }
      return [lo, hi];
    });
    var openEnded = P.map(function (p) { return p.high == null; });
    var colors = P.map(function (p) { return css(PC[p.cat]); });
    var bg = function (ctx) {
      var i = ctx.dataIndex, col = colors[i], chart = ctx.chart;
      if (!openEnded[i] || !chart.chartArea) return alpha(col, .35);
      var xs = chart.scales.x, x0 = xs.getPixelForValue(barData[i][0]), x1 = xs.getPixelForValue(XMAX);
      var g = chart.ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, alpha(col, .45)); g.addColorStop(1, alpha(col, 0)); return g;
    };
    var mids = P.map(function (p, i) { return p.mid != null ? { x: p.mid, y: labels[i] } : null; }).filter(Boolean);
    var midColors = P.filter(function (p) { return p.mid != null; }).map(function (p) { return css(PC[p.cat]); });
    var midPlugin = { id: "rowLabels", afterDatasetsDraw: function (chart) {
      var ctx = chart.ctx, meta = chart.getDatasetMeta(0), xs = chart.scales.x, a = chart.chartArea;
      ctx.save(); ctx.font = "600 10.5px " + Chart.defaults.font.family; ctx.fillStyle = css("--text"); ctx.textBaseline = "middle";
      meta.data.forEach(function (bar, i) { var p = P[i]; var hi = p.high != null ? Math.max(barData[i][1], p.mid || 0) : null;
        var txt = narrow && p.short ? p.short : p.label;
        var w = ctx.measureText(txt).width; ctx.textAlign = "left";
        if (narrow) {
          // label sits just above its bar, left-aligned with the bar start (clamped to the plot area)
          var x0 = xs.getPixelForValue(barData[i][0]);
          if (x0 + w > a.right) x0 = a.right - w;
          ctx.fillText(txt, Math.max(a.left, x0), bar.y - 15);
          return;
        }
        var x = hi != null ? xs.getPixelForValue(hi) + 8 : xs.getPixelForValue(barData[i][0]) + 8;
        if (x + w > a.right) { x = a.right - w - 2; }
        ctx.fillText(txt, x, bar.y); });
      ctx.restore(); } };
    mk("persp-chart", { type: "bar", data: { labels: labels, datasets: [
        { label: "Range", data: barData, backgroundColor: bg, borderColor: colors, borderWidth: function (c) { return openEnded[c.dataIndex] ? 0 : 1.5; }, borderSkipped: false, borderRadius: 6, barPercentage: narrow ? .5 : .55, categoryPercentage: .9 },
        { type: "line", label: "Median / point", data: mids, showLine: false, pointRadius: 7, pointHoverRadius: 9, pointBackgroundColor: midColors, pointBorderColor: css("--surface"), pointBorderWidth: 2, indexAxis: "y" } ] },
      options: { indexAxis: "y", layout: { padding: { right: 8 } },
        scales: { x: { type: "linear", min: 2026, max: XMAX, position: "top", ticks: { stepSize: narrow ? 6 : 2, callback: function (v) { return Math.round(v); } } },
                  y: { grid: { display: false }, ticks: { color: css("--text"), font: { weight: "600", size: narrow ? 10.5 : 12 } } } },
        plugins: { todayLine: { value: today, label: "Now", pos: narrow ? "bottom" : "top" }, tooltip: { callbacks: {
          title: function (items) { return P[items[0].dataIndex] ? P[items[0].dataIndex].who : ""; },
          label: function (c) { var p = c.datasetIndex === 0 ? P[c.dataIndex] : P.filter(function (q) { return q.mid != null; })[c.dataIndex]; return p ? [p.label, p.milestone, "Said: " + p.said] : ""; } } } } },
      plugins: [todayPlugin, midPlugin] });

    // 6. Metaculus history
    var cc = css("--c-crowd");
    var mh = D.metaculusHistory.points.map(function (p) { return { x: dateToDec(p[0]), y: dateToDec(p[1]), r: p[0], m: p[1] }; });
    mk("meta-chart", { type: "line", data: { datasets: [{ label: "Median", data: mh, borderColor: cc, backgroundColor: alpha(cc, .12), fill: true, tension: .25, pointRadius: 3, borderWidth: 2.5 }] },
      options: { parsing: true, scales: { x: { type: "linear", min: 2020.8, max: 2027, ticks: { stepSize: 1, callback: function (v) { return Math.round(v); } } },
        y: { type: "linear", min: 2028, max: 2058, title: { display: !narrow, text: "Predicted year" }, ticks: { stepSize: 5, callback: function (v) { return Math.round(v); } } } },
        plugins: { tooltip: { callbacks: { label: function (c) { return "Read " + fmtDate(c.raw.r) + ": " + fmtDate(c.raw.m); } } } } } });
  }

  var resizeT;
  function renderAllDynamic() { if (D) renderCharts(); }

  function init() {
    initTheme();
    fetch(DATA_URL + "?t=" + Date.now(), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (d) {
        D = d; renderStatic();
        var go = function () { renderCharts(); };
        if (window.Chart) go(); else window.addEventListener("load", go);
        var lastNarrow = window.innerWidth < 600;
        window.addEventListener("resize", function () { clearTimeout(resizeT); resizeT = setTimeout(function () { var n = window.innerWidth < 600; if (n !== lastNarrow) { lastNarrow = n; renderCharts(); } }, 200); });
      })
      .catch(function (e) { var m = el("p", "error", "Couldn't load data: " + e.message); document.querySelector("main").prepend(m); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
