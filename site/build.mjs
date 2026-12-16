// 讀 site/tools.json → 產生整個網站到 _site/
// 用法：node site/build.mjs        （不需要安裝任何套件，Node 18 以上）
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(root, '_site');
const data = JSON.parse(readFileSync(join(here, 'tools.json'), 'utf8'));
const ph = (await import('./placeholders.mjs')).default;
const { site, tools, categories } = data;

// 樣式檔內容一變，網址就跟著變，避免瀏覽器拿舊快取搭新 HTML
const hashOf = (f) => createHash('sha256').update(readFileSync(join(here, 'assets', f))).digest('hex').slice(0, 8);
const cssVersion = hashOf('style.css');
const homeVersion = hashOf('home.css');

// ---------- 檢查資料，寫錯就直接報錯 ----------
const ids = new Set();
for (const t of tools) {
  for (const k of ['id', 'name', 'category', 'version', 'updated', 'summary', 'features', 'steps']) {
    if (!t[k] || (Array.isArray(t[k]) && !t[k].length)) throw new Error(`tools.json：「${t.id || t.name}」缺少 ${k}`);
  }
  if (ids.has(t.id)) throw new Error(`tools.json：id 重複 ${t.id}`);
  ids.add(t.id);
  if (!categories[t.category]) throw new Error(`tools.json：「${t.name}」的類別 ${t.category} 沒有在 categories 定義`);
  if (!existsSync(join(root, 'tools', t.id, 'manifest.json'))) console.warn(`⚠ tools/${t.id}/manifest.json 不存在（先跑 scripts/sync-tools.sh）`);
}

// ---------- 小工具 ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const repoUrl = `https://github.com/${site.repo}`;
const dl = (name) => `${repoUrl}/releases/latest/download/${name}`;
const page = (t) => `tool-${t.id}.html`;
const cats = [...new Set(tools.map((t) => t.category))];
const latest = tools.map((t) => t.updated).sort().at(-1);
const imgOrSvg = (file, svg, alt) => (file
  ? `<img class="shot-img" src="assets/shots/${esc(file)}" alt="${esc(alt)}">`
  : `<span class="sample-tag">示意圖</span><span aria-hidden="true" style="display:contents">${svg}</span>`);
const dlIcon = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0-5-5m5 5 5-5M4 21h16"/></svg>';
const requires = (t) => categories[t.category].requires || '';

const fonts = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&family=Noto+Sans+TC:wght@400;500;700&display=swap" rel="stylesheet">`;

const layout = ({ title, active, body, script = '', extraHead = '' }) => `<!DOCTYPE html>
<html lang="zh-Hant-TW">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${fonts}
<link rel="stylesheet" href="assets/style.css?v=${cssVersion}">${extraHead}
</head>
<body>
<div class="bg-waves"></div>
<header>
  <div class="wrap nav">
    <a class="logo" href="index.html"><div class="logo-mark">${esc(site.nameShort)}</div>${esc(site.name).replace(/Toolbox/, '<span>Toolbox</span>')}</a>
    <ul>
      <li><a${active === 'tools' ? ' class="active"' : ''} href="index.html#tools">工具</a></li>
      <li><a${active === 'install' ? ' class="active"' : ''} href="install.html">安裝教學</a></li>
      <li><a href="${repoUrl}/releases" target="_blank" rel="noopener">更新紀錄<span class="ext" aria-hidden="true"> ↗</span><span class="sr-only">（另開新分頁）</span></a></li>
    </ul>
  </div>
</header>
${body}
<footer>
  <div class="wrap">
    <span>© ${site.year} ${esc(site.name)}</span>
    <span><a href="install.html">安裝教學</a> · <a href="${repoUrl}" target="_blank" rel="noopener">GitHub</a> · <a href="${repoUrl}/issues" target="_blank" rel="noopener">回報問題</a> · <a href="${repoUrl}/releases" target="_blank" rel="noopener">更新紀錄</a></span>
  </div>
</footer>
<div class="toast" id="toast" role="status" aria-live="polite" hidden></div>
<script>
(function(){
  var t=document.getElementById('toast'),timer;
  document.addEventListener('click',function(e){
    var a=e.target.closest('a[href*="/releases/latest/download/"]'); if(!a) return;
    var name=a.getAttribute('href').split('/').pop();
    t.innerHTML='已開始下載 <b></b>。下載完成後，請看 <a href="install.html">安裝教學</a>。';
    t.querySelector('b').textContent=name; t.hidden=false;
    clearTimeout(timer); timer=setTimeout(function(){t.hidden=true},9000);
  });
})();
</script>
${script}
</body>
</html>
`;

