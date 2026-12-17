import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type ModelSlotKey =
  | 'espresso_machine'
  | 'grinder'
  | 'stone_oven'
  | 'cold_bar'
  | 'prep_board'
  | 'display_case'
  | 'customer'
  | 'hands';

export interface ModelManifestEntry {
  /** Path relative to public root, e.g. "./models/espresso_machine.glb" */
  url: string;
  /** Optional uniform scale multiplier after auto-fitting target height */
  scale?: number;
  /** Optional Y rotation in radians to face forward */
  rotationY?: number;
  /** Target height in world meters for automatic normalization */
  targetHeight?: number;
}

interface ModelManifest {
  version: number;
  models: Partial<Record<ModelSlotKey, ModelManifestEntry>>;
}

interface LoadedTemplate {
  scene: THREE.Group;
  entry: ModelManifestEntry;
}

/**
 * Production-ready GLTF/GLB asset registry for Crumb & Cup.
 * Reads `./models/manifest.json` so missing optional `.glb` slots never emit 404 console errors,
 * auto-normalizes loaded models onto the ground plane with shadow + PBR envMap support,
 * and caches clones cleanly for 60 FPS rendering and full GPU disposal.
 */
export class AssetRegistry {
  private readonly loader = new GLTFLoader();
  private readonly templates = new Map<ModelSlotKey, LoadedTemplate>();
  private manifestLoaded = false;
  private disposed = false;

  async loadManifest(onModelReady?: (slot: ModelSlotKey) => void): Promise<void> {
    if (this.manifestLoaded || typeof fetch !== 'function') return;
    this.manifestLoaded = true;

    let manifest: ModelManifest | null = null;
    try {
      const res = await fetch('./models/manifest.json', { cache: 'no-cache' });
      if (!res.ok) return;
      manifest = (await res.json()) as ModelManifest;
    } catch {
      return;
    }

    if (!manifest || !manifest.models || this.disposed) return;

    const entries = Object.entries(manifest.models) as [
      ModelSlotKey,
      ModelManifestEntry | undefined,
    ][];

    await Promise.all(
      entries.map(async ([slot, entry]) => {
        if (!entry || !entry.url || this.disposed) return;
        try {
          const gltf = await this.loader.loadAsync(entry.url);
          if (this.disposed) {
            this.disposeGroup(gltf.scene);
            return;
          }
          const normalized = this.normalizeModel(gltf.scene, entry);
          this.templates.set(slot, { scene: normalized, entry });
          onModelReady?.(slot);
        } catch {
          // Gracefully keep procedural hero fallback if a single model fails to load
        }
      }),
    );
  }

  has(slot: ModelSlotKey): boolean {
    return this.templates.has(slot);
  }

  instantiate(slot: ModelSlotKey): THREE.Group | null {
    const tpl = this.templates.get(slot);
    if (!tpl) return null;
    return tpl.scene.clone(true);
  }

  private normalizeModel(
    raw: THREE.Group,
    entry: ModelManifestEntry,
  ): THREE.Group {
    const wrapper = new THREE.Group();
    if (entry.rotationY) {
      raw.rotation.y = entry.rotationY;
      raw.updateMatrixWorld(true);
    }
    const box = new THREE.Box3().setFromObject(raw);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const targetH = entry.targetHeight ?? 1.2;
    const autoScale = size.y > 0.001 ? targetH / size.y : 1;
    const finalScale = autoScale * (entry.scale ?? 1);

    raw.scale.setScalar(finalScale);
    raw.position.set(
      -center.x * finalScale,
      -box.min.y * finalScale,
      -center.z * finalScale,
    );

    raw.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.envMapIntensity = 1.05;
          }
        }
      }
    });

    wrapper.add(raw);
    return wrapper;
  }

  private disposeGroup(group: THREE.Object3D): void {
    const seenGeoms = new Set<THREE.BufferGeometry>();
    const seenMats = new Set<THREE.Material>();
    const seenTex = new Set<THREE.Texture>();

    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry && !seenGeoms.has(obj.geometry)) {
          seenGeoms.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat || seenMats.has(mat)) continue;
          seenMats.add(mat);
          for (const value of Object.values(mat)) {
            if (value instanceof THREE.Texture && !seenTex.has(value)) {
              seenTex.add(value);
              value.dispose();
            }
          }
          mat.dispose();
        }
      }
    });
  }

  dispose(): void {
    this.disposed = true;
    for (const tpl of this.templates.values()) {
      this.disposeGroup(tpl.scene);
    }
    this.templates.clear();
  }
}
