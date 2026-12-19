import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { AssetRegistry } from './assets';
import { BotanicalFactory } from './botanicals';
import {
  CharacterFactory,
  type ArticulatedHumanRig,
  type HumanBuildOptions,
} from './characters';
import {
  CART_BOUNDS,
  DAY_END_MINUTES,
  DAY_START_MINUTES,
  MOVABLE_STATION_KINDS,
  SWEET_SPOT,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config';
import { ItemMeshFactory } from './itemMeshes';
import {
  createAwningTexture,
  createBotanicalPrintTexture,
  createBrickOvenTexture,
  createBrushedMetalTexture,
  createChalkboardMenuTexture,
  createCoffeeBeansBumpTexture,
  createCoffeeBeansTexture,
  createFlutedWoodBumpTexture,
  createFlutedWoodTexture,
  createGaugeDialTexture,
  createGrassTexture,
  createMarbleTexture,
  createOrderBoardScreenTexture,
  createOrderBubbleTexture,
  createPlankFloorTexture,
  createPoliteByeBubbleTexture,
  createProgressRingTexture,
  createSagePlasterTexture,
  createSignTexture,
  createSkyDomeTexture,
  createSlatePaverBumpTexture,
  createSlatePaverTexture,
  createTerracottaTexture,
  createWoodBumpTexture,
  createWoodTexture,
  createWovenRattanTexture,
  type ProgressRingTexture,
} from './textures';
import type {
  CustomerState,
  DogState,
  GameState,
  HeldItem,
  ItemKind,
  MenuItemKind,
  PartyCompanion,
  PlayerState,
  SpillState,
  StationState,
  Vec2,
  YardProp,
} from './types';

const WORLD_SCALE = 1 / 40; // 40px = 1.0 world meter
const MAX_PARTICLES = 90;

function toX(px: number): number {
  return (px - WORLD_WIDTH * 0.5) * WORLD_SCALE;
}

function toZ(py: number): number {
  return (py - WORLD_HEIGHT * 0.5) * WORLD_SCALE;
}

function toSize(px: number): number {
  return px * WORLD_SCALE;
}

interface StationRig {
  root: THREE.Group;
  itemAnchor: THREE.Group;
  displayAnchor?: THREE.Group;
  tableSpreadAnchor?: THREE.Group;
  currentTableSpreadKey?: string;
  highlightMesh: THREE.Mesh;
  highlightMat: THREE.MeshBasicMaterial;
  progressSprite?: THREE.Sprite;
  progressRing?: ProgressRingTexture;
  steamProgressSprite?: THREE.Sprite;
  steamProgressRing?: ProgressRingTexture;
  grinderBody?: THREE.Group;
  steamPitcherGroup?: THREE.Group;
  steamFoamCap?: THREE.Mesh;
  espressoStream?: THREE.Mesh;
  portafilterPivot?: THREE.Group;
  brewingCupGroup?: THREE.Group;
  brewingLiquid?: THREE.Mesh;
  ovenDoorPivot?: THREE.Group;
  ovenBakingTray?: THREE.Mesh;
  matchaWhisk?: THREE.Group;
  prepKnife?: THREE.Group;
  currentItemKey: string | null;
  currentDisplaySnapshot: { kind: ItemKind; warm: boolean; perfect: boolean }[];
  baseY: number;
  flowersGroup?: THREE.Group;
  waterDisc?: THREE.Mesh;
  waterRipple?: THREE.Mesh;
  umbrellaGroup?: THREE.Group;
  extraBotanicalGroup?: THREE.Group;
  dogStationGroup?: THREE.Group;
  nurseryStockMeshes?: THREE.Group[];
  nurseryRibbonMesh?: THREE.Mesh;
  nurseryMistGlow?: THREE.Mesh;
  signBoardMat?: THREE.MeshStandardMaterial;
  lastActiveState?: boolean;
  ownedGeometries: THREE.BufferGeometry[];
  ownedMaterials: THREE.Material[];
  ownedTextures: THREE.Texture[];
  ownedInstancedMeshes: THREE.InstancedMesh[];
}

interface PropRig {
  root: THREE.Group;
  highlightMesh: THREE.Mesh;
  highlightMat: THREE.MeshBasicMaterial;
  lanternMat?: THREE.MeshStandardMaterial;
  ownedGeometries: THREE.BufferGeometry[];
  ownedMaterials: THREE.Material[];
}

interface PlayerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  heldAnchor: THREE.Group;
  human: ArticulatedHumanRig;
  currentItemKey: string | null;
  layer: number;
}

interface FirstPersonViewmodel {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  handRig: THREE.Group;
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  heldAnchor: THREE.Group;
  currentItemKey: string | null;
}

interface CustomerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  heldAnchor: THREE.Group;
  human: ArticulatedHumanRig;
  bubbleSprite: THREE.Sprite;
  bubbleMat: THREE.SpriteMaterial;
  currentBubbleKey: string | null;
  currentItemKey: string | null;
  ownedMaterials: THREE.Material[];
}

interface CompanionRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  heldAnchor: THREE.Group;
  human: ArticulatedHumanRig;
  currentItemKey: string | null;
  ownedMaterials: THREE.Material[];
}

interface DogRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  tailPivot: THREE.Group;
  highlightRing: THREE.Mesh;
  ownedMaterials: THREE.Material[];
}

interface ParticleSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
}

// Reusable lighting color stops — Leafy Corner deep earthy daylight, seasonal moods, drizzle & golden-hour warmth
const DRIZZLE_TINT = new THREE.Color('#9CB2BD');
const AUTUMN_SUN_TINT = new THREE.Color('#F2A65A');
const AUTUMN_SKY_TINT = new THREE.Color('#DFBA95');
const WINTER_SUN_TINT = new THREE.Color('#DCEBFF');
const WINTER_SKY_TINT = new THREE.Color('#B5CDE0');
const SUN_MORNING = new THREE.Color('#FFEAC6');
const SUN_MIDDAY = new THREE.Color('#FFF2DA');
const SUN_GOLDEN = new THREE.Color('#FFA954');
const SUN_DUSK = new THREE.Color('#E07B46');

const SKY_MORNING = new THREE.Color('#D5E5D8');
const SKY_GOLDEN = new THREE.Color('#EBC59E');
const SKY_DUSK = new THREE.Color('#7C6E8F');

const GROUND_MORNING = new THREE.Color('#3B4B3F');
const GROUND_GOLDEN = new THREE.Color('#4B4334');
const GROUND_DUSK = new THREE.Color('#2B2635');

const BG_MORNING = new THREE.Color('#7E9E7A');
const BG_MIDDAY = new THREE.Color('#84A47E');
const BG_GOLDEN = new THREE.Color('#B5926E');
const BG_DUSK = new THREE.Color('#463E55');

const SKY_DOME_MORNING = new THREE.Color('#F2F7F4');
const SKY_DOME_GOLDEN = new THREE.Color('#F7C896');
const SKY_DOME_DUSK = new THREE.Color('#665A7D');

/**
 * Stylized 3D Leafy Corner Cozy Simulation renderer powered by Three.js.
 * Purely reads GameState — never mutates gameplay state.
 */
export class CrumbAndCupRenderer {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composerTarget: THREE.WebGLRenderTarget;
  private readonly composer: EffectComposer;
  private readonly gtaoPass: GTAOPass;
  private readonly bloomPass: UnrealBloomPass;
  private readonly outputPass: OutputPass;
  private readonly gtaoHiddenBuf: THREE.Object3D[] = [];
  private readonly fpCameras: [THREE.PerspectiveCamera, THREE.PerspectiveCamera];
  private readonly fpViewmodels: [FirstPersonViewmodel, FirstPersonViewmodel];
  private readonly assets = new AssetRegistry();
  private readonly itemFactory = new ItemMeshFactory();
  private readonly botanicalFactory = new BotanicalFactory();
  private readonly characterFactory = new CharacterFactory();
  private readonly envRenderTarget: THREE.WebGLRenderTarget;
  private readonly bgColor = new THREE.Color('#7E9E7A');

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fillLight!: THREE.DirectionalLight;
  private skyDomeMat!: THREE.MeshBasicMaterial;
  private readonly garlandLights: THREE.PointLight[] = [];
  private readonly pendantLights: THREE.PointLight[] = [];
  private readonly pendantBulbMats: THREE.MeshStandardMaterial[] = [];

  private readonly textures: THREE.Texture[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];

  private readonly stationRigs = new Map<string, StationRig>();
  private readonly activeStationIds = new Set<string>();
  private readonly seatedPartyByTable = new Map<string, CustomerState>();
  private readonly propRigs = new Map<string, PropRig>();
  private readonly activePropIds = new Set<string>();
  private readonly playerRigs: PlayerRig[] = [];
  private readonly customerRigs = new Map<number, CustomerRig>();
  private readonly activeCustomerIds = new Set<number>();
  private readonly companionRigs = new Map<number, CompanionRig>();
  private readonly activeCompanionIds = new Set<number>();
  private readonly dogRigs = new Map<number, DogRig>();
  private readonly activeDogIds = new Set<number>();
  private readonly spillRigs = new Map<
    number,
    {
      root: THREE.Group;
      ringMesh: THREE.Mesh;
      ownedGeometries: THREE.BufferGeometry[];
      ownedMaterials: THREE.Material[];
    }
  >();
  private readonly activeSpillIds = new Set<number>();
  private busboyRig: CompanionRig | null = null;
  private readonly particleSlots: ParticleSlot[] = [];
  private readonly garlandBulbs: THREE.MeshStandardMaterial[] = [];
  private readonly treeCanopies: { group: THREE.Group; phase: number }[] = [];

  // Reusable raycast helpers for Decor Mode ground picking (zero allocations)
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndcPointer = new THREE.Vector2();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly rayHit = new THREE.Vector3();
  private readonly worldPosOut: Vec2 = { x: 0, y: 0 };

  // Shared station materials stored for runtime-added stations (e.g., 4th Picnic Table upgrade)
  private stationSharedMats!: {
    oakMat: THREE.MeshStandardMaterial;
    darkOakMat: THREE.MeshStandardMaterial;
    flutedOakMat: THREE.MeshStandardMaterial;
    walnutMat: THREE.MeshStandardMaterial;
    darkRubberMat: THREE.MeshStandardMaterial;
    creamMat: THREE.MeshStandardMaterial;
    marbleMat: THREE.MeshStandardMaterial;
    terracottaMat: THREE.MeshStandardMaterial;
    chromeMat: THREE.MeshStandardMaterial;
    mirrorChromeMat: THREE.MeshStandardMaterial;
    brassMat: THREE.MeshStandardMaterial;
    physicalGlassMat: THREE.MeshPhysicalMaterial;
    umbrellaMat: THREE.MeshStandardMaterial;
    brickOvenMat: THREE.MeshStandardMaterial;
    castIronMat: THREE.MeshStandardMaterial;
    coffeeBeansMat: THREE.MeshStandardMaterial;
    rattanMat: THREE.MeshStandardMaterial;
  };

  private ovenLight: THREE.PointLight | null = null;
  private orderBoardGroup: THREE.Group | null = null;
  private openSignTexOpen: THREE.CanvasTexture;
  private openSignTexClosed: THREE.CanvasTexture;
  private gaugeDialTex: THREE.CanvasTexture;
  private politeByeTex: THREE.CanvasTexture;
  private readonly orderBubbleTextures: Record<MenuItemKind | 'happy', THREE.CanvasTexture>;
  private readonly projectVec = new THREE.Vector3();
  private readonly projectScreenOut: Vec2 = { x: 0, y: 0 };
  private viewWidth = 1280;
  private viewHeight = 800;

  private readonly itemMaterials: Record<string, THREE.MeshStandardMaterial> = {};
  private readonly dogGeoms: {
    body: THREE.CapsuleGeometry;
    head: THREE.SphereGeometry;
    snout: THREE.SphereGeometry;
    nose: THREE.SphereGeometry;
    eye: THREE.SphereGeometry;
    ear: THREE.CapsuleGeometry;
    collar: THREE.TorusGeometry;
    tag: THREE.CylinderGeometry;
    leg: THREE.CylinderGeometry;
    tail: THREE.CapsuleGeometry;
    ring: THREE.RingGeometry;
  };
  private readonly particleGeoms: {
    sphere: THREE.SphereGeometry;
    leaf: THREE.BoxGeometry;
    sparkle: THREE.OctahedronGeometry;
  };

  constructor(canvas: HTMLCanvasElement, initialState: GameState) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = this.bgColor;
    this.scene.fog = new THREE.Fog(this.bgColor, 54, 108);

    // Real PBR HDRI Environment Reflections (brushed steel, chrome, glass, brass & porcelain shine realistically!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    pmrem.dispose();
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.42;

    // Pulled back ~18% so all 3 picnic tables, side trees, green margins, and Crumb & Cup signboard fit comfortably!
    this.camera = new THREE.PerspectiveCamera(31, 16 / 10, 0.5, 160);
    this.camera.position.set(0, 25.4, 26.8);
    this.camera.lookAt(0, 0.25, 0.35);
    // Isometric camera sees world (0) + P1 (1) + P2 (2)
    this.camera.layers.enable(1);
    this.camera.layers.enable(2);

