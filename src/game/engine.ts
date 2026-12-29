import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getAssistant, getPlanet, PlanetData } from './data';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { buildWorld, groundHeightAt, WorldRefs, WATER_LEVEL } from './worldBuilder';
import {
  CompanionRig,
  createCompanion,
  createEnemyMesh,
  createHunterAvatar,
  EnemyKind,
  EnemyMesh,
  HunterRig,
} from './characterBuilder';
import { SoundEngine } from './audio';

export type GameMode = 'title' | 'hub' | 'hunt';
export type CameraPreset = 'overview' | 'companion' | 'village';
export type HuntPhase = 'playing' | 'paused' | 'victory' | 'gameover';

export interface HuntHudState {
  phase: HuntPhase;
  score: number;
  combo: number;
  hp: number;
  maxHp: number;
  timeLeft: number;
  wave: number;
  rewardCoins: number;
  kills: number;
}

export interface EngineCallbacks {
  onCompanionClick?: () => void;
  onHuntUpdate?: (state: HuntHudState) => void;
  onHuntEnd?: (state: HuntHudState) => void;
  onContextLost?: (lost: boolean) => void;
}

interface Projectile {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  active: boolean;
}

interface EnemyEntity {
  kind: EnemyKind;
  rig: EnemyMesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  hp: number;
  maxHp: number;
  state: 'orbit' | 'telegraph' | 'charge';
  timer: number;
  hitFlash: number;
  targetDir: THREE.Vector3;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

// Pre-allocated math helpers outside the render loop (zero GC churn)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camGoal = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class AenoEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private fog: THREE.FogExp2;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private textures: ProceduralTextureSet;
  private world: WorldRefs;
  private companion: CompanionRig;
  private hunter: HunterRig;
  private sound: SoundEngine;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private pmremEnv: THREE.WebGLRenderTarget;

  private mode: GameMode = 'title';
  private planet: PlanetData;
  private builtIds = new Set<string>();
  private droneCount = 0;
  private mutationLevel = 0;

  // Camera transition state for hub presets
  private presetActive = false;
  private presetPos = new THREE.Vector3(16, 8.8, 19);
  private presetLook = new THREE.Vector3(0, 1.8, 0);

  // Input state (separating continuous held vs edge-triggered actions)
  private keysHeld = new Set<string>();
  private fireBuffered = 0;
  private dashBuffered = 0;
  private pointerNdc = new THREE.Vector2(0, 0);
  private virtualMove = new THREE.Vector2(0, 0);
  private raycaster = new THREE.Raycaster();

  // Hunt mini-game state
  private huntGroup = new THREE.Group();
  private huntPhase: HuntPhase = 'playing';
  private huntScore = 0;
  private huntCombo = 0;
  private huntComboTimer = 0;
  private huntHp = 5;
  private huntMaxHp = 5;
  private huntTime = 60;
  private huntWave = 1;
  private huntKills = 0;
  private huntSpawnTimer = 0.5;
  private huntInvuln = 0;
  private huntDashTimer = 0;
  private huntDashCooldown = 0;
  private huntFireCooldown = 0;
  private huntShake = 0;
  private hitstopTimer = 0;
  private hunterPos = new THREE.Vector3(0, 0, 12);
  private hunterVel = new THREE.Vector3();
  private hunterYaw = Math.PI;
  private huntEmitTimer = 0;

  private projectiles: Projectile[] = [];
  private enemies: EnemyEntity[] = [];
  private particles: BurstParticle[] = [];
  private arenaRing: THREE.Mesh;

  private frameId = 0;
  private running = true;
  private lastNow = performance.now();
  private elapsed = 0;

