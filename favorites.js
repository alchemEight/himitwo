/* ひみつの空間：お気に入り機能（端末のブラウザ内 localStorage にのみ保存） */
(function () {
  "use strict";
  var KEY = "himitu-favorites-v1";

  var GAMES = ["puzzle.html","sudoku.html","nonogram.html","game-2048.html","minesweeper.html","calc-game.html","memory-game.html","reflex-test.html","mahjong.html","reversi.html","solitaire.html","block-drop.html","cyber-shooter.html","ear-training.html","kanji-quiz.html","genre-quiz.html","typing-game.html","nazo-button.html","trivia-button.html"];
  var STUDY = ["eisakubun.html","kansakubun.html","hangul.html","chusakubun.html","piano.html","piano-chord.html","piano-midi.html"];
  var TOOLS = ["image-tool.html","video-frame.html","qr-tool.html","text-counter.html","metronome-tuner.html","arduino-sim.html"];
  var GUIDES = ["guide-brain-training.html","guide-board-puzzles.html","guide-piano-sightreading.html","guide-ear-training.html","guide-english-writing.html","guide-typing-speed.html","guide-image-video-formats.html","guide-browser-games-privacy.html","guide-arduino-basics.html"];

  var CATALOG = {};
  function reg(list, corner) { for (var i = 0; i < list.length; i++) CATALOG[list[i]] = corner; }
  reg(GAMES, "ゲームコーナー"); reg(STUDY, "学習コーナー"); reg(TOOLS, "便利ツール"); reg(GUIDES, "お役立ちガイド");

  var TITLES = {
    "puzzle.html": "ジグソーパズル",
    "sudoku.html": "ナンプレ（数独）",
    "nonogram.html": "お絵かきロジック",
    "game-2048.html": "2048 スライドパズル",
    "minesweeper.html": "マインスイーパー",
    "calc-game.html": "四則計算トレーニング",
    "memory-game.html": "記憶ゲーム",
    "reflex-test.html": "反射神経・動体視力・脳トレ測定",
    "mahjong.html": "キャラ付き4人打ちリーチ麻雀",
    "reversi.html": "リバーシ（オセロ）",
    "solitaire.html": "ソリティア（クロンダイク）",
    "block-drop.html": "落ちものブロックパズル",
    "cyber-shooter.html": "サイバー3Dシューター",
    "ear-training.html": "音感トレーニング",
    "kanji-quiz.html": "漢字・ことわざ・四字熟語クイズ",
    "genre-quiz.html": "いろいろジャンルクイズ",
    "typing-game.html": "タイピング＆フリック文字入力練習",
    "nazo-button.html": "謎ボタン",
    "trivia-button.html": "雑学・健康・役に立たない情報ボタン",
    "eisakubun.html": "英作文トレーニング",
    "kansakubun.html": "韓国語作文トレーニング",
    "hangul.html": "ハングルの読み方表",
    "chusakubun.html": "中国語作文トレーニング",
    "piano.html": "ピアノ譜読み練習",
    "piano-chord.html": "ピアノコード読み練習",
    "piano-midi.html": "MIDIピアノ演奏＆譜読み",
    "image-tool.html": "画像・GIF変換ツール",
    "video-frame.html": "動画から画像切り出し",
    "qr-tool.html": "QRコード作成ツール",
    "text-counter.html": "文字数・原稿用紙カウンター",
    "metronome-tuner.html": "オンラインメトロノーム＆基準音チューナー",
    "arduino-sim.html": "Arduino & ロボットシミュレーター",
    "guide-brain-training.html": "すき間時間で続けられる脳トレのコツ",
    "guide-board-puzzles.html": "リバーシ・ナンプレ・お絵かきロジックの上達ガイド",
    "guide-piano-sightreading.html": "ピアノの譜読みを速くするコツと毎日の練習法",
    "guide-ear-training.html": "大人からでも伸ばせる相対音感と和音の聴き分け方",
    "guide-english-writing.html": "中学・高校・日常会話まで伸びる英作文の勉強法",
    "guide-typing-speed.html": "タイピングとフリック入力を速く正確にする練習法",
    "guide-image-video-formats.html": "PNG・JPEG・WebP・GIF・MP4の違いと使い分けガイド",
    "guide-browser-games-privacy.html": "ブラウザゲーム・Webツールの仕組みとローカル保存の安全性",
    "guide-arduino-basics.html": "Arduino入門：ピンの基本・電子パーツ・ギア比"
  };

  function currentFile() {
    var p = "";
    try { p = decodeURIComponent(location.pathname || ""); } catch (e) { p = location.pathname || ""; }
    p = p.split("/").pop() || "";
    if (!p) p = "index.html";
    return p;
  }

  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      var out = [], seen = {};
      for (var i = 0; i < arr.length; i++) {
        var it = arr[i];
        if (!it || typeof it !== "object") continue;
        var f = typeof it.file === "string" ? it.file : "";
        if (!CATALOG[f] || seen[f]) continue;
        seen[f] = true;
        out.push({
          file: f,
          title: (typeof it.title === "string" && it.title) ? it.title : (TITLES[f] || f),
          corner: (typeof it.corner === "string" && it.corner) ? it.corner : CATALOG[f],
          added: it.added || null
        });
      }
      return out;
    } catch (e) { return []; }
  }

  function save(list) {
    try { window.localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; }
  }

  function indexOf(list, file) {
    for (var i = 0; i < list.length; i++) if (list[i].file === file) return i;
    return -1;
  }
  function isFav(file) { return indexOf(load(), file) >= 0; }

  function addFav(file) {
    if (!CATALOG[file]) return;
    var list = load();
    if (indexOf(list, file) >= 0) return;
    list.push({ file: file, title: TITLES[file] || file, corner: CATALOG[file], added: new Date().toISOString() });
    save(list);
  }
  function removeFav(file) {
    var list = load();
    var i = indexOf(list, file);
    if (i < 0) return;
    list.splice(i, 1);
    save(list);
  }
  function toggleFav(file) {
    if (isFav(file)) { removeFav(file); return false; }
    addFav(file); return true;
  }
  function moveFav(file, dir) {
    var list = load();
    var i = indexOf(list, file);
    var j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return false;
    var t = list[i]; list[i] = list[j]; list[j] = t;
    save(list);
    return true;
  }

  var CSS = [
    ".hf-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0 4px;}",
    ".hf-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;min-width:44px;padding:8px 16px;border:1px solid #6b7aa3;border-radius:999px;background:#18243f;color:#f5f7ff;font:inherit;font-size:0.95rem;line-height:1.3;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;}",
    ".hf-btn:hover{border-color:#f0c95a;}",
    ".hf-btn:focus-visible,.hf-card-star:focus-visible,.hf-mini:focus-visible{outline:2px solid #f0c95a;outline-offset:2px;}",
    ".hf-btn .hf-star{color:#f0c95a;font-size:1.2em;line-height:1;}",
    ".hf-btn.is-fav{border-color:#f0c95a;background:#2a2f4a;color:#ffe9a8;}",
    ".hf-msg{color:#d5def0;font-size:0.88rem;}",
    ".hf-panel{margin:24px 0 0;padding:16px 16px 14px;border:1px solid #3d4d73;border-radius:12px;background:rgba(24,36,63,0.92);}",
    ".hf-panel-title{margin:0 0 6px;padding-bottom:8px;border-bottom:1px dotted #3d4d73;font-size:1.2rem;}",
    ".hf-panel-title .hf-star{color:#f0c95a;}",
    ".hf-note{margin:6px 0 10px;color:#b9c8ee;font-size:0.88rem;line-height:1.7;}",
    ".hf-empty{margin:6px 0 0;color:#d5def0;}",
    ".hf-list{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr;gap:8px;}",
    "@media (min-width:640px){.hf-list{grid-template-columns:1fr 1fr;}}",
    ".hf-item{display:flex;align-items:center;gap:8px;padding:6px 8px 6px 12px;border:1px solid #2a3a66;border-radius:10px;background:#101833;min-width:0;}",
    ".hf-link{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;justify-content:center;min-height:44px;padding:4px 0;color:#f5f7ff;text-decoration:none;}",
    ".hf-link:hover .hf-link-title{text-decoration:underline;}",
    ".hf-link-title{font-weight:bold;overflow-wrap:anywhere;}",
    ".hf-link-corner{font-size:0.8rem;color:#b9c8ee;}",
    ".hf-actions{display:flex;gap:4px;flex:0 0 auto;}",
    ".hf-mini{min-width:44px;min-height:44px;padding:4px 6px;border:1px solid #3d4d73;border-radius:8px;background:#18243f;color:#f5f7ff;font:inherit;font-size:0.85rem;line-height:1.1;cursor:pointer;touch-action:manipulation;}",
    ".hf-mini:hover:not(:disabled){border-color:#b9c8ee;}",
    ".hf-mini:disabled{opacity:0.35;cursor:default;}",
    ".hf-mini.hf-del{color:#ffb3b3;}",
    ".hf-card-wrap{position:relative;display:flex;min-width:0;}",
    ".hf-card-wrap>.card{flex:1 1 auto;min-width:0;}",
    ".hf-card-wrap>.card h3{padding-right:46px;}",
    ".hf-card-wrap>.card .guide-tag{margin-right:46px;}",
    ".hf-card-star{position:absolute;top:8px;right:8px;width:44px;height:44px;display:flex;align-items:center;justify-content:center;border:1px solid #3d4d73;border-radius:50%;background:#101833;color:#b9c8ee;font-size:1.45rem;line-height:1;cursor:pointer;padding:0;touch-action:manipulation;-webkit-tap-highlight-color:transparent;}",
    ".hf-card-star:hover{border-color:#f0c95a;}",
    ".hf-card-star.is-fav{color:#f0c95a;border-color:#f0c95a;background:#2a2f4a;}"
  ].join("");

  function injectCSS() {
    if (document.getElementById("hf-style")) return;
    var st = document.createElement("style");
    st.id = "hf-style";
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function stopKeys(el) {
    // ゲーム側のキー操作（スペース・矢印など）に、ボタン操作のキーが伝わらないようにする
    el.addEventListener("keydown", function (e) { e.stopPropagation(); });
    el.addEventListener("keyup", function (e) { e.stopPropagation(); });
  }

  var pageBtn = null;
  function paintPageBtn(file) {
    if (!pageBtn) return;
    var on = isFav(file);
    pageBtn.classList.toggle("is-fav", on);
    pageBtn.setAttribute("aria-pressed", on ? "true" : "false");
    pageBtn.innerHTML = "";
    var s = document.createElement("span");
    s.className = "hf-star"; s.setAttribute("aria-hidden", "true");
    s.textContent = on ? "★" : "☆";
    pageBtn.appendChild(s);
    pageBtn.appendChild(document.createTextNode(on ? " お気に入り登録済み" : " お気に入りに追加"));
    pageBtn.title = on ? "トップページのお気に入りから外す" : "トップページのお気に入りに追加する";
  }

  function findTitleHeading() {
    var hs = document.querySelectorAll("h2");
    for (var i = 0; i < hs.length; i++) {
      if (!hs[i].closest(".header")) return hs[i];
    }
    return null;
  }

  function setupPageButton(file) {
    if (document.querySelector(".hf-row")) return;
    var h = findTitleHeading();
    if (!h) return;
    var anchor = h;
    var el = h.parentElement;
    while (el && el !== document.body) {
      var c = typeof el.className === "string" ? el.className : "";
      if (/(^|\s)[\w-]*(topbar|hero-bar)(\s|$)/.test(c)) { anchor = el; break; }
      el = el.parentElement;
    }
    var row = document.createElement("div");
    row.className = "hf-row";
    pageBtn = document.createElement("button");
    pageBtn.type = "button";
    pageBtn.className = "hf-btn";
    pageBtn.id = "hfPageBtn";
    stopKeys(pageBtn);
    var msg = document.createElement("span");
    msg.className = "hf-msg";
    msg.setAttribute("role", "status");
    msg.setAttribute("aria-live", "polite");
    pageBtn.addEventListener("click", function (e) {
      e.preventDefault();
      var on = toggleFav(file);
      paintPageBtn(file);
      msg.textContent = on ? "トップページの「★ お気に入り」に追加しました。" : "お気に入りから外しました。";
    });
    row.appendChild(pageBtn);
    row.appendChild(msg);
    anchor.insertAdjacentElement("afterend", row);
    paintPageBtn(file);
  }

  var cardStars = [];
  function paintCards() {
    var list = load();
    for (var i = 0; i < cardStars.length; i++) {
      var b = cardStars[i], f = b.getAttribute("data-hf-file");
      var on = indexOf(list, f) >= 0;
      b.classList.toggle("is-fav", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.textContent = on ? "★" : "☆";
      var t = TITLES[f] || f;
      var label = on ? "「" + t + "」をお気に入りから外す" : "「" + t + "」をお気に入りに追加";
      b.setAttribute("aria-label", label);
      b.title = label;
    }
  }

  function setupCards() {
    var cards = document.querySelectorAll("a.card[href]");
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      var f = (card.getAttribute("href") || "").split("#")[0].split("?")[0];
      if (!CATALOG[f] || card.parentNode.classList.contains("hf-card-wrap")) continue;
      var wrap = document.createElement("div");
      wrap.className = "hf-card-wrap";
      card.parentNode.insertBefore(wrap, card);
      wrap.appendChild(card);
      var b = document.createElement("button");
      b.type = "button";
      b.className = "hf-card-star";
      b.setAttribute("data-hf-file", f);
      stopKeys(b);
      b.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        toggleFav(this.getAttribute("data-hf-file"));
        paintCards();
      });
      wrap.appendChild(b);
      cardStars.push(b);
    }
    paintCards();
  }

  var panel = null;
  function renderPanel(focusInfo) {
    if (!panel) return;
    var list = load();
    panel.innerHTML = "";
    var h = document.createElement("h2");
    h.className = "hf-panel-title";
    h.id = "hfPanelTitle";
    h.innerHTML = '<span class="hf-star" aria-hidden="true">★</span> お気に入り';
    panel.appendChild(h);
    var note = document.createElement("p");
    note.className = "hf-note";
    note.textContent = "お気に入りは、いまお使いの端末のブラウザにだけ保存されます。別の端末や別のブラウザには引き継がれません。";
    panel.appendChild(note);
    if (!list.length) {
      var em = document.createElement("p");
      em.className = "hf-empty";
      em.textContent = "まだお気に入りはありません。各ページの☆ボタンで登録できます。";
      panel.appendChild(em);
      return;
    }
    var ul = document.createElement("ul");
    ul.className = "hf-list";
    for (var i = 0; i < list.length; i++) {
      (function (it, idx) {
        var li = document.createElement("li");
        li.className = "hf-item";
        var a = document.createElement("a");
        a.className = "hf-link";
        a.href = it.file;
        var t = document.createElement("span");
        t.className = "hf-link-title";
        t.textContent = it.title;
        var c = document.createElement("span");
        c.className = "hf-link-corner";
        c.textContent = it.corner;
        a.appendChild(t); a.appendChild(c);
        li.appendChild(a);
        var acts = document.createElement("div");
        acts.className = "hf-actions";
        function mk(cls, text, label, disabled, fn) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "hf-mini " + cls;
          b.textContent = text;
          b.setAttribute("aria-label", "「" + it.title + "」を" + label);
          b.title = label;
          b.disabled = !!disabled;
          b.setAttribute("data-hf-file", it.file);
          b.setAttribute("data-hf-act", cls);
          stopKeys(b);
          b.addEventListener("click", fn);
          return b;
        }
        acts.appendChild(mk("hf-up", "▲", "上へ移動", idx === 0, function () { moveFav(it.file, -1); renderPanel({ file: it.file, act: "hf-up" }); }));
        acts.appendChild(mk("hf-down", "▼", "下へ移動", idx === list.length - 1, function () { moveFav(it.file, 1); renderPanel({ file: it.file, act: "hf-down" }); }));
        acts.appendChild(mk("hf-del", "削除", "お気に入りから削除", false, function () { removeFav(it.file); renderPanel({ file: null }); }));
        li.appendChild(acts);
        ul.appendChild(li);
      })(list[i], i);
    }
    panel.appendChild(ul);
    if (focusInfo) {
      var target = null;
      if (focusInfo.file) {
        var bs = panel.querySelectorAll(".hf-mini");
        for (var k = 0; k < bs.length; k++) {
          if (bs[k].getAttribute("data-hf-file") === focusInfo.file && bs[k].getAttribute("data-hf-act") === focusInfo.act) { target = bs[k]; break; }
        }
        if (target && target.disabled) {
          var alt = focusInfo.act === "hf-up" ? "hf-down" : "hf-up";
          for (var m = 0; m < bs.length; m++) {
            if (bs[m].getAttribute("data-hf-file") === focusInfo.file && bs[m].getAttribute("data-hf-act") === alt) { target = bs[m]; break; }
          }
        }
      }
      try { (target || h).focus({ preventScroll: true }); } catch (e) {}
      if (!target) h.setAttribute("tabindex", "-1");
    }
  }

  function setupPanel() {
    if (document.getElementById("hfPanel")) { panel = document.getElementById("hfPanel"); renderPanel(); return; }
    var toc = null;
    var hs = document.querySelectorAll("h2.section-title");
    for (var i = 0; i < hs.length; i++) { if (hs[i].textContent.trim() === "目次") { toc = hs[i]; break; } }
    panel = document.createElement("section");
    panel.className = "hf-panel";
    panel.id = "hfPanel";
    panel.setAttribute("aria-labelledby", "hfPanelTitle");
    if (toc && toc.parentNode) toc.parentNode.insertBefore(panel, toc);
    else {
      var wrap = document.querySelector(".wrap");
      if (wrap) wrap.insertBefore(panel, wrap.firstChild); else document.body.appendChild(panel);
    }
    renderPanel();
  }

  function refreshAll() {
    var f = currentFile();
    if (pageBtn) paintPageBtn(f);
    if (cardStars.length) paintCards();
    if (panel) renderPanel();
  }

  function init() {
    try {
      injectCSS();
      var file = currentFile();
      if (file === "index.html") setupPanel();
      if (CATALOG[file]) setupPageButton(file);
      if (file === "game.html" || file === "study.html" || file === "tool.html" || file === "guide.html") setupCards();
      window.addEventListener("storage", function (e) { if (!e || e.key === KEY || e.key === null) refreshAll(); });
      window.addEventListener("pageshow", function (e) { if (e.persisted) refreshAll(); });
    } catch (e) { /* お気に入り機能でページ本体を止めない */ }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  window.HimituFavorites = { load: load, key: KEY };
})();
