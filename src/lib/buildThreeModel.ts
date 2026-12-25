import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { Model3DBlueprint, ModelPartShape, ModelPartSpec } from '../types';

const ALLOWED_SHAPES = new Set<ModelPartShape>([
  'box',
  'sphere',
  'cylinder',
  'cone',
  'torus',
  'capsule',
  'dodecahedron',
  'icosahedron',
  'octahedron',
  'plane',
  'ring',
  'torusKnot',
]);

export interface ExportedIdeaChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface ExportedIdeaBundle {
  format: 'api-studios-3d-idea';
  version: 1;
  exportedAt: string;
  blueprint: Model3DBlueprint;
  chat?: ExportedIdeaChatMessage[];
}

const DEG_TO_RAD = Math.PI / 180;

function createUnitGeometry(shape: ModelPartShape): THREE.BufferGeometry {
  switch (shape) {
    case 'box':
      return new THREE.BoxGeometry(1, 1, 1);
    case 'sphere':
      return new THREE.SphereGeometry(0.5, 28, 20);
    case 'cylinder':
      return new THREE.CylinderGeometry(0.5, 0.5, 1, 28);
    case 'cone':
      return new THREE.ConeGeometry(0.5, 1, 28);
    case 'capsule':
      return new THREE.CapsuleGeometry(0.25, 0.5, 10, 20);
    case 'torus':
      return new THREE.TorusGeometry(0.38, 0.12, 16, 36);
    case 'dodecahedron':
      return new THREE.DodecahedronGeometry(0.5, 0);
    case 'icosahedron':
      return new THREE.IcosahedronGeometry(0.5, 0);
    case 'octahedron':
      return new THREE.OctahedronGeometry(0.5, 0);
    case 'plane':
      return new THREE.PlaneGeometry(1, 1);
    case 'ring':
      return new THREE.RingGeometry(0.28, 0.5, 32);
    case 'torusKnot':
      return new THREE.TorusKnotGeometry(0.35, 0.1, 72, 12);
    default:
      return new THREE.BoxGeometry(1, 1, 1);
  }
}

function safeSlug(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || 'modelo-api-studios';
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildModelGroup(
  blueprint: Model3DBlueprint,
  options?: { wireframe?: boolean; castShadow?: boolean },
): THREE.Group {
  const root = new THREE.Group();
  root.name = safeSlug(blueprint.title);

  const inner = new THREE.Group();
  inner.name = 'model_parts';
  const wireframe = Boolean(options?.wireframe);
  const castShadow = Boolean(options?.castShadow);

  blueprint.parts.forEach((part, index) => {
    const geometry = createUnitGeometry(part.shape);
    const opacity =
      typeof part.opacity === 'number' ? Math.min(1, Math.max(0.15, part.opacity)) : 1;
    const isTransparent = opacity < 0.99;

    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(part.color || '#94A3B8'),
      metalness: Math.min(1, Math.max(0, part.metalness ?? 0.2)),
      roughness: Math.min(1, Math.max(0.05, part.roughness ?? 0.6)),
      wireframe,
      transparent: isTransparent,
      opacity,
      side: part.shape === 'plane' || part.shape === 'ring' ? THREE.DoubleSide : THREE.FrontSide,
    });

    if (part.emissive && (part.emissiveIntensity ?? 0) > 0) {
      material.emissive = new THREE.Color(part.emissive);
      material.emissiveIntensity = Math.min(2, Math.max(0, part.emissiveIntensity ?? 0.6));
    }

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = part.name || `pieza_${index + 1}`;
    mesh.position.set(part.position[0], part.position[1], part.position[2]);
    mesh.rotation.set(
      part.rotation[0] * DEG_TO_RAD,
      part.rotation[1] * DEG_TO_RAD,
      part.rotation[2] * DEG_TO_RAD,
    );
    mesh.scale.set(
      Math.max(0.03, part.scale[0]),
      Math.max(0.03, part.scale[1]),
      Math.max(0.03, part.scale[2]),
    );
    mesh.castShadow = castShadow && !isTransparent;
    mesh.receiveShadow = castShadow;
    inner.add(mesh);
  });

  // Normalize scale and ground bottom-center at y = 0
  root.add(inner);
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(inner);
  if (!bounds.isEmpty()) {
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bounds.getSize(size);
    bounds.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const targetMax = 3.0;
    const scaleFactor = targetMax / maxDim;

    inner.scale.setScalar(scaleFactor);
    inner.position.set(
      -center.x * scaleFactor,
      -bounds.min.y * scaleFactor,
      -center.z * scaleFactor,
    );
  }

  root.updateMatrixWorld(true);
  return root;
}

