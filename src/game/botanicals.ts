import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  createContactShadowTexture,
  createLeafTexture,
  createTerracottaTexture,
  createWoodTexture,
} from './textures';

export type PlantSpecies = 'monstera' | 'fern' | 'snake_plant' | 'pothos';
export type PotTone = 'terracotta' | 'cream' | 'sage' | 'ochre' | 'charcoal';

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Leafy Corner Botanical Factory:
 * - Instanced 3D meadow grass (~2,200 curved blades) + blue/gold/white wildflowers (2 draw calls!)
 * - 4 distinct real sculpted houseplant species (Monstera, Fern, Snake Plant, Trailing Pothos)
 * - 3-Tier dark-iron & warm-oak plant display racks with mini glowing shelf lamps
 * - Natural branching trees with layered botanical boughs (no smooth plastic broccoli spheres)
 * - 100% shared tracked GPU resources with clean `dispose()`.
 */
export class BotanicalFactory {
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly instancedMeshes: THREE.InstancedMesh[] = [];

  private readonly potGeom: THREE.LatheGeometry;
  private readonly soilGeom: THREE.CylinderGeometry;
  private readonly monsteraLeafGeom: THREE.BufferGeometry;
  private readonly fernFrondGeom: THREE.BufferGeometry;
  private readonly snakeBladeGeom: THREE.BufferGeometry;
  private readonly pothosLeafGeom: THREE.BufferGeometry;
  private readonly stemGeom: THREE.CylinderGeometry;
  private readonly contactShadowGeom: THREE.PlaneGeometry;
  private readonly rackPostGeom: THREE.BoxGeometry;
  private readonly rackShelfGeom: RoundedBoxGeometry;
  private readonly lampShadeGeom: THREE.CylinderGeometry;
  private readonly lampBulbGeom: THREE.SphereGeometry;
  private readonly leafClusterGeom: THREE.DodecahedronGeometry;
  private readonly grassBladeGeom: THREE.BufferGeometry;
  private readonly wildflowerGeom: THREE.CircleGeometry;

  private readonly potMats: Record<PotTone, THREE.MeshStandardMaterial>;
  private readonly soilMat: THREE.MeshStandardMaterial;
  private readonly monsteraMat: THREE.MeshStandardMaterial;
  private readonly fernMat: THREE.MeshStandardMaterial;
  private readonly snakeMat: THREE.MeshStandardMaterial;
  private readonly pothosMat: THREE.MeshStandardMaterial;
  private readonly stemMat: THREE.MeshStandardMaterial;
  private readonly darkIronMat: THREE.MeshStandardMaterial;
  private readonly rackOakMat: THREE.MeshStandardMaterial;
  private readonly lampGlowMat: THREE.MeshStandardMaterial;
  private readonly barkMat: THREE.MeshStandardMaterial;
  private readonly canopyMats: THREE.MeshStandardMaterial[];
  private readonly contactShadowMat: THREE.MeshBasicMaterial;
  private readonly grassMat: THREE.MeshStandardMaterial;
  private readonly wildflowerMat: THREE.MeshStandardMaterial;

