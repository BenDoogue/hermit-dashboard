/* Portfolio projects report: theme toggle and active section highlight. No external dependencies. */
(function () {
  "use strict";
  var root = document.documentElement;
  var saved = null;
  try { saved = localStorage.getItem("hermit-theme"); } catch (e) {}
  if (saved === "dark" || saved === "light") root.setAttribute("data-theme", saved);
  var btn = document.getElementById("theme-toggle");
  if (btn) btn.addEventListener("click", function () {
    var cur = root.getAttribute("data-theme");
    if (!cur) cur = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    var next = cur === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("hermit-theme", next); } catch (e) {}
  });

  var links = Array.prototype.slice.call(document.querySelectorAll(".section-nav a"));
  var map = {};
  links.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
  var sections = Object.keys(map).map(function (id) { return document.getElementById(id); }).filter(Boolean);
  if ("IntersectionObserver" in window && sections.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          links.forEach(function (l) { l.classList.remove("active"); });
          var a = map[en.target.id];
          if (a) {
            a.classList.add("active");
            var nav = a.parentNode;
            var left = a.offsetLeft - nav.clientWidth / 2 + a.clientWidth / 2;
            if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = left;
          }
        }
      });
    }, { rootMargin: "-140px 0px -60% 0px", threshold: 0 });
    sections.forEach(function (s) { io.observe(s); });
  }
})();
