import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  createBrushedMetalTexture,
  createCaramelLatteArtTexture,
  createCoffeeBeansBumpTexture,
  createCoffeeBeansTexture,
  createEspressoCremaTexture,
  createIcedDrinkTexture,
  createKraftPaperTexture,
  createLatteArtTexture,
  createLeafTexture,
  createSourdoughBumpTexture,
  createSourdoughCrustTexture,
  createWoodTexture,
  createWovenRattanTexture,
} from './textures';
import type { ItemKind } from './types';

/**
 * Studio-grade sculpted 3D Café Product Factory.
 * Uses LatheGeometry, ExtrudeGeometry, RoundedBoxGeometry, and MeshPhysicalMaterial
 * with 100% shared tracked geometries, materials, and textures — ZERO per-item GPU leaks!
 */
export class ItemMeshFactory {
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  // Shared sculpted geometries
  private readonly saucerGeom: THREE.LatheGeometry;
  private readonly cupGeom: THREE.LatheGeometry;
  private readonly cupHandleGeom: THREE.TorusGeometry;
  private readonly cupLiquidGeom: THREE.CircleGeometry;
  private readonly tumblerGeom: THREE.LatheGeometry;
  private readonly tumblerLiquidGeom: THREE.CylinderGeometry;
  private readonly iceCubeGeom: RoundedBoxGeometry;
  private readonly strawShaftGeom: THREE.CylinderGeometry;
  private readonly strawTipGeom: THREE.CylinderGeometry;
  private readonly pitcherGeom: THREE.LatheGeometry;
  private readonly pitcherHandleGeom: THREE.TorusGeometry;
  private readonly foamTopGeom: THREE.CylinderGeometry;
  private readonly plateGeom: THREE.LatheGeometry;
  private readonly toastBreadGeom: THREE.ExtrudeGeometry;
  private readonly avoSmashGeom: RoundedBoxGeometry;
  private readonly avoSliceGeom: RoundedBoxGeometry;
  private readonly cherryTomatoGeom: THREE.SphereGeometry;
  private readonly fleckGeom: THREE.SphereGeometry;
  private readonly croissantLobeGeom: THREE.SphereGeometry;
  private readonly loafGeom: THREE.LatheGeometry;
  private readonly loafCrumbGeom: THREE.CapsuleGeometry;
  private readonly loafEarGeom: THREE.TorusGeometry;
  private readonly bannetonGeom: THREE.LatheGeometry;
  private readonly trayBaseGeom: RoundedBoxGeometry;
  private readonly trayRailLongGeom: RoundedBoxGeometry;
  private readonly trayRailShortGeom: RoundedBoxGeometry;
  private readonly basketBoxGeom: RoundedBoxGeometry;
  private readonly milkBottleGeom: THREE.LatheGeometry;
  private readonly warmAuraGeom: THREE.CircleGeometry;
  private readonly perfectAuraGeom: THREE.RingGeometry;
  private readonly groundBasketGeom: THREE.LatheGeometry;
  private readonly groundMoundGeom: THREE.SphereGeometry;
  private readonly beanBagGeom: RoundedBoxGeometry;
  private readonly flourSackGeom: THREE.SphereGeometry;
  private readonly kraftWrapGeom: THREE.LatheGeometry;
  private readonly nurseryPotGeom: THREE.LatheGeometry;
  private readonly nurserySoilGeom: THREE.CircleGeometry;
  private readonly twineRingGeom: THREE.TorusGeometry;
  private readonly twineBowGeom: THREE.TorusGeometry;
  private readonly wrappedMonsteraLeafGeom: THREE.PlaneGeometry;
  private readonly wrappedFernFrondGeom: THREE.PlaneGeometry;