  constructor() {
    const clayTex = this.trackTex(createTerracottaTexture());
    const oakTex = this.trackTex(createWoodTexture('#A87B4F', '#7B5532', 4));
    const shadowTex = this.trackTex(createContactShadowTexture());
    const monsteraTex = this.trackTex(createLeafTexture('monstera'));
    const fernTex = this.trackTex(createLeafTexture('fern'));
    const snakeTex = this.trackTex(createLeafTexture('snake'));
    const pothosTex = this.trackTex(createLeafTexture('pothos'));

    // Sculpted ceramic/terracotta pot with rolled rim
    const potPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.17, 0.0),
      new THREE.Vector2(0.22, 0.28),
      new THREE.Vector2(0.245, 0.31),
      new THREE.Vector2(0.245, 0.36),
      new THREE.Vector2(0.215, 0.36),
      new THREE.Vector2(0.205, 0.28),
    ];
    this.potGeom = this.trackGeom(new THREE.LatheGeometry(potPts, 16));
    this.soilGeom = this.trackGeom(new THREE.CylinderGeometry(0.2, 0.19, 0.04, 14));

    // Gently cupped UV-mapped Monstera leaf card (shows crisp alpha-tested fenestration slits!)
    const mGeo = new THREE.PlaneGeometry(0.38, 0.42, 2, 4);
    const mPos = mGeo.attributes.position;
    for (let i = 0; i < mPos.count; i += 1) {
      const y = Math.max(0, mPos.getY(i) + 0.21);
      const t = THREE.MathUtils.clamp(y / 0.42, 0, 1);
      const x = mPos.getX(i);
      mPos.setY(i, y);
      mPos.setZ(i, t * t * 0.08 - Math.abs(x) * 0.12);
    }
    mGeo.computeVertexNormals();
    this.monsteraLeafGeom = this.trackGeom(mGeo);

    // Gently arched Boston Fern frond card (shows intricate alpha-tested pinnate leaflets!)
    const fernGeo = new THREE.PlaneGeometry(0.24, 0.48, 1, 5);
    const fPos = fernGeo.attributes.position;
    for (let i = 0; i < fPos.count; i += 1) {
      const y = Math.max(0, fPos.getY(i) + 0.24);
      const t = THREE.MathUtils.clamp(y / 0.48, 0, 1);
      fPos.setY(i, y);
      fPos.setZ(i, t * t * 0.2);
    }
    fernGeo.computeVertexNormals();
    this.fernFrondGeom = this.trackGeom(fernGeo);

    // Tall upright variegated Sansevieria blade card (golden rim + dark horizontal tiger bands!)
    const snakeGeo = new THREE.PlaneGeometry(0.14, 0.58, 1, 5);
    const sPos = snakeGeo.attributes.position;
    for (let i = 0; i < sPos.count; i += 1) {
      const y = Math.max(0, sPos.getY(i) + 0.29);
      const t = THREE.MathUtils.clamp(y / 0.58, 0, 1);
      sPos.setY(i, y);
      sPos.setZ(i, Math.sin(t * Math.PI) * 0.028);
    }
    snakeGeo.computeVertexNormals();
    this.snakeBladeGeom = this.trackGeom(snakeGeo);

    // Gently cupped trailing Marble Queen Pothos heart leaf card
    const pGeo = new THREE.PlaneGeometry(0.18, 0.2, 2, 2);
    const pPos = pGeo.attributes.position;
    for (let i = 0; i < pPos.count; i += 1) {
      const y = Math.max(0, pPos.getY(i) + 0.1);
      const t = THREE.MathUtils.clamp(y / 0.2, 0, 1);
      pPos.setY(i, y);
      pPos.setZ(i, t * t * 0.03);
    }
    pGeo.computeVertexNormals();
    this.pothosLeafGeom = this.trackGeom(pGeo);

    this.stemGeom = this.trackGeom(new THREE.CylinderGeometry(0.012, 0.015, 0.28, 6));
    this.contactShadowGeom = this.trackGeom(new THREE.PlaneGeometry(1, 1));
    this.rackPostGeom = this.trackGeom(new THREE.BoxGeometry(0.05, 1.48, 0.05));
    this.rackShelfGeom = this.trackGeom(new RoundedBoxGeometry(1.52, 0.05, 0.48, 2, 0.012));
    this.lampShadeGeom = this.trackGeom(new THREE.CylinderGeometry(0.075, 0.11, 0.14, 12));
    this.lampBulbGeom = this.trackGeom(new THREE.SphereGeometry(0.055, 10, 8));
    this.leafClusterGeom = this.trackGeom(new THREE.DodecahedronGeometry(0.55, 1));

    // Tapered meadow grass blade for InstancedMesh (3 segments, curved tip)
    const bladeGeo = new THREE.PlaneGeometry(0.075, 0.34, 1, 3);
    const bPos = bladeGeo.attributes.position;
    for (let i = 0; i < bPos.count; i += 1) {
      const y = Math.max(0, bPos.getY(i) + 0.17); // 0..0.34
      const t = THREE.MathUtils.clamp(y / 0.34, 0, 1);
      bPos.setX(i, bPos.getX(i) * (1 - t * 0.88));
      bPos.setY(i, y);
      bPos.setZ(i, t * t * 0.09);
    }
    bladeGeo.computeVertexNormals();
    this.grassBladeGeom = this.trackGeom(bladeGeo);
    this.wildflowerGeom = this.trackGeom(new THREE.CircleGeometry(0.068, 6));

    // --- Materials (Muted, rich Leafy Corner botanical palette) ---
    this.potMats = {
      terracotta: this.trackMat(
        new THREE.MeshStandardMaterial({ map: clayTex, roughness: 0.78 }),
      ),
      cream: this.trackMat(
        new THREE.MeshStandardMaterial({ color: '#EAE0CE', roughness: 0.56 }),
      ),
      sage: this.trackMat(
        new THREE.MeshStandardMaterial({ color: '#6E8974', roughness: 0.58 }),
      ),
      ochre: this.trackMat(
        new THREE.MeshStandardMaterial({ color: '#C6964B', roughness: 0.62 }),
      ),
      charcoal: this.trackMat(
        new THREE.MeshStandardMaterial({ color: '#3E4645', roughness: 0.64 }),
      ),
    };
    this.soilMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#463122', roughness: 0.96 }),
    );
    this.monsteraMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: monsteraTex,
        alphaTest: 0.45,
        roughness: 0.36,
        side: THREE.DoubleSide,
      }),
    );
    this.fernMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: fernTex,
        alphaTest: 0.45,
        roughness: 0.62,
        side: THREE.DoubleSide,
      }),
    );
    this.snakeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: snakeTex,
        alphaTest: 0.45,
        roughness: 0.44,
        side: THREE.DoubleSide,
      }),
    );
    this.pothosMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: pothosTex,
        alphaTest: 0.45,
        roughness: 0.4,
        side: THREE.DoubleSide,
      }),
    );
    this.stemMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#3A5F38', roughness: 0.72 }),
    );
    this.darkIronMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#2B3130',
        metalness: 0.65,
        roughness: 0.46,
      }),
    );
    this.rackOakMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.7 }),
    );
    this.lampGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#FFF1CA',
        emissive: '#FFAE42',
        emissiveIntensity: 1.85,
        roughness: 0.25,
      }),
    );
    this.barkMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#5E4432', roughness: 0.92 }),
    );
    this.canopyMats = [
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#3F6B3F', roughness: 0.84 })),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#568548', roughness: 0.82 })),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#789E4A', roughness: 0.8 })),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#8A483B', roughness: 0.84 })), // Autumn maple accent like Leafy Corner!
    ];
    this.contactShadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      }),
    );
    this.grassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        roughness: 0.86,
        side: THREE.DoubleSide,
      }),
    );
    this.wildflowerMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        roughness: 0.55,
        side: THREE.DoubleSide,
      }),
    );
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

  /** Creates a soft grounded Contact Ambient Occlusion shadow disc */
  createContactShadow(radiusX: number, radiusZ = radiusX, opacity = 1): THREE.Mesh {
    const mesh = new THREE.Mesh(this.contactShadowGeom, this.contactShadowMat);
    mesh.userData.skipGtao = true;
    mesh.rotation.x = -Math.PI * 0.5;
    mesh.position.y = 0.022;
    mesh.scale.set(radiusX * 2, radiusZ * 2, 1);
    if (opacity < 1) {
      mesh.scale.multiplyScalar(0.9);
    }
    return mesh;
  }

  /** Builds a real sculpted botanical potted houseplant (Monstera, Fern, Snake Plant, or Trailing Pothos) */
  createHouseplant(
    species: PlantSpecies,
    potTone: PotTone = 'terracotta',
    scale = 1,
    withShadow = true,
  ): THREE.Group {
    const group = new THREE.Group();
    group.scale.setScalar(scale);

    if (withShadow) {
      group.add(this.createContactShadow(0.32));
    }

    const pot = new THREE.Mesh(this.potGeom, this.potMats[potTone]);
    pot.castShadow = true;
    pot.receiveShadow = true;
    group.add(pot);

    const soil = new THREE.Mesh(this.soilGeom, this.soilMat);
    soil.position.y = 0.31;
    group.add(soil);

    switch (species) {
      case 'monstera': {
        for (let i = 0; i < 6; i += 1) {
          const angle = (i / 6) * Math.PI * 2 + 0.3;
          const tilt = 0.34 + (i % 2) * 0.24;
          const pivot = new THREE.Group();
          pivot.position.set(Math.cos(angle) * 0.05, 0.31, Math.sin(angle) * 0.05);
          pivot.rotation.y = angle;
          pivot.rotation.x = tilt;

          const stem = new THREE.Mesh(this.stemGeom, this.stemMat);
          stem.position.y = 0.14;
          pivot.add(stem);

          const leaf = new THREE.Mesh(this.monsteraLeafGeom, this.monsteraMat);
          leaf.position.set(0, 0.26, 0);
          leaf.rotation.x = 0.72;
          leaf.scale.setScalar(0.88 + (i % 3) * 0.16);
          leaf.castShadow = true;
          leaf.userData.skipGtao = true;
          pivot.add(leaf);
          group.add(pivot);
        }
        break;
      }

      case 'fern': {
        for (let i = 0; i < 11; i += 1) {
          const ring = i < 6 ? 0 : 1;
          const angle = (i / (ring === 0 ? 6 : 5)) * Math.PI * 2 + ring * 0.45;
          const frond = new THREE.Mesh(this.fernFrondGeom, this.fernMat);
          frond.position.set(Math.cos(angle) * 0.04, 0.31, Math.sin(angle) * 0.04);
          frond.rotation.y = angle;
          frond.rotation.x = ring === 0 ? 0.68 : 0.28;
          frond.scale.setScalar(ring === 0 ? 1.08 : 0.84);
          frond.castShadow = true;
          frond.userData.skipGtao = true;
          group.add(frond);
        }
        break;
      }

      case 'snake_plant': {
        for (let i = 0; i < 7; i += 1) {
          const angle = (i / 7) * Math.PI * 2;
          const r = i === 0 ? 0 : 0.085;
          const blade = new THREE.Mesh(this.snakeBladeGeom, this.snakeMat);
          blade.position.set(Math.cos(angle) * r, 0.3, Math.sin(angle) * r);
          blade.rotation.y = angle + 0.4;
          blade.rotation.x = 0.08 + (i % 3) * 0.05;
          blade.scale.set(1, 0.85 + (i % 3) * 0.18, 1);
          blade.castShadow = true;
          blade.userData.skipGtao = true;
          group.add(blade);
        }
        break;
      }

      case 'pothos': {
        // Crown + cascading trailing vines draped over pot lip
        for (let i = 0; i < 8; i += 1) {
          const angle = (i / 8) * Math.PI * 2;
          const crownLeaf = new THREE.Mesh(this.pothosLeafGeom, this.pothosMat);
          crownLeaf.position.set(Math.cos(angle) * 0.07, 0.34, Math.sin(angle) * 0.07);
          crownLeaf.rotation.y = angle;
          crownLeaf.rotation.x = 1.05;
          crownLeaf.scale.setScalar(1.05);
          crownLeaf.castShadow = true;
          crownLeaf.userData.skipGtao = true;
          group.add(crownLeaf);
        }
        for (let v = 0; v < 4; v += 1) {
          const angle = (v / 4) * Math.PI * 2 + 0.4;
          for (let step = 0; step < 3; step += 1) {
            const vineLeaf = new THREE.Mesh(this.pothosLeafGeom, this.pothosMat);
            vineLeaf.position.set(
              Math.cos(angle) * (0.24 + step * 0.025),
              0.3 - step * 0.11,
              Math.sin(angle) * (0.24 + step * 0.025),
            );
            vineLeaf.rotation.y = angle + (step % 2 === 0 ? 0.35 : -0.35);
            vineLeaf.rotation.x = 2.15;
            vineLeaf.scale.setScalar(0.95 - step * 0.1);
            vineLeaf.userData.skipGtao = true;
            group.add(vineLeaf);
          }
        }
        break;
      }
    }

    return group;
  }

  /** Leafy Corner 3-tier dark-iron & warm-oak plant display rack with warm shelf lamp! */
  createTieredPlantRack(): THREE.Group {
    const rack = new THREE.Group();
    rack.add(this.createContactShadow(0.92, 0.38));

    // 4 matte dark-iron vertical corner posts
    for (const px of [-0.72, 0.72]) {
      for (const pz of [-0.21, 0.21]) {
        const post = new THREE.Mesh(this.rackPostGeom, this.darkIronMat);
        post.position.set(px, 0.74, pz);
        post.castShadow = true;
        rack.add(post);
      }
    }

    // 3 warm oak shelves
    const shelfHeights = [0.22, 0.76, 1.32];
    for (const sy of shelfHeights) {
      const shelf = new THREE.Mesh(this.rackShelfGeom, this.rackOakMat);
      shelf.position.y = sy;
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      rack.add(shelf);
    }

    // Curated Leafy Corner botanical arrangement across all 3 shelves
    const placements: [number, number, number, PlantSpecies, PotTone, number][] = [
      [-0.48, 0.24, 0, 'snake_plant', 'terracotta', 0.62],
      [0.04, 0.24, 0.02, 'fern', 'cream', 0.68],
      [0.5, 0.24, -0.02, 'monstera', 'sage', 0.62],
      [-0.46, 0.78, 0.02, 'pothos', 'ochre', 0.66],
      [0.05, 0.78, 0, 'monstera', 'terracotta', 0.66],
      [-0.44, 1.34, 0, 'fern', 'charcoal', 0.62],
      [0.12, 1.34, 0.02, 'pothos', 'cream', 0.66],
      [0.52, 1.34, -0.02, 'snake_plant', 'ochre', 0.56],
    ];
    for (const [x, y, z, species, tone, sc] of placements) {
      const plant = this.createHouseplant(species, tone, sc, false);
      plant.position.set(x, y, z);
      rack.add(plant);
    }

    // Cozy warm mini ceramic shelf lamp on middle shelf right (blooms softly!)
    const lampBase = new THREE.Mesh(this.lampShadeGeom, this.potMats.cream);
    lampBase.position.set(0.54, 0.85, 0);
    rack.add(lampBase);
    const lampBulb = new THREE.Mesh(this.lampBulbGeom, this.lampGlowMat);
    lampBulb.position.set(0.54, 0.94, 0);
    rack.add(lampBulb);

    return rack;
  }

  /** Natural branching tree with layered botanical leaf clusters (matching Leafy Corner's garden edge!) */
  createLayeredTree(
    scale: number,
    autumnAccent = false,
  ): { root: THREE.Group; canopy: THREE.Group } {
    const root = new THREE.Group();
    root.add(this.createContactShadow(1.65 * scale, 1.45 * scale));

    const trunk = new THREE.Mesh(
      this.trackGeom(new THREE.CylinderGeometry(0.18 * scale, 0.34 * scale, 2.35 * scale, 10)),
      this.barkMat,
    );
    trunk.position.y = 1.15 * scale;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    root.add(trunk);

    // 2 organic upward spreading branches
    for (const [bx, bz, tiltZ, tiltX] of [
      [-0.36, 0.14, 0.45, 0.15],
      [0.34, -0.18, -0.42, -0.18],
    ]) {
      const branch = new THREE.Mesh(
        this.trackGeom(new THREE.CylinderGeometry(0.08 * scale, 0.14 * scale, 1.2 * scale, 8)),
        this.barkMat,
      );
      branch.position.set(bx * scale, 2.15 * scale, bz * scale);
      branch.rotation.set(tiltX, 0, tiltZ);
      branch.castShadow = true;
      root.add(branch);
    }

    const canopy = new THREE.Group();
    canopy.position.y = 2.55 * scale;
    // 13 organically overlapping, irregular multi-toned botanical boughs (airy natural silhouette, never blocky spheres!)
    const clusters: [number, number, number, number, number, number][] = [
      [0, 0.72, 0, 1.55, 1.02, 0],
      [-0.95, 0.18, 0.42, 1.24, 0.85, 1],
      [0.98, 0.24, -0.35, 1.28, 0.88, autumnAccent ? 3 : 0],
      [0.24, 0.2, 0.94, 1.18, 0.82, 2],
      [-0.42, 0.34, -0.86, 1.16, 0.84, 1],
      [-0.22, 1.22, -0.14, 1.08, 0.78, 2],
      [0.54, 0.92, 0.42, 0.98, 0.76, autumnAccent ? 3 : 1],
      [-0.78, 0.82, -0.38, 0.92, 0.72, 2],
      [0.86, 0.56, 0.58, 0.88, 0.68, autumnAccent ? 3 : 2],
      [-0.64, 0.08, 0.95, 0.84, 0.65, 0],
      [0.44, 0.14, -0.92, 0.86, 0.68, 1],
      [0.14, 1.46, 0.18, 0.78, 0.58, 2],
      [-1.22, 0.42, -0.05, 0.76, 0.6, 1],
    ];
    for (const [cx, cy, cz, sx, sy, matIdx] of clusters) {
      const bough = new THREE.Mesh(this.leafClusterGeom, this.canopyMats[matIdx]);
      bough.position.set(cx * scale, cy * scale, cz * scale);
      bough.scale.set(sx * scale, sy * scale, sx * 0.88 * scale);
      bough.rotation.set(cx * 0.5, cy * 0.8, cz * 0.4);
      bough.castShadow = true;
      bough.receiveShadow = true;
      canopy.add(bough);
    }

    root.add(canopy);
    return { root, canopy };
  }

  /**
   * Builds Leafy Corner's lush tufted wildflower meadow:
   * ~3,300 tapered 3D grass blades grouped into natural radiating 3-blade clumps
   * + ~420 delicate blue/cream/gold wildflowers in just 2 GPU draw calls!
   */
  buildInstancedMeadow(scene: THREE.Scene): {
    grassMesh: THREE.InstancedMesh;
    flowerMesh: THREE.InstancedMesh;
  } {
    const grassCount = 3300;
    const flowerCount = 420;

    const grassMesh = new THREE.InstancedMesh(
      this.grassBladeGeom,
      this.grassMat,
      grassCount,
    );
    grassMesh.receiveShadow = true;

    const flowerMesh = new THREE.InstancedMesh(
      this.wildflowerGeom,
      this.wildflowerMat,
      flowerCount,
    );

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const grassPalette = ['#4A7138', '#5B8642', '#6C984A', '#426633', '#7BA652'];
    const flowerPalette = ['#5BA4E6', '#7AC2FF', '#FFF9E6', '#F4CF5E', '#96CEFA'];

    const isClearOfPatio = (x: number, z: number): boolean => {
      // Keep slate patio (under cart + front terrace) and central walkway clean!
      if (Math.abs(x) < 12.1 && z > -7.5 && z < 1.3) return false;
      if (Math.abs(x) < 4.7 && z >= 1.3 && z < 4.7) return false;
      if (Math.abs(x) < 1.2 && z >= 4.7 && z < 8.4) return false;
      return true;
    };

    // Place organic 3-blade radiating grass clumps instead of evenly scattered single spikes!
    let placedGrass = 0;
    let tuftSeed = 0;
    while (placedGrass + 3 <= grassCount && tuftSeed < grassCount * 4) {
      tuftSeed += 1;
      const tx = (seededRand(tuftSeed * 1.13) - 0.5) * 44;
      const tz = -12 + seededRand(tuftSeed * 2.37) * 26;
      if (!isClearOfPatio(tx, tz)) continue;

      const baseScale = 0.66 + seededRand(tuftSeed * 6.9) * 0.85;
      const baseAngle = seededRand(tuftSeed * 4.7) * Math.PI * 2;
      for (let b = 0; b < 3; b += 1) {
        const bladeAngle = baseAngle + (b * Math.PI * 2) / 3 + (seededRand(tuftSeed * 3 + b) - 0.5) * 0.4;
        const offset = 0.045;
        dummy.position.set(
          tx + Math.cos(bladeAngle) * offset,
          0.01,
          tz + Math.sin(bladeAngle) * offset,
        );
        dummy.rotation.set(
          0.16 + seededRand(tuftSeed * 5 + b) * 0.24,
          bladeAngle,
          (seededRand(tuftSeed * 7 + b) - 0.5) * 0.16,
        );
        const hScale = baseScale * (0.78 + seededRand(tuftSeed * 9 + b) * 0.46);
        dummy.scale.set(baseScale * 0.88, hScale, baseScale);
        dummy.updateMatrix();
        grassMesh.setMatrixAt(placedGrass, dummy.matrix);

        color.set(grassPalette[(placedGrass + b) % grassPalette.length]);
        grassMesh.setColorAt(placedGrass, color);
        placedGrass += 1;
      }
    }
    grassMesh.count = placedGrass;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;

    let placedFlowers = 0;
    let fAttempt = 0;
    while (placedFlowers < flowerCount && fAttempt < flowerCount * 8) {
      fAttempt += 1;
      const rx = (seededRand(fAttempt * 9.3 + 500) - 0.5) * 38;
      const rz = -9.5 + seededRand(fAttempt * 11.7 + 900) * 21.5;
      if (!isClearOfPatio(rx, rz)) continue;

      dummy.position.set(rx, 0.22 + seededRand(fAttempt * 13.1) * 0.14, rz);
      dummy.rotation.set(
        -Math.PI * 0.36 + (seededRand(fAttempt * 15.7) - 0.5) * 0.34,
        seededRand(fAttempt * 17.3) * Math.PI * 2,
        0,
      );
      const sc = 0.72 + seededRand(fAttempt * 19.1) * 0.62;
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(placedFlowers, dummy.matrix);

      color.set(flowerPalette[placedFlowers % flowerPalette.length]);
      flowerMesh.setColorAt(placedFlowers, color);
      placedFlowers += 1;
    }
    flowerMesh.count = placedFlowers;
    flowerMesh.instanceMatrix.needsUpdate = true;
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;

    grassMesh.userData.skipGtao = true;
    flowerMesh.userData.skipGtao = true;
    this.instancedMeshes.push(grassMesh, flowerMesh);
    scene.add(grassMesh);
    scene.add(flowerMesh);
    return { grassMesh, flowerMesh };
  }

  dispose(): void {
    for (const im of this.instancedMeshes) im.dispose();
    for (const t of this.textures) t.dispose();
    for (const m of this.materials) m.dispose();
    for (const g of this.geometries) g.dispose();
    this.instancedMeshes.length = 0;
    this.textures.length = 0;
    this.materials.length = 0;
    this.geometries.length = 0;
  }
}
