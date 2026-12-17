// 裝置尺寸產生器 — 主程式（在 Figma 沙盒中執行）
// 選取一個或多個 Frame，依勾選的裝置產生對應尺寸的畫面，可選擇是否加上裝置外框。
// 做法：複製原 Frame 並改成裝置尺寸，依 constraints／Auto Layout 重新排版。

// ---------- 裝置資料 ----------
// w × h 為直向邏輯尺寸（iOS 為 pt、Android 為 dp、電腦為「看起來像」的解析度）
// kind 決定外框樣式；sr 為螢幕圓角
const GROUPS = [
  { id: 'iphone', name: 'iPhone' },
  { id: 'android', name: 'Android' },
  { id: 'tablet', name: '平板' },
  { id: 'laptop', name: '筆電' },
  { id: 'monitor', name: '桌機螢幕' },
  { id: 'custom', name: '自訂' },
];

const DEVICES = [
  { id: 'iphone-18pro', group: 'iphone', name: 'iPhone 18 Pro / 17 Pro', w: 402, h: 874, kind: 'island', sr: 55 },
  { id: 'iphone-18promax', group: 'iphone', name: 'iPhone 18 Pro Max / 17 Pro Max', w: 440, h: 956, kind: 'island', sr: 55 },
  { id: 'iphone-17', group: 'iphone', name: 'iPhone 17', w: 402, h: 874, kind: 'island', sr: 55 },
  { id: 'iphone-air', group: 'iphone', name: 'iPhone Air', w: 420, h: 912, kind: 'island', sr: 55 },
  { id: 'iphone-se', group: 'iphone', name: 'iPhone SE（小螢幕基準）', w: 375, h: 667, kind: 'home', sr: 0 },

  { id: 'galaxy-s26', group: 'android', name: 'Galaxy S26', w: 360, h: 780, kind: 'punch', sr: 34 },
  { id: 'galaxy-s26u', group: 'android', name: 'Galaxy S26 Ultra', w: 412, h: 891, kind: 'punch', sr: 16 },
  { id: 'galaxy-a', group: 'android', name: 'Galaxy A 系列', w: 384, h: 832, kind: 'punch', sr: 30 },
  { id: 'pixel-10', group: 'android', name: 'Pixel 10', w: 412, h: 923, kind: 'punch', sr: 40 },
  { id: 'pixel-10pro', group: 'android', name: 'Pixel 10 Pro', w: 410, h: 914, kind: 'punch', sr: 40 },

  { id: 'ipad-mini', group: 'tablet', name: 'iPad mini', w: 744, h: 1133, kind: 'tablet', sr: 18 },
  { id: 'ipad-air-11', group: 'tablet', name: 'iPad Air 11"', w: 820, h: 1180, kind: 'tablet', sr: 18 },
  { id: 'ipad-air-13', group: 'tablet', name: 'iPad Air 13"', w: 1024, h: 1366, kind: 'tablet', sr: 18 },
  { id: 'ipad-pro-11', group: 'tablet', name: 'iPad Pro 11"', w: 834, h: 1210, kind: 'tablet', sr: 18 },
  { id: 'ipad-pro-13', group: 'tablet', name: 'iPad Pro 13"', w: 1032, h: 1376, kind: 'tablet', sr: 18 },

  { id: 'mba-13', group: 'laptop', name: 'MacBook Air 13"', w: 1470, h: 956, kind: 'laptop', notch: true },
  { id: 'mba-15', group: 'laptop', name: 'MacBook Air 15"', w: 1710, h: 1107, kind: 'laptop', notch: true },
  { id: 'mbp-14', group: 'laptop', name: 'MacBook Pro 14"', w: 1512, h: 982, kind: 'laptop', notch: true },
  { id: 'mbp-16', group: 'laptop', name: 'MacBook Pro 16"', w: 1728, h: 1117, kind: 'laptop', notch: true },
  { id: 'win-1536', group: 'laptop', name: 'Windows 筆電（125% 縮放）', w: 1536, h: 864, kind: 'laptop' },
  { id: 'win-1366', group: 'laptop', name: 'Windows 筆電（入門款）', w: 1366, h: 768, kind: 'laptop' },

  { id: 'mon-1280', group: 'monitor', name: '螢幕 HD', w: 1280, h: 720, kind: 'monitor' },
  { id: 'mon-1440', group: 'monitor', name: '螢幕 1440', w: 1440, h: 900, kind: 'monitor' },
  { id: 'mon-1920', group: 'monitor', name: '螢幕 Full HD', w: 1920, h: 1080, kind: 'monitor' },
  { id: 'mon-2560', group: 'monitor', name: '螢幕 QHD', w: 2560, h: 1440, kind: 'monitor' },
];

