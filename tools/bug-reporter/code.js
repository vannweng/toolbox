// Bug 回報小工具：Figma 端
// - 建立 Bug Frame：把框選的物件（圖片、文字、畫面、箭頭…）保持原位置包進灰底 Frame，
//   Bug 卡放在最上方；選到畫面裡的元件時，會以整個畫面為單位
// - 匯出：讀取 Bug 卡上的文字（以畫布為準），連結指向 Bug Frame

// 提報分頁用窄面板，少擋畫布；切到表格同步時由面板通知加寬
var UI_SIZE = { report: [420, 780], sync: [600, 780] };
figma.showUI(__html__, { width: UI_SIZE.report[0], height: UI_SIZE.report[1], themeColors: true });

var CARD_W = 1600;  // Bug 卡寬度（最小字級 30px）
var PAD = 80;       // Bug Frame 內距
var GAP = 64;       // Bug 卡與畫面的距離
var ITEM_GAP = 24;  // 畫面之間的距離
var LABEL_W = 230;  // 欄位標籤寬度

// ---------- 工具 ----------

function hex(h) {
  var n = parseInt(h.replace('#', ''), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}
function solid(h) {
  return [{ type: 'SOLID', color: hex(h) }];
}
// 解決狀態（與團隊表格的下拉選單相同），第一個為預設值
var STATUSES = [
  ['新成立', '#B15CF5'],
  ['修復中', '#F59E0B'],
  ['待測試', '#3B82F6'],
  ['複測未過', '#EF4444'],
  ['評估中', '#06B6D4'],
  ['待南山確認', '#EC4899'],
  ['新需求', '#6366F1'],
  ['優化', '#14B8A6'],
  ['無需調整', '#8E8E8E'],
  ['持續觀察', '#A16207'],
  ['已完成', '#22C55E'],
];

function statusColor(s) {
  for (var i = 0; i < STATUSES.length; i++) if (STATUSES[i][0] === s) return STATUSES[i][1];
  return STATUSES[0][1];
}
function severityColor(s) {
  s = String(s || '');
  if (s.indexOf('高') >= 0) return '#EF4444';
  if (s.indexOf('中') >= 0) return '#F59E0B';
  return '#8E8E8E';
}

function isTopLevel(node) {
  return node.parent && (node.parent.type === 'PAGE' || node.parent.type === 'SECTION');
}
// 往上找到「畫面」：直接放在頁面或 Section 底下的那一層
function getScreen(node) {
  var n = node;
  while (n.parent && !isTopLevel(n)) n = n.parent;
  return n;
}
// 往上找到所屬的 Bug Frame
function getBugFrame(node) {
  var n = node;
  while (n && n.type !== 'PAGE') {
    if (n.getPluginData && n.getPluginData('bugFrame')) return n;
    n = n.parent;
  }
  return null;
}
function usableSelection() {
  return figma.currentPage.selection.filter(function (n) { return !getBugFrame(n); });
}

function fileKeyFromUrl(url) {
  var m = String(url || '').match(/figma\.com\/(?:file|design|proto)\/([A-Za-z0-9]+)/);
  return m ? m[1] : '';
}
function getFileKey() {
  return figma.fileKey || fileKeyFromUrl(figma.root.getPluginData('fileUrl'));
}
function makeLink(nodeId) {
  var key = getFileKey();
  if (!key) return '';
  var slug = encodeURIComponent(figma.root.name.replace(/\s+/g, '-'));
  return 'https://www.figma.com/design/' + key + '/' + slug + '?node-id=' + nodeId.replace(/:/g, '-');
}

// ---------- 字型 ----------

var fontsCache = null;
async function loadFonts() {
  if (fontsCache) return fontsCache;
  var candidates = [
    [{ family: 'Noto Sans TC', style: 'Regular' }, { family: 'Noto Sans TC', style: 'Bold' }],
    [{ family: 'PingFang TC', style: 'Regular' }, { family: 'PingFang TC', style: 'Semibold' }],
    [{ family: 'Inter', style: 'Regular' }, { family: 'Inter', style: 'Bold' }],
  ];
  for (var i = 0; i < candidates.length; i++) {
    try {
      await figma.loadFontAsync(candidates[i][0]);
      await figma.loadFontAsync(candidates[i][1]);
      fontsCache = { regular: candidates[i][0], bold: candidates[i][1] };
      return fontsCache;
    } catch (e) {
      // 換下一組
    }
  }
  throw new Error('載入字型失敗');
}

function text(chars, font, size, color, name) {
  var t = figma.createText();
  t.fontName = font;
  t.fontSize = size;
  t.characters = chars;
  t.fills = solid(color);
  if (name) t.name = name;
  return t;
}
function autoFrame(name, dir) {
  var f = figma.createFrame();
  f.name = name;
  f.layoutMode = dir;
  f.primaryAxisSizingMode = 'AUTO';
  f.counterAxisSizingMode = 'AUTO';
  f.fills = [];
  return f;
}
// 膠囊標籤：filled = 實心底色白字；否則為黑框白底
function pill(label, textName, fonts, filledColor) {
  var p = autoFrame(textName + '-pill', 'HORIZONTAL');
  p.paddingLeft = p.paddingRight = 24;
  p.paddingTop = p.paddingBottom = 6;
  p.cornerRadius = 999;
  if (filledColor) {
    p.fills = solid(filledColor);
    p.appendChild(text(label, fonts.bold, 30, '#FFFFFF', textName));
  } else {
    p.fills = solid('#FFFFFF');
    p.strokes = solid('#333333');
    p.strokeWeight = 2;
    p.appendChild(text(label, fonts.regular, 30, '#333333', textName));
  }
  return p;
}
// 「標籤＋值」一組
function field(label, value, valueName, fonts, bold, valueNode) {
  var row = autoFrame('field-' + valueName, 'HORIZONTAL');
  row.itemSpacing = 0;
  var l = text(label, fonts.regular, 32, '#8A8A8A', 'label');
  row.appendChild(l);
  l.resize(LABEL_W, l.height);
  l.textAutoResize = 'HEIGHT';
  var v = valueNode || text(value || '-', bold ? fonts.bold : fonts.regular, bold ? 36 : 32, '#222222', valueName);
  row.appendChild(v);
  return { row: row, value: v };
}

// ---------- 元件：狀態、裝置、重要程度 ----------
// 每種都是一個有變體的元件，在畫布上選取標籤後，可從右側面板切換

var COMPONENTS = {
  status: {
    prop: '狀態', setName: 'Bug 狀態', dataKey: 'statusSetId', filled: true, options: STATUSES,
    desc: 'Bug 回報小工具：解決狀態。選取 Bug 卡上的狀態標籤，到右側面板切換。',
  },
  device: {
    prop: '裝置', setName: 'Bug 裝置', dataKey: 'deviceSetId', filled: false,
    options: [['WEB'], ['Android'], ['iOS'], ['iPad']],
    desc: 'Bug 回報小工具：裝置。選取 Bug 卡上的裝置標籤，到右側面板切換。',
  },
  severity: {
    prop: '重要程度', setName: 'Bug 重要程度', dataKey: 'severitySetId', filled: true,
    options: [['高', '#EF4444'], ['中', '#F59E0B'], ['低', '#8E8E8E']],
    desc: 'Bug 回報小工具：重要程度。選取 Bug 卡上的重要程度標籤，到右側面板切換。',
  },
};
var DEVICE_ALIAS = { '桌機': 'WEB', 'web': 'WEB', 'ios': 'iOS', 'ios mobile': 'iOS', 'android': 'Android', 'ipad': 'iPad' };

async function getComponentPage() {
  var page = figma.root.children.filter(function (p) { return p.name === '🐞 Bug 元件'; })[0];
  if (!page) {
    page = figma.createPage();
    page.name = '🐞 Bug 元件';
  }
  await page.loadAsync();
  return page;
}

var setCache = {};
async function getComponentSet(key, fonts) {
  var def = COMPONENTS[key];
  if (setCache[key] && !setCache[key].removed) return setCache[key];
  var id = figma.root.getPluginData(def.dataKey);
  if (id) {
    var found = await figma.getNodeByIdAsync(id);
    if (found && !found.removed && found.type === 'COMPONENT_SET') return (setCache[key] = found);
  }
  var page = await getComponentPage();
  // 放在元件頁現有內容的右側
  var right = 0;
  page.children.forEach(function (n) { right = Math.max(right, n.x + n.width + 80); });
  var comps = def.options.map(function (op) {
    var c = figma.createComponent();
    c.name = def.prop + '=' + op[0];
    c.layoutMode = 'HORIZONTAL';
    c.primaryAxisSizingMode = 'AUTO';
    c.counterAxisSizingMode = 'AUTO';
    c.paddingLeft = c.paddingRight = 24;
    c.paddingTop = c.paddingBottom = 6;
    c.cornerRadius = 999;
    if (def.filled) {
      c.fills = solid(op[1]);
      c.appendChild(text(op[0], fonts.bold, 30, '#FFFFFF', key));
    } else {
      c.fills = solid('#FFFFFF');
      c.strokes = solid('#333333');
      c.strokeWeight = 2;
      c.appendChild(text(op[0], fonts.regular, 30, '#333333', key));
    }
    page.appendChild(c);
    return c;
  });
  var set = figma.combineAsVariants(comps, page);
  set.name = def.setName;
  set.layoutMode = 'VERTICAL';
  set.primaryAxisSizingMode = 'AUTO';
  set.counterAxisSizingMode = 'AUTO';
  set.itemSpacing = 16;
  set.paddingLeft = set.paddingRight = set.paddingTop = set.paddingBottom = 32;
  set.fills = solid('#FFFFFF');
  set.description = def.desc;
  set.x = right;
  set.y = 0;
  figma.root.setPluginData(def.dataKey, set.id);
  return (setCache[key] = set);
}

// 建立標籤的實例；找不到對應的值時，strict 會回傳 null，否則用預設值
async function tagInstance(key, value, fonts, strict) {
  var def = COMPONENTS[key];
  var set = await getComponentSet(key, fonts);
  var variant = set.children.filter(function (c) {
    return c.variantProperties && c.variantProperties[def.prop] === value;
  })[0];
  if (!variant) {
    if (strict) return null;
    variant = set.defaultVariant;
  }
  var inst = variant.createInstance();
  inst.name = key + '-pill';
  return inst;
}

// 讀取標籤的值：元件讀變體，舊版標籤讀文字
function readTag(node, key) {
  if (node.type === 'INSTANCE') {
    var props = node.componentProperties || {};
    for (var k in props) {
      if (k.split('#')[0] === COMPONENTS[key].prop && props[k].type === 'VARIANT') return String(props[k].value);
    }
  }
  var t = node.type === 'TEXT' ? node : node.findOne(function (n) { return n.type === 'TEXT'; });
  return t ? t.characters.trim() : '';
}
function readTags(card, key) {
  return card.findAll(function (n) { return n.name === key + '-pill'; })
    .map(function (n) { return readTag(n, key); })
    .filter(Boolean);
}
function readStatus(card) {
  return readTags(card, 'status')[0] || '';
}

// 日期元件：用「文字屬性」，選取後在右側面板直接改日期
var DATE_PROP = '日期';

async function getDateComponent(fonts) {
  if (setCache.date && !setCache.date.removed) return setCache.date;
  var id = figma.root.getPluginData('dateCompId');
  if (id) {
    var found = await figma.getNodeByIdAsync(id);
    if (found && !found.removed && found.type === 'COMPONENT') return (setCache.date = found);
  }
  var page = await getComponentPage();
  var right = 0;
  page.children.forEach(function (n) { right = Math.max(right, n.x + n.width + 80); });
  var c = figma.createComponent();
  c.name = 'Bug 日期';
  c.layoutMode = 'HORIZONTAL';
  c.primaryAxisSizingMode = 'AUTO';
  c.counterAxisSizingMode = 'AUTO';
  c.fills = [];
  var t = text('2026/01/01', fonts.regular, 32, '#222222', 'date');
  c.appendChild(t);
  var key = c.addComponentProperty(DATE_PROP, 'TEXT', '2026/01/01');
  t.componentPropertyReferences = { characters: key };
  c.description = 'Bug 回報小工具：日期。選取 Bug 卡上的日期，到右側面板修改。';
  page.appendChild(c);
  c.x = right;
  c.y = 0;
  figma.root.setPluginData('dateCompId', c.id);
  return (setCache.date = c);
}

function propKey(inst, name) {
  return Object.keys(inst.componentProperties || {}).filter(function (k) { return k.split('#')[0] === name; })[0];
}

async function dateInstance(value, fonts) {
  var comp = await getDateComponent(fonts);
  var inst = comp.createInstance();
  inst.name = 'date-value';
  var key = propKey(inst, DATE_PROP);
  if (key) {
    var p = {};
    p[key] = value || '-';
    inst.setProperties(p);
  }
  return inst;
}

function readDate(card) {
  var inst = card.findOne(function (n) { return n.type === 'INSTANCE' && n.name === 'date-value'; });
  if (inst) {
    var key = propKey(inst, DATE_PROP);
    if (key) {
      var v = String(inst.componentProperties[key].value || '').trim();
      return v === '-' ? '' : v;
    }
  }
  return texts(card, 'date')[0] || '';
}

// 裝置元件：4 個裝置都在同一個元件裡，每個裝置一個開關（布林屬性），
// 選取卡片上的裝置後，在右側面板打開或關閉要顯示的裝置
var DEVICES = ['WEB', 'Android', 'iOS', 'iPad'];

async function getDevicesComponent(fonts) {
  if (setCache.devices && !setCache.devices.removed) return setCache.devices;
  var id = figma.root.getPluginData('devicesCompId');
  if (id) {
    var found = await figma.getNodeByIdAsync(id);
    if (found && !found.removed && found.type === 'COMPONENT') return (setCache.devices = found);
  }
  // 上一版的「Bug 裝置」（下拉切換）改名，避免和新元件混淆
  var oldId = figma.root.getPluginData('deviceSetId');
  if (oldId) {
    var old = await figma.getNodeByIdAsync(oldId);
    if (old && !old.removed && old.name === 'Bug 裝置') old.name = 'Bug 裝置（舊版，可刪除）';
  }
  var page = await getComponentPage();
  var right = 0;
  page.children.forEach(function (n) { right = Math.max(right, n.x + n.width + 80); });
  var c = figma.createComponent();
  c.name = 'Bug 裝置';
  c.layoutMode = 'HORIZONTAL';
  c.primaryAxisSizingMode = 'AUTO';
  c.counterAxisSizingMode = 'AUTO';
  c.counterAxisAlignItems = 'CENTER';
  c.itemSpacing = 14;
  c.fills = [];
  DEVICES.forEach(function (d) {
    var p = pill(d, 'device-label', fonts, null);
    p.name = 'device-' + d;
    c.appendChild(p);
    var key = c.addComponentProperty(d, 'BOOLEAN', true);
    p.componentPropertyReferences = { visible: key };
  });
  c.description = 'Bug 回報小工具：裝置。選取 Bug 卡上的裝置，到右側面板用開關選擇要顯示的裝置。';
  page.appendChild(c);
  c.x = right;
  c.y = 0;
  figma.root.setPluginData('devicesCompId', c.id);
  return (setCache.devices = c);
}

async function devicesInstance(selected, fonts) {
  var comp = await getDevicesComponent(fonts);
  var inst = comp.createInstance();
  inst.name = 'devices';
  var props = {};
  DEVICES.forEach(function (d) {
    var key = propKey(inst, d);
    if (key) props[key] = selected.indexOf(d) >= 0;
  });
  inst.setProperties(props);
  return inst;
}

// 讀取裝置：新元件看開關，舊版卡片讀標籤
function readDevices(card) {
  var out = [];
  card.findAll(function (n) { return n.type === 'INSTANCE' && n.name === 'devices'; }).forEach(function (inst) {
    DEVICES.forEach(function (d) {
      var key = propKey(inst, d);
      if (key && inst.componentProperties[key].value === true && out.indexOf(d) < 0) out.push(d);
    });
  });
  readTags(card, 'device').forEach(function (d) { if (out.indexOf(d) < 0) out.push(d); });
  return out;
}

// ---------- Bug 卡 ----------

// Frame 名稱：日期_回報人_描述前 10 個字…，例：20261214_翁_首頁Banner圖片上下被…
function bugTitle(date, reporter, desc) {
  var d = String(desc || '').replace(/\s+/g, '');
  if (d.length > 10) d = d.slice(0, 10) + '…';
  return [String(date || '').replace(/\D/g, ''), reporter || '', d].join('_');
}

async function buildCard(v, fonts) {
  var color = statusColor(v.status);
  var card = autoFrame('Bug 卡', 'VERTICAL');
  card.counterAxisSizingMode = 'FIXED';
  card.resize(CARD_W, 100);
  card.paddingLeft = card.paddingRight = 52;
  card.paddingTop = card.paddingBottom = 44;
  card.itemSpacing = 24;
  card.cornerRadius = 28;
  card.fills = solid('#FFFFFF');
  card.strokes = solid(color);
  card.strokeWeight = 4;

  // 第一列：狀態＋裝置（左）、重要程度（右）
  var top = autoFrame('tags', 'HORIZONTAL');
  top.primaryAxisAlignItems = 'SPACE_BETWEEN';
  top.counterAxisAlignItems = 'CENTER';
  card.appendChild(top);
  top.layoutSizingHorizontal = 'FILL';
  var left = autoFrame('status-devices', 'HORIZONTAL');
  left.itemSpacing = 14;
  left.counterAxisAlignItems = 'CENTER';
  left.appendChild(await tagInstance('status', v.status, fonts));
  var known = [], unknown = [];
  (v.devices || []).forEach(function (raw) {
    var d = DEVICE_ALIAS[String(raw).toLowerCase()] || DEVICE_ALIAS[raw] || raw;
    (DEVICES.indexOf(d) >= 0 ? known : unknown).push(d);
  });
  left.appendChild(await devicesInstance(known, fonts));
  // 不在清單裡的裝置用一般標籤照原樣顯示
  unknown.forEach(function (d) { left.appendChild(pill(d, 'device', fonts, null)); });
  top.appendChild(left);
  top.appendChild(await tagInstance('severity', v.severity, fonts));

  // 第二列：日期（左半）、回報人/分機（右半）
  var row2 = autoFrame('row-date-reporter', 'HORIZONTAL');
  card.appendChild(row2);
  row2.layoutSizingHorizontal = 'FILL';
  var who = (v.reporter || '') + (v.ext ? '/#' + v.ext : '');
  [field('日期', v.date, 'date', fonts, false, await dateInstance(v.date, fonts)), field('回報人/分機', who, 'reporter', fonts)].forEach(function (f) {
    row2.appendChild(f.row);
    f.row.layoutSizingHorizontal = 'FILL';
  });

  // 第三列：問題描述
  var f3 = field('問題描述', v.desc, 'desc', fonts, true);
  card.appendChild(f3.row);
  f3.row.layoutSizingHorizontal = 'FILL';
  f3.value.layoutSizingHorizontal = 'FILL';
  f3.value.textAutoResize = 'HEIGHT';
  return card;
}

// ---------- Bug Frame ----------

// 選到 Bug Frame 時，右側面板會出現「開啟 Bug 小工具」按鈕，一鍵開啟並看到狀態數量
function markRelaunch(bug) {
  try {
    if (bug.getRelaunchData && bug.getRelaunchData().open) return; // 已經有了
    bug.setRelaunchData({ open: '匯出 Excel、看狀態數量或同步表格' });
  } catch (e) {
    // 不影響主要功能，但只提醒一次，方便確認右側面板按鈕為什麼沒出現
    if (!markRelaunch.warned) { markRelaunch.warned = true; figma.notify('右側面板按鈕設定失敗：' + (e && e.message ? e.message : e)); }
  }
}

// 選取的東西一律換成最上層的物件（選到畫面裡的元件，就算整個畫面）
function topLevelSelection() {
  var list = [];
  usableSelection().forEach(function (n) {
    var t = getScreen(n);
    if (list.indexOf(t) < 0) list.push(t);
  });
  return list;
}

function absPos(n) {
  return { x: n.absoluteTransform[0][2], y: n.absoluteTransform[1][2] };
}

async function createBug(v) {
  var fonts = await loadFonts();
  var items = topLevelSelection();
  if (!items.length) throw new Error('請先框選有問題的範圍');

  // 選取範圍的外框（絕對座標）
  var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  items.forEach(function (n) {
    var b = n.absoluteRenderBounds || n.absoluteBoundingBox;
    if (!b) return;
    minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width); maxY = Math.max(maxY, b.y + b.height);
  });

  // 全部在同一個 Section 裡就放在那個 Section，否則放在頁面上
  var parent = items[0].parent;
  if (!items.every(function (n) { return n.parent === parent; })) parent = figma.currentPage;
  var parentAbs = parent.type === 'PAGE' ? { x: 0, y: 0 } : { x: parent.absoluteBoundingBox.x, y: parent.absoluteBoundingBox.y };

  // 流程/功能：取最左上的畫面名稱
  var frames = items.filter(function (n) { return ['FRAME', 'COMPONENT', 'INSTANCE'].indexOf(n.type) >= 0; });
  frames.sort(function (a, b) { return absPos(a).x - absPos(b).x || absPos(a).y - absPos(b).y; });
  v.flow = frames.length ? frames[0].name : '';

  var bug = figma.createFrame();
  bug.name = bugTitle(v.date, v.reporter, v.desc);
  bug.fills = solid('#D9D9D9');
  bug.clipsContent = false;
  parent.appendChild(bug);

  var card = await buildCard(v, fonts);
  bug.appendChild(card);
  card.x = PAD;
  card.y = PAD;

  // 讓選取的內容留在原位，卡片放在它上方
  var contentTop = PAD + card.height + GAP;
  var originX = minX - PAD;
  var originY = minY - contentTop;
  bug.x = originX - parentAbs.x;
  bug.y = originY - parentAbs.y;
  bug.resize(Math.max(maxX - minX + PAD * 2, CARD_W + PAD * 2), contentTop + (maxY - minY) + PAD);

  // 依原本的前後順序搬進來
  items.sort(function (a, b) { return a.parent.children.indexOf(a) - b.parent.children.indexOf(b); });
  items.forEach(function (n) {
    var p = absPos(n);
    bug.appendChild(n);
    n.x = p.x - originX;
    n.y = p.y - originY;
  });

  bug.setPluginData('bugFrame', '1');
  bug.setPluginData('bugFlow', v.flow);
  markRelaunch(bug);

  figma.currentPage.selection = [bug];
  figma.viewport.scrollAndZoomIntoView([bug]);
}

