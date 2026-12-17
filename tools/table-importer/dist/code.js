(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };

  // src/merge.ts
  function cellText(n) {
    if (n.type === "TEXT") return n.characters;
    if ("findAllWithCriteria" in n) {
      return n.findAllWithCriteria({ types: ["TEXT"] }).map((t) => t.characters).join("\n");
    }
    return "";
  }
  function readTableFromSelection() {
    const sel = figma.currentPage.selection;
    if (sel.length !== 1) throw new Error("\u8ACB\u9078\u53D6 1 \u500B\u8868\u683C");
    const node = sel[0];
    if (!("children" in node)) throw new Error("\u9078\u53D6\u7684\u4E0D\u662F\u8868\u683C");
    const frame = node;
    let grid = [];
    if (frame.layoutMode === "GRID") {
      const cols = frame.gridColumnCount;
      frame.children.forEach((c, i) => {
        const anyC = c;
        const r = typeof anyC.gridRowAnchorIndex === "number" ? anyC.gridRowAnchorIndex : Math.floor(i / cols);
        const col = typeof anyC.gridColumnAnchorIndex === "number" ? anyC.gridColumnAnchorIndex : i % cols;
        (grid[r] = grid[r] || [])[col] = cellText(c);
      });
    } else {
      grid = frame.children.map((row) => "children" in row ? row.children.map(cellText) : [cellText(row)]);
    }
    grid = grid.filter(Boolean).map((r) => Array.from(r, (v) => v == null ? "" : v));
    if (grid.length < 2) throw new Error("\u9700\u8981\u6A19\u984C\u5217\u52A0\u81F3\u5C11\u4E00\u5217\u8CC7\u6599");
    return { headers: grid[0].map((h) => h.trim()), rows: grid.slice(1) };
  }
  async function loadFonts(t) {
    const fonts = t.characters.length ? t.getRangeAllFontNames(0, t.characters.length) : [t.fontName];
    await Promise.all(fonts.map((f) => figma.loadFontAsync(f)));
  }
  function textNodesOf(n) {
    if (n.type === "TEXT") return [n];
    if ("findAllWithCriteria" in n) return n.findAllWithCriteria({ types: ["TEXT"] });
    return [];
  }
  function matchedFields(n, headers) {
    const set = /* @__PURE__ */ new Set();
    for (const t of textNodesOf(n)) {
      const name = norm(t.name);
      if (headers.indexOf(name) >= 0) set.add(name);
      for (const h of headers) if (t.characters.indexOf("{{" + h + "}}") >= 0) set.add(h);
    }
    return Array.from(set);
  }
  async function fill(n, headers, row) {
    let changed = 0;
    for (const t of textNodesOf(n)) {
      let next = null;
      const idx = headers.indexOf(norm(t.name));
      if (idx >= 0) next = row[idx] || "";
      else if (t.characters.indexOf("{{") >= 0) {
        next = t.characters.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (m, key) => {
          const i = headers.indexOf(key.trim());
          return i >= 0 ? row[i] || "" : m;
        });
        if (next === t.characters) next = null;
      }
      if (next === null) continue;
      if (t.hasMissingFont) throw new Error("\u300C" + t.name + "\u300D\u7684\u5B57\u578B\u672A\u5B89\u88DD");
      await loadFonts(t);
      if (t.textAutoResize === "WIDTH_AND_HEIGHT" || t.textAutoResize === "NONE") t.textAutoResize = "HEIGHT";
      t.characters = next;
      changed++;
    }
    return changed;
  }
  function makeCopy(tpl) {
    if (tpl.type === "COMPONENT") return tpl.createInstance();
    if (tpl.type === "COMPONENT_SET") return tpl.defaultVariant.createInstance();
    return tpl.clone();
  }
  async function extend(data, progress, opts) {
    const clampGap = (v, d) => {
      const n = Number(v);
      return v === void 0 || v === null || v === "" || isNaN(n) ? d : Math.max(0, Math.min(1e3, n));
    };
    const gapX = clampGap(opts && opts.gapX, DEFAULTS.gapX);
    const gapY = clampGap(opts && opts.gapY, DEFAULTS.gapY);
    const perLine = Math.max(1, Math.min(MERGE_MAX_ROWS, Math.floor(Number(opts && opts.perLine)) || DEFAULTS.perLine));
    const sel = figma.currentPage.selection;
    if (sel.length !== 1) throw new Error("\u5EF6\u4F38\u53EA\u80FD\u9078 1 \u500B\u7248\u578B");
    const tpl = sel[0];
    if (!matchedFields(tpl, data.headers).length) throw new Error("\u7248\u578B\u6C92\u6709\u5C0D\u61C9\u7684\u6587\u5B57\u5716\u5C64");
    const rows = data.rows.slice(0, MERGE_MAX_ROWS);
    const box = tpl.absoluteBoundingBox || { x: tpl.x, y: tpl.y, width: tpl.width, height: tpl.height };
    const copies = [];
    const idCol = data.headers.map(norm).indexOf("\u7DE8\u865F");
    for (let i = 0; i < rows.length; i++) {
      const c = makeCopy(tpl);
      figma.currentPage.appendChild(c);
      const code = idCol >= 0 ? (rows[i][idCol] || "").trim() : "";
      c.name = tpl.name + "_" + (code || String(i + 1));
      await fill(c, data.headers, rows[i]);
      copies.push(c);
      progress(i + 1, rows.length);
    }
    let y = box.y + box.height + gapY;
    for (let start = 0; start < copies.length; start += perLine) {
      const line = copies.slice(start, start + perLine);
      let x = box.x, h = 0;
      for (const c of line) {
        c.x = x;
        c.y = y;
        x += c.width + gapX;
        h = Math.max(h, c.height);
      }
      y += h + gapY;
    }
    figma.currentPage.selection = copies;
    figma.viewport.scrollAndZoomIntoView(copies);
    return { count: copies.length, skipped: data.rows.length - rows.length };
  }
  function panelKey(n) {
    const key = [];
    let cur = n;
    while (cur && cur.parent && cur.type !== "PAGE") {
      const p = cur.parent;
      key.unshift(p.children.indexOf(cur));
      cur = p;
    }
    return key;
  }
  function cmpKey(a, b) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i];
    return a.length - b.length;
  }
  function replaceTargets(headers) {
    let sel = figma.currentPage.selection.slice();
    if (sel.length === 1 && "children" in sel[0] && !matchedFields(sel[0], headers).length) {
      sel = sel[0].children.slice();
    }
    return sel.filter((n) => n.type !== "COMPONENT" && n.type !== "COMPONENT_SET").filter((n) => matchedFields(n, headers).length > 0).sort((a, b) => cmpKey(panelKey(a), panelKey(b)));
  }
  async function replace(data, progress) {
    const targets = replaceTargets(data.headers);
    if (!targets.length) throw new Error("\u8ACB\u9078\u53D6\u8981\u586B\u5165\u7684\u7248\u578B");
    const rows = data.rows.slice(0, MERGE_MAX_ROWS);
    const n = Math.min(targets.length, rows.length);
    for (let i = 0; i < n; i++) {
      await fill(targets[i], data.headers, rows[i]);
      progress(i + 1, n);
    }
    figma.currentPage.selection = targets.slice(0, n);
    return { count: n, extraRows: rows.length - n, extraTargets: targets.length - n };
  }
  var MERGE_MAX_ROWS, DEFAULTS, norm;
  var init_merge = __esm({
    "src/merge.ts"() {
      MERGE_MAX_ROWS = 50;
      DEFAULTS = { gapX: 40, gapY: 40, perLine: 10 };
      norm = (s) => s.replace(/^#/, "").trim();
    }
  });

  // src/code.ts
  var require_code = __commonJS({
    "src/code.ts"() {
      init_merge();
      var BLUE = { r: 13 / 255, g: 153 / 255, b: 255 / 255 };
      var HEADER_FILL = { r: 0.898, g: 0.957, b: 1 };
      var BORDER = { r: 0.9, g: 0.9, b: 0.9 };
      var TEXT = { r: 0.118, g: 0.118, b: 0.118 };
      var PAD_X = 10;
      var PAD_Y = 7;
      var FONT_CANDIDATES = [
        { family: "Noto Sans TC", regular: "Regular", bold: "Bold" },
        { family: "PingFang TC", regular: "Regular", bold: "Semibold" },
        { family: "Microsoft JhengHei", regular: "Regular", bold: "Bold" },
        { family: "Inter", regular: "Regular", bold: "Bold" }
      ];
      async function pickFonts() {
        for (const f of FONT_CANDIDATES) {
          try {
            const regular = { family: f.family, style: f.regular };
            const bold = { family: f.family, style: f.bold };
            await figma.loadFontAsync(regular);
            await figma.loadFontAsync(bold);
            return { regular, bold };
          } catch (_) {
          }
        }
        throw new Error("No usable font found");
      }
      var tick = () => new Promise((r) => setTimeout(r, 0));
      async function insertTable(msg) {
        const { rows, fontSize, widths } = msg;
        const cols = rows[0].length;
        const fonts = await pickFonts();
        const table = figma.createFrame();
        table.name = "Table \u2013 " + msg.name;
        table.layoutMode = "GRID";
        table.gridColumnCount = cols;
        table.gridAutoTracks = "ROWS";
        table.gridItemsPositioning = "ROW_AUTO_FLOW";
        table.gridRowGap = 0;
        table.gridColumnGap = 0;
        table.fills = [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }];
        table.strokes = [{ type: "SOLID", color: BORDER }];
        table.strokeAlign = "INSIDE";
        table.strokeTopWeight = 1;
        table.strokeLeftWeight = 1;
        table.strokeRightWeight = 0;
        table.strokeBottomWeight = 0;
        table.clipsContent = true;
        for (let c2 = 0; c2 < cols; c2++) {
          table.gridColumnSizes[c2].type = "FIXED";
          table.gridColumnSizes[c2].value = widths[c2];
        }
        let done = 0;
        const total = rows.length * cols;
        for (let r = 0; r < rows.length; r++) {
          const isHeader = r === 0;
          for (let c2 = 0; c2 < cols; c2++) {
            const cell = figma.createFrame();
            cell.name = isHeader ? "Header" : "Cell";
            cell.layoutMode = "VERTICAL";
            cell.paddingLeft = cell.paddingRight = PAD_X;
            cell.paddingTop = cell.paddingBottom = PAD_Y;
            cell.primaryAxisAlignItems = "MIN";
            cell.fills = isHeader ? [{ type: "SOLID", color: HEADER_FILL }] : [];
            cell.strokes = [{ type: "SOLID", color: BORDER }];
            cell.strokeAlign = "INSIDE";
            cell.strokeTopWeight = 0;
            cell.strokeLeftWeight = 0;
            cell.strokeRightWeight = 1;
            cell.strokeBottomWeight = 1;
            const t = figma.createText();
            t.fontName = isHeader ? fonts.bold : fonts.regular;
            t.fontSize = fontSize;
            t.fills = [{ type: "SOLID", color: isHeader ? BLUE : TEXT }];
            t.characters = rows[r][c2];
            cell.appendChild(t);
            t.textAutoResize = "HEIGHT";
            t.layoutSizingHorizontal = "FILL";
            table.appendChild(cell);
            cell.layoutSizingHorizontal = "FILL";
            cell.layoutSizingVertical = "FILL";
            done++;
          }
          if (r % 20 === 19) {
            figma.ui.postMessage({ type: "progress", done, total });
            await tick();
          }
        }
        for (let r = 0; r < table.gridRowCount; r++) table.gridRowSizes[r].type = "HUG";
        table.layoutSizingHorizontal = "HUG";
        table.layoutSizingVertical = "HUG";
        const c = figma.viewport.center;
        table.x = Math.round(c.x - table.width / 2);
        table.y = Math.round(c.y - table.height / 2);
        figma.currentPage.appendChild(table);
        try {
          table.setRelaunchData({ merge: "\u7528\u9019\u500B\u8868\u683C\u7684\u8CC7\u6599\u505A\u8A2D\u8A08\u5EF6\u4F38" });
        } catch (e) {
          figma.notify("\u53F3\u5074\u9762\u677F\u6309\u9215\u8A2D\u5B9A\u5931\u6557\uFF1A" + (e && e.message ? e.message : e));
        }
        figma.currentPage.selection = [table];
        figma.viewport.scrollAndZoomIntoView([table]);
      }
      figma.showUI(__html__, { width: 340, height: 720, themeColors: true });
      (async () => {
        const saved = await figma.clientStorage.getAsync("settings");
        let settings = saved || { fontSize: 14, maxWidth: 480 };
        if (figma.command === "merge") settings = Object.assign({}, settings, { app: "merge", tab: "canvas" });
        figma.ui.postMessage({ type: "settings", settings });
        if (figma.command === "merge") {
          try {
            figma.ui.postMessage({ type: "merge-table", data: readTableFromSelection() });
          } catch (e) {
          }
        }
      })();
      figma.ui.onmessage = async (msg) => {
        if (msg.type === "resize") {
          figma.ui.resize(340, msg.height);
          return;
        }
        if (msg.type === "save-settings") {
          await figma.clientStorage.setAsync("settings", msg.settings);
        } else if (msg.type === "fetch") {
          try {
            const res = await fetch(msg.url);
            if (!res.ok) throw new Error("HTTP " + res.status);
            const buf = await res.arrayBuffer();
            figma.ui.postMessage({ type: "fetched", reqId: msg.reqId, data: new Uint8Array(buf) });
          } catch (e) {
            figma.ui.postMessage({ type: "fetched", reqId: msg.reqId, error: String(e && e.message || e) });
          }
        } else if (msg.type === "merge-data") {
          mergeData = msg.data || null;
          sendSelection();
        } else if (msg.type === "read-table") {
          try {
            figma.ui.postMessage({ type: "merge-table", data: readTableFromSelection() });
          } catch (e) {
            figma.ui.postMessage({ type: "error", message: String(e && e.message || e) });
          }
        } else if (msg.type === "merge-run") {
          if (!mergeData) return;
          try {
            const progress = (d, t) => figma.ui.postMessage({ type: "progress", done: d, total: t });
            const res = msg.mode === "extend" ? await extend(mergeData, progress, { gapX: msg.gapX, gapY: msg.gapY, perLine: msg.perLine }) : await replace(mergeData, progress);
            figma.ui.postMessage({ type: "merge-done", mode: msg.mode, res });
          } catch (e) {
            figma.ui.postMessage({ type: "error", message: String(e && e.message || e) });
          }
        } else if (msg.type === "insert") {
          try {
            await insertTable(msg);
            figma.ui.postMessage({ type: "done" });
            figma.notify("Table inserted");
          } catch (e) {
            figma.ui.postMessage({ type: "error", message: String(e && e.message || e) });
          }
        }
      };
      var mergeData = null;
      function sendSelection() {
        const sel = figma.currentPage.selection;
        const info = { count: sel.length, name: sel.length === 1 ? sel[0].name : "", hasKids: sel.length === 1 && "children" in sel[0] };
        if (mergeData) {
          info.fields = sel.length === 1 ? matchedFields(sel[0], mergeData.headers) : [];
          info.targets = replaceTargets(mergeData.headers).length;
        }
        figma.ui.postMessage({ type: "selection", info });
      }
      figma.on("selectionchange", sendSelection);
      sendSelection();
    }
  });
  require_code();
})();