const CUSTOM_KINDS = {
  phone: { kind: 'punch', sr: 36 },
  tablet: { kind: 'tablet', sr: 18 },
  laptop: { kind: 'laptop' },
  monitor: { kind: 'monitor' },
  none: { kind: 'none' },
};

const ROTATABLE = { island: true, punch: true, home: true, tablet: true };

const DEFAULT_SETTINGS = {
  bezel: true,
  color: 'dark',
  landscape: false,
  label: true,
  selected: ['iphone-17', 'iphone-18promax', 'galaxy-s26', 'pixel-10', 'ipad-air-11', 'mba-13', 'mon-1920'],
};

// 預設的兩組常用組合（第一次開啟時放進去，之後可以自己刪除，刪掉不會再出現）
const DEFAULT_PRESETS = [
  { name: '常用全裝置', ids: ['iphone-17', 'galaxy-s26', 'ipad-air-11', 'win-1536', 'mon-1920'] },
  { name: 'Apple 常用', ids: ['iphone-17', 'ipad-air-11', 'mba-13'] },
];

const PALETTE = {
  dark: { frame: '#2C2C2E', base: '#3A3A3C', accent: '#1C1C1E', board: '#F2F3F5' },
  light: { frame: '#D7D9DE', base: '#C9CCD2', accent: '#A9ACB3', board: '#F2F3F5' },
};
const BLACK = '#0B0B0C';
const DATA_KEY = 'dfg';

// ---------- 小工具 ----------
function solid(hex) {
  const n = parseInt(hex.slice(1), 16);
  return { type: 'SOLID', color: { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 } };
}

function applyRadius(node, r) {
  if (r == null) return;
  if (Array.isArray(r)) {
    node.topLeftRadius = r[0];
    node.topRightRadius = r[1];
    node.bottomRightRadius = r[2];
    node.bottomLeftRadius = r[3];
  } else {
    node.cornerRadius = r;
  }
}

function makePart(p) {
  const n = p.t === 'ellipse' ? figma.createEllipse() : figma.createRectangle();
  n.name = p.name || (p.t === 'ellipse' ? 'Dot' : 'Shape');
  n.x = p.x;
  n.y = p.y;
  n.resize(Math.max(p.w, 0.01), Math.max(p.h, 0.01));
  n.fills = [solid(p.fill)];
  if (p.t !== 'ellipse') applyRadius(n, p.r);
  if (p.stroke) {
    n.strokes = [solid(p.stroke)];
    n.strokeWeight = p.strokeWeight || 2;
  }
  return n;
}

