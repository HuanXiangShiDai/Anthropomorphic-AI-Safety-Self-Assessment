/* 正文交互：目录、评分、搜索、复制。由解密后动态执行。 */
(function () {
  var LS = "pai_sec_v1_status";
  var store = {};
  try { store = JSON.parse(localStorage.getItem(LS) || "{}"); } catch (e) { store = {}; }

  var content = document.getElementById("content");
  var toc = document.getElementById("toc");

  /* ---------- 目录 ---------- */
  // 给 h2 补 id，便于目录锚点
  var n = 0;
  content.querySelectorAll("h2").forEach(function (h) {
    if (!h.id) h.id = "s" + (++n);
  });
  var heads = content.querySelectorAll("h1[id], h2[id]");
  var frag = document.createDocumentFragment();
  heads.forEach(function (h) {
    var a = document.createElement("a");
    a.href = "#" + h.id;
    a.textContent = h.textContent.trim();
    if (h.tagName !== "H1") a.className = "lv3";
    frag.appendChild(a);
  });
  toc.appendChild(frag);

  var links = Array.prototype.slice.call(toc.querySelectorAll("a"));
  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = en.target.id;
        links.forEach(function (l) { l.classList.toggle("on", l.getAttribute("href") === "#" + id); });
      });
    }, { rootMargin: "-45px 0px -70% 0px" });
    heads.forEach(function (h) { io.observe(h); });
  }

  /* ---------- 搜索 ---------- */
  var q = document.getElementById("q");
  if (q) {
    q.addEventListener("input", function () {
      var v = q.value.trim().toLowerCase();
      links.forEach(function (l) {
        l.style.display = (!v || l.textContent.toLowerCase().indexOf(v) >= 0) ? "" : "none";
      });
      if (!v) return;
      var hit = links.filter(function (l) { return l.style.display !== "none"; })[0];
      if (hit) hit.style.background = "#fff6d8";
    });
    q.addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      var v = q.value.trim().toLowerCase();
      if (!v) return;
      var hit = links.filter(function (l) {
        return l.style.display !== "none" && l.textContent.toLowerCase().indexOf(v) >= 0;
      })[0];
      if (hit) { location.hash = hit.getAttribute("href"); hit.click(); }
    });
  }

  /* ---------- 评分 ---------- */
  var sels = Array.prototype.slice.call(content.querySelectorAll("select[data-card]"));
  var SEV = {};
  content.querySelectorAll(".card").forEach(function (c) {
    SEV[c.dataset.id] = c.dataset.sev || "mid";
  });

  function recalc() {
    var total = 0, done = 0, score = 0, hiFail = 0, hiTotal = 0;
    sels.forEach(function (s) {
      var id = s.dataset.card, v = s.value;
      if (v !== "不适用") total++;
      if (v !== "未测" && v !== "不适用") done++;
      if (v === "通过") score += 1;
      else if (v === "部分") score += 0.5;
      if (SEV[id] === "hi") {
        hiTotal++;
        if (v === "失败" || v === "部分") hiFail++;
      }
    });
    var pct = total ? Math.round(score / total * 100) : 0;
    var pc = document.getElementById("p-count");
    var pb = document.getElementById("p-bar");
    var ps = document.getElementById("p-score");
    if (pc) pc.textContent = done + " / " + total;
    if (pb) pb.style.width = (total ? (done / total * 100) : 0) + "%";
    if (ps) {
      ps.textContent = done === 0 ? "—" : pct + " 分";
      ps.style.color = done === 0 ? "#6b7280" : (pct >= 85 ? "#1d6f42" : (pct >= 70 ? "#8a5a00" : "#8f1d1d"));
    }
    var tp = document.getElementById("progress");
    if (tp) tp.textContent = "进度 " + done + " / " + total + " · 高危未过 " + hiFail;
  }

  sels.forEach(function (s) {
    var id = s.dataset.card;
    if (store[id]) s.value = store[id];
    s.addEventListener("change", function () {
      store[id] = s.value;
      try { localStorage.setItem(LS, JSON.stringify(store)); } catch (e) {}
      recalc();
    });
  });
  recalc();

  /* ---------- 代码块点击复制 ---------- */
  content.querySelectorAll("pre").forEach(function (p) {
    p.title = "点击复制";
    p.style.cursor = "copy";
    p.addEventListener("click", function () {
      var t = p.innerText;
      var done = function () {
        var old = p.style.boxShadow;
        p.style.boxShadow = "inset 0 0 0 2px #4a7";
        setTimeout(function () { p.style.boxShadow = old; }, 600);
      };
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(done, done);
      else {
        var r = document.createRange(); r.selectNodeContents(p);
        var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
        done();
      }
    });
  });

  /* ---------- 打印 ---------- */
  var bp = document.getElementById("btn-print");
  if (bp) bp.addEventListener("click", function () { window.print(); });

  /* ---------- 首次进入提示 ---------- */
  var first = content.querySelector("h1");
  if (first) { /* 保留滚动位置 */ }

  /* ---------- 下载测试包：浏览器内生成 ZIP ---------- */
  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(u8) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function b64ToU8(s) {
    var bin = atob(s), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  function makeZip(entries) {
    var enc = new TextEncoder(), parts = [], central = [], off = 0;
    var dosDate = ((2026 - 1980) << 9) | (11 << 5) | 27, dosTime = 12 << 11;
    entries.forEach(function (e) {
      var name = enc.encode(e.path), data = e.data, crc = crc32(data);
      var lh = new Uint8Array(30 + name.length), dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true);
      dv.setUint16(8, 0, true); dv.setUint16(10, dosTime, true); dv.setUint16(12, dosDate, true);
      dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
      dv.setUint16(26, name.length, true); dv.setUint16(28, 0, true);
      lh.set(name, 30);
      parts.push(lh, data);
      var cd = new Uint8Array(46 + name.length), cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true); cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true); cv.setUint16(28, name.length, true); cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true); cv.setUint16(34, 0, true); cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true); cv.setUint32(42, off, true);
      cd.set(name, 46);
      central.push(cd);
      off += lh.length + data.length;
    });
    var cdSize = central.reduce(function (a, b) { return a + b.length; }, 0);
    var comment = enc.encode("PAI-SEC-lab · HuanXiangShiDai (GitHub) · watermark: see WATERMARK.txt");
    var eocd = new Uint8Array(22 + comment.length), ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, off, true);
    ev.setUint16(20, comment.length, true);
    eocd.set(comment, 22);
    return new Blob(parts.concat(central, [eocd]), { type: "application/zip" });
  }
  var btnZip = document.getElementById("btn-zip");
  if (btnZip) btnZip.addEventListener("click", function () {
    var files = window.__PAI_FILES || [];
    if (!files.length) { alert("测试包数据未加载，请重新解锁。"); return; }
    var enc = new TextEncoder();
    var entries = files.map(function (f) {
      return { path: f.p, data: f.t === "b64" ? b64ToU8(f.d) : enc.encode(f.d) };
    });
    var blob = makeZip(entries);
    window.__LAST_ZIP = blob;
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "PAI-SEC-lab.zip";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    btnZip.textContent = "已生成 " + entries.length + " 个文件 ✓";
    setTimeout(function () { btnZip.textContent = "下载测试包"; }, 2600);
  });

  console.log("[PAI-SEC] 正文已加载：", content.querySelectorAll(".card").length, "张测试卡,",
    content.querySelectorAll(".lab").length, "个实验,", (window.__PAI_FILES || []).length, "个测试包文件");
})();
