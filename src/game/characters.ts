import * as THREE from 'three';
import { createContactShadowTexture } from './textures';

export interface HumanBuildOptions {
  shirtColor: string;
  pantsColor: string;
  hairColor: string;
  skinColor: string;
  apronColor?: string;
  hairStyle: 'bun' | 'ponytail' | 'bob' | 'short' | 'beanie';
  beanieColor?: string;
  hasGlasses?: boolean;
  isVip?: boolean;
  isChild?: boolean;
  floorRingColor?: string;
}

export interface ArticulatedHumanRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  heldAnchor: THREE.Group;
  ownedMaterials: THREE.Material[];
}

/**
 * Leafy Corner Proportional Stylized Human Character Factory (~4.8 heads tall):
 * Slender, warm, realistic everyday silhouettes with articulated legs & arms,
 * natural hair volumes, calm understated eyes, and zero Overcooked "ball-puppet" proportions!
 * 100% shared tracked geometries with clean `dispose()`.
 */
export class CharacterFactory {
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private readonly shoeGeom: THREE.CapsuleGeometry;
  private readonly legGeom: THREE.CapsuleGeometry;
  private readonly hipGeom: THREE.CylinderGeometry;
  private readonly torsoGeom: THREE.CylinderGeometry;
  private readonly shoulderGeom: THREE.SphereGeometry;
  private readonly collarGeom: THREE.TorusGeometry;
  private readonly apronBibGeom: THREE.BoxGeometry;
  private readonly apronSkirtGeom: THREE.CylinderGeometry;
  private readonly armUpperGeom: THREE.CapsuleGeometry;
  private readonly handGeom: THREE.SphereGeometry;
  private readonly neckGeom: THREE.CylinderGeometry;
  private readonly headGeom: THREE.SphereGeometry;
  private readonly noseGeom: THREE.SphereGeometry;
  private readonly eyeGeom: THREE.SphereGeometry;
  private readonly browGeom: THREE.BoxGeometry;
  private readonly hairCapGeom: THREE.SphereGeometry;
  private readonly bunGeom: THREE.SphereGeometry;
  private readonly ponytailGeom: THREE.CapsuleGeometry;
  private readonly bobSideGeom: THREE.CapsuleGeometry;
  private readonly beanieGeom: THREE.TorusGeometry;
  private readonly glassesRimGeom: THREE.TorusGeometry;
  private readonly glassesBridgeGeom: THREE.BoxGeometry;
  private readonly vipBeretGeom: THREE.CylinderGeometry;
  private readonly vipScarfGeom: THREE.TorusGeometry;
  private readonly shadowGeom: THREE.PlaneGeometry;
  private readonly ringGeom: THREE.RingGeometry;

  private readonly eyeMat: THREE.MeshStandardMaterial;
  private readonly glassesMat: THREE.MeshStandardMaterial;
  private readonly shoeSoleMat: THREE.MeshStandardMaterial;
  private readonly vipBeretMat: THREE.MeshStandardMaterial;
  private readonly vipGoldMat: THREE.MeshStandardMaterial;
  private readonly shadowMat: THREE.MeshBasicMaterial;