// ---------- 外框幾何（以直向座標描述，橫向時再旋轉） ----------
function bezelSpec(dev, pw, ph, pal) {
  const back = [];
  const front = [];
  let screen;

  if (dev.kind === 'island' || dev.kind === 'punch') {
    const B = 14, band = 4, sr = dev.sr;
    const OW = pw + B * 2, OH = ph + B * 2;
    if (dev.kind === 'island') {
      back.push({ name: 'Action Button', x: -3, y: B + ph * 0.17, w: 4, h: 28, fill: pal.frame, r: 2 });
      back.push({ name: 'Volume Up', x: -3, y: B + ph * 0.25, w: 4, h: 56, fill: pal.frame, r: 2 });
      back.push({ name: 'Volume Down', x: -3, y: B + ph * 0.33, w: 4, h: 56, fill: pal.frame, r: 2 });
      back.push({ name: 'Side Button', x: OW - 1, y: B + ph * 0.27, w: 4, h: 90, fill: pal.frame, r: 2 });
    } else {
      back.push({ name: 'Volume', x: OW - 1, y: B + ph * 0.2, w: 4, h: 110, fill: pal.frame, r: 2 });
      back.push({ name: 'Power', x: OW - 1, y: B + ph * 0.38, w: 4, h: 60, fill: pal.frame, r: 2 });
    }
    back.push({ name: 'Body', x: 0, y: 0, w: OW, h: OH, fill: pal.frame, r: sr + B });
    back.push({ name: 'Bezel', x: band, y: band, w: OW - band * 2, h: OH - band * 2, fill: BLACK, r: sr + B - band });
    screen = { x: B, y: B, w: pw, h: ph, r: sr };
    if (dev.kind === 'island') {
      front.push({ name: 'Dynamic Island', x: OW / 2 - 62, y: B + 11, w: 124, h: 36, fill: BLACK, r: 18 });
    } else {
      front.push({ t: 'ellipse', name: 'Camera', x: OW / 2 - 6, y: B + 14, w: 12, h: 12, fill: BLACK });
    }
    return { back, front, screen, ow: OW };
  }

  if (dev.kind === 'home') {
    const S = 18, T = 92, band = 4;
    const OW = pw + S * 2, OH = ph + T * 2;
    back.push({ name: 'Volume Up', x: -3, y: OH * 0.22, w: 4, h: 50, fill: pal.frame, r: 2 });
    back.push({ name: 'Volume Down', x: -3, y: OH * 0.3, w: 4, h: 50, fill: pal.frame, r: 2 });
    back.push({ name: 'Side Button', x: OW - 1, y: OH * 0.22, w: 4, h: 70, fill: pal.frame, r: 2 });
    back.push({ name: 'Body', x: 0, y: 0, w: OW, h: OH, fill: pal.frame, r: 58 });
    back.push({ name: 'Bezel', x: band, y: band, w: OW - band * 2, h: OH - band * 2, fill: BLACK, r: 54 });
    screen = { x: S, y: T, w: pw, h: ph, r: 0 };
    front.push({ name: 'Speaker', x: OW / 2 - 28, y: T / 2 - 3, w: 56, h: 6, fill: '#2A2A2C', r: 3 });
    front.push({ t: 'ellipse', name: 'Camera', x: OW / 2 - 52, y: T / 2 - 5, w: 10, h: 10, fill: '#1E1E20' });
    front.push({ t: 'ellipse', name: 'Home Button', x: OW / 2 - 29, y: T + ph + (T - 58) / 2, w: 58, h: 58, fill: BLACK, stroke: pal.frame, strokeWeight: 2 });
    return { back, front, screen, ow: OW };
  }

  if (dev.kind === 'tablet') {
    const B = 22, band = 3, sr = dev.sr;
    const OW = pw + B * 2, OH = ph + B * 2;
    back.push({ name: 'Top Button', x: OW - 90, y: -3, w: 50, h: 4, fill: pal.frame, r: 2 });
    back.push({ name: 'Volume Up', x: OW - 1, y: 70, w: 4, h: 50, fill: pal.frame, r: 2 });
    back.push({ name: 'Volume Down', x: OW - 1, y: 130, w: 4, h: 50, fill: pal.frame, r: 2 });
    back.push({ name: 'Body', x: 0, y: 0, w: OW, h: OH, fill: pal.frame, r: sr + B });
    back.push({ name: 'Bezel', x: band, y: band, w: OW - band * 2, h: OH - band * 2, fill: BLACK, r: sr + B - band });
    screen = { x: B, y: B, w: pw, h: ph, r: sr };
    front.push({ t: 'ellipse', name: 'Camera', x: OW / 2 - 4, y: B / 2 - 4, w: 8, h: 8, fill: '#1E1E20' });
    return { back, front, screen, ow: OW };
  }

  if (dev.kind === 'laptop') {
    const S = 18, T = 18, BOT = 34, band = 3;
    const LW = pw + S * 2, LH = ph + T + BOT;
    back.push({ name: 'Lid', x: 0, y: 0, w: LW, h: LH, fill: pal.frame, r: [22, 22, 8, 8] });
    back.push({ name: 'Bezel', x: band, y: band, w: LW - band * 2, h: LH - band * 2, fill: BLACK, r: [19, 19, 5, 5] });
    screen = { x: S, y: T, w: pw, h: ph, r: [10, 10, 0, 0] };
    if (dev.notch) {
      front.push({ name: 'Notch', x: LW / 2 - 100, y: T, w: 200, h: 32, fill: BLACK, r: [0, 0, 10, 10] });
    } else {
      front.push({ t: 'ellipse', name: 'Camera', x: LW / 2 - 3, y: T / 2 - 3, w: 6, h: 6, fill: '#1E1E20' });
    }
    const BW = LW * 1.14;
    front.push({ name: 'Base', x: (LW - BW) / 2, y: LH, w: BW, h: 22, fill: pal.base, r: [2, 2, 16, 16] });
    front.push({ name: 'Thumb Notch', x: LW / 2 - LW * 0.09, y: LH, w: LW * 0.18, h: 8, fill: pal.accent, r: [0, 0, 8, 8] });
    return { back, front, screen, ow: LW };
  }

  if (dev.kind === 'monitor') {
    const B = 14, CHIN = 44;
    const OW = pw + B * 2, PH = ph + B * 2;
    const nw = Math.max(140, pw * 0.1), nh = Math.max(120, ph * 0.11);
    const fw = Math.max(360, pw * 0.28);
    back.push({ name: 'Stand Neck', x: OW / 2 - nw / 2, y: PH + CHIN - 4, w: nw, h: nh + 4, fill: pal.base });
    back.push({ name: 'Stand Foot', x: OW / 2 - fw / 2, y: PH + CHIN + nh, w: fw, h: 18, fill: pal.frame, r: 9 });
    back.push({ name: 'Panel', x: 0, y: 0, w: OW, h: PH, fill: BLACK, r: [14, 14, 0, 0] });
    back.push({ name: 'Chin', x: 0, y: PH, w: OW, h: CHIN, fill: pal.frame, r: [0, 0, 14, 14] });
    screen = { x: B, y: B, w: pw, h: ph, r: 0 };
    return { back, front, screen, ow: OW };
  }

  return null;
}

