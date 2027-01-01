/* 一覧ページの収録数を、各ゲームに掲載されている最新の数に合わせる */
(function () {
  "use strict";
  var sources = {
    puzzle: { file: "puzzle.html", pattern: null },
    nazo: { file: "nazo-button.html", pattern: /「謎ボタン」で遊べるブラウザゲームです。全([0-9][0-9,]*)種類/ },
    trivia: { file: "trivia-button.html", pattern: /豆知識がランダムで出てくるページです。全([0-9][0-9,]*)種類/ },
    quiz: { file: "genre-quiz.html", pattern: /[0-9]+ジャンル・全([0-9][0-9,]*)問から選べる無料の4択クイズ/ }
  };
  if (!window.fetch || !window.TextDecoder) return;

  function read(file, limit) {
    var controller = window.AbortController ? new AbortController() : null;
    return fetch(file, {
      headers: { Range: "bytes=0-" + (limit - 1) },
      signal: controller ? controller.signal : undefined
    }).then(function (response) {
      if (!response.ok) throw new Error("unavailable");
      if (!response.body || !response.body.getReader || (response.status === 200 && !controller)) {
        // Don't download a whole large game file if partial streaming is unsupported.
        if (response.status === 206) return response.arrayBuffer().then(function (b) {
          return new TextDecoder("utf-8").decode(b);
        });
        if (controller) controller.abort();
        else if (response.body && response.body.cancel) response.body.cancel();
        throw new Error("partial read unavailable");
      }
      var reader = response.body.getReader();
      var decoder = new TextDecoder("utf-8");
      var text = "", size = 0;
      function next() {
        return reader.read().then(function (chunk) {
          if (chunk.done) return text + decoder.decode();
          size += chunk.value.length;
          text += decoder.decode(chunk.value, { stream: true });
          if (size >= limit) {
            try { reader.cancel(); } catch (e) {}
            return text;
          }
          return next();
        });
      }
      return next();
    });
  }

  function puzzleCount(text) {
    var start = text.indexOf("var IMAGES = [");
    if (start < 0) return 0;
    var end = text.indexOf("var GENRES = [", start);
    if (end < 0) return 0;
    var data = text.slice(start, end);
    var re = /\{\s*(?:textOnly\s*:\s*(?:true|false)\s*,\s*)?id\s*:\s*['"]([^'"]+)['"]\s*,\s*src\s*:/g;
    var seen = Object.create(null), count = 0, m;
    while ((m = re.exec(data)) !== null) {
      if (!seen[m[1]]) { seen[m[1]] = true; count++; }
    }
    return count;
  }

  function readPuzzles() {
    return fetch("puzzle.html").then(function (response) {
      if (!response.ok) throw new Error("unavailable");
      return response.text();
    }).then(function (text) {
      var count = puzzleCount(text);
      if (!count) return;
      var nodes = document.querySelectorAll('[data-content-count="puzzle"]');
      for (var i = 0; i < nodes.length; i++) nodes[i].textContent = count.toLocaleString("en-US");
    }).catch(function () {
      // Keep the counts written in the HTML.
    });
  }

  function start() {
    Object.keys(sources).forEach(function (key) {
      var nodes = document.querySelectorAll('[data-content-count="' + key + '"]');
      if (!nodes.length) return;
      var src = sources[key];
      if (key === "puzzle") { readPuzzles(); return; }
      function apply(text) {
        var m = src.pattern.exec(text);
        if (!m) return false;
        var n = parseInt(m[1].replace(/,/g, ""), 10);
        if (!n || n < 1) return false;
        var value = n.toLocaleString("en-US");
        for (var i = 0; i < nodes.length; i++) nodes[i].textContent = value;
        return true;
      }
      read(src.file, key === "puzzle" ? 16384 : 2048).then(function (text) {
        if (apply(text)) return;
        return read(src.file, 65536).then(apply);
      }).catch(function () {
        // Keep the counts written in the HTML.
      });
    });
  }

  function init() {
    start();
  }
  if (document.readyState === "complete") init();
  else window.addEventListener("load", init);
})();
