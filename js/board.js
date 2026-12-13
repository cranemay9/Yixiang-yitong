// 阵地与备战席
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var C = ZY.C, R = ZY.R, M_ = function () { return ZY.Map; };

  var B = {};
  var drag = null; 
  var selected = null; 

  B.newSide = function () {
    return {
      mantou: C.ECON.startMantou,
      recruitCount: 0,
      bench: new Array(C.ECON.benchSize).fill(null),
      units: {},           
      hearts: C.ECON.hearts,
      shakeT: 0
    };
  };

  B.reset = function () { drag = null; selected = null; };
  function key(c, r) { return c + '_' + r; }
  B.key = key;

  // ---- 单位 ----
  B.makeSoldier = function (ch, lv) { return { kind: 's', ch: ch, lv: lv || 1, cd: 0 }; };
  B.makeFrag = function (ch, lv) { return { kind: 'f', ch: ch, cd: 0, lv: lv || 0 }; };
  B.makeGeneral = function (name) { return { kind: 'g', name: name, ch: name, cd: 0 }; };
  B.makeShovel = function () { return { kind: 'shovel', ch: '铲', cd: 0 }; };

  ZY.unitStats = function (u) {
    if (u.kind === 's') {
      var s = C.SOLDIERS[u.ch]; var m = C.lvMul(u.lv);
      return { dmg: Math.round(s.dmg * m), itv: s.itv, range: s.range, soldier: true };
    }
    if (u.kind === 'g') {
      var g = C.GENERALS[u.name]; var glv = u.lv || 1;
      var weapon = null;
      if (ZY.Weapon && u.side === 'p') weapon = ZY.Weapon.equipped(u.name);
      var dmgMul = C.GEN_LV_DMG_MUL(glv);
      var dmg = Math.round(g.dmg * dmgMul);
      var shape = null;
      if (weapon) { dmg += weapon.dmg; shape = weapon.shape; }
      return {
        dmg: dmg, itv: g.itv * C.GEN_LV_ITV_MUL(glv),
        range: g.range, skill: g.skill, general: true, lv: glv,
        weapon: weapon, weaponShape: shape
      };
    }
    return { inert: true }; 
  };

  // ---- 征兵 ----
  B.recruitCost = function (S) { return C.ECON.recruitBase + S.recruitCount * C.ECON.recruitInc; };

  B.rollCard = function (S, luck) {
    luck = Math.max(0, Math.min(1, luck || 0));
    var wShovel = 4 * (1 - luck * 0.75);     
    var wFrag = 26 + luck * 6;               
    var wSoldier = 70;
    var totalW = wShovel + wFrag + wSoldier;
    var roll = Math.random() * totalW;
    var acc = 0;
    acc += wSoldier;
    if (roll < acc) return B.makeSoldier(C.SOLDIER_CHARS[(Math.random() * C.SOLDIER_CHARS.length) | 0], 1);
    acc += wShovel;
    if (roll < acc) return B.makeShovel();
    var own = {}; S.bench.forEach(function(u){if(u&&u.kind==='f')own[u.ch]=true;}); for(var k in S.units) if(S.units[k].kind==='f') own[S.units[k].ch]=true;
    var wants = []; for (var oc in own) { var pair = C.FRAG_MAP[oc][1]; if (!own[pair]) wants.push(pair); }
    var fc = (wants.length && Math.random() < (0.75 + luck * 0.20)) ? wants[(Math.random() * wants.length) | 0] : C.FRAG_CHARS[(Math.random() * C.FRAG_CHARS.length) | 0];
    return B.makeFrag(fc);
  };

  B.recruit = function (S, sideIsPlayer, luck) {
    var cost = B.recruitCost(S);
    if (S.mantou < cost) {
      if (sideIsPlayer) ZY.UI.toast('馒头不足');
      return false;
    }
    S.mantou -= cost; S.recruitCount++;
    for (var i = 0; i < C.ECON.benchSize; i++) S.bench[i] = B.rollCard(S, luck);
    if (sideIsPlayer) ZY.sfx('coin');
    return true;
  };

  B.useShovel = function (S, c, r, side) {
    if (!M_().isUnlockable(c, r, side)) { if(side==='p') ZY.UI.toast('该格不可解锁'); return false; }
    M_().unlockCell(c, r, side); ZY.UI.toast('已解锁新空地！'); ZY.sfx('merge'); return true;
  };

  B.tryMerge = function (a, b) {
    if (a.kind === 's' && b.kind === 's' && a.ch === b.ch && a.lv === b.lv && a.lv < C.MAX_LV) return B.makeSoldier(a.ch, a.lv + 1);
    return null;
  };

  B.fragPair = function (a, b) {
    if (a.kind !== 'f' || b.kind !== 'f') return null;
    var map = C.FRAG_MAP[a.ch];
    if (map && map[1] === b.ch) return { name: map[0], firstCh: a.ch, secondCh: b.ch };
    return null;
  };

  B.makeGeneralHalf = function (name, ch, half, pairedKey, lv, side) {
    return { kind: 'g', name: name, ch: ch, half: half, pairedKey: pairedKey, lv: lv || 1, side: side, cd: 0, attackT: 0 };
  };

  C.GEN_LV_DMG_MUL = function (lv) { return Math.pow(1.5, lv - 1); };
  C.GEN_LV_ITV_MUL = function (lv) { return Math.pow(0.85, lv - 1); };
  C.GEN_MAX_LV = 5;

  function findAdjFragPair(S, side, c, r, fragCh) {
    var neighbors = [[c-1,r],[c+1,r]];
    for (var i = 0; i < neighbors.length; i++) {
      var nc = neighbors[i][0], nr = neighbors[i][1];
      var nk = key(nc, nr);
      if (M_().cellType[nk] !== 'build_' + side) continue;
      var nu = S.units[nk];
      if (!nu || nu.kind !== 'f') continue;
      var pair = B.fragPair({ kind:'f', ch: fragCh }, nu);
      if (!pair) continue;
      var firstChar = pair.name[0];
      if (nc < c && nu.ch !== firstChar) continue; 
      if (nc > c && fragCh !== firstChar) continue;    
      return { neighborKey: nk, pair: pair };
    }
    return null;
  }

  function tryFormGeneralAdjacent(S, side, placeKey, placeCh, isPlayer, placeLv) {
    var cr = placeKey.split('_'); var c = +cr[0], r = +cr[1];
    var found = findAdjFragPair(S, side, c, r, placeCh);
    if (!found) return false;
    var pair = found.pair; var neighborU = S.units[found.neighborKey];
    var firstChar = pair.name[0];
    var keepLv = Math.max(placeLv || 0, neighborU.lv || 0, 1);
    S.units[found.neighborKey] = B.makeGeneralHalf(pair.name, neighborU.ch, (neighborU.ch === firstChar) ? 0 : 1, placeKey, keepLv, side);
    S.units[placeKey] = B.makeGeneralHalf(pair.name, placeCh, (placeCh === firstChar) ? 0 : 1, found.neighborKey, keepLv, side);
    var p = M_().cellCenter(c, r);
    afterMerge(S, S.units[placeKey], p.x, p.y, isPlayer);
    return true;
  }
  B.tryFormGeneralAdjacent = tryFormGeneralAdjacent;

  function unlinkGeneral(S, halfKey) {
    var u = S.units[halfKey];
    if (!u || u.kind !== 'g' || u.half == null) return;
    var pk = u.pairedKey;
    if (pk && S.units[pk] && S.units[pk].kind === 'g' && S.units[pk].name === u.name) S.units[pk] = B.makeFrag(S.units[pk].ch, S.units[pk].lv || 1);
  }

  function tryUpgradeGeneral(S, d, targetKey) {
    var target = S.units[targetKey];
    if (!target || target.kind !== 'g' || target.half == null) return false;
    if (d.unit.kind !== 'f') return false;
    if (target.name.indexOf(d.unit.ch) < 0) return false;
    if ((target.lv || 1) >= C.GEN_MAX_LV) { ZY.UI.toast(target.name + '已满级'); return false; }
    var newLv = (target.lv || 1) + 1;
    target.lv = newLv; var pk = target.pairedKey;
    if (pk && S.units[pk] && S.units[pk].kind === 'g') S.units[pk].lv = newLv;
    if (d.from.type === 'bench') S.bench[d.from.idx] = null;
    else delete S.units[d.from.key];
    var cr = targetKey.split('_'); var p = M_().cellCenter(+cr[0], +cr[1]);
    ZY.Battle.fx('summon', p.x, p.y);
    ZY.Battle.fx('text', p.x, p.y - 70, target.name + ' Lv.' + newLv + '！', '#b8860b');
    ZY.sfx('summon'); ZY.adapter.vibrate();
    return true;
  }

  function afterMerge(S, merged, x, y, isPlayer) {
    if (merged.kind === 'g') {
      ZY.Battle.fx('summon', x, y);
      ZY.Battle.fx('text', x, y - 70, merged.name + '·觉醒！', '#b8860b');
      if (isPlayer) { ZY.sfx('summon'); ZY.adapter.vibrate(); }
    } else {
      ZY.Battle.fx('ink', x, y);
      if (isPlayer) ZY.sfx('merge');
    }
  }

  // ---- 玩家拖拽 ----
  function benchSlotAt(x, y, side) {
    var L = ZY.L;
    var by = side === 'p' ? L.benchY : (L.mapY - 66);
    if (y < by - L.benchSlot / 2 - 8 || y > by + L.benchSlot / 2 + 8) return -1;
    for (var i = 0; i < C.ECON.benchSize; i++) {
      var sx = L.benchX + i * (L.benchSlot + L.benchGap) + L.benchSlot / 2;
      if (Math.abs(x - sx) <= L.benchSlot / 2 + L.benchGap / 2) return i;
    }
    return -1;
  }
  B.benchSlotCenter = function (i, side) {
    var L = ZY.L;
    var by = (side === 'e') ? (L.mapY - 66) : L.benchY;
    return { x: L.benchX + i * (L.benchSlot + L.benchGap) + L.benchSlot / 2, y: by };
  };

  B.onDown = function (x, y, side) {
    var G = ZY.G, Map = M_();
    var S = G[side];
    var bi = benchSlotAt(x, y, side);
    if (bi >= 0 && S.bench[bi]) {
      var bu = S.bench[bi];
      if (bu.attackT) bu.attackT = 0;
      drag = { side: side, from: { type: 'bench', idx: bi }, unit: S.bench[bi], x: x, y: y, downX: x, downY: y, moved: false };
      selected = { side: side, key: 'bench_' + bi };
      return true;
    }
    var cell = Map.cellAt(x, y);
    if (cell) {
      var k = key(cell.c, cell.r);
      if (Map.cellType[k] === 'build_' + side && S.units[k]) {
        var u = S.units[k];
        if (u.attackT) u.attackT = 0;
        if (u.pairedKey && S.units[u.pairedKey] && S.units[u.pairedKey].attackT) S.units[u.pairedKey].attackT = 0;
        var d = { side: side, from: { type: 'cell', key: k }, unit: u, x: x, y: y, downX: x, downY: y, moved: false };
        if (u.kind === 'g' && u.half != null && u.pairedKey && S.units[u.pairedKey]) {
          d.wasHalf = true; d.pairKey = u.pairedKey; d.origUnit = u;
        }
        drag = d;
        selected = { side: side, key: k };
        return true;
      }
    }
    selected = null;
    return false;
  };

  B.onMove = function (x, y) {
    if (!drag) return false;
    if (!drag.moved) {
      var dx0 = x - drag.downX, dy0 = y - drag.downY;
      if (dx0 * dx0 + dy0 * dy0 < 64) return true;
      drag.moved = true;
      selected = null;
      if (drag.wasHalf && !drag.split) {
        var S = ZY.G[drag.side];
        var pairU = S.units[drag.pairKey];
        var keepLv = (drag.unit.lv || 1);
        S.units[drag.pairKey] = B.makeFrag(pairU.ch, keepLv);
        drag.unit = B.makeFrag(drag.unit.ch, keepLv);
        delete S.units[drag.from.key];
        drag.split = true;
      }
    }
    drag.x = x; drag.y = y;
    return true;
  };

  B.onUp = function (x, y) {
    if (!drag) return false;
    var G = ZY.G, Map = M_();
    var side = drag.side;
    var S = G[side];
    var d = drag;
    drag = null;

    if (!d.moved) { selected = null; return true; }
    var py = side === 'p' ? (y - 40) : (y + 40); 
    var bi = benchSlotAt(x, y, side);
    var cell = Map.buildCellAt(x, py, side) || Map.cellAt(x, py);
    var ck = cell ? key(cell.c, cell.r) : null;
    var isBuild = ck && Map.cellType[ck] === 'build_' + side;

    if (d.unit.kind === 'shovel') {
      var cellAny = Map.cellAt(x, py) || Map.cellAt(x, y);
      if (cellAny && Map.isUnlockable(cellAny.c, cellAny.r, side)) {
        if (B.useShovel(S, cellAny.c, cellAny.r, side)) {
          if (d.from.type === 'bench') S.bench[d.from.idx] = null;
          else delete S.units[d.from.key];
          return true;
        }
      }
      return true;
    }

    if (d.from.type === 'bench') {
      if (bi >= 0 && bi !== d.from.idx) {
        var tb = S.bench[bi];
        if (tb) {
          var mb = B.tryMerge(d.unit, tb);
          if (mb) {
            S.bench[bi] = mb; S.bench[d.from.idx] = null;
            var bpb = B.benchSlotCenter(bi, side); afterMerge(S, mb, bpb.x, bpb.y, side === 'p');
            return true;
          }
        }
        var tmp = S.bench[bi]; S.bench[bi] = d.unit; S.bench[d.from.idx] = tmp; return true;
      }
      if (isBuild) {
        var target = S.units[ck];
        if (!target) {
          if (d.unit.kind === 'f' && tryFormGeneralAdjacent(S, side, ck, d.unit.ch, side === 'p', d.unit.lv)) {
            S.bench[d.from.idx] = null; if(side==='p')ZY.sfx('click'); return true;
          }
          S.units[ck] = d.unit; S.bench[d.from.idx] = null; if(side==='p')ZY.sfx('click'); return true;
        }
        if (d.unit.kind === 'f' && target.kind === 'g' && target.half != null) {
          if (tryUpgradeGeneral(S, d, ck)) return true;
        }
        var merged = B.tryMerge(d.unit, target);
        if (merged) {
          S.units[ck] = merged; S.bench[d.from.idx] = null;
          var p = Map.cellCenter(cell.c, cell.r); afterMerge(S, merged, p.x, p.y, side === 'p');
          return true;
        }
        if (!(d.unit.kind==='g'&&d.unit.half!=null) && !(target.kind==='g'&&target.half!=null)) {
          S.units[ck] = d.unit; S.bench[d.from.idx] = target;
          if (d.unit.kind === 'f' && tryFormGeneralAdjacent(S, side, ck, d.unit.ch, side === 'p', d.unit.lv)) return true;
        }
        return true;
      }
      return true;
    }

    if (bi >= 0) {
      if (!S.bench[bi]) { S.bench[bi] = d.unit; delete S.units[d.from.key]; return true; }
      var m2 = B.tryMerge(d.unit, S.bench[bi]);
      if (m2) {
        S.bench[bi] = m2; delete S.units[d.from.key];
        var bp = B.benchSlotCenter(bi, side); afterMerge(S, m2, bp.x, bp.y, side === 'p');
        return true;
      }
      var tmpB = S.bench[bi]; S.bench[bi] = d.unit; S.units[d.from.key] = tmpB; return true;
    }
    if (isBuild && ck !== d.from.key) {
      var t2 = S.units[ck];
      if (!t2) {
        if (d.unit.kind === 'f' && tryFormGeneralAdjacent(S, side, ck, d.unit.ch, side === 'p', d.unit.lv)) {
          delete S.units[d.from.key]; if(side==='p')ZY.sfx('click'); return true;
        }
        S.units[ck] = d.unit; delete S.units[d.from.key]; return true;
      }
      if (d.unit.kind === 'f' && t2.kind === 'g' && t2.half != null) {
        if (tryUpgradeGeneral(S, d, ck)) return true;
      }
      var m3 = B.tryMerge(d.unit, t2);
      if (m3) {
         S.units[ck] = m3; delete S.units[d.from.key];
         var p3 = Map.cellCenter(cell.c, cell.r); afterMerge(S, m3, p3.x, p3.y, side === 'p');
         return true;
      }
      S.units[d.from.key] = t2; S.units[ck] = d.unit;
      if (d.unit.kind === 'f' && tryFormGeneralAdjacent(S, side, ck, d.unit.ch, side === 'p', d.unit.lv)) return true;
      if (t2.kind === 'f' && tryFormGeneralAdjacent(S, side, d.from.key, t2.ch, side === 'p', t2.lv)) return true;
      return true;
    }
    if (d.wasHalf && d.split) S.units[d.from.key] = d.unit;
    return true;
  };

  B.dragging = function () { return drag; };
  B.selected = function () { return selected; };
  B.clearSelected = function () { selected = null; };

  B.eachUnit = function (S, fn) {
    for (var k in S.units) { var cr = k.split('_'); fn(S.units[k], +cr[0], +cr[1], k); }
  };

  B.drawUnit = function (ctx, u, x, y, size, alpha) {
    var opt = { alpha: alpha };
    if (u.kind === 's') { opt.lv = u.lv; }
    if (u.kind === 'f') { opt.gold = true; }
    if (u.kind === 'g') { opt.gold = true; opt.hl = true; }
    var isHalf = u.kind === 'g' && u.half != null;
    var ch = isHalf ? u.ch : (u.kind === 'g' ? u.name : u.ch);
    if ((u.kind === 's' || u.kind === 'g') && u.attackT && u.attackT > 0) {
      ctx.save(); ctx.globalAlpha = alpha != null ? alpha : 1;
      var morphCh = (u.kind === 'g' && u.half != null) ? u.ch : (u.kind === 'g' ? u.name : ch);
      var morphed = R.morphTile(ctx, x, y, size, morphCh, u.kind, u.attackT);
      ctx.restore(); if (morphed) return;
    }
    if (isHalf) {
      ctx.save(); ctx.globalAlpha = alpha != null ? alpha : 1;
      R.mahjong(ctx, x, y, size, '', opt);
      ctx.fillStyle = u.half === 0 ? '#fbe9b8' : '#f4d98a';
      R.roundRect(ctx, x - size/2, y - size/2, size, size * 0.96, size * 0.12); ctx.fill();
      ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2; R.roundRect(ctx, x - size/2, y - size/2, size, size * 0.96, size * 0.12); ctx.stroke();
      ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 3; ctx.beginPath();
      if (u.half === 0) { ctx.moveTo(x + size/2 - 2, y - size/2 + 4); ctx.lineTo(x + size/2 - 2, y + size/2 - 4); }
      else { ctx.moveTo(x - size/2 + 2, y - size/2 + 4); ctx.lineTo(x - size/2 + 2, y + size/2 - 4); }
      ctx.stroke();
      ctx.fillStyle = '#7a2a1a'; R.font(ctx, size * 0.55, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ch, x, y - size * 0.02);
      if ((u.lv || 1) > 1) {
        ctx.fillStyle = '#b8860b'; R.font(ctx, size * 0.2, true); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText('Lv' + u.lv, x - size / 2 + 4, y - size / 2 + 2);
      }
      ctx.restore();
    } else if (u.kind === 'shovel') {
      ctx.save(); ctx.globalAlpha = alpha != null ? alpha : 1; R.shovelTile(ctx, x, y, size, {}); ctx.restore();
    } else if (u.kind === 'g') {
      ctx.save(); ctx.globalAlpha = alpha != null ? alpha : 1;
      R.mahjong(ctx, x, y, size, '', opt);
      ctx.fillStyle = '#b8860b'; R.font(ctx, size * 0.4, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(ch[0], x, y - size * 0.2); ctx.fillText(ch[1], x, y + size * 0.22);
      ctx.restore();
    } else {
      R.mahjong(ctx, x, y, size, ch, opt);
    }
  };

  ZY.Board = B;
})();