// 逆時針轉 90°：直向的「上方」變成橫向的「左方」
function rotateSpec(spec) {
  const OW = spec.ow;
  const rot = (p) => {
    const q = Object.assign({}, p, { x: p.y, y: OW - p.x - p.w, w: p.h, h: p.w });
    if (Array.isArray(p.r)) q.r = [p.r[1], p.r[2], p.r[3], p.r[0]];
    return q;
  };
  spec.back = spec.back.map(rot);
  spec.front = spec.front.map(rot);
  spec.screen = rot(spec.screen);
}

// 讓所有座標從 (0,0) 開始，並算出整體大小
function normalizeSpec(spec) {
  const all = spec.back.concat(spec.front, [spec.screen]);
  const minX = Math.min.apply(null, all.map((p) => p.x));
  const minY = Math.min.apply(null, all.map((p) => p.y));
  const maxX = Math.max.apply(null, all.map((p) => p.x + p.w));
  const maxY = Math.max.apply(null, all.map((p) => p.y + p.h));
  // 取整數，避免圖層落在小數座標
  for (const p of all) {
    p.x = Math.round(p.x - minX);
    p.y = Math.round(p.y - minY);
    p.w = Math.round(p.w);
    p.h = Math.round(p.h);
  }
  spec.w = Math.ceil(maxX - minX);
  spec.h = Math.ceil(maxY - minY);
}