    // Leafy Corner Post-Processing Pipeline for 3/4 Isometric Diorama:
    // Multisampled HalfFloat RenderTarget (4x MSAA) -> RenderPass -> GTAO (skipping glass/shadows/sky) -> soft UnrealBloom -> ACES OutputPass!
    this.composerTarget = new THREE.WebGLRenderTarget(
      this.viewWidth,
      this.viewHeight,
      {
        type: THREE.HalfFloatType,
        samples: 4,
      },
    );
    this.composer = new EffectComposer(this.renderer, this.composerTarget);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.gtaoPass = new GTAOPass(this.scene, this.camera, this.viewWidth, this.viewHeight);
    this.gtaoPass.output = GTAOPass.OUTPUT.Default;
    this.gtaoPass.normalMaterial.side = THREE.DoubleSide;
    this.gtaoPass.updateGtaoMaterial({
      radius: 0.42,
      distanceExponent: 1.8,
      thickness: 1.4,
      scale: 1.05,
      samples: 12,
      distanceFallOff: 0.9,
    });
    this.gtaoPass.blendIntensity = 0.56;
    // Exclude transparent contact shadows, glass panes, highlights, instanced grass & skyDome from GTAO's opaque G-buffer pass (zero allocations!)
    const baseGtaoRender = this.gtaoPass.render.bind(this.gtaoPass);
    const hiddenBuf = this.gtaoHiddenBuf;
    const gtaoScene = this.scene;
    this.gtaoPass.render = (renderer, writeBuffer, readBuffer, deltaTime, maskActive) => {
      hiddenBuf.length = 0;
      gtaoScene.traverse((obj) => {
        if (obj.visible && obj.userData.skipGtao) {
          obj.visible = false;
          hiddenBuf.push(obj);
        }
      });
      baseGtaoRender(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
      for (let i = 0; i < hiddenBuf.length; i += 1) {
        hiddenBuf[i].visible = true;
      }
      hiddenBuf.length = 0;
    };
    this.composer.addPass(this.gtaoPass);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.viewWidth, this.viewHeight),
      0.22,
      0.52,
      1.35,
    );
    this.composer.addPass(this.bloomPass);
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // Dual First-Person POV cameras with self-body culling via THREE.Layers!
    const fpCam1 = new THREE.PerspectiveCamera(64, 8 / 10, 0.08, 120);
    fpCam1.layers.enable(0);
    fpCam1.layers.enable(2); // P1 sees the world & P2 Milo, NOT P1's own head!
    const fpCam2 = new THREE.PerspectiveCamera(64, 8 / 10, 0.08, 120);
    fpCam2.layers.enable(0);
    fpCam2.layers.enable(1); // P2 sees the world & P1 Bari, NOT P2's own head!
    this.fpCameras = [fpCam1, fpCam2];

    this.openSignTexOpen = this.trackTex(
      createSignTexture('OPEN', '#4A755E', '#FFFBF2', 'Coffee & Bakes'),
    );
    this.openSignTexClosed = this.trackTex(
      createSignTexture('CLOSED', '#A65239', '#FFFBF2', 'See you soon!'),
    );
    this.gaugeDialTex = this.trackTex(createGaugeDialTexture());
    this.politeByeTex = this.trackTex(createPoliteByeBubbleTexture());

    this.orderBubbleTextures = {
      espresso_cup: this.trackTex(createOrderBubbleTexture('espresso_cup')),
      latte_cup: this.trackTex(createOrderBubbleTexture('latte_cup')),
      caramel_latte: this.trackTex(createOrderBubbleTexture('caramel_latte')),
      iced_latte: this.trackTex(createOrderBubbleTexture('iced_latte')),
      iced_matcha: this.trackTex(createOrderBubbleTexture('iced_matcha')),
      croissant: this.trackTex(createOrderBubbleTexture('croissant')),
      sourdough_loaf: this.trackTex(createOrderBubbleTexture('sourdough_loaf')),
      avocado_toast: this.trackTex(createOrderBubbleTexture('avocado_toast')),
      potted_monstera: this.trackTex(createOrderBubbleTexture('potted_monstera')),
      potted_fern: this.trackTex(createOrderBubbleTexture('potted_fern')),
      happy: this.trackTex(createOrderBubbleTexture('happy')),
    };

    this.dogGeoms = {
      body: this.trackGeom(new THREE.CapsuleGeometry(0.175, 0.34, 8, 12)),
      head: this.trackGeom(new THREE.SphereGeometry(0.195, 14, 12)),
      snout: this.trackGeom(new THREE.SphereGeometry(0.095, 10, 8)),
      nose: this.trackGeom(new THREE.SphereGeometry(0.036, 8, 8)),
      eye: this.trackGeom(new THREE.SphereGeometry(0.024, 8, 8)),
      ear: this.trackGeom(new THREE.CapsuleGeometry(0.042, 0.12, 6, 8)),
      collar: this.trackGeom(new THREE.TorusGeometry(0.175, 0.024, 8, 16)),
      tag: this.trackGeom(new THREE.CylinderGeometry(0.026, 0.026, 0.01, 10)),
      leg: this.trackGeom(new THREE.CylinderGeometry(0.052, 0.046, 0.22, 10)),
      tail: this.trackGeom(new THREE.CapsuleGeometry(0.042, 0.16, 6, 8)),
      ring: this.trackGeom(new THREE.RingGeometry(0.36, 0.46, 20)),
    };

    this.particleGeoms = {
      sphere: this.trackGeom(new THREE.SphereGeometry(0.16, 10, 10)),
      leaf: this.trackGeom(new THREE.BoxGeometry(0.24, 0.04, 0.13)),
      sparkle: this.trackGeom(new THREE.OctahedronGeometry(0.14, 0)),
    };

    this.initSharedItemMaterials();
    this.fpViewmodels = [
      this.createFirstPersonViewmodel(initialState.players[0]),
      this.createFirstPersonViewmodel(initialState.players[1]),
    ];
    this.buildLighting();
    this.buildGroundAndYard();
    this.buildUnifiedCoffeeCart();
    this.buildPerimeterTreesAndGarlands();
    this.buildStations(initialState.stations);
    this.buildPlayers(initialState.players);
    this.buildParticlePool();
    // Load any optional external `.glb` hero assets registered in `public/models/manifest.json`
    void this.assets.loadManifest();
  }

  private trackTex<T extends THREE.Texture>(tex: T): T {
    this.textures.push(tex);
    return tex;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  private trackGeom<T extends THREE.BufferGeometry>(geom: T): T {
    this.geometries.push(geom);
    return geom;
  }

  private initSharedItemMaterials(): void {
    this.itemMaterials.ceramic = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#FFFBF2', roughness: 0.32 }),
    );
    this.itemMaterials.espresso = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#4B2B1A', roughness: 0.25 }),
    );
    this.itemMaterials.latte = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#C99568', roughness: 0.38 }),
    );
    this.itemMaterials.foam = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#FFF9F0', roughness: 0.5 }),
    );
    this.itemMaterials.beans = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#5A3520', roughness: 0.65 }),
    );
    this.itemMaterials.steel = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#DCE3E6', metalness: 0.6, roughness: 0.28 }),
    );
    this.itemMaterials.trayWood = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#B58354', roughness: 0.78 }),
    );
    this.itemMaterials.dough = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#F2DFC2', roughness: 0.85 }),
    );
    this.itemMaterials.croissant = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#E5A24C', roughness: 0.55 }),
    );
    this.itemMaterials.sourdough = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#C98548', roughness: 0.7 }),
    );
    this.itemMaterials.flour = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#FAF2E4', roughness: 0.9 }),
    );
    this.itemMaterials.eye = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#2F1F18', roughness: 0.3 }),
    );
    this.itemMaterials.clearGlass = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#EEF8FC',
        transparent: true,
        opacity: 0.52,
        roughness: 0.12,
        metalness: 0.08,
      }),
    );
    this.itemMaterials.ice = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#D7F1FA',
        transparent: true,
        opacity: 0.84,
        roughness: 0.14,
      }),
    );
    this.itemMaterials.matcha = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#6AA455', roughness: 0.42 }),
    );
    this.itemMaterials.straw = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#4A755E', roughness: 0.45 }),
    );
    this.itemMaterials.avocado = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#78A84A', roughness: 0.62 }),
    );
    this.itemMaterials.avocadoDeep = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#4A7030', roughness: 0.65 }),
    );
    this.itemMaterials.chili = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#D14A38', roughness: 0.55 }),
    );
    this.itemMaterials.vipBeret = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#8A2B3B', roughness: 0.78 }),
    );
    this.itemMaterials.vipGold = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#E8B84B', roughness: 0.36, metalness: 0.35 }),
    );
    this.itemMaterials.cheek = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#EC9A96', roughness: 0.72 }),
    );
    this.itemMaterials.skinWarm = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#F6D3B4', roughness: 0.65 }),
    );
    this.itemMaterials.shirtCream = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#FAF3E8', roughness: 0.78 }),
    );
  }

  private createFirstPersonViewmodel(player: PlayerState): FirstPersonViewmodel {
    const vmScene = new THREE.Scene();
    vmScene.environment = this.envRenderTarget.texture;
    vmScene.environmentIntensity = 0.48;
    const vmCamera = new THREE.PerspectiveCamera(54, 8 / 10, 0.05, 10);
    vmCamera.position.set(0, 0, 0);

    const vmHemi = new THREE.HemisphereLight('#EAECE2', '#5A4A38', 0.82);
    vmScene.add(vmHemi);
    const vmKey = new THREE.DirectionalLight('#FFE9C8', 1.45);
    vmKey.position.set(1.4, 2.2, 2.0);
    vmScene.add(vmKey);

    const handRig = new THREE.Group();
    const cuffMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: player.apronColor, roughness: 0.78 }),
    );
    const linenSleeveMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#EAE1D1', roughness: 0.84 }),
    );
    const naturalSkinMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#E3B994', roughness: 0.62 }),
    );

    const fingerGeom = this.trackGeom(new THREE.CapsuleGeometry(0.007, 0.042, 6, 8));
    const thumbGeom = this.trackGeom(new THREE.CapsuleGeometry(0.0085, 0.034, 6, 8));

    const buildHand = (side: -1 | 1): THREE.Group => {
      const g = new THREE.Group();
      // Slender rolled linen forearm sleeve
      const sleeve = new THREE.Mesh(
        this.trackGeom(new THREE.CylinderGeometry(0.038, 0.05, 0.28, 14)),
        linenSleeveMat,
      );
      sleeve.rotation.x = Math.PI * 0.47;
      sleeve.position.set(0, -0.022, 0.145);
      g.add(sleeve);

      // Subtle muted canvas barista cuff
      const cuff = new THREE.Mesh(
        this.trackGeom(new THREE.CylinderGeometry(0.041, 0.042, 0.036, 14)),
        cuffMat,
      );
      cuff.rotation.x = Math.PI * 0.47;
      cuff.position.set(0, -0.008, 0.022);
      g.add(cuff);

      // Slender tapered wrist
      const wrist = new THREE.Mesh(
        this.trackGeom(new THREE.CylinderGeometry(0.028, 0.034, 0.055, 12)),
        naturalSkinMat,
      );
      wrist.rotation.x = Math.PI * 0.48;
      wrist.position.set(0, -0.004, -0.022);
      g.add(wrist);

      // Sleek beveled anatomical palm
      const palm = new THREE.Mesh(
        this.trackGeom(new RoundedBoxGeometry(0.068, 0.024, 0.078, 2, 0.009)),
        naturalSkinMat,
      );
      palm.position.set(0, -0.004, -0.072);
      palm.rotation.z = side * 0.12;
      g.add(palm);

      // 4 slender natural human fingers
      const fingerOffsets: [number, number, number][] = [
        [-0.024 * side, 0.004, 0.96],
        [-0.008 * side, 0.006, 1.08],
        [0.009 * side, 0.004, 1.0],
        [0.025 * side, 0.001, 0.8],
      ];
      for (const [fx, fy, fScale] of fingerOffsets) {
        const finger = new THREE.Mesh(fingerGeom, naturalSkinMat);
        finger.position.set(fx, fy - 0.004, -0.122 - fScale * 0.012);
        finger.rotation.x = Math.PI * 0.38;
        finger.scale.set(1, fScale, 1);
        g.add(finger);
      }

      // Natural opposable thumb
      const thumb = new THREE.Mesh(thumbGeom, naturalSkinMat);
      thumb.position.set(-0.04 * side, 0.004, -0.082);
      thumb.rotation.x = Math.PI * 0.4;
      thumb.rotation.z = side * 0.56;
      g.add(thumb);

      g.position.set(side * 0.23, -0.275, -0.49);
      g.rotation.y = side * -0.16;
      return g;
    };

    const leftHand = buildHand(-1);
    const rightHand = buildHand(1);
    handRig.add(leftHand);
    handRig.add(rightHand);

    const heldAnchor = new THREE.Group();
    heldAnchor.position.set(0.15, -0.21, -0.76);
    heldAnchor.scale.setScalar(0.32);
    handRig.add(heldAnchor);

    vmScene.add(handRig);

    return {
      scene: vmScene,
      camera: vmCamera,
      handRig,
      leftHand,
      rightHand,
      heldAnchor,
      currentItemKey: null,
    };
  }

  private setObjectLayer(obj: THREE.Object3D, layer: number): void {
    obj.traverse((child) => {
      child.layers.set(layer);
    });
  }

  private buildLighting(): void {
    // Leafy Corner high-contrast natural lighting: calm shaded ambient + warm diagonal sun casting long soft shadows!
    this.hemiLight = new THREE.HemisphereLight('#D5E5D8', '#3B4B3F', 0.5);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#FFEAC6', 2.2);
    this.sunLight.position.set(18, 19, 13);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 72;
    this.sunLight.shadow.camera.left = -23;
    this.sunLight.shadow.camera.right = 23;
    this.sunLight.shadow.camera.top = 18;
    this.sunLight.shadow.camera.bottom = -18;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.03;
    this.sunLight.shadow.radius = 3.5;
    this.sunLight.shadow.camera.layers.enable(1);
    this.sunLight.shadow.camera.layers.enable(2);
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight('#BCD0C8', 0.24);
    this.fillLight.position.set(-14, 11, -10);
    this.scene.add(this.fillLight);

    // 2 practical warm interior PointLights pooling golden light from the Edison pendants onto the shaded marble counters!
    const cartZ = toZ(CART_BOUNDS.y + CART_BOUNDS.h * 0.5);
    for (const px of [-4.1, 3.6]) {
      const pLight = new THREE.PointLight('#FFB85E', 1.45, 9.2, 1.55);
      pLight.position.set(px, 2.35, cartZ - 0.6);
      this.scene.add(pLight);
      this.pendantLights.push(pLight);
    }

    // 3 lightweight warm amber PointLights for automatic 17:30 garland glow (no shadows -> locked 60 FPS!)
    const garlandLightCoords: [number, number, number][] = [
      [-10.2, 3.3, -2.5],
      [0, 3.6, 1.2],
      [10.2, 3.3, -2.5],
    ];
    for (const [lx, ly, lz] of garlandLightCoords) {
      const pt = new THREE.PointLight('#FFB75E', 0, 18, 1.45);
      pt.position.set(lx, ly, lz);
      this.scene.add(pt);
      this.garlandLights.push(pt);
    }
  }

  private updateDayLighting(state: GameState): void {
    const progress = THREE.MathUtils.clamp(
      (state.dayTimeMinutes - DAY_START_MINUTES) / (DAY_END_MINUTES - DAY_START_MINUTES),
      0,
      1,
    );

    // Lower diagonal sun arc for signature Leafy Corner long soft shadows across stone & floorboards!
    const sunAngle = THREE.MathUtils.lerp(0.32, Math.PI - 0.28, progress);
    const sunX = Math.cos(sunAngle) * 21;
    const sunY = Math.max(9.0, Math.sin(sunAngle) * 21);
    const sunZ = THREE.MathUtils.lerp(15, 10, progress);
    this.sunLight.position.set(sunX, sunY, sunZ);

    if (progress < 0.45) {
      // 07:00 -> 12:24 Crisp Morning to Sunlit Midday
      const k = progress / 0.45;
      this.sunLight.color.copy(SUN_MORNING).lerp(SUN_MIDDAY, k);
      this.sunLight.intensity = THREE.MathUtils.lerp(2.1, 2.35, k);
      this.hemiLight.color.copy(SKY_MORNING);
      this.hemiLight.groundColor.copy(GROUND_MORNING);
      this.hemiLight.intensity = THREE.MathUtils.lerp(0.46, 0.54, k);
      this.bgColor.copy(BG_MORNING).lerp(BG_MIDDAY, k);
      this.skyDomeMat.color.copy(SKY_DOME_MORNING);
      this.renderer.toneMappingExposure = 1.02;
    } else if (progress < 0.8) {
      // 12:24 -> 16:36 Midday to Rich Golden Hour
      const k = (progress - 0.45) / 0.35;
      this.sunLight.color.copy(SUN_MIDDAY).lerp(SUN_GOLDEN, k);
      this.sunLight.intensity = THREE.MathUtils.lerp(2.35, 1.85, k);
      this.hemiLight.color.copy(SKY_MORNING).lerp(SKY_GOLDEN, k);
      this.hemiLight.groundColor.copy(GROUND_MORNING).lerp(GROUND_GOLDEN, k);
      this.hemiLight.intensity = THREE.MathUtils.lerp(0.54, 0.44, k);
      this.bgColor.copy(BG_MIDDAY).lerp(BG_GOLDEN, k);
      this.skyDomeMat.color.copy(SKY_DOME_MORNING).lerp(SKY_DOME_GOLDEN, k);
      this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.02, 0.98, k);
    } else {
      // 16:36 -> 19:00 Golden Hour into Moody Cozy Dusk
      const k = (progress - 0.8) / 0.2;
      this.sunLight.color.copy(SUN_GOLDEN).lerp(SUN_DUSK, k);
      this.sunLight.intensity = THREE.MathUtils.lerp(1.85, 0.72, k);
      this.hemiLight.color.copy(SKY_GOLDEN).lerp(SKY_DUSK, k);
      this.hemiLight.groundColor.copy(GROUND_GOLDEN).lerp(GROUND_DUSK, k);
      this.hemiLight.intensity = THREE.MathUtils.lerp(0.44, 0.34, k);
      this.bgColor.copy(BG_GOLDEN).lerp(BG_DUSK, k);
      this.skyDomeMat.color.copy(SKY_DOME_GOLDEN).lerp(SKY_DOME_DUSK, k);
      this.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.98, 0.94, k);
    }

    if (state.season === 'autumn') {
      this.sunLight.color.lerp(AUTUMN_SUN_TINT, 0.24);
      this.hemiLight.color.lerp(AUTUMN_SKY_TINT, 0.18);
      this.bgColor.lerp(AUTUMN_SKY_TINT, 0.22);
      this.skyDomeMat.color.lerp(AUTUMN_SKY_TINT, 0.22);
    } else if (state.season === 'winter') {
      this.sunLight.color.lerp(WINTER_SUN_TINT, 0.28);
      this.sunLight.intensity *= 0.92;
      this.hemiLight.color.lerp(WINTER_SKY_TINT, 0.28);
      this.bgColor.lerp(WINTER_SKY_TINT, 0.28);
      this.skyDomeMat.color.lerp(WINTER_SKY_TINT, 0.34);
    }

    if (state.weather === 'cozy_drizzle') {
      this.sunLight.intensity *= 0.72;
      this.sunLight.color.lerp(DRIZZLE_TINT, 0.25);
      this.hemiLight.color.lerp(DRIZZLE_TINT, 0.35);
      this.bgColor.lerp(DRIZZLE_TINT, 0.32);
      this.skyDomeMat.color.lerp(DRIZZLE_TINT, 0.4);
    }

    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(this.bgColor);
    }

    // Practical Edison Pendant Lamps & 17:30 String Lights glowing warmly inside the shaded awning!
    const t = state.timeElapsed;
    const cozyGlow = state.garlandsOn || state.weather === 'cozy_drizzle';
    const pendantEmissive = state.garlandsOn ? 2.6 : cozyGlow ? 1.85 : 1.15;
    const pendantLightPow = state.garlandsOn ? 2.55 : cozyGlow ? 2.05 : 1.45;
    for (let i = 0; i < this.pendantBulbMats.length; i += 1) {
      this.pendantBulbMats[i].emissiveIntensity =
        pendantEmissive + Math.sin(t * 2.2 + i * 1.1) * 0.08;
    }
    for (let i = 0; i < this.pendantLights.length; i += 1) {
      this.pendantLights[i].intensity =
        pendantLightPow + Math.sin(t * 2.0 + i * 1.4) * 0.1;
    }
    if (state.garlandsOn) {
      for (let i = 0; i < this.garlandBulbs.length; i += 1) {
        this.garlandBulbs[i].emissiveIntensity =
          1.85 + Math.sin(t * 3.1 + i * 0.9) * 0.32;
      }
      for (let i = 0; i < this.garlandLights.length; i += 1) {
        this.garlandLights[i].intensity =
          4.2 + Math.sin(t * 2.4 + i * 1.3) * 0.35;
      }
    } else {
      for (let i = 0; i < this.garlandBulbs.length; i += 1) {
        this.garlandBulbs[i].emissiveIntensity = 0.08;
      }
      for (let i = 0; i < this.garlandLights.length; i += 1) {
        this.garlandLights[i].intensity = 0;
      }
    }
  }

  private buildGroundAndYard(): void {
    // Sunlit Mediterranean Sky Dome with soft painted clouds (replaces flat background in First-Person POV!)
    const skyTex = this.trackTex(createSkyDomeTexture());
    this.skyDomeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: skyTex,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
      }),
    );
    const skyDome = new THREE.Mesh(
      this.trackGeom(new THREE.SphereGeometry(86, 32, 20)),
      this.skyDomeMat,
    );
    skyDome.userData.skipGtao = true;
    skyDome.renderOrder = -10;
    this.scene.add(skyDome);

    const grassTex = this.trackTex(createGrassTexture());
    const slateTex = this.trackTex(createSlatePaverTexture());
    const slateBumpTex = this.trackTex(createSlatePaverBumpTexture());
    const fenceWoodTex = this.trackTex(createWoodTexture('#8C6442', '#624328', 4));

    const lawn = new THREE.Mesh(
      this.trackGeom(new THREE.PlaneGeometry(78, 58)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94 })),
    );
    lawn.rotation.x = -Math.PI * 0.5;
    lawn.receiveShadow = true;
    this.scene.add(lawn);

    // Leafy Corner Slate Cobblestone Pavers with subtle mortar relief & mossy curb trim!
    const slateMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: slateTex,
        bumpMap: slateBumpTex,
        bumpScale: 0.04,
        roughness: 0.84,
      }),
    );
    const stoneCurbMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#454E4F', roughness: 0.9 }),
    );

    const addStonePatio = (cx: number, cz: number, w: number, d: number, y = 0.015) => {
      const border = new THREE.Mesh(
        this.trackGeom(new RoundedBoxGeometry(w + 0.36, 0.055, d + 0.36, 2, 0.015)),
        stoneCurbMat,
      );
      border.position.set(cx, y - 0.006, cz);
      border.receiveShadow = true;
      this.scene.add(border);

      const pad = new THREE.Mesh(
        this.trackGeom(new THREE.BoxGeometry(w, 0.052, d)),
        slateMat,
      );
      pad.position.set(cx, y, cz);
      pad.receiveShadow = true;
      this.scene.add(pad);
    };

    addStonePatio(0, -3.2, 23.6, 8.2);
    addStonePatio(0, 2.2, 8.8, 4.5);

    const stoneGeom = this.trackGeom(new RoundedBoxGeometry(1.3, 0.075, 0.88, 2, 0.025));
    const stonePositions: [number, number, number][] = [
      [-5.4, 0.025, 2.1],
      [-7.2, 0.025, 2.8],
      [5.4, 0.025, 2.1],
      [7.2, 0.025, 2.8],
      [0, 0.025, 5.4],
      [0, 0.025, 7.6],
    ];
    for (const [sx, sy, sz] of stonePositions) {
      const stone = new THREE.Mesh(stoneGeom, slateMat);
      stone.position.set(sx, sy, sz);
      stone.receiveShadow = true;
      this.scene.add(stone);
    }

    // Rustic weathered cedar picket garden fence along north edge (Leafy Corner garden border!)
    const fenceMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: fenceWoodTex, roughness: 0.86 }),
    );
    const postGeom = this.trackGeom(new THREE.BoxGeometry(0.24, 1.18, 0.24));
    const picketGeom = this.trackGeom(new THREE.BoxGeometry(0.14, 0.96, 0.06));
    const northZ = -8.4;

    for (const ry of [0.35, 0.82]) {
      const rail = new THREE.Mesh(
        this.trackGeom(new THREE.BoxGeometry(32.4, 0.12, 0.1)),
        fenceMat,
      );
      rail.position.set(0, ry, northZ);
      rail.castShadow = true;
      rail.receiveShadow = true;
      this.scene.add(rail);
    }
    for (let x = -16; x <= 16; x += 2.5) {
      const post = new THREE.Mesh(postGeom, fenceMat);
      post.position.set(x, 0.58, northZ);
      post.castShadow = true;
      post.receiveShadow = true;
      this.scene.add(post);
    }
    for (let x = -15.5; x <= 15.5; x += 0.62) {
      const picket = new THREE.Mesh(picketGeom, fenceMat);
      picket.position.set(x, 0.48, northZ + 0.06);
      picket.castShadow = true;
      picket.receiveShadow = true;
      this.scene.add(picket);
    }

    // Leafy Corner Instanced Wildflower Meadow: ~2,200 3D curved grass blades + ~260 blue/cream/gold wildflowers (2 draw calls!)
    this.botanicalFactory.buildInstancedMeadow(this.scene);
  }

  private buildUnifiedCoffeeCart(): void {
    const cartGroup = new THREE.Group();
    const cx = toX(CART_BOUNDS.x + CART_BOUNDS.w * 0.5);
    const cz = toZ(CART_BOUNDS.y + CART_BOUNDS.h * 0.5);
    const cw = toSize(CART_BOUNDS.w);
    const cd = toSize(CART_BOUNDS.h);

    const plankFloorTex = this.trackTex(createPlankFloorTexture());
    const darkOakTex = this.trackTex(createWoodTexture('#7A5434', '#583A20', 5));
    const flutedTex = this.trackTex(createFlutedWoodTexture());
    const flutedBumpTex = this.trackTex(createFlutedWoodBumpTexture());
    const sagePlasterTex = this.trackTex(createSagePlasterTexture());
    const monsteraPrintTex = this.trackTex(createBotanicalPrintTexture('monstera'));
    const fernPrintTex = this.trackTex(createBotanicalPrintTexture('fern'));
    const awningTex = this.trackTex(createAwningTexture());
    const chalkboardTex = this.trackTex(createChalkboardMenuTexture());
    const signTex = this.trackTex(
      createSignTexture('Crumb & Cup', '#2B3E34', '#F3EBDC', 'Botanical Coffee Cart & Bakery'),
    );

    const floorPlankMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: plankFloorTex, roughness: 0.78 }),
    );
    const darkOakMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: darkOakTex, roughness: 0.76 }),
    );
    const flutedCartMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: flutedTex,
        bumpMap: flutedBumpTex,
        bumpScale: 0.045,
        roughness: 0.68,
      }),
    );
    const sageWallMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: sagePlasterTex, roughness: 0.84 }),
    );
    const creamTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#EAE0CC', roughness: 0.68 }),
    );
    const brassCartMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#DDA958',
        metalness: 0.84,
        roughness: 0.24,
        envMapIntensity: 1.35,
      }),
    );
    const cordMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#2A221E', roughness: 0.85 }),
    );
    const awningMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: awningTex,
        roughness: 0.88,
        side: THREE.DoubleSide,
      }),
    );

    const deck = new THREE.Mesh(
      this.trackGeom(new RoundedBoxGeometry(cw + 0.5, 0.22, cd + 0.4, 2, 0.025)),
      floorPlankMat,
    );
    deck.position.set(cx, 0.11, cz);
    deck.castShadow = true;
    deck.receiveShadow = true;
    cartGroup.add(deck);

    const trim = new THREE.Mesh(
      this.trackGeom(new THREE.BoxGeometry(cw + 0.62, 0.1, cd + 0.52)),
      darkOakMat,
    );
    trim.position.set(cx, 0.05, cz);
    trim.receiveShadow = true;
    cartGroup.add(trim);

    const backZ = cz - cd * 0.5 - 0.08;
    const backWainscot = new THREE.Mesh(
      this.trackGeom(new RoundedBoxGeometry(cw + 0.3, 1.15, 0.24, 2, 0.02)),
      flutedCartMat,
    );
    backWainscot.position.set(cx, 0.78, backZ);
    backWainscot.castShadow = true;
    backWainscot.receiveShadow = true;
    cartGroup.add(backWainscot);

    // Molded oak chair-rail separating fluted wainscot and Leafy Corner sage-green plastered wall
    const chairRail = new THREE.Mesh(
      this.trackGeom(new RoundedBoxGeometry(cw + 0.38, 0.08, 0.3, 2, 0.02)),
      darkOakMat,
    );
    chairRail.position.set(cx, 1.36, backZ + 0.01);
    chairRail.castShadow = true;
    cartGroup.add(chairRail);

    const backUpper = new THREE.Mesh(
      this.trackGeom(new THREE.BoxGeometry(cw + 0.3, 1.55, 0.22)),
      sageWallMat,
    );
    backUpper.position.set(cx, 2.12, backZ);
    backUpper.castShadow = true;
    backUpper.receiveShadow = true;
    cartGroup.add(backUpper);

    // Leafy Corner signature rounded cream architectural cornice cap trim across top of back wall!
    const topCornice = new THREE.Mesh(
      this.trackGeom(new RoundedBoxGeometry(cw + 0.42, 0.12, 0.32, 2, 0.03)),
      creamTrimMat,
    );
    topCornice.position.set(cx, 2.9, backZ + 0.01);
    cartGroup.add(topCornice);

    // Framed Botanical Art Prints (Monstera & Fern) mounted cleanly on the sage plaster wall!
    const printFrameGeom = this.trackGeom(new RoundedBoxGeometry(0.84, 1.04, 0.06, 2, 0.015));
    const printFaceGeom = this.trackGeom(new THREE.PlaneGeometry(0.72, 0.92));
    const printSpecs: [number, THREE.CanvasTexture][] = [
      [cx + 0.42, monsteraPrintTex],
      [cx + 5.75, fernPrintTex],
    ];
    for (const [px, pTex] of printSpecs) {
      const frame = new THREE.Mesh(printFrameGeom, darkOakMat);
      frame.position.set(px, 2.14, backZ + 0.13);
      frame.castShadow = true;
      cartGroup.add(frame);
      const face = new THREE.Mesh(
        printFaceGeom,
        this.trackMat(new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.72 })),
      );
      face.position.set(px, 2.14, backZ + 0.165);
      cartGroup.add(face);
    }

    // Leafy Corner 3-Tier Dark-Iron & Oak Botanical Plant Rack on the left patio (right patio now hosts the live interactive Nursery Stand!)
    const leftRack = this.botanicalFactory.createTieredPlantRack();
    leftRack.position.set(cx - cw * 0.5 - 3.3, 0, cz - 1.5);
    leftRack.rotation.y = 0.32;
    cartGroup.add(leftRack);

    // Back oak barista shelf with brass support brackets, ceramic canisters & glass syrup bottles!
    const backShelf = new THREE.Mesh(
      this.trackGeom(new RoundedBoxGeometry(5.6, 0.1, 0.38, 2, 0.02)),
      darkOakMat,
    );
    backShelf.position.set(cx - 3.6, 2.25, backZ + 0.24);
    backShelf.castShadow = true;
    cartGroup.add(backShelf);

    const bracketGeom = this.trackGeom(new THREE.BoxGeometry(0.06, 0.24, 0.28));
    for (const bx of [cx - 5.8, cx - 3.6, cx - 1.4]) {
      const bracket = new THREE.Mesh(bracketGeom, brassCartMat);
      bracket.position.set(bx, 2.1, backZ + 0.2);
      cartGroup.add(bracket);
    }

    // Ceramic bean & tea canisters on left side of shelf
    const jarGeom = this.trackGeom(new THREE.CylinderGeometry(0.14, 0.14, 0.32, 14));
    const jarLidGeom = this.trackGeom(new THREE.CylinderGeometry(0.145, 0.145, 0.045, 14));
    for (let i = 0; i < 3; i += 1) {
      const jx = cx - 5.6 + i * 0.65;
      const jar = new THREE.Mesh(
        jarGeom,
        i % 2 === 0 ? this.itemMaterials.ceramic : this.itemMaterials.beans,
      );
      jar.position.set(jx, 2.46, backZ + 0.24);
      jar.castShadow = true;
      cartGroup.add(jar);

      const lid = new THREE.Mesh(jarLidGeom, darkOakMat);
      lid.position.set(jx, 2.64, backZ + 0.24);
      cartGroup.add(lid);
    }

    // Boutique LatheGeometry Glass Syrup Bottles (Vanilla, Caramel, Hazelnut) with Brass Pumps!
    const syrupPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.095, 0.0),
      new THREE.Vector2(0.098, 0.24),
      new THREE.Vector2(0.048, 0.32),
      new THREE.Vector2(0.042, 0.4),
      new THREE.Vector2(0.048, 0.42),
    ];
    const syrupBottleGeom = this.trackGeom(new THREE.LatheGeometry(syrupPts, 14));
    const pumpStemGeom = this.trackGeom(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 8));
    const pumpSpoutGeom = this.trackGeom(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 8));
    const syrupColors = ['#D99A44', '#A85C24', '#7A3E18', '#C2A858'];
    for (let i = 0; i < 4; i += 1) {
      const sx = cx - 3.3 + i * 0.44;
      const bottleMat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: syrupColors[i],
          roughness: 0.12,
          metalness: 0.04,
          transparent: true,
          opacity: 0.86,
          clearcoat: 0.9,
          envMapIntensity: 1.3,
        }),
      );
      const bottle = new THREE.Mesh(syrupBottleGeom, bottleMat);
      bottle.position.set(sx, 2.3, backZ + 0.26);
      bottle.castShadow = true;
      cartGroup.add(bottle);

      const stem = new THREE.Mesh(pumpStemGeom, brassCartMat);
      stem.position.set(sx, 2.75, backZ + 0.26);
      cartGroup.add(stem);

      const spout = new THREE.Mesh(pumpSpoutGeom, brassCartMat);
      spout.rotation.x = Math.PI * 0.45;
      spout.position.set(sx, 2.79, backZ + 0.31);
      cartGroup.add(spout);
    }

    // Hand-lettered Boutique Chalkboard Menu mounted in a beveled dark-oak frame on the right back wall!
    const chalkFrame = new THREE.Mesh(
      this.trackGeom(new RoundedBoxGeometry(3.25, 1.36, 0.1, 2, 0.02)),
      darkOakMat,
    );
    chalkFrame.position.set(cx + 3.15, 2.14, backZ + 0.14);
    chalkFrame.castShadow = true;
    cartGroup.add(chalkFrame);

    const chalkFace = new THREE.Mesh(
      this.trackGeom(new THREE.PlaneGeometry(3.04, 1.16)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: chalkboardTex, roughness: 0.88 })),
    );
    chalkFace.position.set(cx + 3.15, 2.14, backZ + 0.195);
    cartGroup.add(chalkFace);

    // 3 Hanging Warm Edison Pendant Lamps under the cart awning beam!
    const pendantShadePts = [
      new THREE.Vector2(0.035, 0.18),
      new THREE.Vector2(0.075, 0.14),
      new THREE.Vector2(0.16, 0.05),
      new THREE.Vector2(0.21, 0.0),
      new THREE.Vector2(0.195, -0.006),
      new THREE.Vector2(0.14, 0.04),
      new THREE.Vector2(0.04, 0.14),
    ];
    const pendantShadeGeom = this.trackGeom(new THREE.LatheGeometry(pendantShadePts, 16));
    const pendantCordGeom = this.trackGeom(new THREE.CylinderGeometry(0.012, 0.012, 0.46, 6));
    const pendantBulbGeom = this.trackGeom(new THREE.SphereGeometry(0.068, 12, 10));
    for (const px of [cx - 4.3, cx, cx + 4.3]) {
      const pz = backZ + 1.12;
      const cord = new THREE.Mesh(pendantCordGeom, cordMat);
      cord.position.set(px, 2.7, pz);
      cartGroup.add(cord);

      const shade = new THREE.Mesh(pendantShadeGeom, brassCartMat);
      shade.position.set(px, 2.34, pz);
      shade.castShadow = true;
      cartGroup.add(shade);

      const bulbMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FFF3D0',
          emissive: '#FFB84A',
          emissiveIntensity: 0.92,
          roughness: 0.18,
        }),
      );
      this.pendantBulbMats.push(bulbMat);
      const bulb = new THREE.Mesh(pendantBulbGeom, bulbMat);
      bulb.scale.set(0.88, 1.25, 0.88);
      bulb.position.set(px, 2.33, pz);
      cartGroup.add(bulb);
    }

    const postGeom = this.trackGeom(new THREE.BoxGeometry(0.24, 3.0, 0.24));
    const postCoords: [number, number][] = [
      [cx - cw * 0.5 - 0.06, backZ],
      [cx + cw * 0.5 + 0.06, backZ],
      [cx - cw * 0.18, backZ],
      [cx + cw * 0.18, backZ],
    ];
    for (const [px, pz] of postCoords) {
      const post = new THREE.Mesh(postGeom, darkOakMat);
      post.position.set(px, 1.65, pz);
      post.castShadow = true;
      post.receiveShadow = true;
      cartGroup.add(post);
    }

    const backBeam = new THREE.Mesh(
      this.trackGeom(new THREE.BoxGeometry(cw + 0.5, 0.3, 0.28)),
      darkOakMat,
    );
    backBeam.position.set(cx, 3.02, backZ);
    backBeam.castShadow = true;
    cartGroup.add(backBeam);

    const awningSlope = new THREE.Mesh(
      this.trackGeom(new THREE.BoxGeometry(cw + 0.7, 0.08, 1.55)),
      awningMat,
    );
    awningSlope.position.set(cx, 2.94, backZ + 0.72);
    awningSlope.rotation.x = 0.24;
    awningSlope.castShadow = true;
    awningSlope.receiveShadow = true;
    cartGroup.add(awningSlope);

    const valance = new THREE.Mesh(
      this.trackGeom(new THREE.BoxGeometry(cw + 0.7, 0.28, 0.06)),
      awningMat,
    );
    valance.position.set(cx, 2.63, backZ + 1.46);
    valance.castShadow = true;
    cartGroup.add(valance);

    const signFrame = new THREE.Mesh(
      this.trackGeom(new THREE.BoxGeometry(5.4, 1.15, 0.16)),
      darkOakMat,
    );
    signFrame.position.set(cx, 3.68, backZ + 0.06);
    signFrame.castShadow = true;
    cartGroup.add(signFrame);

    const signFace = new THREE.Mesh(
      this.trackGeom(new THREE.PlaneGeometry(5.12, 0.94)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.65 })),
    );
    signFace.position.set(cx, 3.68, backZ + 0.15);
    cartGroup.add(signFace);

    // Unlockable 3D Digital Order Board Screen mounted beside the cart awning beam (`order_board` upgrade!)
    const orderBoardGroup = new THREE.Group();
    const boardScreenTex = this.trackTex(createOrderBoardScreenTexture());
    const boardHousing = new THREE.Mesh(
      this.trackGeom(new THREE.BoxGeometry(1.75, 1.08, 0.14)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#3B2A22', roughness: 0.6 })),
    );
    boardHousing.position.set(cx + 4.35, 3.56, backZ + 0.12);
    boardHousing.castShadow = true;
    orderBoardGroup.add(boardHousing);

    const boardFace = new THREE.Mesh(
      this.trackGeom(new THREE.PlaneGeometry(1.56, 0.9)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          map: boardScreenTex,
          emissive: '#F5C96B',
          emissiveMap: boardScreenTex,
          emissiveIntensity: 0.35,
          roughness: 0.35,
        }),
      ),
    );
    boardFace.position.set(cx + 4.35, 3.56, backZ + 0.2);
    orderBoardGroup.add(boardFace);
    orderBoardGroup.visible = false;
    cartGroup.add(orderBoardGroup);
    this.orderBoardGroup = orderBoardGroup;

    // Vintage spoked wooden & iron-rimmed caravan wheels (replaces solid wooden discs!)
    const ironTireMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#2B2B2B', metalness: 0.72, roughness: 0.42 }),
    );
    const tireGeom = this.trackGeom(new THREE.TorusGeometry(0.46, 0.042, 10, 24));
    const felloeGeom = this.trackGeom(new THREE.TorusGeometry(0.41, 0.044, 10, 24));
    const spokeGeom = this.trackGeom(new THREE.CylinderGeometry(0.02, 0.024, 0.8, 8));
    const hubGeom = this.trackGeom(new THREE.CylinderGeometry(0.1, 0.1, 0.18, 14));
    const hubCapGeom = this.trackGeom(new THREE.SphereGeometry(0.075, 12, 10));

    for (const wx of [cx - cw * 0.5 - 0.34, cx + cw * 0.5 + 0.34]) {
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(wx, 0.5, cz - 0.8);
      wheelGroup.rotation.y = Math.PI * 0.5;

      const tire = new THREE.Mesh(tireGeom, ironTireMat);
      tire.castShadow = true;
      wheelGroup.add(tire);

      const felloe = new THREE.Mesh(felloeGeom, darkOakMat);
      felloe.castShadow = true;
      wheelGroup.add(felloe);

      for (let s = 0; s < 4; s += 1) {
        const spoke = new THREE.Mesh(spokeGeom, darkOakMat);
        spoke.rotation.z = (s / 4) * Math.PI;
        spoke.castShadow = true;
        wheelGroup.add(spoke);
      }

      const hub = new THREE.Mesh(hubGeom, darkOakMat);
      hub.rotation.x = Math.PI * 0.5;
      wheelGroup.add(hub);

      const cap = new THREE.Mesh(hubCapGeom, brassCartMat);
      cap.position.z = wx < 0 ? -0.08 : 0.08;
      wheelGroup.add(cap);

      cartGroup.add(wheelGroup);
    }

    this.scene.add(cartGroup);
  }

  private buildPerimeterTreesAndGarlands(): void {
    const addTree = (
      x: number,
      z: number,
      scale: number,
      phase: number,
      autumnAccent = false,
    ) => {
      const { root, canopy } = this.botanicalFactory.createLayeredTree(
        scale,
        autumnAccent,
      );
      root.position.set(x, 0, z);
      this.scene.add(root);
      this.treeCanopies.push({ group: canopy, phase });
    };

    // Lush natural branching trees framing all four yard edges (including autumn maple accent like Leafy Corner!)
    addTree(-14.0, -6.2, 1.15, 0, false);
    addTree(14.2, -5.8, 1.2, 1.3, true);
    addTree(-14.8, 5.2, 1.08, 2.4, false);
    addTree(14.8, 5.4, 1.12, 3.7, false);
    addTree(-11.4, -8.2, 0.88, 4.9, false);
    addTree(11.6, -8.1, 0.92, 5.6, true);

    // Real Sculpted Botanical Houseplants (Monstera, Fern, Snake Plant, Trailing Pothos) around the patio!
    const potSpecs: [
      number,
      number,
      number,
      'monstera' | 'fern' | 'snake_plant' | 'pothos',
      'terracotta' | 'cream' | 'sage' | 'ochre' | 'charcoal',
    ][] = [
      [-11.8, -1.6, 1.42, 'monstera', 'terracotta'],
      [13.1, -4.6, 1.38, 'fern', 'sage'],
      [-12.6, 1.8, 1.38, 'snake_plant', 'cream'],
      [-12.6, 4.8, 1.32, 'pothos', 'ochre'],
      [12.6, 4.8, 1.35, 'monstera', 'terracotta'],
      [-4.8, 5.2, 1.18, 'fern', 'cream'],
      [4.8, 5.2, 1.18, 'snake_plant', 'terracotta'],
      [-10.8, 0.9, 1.22, 'pothos', 'sage'],
    ];
    for (const [px, pz, sc, species, tone] of potSpecs) {
      const plant = this.botanicalFactory.createHouseplant(species, tone, sc);
      plant.position.set(px, 0, pz);
      this.scene.add(plant);
    }

    // Festive String Lights (Garlands) from the Cart corners to the side yard trees + across the terrace
    const cartLeftCorner = new THREE.Vector3(toX(CART_BOUNDS.x), 2.95, toZ(CART_BOUNDS.y));
    const cartRightCorner = new THREE.Vector3(
      toX(CART_BOUNDS.x + CART_BOUNDS.w),
      2.95,
      toZ(CART_BOUNDS.y),
    );
    const leftTreeAnchor = new THREE.Vector3(-13.4, 3.2, -5.2);
    const rightTreeAnchor = new THREE.Vector3(13.6, 3.2, -5.0);
    const leftSouthTree = new THREE.Vector3(-14.0, 3.0, 4.2);
    const rightSouthTree = new THREE.Vector3(14.0, 3.0, 4.4);

    this.addGarlandStrand(cartLeftCorner, leftTreeAnchor, 6);
    this.addGarlandStrand(cartRightCorner, rightTreeAnchor, 6);
    this.addGarlandStrand(leftTreeAnchor, leftSouthTree, 6);
    this.addGarlandStrand(rightTreeAnchor, rightSouthTree, 6);
  }

  private addGarlandStrand(
    start: THREE.Vector3,
    end: THREE.Vector3,
    bulbCount: number,
  ): void {
    const mid = start.clone().lerp(end, 0.5);
    mid.y -= 0.72;

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const cord = new THREE.Mesh(
      this.trackGeom(new THREE.TubeGeometry(curve, 18, 0.026, 6, false)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#3B2A22', roughness: 0.9 })),
    );
    this.scene.add(cord);

    const bulbGeom = this.trackGeom(new THREE.SphereGeometry(0.125, 10, 10));
    for (let i = 1; i <= bulbCount; i += 1) {
      const pt = curve.getPoint(i / (bulbCount + 1));
      const bulbMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FFF6DE',
          emissive: '#FFBA4A',
          emissiveIntensity: 0.08,
          roughness: 0.25,
        }),
      );
      const bulb = new THREE.Mesh(bulbGeom, bulbMat);
      bulb.position.set(pt.x, pt.y - 0.11, pt.z);
      this.scene.add(bulb);
      this.garlandBulbs.push(bulbMat);
    }
  }

  private buildStations(stations: readonly StationState[]): void {
    const oakTex = this.trackTex(createWoodTexture('#CC9D6D', '#A37447', 5));
    const darkOakTex = this.trackTex(createWoodTexture('#9C6E45', '#744E2D', 4));
    const walnutTex = this.trackTex(createWoodTexture('#6B442A', '#472B18', 4));
    const flutedTex = this.trackTex(createFlutedWoodTexture());
    const flutedBumpTex = this.trackTex(createFlutedWoodBumpTexture());
    const woodBumpTex = this.trackTex(createWoodBumpTexture(5));
    const brushedMetalTex = this.trackTex(createBrushedMetalTexture('#D5DCE0'));
    const marbleTex = this.trackTex(createMarbleTexture());
    const brickOvenTex = this.trackTex(createBrickOvenTexture());
    const clayTex = this.trackTex(createTerracottaTexture());
    const umbrellaTex = this.trackTex(createAwningTexture());
    const coffeeBeansTex = this.trackTex(createCoffeeBeansTexture());
    const coffeeBeansBumpTex = this.trackTex(createCoffeeBeansBumpTexture());
    const rattanTex = this.trackTex(createWovenRattanTexture());

    this.stationSharedMats = {
      oakMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: oakTex,
          bumpMap: woodBumpTex,
          bumpScale: 0.032,
          roughness: 0.66,
        }),
      ),
      darkOakMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: darkOakTex,
          bumpMap: woodBumpTex,
          bumpScale: 0.036,
          roughness: 0.7,
        }),
      ),
      flutedOakMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: flutedTex,
          bumpMap: flutedBumpTex,
          bumpScale: 0.048,
          roughness: 0.66,
        }),
      ),
      walnutMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: walnutTex,
          bumpMap: woodBumpTex,
          bumpScale: 0.025,
          roughness: 0.44,
          metalness: 0.04,
          envMapIntensity: 0.85,
        }),
      ),
      darkRubberMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#22201F',
          roughness: 0.88,
          metalness: 0.04,
        }),
      ),
      creamMat: this.trackMat(
        new THREE.MeshStandardMaterial({ color: '#FAF3E8', roughness: 0.48 }),
      ),
      marbleMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: marbleTex,
          roughness: 0.18,
          metalness: 0.04,
          envMapIntensity: 1.08,
        }),
      ),
      terracottaMat: this.trackMat(
        new THREE.MeshStandardMaterial({ map: clayTex, roughness: 0.68 }),
      ),
      chromeMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: brushedMetalTex,
          color: '#E0E7EB',
          metalness: 0.9,
          roughness: 0.18,
          envMapIntensity: 1.45,
        }),
      ),
      mirrorChromeMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#F2F6F8',
          metalness: 0.97,
          roughness: 0.06,
          envMapIntensity: 1.75,
        }),
      ),
      brassMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#E0AE5B',
          metalness: 0.86,
          roughness: 0.22,
          envMapIntensity: 1.4,
        }),
      ),
      physicalGlassMat: this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#F2FBFC',
          transparent: true,
          opacity: 0.24,
          roughness: 0.04,
          metalness: 0.06,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          reflectivity: 0.92,
          envMapIntensity: 1.65,
          depthWrite: false,
        }),
      ),
      umbrellaMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: umbrellaTex,
          roughness: 0.84,
          side: THREE.DoubleSide,
        }),
      ),
      brickOvenMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: brickOvenTex,
          bumpMap: brickOvenTex,
          bumpScale: 0.048,
          roughness: 0.82,
        }),
      ),
      castIronMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#2B2725',
          metalness: 0.74,
          roughness: 0.4,
          envMapIntensity: 1.05,
        }),
      ),
      coffeeBeansMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: coffeeBeansTex,
          bumpMap: coffeeBeansBumpTex,
          bumpScale: 0.03,
          roughness: 0.36,
          metalness: 0.04,
        }),
      ),
      rattanMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: rattanTex,
          roughness: 0.84,
        }),
      ),
    };

    for (const station of stations) {
      this.buildSingleStation(station);
    }
  }

  private buildSingleStation(station: StationState): void {
    const {
      oakMat,
      darkOakMat,
      flutedOakMat,
      walnutMat,
      darkRubberMat,
      creamMat,
      marbleMat,
      terracottaMat,
      chromeMat,
      mirrorChromeMat,
      brassMat,
      physicalGlassMat,
      umbrellaMat,
      brickOvenMat,
      castIronMat,
      coffeeBeansMat,
      rattanMat,
    } = this.stationSharedMats;

    const progressCapable = new Set([
      'grinder',
      'espresso',
      'cold_bar',
      'dough_bench',
      'prep_board',
      'stone_oven',
      'nursery_stand',
      'sink',
    ]);

    const root = new THREE.Group();
    const sx = toX(station.x + station.w * 0.5);
    const sz = toZ(station.y + station.h * 0.5);
    const sw = toSize(station.w);
    const sd = toSize(station.h);

    const isInsideCart =
      station.kind === 'grinder' ||
      station.kind === 'espresso' ||
      station.kind === 'cold_bar' ||
      station.kind === 'dough_bench' ||
      station.kind === 'prep_board' ||
      station.kind === 'stone_oven' ||
      station.kind === 'sink' ||
      station.kind === 'compost' ||
      station.kind === 'counter' ||
      station.kind === 'display_case';

    const baseY = isInsideCart ? 0.22 : 0;
    root.position.set(sx, baseY, sz);

    const ownedGeometries: THREE.BufferGeometry[] = [];
    const ownedMaterials: THREE.Material[] = [];
    const ownedTextures: THREE.Texture[] = [];
    const ownedInstancedMeshes: THREE.InstancedMesh[] = [];
    const ownGeom = <T extends THREE.BufferGeometry>(g: T): T => {
      ownedGeometries.push(g);
      return g;
    };
    const ownMat = <T extends THREE.Material>(m: T): T => {
      ownedMaterials.push(m);
      return m;
    };
    const ownTex = <T extends THREE.Texture>(tex: T): T => {
      ownedTextures.push(tex);
      return tex;
    };

    const itemAnchor = new THREE.Group();
    itemAnchor.position.set(0, 1.15, 0);

    let displayAnchor: THREE.Group | undefined;
    let tableSpreadAnchor: THREE.Group | undefined;
    let flowersGroup: THREE.Group | undefined;
    let waterDisc: THREE.Mesh | undefined;
    let waterRipple: THREE.Mesh | undefined;
    let umbrellaGroup: THREE.Group | undefined;
    let extraBotanicalGroup: THREE.Group | undefined;
    let dogStationGroup: THREE.Group | undefined;
    let nurseryStockMeshes: THREE.Group[] | undefined;
    let nurseryRibbonMesh: THREE.Mesh | undefined;
    let nurseryMistGlow: THREE.Mesh | undefined;
    let signBoardMat: THREE.MeshStandardMaterial | undefined;
    let progressSprite: THREE.Sprite | undefined;
    let progressRing: ProgressRingTexture | undefined;
    let steamProgressSprite: THREE.Sprite | undefined;
    let steamProgressRing: ProgressRingTexture | undefined;
    let grinderBody: THREE.Group | undefined;
    let steamPitcherGroup: THREE.Group | undefined;
    let steamFoamCap: THREE.Mesh | undefined;
    let espressoStream: THREE.Mesh | undefined;
    let portafilterPivot: THREE.Group | undefined;
    let brewingCupGroup: THREE.Group | undefined;
    let brewingLiquid: THREE.Mesh | undefined;
    let ovenDoorPivot: THREE.Group | undefined;
    let ovenBakingTray: THREE.Mesh | undefined;
    let matchaWhisk: THREE.Group | undefined;
    let prepKnife: THREE.Group | undefined;

    const addCabinet = (h = 1.0, topMat: THREE.Material = marbleMat) => {
      // Recessed dark walnut toe-kick plinth
      const toeKick = new THREE.Mesh(
        ownGeom(new THREE.BoxGeometry(sw * 0.9, 0.1, sd * 0.84)),
        walnutMat,
      );
      toeKick.position.y = 0.05;
      toeKick.receiveShadow = true;
      root.add(toeKick);

      // Boutique vertical fluted-oak cabinet body
      const bodyH = Math.max(0.2, h - 0.1);
      const body = new THREE.Mesh(
        ownGeom(new RoundedBoxGeometry(sw * 0.96, bodyH, sd * 0.92, 2, 0.018)),
        flutedOakMat,
      );
      body.position.y = 0.1 + bodyH * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      root.add(body);

      // Beveled honed Carrara marble / butcher-block countertop overhang!
      const top = new THREE.Mesh(
        ownGeom(new RoundedBoxGeometry(sw + 0.06, 0.11, sd + 0.06, 3, 0.025)),
        topMat,
      );
      top.position.y = h + 0.045;
      top.castShadow = true;
      top.receiveShadow = true;
      root.add(top);
    };

      switch (station.kind) {
        case 'grinder': {
          // Mazzer-style Commercial Burr Grinder: sculpted LatheGeometry body with cooling fins, stepped brass collar, clear glass bean hopper, stainless chute + tamping mat, calibrated tamper & knock-box!
          addCabinet(0.95);
          grinderBody = new THREE.Group();
          grinderBody.position.set(-0.18, 1.05, -0.06);

          // Sculpted LatheGeometry commercial motor body with subtle cooling ribs
          const grinderProfile = [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.36, 0.0),
            new THREE.Vector2(0.35, 0.06),
            new THREE.Vector2(0.3, 0.14),
            new THREE.Vector2(0.31, 0.24),
            new THREE.Vector2(0.29, 0.26),
            new THREE.Vector2(0.31, 0.34),
            new THREE.Vector2(0.29, 0.36),
            new THREE.Vector2(0.3, 0.46),
            new THREE.Vector2(0.26, 0.56),
            new THREE.Vector2(0.22, 0.6),
          ];
          const motorBase = new THREE.Mesh(
            ownGeom(new THREE.LatheGeometry(grinderProfile, 20)),
            chromeMat,
          );
          motorBase.castShadow = true;
          motorBase.receiveShadow = true;
          grinderBody.add(motorBase);

          // Stepped brass micrometric grind-setting collar
          const collar = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.25, 0.27, 0.09, 18)),
            brassMat,
          );
          collar.position.y = 0.63;
          collar.castShadow = true;
          grinderBody.add(collar);

          // Precision front grind-timer dial
          const dial = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 14)),
            brassMat,
          );
          dial.rotation.x = Math.PI * 0.5;
          dial.position.set(0, 0.36, 0.31);
          grinderBody.add(dial);

          // Machined stainless dosing chute & twin portafilter forks
          const chute = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(0.14, 0.28, 0.16, 2, 0.02)),
            mirrorChromeMat,
          );
          chute.rotation.x = 0.45;
          chute.position.set(0, 0.36, 0.36);
          chute.castShadow = true;
          grinderBody.add(chute);

          for (const fx of [-0.075, 0.075]) {
            const fork = new THREE.Mesh(
              ownGeom(new THREE.BoxGeometry(0.022, 0.022, 0.22)),
              mirrorChromeMat,
            );
            fork.position.set(fx, 0.18, 0.38);
            grinderBody.add(fork);
          }

          // True-scale dark-roasted Arabica coffee beans inside the clear glass hopper!
          // Conical textured bean bed fills lower hopper, topped with 96 true-scale InstancedMesh espresso beans (~1.6cm each — zero peach-sized balls!)
          const beanBedPts = [
            new THREE.Vector2(0.0, 0.68),
            new THREE.Vector2(0.165, 0.68),
            new THREE.Vector2(0.21, 0.8),
            new THREE.Vector2(0.285, 0.99),
            new THREE.Vector2(0.16, 1.035),
            new THREE.Vector2(0.0, 1.05),
          ];
          const beanBed = new THREE.Mesh(
            ownGeom(new THREE.LatheGeometry(beanBedPts, 20)),
            coffeeBeansMat,
          );
          grinderBody.add(beanBed);

          const singleBeanGeom = ownGeom(new THREE.SphereGeometry(0.016, 7, 6));
          const singleBeanMat = ownMat(
            new THREE.MeshPhysicalMaterial({
              color: '#FFFFFF',
              roughness: 0.26,
              clearcoat: 0.42,
            }),
          );
          const beanCount = 96;
          const beanInstances = new THREE.InstancedMesh(
            singleBeanGeom,
            singleBeanMat,
            beanCount,
          );
          const beanDummy = new THREE.Object3D();
          const beanColor = new THREE.Color();
          const beanShades = ['#3B1E10', '#4A2816', '#2E160B', '#522E1A'];
          for (let bi = 0; bi < beanCount; bi += 1) {
            // Golden-angle spiral packed cleanly across the conical bean bed surface
            const frac = (bi + 0.5) / beanCount;
            const r = Math.sqrt(frac) * 0.265;
            const theta = bi * 2.399963;
            const domeY = 1.045 - frac * 0.068 + ((bi % 3) - 1) * 0.008;
            beanDummy.position.set(Math.cos(theta) * r, domeY, Math.sin(theta) * r);
            beanDummy.rotation.set(
              (bi * 1.13) % Math.PI,
              (bi * 2.41) % (Math.PI * 2),
              (bi * 0.77) % Math.PI,
            );
            beanDummy.scale.set(1.25, 0.68, 0.86);
            beanDummy.updateMatrix();
            beanInstances.setMatrixAt(bi, beanDummy.matrix);
            beanColor.set(beanShades[bi % beanShades.length]);
            beanInstances.setColorAt(bi, beanColor);
          }
          beanInstances.instanceMatrix.needsUpdate = true;
          if (beanInstances.instanceColor) beanInstances.instanceColor.needsUpdate = true;
          beanInstances.userData.skipGtao = true;
          ownedInstancedMeshes.push(beanInstances);
          grinderBody.add(beanInstances);

          // Crystal-clear flared LatheGeometry bean hopper
          const hopperPts = [
            new THREE.Vector2(0.18, 0.67),
            new THREE.Vector2(0.22, 0.78),
            new THREE.Vector2(0.38, 1.18),
            new THREE.Vector2(0.4, 1.24),
          ];
          const glassHopper = new THREE.Mesh(
            ownGeom(new THREE.LatheGeometry(hopperPts, 20)),
            physicalGlassMat,
          );
          glassHopper.userData.skipGtao = true;
          grinderBody.add(glassHopper);

          // Oiled walnut hopper lid with brass knob
          const lid = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.41, 0.41, 0.045, 20)),
            walnutMat,
          );
          lid.position.y = 1.26;
          lid.castShadow = true;
          grinderBody.add(lid);

          const lidKnob = new THREE.Mesh(
            ownGeom(new THREE.SphereGeometry(0.048, 10, 8)),
            brassMat,
          );
          lidKnob.position.y = 1.31;
          grinderBody.add(lidKnob);

          root.add(grinderBody);

          // Barista Rubber Tamping Mat + Calibrated Walnut/Steel Tamper + Recessed Knock-Box flush on y = 1.05 marble top!
          const tampMat = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(0.46, 0.024, 0.38, 2, 0.008)),
            darkRubberMat,
          );
          tampMat.position.set(0.42, 1.062, 0.18);
          tampMat.receiveShadow = true;
          root.add(tampMat);

          const tamperBase = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.085, 0.088, 0.04, 16)),
            mirrorChromeMat,
          );
          tamperBase.position.set(0.42, 1.092, 0.18);
          tamperBase.castShadow = true;
          root.add(tamperBase);

          const tamperHandlePts = [
            new THREE.Vector2(0.03, 0.0),
            new THREE.Vector2(0.025, 0.05),
            new THREE.Vector2(0.048, 0.12),
            new THREE.Vector2(0.052, 0.16),
            new THREE.Vector2(0.0, 0.18),
          ];
          const tamperHandle = new THREE.Mesh(
            ownGeom(new THREE.LatheGeometry(tamperHandlePts, 14)),
            walnutMat,
          );
          tamperHandle.position.set(0.42, 1.112, 0.18);
          tamperHandle.castShadow = true;
          root.add(tamperHandle);

          // Stainless Knock-Box with black rubber knock bar behind tamping mat
          const knockBox = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(0.32, 0.18, 0.28, 2, 0.02)),
            chromeMat,
          );
          knockBox.position.set(0.44, 1.14, -0.24);
          knockBox.castShadow = true;
          root.add(knockBox);

          const knockBar = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.024, 0.024, 0.3, 10)),
            darkRubberMat,
          );
          knockBar.rotation.z = Math.PI * 0.5;
          knockBar.position.set(0.44, 1.21, -0.24);
          root.add(knockBar);

          itemAnchor.position.set(0, 1.05, 0.56);
          break;
        }

        case 'espresso': {
          // HERO La Marzocco-Style Italian Dual-Group Espresso Machine & Steam Bar:
          // RoundedBoxGeometry brushed steel + terracotta + oiled walnut side cheeks, mirror-chrome backsplash,
          // recessed brass gauges with glass lenses, E61 groupheads with turned-walnut portafilters,
          // curved S-bend TubeGeometry steam wand + sculpted LatheGeometry stainless milk pitcher!
          addCabinet(0.95);

          const bodyLeft = -0.35;
          const boiler = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(2.34, 0.94, 0.92, 3, 0.045)),
            terracottaMat,
          );
          boiler.position.set(bodyLeft, 1.54, -0.14);
          boiler.castShadow = true;
          boiler.receiveShadow = true;
          root.add(boiler);

          // Oiled walnut artisan side cheeks framing the espresso machine
          const cheekGeom = ownGeom(new RoundedBoxGeometry(0.075, 0.84, 0.88, 2, 0.02));
          for (const side of [-1, 1]) {
            const cheek = new THREE.Mesh(cheekGeom, walnutMat);
            cheek.position.set(bodyLeft + side * 1.19, 1.53, -0.14);
            cheek.castShadow = true;
            root.add(cheek);
          }

          // Mirror-chrome extraction bay backsplash (reflects warm lights & porcelain cups!)
          const backsplash = new THREE.Mesh(
            ownGeom(new THREE.PlaneGeometry(2.12, 0.56)),
            mirrorChromeMat,
          );
          backsplash.position.set(bodyLeft, 1.4, 0.328);
          root.add(backsplash);

          // Brushed chrome upper crown & cup warmer bezel
          const crown = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(2.44, 0.14, 0.98, 3, 0.03)),
            chromeMat,
          );
          crown.position.set(bodyLeft, 2.02, -0.12);
          crown.castShadow = true;
          root.add(crown);

          // Brass cup warmer gallery rail + corner stanchions + 4 sculpted handled porcelain mugs!
          const rail = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.02, 0.02, 2.26, 8)),
            brassMat,
          );
          rail.rotation.z = Math.PI * 0.5;
          rail.position.set(bodyLeft, 2.24, 0.28);
          root.add(rail);

          const postGeom = ownGeom(new THREE.CylinderGeometry(0.018, 0.022, 0.18, 8));
          for (const px of [bodyLeft - 1.1, bodyLeft, bodyLeft + 1.1]) {
            const st = new THREE.Mesh(postGeom, brassMat);
            st.position.set(px, 2.16, 0.28);
            root.add(st);
          }

          const miniMugGeom = ownGeom(new THREE.CylinderGeometry(0.105, 0.085, 0.16, 14));
          const miniHandleGeom = ownGeom(new THREE.TorusGeometry(0.048, 0.013, 8, 12, Math.PI));
          const porcelainWarmMat = ownMat(
            new THREE.MeshPhysicalMaterial({
              color: '#FFFDF8',
              roughness: 0.14,
              clearcoat: 0.92,
              clearcoatRoughness: 0.08,
            }),
          );
          for (let i = 0; i < 4; i += 1) {
            const mx = bodyLeft - 0.78 + i * 0.52;
            const mug = new THREE.Mesh(miniMugGeom, porcelainWarmMat);
            mug.position.set(mx, 2.17, -0.05);
            mug.castShadow = true;
            root.add(mug);

            const mHandle = new THREE.Mesh(miniHandleGeom, porcelainWarmMat);
            mHandle.rotation.z = -Math.PI * 0.5;
            mHandle.position.set(mx + 0.095, 2.17, -0.05);
            root.add(mHandle);
          }

          // 2 Vintage Brass Pressure Gauges with curved clear glass lenses!
          const gaugeMat = ownMat(
            new THREE.MeshStandardMaterial({ map: this.gaugeDialTex, roughness: 0.35 }),
          );
          const gaugeGeom = ownGeom(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 18));
          const gaugeLensGeom = ownGeom(
            new THREE.SphereGeometry(0.145, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.36),
          );
          for (const gx of [bodyLeft - 0.52, bodyLeft + 0.52]) {
            const gauge = new THREE.Mesh(gaugeGeom, [brassMat, gaugeMat, brassMat]);
            gauge.rotation.x = Math.PI * 0.5;
            gauge.position.set(gx, 1.82, 0.34);
            root.add(gauge);

            const lens = new THREE.Mesh(gaugeLensGeom, physicalGlassMat);
            lens.rotation.x = Math.PI * 0.5;
            lens.position.set(gx, 1.82, 0.335);
            root.add(lens);
          }

          // Beveled stainless extraction drip tray + slotted cast-iron grate bars
          const dripTray = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(2.28, 0.12, 0.52, 2, 0.02)),
            chromeMat,
          );
          dripTray.position.set(bodyLeft, 1.13, 0.42);
          dripTray.receiveShadow = true;
          root.add(dripTray);

          for (let slot = -4; slot <= 4; slot += 1) {
            const grateBar = new THREE.Mesh(
              ownGeom(new THREE.BoxGeometry(0.13, 0.015, 0.36)),
              castIronMat,
            );
            grateBar.position.set(bodyLeft + slot * 0.22, 1.195, 0.42);
            root.add(grateBar);
          }

          // Glowing amber ready LED + brass power toggle on machine fascia
          const powerLed = new THREE.Mesh(
            ownGeom(new THREE.SphereGeometry(0.032, 10, 10)),
            ownMat(
              new THREE.MeshStandardMaterial({
                color: '#FFCE6B',
                emissive: '#FF9E2C',
                emissiveIntensity: 1.9,
              }),
            ),
          );
          powerLed.position.set(bodyLeft, 1.82, 0.34);
          root.add(powerLed);

          // Dual bolted chrome E61 groupheads with twin spouts & turned-walnut LatheGeometry portafilters!
          const pfHandlePts = [
            new THREE.Vector2(0.022, 0.0),
            new THREE.Vector2(0.028, 0.06),
            new THREE.Vector2(0.044, 0.18),
            new THREE.Vector2(0.052, 0.32),
            new THREE.Vector2(0.042, 0.37),
            new THREE.Vector2(0.0, 0.385),
          ];
          const pfHandleGeom = ownGeom(new THREE.LatheGeometry(pfHandlePts, 14));
          const groupPositions = [bodyLeft - 0.58, bodyLeft + 0.58];
          for (let gi = 0; gi < groupPositions.length; gi += 1) {
            const gx = groupPositions[gi];
            const groupHead = new THREE.Mesh(
              ownGeom(new THREE.CylinderGeometry(0.175, 0.155, 0.24, 18)),
              mirrorChromeMat,
            );
            groupHead.position.set(gx, 1.56, 0.4);
            root.add(groupHead);

            // Brass brew paddle lever above each E61 grouphead
            const paddle = new THREE.Mesh(
              ownGeom(new RoundedBoxGeometry(0.14, 0.035, 0.07, 2, 0.01)),
              brassMat,
            );
            paddle.position.set(gx, 1.71, 0.42);
            root.add(paddle);

            // Chrome twin extraction spouts under basket
            for (const spx of [-0.045, 0.045]) {
              const spout = new THREE.Mesh(
                ownGeom(new THREE.CylinderGeometry(0.018, 0.013, 0.08, 8)),
                mirrorChromeMat,
              );
              spout.position.set(gx + spx, 1.42, 0.4);
              root.add(spout);
            }

            const pfPivot = new THREE.Group();
            pfPivot.position.set(gx, 1.47, 0.4);
            const handle = new THREE.Mesh(pfHandleGeom, walnutMat);
            handle.rotation.x = Math.PI * 0.46;
            handle.position.set(0, 0, 0.06);
            pfPivot.add(handle);
            root.add(pfPivot);
            if (gi === 0) {
              portafilterPivot = pfPivot;
            }
          }

          // Animated golden-crema espresso extraction stream + live filling clearcoat porcelain cup!
          espressoStream = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.022, 0.016, 0.26, 8)),
            ownMat(
              new THREE.MeshStandardMaterial({
                color: '#7A4322',
                emissive: '#4D250E',
                emissiveIntensity: 0.35,
                roughness: 0.16,
              }),
            ),
          );
          espressoStream.position.set(bodyLeft - 0.58, 1.3, 0.4);
          espressoStream.visible = false;
          root.add(espressoStream);

          brewingCupGroup = new THREE.Group();
          brewingCupGroup.position.set(bodyLeft - 0.58, 1.195, 0.4);
          const brewCupBody = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.12, 0.092, 0.17, 16)),
            porcelainWarmMat,
          );
          brewCupBody.position.y = 0.085;
          brewingCupGroup.add(brewCupBody);
          const brewCupHandle = new THREE.Mesh(miniHandleGeom, porcelainWarmMat);
          brewCupHandle.rotation.z = -Math.PI * 0.5;
          brewCupHandle.position.set(0.115, 0.09, 0);
          brewingCupGroup.add(brewCupHandle);
          brewingLiquid = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.105, 0.095, 0.03, 14)),
            this.itemMaterials.espresso,
          );
          brewingLiquid.position.y = 0.04;
          brewingCupGroup.add(brewingLiquid);
          brewingCupGroup.visible = false;
          root.add(brewingCupGroup);

          // INTEGRATED CURVED S-BEND MIRROR-CHROME STEAM WAND + RUBBER GRIP + LATHE STAINLESS PITCHER!
          const wandCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0.86, 1.78, 0.12),
            new THREE.Vector3(1.06, 1.74, 0.18),
            new THREE.Vector3(1.16, 1.56, 0.24),
            new THREE.Vector3(1.24, 1.34, 0.24),
          ]);
          const wandPipe = new THREE.Mesh(
            ownGeom(new THREE.TubeGeometry(wandCurve, 18, 0.022, 10, false)),
            mirrorChromeMat,
          );
          wandPipe.castShadow = true;
          root.add(wandPipe);

          // Anti-burn vulcanized rubber grip sleeve on steam wand
          const wandGrip = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.034, 0.034, 0.11, 10)),
            darkRubberMat,
          );
          wandGrip.position.set(1.13, 1.62, 0.22);
          wandGrip.rotation.z = 0.42;
          root.add(wandGrip);

          // Machined brass steam nozzle tip
          const wandTip = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.024, 0.03, 0.055, 10)),
            brassMat,
          );
          wandTip.position.set(1.245, 1.32, 0.24);
          root.add(wandTip);

          // Walnut-accented brass steam valve knob on right side of boiler
          const steamKnob = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.105, 0.105, 0.1, 14)),
            brassMat,
          );
          steamKnob.rotation.z = Math.PI * 0.5;
          steamKnob.position.set(0.92, 1.82, 0.14);
          root.add(steamKnob);

          const steamCap = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 12)),
            walnutMat,
          );
          steamCap.rotation.z = Math.PI * 0.5;
          steamCap.position.set(0.98, 1.82, 0.14);
          root.add(steamCap);

          // Sculpted LatheGeometry Stainless Frothing Pitcher with curved handle (seated flush on y = 1.05 marble!)
          steamPitcherGroup = new THREE.Group();
          steamPitcherGroup.position.set(1.26, 1.05, 0.24);
          const pitcherPts = [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.21, 0.0),
            new THREE.Vector2(0.24, 0.06),
            new THREE.Vector2(0.22, 0.28),
            new THREE.Vector2(0.19, 0.42),
            new THREE.Vector2(0.21, 0.45),
            new THREE.Vector2(0.18, 0.45),
            new THREE.Vector2(0.175, 0.36),
          ];
          const pitcher = new THREE.Mesh(
            ownGeom(new THREE.LatheGeometry(pitcherPts, 18)),
            mirrorChromeMat,
          );
          pitcher.castShadow = true;
          steamPitcherGroup.add(pitcher);

          const pHandle = new THREE.Mesh(
            ownGeom(new THREE.TorusGeometry(0.13, 0.02, 8, 14, Math.PI * 1.05)),
            mirrorChromeMat,
          );
          pHandle.rotation.z = -Math.PI * 0.5;
          pHandle.position.set(0.21, 0.24, 0);
          steamPitcherGroup.add(pHandle);

          steamFoamCap = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.185, 0.185, 0.055, 16)),
            this.itemMaterials.foam,
          );
          steamFoamCap.position.y = 0.43;
          steamFoamCap.visible = false;
          steamPitcherGroup.add(steamFoamCap);
          root.add(steamPitcherGroup);

          // Separate right-side progress ring for the built-in Steam Wand
          steamProgressRing = createProgressRingTexture();
          ownTex(steamProgressRing.texture);
          const steamSpriteMat = ownMat(
            new THREE.SpriteMaterial({
              map: steamProgressRing.texture,
              transparent: true,
              depthTest: false,
            }),
          );
          steamProgressSprite = new THREE.Sprite(steamSpriteMat);
          steamProgressSprite.position.set(1.26, 2.46, 0.32);
          steamProgressSprite.scale.set(1.05, 1.05, 1);
          steamProgressSprite.visible = false;
          root.add(steamProgressSprite);

          itemAnchor.position.set(bodyLeft, 1.22, 0.44);
          break;
        }

        case 'dough_bench': {
          // Artisan Bakery Bench:
          // Left = Pastry Zone (cool marble slab + laminated dough + turned 2-handle wooden rolling pin + butter + bench scraper + croissants)
          // Right = Sourdough Zone (ribbed rattan banneton with proofed boule + stoneware flour crock + wooden scoop)!
          addCabinet(0.95, oakMat);

          // Left cool marble pastry slab
          const pastrySlab = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(1.28, 0.045, 0.96, 2, 0.012)),
            marbleMat,
          );
          pastrySlab.position.set(-0.74, 1.07, 0.02);
          pastrySlab.receiveShadow = true;
          root.add(pastrySlab);

          const sheetMat = ownMat(
            new THREE.MeshStandardMaterial({ color: '#F3DBA0', roughness: 0.76 }),
          );
          const butterMat = ownMat(
            new THREE.MeshStandardMaterial({ color: '#F5C953', roughness: 0.46 }),
          );
          const pastrySheet = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(0.96, 0.024, 0.68, 2, 0.008)),
            sheetMat,
          );
          pastrySheet.position.set(-0.74, 1.1, 0.02);
          root.add(pastrySheet);

          const butter = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(0.26, 0.11, 0.18, 2, 0.014)),
            butterMat,
          );
          butter.position.set(-1.08, 1.15, -0.24);
          butter.castShadow = true;
          root.add(butter);

          // Turned 2-handle French rolling pin (LatheGeometry!)
          const rollerPts = [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.026, 0.01),
            new THREE.Vector2(0.028, 0.14),
            new THREE.Vector2(0.068, 0.17),
            new THREE.Vector2(0.072, 0.56),
            new THREE.Vector2(0.068, 0.58),
            new THREE.Vector2(0.028, 0.61),
            new THREE.Vector2(0.026, 0.74),
            new THREE.Vector2(0.0, 0.75),
          ];
          const roller = new THREE.Mesh(
            ownGeom(new THREE.LatheGeometry(rollerPts, 14)),
            walnutMat,
          );
          roller.rotation.z = Math.PI * 0.5;
          roller.position.set(-0.36, 1.16, 0.24);
          roller.castShadow = true;
          root.add(roller);

          // Stainless steel baker's bench scraper beside pastry sheet
          const scraperBlade = new THREE.Mesh(
            ownGeom(new THREE.BoxGeometry(0.22, 0.012, 0.14)),
            chromeMat,
          );
          scraperBlade.position.set(-0.26, 1.1, -0.26);
          scraperBlade.rotation.y = 0.28;
          root.add(scraperBlade);
          const scraperGrip = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.024, 0.024, 0.23, 10)),
            walnutMat,
          );
          scraperGrip.rotation.z = Math.PI * 0.5;
          scraperGrip.rotation.y = 0.28;
          scraperGrip.position.set(-0.24, 1.115, -0.32);
          root.add(scraperGrip);

          // Sculpted baked croissant reference on the pastry slab
          const refCroissant = this.itemFactory.create('croissant', false, false);
          refCroissant.scale.setScalar(0.75);
          refCroissant.position.set(-0.56, 1.1, -0.16);
          root.add(refCroissant);

          // Right Zone (Sourdough bread side): woven spiral rattan banneton basket + proofed sourdough + stoneware flour crock!
          const bannetonPts = [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.28, 0.0),
            new THREE.Vector2(0.35, 0.08),
            new THREE.Vector2(0.39, 0.2),
            new THREE.Vector2(0.4, 0.23),
            new THREE.Vector2(0.36, 0.23),
            new THREE.Vector2(0.32, 0.07),
          ];
          const basket = new THREE.Mesh(
            ownGeom(new THREE.LatheGeometry(bannetonPts, 20)),
            rattanMat,
          );
          basket.scale.set(1.08, 1.0, 0.92);
          basket.position.set(0.76, 1.05, -0.02);
          basket.castShadow = true;
          root.add(basket);

          // Proofed artisan sourdough preview inside the rattan banneton (warm wheat dough, not a stark white ball!)
          const proofedDough = this.itemFactory.create('sourdough_loaf', false, false);
          proofedDough.scale.setScalar(0.95);
          proofedDough.position.set(0.76, 1.09, -0.02);
          root.add(proofedDough);

          // Stoneware flour crock + wooden flour scoop
          const crock = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.16, 0.145, 0.28, 16)),
            creamMat,
          );
          crock.position.set(1.22, 1.19, -0.26);
          crock.castShadow = true;
          root.add(crock);

          const flourTop = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 14)),
            this.itemMaterials.flour,
          );
          flourTop.position.set(1.22, 1.32, -0.26);
          root.add(flourTop);

          itemAnchor.position.set(0, 1.11, 0.14);
          break;
        }

        case 'compost': {
          // Boutique Slatted Cedar & Dark-Iron Botanical Compost Caddy with Beveled Sage Lid & Brass Handle!
          const bin = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(sw * 0.88, 0.86, sd * 0.84, 2, 0.024)),
            flutedOakMat,
          );
          bin.position.y = 0.46;
          bin.castShadow = true;
          bin.receiveShadow = true;
          root.add(bin);

          // Dark-iron corner band & base trim
          const baseBand = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(sw * 0.92, 0.08, sd * 0.88, 2, 0.015)),
            castIronMat,
          );
          baseBand.position.y = 0.04;
          root.add(baseBand);

          const lidMat = ownMat(
            new THREE.MeshStandardMaterial({ color: '#4B745F', roughness: 0.62 }),
          );
          const lid = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(sw * 0.96, 0.12, sd * 0.92, 2, 0.028)),
            lidMat,
          );
          lid.position.y = 0.93;
          lid.castShadow = true;
          root.add(lid);

          // Curved brass arch lid handle
          const handle = new THREE.Mesh(
            ownGeom(new THREE.TorusGeometry(0.13, 0.02, 8, 14, Math.PI)),
            brassMat,
          );
          handle.position.set(0, 0.99, 0);
          root.add(handle);
          break;
        }

        case 'stone_oven': {
          // Real Artisan Wood-Fired Terracotta Brick Bakery Oven:
          // Beveled marble hearth plinth, brick masonry dome, 9 individual 3D keystone arch bricks (voussoirs),
          // cast-iron mouth, recessed firebox with crossed burning oak logs & embers, physicalGlassMat hinged door,
          // brass thermometer with glass lens, cast-iron chimney flue & wooden baker's peel!
          addCabinet(0.88, darkOakMat);

          // Beveled honed marble stone hearth plinth
          const plinth = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(sw * 0.94, 0.12, sd * 0.94, 2, 0.025)),
            marbleMat,
          );
          plinth.position.set(0, 0.99, 0);
          plinth.receiveShadow = true;
          root.add(plinth);

          // Curved artisan brick masonry dome
          const dome = new THREE.Mesh(
            ownGeom(
              new THREE.SphereGeometry(1.06, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58),
            ),
            brickOvenMat,
          );
          dome.scale.set(1.08, 0.92, 0.86);
          dome.position.set(0, 1.01, -0.08);
          dome.castShadow = true;
          dome.receiveShadow = true;
          root.add(dome);

          // Solid brick vestibule tunnel seamlessly bridging the dome to the front cast-iron arch & voussoirs (zero floating gap!)
          const vestibuleArch = new THREE.Mesh(
            ownGeom(
              new THREE.CylinderGeometry(
                0.6,
                0.6,
                0.44,
                18,
                1,
                false,
                -Math.PI * 0.5,
                Math.PI,
              ),
            ),
            brickOvenMat,
          );
          vestibuleArch.rotation.x = -Math.PI * 0.5;
          vestibuleArch.position.set(0, 1.14, 0.6);
          vestibuleArch.castShadow = true;
          root.add(vestibuleArch);

          const vestibuleBase = new THREE.Mesh(
            ownGeom(new THREE.BoxGeometry(1.16, 0.22, 0.44)),
            brickOvenMat,
          );
          vestibuleBase.position.set(0, 1.07, 0.6);
          root.add(vestibuleBase);

          // Cast-iron arched oven fascia frame (sits cleanly in front of brick vestibule at z = 0.83)
          const archFrame = new THREE.Mesh(
            ownGeom(new THREE.TorusGeometry(0.46, 0.072, 10, 20, Math.PI)),
            castIronMat,
          );
          archFrame.position.set(0, 1.14, 0.83);
          root.add(archFrame);

          // 9 Individual 3D Beveled Keystone Arch Bricks (Voussoirs) framing the oven mouth!
          const voussoirGeom = ownGeom(new RoundedBoxGeometry(0.14, 0.19, 0.13, 2, 0.018));
          const brickAccentMat = ownMat(
            new THREE.MeshStandardMaterial({
              color: '#B45D3D',
              roughness: 0.84,
            }),
          );
          for (let v = 0; v < 9; v += 1) {
            const angle = (v / 8) * Math.PI;
            const radius = 0.56;
            const brick = new THREE.Mesh(
              voussoirGeom,
              v % 2 === 0 ? terracottaMat : brickAccentMat,
            );
            brick.position.set(
              Math.cos(angle) * radius,
              1.14 + Math.sin(angle) * radius,
              0.815,
            );
            brick.rotation.z = angle - Math.PI * 0.5;
            brick.castShadow = true;
            root.add(brick);
          }

          for (const px of [-0.46, 0.46]) {
            const pillar = new THREE.Mesh(
              ownGeom(new THREE.BoxGeometry(0.14, 0.36, 0.16)),
              castIronMat,
            );
            pillar.position.set(px, 1.18, 0.82);
            root.add(pillar);
          }

          // Recessed dark firebox mouth + glowing embers + crossed burning oak firewood logs!
          const firebox = new THREE.Mesh(
            ownGeom(new THREE.CircleGeometry(0.43, 18, 0, Math.PI)),
            ownMat(
              new THREE.MeshStandardMaterial({
                color: '#1A0B06',
                emissive: '#6E2408',
                emissiveIntensity: 0.78,
                roughness: 0.92,
              }),
            ),
          );
          firebox.position.set(0, 1.14, 0.845);
          root.add(firebox);

          const fireboxLower = new THREE.Mesh(
            ownGeom(new THREE.PlaneGeometry(0.86, 0.14)),
            ownMat(
              new THREE.MeshStandardMaterial({
                color: '#1A0B06',
                emissive: '#8A300C',
                emissiveIntensity: 0.88,
                roughness: 0.92,
              }),
            ),
          );
          fireboxLower.position.set(0, 1.08, 0.848);
          root.add(fireboxLower);

          const emberMat = ownMat(
            new THREE.MeshStandardMaterial({
              color: '#FF9A3C',
              emissive: '#FF5E14',
              emissiveIntensity: 2.7,
              roughness: 0.38,
            }),
          );
          for (const [ex, ez, er] of [
            [-0.2, 0.86, 0.085],
            [0, 0.865, 0.105],
            [0.2, 0.86, 0.08],
          ]) {
            const ember = new THREE.Mesh(ownGeom(new THREE.DodecahedronGeometry(er, 0)), emberMat);
            ember.scale.set(1.2, 0.5, 0.55);
            ember.position.set(ex, 1.08, ez);
            root.add(ember);
          }

          // Crossed charred oak firewood logs nestled in the hearth embers
          const charredLogMat = ownMat(
            new THREE.MeshStandardMaterial({
              color: '#342218',
              emissive: '#6B2208',
              emissiveIntensity: 0.45,
              roughness: 0.94,
            }),
          );
          const logGeom = ownGeom(new THREE.CylinderGeometry(0.042, 0.048, 0.44, 8));
          const logA = new THREE.Mesh(logGeom, charredLogMat);
          logA.position.set(-0.04, 1.11, 0.862);
          logA.rotation.z = Math.PI * 0.44;
          root.add(logA);
          const logB = new THREE.Mesh(logGeom, charredLogMat);
          logB.position.set(0.05, 1.12, 0.866);
          logB.rotation.z = -Math.PI * 0.42;
          root.add(logB);

          // Warm golden baking tray visible inside the hearth while pastries bake (recessed cleanly behind closed glass door at z = 0.90!)
          ovenBakingTray = new THREE.Mesh(
            ownGeom(new THREE.BoxGeometry(0.56, 0.05, 0.08)),
            this.itemMaterials.croissant,
          );
          ovenBakingTray.position.set(0, 1.18, 0.835);
          ovenBakingTray.visible = false;
          root.add(ovenBakingTray);

          // Hinged crystal-clear glass & cast-iron oven door (swings open when baked pastries are ready!)
          ovenDoorPivot = new THREE.Group();
          ovenDoorPivot.position.set(-0.44, 1.26, 0.9);
          const doorGlass = new THREE.Mesh(
            ownGeom(new THREE.BoxGeometry(0.84, 0.44, 0.03)),
            physicalGlassMat,
          );
          doorGlass.userData.skipGtao = true;
          doorGlass.position.set(0.42, 0, 0);
          ovenDoorPivot.add(doorGlass);

          const doorTopRail = new THREE.Mesh(
            ownGeom(new THREE.BoxGeometry(0.88, 0.05, 0.05)),
            castIronMat,
          );
          doorTopRail.position.set(0.42, 0.22, 0);
          ovenDoorPivot.add(doorTopRail);

          const doorBottomRail = new THREE.Mesh(
            ownGeom(new THREE.BoxGeometry(0.88, 0.05, 0.05)),
            castIronMat,
          );
          doorBottomRail.position.set(0.42, -0.22, 0);
          ovenDoorPivot.add(doorBottomRail);

          const doorHandle = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.024, 0.024, 0.24, 10)),
            brassMat,
          );
          doorHandle.position.set(0.76, 0, 0.06);
          ovenDoorPivot.add(doorHandle);
          root.add(ovenDoorPivot);

          // Brushed brass oven temperature gauge mounted flush on the front top keystone brick face!
          const tempGauge = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 16)),
            [
              brassMat,
              ownMat(new THREE.MeshStandardMaterial({ map: this.gaugeDialTex, roughness: 0.35 })),
              brassMat,
            ],
          );
          tempGauge.rotation.x = Math.PI * 0.5;
          tempGauge.position.set(0, 1.72, 0.9);
          root.add(tempGauge);

          // Cast-iron chimney flue + brass damper collar
          const chimney = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.15, 0.19, 0.9, 16)),
            castIronMat,
          );
          chimney.position.set(0, 2.12, -0.22);
          chimney.castShadow = true;
          root.add(chimney);

          const flueCollar = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.21, 0.22, 0.08, 16)),
            brassMat,
          );
          flueCollar.position.set(0, 1.82, -0.22);
          root.add(flueCollar);

          // Wooden baker's peel resting neatly beside the oven
          const peelHandle = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.025, 0.025, 0.92, 10)),
            oakMat,
          );
          peelHandle.position.set(1.06, 1.4, 0.18);
          peelHandle.rotation.z = 0.12;
          root.add(peelHandle);
          const peelPaddle = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(0.32, 0.032, 0.36, 2, 0.01)),
            oakMat,
          );
          peelPaddle.position.set(1.0, 1.06, 0.2);
          peelPaddle.rotation.z = 0.12;
          root.add(peelPaddle);

          const ovenLight = new THREE.PointLight('#FF9838', 2.4, 6.2, 1.6);
          ovenLight.position.set(0, 1.38, 1.05);
          root.add(ovenLight);
          this.ovenLight = ovenLight;

          itemAnchor.position.set(0, 1.1, 0.88);
          break;
        }

        case 'sink': {
          // Boutique Barista Wash Sink: beveled marble surround, stainless-steel undermount rim & dark basin, shimmering water, curved gooseneck brass faucet, twin taps, soap pump & dish towel!
          addCabinet(0.92, marbleMat);

          // Brushed stainless-steel sink rim
          const sinkRim = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(sw * 0.78, 0.04, sd * 0.64, 2, 0.012)),
            chromeMat,
          );
          sinkRim.position.set(0, 1.025, 0.06);
          root.add(sinkRim);

          // Shimmering recessed water surface inside stainless basin
          const basinWater = new THREE.Mesh(
            ownGeom(new THREE.BoxGeometry(sw * 0.7, 0.025, sd * 0.56)),
            ownMat(
              new THREE.MeshPhysicalMaterial({
                color: '#76B9CC',
                roughness: 0.08,
                metalness: 0.08,
                clearcoat: 1.0,
              }),
            ),
          );
          basinWater.position.set(0, 1.035, 0.06);
          root.add(basinWater);

          // Stainless drain strainer disc
          const drain = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.065, 0.065, 0.01, 12)),
            chromeMat,
          );
          drain.position.set(0, 1.048, 0.06);
          root.add(drain);

          // Curved gooseneck brushed-brass faucet (TubeGeometry!) + twin handles
          const faucetCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 1.02, -0.44),
            new THREE.Vector3(0, 1.48, -0.44),
            new THREE.Vector3(0, 1.62, -0.3),
            new THREE.Vector3(0, 1.52, -0.14),
            new THREE.Vector3(0, 1.38, -0.12),
          ]);
          const gooseneck = new THREE.Mesh(
            ownGeom(new THREE.TubeGeometry(faucetCurve, 20, 0.024, 10, false)),
            brassMat,
          );
          gooseneck.castShadow = true;
          root.add(gooseneck);

          for (const tx of [-0.14, 0.14]) {
            const tapBase = new THREE.Mesh(
              ownGeom(new THREE.CylinderGeometry(0.028, 0.032, 0.08, 10)),
              brassMat,
            );
            tapBase.position.set(tx, 1.06, -0.44);
            root.add(tapBase);
            const lever = new THREE.Mesh(
              ownGeom(new THREE.CylinderGeometry(0.01, 0.01, 0.11, 8)),
              brassMat,
            );
            lever.rotation.z = tx < 0 ? 0.8 : -0.8;
            lever.position.set(tx + (tx < 0 ? -0.04 : 0.04), 1.11, -0.44);
            root.add(lever);
          }

          // Amber glass hand-soap pump bottle beside faucet
          const soapBottle = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.065, 0.07, 0.18, 12)),
            ownMat(
              new THREE.MeshPhysicalMaterial({
                color: '#9C5C28',
                roughness: 0.14,
                clearcoat: 0.85,
              }),
            ),
          );
          soapBottle.position.set(sw * 0.32, 1.11, -0.36);
          root.add(soapBottle);
          const soapPump = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 8)),
            brassMat,
          );
          soapPump.position.set(sw * 0.32, 1.23, -0.36);
          root.add(soapPump);

          itemAnchor.position.y = 1.08;
          break;
        }

        case 'cold_bar': {
          // Chilled Stainless Ice Well & Ceremonial Stoneware Matcha Bar!
          addCabinet(0.96, marbleMat);

          // Beveled stainless chilled ice well on left
          const iceWell = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(sw * 0.42, 0.14, sd * 0.66, 2, 0.02)),
            chromeMat,
          );
          iceWell.position.set(-sw * 0.22, 1.06, 0);
          root.add(iceWell);

          const iceCubeMat = ownMat(
            new THREE.MeshPhysicalMaterial({
              color: '#DDF6FF',
              emissive: '#8ED4EC',
              emissiveIntensity: 0.18,
              roughness: 0.06,
              clearcoat: 1.0,
              transparent: true,
              opacity: 0.82,
            }),
          );
          const cubeGeom = ownGeom(new RoundedBoxGeometry(0.15, 0.13, 0.15, 2, 0.024));
          for (const [ix, iz, rot] of [
            [-sw * 0.3, -0.14, 0.25],
            [-sw * 0.15, -0.1, 0.6],
            [-sw * 0.24, 0.12, 0.4],
            [-sw * 0.12, 0.14, 0.15],
          ]) {
            const cube = new THREE.Mesh(cubeGeom, iceCubeMat);
            cube.position.set(ix, 1.15, iz);
            cube.rotation.y = rot;
            root.add(cube);
          }

          // Sculpted LatheGeometry dark stoneware Ceremonial Chawan Matcha Bowl + Bamboo Whisk!
          const bowlMat = ownMat(
            new THREE.MeshPhysicalMaterial({
              color: '#343D38',
              roughness: 0.38,
              clearcoat: 0.45,
            }),
          );
          const matchaMat = ownMat(
            new THREE.MeshStandardMaterial({ color: '#6AA84F', roughness: 0.45 }),
          );
          const chawanPts = [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.16, 0.0),
            new THREE.Vector2(0.24, 0.08),
            new THREE.Vector2(0.28, 0.2),
            new THREE.Vector2(0.25, 0.21),
            new THREE.Vector2(0.22, 0.12),
          ];
          const bowl = new THREE.Mesh(
            ownGeom(new THREE.LatheGeometry(chawanPts, 18)),
            bowlMat,
          );
          bowl.position.set(sw * 0.22, 1.06, 0.08);
          bowl.castShadow = true;
          root.add(bowl);

          const matchaPool = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.23, 0.23, 0.035, 16)),
            matchaMat,
          );
          matchaPool.position.set(sw * 0.22, 1.18, 0.08);
          root.add(matchaPool);

          const matchaTin = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.14, 0.14, 0.28, 16)),
            matchaMat,
          );
          matchaTin.position.set(sw * 0.28, 1.22, -0.3);
          matchaTin.castShadow = true;
          root.add(matchaTin);

          const tinBand = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.146, 0.146, 0.045, 16)),
            brassMat,
          );
          tinBand.position.set(sw * 0.28, 1.32, -0.3);
          root.add(tinBand);

          // Bamboo chasen whisk standing in the ceremonial matcha bowl (spins briskly while whisking!)
          matchaWhisk = new THREE.Group();
          matchaWhisk.position.set(sw * 0.22, 1.26, 0.08);
          const whiskHandle = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.032, 0.04, 0.16, 10)),
            oakMat,
          );
          whiskHandle.position.y = 0.08;
          matchaWhisk.add(whiskHandle);
          const whiskTines = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.08, 0.04, 0.1, 10)),
            oakMat,
          );
          whiskTines.position.y = -0.02;
          matchaWhisk.add(whiskTines);
          root.add(matchaWhisk);

          itemAnchor.position.set(0, 1.15, 0);
          break;
        }

        case 'prep_board': {
          // Brunch End-Grain Walnut Butcher Block & Avocado Toast Assembly Station!
          addCabinet(0.96, oakMat);

          const board = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(sw * 0.72, 0.085, sd * 0.7, 2, 0.018)),
            walnutMat,
          );
          board.position.set(-sw * 0.06, 1.12, 0.02);
          board.castShadow = true;
          board.receiveShadow = true;
          root.add(board);

          // Bright green halved Avocado + pit + cherry tomatoes + chef bread knife!
          const avoSkinMat = ownMat(
            new THREE.MeshStandardMaterial({ color: '#3B5E2B', roughness: 0.72 }),
          );
          const avoFleshMat = ownMat(
            new THREE.MeshStandardMaterial({ color: '#A3C95B', roughness: 0.52 }),
          );
          const tomatoMat = ownMat(
            new THREE.MeshPhysicalMaterial({
              color: '#D63D2E',
              roughness: 0.18,
              clearcoat: 0.85,
            }),
          );
          const avoHalf = new THREE.Mesh(
            ownGeom(new THREE.SphereGeometry(0.2, 14, 10)),
            avoFleshMat,
          );
          avoHalf.scale.set(0.9, 0.45, 1.2);
          avoHalf.position.set(sw * 0.3, 1.14, -0.16);
          avoHalf.castShadow = true;
          root.add(avoHalf);

          const avoPit = new THREE.Mesh(
            ownGeom(new THREE.SphereGeometry(0.08, 10, 8)),
            walnutMat,
          );
          avoPit.position.set(sw * 0.3, 1.19, -0.14);
          root.add(avoPit);

          const avoWhole = new THREE.Mesh(
            ownGeom(new THREE.SphereGeometry(0.18, 12, 8)),
            avoSkinMat,
          );
          avoWhole.scale.set(0.85, 0.75, 1.15);
          avoWhole.position.set(sw * 0.3, 1.16, 0.22);
          avoWhole.castShadow = true;
          root.add(avoWhole);

          // Glossy cherry tomatoes on the board corner
          const cherryGeom = ownGeom(new THREE.SphereGeometry(0.055, 10, 8));
          for (const [tx, tz] of [
            [sw * 0.14, -0.26],
            [sw * 0.22, -0.32],
          ]) {
            const tom = new THREE.Mesh(cherryGeom, tomatoMat);
            tom.position.set(tx, 1.15, tz);
            root.add(tom);
          }

          // Chef bread knife (rocks rhythmically while slicing Avocado Toast!)
          prepKnife = new THREE.Group();
          prepKnife.position.set(-sw * 0.16, 1.17, 0.26);
          const blade = new THREE.Mesh(
            ownGeom(new THREE.BoxGeometry(0.52, 0.025, 0.1)),
            mirrorChromeMat,
          );
          blade.position.set(-0.08, 0, 0);
          prepKnife.add(blade);
          const knifeHandle = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(0.22, 0.055, 0.07, 2, 0.015)),
            walnutMat,
          );
          knifeHandle.position.set(0.26, 0.01, 0);
          prepKnife.add(knifeHandle);
          prepKnife.rotation.y = 0.15;
          root.add(prepKnife);

          itemAnchor.position.set(-sw * 0.08, 1.17, -0.04);
          break;
        }

        case 'counter': {
          // Boutique Fluted-Oak & Beveled Honed Carrara Marble Serving Counter with syrup pump bar & napkin caddy!
          addCabinet(1.0, marbleMat);

          // Left-corner artisan glass syrup pump bottles (Salted Caramel & Vanilla) for live Caramel Latte infusion!
          const syrupPts = [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.068, 0.0),
            new THREE.Vector2(0.072, 0.19),
            new THREE.Vector2(0.036, 0.26),
            new THREE.Vector2(0.032, 0.32),
          ];
          const counterSyrupGeom = ownGeom(new THREE.LatheGeometry(syrupPts, 14));
          const counterPumpStemGeom = ownGeom(new THREE.CylinderGeometry(0.009, 0.009, 0.08, 8));
          const counterPumpSpoutGeom = ownGeom(new THREE.CylinderGeometry(0.007, 0.007, 0.075, 8));
          const syrupLeftX = -sw * 0.42;
          const syrupZ = -sd * 0.24;
          for (const [offsetX, hex] of [
            [0, '#C56B1E'],
            [0.2, '#DFAC54'],
          ] as const) {
            const bottleMat = ownMat(
              new THREE.MeshPhysicalMaterial({
                color: hex,
                roughness: 0.14,
                transparent: true,
                opacity: 0.88,
                clearcoat: 0.88,
              }),
            );
            const bottle = new THREE.Mesh(counterSyrupGeom, bottleMat);
            bottle.position.set(syrupLeftX + offsetX, 1.07, syrupZ);
            bottle.castShadow = true;
            root.add(bottle);

            const stem = new THREE.Mesh(counterPumpStemGeom, brassMat);
            stem.position.set(syrupLeftX + offsetX, 1.42, syrupZ);
            root.add(stem);

            const spout = new THREE.Mesh(counterPumpSpoutGeom, brassMat);
            spout.rotation.x = Math.PI * 0.45;
            spout.position.set(syrupLeftX + offsetX, 1.45, syrupZ + 0.035);
            root.add(spout);
          }

          // Corner wooden napkin caddy + cream linen napkins (far right corner so center serving zone stays wide open!)
          const caddyX = sw * 0.38;
          const caddyZ = -sd * 0.24;
          const napkinHolder = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(0.22, 0.16, 0.14, 2, 0.015)),
            walnutMat,
          );
          napkinHolder.position.set(caddyX, 1.17, caddyZ);
          napkinHolder.castShadow = true;
          root.add(napkinHolder);

          const napkins = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(0.18, 0.19, 0.08, 2, 0.01)),
            creamMat,
          );
          napkins.position.set(caddyX, 1.2, caddyZ);
          root.add(napkins);

          // Stoneware straw jar with sage drinking straws beside napkin caddy
          const strawJar = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.068, 0.062, 0.18, 12)),
            creamMat,
          );
          strawJar.position.set(caddyX - 0.22, 1.18, caddyZ);
          strawJar.castShadow = true;
          root.add(strawJar);

          const strawGeom = ownGeom(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6));
          for (const [sx, sz, tilt] of [
            [-0.018, 0.01, 0.12],
            [0.016, -0.012, -0.14],
            [0.0, 0.016, 0.06],
          ]) {
            const s = new THREE.Mesh(strawGeom, this.itemMaterials.straw);
            s.position.set(caddyX - 0.22 + sx, 1.27, caddyZ + sz);
            s.rotation.z = tilt;
            root.add(s);
          }

          itemAnchor.position.set(0, 1.11, 0);
          break;
        }

        case 'display_case': {
          // Parisian Bakery Glass Pastry Showcase: fluted oak base, cream marble deck, crystal-clear physicalGlassMat hood & slender brushed-brass frame!
          addCabinet(0.95, creamMat);
          displayAnchor = new THREE.Group();
          displayAnchor.position.set(0, 1.09, 0);
          root.add(displayAnchor);

          const hw = sw * 0.9;
          const hd = sd * 0.82;
          const hh = 0.68;

          // Crystal-clear physicalGlassMat showcase (top & sides crystal clear with specular sheen!)
          const hood = new THREE.Mesh(
            ownGeom(new THREE.BoxGeometry(hw, hh, hd)),
            physicalGlassMat,
          );
          hood.userData.skipGtao = true;
          hood.position.set(0, 1.05 + hh * 0.5, 0);
          root.add(hood);

          // Slender brushed-brass corner posts & perimeter rails framing the clear glass showcase
          const cornerGeom = ownGeom(new THREE.BoxGeometry(0.048, hh, 0.048));
          for (const cx of [-hw * 0.5, hw * 0.5]) {
            for (const cz of [-hd * 0.5, hd * 0.5]) {
              const strut = new THREE.Mesh(cornerGeom, brassMat);
              strut.position.set(cx, 1.05 + hh * 0.5, cz);
              root.add(strut);
            }
          }
          const longRailGeom = ownGeom(new THREE.BoxGeometry(hw + 0.048, 0.045, 0.045));
          for (const cz of [-hd * 0.5, hd * 0.5]) {
            const rail = new THREE.Mesh(longRailGeom, brassMat);
            rail.position.set(0, 1.05 + hh, cz);
            root.add(rail);
          }
          const sideRailGeom = ownGeom(new THREE.BoxGeometry(0.045, 0.045, hd));
          for (const cx of [-hw * 0.5, hw * 0.5]) {
            const rail = new THREE.Mesh(sideRailGeom, brassMat);
            rail.position.set(cx, 1.05 + hh, 0);
            root.add(rail);
          }

          itemAnchor.position.set(0, 1.14, 0);
          break;
        }

        case 'supply_crate': {
          // Authentic Slatted Wooden Delivery Crate with dark interior, burlap coffee bean sack (coffeeBeansMat!), glass milk bottles & tied canvas flour pouch!
          root.add(this.botanicalFactory.createContactShadow(sw * 0.54, sd * 0.54));

          // Inner crate floor & dark shadow liner
          const innerFloor = new THREE.Mesh(
            ownGeom(new THREE.BoxGeometry(sw * 0.86, 0.56, sd * 0.82)),
            walnutMat,
          );
          innerFloor.position.y = 0.28;
          innerFloor.castShadow = true;
          innerFloor.receiveShadow = true;
          root.add(innerFloor);

          // 4 wooden corner posts & horizontal slatted side rails
          const cornerPost = ownGeom(new THREE.BoxGeometry(0.11, 0.74, 0.11));
          for (const px of [-sw * 0.44, sw * 0.44]) {
            for (const pz of [-sd * 0.42, sd * 0.42]) {
              const post = new THREE.Mesh(cornerPost, darkOakMat);
              post.position.set(px, 0.37, pz);
              post.castShadow = true;
              root.add(post);
            }
          }
          const slatFB = ownGeom(new RoundedBoxGeometry(sw * 0.94, 0.15, 0.045, 2, 0.008));
          const slatLR = ownGeom(new RoundedBoxGeometry(0.045, 0.15, sd * 0.9, 2, 0.008));
          for (const sy of [0.16, 0.4, 0.64]) {
            for (const pz of [-sd * 0.44, sd * 0.44]) {
              const s = new THREE.Mesh(slatFB, oakMat);
              s.position.set(0, sy, pz);
              s.castShadow = true;
              root.add(s);
            }
            for (const px of [-sw * 0.46, sw * 0.46]) {
              const s = new THREE.Mesh(slatLR, oakMat);
              s.position.set(px, sy, 0);
              s.castShadow = true;
              root.add(s);
            }
          }

          // Rolled burlap Coffee Bean Sack filled with true-scale textured roasted beans (coffeeBeansMat!)
          const beanSack = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.24, 0.27, 0.42, 16)),
            ownMat(new THREE.MeshStandardMaterial({ color: '#A3774B', roughness: 0.92 })),
          );
          beanSack.position.set(-0.32, 0.76, -0.14);
          beanSack.castShadow = true;
          root.add(beanSack);

          const sackCuff = new THREE.Mesh(
            ownGeom(new THREE.TorusGeometry(0.24, 0.032, 8, 16)),
            ownMat(new THREE.MeshStandardMaterial({ color: '#B3885B', roughness: 0.94 })),
          );
          sackCuff.rotation.x = Math.PI * 0.5;
          sackCuff.position.set(-0.32, 0.96, -0.14);
          root.add(sackCuff);

          const beanFill = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 16)),
            coffeeBeansMat,
          );
          beanFill.position.set(-0.32, 0.95, -0.14);
          root.add(beanFill);

          // 2 Sculpted Glass Farm Milk Bottles with foil caps!
          const milkPts = [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.095, 0.0),
            new THREE.Vector2(0.1, 0.22),
            new THREE.Vector2(0.052, 0.34),
            new THREE.Vector2(0.048, 0.42),
            new THREE.Vector2(0.058, 0.44),
            new THREE.Vector2(0.0, 0.44),
          ];
          const bottleGeom = ownGeom(new THREE.LatheGeometry(milkPts, 14));
          const capGeom = ownGeom(new THREE.CylinderGeometry(0.056, 0.058, 0.04, 12));
          const foilMat = ownMat(
            new THREE.MeshStandardMaterial({ color: '#5A94AD', metalness: 0.55, roughness: 0.28 }),
          );
          for (const [mx, mz] of [
            [0.26, -0.22],
            [0.44, -0.06],
          ]) {
            const bottle = new THREE.Mesh(bottleGeom, creamMat);
            bottle.position.set(mx, 0.56, mz);
            bottle.castShadow = true;
            root.add(bottle);
            const cap = new THREE.Mesh(capGeom, foilMat);
            cap.position.set(mx, 1.0, mz);
            root.add(cap);
          }

          // Tied Artisan Canvas Flour Sack in front
          const flourBag = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(0.42, 0.34, 0.24, 3, 0.055)),
            this.itemMaterials.flour,
          );
          flourBag.position.set(0.02, 0.74, 0.24);
          flourBag.castShadow = true;
          root.add(flourBag);

          itemAnchor.position.set(0, 1.08, 0);
          break;
        }

        case 'open_sign': {
          // Authentic Hinged Wooden A-Frame Sidewalk Chalkboard Easel with Brass Hinges & Chain!
          root.add(this.botanicalFactory.createContactShadow(0.68, 0.46));

          signBoardMat = ownMat(
            new THREE.MeshStandardMaterial({
              map: station.isActive ? this.openSignTexOpen : this.openSignTexClosed,
              roughness: 0.78,
            }),
          );

          const legGeom = ownGeom(new RoundedBoxGeometry(0.075, 1.28, 0.065, 2, 0.01));
          // Front angled A-frame panel + legs
          for (const side of [-1, 1]) {
            const frontLeg = new THREE.Mesh(legGeom, walnutMat);
            frontLeg.position.set(side * 0.54, 0.62, 0.16);
            frontLeg.rotation.x = -0.22;
            frontLeg.castShadow = true;
            root.add(frontLeg);

            const backLeg = new THREE.Mesh(legGeom, walnutMat);
            backLeg.position.set(side * 0.54, 0.62, -0.16);
            backLeg.rotation.x = 0.22;
            backLeg.castShadow = true;
            root.add(backLeg);

            // Side hinge strap joining front & back legs
            const stay = new THREE.Mesh(
              ownGeom(new THREE.BoxGeometry(0.025, 0.025, 0.42)),
              castIronMat,
            );
            stay.position.set(side * 0.54, 0.36, 0);
            root.add(stay);
          }

          // Top brass pivot hinge rod
          const hingeBar = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.022, 0.022, 1.16, 10)),
            brassMat,
          );
          hingeBar.rotation.z = Math.PI * 0.5;
          hingeBar.position.set(0, 1.24, 0);
          root.add(hingeBar);

          const frontBoard = new THREE.Mesh(
            ownGeom(new THREE.BoxGeometry(1.04, 0.84, 0.06)),
            [walnutMat, walnutMat, walnutMat, walnutMat, signBoardMat, walnutMat],
          );
          frontBoard.position.set(0, 0.78, 0.12);
          frontBoard.rotation.x = -0.22;
          frontBoard.castShadow = true;
          root.add(frontBoard);

          const backBoard = new THREE.Mesh(
            ownGeom(new THREE.BoxGeometry(1.04, 0.84, 0.06)),
            [walnutMat, walnutMat, walnutMat, walnutMat, walnutMat, signBoardMat],
          );
          backBoard.position.set(0, 0.78, -0.12);
          backBoard.rotation.x = 0.22;
          backBoard.castShadow = true;
          root.add(backBoard);
          break;
        }

        case 'picnic_table': {
          // Grounded soft Contact AO shadow + Real 4-Plank Slatted Trestle Picnic Table + Matte Linen Runner + Tiny Succulent Centerpiece + 8-Ribbed Patio Umbrella!
          root.add(this.botanicalFactory.createContactShadow(sw * 0.62, sd * 0.56));

          // 4 individual wooden tabletop planks with subtle hairline air gaps!
          const topDepth = sd * 0.52;
          const plankD = topDepth / 4 - 0.025;
          const topPlankGeom = ownGeom(new RoundedBoxGeometry(sw, 0.095, plankD, 2, 0.015));
          for (let p = 0; p < 4; p += 1) {
            const pz = -topDepth * 0.5 + (p + 0.5) * (topDepth / 4);
            const plank = new THREE.Mesh(topPlankGeom, oakMat);
            plank.position.set(0, 0.89, pz);
            plank.castShadow = true;
            plank.receiveShadow = true;
            root.add(plank);
          }

          // Matte natural woven oatmeal linen runner (roughness 0.94 -> zero harsh sunlight glare!)
          const linenRunnerMat = ownMat(
            new THREE.MeshStandardMaterial({ color: '#E3D8C3', roughness: 0.94 }),
          );
          const runner = new THREE.Mesh(
            ownGeom(new THREE.BoxGeometry(0.96, 0.022, topDepth + 0.04)),
            linenRunnerMat,
          );
          runner.position.y = 0.945;
          runner.receiveShadow = true;
          root.add(runner);

          // Tiny botanical succulent centerpiece pot on the far end of the runner (leaves center clear for food spread!)
          const miniPlant = this.botanicalFactory.createHouseplant('pothos', 'terracotta', 0.34, false);
          miniPlant.position.set(0, 0.955, -topDepth * 0.34);
          root.add(miniPlant);

          // 2-plank slatted wooden benches on both sides
          const benchPlankGeom = ownGeom(new RoundedBoxGeometry(sw * 0.88, 0.075, 0.19, 2, 0.014));
          for (const bz of [-sd * 0.42, sd * 0.42]) {
            for (const subZ of [-0.11, 0.11]) {
              const bPlank = new THREE.Mesh(benchPlankGeom, darkOakMat);
              bPlank.position.set(0, 0.48, bz + subZ);
              bPlank.castShadow = true;
              bPlank.receiveShadow = true;
              root.add(bPlank);
            }
          }

          // Real angled A-frame trestle legs + horizontal bench beams + central stretcher!
          const aLegGeom = ownGeom(new THREE.BoxGeometry(0.11, 1.02, 0.12));
          const benchBeamGeom = ownGeom(new THREE.BoxGeometry(0.11, 0.09, sd * 0.92));
          for (const lx of [-sw * 0.32, sw * 0.32]) {
            const frontA = new THREE.Mesh(aLegGeom, darkOakMat);
            frontA.position.set(lx, 0.44, 0.24);
            frontA.rotation.x = -0.34;
            frontA.castShadow = true;
            root.add(frontA);

            const backA = new THREE.Mesh(aLegGeom, darkOakMat);
            backA.position.set(lx, 0.44, -0.24);
            backA.rotation.x = 0.34;
            backA.castShadow = true;
            root.add(backA);

            const beam = new THREE.Mesh(benchBeamGeom, darkOakMat);
            beam.position.set(lx, 0.41, 0);
            beam.castShadow = true;
            root.add(beam);
          }
          const stretcher = new THREE.Mesh(
            ownGeom(new THREE.BoxGeometry(sw * 0.68, 0.09, 0.1)),
            darkOakMat,
          );
          stretcher.position.set(0, 0.34, 0);
          root.add(stretcher);

          // Detailed 8-Ribbed Octagonal Patio Umbrella unlocked by `umbrella_canopy` upgrade!
          umbrellaGroup = new THREE.Group();
          const ux = sw * 0.36;
          const uz = -sd * 0.18;
          const uPole = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.048, 0.058, 2.55, 12)),
            walnutMat,
          );
          uPole.position.set(ux, 1.56, uz);
          uPole.castShadow = true;
          umbrellaGroup.add(uPole);

          // Brass slider runner hub + 8 slender wooden ribs beneath the canopy
          const uHub = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 12)),
            brassMat,
          );
          uHub.position.set(ux, 2.38, uz);
          umbrellaGroup.add(uHub);

          const ribGeom = ownGeom(new THREE.CylinderGeometry(0.012, 0.012, 1.6, 6));
          for (let r = 0; r < 8; r += 1) {
            const ang = (r / 8) * Math.PI * 2;
            const rib = new THREE.Mesh(ribGeom, darkOakMat);
            rib.position.set(
              ux + Math.cos(ang) * 0.76,
              2.72,
              uz + Math.sin(ang) * 0.76,
            );
            rib.rotation.y = -ang;
            rib.rotation.z = Math.PI * 0.395;
            umbrellaGroup.add(rib);
          }

          const uCanopy = new THREE.Mesh(
            ownGeom(new THREE.ConeGeometry(1.56, 0.54, 8)),
            umbrellaMat,
          );
          uCanopy.position.set(ux, 2.74, uz);
          uCanopy.castShadow = true;
          umbrellaGroup.add(uCanopy);

          // Turned brass finial knob crowning the umbrella peak
          const finial = new THREE.Mesh(
            ownGeom(new THREE.SphereGeometry(0.065, 10, 8)),
            brassMat,
          );
          finial.position.set(ux, 3.04, uz);
          umbrellaGroup.add(finial);

          umbrellaGroup.visible = false;
          root.add(umbrellaGroup);

          tableSpreadAnchor = new THREE.Group();
          tableSpreadAnchor.position.set(0, 0.96, 0);
          root.add(tableSpreadAnchor);

          itemAnchor.position.set(0, 0.97, 0);
          break;
        }

        case 'planter': {
          root.add(this.botanicalFactory.createContactShadow(sw * 0.58, sd * 0.54));

          const box = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(sw * 0.94, 0.68, sd * 0.86, 2, 0.025)),
            terracottaMat,
          );
          box.position.y = 0.34;
          box.castShadow = true;
          box.receiveShadow = true;
          root.add(box);

          const soil = new THREE.Mesh(
            ownGeom(new THREE.BoxGeometry(sw * 0.82, 0.08, sd * 0.72)),
            ownMat(new THREE.MeshStandardMaterial({ color: '#463122', roughness: 0.96 })),
          );
          soil.position.y = 0.66;
          root.add(soil);

          // Real sculpted Leafy Corner botanical foliage (Monstera, Fern & Pothos) instead of sphere blobs!
          const planterSpecs: [number, number, 'monstera' | 'fern' | 'pothos', number][] = [
            [-0.72, 0.02, 'fern', 1.08],
            [0, -0.04, 'monstera', 1.18],
            [0.72, 0.04, 'pothos', 1.08],
          ];
          for (const [fx, fz, species, sc] of planterSpecs) {
            const p = this.botanicalFactory.createHouseplant(species, 'terracotta', sc, false);
            p.position.set(fx, 0.38, fz);
            root.add(p);
          }

          // Extra lush potted Monstera & Snake Plants unlocked by `lush_planters` upgrade!
          extraBotanicalGroup = new THREE.Group();
          const leftExtra = this.botanicalFactory.createHouseplant('snake_plant', 'cream', 1.05);
          leftExtra.position.set(-1.38, 0, 0.25);
          extraBotanicalGroup.add(leftExtra);
          const rightExtra = this.botanicalFactory.createHouseplant('monstera', 'sage', 1.05);
          rightExtra.position.set(1.38, 0, 0.25);
          extraBotanicalGroup.add(rightExtra);
          extraBotanicalGroup.visible = false;
          root.add(extraBotanicalGroup);

          flowersGroup = new THREE.Group();
          const flowerColors = ['#F7D060', '#F08C8C', '#FFFBF2', '#F7B060'];
          const flowerCoords: [number, number, number][] = [
            [-0.74, 1.38, 0.1],
            [-0.1, 1.48, -0.15],
            [0.24, 1.44, 0.18],
            [0.74, 1.36, 0.08],
          ];
          for (let i = 0; i < flowerCoords.length; i += 1) {
            const [fx, fy, fz] = flowerCoords[i];
            const blossom = new THREE.Mesh(
              ownGeom(new THREE.SphereGeometry(0.14, 10, 10)),
              ownMat(
                new THREE.MeshStandardMaterial({
                  color: flowerColors[i % flowerColors.length],
                  roughness: 0.6,
                }),
              ),
            );
            blossom.position.set(fx, fy, fz);
            flowersGroup.add(blossom);
          }
          flowersGroup.visible = station.isActive;
          root.add(flowersGroup);
          break;
        }

        case 'dog_bowl': {
          // Woven seagrass mat + Sculpted LatheGeometry glazed ceramic stoneware Dog Water Bowl with clearcoat shimmering water!
          root.add(this.botanicalFactory.createContactShadow(0.82, 0.82));

          const matPad = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.76, 0.8, 0.04, 24)),
            rattanMat,
          );
          matPad.position.y = 0.02;
          matPad.receiveShadow = true;
          root.add(matPad);

          const dogBowlPts = [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.46, 0.0),
            new THREE.Vector2(0.55, 0.08),
            new THREE.Vector2(0.53, 0.28),
            new THREE.Vector2(0.56, 0.32),
            new THREE.Vector2(0.5, 0.33),
            new THREE.Vector2(0.45, 0.28),
            new THREE.Vector2(0.42, 0.09),
            new THREE.Vector2(0.0, 0.09),
          ];
          const bowlOuter = new THREE.Mesh(
            ownGeom(new THREE.LatheGeometry(dogBowlPts, 24)),
            ownMat(
              new THREE.MeshPhysicalMaterial({
                color: '#4B8292',
                roughness: 0.24,
                clearcoat: 0.78,
              }),
            ),
          );
          bowlOuter.position.y = 0.04;
          bowlOuter.castShadow = true;
          bowlOuter.receiveShadow = true;
          root.add(bowlOuter);

          // Shimmering clearcoat water surface inside the stoneware basin
          waterDisc = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 22)),
            ownMat(
              new THREE.MeshPhysicalMaterial({
                color: '#75CBE4',
                roughness: 0.06,
                metalness: 0.05,
                clearcoat: 1.0,
              }),
            ),
          );
          waterDisc.position.y = station.isActive ? 0.31 : 0.24;
          root.add(waterDisc);

          waterRipple = new THREE.Mesh(
            ownGeom(new THREE.RingGeometry(0.14, 0.2, 18)),
            ownMat(
              new THREE.MeshBasicMaterial({
                color: '#E8FAFF',
                transparent: true,
                opacity: 0.65,
                side: THREE.DoubleSide,
              }),
            ),
          );
          waterRipple.userData.skipGtao = true;
          waterRipple.rotation.x = -Math.PI * 0.5;
          waterRipple.position.y = 0.335;
          waterRipple.visible = station.isActive;
          root.add(waterRipple);

          // Cozy Tufted Pup Cushion & Glazed Treat Jar unlocked by `deluxe_dog_station` upgrade!
          dogStationGroup = new THREE.Group();
          const cushion = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(1.18, 0.16, 0.96, 3, 0.06)),
            terracottaMat,
          );
          cushion.position.set(1.18, 0.08, -0.1);
          cushion.castShadow = true;
          cushion.receiveShadow = true;
          dogStationGroup.add(cushion);

          const treatJar = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.18, 0.2, 0.38, 16)),
            creamMat,
          );
          treatJar.position.set(-0.92, 0.19, -0.18);
          treatJar.castShadow = true;
          dogStationGroup.add(treatJar);

          const jarLid = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 16)),
            walnutMat,
          );
          jarLid.position.set(-0.92, 0.4, -0.18);
          dogStationGroup.add(jarLid);

          dogStationGroup.visible = false;
          root.add(dogStationGroup);
          break;
        }

        case 'nursery_stand': {
          // Leafy Corner Boutique 3-Tier Iron & Oak Botanical Nursery Stall with Kraft Wrap Roll, Mist Bottle & Live Stock!
          root.add(this.botanicalFactory.createContactShadow(sw * 0.58, sd * 0.56));

          // 4 slim dark-iron upright posts tailored to the pitched canopy slope (back 2.50m, front 2.24m — zero gap, zero poke-through!)
          const backPostGeom = ownGeom(new THREE.BoxGeometry(0.075, 2.5, 0.075));
          const frontPostGeom = ownGeom(new THREE.BoxGeometry(0.075, 2.24, 0.075));
          for (const px of [-sw * 0.44, sw * 0.44]) {
            const backPost = new THREE.Mesh(backPostGeom, castIronMat);
            backPost.position.set(px, 1.25, -sd * 0.4);
            backPost.castShadow = true;
            root.add(backPost);

            const frontPost = new THREE.Mesh(frontPostGeom, castIronMat);
            frontPost.position.set(px, 1.12, sd * 0.4);
            frontPost.castShadow = true;
            root.add(frontPost);
          }

          // Lower oak wrapping counter (front lip + lower storage deck)
          const lowerShelf = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(sw * 0.96, 0.09, sd * 0.9, 2, 0.018)),
            oakMat,
          );
          lowerShelf.position.set(0, 0.88, 0);
          lowerShelf.castShadow = true;
          lowerShelf.receiveShadow = true;
          root.add(lowerShelf);

          // Upper stepped display shelf for potted plants
          const upperShelf = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(sw * 0.92, 0.08, sd * 0.48, 2, 0.015)),
            oakMat,
          );
          upperShelf.position.set(0, 1.52, -sd * 0.2);
          upperShelf.castShadow = true;
          upperShelf.receiveShadow = true;
          root.add(upperShelf);

          // Charming pitched sage-and-cream striped nursery canopy roof
          const miniCanopy = new THREE.Mesh(
            ownGeom(new RoundedBoxGeometry(sw * 1.12, 0.07, sd * 1.06, 2, 0.015)),
            umbrellaMat,
          );
          miniCanopy.position.set(0, 2.38, 0.04);
          miniCanopy.rotation.x = 0.18;
          miniCanopy.castShadow = true;
          root.add(miniCanopy);

          // Kraft-paper wrapping roll mounted along the front counter edge on brass brackets!
          const kraftRoll = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.068, 0.068, sw * 0.52, 14)),
            ownMat(new THREE.MeshStandardMaterial({ color: '#C9A276', roughness: 0.88 })),
          );
          kraftRoll.rotation.z = Math.PI * 0.5;
          kraftRoll.position.set(0.18, 0.99, sd * 0.36);
          kraftRoll.castShadow = true;
          root.add(kraftRoll);

          const rollRod = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.014, 0.014, sw * 0.62, 8)),
            brassMat,
          );
          rollRod.rotation.z = Math.PI * 0.5;
          rollRod.position.set(0.18, 0.99, sd * 0.36);
          root.add(rollRod);

          // Glass & brass botanical misting spray bottle sitting on the left wrapping corner
          const mistBottle = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.055, 0.072, 0.19, 12)),
            ownMat(
              new THREE.MeshPhysicalMaterial({
                color: '#7EC4B2',
                roughness: 0.12,
                transparent: true,
                opacity: 0.82,
                clearcoat: 0.9,
              }),
            ),
          );
          mistBottle.position.set(-sw * 0.34, 1.02, sd * 0.28);
          mistBottle.castShadow = true;
          root.add(mistBottle);

          const mistNozzle = new THREE.Mesh(
            ownGeom(new THREE.CylinderGeometry(0.02, 0.025, 0.07, 8)),
            brassMat,
          );
          mistNozzle.position.set(-sw * 0.34, 1.15, sd * 0.28);
          root.add(mistNozzle);

          // Gold Boutique Ribbon Spool (visible once `nursery_expansion` upgrade is unlocked!)
          nurseryRibbonMesh = new THREE.Mesh(
            ownGeom(new THREE.TorusGeometry(0.085, 0.032, 8, 16)),
            brassMat,
          );
          nurseryRibbonMesh.rotation.x = Math.PI * 0.5;
          nurseryRibbonMesh.position.set(sw * 0.36, 0.97, sd * 0.24);
          nurseryRibbonMesh.visible = false;
          root.add(nurseryRibbonMesh);

          // Subtle fresh-misted dew aura ring on the shelf when `station.isActive === true`
          nurseryMistGlow = new THREE.Mesh(
            ownGeom(new THREE.RingGeometry(0.68, 0.92, 24)),
            ownMat(
              new THREE.MeshBasicMaterial({
                color: '#7CE0B8',
                transparent: true,
                opacity: 0.38,
                side: THREE.DoubleSide,
                depthWrite: false,
              }),
            ),
          );
          nurseryMistGlow.userData.skipGtao = true;
          nurseryMistGlow.rotation.x = -Math.PI * 0.5;
          nurseryMistGlow.position.set(0, 0.055, 0);
          nurseryMistGlow.visible = false;
          root.add(nurseryMistGlow);

          // 8 Live Potted Houseplants across the nursery shelves (toggle dynamically with `station.stock`!)
          const stockSlots: [
            number,
            number,
            number,
            'monstera' | 'fern' | 'snake_plant' | 'pothos',
            'terracotta' | 'sage' | 'cream' | 'ochre',
            number,
          ][] = [
            // Base 4 slots (visible immediately from Day 1!)
            [-0.64, 1.56, -sd * 0.2, 'monstera', 'terracotta', 0.82],
            [-0.22, 1.56, -sd * 0.2, 'fern', 'sage', 0.8],
            [0.22, 1.56, -sd * 0.2, 'pothos', 'cream', 0.78],
            [0.64, 1.56, -sd * 0.2, 'monstera', 'ochre', 0.8],
            // Expanded 4 slots (compact scale 0.56 so leaves stay cleanly below upperShelf underside!)
            [-0.68, 0.93, -sd * 0.22, 'fern', 'terracotta', 0.56],
            [-0.24, 0.93, -sd * 0.22, 'snake_plant', 'cream', 0.56],
            [0.24, 0.93, -sd * 0.22, 'monstera', 'sage', 0.56],
            [0.68, 0.93, -sd * 0.22, 'pothos', 'terracotta', 0.56],
          ];
          nurseryStockMeshes = [];
          for (const [px, py, pz, species, tone, sc] of stockSlots) {
            const pot = this.botanicalFactory.createHouseplant(species, tone, sc, false);
            pot.position.set(px, py, pz);
            root.add(pot);
            nurseryStockMeshes.push(pot);
          }

          itemAnchor.position.set(0, 0.94, sd * 0.14);
          break;
        }
      }

      if (progressCapable.has(station.kind)) {
        progressRing = createProgressRingTexture();
        ownTex(progressRing.texture);
        const spriteMat = ownMat(
          new THREE.SpriteMaterial({
            map: progressRing.texture,
            transparent: true,
            depthTest: false,
          }),
        );
        progressSprite = new THREE.Sprite(spriteMat);
        progressSprite.position.set(0, 2.55, 0.35);
        progressSprite.scale.set(1.15, 1.15, 1);
        progressSprite.visible = false;
        root.add(progressSprite);
      }

      const highlightMat = ownMat(
        new THREE.MeshBasicMaterial({
          color: '#F2C166',
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const highlightMesh = new THREE.Mesh(
        ownGeom(new THREE.PlaneGeometry(sw + 0.55, sd + 0.55)),
        highlightMat,
      );
      highlightMesh.userData.skipGtao = true;
      highlightMesh.rotation.x = -Math.PI * 0.5;
      highlightMesh.position.y = 0.04;
      highlightMesh.visible = false;
      root.add(highlightMesh);

      root.add(itemAnchor);
      this.scene.add(root);

      const rig: StationRig = {
        root,
        itemAnchor,
        displayAnchor,
        tableSpreadAnchor,
        currentTableSpreadKey: '',
        highlightMesh,
        highlightMat,
        progressSprite,
        progressRing,
        steamProgressSprite,
        steamProgressRing,
        grinderBody,
        steamPitcherGroup,
        steamFoamCap,
        espressoStream,
        portafilterPivot,
        brewingCupGroup,
        brewingLiquid,
        ovenDoorPivot,
        ovenBakingTray,
        matchaWhisk,
        prepKnife,
        currentItemKey: null,
        currentDisplaySnapshot: [],
        baseY,
        flowersGroup,
        waterDisc,
        waterRipple,
        umbrellaGroup,
        extraBotanicalGroup,
        dogStationGroup,
        nurseryStockMeshes,
        nurseryRibbonMesh,
        nurseryMistGlow,
        signBoardMat,
        lastActiveState: station.isActive,
        ownedGeometries,
        ownedMaterials,
        ownedTextures,
        ownedInstancedMeshes,
      };
      this.syncItemMesh(rig, station.item);
      this.syncDisplayStock(rig, station.displayStock);
      this.stationRigs.set(station.id, rig);
  }

  private removeStationRig(id: string): void {
    const rig = this.stationRigs.get(id);
    if (!rig) return;
    this.syncItemMesh(rig, null);
    if (rig.displayAnchor) {
      this.clearGroupChildren(rig.displayAnchor);
    }
    if (rig.tableSpreadAnchor) {
      this.clearGroupChildren(rig.tableSpreadAnchor);
    }
    this.scene.remove(rig.root);
    for (const im of rig.ownedInstancedMeshes) im.dispose();
    for (const g of rig.ownedGeometries) g.dispose();
    for (const m of rig.ownedMaterials) m.dispose();
    for (const tex of rig.ownedTextures) tex.dispose();
    this.stationRigs.delete(id);
  }

  private createPropRig(prop: YardProp): PropRig {
    const root = new THREE.Group();
    const ownedGeometries: THREE.BufferGeometry[] = [];
    const ownedMaterials: THREE.Material[] = [];
    const { oakMat, creamMat } = this.stationSharedMats;
    let lanternMat: THREE.MeshStandardMaterial | undefined;

    const addGeom = <T extends THREE.BufferGeometry>(g: T): T => {
      ownedGeometries.push(g);
      return g;
    };

    switch (prop.kind) {
      case 'olive_pot': {
        root.add(this.botanicalFactory.createContactShadow(0.62, 0.62));
        const olivePlant = this.botanicalFactory.createHouseplant('monstera', 'terracotta', 1.85, false);
        root.add(olivePlant);
        break;
      }

      case 'flower_barrel': {
        root.add(this.botanicalFactory.createContactShadow(0.74, 0.74));
        const barrel = new THREE.Mesh(
          addGeom(new THREE.CylinderGeometry(0.62, 0.54, 0.72, 18)),
          oakMat,
        );
        barrel.position.y = 0.36;
        barrel.castShadow = true;
        barrel.receiveShadow = true;
        root.add(barrel);

        // 2 dark wrought-iron barrel hoop bands
        const hoopGeom = addGeom(new THREE.TorusGeometry(0.59, 0.022, 8, 22));
        for (const hy of [0.22, 0.54]) {
          const hoop = new THREE.Mesh(hoopGeom, this.stationSharedMats.castIronMat);
          hoop.rotation.x = Math.PI * 0.5;
          hoop.position.y = hy;
          root.add(hoop);
        }

        const fern = this.botanicalFactory.createHouseplant('fern', 'terracotta', 1.5, false);
        fern.position.y = 0.25;
        root.add(fern);

        const colors = ['#F7D060', '#78BDF5', '#FFFBF2', '#F09494'];
        for (let i = 0; i < 6; i += 1) {
          const angle = (i / 6) * Math.PI * 2;
          const m = new THREE.MeshStandardMaterial({
            color: colors[i % colors.length],
            roughness: 0.6,
          });
          ownedMaterials.push(m);
          const bloom = new THREE.Mesh(
            addGeom(new THREE.SphereGeometry(0.085, 8, 8)),
            m,
          );
          bloom.position.set(Math.cos(angle) * 0.36, 1.06, Math.sin(angle) * 0.36);
          root.add(bloom);
        }
        break;
      }

      case 'garden_bench': {
        // Wrought-iron & slatted cedar park bench (3 seat slats + 3 backrest slats + iron armrests!)
        root.add(this.botanicalFactory.createContactShadow(1.38, 0.52));
        const slatGeom = addGeom(new RoundedBoxGeometry(2.48, 0.06, 0.19, 2, 0.012));
        for (const sz of [-0.22, 0, 0.22]) {
          const slat = new THREE.Mesh(slatGeom, oakMat);
          slat.position.set(0, 0.54, sz);
          slat.castShadow = true;
          slat.receiveShadow = true;
          root.add(slat);
        }
        for (let bi = 0; bi < 3; bi += 1) {
          const backSlat = new THREE.Mesh(slatGeom, oakMat);
          backSlat.position.set(0, 0.78 + bi * 0.16, -0.34 - bi * 0.03);
          backSlat.rotation.x = Math.PI * 0.44;
          backSlat.castShadow = true;
          root.add(backSlat);
        }
        const ironLegGeom = addGeom(new THREE.BoxGeometry(0.08, 0.56, 0.68));
        const armrestPostGeom = addGeom(new THREE.BoxGeometry(0.06, 0.2, 0.06));
        const armrestGeom = addGeom(new RoundedBoxGeometry(0.09, 0.06, 0.64, 2, 0.015));
        for (const lx of [-1.06, 1.06]) {
          const leg = new THREE.Mesh(ironLegGeom, this.stationSharedMats.castIronMat);
          leg.position.set(lx, 0.28, 0);
          leg.castShadow = true;
          root.add(leg);

          for (const pz of [-0.26, 0.24]) {
            const post = new THREE.Mesh(armrestPostGeom, this.stationSharedMats.castIronMat);
            post.position.set(lx, 0.64, pz);
            root.add(post);
          }

          const arm = new THREE.Mesh(armrestGeom, this.stationSharedMats.castIronMat);
          arm.position.set(lx, 0.74, -0.02);
          root.add(arm);
        }
        break;
      }

      case 'lantern_post': {
        root.add(this.botanicalFactory.createContactShadow(0.45, 0.45));
        const ironMat = this.stationSharedMats.castIronMat;
        const post = new THREE.Mesh(
          addGeom(new THREE.CylinderGeometry(0.07, 0.11, 2.42, 12)),
          ironMat,
        );
        post.position.y = 1.21;
        post.castShadow = true;
        root.add(post);

        const cap = new THREE.Mesh(
          addGeom(new THREE.ConeGeometry(0.32, 0.24, 6)),
          ironMat,
        );
        cap.position.y = 2.74;
        cap.castShadow = true;
        root.add(cap);

        lanternMat = new THREE.MeshStandardMaterial({
          color: '#FFF6DE',
          emissive: '#FFBA4A',
          emissiveIntensity: 0.35,
          roughness: 0.2,
        });
        ownedMaterials.push(lanternMat);
        const glass = new THREE.Mesh(
          addGeom(new THREE.CylinderGeometry(0.2, 0.16, 0.38, 6)),
          lanternMat,
        );
        glass.position.y = 2.44;
        root.add(glass);

        const base = new THREE.Mesh(
          addGeom(new THREE.CylinderGeometry(0.26, 0.32, 0.22, 12)),
          creamMat,
        );
        base.position.y = 0.11;
        base.receiveShadow = true;
        root.add(base);
        break;
      }

      case 'herb_arch': {
        // Cedar Rosemary Garden Arch with trailing green botanical garlands & blossom clusters
        root.add(this.botanicalFactory.createContactShadow(1.42, 0.56));
        const postGeom = addGeom(new THREE.BoxGeometry(0.14, 2.38, 0.14));
        const basePotGeom = addGeom(new THREE.CylinderGeometry(0.26, 0.22, 0.34, 14));
        for (const px of [-1.05, 1.05]) {
          const post = new THREE.Mesh(postGeom, oakMat);
          post.position.set(px, 1.19, 0);
          post.castShadow = true;
          post.receiveShadow = true;
          root.add(post);

          const pot = new THREE.Mesh(basePotGeom, this.stationSharedMats.terracottaMat);
          pot.position.set(px, 0.17, 0);
          pot.castShadow = true;
          root.add(pot);

          const bush = this.botanicalFactory.createHouseplant('fern', 'terracotta', 0.9, false);
          bush.position.set(px, 0.16, 0);
          root.add(bush);
        }
        const topBeam = new THREE.Mesh(
          addGeom(new RoundedBoxGeometry(2.55, 0.14, 0.34, 2, 0.02)),
          oakMat,
        );
        topBeam.position.set(0, 2.38, 0);
        topBeam.castShadow = true;
        root.add(topBeam);

        const foliageMat = new THREE.MeshStandardMaterial({ color: '#4B7F4A', roughness: 0.78 });
        const blossomMat = new THREE.MeshStandardMaterial({ color: '#D6B8F5', roughness: 0.65 });
        ownedMaterials.push(foliageMat, blossomMat);
        const tuftGeom = addGeom(new THREE.DodecahedronGeometry(0.22, 0));
        const bloomGeom = addGeom(new THREE.SphereGeometry(0.065, 8, 8));
        for (let i = 0; i < 9; i += 1) {
          const lx = -1.08 + i * 0.27;
          const tuft = new THREE.Mesh(tuftGeom, foliageMat);
          tuft.position.set(lx, 2.48 + (i % 2) * 0.08, (i % 3 - 1) * 0.12);
          tuft.castShadow = true;
          root.add(tuft);
          if (i % 2 === 0) {
            const bloom = new THREE.Mesh(bloomGeom, blossomMat);
            bloom.position.set(lx + 0.04, 2.6 + (i % 2) * 0.05, 0.14);
            root.add(bloom);
          }
        }
        break;
      }

      case 'birdbath': {
        // Carved Limestone Birdbath with shimmering blue basin & perched wooden songbird
        root.add(this.botanicalFactory.createContactShadow(0.66, 0.66));
        const stoneMat = new THREE.MeshStandardMaterial({ color: '#DBD3C5', roughness: 0.84 });
        const waterMat = new THREE.MeshStandardMaterial({
          color: '#73C2D9',
          roughness: 0.12,
          metalness: 0.08,
          transparent: true,
          opacity: 0.85,
        });
        const birdMat = new THREE.MeshStandardMaterial({ color: '#D97B48', roughness: 0.55 });
        ownedMaterials.push(stoneMat, waterMat, birdMat);

        const plinth = new THREE.Mesh(addGeom(new THREE.CylinderGeometry(0.36, 0.44, 0.16, 16)), stoneMat);
        plinth.position.y = 0.08;
        plinth.receiveShadow = true;
        root.add(plinth);

        const pedestal = new THREE.Mesh(addGeom(new THREE.CylinderGeometry(0.14, 0.2, 0.78, 14)), stoneMat);
        pedestal.position.y = 0.52;
        pedestal.castShadow = true;
        root.add(pedestal);

        const basin = new THREE.Mesh(addGeom(new THREE.CylinderGeometry(0.54, 0.26, 0.22, 18)), stoneMat);
        basin.position.y = 0.96;
        basin.castShadow = true;
        basin.receiveShadow = true;
        root.add(basin);

        const water = new THREE.Mesh(addGeom(new THREE.CylinderGeometry(0.45, 0.45, 0.03, 18)), waterMat);
        water.position.y = 1.055;
        water.userData.skipGtao = true;
        root.add(water);

        // Little perched robin on the stone rim!
        const birdBody = new THREE.Mesh(addGeom(new THREE.SphereGeometry(0.08, 10, 8)), birdMat);
        birdBody.scale.set(1.25, 0.95, 0.9);
        birdBody.position.set(0.44, 1.13, 0.08);
        birdBody.castShadow = true;
        root.add(birdBody);
        break;
      }

      case 'tea_pergola': {
        // Cedar Tea Pavilion Pergola with slatted roof beams & glowing warm hanging paper lantern
        root.add(this.botanicalFactory.createContactShadow(1.68, 1.32));
        const postGeom = addGeom(new THREE.BoxGeometry(0.14, 2.52, 0.14));
        for (const px of [-1.24, 1.24]) {
          for (const pz of [-0.94, 0.94]) {
            const post = new THREE.Mesh(postGeom, oakMat);
            post.position.set(px, 1.26, pz);
            post.castShadow = true;
            post.receiveShadow = true;
            root.add(post);
          }
        }
        const sideBeamGeom = addGeom(new RoundedBoxGeometry(2.74, 0.14, 0.16, 2, 0.02));
        for (const pz of [-0.94, 0.94]) {
          const beam = new THREE.Mesh(sideBeamGeom, oakMat);
          beam.position.set(0, 2.52, pz);
          beam.castShadow = true;
          root.add(beam);
        }
        const slatGeom = addGeom(new RoundedBoxGeometry(0.11, 0.09, 2.18, 2, 0.015));
        for (let sx = -1.1; sx <= 1.12; sx += 0.44) {
          const slat = new THREE.Mesh(slatGeom, oakMat);
          slat.position.set(sx, 2.62, 0);
          slat.castShadow = true;
          root.add(slat);
        }

        // Low cedar tea table inside the pergola
        const lowTable = new THREE.Mesh(
          addGeom(new RoundedBoxGeometry(1.12, 0.08, 0.72, 2, 0.02)),
          oakMat,
        );
        lowTable.position.set(0, 0.44, 0);
        lowTable.castShadow = true;
        lowTable.receiveShadow = true;
        root.add(lowTable);

        // Hanging warm rice-paper lantern (auto-brightens with state.garlandsOn!)
        lanternMat = new THREE.MeshStandardMaterial({
          color: '#FFF6DE',
          emissive: '#FFBA4A',
          emissiveIntensity: 0.45,
          roughness: 0.28,
        });
        ownedMaterials.push(lanternMat);
        const lanternGlobe = new THREE.Mesh(addGeom(new THREE.SphereGeometry(0.22, 12, 10)), lanternMat);
        lanternGlobe.scale.set(1, 1.18, 1);
        lanternGlobe.position.set(0, 2.12, 0);
        root.add(lanternGlobe);
        break;
      }

      case 'koi_pond': {
        // Stone-rimmed Botanical Koi Pond with turquoise water, floating lily pads & golden koi fish!
        root.add(this.botanicalFactory.createContactShadow(1.62, 1.24));
        const stoneMat = new THREE.MeshStandardMaterial({ color: '#9D968A', roughness: 0.88 });
        const pondWaterMat = new THREE.MeshStandardMaterial({
          color: '#3B9CA8',
          roughness: 0.1,
          metalness: 0.12,
          transparent: true,
          opacity: 0.86,
        });
        const lilyMat = new THREE.MeshStandardMaterial({ color: '#4F8B4B', roughness: 0.62 });
        const lotusMat = new THREE.MeshStandardMaterial({ color: '#F6B6C9', roughness: 0.55 });
        const koiOrangeMat = new THREE.MeshStandardMaterial({ color: '#EE7332', roughness: 0.4 });
        const koiGoldMat = new THREE.MeshStandardMaterial({ color: '#F5C443', roughness: 0.4 });
        ownedMaterials.push(stoneMat, pondWaterMat, lilyMat, lotusMat, koiOrangeMat, koiGoldMat);

        // Dark pond bed + translucent turquoise water oval
        const bed = new THREE.Mesh(
          addGeom(new THREE.CylinderGeometry(1.16, 1.16, 0.06, 22)),
          this.stationSharedMats.castIronMat,
        );
        bed.scale.set(1.25, 1, 0.88);
        bed.position.y = 0.03;
        bed.receiveShadow = true;
        root.add(bed);

        const water = new THREE.Mesh(
          addGeom(new THREE.CylinderGeometry(1.1, 1.1, 0.05, 22)),
          pondWaterMat,
        );
        water.scale.set(1.24, 1, 0.86);
        water.position.y = 0.12;
        water.userData.skipGtao = true;
        root.add(water);

        // Ring of 14 rounded river stones around the perimeter
        const stoneGeom = addGeom(new THREE.DodecahedronGeometry(0.24, 1));
        for (let i = 0; i < 14; i += 1) {
          const angle = (i / 14) * Math.PI * 2;
          const rock = new THREE.Mesh(stoneGeom, stoneMat);
          rock.scale.set(1.15, 0.58 + (i % 3) * 0.12, 0.95);
          rock.position.set(Math.cos(angle) * 1.38, 0.14, Math.sin(angle) * 0.98);
          rock.rotation.y = angle * 1.7;
          rock.castShadow = true;
          rock.receiveShadow = true;
          root.add(rock);
        }

        // 3 floating lily pads + a pink lotus flower
        const padGeom = addGeom(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 12));
        const padPositions: readonly [number, number][] = [
          [-0.52, -0.22],
          [0.48, 0.24],
          [-0.12, 0.34],
        ];
        for (const [lx, lz] of padPositions) {
          const pad = new THREE.Mesh(padGeom, lilyMat);
          pad.position.set(lx, 0.155, lz);
          pad.userData.skipGtao = true;
          root.add(pad);
        }
        const lotus = new THREE.Mesh(addGeom(new THREE.ConeGeometry(0.11, 0.14, 7)), lotusMat);
        lotus.rotation.x = Math.PI;
        lotus.position.set(-0.52, 0.23, -0.22);
        root.add(lotus);

        // 2 cheerful koi fish right beneath the water surface
        const koiGeom = addGeom(new THREE.CapsuleGeometry(0.055, 0.22, 4, 8));
        const koi1 = new THREE.Mesh(koiGeom, koiOrangeMat);
        koi1.rotation.z = Math.PI * 0.5;
        koi1.rotation.y = 0.55;
        koi1.position.set(0.14, 0.11, -0.14);
        root.add(koi1);

        const koi2 = new THREE.Mesh(koiGeom, koiGoldMat);
        koi2.rotation.z = Math.PI * 0.5;
        koi2.rotation.y = -2.1;
        koi2.position.set(-0.22, 0.11, 0.08);
        root.add(koi2);
        break;
      }
    }

    const highlightMat = new THREE.MeshBasicMaterial({
      color: '#F2C166',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    ownedMaterials.push(highlightMat);
    const highlightMesh = new THREE.Mesh(
      addGeom(new THREE.PlaneGeometry(toSize(prop.w) + 0.5, toSize(prop.h) + 0.5)),
      highlightMat,
    );
    highlightMesh.rotation.x = -Math.PI * 0.5;
    highlightMesh.position.y = 0.05;
    highlightMesh.visible = false;
    highlightMesh.userData.skipGtao = true;
    root.add(highlightMesh);

    this.scene.add(root);

    return {
      root,
      highlightMesh,
      highlightMat,
      lanternMat,
      ownedGeometries,
      ownedMaterials,
    };
  }

  private removePropRig(id: string): void {
    const rig = this.propRigs.get(id);
    if (!rig) return;
    this.scene.remove(rig.root);
    for (const g of rig.ownedGeometries) g.dispose();
    for (const m of rig.ownedMaterials) m.dispose();
    this.propRigs.delete(id);
  }

  /** Converts a mouse/pointer client coordinate onto the 2D yard plane (0..WORLD_WIDTH, 0..WORLD_HEIGHT) */
  screenToWorld(clientX: number, clientY: number): Vec2 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.ndcPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndcPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndcPointer, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.rayHit);
    if (!hit) return null;
    this.worldPosOut.x = this.rayHit.x / WORLD_SCALE + WORLD_WIDTH * 0.5;
    this.worldPosOut.y = this.rayHit.z / WORLD_SCALE + WORLD_HEIGHT * 0.5;
    return this.worldPosOut;
  }

  /** Projects a 2D yard world coordinate + height (meters) to viewport CSS pixels (zero allocations, zero DOM reads) */
  projectToScreen(worldX: number, worldY: number, heightMeters = 2.6): Vec2 {
    this.projectVec.set(toX(worldX), heightMeters, toZ(worldY));
    this.projectVec.project(this.camera);
    this.projectScreenOut.x = (this.projectVec.x * 0.5 + 0.5) * this.viewWidth;
    this.projectScreenOut.y = (-this.projectVec.y * 0.5 + 0.5) * this.viewHeight;
    return this.projectScreenOut;
  }

  private buildPlayers(players: readonly [PlayerState, PlayerState]): void {
    for (const player of players) {
      const human = this.characterFactory.build({
        shirtColor: '#EAE1D2',
        pantsColor: player.id === 1 ? '#3C464F' : '#4C433B',
        hairColor: player.id === 1 ? '#573623' : '#352C26',
        skinColor: '#E5BC98',
        apronColor: player.apronColor,
        hairStyle: player.id === 1 ? 'bun' : 'beanie',
        beanieColor: player.apronColor,
        floorRingColor: player.apronColor,
      });

      const playerLayer = player.id === 1 ? 1 : 2;
      this.setObjectLayer(human.root, playerLayer);
      this.scene.add(human.root);

      this.playerRigs.push({
        root: human.root,
        bodyGroup: human.bodyGroup,
        heldAnchor: human.heldAnchor,
        human,
        currentItemKey: null,
        layer: playerLayer,
      });
    }
  }

  private createCustomerRig(customer: CustomerState): CustomerRig {
    const hairStyles: HumanBuildOptions['hairStyle'][] = [
      'bob',
      'ponytail',
      'short',
      'bun',
      'beanie',
    ];
    const pantsPalette = ['#3D4A54', '#4B443E', '#3A4640', '#584E44', '#2F363B'];
    const human = this.characterFactory.build({
      shirtColor: customer.outfitColor,
      pantsColor: pantsPalette[customer.id % pantsPalette.length],
      hairColor: customer.hairColor,
      skinColor: customer.skinColor,
      hairStyle: customer.isVip
        ? 'bob'
        : hairStyles[customer.id % hairStyles.length],
      beanieColor: '#5B7665',
      hasGlasses: customer.isVip || customer.id % 3 === 1,
      isVip: customer.isVip,
      floorRingColor: customer.isVip ? '#D6A447' : undefined,
    });

    const bubbleMat = new THREE.SpriteMaterial({
      map: this.orderBubbleTextures[customer.order],
      transparent: true,
      depthTest: false,
    });
    const bubbleSprite = new THREE.Sprite(bubbleMat);
    bubbleSprite.position.set(0, 2.08, 0);
    bubbleSprite.scale.set(1.12, 0.9, 1);
    bubbleSprite.visible = false;
    human.root.add(bubbleSprite);

    this.scene.add(human.root);

    return {
      root: human.root,
      bodyGroup: human.bodyGroup,
      heldAnchor: human.heldAnchor,
      human,
      bubbleSprite,
      bubbleMat,
      currentBubbleKey: customer.order,
      currentItemKey: null,
      ownedMaterials: [...human.ownedMaterials, bubbleMat],
    };
  }

  private removeCustomerRig(id: number): void {
    const rig = this.customerRigs.get(id);
    if (!rig) return;
    this.clearGroupChildren(rig.heldAnchor);
    this.scene.remove(rig.root);
    for (const mat of rig.ownedMaterials) {
      mat.dispose();
    }
    this.customerRigs.delete(id);
  }

  private createCompanionRig(comp: PartyCompanion): CompanionRig {
    const hairStyles: HumanBuildOptions['hairStyle'][] = [
      'ponytail',
      'short',
      'bob',
      'bun',
    ];
    const pantsPalette = ['#43515B', '#524942', '#3F4B44', '#5A5046'];
    const human = this.characterFactory.build({
      shirtColor: comp.outfitColor,
      pantsColor: pantsPalette[comp.id % pantsPalette.length],
      hairColor: comp.hairColor,
      skinColor: comp.skinColor,
      hairStyle: hairStyles[comp.id % hairStyles.length],
      hasGlasses: !comp.isChild && comp.id % 4 === 0,
      isChild: comp.isChild,
    });

    this.scene.add(human.root);

    return {
      root: human.root,
      bodyGroup: human.bodyGroup,
      heldAnchor: human.heldAnchor,
      human,
      currentItemKey: null,
      ownedMaterials: human.ownedMaterials,
    };
  }

  private removeCompanionRig(id: number): void {
    const rig = this.companionRigs.get(id);
    if (!rig) return;
    this.clearGroupChildren(rig.heldAnchor);
    this.scene.remove(rig.root);
    for (const mat of rig.ownedMaterials) {
      mat.dispose();
    }
    this.companionRigs.delete(id);
  }

  private createBusboyRig(): CompanionRig {
    const human = this.characterFactory.build({
      shirtColor: '#EDE4D6',
      pantsColor: '#3C4440',
      hairColor: '#4A3425',
      skinColor: '#E5BC98',
      apronColor: '#C9984D',
      hairStyle: 'beanie',
      beanieColor: '#3F6350',
    });

    this.scene.add(human.root);

    return {
      root: human.root,
      bodyGroup: human.bodyGroup,
      heldAnchor: human.heldAnchor,
      human,
      currentItemKey: null,
      ownedMaterials: human.ownedMaterials,
    };
  }

  private removeBusboyRig(): void {
    if (!this.busboyRig) return;
    this.clearGroupChildren(this.busboyRig.heldAnchor);
    this.scene.remove(this.busboyRig.root);
    for (const mat of this.busboyRig.ownedMaterials) {
      mat.dispose();
    }
    this.busboyRig = null;
  }

  private createDogRig(dog: DogState): DogRig {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();

    const furMat = new THREE.MeshStandardMaterial({ color: dog.furColor, roughness: 0.8 });
    const earMat = new THREE.MeshStandardMaterial({ color: dog.earColor, roughness: 0.82 });
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#F2C166',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const highlightRing = new THREE.Mesh(this.dogGeoms.ring, ringMat);
    highlightRing.rotation.x = -Math.PI * 0.5;
    highlightRing.position.y = 0.04;
    highlightRing.visible = false;
    highlightRing.userData.skipGtao = true;
    root.add(highlightRing);

    // Rounded horizontal dog torso
    const body = new THREE.Mesh(this.dogGeoms.body, furMat);
    body.rotation.x = Math.PI * 0.5;
    body.position.set(0, 0.34, 0);
    body.castShadow = true;
    bodyGroup.add(body);

    // 4 cute stubby legs
    for (const [lx, lz] of [
      [-0.12, 0.16],
      [0.12, 0.16],
      [-0.12, -0.16],
      [0.12, -0.16],
    ]) {
      const leg = new THREE.Mesh(this.dogGeoms.leg, furMat);
      leg.position.set(lx, 0.12, lz);
      leg.castShadow = true;
      bodyGroup.add(leg);
    }

    // Soft contact shadow under dog + rounded floppy ears, dark eyes & leather collar with brass ID tag!
    root.add(this.botanicalFactory.createContactShadow(0.36, 0.32));

    // Head, snout, button nose, expressive eyes, floppy rounded ears & leather collar
    const head = new THREE.Mesh(this.dogGeoms.head, furMat);
    head.position.set(0, 0.52, 0.28);
    head.castShadow = true;
    bodyGroup.add(head);

    const snout = new THREE.Mesh(this.dogGeoms.snout, furMat);
    snout.position.set(0, 0.48, 0.44);
    bodyGroup.add(snout);

    const nose = new THREE.Mesh(this.dogGeoms.nose, this.itemMaterials.eye);
    nose.position.set(0, 0.5, 0.525);
    bodyGroup.add(nose);

    for (const ex of [-0.08, 0.08]) {
      const eye = new THREE.Mesh(this.dogGeoms.eye, this.itemMaterials.eye);
      eye.position.set(ex, 0.555, 0.452);
      bodyGroup.add(eye);
    }

    for (const ex of [-0.165, 0.165]) {
      const ear = new THREE.Mesh(this.dogGeoms.ear, earMat);
      ear.position.set(ex, 0.51, 0.24);
      ear.rotation.z = ex < 0 ? 0.3 : -0.3;
      ear.castShadow = true;
      bodyGroup.add(ear);
    }

    const collarMat = new THREE.MeshStandardMaterial({ color: '#9E4B3A', roughness: 0.65 });
    const collar = new THREE.Mesh(this.dogGeoms.collar, collarMat);
    collar.position.set(0, 0.41, 0.21);
    collar.rotation.x = -1.05;
    bodyGroup.add(collar);

    const idTag = new THREE.Mesh(this.dogGeoms.tag, this.stationSharedMats.brassMat);
    idTag.rotation.x = Math.PI * 0.5;
    idTag.position.set(0, 0.3, 0.375);
    bodyGroup.add(idTag);

    // Wagging upright tail pivot
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.42, -0.28);
    const tail = new THREE.Mesh(this.dogGeoms.tail, earMat);
    tail.position.set(0, 0.12, -0.06);
    tail.rotation.x = -0.45;
    tail.castShadow = true;
    tailPivot.add(tail);
    bodyGroup.add(tailPivot);

    root.add(bodyGroup);
    this.scene.add(root);

    return {
      root,
      bodyGroup,
      tailPivot,
      highlightRing,
      ownedMaterials: [furMat, earMat, ringMat, collarMat],
    };
  }

  private removeDogRig(id: number): void {
    const rig = this.dogRigs.get(id);
    if (!rig) return;
    this.scene.remove(rig.root);
    for (const mat of rig.ownedMaterials) {
      mat.dispose();
    }
    this.dogRigs.delete(id);
  }

  private createSpillRig(spill: SpillState): {
    root: THREE.Group;
    ringMesh: THREE.Mesh;
    ownedGeometries: THREE.BufferGeometry[];
    ownedMaterials: THREE.Material[];
  } {
    const root = new THREE.Group();
    const ownedGeometries: THREE.BufferGeometry[] = [];
    const ownedMaterials: THREE.Material[] = [];

    const puddleMat = new THREE.MeshStandardMaterial({
      color: '#5C3824',
      roughness: 0.14,
      metalness: 0.12,
      transparent: true,
      opacity: 0.86,
    });
    const highlightMat = new THREE.MeshBasicMaterial({
      color: '#67AFC2',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    ownedMaterials.push(puddleMat, highlightMat);

    const mainGeom = new THREE.CircleGeometry(toSize(spill.radius * 0.82), 20);
    ownedGeometries.push(mainGeom);
    const mainPuddle = new THREE.Mesh(mainGeom, puddleMat);
    mainPuddle.rotation.x = -Math.PI * 0.5;
    mainPuddle.position.y = 0.045;
    mainPuddle.scale.set(1.14, 0.88, 1);
    root.add(mainPuddle);

    const lobeGeom = new THREE.CircleGeometry(toSize(spill.radius * 0.36), 14);
    ownedGeometries.push(lobeGeom);
    const lobeOffsets: [number, number][] = [
      [0.44, 0.24],
      [-0.42, -0.22],
      [0.24, -0.36],
    ];
    for (const [lx, lz] of lobeOffsets) {
      const lobe = new THREE.Mesh(lobeGeom, puddleMat);
      lobe.rotation.x = -Math.PI * 0.5;
      lobe.position.set(lx, 0.044, lz);
      root.add(lobe);
    }

    const ringGeom = new THREE.RingGeometry(
      toSize(spill.radius * 0.94),
      toSize(spill.radius * 1.12),
      24,
    );
    ownedGeometries.push(ringGeom);
    const ringMesh = new THREE.Mesh(ringGeom, highlightMat);
    ringMesh.rotation.x = -Math.PI * 0.5;
    ringMesh.position.y = 0.055;
    ringMesh.visible = false;
    root.add(ringMesh);

    const onDeck =
      spill.x >= CART_BOUNDS.x - 10 &&
      spill.x <= CART_BOUNDS.x + CART_BOUNDS.w + 10 &&
      spill.y >= CART_BOUNDS.y - 10 &&
      spill.y <= CART_BOUNDS.y + CART_BOUNDS.h + 10;
    root.position.set(toX(spill.x), onDeck ? 0.22 : 0, toZ(spill.y));
    this.scene.add(root);

    return { root, ringMesh, ownedGeometries, ownedMaterials };
  }

  private removeSpillRig(id: number): void {
    const rig = this.spillRigs.get(id);
    if (!rig) return;
    this.scene.remove(rig.root);
    for (const g of rig.ownedGeometries) g.dispose();
    for (const m of rig.ownedMaterials) m.dispose();
    this.spillRigs.delete(id);
  }

  private buildParticlePool(): void {
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      const mat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FAF3E8',
          transparent: true,
          opacity: 0,
          roughness: 0.75,
        }),
      );
      const mesh = new THREE.Mesh(this.particleGeoms.sphere, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particleSlots.push({ mesh, mat });
    }
  }

  /**
   * Detaches all child groups from an item/display/table anchor WITHOUT disposing
   * their geometries or materials, because ItemMeshFactory owns & shares them cleanly!
   */
  private clearGroupChildren(group: THREE.Group): void {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  private syncItemMesh(
    target: {
      itemAnchor?: THREE.Group;
      heldAnchor?: THREE.Group;
      currentItemKey: string | null;
      layer?: number;
    },
    item: HeldItem | null,
  ): void {
    const anchor = target.itemAnchor ?? target.heldAnchor;
    if (!anchor) return;

    const nextKey = item
      ? `${item.kind}:${item.warm ? '1' : '0'}:${item.perfect ? '1' : '0'}`
      : null;
    if (target.currentItemKey === nextKey) return;

    this.clearGroupChildren(anchor);
    if (item) {
      const mesh = this.itemFactory.create(item.kind, item.warm, item.perfect);
      if (target.layer !== undefined) {
        this.setObjectLayer(mesh, target.layer);
      }
      anchor.add(mesh);
    }
    target.currentItemKey = nextKey;
  }

  private syncDisplayStock(rig: StationRig, stock: readonly HeldItem[]): void {
    if (!rig.displayAnchor) return;
    const maxShown = Math.min(stock.length, 8);
    let unchanged = rig.currentDisplaySnapshot.length === maxShown;
    if (unchanged) {
      for (let i = 0; i < maxShown; i += 1) {
        const snap = rig.currentDisplaySnapshot[i];
        const curr = stock[i];
        if (
          snap.kind !== curr.kind ||
          snap.warm !== Boolean(curr.warm) ||
          snap.perfect !== Boolean(curr.perfect)
        ) {
          unchanged = false;
          break;
        }
      }
    }
    if (unchanged) return;

    this.clearGroupChildren(rig.displayAnchor);
    rig.currentDisplaySnapshot.length = 0;
    for (let i = 0; i < maxShown; i += 1) {
      const item = stock[i];
      rig.currentDisplaySnapshot.push({
        kind: item.kind,
        warm: Boolean(item.warm),
        perfect: Boolean(item.perfect),
      });
      const mesh = this.itemFactory.create(item.kind, item.warm, item.perfect);
      const col = i % 4;
      const row = Math.floor(i / 4);
      mesh.scale.setScalar(0.95);
      mesh.position.set(-2.1 + col * 1.4, 0.04, row === 0 ? -0.18 : 0.24);
      rig.displayAnchor.add(mesh);
    }
  }

  private syncTableSpread(rig: StationRig, items: readonly HeldItem[]): void {
    if (!rig.tableSpreadAnchor) return;
    const key = items
      .map((it) => `${it.kind}:${it.warm ? 1 : 0}:${it.perfect ? 1 : 0}`)
      .join('|');
    if (rig.currentTableSpreadKey === key) return;
    this.clearGroupChildren(rig.tableSpreadAnchor);
    rig.currentTableSpreadKey = key;

    const offsets: [number, number][] = [
      [-0.95, -0.22],
      [-0.95, 0.24],
      [0.95, -0.22],
      [0.95, 0.24],
    ];
    const maxItems = Math.min(items.length, 4);
    for (let i = 0; i < maxItems; i += 1) {
      const it = items[i];
      const mesh = this.itemFactory.create(it.kind, it.warm, it.perfect);
      const [ox, oz] = offsets[i];
      mesh.position.set(ox, 0, oz);
      mesh.scale.setScalar(0.92);
      rig.tableSpreadAnchor.add(mesh);
    }
  }

  resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    this.viewWidth = width;
    this.viewHeight = height;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.composer.setSize(width, height);
  }

  render(state: GameState): void {
    const t = state.timeElapsed;

    // 0. Dynamic 07:00–19:00 sun, sky, 17:30 string lights, and 3D Digital Order Board screen
    this.updateDayLighting(state);
    if (this.orderBoardGroup) {
      this.orderBoardGroup.visible = state.purchasedUpgrades.includes('order_board');
    }

    // 1. Update stations (including runtime-added stations like table_4 and live Decor Mode positions!)
    const hasUmbrellas = state.purchasedUpgrades.includes('umbrella_canopy');
    const hasLushPlanters = state.purchasedUpgrades.includes('lush_planters');
    const hasDeluxeDogs = state.purchasedUpgrades.includes('deluxe_dog_station');
    const hasNurseryExpansion = state.purchasedUpgrades.includes('nursery_expansion');
    this.seatedPartyByTable.clear();
    for (const c of state.customers) {
      if (c.phase === 'enjoying' && c.tableStationId && c.tableItems.length > 1) {
        this.seatedPartyByTable.set(c.tableStationId, c);
      }
    }

    this.activeStationIds.clear();
    for (const station of state.stations) {
      this.activeStationIds.add(station.id);
      let rig = this.stationRigs.get(station.id);
      if (!rig) {
        this.buildSingleStation(station);
        rig = this.stationRigs.get(station.id);
      }
      if (!rig) continue;

      rig.root.position.set(
        toX(station.x + station.w * 0.5),
        rig.baseY,
        toZ(station.y + station.h * 0.5),
      );

      const pulse = 1 + Math.sin(station.actionPulse * Math.PI) * 0.05;
      rig.root.scale.set(pulse, pulse, pulse);

      if (rig.umbrellaGroup) {
        rig.umbrellaGroup.visible = hasUmbrellas;
      }
      if (rig.extraBotanicalGroup) {
        rig.extraBotanicalGroup.visible = hasLushPlanters;
      }
      if (rig.dogStationGroup) {
        rig.dogStationGroup.visible = hasDeluxeDogs;
      }
      if (rig.nurseryStockMeshes) {
        for (let ni = 0; ni < rig.nurseryStockMeshes.length; ni += 1) {
          rig.nurseryStockMeshes[ni].visible = ni < station.stock;
        }
      }
      if (rig.nurseryRibbonMesh) {
        rig.nurseryRibbonMesh.visible = hasNurseryExpansion;
      }
      if (rig.nurseryMistGlow) {
        rig.nurseryMistGlow.visible = station.isActive;
      }

      if (state.decorMode && MOVABLE_STATION_KINDS.has(station.kind)) {
        const isSelected = state.selectedDecorId === station.id;
        rig.highlightMesh.visible = true;
        rig.highlightMat.opacity = isSelected
          ? 0.65 + Math.sin(t * 6) * 0.15
          : 0.32;
        rig.highlightMat.color.set(isSelected ? '#D97B59' : '#FAF3E8');
      } else {
        const p1Hit = state.players[0].highlightedStationId === station.id;
        const p2Hit = state.players[1].highlightedStationId === station.id;
        if (p1Hit || p2Hit) {
          rig.highlightMesh.visible = true;
          const breathe = 0.42 + Math.sin(t * 5.2) * 0.16;
          rig.highlightMat.opacity = breathe;
          rig.highlightMat.color.set(
            p1Hit && p2Hit
              ? '#F2C166'
              : p1Hit
                ? state.players[0].apronColor
                : state.players[1].apronColor,
          );
        } else {
          rig.highlightMesh.visible = false;
        }
      }

      if (rig.progressSprite && rig.progressRing) {
        const busy = station.processDuration > 0 && station.progress < 1;
        rig.progressSprite.visible = busy;
        if (busy) {
          const ringColor = station.isWashing
            ? '#67AFC2'
            : station.kind === 'cold_bar' || station.kind === 'nursery_stand'
              ? '#5E9E7A'
              : station.kind === 'prep_board'
                ? '#78A84A'
                : '#D97B59';
          const showSweetSpot =
            station.kind === 'espresso' ||
            station.kind === 'cold_bar' ||
            station.kind === 'dough_bench' ||
            station.kind === 'prep_board' ||
            station.kind === 'nursery_stand';
          const inSweetSpot =
            showSweetSpot &&
            station.progress >= SWEET_SPOT.min &&
            station.progress <= SWEET_SPOT.max;
          rig.progressRing.draw(
            station.progress,
            ringColor,
            showSweetSpot,
            inSweetSpot,
          );
        }
      }

      if (rig.grinderBody) {
        const grinding = station.processDuration > 0 && station.progress < 1;
        rig.grinderBody.rotation.z = grinding ? Math.sin(t * 42) * 0.045 : 0;
      }

      if (rig.steamProgressSprite && rig.steamProgressRing) {
        const steaming = station.steamDuration > 0 && station.steamProgress < 1;
        rig.steamProgressSprite.visible = steaming;
        if (steaming) {
          rig.steamProgressRing.draw(station.steamProgress, '#5E8C7A');
        }
      }

      if (rig.steamPitcherGroup) {
        const steaming =
          (station.steamDuration > 0 && station.steamProgress < 1) ||
          (station.processDuration > 0 &&
            station.progress < 1 &&
            station.processingOutput === 'latte_cup');
        // Physically lift the sculpted stainless pitcher onto the curved steam wand tip while steaming!
        const targetPitcherY = steaming ? 1.26 : 1.05;
        rig.steamPitcherGroup.position.y +=
          (targetPitcherY - rig.steamPitcherGroup.position.y) * 0.18;
        rig.steamPitcherGroup.rotation.z = steaming ? Math.sin(t * 28) * 0.065 : 0;
      }
      if (rig.steamFoamCap) {
        rig.steamFoamCap.visible = station.steamReady;
      }
      if (rig.portafilterPivot) {
        const brewing =
          station.processDuration > 0 &&
          station.progress < 1 &&
          station.processingOutput === 'espresso_cup';
        // Smoothly twist-lock portafilter into center during espresso extraction!
        const targetPfYaw = brewing ? 0 : -0.42;
        rig.portafilterPivot.rotation.y +=
          (targetPfYaw - rig.portafilterPivot.rotation.y) * 0.2;
      }
      if (rig.espressoStream) {
        const brewing =
          station.processDuration > 0 &&
          station.progress < 1 &&
          station.processingOutput === 'espresso_cup';
        rig.espressoStream.visible = brewing;
        if (brewing) {
          rig.espressoStream.scale.set(
            0.92 + Math.sin(t * 28) * 0.12,
            1,
            0.92 + Math.cos(t * 28) * 0.12,
          );
        }
        if (rig.brewingCupGroup && rig.brewingLiquid) {
          rig.brewingCupGroup.visible = brewing;
          if (brewing) {
            // Physically fill the porcelain cup from bottom to rim as espresso brews!
            rig.brewingLiquid.position.y = 0.035 + station.progress * 0.125;
          }
        }
      }
      if (rig.ovenDoorPivot) {
        // Swing glass oven door gently open when fresh baked goods are waiting, shut tightly while baking!
        const targetAngle = station.item ? -1.15 : 0;
        rig.ovenDoorPivot.rotation.y +=
          (targetAngle - rig.ovenDoorPivot.rotation.y) * 0.14;
      }
      if (rig.ovenBakingTray) {
        const baking = station.processDuration > 0 && station.progress < 1;
        rig.ovenBakingTray.visible = baking;
        if (baking) {
          rig.ovenBakingTray.scale.y = 0.85 + station.progress * 0.55; // Pastries visibly rise!
        }
      }
      if (rig.matchaWhisk) {
        const whisking =
          station.processDuration > 0 &&
          station.progress < 1 &&
          station.processingOutput === 'iced_matcha';
        if (whisking) {
          rig.matchaWhisk.rotation.y = t * 18;
          rig.matchaWhisk.position.y = 1.24 + Math.sin(t * 24) * 0.03;
        } else {
          rig.matchaWhisk.rotation.y = 0;
          rig.matchaWhisk.position.y = 1.26;
        }
      }
      if (rig.prepKnife) {
        const slicing = station.processDuration > 0 && station.progress < 1;
        if (slicing) {
          // Rhythmic chef's knife chop across the cutting board!
          rig.prepKnife.position.y = 1.21 + Math.abs(Math.sin(t * 16)) * 0.12;
          rig.prepKnife.rotation.z = Math.sin(t * 16) * 0.28;
        } else {
          rig.prepKnife.position.y = 1.17;
          rig.prepKnife.rotation.z = 0;
        }
      }

      if (rig.flowersGroup) {
        rig.flowersGroup.visible = station.isActive;
      }
      if (rig.waterDisc) {
        rig.waterDisc.position.y = station.isActive ? 0.31 : 0.24;
      }
      if (rig.waterRipple) {
        rig.waterRipple.visible = station.isActive;
        if (station.isActive) {
          const rs = 0.88 + Math.sin(t * 3.2) * 0.14;
          rig.waterRipple.scale.set(rs, rs, 1);
        }
      }
      if (rig.signBoardMat && rig.lastActiveState !== station.isActive) {
        rig.signBoardMat.map = station.isActive
          ? this.openSignTexOpen
          : this.openSignTexClosed;
        rig.signBoardMat.needsUpdate = true;
        rig.lastActiveState = station.isActive;
      }

      const seatedParty =
        station.kind === 'picnic_table' ? this.seatedPartyByTable.get(station.id) : undefined;
      if (rig.tableSpreadAnchor && seatedParty) {
        this.syncItemMesh(rig, null);
        this.syncTableSpread(rig, seatedParty.tableItems);
      } else {
        if (rig.tableSpreadAnchor && rig.currentTableSpreadKey) {
          this.syncTableSpread(rig, []);
        }
        this.syncItemMesh(rig, station.item);
      }
      if (rig.displayAnchor) {
        this.syncDisplayStock(rig, station.displayStock);
      }
    }

    // Remove & dispose any runtime-added stations that were cleared (e.g. Reset Save removes table_4)
    for (const id of this.stationRigs.keys()) {
      if (!this.activeStationIds.has(id)) {
        this.removeStationRig(id);
      }
    }

    // 2. Update 2 Players with cheerful walk bob & visible carried items
    for (let i = 0; i < state.players.length; i += 1) {
      const player = state.players[i];
      const rig = this.playerRigs[i];
      if (!rig) continue;

      const onDeck =
        player.x >= CART_BOUNDS.x - 10 &&
        player.x <= CART_BOUNDS.x + CART_BOUNDS.w + 10 &&
        player.y >= CART_BOUNDS.y - 10 &&
        player.y <= CART_BOUNDS.y + CART_BOUNDS.h + 10;

      rig.root.position.set(toX(player.x), onDeck ? 0.22 : 0, toZ(player.y));
      rig.bodyGroup.rotation.y = Math.atan2(player.facingX, player.facingY);

      const bob = player.moving ? Math.abs(Math.sin(player.walkCycle)) * 0.065 : 0;
      const bounce = player.interactBounce * 0.08;
      rig.bodyGroup.position.y = bob + bounce;
      this.characterFactory.animatePose(rig.human, {
        walkCycle: player.walkCycle,
        isMoving: player.moving,
        isCarrying: Boolean(player.heldItem),
      });

      this.syncItemMesh(rig, player.heldItem);
    }

    // 3. Sync 3D Customers, Party Companions (Adults & Kids), Multi-Item Party Bubbles & Bench Seating
    this.activeCustomerIds.clear();
    this.activeCompanionIds.clear();
    for (const customer of state.customers) {
      this.activeCustomerIds.add(customer.id);
      let rig = this.customerRigs.get(customer.id);
      if (!rig) {
        rig = this.createCustomerRig(customer);
        this.customerRigs.set(customer.id, rig);
      }

      const isSeated = customer.phase === 'enjoying';
      const isWalking =
        customer.phase === 'walking_to_counter' ||
        customer.phase === 'walking_to_table' ||
        customer.phase === 'leaving';

      const nodTimer = customer.serveNodTimer ?? 0;
      const happyHop = nodTimer > 0 ? Math.abs(Math.sin(nodTimer * Math.PI * 2.4)) * 0.16 : 0;
      const happyNod = nodTimer > 0 ? Math.sin(nodTimer * Math.PI * 4) * 0.14 : 0;

      // Seated guests keep root grounded at y = 0 (no floating shadow!) and sit flush on 0.53m wooden bench!
      rig.root.position.set(toX(customer.x), 0, toZ(customer.y));
      rig.bodyGroup.rotation.y = Math.atan2(customer.facingX, customer.facingY);
      rig.bodyGroup.rotation.x = happyNod;
      rig.bodyGroup.rotation.z = isSeated ? Math.sin(t * 1.6 + customer.id) * 0.025 : 0;
      rig.bodyGroup.position.y =
        (isSeated ? -0.06 : isWalking ? Math.abs(Math.sin(customer.walkCycle)) * 0.06 : 0) +
        happyHop;
      this.characterFactory.animatePose(rig.human, {
        walkCycle: customer.walkCycle,
        isMoving: isWalking,
        isSeated,
        isCarrying: Boolean(customer.carriedItem),
      });

      this.syncItemMesh(rig, customer.carriedItem);

      const fpActive =
        state.settings.cameraMode === 'first_person' && !state.decorMode;
      if (customer.phase === 'waiting_at_counter') {
        if (fpActive) {
          // In First-Person POV, show the customer's next requested item icon floating cleanly above their head across the window!
          const nextEntry =
            customer.orderItems.find((e) => !e.done) ?? customer.orderItems[0];
          const bubbleKey = nextEntry ? nextEntry.item : customer.order;
          rig.bubbleSprite.visible = true;
          rig.bubbleSprite.scale.set(0.95, 0.84, 1);
          rig.bubbleSprite.position.y = 2.04 + Math.sin(t * 2.6 + customer.id) * 0.04;
          if (rig.currentBubbleKey !== bubbleKey) {
            rig.bubbleMat.map = this.orderBubbleTextures[bubbleKey];
            rig.bubbleMat.needsUpdate = true;
            rig.currentBubbleKey = bubbleKey;
          }
        } else {
          // In Isometric mode, counter order bubbles are rendered as razor-sharp DOM overlays in CustomerOrderBubbles.tsx!
          rig.bubbleSprite.visible = false;
        }
      } else if (customer.phase === 'enjoying') {
        rig.bubbleSprite.visible = true;
        rig.bubbleSprite.scale.set(1.42, 1.25, 1);
        rig.bubbleSprite.position.y = 2.18 + Math.sin(t * 2.4 + customer.id) * 0.05;
        if (rig.currentBubbleKey !== 'happy') {
          rig.bubbleMat.map = this.orderBubbleTextures.happy;
          rig.bubbleMat.needsUpdate = true;
          rig.currentBubbleKey = 'happy';
        }
      } else if (customer.phase === 'leaving' && customer.politeDeparted) {
        rig.bubbleSprite.visible = true;
        rig.bubbleSprite.scale.set(1.65, 1.45, 1);
        rig.bubbleSprite.position.y = 2.32;
        if (rig.currentBubbleKey !== 'polite_bye') {
          rig.bubbleMat.map = this.politeByeTex;
          rig.bubbleMat.needsUpdate = true;
          rig.currentBubbleKey = 'polite_bye';
        }
      } else {
        rig.bubbleSprite.visible = false;
      }

      // Sync Couple Partner & Family Kids!
      for (const comp of customer.companions) {
        this.activeCompanionIds.add(comp.id);
        let cRig = this.companionRigs.get(comp.id);
        if (!cRig) {
          cRig = this.createCompanionRig(comp);
          this.companionRigs.set(comp.id, cRig);
        }

        const compSeated = isSeated && comp.path.length === 0;
        const compMoving = !compSeated && (isWalking || comp.path.length > 0);
        cRig.root.position.set(toX(comp.x), 0, toZ(comp.y));
        cRig.bodyGroup.rotation.y = Math.atan2(comp.facingX, comp.facingY);
        cRig.bodyGroup.rotation.z = compSeated
          ? Math.sin(t * 1.9 + comp.id) * 0.028
          : 0;
        cRig.bodyGroup.position.y = compSeated
          ? comp.isChild
            ? 0.13
            : -0.06
          : compMoving
            ? Math.abs(Math.sin(comp.walkCycle)) * 0.06
            : 0;
        this.characterFactory.animatePose(cRig.human, {
          walkCycle: comp.walkCycle,
          isMoving: compMoving,
          isSeated: compSeated,
          isCarrying: Boolean(comp.carriedItem),
        });

        this.syncItemMesh(cRig, comp.carriedItem);
      }
    }

    for (const id of this.customerRigs.keys()) {
      if (!this.activeCustomerIds.has(id)) {
        this.removeCustomerRig(id);
      }
    }
    for (const id of this.companionRigs.keys()) {
      if (!this.activeCompanionIds.has(id)) {
        this.removeCompanionRig(id);
      }
    }

    // 4. Sync Cute 3D Dog Companions
    this.activeDogIds.clear();
    for (const dog of state.dogs) {
      this.activeDogIds.add(dog.id);
      let rig = this.dogRigs.get(dog.id);
      if (!rig) {
        rig = this.createDogRig(dog);
        this.dogRigs.set(dog.id, rig);
      }

      rig.root.position.set(toX(dog.x), 0, toZ(dog.y));
      rig.bodyGroup.rotation.y = Math.atan2(dog.facingX, dog.facingY);
      const trotBob = Math.abs(Math.sin(dog.walkCycle)) * 0.08;
      rig.bodyGroup.position.y = trotBob + dog.petBounce * 0.18;
      rig.tailPivot.rotation.z = Math.sin(dog.tailWag) * 0.55;

      const highlighted =
        state.players[0].highlightedDogId === dog.id ||
        state.players[1].highlightedDogId === dog.id;
      rig.highlightRing.visible = highlighted;
    }

    for (const id of this.dogRigs.keys()) {
      if (!this.activeDogIds.has(id)) {
        this.removeDogRig(id);
      }
    }

    // 4.2 Sync Optional Autonomous 3D Busboy Helper ("Nadav")
    if (state.busboy) {
      if (!this.busboyRig) {
        this.busboyRig = this.createBusboyRig();
      }
      const b = state.busboy;
      const onDeck =
        b.x >= CART_BOUNDS.x - 10 &&
        b.x <= CART_BOUNDS.x + CART_BOUNDS.w + 10 &&
        b.y >= CART_BOUNDS.y - 10 &&
        b.y <= CART_BOUNDS.y + CART_BOUNDS.h + 10;
      const isMoving =
        b.phase === 'walking_to_table' ||
        b.phase === 'carrying_to_sink' ||
        b.phase === 'returning_home';
      this.busboyRig.root.position.set(toX(b.x), onDeck ? 0.22 : 0, toZ(b.y));
      this.busboyRig.bodyGroup.rotation.y = Math.atan2(b.facingX, b.facingY);
      this.busboyRig.bodyGroup.position.y = isMoving
        ? Math.abs(Math.sin(b.walkCycle)) * 0.06
        : b.phase === 'washing'
          ? Math.abs(Math.sin(t * 9)) * 0.04
          : 0;
      this.characterFactory.animatePose(this.busboyRig.human, {
        walkCycle: b.walkCycle,
        isMoving,
        isCarrying: Boolean(b.heldItem),
      });
      this.syncItemMesh(this.busboyRig, b.heldItem);
    } else if (this.busboyRig) {
      this.removeBusboyRig();
    }

    // 4.3 Sync Wipeable Coffee Spills
    this.activeSpillIds.clear();
    for (const spill of state.spills) {
      this.activeSpillIds.add(spill.id);
      let rig = this.spillRigs.get(spill.id);
      if (!rig) {
        rig = this.createSpillRig(spill);
        this.spillRigs.set(spill.id, rig);
      }
      const highlighted =
        state.players[0].highlightedSpillId === spill.id ||
        state.players[1].highlightedSpillId === spill.id;
      rig.ringMesh.visible = highlighted;
      if (highlighted) {
        const pulse = 0.96 + Math.sin(t * 7) * 0.08;
        rig.ringMesh.scale.set(pulse, pulse, 1);
      }
    }
    for (const id of this.spillRigs.keys()) {
      if (!this.activeSpillIds.has(id)) {
        this.removeSpillRig(id);
      }
    }

    // 4.5 Sync Purchased 3D Yard Decor Props
    this.activePropIds.clear();
    for (const prop of state.yardProps) {
      this.activePropIds.add(prop.id);
      let rig = this.propRigs.get(prop.id);
      if (!rig) {
        rig = this.createPropRig(prop);
        this.propRigs.set(prop.id, rig);
      }

      rig.root.position.set(
        toX(prop.x + prop.w * 0.5),
        0,
        toZ(prop.y + prop.h * 0.5),
      );

      if (rig.lanternMat) {
        rig.lanternMat.emissiveIntensity = state.garlandsOn
          ? 1.9 + Math.sin(t * 3.0) * 0.25
          : 0.15;
      }

      if (state.decorMode) {
        const isSelected = state.selectedDecorId === prop.id;
        rig.highlightMesh.visible = true;
        rig.highlightMat.opacity = isSelected
          ? 0.65 + Math.sin(t * 6) * 0.15
          : 0.32;
        rig.highlightMat.color.set(isSelected ? '#D97B59' : '#FAF3E8');
      } else {
        rig.highlightMesh.visible = false;
      }
    }
    for (const id of this.propRigs.keys()) {
      if (!this.activePropIds.has(id)) {
        this.removePropRig(id);
      }
    }

    // 5. Ambient animations
    if (this.ovenLight) {
      this.ovenLight.intensity = 2.2 + Math.sin(t * 7.5) * 0.35;
    }
    for (const tree of this.treeCanopies) {
      tree.group.rotation.z = Math.sin(t * 1.15 + tree.phase) * 0.032;
    }

    // 6. Sync 3D particle pool (zero per-frame allocations)
    const count = Math.min(state.particles.length, MAX_PARTICLES);
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      const slot = this.particleSlots[i];
      if (i >= count) {
        slot.mesh.visible = false;
        continue;
      }

      const p = state.particles[i];
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      slot.mesh.visible = true;

      if (p.kind === 'leaf') {
        slot.mesh.geometry = this.particleGeoms.leaf;
      } else if (p.kind === 'sparkle' || p.kind === 'heart') {
        slot.mesh.geometry = this.particleGeoms.sparkle;
      } else {
        slot.mesh.geometry = this.particleGeoms.sphere;
      }

      const riseY =
        p.kind === 'leaf'
          ? 2.2 + Math.sin(t * 2 + p.id) * 0.35
          : 1.45 + (1 - alpha) * 1.5;

      slot.mesh.position.set(toX(p.x), riseY, toZ(p.y));
      slot.mesh.rotation.set(p.rotation, p.rotation * 0.7, 0);
      const s = Math.max(
        0.45,
        (p.size / 9) * (p.kind === 'steam' ? 1.3 - alpha * 0.4 : 1),
      );
      slot.mesh.scale.setScalar(s);

      slot.mat.color.set(p.color);
      slot.mat.opacity = alpha * (p.kind === 'steam' ? 0.5 : 0.88);
    }

    // 7. Render either Dual-Camera First-Person Split-Screen OR 3/4 Isometric Diorama!
    const isFirstPerson =
      state.settings.cameraMode === 'first_person' && !state.decorMode;

    if (isFirstPerson) {
      const w = Math.max(1, this.viewWidth);
      const h = Math.max(1, this.viewHeight);
      const isHorizontal = state.settings.splitLayout === 'horizontal';
      const halfW = Math.floor(w * 0.5);
      const halfH = Math.floor(h * 0.5);

      const viewports: [
        { x: number; y: number; w: number; h: number },
        { x: number; y: number; w: number; h: number },
      ] = isHorizontal
        ? [
            { x: 0, y: halfH, w, h: h - halfH }, // P1 Top half
            { x: 0, y: 0, w, h: halfH }, // P2 Bottom half
          ]
        : [
            { x: 0, y: 0, w: halfW, h }, // P1 Left half
            { x: halfW, y: 0, w: w - halfW, h }, // P2 Right half
          ];

      const targetFov = isHorizontal ? 62 : 72;
      this.renderer.setScissorTest(true);
      this.renderer.autoClear = false;
      this.renderer.shadowMap.autoUpdate = false;

      for (let i = 0; i < 2; i += 1) {
        const player = state.players[i];
        const vp = viewports[i];
        const cam = this.fpCameras[i];
        const vm = this.fpViewmodels[i];

        const aspect = vp.w / Math.max(1, vp.h);
        if (Math.abs(cam.aspect - aspect) > 0.001 || cam.fov !== targetFov) {
          cam.aspect = aspect;
          cam.fov = targetFov;
          cam.updateProjectionMatrix();
        }
        if (Math.abs(vm.camera.aspect - aspect) > 0.001) {
          vm.camera.aspect = aspect;
          vm.camera.updateProjectionMatrix();
        }

        const onDeck =
          player.x >= CART_BOUNDS.x - 10 &&
          player.x <= CART_BOUNDS.x + CART_BOUNDS.w + 10 &&
          player.y >= CART_BOUNDS.y - 10 &&
          player.y <= CART_BOUNDS.y + CART_BOUNDS.h + 10;

        const eyeX = toX(player.x);
        const eyeZ = toZ(player.y);
        // Natural human eye height (1.67m on deck -> clear eye-to-eye contact with standing customers across counter!)
        const breath = Math.sin(t * 2.1 + i * 1.4) * 0.012;
        const eyeY = (onDeck ? 0.22 : 0) + 1.45 + breath;

        const cosPitch = Math.cos(player.pitch);
        const dirX = Math.sin(player.yaw) * cosPitch;
        const dirY = Math.sin(player.pitch);
        const dirZ = Math.cos(player.yaw) * cosPitch;

        cam.position.set(eyeX, eyeY, eyeZ);
        cam.lookAt(eyeX + dirX * 4, eyeY + dirY * 4, eyeZ + dirZ * 4);

        // Single shadow map render per frame (P1 updates shadows, P2 reuses!)
        this.renderer.shadowMap.needsUpdate = i === 0;
        this.renderer.setViewport(vp.x, vp.y, vp.w, vp.h);
        this.renderer.setScissor(vp.x, vp.y, vp.w, vp.h);
        this.renderer.clear();
        this.renderer.render(this.scene, cam);

        // Render First-Person Barista Hands + Held Item with distinct physical gestures per action!
        this.syncItemMesh(vm, player.heldItem);
        const swayX = player.moving ? Math.sin(player.walkCycle * 0.5) * 0.018 : 0;
        const swayY = player.moving
          ? Math.abs(Math.cos(player.walkCycle * 0.5)) * 0.016
          : Math.sin(t * 2.2 + i) * 0.006;
        const b = player.interactBounce;
        const gesture = player.interactGesture ?? 'pickup';
        let gX = 0;
        let gY = 0;
        let gZ = 0;
        let gRotX = 0;
        let gRotZ = 0;

        if (b > 0) {
          if (gesture === 'serve') {
            // Warm forward handoff extension across the Serving Counter!
            const reach = Math.sin(b * Math.PI);
            gY = reach * 0.03;
            gZ = -reach * 0.14;
            gRotX = -reach * 0.18;
          } else if (gesture === 'chop') {
            // Rhythmic brisk chopping / dough pat motion!
            const chop = Math.sin(b * Math.PI * 3);
            gY = -Math.abs(chop) * 0.065;
            gZ = -b * 0.04;
            gRotX = -Math.abs(chop) * 0.32;
          } else if (gesture === 'brew') {
            // Portafilter twist-lock / steam valve reach!
            const twist = Math.sin(b * Math.PI);
            gZ = -twist * 0.08;
            gRotZ = twist * 0.28;
          } else if (gesture === 'wipe') {
            // Smooth side-to-side spill wiping sweep!
            gX = Math.sin(b * Math.PI * 2) * 0.11;
            gY = -b * 0.05;
            gZ = -b * 0.07;
          } else {
            const dip = b * 0.055;
            gY = -dip;
            gZ = -dip * 0.7;
            gRotX = -dip * 2.2;
          }
        }

        vm.handRig.position.set(swayX + gX, -swayY + gY, gZ);
        vm.handRig.rotation.set(gRotX, 0, gRotZ);
        vm.leftHand.visible = !player.heldItem;
        vm.rightHand.position.set(
          player.heldItem ? 0.16 : 0.21,
          player.heldItem ? -0.24 : -0.22,
          player.heldItem ? -0.54 : -0.46,
        );

        this.renderer.clearDepth();
        this.renderer.render(vm.scene, vm.camera);
      }

      this.renderer.setScissorTest(false);
      this.renderer.autoClear = true;
    } else {
      this.renderer.setScissorTest(false);
      this.renderer.autoClear = true;
      this.renderer.shadowMap.autoUpdate = true;
      this.renderer.setViewport(0, 0, this.viewWidth, this.viewHeight);
      // Leafy Corner Post-Processing (GTAO Contact Ambient Occlusion + subtle UnrealBloom + ACESFilmic Output!)
      this.composer.render();
    }
  }

  dispose(): void {
    for (const vm of this.fpViewmodels) {
      this.syncItemMesh(vm, null);
    }
    for (const id of [...this.stationRigs.keys()]) {
      this.removeStationRig(id);
    }
    for (const rig of this.playerRigs) {
      this.syncItemMesh(rig, null);
      for (const m of rig.human.ownedMaterials) m.dispose();
    }
    for (const id of [...this.customerRigs.keys()]) {
      this.removeCustomerRig(id);
    }
    for (const id of [...this.companionRigs.keys()]) {
      this.removeCompanionRig(id);
    }
    for (const id of [...this.dogRigs.keys()]) {
      this.removeDogRig(id);
    }
    this.removeBusboyRig();
    for (const id of [...this.spillRigs.keys()]) {
      this.removeSpillRig(id);
    }
    for (const id of [...this.propRigs.keys()]) {
      this.removePropRig(id);
    }
    this.assets.dispose();
    this.itemFactory.dispose();
    this.botanicalFactory.dispose();
    this.characterFactory.dispose();
    this.gtaoPass.dispose();
    this.bloomPass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
    this.composerTarget.dispose();
    this.envRenderTarget.dispose();
    for (const tex of this.textures) tex.dispose();
    for (const mat of this.materials) mat.dispose();
    for (const geom of this.geometries) geom.dispose();
    this.renderer.dispose();
  }
}
