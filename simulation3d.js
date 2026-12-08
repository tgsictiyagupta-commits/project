/**
 * simulation3d.js
 * Three.js 3D visualization of electromagnetic wave propagation along z
 * through an anisotropic crystal block, showing Ex, Ey, resultant E vectors,
 * and a movable probe plane.
 */
(function (global) {
  'use strict';

  var WORLD_SPAN = 13.0;
  var WORLD_HALF = WORLD_SPAN / 2;
  var N_SAMPLES = 520;
  var N_VECTORS = 80;

  function createTextSprite(text, colorCss) {
    var canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 64;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 26px "Open Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colorCss;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);

    var texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    var mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
    var sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.8, 0.6, 1);
    return sprite;
  }

  function Simulation3D(containerEl, fallbackEl) {
    this.container = containerEl;
    this.fallbackEl = fallbackEl;
    this.initialized = false;
    this.failed = false;

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;

    this.crystalMesh = null;
    this.crystalEdges = null;
    this.crystalLabel = null;

    this.exLine = null;
    this.eyLine = null;
    this.resLine = null;
    this.vectorLines = null;
    this.vectorTips = null;

    this.probeGroup = null;
    this.probeArrow = null;

    this.showEx = true;
    this.showEy = true;
    this.showVec = true;

    this._lastLengthUm = null;
  }

  Simulation3D.prototype.init = function () {
    if (this.initialized || this.failed) return;

    if (typeof THREE === 'undefined') {
      this.failed = true;
      if (this.fallbackEl) {
        this.fallbackEl.textContent = 'Three.js failed to load from CDN. Please verify your internet connection and reload.';
        this.fallbackEl.classList.remove('hidden');
      }
      return;
    }

    try {
      var width = Math.max(this.container.clientWidth || 560, 300);
      var height = Math.max(this.container.clientHeight || 330, 260);

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xfbfdff);

      this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
      this.resetCameraPosition();

      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(width, height);
      this.container.appendChild(this.renderer.domElement);

      // OrbitControls with graceful fallback
      if (typeof THREE.OrbitControls === 'function') {
        this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.08;
        this.controls.minDistance = 4;
        this.controls.maxDistance = 30;
        this.controls.target.set(0, 0, 0);
      } else {
        this._attachFallbackOrbit();
      }

      // Lighting for transparent crystal block
      var ambient = new THREE.AmbientLight(0xffffff, 0.85);
      this.scene.add(ambient);
      var dirLight = new THREE.DirectionalLight(0xffffff, 0.65);
      dirLight.position.set(6, 10, 8);
      this.scene.add(dirLight);

      this._buildAxes();
      this._buildCrystal();
      this._buildWaveGeometries();
      this._buildProbe();

      this.initialized = true;
    } catch (err) {
      this.failed = true;
      if (this.fallbackEl) {
        this.fallbackEl.textContent = 'WebGL 3D view could not initialize: ' + err.message;
        this.fallbackEl.classList.remove('hidden');
      }
    }
  };

  Simulation3D.prototype._attachFallbackOrbit = function () {
    var self = this;
    var dragging = false;
    var prevX = 0;
    var prevY = 0;
    var theta = 0.75;
    var phi = 1.08;
    var radius = 13.5;

    function updateCam() {
      self.camera.position.set(
        radius * Math.sin(phi) * Math.sin(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.cos(theta)
      );
      self.camera.lookAt(0, 0, 0);
    }

    var dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', function (e) {
      dragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    });
    window.addEventListener('pointerup', function () {
      dragging = false;
    });
    window.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      theta -= (e.clientX - prevX) * 0.008;
      phi = Math.max(0.15, Math.min(Math.PI - 0.15, phi - (e.clientY - prevY) * 0.008));
      prevX = e.clientX;
      prevY = e.clientY;
      updateCam();
    });
    dom.addEventListener('wheel', function (e) {
      e.preventDefault();
      radius = Math.max(5, Math.min(28, radius + e.deltaY * 0.01));
      updateCam();
    }, { passive: false });
  };

  Simulation3D.prototype.resetCameraPosition = function () {
    if (!this.camera) return;
    this.camera.position.set(9.8, 5.0, 10.4);
    if (this.controls) {
      this.controls.target.set(0, 0, 0);
      this.controls.update();
    } else {
      this.camera.lookAt(0, 0, 0);
    }
  };

  Simulation3D.prototype._buildAxes = function () {
    // Propagation z-axis
    var zGeom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, -WORLD_HALF - 0.6),
      new THREE.Vector3(0, 0, WORLD_HALF + 0.8)
    ]);
    var zMat = new THREE.LineBasicMaterial({ color: 0x475569 });
    this.scene.add(new THREE.Line(zGeom, zMat));

    var zArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.42, 12),
      new THREE.MeshBasicMaterial({ color: 0x475569 })
    );
    zArrow.rotation.x = Math.PI / 2;
    zArrow.position.set(0, 0, WORLD_HALF + 0.85);
    this.scene.add(zArrow);

    var zLabel = createTextSprite('+z (k)', '#334155');
    zLabel.position.set(0, 0.55, WORLD_HALF + 0.9);
    this.scene.add(zLabel);

    // X and Y reference axes at wave entry
    var originZ = -WORLD_HALF - 0.3;
    var xGeom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, originZ),
      new THREE.Vector3(2.2, 0, originZ)
    ]);
    this.scene.add(new THREE.Line(xGeom, new THREE.LineBasicMaterial({ color: 0xd94336 })));
    var xLabel = createTextSprite('x (Ex)', '#D94336');
    xLabel.position.set(2.55, 0.25, originZ);
    this.scene.add(xLabel);

    var yGeom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, originZ),
      new THREE.Vector3(0, 2.2, originZ)
    ]);
    this.scene.add(new THREE.Line(yGeom, new THREE.LineBasicMaterial({ color: 0x2a8f5b })));
    var yLabel = createTextSprite('y (Ey)', '#2A8F5B');
    yLabel.position.set(0, 2.55, originZ);
    this.scene.add(yLabel);
  };

  Simulation3D.prototype._buildCrystal = function () {
    var boxGeom = new THREE.BoxGeometry(4.4, 4.4, 1);
    var boxMat = new THREE.MeshPhongMaterial({
      color: 0x3399cc,
      transparent: true,
      opacity: 0.14,
      shininess: 80,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.crystalMesh = new THREE.Mesh(boxGeom, boxMat);
    this.scene.add(this.crystalMesh);

    var edgesGeom = new THREE.EdgesGeometry(boxGeom);
    var edgesMat = new THREE.LineBasicMaterial({
      color: 0x337ab7,
      transparent: true,
      opacity: 0.65
    });
    this.crystalEdges = new THREE.LineSegments(edgesGeom, edgesMat);
    this.scene.add(this.crystalEdges);

    this.crystalLabel = createTextSprite('Crystal', '#163B65');
    this.crystalLabel.position.set(0, 2.6, 0);
    this.scene.add(this.crystalLabel);
  };

  Simulation3D.prototype._buildWaveGeometries = function () {
    var exGeom = new THREE.BufferGeometry();
    exGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N_SAMPLES * 3), 3));
    this.exLine = new THREE.Line(exGeom, new THREE.LineBasicMaterial({ color: 0xd94336 }));
    this.scene.add(this.exLine);

    var eyGeom = new THREE.BufferGeometry();
    eyGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N_SAMPLES * 3), 3));
    this.eyLine = new THREE.Line(eyGeom, new THREE.LineBasicMaterial({ color: 0x2a8f5b }));
    this.scene.add(this.eyLine);

    var resGeom = new THREE.BufferGeometry();
    resGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N_SAMPLES * 3), 3));
    this.resLine = new THREE.Line(resGeom, new THREE.LineBasicMaterial({ color: 0x1d4ed8 }));
    this.scene.add(this.resLine);

    var vecGeom = new THREE.BufferGeometry();
    vecGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N_VECTORS * 2 * 3), 3));
    this.vectorLines = new THREE.LineSegments(
      vecGeom,
      new THREE.LineBasicMaterial({ color: 0x2563eb, transparent: true, opacity: 0.65 })
    );
    this.scene.add(this.vectorLines);

    var tipsGeom = new THREE.BufferGeometry();
    tipsGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N_VECTORS * 3), 3));
    this.vectorTips = new THREE.Points(
      tipsGeom,
      new THREE.PointsMaterial({ color: 0x1e40af, size: 0.13, sizeAttenuation: true })
    );
    this.scene.add(this.vectorTips);
  };

  Simulation3D.prototype._buildProbe = function () {
    this.probeGroup = new THREE.Group();

    var framePts = [
      new THREE.Vector3(-2.1, -2.1, 0),
      new THREE.Vector3(2.1, -2.1, 0),
      new THREE.Vector3(2.1, 2.1, 0),
      new THREE.Vector3(-2.1, 2.1, 0),
      new THREE.Vector3(-2.1, -2.1, 0)
    ];
    var frameGeom = new THREE.BufferGeometry().setFromPoints(framePts);
    var frameLine = new THREE.Line(frameGeom, new THREE.LineBasicMaterial({ color: 0xff6600 }));
    this.probeGroup.add(frameLine);

    var planeGeom = new THREE.PlaneGeometry(4.2, 4.2);
    var planeMat = new THREE.MeshBasicMaterial({
      color: 0xff6600,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.probeGroup.add(new THREE.Mesh(planeGeom, planeMat));

    this.probeArrow = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 0, 0),
      1,
      0xff6600,
      0.28,
      0.16
    );
    this.probeGroup.add(this.probeArrow);

    this.scene.add(this.probeGroup);
  };

  Simulation3D.prototype.setVisibility = function (opts) {
    this.showEx = opts.showEx;
    this.showEy = opts.showEy;
    this.showVec = opts.showVec;
    if (!this.initialized) return;
    this.exLine.visible = this.showEx;
    this.eyLine.visible = this.showEy;
    this.vectorLines.visible = this.showVec;
    this.vectorTips.visible = this.showVec;
  };

  Simulation3D.prototype.resize = function () {
    if (!this.initialized || this.failed) return;
    var width = this.container.clientWidth;
    var height = this.container.clientHeight;
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  Simulation3D.prototype.update = function (params, omegaT) {
    if (!this.initialized || this.failed) return;

    var bounds = global.OpticsPhysics.getZBounds(params.lengthUm);
    var zMin = bounds.zMin;
    var zMax = bounds.zMax;
    var zSpan = zMax - zMin;

    function mapZ(zUm) {
      return -WORLD_HALF + ((zUm - zMin) / zSpan) * WORLD_SPAN;
    }

    // Update crystal block span [0, L]
    var z0World = mapZ(0);
    var zLWorld = mapZ(params.lengthUm);
    var crystalWorldLen = Math.max(0.05, zLWorld - z0World);
    var crystalCenterZ = 0.5 * (z0World + zLWorld);

    this.crystalMesh.scale.set(1, 1, crystalWorldLen);
    this.crystalMesh.position.z = crystalCenterZ;
    this.crystalEdges.scale.set(1, 1, crystalWorldLen);
    this.crystalEdges.position.z = crystalCenterZ;
    this.crystalLabel.position.z = crystalCenterZ;

    // Field amplitude scaling so waves fit cleanly inside [-2, +2]
    var maxAmp = Math.max(params.ax, params.ay, 1.0);
    var fieldScale = 1.45 / maxAmp;

    var exArr = this.exLine.geometry.attributes.position.array;
    var eyArr = this.eyLine.geometry.attributes.position.array;
    var resArr = this.resLine.geometry.attributes.position.array;

    for (var i = 0; i < N_SAMPLES; i++) {
      var frac = i / (N_SAMPLES - 1);
      var zUm = zMin + frac * zSpan;
      var zW = -WORLD_HALF + frac * WORLD_SPAN;
      var f = global.OpticsPhysics.evaluateField(params, zUm, omegaT);
      var xW = f.ex * fieldScale;
      var yW = f.ey * fieldScale;
      var idx = i * 3;

      exArr[idx] = xW;
      exArr[idx + 1] = 0;
      exArr[idx + 2] = zW;

      eyArr[idx] = 0;
      eyArr[idx + 1] = yW;
      eyArr[idx + 2] = zW;

      resArr[idx] = xW;
      resArr[idx + 1] = yW;
      resArr[idx + 2] = zW;
    }

    this.exLine.geometry.attributes.position.needsUpdate = true;
    this.eyLine.geometry.attributes.position.needsUpdate = true;
    this.resLine.geometry.attributes.position.needsUpdate = true;

    // Update resultant E vector needles
    var vecArr = this.vectorLines.geometry.attributes.position.array;
    var tipArr = this.vectorTips.geometry.attributes.position.array;
    for (var j = 0; j < N_VECTORS; j++) {
      var vf = j / (N_VECTORS - 1);
      var vzUm = zMin + vf * zSpan;
      var vzW = -WORLD_HALF + vf * WORLD_SPAN;
      var fld = global.OpticsPhysics.evaluateField(params, vzUm, omegaT);
      var vxW = fld.ex * fieldScale;
      var vyW = fld.ey * fieldScale;

      var vIdx = j * 6;
      vecArr[vIdx] = 0;
      vecArr[vIdx + 1] = 0;
      vecArr[vIdx + 2] = vzW;
      vecArr[vIdx + 3] = vxW;
      vecArr[vIdx + 4] = vyW;
      vecArr[vIdx + 5] = vzW;

      var tIdx = j * 3;
      tipArr[tIdx] = vxW;
      tipArr[tIdx + 1] = vyW;
      tipArr[tIdx + 2] = vzW;
    }
    this.vectorLines.geometry.attributes.position.needsUpdate = true;
    this.vectorTips.geometry.attributes.position.needsUpdate = true;

    // Update probe plane & vector
    var clampedProbe = global.OpticsPhysics.clamp(params.probeZUm, zMin, zMax);
    this.probeGroup.position.z = mapZ(clampedProbe);
    var pf = global.OpticsPhysics.evaluateField(params, clampedProbe, omegaT);
    var px = pf.ex * fieldScale;
    var py = pf.ey * fieldScale;
    var pMag = Math.hypot(px, py);

    if (pMag > 0.02) {
      this.probeArrow.visible = true;
      this.probeArrow.setDirection(new THREE.Vector3(px / pMag, py / pMag, 0));
      this.probeArrow.setLength(pMag, Math.min(0.28, pMag * 0.4), Math.min(0.15, pMag * 0.25));
    } else {
      this.probeArrow.visible = false;
    }

    if (this.controls) {
      this.controls.update();
    }
    this.renderer.render(this.scene, this.camera);
  };

  Simulation3D.prototype.getCanvas = function () {
    return this.renderer ? this.renderer.domElement : null;
  };

  global.Simulation3D = Simulation3D;
})(window);