// ---------- 內容產生 ----------
function cloneOf(source) {
  return source.type === 'COMPONENT' ? source.createInstance() : source.clone();
}

async function loadFontsIn(node) {
  const texts = node.type === 'TEXT' ? [node] : ('findAllWithCriteria' in node ? node.findAllWithCriteria({ types: ['TEXT'] }) : []);
  const fonts = new Map();
  let missing = 0;
  for (const t of texts) {
    if (t.hasMissingFont) { missing++; continue; }
    const list = t.fontName === figma.mixed ? t.getRangeAllFontNames(0, t.characters.length) : [t.fontName];
    for (const f of list) fonts.set(f.family + '|' + f.style, f);
  }
  await Promise.all(Array.from(fonts.values()).map((f) => figma.loadFontAsync(f).catch(() => { missing++; })));
  return missing;
}

function makeScreen(source, W, H) {
  const c = cloneOf(source);
  if ('layoutMode' in c && c.layoutMode !== 'NONE') {
    c.primaryAxisSizingMode = 'FIXED';
    c.counterAxisSizingMode = 'FIXED';
  }
  c.resize(W, H);
  return c;
}

function makeText(chars, size, style, hex) {
  const t = figma.createText();
  t.fontName = { family: 'Inter', style: style };
  t.fontSize = size;
  t.characters = chars;
  t.fills = [solid(hex)];
  return t;
}

function buildOne(source, dev, s) {
  const land = s.landscape && ROTATABLE[dev.kind];
  const W = land ? dev.h : dev.w;
  const H = land ? dev.w : dev.h;
  const sizeText = W + ' × ' + H;
  const pal = PALETTE[s.color] || PALETTE.dark;

  const screen = makeScreen(source, W, H);
  screen.name = source.name + ' — ' + dev.name;

  let deviceNode = screen;
  const spec = s.bezel ? bezelSpec(dev, dev.w, dev.h, pal) : null;
  if (spec) {
    if (land) rotateSpec(spec);
    normalizeSpec(spec);
    const wrap = figma.createFrame();
    wrap.name = dev.name;
    wrap.fills = [];
    wrap.clipsContent = false;
    wrap.resize(spec.w, spec.h);
    for (const p of spec.back) wrap.appendChild(makePart(p));
    const slot = figma.createFrame();
    slot.name = 'Screen';
    slot.resize(W, H);
    slot.fills = [];
    slot.clipsContent = true;
    applyRadius(slot, spec.screen.r);
    wrap.appendChild(slot);
    slot.x = spec.screen.x;
    slot.y = spec.screen.y;
    slot.appendChild(screen);
    screen.x = 0;
    screen.y = 0;
    for (const p of spec.front) wrap.appendChild(makePart(p));
    deviceNode = wrap;
  }

  if (!s.label) return deviceNode;

  const col = figma.createFrame();
  col.name = dev.name + ' · ' + sizeText;
  col.layoutMode = 'VERTICAL';
  col.primaryAxisSizingMode = 'AUTO';
  col.counterAxisSizingMode = 'AUTO';
  col.itemSpacing = 6;
  col.fills = [];
  col.clipsContent = false;
  col.appendChild(makeText(dev.name, 24, 'Semi Bold', '#1C1C1E'));
  const sub = makeText(sizeText + (land ? '（橫向）' : ''), 18, 'Regular', '#8A8A8E');
  col.appendChild(sub);
  const gap = figma.createFrame();
  gap.name = 'gap';
  gap.resize(1, 18);
  gap.fills = [];
  col.appendChild(gap);
  col.appendChild(deviceNode);
  return col;
}