// ---------- 從表格匯入 ----------

var IMPORT_GAP = 360;  // 匯入的 Bug Frame 之間的距離
var IMPORT_PER_ROW = 5; // 每排幾個

// 舊狀態對應到目前的狀態清單
function normalizeStatus(s) {
  s = String(s || '').trim();
  if (s === '待處理' || !s) return STATUSES[0][0];
  return s;
}

// 重要程度統一成 高／中／低；裝置統一成 DEVICES 的寫法並依清單排序
function normalizeSeverity(s) {
  s = String(s || '');
  if (s.indexOf('高') >= 0) return '高';
  if (s.indexOf('中') >= 0) return '中';
  if (s.indexOf('低') >= 0) return '低';
  return s.trim();
}
function normalizeDevices(list) {
  var out = [];
  (list || []).forEach(function (raw) {
    var d = DEVICE_ALIAS[String(raw).toLowerCase()] || DEVICE_ALIAS[raw] || String(raw).trim();
    if (d && out.indexOf(d) < 0) out.push(d);
  });
  return out.sort(function (a, b) {
    var A = DEVICES.indexOf(a), B = DEVICES.indexOf(b);
    return (A < 0 ? 99 : A) - (B < 0 ? 99 : B);
  });
}

// 連結指向本檔案裡的 Bug Frame 時，回傳那個 Bug Frame
async function bugFromLink(url) {
  url = String(url || '');
  var key = getFileKey();
  var m = url.match(/node-id=(\d+)[-:](\d+)/);
  if (!m || !key || fileKeyFromUrl(url) !== key) return null;
  var n = await figma.getNodeByIdAsync(m[1] + ':' + m[2]);
  return n && !n.removed ? getBugFrame(n) : null;
}

