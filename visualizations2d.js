/**
 * visualizations2d.js
 * Renders the 2D polarization ellipse with rotation arrow, Ex/Ey vs time graph,
 * delta(z) vs z graph, interactive 3D-projected Poincare sphere, and composite PNG export.
 */
(function (global) {
  'use strict';

  function Visualizations2D(canvases) {
    this.ellipseCanvas = canvases.ellipse;
    this.timeCanvas = canvases.timeGraph;
    this.phaseCanvas = canvases.phaseGraph;
    this.poincareCanvas = canvases.poincare;

    // Poincare sphere interactive camera angles
    this.sphereYaw = -0.62;
    this.spherePitch = 0.36;
    this._bindPoincareDrag();
  }

  Visualizations2D.prototype._bindPoincareDrag = function () {
    var canvas = this.poincareCanvas;
    if (!canvas) return;
    var self = this;
    var dragging = false;
    var lastX = 0;
    var lastY = 0;

    canvas.style.cursor = 'grab';
    canvas.addEventListener('pointerdown', function (e) {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.style.cursor = 'grabbing';
    });
    window.addEventListener('pointerup', function () {
      dragging = false;
      canvas.style.cursor = 'grab';
    });
    window.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - lastX;
      var dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      self.sphereYaw += dx * 0.01;
      self.spherePitch = global.OpticsPhysics.clamp(self.spherePitch + dy * 0.01, -1.35, 1.35);
    });
  };

  function drawArrowHead(ctx, x1, y1, x2, y2, size, color) {
    var angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - size * Math.cos(angle - Math.PI / 6), y2 - size * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - size * Math.cos(angle + Math.PI / 6), y2 - size * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  Visualizations2D.prototype.drawEllipse = function (params, omegaT, state) {
    var canvas = this.ellipseCanvas;
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var w = canvas.width;
    var h = canvas.height;
    var cx = w / 2;
    var cy = h / 2;
    var maxAmp = Math.max(params.ax, params.ay, 1.0);
    var scale = (Math.min(w, h) * 0.36) / maxAmp;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    // Light grid
    ctx.strokeStyle = '#EEF2F6';
    ctx.lineWidth = 1;
    var stepPx = 30;
    for (var gx = cx % stepPx; gx < w; gx += stepPx) {
      ctx.beginPath();
      ctx.moveTo(gx, 12);
      ctx.lineTo(gx, h - 12);
      ctx.stroke();
    }
    for (var gy = cy % stepPx; gy < h; gy += stepPx) {
      ctx.beginPath();
      ctx.moveTo(12, gy);
      ctx.lineTo(w - 12, gy);
      ctx.stroke();
    }

    // Principal Axes Ex, Ey
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(18, cy);
    ctx.lineTo(w - 18, cy);
    ctx.moveTo(cx, h - 18);
    ctx.lineTo(cx, 18);
    ctx.stroke();

    ctx.font = 'bold 12px "Open Sans", Arial, sans-serif';
    ctx.fillStyle = '#D94336';
    ctx.fillText('Ex', w - 26, cy - 8);
    ctx.fillStyle = '#2A8F5B';
    ctx.fillText('Ey', cx + 8, 24);

    // Amplitude bounding box
    if (params.ax > 0 && params.ay > 0) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.strokeRect(
        cx - params.ax * scale,
        cy - params.ay * scale,
        params.ax * 2 * scale,
        params.ay * 2 * scale
      );
      ctx.restore();
    }

    // Polarization locus over one period
    var zProbe = params.probeZUm;
    var steps = 160;
    var waveColor = global.OpticsPhysics.wavelengthToRGB(params.lambdaNm).css;
    ctx.strokeStyle = '#337AB7';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (var i = 0; i <= steps; i++) {
      var th = (i / steps) * Math.PI * 2;
      var f = global.OpticsPhysics.evaluateField(params, zProbe, th);
      var px = cx + f.ex * scale;
      var py = cy - f.ey * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Rotation direction arrow (only when non-zero field)
    if (state.s0 > 1e-9) {
      if (state.type === 'Linear') {
        // Bidirectional small indicator near tip
        var fPos = global.OpticsPhysics.evaluateField(params, zProbe, 0);
        var fNeg = global.OpticsPhysics.evaluateField(params, zProbe, Math.PI);
        var x1 = cx + fPos.ex * scale * 0.72;
        var y1 = cy - fPos.ey * scale * 0.72;
        var x2 = cx + fNeg.ex * scale * 0.72;
        var y2 = cy - fNeg.ey * scale * 0.72;
        if (Math.hypot(x2 - x1, y2 - y1) > 16) {
          drawArrowHead(ctx, x2, y2, x1, y1, 8, '#337AB7');
          drawArrowHead(ctx, x1, y1, x2, y2, 8, '#337AB7');
        }
      } else {
        // Draw curved/tangent arrow along actual increasing-time trajectory
        var tAnchor = omegaT;
        var arcSpan = 0.42;
        ctx.strokeStyle = '#FF6600';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        var prevPt = null;
        var lastPt = null;
        for (var k = 0; k <= 12; k++) {
          var tk = tAnchor + (k / 12) * arcSpan;
          var fk = global.OpticsPhysics.evaluateField(params, zProbe, tk);
          var axp = cx + fk.ex * scale * 1.13;
          var ayp = cy - fk.ey * scale * 1.13;
          if (k === 0) ctx.moveTo(axp, ayp);
          else ctx.lineTo(axp, ayp);
          if (k === 10) prevPt = { x: axp, y: ayp };
          if (k === 12) lastPt = { x: axp, y: ayp };
        }
        ctx.stroke();
        if (prevPt && lastPt) {
          drawArrowHead(ctx, prevPt.x, prevPt.y, lastPt.x, lastPt.y, 9, '#FF6600');
        }
      }
    }

    // Instantaneous E(zProbe, t) vector + component projections
    var fNow = global.OpticsPhysics.evaluateField(params, zProbe, omegaT);
    var exPx = cx + fNow.ex * scale;
    var eyPx = cy - fNow.ey * scale;

    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = '#D94336';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(exPx, cy);
    ctx.lineTo(exPx, eyPx);
    ctx.stroke();

    ctx.strokeStyle = '#2A8F5B';
    ctx.beginPath();
    ctx.moveTo(cx, eyPx);
    ctx.lineTo(exPx, eyPx);
    ctx.stroke();
    ctx.restore();

    // Vector arrow
    ctx.strokeStyle = '#FF6600';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(exPx, eyPx);
    ctx.stroke();
    if (Math.hypot(exPx - cx, eyPx - cy) > 8) {
      drawArrowHead(ctx, cx, cy, exPx, eyPx, 9, '#FF6600');
    }

    ctx.fillStyle = waveColor;
    ctx.beginPath();
    ctx.arc(exPx, eyPx, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1;
    ctx.stroke();
  };

  Visualizations2D.prototype.drawTimeGraph = function (params, omegaT) {
    var canvas = this.timeCanvas;
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var w = canvas.width;
    var h = canvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    var padL = 42, padR = 16, padT = 18, padB = 28;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    var midY = padT + plotH / 2;
    var maxAmp = Math.max(params.ax, params.ay, 1.0);
    var yScale = (plotH * 0.42) / maxAmp;

    // Grid & axes
    ctx.strokeStyle = '#EEF2F6';
    ctx.lineWidth = 1;
    for (var g = 0; g <= 4; g++) {
      var gy = padT + (plotH * g) / 4;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(w - padR, gy);
      ctx.stroke();
    }

    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, h - padB);
    ctx.moveTo(padL, midY);
    ctx.lineTo(w - padR, midY);
    ctx.stroke();

    ctx.font = '11px "Open Sans", Arial, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'right';
    ctx.fillText('+' + maxAmp.toFixed(1), padL - 5, padT + 10);
    ctx.fillText('0', padL - 5, midY + 4);
    ctx.fillText('-' + maxAmp.toFixed(1), padL - 5, h - padB - 2);
    ctx.textAlign = 'center';
    ctx.fillText('Scaled Time (2 optical cycles, right edge = now)', padL + plotW / 2, h - 7);

    // Scrolling 2-period window ending at omegaT
    var windowSpan = Math.PI * 4;
    var samples = 160;

    function plotCurve(fieldKey, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      var endX = 0, endY = 0;
      for (var i = 0; i <= samples; i++) {
        var frac = i / samples;
        var tPhase = omegaT - windowSpan * (1 - frac);
        var f = global.OpticsPhysics.evaluateField(params, params.probeZUm, tPhase);
        var x = padL + frac * plotW;
        var y = midY - f[fieldKey] * yScale;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        endX = x;
        endY = y;
      }
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(endX, endY, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    plotCurve('ex', '#D94336');
    plotCurve('ey', '#2A8F5B');

    // Legend
    ctx.textAlign = 'left';
    ctx.font = 'bold 11px "Open Sans", Arial, sans-serif';
    ctx.fillStyle = '#D94336';
    ctx.fillText('Ex(t)', padL + 8, padT + 12);
    ctx.fillStyle = '#2A8F5B';
    ctx.fillText('Ey(t)', padL + 50, padT + 12);
  };

  Visualizations2D.prototype.drawPhaseGraph = function (params) {
    var canvas = this.phaseCanvas;
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var w = canvas.width;
    var h = canvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    var padL = 48, padR = 16, padT = 18, padB = 28;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;

    var bounds = global.OpticsPhysics.getZBounds(params.lengthUm);
    var zMin = bounds.zMin;
    var zMax = bounds.zMax;
    var zSpan = zMax - zMin;

    function mapX(zUm) {
      return padL + ((zUm - zMin) / zSpan) * plotW;
    }

    // Compute min/max delta across [zMin, zMax]
    var dStart = global.OpticsPhysics.evaluateDelta(params, zMin).deltaDeg;
    var dEnd = global.OpticsPhysics.evaluateDelta(params, zMax).deltaDeg;
    var dLow = Math.min(dStart, dEnd, -90, 0);
    var dHigh = Math.max(dStart, dEnd, 90, 0);
    var dPad = Math.max(30, (dHigh - dLow) * 0.14);
    var yMinDeg = dLow - dPad;
    var yMaxDeg = dHigh + dPad;

    function mapY(deg) {
      return padT + plotH - ((deg - yMinDeg) / (yMaxDeg - yMinDeg)) * plotH;
    }

    // Crystal shaded region [0, L]
    var x0 = mapX(0);
    var xL = mapX(params.lengthUm);
    ctx.fillStyle = 'rgba(51, 153, 204, 0.13)';
    ctx.fillRect(x0, padT, Math.max(2, xL - x0), plotH);

    // Reference horizontal lines (-180, -90, 0, 90, 180)
    var refAngles = [-360, -180, -90, 0, 90, 180, 360];
    ctx.font = '10.5px "Open Sans", Arial, sans-serif';
    refAngles.forEach(function (ang) {
      if (ang >= yMinDeg && ang <= yMaxDeg) {
        var py = mapY(ang);
        ctx.strokeStyle = ang === 0 ? '#94A3B8' : '#E2E8F0';
        ctx.lineWidth = ang === 0 ? 1.2 : 1;
        ctx.beginPath();
        ctx.moveTo(padL, py);
        ctx.lineTo(w - padR, py);
        ctx.stroke();

        ctx.fillStyle = '#475569';
        ctx.textAlign = 'right';
        ctx.fillText(ang + '\u00B0', padL - 5, py + 3.5);
      }
    });

    // Axes box
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, h - padB);
    ctx.lineTo(w - padR, h - padB);
    ctx.stroke();

    // Curve delta(z)
    ctx.strokeStyle = '#337AB7';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    var pts = [
      { z: zMin, d: dStart },
      { z: 0, d: dStart },
      { z: params.lengthUm, d: dEnd },
      { z: zMax, d: dEnd }
    ];
    for (var i = 0; i < pts.length; i++) {
      var px = mapX(pts[i].z);
      var py = mapY(pts[i].d);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Probe marker
    var zProbe = global.OpticsPhysics.clamp(params.probeZUm, zMin, zMax);
    var dProbe = global.OpticsPhysics.evaluateDelta(params, zProbe).deltaDeg;
    var xp = mapX(zProbe);
    var yp = mapY(dProbe);

    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#FF6600';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(xp, padT);
    ctx.lineTo(xp, h - padB);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#FF6600';
    ctx.beginPath();
    ctx.arc(xp, yp, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Labels
    ctx.fillStyle = '#163B65';
    ctx.font = 'bold 10.5px "Open Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Crystal [0, ' + params.lengthUm.toFixed(2) + ' \u00B5m]', (x0 + xL) / 2, padT + 12);

    ctx.fillStyle = '#475569';
    ctx.font = '11px "Open Sans", Arial, sans-serif';
    ctx.fillText('Position z (\u00B5m)', padL + plotW / 2, h - 7);
  };

  Visualizations2D.prototype.drawPoincareSphere = function (params, currentState) {
    var canvas = this.poincareCanvas;
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var w = canvas.width;
    var h = canvas.height;
    var cx = w / 2;
    var cy = h / 2 + 4;
    var R = Math.min(w, h) * 0.36;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    var cosY = Math.cos(this.sphereYaw);
    var sinY = Math.sin(this.sphereYaw);
    var cosP = Math.cos(this.spherePitch);
    var sinP = Math.sin(this.spherePitch);

    // Map Poincare (s1, s2, s3) -> 3D view coords (s1 forward/right, s2 right, s3 up)
    function project(s1, s2, s3) {
      // Yaw around vertical s3 axis
      var x1 = s1 * cosY - s2 * sinY;
      var z1 = s1 * sinY + s2 * cosY;
      var y1 = s3;
      // Pitch around horizontal screen axis
      var y2 = y1 * cosP - z1 * sinP;
      var z2 = y1 * sinP + z1 * cosP;
      return {
        x: cx + x1 * R,
        y: cy - y2 * R,
        depth: z2
      };
    }

    // Sphere outer circle
    ctx.fillStyle = '#F8FBFE';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Draw great circles (equator s3=0, prime meridians s1=0 and s2=0)
    function drawGreatCircle(fnPoint, color) {
      var steps = 96;
      for (var i = 0; i < steps; i++) {
        var a1 = (i / steps) * Math.PI * 2;
        var a2 = ((i + 1) / steps) * Math.PI * 2;
        var p1 = fnPoint(a1);
        var p2 = fnPoint(a2);
        var q1 = project(p1[0], p1[1], p1[2]);
        var q2 = project(p2[0], p2[1], p2[2]);
        var front = (q1.depth + q2.depth) >= 0;

        ctx.save();
        ctx.strokeStyle = color;
        ctx.globalAlpha = front ? 0.65 : 0.18;
        ctx.lineWidth = front ? 1.2 : 0.9;
        if (!front) ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(q1.x, q1.y);
        ctx.lineTo(q2.x, q2.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawGreatCircle(function (a) { return [Math.cos(a), Math.sin(a), 0]; }, '#64748B');
    drawGreatCircle(function (a) { return [Math.cos(a), 0, Math.sin(a)]; }, '#CBD5E1');
    drawGreatCircle(function (a) { return [0, Math.cos(a), Math.sin(a)]; }, '#CBD5E1');

    // Principal axes + labels
    var landmarks = [
      { pt: [1, 0, 0], label: 'H (+s1)', color: '#D94336' },
      { pt: [-1, 0, 0], label: 'V (-s1)', color: '#D94336' },
      { pt: [0, 1, 0], label: 'D (+s2)', color: '#2A8F5B' },
      { pt: [0, -1, 0], label: 'A (-s2)', color: '#2A8F5B' },
      { pt: [0, 0, 1], label: 'R (+s3)', color: '#FF6600' },
      { pt: [0, 0, -1], label: 'L (-s3)', color: '#337AB7' }
    ];

    // Axis lines through origin
    for (var li = 0; li < 6; li += 2) {
      var a = landmarks[li].pt;
      var b = landmarks[li + 1].pt;
      var pa = project(a[0], a[1], a[2]);
      var pb = project(b[0], b[1], b[2]);
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }

    // Crystal state path from z = 0 to z = L
    if (currentState.s0 > 1e-9) {
      var pathSteps = 100;
      var prevProj = null;
      for (var s = 0; s <= pathSteps; s++) {
        var zPos = params.lengthUm * (s / pathSteps);
        var st = global.OpticsPhysics.evaluatePolarizationState(params, zPos);
        var pr = project(st.n1, st.n2, st.n3);
        if (prevProj) {
          var isFront = (prevProj.depth + pr.depth) >= 0;
          ctx.save();
          ctx.strokeStyle = '#FF6600';
          ctx.lineWidth = isFront ? 3.0 : 1.8;
          ctx.globalAlpha = isFront ? 0.95 : 0.35;
          if (!isFront) ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(prevProj.x, prevProj.y);
          ctx.lineTo(pr.x, pr.y);
          ctx.stroke();
          ctx.restore();
        }
        prevProj = pr;
      }

      // Start (z=0) and End (z=L) markers
      var stIn = global.OpticsPhysics.evaluatePolarizationState(params, 0);
      var stOut = global.OpticsPhysics.evaluatePolarizationState(params, params.lengthUm);
      var pIn = project(stIn.n1, stIn.n2, stIn.n3);
      var pOut = project(stOut.n1, stOut.n2, stOut.n3);
      var pCur = project(currentState.n1, currentState.n2, currentState.n3);

      ctx.fillStyle = '#2A8F5B';
      ctx.beginPath();
      ctx.arc(pIn.x, pIn.y, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.arc(pOut.x, pOut.y, 4, 0, Math.PI * 2);
      ctx.fill();

      // Current probe dot
      ctx.fillStyle = '#FF6600';
      ctx.beginPath();
      ctx.arc(pCur.x, pCur.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Draw landmark labels last for readability
    ctx.font = 'bold 10.5px "Open Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    landmarks.forEach(function (lm) {
      var p = project(lm.pt[0] * 1.17, lm.pt[1] * 1.17, lm.pt[2] * 1.17);
      var dot = project(lm.pt[0], lm.pt[1], lm.pt[2]);
      ctx.fillStyle = lm.color;
      ctx.globalAlpha = dot.depth >= 0 ? 0.95 : 0.45;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(lm.label, p.x, p.y);
    });
    ctx.globalAlpha = 1;
  };

  /**
   * Composites 3D view, 2D ellipse, graphs, Poincare sphere, and readouts into one PNG.
   */
  Visualizations2D.prototype.exportCompositePNG = function (threeCanvas, params, state) {
    var out = document.createElement('canvas');
    out.width = 1280;
    out.height = 840;
    var ctx = out.getContext('2d');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, out.width, out.height);

    // Orange top bar + title
    ctx.fillStyle = '#FF6600';
    ctx.fillRect(0, 0, out.width, 8);
    ctx.fillStyle = '#163B65';
    ctx.font = 'bold 20px "Open Sans", Arial, sans-serif';
    ctx.fillText('Physics Virtual Lab — Wave Propagation & Polarization in Anisotropic Media', 24, 38);

    ctx.fillStyle = '#475569';
    ctx.font = '13px "Open Sans", Arial, sans-serif';
    ctx.fillText(
      'Ax=' + params.ax.toFixed(2) + ', Ay=' + params.ay.toFixed(2) +
      ', \u03B40=' + params.delta0Deg.toFixed(0) + '\u00B0, \u03BB=' + params.lambdaNm + ' nm' +
      ', nx=' + params.nx.toFixed(3) + ', ny=' + params.ny.toFixed(3) +
      ', L=' + params.lengthUm.toFixed(2) + ' \u00B5m, Probe z=' + params.probeZUm.toFixed(2) + ' \u00B5m',
      24, 60
    );

    // Top row: 3D view + 2D ellipse
    if (threeCanvas) {
      try {
        ctx.drawImage(threeCanvas, 24, 78, 820, 380);
      } catch (e) {
        ctx.strokeStyle = '#CBD5E1';
        ctx.strokeRect(24, 78, 820, 380);
      }
    }
    ctx.strokeStyle = '#DCE3EA';
    ctx.strokeRect(24, 78, 820, 380);

    ctx.drawImage(this.ellipseCanvas, 864, 78, 380, 380);
    ctx.strokeRect(864, 78, 380, 380);

    // Bottom row: time graph, phase graph, Poincare sphere
    ctx.drawImage(this.timeCanvas, 24, 476, 400, 245);
    ctx.strokeRect(24, 476, 400, 245);

    ctx.drawImage(this.phaseCanvas, 444, 476, 400, 245);
    ctx.strokeRect(444, 476, 400, 245);

    ctx.drawImage(this.poincareCanvas, 864, 476, 380, 245);
    ctx.strokeRect(864, 476, 380, 245);

    // Readout bar at bottom
    ctx.fillStyle = '#F8FBFE';
    ctx.fillRect(24, 740, 1220, 76);
    ctx.strokeStyle = '#D3E6F7';
    ctx.strokeRect(24, 740, 1220, 76);

    ctx.fillStyle = '#163B65';
    ctx.font = 'bold 14px "Open Sans", Arial, sans-serif';
    ctx.fillText(
      'Type: ' + state.type +
      '   |   Handedness: ' + state.handedness +
      '   |   \u03B4(z): ' + state.deltaDeg.toFixed(1) + '\u00B0 (wrapped ' + state.deltaWrappedDeg.toFixed(1) + '\u00B0)' +
      '   |   \u03C8: ' + state.psiDeg.toFixed(1) + '\u00B0   |   \u03C7: ' + state.chiDeg.toFixed(1) + '\u00B0',
      42, 768
    );
    ctx.font = '13px "Open Sans", Arial, sans-serif';
    ctx.fillStyle = '#337AB7';
    ctx.fillText(
      'Stokes Parameters: S0=' + state.s0.toFixed(3) +
      ', S1=' + state.s1.toFixed(3) +
      ', S2=' + state.s2.toFixed(3) +
      ', S3=' + state.s3.toFixed(3) +
      '   (IEEE Convention: sin \u03B4 > 0 is Right-Handed)',
      42, 795
    );

    var link = document.createElement('a');
    link.download = 'polarization_simulation.png';
    link.href = out.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  global.Visualizations2D = Visualizations2D;
})(window);