  // Shared PBR materials
  private readonly porcelainMat: THREE.MeshPhysicalMaterial;
  private readonly stonewareMat: THREE.MeshPhysicalMaterial;
  private readonly caramelCupMat: THREE.MeshPhysicalMaterial;
  private readonly espressoCremaMat: THREE.MeshStandardMaterial;
  private readonly latteArtMat: THREE.MeshStandardMaterial;
  private readonly caramelLatteArtMat: THREE.MeshStandardMaterial;
  private readonly foamMat: THREE.MeshStandardMaterial;
  private readonly clearGlassMat: THREE.MeshPhysicalMaterial;
  private readonly iceMat: THREE.MeshPhysicalMaterial;
  private readonly icedLatteMat: THREE.MeshStandardMaterial;
  private readonly icedMatchaMat: THREE.MeshStandardMaterial;
  private readonly strawMat: THREE.MeshStandardMaterial;
  private readonly steelMat: THREE.MeshStandardMaterial;
  private readonly walnutMat: THREE.MeshStandardMaterial;
  private readonly parchmentMat: THREE.MeshStandardMaterial;
  private readonly doughMat: THREE.MeshStandardMaterial;
  private readonly croissantMat: THREE.MeshPhysicalMaterial;
  private readonly sourdoughMat: THREE.MeshStandardMaterial;
  private readonly sourdoughEarMat: THREE.MeshStandardMaterial;
  private readonly sourdoughCrumbMat: THREE.MeshStandardMaterial;
  private readonly rattanMat: THREE.MeshStandardMaterial;
  private readonly breadCrumbMat: THREE.MeshStandardMaterial;
  private readonly avocadoMat: THREE.MeshStandardMaterial;
  private readonly avocadoDeepMat: THREE.MeshStandardMaterial;
  private readonly tomatoMat: THREE.MeshPhysicalMaterial;
  private readonly chiliMat: THREE.MeshStandardMaterial;
  private readonly beansMat: THREE.MeshStandardMaterial;
  private readonly kraftMat: THREE.MeshStandardMaterial;
  private readonly kraftPaperMat: THREE.MeshStandardMaterial;
  private readonly terracottaPotMat: THREE.MeshStandardMaterial;
  private readonly pottingSoilMat: THREE.MeshStandardMaterial;
  private readonly juteTwineMat: THREE.MeshStandardMaterial;
  private readonly wrappedMonsteraMat: THREE.MeshStandardMaterial;
  private readonly wrappedFernMat: THREE.MeshStandardMaterial;
  private readonly flourMat: THREE.MeshStandardMaterial;
  private readonly warmAuraMat: THREE.MeshBasicMaterial;
  private readonly perfectAuraMat: THREE.MeshBasicMaterial;

