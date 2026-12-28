import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  createBridgeDeckMesh,
  createBuildingMesh,
  createDebrisClusterMesh,
  createDrainGrateMesh,
  createFloodBarrierMesh,
  createOutfallMesh,
  createPumpStationMesh,
  createRetentionBasinMesh,
  createStreetLampMesh,
  createTreeMesh,
  createVehicleMesh,
  SharedMaterials,
  createSharedMaterials,
} from './models';
import {
  applyTool,
  canPlaceTool,
  createGameState,
  getDistrictMetrics,
  getEngineeringRating,
  stepSimulation,
  triggerNextWaveNow,
} from './simulation';
import { getStageById } from './stages';
import { loadBestScores, saveBestScore } from './storage';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  FLOOD_CRITICAL_DEPTH,
  FLOOD_WARNING_DEPTH,
  GamePhase,
  GameState,
  HudSnapshot,
  PIPE_CAPACITY,
  RETENTION_CAPACITY,
  TILE_SIZE,
  ToolId,
} from './types';

export interface EngineToast {
  id: number;
  text: string;
  tone: 'ok' | 'warn' | 'error';
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onToast: (toast: EngineToast) => void;
  onToolChange?: (tool: ToolId) => void;
  onXRayChange?: (xray: boolean) => void;
}

const _dummy = new THREE.Object3D();
const _tempColor = new THREE.Color();
const _skyDay = new THREE.Color(0x9fb8d1);
const _skyStorm = new THREE.Color(0x4a5d73);
const _sunDay = new THREE.Color(0xfff1d6);
const _sunStorm = new THREE.Color(0x9cb3c9);
const _waterShallow = new THREE.Color(0x38bdf8);
const _waterDeep = new THREE.Color(0x1d4ed8);
const _waterWarn = new THREE.Color(0x0284c7);

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  color: THREE.Color;
}

interface TileVisual {
  x: number;
  z: number;
  worldX: number;
  worldZ: number;
  surfaceY: number;
  slab: THREE.Mesh;
  slabMat: THREE.MeshStandardMaterial;
  waterMesh: THREE.Mesh;
  hitbox: THREE.Mesh;
  structureGroup: THREE.Group | null;
  structureKind: string;
  debrisMesh: THREE.Group | null;
  pipeGroup: THREE.Group | null;
  pipeBuiltKey: string;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class FloodGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: ProceduralTextureSet;
  private mats: SharedMaterials;
  private sound = new SoundEngine();
  private isSoftwareGl: boolean;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;

  private boardGroup = new THREE.Group();
  private tileVisuals: TileVisual[][] = [];
  private hitboxes: THREE.Mesh[] = [];
  private vehicleMeshes = new Map<number, THREE.Group>();
  private vehiclesGroup = new THREE.Group();
  private ambientGroup = new THREE.Group();
  private apronMesh: THREE.Mesh | null = null;
  private canalSurfaceMeshes: THREE.Mesh[] = [];
  private waterShallowMat: THREE.MeshStandardMaterial;
  private waterWarnMat: THREE.MeshStandardMaterial;
  private waterDeepMat: THREE.MeshStandardMaterial;

  private hoverRing: THREE.Mesh;
  private hoverMat: THREE.MeshBasicMaterial;
  private hoverCell: { x: number; z: number } | null = null;

  // Rain streaks
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;
  private rainCount = 420;
  private rainSpeeds: Float32Array;

  // Pooled particle burst system (InstancedMesh)
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  private state: GameState;
  private activeTool: ToolId = 'drain';
  private xray = false;
  private speedMultiplier = 1;
  private bestScores: Record<number, number>;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private isDragging = false;
  private hoverThrottle = 0;

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private hudTimer = 0;
  private simTime = 0;
  private tourAngle = 0.65;
  private toastCounter = 1;
  private cameraShake = 0;
  private baseTarget = new THREE.Vector3(0, 0.2, 0.4);
  private resizeObserver: ResizeObserver;