// 表格連結若指向本檔案裡還存在的 Bug Frame，就視為已在畫布上，並讀出卡片上的值供比對
async function checkExisting(links) {
  var out = [];
  for (var i = 0; i < links.length; i++) {
    var b = await bugFromLink(links[i]);
    if (!b) { out.push({ exists: false }); continue; }
    var card = cardOf(b);
    out.push({
      exists: true,
      canvas: {
        status: normalizeStatus(readStatus(card)),
        severity: normalizeSeverity(readTags(card, 'severity')[0]),
        devices: normalizeDevices(readDevices(card)),
      },
    });
  }
  return out;
}

// 把標籤換成指定的值：元件實例直接切換變體，舊版標籤換成新的元件實例
async function setTag(card, key, value, fonts) {
  var node = card.findOne(function (n) { return n.name === key + '-pill'; });
  if (!node) return;
  if (node.type === 'INSTANCE') {
    var k = propKey(node, COMPONENTS[key].prop);
    if (k) {
      var p = {};
      p[k] = value;
      try { node.setProperties(p); return; } catch (e) { /* 沒有這個變體，改用下面的方式 */ }
    }
  }
  var inst = await tagInstance(key, value, fonts, true);
  if (!inst) return;
  var parent = node.parent;
  parent.insertChild(parent.children.indexOf(node), inst);
  node.remove();
}

