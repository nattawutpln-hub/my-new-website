/* ==========================================================================
   Body Scent — script.js
   ใช้ร่วมกันทุกหน้า: โหลดไฟล์นี้ในทุกหน้า แล้วโค้ดจะทำงานเฉพาะหน้าที่มี element นั้นอยู่

   ID ที่ใช้ในไฟล์นี้ (ไฟล์ HTML ต้องตั้งให้ตรงเป๊ะ):
   - product.html : #filter-bar, #product-list
   - order.html   : #orderForm, #customerName, #contact, #items, #total, #note
   - admin.html   : #ordersTable  (เขียนลงใน tbody ของตารางนี้)
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------------------------------------------------
     Config
     ------------------------------------------------------------------------ */
  var APPS_SCRIPT_URL =
    "https://script.google.com/macros/s/AKfycbzXtD0HdjU7j7iSkLHj-7zOThef1_B8CpiI9o7ZImHBhpxEjuj6U2MY3ej7N-kzvIWrqg/exec";

  var SHEET_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vS4lXmp_Xa3SiI-qNR4TIzQ3EszApLn-vFLdzLLlA-KVC5iJtepP0V-BkO8e6zRAt7H8Jj7VDym3QWm/pub?gid=0&single=true&output=csv";

  // แถวแรกของชีตเป็นหัวตารางหรือไม่ (ถ้าไม่มีหัวตาราง ให้เปลี่ยนเป็น false)
  var SHEET_HAS_HEADER = true;

  var MOODS = [
    { key: "all", label: "ทั้งหมด" },
    { key: "fresh", label: "Fresh" },
    { key: "sweet", label: "Sweet" },
    { key: "confident", label: "Confident" },
    { key: "romance", label: "Romance" }
  ];

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function $(selector) {
    return document.querySelector(selector);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function formatPrice(value) {
    var n = Number(String(value).replace(/,/g, ""));
    return isFinite(n) && String(value).trim() !== "" ? n.toLocaleString("th-TH") : String(value);
  }

  function moodLabel(key) {
    for (var i = 0; i < MOODS.length; i++) {
      if (MOODS[i].key === key) return MOODS[i].label;
    }
    return key;
  }

  /* ========================================================================
     1) product.html — โหลดสินค้า + กรองตาม mood
     ======================================================================== */
  function initProducts() {
    var filterBar = $("#filter-bar");
    var list = $("#product-list");
    if (!filterBar || !list) return;

    var products = [];
    var activeMood = "all";

    function getMoodFromUrl() {
      var m = new URLSearchParams(window.location.search).get("mood");
      m = m ? m.trim().toLowerCase() : "all";
      for (var i = 0; i < MOODS.length; i++) {
        if (MOODS[i].key === m) return m;
      }
      return "all";
    }

    function buildOrderUrl(p) {
      var itemName = p.size ? p.name + " " + p.size : p.name;
      return (
        "order.html?item=" + encodeURIComponent(itemName) +
        "&price=" + encodeURIComponent(p.price)
      );
    }

    function renderFilter() {
      filterBar.textContent = "";
      filterBar.classList.add("filter");
      MOODS.forEach(function (m) {
        var btn = el("button", "filter__item");
        btn.type = "button";
        btn.setAttribute("aria-pressed", String(m.key === activeMood));
        if (m.key === activeMood) btn.classList.add("is-active");

        if (m.key !== "all") {
          var dot = el("span", "mood-dot");
          dot.setAttribute("data-mood", m.key);
          dot.setAttribute("aria-hidden", "true");
          btn.appendChild(dot);
        }
        btn.appendChild(document.createTextNode(m.label));

        btn.addEventListener("click", function () {
          setMood(m.key);
        });
        filterBar.appendChild(btn);
      });
    }

    function renderCard(p) {
      var card = el("article", "product-card");
      card.setAttribute("data-mood", p.mood);

      var media = el("div", "product-card__media");
      var img = el("img");
      img.src = p.image;
      img.alt = p.name;
      img.loading = "lazy";
      media.appendChild(img);

      var body = el("div", "product-card__body");

      var mood = el("div", "product-card__mood mood-label");
      var dot = el("span", "mood-dot");
      dot.setAttribute("aria-hidden", "true");
      mood.appendChild(dot);
      mood.appendChild(el("span", null, moodLabel(p.mood)));

      var name = el("h3", "product-card__name", p.name);

      var meta = el("div", "product-card__meta");
      meta.appendChild(
        el("span", "product-card__size", p.size ? p.size : p.type === "rollon" ? "โรลออน" : "")
      );
      var price = el("span", "price", formatPrice(p.price));
      price.appendChild(el("small", null, "บาท"));
      meta.appendChild(price);

      var btn = el("a", "btn btn--sm", "สั่งซื้อ");
      btn.href = buildOrderUrl(p);

      body.appendChild(mood);
      body.appendChild(name);
      body.appendChild(meta);
      body.appendChild(btn);

      card.appendChild(media);
      card.appendChild(body);
      return card;
    }

    function renderProducts() {
      list.textContent = "";
      list.classList.add("product-grid");

      var shown = products.filter(function (p) {
        return activeMood === "all" || p.mood === activeMood;
      });

      if (!shown.length) {
        list.appendChild(el("p", "muted", "ไม่พบสินค้าในหมวดนี้"));
        return;
      }
      shown.forEach(function (p) {
        list.appendChild(renderCard(p));
      });
    }

    function setMood(key) {
      activeMood = key;
      renderFilter();
      renderProducts();

      // อัปเดต URL เพื่อให้แชร์ลิงก์หมวดที่เลือกได้ (ไม่รีโหลดหน้า)
      try {
        var url = new URL(window.location.href);
        if (key === "all") url.searchParams.delete("mood");
        else url.searchParams.set("mood", key);
        window.history.replaceState(null, "", url.toString());
      } catch (e) {
        /* ไม่เป็นไรถ้าอัปเดต URL ไม่ได้ */
      }
    }

    activeMood = getMoodFromUrl();
    renderFilter();
    list.textContent = "";
    list.appendChild(el("p", "muted", "กำลังโหลดสินค้า..."));

    fetch("products.json")
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        products = Array.isArray(data) ? data : [];
        renderProducts();
      })
      .catch(function (err) {
        console.error(err);
        list.classList.remove("product-grid");
        list.textContent = "";
        list.appendChild(el("p", "muted", "โหลดรายการสินค้าไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง"));
      });
  }

  /* ========================================================================
     2) order.html — เติมฟอร์มจาก URL + ส่งออเดอร์
     ======================================================================== */
  function initOrder() {
    var form = $("#orderForm");
    if (!form) return;

    var params = new URLSearchParams(window.location.search);
    var item = params.get("item");
    var price = params.get("price");

    var itemsInput = $("#items");
    var totalInput = $("#total");

    // เติมทั้งสองช่องทันทีที่โหลดหน้า
    if (itemsInput && item !== null) itemsInput.value = item;
    if (totalInput && price !== null) totalInput.value = price;

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      if (typeof form.reportValidity === "function" && !form.reportValidity()) return;

      var payload = {
        customerName: $("#customerName").value.trim(),
        contact: $("#contact").value.trim(),
        items: $("#items").value.trim(),
        total: $("#total").value.trim(),
        note: $("#note").value.trim()
      };

      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      fetch(APPS_SCRIPT_URL, {
        method: "POST",
        body: JSON.stringify(payload)
      })
        .then(function () {
          window.location.href = "thankyou.html";
        })
        .catch(function (error) {
          console.error(error);
          if (submitBtn) submitBtn.disabled = false;
          alert("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
        });
    });
  }

  /* ========================================================================
     3) admin.html — ดึง CSV จาก Google Sheet แสดงเป็นตาราง
     ======================================================================== */

  // Parse CSV เอง: รองรับ "ข้อความในเครื่องหมายคำพูด", "" (quote ซ้อน), ขึ้นบรรทัดใหม่ในช่อง, CRLF และ BOM
  function parseCSV(text) {
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;

    for (var i = 0; i < text.length; i++) {
      var c = text[i];

      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += c;
        }
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === ",") {
        row.push(field);
        field = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += c;
      }
    }

    if (field !== "" || row.length) {
      row.push(field);
      rows.push(row);
    }

    // ตัดแถวว่างทิ้ง
    return rows.filter(function (r) {
      return r.some(function (cell) {
        return cell.trim() !== "";
      });
    });
  }

  function initAdmin() {
    var table = $("#ordersTable");
    if (!table) return;

    var tbody = table.querySelector("tbody");
    if (!tbody) return;

    function showMessage(text) {
      tbody.textContent = "";
      var tr = el("tr");
      var td = el("td", "muted", text);
      td.colSpan = 6;
      tr.appendChild(td);
      tbody.appendChild(tr);
    }

    showMessage("กำลังโหลดรายการสั่งซื้อ...");

    // ใส่ timestamp ต่อท้ายเพื่อลดการได้ข้อมูลเก่าจากแคช
    var url = SHEET_CSV_URL + "&_=" + Date.now();

    fetch(url)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) {
        var rows = parseCSV(text);
        if (SHEET_HAS_HEADER) rows = rows.slice(1);

        // ชีตเพิ่มแถวใหม่ต่อท้ายเสมอ → กลับลำดับให้รายการล่าสุดขึ้นก่อน
        rows.reverse();

        if (!rows.length) {
          showMessage("ยังไม่มีรายการสั่งซื้อ");
          return;
        }

        tbody.textContent = "";
        rows.forEach(function (r) {
          var tr = el("tr");
          // คอลัมน์: วันเวลา, ชื่อลูกค้า, เบอร์โทร/Line, รายการสินค้า, จำนวนเงินรวม, หมายเหตุ
          for (var i = 0; i < 6; i++) {
            var value = r[i] !== undefined ? r[i] : "";
            if (i === 4) value = formatPrice(value);
            // ใช้ textContent เสมอ เพื่อไม่ให้ข้อมูลจากลูกค้าถูกตีความเป็น HTML
            tr.appendChild(el("td", null, value));
          }
          tbody.appendChild(tr);
        });
      })
      .catch(function (err) {
        console.error(err);
        showMessage("โหลดข้อมูลไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง");
      });
  }

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */
  function init() {
    initProducts();
    initOrder();
    initAdmin();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
