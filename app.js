/* Hermit — Dashboard
 * Loads JSON from ./data/ (relative paths, so it works on a GitHub Pages
 * project subpath like /hermit-dashboard/). All content lives in JSON files.
 */
(function () {
  "use strict";

  var DATA = {
    updates: "./data/updates.json",
    status: "./data/status.json",
    datasetsIndex: "./data/datasets/index.json",
    datasetsDir: "./data/datasets/"
  };

  var STATUS_LABELS = { "todo": "To do", "in-progress": "In progress", "done": "Done" };
  var STATUS_ICONS = { "todo": "○", "in-progress": "◐", "done": "✓" };
  var PALETTE = ["#3b6fd8", "#2e8b57", "#e08e0b", "#c0392b", "#8e44ad", "#16a085", "#d35400", "#7f8c8d"];
  var charts = [];

  // ---------- helpers ----------
  function $(id) { return document.getElementById(id); }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function showError(container, message) {
    container.textContent = "";
    container.appendChild(el("p", "error", message));
  }

  function fetchJSON(url) {
    // cache-bust so edits show up promptly despite GitHub Pages caching
    var sep = url.indexOf("?") === -1 ? "?" : "&";
    return fetch(url + sep + "t=" + Date.now(), { cache: "no-store" }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status + " for " + url);
      return res.json();
    });
  }

  function parseDate(iso) {
    if (!iso) return null;
    var s = String(iso);
    // date-only strings are treated as local dates (avoid UTC off-by-one)
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    var d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }

  function formatDate(iso, withTime) {
    var d = parseDate(iso);
    if (!d) return iso || "";
    var opts = { day: "numeric", month: "short", year: "numeric" };
    if (withTime && /T\d/.test(String(iso))) { opts.hour = "numeric"; opts.minute = "2-digit"; }
    return d.toLocaleDateString(undefined, opts) +
      (opts.hour ? ", " + d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "");
  }

  function dateValue(iso) {
    var d = parseDate(iso);
    return d ? d.getTime() : 0;
  }

  function normaliseStatus(s) {
    s = String(s || "todo").toLowerCase().trim();
    if (s === "in progress" || s === "inprogress" || s === "doing") s = "in-progress";
    if (s === "complete" || s === "completed") s = "done";
    return STATUS_LABELS[s] ? s : "todo";
  }

  // ---------- theme ----------
  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem("hermit-theme"); } catch (e) { /* ignore */ }
    if (saved === "dark" || saved === "light") document.documentElement.setAttribute("data-theme", saved);
    var btn = $("theme-toggle");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var current = document.documentElement.getAttribute("data-theme");
      if (!current) {
        current = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      }
      var next = current === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("hermit-theme", next); } catch (e) { /* ignore */ }
      restyleCharts();
    });
    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-color-scheme: dark)");
      if (mq.addEventListener) mq.addEventListener("change", restyleCharts);
    }
  }

  // ---------- status ----------
  function renderStatus(data) {
    var focus = $("current-focus");
    focus.textContent = data.current_focus || "No current focus set.";
    var lu = $("last-updated");
    lu.textContent = data.last_updated ? "Last updated " + formatDate(data.last_updated, true) : "";

    var items = Array.isArray(data.items) ? data.items : [];
    var counts = { "todo": 0, "in-progress": 0, "done": 0 };
    items.forEach(function (it) { counts[normaliseStatus(it.status)]++; });

    var countsEl = $("status-counts");
    countsEl.textContent = "";
    ["done", "in-progress", "todo"].forEach(function (k) {
      countsEl.appendChild(el("span", "pill " + k, counts[k] + " " + STATUS_LABELS[k].toLowerCase()));
    });

    var list = $("status-list");
    list.textContent = "";
    if (!items.length) { list.appendChild(el("li", "empty", "No tasks yet.")); return; }
    items.forEach(function (it) {
      var st = normaliseStatus(it.status);
      var li = el("li", "status-item");
      var icon = el("span", "status-icon " + st, STATUS_ICONS[st]);
      icon.setAttribute("aria-hidden", "true");
      var body = el("div");
      var name = el("div", "status-name");
      name.appendChild(el("span", null, it.name || "Untitled"));
      name.appendChild(el("span", "pill " + st, STATUS_LABELS[st]));
      body.appendChild(name);
      if (it.note) body.appendChild(el("p", "status-note", it.note));
      li.appendChild(icon);
      li.appendChild(body);
      list.appendChild(li);
    });
  }

  // ---------- updates ----------
  function renderUpdates(data) {
    var list = Array.isArray(data) ? data.slice() : (Array.isArray(data.updates) ? data.updates.slice() : []);
    var feed = $("updates-feed");
    feed.textContent = "";
    if (!list.length) { feed.appendChild(el("li", "empty", "No updates yet.")); return; }
    // newest first; stable for same-day entries (later in file = later that day)
    list = list.map(function (u, i) { return { u: u, i: i }; })
      .sort(function (a, b) { return dateValue(b.u.date) - dateValue(a.u.date) || b.i - a.i; })
      .map(function (x) { return x.u; });
    list.forEach(function (u) {
      var li = el("li", "feed-item");
      var time = el("time", "feed-date", formatDate(u.date));
      if (u.date) time.setAttribute("datetime", u.date);
      li.appendChild(time);
      li.appendChild(el("p", "feed-title", u.title || "Untitled update"));
      if (u.body) li.appendChild(el("p", "feed-body", u.body));
      if (u.link && /^(\.\/|https?:\/\/)/.test(u.link)) {
        var lp = el("p", "feed-body");
        var a = el("a", null, "Open →"); a.href = u.link;
        lp.appendChild(a); li.appendChild(lp);
      }
      if (Array.isArray(u.tags) && u.tags.length) {
        var tags = el("div", "feed-tags");
        u.tags.forEach(function (t) { tags.appendChild(el("span", "pill tag", t)); });
        li.appendChild(tags);
      }
      feed.appendChild(li);
    });
  }

  // ---------- datasets ----------
  function cardShell(ds) {
    var card = el("article", "card dataset-card");
    card.appendChild(el("div", "section-head")).appendChild(el("h3", null, ds.title || ds.id || "Dataset"));
    card.querySelector("h3").style.margin = "0";
    if (ds.description) card.appendChild(el("p", "dataset-desc", ds.description));
    return card;
  }

  function addSource(card, ds) {
    if (ds.source) card.appendChild(el("p", "dataset-source", "Source: " + ds.source));
  }

  function renderTable(card, ds) {
    var columns = Array.isArray(ds.columns) ? ds.columns : [];
    var rows = Array.isArray(ds.rows) ? ds.rows : [];
    // allow chart-style data to be shown as a table too
    if (!columns.length && Array.isArray(ds.series)) {
      columns = [ds.x_label || ""].concat(ds.series.map(function (s) { return s.name; }));
      rows = (ds.labels || []).map(function (lab, i) {
        return [lab].concat(ds.series.map(function (s) { return (s.values || [])[i]; }));
      });
    }
    var wrap = el("div", "table-wrap");
    var table = el("table");
    if (columns.length) {
      var thead = el("thead");
      var tr = el("tr");
      columns.forEach(function (c) { var th = el("th", null, c); th.scope = "col"; tr.appendChild(th); });
      thead.appendChild(tr);
      table.appendChild(thead);
    }
    var tbody = el("tbody");
    rows.forEach(function (r) {
      var tr = el("tr");
      var cells = Array.isArray(r) ? r : columns.map(function (c) { return r[c]; });
      cells.forEach(function (c) { tr.appendChild(el("td", null, c === undefined || c === null ? "" : c)); });
      tbody.appendChild(tr);
    });
    if (!rows.length) {
      var trEmpty = el("tr");
      var td = el("td", "empty", "No rows yet.");
      td.colSpan = Math.max(columns.length, 1);
      trEmpty.appendChild(td);
      tbody.appendChild(trEmpty);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    card.appendChild(wrap);
  }

  function buildChartConfig(ds) {
    var type = ds.type === "pie" ? "pie" : (ds.type === "line" ? "line" : "bar");
    var labels = ds.labels || [];
    var series = Array.isArray(ds.series) ? ds.series : [];
    var datasets = series.map(function (s, i) {
      var colour = s.color || PALETTE[i % PALETTE.length];
      if (type === "pie") {
        return {
          label: s.name,
          data: s.values || [],
          backgroundColor: labels.map(function (_, j) { return PALETTE[j % PALETTE.length]; }),
          borderColor: cssVar("--surface"),
          borderWidth: 2
        };
      }
      return {
        label: s.name,
        data: s.values || [],
        backgroundColor: colour,
        borderColor: colour,
        borderWidth: type === "line" ? 2 : 0,
        tension: type === "line" ? 0.25 : 0,
        pointRadius: type === "line" ? 3 : 0,
        borderRadius: type === "bar" ? 4 : 0
      };
    });
    return {
      type: type,
      data: { labels: labels, datasets: datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: ds.horizontal && type === "bar" ? "y" : "x",
        plugins: {
          legend: { display: type === "pie" || series.length > 1, position: "bottom" }
        },
        scales: type === "pie" ? {} : {
          y: { beginAtZero: true, title: ds.y_label ? { display: true, text: ds.y_label } : undefined },
          x: { title: ds.x_label ? { display: true, text: ds.x_label } : undefined }
        }
      }
    };
  }

  // NOTE: chart.options / chart.scales are live proxies in Chart.js v4; copying
  // their contents back into them recurses forever. Theme colours are therefore
  // set through Chart.defaults, which the proxies fall back to.
  function applyChartTheme() {
    if (typeof Chart === "undefined") return;
    var text = cssVar("--text"), muted = cssVar("--muted"), border = cssVar("--border");
    Chart.defaults.color = text;
    Chart.defaults.borderColor = border;
    Chart.defaults.scale.grid.color = border;
    Chart.defaults.scale.ticks.color = muted;
    Chart.defaults.plugins.legend.labels.color = text;
  }

  function restyleCharts() {
    applyChartTheme();
    charts.forEach(function (c) { try { c.update("none"); } catch (e) { /* ignore */ } });
  }

  function renderChart(card, ds) {
    if (typeof Chart === "undefined") {
      // Chart.js failed to load (e.g. offline): fall back to a table of the same data
      card.appendChild(el("p", "muted small", "Chart library unavailable; showing data as a table."));
      renderTable(card, ds);
      return;
    }
    var wrap = el("div", "chart-wrap");
    var canvas = el("canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", (ds.title || "Chart") + " (" + ds.type + " chart)");
    wrap.appendChild(canvas);
    card.appendChild(wrap);
    applyChartTheme();
    var chart = new Chart(canvas.getContext("2d"), buildChartConfig(ds));
    charts.push(chart);
  }

  function renderDataset(container, ds) {
    var card = cardShell(ds);
    var type = String(ds.type || "").toLowerCase();
    try {
      if (type === "bar" || type === "line" || type === "pie") renderChart(card, ds);
      else renderTable(card, ds);
      addSource(card, ds);
    } catch (e) {
      card.appendChild(el("p", "error", "Could not render this dataset: " + e.message));
    }
    container.appendChild(card);
  }

  function datasetPath(entry) {
    var file = typeof entry === "string" ? entry : (entry.file || entry.path || "");
    if (/^https?:\/\//i.test(file)) return file;
    file = file.replace(/^\.?\//, "");
    if (file.indexOf("data/") === 0) return "./" + file;
    if (file.indexOf("datasets/") === 0) return "./data/" + file;
    return DATA.datasetsDir + file;
  }

  function loadDatasets() {
    var container = $("datasets");
    return fetchJSON(DATA.datasetsIndex).then(function (index) {
      var entries = Array.isArray(index) ? index : (index.datasets || []);
      if (!entries.length) { container.appendChild(el("p", "empty", "No datasets yet.")); return; }
      return Promise.all(entries.map(function (entry) {
        // entries may be inline dataset objects
        if (entry && typeof entry === "object" && entry.type && !entry.file && !entry.path) return Promise.resolve(entry);
        return fetchJSON(datasetPath(entry)).catch(function (e) {
          return { title: (entry && (entry.title || entry.file || entry)) || "Dataset", __error: e.message };
        });
      })).then(function (datasets) {
        datasets.forEach(function (ds) {
          if (ds.__error) {
            var card = cardShell(ds);
            card.appendChild(el("p", "error", "Could not load dataset: " + ds.__error));
            container.appendChild(card);
          } else {
            renderDataset(container, ds);
          }
        });
      });
    }).catch(function (e) {
      showError(container, "Could not load datasets: " + e.message);
    });
  }

  // ---------- boot ----------
  function init() {
    initTheme();
    fetchJSON(DATA.status).then(renderStatus).catch(function (e) {
      $("current-focus").textContent = "Status unavailable.";
      console.error(e);
    });
    fetchJSON(DATA.updates).then(renderUpdates).catch(function (e) {
      showError($("updates-feed"), "Could not load updates: " + e.message);
    });
    loadDatasets();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
