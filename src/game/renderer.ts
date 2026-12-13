import * as THREE from 'three';
import { CART_BOUNDS, WORLD_HEIGHT, WORLD_WIDTH } from './config';
import {
  createAwningTexture,
  createGrassTexture,
  createGravelTexture,
  createOrderBubbleTexture,
  createProgressRingTexture,
  createSignTexture,
  createTerracottaTexture,
  createWoodTexture,
  type ProgressRingTexture,
} from './textures';
import type {
  CustomerState,
  GameState,
  HeldItem,
  ItemKind,
  MenuItemKind,
  PlayerState,
  StationState,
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
  highlightMesh: THREE.Mesh;
  highlightMat: THREE.MeshBasicMaterial;
  progressSprite?: THREE.Sprite;
  progressRing?: ProgressRingTexture;
  currentItemKey: string | null;
  currentDisplayKey: string;
  baseY: number;
  // Station-specific dynamic handles
  flowersGroup?: THREE.Group;
  waterDisc?: THREE.Mesh;
  signBoardMat?: THREE.MeshStandardMaterial;
  lastActiveState?: boolean;
}

interface PlayerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  heldAnchor: THREE.Group;
  currentItemKey: string | null;
}

interface CustomerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  bubbleSprite: THREE.Sprite;
  bubbleMat: THREE.SpriteMaterial;
  currentBubbleKey: MenuItemKind | 'happy' | null;
  ownedMaterials: THREE.Material[];
}

interface ParticleSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
}

/**
 * Stylized 3D Cozy Diorama renderer powered by Three.js.
 * Purely reads GameState — never mutates gameplay state.
 */
export class CrumbAndCupRenderer {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;

  private readonly textures: THREE.Texture[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];

  private readonly stationRigs = new Map<string, StationRig>();
  private readonly playerRigs: PlayerRig[] = [];
  private readonly customerRigs = new Map<number, CustomerRig>();
  private readonly activeCustomerIds = new Set<number>();
  private readonly particleSlots: ParticleSlot[] = [];
  private readonly garlandBulbs: THREE.MeshStandardMaterial[] = [];
  private readonly treeCanopies: { group: THREE.Group; phase: number }[] = [];

  private ovenLight: THREE.PointLight | null = null;
  private openSignTexOpen: THREE.CanvasTexture;
  private openSignTexClosed: THREE.CanvasTexture;
  private readonly orderBubbleTextures: Record<MenuItemKind | 'happy', THREE.CanvasTexture>;

  // Shared materials & geometries for zero-allocation updates
  private readonly itemMaterials: Record<string, THREE.MeshStandardMaterial> = {};
  private readonly warmAuraMat: THREE.MeshBasicMaterial;
  private readonly customerGeoms: {
    torso: THREE.CylinderGeometry;
    head: THREE.SphereGeometry;
    hair: THREE.SphereGeometry;
    eye: THREE.SphereGeometry;
    arm: THREE.CapsuleGeometry;
    shoe: THREE.SphereGeometry;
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
    this.scene.background = new THREE.Color('#CFE2C9');
    this.scene.fog = new THREE.Fog('#CFE2C9', 40, 74);

    this.camera = new THREE.PerspectiveCamera(31, 16 / 10, 0.5, 140);
    this.camera.position.set(0, 21.8, 22.8);
    this.camera.lookAt(0, 0.35, 0.35);

    this.openSignTexOpen = this.trackTex(
      createSignTexture('OPEN', '#4A755E', '#FFFBF2', 'Coffee & Bakes'),
    );
    this.openSignTexClosed = this.trackTex(
      createSignTexture('CLOSED', '#A65239', '#FFFBF2', 'See you soon!'),
    );

    this.orderBubbleTextures = {
      espresso_cup: this.trackTex(createOrderBubbleTexture('espresso_cup')),
      latte_cup: this.trackTex(createOrderBubbleTexture('latte_cup')),
      croissant: this.trackTex(createOrderBubbleTexture('croissant')),
      sourdough_loaf: this.trackTex(createOrderBubbleTexture('sourdough_loaf')),
      happy: this.trackTex(createOrderBubbleTexture('happy')),
    };

    this.warmAuraMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#F5BA58',
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );

