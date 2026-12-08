/**
 * main.js
 * Coordinates navigation, UI controls, presets, animation loop, readouts,
 * and CSV/PNG exports for the Physics Virtual Lab.
 */
(function (global) {
  'use strict';

  var Physics = global.OpticsPhysics;

  var state = {
    activeSection: 'aim',
    activePresetKey: 'linear',
    isPlaying: true,
    omegaT: 0,
    speed: 1.0,
    params: Object.assign({}, Physics.PRESETS.linear)
  };

  var sim3d = null;
  var viz2d = null;
  var lastFrameTime = null;

  // Cached DOM references
  var dom = {};

  function cacheDom() {
    dom.labShell = document.getElementById('labShell');
    dom.hamburgerBtn = document.getElementById('hamburgerBtn');
    dom.navItems = document.querySelectorAll('.nav-item[data-section]');
    dom.sections = document.querySelectorAll('.lab-section');

    dom.presetBtns = document.querySelectorAll('.preset-btn[data-preset]');
    dom.btnStart = document.getElementById('btnStart');
    dom.btnPause = document.getElementById('btnPause');
    dom.btnReset = document.getElementById('btnReset');
    dom.btnExportCSV = document.getElementById('btnExportCSV');
    dom.btnSavePNG = document.getElementById('btnSavePNG');
    dom.btnResetCamera = document.getElementById('btnResetCamera');

    dom.btnProbeIn = document.getElementById('btnProbeIn');
    dom.btnProbeMid = document.getElementById('btnProbeMid');
    dom.btnProbeOut = document.getElementById('btnProbeOut');

    dom.controls = {
      ax: { range: document.getElementById('inputAx'), num: document.getElementById('numAx') },
      ay: { range: document.getElementById('inputAy'), num: document.getElementById('numAy') },
      delta0Deg: { range: document.getElementById('inputDelta0'), num: document.getElementById('numDelta0') },
      lambdaNm: { range: document.getElementById('inputLambda'), num: document.getElementById('numLambda') },
      nx: { range: document.getElementById('inputNx'), num: document.getElementById('numNx') },
      ny: { range: document.getElementById('inputNy'), num: document.getElementById('numNy') },
      lengthUm: { range: document.getElementById('inputLength'), num: document.getElementById('numLength') },
      probeZUm: { range: document.getElementById('inputProbeZ'), num: document.getElementById('numProbeZ') }
    };

    dom.speedRange = document.getElementById('inputSpeed');
    dom.speedValue = document.getElementById('speedValue');
    dom.wavelengthSwatch = document.getElementById('wavelengthSwatch');

    dom.chkEx = document.getElementById('chkEx');
    dom.chkEy = document.getElementById('chkEy');
    dom.chkVec = document.getElementById('chkVec');

    dom.roDelta = document.getElementById('roDelta');
    dom.roType = document.getElementById('roType');
    dom.roHandedness = document.getElementById('roHandedness');
    dom.roPsi = document.getElementById('roPsi');
    dom.roChi = document.getElementById('roChi');
    dom.roStokes = document.getElementById('roStokes');
    dom.probeRegionLabel = document.getElementById('probeRegionLabel');
  }

  function switchSection(sectionKey) {
    var target = document.getElementById('section-' + sectionKey);
    if (!target) return;

    state.activeSection = sectionKey;

    dom.navItems.forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-section') === sectionKey);
    });

    dom.sections.forEach(function (sec) {
      sec.classList.toggle('active', sec.id === 'section-' + sectionKey);
    });

    if (sectionKey === 'simulation') {
      if (sim3d && !sim3d.initialized) {
        sim3d.init();
      }
      if (sim3d) {
        setTimeout(function () {
          sim3d.resize();
          renderFrame();
        }, 20);
      } else {
        renderFrame();
      }
    }

    if (global.innerWidth <= 900 && dom.labShell) {
      dom.labShell.classList.add('sidebar-collapsed');
      dom.hamburgerBtn.setAttribute('aria-expanded', 'false');
    }
  }

  function initNavigation() {
    dom.navItems.forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchSection(btn.getAttribute('data-section'));
      });
    });

    var brandLinks = document.querySelectorAll('[data-section-link]');
    brandLinks.forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        switchSection(el.getAttribute('data-section-link'));
      });
    });

    if (dom.hamburgerBtn && dom.labShell) {
      if (global.innerWidth <= 900) {
        dom.labShell.classList.add('sidebar-collapsed');
        dom.hamburgerBtn.setAttribute('aria-expanded', 'false');
      }
      dom.hamburgerBtn.addEventListener('click', function () {
        var collapsed = dom.labShell.classList.toggle('sidebar-collapsed');
        dom.hamburgerBtn.setAttribute('aria-expanded', String(!collapsed));
        if (state.activeSection === 'simulation' && sim3d) {
          setTimeout(function () { sim3d.resize(); }, 220);
        }
      });
    }
  }

  function syncProbeRangeBounds() {
    var bounds = Physics.getZBounds(state.params.lengthUm);
    var pr = dom.controls.probeZUm;
    pr.range.min = bounds.zMin.toFixed(2);
    pr.range.max = bounds.zMax.toFixed(2);
    pr.num.min = bounds.zMin.toFixed(2);
    pr.num.max = bounds.zMax.toFixed(2);
    state.params.probeZUm = Physics.clamp(state.params.probeZUm, bounds.zMin, bounds.zMax);
  }

  function syncInputsFromState() {
    syncProbeRangeBounds();

    Object.keys(dom.controls).forEach(function (key) {
      var pair = dom.controls[key];
      var val = state.params[key];
      var decimals = (key === 'nx' || key === 'ny') ? 3 : ((key === 'delta0Deg' || key === 'lambdaNm') ? 0 : 2);
      pair.range.value = String(val);
      pair.num.value = Number(val).toFixed(decimals);
    });

    dom.speedRange.value = String(state.speed);
    dom.speedValue.innerHTML = state.speed.toFixed(1) + '&times;';

    var rgb = Physics.wavelengthToRGB(state.params.lambdaNm);
    dom.wavelengthSwatch.style.backgroundColor = rgb.css;

    dom.presetBtns.forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-preset') === state.activePresetKey);
    });
  }

  function applyPreset(presetKey) {
    var preset = Physics.PRESETS[presetKey];
    if (!preset) return;
    state.activePresetKey = presetKey;
    state.params = Object.assign({}, preset);
    syncInputsFromState();
    renderFrame();
  }

  function fmtNum(val, decimals) {
    var threshold = 0.5 * Math.pow(10, -decimals);
    var clean = Math.abs(val) < threshold ? 0 : val;
    return clean.toFixed(decimals);
  }

  function updateReadouts(pol) {
    dom.roDelta.textContent =
      fmtNum(pol.deltaDeg, 1) + '\u00B0 (wrapped ' + fmtNum(pol.deltaWrappedDeg, 1) + '\u00B0)';
    dom.roType.textContent = pol.type;
    dom.roHandedness.textContent = pol.handedness;
    dom.roPsi.textContent = fmtNum(pol.psiDeg, 1) + '\u00B0';
    dom.roChi.textContent = fmtNum(pol.chiDeg, 1) + '\u00B0 (' + fmtNum(pol.axisRatio, 2) + ')';
    dom.roStokes.textContent =
      '(' + fmtNum(pol.s0, 2) + ', ' + fmtNum(pol.s1, 2) + ', ' + fmtNum(pol.s2, 2) + ', ' + fmtNum(pol.s3, 2) + ')';

    var z = state.params.probeZUm;
    var L = state.params.lengthUm;
    var region = z < 0 ? 'Air Input (z < 0)' : (Math.abs(z - L) < 0.02 ? 'Crystal Exit (z = L)' : (z <= L ? 'Inside Crystal' : 'Air Output (z > L)'));
    dom.probeRegionLabel.textContent = 'At z = ' + z.toFixed(2) + ' \u00B5m (' + region + ')';
  }

  function renderFrame() {
    var pol = Physics.evaluatePolarizationState(state.params, state.params.probeZUm);
    updateReadouts(pol);

    if (viz2d) {
      viz2d.drawEllipse(state.params, state.omegaT, pol);
      viz2d.drawTimeGraph(state.params, state.omegaT);
      viz2d.drawPhaseGraph(state.params);
      viz2d.drawPoincareSphere(state.params, pol);
    }

    if (sim3d && sim3d.initialized) {
      sim3d.update(state.params, state.omegaT);
    }
  }

  function bindControls() {
    Object.keys(dom.controls).forEach(function (key) {
      var pair = dom.controls[key];

      function onChange(rawVal) {
        var num = parseFloat(rawVal);
        if (isNaN(num)) return;
        var min = parseFloat(pair.range.min);
        var max = parseFloat(pair.range.max);
        num = Physics.clamp(num, min, max);
        state.params[key] = num;
        state.activePresetKey = '';
        syncInputsFromState();
        renderFrame();
      }

      pair.range.addEventListener('input', function () { onChange(pair.range.value); });
      pair.num.addEventListener('change', function () { onChange(pair.num.value); });
    });

    dom.speedRange.addEventListener('input', function () {
      state.speed = parseFloat(dom.speedRange.value) || 1.0;
      dom.speedValue.innerHTML = state.speed.toFixed(1) + '&times;';
    });

    dom.presetBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyPreset(btn.getAttribute('data-preset'));
      });
    });

    function updateVisFlags() {
      if (!sim3d) return;
      sim3d.setVisibility({
        showEx: dom.chkEx.checked,
        showEy: dom.chkEy.checked,
        showVec: dom.chkVec.checked
      });
      renderFrame();
    }

    dom.chkEx.addEventListener('change', updateVisFlags);
    dom.chkEy.addEventListener('change', updateVisFlags);
    dom.chkVec.addEventListener('change', updateVisFlags);

    dom.btnStart.addEventListener('click', function () {
      state.isPlaying = true;
      dom.btnStart.classList.add('btn-primary');
      dom.btnPause.classList.remove('btn-primary');
    });

    dom.btnPause.addEventListener('click', function () {
      state.isPlaying = false;
      dom.btnPause.classList.add('btn-primary');
      dom.btnStart.classList.remove('btn-primary');
    });

    dom.btnReset.addEventListener('click', function () {
      state.omegaT = 0;
      var key = state.activePresetKey || 'linear';
      applyPreset(key);
    });

    if (dom.btnResetCamera) {
      dom.btnResetCamera.addEventListener('click', function () {
        if (sim3d) sim3d.resetCameraPosition();
        renderFrame();
      });
    }

    dom.btnProbeIn.addEventListener('click', function () {
      var b = Physics.getZBounds(state.params.lengthUm);
      state.params.probeZUm = b.zMin * 0.5;
      syncInputsFromState();
      renderFrame();
    });

    dom.btnProbeMid.addEventListener('click', function () {
      state.params.probeZUm = state.params.lengthUm * 0.5;
      syncInputsFromState();
      renderFrame();
    });

    dom.btnProbeOut.addEventListener('click', function () {
      state.params.probeZUm = state.params.lengthUm;
      syncInputsFromState();
      renderFrame();
    });

    dom.btnExportCSV.addEventListener('click', function () {
      var csv = Physics.generateCSV(state.params, state.omegaT);
      var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'polarization_data.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });

    dom.btnSavePNG.addEventListener('click', function () {
      if (!viz2d) return;
      if (sim3d && sim3d.initialized) {
        sim3d.update(state.params, state.omegaT);
      }
      var pol = Physics.evaluatePolarizationState(state.params, state.params.probeZUm);
      viz2d.exportCompositePNG(sim3d ? sim3d.getCanvas() : null, state.params, pol);
    });
  }

  function animate(timestamp) {
    if (lastFrameTime === null) lastFrameTime = timestamp;
    var dt = Math.min((timestamp - lastFrameTime) / 1000, 0.1);
    lastFrameTime = timestamp;

    if (state.isPlaying) {
      // Visual angular speed (~0.55 optical cycles/sec at 1x)
      state.omegaT += dt * Math.PI * 2 * 0.55 * state.speed;
    }

    if (state.activeSection === 'simulation') {
      renderFrame();
    }

    global.requestAnimationFrame(animate);
  }

  function init() {
    cacheDom();
    initNavigation();

    if (global.LabQuizzes) {
      global.LabQuizzes.init();
    }

    sim3d = new global.Simulation3D(
      document.getElementById('threeContainer'),
      document.getElementById('threeFallbackNote')
    );

    viz2d = new global.Visualizations2D({
      ellipse: document.getElementById('ellipseCanvas'),
      timeGraph: document.getElementById('timeGraphCanvas'),
      phaseGraph: document.getElementById('phaseGraphCanvas'),
      poincare: document.getElementById('poincareCanvas')
    });

    bindControls();
    applyPreset('linear');

    global.addEventListener('resize', function () {
      if (state.activeSection === 'simulation' && sim3d) {
        sim3d.resize();
      }
    });

    global.requestAnimationFrame(animate);
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