  private keysHeld = new Set<string>();
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundContextLost: (e: Event) => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks, initialStageId = 1) {
    this.container = container;
    this.callbacks = callbacks;
    this.bestScores = loadBestScores();
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);

    // 1. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Sky & Fog
    this.scene = new THREE.Scene();
    this.scene.background = _skyDay.clone();
    this.fog = new THREE.FogExp2(0x9fb8d1, 0.0155);
    this.scene.fog = this.fog;

    // 3. Mandatory Studio Environment Reflection
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 4. Camera & OrbitControls
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 180);
    this.camera.position.set(17.5, 16.5, 19.5);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 9.5;
    this.controls.maxDistance = 38;
    this.controls.minPolarAngle = 0.3;
    this.controls.maxPolarAngle = Math.PI / 2.28;
    this.controls.target.copy(this.baseTarget);
    this.controls.update();

    // 5. Warm/Cool 3-Point Outdoor Lighting Rig (1 Shadow Caster)
    this.hemiLight = new THREE.HemisphereLight(0xcbe0f5, 0x4b5c49, 0.95);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 2.05);
    this.keyLight.position.set(18, 28, 16);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    const d = 15;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 65;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight(0x7fb4e8, 0.65);
    rimLight.position.set(-16, 12, -18);
    this.scene.add(rimLight);

    // 6. Procedural Textures & Shared Materials
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.mats = createSharedMaterials(this.textures);
    this.waterShallowMat = new THREE.MeshStandardMaterial({
      color: _waterShallow.getHex(),
      roughness: 0.14,
      metalness: 0.22,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.waterWarnMat = new THREE.MeshStandardMaterial({
      color: _waterWarn.getHex(),
      roughness: 0.14,
      metalness: 0.24,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.waterDeepMat = new THREE.MeshStandardMaterial({
      color: _waterDeep.getHex(),
      roughness: 0.12,
      metalness: 0.28,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });

    // 7. Outer Natural Terrain & Perimeter Horizon
    this.buildSurroundingLandscape();
    this.scene.add(this.ambientGroup);
    this.scene.add(this.boardGroup);
    this.scene.add(this.vehiclesGroup);

    // 8. Tile hover highlight frame
    this.hoverMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringGeo = new THREE.RingGeometry(0.76, 0.96, 4);
    ringGeo.rotateZ(Math.PI / 4);
    ringGeo.rotateX(-Math.PI / 2);
    this.hoverRing = new THREE.Mesh(ringGeo, this.hoverMat);
    this.hoverRing.visible = false;
    this.hoverRing.renderOrder = 6;
    this.scene.add(this.hoverRing);

    // 9. Rain Streak LineSegments
    this.rainPositions = new Float32Array(this.rainCount * 6);
    this.rainSpeeds = new Float32Array(this.rainCount);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (Math.random() - 0.5) * 32;
      const ry = Math.random() * 20;
      const rz = (Math.random() - 0.5) * 32;
      this.rainSpeeds[i] = 14 + Math.random() * 8;
      this.rainPositions[i * 6] = rx;
      this.rainPositions[i * 6 + 1] = ry;
      this.rainPositions[i * 6 + 2] = rz;
      this.rainPositions[i * 6 + 3] = rx - 0.16;
      this.rainPositions[i * 6 + 4] = ry - 0.95;
      this.rainPositions[i * 6 + 5] = rz + 0.08;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.scene.add(this.rainLines);

    // 10. Pooled Particle InstancedMesh
    const pGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const maxParticles = 120;
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, maxParticles);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.count = maxParticles;
    for (let i = 0; i < maxParticles; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 0.5,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 0,
        color: new THREE.Color(0x38bdf8),
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _tempColor.setHex(0x38bdf8));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // 11. Initialize game state & build board
    this.state = createGameState(initialStageId);
    this.rebuildBoardVisuals();

    // 12. Events
    this.boundPointerDown = (e) => this.handlePointerDown(e);
    this.boundPointerMove = (e) => this.handlePointerMove(e);
    this.boundPointerUp = (e) => this.handlePointerUp(e);
    this.boundKeyDown = (e) => this.handleKeyDown(e);
    this.boundKeyUp = (e) => this.handleKeyUp(e);
    this.boundBlur = () => this.keysHeld.clear();
    this.boundContextLost = (e) => e.preventDefault();

    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    canvas.addEventListener('webglcontextlost', this.boundContextLost);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Pre-warm shaders on GPU only
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Set initial camera framing and draw frame 1 immediately
    this.camera.position.set(
      Math.cos(this.tourAngle) * 20.5,
      15.2,
      Math.sin(this.tourAngle) * 20.5,
    );
    this.controls.target.set(0, 0.3, 0);
    this.controls.update();
    this.pushHudSnapshot();
    this.renderer.render(this.scene, this.camera);
    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private buildSurroundingLandscape() {
    // Extended green suburban plain so the city never floats in a void
    const grassTex = this.textures.grass.clone();
    grassTex.needsUpdate = true;
    grassTex.repeat.set(16, 16);
    grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;

    const plainMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.0,
    });
    const plain = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), plainMat);
    plain.rotation.x = -Math.PI / 2;
    plain.position.y = -0.18;
    plain.receiveShadow = true;
    this.ambientGroup.add(plain);

    // Soft concrete foundation apron around the playable 20x20 grid (hidden in X-Ray mode)
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(21.4, 0.24, 21.4),
      this.mats.concreteDark,
    );
    apron.position.set(0, -0.34, 0);
    apron.receiveShadow = true;
    this.apronMesh = apron;
    this.ambientGroup.add(apron);

    // Distant rolling hills/ridges for natural horizon silhouettes
    const hillMat = new THREE.MeshStandardMaterial({
      color: 0x4b6352,
      roughness: 0.95,
      metalness: 0.0,
    });
    const hillCoords: Array<[number, number, number, number]> = [
      [-38, -32, 16, 6.2],
      [-10, -40, 22, 8.0],
      [26, -36, 18, 6.8],
      [-42, 6, 17, 5.5],
      [42, 4, 19, 5.2],
      [28, 34, 16, 4.6],
      [-26, 36, 18, 4.9],
    ];
    for (const [hx, hz, r, h] of hillCoords) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), hillMat);
      hill.position.set(hx, h / 2 - 0.5, hz);
      hill.rotation.y = hx * 0.2;
      this.ambientGroup.add(hill);
    }

    // Perimeter trees instanced for visual warmth around the district
    const trunkGeo = new THREE.CylinderGeometry(0.09, 0.14, 0.9, 6);
    const crownGeo = new THREE.DodecahedronGeometry(0.75, 0);
    const treeCoords: Array<[number, number, number]> = [];
    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2;
      const dist = 13.5 + (i % 4) * 3.8;
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist;
      // Leave road approaches roughly clear along X axis
      if (Math.abs(tz) < 3.4) continue;
      treeCoords.push([tx, tz, 0.8 + ((i * 19) % 35) / 100]);
    }
    const trunks = new THREE.InstancedMesh(trunkGeo, this.mats.bark, treeCoords.length);
    const crowns = new THREE.InstancedMesh(crownGeo, this.mats.leafA, treeCoords.length);
    treeCoords.forEach(([tx, tz, sc], idx) => {
      _dummy.position.set(tx, 0.25 * sc, tz);
      _dummy.rotation.set(0, idx * 0.8, 0);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      trunks.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(tx, 1.08 * sc, tz);
      _dummy.scale.set(sc * 1.1, sc * 0.92, sc * 1.05);
      _dummy.updateMatrix();
      crowns.setMatrixAt(idx, _dummy.matrix);
      _tempColor.setHSL(0.31 + ((idx % 5) - 2) * 0.015, 0.34, 0.34 + (idx % 3) * 0.04);
      crowns.setColorAt(idx, _tempColor);
    });
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    this.ambientGroup.add(trunks, crowns);

    // Distant road stubs extending past west/north/south edges
    const stubMat = new THREE.MeshStandardMaterial({
      color: 0x333c48,
      roughness: 0.9,
    });
    const westStub = new THREE.Mesh(new THREE.BoxGeometry(28, 0.06, 4.0), stubMat);
    westStub.position.set(-24, 0.08, 0);
    this.ambientGroup.add(westStub);
    const eastCanalExtN = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 30), this.mats.concreteDark);
    eastCanalExtN.position.set(9.0, -0.14, -25);
    const eastCanalExtS = eastCanalExtN.clone();
    eastCanalExtS.position.set(9.0, -0.14, 25);
    const canalWaterExtMat = new THREE.MeshStandardMaterial({
      color: 0x3898c2,
      roughness: 0.18,
      metalness: 0.15,
      transparent: true,
      opacity: 0.88,
    });
    const extWaterN = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 30), canalWaterExtMat);
    extWaterN.rotation.x = -Math.PI / 2;
    extWaterN.position.set(9.0, 0.04, -25);
    const extWaterS = extWaterN.clone();
    extWaterS.position.set(9.0, 0.04, 25);
    this.ambientGroup.add(eastCanalExtN, eastCanalExtS, extWaterN, extWaterS);
  }

  private gridToWorld(gx: number, gz: number): { wx: number; wz: number } {
    const half = (this.state.size - 1) / 2;
    return {
      wx: (gx - half) * TILE_SIZE,
      wz: (gz - half) * TILE_SIZE,
    };
  }

  private clearGroup(group: THREE.Group) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  private rebuildBoardVisuals() {
    this.clearGroup(this.boardGroup);
    this.clearGroup(this.vehiclesGroup);
    this.vehicleMeshes.clear();
    this.tileVisuals = [];
    this.hitboxes = [];
    this.canalSurfaceMeshes = [];

    const { grid, size } = this.state;

    const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitboxGeo = new THREE.BoxGeometry(TILE_SIZE, 0.25, TILE_SIZE);

    const canalTex = this.textures.waterNormalTint.clone();
    canalTex.needsUpdate = true;
    canalTex.repeat.set(1, 1);
    const canalWaterMat = new THREE.MeshStandardMaterial({
      map: canalTex,
      color: 0x3898c2,
      roughness: 0.16,
      metalness: 0.18,
      transparent: true,
      opacity: 0.88,
    });

    for (let z = 0; z < size; z++) {
      const row: TileVisual[] = [];
      for (let x = 0; x < size; x++) {
        const cell = grid[z][x];
        const { wx, wz } = this.gridToWorld(x, z);

        // Surface Y represents engineering elevation visibly!
        const surfaceY =
          cell.type === 'canal'
            ? -0.26
            : cell.type === 'outfall'
              ? 0.08
              : 0.06 + cell.elevation * 0.65;

        let mapTex: THREE.Texture = this.textures.grass;
        let bumpTex: THREE.Texture | null = null;
        let rough = 0.9;
        let slabColor = 0xffffff;
        let slabHeight = 0.45;

        if (cell.type === 'road') {
          mapTex =
            cell.roadDir === 'cross'
              ? this.textures.asphaltCross
              : cell.roadDir === 'ns'
                ? this.textures.asphaltNS
                : this.textures.asphaltEW;
          bumpTex = this.textures.asphaltBump;
          rough = 0.72;
        } else if (cell.type === 'sidewalk' || cell.type === 'building') {
          mapTex = this.textures.sidewalk;
          rough = 0.84;
        } else if (cell.type === 'canal') {
          mapTex = this.textures.concreteWall;
          slabColor = 0xffffff;
          slabHeight = 0.28;
          rough = 0.88;
        } else if (cell.type === 'outfall') {
          mapTex = this.textures.concreteWall;
          rough = 0.86;
        }

        const slabMatParams: THREE.MeshStandardMaterialParameters = {
          map: mapTex,
          color: slabColor,
          roughness: rough,
          metalness: 0.04,
          transparent: true,
          opacity: 1,
        };
        if (bumpTex) {
          slabMatParams.bumpMap = bumpTex;
          slabMatParams.bumpScale = 0.015;
        }
        const slabMat = new THREE.MeshStandardMaterial(slabMatParams);

        const slabGeo = new THREE.BoxGeometry(TILE_SIZE - 0.02, slabHeight, TILE_SIZE - 0.02);
        const slab = new THREE.Mesh(slabGeo, slabMat);
        slab.position.set(wx, surfaceY - slabHeight / 2, wz);
        slab.receiveShadow = true;
        this.boardGroup.add(slab);

        // Standing water overlay mesh (scaled smoothly on Y by waterDepth)
        const waterMesh = new THREE.Mesh(
          new THREE.BoxGeometry(TILE_SIZE - 0.06, 1.0, TILE_SIZE - 0.06),
          this.waterShallowMat,
        );
        waterMesh.position.set(wx, surfaceY + 0.01, wz);
        waterMesh.visible = false;
        waterMesh.renderOrder = 3;
        this.boardGroup.add(waterMesh);

        // Hitbox for crisp pointer raycasting
        const hitbox = new THREE.Mesh(hitboxGeo, hitboxMat);
        hitbox.position.set(wx, Math.max(surfaceY, 0.1), wz);
        hitbox.userData = { gx: x, gz: z };
        this.boardGroup.add(hitbox);
        this.hitboxes.push(hitbox);

        // Static environmental props per tile
        if (cell.type === 'building') {
          const bld = createBuildingMesh(cell.buildingVariant, this.mats);
          bld.position.set(wx, surfaceY, wz);
          this.boardGroup.add(bld);
        } else if (cell.type === 'outfall') {
          const out = createOutfallMesh(this.mats);
          out.position.set(wx, surfaceY, wz);
          if (cell.outfallDir === 's') out.rotation.y = -Math.PI / 2;
          if (cell.outfallDir === 'w') out.rotation.y = Math.PI;
          this.boardGroup.add(out);
        } else if (cell.type === 'canal') {
          const cSurf = new THREE.Mesh(
            new THREE.PlaneGeometry(TILE_SIZE, TILE_SIZE),
            canalWaterMat,
          );
          cSurf.rotation.x = -Math.PI / 2;
          cSurf.position.set(wx, 0.05, wz);
          cSurf.renderOrder = 2;
          this.boardGroup.add(cSurf);
          this.canalSurfaceMeshes.push(cSurf);

          // Add concrete road bridges where lane approaches touch the canal
          const stage = getStageById(this.state.stageId);
          const isEWBridge = stage.lanes.some((l) => l.axis === 'x' && l.coord === z && x === 9);
          const isNSBridge = stage.lanes.some((l) => l.axis === 'z' && l.coord === x && z === 9);
          if (isEWBridge) {
            const hasNorthLane = stage.lanes.some((l) => l.axis === 'x' && l.coord === z - 1);
            const hasSouthLane = stage.lanes.some((l) => l.axis === 'x' && l.coord === z + 1);
            const br = createBridgeDeckMesh(this.mats, 'ew', this.textures.asphaltEW, !hasNorthLane, !hasSouthLane);
            br.position.set(wx, 0.08, wz);
            this.boardGroup.add(br);
          } else if (isNSBridge) {
            const hasWestLane = stage.lanes.some((l) => l.axis === 'z' && l.coord === x - 1);
            const hasEastLane = stage.lanes.some((l) => l.axis === 'z' && l.coord === x + 1);
            const br = createBridgeDeckMesh(this.mats, 'ns', this.textures.asphaltNS, !hasWestLane, !hasEastLane);
            br.position.set(wx, 0.08, wz);
            this.boardGroup.add(br);
          }
        } else if (cell.type === 'park' && (x + z * 3) % 5 === 0) {
          // Subtle decorative corner tree (keeps center open for retention basins)
          const tree = createTreeMesh(this.mats, x * 11 + z * 7);
          tree.position.set(wx - 0.62, surfaceY, wz - 0.62);
          this.boardGroup.add(tree);
        } else if (cell.type === 'sidewalk' && (x + z) % 4 === 1) {
          const lamp = createStreetLampMesh(this.mats);
          lamp.position.set(wx + 0.65, surfaceY, wz + 0.65);
          this.boardGroup.add(lamp);
        }

        const tv: TileVisual = {
          x,
          z,
          worldX: wx,
          worldZ: wz,
          surfaceY,
          slab,
          slabMat,
          waterMesh,
          hitbox,
          structureGroup: null,
          structureKind: 'none',
          debrisMesh: null,
          pipeGroup: null,
          pipeBuiltKey: '',
        };
        row.push(tv);
      }
      this.tileVisuals.push(row);
    }

    this.syncAllTileVisuals();
  }

  private syncAllTileVisuals() {
    const { grid, size } = this.state;

    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) {
        const cell = grid[z][x];
        const tv = this.tileVisuals[z][x];

        // Permeable road texture swap
        if (cell.type === 'road') {
          const desired =
            cell.structure === 'permeable'
              ? this.textures.permeable
              : cell.roadDir === 'cross'
                ? this.textures.asphaltCross
                : cell.roadDir === 'ns'
                  ? this.textures.asphaltNS
                  : this.textures.asphaltEW;
          if (tv.slabMat.map !== desired) {
            tv.slabMat.map = desired;
            tv.slabMat.needsUpdate = true;
          }
        }

        // Rebuild surface structure mesh if changed
        if (tv.structureKind !== cell.structure) {
          if (tv.structureGroup) {
            this.boardGroup.remove(tv.structureGroup);
            tv.structureGroup = null;
          }
          tv.structureKind = cell.structure;
          if (cell.structure === 'drain') {
            tv.structureGroup = createDrainGrateMesh(this.mats);
          } else if (cell.structure === 'pump') {
            tv.structureGroup = createPumpStationMesh(this.mats);
          } else if (cell.structure === 'retention') {
            tv.structureGroup = createRetentionBasinMesh(this.mats);
          } else if (cell.structure === 'barrier') {
            tv.structureGroup = createFloodBarrierMesh(this.mats);
          }
          if (tv.structureGroup) {
            tv.structureGroup.position.set(tv.worldX, tv.surfaceY, tv.worldZ);
            this.boardGroup.add(tv.structureGroup);
          }
        }

        // Debris clog indicator
        if (cell.clogged && !tv.debrisMesh) {
          tv.debrisMesh = createDebrisClusterMesh(this.mats);
          tv.debrisMesh.position.set(tv.worldX, tv.surfaceY + 0.02, tv.worldZ);
          this.boardGroup.add(tv.debrisMesh);
        } else if (!cell.clogged && tv.debrisMesh) {
          this.boardGroup.remove(tv.debrisMesh);
          tv.debrisMesh = null;
        }

        // Underground pipe network connectors
        const nConn = z > 0 && (grid[z - 1][x].hasPipe || grid[z - 1][x].type === 'canal' || grid[z - 1][x].type === 'outfall');
        const sConn = z < size - 1 && (grid[z + 1][x].hasPipe || grid[z + 1][x].type === 'canal' || grid[z + 1][x].type === 'outfall');
        const wConn = x > 0 && (grid[z][x - 1].hasPipe || grid[z][x - 1].type === 'canal' || grid[z][x - 1].type === 'outfall');
        const eConn = x < size - 1 && (grid[z][x + 1].hasPipe || grid[z][x + 1].type === 'canal' || grid[z][x + 1].type === 'outfall');
        const pipeKey = cell.hasPipe ? `1${+nConn}${+sConn}${+wConn}${+eConn}` : '0';

        if (tv.pipeBuiltKey !== pipeKey) {
          if (tv.pipeGroup) {
            this.boardGroup.remove(tv.pipeGroup);
            tv.pipeGroup = null;
          }
          tv.pipeBuiltKey = pipeKey;
          if (cell.hasPipe) {
            const pg = new THREE.Group();
            const pipeY = -0.04;
            const hub = new THREE.Mesh(
              new THREE.CylinderGeometry(0.32, 0.32, 0.28, 12),
              this.mats.pipeShell,
            );
            hub.position.y = pipeY;
            hub.renderOrder = 4;
            hub.name = 'pipeHub';
            pg.add(hub);

            const makeSeg = (dx: number, dz: number) => {
              const seg = new THREE.Mesh(
                new THREE.CylinderGeometry(0.22, 0.22, TILE_SIZE * 0.56, 12),
                this.mats.pipeShell,
              );
              if (dx !== 0) {
                seg.rotation.z = Math.PI / 2;
                seg.position.set(dx * TILE_SIZE * 0.26, pipeY, 0);
              } else {
                seg.rotation.x = Math.PI / 2;
                seg.position.set(0, pipeY, dz * TILE_SIZE * 0.26);
              }
              seg.renderOrder = 4;
              return seg;
            };
            if (nConn) pg.add(makeSeg(0, -1));
            if (sConn) pg.add(makeSeg(0, 1));
            if (wConn) pg.add(makeSeg(-1, 0));
            if (eConn) pg.add(makeSeg(1, 0));

            pg.position.set(tv.worldX, 0, tv.worldZ);
            pg.visible = this.xray;
            this.boardGroup.add(pg);
            tv.pipeGroup = pg;
          }
        }
      }
    }
  }

  private spawnBurst(wx: number, wy: number, wz: number, colorHex: number, count = 10) {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.6;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.35 + Math.random() * 0.3;
      slot.pos.set(wx, wy + 0.18, wz);
      slot.vel.set(Math.cos(angle) * spd, 2.2 + Math.random() * 2.6, Math.sin(angle) * spd);
      slot.scale = 0.8 + Math.random() * 0.6;
      slot.color.setHex(colorHex);
    }
  }

  private updateParticles(dt: number) {
    let dirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vel.y -= 9.5 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const t = 1 - p.life / p.maxLife;
      _dummy.position.copy(p.pos);
      _dummy.rotation.set(p.life * 6, p.life * 4, 0);
      _dummy.scale.setScalar(p.scale * t);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private handleResize() {
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private updatePointerNDC(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickTile(e: PointerEvent): { x: number; z: number } | null {
    this.updatePointerNDC(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitboxes, false);
    if (hits.length === 0) return null;
    const { gx, gz } = hits[0].object.userData as { gx: number; gz: number };
    return { x: gx, z: gz };
  }

  private handlePointerDown(e: PointerEvent) {
    if (e.button !== 0) return;
    this.sound.unlock();
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.isDragging = false;
  }

  private handlePointerMove(e: PointerEvent) {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) {
      this.isDragging = true;
    }

    if (this.state.phase !== 'playing') {
      this.hoverRing.visible = false;
      return;
    }

    const now = performance.now();
    if (now - this.hoverThrottle < 35) return;
    this.hoverThrottle = now;

    const picked = this.pickTile(e);
    this.hoverCell = picked;
    if (!picked) {
      this.hoverRing.visible = false;
      return;
    }

    const tv = this.tileVisuals[picked.z][picked.x];
    const check = canPlaceTool(this.state, picked.x, picked.z, this.activeTool);
    this.hoverRing.position.set(tv.worldX, tv.surfaceY + 0.08, tv.worldZ);
    this.hoverMat.color.setHex(check.valid ? 0x10b981 : 0xef4444);
    this.hoverRing.visible = true;
  }

  private handlePointerUp(e: PointerEvent) {
    if (e.button !== 0) return;
    if (this.isDragging || this.state.phase !== 'playing') return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    ) {
      return;
    }
    const picked = this.pickTile(e);
    if (!picked) return;

    this.interactTile(picked.x, picked.z);
  }

  public interactTile(gx: number, gz: number) {
    if (this.state.phase !== 'playing') return;
    this.sound.unlock();
    const cell = this.state.grid[gz]?.[gx];
    if (!cell) return;

    // Convenience: clicking directly on a clogged drain clears debris with ANY tool!
    const toolToUse: ToolId = cell.clogged ? 'clear' : this.activeTool;
    const res = applyTool(this.state, gx, gz, toolToUse);
    const tv = this.tileVisuals[gz][gx];

    if (!res.ok) {
      this.sound.playError();
      this.emitToast(res.reason, 'error');
      return;
    }

    if (toolToUse === 'clear' && cell.clogged === false && res.bonusScore > 0) {
      this.sound.playClearDebris();
      this.spawnBurst(tv.worldX, tv.surfaceY, tv.worldZ, 0x10b981, 14);
      this.emitToast(res.reason, 'ok');
    } else if (toolToUse === 'clear') {
      this.sound.playDemolish();
      this.spawnBurst(tv.worldX, tv.surfaceY, tv.worldZ, 0x94a3b8, 10);
      this.emitToast(res.reason, 'warn');
    } else {
      this.sound.playBuild();
      this.spawnBurst(tv.worldX, tv.surfaceY, tv.worldZ, 0x38bdf8, 12);
      if (toolToUse === 'pipe' && !this.xray) {
        this.emitToast('วางท่อใต้ดินแล้ว (กด V เพื่อดูโครงข่ายท่อ)', 'ok');
      } else {
        this.emitToast(res.reason, 'ok');
      }
    }

    this.syncAllTileVisuals();
    this.pushHudSnapshot();
  }

  private handleKeyDown(e: KeyboardEvent) {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const key = e.key.toLowerCase();
    this.keysHeld.add(key);

    if (this.state.phase === 'title') {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.startGame();
      }
      return;
    }

    if (e.key === 'Escape' || key === 'p') {
      if (this.state.phase === 'playing') {
        this.setPaused(true);
      } else if (this.state.phase === 'paused') {
        this.setPaused(false);
      }
      return;
    }

    if (key === 'v') {
      this.setXRay(!this.xray);
    } else if (key === 'm') {
      this.toggleMute();
    } else if (key === 'r' && (this.state.phase === 'playing' || this.state.phase === 'paused')) {
      this.restartStage();
    } else if (key === '1') {
      this.setTool('drain');
    } else if (key === '2') {
      this.setTool('pipe');
    } else if (key === '3') {
      this.setTool('pump');
    } else if (key === '4') {
      this.setTool('retention');
    } else if (key === '5') {
      this.setTool('permeable');
    } else if (key === '6') {
      this.setTool('barrier');
    } else if (key === 'x') {
      this.setTool('clear');
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keysHeld.delete(e.key.toLowerCase());
  }

  // Public API for React Shell
  public setTool(tool: ToolId) {
    this.activeTool = tool;
    this.callbacks.onToolChange?.(tool);
    if (tool === 'pipe' && !this.xray) {
      this.setXRay(true);
    }
  }

  public setXRay(enabled: boolean) {
    this.xray = enabled;
    this.callbacks.onXRayChange?.(enabled);
    if (this.apronMesh) {
      this.apronMesh.visible = !enabled;
    }
    const { size } = this.state;
    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) {
        const tv = this.tileVisuals[z][x];
        const cell = this.state.grid[z][x];
        if (cell.type !== 'canal') {
          tv.slabMat.opacity = enabled ? 0.26 : 1.0;
          tv.slabMat.depthWrite = !enabled;
        }
        if (tv.pipeGroup) {
          tv.pipeGroup.visible = enabled;
        }
      }
    }
  }

  public setSpeed(mult: 1 | 2) {
    this.speedMultiplier = mult;
  }

  public toggleMute(): boolean {
    this.sound.unlock();
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    return next;
  }

  public startGame(stageId?: number) {
    this.sound.unlock();
    const targetStage = stageId ?? this.state.stageId;
    this.state = createGameState(targetStage);
    this.state.phase = 'playing';
    this.keysHeld.clear();
    this.speedMultiplier = 1;
    this.cameraShake = 0;
    this.xray = false;
    if (this.apronMesh) this.apronMesh.visible = true;
    this.rebuildBoardVisuals();
    document.body.dataset.state = 'playing';
    this.controls.target.copy(this.baseTarget);
    this.camera.position.set(14.8, 14.5, 16.5);
    this.controls.update();
    this.pushHudSnapshot();
  }

  public selectStagePreview(stageId: number) {
    this.state = createGameState(stageId);
    this.state.phase = 'title';
    this.xray = false;
    if (this.apronMesh) this.apronMesh.visible = true;
    this.rebuildBoardVisuals();
    this.pushHudSnapshot();
  }

  public restartStage() {
    this.startGame(this.state.stageId);
  }

  public returnToTitle() {
    this.state = createGameState(this.state.stageId);
    this.state.phase = 'title';
    this.xray = false;
    if (this.apronMesh) this.apronMesh.visible = true;
    this.hoverRing.visible = false;
    this.sound.setRainIntensity(0, false);
    this.rebuildBoardVisuals();
    document.body.dataset.state = 'title';
    this.pushHudSnapshot();
  }

  public setPaused(paused: boolean) {
    if (paused && this.state.phase === 'playing') {
      this.state.phase = 'paused';
      document.body.dataset.state = 'paused';
      this.sound.setRainIntensity(0, false);
    } else if (!paused && this.state.phase === 'paused') {
      this.state.phase = 'playing';
      document.body.dataset.state = 'playing';
    }
    this.pushHudSnapshot();
  }

  public startStormNow() {
    this.sound.unlock();
    if (triggerNextWaveNow(this.state)) {
      this.sound.playWaveStart();
      this.emitToast('เริ่มพายุฝน! โบนัสเตรียมระบบพร้อม +100 คะแนน', 'ok');
      this.pushHudSnapshot();
    }
  }

  public resetCamera() {
    this.controls.target.copy(this.baseTarget);
    this.camera.position.set(14.8, 14.5, 16.5);
    this.controls.update();
  }

  private emitToast(text: string, tone: EngineToast['tone']) {
    this.callbacks.onToast({
      id: this.toastCounter++,
      text,
      tone,
    });
  }

  private drainSimEvents() {
    while (this.state.pendingEvents.length > 0) {
      const ev = this.state.pendingEvents.shift()!;
      if (ev.type === 'wave_start') {
        this.sound.playWaveStart();
        this.emitToast(`เข้าสู่ช่วง: ${ev.label}`, 'warn');
      } else if (ev.type === 'clog') {
        this.sound.playWarning();
        this.emitToast('มีเศษขยะอุดตันตะแกรงน้ำ! คลิกเพื่อเก็บ (+50 คะแนน)', 'error');
        this.syncAllTileVisuals();
      } else if (ev.type === 'car_safe') {
        this.sound.playCarSafe();
      } else if (ev.type === 'car_stuck') {
        this.cameraShake = Math.min(1, this.cameraShake + 0.35);
        this.sound.playWarning();
        if (ev.x !== undefined && ev.z !== undefined) {
          const tv = this.tileVisuals[ev.z]?.[ev.x];
          if (tv) this.spawnBurst(tv.worldX, tv.surfaceY, tv.worldZ, 0x38bdf8, 8);
        }
      } else if (ev.type === 'victory') {
        this.sound.playVictory();
        this.bestScores[this.state.stageId] = saveBestScore(this.state.stageId, this.state.score);
        document.body.dataset.state = 'gameover';
        this.pushHudSnapshot();
      } else if (ev.type === 'gameover') {
        this.sound.playGameOver();
        this.bestScores[this.state.stageId] = saveBestScore(this.state.stageId, this.state.score);
        document.body.dataset.state = 'gameover';
        this.pushHudSnapshot();
      }
    }
  }

  private updateDynamicVisuals(dt: number) {
    const { grid, size, currentRainIntensity } = this.state;

    // 1. Atmosphere shift toward storm clouds
    _tempColor.copy(_skyDay).lerp(_skyStorm, currentRainIntensity * 0.85);
    (this.scene.background as THREE.Color).copy(_tempColor);
    this.fog.color.copy(_tempColor);
    this.fog.density = 0.014 + currentRainIntensity * 0.008;
    this.keyLight.color.copy(_sunDay).lerp(_sunStorm, currentRainIntensity * 0.75);
    this.keyLight.intensity = 2.05 - currentRainIntensity * 0.7;

    // 2. Canal water scroll shimmer
    for (const c of this.canalSurfaceMeshes) {
      const mat = c.material as THREE.MeshStandardMaterial;
      if (mat.map) {
        mat.map.offset.y = (this.simTime * 0.14) % 1;
      }
    }

    // 3. Rain streaks fall
    const rainOpacity = Math.max(0.08, currentRainIntensity * 0.52);
    (this.rainLines.material as THREE.LineBasicMaterial).opacity = rainOpacity;
    const pos = this.rainPositions;
    const speedBoost = 0.6 + currentRainIntensity * 1.1;
    for (let i = 0; i < this.rainCount; i++) {
      const fall = this.rainSpeeds[i] * speedBoost * dt;
      let y = pos[i * 6 + 1] - fall;
      let x = pos[i * 6] - fall * 0.16;
      if (y < 0) {
        y = 18 + Math.random() * 4;
        x = (Math.random() - 0.5) * 32;
      }
      pos[i * 6] = x;
      pos[i * 6 + 1] = y;
      pos[i * 6 + 3] = x - 0.16;
      pos[i * 6 + 4] = y - 0.9 - currentRainIntensity * 0.45;
    }
    this.rainLines.geometry.attributes.position.needsUpdate = true;

    // 4. Water depth planes, pump impellers, retention pools & pipe flow glow
    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) {
        const c = grid[z][x];
        const tv = this.tileVisuals[z][x];

        if (c.type !== 'canal' && c.type !== 'building') {
          const depth = c.waterDepth;
          if (depth > 0.015 && !this.xray) {
            tv.waterMesh.visible = true;
            const visualH = Math.min(0.46, depth * 0.72);
            tv.waterMesh.scale.y = visualH;
            tv.waterMesh.position.y = tv.surfaceY + visualH / 2 + 0.008;
            if (depth >= FLOOD_CRITICAL_DEPTH) {
              tv.waterMesh.material = this.waterDeepMat;
            } else if (depth >= FLOOD_WARNING_DEPTH) {
              tv.waterMesh.material = this.waterWarnMat;
            } else {
              tv.waterMesh.material = this.waterShallowMat;
            }
          } else {
            tv.waterMesh.visible = false;
          }
        }

        // Animated structure parts
        if (tv.structureGroup) {
          if (c.structure === 'pump') {
            const imp = tv.structureGroup.getObjectByName('impeller');
            if (imp) {
              imp.rotation.x += dt * (c.activeFlow > 0.02 ? 14 : 3.5);
            }
          } else if (c.structure === 'retention') {
            const pool = tv.structureGroup.getObjectByName('basinWater');
            if (pool) {
              const fill = Math.max(0.05, Math.min(1, c.basinWater / RETENTION_CAPACITY));
              pool.scale.y = fill;
              pool.position.y = 0.04 + fill * 0.16;
            }
          } else if (c.structure === 'drain') {
            const ring = tv.structureGroup.getObjectByName('flowRing') as THREE.Mesh | undefined;
            if (ring) {
              const mat = ring.material as THREE.MeshBasicMaterial;
              mat.opacity = c.clogged ? 0.0 : c.activeFlow > 0.01 ? 0.75 : 0.2;
              const s = 0.85 + Math.sin(this.simTime * 5 + x + z) * 0.12;
              ring.scale.setScalar(s);
            }
          }
        }

        // Underground pipe flow highlight
        if (tv.pipeGroup && this.xray) {
          const fill = c.pipeWater / PIPE_CAPACITY;
          const mat = fill > 0.18 ? this.mats.pipeActive : this.mats.pipeShell;
          tv.pipeGroup.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              (child as THREE.Mesh).material = mat;
            }
          });
        }
      }
    }

    // 5. Sync composite 3D vehicles
    const activeIds = new Set<number>();
    for (const v of this.state.vehicles) {
      activeIds.add(v.id);
      let mesh = this.vehicleMeshes.get(v.id);
      if (!mesh) {
        mesh = createVehicleMesh(v.kind, v.colorHex, this.mats);
        this.vehiclesGroup.add(mesh);
        this.vehicleMeshes.set(v.id, mesh);
      }

      const half = (this.state.size - 1) / 2;
      let wx = 0;
      let wz = 0;
      if (v.axis === 'x') {
        wx = (v.pos - half) * TILE_SIZE;
        wz = (v.coord - half) * TILE_SIZE + v.laneOffset;
        mesh.rotation.y = v.direction === 1 ? 0 : Math.PI;
      } else {
        wx = (v.coord - half) * TILE_SIZE + v.laneOffset;
        wz = (v.pos - half) * TILE_SIZE;
        mesh.rotation.y = v.direction === 1 ? -Math.PI / 2 : Math.PI / 2;
      }

      // Compute ground height under vehicle smoothly
      const gx = Math.max(0, Math.min(this.state.size - 1, Math.round(v.axis === 'x' ? v.pos : v.coord)));
      const gz = Math.max(0, Math.min(this.state.size - 1, Math.round(v.axis === 'z' ? v.pos : v.coord)));
      const cell = grid[gz][gx];
      const baseY = cell.type === 'canal' ? 0.2 : this.tileVisuals[gz][gx].surfaceY;
      const bob = v.flooded ? Math.sin(this.simTime * 11 + v.id) * 0.025 : Math.sin(this.simTime * 18 + v.id) * 0.008;
      mesh.position.set(wx, baseY + bob, wz);
    }

    for (const [id, mesh] of this.vehicleMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.vehiclesGroup.remove(mesh);
        this.vehicleMeshes.delete(id);
      }
    }

    // 6. Camera tour on Title / gentle WASD pan during Playing
    if (this.state.phase === 'title') {
      this.tourAngle += dt * 0.14;
      this.camera.position.set(
        Math.cos(this.tourAngle) * 20.5,
        15.2 + Math.sin(this.tourAngle * 0.6) * 1.4,
        Math.sin(this.tourAngle) * 20.5,
      );
      this.controls.target.set(0, 0.3, 0);
      this.controls.update();
    } else if (this.state.phase === 'playing') {
      const panSpeed = 9 * dt;
      if (this.keysHeld.has('w') || this.keysHeld.has('arrowup')) {
        this.controls.target.z -= panSpeed;
        this.camera.position.z -= panSpeed;
      }
      if (this.keysHeld.has('s') || this.keysHeld.has('arrowdown')) {
        this.controls.target.z += panSpeed;
        this.camera.position.z += panSpeed;
      }
      if (this.keysHeld.has('a') || this.keysHeld.has('arrowleft')) {
        this.controls.target.x -= panSpeed;
        this.camera.position.x -= panSpeed;
      }
      if (this.keysHeld.has('d') || this.keysHeld.has('arrowright')) {
        this.controls.target.x += panSpeed;
        this.camera.position.x += panSpeed;
      }
      this.controls.target.x = THREE.MathUtils.clamp(this.controls.target.x, -8, 8);
      this.controls.target.z = THREE.MathUtils.clamp(this.controls.target.z, -8, 8);

      if (this.cameraShake > 0.005) {
        const s = this.cameraShake * this.cameraShake * 0.35;
        this.camera.position.x += (Math.random() - 0.5) * s;
        this.camera.position.y += (Math.random() - 0.5) * s;
        this.cameraShake = Math.max(0, this.cameraShake - dt * 2.4);
      }
      this.controls.update();
    }
  }

  private pushHudSnapshot() {
    const stage = getStageById(this.state.stageId);
    const metrics = getDistrictMetrics(this.state);
    const best = Math.max(this.bestScores[this.state.stageId] ?? 0, this.state.score);
    const snap: HudSnapshot = {
      stageId: this.state.stageId,
      stageName: this.state.stageName,
      phase: this.state.phase,
      budget: Math.round(this.state.budget),
      score: Math.round(this.state.score),
      bestScore: Math.round(best),
      integrity: Math.round(this.state.integrity),
      maxIntegrity: this.state.maxIntegrity,
      waveIndex: this.state.waveIndex,
      waveCount: stage.waves.length,
      waveName: this.state.currentWaveName,
      waveTimer: Math.max(0, Math.ceil(this.state.waveTimer)),
      rainIntensity: this.state.currentRainIntensity,
      avgRoadWater: metrics.avgRoadWater,
      maxRoadWater: metrics.maxRoadWater,
      floodedRoadCount: metrics.floodedRoadCount,
      totalRoadCount: metrics.totalRoadCount,
      cloggedCount: metrics.cloggedCount,
      totalWaterDrained: Math.round(this.state.totalWaterDrained),
      carsPassed: this.state.carsPassed,
      carsStalled: this.state.carsStalled,
      structuresBuilt: this.state.structuresBuilt,
      debrisCleared: this.state.debrisCleared,
      rating: getEngineeringRating(this.state),
      elapsedTime: Math.round(this.state.elapsedTime),
      isPrep: this.state.waveIndex === -1,
    };
    this.callbacks.onHudUpdate(snap);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (st === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextTick() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = window.requestAnimationFrame(() => this.tick());
    }
  }

  private tick() {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.simTime += rawDt;

    const simDt = rawDt * (this.state.phase === 'playing' ? this.speedMultiplier : 1);
    const steps = this.speedMultiplier === 2 && this.state.phase === 'playing' ? 2 : 1;
    const subDt = simDt / steps;
    for (let i = 0; i < steps; i++) {
      stepSimulation(this.state, subDt);
    }

    this.sound.setRainIntensity(
      this.state.currentRainIntensity,
      this.state.phase === 'playing',
    );

    this.drainSimEvents();
    this.updateDynamicVisuals(rawDt);
    this.updateParticles(rawDt);

    this.hudTimer += rawDt;
    if (this.hudTimer >= 0.16) {
      this.hudTimer = 0;
      this.pushHudSnapshot();
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  }

  public getPhase(): GamePhase {
    return this.state.phase;
  }

  public dispose() {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    canvas.removeEventListener('webglcontextlost', this.boundContextLost);
    this.controls.dispose();
    this.sound.dispose();
    this.waterShallowMat.dispose();
    this.waterWarnMat.dispose();
    this.waterDeepMat.dispose();
    this.textures.dispose();
    this.mats.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
