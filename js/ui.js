// UI
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var C = ZY.C, R = ZY.R, A = ZY.adapter;

  var UI = {};
  var toasts = [];
  UI.buttons = {};
  UI.avatarPickerOpen = false;
  UI.avatarButtons = [];

  // 开发者选项状态
  UI.pwdInputOpen = false;
  UI.devPanelOpen = false;
  UI.devInput = '';
  UI.devPwdBtns = [];
  UI.devBtns = [];

  UI.currentAvatar = function () {
    var v = A.storageGet('zy_avatar');
    if (v && C.AVATARS.indexOf(v) >= 0) return v;
    return C.AVATAR_DEFAULT;
  };
  UI.setAvatar = function (ch) { if (C.AVATARS.indexOf(ch) >= 0) A.storageSet('zy_avatar', ch); };

  UI.toast = function (text) {
    toasts.push({ text: text, t: 0, dur: 1.8 });
    if (toasts.length > 3) toasts.shift();
  };

  UI.update = function (dt) {
    for (var i = toasts.length - 1; i >= 0; i--) {
      toasts[i].t += dt;
      if (toasts[i].t >= toasts[i].dur) toasts.splice(i, 1);
    }
  };

  function drawToasts(ctx) {
    var DW = A.DW;
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var i = 0; i < toasts.length; i++) {
      var t = toasts[i];
      var alpha = t.t < 0.2 ? t.t / 0.2 : t.t > t.dur - 0.4 ? (t.dur - t.t) / 0.4 : 1;
      ctx.globalAlpha = alpha * 0.95;
      R.font(ctx, 30, true);
      var w = ctx.measureText(t.text).width + 50;
      var y = 300 + i * 56;
      ctx.fillStyle = 'rgba(160,60,40,0.92)';
      R.roundRect(ctx, DW / 2 - w / 2, y - 26, w, 52, 10); ctx.fill();
      ctx.fillStyle = '#f7f0dc'; ctx.fillText(t.text, DW / 2, y + 1);
    }
    ctx.restore();
  }

  // ---- 开始界面 ----
  UI.drawStart = function (ctx) {
    var DW = A.DW, DH = A.DH;
    R.paper(ctx, DW, DH);

    ctx.save();
    R.avatar(ctx, 78, 72, 42, UI.currentAvatar(), false);
    UI.buttons.avatar = { x: 36, y: 30, w: 84, h: 84 };
    ctx.fillStyle = 'rgba(50,40,28,0.85)';
    R.roundRect(ctx, 140, 44, 240, 52, 26); ctx.fill();
    ctx.fillStyle = '#e8c53a'; ctx.beginPath(); ctx.arc(172, 70, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6a10'; R.font(ctx, 22, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('刀', 172, 71);
    ctx.fillStyle = '#f2ead2'; R.font(ctx, 30, true); ctx.fillText(String(A.storageGet('zy_coin') || 0), 290, 71);
    ctx.restore();

    // 标题
    ctx.save();
    R.font(ctx, 96, true); ctx.fillStyle = '#a8402c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(60,20,10,0.35)'; ctx.lineWidth = 3;
    ctx.fillText('悟空与唐僧', DW / 2, DH * 0.20); ctx.strokeText('悟空与唐僧', DW / 2, DH * 0.20);
    R.font(ctx, 34, true);
    var prog = ZY.Rank.load();
    var ry = DH * 0.20 + 78;
    var rGrad = ctx.createLinearGradient(DW / 2 - 120, ry, DW / 2 + 120, ry);
    rGrad.addColorStop(0, '#e8c53a'); rGrad.addColorStop(0.5, '#e84858'); rGrad.addColorStop(1, '#a85ef0');
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(60,20,10,0.4)'; ctx.strokeText(prog.rankName, DW / 2, ry);
    ctx.fillStyle = rGrad; ctx.fillText(prog.rankName, DW / 2, ry);
    for (var i = 0; i < C.STARS_PER_RANK; i++) R.star(ctx, DW / 2 - 128 + i * 64, DH * 0.20 + 140, 26, i < prog.stars);
    ctx.restore();

    // 中间装饰
    ctx.save();
    var by = DH * 0.46, bw = 440, bh = 170;
    var t = ZY.frameTime ? ZY.frameTime() : 0;
    ctx.translate(DW / 2, by); ctx.transform(1, 0, -0.28, 0.82, 0, 0);
    ctx.fillStyle = '#f2eee0'; R.roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 8); ctx.fill();
    ctx.strokeStyle = '#3a3126'; ctx.lineWidth = 5; R.roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 8); ctx.stroke();
    ctx.restore();
    var monkX = DW / 2, monkY = by - 26, monkS = 110;
    var wukongX = monkX - 140, wukongY = monkY + 96, wukongS = 78;
    ctx.save();
    var staffCx = wukongX + wukongS / 2, staffCy = wukongY;
    var pokePhase = R.staff(ctx, staffCx, staffCy + 70, staffCx, staffCy - 70, t, 1.2);
    R.monk(ctx, monkX, monkY, monkS, 3, 3, false, t, pokePhase);
    R.livingTile(ctx, wukongX, wukongY, wukongS, '悟空', 'general', t);
    ctx.restore();

    // 按钮区
    UI.buttons.start = { x: DW / 2 - 190, y: DH * 0.68, w: 380, h: 108, label: '开始游戏 ⚡', fs: 44 };
    R.redButton(ctx, UI.buttons.start);

    // 双人对战按钮
    UI.buttons.pvp = { x: DW / 2 - 150, y: DH * 0.68 + 130, w: 300, h: 76, label: '双人对战 🤝', fs: 36 };
    R.darkButton(ctx, UI.buttons.pvp);

    // 兵器库入口
    UI.buttons.weaponLib = { x: DW - 250, y: DH - 100, w: 180, h: 56, label: '兵器库 ⚔', fs: 28 };
    R.redButton(ctx, UI.buttons.weaponLib);

    // 设置（齿轮图标）
    UI.buttons.settings = { x: DW - 70, y: DH - 70, w: 50, h: 50 };
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.fillRect(UI.buttons.settings.x, UI.buttons.settings.y, 50, 50);
    R.font(ctx, 40, true); ctx.fillStyle = '#8a7a60'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('⚙', DW - 45, DH - 45);
    ctx.restore();

    var bestWave = parseInt(A.storageGet('zy_best') || '0', 10);
    if (bestWave > 0) {
      ctx.save(); R.font(ctx, 26, false); ctx.fillStyle = '#6a5c42'; ctx.textAlign = 'center';
      ctx.fillText('最佳战绩：第 ' + bestWave + ' 波', DW / 2, DH * 0.68 - 40); ctx.restore();
    }

    drawToasts(ctx);
    if (UI.avatarPickerOpen) UI.drawAvatarPicker(ctx);
    if (UI.pwdInputOpen) UI.drawPwdInput(ctx);
    if (UI.devPanelOpen) UI.drawDevPanel(ctx);
  };

  UI.drawAvatarPicker = function (ctx) {
    var DW = A.DW, DH = A.DH;
    ctx.save();
    ctx.fillStyle = 'rgba(30,26,20,0.7)'; ctx.fillRect(0, 0, DW, DH);
    var n = C.AVATARS.length, ar = 60, gap = 28;
    var gridW = n * (ar * 2) + (n - 1) * gap;
    var pw = gridW + 80, ph = 320;
    var px = (DW - pw) / 2, py = (DH - ph) / 2;
    ctx.fillStyle = '#f4f0e4'; R.roundRect(ctx, px, py, pw, ph, 16); ctx.fill();
    ctx.strokeStyle = '#3a3126'; ctx.lineWidth = 5; R.roundRect(ctx, px, py, pw, ph, 16); ctx.stroke();
    R.font(ctx, 36, true); ctx.fillStyle = '#5a4a34'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('选择头像', DW / 2, py + 48);
    var startX = (DW - gridW) / 2 + ar;
    var cy = py + 160;
    var cur = UI.currentAvatar();
    UI.avatarButtons = [];
    for (var i = 0; i < n; i++) {
      var cx = startX + i * (ar * 2 + gap);
      var sel = (C.AVATARS[i] === cur);
      R.avatar(ctx, cx, cy, ar, C.AVATARS[i], sel);
      R.font(ctx, 24, true);
      ctx.fillStyle = sel ? '#b8860b' : '#6a5c42';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(C.AVATAR_LABELS[C.AVATARS[i]], cx, cy + ar + 24);
      UI.avatarButtons.push({ x: cx - ar, y: cy - ar, w: ar * 2, h: ar * 2, ch: C.AVATARS[i] });
    }
    ctx.restore();
  };

  // ---- 密码输入（带虚拟数字键盘） ----
  UI.drawPwdInput = function (ctx) {
    var DW = A.DW, DH = A.DH;
    ctx.save();
    ctx.fillStyle = 'rgba(30,26,20,0.85)'; ctx.fillRect(0, 0, DW, DH);
    var pw = 300, ph = 380, px = (DW - pw)/2, py = (DH - ph)/2;
    ctx.fillStyle = '#f4f0e4'; R.roundRect(ctx, px, py, pw, ph, 16); ctx.fill();
    ctx.strokeStyle = '#3a3126'; ctx.lineWidth = 5; R.roundRect(ctx, px, py, pw, ph, 16); ctx.stroke();
    
    R.font(ctx, 28, true); ctx.fillStyle = '#5a4a34'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('输入开发者密码', DW/2, py+36);
    
    ctx.fillStyle = '#e8e0d0'; R.roundRect(ctx, px+50, py+70, 200, 50, 8); ctx.fill();
    ctx.strokeStyle = '#888'; ctx.lineWidth = 2; R.roundRect(ctx, px+50, py+70, 200, 50, 8); ctx.stroke();
    ctx.fillStyle = '#a8402c'; R.font(ctx, 36, true);
    var stars = ''; for (var i=0; i<UI.devInput.length; i++) stars += '●';
    ctx.fillText(stars, DW/2, py+95);

    var keys = ['1','2','3','4','5','6','7','8','9','清空','0','确定'];
    UI.devPwdBtns = [];
    var kw = 60, kh = 40, gapX = 20, gapY = 15;
    var startX = px + (pw - (3*kw + 2*gapX))/2;
    var startY = py + 140;
    
    for (var k = 0; k < keys.length; k++) {
      var row = Math.floor(k / 3), col = k % 3;
      var kx = startX + col * (kw + gapX);
      var ky = startY + row * (kh + gapY);
      var isOk = keys[k] === '确定';
      var isClr = keys[k] === '清空';
      
      ctx.fillStyle = isOk ? '#c0392b' : (isClr ? '#7f8c8d' : '#ecf0f1');
      R.roundRect(ctx, kx, ky, kw, kh, 8); ctx.fill();
      ctx.strokeStyle = '#bdc3c7'; ctx.lineWidth = 1; R.roundRect(ctx, kx, ky, kw, kh, 8); ctx.stroke();
      
      ctx.fillStyle = (isOk || isClr) ? '#fff' : '#2c3e50';
      R.font(ctx, 22, true);
      ctx.fillText(keys[k], kx + kw/2, ky + kh/2);
      
      UI.devPwdBtns.push({ x: kx, y: ky, w: kw, h: kh, key: keys[k] });
    }
    ctx.restore();
  };

  UI.onDevPwdDown = function (x, y) {
    for (var i = 0; i < UI.devPwdBtns.length; i++) {
      var b = UI.devPwdBtns[i];
      if (R.inside(b, x, y)) {
        if (b.key === '清空') UI.devInput = '';
        else if (b.key === '确定') {
          if (UI.devInput === '1030') {
            UI.pwdInputOpen = false;
            UI.devPanelOpen = true;
            ZY.UI.toast('开发者模式已开启');
          } else {
            ZY.UI.toast('密码错误');
            UI.devInput = '';
          }
        } else {
          if (UI.devInput.length < 4) UI.devInput += b.key;
        }
        return;
      }
    }
  };

  // ---- 开发者面板 ----
  UI.drawDevPanel = function (ctx) {
    var G = ZY.G, DW = A.DW, DH = A.DH;
    if (!G) return;
    ctx.save();
    ctx.fillStyle = 'rgba(30,26,20,0.85)';
    R.roundRect(ctx, 20, DH/2 - 150, DW - 40, 300, 16); ctx.fill();
    ctx.strokeStyle = '#e8a23a'; ctx.lineWidth = 3; R.roundRect(ctx, 20, DH/2 - 150, DW - 40, 300, 16); ctx.stroke();

    R.font(ctx, 30, true); ctx.fillStyle = '#f2ead2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('开发者选项 (P1/P2通用)', DW/2, DH/2 - 110);

    var bw = (DW - 100)/2, bh = 50, by = DH/2 - 40, bx1 = 30, bx2 = DW/2 + 20;
    var funcs = [
      { id: 'money', label: '各加 100 馒头', x: bx1, y: by },
      { id: 'kill', label: '清空当前敌人', x: bx2, y: by },
      { id: 'heart', label: '各加满 3 颗心', x: bx1, y: by + 70 },
      { id: 'general', label: '各送一个武将', x: bx2, y: by + 70 }
    ];

    UI.devBtns = [];
    funcs.forEach(function(f){
      R.redButton(ctx, { x: f.x, y: f.y, w: bw, h: bh, label: f.label, fs: 24 });
      UI.devBtns.push({x: f.x, y: f.y, w: bw, h: bh, id: f.id});
    });

    UI.buttons.devClose = { x: DW/2 - 80, y: DH/2 + 100, w: 160, h: 40 };
    R.darkButton(ctx, { x: DW/2 - 80, y: DH/2 + 100, w: 160, h: 40, label: '关闭', fs: 24 });
    ctx.restore();
  };

  UI.onDevPanelDown = function (x, y) {
    var G = ZY.G;
    if (R.inside(UI.buttons.devClose, x, y)) { UI.devPanelOpen = false; return; }
    if (!G) return;

    UI.devBtns.forEach(function(b){
      if (R.inside(b, x, y)) {
        if (b.id === 'money') { G.p.mantou += 100; G.e.mantou += 100; ZY.UI.toast('已加馒头'); }
        if (b.id === 'kill') { if(ZY.Enemies.clearAll) ZY.Enemies.clearAll(); else ZY.Enemies.reset(); ZY.UI.toast('已清怪'); }
        if (b.id === 'heart') { G.p.hearts = 3; G.e.hearts = 3; ZY.UI.toast('已满血'); }
        if (b.id === 'general') {
          ['p', 'e'].forEach(function(side){
            var S = G[side];
            var pos = ZY.Map.buildOf(side)[0];
            if(pos) S.units[pos[0] + '_' + pos[1]] = ZY.Board.makeGeneralHalf('悟空', '悟', 0, null, 5, side);
          });
          ZY.UI.toast('已送满级武将');
        }
      }
    });
  };

  // ---- HUD ----
  UI.drawHUD = function (ctx) {
    var G = ZY.G, L = ZY.L, DW = A.DW;

    // 暂停墨团
    ctx.save(); ctx.fillStyle = 'rgba(40,34,26,0.9)'; ctx.beginPath(); ctx.ellipse(66, 48, 34, 26, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2ead2'; ctx.fillRect(56, 36, 7, 24); ctx.fillRect(70, 36, 7, 24); ctx.restore();
    UI.buttons.pause = { x: 30, y: 20, w: 74, h: 58 };

    // 馒头计数（P1 在底，P2 在顶）
    ctx.save(); ctx.strokeStyle = 'rgba(40,34,26,0.9)'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(44, 100); ctx.quadraticCurveTo(110, 92, 190, 100); ctx.stroke();
    R.bun(ctx, 70, 96, 22);
    R.font(ctx, 34, true); ctx.fillStyle = '#28221a'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(String(G.p.mantou), 104, 98);
    if (G.isPvp) {
      ctx.beginPath(); ctx.moveTo(44, L.mapY - 30); ctx.quadraticCurveTo(110, L.mapY - 38, 190, L.mapY - 30); ctx.stroke();
      R.bun(ctx, 70, L.mapY - 34, 22);
      ctx.fillText(String(G.e.mantou), 104, L.mapY - 32);
    }
    ctx.restore();

    // 关卡名
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    R.font(ctx, 44, true); ctx.fillStyle = '#8a3a28'; ctx.fillText(C.LEVEL_NAME, DW / 2, 44);
    ctx.fillStyle = 'rgba(40,34,26,0.88)'; R.roundRect(ctx, DW / 2 - 66, 66, 132, 40, 8); ctx.fill();
    ctx.fillStyle = '#f2ead2'; R.font(ctx, 26, true); ctx.fillText('第' + Math.max(1, G.wave) + '波', DW / 2, 87); ctx.restore();

    // 音效开关
    ctx.save(); R.font(ctx, 30, true); ctx.fillStyle = 'rgba(40,34,26,0.8)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ZY.sfxEnabled() ? '♪' : '×', DW - 46, 46); ctx.restore();
    UI.buttons.sound = { x: DW - 76, y: 20, w: 60, h: 52 };

    // 备战席（P1）
    ctx.save();
    R.hut(ctx, L.benchX - 62, L.benchY + 6, 74);
    for (var i = 0; i < C.ECON.benchSize; i++) {
      var p = ZY.Board.benchSlotCenter(i, 'p');
      ctx.fillStyle = '#f4f0e4'; R.roundRect(ctx, p.x - L.benchSlot / 2, p.y - L.benchSlot / 2, L.benchSlot, L.benchSlot, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(130,118,96,0.8)'; ctx.lineWidth = 2; R.roundRect(ctx, p.x - L.benchSlot / 2, p.y - L.benchSlot / 2, L.benchSlot, L.benchSlot, 8); ctx.stroke();
      var u = G.p.bench[i]; var dg = ZY.Board.dragging();
      if (u && !(dg && dg.moved && dg.side==='p' && dg.from.type === 'bench' && dg.from.idx === i)) ZY.Board.drawUnit(ctx, u, p.x, p.y, L.benchSlot - 10, 1);
    }
    ctx.restore();

    // 备战席（P2）
    if (G.isPvp) {
      ctx.save();
      for (var j = 0; j < C.ECON.benchSize; j++) {
        var p2 = ZY.Board.benchSlotCenter(j, 'e');
        ctx.fillStyle = '#f4f0e4'; R.roundRect(ctx, p2.x - L.benchSlot / 2, p2.y - L.benchSlot / 2, L.benchSlot, L.benchSlot, 8); ctx.fill();
        ctx.strokeStyle = 'rgba(130,118,96,0.8)'; ctx.lineWidth = 2; R.roundRect(ctx, p2.x - L.benchSlot / 2, p2.y - L.benchSlot / 2, L.benchSlot, L.benchSlot, 8); ctx.stroke();
        var u2 = G.e.bench[j]; var dg2 = ZY.Board.dragging();
        if (u2 && !(dg2 && dg2.moved && dg2.side==='e' && dg2.from.type === 'bench' && dg2.from.idx === j)) ZY.Board.drawUnit(ctx, u2, p2.x, p2.y, L.benchSlot - 10, 1);
      }
      ctx.restore();
    }

    // 征兵按钮
    if (G.isPvp) {
      UI.buttons.recruitP1 = { x: DW / 2 - 140, y: L.btnY, w: 280, h: 80, label: 'P1 征兵', fs: 32, bun: ZY.Board.recruitCost(G.p) };
      UI.buttons.recruitP1.disabled = G.p.mantou < UI.buttons.recruitP1.bun;
      R.redButton(ctx, UI.buttons.recruitP1);

      ctx.save(); ctx.translate(DW/2, 60); ctx.rotate(Math.PI); 
      R.redButton(ctx, { x: -140, y: -40, w: 280, h: 80, label: 'P2 征兵', fs: 32, bun: ZY.Board.recruitCost(G.e), disabled: G.e.mantou < ZY.Board.recruitCost(G.e) });
      ctx.restore();
      UI.buttons.recruitP2 = { x: DW/2 - 140, y: 20, w: 280, h: 80 };
    } else {
      var rb = UI.buttons.recruit = { x: DW / 2 - 140, y: L.btnY, w: 280, h: 96, label: '征兵', fs: 40, bun: ZY.Board.recruitCost(G.p) };
      rb.disabled = G.p.mantou < rb.bun;
      R.redButton(ctx, rb);
    }

    drawToasts(ctx);

    // 拖拽幽灵
    var d = ZY.Board.dragging();
    if (d && d.moved) {
      var pyOffset = d.side === 'p' ? -40 : 40;
      var alpha = 0.92;
      ctx.save();
      if (d.side === 'e') { ctx.translate(d.x, d.y + pyOffset); ctx.rotate(Math.PI); ZY.Board.drawUnit(ctx, d.unit, 0, 0, L.cell + 10, alpha); }
      else { ZY.Board.drawUnit(ctx, d.unit, d.x, d.y + pyOffset, L.cell + 10, alpha); }
      ctx.restore();

      if (d.unit.kind === 'shovel') {
        for (var uc = 0; uc < ZY.Map.COLS; uc++) {
          for (var ur = 0; ur < ZY.Map.ROWS; ur++) {
            if (ZY.Map.isUnlockable(uc, ur, d.side)) {
              var upc = ZY.Map.cellCenter(uc, ur);
              ctx.save(); ctx.strokeStyle = '#c9922e'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
              R.roundRect(ctx, upc.x - L.cell / 2 + 2, upc.y - L.cell / 2 + 2, L.cell - 4, L.cell - 4, 8); ctx.stroke(); ctx.restore();
            }
          }
        }
      } else {
        var cell = ZY.Map.buildCellAt(d.x, d.y + pyOffset, d.side);
        if (cell) {
          var k = cell.c + '_' + cell.r;
          var S = G[d.side]; var t = S.units[k];
          var ok = !t || ZY.Board.tryMerge(d.unit, t) || !(t.kind === 'g' && t.half != null);
          var pc = ZY.Map.cellCenter(cell.c, cell.r);
          ctx.save(); ctx.strokeStyle = ok ? '#c9922e' : 'rgba(160,60,40,0.8)'; ctx.lineWidth = 4;
          R.roundRect(ctx, pc.x - L.cell / 2 + 2, pc.y - L.cell / 2 + 2, L.cell - 4, L.cell - 4, 8); ctx.stroke(); ctx.restore();
        }
      }
    }
  };

  UI.drawOver = function (ctx, win) {
    var G = ZY.G, DW = A.DW, DH = A.DH;
    ctx.save(); ctx.fillStyle = win ? 'rgba(214,205,182,0.96)' : 'rgba(176,186,196,0.96)'; ctx.fillRect(0, 0, DW, DH);
    R.cloud(ctx, DW / 2, DH * 0.16, 340, 90, win ? '#b08a3e' : '#5a6068');
    R.font(ctx, 60, true); ctx.fillStyle = '#f5f0e2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(win ? '胜利' : '失败', DW / 2, DH * 0.16);
    R.scroll(ctx, DW / 2, DH * 0.32, 400, 110);
    var prog = ZY.Rank.load();
    R.font(ctx, 30, true); ctx.fillStyle = '#e8dfc8'; var maxed = ZY.Rank.isMaxed(prog);
    ctx.fillText(prog.rankName + (maxed ? '' : ' · ' + prog.stars + '/' + C.STARS_PER_RANK), DW / 2, DH * 0.32 - 26);
    for (var i = 0; i < C.STARS_PER_RANK; i++) R.star(ctx, DW / 2 - 128 + i * 64, DH * 0.32 + 18, 24, i < prog.stars);
    if (win && G.rankPromote && G.rankPromote.promoted) {
      ctx.fillStyle = '#e8c53a'; R.font(ctx, 28, true); ctx.fillText('晋升！' + G.rankPromote.newRankName, DW / 2, DH * 0.32 + 56);
    }
    var ay = DH * 0.5;
    ctx.fillStyle = 'rgba(200,200,205,0.6)'; ctx.beginPath(); ctx.ellipse(DW / 2, ay + 20, 220, 70, 0, 0, Math.PI * 2); ctx.fill();
    R.adou(ctx, DW / 2, ay, 84, Math.max(0, G.p.hearts), C.ECON.hearts, !win);
    if (!win) {
      var zs = [[-150, -20], [-90, 40], [90, 40], [150, -16], [0, 66]];
      for (var z = 0; z < zs.length; z++) R.mahjong(ctx, DW / 2 + zs[z][0], ay + zs[z][1], 52, '贼', {});
    }
    ctx.fillStyle = '#e8c53a'; ctx.beginPath(); ctx.arc(DW / 2 - 40, DH * 0.63, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6a10'; R.font(ctx, 24, true); ctx.fillText('刀', DW / 2 - 40, DH * 0.63 + 1);
    ctx.fillStyle = '#3a3126'; R.font(ctx, 40, true); ctx.textAlign = 'left'; ctx.fillText('X' + G.coinReward, DW / 2 - 4, DH * 0.63 + 2);
    ctx.restore();
    UI.buttons.again = { x: DW / 2 - 180, y: DH * 0.70, w: 360, h: 92, label: '再 战', fs: 38 };
    R.redButton(ctx, UI.buttons.again);
    UI.buttons.claim = { x: DW / 2 - 150, y: DH * 0.70 + 116, w: 300, h: 80, label: '领 取', fs: 32 };
    R.darkButton(ctx, UI.buttons.claim);
  };

  UI.drawPause = function (ctx) {
    var DW = A.DW, DH = A.DH;
    ctx.save(); ctx.fillStyle = 'rgba(30,26,20,0.6)'; ctx.fillRect(0, 0, DW, DH);
    R.font(ctx, 56, true); ctx.fillStyle = '#f2ead2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('暂停中', DW / 2, DH * 0.4); ctx.restore();
    UI.buttons.resume = { x: DW / 2 - 160, y: DH * 0.5, w: 320, h: 96, label: '继续', fs: 40 };
    R.redButton(ctx, UI.buttons.resume);
    UI.buttons.home = { x: DW / 2 - 160, y: DH * 0.5 + 120, w: 320, h: 96, label: '返回首页', fs: 40 };
    R.darkButton(ctx, UI.buttons.home);
  };

  // ---- 兵器库 ----
  UI.drawWeaponLib = function (ctx) {
    var DW = A.DW, DH = A.DH;
    var W = ZY.Weapon, C2 = C;
    R.paper(ctx, DW, DH);

    ctx.save();
    R.font(ctx, 48, true); ctx.fillStyle = '#8a3a28'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('兵器库', DW / 2, 60); ctx.restore();
    UI.buttons.wlibBack = { x: 20, y: 28, w: 110, h: 56, label: '返回', fs: 28 };
    R.darkButton(ctx, UI.buttons.wlibBack);

    UI.weaponSlots = [];
    var slotW = 108, slotH = 130, slotGap = 12;
    var slotsW = 5 * slotW + 4 * slotGap;
    var slotStartX = (DW - slotsW) / 2;
    var slotY = 110;
    ctx.save();
    R.font(ctx, 24, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var i = 0; i < C2.GENERAL_NAMES.length; i++) {
      var name = C2.GENERAL_NAMES[i];
      var sx = slotStartX + i * (slotW + slotGap);
      ctx.fillStyle = 'rgba(60,50,40,0.12)'; R.roundRect(ctx, sx, slotY, slotW, slotH, 10); ctx.fill();
      ctx.strokeStyle = '#8a6a40'; ctx.lineWidth = 2; R.roundRect(ctx, sx, slotY, slotW, slotH, 10); ctx.stroke();
      ctx.fillStyle = '#5a4a30'; R.font(ctx, 26, true); ctx.fillText(name, sx + slotW / 2, slotY + 22);
      
      var eq = W.equipped(name);
      if (eq) {
        var qCfg = C2.WEAPON_QUALITY[eq.quality];
        ctx.fillStyle = qCfg.color; R.roundRect(ctx, sx + 14, slotY + 42, slotW - 28, 40, 6); ctx.fill();
        ctx.fillStyle = '#fff'; R.font(ctx, 20, true); ctx.fillText(eq.name, sx + slotW / 2, slotY + 62);
        ctx.fillStyle = '#6a5c42'; R.font(ctx, 18, false); ctx.fillText('+' + eq.dmg + ' 攻击', sx + slotW / 2, slotY + 100);
        ctx.fillStyle = '#a04848'; R.font(ctx, 16, false); ctx.fillText('点击卸下', sx + slotW / 2, slotY + 118);
      } else {
        ctx.fillStyle = '#9a8a70'; R.font(ctx, 18, false);
        ctx.fillText('未装备', sx + slotW / 2, slotY + 70); ctx.fillText('拖武器到此', sx + slotW / 2, slotY + 100);
      }
      UI.weaponSlots.push({ x: sx, y: slotY, w: slotW, h: slotH, name: name });
    }
    ctx.restore();

    UI.weaponItems = [];
    UI.weaponCraftBtns = [];
    var listY = slotY + slotH + 24;
    var itemW = 160, itemH = 90, itemGap = 10;
    var perRow = Math.floor((DW - 32) / (itemW + itemGap));
    var rowY = listY;

    ctx.save();
    C2.WEAPON_QUALITY_ORDER.forEach(function (qkey) {
      var qCfg = C2.WEAPON_QUALITY[qkey];
      ctx.fillStyle = qCfg.color; R.font(ctx, 28, true); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText('● ' + qCfg.name + '（' + (qCfg.fragNeed > 0 ? qCfg.fragNeed + '碎片合成' : '成品掉落') + ' · 掉率' + (qCfg.drop * 100) + '%）', 24, rowY + 14);
      rowY += 34;
      
      var pool = C2.WEAPONS.filter(function (w) { return w.quality === qkey; });
      var col = 0;
      for (var wi = 0; wi < pool.length; wi++) {
        var wp = pool[wi];
        var owns = W.owns(wp.id);
        var fragN = W.fragCount(wp.id);
        var need = qCfg.fragNeed;
        var x = 24 + col * (itemW + itemGap);
        var y = rowY;
        
        if (owns) ctx.fillStyle = qCfg.color;
        else if (need > 0 && fragN > 0) ctx.fillStyle = 'rgba(120,110,90,0.25)';
        else ctx.fillStyle = 'rgba(120,110,90,0.12)';
        R.roundRect(ctx, x, y, itemW, itemH, 8); ctx.fill();
        
        ctx.strokeStyle = owns ? qCfg.color : 'rgba(80,70,60,0.4)';
        ctx.lineWidth = owns ? 2 : 1; R.roundRect(ctx, x, y, itemW, itemH, 8); ctx.stroke();
        
        ctx.fillStyle = owns ? '#fff' : (fragN > 0 ? '#5a4a30' : '#9a8a70');
        R.font(ctx, 22, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(wp.name, x + itemW / 2, y + 24);
        
        if (wp.owner) {
          ctx.fillStyle = owns ? '#fff' : '#9a8a70'; R.font(ctx, 16, false);
          ctx.fillText('【' + wp.owner + '专属】', x + itemW / 2, y + 46);
        }
        
        if (owns) {
          ctx.fillStyle = '#fff'; R.font(ctx, 18, true); ctx.fillText('+' + wp.dmg + ' 攻', x + itemW / 2, y + 70);
          UI.weaponItems.push({ x: x, y: y, w: itemW, h: itemH, wid: wp.id, kind: 'owned' });
        } else if (need > 0) {
          ctx.fillStyle = fragN > 0 ? '#5a4a30' : '#9a8a70'; R.font(ctx, 18, false);
          ctx.fillText(fragN + '/' + need + ' 碎片', x + itemW / 2, y + 70);
          if (fragN >= need) {
            var cbX = x + itemW / 2 - 40, cbY = y + itemH - 8;
            UI.weaponCraftBtns.push({ x: cbX, y: cbY - 26, w: 80, h: 24, wid: wp.id });
          }
        } else {
          ctx.fillStyle = '#9a8a70'; R.font(ctx, 16, false); ctx.fillText('未拥有', x + itemW / 2, y + 70);
        }
        col++;
        if (col >= perRow) { col = 0; rowY += itemH + 12; }
      }
      if (col > 0) rowY += itemH + 12;
      rowY += 8;
    });
    ctx.restore();

    ctx.save();
    UI.weaponCraftBtns.forEach(function (cb) {
      ctx.fillStyle = '#e8a23a'; R.roundRect(ctx, cb.x, cb.y, cb.w, cb.h, 6); ctx.fill();
      ctx.fillStyle = '#fff'; R.font(ctx, 18, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('合成', cb.x + cb.w / 2, cb.y + cb.h / 2);
    });
    ctx.restore();

    if (UI.weaponDrag) {
      var wd = C2.WEAPON_MAP[UI.weaponDrag.wid];
      var qC = C2.WEAPON_QUALITY[wd.quality];
      ctx.save(); ctx.globalAlpha = 0.85; ctx.fillStyle = qC.color;
      R.roundRect(ctx, UI.weaponDrag.x - 50, UI.weaponDrag.y - 22, 100, 44, 8); ctx.fill();
      ctx.fillStyle = '#fff'; R.font(ctx, 20, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(wd.name, UI.weaponDrag.x, UI.weaponDrag.y); ctx.restore();
    }
    drawToasts(ctx);
  };

  ZY.UI = UI;
})();