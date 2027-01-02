(function () {
  "use strict";
  var adapter = null, state = null, suppressClick = false;
  var THRESHOLD = 8, HOLD = 350;

  var css = document.createElement("style");
  css.textContent =
    'button[data-wd-tile]{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-user-drag:none;}' +
    'button[data-wd-tile="1"]{touch-action:none;cursor:grab;}' +
    'button[data-wd-tile="1"].wd-placeholder{opacity:1!important;color:transparent!important;background:rgba(99,102,241,.13)!important;border-style:dashed!important;border-color:#6366f1!important;box-shadow:none!important;text-shadow:none!important;}' +
    'button.wd-placeholder>*{visibility:hidden!important;}' +
    '.wd-area{cursor:grabbing;-webkit-user-select:none;user-select:none;}' +
    '.wd-area button[data-wd-tile]{transition:none!important;animation:none!important;}' +
    'body.wd-dragging{-webkit-user-select:none;user-select:none;cursor:grabbing;}' +
    'button.wd-ghost{position:fixed!important;z-index:2147483000!important;pointer-events:none!important;margin:0!important;box-sizing:border-box!important;animation:none!important;transition:none!important;transform:scale(1.04)!important;box-shadow:0 10px 24px rgba(15,23,42,.32)!important;cursor:grabbing!important;}' +
    '.wd-hint{font-size:14px;line-height:1.6;margin:6px 0 12px;opacity:.88;overflow-wrap:anywhere;}';
  document.head.appendChild(css);

  window.WordDrag = {
    register: function (a) { adapter = a; return true; },
    move: function (arr, from, to) {
      var next = arr.slice();
      next.splice(to, 0, next.splice(from, 1)[0]);
      return next;
    }
  };

  function tileFrom(target) {
    if (!target) return null;
    if (target.nodeType !== 1) target = target.parentElement;
    return target && target.closest ? target.closest("button[data-wd-tile]") : null;
  }
  function inside(s, x, y) {
    var r = s.area.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }
  function sameValues(a, b) {
    return a.length === b.length && a.every(function (v, i) { return Object.is(v, b[i]); });
  }
  function intact(s) {
    return s.area.isConnected && s.original.every(function (t) { return t.parentNode === s.area; });
  }
  function valid(s) {
    return !!adapter && intact(s) && adapter.enabled() && sameValues(adapter.get(), s.values) &&
      (!adapter.token || adapter.token() === s.token);
  }
  function rect(el) {
    var r = el.getBoundingClientRect(), dx = 0, dy = 0;
    var tr = getComputedStyle(el).transform;
    if (tr && tr !== "none" && window.DOMMatrixReadOnly) {
      var m = new DOMMatrixReadOnly(tr);
      dx = m.m41; dy = m.m42;
    }
    return {left:r.left-dx, right:r.right-dx, top:r.top-dy, bottom:r.bottom-dy, width:r.width, height:r.height};
  }
  function reduced() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function stopAnimations(s) {
    s.original.forEach(function (t) {
      if (t.__wdAnimation) {
        try { t.__wdAnimation.cancel(); } catch (e) {}
        delete t.__wdAnimation;
      }
    });
  }
  function setOrder(s, order, animate) {
    if (!intact(s)) return;
    var before = animate && !reduced() ? s.original.map(function (t) { return t.getBoundingClientRect(); }) : null;
    var anchor = s.anchor && s.anchor.parentNode === s.area ? s.anchor : null;
    order.forEach(function (t) { s.area.insertBefore(t, anchor); });
    s.order = order.slice();
    if (!before) return;
    s.original.forEach(function (t, i) {
      if (t.__wdAnimation) {
        try { t.__wdAnimation.cancel(); } catch (e) {}
        delete t.__wdAnimation;
      }
      var after = t.getBoundingClientRect();
      var dx = before[i].left - after.left, dy = before[i].top - after.top;
      if ((Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) && t.animate) {
        t.__wdAnimation = t.animate([
          {transform:"translate(" + dx + "px," + dy + "px)"},
          {transform:"translate(0px,0px)"}
        ], {duration:180, easing:"ease-out"});
      }
    });
  }
  function reorder(s, to) {
    var from = s.order.indexOf(s.tile);
    if (to < 0 || to === from || to >= s.order.length) return;
    setOrder(s, window.WordDrag.move(s.order, from, to), true);
  }
  function targetIndex(s, x, y) {
    var rows = [];
    // Stable slots: use the layout at the start of the drag so that shifting
    // tiles of different widths cannot make the destination oscillate.
    var ar = s.area.getBoundingClientRect();
    s.initial.forEach(function (base, i) {
      var r = {left:base.left+ar.left, right:base.right+ar.left, top:base.top+ar.top, bottom:base.bottom+ar.top};
      var t = s.original[i];
      var cy = (r.top + r.bottom) / 2;
      var row = rows[rows.length - 1];
      if (row && cy >= row.top && cy <= row.bottom) {
        row.items.push({i:i, r:r, t:t});
        row.top = Math.min(row.top, r.top);
        row.bottom = Math.max(row.bottom, r.bottom);
      } else {
        rows.push({top:r.top, bottom:r.bottom, items:[{i:i,r:r,t:t}]});
      }
    });
    if (!rows.length) return -1;
    var chosen = rows[0], best = Infinity;
    rows.forEach(function (row) {
      var d = y < row.top ? row.top-y : y > row.bottom ? y-row.bottom : 0;
      if (d < best) { best=d; chosen=row; }
    });
    var first = chosen.items[0], last = chosen.items[chosen.items.length-1];
    if (x < first.r.left) return first.i;
    if (x > last.r.right) return last.i;
    var hit = first, dist = Infinity;
    chosen.items.forEach(function (item) {
      var d = x < item.r.left ? item.r.left-x : x > item.r.right ? x-item.r.right : 0;
      if (d < dist) { dist=d; hit=item; }
    });
    return hit.i;
  }
  function positionGhost(s) {
    if (!s.ghost) return;
    var left = Math.max(0, Math.min(window.innerWidth-s.width, s.x-s.offsetX));
    s.ghost.style.setProperty("left", left+"px", "important");
    s.ghost.style.setProperty("top", (s.y-s.offsetY)+"px", "important");
  }
  function begin(s) {
    if (state !== s || s.active) return;
    clearTimeout(s.timer);
    if (!valid(s)) { finish(s, false); return; }
    s.active = true;
    var ar = s.area.getBoundingClientRect();
    s.initial = s.original.map(function(t){
      var r=rect(t);
      return {left:r.left-ar.left,right:r.right-ar.left,top:r.top-ar.top,bottom:r.bottom-ar.top};
    });
    var tile = s.tile, cs = getComputedStyle(tile);
    var ghost = tile.cloneNode(true);
    for (var i=0; i<cs.length; i++) {
      var p = cs[i];
      ghost.style.setProperty(p, cs.getPropertyValue(p), cs.getPropertyPriority(p));
    }
    ghost.removeAttribute("data-wd-tile");
    ghost.removeAttribute("id");
    ghost.classList.remove("eg-pop", "wd-placeholder");
    ghost.classList.add("wd-ghost");
    ghost.setAttribute("aria-hidden", "true");
    ghost.tabIndex = -1;
    s.width = Math.min(s.rect.width, window.innerWidth-4);
    ghost.style.setProperty("width", s.width+"px", "important");
    ghost.style.setProperty("height", s.rect.height+"px", "important");
    ghost.style.setProperty("right", "auto", "important");
    ghost.style.setProperty("bottom", "auto", "important");
    ghost.style.setProperty("opacity", "0.96", "important");
    s.ghost = ghost;
    (s.area.parentNode || document.body).insertBefore(ghost, s.area.nextSibling);
    tile.classList.add("wd-placeholder");
    s.area.classList.add("wd-area");
    document.body.classList.add("wd-dragging");
    try { s.area.setPointerCapture(s.id); } catch (e) {}
    var sel = window.getSelection && window.getSelection();
    if (sel && sel.removeAllRanges) sel.removeAllRanges();
    positionGhost(s);
    autoScroll(s);
  }
  function update(s) {
    if (!valid(s)) { finish(s,false); return; }
    positionGhost(s);
    var ok = inside(s,s.x,s.y);
    if (s.ghost) s.ghost.style.setProperty("opacity",ok ? "0.96" : "0.6","important");
    if (!ok) {
      if (!sameValues(s.order,s.original)) setOrder(s,s.original,true);
      return;
    }
    reorder(s,targetIndex(s,s.x,s.y));
  }
  function autoScroll(s) {
    if (state !== s || !s.active) return;
    var dy=0;
    if (s.moved) {
      var r=s.area.getBoundingClientRect();
      if (s.y < 40 && r.top < 0) dy=-Math.min(10,(40-s.y)/4);
      else if (s.y > window.innerHeight-40 && r.bottom > window.innerHeight) dy=Math.min(10,(s.y-(window.innerHeight-40))/4);
    }
    if (dy) {
      var old=window.scrollY;
      window.scrollBy(0,dy);
      if (window.scrollY!==old) update(s);
    }
    if (state===s) s.frame=requestAnimationFrame(function(){autoScroll(s);});
  }
  function finish(s, drop) {
    if (state !== s) return;
    clearTimeout(s.timer);
    if (s.frame) cancelAnimationFrame(s.frame);
    var can = s.active && valid(s);
    var to = s.order.indexOf(s.tile);
    state=null;
    if (s.active) {
      suppressClick=true;
      stopAnimations(s);
      if (intact(s)) {
        var anchor=s.anchor && s.anchor.parentNode===s.area ? s.anchor : null;
        s.original.forEach(function(t){s.area.insertBefore(t,anchor);});
      }
      if (s.ghost && s.ghost.parentNode) s.ghost.parentNode.removeChild(s.ghost);
      s.tile.classList.remove("wd-placeholder");
      s.area.classList.remove("wd-area");
      document.body.classList.remove("wd-dragging");
      try { if(s.area.hasPointerCapture(s.id)) s.area.releasePointerCapture(s.id); } catch(e){}
      if (drop && can && inside(s,s.x,s.y) && to!==s.from && to>=0) adapter.commit(s.from,to);
    }
  }

  window.addEventListener("pointerdown",function(e){
    if (state) {
      if (e.pointerId!==state.id) return;
      finish(state,false);
    }
    suppressClick=false;
    if (!e.isPrimary || (e.pointerType==="mouse" && e.button!==0)) return;
    var tile=tileFrom(e.target);
    if (!tile || tile.disabled || tile.getAttribute("data-wd-tile")!=="1" || !adapter || !adapter.enabled()) return;
    var area=tile.parentNode;
    var tiles=Array.prototype.filter.call(area.children,function(c){return c.hasAttribute("data-wd-tile");});
    if (tiles.length<2) return;
    var values=adapter.get().slice();
    if (values.length!==tiles.length) return;
    var r=tile.getBoundingClientRect();
    var s={
      id:e.pointerId,tile:tile,area:area,original:tiles,order:tiles.slice(),
      anchor:tiles[tiles.length-1].nextSibling,
      from:tiles.indexOf(tile),values:values,token:adapter.token?adapter.token():null,
      startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,
      rect:r,offsetX:e.clientX-r.left,offsetY:e.clientY-r.top,active:false,moved:false
    };
    state=s;
    s.timer=setTimeout(function(){begin(s);},HOLD);
  },true);

  window.addEventListener("pointermove",function(e){
    var s=state;
    if(!s || e.pointerId!==s.id)return;
    s.x=e.clientX;s.y=e.clientY;
    var distance=Math.hypot(s.x-s.startX,s.y-s.startY);
    if(distance>=THRESHOLD)s.moved=true;
    if(!s.active && s.moved)begin(s);
    if(state!==s || !s.active)return;
    if(e.cancelable)e.preventDefault();
    if(s.moved)update(s);
  },{capture:true,passive:false});

  window.addEventListener("pointerup",function(e){
    var s=state;
    if(!s || e.pointerId!==s.id)return;
    s.x=e.clientX;s.y=e.clientY;
    if(Math.hypot(s.x-s.startX,s.y-s.startY)>=THRESHOLD)s.moved=true;
    if(!s.active && s.moved)begin(s);
    if(state!==s)return;
    if(s.active && s.moved)update(s);
    if(state===s)finish(s,true);
  },true);

  window.addEventListener("pointercancel",function(e){
    if(state && e.pointerId===state.id)finish(state,false);
  },true);

  window.addEventListener("click",function(e){
    if(suppressClick && e.detail!==0){
      suppressClick=false;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);

  document.addEventListener("touchmove",function(e){
    if(state && e.cancelable)e.preventDefault();
  },{passive:false});
  document.addEventListener("contextmenu",function(e){
    if(state || (tileFrom(e.target) && tileFrom(e.target).getAttribute("data-wd-tile")==="1"))e.preventDefault();
  },true);
  document.addEventListener("selectstart",function(e){
    if(state || tileFrom(e.target))e.preventDefault();
  },true);
  document.addEventListener("dragstart",function(e){
    if(state || tileFrom(e.target))e.preventDefault();
  },true);
  window.addEventListener("keydown",function(e){
    if(e.key==="Escape" && state)finish(state,false);
  },true);
  window.addEventListener("blur",function(){if(state)finish(state,false);});
  document.addEventListener("visibilitychange",function(){if(document.hidden && state)finish(state,false);});

  // Cancel if the question or answer changes externally (for example, through voice input).
  function observe(){
    new MutationObserver(function(){
      if(state && !valid(state))finish(state,false);
    }).observe(document.body,{childList:true,subtree:true});
  }
  if(document.body)observe();
  else document.addEventListener("DOMContentLoaded",observe);
})();