export function disposeModelGroup(group: THREE.Group): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      materials.forEach((mat) => mat.dispose());
    }
  });
}

export function setGroupWireframe(group: THREE.Group, wireframe: boolean): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      materials.forEach((mat) => {
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.wireframe = wireframe;
          mat.needsUpdate = true;
        }
      });
    }
  });
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.05,
      size / 2,
      size / 2,
      size * 0.48,
    );
    gradient.addColorStop(0, 'rgba(2, 6, 23, 0.55)');
    gradient.addColorStop(0.55, 'rgba(2, 6, 23, 0.18)');
    gradient.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export async function exportGroupToGLB(
  group: THREE.Group,
  title: string,
): Promise<string> {
  // Clone without wireframe so exported asset is always solid
  const clone = group.clone(true);
  clone.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        const cleanMat = mat.clone();
        cleanMat.wireframe = false;
        obj.material = cleanMat;
      }
    }
  });

  const exporter = new GLTFExporter();
  const filename = `${safeSlug(title)}.glb`;

  return new Promise<string>((resolve, reject) => {
    exporter.parse(
      clone,
      (result) => {
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerDownload(blob, filename);
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'model/gltf+json' });
          triggerDownload(blob, `${safeSlug(title)}.gltf`);
        }
        disposeModelGroup(clone);
        resolve(filename);
      },
      (err) => {
        disposeModelGroup(clone);
        reject(err instanceof Error ? err : new Error('Error al exportar GLB'));
      },
      { binary: true },
    );
  });
}

export function exportGroupToOBJ(group: THREE.Group, title: string): string {
  const exporter = new OBJExporter();
  const objText = exporter.parse(group);
  const filename = `${safeSlug(title)}.obj`;
  const blob = new Blob([objText], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, filename);
  return filename;
}