async function setDevices(card, devices, fonts) {
  var known = devices.filter(function (d) { return DEVICES.indexOf(d) >= 0; });
  var unknown = devices.filter(function (d) { return DEVICES.indexOf(d) < 0; });
  var inst = card.findOne(function (n) { return n.type === 'INSTANCE' && n.name === 'devices'; });
  var olds = card.findAll(function (n) { return n.name === 'device-pill'; });
  var anchor = inst || olds[0];
  if (!anchor) return;
  var parent = anchor.parent;
  if (!inst) {
    inst = await devicesInstance(known, fonts);
    parent.insertChild(parent.children.indexOf(anchor), inst);
  } else {
    var props = {};
    DEVICES.forEach(function (d) {
      var k = propKey(inst, d);
      if (k) props[k] = known.indexOf(d) >= 0;
    });
    inst.setProperties(props);
  }
  olds.forEach(function (n) { n.remove(); });
  var at = parent.children.indexOf(inst) + 1;
  unknown.forEach(function (d, i) { parent.insertChild(at + i, pill(d, 'device', fonts, null)); });
}

// 以表格內容更新畫布上的 Bug 卡（狀態、重要程度、裝置）
async function updateRows(rows) {
  var fonts = await loadFonts();
  var done = 0, touched = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var b = await bugFromLink(r.link);
    if (!b) continue;
    var card = cardOf(b);
    var status = normalizeStatus(r.status);
    await setTag(card, 'status', status, fonts);
    if (r.severity) await setTag(card, 'severity', normalizeSeverity(r.severity), fonts);
    await setDevices(card, normalizeDevices(r.devices), fonts);
    card.strokes = solid(statusColor(status));
    markRelaunch(b);
    touched.push(b);
    done++;
  }
  if (touched.length) {
    figma.currentPage.selection = touched;
    figma.viewport.scrollAndZoomIntoView(touched);
  }
  return { updated: done };
}

