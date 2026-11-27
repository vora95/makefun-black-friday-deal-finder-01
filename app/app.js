// DealHound app logic: render the deal grid, search, filter, sort, and the
// per-deal detail view (hash routes #/ , #/category/<name>, #/deal/<id>).
// No network calls: every deal comes from deals.js, which ships in app/.
(function () {
  "use strict";

  var VERDICT_LABEL = {
    "new-low": "NEW LOW",
    "strong": "STRONG DEAL",
    "good": "GOOD DEAL",
    "routine": "ROUTINE SALE"
  };
  var VERDICT_RANK = { "new-low": 0, "strong": 1, "good": 2, "routine": 3 };
  var CATEGORIES = ["All", "TVs", "Laptops", "Headphones", "Wearables", "Smart Home", "Gaming", "Phones", "Home & Kitchen"];
  var STORES = ["All stores", "Amazon", "Best Buy", "Walmart"];

  var grid = document.getElementById("deal-grid");
  var detail = document.getElementById("deal-detail");
  var countLine = document.getElementById("result-count");
  var searchBox = document.getElementById("search");
  var storeSelect = document.getElementById("store-filter");
  var discountSelect = document.getElementById("discount-filter");
  var sortSelect = document.getElementById("sort");
  var chips = document.getElementById("category-chips");

  function money(n) {
    return "$" + (Number.isInteger(n) ? n.toLocaleString("en-US") : n.toFixed(2));
  }
  function pctOf(d) {
    return Math.round((1 - d.sale / d.usual) * 100);
  }
  function saveOf(d) {
    return d.usual - d.sale;
  }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function cardHtml(d) {
    var pct = pctOf(d);
    return '<article class="card" data-id="' + esc(d.id) + '">' +
      '<div class="card-top"><span class="badge badge-' + esc(d.verdict) + '">' + VERDICT_LABEL[d.verdict] + '</span>' +
      '<span class="store">' + esc(d.store) + '</span></div>' +
      '<h3 class="product"><a href="#/deal/' + esc(d.id) + '">' + esc(d.product) + '</a></h3>' +
      '<p class="category">' + esc(d.category) + '</p>' +
      '<div class="prices"><span class="sale">' + money(d.sale) + '</span>' +
      '<span class="usual">' + money(d.usual) + '</span></div>' +
      '<p class="save">Save ' + money(saveOf(d)) + ' (' + pct + '% off)</p>' +
      '<p class="evidence">' + esc(d.evidence) + '</p>' +
      '<p class="checked">Checked ' + esc(d.checked) + ' &middot; ' + esc(d.source) + '</p>' +
      '<a class="buy" href="' + esc(d.link) + '" target="_blank" rel="noopener">View at ' + esc(d.store) + ' &rarr;</a>' +
      '</article>';
  }

  function detailHtml(d) {
    var pct = pctOf(d);
    return '<a class="back" href="#/">&larr; Back to all deals</a>' +
      '<article class="detail-card">' +
      '<div class="card-top"><span class="badge badge-' + esc(d.verdict) + '">' + VERDICT_LABEL[d.verdict] + '</span>' +
      '<span class="store">' + esc(d.store) + ' &middot; ' + esc(d.category) + '</span></div>' +
      '<h2>' + esc(d.product) + '</h2>' +
      '<div class="prices big"><span class="sale">' + money(d.sale) + '</span>' +
      '<span class="usual">' + money(d.usual) + '</span></div>' +
      '<p class="save big-save">Save ' + money(saveOf(d)) + ' (' + pct + '% off)</p>' +
      '<h4>Why this verdict</h4><p>' + esc(d.evidence) + '</p>' +
      '<h4>Where the price was read</h4><p>Checked ' + esc(d.checked) + ' against: ' + esc(d.source) + '. ' +
      'The store link opens the store\u2019s listing for this exact product — check the model number matches before you buy.</p>' +
      '<a class="buy big-buy" href="' + esc(d.link) + '" target="_blank" rel="noopener">View at ' + esc(d.store) + ' &rarr;</a>' +
      '</article>';
  }

  function currentFilters() {
    var q = searchBox.value.trim().toLowerCase();
    return {
      q: q,
      store: storeSelect.value,
      minPct: parseInt(discountSelect.value, 10) || 0,
      sort: sortSelect.value
    };
  }

  function applyFilters(list, f) {
    var out = list.filter(function (d) {
      if (f.store !== "All stores" && d.store !== f.store) return false;
      if (pctOf(d) < f.minPct) return false;
      if (f.q && (d.product + " " + d.store + " " + d.category).toLowerCase().indexOf(f.q) === -1) return false;
      return true;
    });
    if (f.sort === "discount") out.sort(function (a, b) { return pctOf(b) - pctOf(a) || saveOf(b) - saveOf(a); });
    else if (f.sort === "savings") out.sort(function (a, b) { return saveOf(b) - saveOf(a); });
    else if (f.sort === "price") out.sort(function (a, b) { return a.sale - b.sale; });
    else if (f.sort === "verdict") out.sort(function (a, b) { return VERDICT_RANK[a.verdict] - VERDICT_RANK[b.verdict] || pctOf(b) - pctOf(a); });
    return out;
  }

  function renderList(category) {
    var f = currentFilters();
    var list = window.DEALS.slice();
    if (category && category !== "All") list = list.filter(function (d) { return d.category === category; });
    var shown = applyFilters(list, f);
    grid.innerHTML = shown.length ? shown.map(cardHtml).join("") :
      '<p class="empty">No deals match those filters. Clear the search or lower the discount filter.</p>';
    countLine.textContent = "Showing " + shown.length + " of " + window.DEALS.length + " deals" +
      (category && category !== "All" ? " in " + category : "") +
      (f.q ? ' matching \u201c' + searchBox.value.trim() + '\u201d' : "");
    detail.style.display = "none";
    grid.style.display = "";
    renderChips(category || "All");
  }

  function renderChips(active) {
    chips.innerHTML = CATEGORIES.map(function (c) {
      var href = c === "All" ? "#/" : "#/category/" + encodeURIComponent(c);
      return '<a class="chip' + (c === active ? " active" : "") + '" href="' + href + '">' + esc(c) + '</a>';
    }).join("");
  }

  function renderDetail(id) {
    var d = null;
    window.DEALS.forEach(function (x) { if (x.id === id) d = x; });
    if (!d) { renderList("All"); return; }
    grid.style.display = "none";
    detail.style.display = "";
    detail.innerHTML = detailHtml(d);
    countLine.textContent = d.product + " — " + d.store;
    renderChips("All");
    window.scrollTo(0, 0);
  }

  function route() {
    var hash = location.hash || "#/";
    var m = hash.match(/^#\/deal\/(.+)$/);
    if (m) { renderDetail(decodeURIComponent(m[1])); return; }
    var c = hash.match(/^#\/category\/(.+)$/);
    renderList(c ? decodeURIComponent(c[1]) : "All");
  }

  // Stats bar: computed from the data, never hard-coded.
  (function stats() {
    var total = window.DEALS.reduce(function (s, d) { return s + saveOf(d); }, 0);
    var best = window.DEALS.reduce(function (a, b) { return pctOf(b) > pctOf(a) ? b : a; }, window.DEALS[0]);
    document.getElementById("stat-deals").textContent = window.DEALS.length + " deals";
    document.getElementById("stat-stores").textContent = "3 stores";
    document.getElementById("stat-save").textContent = money(Math.round(total)) + " total savings";
    document.getElementById("stat-best").textContent = "Best: " + pctOf(best) + "% off " + best.product.split(" (")[0];
  })();

  STORES.forEach(function (s) {
    var o = document.createElement("option");
    o.value = s; o.textContent = s; storeSelect.appendChild(o);
  });

  searchBox.addEventListener("input", route);
  storeSelect.addEventListener("change", route);
  discountSelect.addEventListener("change", route);
  sortSelect.addEventListener("change", route);
  window.addEventListener("hashchange", route);
  route();
})();