export function exportIdeaToJSON(
  blueprint: Model3DBlueprint,
  chat?: ExportedIdeaChatMessage[],
): string {
  const payload: ExportedIdeaBundle = {
    format: 'api-studios-3d-idea',
    version: 1,
    exportedAt: new Date().toISOString(),
    blueprint,
    ...(chat && chat.length > 0 ? { chat: chat.slice(-30) } : {}),
  };
  const filename = `${safeSlug(blueprint.title)}-idea.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerDownload(blob, filename);
  return filename;
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeVec3(
  raw: unknown,
  min: number,
  max: number,
  fallback: [number, number, number],
): [number, number, number] {
  if (!Array.isArray(raw) || raw.length < 3) return fallback;
  return [
    clampNum(raw[0], min, max, fallback[0]),
    clampNum(raw[1], min, max, fallback[1]),
    clampNum(raw[2], min, max, fallback[2]),
  ];
}

function sanitizeHexColor(raw: unknown, fallback = '#94A3B8'): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim().toUpperCase();
  }
  return fallback;
}

export function parseAndValidateIdeaJSON(rawText: string): {
  blueprint: Model3DBlueprint;
  chat: ExportedIdeaChatMessage[];
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('El archivo JSON no es válido o está dañado.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Formato de idea 3D no reconocido.');
  }

  const root = parsed as Record<string, unknown>;
  const bpCandidate =
    root.blueprint && typeof root.blueprint === 'object'
      ? (root.blueprint as Record<string, unknown>)
      : root;

  const rawParts = bpCandidate.parts;
  if (!Array.isArray(rawParts) || rawParts.length === 0) {
    throw new Error('Este archivo no contiene piezas 3D válidas.');
  }

  const safeParts: ModelPartSpec[] = rawParts.slice(0, 64).map((item, idx) => {
    const p = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const shapeCandidate = typeof p.shape === 'string' ? (p.shape as ModelPartShape) : 'box';
    const shape: ModelPartShape = ALLOWED_SHAPES.has(shapeCandidate) ? shapeCandidate : 'box';
    const part: ModelPartSpec = {
      name:
        typeof p.name === 'string' && p.name.trim()
          ? p.name.trim().slice(0, 48)
          : `pieza_${idx + 1}`,
      shape,
      position: sanitizeVec3(p.position, -20, 20, [0, 0.5, 0]),
      rotation: sanitizeVec3(p.rotation, -360, 360, [0, 0, 0]),
      scale: sanitizeVec3(p.scale, 0.03, 20, [0.5, 0.5, 0.5]),
      color: sanitizeHexColor(p.color, '#94A3B8'),
      metalness: clampNum(p.metalness, 0, 1, 0.25),
      roughness: clampNum(p.roughness, 0.05, 1, 0.55),
    };
    if (typeof p.opacity === 'number' && Number.isFinite(p.opacity)) {
      part.opacity = clampNum(p.opacity, 0.15, 1, 1);
    }
    if (typeof p.emissive === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.emissive.trim())) {
      part.emissive = p.emissive.trim().toUpperCase();
      part.emissiveIntensity = clampNum(p.emissiveIntensity, 0, 2, 0.8);
    }
    return part;
  });

  const blueprint: Model3DBlueprint = {
    id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title:
      typeof bpCandidate.title === 'string' && bpCandidate.title.trim()
        ? bpCandidate.title.trim().slice(0, 64)
        : 'Idea importada',
    description:
      typeof bpCandidate.description === 'string' && bpCandidate.description.trim()
        ? bpCandidate.description.trim().slice(0, 280)
        : 'Modelo 3D importado desde archivo JSON.',
    category:
      typeof bpCandidate.category === 'string' && bpCandidate.category.trim()
        ? bpCandidate.category.trim().slice(0, 32)
        : 'Importado',
    tips:
      typeof bpCandidate.tips === 'string' && bpCandidate.tips.trim()
        ? bpCandidate.tips.trim().slice(0, 240)
        : undefined,
    createdAt: new Date().toISOString(),
    parts: safeParts,
  };

  const safeChat: ExportedIdeaChatMessage[] = [];
  if (Array.isArray(root.chat)) {
    root.chat.slice(-20).forEach((entry) => {
      if (!entry || typeof entry !== 'object') return;
      const e = entry as Record<string, unknown>;
      if ((e.role === 'user' || e.role === 'assistant') && typeof e.text === 'string') {
        const text = e.text.trim().slice(0, 600);
        if (text) safeChat.push({ role: e.role, text });
      }
    });
  }

  return { blueprint, chat: safeChat };
}

function normalizeImportedGroup(
  loaded: THREE.Object3D,
  title: string,
  wireframe: boolean,
): { group: THREE.Group; meshCount: number } {
  const root = new THREE.Group();
  root.name = safeSlug(title);

  let meshCount = 0;
  loaded.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount += 1;
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (!obj.material) {
        obj.material = new THREE.MeshStandardMaterial({
          color: '#CBD5E1',
          metalness: 0.25,
          roughness: 0.55,
          wireframe,
        });
      } else {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m instanceof THREE.MeshStandardMaterial) {
            m.wireframe = wireframe;
          }
        });
      }
    }
  });

  if (meshCount === 0) {
    throw new Error('El archivo 3D no contiene mallas visibles.');
  }

  root.add(loaded);
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(loaded);
  if (!bounds.isEmpty()) {
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bounds.getSize(size);
    bounds.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scaleFactor = 3.0 / maxDim;
    loaded.scale.multiplyScalar(scaleFactor);
    loaded.position.set(
      loaded.position.x - center.x * scaleFactor,
      loaded.position.y - bounds.min.y * scaleFactor,
      loaded.position.z - center.z * scaleFactor,
    );
  }
  root.updateMatrixWorld(true);
  return { group: root, meshCount };
}

export async function loadExternal3DFile(
  file: File,
  wireframe = false,
): Promise<{ group: THREE.Group; title: string; meshCount: number; format: 'GLB' | 'OBJ' }> {
  const MAX_BYTES = 25 * 1024 * 1024;
  if (file.size > MAX_BYTES) {
    throw new Error('El archivo 3D supera el límite de 25 MB.');
  }

  const lower = file.name.toLowerCase();
  const baseTitle = file.name.replace(/\.(glb|gltf|obj)$/i, '').slice(0, 60) || 'Modelo importado';

  if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
    const buffer = await file.arrayBuffer();
    const loader = new GLTFLoader();
    return new Promise((resolve, reject) => {
      loader.parse(
        buffer,
        '',
        (gltf) => {
          try {
            const { group, meshCount } = normalizeImportedGroup(gltf.scene, baseTitle, wireframe);
            resolve({ group, title: baseTitle, meshCount, format: 'GLB' });
          } catch (err) {
            reject(err instanceof Error ? err : new Error('No se pudo cargar el archivo GLB/GLTF.'));
          }
        },
        () => reject(new Error('No se pudo leer el archivo GLB/GLTF. Verifica que no esté dañado.')),
      );
    });
  }

  if (lower.endsWith('.obj')) {
    const text = await file.text();
    try {
      const loader = new OBJLoader();
      const obj = loader.parse(text);
      const { group, meshCount } = normalizeImportedGroup(obj, baseTitle, wireframe);
      return { group, title: baseTitle, meshCount, format: 'OBJ' };
    } catch {
      throw new Error('No se pudo leer el archivo OBJ.');
    }
  }

  throw new Error('Formato 3D no compatible. Usa .GLB, .GLTF o .OBJ.');
}

export const STARTER_MODEL_BLUEPRINT: Model3DBlueprint = {
  id: 'starter-api-bot',
  title: 'Robot Asistente API-1',
  description:
    'Modelo de inicio compuesto por 18 piezas con visor translúcido, núcleo luminoso, articulaciones metálicas y antena superior.',
  category: 'Personaje',
  tips: 'Sube una foto o habla por micrófono para replicar cualquier objeto, o pide cambios como "hazlo rojo con alas".',
  createdAt: new Date(0).toISOString(),
  parts: [
    // Pies y base
    {
      name: 'pie_izq',
      shape: 'box',
      position: [-0.36, 0.1, 0.08],
      rotation: [0, 0, 0],
      scale: [0.34, 0.2, 0.56],
      color: '#1E293B',
      metalness: 0.72,
      roughness: 0.35,
    },
    {
      name: 'pie_der',
      shape: 'box',
      position: [0.36, 0.1, 0.08],
      rotation: [0, 0, 0],
      scale: [0.34, 0.2, 0.56],
      color: '#1E293B',
      metalness: 0.72,
      roughness: 0.35,
    },
    // Piernas
    {
      name: 'pierna_izq',
      shape: 'cylinder',
      position: [-0.36, 0.48, 0],
      rotation: [0, 0, 0],
      scale: [0.22, 0.62, 0.22],
      color: '#64748B',
      metalness: 0.8,
      roughness: 0.3,
    },
    {
      name: 'pierna_der',
      shape: 'cylinder',
      position: [0.36, 0.48, 0],
      rotation: [0, 0, 0],
      scale: [0.22, 0.62, 0.22],
      color: '#64748B',
      metalness: 0.8,
      roughness: 0.3,
    },
    // Cadera
    {
      name: 'cadera',
      shape: 'box',
      position: [0, 0.84, 0],
      rotation: [0, 0, 0],
      scale: [1.02, 0.2, 0.58],
      color: '#334155',
      metalness: 0.65,
      roughness: 0.38,
    },
    // Torso
    {
      name: 'torso_principal',
      shape: 'box',
      position: [0, 1.38, 0],
      rotation: [0, 0, 0],
      scale: [1.14, 0.92, 0.68],
      color: '#E2E8F0',
      metalness: 0.25,
      roughness: 0.34,
    },
    {
      name: 'panel_pecho',
      shape: 'box',
      position: [0, 1.44, 0.35],
      rotation: [0, 0, 0],
      scale: [0.72, 0.46, 0.08],
      color: '#0F172A',
      metalness: 0.6,
      roughness: 0.22,
    },
    {
      name: 'nucleo_energia',
      shape: 'cylinder',
      position: [0, 1.44, 0.4],
      rotation: [90, 0, 0],
      scale: [0.28, 0.06, 0.28],
      color: '#38BDF8',
      metalness: 0.15,
      roughness: 0.2,
      emissive: '#0284C7',
      emissiveIntensity: 1.2,
    },
    // Mochila trasera
    {
      name: 'mochila_bateria',
      shape: 'box',
      position: [0, 1.42, -0.44],
      rotation: [0, 0, 0],
      scale: [0.78, 0.66, 0.24],
      color: '#1E293B',
      metalness: 0.7,
      roughness: 0.38,
    },
    // Hombros y brazos
    {
      name: 'hombro_izq',
      shape: 'sphere',
      position: [-0.74, 1.68, 0],
      rotation: [0, 0, 0],
      scale: [0.34, 0.34, 0.34],
      color: '#0284C7',
      metalness: 0.45,
      roughness: 0.28,
    },
    {
      name: 'hombro_der',
      shape: 'sphere',
      position: [0.74, 1.68, 0],
      rotation: [0, 0, 0],
      scale: [0.34, 0.34, 0.34],
      color: '#0284C7',
      metalness: 0.45,
      roughness: 0.28,
    },
    {
      name: 'brazo_izq',
      shape: 'capsule',
      position: [-0.82, 1.24, 0.04],
      rotation: [8, 0, -6],
      scale: [0.36, 0.72, 0.36],
      color: '#CBD5E1',
      metalness: 0.4,
      roughness: 0.32,
    },
    {
      name: 'brazo_der',
      shape: 'capsule',
      position: [0.82, 1.24, 0.04],
      rotation: [-18, 0, 8],
      scale: [0.36, 0.72, 0.36],
      color: '#CBD5E1',
      metalness: 0.4,
      roughness: 0.32,
    },
    // Cuello y cabeza
    {
      name: 'cuello',
      shape: 'cylinder',
      position: [0, 1.94, 0],
      rotation: [0, 0, 0],
      scale: [0.28, 0.22, 0.28],
      color: '#475569',
      metalness: 0.85,
      roughness: 0.28,
    },
    {
      name: 'cabeza',
      shape: 'box',
      position: [0, 2.34, 0],
      rotation: [0, 0, 0],
      scale: [0.96, 0.66, 0.76],
      color: '#F1F5F9',
      metalness: 0.2,
      roughness: 0.28,
    },
    {
      name: 'visor_frontal',
      shape: 'box',
      position: [0, 2.36, 0.39],
      rotation: [0, 0, 0],
      scale: [0.76, 0.36, 0.08],
      color: '#0F172A',
      metalness: 0.8,
      roughness: 0.12,
      opacity: 0.82,
    },
    {
      name: 'ojo_izq',
      shape: 'sphere',
      position: [-0.2, 2.36, 0.43],
      rotation: [0, 0, 0],
      scale: [0.14, 0.14, 0.08],
      color: '#7DD3FC',
      metalness: 0.1,
      roughness: 0.15,
      emissive: '#38BDF8',
      emissiveIntensity: 1.4,
    },
    {
      name: 'ojo_der',
      shape: 'sphere',
      position: [0.2, 2.36, 0.43],
      rotation: [0, 0, 0],
      scale: [0.14, 0.14, 0.08],
      color: '#7DD3FC',
      metalness: 0.1,
      roughness: 0.15,
      emissive: '#38BDF8',
      emissiveIntensity: 1.4,
    },
    {
      name: 'antena_mastil',
      shape: 'cylinder',
      position: [0, 2.84, 0],
      rotation: [0, 0, 0],
      scale: [0.06, 0.38, 0.06],
      color: '#64748B',
      metalness: 0.9,
      roughness: 0.25,
    },
    {
      name: 'antena_punta',
      shape: 'sphere',
      position: [0, 3.06, 0],
      rotation: [0, 0, 0],
      scale: [0.16, 0.16, 0.16],
      color: '#38BDF8',
      metalness: 0.1,
      roughness: 0.18,
      emissive: '#0EA5E9',
      emissiveIntensity: 1.35,
    },
  ],
};