async function importRows(rows) {
  var fonts = await loadFonts();
  var page = figma.currentPage;

  // 放在本頁現有內容的右側
  var startX = 0, startY = 0;
  if (page.children.length) {
    startX = -Infinity; startY = Infinity;
    page.children.forEach(function (n) {
      var b = n.absoluteBoundingBox;
      if (!b) return;
      startX = Math.max(startX, b.x + b.width);
      startY = Math.min(startY, b.y);
    });
    startX += IMPORT_GAP;
  }

  var created = [];
  var x = startX, y = startY, rowH = 0;
  for (var i = 0; i < rows.length; i++) {
    var v = rows[i];
    v.status = normalizeStatus(v.status);
    var bug = figma.createFrame();
    bug.name = bugTitle(v.date, v.reporter, v.desc);
    bug.fills = solid('#D9D9D9');
    bug.clipsContent = false;
    page.appendChild(bug);

    var card = await buildCard(v, fonts);
    bug.appendChild(card);
    card.x = PAD;
    card.y = PAD;
    var w = CARD_W + PAD * 2;
    bug.resize(w, Math.round(w * 1.1)); // 下方留白，之後放截圖

    if (i > 0 && i % IMPORT_PER_ROW === 0) {
      x = startX;
      y += rowH + IMPORT_GAP;
      rowH = 0;
    }
    bug.x = x;
    bug.y = y;
    x += bug.width + IMPORT_GAP;
    rowH = Math.max(rowH, bug.height);

    bug.setPluginData('bugFrame', '1');
    markRelaunch(bug);
    created.push(bug);
  }
  if (created.length) {
    page.selection = created;
    figma.viewport.scrollAndZoomIntoView(created);
  }
  return { links: created.map(function (b) { return makeLink(b.id); }) };
}