  constructor() {
    const shadowTex = this.trackTex(createContactShadowTexture());

    this.shoeGeom = this.trackGeom(new THREE.CapsuleGeometry(0.056, 0.08, 6, 8));
    this.legGeom = this.trackGeom(new THREE.CapsuleGeometry(0.062, 0.44, 6, 10));
    this.hipGeom = this.trackGeom(new THREE.CylinderGeometry(0.145, 0.14, 0.14, 14));
    this.torsoGeom = this.trackGeom(new THREE.CylinderGeometry(0.165, 0.135, 0.46, 16));
    this.shoulderGeom = this.trackGeom(new THREE.SphereGeometry(0.072, 10, 8));
    this.collarGeom = this.trackGeom(new THREE.TorusGeometry(0.09, 0.022, 8, 14));
    this.apronBibGeom = this.trackGeom(new THREE.BoxGeometry(0.21, 0.24, 0.035));
    this.apronSkirtGeom = this.trackGeom(
      new THREE.CylinderGeometry(0.155, 0.185, 0.34, 14, 1, false, -Math.PI * 0.55, Math.PI * 1.1),
    );
    this.armUpperGeom = this.trackGeom(new THREE.CapsuleGeometry(0.048, 0.34, 6, 10));
    this.handGeom = this.trackGeom(new THREE.SphereGeometry(0.044, 8, 8));
    this.neckGeom = this.trackGeom(new THREE.CylinderGeometry(0.052, 0.06, 0.1, 10));
    this.headGeom = this.trackGeom(new THREE.SphereGeometry(0.165, 18, 16));
    this.noseGeom = this.trackGeom(new THREE.SphereGeometry(0.02, 8, 8));
    this.eyeGeom = this.trackGeom(new THREE.SphereGeometry(0.019, 8, 8));
    this.browGeom = this.trackGeom(new THREE.BoxGeometry(0.046, 0.011, 0.012));
    this.hairCapGeom = this.trackGeom(
      new THREE.SphereGeometry(0.176, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    );
    this.bunGeom = this.trackGeom(new THREE.SphereGeometry(0.078, 12, 10));
    this.ponytailGeom = this.trackGeom(new THREE.CapsuleGeometry(0.046, 0.14, 6, 8));
    this.bobSideGeom = this.trackGeom(new THREE.CapsuleGeometry(0.052, 0.16, 6, 8));
    this.beanieGeom = this.trackGeom(new THREE.TorusGeometry(0.165, 0.038, 8, 16));
    this.glassesRimGeom = this.trackGeom(new THREE.TorusGeometry(0.038, 0.006, 6, 14));
    this.glassesBridgeGeom = this.trackGeom(new THREE.BoxGeometry(0.026, 0.008, 0.008));
    this.vipBeretGeom = this.trackGeom(new THREE.CylinderGeometry(0.21, 0.165, 0.075, 16));
    this.vipScarfGeom = this.trackGeom(new THREE.TorusGeometry(0.125, 0.035, 8, 16));
    this.shadowGeom = this.trackGeom(new THREE.PlaneGeometry(0.76, 0.76));
    this.ringGeom = this.trackGeom(new THREE.RingGeometry(0.34, 0.42, 24));

    this.eyeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#261D18', roughness: 0.24 }),
    );
    this.glassesMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#2F2622',
        metalness: 0.7,
        roughness: 0.25,
      }),
    );
    this.shoeSoleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#3A322D', roughness: 0.85 }),
    );
    this.vipBeretMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#7D2C3A', roughness: 0.78 }),
    );
    this.vipGoldMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#D6A447', roughness: 0.42, metalness: 0.25 }),
    );
    this.shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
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

  build(opts: HumanBuildOptions): ArticulatedHumanRig {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    const ownedMaterials: THREE.Material[] = [];

    const ownMat = <T extends THREE.Material>(m: T): T => {
      ownedMaterials.push(m);
      return m;
    };

    const shirtMat = ownMat(
      new THREE.MeshStandardMaterial({ color: opts.shirtColor, roughness: 0.8 }),
    );
    const pantsMat = ownMat(
      new THREE.MeshStandardMaterial({ color: opts.pantsColor, roughness: 0.85 }),
    );
    const hairMat = ownMat(
      new THREE.MeshStandardMaterial({ color: opts.hairColor, roughness: 0.84 }),
    );
    const skinMat = ownMat(
      new THREE.MeshStandardMaterial({ color: opts.skinColor, roughness: 0.66 }),
    );

    // Soft grounded Contact AO shadow directly beneath feet
    const contactShadow = new THREE.Mesh(this.shadowGeom, this.shadowMat);
    contactShadow.userData.skipGtao = true;
    contactShadow.rotation.x = -Math.PI * 0.5;
    contactShadow.position.y = 0.024;
    root.add(contactShadow);

    if (opts.floorRingColor) {
      const ringMat = ownMat(
        new THREE.MeshBasicMaterial({
          color: opts.floorRingColor,
          transparent: true,
          opacity: 0.52,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const ring = new THREE.Mesh(this.ringGeom, ringMat);
      ring.userData.skipGtao = true;
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.y = 0.032;
      root.add(ring);
    }

    // Articulated Left & Right Legs (hip pivot at y = 0.62)
    const buildLeg = (side: -1 | 1): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.088, 0.62, 0);

      const leg = new THREE.Mesh(this.legGeom, pantsMat);
      leg.position.y = -0.28;
      leg.castShadow = true;
      pivot.add(leg);

      const shoe = new THREE.Mesh(this.shoeGeom, this.shoeSoleMat);
      shoe.rotation.x = Math.PI * 0.5;
      shoe.position.set(0, -0.56, 0.04);
      shoe.castShadow = true;
      pivot.add(shoe);

      return pivot;
    };

    const leftLegPivot = buildLeg(-1);
    const rightLegPivot = buildLeg(1);
    bodyGroup.add(leftLegPivot);
    bodyGroup.add(rightLegPivot);

    // Pelvis / Hips
    const hip = new THREE.Mesh(this.hipGeom, pantsMat);
    hip.position.y = 0.64;
    hip.castShadow = true;
    bodyGroup.add(hip);

    // Slender human torso
    const torso = new THREE.Mesh(this.torsoGeom, shirtMat);
    torso.position.y = 0.92;
    torso.scale.set(1.06, 1, 0.78);
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyGroup.add(torso);

    // Rounded shoulders
    for (const sx of [-0.175, 0.175]) {
      const sh = new THREE.Mesh(this.shoulderGeom, shirtMat);
      sh.position.set(sx, 1.09, 0);
      sh.castShadow = true;
      bodyGroup.add(sh);
    }

    // Subtle neckline collar
    const collar = new THREE.Mesh(this.collarGeom, shirtMat);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.set(0, 1.15, 0.01);
    bodyGroup.add(collar);

    // Optional Café Barista Apron (for Bari, Milo, and Busboy Nadav)
    if (opts.apronColor) {
      const apronMat = ownMat(
        new THREE.MeshStandardMaterial({ color: opts.apronColor, roughness: 0.78 }),
      );
      const bib = new THREE.Mesh(this.apronBibGeom, apronMat);
      bib.position.set(0, 0.96, 0.12);
      bib.castShadow = true;
      bodyGroup.add(bib);

      const skirt = new THREE.Mesh(this.apronSkirtGeom, apronMat);
      skirt.position.set(0, 0.68, 0.01);
      skirt.scale.set(1.05, 1, 0.85);
      skirt.castShadow = true;
      bodyGroup.add(skirt);
    }

    // Articulated Left & Right Arms (shoulder pivot at y = 1.09)
    const buildArm = (side: -1 | 1): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.21, 1.09, 0);

      const arm = new THREE.Mesh(this.armUpperGeom, shirtMat);
      arm.position.set(0, -0.2, 0.02);
      arm.castShadow = true;
      pivot.add(arm);

      const hand = new THREE.Mesh(this.handGeom, skinMat);
      hand.position.set(0, -0.42, 0.04);
      hand.castShadow = true;
      pivot.add(hand);

      return pivot;
    };

    const leftArmPivot = buildArm(-1);
    const rightArmPivot = buildArm(1);
    bodyGroup.add(leftArmPivot);
    bodyGroup.add(rightArmPivot);

    // Proportional Neck & Oval Human Head
    const neck = new THREE.Mesh(this.neckGeom, skinMat);
    neck.position.set(0, 1.2, 0);
    bodyGroup.add(neck);

    const head = new THREE.Mesh(this.headGeom, skinMat);
    head.position.set(0, 1.38, 0.01);
    head.scale.set(0.92, 1.08, 0.96);
    head.castShadow = true;
    bodyGroup.add(head);

    // Calm, understated Leafy Corner facial features (NO cartoon black smile ring, NO giant blush!)
    const nose = new THREE.Mesh(this.noseGeom, skinMat);
    nose.position.set(0, 1.36, 0.165);
    nose.scale.set(0.75, 1.0, 1.15);
    bodyGroup.add(nose);

    for (const ex of [-0.056, 0.056]) {
      const eye = new THREE.Mesh(this.eyeGeom, this.eyeMat);
      eye.position.set(ex, 1.39, 0.152);
      bodyGroup.add(eye);

      const brow = new THREE.Mesh(this.browGeom, hairMat);
      brow.position.set(ex, 1.43, 0.15);
      brow.rotation.z = ex < 0 ? 0.06 : -0.06;
      bodyGroup.add(brow);
    }

    if (opts.hasGlasses) {
      for (const gx of [-0.056, 0.056]) {
        const rim = new THREE.Mesh(this.glassesRimGeom, this.glassesMat);
        rim.position.set(gx, 1.39, 0.168);
        bodyGroup.add(rim);
      }
      const bridge = new THREE.Mesh(this.glassesBridgeGeom, this.glassesMat);
      bridge.position.set(0, 1.392, 0.17);
      bodyGroup.add(bridge);
    }

    // Layered Hairstyles matching Leafy Corner characters
    const hairCap = new THREE.Mesh(this.hairCapGeom, hairMat);
    hairCap.position.set(0, 1.405, -0.01);
    hairCap.scale.set(0.95, 1.04, 0.98);
    hairCap.castShadow = true;
    bodyGroup.add(hairCap);

    if (opts.hairStyle === 'bun') {
      const bun = new THREE.Mesh(this.bunGeom, hairMat);
      bun.position.set(0, 1.59, -0.08);
      bun.castShadow = true;
      bodyGroup.add(bun);
    } else if (opts.hairStyle === 'ponytail') {
      const pony = new THREE.Mesh(this.ponytailGeom, hairMat);
      pony.position.set(0, 1.34, -0.18);
      pony.rotation.x = 0.32;
      pony.castShadow = true;
      bodyGroup.add(pony);
    } else if (opts.hairStyle === 'bob') {
      for (const sx of [-0.14, 0.14]) {
        const sideLock = new THREE.Mesh(this.bobSideGeom, hairMat);
        sideLock.position.set(sx, 1.33, -0.03);
        sideLock.castShadow = true;
        bodyGroup.add(sideLock);
      }
    } else if (opts.hairStyle === 'beanie') {
      const beanieMat = ownMat(
        new THREE.MeshStandardMaterial({
          color: opts.beanieColor ?? '#5E7C6B',
          roughness: 0.86,
        }),
      );
      const cuff = new THREE.Mesh(this.beanieGeom, beanieMat);
      cuff.rotation.x = Math.PI * 0.5;
      cuff.position.set(0, 1.46, -0.005);
      bodyGroup.add(cuff);
      const crown = new THREE.Mesh(this.hairCapGeom, beanieMat);
      crown.position.set(0, 1.44, -0.01);
      crown.scale.set(0.98, 1.05, 1.0);
      crown.castShadow = true;
      bodyGroup.add(crown);
    }

    if (opts.isVip) {
      const beret = new THREE.Mesh(this.vipBeretGeom, this.vipBeretMat);
      beret.position.set(0.03, 1.56, -0.01);
      beret.rotation.z = -0.16;
      beret.castShadow = true;
      bodyGroup.add(beret);

      const scarf = new THREE.Mesh(this.vipScarfGeom, this.vipGoldMat);
      scarf.rotation.x = Math.PI * 0.5;
      scarf.position.set(0, 1.17, 0.01);
      bodyGroup.add(scarf);
    }

    // Carried item anchor cradled naturally in front of the hands
    const heldAnchor = new THREE.Group();
    heldAnchor.position.set(0, 0.88, 0.36);
    heldAnchor.scale.setScalar(0.95);
    bodyGroup.add(heldAnchor);

    if (opts.isChild) {
      bodyGroup.scale.set(0.74, 0.7, 0.74);
    } else {
      bodyGroup.scale.set(1.02, 1.04, 1.02);
    }

    root.add(bodyGroup);
    return {
      root,
      bodyGroup,
      leftLegPivot,
      rightLegPivot,
      leftArmPivot,
      rightArmPivot,
      heldAnchor,
      ownedMaterials,
    };
  }

  /** Animates natural leg stride, seated bench knee bend, and carrying arm cradle (zero allocations) */
  animatePose(
    rig: ArticulatedHumanRig,
    opts: {
      walkCycle: number;
      isMoving: boolean;
      isSeated?: boolean;
      isCarrying: boolean;
    },
  ): void {
    if (opts.isSeated) {
      rig.leftLegPivot.rotation.x = -Math.PI * 0.46;
      rig.rightLegPivot.rotation.x = -Math.PI * 0.46;
    } else if (opts.isMoving) {
      const swing = Math.sin(opts.walkCycle) * 0.48;
      rig.leftLegPivot.rotation.x = swing;
      rig.rightLegPivot.rotation.x = -swing;
    } else {
      rig.leftLegPivot.rotation.x = 0;
      rig.rightLegPivot.rotation.x = 0;
    }

    if (opts.isCarrying) {
      // Gently lift both arms forward to cradle cup/pastry/tray
      rig.leftArmPivot.rotation.x = -0.78;
      rig.rightArmPivot.rotation.x = -0.78;
      rig.leftArmPivot.rotation.z = 0.14;
      rig.rightArmPivot.rotation.z = -0.14;
    } else if (opts.isMoving && !opts.isSeated) {
      const armSwing = Math.sin(opts.walkCycle) * 0.36;
      rig.leftArmPivot.rotation.x = -armSwing;
      rig.rightArmPivot.rotation.x = armSwing;
      rig.leftArmPivot.rotation.z = 0.08;
      rig.rightArmPivot.rotation.z = -0.08;
    } else {
      rig.leftArmPivot.rotation.x = opts.isSeated ? -0.32 : 0;
      rig.rightArmPivot.rotation.x = opts.isSeated ? -0.32 : 0;
      rig.leftArmPivot.rotation.z = 0.08;
      rig.rightArmPivot.rotation.z = -0.08;
    }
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