  constructor(
    container: HTMLElement,
    initialPlanet: PlanetData,
    sound: SoundEngine,
    callbacks: EngineCallbacks = {}
  ) {
    this.container = container;
    this.planet = initialPlanet;
    this.sound = sound;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = initialPlanet.biome.exposure;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(initialPlanet.biome.fog, 0.0115);
    this.scene.fog = this.fog;

    // Mandatory studio environment map for PBR metalness/clearcoat richness
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmremEnv = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.pmremEnv.texture;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.2, 460);
    this.camera.position.set(17, 9.2, 20.5);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 6.5;
    this.controls.maxDistance = 38;
    this.controls.maxPolarAngle = Math.PI * 0.475;
    this.controls.target.set(0, 1.8, 0);
    this.controls.addEventListener('start', () => {
      this.presetActive = false;
    });

    // Warm/cool 3-point sunlit outdoor rig
    this.hemiLight = new THREE.HemisphereLight(
      initialPlanet.biome.hemiSky,
      initialPlanet.biome.hemiGround,
      1.05
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(initialPlanet.biome.sunColor, 2.85);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 95;
    this.keyLight.shadow.camera.left = -28;
    this.keyLight.shadow.camera.right = 28;
    this.keyLight.shadow.camera.top = 28;
    this.keyLight.shadow.camera.bottom = -28;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(initialPlanet.biome.rimColor, 0.85);
    this.scene.add(this.rimLight);
    this.syncSunPosition(initialPlanet);

    this.textures = createProceduralTextures(this.renderer);
    this.world = buildWorld(initialPlanet.biome, this.textures, this.fog);
    this.scene.add(this.world.group);

    this.companion = createCompanion(getAssistant(initialPlanet), this.textures);
    this.placeCompanion();
    this.scene.add(this.companion.root);

    // Hunt mini-game group (toggled cleanly inside the exact same scene & renderer!)
    this.huntGroup.visible = false;
    this.hunter = createHunterAvatar(initialPlanet.biome.accent, this.textures);
    this.huntGroup.add(this.hunter.root);

    // Subtle glowing arena boundary ring shown only during Wild Hunt
    this.arenaRing = new THREE.Mesh(
      new THREE.RingGeometry(20.6, 21.15, 64),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(initialPlanet.biome.accent),
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.arenaRing.rotation.x = -Math.PI / 2;
    this.arenaRing.position.y = 0.25;
    this.huntGroup.add(this.arenaRing);

    this.scene.add(this.huntGroup);
    this.initPools();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private placeCompanion() {
    const cx = -2.2;
    const cz = 5.4;
    this.companion.root.position.set(cx, groundHeightAt(cx, cz), cz);
    this.companion.root.rotation.y = 0.42;
    this.companion.setMutationLevel(this.mutationLevel);
  }

  private syncSunPosition(planet: PlanetData) {
    const elev = THREE.MathUtils.degToRad(planet.biome.sunElevationDeg);
    const azim = THREE.MathUtils.degToRad(planet.biome.sunAzimuthDeg);
    const sx = Math.cos(elev) * Math.cos(azim);
    const sy = Math.sin(elev);
    const sz = Math.cos(elev) * Math.sin(azim);
    this.keyLight.position.set(sx * 42, Math.max(12, sy * 42), sz * 42);
    this.keyLight.color.set(planet.biome.sunColor);
    this.hemiLight.color.set(planet.biome.hemiSky);
    this.hemiLight.groundColor.set(planet.biome.hemiGround);
    this.rimLight.color.set(planet.biome.rimColor);
    this.rimLight.position.set(-sx * 28, 12, -sz * 28);
    this.renderer.toneMappingExposure = planet.biome.exposure;
  }

  private initPools() {
    const projGeo = new THREE.SphereGeometry(0.26, 10, 10);
    const projMat = new THREE.MeshBasicMaterial({ color: 0xfff5c0 });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(projGeo, projMat);
      m.visible = false;
      this.huntGroup.add(m);
      this.projectiles.push({ mesh: m, vel: new THREE.Vector3(), life: 0, active: false });
    }

    const pGeo = new THREE.OctahedronGeometry(0.16, 0);
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
      const m = new THREE.Mesh(pGeo, mat);
      m.visible = false;
      this.huntGroup.add(m);
      this.particles.push({ mesh: m, vel: new THREE.Vector3(), life: 0, maxLife: 0.4 });
    }
  }