// ---------- 匯出 ----------

// 只計算選取範圍內的 Bug Frame；開啟外掛時不掃描整頁
function bugsInScope() {
  var picked = [];
  var add = function (b) { if (b && picked.indexOf(b) < 0) picked.push(b); };
  figma.currentPage.selection.forEach(function (n) {
    var b = getBugFrame(n);
    if (b) return add(b);
    // 選到包含 Bug Frame 的 Section／群組時，也算進去
    if ('findAllWithCriteria' in n) n.findAllWithCriteria({ pluginData: { keys: ['bugFrame'] } }).forEach(add);
  });
  return { bugs: picked, scope: picked.length ? 'selection' : 'none' };
}

function cardOf(b) {
  return b.findOne(function (n) { return n.name === 'Bug 卡'; }) || b;
}

// 依狀態清單順序統計各狀態數量，例：已完成 2、新成立 1
function statusCounts(bugs) {
  var map = {};
  bugs.forEach(function (b) {
    var s = normalizeStatus(readStatus(cardOf(b)));
    map[s] = (map[s] || 0) + 1;
  });
  var out = [];
  STATUSES.forEach(function (st) { if (map[st[0]]) { out.push([st[0], st[1], map[st[0]]]); delete map[st[0]]; } });
  Object.keys(map).forEach(function (k) { out.push([k, '#8E8E8E', map[k]]); });
  return out;
}

