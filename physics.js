/**
 * physics.js
 * Pure physics calculations for monochromatic wave propagation and polarization
 * in lossless anisotropic media under normal incidence.
 */
(function (global) {
  'use strict';

  var TWO_PI = Math.PI * 2;
  var DEG_TO_RAD = Math.PI / 180;
  var RAD_TO_DEG = 180 / Math.PI;

  var PRESETS = {
    linear: {
      name: 'Linear (45 deg)',
      ax: 1.0,
      ay: 1.0,
      delta0Deg: 0,
      lambdaNm: 550,
      nx: 1.500,
      ny: 1.500,
      lengthUm: 2.75,
      probeZUm: 2.75
    },
    circular: {
      name: 'Circular (RH)',
      ax: 1.0,
      ay: 1.0,
      delta0Deg: 90,
      lambdaNm: 550,
      nx: 1.500,
      ny: 1.500,
      lengthUm: 2.75,
      probeZUm: 2.75
    },
    elliptical: {
      name: 'Elliptical',
      ax: 1.2,
      ay: 0.7,
      delta0Deg: 60,
      lambdaNm: 550,
      nx: 1.500,
      ny: 1.500,
      lengthUm: 2.75,
      probeZUm: 2.75
    },
    qwp: {
      name: 'Quarter-wave plate',
      ax: 1.0,
      ay: 1.0,
      delta0Deg: 0,
      lambdaNm: 550,
      nx: 1.500,
      ny: 1.550,
      lengthUm: 2.75,
      probeZUm: 2.75
    },
    hwp: {
      name: 'Half-wave plate',
      ax: 1.0,
      ay: 1.0,
      delta0Deg: 0,
      lambdaNm: 550,
      nx: 1.500,
      ny: 1.550,
      lengthUm: 5.50,
      probeZUm: 5.50
    },
    calcite: {
      name: 'Calcite (1.658, 1.486)',
      ax: 1.0,
      ay: 1.0,
      delta0Deg: 0,
      lambdaNm: 550,
      nx: 1.658,
      ny: 1.486,
      lengthUm: 2.00,
      probeZUm: 2.00
    },
    quartz: {
      name: 'Quartz (1.544, 1.553)',
      ax: 1.0,
      ay: 1.0,
      delta0Deg: 0,
      lambdaNm: 550,
      nx: 1.544,
      ny: 1.553,
      lengthUm: 15.28,
      probeZUm: 15.28
    }
  };

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function wrapAngleDeg(deg) {
    var d = ((deg + 180) % 360 + 360) % 360 - 180;
    if (d <= -180) d += 360;
    return d;
  }

  /**
   * Computes continuous optical phases and fields at position z (in um)
   * and normalized time phase omegaT (in radians).
   * Outside crystal [0, L], refractive index n = 1 with continuous boundary phase.
   */
  function evaluateField(params, zUm, omegaT) {
    var lambdaUm = params.lambdaNm / 1000;
    var k0 = TWO_PI / lambdaUm;
    var kx = k0 * params.nx;
    var ky = k0 * params.ny;
    var delta0Rad = params.delta0Deg * DEG_TO_RAD;
    var L = params.lengthUm;

    var phiX, phiY;
    if (zUm < 0) {
      phiX = k0 * zUm - omegaT;
      phiY = k0 * zUm - omegaT + delta0Rad;
    } else if (zUm <= L) {
      phiX = kx * zUm - omegaT;
      phiY = ky * zUm - omegaT + delta0Rad;
    } else {
      phiX = kx * L + k0 * (zUm - L) - omegaT;
      phiY = ky * L + k0 * (zUm - L) - omegaT + delta0Rad;
    }

    var ex = params.ax * Math.cos(phiX);
    var ey = params.ay * Math.cos(phiY);
    return { ex: ex, ey: ey, phiX: phiX, phiY: phiY };
  }

  /**
   * Returns total phase difference delta(z) in radians and degrees at position z (um).
   */
  function evaluateDelta(params, zUm) {
    var lambdaUm = params.lambdaNm / 1000;
    var delta0Rad = params.delta0Deg * DEG_TO_RAD;
    var zCrystal = clamp(zUm, 0, params.lengthUm);
    var deltaRad = delta0Rad + (TWO_PI * (params.ny - params.nx) * zCrystal) / lambdaUm;
    var deltaDeg = deltaRad * RAD_TO_DEG;
    return {
      deltaRad: deltaRad,
      deltaDeg: deltaDeg,
      deltaWrappedDeg: wrapAngleDeg(deltaDeg)
    };
  }

  /**
   * Computes Stokes parameters, ellipse orientation psi, ellipticity chi,
   * polarization type, and IEEE handedness at a given position z (um).
   */
  function evaluatePolarizationState(params, zUm) {
    var ax = params.ax;
    var ay = params.ay;
    var d = evaluateDelta(params, zUm);
    var deltaRad = d.deltaRad;

    var s0 = ax * ax + ay * ay;
    var s1 = ax * ax - ay * ay;
    var s2 = 2 * ax * ay * Math.cos(deltaRad);
    var s3 = 2 * ax * ay * Math.sin(deltaRad);

    var n1 = 0, n2 = 0, n3 = 0;
    var psiDeg = 0;
    var chiDeg = 0;
    var axisRatio = 0;
    var type = 'Zero Field';
    var handedness = 'None';

    if (s0 > 1e-9) {
      n1 = s1 / s0;
      n2 = s2 / s0;
      n3 = s3 / s0;

      psiDeg = 0.5 * Math.atan2(s2, s1) * RAD_TO_DEG;
      var ratio = clamp(s3 / s0, -1, 1);
      var chiRad = 0.5 * Math.asin(ratio);
      chiDeg = chiRad * RAD_TO_DEG;
      axisRatio = Math.abs(Math.tan(chiRad));

      var sinDelta = Math.sin(deltaRad);
      var cosDelta = Math.cos(deltaRad);
      var maxAmp = Math.max(ax, ay);
      var ampRelDiff = maxAmp > 0 ? Math.abs(ax - ay) / maxAmp : 0;

      // Classification with practical tolerances
      if (ax < 0.01 || ay < 0.01 || Math.abs(sinDelta) < 0.018) {
        type = 'Linear';
        handedness = 'None (Linear)';
      } else if (ampRelDiff < 0.015 && Math.abs(cosDelta) < 0.018) {
        type = 'Circular';
        handedness = sinDelta > 0 ? 'Right-Handed (IEEE)' : 'Left-Handed (IEEE)';
      } else {
        type = 'Elliptical';
        handedness = sinDelta > 0 ? 'Right-Handed (IEEE)' : 'Left-Handed (IEEE)';
      }
    }

    return {
      deltaRad: deltaRad,
      deltaDeg: d.deltaDeg,
      deltaWrappedDeg: d.deltaWrappedDeg,
      s0: s0,
      s1: s1,
      s2: s2,
      s3: s3,
      n1: n1,
      n2: n2,
      n3: n3,
      psiDeg: psiDeg,
      chiDeg: chiDeg,
      axisRatio: axisRatio,
      type: type,
      handedness: handedness
    };
  }

  /**
   * Computes spatial display bounds [zMin, zMax] in um so air before and after
   * the crystal is always cleanly visible.
   */
  function getZBounds(lengthUm) {
    var pad = clamp(Math.max(1.2, lengthUm * 0.25), 1.2, 4.0);
    return {
      zMin: -pad,
      zMax: lengthUm + pad,
      pad: pad
    };
  }

  /**
   * Approximate RGB color for visible wavelengths 400-700 nm.
   */
  function wavelengthToRGB(lambdaNm) {
    var w = clamp(lambdaNm, 400, 700);
    var r = 0, g = 0, b = 0;
    if (w >= 400 && w < 440) {
      r = -(w - 440) / (440 - 380);
      g = 0;
      b = 1;
    } else if (w >= 440 && w < 490) {
      r = 0;
      g = (w - 440) / (490 - 440);
      b = 1;
    } else if (w >= 490 && w < 510) {
      r = 0;
      g = 1;
      b = -(w - 510) / (510 - 490);
    } else if (w >= 510 && w < 580) {
      r = (w - 510) / (580 - 510);
      g = 1;
      b = 0;
    } else if (w >= 580 && w < 645) {
      r = 1;
      g = -(w - 645) / (645 - 580);
      b = 0;
    } else {
      r = 1;
      g = 0;
      b = 0;
    }

    // Darken bright yellows slightly for white-background legibility
    var factor = 0.88;
    if (w >= 540 && w <= 590) factor = 0.78;

    var ri = Math.round(r * factor * 255);
    var gi = Math.round(g * factor * 255);
    var bi = Math.round(b * factor * 255);
    return {
      r: ri,
      g: gi,
      b: bi,
      css: 'rgb(' + ri + ',' + gi + ',' + bi + ')',
      hex: (ri << 16) | (gi << 8) | bi
    };
  }

  /**
   * Generates CSV text across the propagation span [zMin, zMax].
   */
  function generateCSV(params, omegaT) {
    var bounds = getZBounds(params.lengthUm);
    var lines = [];
    lines.push('# Wave Propagation & Polarization in Anisotropic Media - Simulation Export');
    lines.push('# Ax=' + params.ax + ', Ay=' + params.ay + ', delta0_deg=' + params.delta0Deg +
      ', lambda_nm=' + params.lambdaNm + ', nx=' + params.nx + ', ny=' + params.ny +
      ', L_um=' + params.lengthUm + ', probeZ_um=' + params.probeZUm +
      ', omega_t_rad=' + omegaT.toFixed(4));
    lines.push('z_um,region,Ex,Ey,delta_deg,delta_wrapped_deg,S0,S1,S2,S3,psi_deg,chi_deg,type,handedness');

    var steps = 120;
    for (var i = 0; i <= steps; i++) {
      var z = bounds.zMin + (bounds.zMax - bounds.zMin) * (i / steps);
      var region = z < 0 ? 'Air_In' : (z <= params.lengthUm ? 'Crystal' : 'Air_Out');
      var f = evaluateField(params, z, omegaT);
      var st = evaluatePolarizationState(params, z);
      lines.push([
        z.toFixed(4),
        region,
        f.ex.toFixed(5),
        f.ey.toFixed(5),
        st.deltaDeg.toFixed(3),
        st.deltaWrappedDeg.toFixed(3),
        st.s0.toFixed(5),
        st.s1.toFixed(5),
        st.s2.toFixed(5),
        st.s3.toFixed(5),
        st.psiDeg.toFixed(3),
        st.chiDeg.toFixed(3),
        '"' + st.type + '"',
        '"' + st.handedness + '"'
      ].join(','));
    }
    return lines.join('\n');
  }

  global.OpticsPhysics = {
    PRESETS: PRESETS,
    clamp: clamp,
    wrapAngleDeg: wrapAngleDeg,
    evaluateField: evaluateField,
    evaluateDelta: evaluateDelta,
    evaluatePolarizationState: evaluatePolarizationState,
    getZBounds: getZBounds,
    wavelengthToRGB: wavelengthToRGB,
    generateCSV: generateCSV
  };
})(window);