  constructor() {
    // --- Textures ---
    const cremaTex = this.trackTex(createEspressoCremaTexture());
    const latteTex = this.trackTex(createLatteArtTexture());
    const caramelLatteTex = this.trackTex(createCaramelLatteArtTexture());
    const kraftPaperTex = this.trackTex(createKraftPaperTexture());
    const monsteraLeafTex = this.trackTex(createLeafTexture('monstera'));
    const fernLeafTex = this.trackTex(createLeafTexture('fern'));
    const icedLatteTex = this.trackTex(createIcedDrinkTexture('latte'));
    const icedMatchaTex = this.trackTex(createIcedDrinkTexture('matcha'));
    const sourdoughTex = this.trackTex(createSourdoughCrustTexture());
    const sourdoughBumpTex = this.trackTex(createSourdoughBumpTexture());
    const coffeeBeansTex = this.trackTex(createCoffeeBeansTexture());
    const coffeeBeansBumpTex = this.trackTex(createCoffeeBeansBumpTexture());
    const rattanTex = this.trackTex(createWovenRattanTexture());
    const metalTex = this.trackTex(createBrushedMetalTexture('#DFE5E8'));
    const walnutTex = this.trackTex(createWoodTexture('#9A6942', '#704728', 4));

    // --- Materials (Physically Based with clearcoat & real glass sheen!) ---
    this.porcelainMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#FFFDF8',
        roughness: 0.14,
        metalness: 0.02,
        clearcoat: 0.92,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.1,
      }),
    );
    this.stonewareMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#EFE7DA',
        roughness: 0.36,
        clearcoat: 0.45,
        clearcoatRoughness: 0.25,
      }),
    );
    this.caramelCupMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#F5DFC4',
        roughness: 0.22,
        clearcoat: 0.78,
        clearcoatRoughness: 0.14,
      }),
    );
    this.espressoCremaMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: cremaTex, roughness: 0.22 }),
    );
    this.latteArtMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: latteTex, roughness: 0.3 }),
    );
    this.caramelLatteArtMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: caramelLatteTex, roughness: 0.22 }),
    );
    this.foamMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#FFFBF3', roughness: 0.42 }),
    );
    this.clearGlassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#F2FBFF',
        transparent: true,
        opacity: 0.34,
        roughness: 0.05,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.7,
        depthWrite: false,
      }),
    );
    this.iceMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#DCF4FC',
        transparent: true,
        opacity: 0.82,
        roughness: 0.08,
        clearcoat: 0.9,
        envMapIntensity: 1.5,
      }),
    );
    this.icedLatteMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: icedLatteTex, roughness: 0.2 }),
    );
    this.icedMatchaMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: icedMatchaTex, roughness: 0.24 }),
    );
    this.strawMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#426B56', roughness: 0.38 }),
    );
    this.steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: metalTex,
        color: '#E4EAEF',
        metalness: 0.88,
        roughness: 0.18,
        envMapIntensity: 1.35,
      }),
    );
    this.walnutMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.62 }),
    );
    this.parchmentMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#F7EFE0', roughness: 0.88 }),
    );
    this.doughMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#F4E3C5', roughness: 0.84 }),
    );
    this.croissantMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#D98C36',
        roughness: 0.42,
        clearcoat: 0.45,
        clearcoatRoughness: 0.35,
      }),
    );
    this.sourdoughMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: sourdoughTex,
        bumpMap: sourdoughBumpTex,
        bumpScale: 0.032,
        roughness: 0.72,
      }),
    );
    this.sourdoughEarMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#6E3412',
        bumpMap: sourdoughBumpTex,
        bumpScale: 0.025,
        roughness: 0.64,
      }),
    );
    this.sourdoughCrumbMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#F2D59B',
        roughness: 0.86,
      }),
    );
    this.rattanMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: rattanTex,
        roughness: 0.84,
      }),
    );
    this.breadCrumbMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#D6A46A', roughness: 0.82 }),
    );
    this.avocadoMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#7BB046', roughness: 0.52 }),
    );
    this.avocadoDeepMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#4B782C', roughness: 0.44 }),
    );
    this.tomatoMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#D93B2B',
        roughness: 0.18,
        clearcoat: 0.85,
      }),
    );
    this.chiliMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#B83324', roughness: 0.55 }),
    );
    this.beansMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: coffeeBeansTex,
        bumpMap: coffeeBeansBumpTex,
        bumpScale: 0.028,
        roughness: 0.48,
      }),
    );
    this.kraftMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#C99E6B', roughness: 0.86 }),
    );
    this.kraftPaperMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: kraftPaperTex,
        roughness: 0.88,
        side: THREE.DoubleSide,
      }),
    );
    this.terracottaPotMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#C46F4B', roughness: 0.76 }),
    );
    this.pottingSoilMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#3F2D20', roughness: 0.96 }),
    );
    this.juteTwineMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#8C5C32', roughness: 0.9 }),
    );
    this.wrappedMonsteraMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: monsteraLeafTex,
        alphaTest: 0.45,
        roughness: 0.52,
        side: THREE.DoubleSide,
      }),
    );
    this.wrappedFernMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: fernLeafTex,
        alphaTest: 0.45,
        roughness: 0.62,
        side: THREE.DoubleSide,
      }),
    );
    this.flourMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#FBF5EA', roughness: 0.9 }),
    );
    this.warmAuraMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#F5BA58',
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.perfectAuraMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#34D399',
        transparent: true,
        opacity: 0.56,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );

    // --- Sculpted Geometries (Lathe, Extrude, RoundedBox) ---
    // Concave Italian espresso saucer
    this.saucerGeom = this.trackGeom(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.16, 0),
          new THREE.Vector2(0.24, 0.022),
          new THREE.Vector2(0.32, 0.056),
          new THREE.Vector2(0.31, 0.068),
          new THREE.Vector2(0.22, 0.036),
          new THREE.Vector2(0.14, 0.024),
          new THREE.Vector2(0, 0.024),
        ],
        28,
      ),
    );

    // Curved thick-walled specialty porcelain cup
    this.cupGeom = this.trackGeom(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.125, 0),
          new THREE.Vector2(0.165, 0.045),
          new THREE.Vector2(0.195, 0.14),
          new THREE.Vector2(0.205, 0.245),
          new THREE.Vector2(0.19, 0.252),
          new THREE.Vector2(0.176, 0.242),
          new THREE.Vector2(0.165, 0.14),
          new THREE.Vector2(0.12, 0.035),
          new THREE.Vector2(0, 0.03),
        ],
        28,
      ),
    );
    this.cupHandleGeom = this.trackGeom(
      new THREE.TorusGeometry(0.075, 0.02, 10, 18, Math.PI * 1.15),
    );
    this.cupLiquidGeom = this.trackGeom(new THREE.CircleGeometry(0.18, 24));

    // Tall café iced tumbler glass
    this.tumblerGeom = this.trackGeom(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.145, 0),
          new THREE.Vector2(0.165, 0.12),
          new THREE.Vector2(0.205, 0.42),
          new THREE.Vector2(0.192, 0.425),
          new THREE.Vector2(0.155, 0.12),
          new THREE.Vector2(0.132, 0.025),
          new THREE.Vector2(0, 0.025),
        ],
        26,
      ),
    );
    this.tumblerLiquidGeom = this.trackGeom(
      new THREE.CylinderGeometry(0.178, 0.132, 0.31, 24),
    );
    this.iceCubeGeom = this.trackGeom(new RoundedBoxGeometry(0.095, 0.09, 0.095, 3, 0.018));
    this.strawShaftGeom = this.trackGeom(new THREE.CylinderGeometry(0.018, 0.018, 0.46, 10));
    this.strawTipGeom = this.trackGeom(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 10));

    // Stainless barista milk frothing pitcher
    this.pitcherGeom = this.trackGeom(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.2, 0),
          new THREE.Vector2(0.215, 0.14),
          new THREE.Vector2(0.185, 0.34),
          new THREE.Vector2(0.192, 0.38),
          new THREE.Vector2(0.175, 0.38),
          new THREE.Vector2(0.168, 0.32),
          new THREE.Vector2(0.185, 0.03),
          new THREE.Vector2(0, 0.03),
        ],
        24,
      ),
    );
    this.pitcherHandleGeom = this.trackGeom(
      new THREE.TorusGeometry(0.095, 0.018, 8, 16, Math.PI * 1.1),
    );
    this.foamTopGeom = this.trackGeom(new THREE.CylinderGeometry(0.172, 0.172, 0.04, 22));

    // Handmade stoneware brunch plate
    this.plateGeom = this.trackGeom(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.24, 0),
          new THREE.Vector2(0.35, 0.028),
          new THREE.Vector2(0.37, 0.056),
          new THREE.Vector2(0.35, 0.064),
          new THREE.Vector2(0.24, 0.034),
          new THREE.Vector2(0, 0.03),
        ],
        28,
      ),
    );

    // Rustic oval artisan sourdough toast slice (ExtrudeGeometry with beveled edges!)
    const sliceShape = new THREE.Shape();
    sliceShape.moveTo(-0.21, -0.11);
    sliceShape.quadraticCurveTo(-0.24, 0.04, -0.17, 0.13);
    sliceShape.quadraticCurveTo(0, 0.19, 0.18, 0.13);
    sliceShape.quadraticCurveTo(0.25, 0.02, 0.21, -0.11);
    sliceShape.quadraticCurveTo(0, -0.15, -0.21, -0.11);
    this.toastBreadGeom = this.trackGeom(
      new THREE.ExtrudeGeometry(sliceShape, {
        depth: 0.055,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 3,
      }),
    );
    this.toastBreadGeom.rotateX(-Math.PI * 0.5);

    this.avoSmashGeom = this.trackGeom(new RoundedBoxGeometry(0.36, 0.045, 0.23, 3, 0.016));
    this.avoSliceGeom = this.trackGeom(new RoundedBoxGeometry(0.068, 0.022, 0.18, 2, 0.008));
    this.cherryTomatoGeom = this.trackGeom(new THREE.SphereGeometry(0.042, 12, 10));
    this.fleckGeom = this.trackGeom(new THREE.SphereGeometry(0.014, 6, 6));

    // Sculpted laminated croissant lobe
    this.croissantLobeGeom = this.trackGeom(new THREE.SphereGeometry(0.11, 14, 12));

    // Authentic flat-bottomed domed artisan sourdough boule profile (LatheGeometry!)
    const loafPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.24, 0.0),
      new THREE.Vector2(0.285, 0.032),
      new THREE.Vector2(0.305, 0.095),
      new THREE.Vector2(0.28, 0.175),
      new THREE.Vector2(0.21, 0.24),
      new THREE.Vector2(0.11, 0.278),
      new THREE.Vector2(0.0, 0.29),
    ];
    this.loafGeom = this.trackGeom(new THREE.LatheGeometry(loafPts, 24));
    this.loafCrumbGeom = this.trackGeom(new THREE.CapsuleGeometry(0.042, 0.28, 6, 10));
    this.loafEarGeom = this.trackGeom(new THREE.TorusGeometry(0.21, 0.038, 8, 16, Math.PI * 0.72));

    // Spiral coiled rattan banneton proofing basket for raw sourdough dough
    const bannetonPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.22, 0.0),
      new THREE.Vector2(0.27, 0.06),
      new THREE.Vector2(0.31, 0.16),
      new THREE.Vector2(0.32, 0.19),
      new THREE.Vector2(0.29, 0.19),
      new THREE.Vector2(0.25, 0.06),
    ];
    this.bannetonGeom = this.trackGeom(new THREE.LatheGeometry(bannetonPts, 20));

    // Beveled wooden serving / baking trays
    this.trayBaseGeom = this.trackGeom(new RoundedBoxGeometry(0.82, 0.045, 0.56, 3, 0.012));
    this.trayRailLongGeom = this.trackGeom(new RoundedBoxGeometry(0.82, 0.05, 0.036, 2, 0.01));
    this.trayRailShortGeom = this.trackGeom(new RoundedBoxGeometry(0.036, 0.05, 0.56, 2, 0.01));

    this.basketBoxGeom = this.trackGeom(new RoundedBoxGeometry(0.68, 0.24, 0.48, 3, 0.03));
    this.milkBottleGeom = this.trackGeom(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.085, 0),
          new THREE.Vector2(0.088, 0.16),
          new THREE.Vector2(0.045, 0.24),
          new THREE.Vector2(0.042, 0.3),
          new THREE.Vector2(0.052, 0.31),
          new THREE.Vector2(0, 0.31),
        ],
        16,
      ),
    );
    this.beanBagGeom = this.trackGeom(new RoundedBoxGeometry(0.2, 0.26, 0.14, 3, 0.03));
    this.flourSackGeom = this.trackGeom(new THREE.SphereGeometry(0.12, 12, 10));

    this.groundBasketGeom = this.trackGeom(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.17, 0),
          new THREE.Vector2(0.22, 0.13),
          new THREE.Vector2(0.24, 0.15),
          new THREE.Vector2(0.21, 0.15),
          new THREE.Vector2(0.16, 0.03),
          new THREE.Vector2(0, 0.03),
        ],
        20,
      ),
    );
    this.groundMoundGeom = this.trackGeom(new THREE.SphereGeometry(0.19, 14, 10));
    this.warmAuraGeom = this.trackGeom(new THREE.CircleGeometry(0.42, 20));
    this.perfectAuraGeom = this.trackGeom(new THREE.RingGeometry(0.32, 0.45, 24));

    // Kraft-paper boutique plant wrap cone + sculpted terracotta pot + curved alpha-tested leaves!
    const wrapPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.15, 0.0),
      new THREE.Vector2(0.195, 0.16),
      new THREE.Vector2(0.245, 0.34),
      new THREE.Vector2(0.275, 0.42),
    ];
    this.kraftWrapGeom = this.trackGeom(new THREE.LatheGeometry(wrapPts, 14));

    const potPts = [
      new THREE.Vector2(0.0, 0.01),
      new THREE.Vector2(0.12, 0.01),
      new THREE.Vector2(0.165, 0.24),
      new THREE.Vector2(0.18, 0.28),
      new THREE.Vector2(0.155, 0.28),
      new THREE.Vector2(0.145, 0.22),
    ];
    this.nurseryPotGeom = this.trackGeom(new THREE.LatheGeometry(potPts, 16));
    this.nurserySoilGeom = this.trackGeom(new THREE.CircleGeometry(0.145, 14));
    this.twineRingGeom = this.trackGeom(new THREE.TorusGeometry(0.195, 0.014, 7, 18));
    this.twineBowGeom = this.trackGeom(new THREE.TorusGeometry(0.036, 0.009, 6, 12));

    const mLeaf = new THREE.PlaneGeometry(0.32, 0.34, 4, 4);
    mLeaf.translate(0, 0.17, 0);
    const mPos = mLeaf.attributes.position;
    for (let i = 0; i < mPos.count; i += 1) {
      const y = Math.max(0, mPos.getY(i));
      const x = mPos.getX(i);
      mPos.setZ(i, -y * y * 0.42 - x * x * 0.35);
    }
    mLeaf.computeVertexNormals();
    this.wrappedMonsteraLeafGeom = this.trackGeom(mLeaf);

    const fLeaf = new THREE.PlaneGeometry(0.17, 0.42, 2, 6);
    fLeaf.translate(0, 0.21, 0);
    const fPos = fLeaf.attributes.position;
    for (let i = 0; i < fPos.count; i += 1) {
      const y = Math.max(0, fPos.getY(i));
      const t = THREE.MathUtils.clamp(y / 0.42, 0, 1);
      fPos.setZ(i, -Math.pow(t, 1.65) * 0.14);
    }
    fLeaf.computeVertexNormals();
    this.wrappedFernFrondGeom = this.trackGeom(fLeaf);
  }

  private trackGeom<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.textures.push(t);
    return t;
  }

  private buildSculptedCroissant(mat: THREE.Material, scale = 1): THREE.Group {
    const g = new THREE.Group();
    // 7 graduated laminated dough rolls curving into an authentic French crescent!
    const segments: [number, number, number, number, number][] = [
      [-0.22, 0.075, 0.08, 0.52, -0.75],
      [-0.16, 0.095, 0.015, 0.76, -0.45],
      [-0.085, 0.115, -0.035, 0.96, -0.2],
      [0, 0.125, -0.055, 1.12, 0],
      [0.085, 0.115, -0.035, 0.96, 0.2],
      [0.16, 0.095, 0.015, 0.76, 0.45],
      [0.22, 0.075, 0.08, 0.52, 0.75],
    ];
    for (const [x, y, z, s, ry] of segments) {
      const lobe = new THREE.Mesh(this.croissantLobeGeom, mat);
      lobe.position.set(x, y, z);
      lobe.scale.set(0.88 * s, 0.85 * s, 1.25 * s);
      lobe.rotation.y = ry;
      lobe.castShadow = true;
      g.add(lobe);
    }
    g.scale.setScalar(scale);
    return g;
  }

  create(kind: ItemKind, warm?: boolean, perfect?: boolean): THREE.Group {
    const group = new THREE.Group();

    if (perfect) {
      const perfectAura = new THREE.Mesh(this.perfectAuraGeom, this.perfectAuraMat);
      perfectAura.userData.skipGtao = true;
      perfectAura.rotation.x = -Math.PI * 0.5;
      perfectAura.position.y = 0.02;
      group.add(perfectAura);
    } else if (
      warm &&
      (kind === 'croissant' ||
        kind === 'sourdough_loaf' ||
        kind === 'croissant_tray_baked' ||
        kind === 'avocado_toast' ||
        kind === 'potted_monstera' ||
        kind === 'potted_fern')
    ) {
      const aura = new THREE.Mesh(this.warmAuraGeom, this.warmAuraMat);
      aura.userData.skipGtao = true;
      aura.rotation.x = -Math.PI * 0.5;
      aura.position.y = 0.015;
      group.add(aura);
    }

    switch (kind) {
      case 'espresso_cup':
      case 'latte_cup':
      case 'caramel_latte':
      case 'empty_cup': {
        const cupMat = kind === 'caramel_latte' ? this.caramelCupMat : this.porcelainMat;
        const saucer = new THREE.Mesh(this.saucerGeom, cupMat);
        saucer.castShadow = true;
        saucer.receiveShadow = true;
        group.add(saucer);

        const cup = new THREE.Mesh(this.cupGeom, cupMat);
        cup.position.y = 0.025;
        if (kind === 'caramel_latte') {
          cup.scale.set(1.04, 1.12, 1.04);
        }
        cup.castShadow = true;
        group.add(cup);

        const handle = new THREE.Mesh(this.cupHandleGeom, cupMat);
        handle.position.set(0.195, kind === 'caramel_latte' ? 0.17 : 0.155, 0);
        handle.rotation.z = -Math.PI * 0.55;
        handle.castShadow = true;
        group.add(handle);

        if (kind !== 'empty_cup') {
          const liquidMat =
            kind === 'caramel_latte'
              ? this.caramelLatteArtMat
              : kind === 'latte_cup'
                ? this.latteArtMat
                : this.espressoCremaMat;
          const liquid = new THREE.Mesh(this.cupLiquidGeom, liquidMat);
          liquid.rotation.x = -Math.PI * 0.5;
          liquid.position.y = kind === 'caramel_latte' ? 0.278 : 0.248;
          group.add(liquid);
        }
        break;
      }

      case 'steamed_milk': {
        const pitcher = new THREE.Mesh(this.pitcherGeom, this.steelMat);
        pitcher.castShadow = true;
        group.add(pitcher);

        const handle = new THREE.Mesh(this.pitcherHandleGeom, this.steelMat);
        handle.position.set(0.19, 0.2, 0);
        handle.rotation.z = -Math.PI * 0.52;
        group.add(handle);

        const foam = new THREE.Mesh(this.foamTopGeom, this.foamMat);
        foam.position.y = 0.35;
        group.add(foam);
        break;
      }

      case 'ground_coffee': {
        const basket = new THREE.Mesh(this.groundBasketGeom, this.steelMat);
        basket.castShadow = true;
        group.add(basket);

        const mound = new THREE.Mesh(this.groundMoundGeom, this.beansMat);
        mound.scale.set(1, 0.52, 1);
        mound.position.y = 0.13;
        group.add(mound);
        break;
      }

      case 'ice_cup': {
        const glass = new THREE.Mesh(this.tumblerGeom, this.clearGlassMat);
        glass.castShadow = true;
        group.add(glass);

        for (const [ix, iy, iz, rx, ry] of [
          [-0.05, 0.13, 0.03, 0.3, 0.5],
          [0.05, 0.2, -0.03, 0.6, 0.2],
          [-0.01, 0.28, 0.02, 0.2, 0.8],
        ]) {
          const cube = new THREE.Mesh(this.iceCubeGeom, this.iceMat);
          cube.position.set(ix, iy, iz);
          cube.rotation.set(rx, ry, 0.2);
          group.add(cube);
        }
        break;
      }

      case 'iced_latte':
      case 'iced_matcha': {
        const liquid = new THREE.Mesh(
          this.tumblerLiquidGeom,
          kind === 'iced_matcha' ? this.icedMatchaMat : this.icedLatteMat,
        );
        liquid.position.y = 0.185;
        group.add(liquid);

        const foamCap = new THREE.Mesh(this.foamTopGeom, this.foamMat);
        foamCap.position.y = 0.355;
        group.add(foamCap);

        for (const [ix, iy, iz] of [
          [-0.05, 0.34, 0.03],
          [0.04, 0.35, -0.04],
        ]) {
          const cube = new THREE.Mesh(this.iceCubeGeom, this.iceMat);
          cube.scale.setScalar(0.82);
          cube.position.set(ix, iy, iz);
          cube.rotation.set(0.3, 0.5, 0.2);
          group.add(cube);
        }

        const glass = new THREE.Mesh(this.tumblerGeom, this.clearGlassMat);
        glass.castShadow = true;
        group.add(glass);

        // Angled bent café straw
        const strawShaft = new THREE.Mesh(this.strawShaftGeom, this.strawMat);
        strawShaft.position.set(0.05, 0.28, 0);
        strawShaft.rotation.z = -0.16;
        group.add(strawShaft);

        const strawTip = new THREE.Mesh(this.strawTipGeom, this.strawMat);
        strawTip.position.set(0.115, 0.535, 0);
        strawTip.rotation.z = -0.78;
        group.add(strawTip);
        break;
      }

      case 'croissant': {
        const pastry = this.buildSculptedCroissant(this.croissantMat, 1.05);
        group.add(pastry);
        break;
      }

      case 'croissant_tray_raw':
      case 'croissant_tray_baked': {
        const base = new THREE.Mesh(this.trayBaseGeom, this.walnutMat);
        base.position.y = 0.025;
        base.castShadow = true;
        group.add(base);

        const paper = new THREE.Mesh(this.trayBaseGeom, this.parchmentMat);
        paper.scale.set(0.92, 0.25, 0.9);
        paper.position.y = 0.05;
        group.add(paper);

        const mat =
          kind === 'croissant_tray_baked' ? this.croissantMat : this.doughMat;
        for (const [cx, cz] of [
          [-0.2, -0.13],
          [0.2, -0.13],
          [-0.2, 0.13],
          [0.2, 0.13],
        ]) {
          const mini = this.buildSculptedCroissant(mat, 0.58);
          mini.position.set(cx, 0.052, cz);
          group.add(mini);
        }
        break;
      }

      case 'sourdough_dough': {
        // Proofing raw sourdough boule nestled inside a spiral coiled rattan banneton basket!
        const basket = new THREE.Mesh(this.bannetonGeom, this.rattanMat);
        basket.scale.set(1.12, 1.0, 0.94);
        basket.castShadow = true;
        basket.receiveShadow = true;
        group.add(basket);

        const dough = new THREE.Mesh(this.loafGeom, this.doughMat);
        dough.scale.set(0.95, 0.72, 0.8);
        dough.position.y = 0.05;
        dough.castShadow = true;
        group.add(dough);
        break;
      }

      case 'sourdough_loaf': {
        // Authentic hearth-baked oval artisan sourdough batard with caramelized crust, golden open-crumb score & raised 3D blistered crust ear!
        const loaf = new THREE.Mesh(this.loafGeom, this.sourdoughMat);
        loaf.scale.set(1.24, 0.92, 0.88);
        loaf.castShadow = true;
        loaf.receiveShadow = true;
        group.add(loaf);

        // Golden creamy open-crumb interior exposed inside the diagonal baker's score!
        const crumbSlash = new THREE.Mesh(this.loafCrumbGeom, this.sourdoughCrumbMat);
        crumbSlash.rotation.set(0.14, 0.25, Math.PI * 0.5);
        crumbSlash.scale.set(0.85, 1.05, 1.15);
        crumbSlash.position.set(0.0, 0.245, 0.02);
        group.add(crumbSlash);

        // Curled dark-caramelized 3D crust "ear" solidly embedded into the loaf crown alongside the open-crumb slash!
        const crustEar = new THREE.Mesh(this.loafEarGeom, this.sourdoughEarMat);
        crustEar.position.set(0.0, 0.078, -0.01);
        crustEar.rotation.set(0.16, 0.22, Math.PI * 0.14);
        crustEar.scale.set(1.12, 0.8, 0.88);
        crustEar.castShadow = true;
        group.add(crustEar);
        break;
      }

      case 'avocado_toast': {
        const plate = new THREE.Mesh(this.plateGeom, this.stonewareMat);
        plate.castShadow = true;
        plate.receiveShadow = true;
        group.add(plate);

        const bread = new THREE.Mesh(this.toastBreadGeom, this.breadCrumbMat);
        bread.position.set(0, 0.05, 0.01);
        bread.castShadow = true;
        group.add(bread);

        const smash = new THREE.Mesh(this.avoSmashGeom, this.avocadoMat);
        smash.position.set(0, 0.125, 0.01);
        group.add(smash);

        // 5 fanned glossy sliced avocado crescents
        for (let i = -2; i <= 2; i += 1) {
          const slice = new THREE.Mesh(this.avoSliceGeom, this.avocadoDeepMat);
          slice.position.set(i * 0.068, 0.155, 0.01);
          slice.rotation.z = -0.22;
          slice.rotation.y = i * 0.06;
          group.add(slice);
        }

        // Halved glossy cherry tomatoes & chili flakes
        for (const [tx, tz] of [
          [-0.08, 0.04],
          [0.09, -0.03],
        ]) {
          const tom = new THREE.Mesh(this.cherryTomatoGeom, this.tomatoMat);
          tom.scale.set(1, 0.65, 1);
          tom.position.set(tx, 0.18, tz);
          group.add(tom);
        }
        for (const [fx, fz] of [
          [0, 0.02],
          [0.04, 0.06],
          [-0.04, -0.05],
        ]) {
          const fleck = new THREE.Mesh(this.fleckGeom, this.chiliMat);
          fleck.position.set(fx, 0.175, fz);
          group.add(fleck);
        }
        break;
      }

      case 'dirty_tray': {
        const base = new THREE.Mesh(this.trayBaseGeom, this.walnutMat);
        base.position.y = 0.025;
        base.castShadow = true;
        group.add(base);

        for (const rz of [-0.26, 0.26]) {
          const rail = new THREE.Mesh(this.trayRailLongGeom, this.walnutMat);
          rail.position.set(0, 0.055, rz);
          group.add(rail);
        }
        for (const rx of [-0.39, 0.39]) {
          const rail = new THREE.Mesh(this.trayRailShortGeom, this.walnutMat);
          rail.position.set(rx, 0.055, 0);
          group.add(rail);
        }

        for (const cx of [-0.18, 0.18]) {
          const cup = new THREE.Mesh(this.cupGeom, this.porcelainMat);
          cup.scale.setScalar(0.75);
          cup.position.set(cx, 0.05, -0.06);
          cup.castShadow = true;
          group.add(cup);
        }
        const plate = new THREE.Mesh(this.plateGeom, this.stonewareMat);
        plate.scale.setScalar(0.55);
        plate.position.set(0, 0.05, 0.13);
        group.add(plate);
        break;
      }

      case 'potted_monstera':
      case 'potted_fern': {
        // Boutique kraft-paper wrapped terracotta houseplant tied with rustic jute twine!
        const wrap = new THREE.Mesh(this.kraftWrapGeom, this.kraftPaperMat);
        wrap.castShadow = true;
        wrap.receiveShadow = true;
        group.add(wrap);

        const pot = new THREE.Mesh(this.nurseryPotGeom, this.terracottaPotMat);
        pot.position.y = 0.02;
        group.add(pot);

        const soil = new THREE.Mesh(this.nurserySoilGeom, this.pottingSoilMat);
        soil.rotation.x = -Math.PI * 0.5;
        soil.position.y = 0.26;
        group.add(soil);

        const twine = new THREE.Mesh(this.twineRingGeom, this.juteTwineMat);
        twine.rotation.x = Math.PI * 0.5;
        twine.position.y = 0.175;
        group.add(twine);

        for (const side of [-1, 1]) {
          const bow = new THREE.Mesh(this.twineBowGeom, this.juteTwineMat);
          bow.position.set(side * 0.032, 0.18, 0.2);
          bow.rotation.y = side * 0.35;
          group.add(bow);
        }

        if (kind === 'potted_monstera') {
          for (let i = 0; i < 5; i += 1) {
            const ang = (i / 5) * Math.PI * 2 + 0.25;
            const leaf = new THREE.Mesh(this.wrappedMonsteraLeafGeom, this.wrappedMonsteraMat);
            leaf.position.set(Math.cos(ang) * 0.04, 0.27, Math.sin(ang) * 0.04);
            leaf.rotation.y = ang;
            leaf.rotation.x = 0.42 + (i % 2) * 0.22;
            leaf.scale.setScalar(0.92 + (i % 3) * 0.12);
            leaf.castShadow = true;
            leaf.userData.skipGtao = true;
            group.add(leaf);
          }
        } else {
          for (let i = 0; i < 8; i += 1) {
            const ring = i < 5 ? 0 : 1;
            const ang = (i / (ring === 0 ? 5 : 3)) * Math.PI * 2 + ring * 0.5;
            const frond = new THREE.Mesh(this.wrappedFernFrondGeom, this.wrappedFernMat);
            frond.position.set(Math.cos(ang) * 0.03, 0.27, Math.sin(ang) * 0.03);
            frond.rotation.y = ang;
            frond.rotation.x = ring === 0 ? 0.62 : 0.25;
            frond.scale.setScalar(ring === 0 ? 1.0 : 0.8);
            frond.castShadow = true;
            frond.userData.skipGtao = true;
            group.add(frond);
          }
        }
        break;
      }

      case 'supply_basket': {
        const box = new THREE.Mesh(this.basketBoxGeom, this.walnutMat);
        box.position.y = 0.12;
        box.castShadow = true;
        group.add(box);

        const bag = new THREE.Mesh(this.beanBagGeom, this.kraftMat);
        bag.position.set(-0.18, 0.28, 0);
        bag.rotation.z = 0.08;
        group.add(bag);

        const milk = new THREE.Mesh(this.milkBottleGeom, this.porcelainMat);
        milk.position.set(0.03, 0.18, -0.05);
        group.add(milk);

        const flour = new THREE.Mesh(this.flourSackGeom, this.flourMat);
        flour.scale.set(1.1, 0.95, 1.0);
        flour.position.set(0.2, 0.28, 0.04);
        group.add(flour);
        break;
      }
    }

    return group;
  }

  dispose(): void {
    for (const t of this.textures) t.dispose();
    for (const m of this.materials) m.dispose();
    for (const g of this.geometries) g.dispose();
    this.textures.length = 0;
    this.materials.length = 0;
    this.geometries.length = 0;
  }
}