async function buildBoard(source, devices, s, onProgress) {
  await figma.loadFontAsync({ family: 'Inter', style: 'Semi Bold' });
  await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
  const missing = await loadFontsIn(source);

  const board = figma.createFrame();
  board.name = '裝置預覽 — ' + source.name;
  board.layoutMode = 'VERTICAL';
  board.primaryAxisSizingMode = 'AUTO';
  board.counterAxisSizingMode = 'AUTO';
  board.itemSpacing = 160;
  board.paddingTop = board.paddingBottom = board.paddingLeft = board.paddingRight = 120;
  board.fills = [solid(PALETTE.dark.board)];
  board.cornerRadius = 40;
  board.clipsContent = false;

  const errors = [];
  let done = 0;
  for (const g of GROUPS) {
    const list = devices.filter((d) => d.group === g.id);
    if (!list.length) continue;
    const row = figma.createFrame();
    row.name = g.name;
    row.layoutMode = 'HORIZONTAL';
    row.primaryAxisSizingMode = 'AUTO';
    row.counterAxisSizingMode = 'AUTO';
    row.counterAxisAlignItems = 'MAX';
    row.itemSpacing = 120;
    row.fills = [];
    row.clipsContent = false;
    board.appendChild(row);
    for (const dev of list) {
      onProgress('產生中：' + dev.name + '（' + (++done) + '/' + devices.length + '）');
      try {
        row.appendChild(buildOne(source, dev, s));
      } catch (e) {
        errors.push(dev.name + '：' + (e && e.message ? e.message : e));
      }
    }
    if (!row.children.length) row.remove();
  }

  board.setPluginData(DATA_KEY, JSON.stringify({ sourceId: source.id, devices: devices, settings: s }));
  // 選到這組預覽時，右側面板會出現「重新同步預覽」按鈕，不用開外掛
  board.setRelaunchData({ sync: '依原始 Frame 重新產生這組預覽' });
  return { board, errors, missing };
}

// ---------- 選取狀態 ----------
function findBoard(node) {
  let n = node;
  while (n && n.type !== 'PAGE' && n.type !== 'DOCUMENT') {
    if (n.getPluginData && n.getPluginData(DATA_KEY)) return n;
    n = n.parent;
  }
  return null;
}

function validSources() {
  return figma.currentPage.selection.filter(
    (n) => (n.type === 'FRAME' || n.type === 'COMPONENT' || n.type === 'INSTANCE') && !findBoard(n)
  );
}

function postSelection() {
  const sel = figma.currentPage.selection;
  const board = sel.length === 1 ? findBoard(sel[0]) : null;
  figma.ui.postMessage({
    type: 'selection',
    sources: validSources().map((n) => n.name + '（' + Math.round(n.width) + '×' + Math.round(n.height) + '）'),
    board: board ? board.name : null,
  });
}

// ---------- 訊息 ----------
// 有開面板就送到面板；從快速動作或右側面板按鈕執行時沒有面板，改用 Figma 通知
let uiOpen = false;
let lastNote = '';   // 沒開面板時，結束時用 closePlugin 顯示這句
function tell(type, text) {
  if (uiOpen) figma.ui.postMessage({ type: type, text: text });
  else if (type !== 'progress') lastNote = text;
}

// ---------- 動作 ----------
function placeBoard(board, source) {
  const bb = source.absoluteBoundingBox || { x: source.x, y: source.y, width: source.width };
  figma.currentPage.appendChild(board);
  board.x = bb.x + bb.width + 200;
  board.y = bb.y;
}

function report(results) {
  const errs = [].concat.apply([], results.map((r) => r.errors));
  const missing = results.reduce((a, r) => a + r.missing, 0);
  let text = '完成，產生 ' + results.length + ' 組裝置預覽。';
  if (missing) text += ' 有 ' + missing + ' 個文字圖層缺字型，可能無法正確縮放。';
  if (errs.length) {
    tell('error', text + ' 失敗：' + errs.join('；'));
  } else {
    tell('done', text);
    if (uiOpen) figma.notify(text);
  }
}

