// ==UserScript==
// @name         GeoFS 737NG Overhead Panel
// @namespace    https://github.com/TurboTraktor24/geofs-737ng-startup
// @version      1.4.1
// @description  Image-based 737 NG overhead panel: cold & dark startup and shutdown
// @match        https://www.geo-fs.com/geofs.php*
// @match        https://geo-fs.com/geofs.php*
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // Only one copy may run, even if the script is installed twice
  if (window.b737Loaded || document.getElementById('b737-open')) {
    console.warn('[737] The add-on is already running. Remove the extra copy in Tampermonkey.');
    return;
  }
  window.b737Loaded = true;

  const BASE = 'https://raw.githubusercontent.com/TurboTraktor24/geofs-737ng-startup/main/webp/';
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
    'G12>fuelR~6~ENGINE 2: WAIT FOR 25% N2…', 'G14~15', 'G15>startL',
    'G16>fuelL~6~ENGINE 1: WAIT FOR 25% N2…', 'G18~15', 'G19>gen1',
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

  // ---------- Engines (0 = left, 1 = right) ----------
  const ENGINE_EVENTS = { G14: ['startEngines', 1], G18: ['startEngines', 0], S05a: ['stopEngines', 0], S05b: ['stopEngines', 1] };

  const aircraft = () => window.geofs?.aircraft?.instance;

  // Engines are never stopped unless the aircraft is on the ground
  function engine(command, i) {
    const a = aircraft();
    if (!a || (command === 'stopEngines' && !a.groundContact)) return;
    try {
      a[command](i);
      console.log('[737]', command, i ?? 'all');
    } catch (error) {
      console.error('[737]', command, error);
    }
  }

  // ---------- Checklist: [text, image where the item is complete] ----------
  const BEFORE = [['Navigation system (IRS) – NAV', 'G01b'], ['Emergency exit lights – ARMED', 'G02a'],
    ['No smoking sign – AUTO', 'G02b'], ['Window heating – ON', 'G03d']];
  const BOARDING = ['DURING BOARDING', [['Navigation system – finished aligning', 'G04'], ['Yaw damper – ON', 'G05']]];
  const AIR = [['Air crossover (isolation valve) – OPEN', 'G10'], ['Air supply (bleeds 1, APU, 2) – ON', 'G11c']];
  const HYD = [['Electric hydraulic pumps – ON', 'G07b'], ['Engine hydraulic pumps – ON', 'G08b']];
  const START = {
    apu: [['BEFORE BOARDING', [['Battery – ON', 'A01'], ['L AFT fuel pump – ON', 'A02'], ['APU – START', 'A04'],
      ['APU generators – ON', 'A06'], ...BEFORE]], BOARDING,
      ['AFTER BOARDING', [['Seatbelt sign – ON', 'G05b'], ['All fuel pumps – ON', 'G06e'], ...HYD, ...AIR]]],
    ext: [['BEFORE BOARDING', [['Battery – ON', 'E01'], ['External power – CONNECT (Ground tab)', 'E02'],
      ['GRD PWR – ON', 'E03'], ...BEFORE]], BOARDING,
      ['AFTER BOARDING', [['Seatbelt sign – ON', 'G05b'], ['All fuel pumps – ON', 'G06f'], ...HYD,
        ['APU – START', 'G08d'], ['APU generators – ON', 'G08f'], ['External power – DISCONNECT', 'G08g'], ...AIR]]]
  };
  const AFTER = [
    ['ENGINE START', [['Engine 2 start switch – GRD', 'G12'], ['Fuel control R – IDLE', 'G14'],
      ['Engine 2 – wait until running', 'G15'], ['Engine 1 start switch – GRD', 'G16'],
      ['Fuel control L – IDLE', 'G18'], ['Engine 1 – wait until running', 'G19']]],
    ['AFTER START', [['Engine generators (GEN 1 + 2) – ON', 'G20b'], ['Probe heat – ON', 'G21b'], ['APU bleed – OFF', 'G22'],
      ['Air conditioning (packs) – AUTO', 'G23b'], ['Isolation valve – CLOSE', 'G24'], ['APU – OFF', 'G25'], ['Engine start – CONT', 'G26b']]]
  ];
  const DOWN = [
    ['BEFORE ARRIVAL', [['Engine start – OFF', 'S01b'], ['APU – START', 'S02b'], ['APU generators – ON', 'S03b']]],
    ['PARKING', [['APU bleed ON, isolation OPEN', 'S04b'], ['Fuel control L + R – CUTOFF', 'S05b']]],
    ['DEBOARDING', [['Seatbelt + probe heat – OFF', 'S06c'], ['ELEC hydraulic pumps – OFF', 'S07b'],
      ['Fuel pumps (not L AFT) – OFF', 'S08e']]]
  ];
  const SECURE = ['SECURE AIRCRAFT', [['IRS – OFF', 'F01b'], ['Exit lights + no smoking – OFF', 'F02b'],
    ['Window heat – OFF', 'F03d'], ['Packs + APU bleed – OFF', 'F04c'], ['ENG pumps, bleeds, isolation – OFF', 'F04h'],
    ['APU generators – OFF', 'F05b'], ['L AFT fuel pump – OFF', 'F06'], ['APU – OFF', 'F07'], ['Battery – OFF', 'F08']]];

  let route, steps, index, locked, timer, shutdownType;

  // ---------- Beginner help: [name, where to find it, what it does] ----------
  const HELP = {
    bat: ['BAT (battery)', 'Top left corner, the left switch.', 'Gives the aircraft its first power so the panel wakes up.'],
    yaw: ['YAW DAMPER', 'Top left, the middle switch under the YAW DAMPER light.', 'Stops the tail from swaying from side to side.'],
    grd: ['GRD PWR (ground power)', 'Top left, the right switch under AVAIL.', 'Takes electricity from the ground cable.'],
    irsL: ['Left IRS knob', 'Top, second column, the left white knob.', 'The navigation system. It needs time to find out where the aircraft is.'],
    irsR: ['Right IRS knob', 'Top, second column, the right white knob.', 'The second navigation system.'],
    gen1: ['GEN 1', 'Under BUS TRANS, the switch furthest LEFT.', 'Lets the left engine make electricity.'],
    apuGenL: ['Left APU GEN', 'Under BUS TRANS, second switch from the left.', 'Connects the APU (a small engine in the tail) to the electrical system.'],
    apuGenR: ['Right APU GEN', 'Under BUS TRANS, third switch from the left.', 'Connects the APU to the right side.'],
    gen2: ['GEN 2', 'Under BUS TRANS, the switch furthest RIGHT.', 'Lets the right engine make electricity.'],
    ctrL: ['Center tank pump L', 'Fuel area on the left, upper pair, left switch.', 'Pumps fuel from the middle tank.'],
    ctrR: ['Center tank pump R', 'Fuel area on the left, upper pair, right switch.', 'Pumps fuel from the middle tank.'],
    lAft: ['L AFT fuel pump', 'Bottom of the fuel area, first switch from the left.', 'Pumps fuel from the left wing. It also feeds the APU.'],
    lFwd: ['L FWD fuel pump', 'Bottom of the fuel area, second switch from the left.', 'Pumps fuel from the left wing.'],
    rFwd: ['R FWD fuel pump', 'Bottom of the fuel area, third switch from the left.', 'Pumps fuel from the right wing.'],
    rAft: ['R AFT fuel pump', 'Bottom of the fuel area, fourth switch from the left.', 'Pumps fuel from the right wing.'],
    eng1: ['ENG 1 hydraulic pump', 'Third column, the switch marked ENG 1.', 'Hydraulic pressure moves the flight controls, gear and brakes.'],
    elec2: ['ELEC 2 hydraulic pump', 'Third column, the switch marked ELEC 2.', 'An electric hydraulic pump.'],
    elec1: ['ELEC 1 hydraulic pump', 'Third column, the switch marked ELEC 1.', 'An electric hydraulic pump.'],
    eng2: ['ENG 2 hydraulic pump', 'Third column, the switch marked ENG 2.', 'Hydraulic pressure from the right engine.'],
    lSide: ['Left SIDE window heat', 'Top right, WINDOW HEAT, first switch.', 'Keeps the cockpit windows free from ice and fog.'],
    lWin: ['Left FWD window heat', 'Top right, WINDOW HEAT, second switch.', 'Heats the left front window.'],
    rWin: ['Right FWD window heat', 'Top right, WINDOW HEAT, third switch.', 'Heats the right front window.'],
    rSide: ['Right SIDE window heat', 'Top right, WINDOW HEAT, fourth switch.', 'Heats the right side window.'],
    probeA: ['PROBE HEAT A', 'Top right, under window heat, left switch.', 'Stops the speed sensors from freezing.'],
    probeB: ['PROBE HEAT B', 'Top right, under window heat, right switch.', 'Heats the other set of sensors.'],
    lPack: ['L PACK', 'Right column, the upper left switch.', 'Air conditioning. It must be off while the engines start.'],
    rPack: ['R PACK', 'Right column, the upper right switch.', 'The second air conditioning unit.'],
    isol: ['ISOLATION VALVE', 'Right column, the upper middle switch.', 'Lets air flow between the left and right side.'],
    bleed1: ['Engine 1 bleed', 'Right column, bottom row, the switch marked 1.', 'Compressed air from the left engine.'],
    apuBleed: ['APU BLEED', 'Right column, bottom row, in the middle.', 'Air from the APU. It is what spins the engines when they start.'],
    bleed2: ['Engine 2 bleed', 'Right column, bottom row, the switch marked 2.', 'Compressed air from the right engine.'],
    noSmoke: ['NO SMOKING sign', 'Bottom left corner.', 'Turns on the no smoking sign in the cabin.'],
    belt: ['SEATBELT sign', 'Bottom left, to the right of NO SMOKING.', 'Tells the passengers to fasten their seatbelts.'],
    apu: ['APU switch', 'Bottom row, under the text APU.', 'The APU is a small engine in the tail that gives power and air.'],
    startL: ['Left ENGINE START knob', 'Bottom row, the left white knob.', 'Controls the starter and ignition of the left engine.'],
    startR: ['Right ENGINE START knob', 'Bottom row, the right white knob.', 'Controls the starter and ignition of the right engine.'],
    fuelL: ['FUEL CONTROL L', 'Bottom row, FUEL CONTROL, the left lever.', 'Gives fuel to the left engine or cuts it off.'],
    fuelR: ['FUEL CONTROL R', 'Bottom row, FUEL CONTROL, the right lever.', 'Gives fuel to the right engine or cuts it off.'],
    exit: ['EMERGENCY EXIT LIGHT', 'Bottom right corner.', 'ARMED means the lights come on by themselves if power is lost.']
  };

  // Which position the switch should be moved to
  function target(a, img) {
    const down = /^[SF]/.test(img) || img === 'G26b';
    if (a === 'fuelL' || a === 'fuelR') return down ? 'CUTOFF' : 'IDLE';
    if (a === 'isol') return ['G23b', 'F04g'].includes(img) ? 'CLOSE' : 'OPEN';
    if (down) {
      if (a === 'apu') return img === 'S01b' ? 'START' : 'OFF';
      if (a.startsWith('apuGen')) return ['S02b', 'S03a'].includes(img) ? 'ON' : 'OFF';
      if (a === 'apuBleed') return img === 'S03b' ? 'ON' : 'OFF';
      return 'OFF';
    }
    if (a === 'apu') return img === 'G24' ? 'OFF' : 'START';
    if (a === 'apuBleed' && img === 'G21b') return 'OFF';
    if (a === 'irsL' || a === 'irsR') return 'NAV';
    if (a === 'exit') return 'ARMED';
    if (a === 'noSmoke' || a === 'lPack' || a === 'rPack') return 'AUTO';
    if (a === 'startL' || a === 'startR') return ['G25', 'G26a'].includes(img) ? 'CONT' : 'GRD';
    return 'ON';
  }

  // How to do one checklist row: every switch between the previous row and this one
  function howTo(from, to) {
    const lines = [];
    steps.slice(from, to).forEach((step) => {
      if (step.action === 'connect' || step.action === 'disconnect') {
        lines.push(`Open the <b>GROUND</b> tab and press <b>${step.action.toUpperCase()} EXT PWR</b>.`);
      } else if (HELP[step.action]) {
        const [name, where, why] = HELP[step.action];
        if (step.secs) lines.push('Wait until the panel is ready.');
        lines.push(`<b>${name} → ${target(step.action, step.img)}</b><br>Where: ${where}<br><em>${why}</em>`);
      } else if (step.secs) {
        lines.push('Wait. This happens by itself.');
      }
    });
    return lines.map((line) => `<p>${line}</p>`).join('') || '<p>Nothing to press.</p>';
  }

  const openInfo = new Set(); // rows where More info is open

  // ---------- Window ----------
  const style = document.createElement('style');
  style.textContent = `
    #b737-open.floating{position:fixed;left:10px;bottom:60px;z-index:100000;padding:8px 12px}
    #b737{position:fixed;inset:8px 8px 48px auto;z-index:100001;display:flex;font:13px/1.4 Verdana,sans-serif;color:#1d2b45;user-select:none;border:3px solid #13294b;border-radius:3px;overflow:hidden;box-shadow:0 10px 40px #000a}
    #b737.wide{left:8px}
    #b737[hidden],#b737 [hidden]{display:none!important}
    #b737 button,#b737 select{font:bold 11px Verdana,sans-serif;color:#13294b;background:#fff;border:2px solid #13294b;border-radius:0;padding:8px 10px;cursor:pointer}
    #b737 button:hover{background:#ffe2a8}
    #b737 button:disabled{opacity:.35;cursor:default}
    #b737 aside{order:2;width:340px;display:flex;flex-direction:column;background:#f4efe2;padding:12px;gap:8px;min-height:0;border-left:6px solid #f29f05}
    #b737 h1{font-size:17px;margin:0;color:#13294b;line-height:1.2}
    #b737 small{color:#6b6657}
    #b737 .tabs{display:flex;border-bottom:3px solid #13294b}
    #b737 .tabs button{flex:1;padding:7px 0;border:0;background:transparent}
    #b737 .tabs button.on{background:#13294b;color:#fff}
    #b737 .page{flex:1;overflow-y:auto;min-height:0}
    #b737 h2{font-size:11px;margin:14px 0 4px;color:#fff;background:#13294b;padding:3px 8px}
    #b737 ul{margin:0;padding:0}
    #b737 li{list-style:none;display:flex;gap:8px;padding:5px 2px;border-bottom:1px dotted #b7ae96}
    #b737 li i{flex:0 0 14px;height:14px;border:2px solid #13294b;font-style:normal;font-size:11px;line-height:14px;text-align:center}
    #b737 li.done{color:#5d7a52}
    #b737 li.done i{background:#5d7a52;border-color:#5d7a52;color:#fff}
    #b737 .page button,#b737 .page select{width:100%;margin-bottom:8px}
    #b737 main{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#13294b;position:relative;min-width:0}
    #b737 .view{position:relative;aspect-ratio:17/10;width:var(--size,96%);max-width:calc((100vh - 150px) * 1.7)}
    #b737 .view,#b737 .view *{cursor:default!important}
    #b737 img{width:100%;height:100%;display:block}
    #b737 .hit{position:absolute;width:5%;height:8.5%;transform:translate(-50%,-50%)}
    #b737 .hit.flash{border:4px solid #ff2d92;border-radius:50%;animation:b737f .5s infinite alternate}
    @keyframes b737f{to{opacity:.2}}
    #b737 .status{min-height:36px;line-height:36px;color:#ffc34d;font-weight:bold}
    #b737 .status button{margin-left:10px;padding:2px 10px;line-height:22px}
    #b737 .modal{position:absolute;inset:0;background:#13294bd9;display:flex;align-items:center;justify-content:center}
    #b737 .card{background:#f4efe2;border-top:8px solid #f29f05;padding:22px;width:320px;display:flex;flex-direction:column;gap:14px}`;
  style.textContent += `
    #b737 li{flex-wrap:wrap}
    #b737 li span{flex:1}
    #b737 .page li .more{width:auto;margin:0;padding:1px 6px;font-size:10px;align-self:flex-start}
    #b737 .info{flex-basis:100%;background:#fff;color:#1d2b45;border-left:4px solid #f29f05;padding:2px 10px;margin:4px 0;font-size:12px}
    #b737 .info p{margin:8px 0}
    #b737 .info .showme{width:auto;background:#f29f05}`;
  document.head.appendChild(style);

  const openBtn = document.createElement('button');
  openBtn.id = 'b737-open';
  openBtn.textContent = '737 OVERHEAD';
  openBtn.className = 'floating';

  const win = document.createElement('div');
  win.id = 'b737';
  win.className = 'wide';
  win.hidden = true;
  win.innerHTML = `
    <aside>
      <div style="display:flex;justify-content:space-between;align-items:start">
        <div><h1>737 NG<br>FLIGHT DECK GUIDE</h1><small>v1.4.1</small></div><button data-a="close">✕</button></div>
      <div class="tabs"><button data-tab="list" class="on">CHECKLIST</button><button data-tab="ground">GROUND</button><button data-tab="settings">SETTINGS</button></div>
      <div class="page" data-page="list"></div>
      <div class="page" data-page="ground" hidden>
        <h2>EXTERNAL POWER</h2><p class="ext"></p>
        <button data-a="connect">CONNECT EXT PWR</button>
        <button data-a="disconnect">DISCONNECT EXT PWR</button></div>
      <div class="page" data-page="settings" hidden>
        <h2>PANEL SIZE</h2>
        <select><option value="96%">Large</option><option value="80%">Medium</option><option value="64%">Small</option></select></div>
      <button data-a="reset">RESET</button>
    </aside>
    <main>
      <div class="view"><img alt=""><div class="hit"></div><div class="modal"></div></div>
      <div class="status"></div>
    </main>`;
  document.body.append(openBtn, win);

  const $ = (s) => win.querySelector(s);
  const img = $('img'), hit = $('.hit'), modal = $('.modal'), status = $('.status'), main = $('main');
  if (SHOW_HOTSPOTS) hit.style.outline = '2px solid red';

  const url = (name) => BASE + encodeURIComponent(name) + '.webp';
  const at = (name) => steps.findIndex((s) => s.img === name || (route === 'ext' && s.img === name + '-E'));
  const reached = (name) => { const i = at(name); return i > -1 && index >= i; };

  function ask(title, options, done) {
    modal.innerHTML = `<div class="card"><b>${title}</b><select>${options.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select><button class="go">CONTINUE</button></div>`;
    modal.querySelector('.go').onclick = () => { modal.hidden = true; done(modal.querySelector('select').value); };
    modal.hidden = false;
  }

  function render() {
    let groups = [];
    if (route) groups = START[route].concat(AFTER);
    if (shutdownType) groups = groups.concat(DOWN, shutdownType === 'full' ? [SECURE] : []);
    const page = $('[data-page="list"]');
    const scroll = page.scrollTop;
    let from = 0, current = null;
    page.innerHTML = route ? groups.map(([title, items]) => `<h2>${title}</h2><ul>${items.map(([text, name]) => {
      const done = reached(name), start = from, end = at(name);
      if (end > -1) from = end;
      const isCurrent = !done && !current;
      if (isCurrent) current = name;
      const open = openInfo.has(name);
      return `<li class="${done ? 'done' : ''}"><i>${done ? '✓' : ''}</i><span>${text}</span>
        <button class="more" data-info="${name}">${open ? 'Less' : 'More info'}</button>
        ${open ? `<div class="info">${howTo(start, end)}${isCurrent && !locked ? '<button class="showme">SHOW ME</button>' : ''}</div>` : ''}</li>`;
    }).join('')}</ul>`).join('') : '<p>Choose a start method to see the checklist.</p>';
    page.scrollTop = scroll;

    page.querySelectorAll('.more').forEach((b) => {
      b.onclick = () => {
        const name = b.dataset.info;
        if (!openInfo.delete(name)) openInfo.add(name);
        render();
      };
    });
    const showBtn = page.querySelector('.showme');
    if (showBtn) showBtn.onclick = () => {
      const action = steps[index].action;
      if (action === 'connect' || action === 'disconnect') return $('[data-tab="ground"]').click();
      hit.classList.add('flash');
      setTimeout(() => hit.classList.remove('flash'), 2500);
    };

    const action = steps ? steps[index].action : null;
    $('[data-a="connect"]').disabled = action !== 'connect';
    $('[data-a="disconnect"]').disabled = action !== 'disconnect';
    const connected = route === 'ext' && reached('E02') && !reached('G08g');
    $('.ext').textContent = connected ? '● Connected' : '○ Disconnected';
  }

  function addButton(text, fn) {
    const b = document.createElement('button');
    b.textContent = text;
    b.onclick = fn;
    status.appendChild(b);
  }

  function show() {
    clearTimeout(timer);
    hit.classList.remove('flash');
    const step = steps[index];
    img.src = url(step.img);
    steps.slice(index + 1, index + 4).forEach((s) => { new Image().src = url(s.img); });

    if (ENGINE_EVENTS[step.img]) engine(...ENGINE_EVENTS[step.img]);

    locked = step.secs > 0;
    status.textContent = step.text;
    if (step.action === 'connect' || step.action === 'disconnect') {
      status.textContent = step.action.toUpperCase() + ' EXTERNAL POWER (GROUND tab)';
    }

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
        render();
      }, step.secs * 1000);
    }

    if (step.img === 'G26b' && !shutdownType) {
      hit.hidden = true;
      status.textContent = 'READY TO TAXI';
      addButton('SHUTDOWN…', () => ask('How do you want to shut down?',
        [['full', 'Full shutdown'], ['short', 'Short turnaround']], (type) => {
          shutdownType = type;
          steps = steps.slice(0, index + 1).concat(SHUTDOWN.map(parse), type === 'full' ? FULL.map(parse) : [parse('S08e')]);
          hit.hidden = false;
          status.textContent = '';
          render();
        }));
    }

    if (step.img === 'F08' || (step.img === 'S08e' && shutdownType === 'short')) {
      status.textContent = step.img === 'F08' ? 'SHUTDOWN COMPLETE' : 'TURNAROUND COMPLETE';
      addButton('RESET PANEL', reset);
    }
    render();
  }

  function next() {
    if (index < steps.length - 1) { index++; show(); }
  }

  function start(chosen) {
    route = chosen;
    steps = (route === 'apu' ? APU_START : EXT_START).concat(ENGINES).map(parse);
    index = 0;
    engine('stopEngines'); // cold & dark (only on the ground)
    show();
  }

  function reset() {
    clearTimeout(timer);
    route = steps = shutdownType = null;
    openInfo.clear();
    index = 0;
    img.src = url('00');
    hit.hidden = true;
    status.textContent = '';
    ask('How do you want to start the aircraft?', [['apu', 'With APU'], ['ext', 'With EXT PWR']], start);
    render();
  }

  hit.onclick = () => { if (!locked) next(); };
  openBtn.onclick = () => { win.hidden = !win.hidden; };
  win.querySelectorAll('[data-a]').forEach((b) => {
    b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'close') win.hidden = true;
      else if (a === 'reset') reset();
      else if (steps && steps[index].action === a) next();
    };
  });
  win.querySelectorAll('[data-tab]').forEach((b) => {
    b.onclick = () => {
      win.querySelectorAll('[data-tab]').forEach((t) => t.classList.toggle('on', t === b));
      win.querySelectorAll('[data-page]').forEach((p) => { p.hidden = p.dataset.page !== b.dataset.tab; });
    };
  });
  $('[data-page="settings"] select').onchange = (e) => $('.view').style.setProperty('--size', e.target.value);

  // Move the button into the GeoFS bottom menu bar as soon as it exists
  function placeButton() {
    const bar = document.querySelector('.geofs-ui-bottom');
    if (!bar) return;
    // Place it just before LOCATION, which is right after AIRCRAFT
    const location = [...bar.children].find((c) => c !== openBtn && /location/i.test(c.textContent));
    if (openBtn.parentNode === bar && (!location || openBtn.nextElementSibling === location)) return;
    openBtn.className = 'mdl-button mdl-js-button geofs-f-standard-ui';
    bar.insertBefore(openBtn, location || null);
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
