import * as THREE from '../node_modules/three/build/three.module.js';

export class VaultScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x05080f, 0.08);

    this.camera = new THREE.PerspectiveCamera(
      55,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    this.camera.position.set(0, 1.6, 5.5);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

    // Lighting that reacts to pulse & suspicion
    this.ambient = new THREE.AmbientLight(0x1a2840, 0.8);
    this.scene.add(this.ambient);

    this.spotLight = new THREE.SpotLight(0x00d9ff, 3.5, 25, Math.PI / 5, 0.4);
    this.spotLight.position.set(0, 6, 2);
    this.scene.add(this.spotLight);

    // Interrogator Core (minimal floating monolith)
    const coreGeo = new THREE.OctahedronGeometry(0.9, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x0b1628,
      emissive: 0x00d9ff,
      emissiveIntensity: 0.6,
      metalness: 0.8,
      roughness: 0.2
    });
    this.core = new THREE.Mesh(coreGeo, coreMat);
    this.core.position.set(0, 1.6, 0);
    this.scene.add(this.core);

    // Breathing Pacing Ring
    const ringGeo = new THREE.TorusGeometry(1.7, 0.035, 16, 64);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00d9ff });
    this.breathRing = new THREE.Mesh(ringGeo, ringMat);
    this.breathRing.position.set(0, 1.6, 0);
    this.scene.add(this.breathRing);

    // Floor Grid
    const grid = new THREE.GridHelper(30, 30, 0x00d9ff, 0x111a2b);
    grid.position.y = -0.5;
    this.scene.add(grid);

    this.targetColor = new THREE.Color(0x00d9ff);
    this.currentColor = new THREE.Color(0x00d9ff);

    window.addEventListener('resize', () => this.onResize());
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  update({ suspicion = 0, breathScale = 1, pulseBeat = 0, confidence = 1 }) {
    // Shift vault lighting from cyan (calm) -> amber -> red (high suspicion)
    if (suspicion < 0.5) {
      this.targetColor.setHex(0x00d9ff).lerp(new THREE.Color(0xffaa00), suspicion * 2);
    } else {
      this.targetColor.setHex(0xffaa00).lerp(new THREE.Color(0xff2a4b), (suspicion - 0.5) * 2);
    }

    this.currentColor.lerp(this.targetColor, 0.08);
    this.spotLight.color.copy(this.currentColor);
    this.core.material.emissive.copy(this.currentColor);
    this.breathRing.material.color.copy(this.currentColor);

    // Diegetic pulse & breath animation
    this.core.rotation.y += 0.008 + suspicion * 0.03;
    this.core.rotation.x += 0.004;
    const scaleBoost = 1 + pulseBeat * 0.12;
    this.core.scale.set(scaleBoost, scaleBoost, scaleBoost);

    this.breathRing.scale.set(breathScale, breathScale, 1);

    // Signal confidence drives light flicker / static feel
    const flicker = confidence < 0.4 ? Math.random() * 1.5 : 0;
    this.spotLight.intensity = 3.2 + suspicion * 2.5 - flicker;

    this.renderer.render(this.scene, this.camera);
  }
}