async function generate(msg) {
  const sources = validSources();
  if (!sources.length) {
    tell('error', '請先選取一個 Frame、Component 或 Instance。');
    return;
  }
  const devices = msg.devices;
  if (!devices.length) {
    tell('error', '請至少勾選一台裝置。');
    return;
  }
  const progress = (text) => tell('progress', text);
  const results = [];
  const boards = [];
  for (const src of sources) {
    const r = await buildBoard(src, devices, msg.settings, progress);
    placeBoard(r.board, src);
    boards.push(r.board);
    results.push(r);
  }
  figma.currentPage.selection = boards;
  figma.viewport.scrollAndZoomIntoView(boards);
  report(results);
}

async function sync() {
  const sel = figma.currentPage.selection;
  const old = sel.length === 1 ? findBoard(sel[0]) : null;
  if (!old) {
    tell('error', '請選取一組已產生的裝置預覽。');
    return;
  }
  const data = JSON.parse(old.getPluginData(DATA_KEY));
  const source = await figma.getNodeByIdAsync(data.sourceId);
  if (!source || source.removed) {
    tell('error', '找不到原始 Frame，可能已被刪除。');
    return;
  }
  const progress = (text) => tell('progress', text);
  const r = await buildBoard(source, data.devices, data.settings, progress);
  const parent = old.parent;
  const idx = parent.children.indexOf(old);
  parent.insertChild(idx, r.board);
  r.board.x = old.x;
  r.board.y = old.y;
  old.remove();
  figma.currentPage.selection = [r.board];
  report([r]);
}

// ---------- 啟動 ----------
async function loadSaved() {
  const settings = Object.assign({}, DEFAULT_SETTINGS, (await figma.clientStorage.getAsync('settings')) || {});
  if (!settings.presetsSeeded) {
    const mine = settings.presets || [];
    const have = mine.map((p) => p.name);
    settings.presets = DEFAULT_PRESETS.filter((p) => have.indexOf(p.name) < 0)
      .map((p) => ({ name: p.name, ids: p.ids.slice() })).concat(mine);
    settings.presetsSeeded = true;
    await figma.clientStorage.setAsync('settings', settings);
  }
  const customDevices = (await figma.clientStorage.getAsync('customDevices')) || [];
  return { settings, customDevices };
}

// 不開面板直接執行：選到裝置預覽時，右側面板的「重新同步預覽」按鈕
async function runHeadless() {
  const busy = figma.notify('重新同步中…', { timeout: Infinity });
  try {
    await sync();
  } catch (e) {
    lastNote = '發生錯誤：' + (e && e.message ? e.message : e);
  }
  busy.cancel();
  figma.closePlugin(lastNote || undefined);
}

if (figma.command === 'sync') {
  runHeadless();
} else {
  uiOpen = true;
  figma.showUI(__html__, { width: 360, height: 640, themeColors: true });
  figma.on('selectionchange', postSelection);
}

figma.ui.onmessage = async (msg) => {
  try {
    if (msg.type === 'ready') {
      const { settings, customDevices } = await loadSaved();
      figma.ui.postMessage({ type: 'init', groups: GROUPS, devices: DEVICES, customKinds: CUSTOM_KINDS, settings, customDevices });
      postSelection();
    } else if (msg.type === 'save') {
      await figma.clientStorage.setAsync('settings', msg.settings);
      await figma.clientStorage.setAsync('customDevices', msg.customDevices);
    } else if (msg.type === 'generate') {
      await generate(msg);
    } else if (msg.type === 'sync') {
      await sync();
    }
  } catch (e) {
    tell('error', '發生錯誤：' + (e && e.message ? e.message : e));
  }
};