// ---------- 首頁 ----------
const accentStyle = (t) => `--ac:${t.accent};--ac-rgb:${t.accentRgb}`;

const chapter = (t, i) => `
    <section class="ch${i % 2 ? ' flip' : ''}" id="${esc(t.id)}" style="${accentStyle(t)};--rgb:${t.accentRgb}">
      <div class="wrap ch-grid">
        <div class="ch-text">
          <h2>${esc(t.name)} <span class="ver">v${esc(t.version)}</span></h2>
          <p class="ch-pain">${esc(t.pain)}</p>
          <p class="ch-sum">${esc(t.summary)}</p>
          <ul class="ch-feat">${(t.features || []).map((f) => `<li>${esc(f.title)}</li>`).join('')}</ul>
          <div class="ch-cta">
            <a class="btn btn-primary" href="${dl(t.id + '.zip')}">${dlIcon}下載</a>
            <a class="btn btn-ghost" href="${page(t)}">查看說明</a>
          </div>
          <p class="ch-req">${esc(requires(t))} · 免費 · MIT 開源</p>
        </div>
        <div class="ch-shot"><div class="plate"><div class="plate-in">${imgOrSvg(t.thumb, ph.card[t.id] || '', t.name)}</div></div></div>
      </div>
    </section>`;

const indexBody = `
<main>
  <section class="hero">
    <div class="wrap">
      <h1>${site.heroTitle}</h1>
      <p class="lead">${esc(site.heroLead)}</p>
      <div class="hero-cta">
        <a class="btn btn-primary" href="${dl(site.allZipName)}">${dlIcon}下載全部</a>
        <a class="btn btn-ghost" href="install.html">如何安裝 →</a>
      </div>
      <p class="hero-note">${esc(site.heroNote)}</p>
      <ul class="ov-list">${tools.map((t) => `<li class="ov" style="${accentStyle(t)}">
        <a class="ov-name" href="#${esc(t.id)}">${esc(t.name)} <span aria-hidden="true">↓</span></a>
        <p>${esc(t.pain)}</p>
        <a class="btn btn-primary btn-sm" href="${dl(t.id + '.zip')}">${dlIcon}下載</a>
      </li>`).join('')}</ul>
    </div>
  </section>

  <div id="tools">${tools.map(chapter).join('\n')}
  </div>

  <div class="wrap">
    <section class="install">
      <h2>三分鐘 <em>裝好</em> 開始用</h2>
      <p>下載 ZIP 後，用 Figma Desktop 從 manifest 匯入即可。完整圖文步驟請看安裝教學頁。</p>
      <div class="steps">
        <div class="step"><b>下載 ZIP</b><span>從工具卡片或上方下載全部</span></div>
        <div class="step"><b>解壓縮</b><span>放到你習慣的資料夾</span></div>
        <div class="step"><b>匯入 manifest</b><span>Plugins → Development → Import plugin from manifest…</span></div>
        <div class="step"><b>開始使用</b><span>在 Plugins 選單找到工具</span></div>
      </div>
      <a class="btn btn-primary" href="install.html">查看完整安裝教學 →</a>
    </section>
  </div>
</main>`;

