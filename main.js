// ==UserScript==
// @name         GeoFS 737NG Overhead Panel
// @namespace    https://github.com/TurboTraktor24/geofs-737ng-startup
// @version      0.2.0
// @description  Image-based 737 NG overhead panel: cold & dark startup and shutdown
// @match        https://www.geo-fs.com/geofs.php*
// @match        https://geo-fs.com/geofs.php*
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const BASE = 'https://raw.githubusercontent.com/TurboTraktor24/geofs-737ng-startup/main/images/';
  const SHOW_HOTSPOTS = false; // true = show the clickable area (for testing)

  // Switch positions on the 1700 x 1000 images
  const P = {
    bat: [43, 215], yaw: [215, 215], grd: [343, 215], irsL: [537, 142], irsR: [762, 142],
    gen1: [488, 446], apuGenL: [574, 446], apuGenR: [726, 446], gen2: [812, 446],
    ctrL: [173, 535], ctrR: [262, 535], lAft: [55, 762], lFwd: [147, 762], rFwd: [299, 762], rAft: [388, 762],
    eng1: [928, 370], elec2: [1012, 370], elec1: [1087, 370], eng2: [1170, 370],
    lSide: [1331, 205], lWin: [1408, 205], rWin: [1531, 205], rSide: [1608, 205],
    probeA: [1430, 284], probeB: [1510, 284],
    lPack: [1330, 482], isol: [1464, 513], rPack: [1596, 480],
    bleed1: [1330, 728], apuBleed: [1437, 730], bleed2: [1597, 725],
    noSmoke: [191, 932], belt: [343, 932], apu: [471, 917],
    startL: [643, 940], startR: [1015, 940], fuelL: [1191, 915], fuelR: [1325, 915], exit: [1470, 930]
  };

  // Each step: 'image>switch'  = tap the switch on this image to get the next one
  //            'image~seconds~text' = locked, changes by itself
  //            'image>switch~seconds~text' = locked for a while, then tap
  //            'image>connect' / 'image>disconnect' = waits for the menu
  const common = (s) => [
    `G01a${s}>irsR`, `G01b${s}>exit`, `G02a${s}>noSmoke`, `G02b${s}>lSide`,
    `G03a${s}>lWin`, `G03b${s}>rWin`, `G03c${s}>rSide`, `G03d${s}~10~IRS ALIGNING…`,
    `G04${s}>yaw`, `G05${s}>belt`
  ];

  const APU_START = [
    '00>bat', 'A01>lAft', 'A02>apu', 'A03~8~APU STARTING…', 'A04>apuGenL', 'A05>apuGenR', 'A06>irsL',
    ...common(''),
    'G05b>lFwd', 'G06a>rFwd', 'G06b>rAft', 'G06c>ctrL', 'G06d>ctrR', 'G06e>elec2',
    'G07a>elec1', 'G07b>eng1', 'G08a>eng2', 'G08b>isol'
  ];

  const EXT_START = [
    '00>bat', 'E01>connect', 'E02>grd', 'E03>irsL',
    ...common('-E'),
    'G05b-E>lAft', 'G06a-E>lFwd', 'G06b-E>rFwd', 'G06c-E>rAft', 'G06d-E>ctrL', 'G06e-E>ctrR', 'G06f-E>elec2',
    'G07a-E>elec1', 'G07b-E>eng1', 'G08a-E>eng2', 'G08b-E>apu', 'G08c-E~8~APU STARTING…',
    'G08d-E>apuGenL', 'G08e-E>apuGenR', 'G08f-E>disconnect', 'G08g-E>isol'
  ];

  const ENGINES = [
    'G10>bleed1', 'G11a>apuBleed', 'G11b>bleed2', 'G11c>startR',
    'G12 & G13>fuelR~6~ENGINE 2: WAIT FOR 25% N2…', 'G14~15', 'G15>startL',
    'G16 & G17>fuelL~6~ENGINE 1: WAIT FOR 25% N2…', 'G18~15', 'G19>gen1',
    'G20a>gen2', 'G20b>probeA', 'G21a>probeB', 'G21b>apuBleed', 'G22>lPack', 'G23a>rPack',
    'G23b>isol', 'G24>apu', 'G25>startL', 'G26a>startR', 'G26b>startL'
  ];

  const SHUTDOWN = [
    'S01a>startR', 'S01b>apu', 'S02~8~APU STARTING…', 'S02b>apuGenL', 'S03a>apuGenR', 'S03b>apuBleed',
    'S04a>isol', 'S04b>fuelL', 'S05a>fuelR', 'S05b>belt', 'S06a>probeA', 'S06b>probeB', 'S06c>elec2',
    'S07a>elec1', 'S07b>ctrL', 'S08a>ctrR', 'S08b>lFwd', 'S08c>rFwd', 'S08d>rAft'
  ];

  const FULL = [
    'S08e>irsL', 'F01a>irsR', 'F01b>exit', 'F02a>noSmoke', 'F02b>lSide',
    'F03a>lWin', 'F03b>rWin', 'F03c>rSide', 'F03d>lPack', 'F04a>rPack', 'F04b>apuBleed',
    'F04c>eng1', 'F04d>eng2', 'F04e>bleed1', 'F04f>bleed2', 'F04g>isol', 'F04h>apuGenL',
    'F05a>apuGenR', 'F05b>lAft', 'F06>apu', 'F07>bat~6~APU SHUTTING DOWN…', 'F08'
  ];

  function parse(str) {
    const [head, secs, text] = str.split('~');
    const [img, action] = head.split('>');
    return { img, action, secs: Number(secs) || 0, text: text || '' };
  }

  let route, steps, index, locked, timer, shutdownType;

  // ---------- Window ----------
  const style = document.createElement('style');
  style.textContent = `
    #b737-open.floating{position:fixed;left:10px;bottom:60px;z-index:100000;padding:8px 12px;cursor:pointer}
    #b737{position:fixed;left:50%;top:10px;transform:translateX(-50%);width:min(1500px,96vw,calc((100vh - 140px) * 1.7));z-index:100001;
      background:#222;color:#fff;font:14px sans-serif;box-shadow:0 4px 20px #0008;user-select:none}
    #b737 .bar{display:flex;gap:8px;align-items:center;padding:6px;cursor:move}
    #b737 button{cursor:pointer;padding:4px 10px}
    #b737 .view{position:relative;aspect-ratio:17/10}
    #b737 img{width:100%;height:100%;display:block}
    #b737 .hit{position:absolute;width:5%;height:8.5%;transform:translate(-50%,-50%);cursor:pointer}
    #b737 .status{height:22px;line-height:22px;text-align:center;color:#ffb01a}
    #b737 .choice{position:absolute;inset:0;background:#000c;display:flex;gap:20px;align-items:center;justify-content:center}
    #b737 [hidden]{display:none!important}
    #b737,#b737 *{cursor:default!important}`;
  document.head.appendChild(style);

  const openBtn = document.createElement('button');
  openBtn.id = 'b737-open';
  openBtn.textContent = '737 OVERHEAD';
  openBtn.className = 'floating';

  const win = document.createElement('div');
  win.id = 'b737';
  win.hidden = true;
  win.innerHTML = `
    <div class="bar">
      <b style="flex:1">737 NG OVERHEAD</b>
      <button data-a="connect">CONNECT EXT PWR</button>
      <button data-a="disconnect">DISCONNECT EXT PWR</button>
      <button data-a="close">✕</button>
    </div>
    <div class="view"><img alt=""><div class="hit"></div><div class="choice"></div></div>
    <div class="status"></div>`;
  document.body.append(openBtn, win);

  const $ = (s) => win.querySelector(s);
  const img = $('img'), hit = $('.hit'), choice = $('.choice'), status = $('.status');
  if (SHOW_HOTSPOTS) hit.style.outline = '2px solid red';

  const url = (name) => BASE + encodeURIComponent(name) + '.png';

  function ask(options) {
    choice.innerHTML = '';
    for (const [label, fn] of options) {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = () => { choice.hidden = true; fn(); };
      choice.appendChild(b);
    }
    choice.hidden = false;
  }

  function show() {
    clearTimeout(timer);
    const step = steps[index];
    img.src = url(step.img);
    steps.slice(index + 1, index + 4).forEach((s) => { new Image().src = url(s.img); });

    locked = step.secs > 0;
    status.textContent = step.text;
    const needsMenu = step.action === 'connect' || step.action === 'disconnect';
    if (needsMenu) status.textContent = step.action.toUpperCase() + ' EXTERNAL POWER';

    const pos = P[step.action];
    hit.hidden = locked || !pos;
    if (pos) {
      hit.style.left = pos[0] / 17 + '%';
      hit.style.top = pos[1] / 10 + '%';
    }

    if (locked) {
      timer = setTimeout(() => {
        if (!step.action) return next();
        locked = false;
        status.textContent = '';
        hit.hidden = false;
      }, step.secs * 1000);
    }

    // Choose shutdown type when the startup is complete
    if (step.img === 'G26b' && !shutdownType) {
      hit.hidden = true;
      const pick = (type) => () => {
        shutdownType = type;
        steps = steps.slice(0, index + 1).concat(SHUTDOWN.map(parse),
          type === 'full' ? FULL.map(parse) : [parse('S08e')]);
        hit.hidden = false;
        status.textContent = '';
      };
      const btn = document.createElement('button');
      btn.textContent = 'SHUTDOWN…';
      status.textContent = 'READY TO TAXI ';
      btn.onclick = () => ask([['FULL SHUTDOWN', pick('full')], ['SHORT TURNAROUND', pick('short')]]);
      status.appendChild(btn);
    }

    if (step.img === 'F08' || (step.img === 'S08e' && shutdownType === 'short')) {
      status.textContent = step.img === 'F08' ? 'SHUTDOWN COMPLETE ' : 'TURNAROUND COMPLETE ';
      const btn = document.createElement('button');
      btn.textContent = 'RESET PANEL';
      btn.onclick = reset;
      status.appendChild(btn);
    }
  }

  function next() {
    if (index < steps.length - 1) { index++; show(); }
  }

  function start(chosen) {
    route = chosen;
    steps = (route === 'apu' ? APU_START : EXT_START).concat(ENGINES.slice(0, -1), 'G26b>startL').map(parse);
    index = 0;
    show();
  }

  function reset() {
    clearTimeout(timer);
    route = steps = shutdownType = null;
    index = 0;
    img.src = url('00');
    hit.hidden = true;
    status.textContent = '';
    ask([['START WITH APU', () => start('apu')], ['START WITH EXT PWR', () => start('ext')]]);
  }

  hit.onclick = () => { if (!locked) next(); };
  openBtn.onclick = () => { win.hidden = !win.hidden; };
  win.querySelectorAll('[data-a]').forEach((b) => {
    b.onclick = () => {
      if (b.dataset.a === 'close') win.hidden = true;
      else if (steps && steps[index].action === b.dataset.a) next();
    };
  });

  // Drag the window by its top bar
  $('.bar').onmousedown = (e) => {
    if (e.target.tagName === 'BUTTON') return;
    const r = win.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = (m) => {
      win.style.transform = 'none';
      win.style.left = m.clientX - dx + 'px';
      win.style.top = m.clientY - dy + 'px';
    };
    const up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); };
    addEventListener('mousemove', move);
    addEventListener('mouseup', up);
  };

  // Move the button into the GeoFS bottom menu bar as soon as it exists
  function placeButton() {
    const bar = document.querySelector('.geofs-ui-bottom');
    if (!bar || openBtn.parentNode === bar) return;
    openBtn.className = 'mdl-button mdl-js-button geofs-f-standard-ui';
    bar.appendChild(openBtn);
  }
  placeButton();
  setInterval(placeButton, 2000);

  // Reset when the aircraft is changed (a page reload resets by itself)
  let aircraftId;
  setInterval(() => {
    const id = window.geofs?.aircraft?.instance?.id;
    if (id === undefined) return;
    if (aircraftId !== undefined && id !== aircraftId) reset();
    aircraftId = id;
  }, 2000);

  reset();
})();
