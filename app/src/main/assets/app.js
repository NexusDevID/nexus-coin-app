(function () {
  var menuBtn = document.getElementById("menuBtn");
  var closeBtn = document.getElementById("closeBtn");
  var overlay = document.getElementById("overlay");
  var sidebar = document.getElementById("sidebar");
  var networkToggle = document.getElementById("networkToggle");
  var networkSubmenu = document.getElementById("networkSubmenu");
  var networkArrow = document.getElementById("networkArrow");
  var mainContent = document.getElementById("mainContent");
  var aboutView = document.getElementById("aboutView");
  var listTitle = document.getElementById("listTitle");
  var listMeta = document.getElementById("listMeta");
  var coinList = document.getElementById("coinList");

  var detailModal = document.getElementById("detailModal");
  var detailClose = document.getElementById("detailClose");
  var candleCanvas = document.getElementById("candleCanvas");
  var chartStatus = document.getElementById("chartStatus");
  var chartSource = document.getElementById("chartSource");

  var currentCoins = [];
  var activeCoin = null;
  var activePool = null;
  var activeTf = "hour";

  var NETWORKS = {
    home:      { title: "Top 100 Crypto Volume",       category: null,                       order: "volume_desc",     isNetwork: false },
    bnb:       { title: "BNB Chain (High → Low MCap)", category: "binance-smart-chain",      order: "market_cap_desc", isNetwork: true },
    base:      { title: "Base (High → Low MCap)",      category: "base-ecosystem",           order: "market_cap_desc", isNetwork: true },
    solana:    { title: "Solana (High → Low MCap)",    category: "solana-ecosystem",         order: "market_cap_desc", isNetwork: true },
    arbitrum:  { title: "Arbitrum (High → Low MCap)",  category: "arbitrum-ecosystem",       order: "market_cap_desc", isNetwork: true },
    optimism:  { title: "Optimism (High → Low MCap)",  category: "optimism-ecosystem",       order: "market_cap_desc", isNetwork: true },
    avax:      { title: "Avalanche (High → Low MCap)", category: "avalanche-ecosystem",      order: "market_cap_desc", isNetwork: true },
    sui:       { title: "Sui (High → Low MCap)",       category: "sui-ecosystem",            order: "market_cap_desc", isNetwork: true },
    aptos:     { title: "Aptos (High → Low MCap)",     category: "aptos-ecosystem",          order: "market_cap_desc", isNetwork: true },
    near:      { title: "NEAR (High → Low MCap)",      category: "near-protocol-ecosystem",  order: "market_cap_desc", isNetwork: true },
    monad:     { title: "Monad (High → Low MCap)",     category: "monad-ecosystem",          order: "market_cap_desc", isNetwork: true },
    robinhood: { title: "Robinhood (High → Low MCap)", category: "robinhood-chain-ecosystem",order: "market_cap_desc", isNetwork: true }
  };

  function toggleSidebar(show) {
    if (show) {
      sidebar.classList.add("open");
      overlay.classList.remove("hidden");
    } else {
      sidebar.classList.remove("open");
      overlay.classList.add("hidden");
    }
  }

  function httpGetJson(url, onSuccess, onError) {
    var xhr = new XMLHttpRequest();
    xhr.open("GET", url, true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            onSuccess(JSON.parse(xhr.responseText));
          } catch (e) {
            onError("Format JSON tidak valid");
          }
        } else {
          onError("Gagal (" + xhr.status + ")");
        }
      }
    };
    xhr.onerror = function () { onError("Koneksi error"); };
    xhr.send();
  }

  function formatUsd(num) {
    if (num === null || num === undefined || isNaN(num)) return "-";
    if (num >= 1e12) return "$" + (num / 1e12).toFixed(2) + "T";
    if (num >= 1e9) return "$" + (num / 1e9).toFixed(2) + "B";
    if (num >= 1e6) return "$" + (num / 1e6).toFixed(2) + "M";
    if (num >= 1e3) return "$" + (num / 1e3).toFixed(2) + "K";
    if (num >= 1) return "$" + num.toFixed(2);
    return "$" + num.toPrecision(4);
  }

  function formatSupply(num, sym) {
    if (num === null || num === undefined || isNaN(num)) return "-";
    var s = sym ? " " + sym.toUpperCase() : "";
    if (num >= 1e9) return (num / 1e9).toFixed(2) + "B" + s;
    if (num >= 1e6) return (num / 1e6).toFixed(2) + "M" + s;
    if (num >= 1e3) return (num / 1e3).toFixed(2) + "K" + s;
    return Math.round(num) + s;
  }

  function loadGlobalStats() {
    httpGetJson("https://api.coingecko.com/api/v3/global", function (res) {
      if (res && res.data && res.data.total_market_cap) {
        document.getElementById("globalMcap").textContent = formatUsd(res.data.total_market_cap.usd);
        var btcDom = res.data.market_cap_percentage ? res.data.market_cap_percentage.btc : 0;
        var altEst = Math.max(0, Math.min(100, Math.round(100 - btcDom)));
        document.getElementById("altIndex").textContent = altEst + " / 100";
      }
    }, function () {
      document.getElementById("globalMcap").textContent = "Error";
    });

    httpGetJson("https://api.alternative.me/fng/?limit=1", function (res) {
      if (res && res.data && res.data.length > 0) {
        var fng = res.data[0];
        document.getElementById("fearGreed").textContent = fng.value + " (" + fng.value_classification + ")";
      }
    }, function () {
      document.getElementById("fearGreed").textContent = "Error";
    });
  }

  function drawCandles(ohlcv) {
    var ctx = candleCanvas.getContext("2d");
    var w = candleCanvas.width;
    var h = candleCanvas.height;
    ctx.clearRect(0, 0, w, h);

    if (!ohlcv || !ohlcv.length) {
      chartStatus.textContent = "Data candle kosong";
      return;
    }

    // GeckoTerminal mengembalikan terbaru di index 0 -> balik agar kiri ke kanan kronologis
    var bars = ohlcv.slice(0, 48).reverse();
    var minLow = bars[0][3];
    var maxHigh = bars[0][2];
    var i;
    for (i = 1; i < bars.length; i++) {
      if (bars[i][3] < minLow) minLow = bars[i][3];
      if (bars[i][2] > maxHigh) maxHigh = bars[i][2];
    }
    var range = maxHigh - minLow;
    if (range <= 0) range = maxHigh * 0.01 || 1;

    var padTop = 14, padBot = 14, padLeft = 6, padRight = 56;
    var plotW = w - padLeft - padRight;
    var plotH = h - padTop - padBot;

    function yOf(val) {
      return padTop + ((maxHigh - val) / range) * plotH;
    }

    // Garis grid & label harga
    ctx.strokeStyle = "#1e293b";
    ctx.fillStyle = "#64748b";
    ctx.font = "10px sans-serif";
    ctx.lineWidth = 1;
    for (i = 0; i <= 3; i++) {
      var lv = minLow + (range * i) / 3;
      var gy = yOf(lv);
      ctx.beginPath();
      ctx.moveTo(padLeft, gy);
      ctx.lineTo(w - padRight, gy);
      ctx.stroke();
      ctx.fillText(formatUsd(lv), w - padRight + 4, gy + 3);
    }

    // Gambar candle
    var step = plotW / bars.length;
    var bodyW = Math.max(2, Math.floor(step * 0.6));
    for (i = 0; i < bars.length; i++) {
      var open = bars[i][1];
      var high = bars[i][2];
      var low = bars[i][3];
      var close = bars[i][4];
      var isUp = close >= open;
      var color = isUp ? "#22c55e" : "#ef4444";
      var cx = padLeft + i * step + step / 2;

      // Sumbu wick
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx, yOf(high));
      ctx.lineTo(cx, yOf(low));
      ctx.stroke();

      // Body
      var yOpen = yOf(open);
      var yClose = yOf(close);
      var topY = Math.min(yOpen, yClose);
      var bh = Math.max(1, Math.abs(yClose - yOpen));
      ctx.fillStyle = color;
      ctx.fillRect(cx - bodyW / 2, topY, bodyW, bh);
    }
    chartStatus.textContent = "";
  }

  function fetchOhlcv() {
    if (!activePool) return;
    chartStatus.textContent = "Memuat candle " + activeTf.toUpperCase() + "...";
    var url = "https://api.geckoterminal.com/api/v2/networks/" +
      encodeURIComponent(activePool.network) + "/pools/" +
      encodeURIComponent(activePool.address) + "/ohlcv/" + activeTf + "?aggregate=1&limit=48";

    httpGetJson(url, function (res) {
      var list = res && res.data && res.data.attributes && res.data.attributes.ohlcv_list;
      if (list && list.length) {
        drawCandles(list);
      } else {
        chartStatus.textContent = "OHLCV tidak tersedia di pool ini";
      }
    }, function () {
      chartStatus.textContent = "Gagal memuat chart DEX";
    });
  }

  function openCoinDetail(coin) {
    activeCoin = coin;
    activePool = null;
    var chg = coin.price_change_percentage_24h || 0;
    var chgEl = document.getElementById("detailChange");

    document.getElementById("detailIcon").src = coin.image || "";
    document.getElementById("detailName").textContent = coin.name || "-";
    document.getElementById("detailSymbol").textContent = (coin.symbol || "").toUpperCase();
    document.getElementById("detailPrice").textContent = formatUsd(coin.current_price);
    chgEl.textContent = (chg >= 0 ? "+" : "") + chg.toFixed(2) + "% (24j)";
    chgEl.className = "detail-change " + (chg >= 0 ? "pos" : "neg");

    document.getElementById("detailMcap").textContent = formatUsd(coin.market_cap);
    document.getElementById("detailSupply").textContent = formatSupply(coin.circulating_supply, coin.symbol);
    document.getElementById("detailFdv").textContent = formatUsd(coin.fully_diluted_valuation);

    chartSource.textContent = "DEX Candlestick (mencari pool...)";
    chartStatus.textContent = "Mencari pool DEX...";
    candleCanvas.getContext("2d").clearRect(0, 0, candleCanvas.width, candleCanvas.height);
    detailModal.classList.remove("hidden");

    // Mapping simbol koin ke jaringan asli GeckoTerminal
    var NATIVE_NET = {
      sol: "solana",
      bnb: "bsc",
      eth: "eth",
      avax: "avax",
      sui: "sui-network",
      near: "near",
      arb: "arbitrum",
      op: "optimism",
      apt: "aptos"
    };
    var symKey = (coin.symbol || "").toLowerCase();
    var targetNet = NATIVE_NET[symKey] || "";
    var q = encodeURIComponent(coin.symbol || coin.name);
    var searchUrl = "https://api.geckoterminal.com/api/v2/search/pools?query=" + q +
      (targetNet ? "&network=" + encodeURIComponent(targetNet) : "");

    httpGetJson(searchUrl, function (res) {
      var pools = res && res.data;
      if (!pools || !pools.length) {
        chartSource.textContent = "DEX Candlestick";
        chartStatus.textContent = "Pool DEX tidak ditemukan";
        return;
      }
      // Filter pool agar simbol & harga mendekati harga aktual koin (hindari token tiruan)
      var refPrice = parseFloat(coin.current_price || 0);
      var symUp = symKey.toUpperCase();
      var candidates = pools.filter(function (p) {
        var attr = p.attributes || {};
        var name = (attr.name || "").toUpperCase();
        var basePx = parseFloat(attr.base_token_price_usd || 0);
        var parts = name.split("/");
        var baseSym = parts[0] ? parts[0].trim() : "";
        var quoteSym = parts[1] ? parts[1].trim() : "";
        var symOk = (baseSym === symUp || baseSym === "W" + symUp);
        var stableQuote = (quoteSym.indexOf("USDC") !== -1 || quoteSym.indexOf("USDT") !== -1);
        var priceOk = (refPrice > 0 && basePx > 0) ? (Math.abs(basePx - refPrice) / refPrice <= 0.05) : true;
        return symOk && stableQuote && priceOk;
      });

      // Fallback 1: longgarkan quote token selama simbol & harga masih cocok (±8%)
      if (!candidates.length) {
        candidates = pools.filter(function (p) {
          var attr = p.attributes || {};
          var basePx = parseFloat(attr.base_token_price_usd || 0);
          return (refPrice > 0 && basePx > 0) && (Math.abs(basePx - refPrice) / refPrice <= 0.08);
        });
      }

      // Fallback 2: jika tetap kosong, pakai semua hasil
      var finalPools = candidates.length ? candidates : pools;
      finalPools.sort(function (a, b) {
        var ra = parseFloat((a.attributes && a.attributes.reserve_in_usd) || 0);
        var rb = parseFloat((b.attributes && b.attributes.reserve_in_usd) || 0);
        return rb - ra;
      });
      var top = finalPools[0];
      var rel = top.relationships && top.relationships.network && top.relationships.network.data;
      var netId = rel ? rel.id : "";
      var addr = top.attributes ? top.attributes.address : "";
      if ((!netId || !addr) && top.id) {
        var sep = top.id.indexOf("_");
        if (sep > 0) {
          if (!netId) netId = top.id.substring(0, sep);
          if (!addr) addr = top.id.substring(sep + 1);
        }
      }
      var poolName = (top.attributes && top.attributes.name) ? top.attributes.name : coin.symbol;
      if (!netId || !addr) {
        chartStatus.textContent = "Data pool tidak lengkap";
        return;
      }
      activePool = { network: netId, address: addr };
      chartSource.textContent = poolName + " · " + netId.toUpperCase();
      fetchOhlcv();
    }, function () {
      chartSource.textContent = "DEX Candlestick";
      chartStatus.textContent = "Gagal mencari pool DEX";
    });
  }

  function loadCoins(viewKey) {
    var cfg = NETWORKS[viewKey];
    listTitle.textContent = cfg.title;
    listMeta.textContent = "Memuat...";
    coinList.innerHTML = "";
    currentCoins = [];

    var url = "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=" +
      cfg.order + "&per_page=100&page=1&sparkline=false";
    if (cfg.category) {
      url += "&category=" + encodeURIComponent(cfg.category);
    }

    httpGetJson(url, function (coins) {
      if (!coins || !coins.length) {
        listMeta.textContent = "Tidak ada data";
        coinList.innerHTML = '<div style="padding:16px;text-align:center;color:#94a3b8;">Belum ada data kategori ini di API CoinGecko.</div>';
        return;
      }
      if (cfg.isNetwork) {
        coins.sort(function (a, b) {
          return (b.market_cap || 0) - (a.market_cap || 0);
        });
      }
      currentCoins = coins;

      var html = "";
      for (var i = 0; i < coins.length; i++) {
        var c = coins[i];
        var chg = c.price_change_percentage_24h || 0;
        var chgClass = chg >= 0 ? "pos" : "neg";
        var subText = cfg.isNetwork
          ? "MCap " + formatUsd(c.market_cap)
          : "Vol " + formatUsd(c.total_volume);

        html += '<div class="coin-row" data-idx="' + i + '">' +
          '<div class="coin-left">' +
            '<span class="coin-rank">' + (i + 1) + '</span>' +
            '<img class="coin-icon" src="' + (c.image || "") + '" alt="">' +
            '<div class="coin-info">' +
              '<div class="coin-name">' + c.name + '</div>' +
              '<div class="coin-symbol">' + c.symbol + ' · <span class="' + chgClass + '">' + chg.toFixed(1) + '%</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="coin-right">' +
            '<div class="coin-price">' + formatUsd(c.current_price) + '</div>' +
            '<div class="coin-sub">' + subText + '</div>' +
          '</div>' +
        '</div>';
      }
      coinList.innerHTML = html;
      listMeta.textContent = coins.length + " koin";
    }, function (err) {
      listMeta.textContent = err;
      coinList.innerHTML = '<div style="padding:16px;text-align:center;color:#94a3b8;">Gagal memuat data. Coba lagi nanti.</div>';
    });
  }

  // Klik koin di daftar (event delegation)
  coinList.onclick = function (e) {
    var el = e.target;
    while (el && el !== coinList) {
      if (el.getAttribute && el.getAttribute("data-idx") !== null) {
        var idx = parseInt(el.getAttribute("data-idx"), 10);
        if (currentCoins[idx]) openCoinDetail(currentCoins[idx]);
        return;
      }
      el = el.parentNode;
    }
  };

  // Toggle submenu Blockchain Network
  networkToggle.onclick = function () {
    var isHidden = networkSubmenu.classList.contains("hidden");
    if (isHidden) {
      networkSubmenu.classList.remove("hidden");
      networkArrow.textContent = "▾";
    } else {
      networkSubmenu.classList.add("hidden");
      networkArrow.textContent = "▸";
    }
  };

  // Timeframe chart buttons
  var tfBtns = document.querySelectorAll(".tf-btn");
  for (var t = 0; t < tfBtns.length; t++) {
    tfBtns[t].onclick = function () {
      for (var k = 0; k < tfBtns.length; k++) { tfBtns[k].classList.remove("active"); }
      this.classList.add("active");
      activeTf = this.getAttribute("data-tf");
      fetchOhlcv();
    };
  }

  detailClose.onclick = function () { detailModal.classList.add("hidden"); };
  detailModal.onclick = function (e) {
    if (e.target === detailModal) detailModal.classList.add("hidden");
  };

  menuBtn.onclick = function () { toggleSidebar(true); };
  closeBtn.onclick = function () { toggleSidebar(false); };
  overlay.onclick = function () { toggleSidebar(false); };

  var links = document.querySelectorAll(".sidebar-list a[data-view]");
  for (var i = 0; i < links.length; i++) {
    links[i].onclick = function (e) {
      e.preventDefault();
      var view = this.getAttribute("data-view");
      for (var j = 0; j < links.length; j++) { links[j].classList.remove("active"); }
      this.classList.add("active");
      toggleSidebar(false);

      if (view === "about") {
        mainContent.classList.add("hidden");
        aboutView.classList.remove("hidden");
      } else {
        aboutView.classList.add("hidden");
        mainContent.classList.remove("hidden");
        loadCoins(view);
      }
    };
  }

  loadGlobalStats();
  loadCoins("home");
})();