  private spawnBurst(pos: THREE.Vector3, colorHex: number, count = 10, speed = 7.5) {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.life > 0) continue;
      p.mesh.position.copy(pos);
      p.mesh.visible = true;
      p.mesh.scale.setScalar(0.8 + Math.random() * 0.7);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = 1;
      const a = Math.random() * Math.PI * 2;
      const up = 2.0 + Math.random() * 4.5;
      p.vel.set(Math.cos(a) * (speed * (0.4 + Math.random() * 0.7)), up, Math.sin(a) * (speed * (0.4 + Math.random() * 0.7)));
      p.maxLife = 0.35 + Math.random() * 0.3;
      p.life = p.maxLife;
      spawned++;
      if (spawned >= count) break;
    }
  }

  // Public API for React shell
  setMode(next: GameMode) {
    this.mode = next;
    if (next === 'hunt') {
      this.companion.root.visible = false;
      this.huntGroup.visible = true;
      this.controls.enabled = false;
      this.startHuntRun();
    } else {
      this.companion.root.visible = true;
      this.huntGroup.visible = false;
      this.clearHuntEntities();
      this.controls.enabled = next === 'hub';
      this.camera.fov = 48;
      this.camera.updateProjectionMatrix();
      if (next === 'hub') {
        this.setCameraPreset('overview');
      }
    }
  }

  setCameraPreset(preset: CameraPreset) {
    if (this.mode !== 'hub') return;
    this.presetActive = true;
    if (preset === 'overview') {
      this.presetPos.set(17, 9.2, 20.5);
      this.presetLook.set(0, 1.8, 0);
    } else if (preset === 'companion') {
      const cp = this.companion.root.position;
      this.presetPos.set(cp.x + 2.8, cp.y + 2.1, cp.z + 5.2);
      this.presetLook.set(cp.x, cp.y + 1.05, cp.z);
    } else {
      this.presetPos.set(-14, 13.5, 22);
      this.presetLook.set(0, 1.5, -2.5);
    }
  }

  setPlanet(planet: PlanetData) {
    this.planet = planet;
    this.syncSunPosition(planet);
    this.world.applyBiome(planet.biome, this.fog);
    (this.arenaRing.material as THREE.MeshBasicMaterial).color.set(planet.biome.accent);

    // Swap companion cleanly
    this.scene.remove(this.companion.root);
    this.companion = createCompanion(getAssistant(planet), this.textures);
    this.placeCompanion();
    this.companion.root.visible = this.mode !== 'hunt';
    this.scene.add(this.companion.root);
    this.companion.triggerHop();
  }

  syncState(builtIds: string[], droneCount: number, mutationLevel: number) {
    this.builtIds = new Set(builtIds);
    this.droneCount = droneCount;
    this.mutationLevel = mutationLevel;
    this.companion.setMutationLevel(mutationLevel);
  }

  hopCompanion() {
    this.companion.triggerHop();
    this.sound.chirp();
  }

  setVirtualMove(x: number, y: number) {
    this.virtualMove.set(x, y);
  }

  triggerFire() {
    if (this.mode === 'hunt' && this.huntPhase === 'playing') {
      this.fireBuffered = 0.14;
    }
  }

  triggerDash() {
    if (this.mode === 'hunt' && this.huntPhase === 'playing') {
      this.dashBuffered = 0.14;
    }
  }

  togglePauseHunt() {
    if (this.mode !== 'hunt') return;
    if (this.huntPhase === 'playing') {
      this.huntPhase = 'paused';
      this.emitHuntHud();
    } else if (this.huntPhase === 'paused') {
      this.huntPhase = 'playing';
      this.emitHuntHud();
    }
  }

  startHuntRun() {
    this.clearHuntEntities();
    this.huntPhase = 'playing';
    this.huntScore = 0;
    this.huntCombo = 0;
    this.huntComboTimer = 0;
    this.huntHp = 5;
    this.huntMaxHp = 5;
    this.huntTime = 60;
    this.huntWave = 1;
    this.huntKills = 0;
    this.huntSpawnTimer = 0.35;
    this.huntInvuln = 0;
    this.huntDashTimer = 0;
    this.huntDashCooldown = 0;
    this.huntFireCooldown = 0;
    this.huntShake = 0;
    this.hitstopTimer = 0;
    this.hunterPos.set(0, groundHeightAt(0, 12), 12);
    this.hunterVel.set(0, 0, 0);
    this.hunterYaw = Math.PI;
    this.hunter.root.position.copy(this.hunterPos);
    this.hunter.root.rotation.y = this.hunterYaw;

    // Seed initial visible wave immediately so the action starts alive on frame 1
    this.spawnEnemy('wisp');
    this.spawnEnemy('wisp');
    this.spawnEnemy('golden');
    this.emitHuntHud();
  }

  private clearHuntEntities() {
    for (const e of this.enemies) {
      this.huntGroup.remove(e.rig.group);
    }
    this.enemies = [];
    for (const p of this.projectiles) {
      p.active = false;
      p.mesh.visible = false;
    }
    for (const pt of this.particles) {
      pt.life = 0;
      pt.mesh.visible = false;
    }
  }

  private spawnEnemy(forcedKind?: EnemyKind) {
    const roll = Math.random();
    const kind: EnemyKind =
      forcedKind || (roll < 0.16 ? 'golden' : roll < 0.44 + this.huntWave * 0.04 ? 'charger' : 'wisp');
    const rig = createEnemyMesh(kind);
    const angle = Math.random() * Math.PI * 2;
    const radius = 14 + Math.random() * 5.2;
    const ex = Math.cos(angle) * radius;
    const ez = Math.sin(angle) * radius;
    const pos = new THREE.Vector3(ex, Math.max(WATER_LEVEL + 0.5, groundHeightAt(ex, ez)), ez);
    rig.group.position.copy(pos);
    this.huntGroup.add(rig.group);

    const maxHp = kind === 'charger' ? 2 + Math.floor(this.huntWave / 3) : kind === 'golden' ? 1 : 1;
    this.enemies.push({
      kind,
      rig,
      pos,
      vel: new THREE.Vector3(),
      hp: maxHp,
      maxHp,
      state: 'orbit',
      timer: 1.5 + Math.random() * 2.0,
      hitFlash: 0,
      targetDir: new THREE.Vector3(0, 0, 1),
    });
  }

  private computeRewardCoins(): number {
    return Math.max(10, Math.floor(this.huntScore * 0.12));
  }

  private emitHuntHud() {
    this.callbacks.onHuntUpdate?.({
      phase: this.huntPhase,
      score: this.huntScore,
      combo: this.huntCombo,
      hp: this.huntHp,
      maxHp: this.huntMaxHp,
      timeLeft: Math.ceil(this.huntTime),
      wave: this.huntWave,
      rewardCoins: this.computeRewardCoins(),
      kills: this.huntKills,
    });
  }

  private fireProjectile() {
    const proj = this.projectiles.find((p) => !p.active);
    if (!proj) return;

    // Smart aim-assist toward nearest enemy in front hemisphere so trackpad & mobile feel razor sharp
    const dir = new THREE.Vector3(Math.sin(this.hunterYaw), 0, Math.cos(this.hunterYaw)).normalize();
    let bestScore = -Infinity;
    for (const e of this.enemies) {
      _v1.subVectors(e.pos, this.hunterPos);
      _v1.y = 0;
      const d = _v1.length();
      if (d > 26 || d < 0.2) continue;
      _v1.normalize();
      const align = _v1.dot(dir);
      if (align > 0.32) {
        const s = align * 1.4 - d * 0.03;
        if (s > bestScore) {
          bestScore = s;
          dir.copy(_v1);
        }
      }
    }

    // Face fired direction briskly
    this.hunterYaw = Math.atan2(dir.x, dir.z);

    proj.active = true;
    proj.life = 1.4;
    proj.mesh.visible = true;
    proj.mesh.position.set(this.hunterPos.x + dir.x * 1.15, this.hunterPos.y + 1.35, this.hunterPos.z + dir.z * 1.15);
    proj.vel.copy(dir).multiplyScalar(32);

    this.huntFireCooldown = 0.2;
    this.huntShake = Math.max(this.huntShake, 0.09);
    this.spawnBurst(proj.mesh.position, 0xfff3b0, 4, 4.2);
    this.sound.shoot();
  }

  private updateHunt(dt: number) {
    if (this.huntPhase !== 'playing') return;

    // Impact hitstop freezes motion briefly for punchy tactile weight
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    this.huntTime = Math.max(0, this.huntTime - dt);
    this.huntWave = 1 + Math.floor((60 - this.huntTime) / 15);
    if (this.huntInvuln > 0) this.huntInvuln -= dt;
    if (this.huntFireCooldown > 0) this.huntFireCooldown -= dt;
    if (this.huntDashCooldown > 0) this.huntDashCooldown -= dt;
    if (this.huntDashTimer > 0) this.huntDashTimer -= dt;
    if (this.fireBuffered > 0) this.fireBuffered -= dt;
    if (this.dashBuffered > 0) this.dashBuffered -= dt;
    if (this.huntComboTimer > 0) {
      this.huntComboTimer -= dt;
      if (this.huntComboTimer <= 0) this.huntCombo = 0;
    }

    // Compute camera-relative ground movement axes
    const forward = _v1.set(0, 0, -1);
    const right = _v2.set(1, 0, 0);
    let ix = this.virtualMove.x;
    let iz = this.virtualMove.y;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) ix -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) ix += 1;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) iz += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) iz -= 1;

    _v3.set(0, 0, 0).addScaledVector(right, ix).addScaledVector(forward, iz);
    if (_v3.lengthSq() > 0.01) {
      _v3.normalize();
      const targetYaw = Math.atan2(_v3.x, _v3.z);
      let diff = targetYaw - this.hunterYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.hunterYaw += diff * Math.min(1, dt * 14);
    }

    // Buffered Dash
    if (this.dashBuffered > 0 && this.huntDashCooldown <= 0) {
      this.dashBuffered = 0;
      this.huntDashTimer = 0.22;
      this.huntDashCooldown = 0.9;
      this.huntInvuln = Math.max(this.huntInvuln, 0.28);
      if (_v3.lengthSq() < 0.01) _v3.set(Math.sin(this.hunterYaw), 0, Math.cos(this.hunterYaw));
      this.hunterVel.copy(_v3).multiplyScalar(25);
      this.spawnBurst(this.hunterPos, 0xfff5d6, 9, 5.5);
      this.sound.dash();
    }

    const maxSpeed = this.huntDashTimer > 0 ? 25 : 11.4;
    const goalVx = _v3.x * maxSpeed;
    const goalVz = _v3.z * maxSpeed;
    this.hunterVel.x = THREE.MathUtils.damp(this.hunterVel.x, goalVx, this.huntDashTimer > 0 ? 4 : 11, dt);
    this.hunterVel.z = THREE.MathUtils.damp(this.hunterVel.z, goalVz, this.huntDashTimer > 0 ? 4 : 11, dt);

    this.hunterPos.x += this.hunterVel.x * dt;
    this.hunterPos.z += this.hunterVel.z * dt;

    // Keep inside natural valley arena ring and outside sanctuary core pillar
    const distFromCenter = Math.hypot(this.hunterPos.x, this.hunterPos.z);
    if (distFromCenter > 20.3) {
      this.hunterPos.x *= 20.3 / distFromCenter;
      this.hunterPos.z *= 20.3 / distFromCenter;
    } else if (distFromCenter < 4.9) {
      const s = 4.9 / Math.max(0.01, distFromCenter);
      this.hunterPos.x *= s;
      this.hunterPos.z *= s;
    }

    const groundY = Math.max(WATER_LEVEL + 0.15, groundHeightAt(this.hunterPos.x, this.hunterPos.z));
    this.hunterPos.y = groundY;
    this.hunter.root.position.copy(this.hunterPos);
    this.hunter.root.rotation.y = this.hunterYaw;
    const speed = Math.hypot(this.hunterVel.x, this.hunterVel.z);
    this.hunter.update(this.elapsed, dt, speed, this.huntDashTimer > 0);

    // Buffered Fire
    if (this.fireBuffered > 0 && this.huntFireCooldown <= 0) {
      this.fireBuffered = 0;
      this.fireProjectile();
    }

    // Spawn enemies smoothly with wave difficulty ramp
    this.huntSpawnTimer -= dt;
    const maxEnemies = 5 + this.huntWave * 2;
    if (this.huntSpawnTimer <= 0 && this.enemies.length < maxEnemies) {
      this.spawnEnemy();
      this.huntSpawnTimer = Math.max(0.68, 2.0 - this.huntWave * 0.24);
    }

    // Update projectiles & check hits
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const dx = p.mesh.position.x - e.pos.x;
        const dz = p.mesh.position.z - e.pos.z;
        if (dx * dx + dz * dz < (e.kind === 'charger' ? 2.1 : 1.7)) {
          p.active = false;
          p.mesh.visible = false;
          e.hp -= 1;
          e.hitFlash = 0.12;
          this.spawnBurst(e.pos.clone().setY(e.pos.y + 1.1), e.kind === 'golden' ? 0xfde047 : 0x7dd3fc, 10, 8.2);
          if (e.hp <= 0) {
            this.huntKills += 1;
            this.huntCombo += 1;
            this.huntComboTimer = 3.2;
            const basePts = e.kind === 'golden' ? 180 : e.kind === 'charger' ? 110 : 60;
            this.huntScore += basePts * Math.min(8, Math.max(1, this.huntCombo));
            this.huntShake = Math.max(this.huntShake, e.kind === 'wisp' ? 0.18 : 0.34);
            if (e.kind !== 'wisp') this.hitstopTimer = 0.04;
            this.spawnBurst(e.pos.clone().setY(e.pos.y + 1.2), e.kind === 'golden' ? 0xfbbf24 : 0xf43f5e, 16, 10.5);
            this.sound.hit(this.huntCombo);
            this.huntGroup.remove(e.rig.group);
            this.enemies.splice(i, 1);
            this.emitHuntHud();
          } else {
            this.sound.hit(1);
          }
          break;
        }
      }
    }

    // Update enemies with distinct behaviors & visible telegraph windups
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.timer -= dt;
      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        e.rig.coreMat.emissive.setHex(0xffffff);
        e.rig.coreMat.emissiveIntensity = 1.6;
      } else {
        e.rig.coreMat.emissive.setHex(
          e.kind === 'golden' ? 0xfbbf24 : e.kind === 'charger' ? 0xf43f5e : 0x38bdf8
        );
        e.rig.coreMat.emissiveIntensity = e.state === 'telegraph' ? 1.35 : 0.55;
      }

      const toPlayer = _v1.subVectors(this.hunterPos, e.pos);
      toPlayer.y = 0;
      const dist = toPlayer.length();
      if (dist > 0.01) toPlayer.multiplyScalar(1 / dist);

      const ringMat = e.rig.telegraphRing.material as THREE.MeshBasicMaterial;
      if (e.kind === 'charger') {
        if (e.state === 'orbit') {
          e.vel.x = THREE.MathUtils.damp(e.vel.x, toPlayer.x * (3.2 + this.huntWave * 0.35), 4, dt);
          e.vel.z = THREE.MathUtils.damp(e.vel.z, toPlayer.z * (3.2 + this.huntWave * 0.35), 4, dt);
          ringMat.opacity = 0.28;
          e.rig.telegraphRing.scale.setScalar(1.0);
          if (dist < 12.5 && e.timer <= 0) {
            e.state = 'telegraph';
            e.timer = 0.65;
            e.targetDir.copy(toPlayer);
            e.vel.set(0, 0, 0);
            this.sound.telegraph();
          }
        } else if (e.state === 'telegraph') {
          // Expanding pulsing ring warns player to dodge!
          ringMat.opacity = 0.85;
          e.rig.telegraphRing.scale.setScalar(1.0 + (0.65 - e.timer) * 1.45);
          e.rig.spinPart.rotation.y += dt * 10;
          if (e.timer <= 0) {
            e.state = 'charge';
            e.timer = 0.72;
            e.vel.copy(e.targetDir).multiplyScalar(18.5);
          }
        } else {
          ringMat.opacity = 0.55;
          e.rig.telegraphRing.scale.setScalar(1.1);
          if (e.timer <= 0) {
            e.state = 'orbit';
            e.timer = 2.1;
          }
        }
      } else if (e.kind === 'golden') {
        // Golden relic glides along sweeping arc
        e.vel.set(-toPlayer.z * 5.2, 0, toPlayer.x * 5.2);
        e.rig.spinPart.rotation.y += dt * 2.8;
        ringMat.opacity = 0.35 + Math.sin(this.elapsed * 6) * 0.15;
      } else {
        // Wisp weaves toward player
        const strafe = Math.sin(this.elapsed * 2.2 + i) * 0.55;
        e.vel.x = (toPlayer.x - toPlayer.z * strafe) * (4.1 + this.huntWave * 0.45);
        e.vel.z = (toPlayer.z + toPlayer.x * strafe) * (4.1 + this.huntWave * 0.45);
        e.rig.spinPart.rotation.y += dt * 2.2;
      }

      e.pos.x += e.vel.x * dt;
      e.pos.z += e.vel.z * dt;
      const er = Math.hypot(e.pos.x, e.pos.z);
      if (er > 20.6) {
        e.pos.x *= 20.6 / er;
        e.pos.z *= 20.6 / er;
      }
      e.pos.y = Math.max(WATER_LEVEL + 0.15, groundHeightAt(e.pos.x, e.pos.z));
      e.rig.group.position.copy(e.pos);
      if (e.vel.lengthSq() > 0.4 && e.kind === 'charger') {
        e.rig.group.rotation.y = Math.atan2(e.vel.x, e.vel.z);
      }

      // Check collision with hunter
      if (dist < 1.38 && this.huntInvuln <= 0 && e.kind !== 'golden') {
        this.huntHp -= 1;
        this.huntInvuln = 1.15;
        this.huntCombo = 0;
        this.huntShake = 0.5;
        this.hitstopTimer = 0.05;
        this.spawnBurst(this.hunterPos.clone().setY(this.hunterPos.y + 1.0), 0xfb7185, 14, 7.5);
        this.sound.playerHurt();
        this.emitHuntHud();
        if (this.huntHp <= 0) {
          this.huntPhase = 'gameover';
          this.sound.gameOver();
          const finalState: HuntHudState = {
            phase: 'gameover',
            score: this.huntScore,
            combo: this.huntCombo,
            hp: 0,
            maxHp: this.huntMaxHp,
            timeLeft: Math.ceil(this.huntTime),
            wave: this.huntWave,
            rewardCoins: this.computeRewardCoins(),
            kills: this.huntKills,
          };
          this.callbacks.onHuntUpdate?.(finalState);
          this.callbacks.onHuntEnd?.(finalState);
          return;
        }
      }
    }

    // Victory at timer completion
    if (this.huntTime <= 0) {
      this.huntPhase = 'victory';
      this.sound.victory();
      const finalState: HuntHudState = {
        phase: 'victory',
        score: this.huntScore,
        combo: this.huntCombo,
        hp: this.huntHp,
        maxHp: this.huntMaxHp,
        timeLeft: 0,
        wave: this.huntWave,
        rewardCoins: this.computeRewardCoins() + 40,
        kills: this.huntKills,
      };
      this.callbacks.onHuntUpdate?.(finalState);
      this.callbacks.onHuntEnd?.(finalState);
      return;
    }

    this.huntEmitTimer += dt;
    if (this.huntEmitTimer >= 0.25) {
      this.huntEmitTimer = 0;
      this.emitHuntHud();
    }

    // Update impact particles
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= 16 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const t = p.life / p.maxLife;
      p.mesh.scale.setScalar(0.5 + t * 0.9);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = t;
    }

    // Dynamic chase camera with FOV surge & decaying screen shake
    const targetFov = this.huntDashTimer > 0 ? 59 : 50 + Math.min(4.5, speed * 0.22);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();

    _camGoal.set(this.hunterPos.x * 0.85, this.hunterPos.y + 11.2, this.hunterPos.z + 15.6);
    _camTarget.set(this.hunterPos.x * 0.72, this.hunterPos.y + 1.2, this.hunterPos.z - 1.5);
    this.camera.position.lerp(_camGoal, 1 - Math.exp(-6.5 * dt));

    if (this.huntShake > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.huntShake;
      this.camera.position.y += (Math.random() - 0.5) * this.huntShake;
      this.huntShake = THREE.MathUtils.damp(this.huntShake, 0, 14, dt);
    }
    this.camera.lookAt(_camTarget);
  }

  private tick = () => {
    if (!this.running) return;
    const now = performance.now();
    const dt = Math.min((now - this.lastNow) / 1000, 0.05);
    this.lastNow = now;
    this.elapsed += dt;

    this.world.update(this.elapsed, dt, this.builtIds, this.droneCount);

    if (this.mode === 'title') {
      const a = this.elapsed * 0.14;
      this.camera.position.set(Math.sin(a) * 22, 8.4 + Math.sin(this.elapsed * 0.35) * 0.8, Math.cos(a) * 22);
      this.camera.lookAt(0, 2.2, 0);
      this.companion.update(this.elapsed, dt);
    } else if (this.mode === 'hub') {
      if (this.presetActive) {
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.presetPos.x, 4.5, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.presetPos.y, 4.5, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.presetPos.z, 4.5, dt);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.presetLook.x, 5.5, dt);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.presetLook.y, 5.5, dt);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.presetLook.z, 5.5, dt);
        if (this.camera.position.distanceTo(this.presetPos) < 0.15) {
          this.presetActive = false;
        }
      }
      this.controls.update();
      this.companion.update(this.elapsed, dt);
    } else {
      this.updateHunt(dt);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (!this.running) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    this.lastNow = performance.now();
    this.frameId = requestAnimationFrame(this.tick);
  }

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (!this.keysHeld.has(e.code)) {
      if (this.mode === 'hunt') {
        if (e.code === 'Space') {
          e.preventDefault();
          this.fireBuffered = 0.14;
        }
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          this.dashBuffered = 0.14;
        }
        if (e.code === 'Escape') {
          this.togglePauseHunt();
        }
      }
    }
    this.keysHeld.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
  };

  private handleBlur = () => {
    this.keysHeld.clear();
    this.virtualMove.set(0, 0);
  };

  private handlePointerDown = (e: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    if (this.mode === 'hunt' && this.huntPhase === 'playing') {
      this.fireBuffered = 0.14;
      return;
    }

    if (this.mode === 'hub') {
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hits = this.raycaster.intersectObject(this.companion.root, true);
      if (hits.length > 0) {
        this.companion.triggerHop();
        this.sound.chirp();
        this.callbacks.onCompanionClick?.();
      }
    }
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.(true);
  };

  private handleContextRestored = () => {
    this.callbacks.onContextLost?.(false);
  };

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  dispose() {
    this.running = false;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.controls.dispose();
    this.world.dispose();
    this.textures.dispose();
    this.pmremEnv.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