// ---------- 工具詳細頁 ----------
const detail = (t) => {
  const others = tools.filter((o) => o.id !== t.id);
  const gallery = (t.gallery || []).length
    ? `<section class="block"><h2>使用 <em>畫面</em></h2><ol class="gal">${t.gallery
        .map((g) => `<li><div class="gal-text">${g.title ? `<h3>${esc(g.title)}</h3>` : ''}${g.caption ? `<p>${esc(g.caption)}</p>` : ''}</div><figure><img src="assets/shots/${esc(g.file)}" alt="${esc(g.caption || t.name)}" loading="lazy"></figure></li>`)
        .join('')}</ol></section>`
    : '';
  const notes = (t.notes || []).length
    ? `<aside class="know" aria-label="使用前先知道"><b>使用前先知道</b><ul>${[`需要 ${requires(t)}`, ...t.notes].map((n) => `<li>${n}</li>`).join('')}</ul></aside>`
    : '';
  const log = (t.changelog || []).length
    ? `<section class="block"><h2>版本 <em>紀錄</em></h2><div class="vlog">${t.changelog
        .map((c, i) => `<div><b class="mono"${i === 0 ? ' style="color:var(--mustard)"' : ''}>v${esc(c.version)}</b><span class="mono">${esc(c.date)}</span><span>${esc(c.note)}</span></div>`)
        .join('')}</div></section>`
    : '';
  return layout({
    title: `${t.name} — ${site.name}`,
    active: 'tools',
    body: `
<main class="wrap" style="position:relative;${accentStyle(t)}">
  <div class="crumb"><a href="index.html">首頁</a> / <a href="index.html#tools">工具</a> / ${esc(t.name)}</div>

  <section class="detail-hero">
    <div>
      <div class="meta-row" style="margin:0 0 20px"><span class="tag">${esc(t.category)}</span><span class="mono">v${esc(t.version)} · 更新於 ${esc(t.updated)}</span></div>
      <h1 style="font-size:clamp(34px,4.4vw,54px);font-weight:600;letter-spacing:-1px;line-height:1.12">${esc(t.name)}</h1>
      <p class="lead" style="margin-top:18px;color:var(--muted);font-size:17px;max-width:480px">${esc(t.description || t.summary)}</p>
      <div class="hero-cta" style="margin-top:32px">
        <a class="btn btn-primary" href="${dl(t.id + '.zip')}">${dlIcon}下載</a>
        <a class="btn btn-ghost" href="install.html">安裝教學 →</a>
      </div>
      <p class="hero-note">${esc(requires(t))} · 免費 · MIT 開源</p>
      <p class="zip-note">ZIP 解壓縮後是一個工具資料夾，內含 <span class="kbd">${esc(categories[t.category].install.manifest)}</span>、程式檔、說明與授權。整個資料夾保留，不要拆開。</p>
    </div>
    <div class="big-shot">
      <div class="stack"><div class="front">
        <div class="win">
          <div class="win-bar"><i></i><i></i><i></i></div>
          <div class="win-c">${imgOrSvg(t.demo, ph.demo[t.id] || '', t.name)}</div>
        </div>
      </div></div>
    </div>
  </section>

  ${notes}

  <section class="block" style="padding-top:0">
    <h2>主要 <em>功能</em></h2>
    <div class="feat">${t.features.map((f) => `<div><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p></div>`).join('')}</div>
  </section>

  <section class="block">
    <h2>怎麼 <em>使用</em></h2>
    <div style="margin-top:32px">
      ${t.steps.map((s, i) => `<div class="stepx"${i === t.steps.length - 1 ? ' style="padding-bottom:0"' : ''}><div class="num">${i + 1}</div><div><h3>${esc(s.title)}</h3><p>${s.text}</p></div></div>`).join('\n      ')}
    </div>
  </section>

  ${gallery}
  ${log}

  <div class="dl-bar">
    <div><h2>準備好了嗎？</h2><p>用 ${esc(requires(t))}匯入 manifest 即可使用，約三分鐘。</p></div>
    <div style="display:flex;gap:12px;flex-wrap:wrap">
      <a class="btn btn-primary" href="${dl(t.id + '.zip')}">${dlIcon}下載（v${esc(t.version)}）</a>
      <a class="btn btn-ghost" href="install.html">安裝教學</a>
    </div>
  </div>

  ${others.length ? `<section class="related">
    <h2>其他工具</h2>
    <div class="grid">
      ${others.map((o) => `<a class="mini" href="${page(o)}"><div><b>${esc(o.name)}</b><span>${esc(o.summary)}</span></div><span>→</span></a>`).join('\n      ')}
    </div>
  </section>` : ''}
</main>`,
  });
};