    this.customerGeoms = {
      torso: this.trackGeom(new THREE.CylinderGeometry(0.26, 0.34, 0.66, 14)),
      head: this.trackGeom(new THREE.SphereGeometry(0.34, 16, 14)),
      hair: this.trackGeom(
        new THREE.SphereGeometry(0.355, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      ),
      eye: this.trackGeom(new THREE.SphereGeometry(0.042, 8, 8)),
      arm: this.trackGeom(new THREE.CapsuleGeometry(0.09, 0.22, 6, 8)),
      shoe: this.trackGeom(new THREE.SphereGeometry(0.13, 8, 8)),
    };

    this.particleGeoms = {
      sphere: this.trackGeom(new THREE.SphereGeometry(0.16, 10, 10)),
      leaf: this.trackGeom(new THREE.BoxGeometry(0.24, 0.04, 0.13)),
      sparkle: this.trackGeom(new THREE.OctahedronGeometry(0.14, 0)),
    };

    this.initSharedItemMaterials();
    this.buildLighting();
    this.buildGroundAndYard();
    this.buildUnifiedCoffeeCart();
    this.buildPerimeterTreesAndGarlands();
    this.buildStations(initialState.stations);
    this.buildPlayers(initialState.players);
    this.buildParticlePool();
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
      new THREE.MeshStandardMaterial({ color: '#E2A052', roughness: 0.58 }),
    );
    this.itemMaterials.sourdough = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#C6854B', roughness: 0.72 }),
    );
    this.itemMaterials.flour = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#FAF2E4', roughness: 0.9 }),
    );
    this.itemMaterials.eye = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#2F1F18', roughness: 0.3 }),
    );
  }

  private buildLighting(): void {
    const hemi = new THREE.HemisphereLight('#FFF7E8', '#7C9B6E', 0.9);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF0D4', 1.55);
    sun.position.set(14, 24, 13);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 65;
    sun.shadow.camera.left = -21;
    sun.shadow.camera.right = 21;
    sun.shadow.camera.top = 16;
    sun.shadow.camera.bottom = -16;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3.2;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight('#FFE5C8', 0.36);
    fill.position.set(-14, 11, -10);
    this.scene.add(fill);
  }

  private buildGroundAndYard(): void {
    const grassTex = this.trackTex(createGrassTexture());
    const gravelTex = this.trackTex(createGravelTexture());
    const fenceWoodTex = this.trackTex(createWoodTexture('#C59567', '#9A6C41', 4));

    const lawn = new THREE.Mesh(
      this.trackGeom(new THREE.PlaneGeometry(66, 48)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94 })),
    );
    lawn.rotation.x = -Math.PI * 0.5;
    lawn.receiveShadow = true;
    this.scene.add(lawn);

    const gravelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 0.92 }),
    );
    const gravelBorderMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#D3BF9F', roughness: 0.95 }),
    );

    const addGravelPad = (cx: number, cz: number, w: number, d: number, y = 0.015) => {
      const border = new THREE.Mesh(
        this.trackGeom(new THREE.BoxGeometry(w + 0.35, 0.04, d + 0.35)),
        gravelBorderMat,
      );
      border.position.set(cx, y - 0.005, cz);
      border.receiveShadow = true;
      this.scene.add(border);

      const pad = new THREE.Mesh(
        this.trackGeom(new THREE.BoxGeometry(w, 0.05, d)),
        gravelMat,
      );
      pad.position.set(cx, y, cz);
      pad.receiveShadow = true;
      this.scene.add(pad);
    };

    addGravelPad(0, -3.2, 23.6, 8.2);
    addGravelPad(0, 2.2, 8.6, 4.4);

    const stoneGeom = this.trackGeom(new THREE.CylinderGeometry(0.75, 0.82, 0.08, 16));
    const stonePositions: [number, number, number][] = [
      [-5.4, 0.03, 2.1],
      [-7.2, 0.03, 2.8],
      [5.4, 0.03, 2.1],
      [7.2, 0.03, 2.8],
      [0, 0.03, 5.4],
    ];
    for (const [sx, sy, sz] of stonePositions) {
      const stone = new THREE.Mesh(stoneGeom, gravelMat);
      stone.position.set(sx, sy, sz);
      stone.scale.set(1.15, 1, 0.72);
      stone.receiveShadow = true;
      this.scene.add(stone);
    }

    const fenceMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: fenceWoodTex, roughness: 0.8 }),
    );
    const postGeom = this.trackGeom(new THREE.BoxGeometry(0.28, 1.15, 0.28));
    const northZ = -8.4;

    for (const ry of [0.35, 0.82]) {
      const rail = new THREE.Mesh(
        this.trackGeom(new THREE.BoxGeometry(30.4, 0.14, 0.12)),
        fenceMat,
      );
      rail.position.set(0, ry, northZ);
      rail.castShadow = true;
      rail.receiveShadow = true;
      this.scene.add(rail);
    }
    for (let x = -15; x <= 15; x += 2.5) {
      const post = new THREE.Mesh(postGeom, fenceMat);
      post.position.set(x, 0.56, northZ);
      post.castShadow = true;
      post.receiveShadow = true;
      this.scene.add(post);
    }
  }

  private buildUnifiedCoffeeCart(): void {
    const cartGroup = new THREE.Group();
    const cx = toX(CART_BOUNDS.x + CART_BOUNDS.w * 0.5);
    const cz = toZ(CART_BOUNDS.y + CART_BOUNDS.h * 0.5);
    const cw = toSize(CART_BOUNDS.w);
    const cd = toSize(CART_BOUNDS.h);

    const oakTex = this.trackTex(createWoodTexture('#CFA06F', '#A37447', 8));
    const darkOakTex = this.trackTex(createWoodTexture('#9C6E45', '#744E2D', 5));
    const awningTex = this.trackTex(createAwningTexture());
    const signTex = this.trackTex(
      createSignTexture('Crumb & Cup', '#3E2B22', '#FAF2E6', 'Coffee Cart & Bakery'),
    );

    const oakMat = this.trackMat(new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.74 }));
    const darkOakMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: darkOakTex, roughness: 0.78 }),
    );
    const creamMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#F8EFE1', roughness: 0.72 }),
    );
    const awningMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: awningTex,
        roughness: 0.86,
        side: THREE.DoubleSide,
      }),
    );

    const deck = new THREE.Mesh(
      this.trackGeom(new THREE.BoxGeometry(cw + 0.5, 0.22, cd + 0.4)),
      oakMat,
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
      this.trackGeom(new THREE.BoxGeometry(cw + 0.3, 1.15, 0.24)),
      oakMat,
    );
    backWainscot.position.set(cx, 0.78, backZ);
    backWainscot.castShadow = true;
    backWainscot.receiveShadow = true;
    cartGroup.add(backWainscot);

    const backUpper = new THREE.Mesh(
      this.trackGeom(new THREE.BoxGeometry(cw + 0.3, 1.55, 0.22)),
      creamMat,
    );
    backUpper.position.set(cx, 2.12, backZ);
    backUpper.castShadow = true;
    backUpper.receiveShadow = true;
    cartGroup.add(backUpper);

    const backShelf = new THREE.Mesh(
      this.trackGeom(new THREE.BoxGeometry(5.6, 0.1, 0.36)),
      darkOakMat,
    );
    backShelf.position.set(cx - 3.6, 2.25, backZ + 0.22);
    backShelf.castShadow = true;
    cartGroup.add(backShelf);

    const jarGeom = this.trackGeom(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 12));
    for (let i = 0; i < 4; i += 1) {
      const jar = new THREE.Mesh(
        jarGeom,
        i % 2 === 0 ? this.itemMaterials.ceramic : this.itemMaterials.beans,
      );
      jar.position.set(cx - 5.2 + i * 1.05, 2.47, backZ + 0.22);
      jar.castShadow = true;
      cartGroup.add(jar);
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

    const wheelGeom = this.trackGeom(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 18));
    wheelGeom.rotateZ(Math.PI * 0.5);
    for (const wx of [cx - cw * 0.5 - 0.34, cx + cw * 0.5 + 0.34]) {
      const wheel = new THREE.Mesh(wheelGeom, darkOakMat);
      wheel.position.set(wx, 0.45, cz - 0.8);
      wheel.castShadow = true;
      cartGroup.add(wheel);
    }

    this.scene.add(cartGroup);
  }

  private buildPerimeterTreesAndGarlands(): void {
    const trunkMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#7D583B', roughness: 0.9 }),
    );
    const leafMats = [
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#6E9560', roughness: 0.85 })),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#83AA70', roughness: 0.85 })),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#5A7F50', roughness: 0.88 })),
    ];

    const addTree = (x: number, z: number, scale: number, phase: number) => {
      const tree = new THREE.Group();
      tree.position.set(x, 0, z);

      const trunk = new THREE.Mesh(
        this.trackGeom(new THREE.CylinderGeometry(0.24 * scale, 0.36 * scale, 2.2 * scale, 10)),
        trunkMat,
      );
      trunk.position.y = 1.1 * scale;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      tree.add(trunk);

      const canopy = new THREE.Group();
      canopy.position.y = 2.45 * scale;
      const puffs: [number, number, number, number, number][] = [
        [0, 0.4, 0, 1.35, 0],
        [-0.75, 0.05, 0.35, 1.0, 1],
        [0.75, 0.1, -0.25, 1.05, 2],
        [0.15, 0.15, 0.72, 0.95, 1],
        [-0.2, 0.85, -0.2, 0.9, 0],
      ];
      for (const [px, py, pz, r, mi] of puffs) {
        const puff = new THREE.Mesh(
          this.trackGeom(new THREE.IcosahedronGeometry(r * scale, 2)),
          leafMats[mi],
        );
        puff.position.set(px * scale, py * scale, pz * scale);
        puff.castShadow = true;
        puff.receiveShadow = true;
        canopy.add(puff);
      }

      tree.add(canopy);
      this.scene.add(tree);
      this.treeCanopies.push({ group: canopy, phase });
    };

    addTree(-13.8, -6.2, 1.15, 0);
    addTree(14.0, -5.8, 1.2, 1.3);
    addTree(-14.6, 5.2, 1.05, 2.4);
    addTree(14.8, 5.4, 1.12, 3.7);
    addTree(-11.2, -8.2, 0.88, 4.9);
    addTree(11.4, -8.1, 0.92, 5.6);

    const clayMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.trackTex(createTerracottaTexture()),
        roughness: 0.78,
      }),
    );
    const potCoords: [number, number][] = [
      [-10.4, -4.6],
      [11.4, -5.0],
      [-12.6, 1.8],
    ];
    for (const [px, pz] of potCoords) {
      const pot = new THREE.Mesh(
        this.trackGeom(new THREE.CylinderGeometry(0.42, 0.3, 0.55, 14)),
        clayMat,
      );
      pot.position.set(px, 0.28, pz);
      pot.castShadow = true;
      pot.receiveShadow = true;
      this.scene.add(pot);

      const bush = new THREE.Mesh(
        this.trackGeom(new THREE.IcosahedronGeometry(0.52, 2)),
        leafMats[1],
      );
      bush.position.set(px, 0.78, pz);
      bush.castShadow = true;
      this.scene.add(bush);
    }

    const cartLeftCorner = new THREE.Vector3(toX(CART_BOUNDS.x), 2.95, toZ(CART_BOUNDS.y));
    const cartRightCorner = new THREE.Vector3(
      toX(CART_BOUNDS.x + CART_BOUNDS.w),
      2.95,
      toZ(CART_BOUNDS.y),
    );
    const leftTreeAnchor = new THREE.Vector3(-13.2, 3.2, -5.2);
    const rightTreeAnchor = new THREE.Vector3(13.4, 3.2, -5.0);

    this.addGarlandStrand(cartLeftCorner, leftTreeAnchor, 6);
    this.addGarlandStrand(cartRightCorner, rightTreeAnchor, 6);
  }

  private addGarlandStrand(
    start: THREE.Vector3,
    end: THREE.Vector3,
    bulbCount: number,
  ): void {
    const mid = start.clone().lerp(end, 0.5);
    mid.y -= 0.75;

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const cord = new THREE.Mesh(
      this.trackGeom(new THREE.TubeGeometry(curve, 18, 0.024, 6, false)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#3B2A22', roughness: 0.9 })),
    );
    this.scene.add(cord);

    const bulbGeom = this.trackGeom(new THREE.SphereGeometry(0.11, 10, 10));
    for (let i = 1; i <= bulbCount; i += 1) {
      const pt = curve.getPoint(i / (bulbCount + 1));
      const bulbMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FFF4D4',
          emissive: '#FFBE55',
          emissiveIntensity: 0.75,
          roughness: 0.3,
        }),
      );
      const bulb = new THREE.Mesh(bulbGeom, bulbMat);
      bulb.position.set(pt.x, pt.y - 0.1, pt.z);
      this.scene.add(bulb);
      this.garlandBulbs.push(bulbMat);
    }
  }

  private buildStations(stations: readonly StationState[]): void {
    const oakTex = this.trackTex(createWoodTexture('#CC9D6D', '#A37447', 5));
    const darkOakTex = this.trackTex(createWoodTexture('#9C6E45', '#744E2D', 4));
    const clayTex = this.trackTex(createTerracottaTexture());

    const oakMat = this.trackMat(new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.74 }));
    const darkOakMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: darkOakTex, roughness: 0.78 }),
    );
    const creamMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#FAF3E8', roughness: 0.6 }),
    );
    const marbleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#FDF9F2', roughness: 0.32 }),
    );
    const terracottaMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: clayTex, roughness: 0.76 }),
    );
    const chromeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#D8E0E2', metalness: 0.65, roughness: 0.25 }),
    );
    const brassMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#D4A55A', metalness: 0.55, roughness: 0.32 }),
    );
    const glassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#E8F7F7',
        transparent: true,
        opacity: 0.34,
        roughness: 0.12,
        metalness: 0.1,
        depthWrite: false,
      }),
    );

    const progressCapable = new Set([
      'grinder',
      'espresso',
      'frother',
      'dough_bench',
      'stone_oven',
      'sink',
    ]);

    for (const station of stations) {
      const root = new THREE.Group();
      const sx = toX(station.x + station.w * 0.5);
      const sz = toZ(station.y + station.h * 0.5);
      const sw = toSize(station.w);
      const sd = toSize(station.h);

      const isInsideCart =
        station.kind === 'grinder' ||
        station.kind === 'espresso' ||
        station.kind === 'frother' ||
        station.kind === 'dough_bench' ||
        station.kind === 'stone_oven' ||
        station.kind === 'sink' ||
        station.kind === 'counter' ||
        station.kind === 'display_case';

      const baseY = isInsideCart ? 0.22 : 0;
      root.position.set(sx, baseY, sz);

      const itemAnchor = new THREE.Group();
      itemAnchor.position.set(0, 1.15, 0);

      let displayAnchor: THREE.Group | undefined;
      let flowersGroup: THREE.Group | undefined;
      let waterDisc: THREE.Mesh | undefined;
      let signBoardMat: THREE.MeshStandardMaterial | undefined;
      let progressSprite: THREE.Sprite | undefined;
      let progressRing: ProgressRingTexture | undefined;

      const addCabinet = (h = 1.0, topMat: THREE.Material = marbleMat) => {
        const body = new THREE.Mesh(
          this.trackGeom(new THREE.BoxGeometry(sw * 0.96, h, sd * 0.92)),
          oakMat,
        );
        body.position.y = h * 0.5;
        body.castShadow = true;
        body.receiveShadow = true;
        root.add(body);

        const top = new THREE.Mesh(
          this.trackGeom(new THREE.BoxGeometry(sw, 0.1, sd)),
          topMat,
        );
        top.position.y = h + 0.04;
        top.castShadow = true;
        top.receiveShadow = true;
        root.add(top);
      };

      switch (station.kind) {
        case 'grinder': {
          addCabinet(0.95);
          const base = new THREE.Mesh(
            this.trackGeom(new THREE.BoxGeometry(0.75, 0.55, 0.65)),
            creamMat,
          );
          base.position.set(0, 1.32, 0);
          base.castShadow = true;
          root.add(base);

          const hopper = new THREE.Mesh(
            this.trackGeom(new THREE.CylinderGeometry(0.32, 0.18, 0.45, 14)),
            this.itemMaterials.beans,
          );
          hopper.position.set(0, 1.78, 0);
          hopper.castShadow = true;
          root.add(hopper);
          itemAnchor.position.set(0, 1.12, 0.52);
          break;
        }

        case 'espresso': {
          addCabinet(0.95);
          const chassis = new THREE.Mesh(
            this.trackGeom(new THREE.BoxGeometry(1.75, 0.85, 0.95)),
            terracottaMat,
          );
          chassis.position.set(0, 1.46, -0.08);
          chassis.castShadow = true;
          root.add(chassis);

          const tray = new THREE.Mesh(
            this.trackGeom(new THREE.BoxGeometry(1.5, 0.12, 0.42)),
            chromeMat,
          );
          tray.position.set(0, 1.1, 0.42);
          root.add(tray);

          for (const gx of [-0.42, 0.42]) {
            const head = new THREE.Mesh(
              this.trackGeom(new THREE.CylinderGeometry(0.14, 0.14, 0.18, 12)),
              brassMat,
            );
            head.position.set(gx, 1.42, 0.42);
            root.add(head);
          }
          itemAnchor.position.set(0, 1.18, 0.44);
          break;
        }

        case 'frother': {
          addCabinet(0.95);
          const steamer = new THREE.Mesh(
            this.trackGeom(new THREE.CylinderGeometry(0.28, 0.34, 0.68, 14)),
            creamMat,
          );
          steamer.position.set(-0.22, 1.38, -0.06);
          steamer.castShadow = true;
          root.add(steamer);

          const pitcher = new THREE.Mesh(
            this.trackGeom(new THREE.CylinderGeometry(0.18, 0.22, 0.42, 14)),
            chromeMat,
          );
          pitcher.position.set(0.35, 1.26, 0.12);
          pitcher.castShadow = true;
          root.add(pitcher);
          itemAnchor.position.set(0.35, 1.12, 0.46);
          break;
        }

        case 'dough_bench': {
          addCabinet(0.95, oakMat);
          const flourPatch = new THREE.Mesh(
            this.trackGeom(new THREE.CylinderGeometry(0.62, 0.65, 0.03, 16)),
            this.itemMaterials.flour,
          );
          flourPatch.position.set(-0.35, 1.06, 0);
          root.add(flourPatch);

          const roller = new THREE.Mesh(
            this.trackGeom(new THREE.CylinderGeometry(0.09, 0.09, 0.95, 12)),
            darkOakMat,
          );
          roller.rotation.z = Math.PI * 0.5;
          roller.position.set(0.55, 1.12, 0.12);
          roller.castShadow = true;
          root.add(roller);
          itemAnchor.position.set(-0.25, 1.12, 0.08);
          break;
        }

        case 'stone_oven': {
          addCabinet(0.88, darkOakMat);
          const dome = new THREE.Mesh(
            this.trackGeom(
              new THREE.SphereGeometry(1.05, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
            ),
            terracottaMat,
          );
          dome.scale.set(1.08, 0.92, 0.85);
          dome.position.set(0, 0.92, -0.05);
          dome.castShadow = true;
          dome.receiveShadow = true;
          root.add(dome);

          const hearth = new THREE.Mesh(
            this.trackGeom(new THREE.BoxGeometry(0.95, 0.46, 0.25)),
            this.trackMat(
              new THREE.MeshStandardMaterial({
                color: '#FF9A3C',
                emissive: '#FF7B24',
                emissiveIntensity: 1.65,
                roughness: 0.4,
              }),
            ),
          );
          hearth.position.set(0, 1.18, 0.66);
          root.add(hearth);

          const chimney = new THREE.Mesh(
            this.trackGeom(new THREE.CylinderGeometry(0.16, 0.2, 0.85, 10)),
            darkOakMat,
          );
          chimney.position.set(0, 2.02, -0.2);
          chimney.castShadow = true;
          root.add(chimney);

          const ovenLight = new THREE.PointLight('#FF9838', 2.4, 6.2, 1.6);
          ovenLight.position.set(0, 1.35, 1.05);
          root.add(ovenLight);
          this.ovenLight = ovenLight;

          itemAnchor.position.set(0, 1.1, 0.92);
          break;
        }

        case 'sink': {
          addCabinet(0.92, creamMat);
          const basin = new THREE.Mesh(
            this.trackGeom(new THREE.BoxGeometry(sw * 0.72, 0.08, sd * 0.62)),
            this.trackMat(
              new THREE.MeshStandardMaterial({
                color: '#88C8D8',
                roughness: 0.18,
                metalness: 0.05,
              }),
            ),
          );
          basin.position.set(0, 0.98, 0.04);
          root.add(basin);

          const faucet = new THREE.Mesh(
            this.trackGeom(new THREE.CylinderGeometry(0.05, 0.06, 0.42, 10)),
            brassMat,
          );
          faucet.position.set(0, 1.18, -0.45);
          root.add(faucet);
          itemAnchor.position.y = 1.08;
          break;
        }

        case 'counter': {
          addCabinet(1.0, marbleMat);
          itemAnchor.position.set(0, 1.12, 0);
          break;
        }

        case 'display_case': {
          addCabinet(0.95, oakMat);
          displayAnchor = new THREE.Group();
          displayAnchor.position.set(0, 1.05, 0);
          root.add(displayAnchor);

          const hood = new THREE.Mesh(
            this.trackGeom(new THREE.BoxGeometry(sw * 0.9, 0.72, sd * 0.82)),
            glassMat,
          );
          hood.position.set(0, 1.38, 0);
          root.add(hood);

          const topBar = new THREE.Mesh(
            this.trackGeom(new THREE.BoxGeometry(sw * 0.92, 0.07, sd * 0.84)),
            darkOakMat,
          );
          topBar.position.set(0, 1.75, 0);
          topBar.castShadow = true;
          root.add(topBar);
          itemAnchor.position.set(0, 1.16, 0);
          break;
        }

        case 'open_sign': {
          const legGeom = this.trackGeom(new THREE.BoxGeometry(0.1, 1.25, 0.1));
          for (const lx of [-0.52, 0.52]) {
            const leg = new THREE.Mesh(legGeom, darkOakMat);
            leg.position.set(lx, 0.62, 0);
            leg.castShadow = true;
            root.add(leg);
          }

          signBoardMat = this.trackMat(
            new THREE.MeshStandardMaterial({
              map: station.isActive ? this.openSignTexOpen : this.openSignTexClosed,
              roughness: 0.72,
            }),
          );
          const board = new THREE.Mesh(
            this.trackGeom(new THREE.BoxGeometry(1.16, 0.88, 0.14)),
            [darkOakMat, darkOakMat, darkOakMat, darkOakMat, signBoardMat, signBoardMat],
          );
          board.position.set(0, 0.78, 0);
          board.rotation.x = -0.14;
          board.castShadow = true;
          root.add(board);
          break;
        }

        case 'picnic_table': {
          const tableTop = new THREE.Mesh(
            this.trackGeom(new THREE.BoxGeometry(sw, 0.14, sd * 0.52)),
            oakMat,
          );
          tableTop.position.y = 0.88;
          tableTop.castShadow = true;
          tableTop.receiveShadow = true;
          root.add(tableTop);

          const runner = new THREE.Mesh(
            this.trackGeom(new THREE.BoxGeometry(1.05, 0.03, sd * 0.54)),
            creamMat,
          );
          runner.position.y = 0.96;
          runner.receiveShadow = true;
          root.add(runner);

          for (const bz of [-sd * 0.42, sd * 0.42]) {
            const bench = new THREE.Mesh(
              this.trackGeom(new THREE.BoxGeometry(sw * 0.86, 0.1, 0.42)),
              darkOakMat,
            );
            bench.position.set(0, 0.48, bz);
            bench.castShadow = true;
            bench.receiveShadow = true;
            root.add(bench);
          }

          const legGeom = this.trackGeom(new THREE.BoxGeometry(0.14, 0.88, 0.14));
          for (const lx of [-sw * 0.34, sw * 0.34]) {
            for (const lz of [-sd * 0.36, sd * 0.36]) {
              const leg = new THREE.Mesh(legGeom, darkOakMat);
              leg.position.set(lx, 0.44, lz);
              leg.castShadow = true;
              root.add(leg);
            }
          }
          itemAnchor.position.set(0, 1.0, 0);
          break;
        }

        case 'planter': {
          const box = new THREE.Mesh(
            this.trackGeom(new THREE.BoxGeometry(sw * 0.94, 0.7, sd * 0.86)),
            terracottaMat,
          );
          box.position.y = 0.35;
          box.castShadow = true;
          box.receiveShadow = true;
          root.add(box);

          const soil = new THREE.Mesh(
            this.trackGeom(new THREE.BoxGeometry(sw * 0.82, 0.1, sd * 0.72)),
            this.trackMat(new THREE.MeshStandardMaterial({ color: '#5A3E2D', roughness: 0.95 })),
          );
          soil.position.y = 0.68;
          root.add(soil);

          const foliageMat = this.trackMat(
            new THREE.MeshStandardMaterial({ color: '#6E9B5D', roughness: 0.85 }),
          );
          for (const [fx, fz, r] of [
            [-0.72, 0, 0.44],
            [0, -0.08, 0.52],
            [0.72, 0.05, 0.44],
          ]) {
            const bush = new THREE.Mesh(
              this.trackGeom(new THREE.IcosahedronGeometry(r, 2)),
              foliageMat,
            );
            bush.position.set(fx, 0.96, fz);
            bush.castShadow = true;
            root.add(bush);
          }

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
              this.trackGeom(new THREE.SphereGeometry(0.14, 10, 10)),
              this.trackMat(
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
          const bowl = new THREE.Mesh(
            this.trackGeom(new THREE.CylinderGeometry(0.54, 0.64, 0.28, 18)),
            terracottaMat,
          );
          bowl.position.y = 0.14;
          bowl.castShadow = true;
          bowl.receiveShadow = true;
          root.add(bowl);

          waterDisc = new THREE.Mesh(
            this.trackGeom(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 18)),
            this.trackMat(
              new THREE.MeshStandardMaterial({
                color: '#72BCD1',
                roughness: 0.15,
                metalness: 0.1,
              }),
            ),
          );
          waterDisc.position.y = 0.26;
          waterDisc.visible = station.isActive;
          root.add(waterDisc);
          break;
        }
      }

      if (progressCapable.has(station.kind)) {
        progressRing = createProgressRingTexture();
        this.trackTex(progressRing.texture);
        const spriteMat = this.trackMat(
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

      const highlightMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: '#F2C166',
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const highlightMesh = new THREE.Mesh(
        this.trackGeom(new THREE.PlaneGeometry(sw + 0.55, sd + 0.55)),
        highlightMat,
      );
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
        highlightMesh,
        highlightMat,
        progressSprite,
        progressRing,
        currentItemKey: null,
        currentDisplayKey: '',
        baseY,
        flowersGroup,
        waterDisc,
        signBoardMat,
        lastActiveState: station.isActive,
      };
      this.syncItemMesh(rig, station.item);
      this.syncDisplayStock(rig, station.displayStock);
      this.stationRigs.set(station.id, rig);
    }
  }

  private buildPlayers(players: readonly [PlayerState, PlayerState]): void {
    const skinMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#F6D3B4', roughness: 0.65 }),
    );
    const shirtMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#FAF3E8', roughness: 0.78 }),
    );
    const cheekMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#EC9A96', roughness: 0.7 }),
    );

    for (const player of players) {
      const root = new THREE.Group();
      const bodyGroup = new THREE.Group();

      const apronMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: player.apronColor, roughness: 0.72 }),
      );
      const hairMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: player.id === 1 ? '#5E3A26' : '#3A302A',
          roughness: 0.82,
        }),
      );

      const ring = new THREE.Mesh(
        this.trackGeom(new THREE.RingGeometry(0.42, 0.54, 24)),
        this.trackMat(
          new THREE.MeshBasicMaterial({
            color: player.apronColor,
            transparent: true,
            opacity: 0.68,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        ),
      );
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.y = 0.04;
      root.add(ring);

      const shoeGeom = this.trackGeom(new THREE.SphereGeometry(0.14, 10, 10));
      for (const sx of [-0.17, 0.17]) {
        const shoe = new THREE.Mesh(shoeGeom, hairMat);
        shoe.position.set(sx, 0.12, 0.04);
        shoe.scale.set(1, 0.7, 1.3);
        shoe.castShadow = true;
        bodyGroup.add(shoe);
      }

      const torso = new THREE.Mesh(
        this.trackGeom(new THREE.CylinderGeometry(0.28, 0.36, 0.68, 16)),
        shirtMat,
      );
      torso.position.y = 0.52;
      torso.castShadow = true;
      torso.receiveShadow = true;
      bodyGroup.add(torso);

      const apron = new THREE.Mesh(
        this.trackGeom(
          new THREE.CylinderGeometry(
            0.3,
            0.38,
            0.52,
            16,
            1,
            false,
            -Math.PI * 0.55,
            Math.PI * 1.1,
          ),
        ),
        apronMat,
      );
      apron.position.set(0, 0.46, 0.02);
      apron.castShadow = true;
      bodyGroup.add(apron);

      const armGeom = this.trackGeom(new THREE.CapsuleGeometry(0.1, 0.24, 6, 10));
      for (const ax of [-0.36, 0.36]) {
        const arm = new THREE.Mesh(armGeom, shirtMat);
        arm.position.set(ax, 0.56, 0.08);
        arm.rotation.z = ax < 0 ? 0.35 : -0.35;
        arm.castShadow = true;
        bodyGroup.add(arm);
      }

      const head = new THREE.Mesh(
        this.trackGeom(new THREE.SphereGeometry(0.36, 18, 16)),
        skinMat,
      );
      head.position.y = 1.14;
      head.castShadow = true;
      bodyGroup.add(head);

      const hair = new THREE.Mesh(
        this.trackGeom(
          new THREE.SphereGeometry(0.375, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
        ),
        hairMat,
      );
      hair.position.set(0, 1.18, -0.02);
      hair.castShadow = true;
      bodyGroup.add(hair);

      if (player.id === 1) {
        const bun = new THREE.Mesh(
          this.trackGeom(new THREE.SphereGeometry(0.16, 12, 12)),
          hairMat,
        );
        bun.position.set(0, 1.54, -0.14);
        bun.castShadow = true;
        bodyGroup.add(bun);
      } else {
        const beanie = new THREE.Mesh(
          this.trackGeom(new THREE.TorusGeometry(0.35, 0.08, 8, 18)),
          apronMat,
        );
        beanie.rotation.x = Math.PI * 0.5;
        beanie.position.set(0, 1.32, 0);
        bodyGroup.add(beanie);
      }

      const eyeGeom = this.trackGeom(new THREE.SphereGeometry(0.045, 8, 8));
      const cheekGeom = this.trackGeom(new THREE.SphereGeometry(0.055, 8, 8));
      for (const ex of [-0.13, 0.13]) {
        const eye = new THREE.Mesh(eyeGeom, this.itemMaterials.eye);
        eye.position.set(ex, 1.16, 0.33);
        bodyGroup.add(eye);

        const cheek = new THREE.Mesh(cheekGeom, cheekMat);
        cheek.position.set(ex * 1.45, 1.08, 0.3);
        cheek.scale.set(1.2, 0.7, 0.5);
        bodyGroup.add(cheek);
      }

      const heldAnchor = new THREE.Group();
      heldAnchor.position.set(0, 0.68, 0.56);
      bodyGroup.add(heldAnchor);

      root.add(bodyGroup);
      this.scene.add(root);

      this.playerRigs.push({
        root,
        bodyGroup,
        heldAnchor,
        currentItemKey: null,
      });
    }
  }

  private createCustomerRig(customer: CustomerState): CustomerRig {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();

    const outfitMat = new THREE.MeshStandardMaterial({
      color: customer.outfitColor,
      roughness: 0.75,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: customer.hairColor,
      roughness: 0.84,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: customer.skinColor,
      roughness: 0.65,
    });

    for (const sx of [-0.15, 0.15]) {
      const shoe = new THREE.Mesh(this.customerGeoms.shoe, hairMat);
      shoe.position.set(sx, 0.11, 0.03);
      shoe.scale.set(1, 0.7, 1.25);
      shoe.castShadow = true;
      bodyGroup.add(shoe);
    }

    const torso = new THREE.Mesh(this.customerGeoms.torso, outfitMat);
    torso.position.y = 0.5;
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyGroup.add(torso);

    for (const ax of [-0.34, 0.34]) {
      const arm = new THREE.Mesh(this.customerGeoms.arm, outfitMat);
      arm.position.set(ax, 0.54, 0.06);
      arm.rotation.z = ax < 0 ? 0.32 : -0.32;
      arm.castShadow = true;
      bodyGroup.add(arm);
    }

    const head = new THREE.Mesh(this.customerGeoms.head, skinMat);
    head.position.y = 1.09;
    head.castShadow = true;
    bodyGroup.add(head);

    const hair = new THREE.Mesh(this.customerGeoms.hair, hairMat);
    hair.position.set(0, 1.13, -0.02);
    hair.castShadow = true;
    bodyGroup.add(hair);

    for (const ex of [-0.12, 0.12]) {
      const eye = new THREE.Mesh(this.customerGeoms.eye, this.itemMaterials.eye);
      eye.position.set(ex, 1.11, 0.31);
      bodyGroup.add(eye);
    }

    root.add(bodyGroup);

    const bubbleMat = new THREE.SpriteMaterial({
      map: this.orderBubbleTextures[customer.order],
      transparent: true,
      depthTest: false,
    });
    const bubbleSprite = new THREE.Sprite(bubbleMat);
    bubbleSprite.position.set(0, 2.35, 0);
    bubbleSprite.scale.set(1.65, 1.45, 1);
    bubbleSprite.visible = false;
    root.add(bubbleSprite);

    this.scene.add(root);

    return {
      root,
      bodyGroup,
      bubbleSprite,
      bubbleMat,
      currentBubbleKey: customer.order,
      ownedMaterials: [outfitMat, hairMat, skinMat, bubbleMat],
    };
  }

  private removeCustomerRig(id: number): void {
    const rig = this.customerRigs.get(id);
    if (!rig) return;
    this.scene.remove(rig.root);
    for (const mat of rig.ownedMaterials) {
      mat.dispose();
    }
    this.customerRigs.delete(id);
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

  private createItemMesh(kind: ItemKind, warm?: boolean): THREE.Group {
    const group = new THREE.Group();

    if (
      warm &&
      (kind === 'croissant' ||
        kind === 'sourdough_loaf' ||
        kind === 'croissant_tray_baked')
    ) {
      const aura = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 16),
        this.warmAuraMat,
      );
      aura.rotation.x = -Math.PI * 0.5;
      aura.position.y = 0.015;
      group.add(aura);
    }

    switch (kind) {
      case 'ground_coffee': {
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.18, 0.14, 12),
          this.itemMaterials.steel,
        );
        cup.position.y = 0.08;
        cup.castShadow = true;
        group.add(cup);

        const mound = new THREE.Mesh(
          new THREE.SphereGeometry(0.2, 12, 10),
          this.itemMaterials.beans,
        );
        mound.scale.set(1, 0.55, 1);
        mound.position.y = 0.16;
        group.add(mound);
        break;
      }

      case 'steamed_milk': {
        const pitcher = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.22, 0.36, 14),
          this.itemMaterials.steel,
        );
        pitcher.position.y = 0.18;
        pitcher.castShadow = true;
        group.add(pitcher);

        const foam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.16, 0.05, 14),
          this.itemMaterials.foam,
        );
        foam.position.y = 0.36;
        group.add(foam);
        break;
      }

      case 'espresso_cup':
      case 'latte_cup':
      case 'empty_cup': {
        const saucer = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.24, 0.05, 14),
          this.itemMaterials.ceramic,
        );
        saucer.position.y = 0.03;
        saucer.castShadow = true;
        group.add(saucer);

        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.16, 0.24, 14),
          this.itemMaterials.ceramic,
        );
        cup.position.y = 0.16;
        cup.castShadow = true;
        group.add(cup);

        if (kind !== 'empty_cup') {
          const liquid = new THREE.Mesh(
            new THREE.CylinderGeometry(0.17, 0.17, 0.04, 14),
            kind === 'latte_cup'
              ? this.itemMaterials.latte
              : this.itemMaterials.espresso,
          );
          liquid.position.y = 0.27;
          group.add(liquid);

          if (kind === 'latte_cup') {
            const dot = new THREE.Mesh(
              new THREE.SphereGeometry(0.07, 8, 8),
              this.itemMaterials.foam,
            );
            dot.scale.set(1.2, 0.35, 1);
            dot.position.y = 0.295;
            group.add(dot);
          }
        }
        break;
      }

      case 'croissant_tray_raw':
      case 'croissant_tray_baked': {
        const tray = new THREE.Mesh(
          new THREE.BoxGeometry(0.86, 0.06, 0.58),
          this.itemMaterials.trayWood,
        );
        tray.position.y = 0.04;
        tray.castShadow = true;
        group.add(tray);

        const mat =
          kind === 'croissant_tray_baked'
            ? this.itemMaterials.croissant
            : this.itemMaterials.dough;
        for (const [cx, cz] of [
          [-0.22, -0.13],
          [0.22, -0.13],
          [-0.22, 0.13],
          [0.22, 0.13],
        ]) {
          const mini = new THREE.Mesh(
            new THREE.TorusGeometry(0.11, 0.055, 8, 12, Math.PI * 1.15),
            mat,
          );
          mini.rotation.x = Math.PI * 0.5;
          mini.position.set(cx, 0.11, cz);
          mini.castShadow = true;
          group.add(mini);
        }
        break;
      }

      case 'sourdough_dough': {
        const dough = new THREE.Mesh(
          new THREE.SphereGeometry(0.3, 14, 12),
          this.itemMaterials.dough,
        );
        dough.scale.set(1.15, 0.72, 0.95);
        dough.position.y = 0.17;
        dough.castShadow = true;
        group.add(dough);
        break;
      }

      case 'croissant': {
        const pastry = new THREE.Mesh(
          new THREE.TorusGeometry(0.22, 0.1, 10, 14, Math.PI * 1.15),
          this.itemMaterials.croissant,
        );
        pastry.rotation.x = Math.PI * 0.5;
        pastry.position.y = 0.11;
        pastry.castShadow = true;
        group.add(pastry);
        break;
      }

      case 'sourdough_loaf': {
        const loaf = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 14, 12),
          this.itemMaterials.sourdough,
        );
        loaf.scale.set(1.25, 0.72, 0.95);
        loaf.position.y = 0.18;
        loaf.castShadow = true;
        group.add(loaf);
        break;
      }
    }

    return group;
  }

  private clearGroupGeometries(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
    }
  }

  private syncItemMesh(
    target: {
      itemAnchor?: THREE.Group;
      heldAnchor?: THREE.Group;
      currentItemKey: string | null;
    },
    item: HeldItem | null,
  ): void {
    const anchor = target.itemAnchor ?? target.heldAnchor;
    if (!anchor) return;

    const nextKey = item ? `${item.kind}:${item.warm ? '1' : '0'}` : null;
    if (target.currentItemKey === nextKey) return;

    this.clearGroupGeometries(anchor);
    if (item) {
      anchor.add(this.createItemMesh(item.kind, item.warm));
    }
    target.currentItemKey = nextKey;
  }

  private syncDisplayStock(rig: StationRig, stock: readonly HeldItem[]): void {
    if (!rig.displayAnchor) return;
    const key = stock.map((s) => `${s.kind}:${s.warm ? '1' : '0'}`).join('|');
    if (rig.currentDisplayKey === key) return;

    this.clearGroupGeometries(rig.displayAnchor);
    const maxShown = Math.min(stock.length, 8);
    for (let i = 0; i < maxShown; i += 1) {
      const item = stock[i];
      const mesh = this.createItemMesh(item.kind, item.warm);
      const col = i % 4;
      const row = Math.floor(i / 4);
      mesh.scale.setScalar(0.84);
      mesh.position.set(-2.1 + col * 1.4, 0.02, row === 0 ? -0.22 : 0.22);
      rig.displayAnchor.add(mesh);
    }
    rig.currentDisplayKey = key;
  }

  resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  render(state: GameState): void {
    const t = state.timeElapsed;

    // 1. Update stations (Smart Highlight, progress gauges, items, display stock)
    for (const station of state.stations) {
      const rig = this.stationRigs.get(station.id);
      if (!rig) continue;

      const pulse = 1 + Math.sin(station.actionPulse * Math.PI) * 0.05;
      rig.root.scale.set(pulse, pulse, pulse);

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

      if (rig.progressSprite && rig.progressRing) {
        const busy = station.processDuration > 0 && station.progress < 1;
        rig.progressSprite.visible = busy;
        if (busy) {
          const ringColor = station.isWashing ? '#67AFC2' : '#D97B59';
          rig.progressRing.draw(station.progress, ringColor);
        }
      }

      if (rig.flowersGroup) {
        rig.flowersGroup.visible = station.isActive;
      }
      if (rig.waterDisc) {
        rig.waterDisc.visible = station.isActive;
      }
      if (rig.signBoardMat && rig.lastActiveState !== station.isActive) {
        rig.signBoardMat.map = station.isActive
          ? this.openSignTexOpen
          : this.openSignTexClosed;
        rig.signBoardMat.needsUpdate = true;
        rig.lastActiveState = station.isActive;
      }

      this.syncItemMesh(rig, station.item);
      if (rig.displayAnchor) {
        this.syncDisplayStock(rig, station.displayStock);
      }
    }

    // 2. Update 2 Players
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

      const bob = player.moving ? Math.abs(Math.sin(player.walkCycle)) * 0.12 : 0;
      const bounce = player.interactBounce * 0.12;
      rig.bodyGroup.position.y = bob + bounce;

      this.syncItemMesh(rig, player.heldItem);
    }

    // 3. Sync 3D Customers & Order Bubbles
    this.activeCustomerIds.clear();
    for (const customer of state.customers) {
      this.activeCustomerIds.add(customer.id);
      let rig = this.customerRigs.get(customer.id);
      if (!rig) {
        rig = this.createCustomerRig(customer);
        this.customerRigs.set(customer.id, rig);
      }

      const isSeated =
        customer.seatKind === 'table' &&
        (customer.phase === 'waiting_order' || customer.phase === 'enjoying');
      const isWalking =
        customer.phase === 'walking_in' || customer.phase === 'leaving';

      rig.root.position.set(toX(customer.x), isSeated ? 0.14 : 0, toZ(customer.y));
      rig.bodyGroup.rotation.y = Math.atan2(customer.facingX, customer.facingY);
      rig.bodyGroup.position.y = isWalking
        ? Math.abs(Math.sin(customer.walkCycle)) * 0.1
        : 0;

      if (customer.phase === 'waiting_order') {
        rig.bubbleSprite.visible = true;
        rig.bubbleSprite.position.y = 2.38 + Math.sin(t * 3 + customer.id) * 0.08;
        if (rig.currentBubbleKey !== customer.order) {
          rig.bubbleMat.map = this.orderBubbleTextures[customer.order];
          rig.bubbleMat.needsUpdate = true;
          rig.currentBubbleKey = customer.order;
        }
      } else if (customer.phase === 'enjoying') {
        rig.bubbleSprite.visible = true;
        rig.bubbleSprite.position.y = 2.25 + Math.sin(t * 2.5 + customer.id) * 0.06;
        if (rig.currentBubbleKey !== 'happy') {
          rig.bubbleMat.map = this.orderBubbleTextures.happy;
          rig.bubbleMat.needsUpdate = true;
          rig.currentBubbleKey = 'happy';
        }
      } else {
        rig.bubbleSprite.visible = false;
      }
    }

    for (const id of this.customerRigs.keys()) {
      if (!this.activeCustomerIds.has(id)) {
        this.removeCustomerRig(id);
      }
    }

    // 4. Ambient animations
    if (this.ovenLight) {
      this.ovenLight.intensity = 2.2 + Math.sin(t * 7.5) * 0.35;
    }
    for (const tree of this.treeCanopies) {
      tree.group.rotation.z = Math.sin(t * 1.15 + tree.phase) * 0.032;
    }
    for (let i = 0; i < this.garlandBulbs.length; i += 1) {
      this.garlandBulbs[i].emissiveIntensity =
        0.65 + Math.sin(t * 2.6 + i * 0.9) * 0.2;
    }

    // 5. Sync 3D particle pool (zero per-frame allocations)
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

    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    for (const rig of this.stationRigs.values()) {
      this.syncItemMesh(rig, null);
      if (rig.displayAnchor) {
        this.clearGroupGeometries(rig.displayAnchor);
      }
    }
    for (const rig of this.playerRigs) {
      this.syncItemMesh(rig, null);
    }
    for (const id of [...this.customerRigs.keys()]) {
      this.removeCustomerRig(id);
    }
    for (const tex of this.textures) tex.dispose();
    for (const mat of this.materials) mat.dispose();
    for (const geom of this.geometries) geom.dispose();
    this.renderer.dispose();
  }
}