function texts(node, name) {
  return node.findAll(function (n) { return n.type === 'TEXT' && n.name === name; })
    .map(function (t) { return t.characters.trim(); })
    .filter(function (s) { return s && s !== '-'; });
}

function exportRows() {
  var scoped = bugsInScope().bugs;
  if (!scoped.length) throw new Error('請先選取要匯出的 Bug Frame（全選可按 ⌘A）');
  var bugs = scoped.slice().sort(function (a, b) {
    var A = a.absoluteBoundingBox, B = b.absoluteBoundingBox;
    return A.y - B.y || A.x - B.x; // 由上到下、由左到右
  });
  var rows = bugs.map(function (b) {
    var card = cardOf(b);
    var who = (texts(card, 'reporter')[0] || '').split('/');
    var r = {
      date: readDate(card),
      severity: readTags(card, 'severity')[0] || '',
      type: '',
      reporter: who[0] || '',
      ext: (who.slice(1).join('/') || '').replace(/^#/, ''),
      flow: '', // 留空，到表格再填
      desc: texts(card, 'desc')[0] || '',
      link: makeLink(b.id),
      device: readDevices(card).join('、'),
      status: readStatus(card),
    };
    // 依卡片上目前的狀態與重要程度更新顏色
    var sc = statusColor(r.status);
    card.strokes = solid(sc);
    var sp = card.findOne(function (n) { return n.name === 'status-pill'; });
    if (sp && sp.type !== 'INSTANCE') sp.fills = solid(sc); // 舊版卡片
    var vp = card.findOne(function (n) { return n.name === 'severity-pill'; });
    if (vp && vp.type !== 'INSTANCE') vp.fills = solid(severityColor(r.severity)); // 舊版卡片
    b.name = bugTitle(r.date, r.reporter, r.desc);
    markRelaunch(b); // 舊的 Bug Frame 匯出一次後也會有右側面板按鈕
    return r;
  });
  return { rows: rows, fileName: figma.root.name };
}

// ---------- 訊息 ----------

function pushState() {
  var s = bugsInScope();
  // 舊版建立的 Bug Frame：在面板開著時選到，就補上右側面板的按鈕
  s.bugs.forEach(markRelaunch);
  figma.ui.postMessage({
    type: 'state',
    selection: topLevelSelection().map(function (n) { return { name: n.name }; }),
    scope: { count: s.bugs.length, scope: s.scope },
    statusCounts: statusCounts(s.bugs),
    needFileUrl: !getFileKey(),
  });
}

figma.on('selectionchange', pushState);

function recolorOnChange(event) {
  event.nodeChanges.forEach(function (ch) {
    var n = ch.node;
    if (!n || n.removed || n.type !== 'INSTANCE' || n.name !== 'status-pill') return;
    var b = getBugFrame(n);
    var card = b && b.findOne(function (x) { return x.name === 'Bug 卡'; });
    if (card) card.strokes = solid(statusColor(readStatus(card)));
  });
}
var watchedPage = figma.currentPage;
watchedPage.on('nodechange', recolorOnChange);
figma.on('currentpagechange', function () {
  watchedPage.off('nodechange', recolorOnChange);
  watchedPage = figma.currentPage;
  watchedPage.on('nodechange', recolorOnChange);
  pushState();
});

figma.ui.onmessage = async function (msg) {
  var reply = function (ok, data) {
    figma.ui.postMessage({ type: 'reply', reqId: msg.reqId, ok: ok, data: data });
  };
  try {
    var data = null;
    switch (msg.type) {
      case 'init':
        data = { settings: (await figma.clientStorage.getAsync('settings')) || {} };
        pushState();
        break;
      case 'save-settings':
        await figma.clientStorage.setAsync('settings', msg.settings || {});
        break;
      case 'save-file-url':
        if (!fileKeyFromUrl(msg.url)) throw new Error('網址格式不對，請貼上 Figma 檔案的網址');
        figma.root.setPluginData('fileUrl', msg.url);
        pushState();
        break;
      case 'create':
        await createBug(msg.values);
        pushState();
        break;
      case 'check-existing':
        data = await checkExisting(msg.links || []);
        break;
      case 'import':
        data = await importRows(msg.rows || []);
        pushState();
        break;
      case 'update':
        data = await updateRows(msg.rows || []);
        pushState();
        break;
      case 'fetch-text': {
        // 面板抓不到時改由這裡抓（跨網域限制不同）
        var res = await fetch(msg.url);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        data = await res.text();
        break;
      }
      case 'export':
        if (!getFileKey()) throw new Error('NEED_FILE_URL');
        data = exportRows();
        break;
      case 'resize': {
        var sz = UI_SIZE[msg.tab] || UI_SIZE.report;
        figma.ui.resize(sz[0], sz[1]);
        break;
      }
      case 'notify':
        figma.notify(msg.text, { error: !!msg.error });
        break;
      default:
        throw new Error('未知的訊息：' + msg.type);
    }
    reply(true, data);
  } catch (e) {
    reply(false, String((e && e.message) || e));
  }
};