// ---------- 安裝教學頁 ----------
const installPage = () => {
  const first = categories[cats[0]].install;
  const [m1, m2, m3] = first.menuPath;
  const names = tools.map((t) => t.name);
  const step = (id, n, title, inner) => `
      <div class="stepx" id="${id}">
        <div class="num">${n}</div>
        <div>
          <h2>${title}</h2>
          ${inner}
        </div>
      </div>`;
  const hasShot = (f) => existsSync(join(here, 'assets', 'shots', f));
  const shot = (cap, inner, img = '') => (img && hasShot(img)
    ? `<div class="shot real"><div class="win"><div class="win-bar"><i></i><i></i><i></i><span>${cap[0]}</span></div><div class="win-c"><img class="shot-img" src="assets/shots/${img}" alt="${esc(cap[1])}" loading="lazy"></div></div><div class="cap">${cap[1]}</div></div>`
    : `<div class="shot"><div class="win"><div class="win-bar"><i></i><i></i><i></i><span>${cap[0]}</span></div><div class="win-c menu-mock">${inner}</div></div><div class="cap">${cap[1]}（示意圖）</div></div>`);
  return layout({
    title: `安裝教學 — ${site.name}`,
    active: 'install',
    body: `
<main class="wrap">
  <div class="crumb"><a href="index.html">首頁</a> / 安裝教學</div>
  <section class="page-hero">
    <h1>三分鐘 <em>裝好</em>，開始用</h1>
    <p class="lead">每個工具的安裝方式不同，先選你要裝的類型。之後新增的工具類型會在這裡加上分頁。</p>
    <div class="tabs" role="tablist">${cats.map((c, i) => `<button class="tab${i === 0 ? ' on' : ''}">${esc(c)}</button>`).join('')}</div>
  </section>

  <div class="sheet">
    <nav class="toc" aria-label="步驟目錄">
      <a class="on" href="#s0">開始前</a>
      <a href="#s1">1 下載 ZIP</a>
      <a href="#s2">2 解壓縮</a>
      <a href="#s3">3 匯入 manifest</a>
      <a href="#s4">4 開始使用</a>
      <a href="#faq">常見問題</a>
    </nav>
    <div>
${step('s0', 0, '開始前', `<p>${first.intro}</p><div class="callout"><b>為什麼要用 manifest 匯入？</b>${first.why}</div>`)}
${step('s1', 1, '下載 ZIP', `<p>全部一次下載，或只拿需要的那一個。<b>${esc(requires(tools[0]))}</b>才能匯入，下載前請先確認已安裝。</p>
          <p>每個 ZIP 解壓縮後是一個工具資料夾，內含 <span class="kbd">${esc(first.manifest)}</span>、程式檔、說明與授權；「下載全部」則是把三個工具資料夾放在同一個 ZIP 裡。</p>
          <div class="dl-list">
            <a class="btn btn-primary" href="${dl(site.allZipName)}">${dlIcon}下載全部</a>
            <ul>${tools.map((t) => `<li><span>${esc(t.name)}</span><a href="${dl(t.id + '.zip')}">${dlIcon}${esc(t.id)}.zip</a></li>`).join('')}</ul>
          </div>`)}
${step('s2', 2, '解壓縮並放到固定位置', `<p>雙擊 ZIP 解壓縮，把資料夾放在<b>不會被移動或刪除的位置</b>（例如「文件／FigmaPlugins」）。Figma 之後會一直讀取這個位置，資料夾搬走外掛就會失效。</p>
          <p>每個工具資料夾裡都有一個 <span class="kbd">${esc(first.manifest)}</span>（外掛的設定檔），下一步要選的就是它。</p>
          ${shot(['選取檔案', '圖 2　選工具資料夾裡的 manifest.json'], tools.map((t) => `<div class="row">▸ ${esc(t.id)}</div>`).join('') + `<div class="row sub hl">${esc(first.manifest)}</div>`, 'install-folder.png')}`)}
${step('s3', 3, '從 manifest 匯入外掛', `<p>在 Figma Desktop 開啟任一設計檔，依序點選：</p>
          <p><b>${m1}</b>（外掛）→ <b>${m2}</b>（開發）→ <b>${m3}</b>（從 manifest 匯入外掛）</p>
          <p>在跳出的視窗選取工具資料夾裡的 <span class="kbd">${esc(first.manifest)}</span>，按「開啟」。每個工具各匯入一次。</p>
          ${shot(['Figma', '圖 3　在外掛面板選「Import from manifest…」'], `<div class="row">${m1} <span>▸</span></div><div class="row sub">${m2} <span>▸</span></div><div class="row sub hl" style="margin-left:36px">${m3}</div>`, 'install-menu.png')}
          <div class="callout warn"><b>Mac 快速鍵：</b>也可以用 <span class="kbd">⌘</span> <span class="kbd">/</span> 開啟快速搜尋，輸入「Import plugin from manifest」直接執行。</div>`)}
${step('s4', 4, '開始使用', `<p>匯入完成後，在 <b>${m1} → ${m2}</b> 就會看到剛裝好的工具，點一下即可執行。想快速重開，用 <span class="kbd">⌥</span> <span class="kbd">⌘</span> <span class="kbd">P</span> 重跑上一個外掛。</p>
          <p>各工具怎麼用，請看對應的工具詳細頁。</p>
          ${shot(['Figma', '圖 4　安裝後出現在 Development 選單'], `<div class="row">${m1} <span>▸</span></div><div class="row sub">${m2} <span>▸</span></div>` + names.map((n, i) => `<div class="row sub${i === 0 ? ' hl' : ''}" style="margin-left:36px">${esc(n)}</div>`).join(''), 'install-installed.png')}`)}

      <h2 id="faq" style="font-size:26px;margin:24px 0 20px;scroll-margin-top:96px">常見問題</h2>
      <div class="faq">
        <details><summary>找不到 Import plugin from manifest？</summary><p>確認你用的是 Figma Desktop App，而且已經開啟一個設計檔（在首頁不會顯示 Plugins 選單）。網頁版 Figma 沒有這個選項。</p></details>
        <details><summary>匯入後外掛打不開？</summary><p>多半是資料夾被移動或刪除了。把資料夾放回原位，或重新匯入一次 manifest.json 即可。</p></details>
        <details><summary>要怎麼更新到新版？</summary><p>下載新版 ZIP，解壓縮後<b>覆蓋原本的資料夾</b>（位置不變），在 Figma 重新執行外掛即可，不需要重新匯入。</p></details>
        <details><summary>要移除外掛怎麼辦？</summary><p>在 Plugins → Manage plugins 找到該外掛，按右側的 ⋯ → Remove。再刪除本機資料夾即可。</p></details>
      </div>
    </div>
  </div>
</main>`,
    script: `<script>
  const links=[...document.querySelectorAll('.toc a')];
  const io=new IntersectionObserver(es=>es.forEach(e=>{
    if(e.isIntersecting)links.forEach(l=>l.classList.toggle('on',l.getAttribute('href')==='#'+e.target.id));
  }),{rootMargin:'-30% 0px -60% 0px'});
  links.forEach(a=>{const s=document.querySelector(a.getAttribute('href'));s&&io.observe(s)});
</script>`,
  });
};

// ---------- 輸出 ----------
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(here, 'assets'), join(out, 'assets'), { recursive: true });
writeFileSync(join(out, 'index.html'), layout({ title: `${site.name}`, active: 'tools', body: indexBody, extraHead: `\n<link rel="stylesheet" href="assets/home.css?v=${homeVersion}">` }));
writeFileSync(join(out, 'install.html'), installPage());
for (const t of tools) writeFileSync(join(out, page(t)), detail(t));
writeFileSync(join(out, '.nojekyll'), '');
console.log(`✔ 已產生 ${2 + tools.length} 個頁面 → _site/`);
