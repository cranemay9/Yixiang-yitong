// 主循环、布局、地图绘制、场景状态机
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var A = ZY.adapter, C = ZY.C, R = ZY.R;

  var Main = {};
  ZY.Main = Main;

  // 开发者状态
  ZY.devMode = false;
  ZY.devInput = '';

  // ---- 布局 ----
  function layout() {
    var DW = A.DW, DH = A.DH;
    ZY.Map.ensureMarked();
    var topBar = 128;
    var benchSlot = 92, benchGap = 10;
    var btnH = 96;
    var bottomH = benchSlot + btnH + 50;
    var availH = DH - topBar - bottomH;
    var cellByH = Math.floor(availH / ZY.Map.ROWS);
    var cellByW = Math.floor((DW - 24) / ZY.Map.COLS);
    var cell = Math.min(78, cellByH, cellByW);
    if (cell < 52) cell = 52;

    var mapW = cell * ZY.Map.COLS;
    var mapH = cell * ZY.Map.ROWS;
    var mapY = topBar;
    var benchW = benchSlot * C.ECON.benchSize + benchGap * (C.ECON.benchSize - 1);
    ZY.L = {
      cell: cell,
      mapX: (DW - mapW) / 2, mapY: mapY, mapW: mapW, mapH: mapH,
      benchSlot: benchSlot, benchGap: benchGap,
      benchX: (DW - benchW) / 2 + 34,
      benchY: mapY + mapH + 66,
      btnY: mapY + mapH + 130,
      topBar: topBar,
      // 双人模式的上下分界线
      midY: mapY + cell * 5
    };
  }
  ZY.onResize = layout;

  // ---- 对局 ----
  function newGame(isPvp) {
    layout();
    ZY.Map.resetUnlockable();
    ZY.G = {
      scene: 'play',
      time: 0,
      kills: 0,
      coinReward: 0,
      p: ZY.Board.newSide(),
      e: ZY.Board.newSide(),
      win: false,
      isPvp: isPvp || false
    };
    ZY.Board.reset();
    ZY.Enemies.reset();
    ZY.Battle.reset();
    ZY.AI.reset();
    var aiLuck = ZY.AI.curLuck();
    for (var i = 0; i < C.ECON.benchSize; i++) {
      ZY.G.p.bench[i] = ZY.Board.rollCard(ZY.G.p);
      ZY.G.e.bench[i] = ZY.Board.rollCard(ZY.G.e, isPvp ? 0 : aiLuck);
    }
    ZY.UI.toast(isPvp ? '双人对战开始！下方P1，上方P2' : '把字牌拖上白色空地布阵！');
  }
  Main.newGame = newGame;

  Main.matchEnd = function () {
    var G = ZY.G;
    if (G.scene === 'over') return;
    var win;
    if (G.e.hearts <= 0 && G.p.hearts > 0) win = true;
    else if (G.p.hearts <= 0 && G.e.hearts > 0) win = false;
    else win = G.p.hearts >= G.e.hearts;
    G.scene = 'over';
    G.win = win;
    G.coinReward = (win ? 10 : 3) + G.wave;
    G.rankPromote = null;
    if (win && !G.isPvp) {
      var p = ZY.Rank.promoteOnWin();
      G.rankPromote = p;
      var best = parseInt(A.storageGet('zy_best') || '0', 10);
      if (G.wave > best) A.storageSet('zy_best', String(G.wave));
    }
    if (!G.isPvp) {
      var coin = parseInt(A.storageGet('zy_coin') || '0', 10);
      A.storageSet('zy_coin', String(coin + G.coinReward));
    }
    ZY.sfx(win ? 'win' : 'lose');
  };

  // ---- 地图绘制 ----
  function drawMap(ctx) {
    var L = ZY.L, Map = ZY.Map;
    var th = R.theme();
    ctx.save();
    ctx.fillStyle = th.frame || '#4a392b';
    R.roundRect(ctx, L.mapX - 12, L.mapY - 12, L.mapW + 24, L.mapH + 24, 14);
    ctx.fill();
    ctx.restore();

    for (var r = 0; r < Map.ROWS; r++) {
      for (var c = 0; c < Map.COLS; c++) {
        var x = L.mapX + c * L.cell, y = L.mapY + r * L.cell;
        var t = Map.cellType[c + '_' + r];
        var seed = c * 31 + r * 17 + 5;
        if (t === 'path') {
          R.tilePath(ctx, x, y, L.cell, seed);
        } else {
          R.tileGreen(ctx, x, y, L.cell, seed);
          if (t === 'build_p' || t === 'build_e') R.tileWhite(ctx, x, y, L.cell);
        }
      }
    }

    var midY = L.mapY + L.cell * 5;
    R.pathStones(ctx, L.mapX, midY, L.mapX + L.mapW, midY);

    ctx.save();
    ctx.globalAlpha = 0.55;
    for (var r2 = 0; r2 < Map.ROWS; r2++) {
      for (var c2 = 0; c2 < Map.COLS; c2++) {
        var t2 = Map.cellType[c2 + '_' + r2];
        if (t2 !== 'path') continue;
        var up = r2 > 0 ? Map.cellType[c2 + '_' + (r2 - 1)] : 'path';
        var x2 = L.mapX + c2 * L.cell, y2 = L.mapY + r2 * L.cell;
        if (up !== 'path') R.pathStones(ctx, x2, y2, x2 + L.cell, y2);
      }
    }
    ctx.restore();

    var G = ZY.G;
    ['p', 'e'].forEach(function (side) {
      var sp = Map.spawnOf(side), ad = Map.adouOf(side);
      var spc = Map.cellCenter(sp[0], sp[1]);
      R.bush(ctx, spc.x, spc.y, L.cell * 0.9);
      var adc = Map.cellCenter(ad[0], ad[1]);
      var S = side === 'p' ? G.p : G.e;
      if (S.shakeT > 0) S.shakeT -= 1 / 60;
      R.adou(ctx, adc.x, adc.y, L.cell * 0.82, S.hearts, C.ECON.hearts, S.shakeT > 0);
    });
  }

  function drawUnits(ctx) {
    var G = ZY.G, L = ZY.L;
    var d = ZY.Board.dragging();
    ['p', 'e'].forEach(function (side) {
      var S = side === 'p' ? G.p : G.e;
      ZY.Board.eachUnit(S, function (u, c, r, k) {
        var p = ZY.Map.cellCenter(c, r);
        var isDragSrc = d && d.moved && d.side === side && d.from.type === 'cell' && d.from.key === k;
        ZY.Board.drawUnit(ctx, u, p.x, p.y, L.cell - 12, isDragSrc ? 0.3 : 1);
      });
    });
  }

  function drawSelectedRange(ctx) {
    var sel = ZY.Board.selected();
    if (!sel) return;
    var G = ZY.G, L = ZY.L;
    var u = null, px, py;
    var S = sel.side === 'p' ? G.p : G.e;
    if (sel.key.indexOf('bench_') === 0) {
      var bi = parseInt(sel.key.slice(6), 10);
      u = S.bench[bi];
      var bc = ZY.Board.benchSlotCenter(bi, sel.side);
      px = bc.x; py = bc.y;
    } else {
      u = S.units[sel.key];
      var cr = sel.key.split('_');
      var cc = ZY.Map.cellCenter(+cr[0], +cr[1]);
      px = cc.x; py = cc.y;
    }
    if (!u) { ZY.Board.clearSelected(); return; }
    var st = ZY.unitStats(u);
    if (st.inert) return;
    var radius = st.range * L.cell;
    R.rangeCircle(ctx, px, py, radius, sel.side);
  }

  function drawPlay(ctx) {
    R.paper(ctx, A.DW, A.DH);
    drawMap(ctx);
    drawSelectedRange(ctx);
    drawUnits(ctx);
    ZY.Enemies.draw(ctx);
    ZY.Battle.draw(ctx);
    ZY.UI.drawHUD(ctx);
    if (ZY.devMode) ZY.UI.drawDevPanel(ctx);
  }

  // ---- 输入 ----
  function onDown(x, y) {
    var G = ZY.G, ub = ZY.UI.buttons;
    
    // 开发者密码界面
    if (ZY.UI.pwdInputOpen) { ZY.UI.onDevPwdDown(x, y); return; }
    if (ZY.UI.devPanelOpen) { ZY.UI.onDevPanelDown(x, y); return; }

    if (ZY.UI.avatarPickerOpen) {
      for (var i = 0; i < ZY.UI.avatarButtons.length; i++) {
        var ab = ZY.UI.avatarButtons[i];
        if (R.inside(ab, x, y)) {
          ZY.UI.setAvatar(ab.ch);
          ZY.sfx('click');
          ZY.UI.avatarPickerOpen = false;
          return;
        }
      }
      ZY.UI.avatarPickerOpen = false;
      return;
    }
    if (ZY.weaponLibOpen) { onWeaponLibDown(x, y); return; }
    
    if (!G || G.scene === 'start') {
      if (ub.avatar && R.inside(ub.avatar, x, y)) { ZY.sfx('click'); ZY.UI.avatarPickerOpen = true; return; }
      if (ub.weaponLib && R.inside(ub.weaponLib, x, y)) { ZY.sfx('click'); ZY.weaponLibOpen = true; return; }
      if (ub.settings && R.inside(ub.settings, x, y)) { ZY.sfx('click'); ZY.UI.pwdInputOpen = true; ZY.devInput = ''; return; }
      if (ub.pvp && R.inside(ub.pvp, x, y)) { ZY.sfx('click'); newGame(true); return; }
      if (ub.start && R.inside(ub.start, x, y)) { ZY.sfx('click'); newGame(false); return; }
      return;
    }

    if (G.scene === 'over') {
      if (ub.again && R.inside(ub.again, x, y)) { ZY.sfx('click'); newGame(G.isPvp); }
      else if (ub.claim && R.inside(ub.claim, x, y)) { ZY.sfx('click'); ZY.G = null; }
      return;
    }
    if (G.scene === 'pause') {
      if (ub.resume && R.inside(ub.resume, x, y)) { ZY.sfx('click'); G.scene = 'play'; }
      if (ub.home && R.inside(ub.home, x, y)) { ZY.sfx('click'); ZY.G = null; }
      return;
    }
    if (G.scene === 'play') {
      if (R.inside(ub.pause, x, y)) { ZY.sfx('click'); G.scene = 'pause'; return; }
      if (R.inside(ub.sound, x, y)) { ZY.sfxToggle(); return; }

      // 双人模式输入分流
      if (G.isPvp) {
        if (R.inside(ub.recruitP2, x, y)) { ZY.sfx('click'); ZY.Board.recruit(G.e, true); return; }
        if (R.inside(ub.recruitP1, x, y)) { ZY.sfx('click'); ZY.Board.recruit(G.p, true); return; }
        var side = (y < ZY.L.midY) ? 'e' : 'p';
        ZY.Board.onDown(x, y, side);
      } else {
        if (ub.recruit && R.inside(ub.recruit, x, y)) { ZY.sfx('click'); ZY.Board.recruit(G.p, true); return; }
        ZY.Board.onDown(x, y, 'p');
      }
    }
  }

  function onWeaponLibDown(x, y) { /* 略：保持原样 */ }
  function onWeaponLibMove(x, y) { /* 略：保持原样 */ }
  function onWeaponLibUp(x, y) { /* 略：保持原样 */ }

  function onMove(x, y) {
    var G = ZY.G;
    if (ZY.UI.pwdInputOpen || ZY.UI.devPanelOpen) return;
    if (ZY.weaponLibOpen) { onWeaponLibMove(x, y); return; }
    if (G && G.scene === 'play') ZY.Board.onMove(x, y);
  }

  function onUp(x, y) {
    var G = ZY.G;
    if (ZY.UI.pwdInputOpen || ZY.UI.devPanelOpen) return;
    if (ZY.weaponLibOpen) { onWeaponLibUp(x, y); return; }
    if (G && G.scene === 'play') {
      ZY.Board.onUp(x, y);
      if (G.isPvp) {
        ZY.Board.autoSynthesize(G.p, 'p', true);
        ZY.Board.autoSynthesize(G.e, 'e', true);
      } else {
        if (G.p) ZY.Board.autoSynthesize(G.p, 'p', true);
      }
    }
  }

  A.on('down', onDown);
  A.on('move', onMove);
  A.on('up', onUp);

  // ---- 主循环 ----
  var lastT = 0;
  var frameTime = 0;
  ZY.frameTime = function () { return frameTime; };
  function frame(now) {
    if (!lastT) lastT = now;
    var dt = Math.min((now - lastT) / 1000, 0.05);
    lastT = now;
    frameTime += dt;
    var G = ZY.G;
    var ctx = A.ctx;
    if (ctx) {
      if (G && G.scene === 'play') {
        G.time += dt;
        ZY.Enemies.update(dt);
        if (ZY.G && ZY.G.scene === 'play') {
          ZY.Battle.update(dt);
          // 双人模式关闭 AI
          if (!G.isPvp) ZY.AI.update(dt);
        }
        ZY.UI.update(dt);
        drawPlay(ctx);
      } else if (G && G.scene === 'pause') {
        drawPlay(ctx);
        ZY.UI.drawPause(ctx);
      } else if (G && G.scene === 'over') {
        ZY.UI.update(dt);
        ZY.UI.drawOver(ctx, G.win);
      } else {
        ZY.UI.update(dt);
        if (ZY.weaponLibOpen) ZY.UI.drawWeaponLib(ctx);
        else ZY.UI.drawStart(ctx);
      }
    }
    A.raf(frame);
  }

  layout();
  ZY.G = null;
  if (A.hasScreen) A.raf(frame);
})();