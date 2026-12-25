import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Box,
  Download,
  FileCode2,
  Film,
  FolderOpen,
  Grid,
  History,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  Plug,
  Plus,
  RotateCcw,
  RotateCw,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Model3DBlueprint } from '../types';
import { RobloxBridgePanel } from './RobloxBridgePanel';
import { VideoStudioPanel } from './VideoStudioPanel';
import {
  ExportedIdeaChatMessage,
  STARTER_MODEL_BLUEPRINT,
  buildModelGroup,
  createContactShadowTexture,
  disposeModelGroup,
  exportGroupToGLB,
  exportGroupToOBJ,
  exportIdeaToJSON,
  loadExternal3DFile,
  parseAndValidateIdeaJSON,
  setGroupWireframe,
} from '../lib/buildThreeModel';

interface ModelStudioProps {
  userEmail: string;
  initialTab?: 'model3d' | 'videos' | 'roblox';
  trialRobloxToken?: string | null;
  trialVideoToken?: string | null;
  savedModels: Model3DBlueprint[];
  onSaveModel: (model: Model3DBlueprint) => void;
  onDeleteModel: (id: string) => void;
  onOpenCatalog: () => void;
}

interface StudioChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageUrl?: string;
  blueprintTitle?: string;
  partsCount?: number;
  timestamp: string;
}

interface ExternalModelMeta {
  title: string;
  meshCount: number;
  format: 'GLB' | 'OBJ';
}

interface SpeechRecAltLike {
  transcript: string;
}
interface SpeechRecResultLike {
  isFinal: boolean;
  0: SpeechRecAltLike;
}
interface SpeechRecEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecResultLike>;
}
interface SpeechRecErrorEventLike {
  error: string;
}
interface SpeechRecLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecEventLike) => void) | null;
  onerror: ((ev: SpeechRecErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecCtor = new () => SpeechRecLike;

const QUICK_STARTERS: Array<{ label: string; prompt: string }> = [
  {
    label: 'Coche deportivo',
    prompt: 'Coche deportivo futurista rojo metálico con alerón negro, faros LED azules y rines deportivos.',
  },
  {
    label: 'Casa moderna',
    prompt: 'Casa moderna minimalista de dos pisos con paredes blancas, ventanales oscuros y terraza de madera.',
  },
  {
    label: 'Espada medieval',
    prompt: 'Espada medieval plateada con guarda dorada, gema azul luminosa y empuñadura de cuero.',
  },
  {
    label: 'Árbol Navidad',
    prompt: 'Árbol de Navidad verde en capas con tronco de madera, esferas rojas y doradas y estrella luminosa arriba.',
  },
];

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
}

function getSpeechCtor(): SpeechRecCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecCtor;
    webkitSpeechRecognition?: SpeechRecCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

async function compressImageFile(
  file: File,
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen inválido.'));
      img.onload = () => {
        const maxSide = 1024;
        let width = img.width;
        let height = img.height;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.84);
        resolve({
          base64: compressedDataUrl.replace(/^data:image\/jpeg;base64,/, ''),
          mimeType: 'image/jpeg',
          previewUrl: compressedDataUrl,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function createWelcomeMessage(): StudioChatMessage {
  return {
    id: `welcome-${Date.now()}`,
    role: 'assistant',
    text: '¡Hola! Dime por chat o por micrófono qué quieres crear en 3D. También puedes subir una foto o importar un archivo .JSON, .GLB u .OBJ.',
    timestamp: nowTimeLabel(),
  };
}

export const ModelStudio: React.FC<ModelStudioProps> = ({
  userEmail,
  initialTab = 'model3d',
  trialRobloxToken = null,
  trialVideoToken = null,
  savedModels,
  onSaveModel,
  onDeleteModel,
  onOpenCatalog,
}) => {
  const [activeTab, setActiveTab] = useState<'model3d' | 'videos' | 'roblox'>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [activeModel, setActiveModel] = useState<Model3DBlueprint>(
    () => savedModels[0] || STARTER_MODEL_BLUEPRINT,
  );
  const [externalMeta, setExternalMeta] = useState<ExternalModelMeta | null>(null);
  const [messages, setMessages] = useState<StudioChatMessage[]>(() => [createWelcomeMessage()]);
  const [draft, setDraft] = useState('');
  const [chatMode, setChatMode] = useState<'create' | 'refine'>('create');

  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');

  const [attachedImgBase64, setAttachedImgBase64] = useState<string | null>(null);
  const [attachedImgMime, setAttachedImgMime] = useState<string | null>(null);
  const [attachedImgPreview, setAttachedImgPreview] = useState<string | null>(null);
  const [attachedImgName, setAttachedImgName] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [statusToast, setStatusToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const [autoRotate, setAutoRotate] = useState(true);
  const [wireframe, setWireframe] = useState(false);
  const [showGrid, setShowGrid] = useState(true);

  const [showHistory, setShowHistory] = useState(false);
  const [openMenu, setOpenMenu] = useState<'import' | 'export' | null>(null);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const ideaJsonInputRef = useRef<HTMLInputElement | null>(null);
  const model3dInputRef = useRef<HTMLInputElement | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecLike | null>(null);

  const modelGroupRef = useRef<THREE.Group | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const isSoftwareGlRef = useRef<boolean>(false);
  const wireframeRef = useRef<boolean>(wireframe);
  const autoRotateRef = useRef<boolean>(autoRotate);
  const activeModelRef = useRef<Model3DBlueprint>(activeModel);

  const showToast = (kind: 'ok' | 'err', text: string) => {
    setStatusToast({ kind, text });
  };

  useEffect(() => {
    if (!statusToast) return;
    const t = window.setTimeout(() => setStatusToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [statusToast]);

  useEffect(() => {
    chatScrollRef.current?.scrollTo({
      top: chatScrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, isGenerating]);

  // Close Import / Export menus on outside click
  useEffect(() => {
    if (!openMenu) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', onDocClick);
    return () => window.removeEventListener('mousedown', onDocClick);
  }, [openMenu]);

  useEffect(() => {
    wireframeRef.current = wireframe;
    if (modelGroupRef.current) {
      setGroupWireframe(modelGroupRef.current, wireframe);
      requestRenderRef.current?.();
    }
  }, [wireframe]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate && !isSoftwareGlRef.current;
    }
    requestRenderRef.current?.();
  }, [autoRotate]);

  useEffect(() => {
    if (gridRef.current) {
      gridRef.current.visible = showGrid;
      requestRenderRef.current?.();
    }
  }, [showGrid]);

  useEffect(() => {
    activeModelRef.current = activeModel;
  }, [activeModel]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop errors on unmount
      }
    };
  }, []);

  const swapSceneGroup = (nextGroup: THREE.Group) => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (modelGroupRef.current) {
      scene.remove(modelGroupRef.current);
      disposeModelGroup(modelGroupRef.current);
    }
    scene.add(nextGroup);
    modelGroupRef.current = nextGroup;
    requestRenderRef.current?.();
  };

  const handleResetCamera = () => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    camera.position.set(4.1, 3.0, 5.1);
    controls.target.set(0, 1.35, 0);
    controls.update();
    requestRenderRef.current?.();
  };

  // Mount Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (probeGl) {
        const ext = probeGl.getExtension('WEBGL_debug_renderer_info');
        if (ext) {
          const rendererStr = String(
            probeGl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '',
          ).toLowerCase();
          if (/swiftshader|llvmpipe|software|mesa offscreen|angle.*swiftshader/.test(rendererStr)) {
            isSoftwareGl = true;
          }
        }
      }
    } catch {
      isSoftwareGl = false;
    }
    isSoftwareGlRef.current = isSoftwareGl;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#091324');
    scene.fog = new THREE.Fog('#091324', 10, 26);
    sceneRef.current = scene;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(4.1, 3.0, 5.1);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.35, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = true;
    controls.minDistance = 2.0;
    controls.maxDistance = 14.0;
    controls.maxPolarAngle = Math.PI * 0.492;
    controls.autoRotate = autoRotateRef.current && !isSoftwareGl;
    controls.autoRotateSpeed = 1.0;
    controls.update();
    controlsRef.current = controls;

    // 3-point studio lighting
    scene.add(new THREE.HemisphereLight('#BFDBFE', '#1E293B', 0.95));

    const keyLight = new THREE.DirectionalLight('#FFF5E4', 2.05);
    keyLight.position.set(5.2, 8.0, 5.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.camera.left = -4.5;
      keyLight.shadow.camera.right = 4.5;
      keyLight.shadow.camera.top = 4.5;
      keyLight.shadow.camera.bottom = -4.5;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38BDF8', 0.9);
    rimLight.position.set(-5.0, 4.2, -5.0);
    scene.add(rimLight);

    // Stage floor, grid & contact shadow
    const stageGeo = new THREE.CircleGeometry(7.2, 64);
    const stageMat = new THREE.MeshStandardMaterial({
      color: '#0D1B33',
      roughness: 0.9,
      metalness: 0.1,
    });
    const stage = new THREE.Mesh(stageGeo, stageMat);
    stage.rotation.x = -Math.PI / 2;
    stage.position.y = -0.008;
    stage.receiveShadow = !isSoftwareGl;
    scene.add(stage);

    const grid = new THREE.GridHelper(10, 20, '#1E3A5F', '#14243D');
    grid.position.y = -0.003;
    grid.visible = showGrid;
    scene.add(grid);
    gridRef.current = grid;

    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(4.4, 4.4);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.001;
    scene.add(shadowDisc);

    // Initial blueprint
    const initialGroup = buildModelGroup(activeModelRef.current, {
      wireframe: wireframeRef.current,
      castShadow: !isSoftwareGl,
    });
    scene.add(initialGroup);
    modelGroupRef.current = initialGroup;

    let rafId: number | null = null;
    let disposed = false;

    const renderFrame = () => {
      rafId = null;
      if (disposed) return;
      const stillMoving = controls.update();
      renderer.render(scene, camera);
      if (!isSoftwareGl && (stillMoving || (controls.autoRotate && autoRotateRef.current))) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const requestRender = () => {
      if (disposed || rafId !== null) return;
      rafId = window.requestAnimationFrame(renderFrame);
    };
    requestRenderRef.current = requestRender;

    controls.addEventListener('change', requestRender);
    requestRender();

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 1);
      const h = Math.max(Math.floor(entry.contentRect.height), 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    return () => {
      disposed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      if (modelGroupRef.current) {
        scene.remove(modelGroupRef.current);
        disposeModelGroup(modelGroupRef.current);
        modelGroupRef.current = null;
      }
      stageGeo.dispose();
      stageMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyBlueprintToScene = (bp: Model3DBlueprint) => {
    setExternalMeta(null);
    setActiveModel(bp);
    const group = buildModelGroup(bp, {
      wireframe: wireframeRef.current,
      castShadow: !isSoftwareGlRef.current,
    });
    swapSceneGroup(group);
    handleResetCamera();
  };

  const handleClearAttachment = () => {
    setAttachedImgBase64(null);
    setAttachedImgMime(null);
    setAttachedImgPreview(null);
    setAttachedImgName(null);
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const handleImageFile = async (file: File) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast('err', 'Usa una foto PNG, JPG o WebP.');
      return;
    }
    try {
      const compressed = await compressImageFile(file);
      setAttachedImgBase64(compressed.base64);
      setAttachedImgMime(compressed.mimeType);
      setAttachedImgPreview(compressed.previewUrl);
      setAttachedImgName(file.name);
      showToast('ok', 'Foto lista. Ahora escribe o habla y pulsa Enviar.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'No se pudo cargar la foto.');
    }
  };

  const handleImportIdeaJson = async (file: File) => {
    setIsImporting(true);
    try {
      const text = await file.text();
      const { blueprint, chat } = parseAndValidateIdeaJSON(text);
      applyBlueprintToScene(blueprint);
      onSaveModel(blueprint);
      setChatMode('refine');
      if (chat.length > 0) {
        setMessages([
          ...chat.map((m, idx) => ({
            id: `imp-${Date.now()}-${idx}`,
            role: m.role,
            text: m.text,
            timestamp: nowTimeLabel(),
          })),
          {
            id: `imp-ok-${Date.now()}`,
            role: 'assistant',
            text: `Idea "${blueprint.title}" importada (${blueprint.parts.length} piezas). Dime si quieres cambiar algo.`,
            blueprintTitle: blueprint.title,
            partsCount: blueprint.parts.length,
            timestamp: nowTimeLabel(),
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `imp-ok-${Date.now()}`,
            role: 'assistant',
            text: `Idea "${blueprint.title}" importada (${blueprint.parts.length} piezas). Ya puedes seguir editándola por chat.`,
            blueprintTitle: blueprint.title,
            partsCount: blueprint.parts.length,
            timestamp: nowTimeLabel(),
          },
        ]);
      }
      showToast('ok', `Idea importada: ${blueprint.title}`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'No se pudo importar la idea.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleImportExternal3D = async (file: File) => {
    setIsImporting(true);
    try {
      const loaded = await loadExternal3DFile(file, wireframeRef.current);
      swapSceneGroup(loaded.group);
      handleResetCamera();
      setExternalMeta({
        title: loaded.title,
        meshCount: loaded.meshCount,
        format: loaded.format,
      });
      setChatMode('create');
      setMessages((prev) => [
        ...prev,
        {
          id: `ext-${Date.now()}`,
          role: 'assistant',
          text: `Archivo 3D "${loaded.title}.${loaded.format.toLowerCase()}" cargado en el visor (${loaded.meshCount} mallas). Puedes rotarlo, activar la malla o volver a exportarlo.`,
          timestamp: nowTimeLabel(),
        },
      ]);
      showToast('ok', `Modelo ${loaded.format} importado: ${loaded.title}`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'No se pudo cargar el archivo 3D.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleUniversalFileDrop = async (file: File) => {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.json')) {
      await handleImportIdeaJson(file);
      return;
    }
    if (lower.endsWith('.glb') || lower.endsWith('.gltf') || lower.endsWith('.obj')) {
      await handleImportExternal3D(file);
      return;
    }
    if (file.type.startsWith('image/')) {
      await handleImageFile(file);
      return;
    }
    showToast('err', 'Archivo no compatible. Usa .JSON, .GLB, .GLTF, .OBJ o imagen.');
  };

  const handleSendChat = async (customText?: string) => {
    const textToSend = (customText !== undefined ? customText : draft).trim();
    if (isGenerating) return;
    if (!textToSend && !attachedImgBase64) {
      showToast('err', 'Escribe una idea, habla por micrófono o sube una foto.');
      return;
    }

    const isRefinement = chatMode === 'refine' && !externalMeta;
    const userMsg: StudioChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: textToSend || 'Replica el objeto de esta foto en 3D.',
      imageUrl: attachedImgPreview || undefined,
      timestamp: nowTimeLabel(),
    };

    const imgPayload = attachedImgBase64
      ? { imageBase64: attachedImgBase64, imageMimeType: attachedImgMime || 'image/jpeg' }
      : {};

    setMessages((prev) => [...prev, userMsg]);
    if (customText === undefined) setDraft('');
    handleClearAttachment();
    setIsGenerating(true);

    try {
      const response = await fetch('/api/ai/model-3d', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: textToSend,
          ...imgPayload,
          isRefinement,
          currentModel: isRefinement ? activeModel : undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'No se pudo construir el modelo 3D.');
      }

      const generated = data as Model3DBlueprint;
      applyBlueprintToScene(generated);
      onSaveModel(generated);
      setChatMode('refine');

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: `${generated.description} Puedes pedirme cambios ahora mismo (colores, tamaño o nuevas piezas).`,
          blueprintTitle: generated.title,
          partsCount: generated.parts.length,
          timestamp: nowTimeLabel(),
        },
      ]);
      showToast('ok', `Modelo listo: ${generated.title}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al generar el modelo 3D.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: `No pude completar ese cambio: ${msg}`,
          timestamp: nowTimeLabel(),
        },
      ]);
      showToast('err', msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleToggleVoice = () => {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListening(false);
      setInterimText('');
      return;
    }

    const Ctor = getSpeechCtor();
    if (!Ctor) {
      showToast('err', 'Tu navegador no soporta micrófono. Prueba Chrome o Edge.');
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = 'es-ES';
      rec.continuous = false;
      rec.interimResults = true;
      rec.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          const text = res[0]?.transcript || '';
          if (res.isFinal) finalChunk += text;
          else interimChunk += text;
        }
        if (finalChunk.trim()) {
          setDraft((prev) => (prev ? `${prev.trim()} ${finalChunk.trim()}` : finalChunk.trim()));
        }
        setInterimText(interimChunk.trim());
      };
      rec.onerror = () => {
        setIsListening(false);
        setInterimText('');
        showToast('err', 'No se pudo escuchar el micrófono. Revisa los permisos.');
      };
      rec.onend = () => {
        setIsListening(false);
        setInterimText('');
      };
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      showToast('err', 'No se pudo iniciar el micrófono.');
    }
  };

  const handleNewIdea = () => {
    setChatMode('create');
    setExternalMeta(null);
    setMessages([createWelcomeMessage()]);
    handleClearAttachment();
    setDraft('');
    showToast('ok', 'Listo para crear una nueva idea 3D.');
  };

  const handleExportGLB = async () => {
    setOpenMenu(null);
    if (!modelGroupRef.current) return;
    try {
      const filename = await exportGroupToGLB(
        modelGroupRef.current,
        externalMeta?.title || activeModel.title,
      );
      showToast('ok', `Exportado ${filename}`);
    } catch {
      showToast('err', 'No se pudo exportar el archivo .GLB.');
    }
  };

  const handleExportOBJ = () => {
    setOpenMenu(null);
    if (!modelGroupRef.current) return;
    try {
      const filename = exportGroupToOBJ(
        modelGroupRef.current,
        externalMeta?.title || activeModel.title,
      );
      showToast('ok', `Exportado ${filename}`);
    } catch {
      showToast('err', 'No se pudo exportar el archivo .OBJ.');
    }
  };

  const handleExportIdeaJSON = () => {
    setOpenMenu(null);
    if (externalMeta) {
      showToast('err', 'Para guardar un .JSON usa un modelo creado o importado por chat.');
      return;
    }
    const simplifiedChat: ExportedIdeaChatMessage[] = messages
      .filter((m) => !m.id.startsWith('welcome-'))
      .map((m) => ({ role: m.role, text: m.text }));
    const filename = exportIdeaToJSON(activeModel, simplifiedChat);
    showToast('ok', `Idea exportada: ${filename}`);
  };

  const displayedTitle = externalMeta ? externalMeta.title : activeModel.title;
  const displayedSubtitle = externalMeta
    ? `${externalMeta.format} importado · ${externalMeta.meshCount} mallas`
    : `${activeModel.parts.length} piezas · ${activeModel.category}`;

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 animate-fade-in">
      {/* Studio Tab Header */}
      <div className="mb-5 flex flex-col gap-4 border-b border-[#E2E8F0] dark:border-slate-800 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
            {activeTab === 'model3d'
              ? 'Estudio 3D con IA'
              : activeTab === 'videos'
                ? 'Videos IA con Narrador'
                : 'Roblox Studio en vivo'}
          </h1>
          <p className="mt-0.5 text-sm text-[#475569] dark:text-slate-300">
            {activeTab === 'model3d'
              ? 'Escribe o habla con la IA para crear tu modelo, e importa o exporta tus ideas cuando quieras.'
              : activeTab === 'videos'
                ? '2 videos gratis con narrador IA; después $7 USD/mes con hasta 4 videos al día.'
                : 'Conecta Roblox Studio gratis (5 créditos/día) y elige rendimiento Rápido, Equilibrado o Pro.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Herramientas creativas"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F1F5F9] dark:bg-slate-900 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'model3d'}
              onClick={() => setActiveTab('model3d')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                activeTab === 'model3d'
                  ? 'bg-white dark:bg-[#0284C7] text-[#0F172A] dark:text-white'
                  : 'text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              <Box className="h-3.5 w-3.5" aria-hidden="true" />
              Modelado 3D
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'videos'}
              onClick={() => setActiveTab('videos')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                activeTab === 'videos'
                  ? 'bg-white dark:bg-[#0284C7] text-[#0F172A] dark:text-white'
                  : 'text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              <Film className="h-3.5 w-3.5" aria-hidden="true" />
              Videos IA · $7/mes
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'roblox'}
              onClick={() => setActiveTab('roblox')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                activeTab === 'roblox'
                  ? 'bg-white dark:bg-[#0284C7] text-[#0F172A] dark:text-white'
                  : 'text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              <Plug className="h-3.5 w-3.5" aria-hidden="true" />
              Roblox · Gratis
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenCatalog}
            className="rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-[#334155] dark:text-slate-200 cursor-pointer hover:border-[#0284C7] transition-colors whitespace-nowrap shrink-0"
          >
            Lenguajes
          </button>
        </div>
      </div>

      {activeTab === 'videos' && (
        <VideoStudioPanel
          userEmail={userEmail}
          trialEntitlementToken={trialVideoToken}
        />
      )}
      {activeTab === 'roblox' && (
        <RobloxBridgePanel
          userEmail={userEmail}
          active3DModel={activeModel}
          trialEntitlementToken={trialRobloxToken}
        />
      )}

      {/* Hidden File Inputs for Import */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImageFile(f);
        }}
      />
      <input
        ref={ideaJsonInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void handleImportIdeaJson(f);
        }}
      />
      <input
        ref={model3dInputRef}
        type="file"
        accept=".glb,.gltf,.obj"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void handleImportExternal3D(f);
        }}
      />

      {/* Simplified Professional 3D Chat Studio */}
      <div
        className={
          activeTab === 'model3d'
            ? 'grid grid-cols-1 gap-5 lg:grid-cols-[390px_1fr] items-stretch'
            : 'hidden'
        }
      >
        {/* Left: Clean Conversational AI 3D Assistant */}
        <aside className="flex flex-col rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden h-[560px] lg:h-[680px]">
          <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] dark:border-slate-800 px-4 py-3">
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-white">
                Asistente 3D IA
              </h2>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                Pídelo por chat, voz o foto
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                  showHistory
                    ? 'border-[#0284C7] bg-[#0284C7]/10 text-[#0284C7] dark:text-sky-300'
                    : 'border-[#CBD5E1] dark:border-slate-700 text-[#475569] dark:text-slate-300 hover:border-[#0284C7]'
                }`}
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                Ideas ({savedModels.length})
              </button>
              <button
                type="button"
                onClick={handleNewIdea}
                aria-label="Empezar nueva idea"
                className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-[#0F172A] dark:text-slate-200 cursor-pointer hover:border-[#0284C7]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Nueva
              </button>
            </div>
          </div>

          {showHistory ? (
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              <p className="text-xs font-semibold text-[#334155] dark:text-slate-200 mb-2">
                Tus ideas guardadas
              </p>
              {savedModels.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Aún no has guardado modelos. Crea uno en el chat o importa un archivo .JSON.
                </p>
              ) : (
                savedModels.map((item) => {
                  const isActive = !externalMeta && item.id === activeModel.id;
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition-colors ${
                        isActive
                          ? 'border-[#0284C7] bg-[#0284C7]/10'
                          : 'border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          applyBlueprintToScene(item);
                          setChatMode('refine');
                          setShowHistory(false);
                          showToast('ok', `Cargado: ${item.title}`);
                        }}
                        className="flex flex-1 items-center gap-2.5 text-left min-w-0 cursor-pointer"
                      >
                        <Box className="h-4 w-4 text-[#0284C7] dark:text-sky-400 shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#0F172A] dark:text-white">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                            {item.parts.length} piezas · {item.category}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteModel(item.id);
                          if (activeModel.id === item.id) {
                            const next =
                              savedModels.find((m) => m.id !== item.id) ||
                              STARTER_MODEL_BLUEPRINT;
                            applyBlueprintToScene(next);
                          }
                        }}
                        aria-label={`Eliminar ${item.title}`}
                        className="p-1.5 text-[#64748B] hover:text-rose-500 cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <>
              {/* Chat stream */}
              <div ref={chatScrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'ml-6 bg-[#0284C7] text-white'
                        : 'mr-4 border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/90 text-[#0F172A] dark:text-slate-100'
                    }`}
                  >
                    {msg.imageUrl && (
                      <img
                        src={msg.imageUrl}
                        alt="Referencia enviada"
                        className="mb-2 h-24 w-24 rounded-lg object-cover border border-white/20"
                      />
                    )}
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                    {msg.blueprintTitle && (
                      <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-[#E2E8F0]/70 dark:bg-slate-800/80 px-2.5 py-1.5 text-[11px]">
                        <span className="truncate font-semibold text-[#0F172A] dark:text-sky-300">
                          {msg.blueprintTitle}
                        </span>
                        <span className="text-[#64748B] dark:text-slate-400 tabular-nums shrink-0">
                          {msg.partsCount} piezas
                        </span>
                      </div>
                    )}
                    <p
                      className={`mt-1 text-[10px] tabular-nums ${
                        msg.role === 'user' ? 'text-sky-100' : 'text-[#64748B] dark:text-slate-500'
                      }`}
                    >
                      {msg.timestamp}
                    </p>
                  </div>
                ))}

                {messages.length === 1 && !isGenerating && (
                  <div className="pt-1">
                    <p className="mb-2 text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                      Ideas rápidas para empezar:
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {QUICK_STARTERS.map((idea) => (
                        <button
                          key={idea.label}
                          type="button"
                          onClick={() => void handleSendChat(idea.prompt)}
                          className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/70 px-2.5 py-2 text-left text-xs font-medium text-[#334155] dark:text-slate-200 cursor-pointer hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-300 transition-colors"
                        >
                          {idea.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {isGenerating && (
                  <div className="mr-4 flex items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 px-3.5 py-3 text-xs text-[#475569] dark:text-slate-300">
                    <Loader2 className="h-4 w-4 animate-spin text-[#0284C7]" aria-hidden="true" />
                    Modelando tu idea en 3D…
                  </div>
                )}
              </div>

              {/* Composer */}
              <div className="border-t border-[#E2E8F0] dark:border-slate-800 p-3 bg-[#F8FAFC] dark:bg-slate-950/60 space-y-2">
                {attachedImgPreview && (
                  <div className="flex items-center gap-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
                    <img
                      src={attachedImgPreview}
                      alt="Foto adjunta"
                      className="h-9 w-9 rounded object-cover shrink-0"
                    />
                    <span className="truncate flex-1 text-xs text-[#334155] dark:text-slate-200">
                      {attachedImgName || 'Foto adjunta'}
                    </span>
                    <button
                      type="button"
                      onClick={handleClearAttachment}
                      aria-label="Quitar foto"
                      className="p-1 text-[#64748B] hover:text-rose-500 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {interimText && (
                  <p className="text-[11px] text-[#0284C7] dark:text-sky-300 px-1 truncate">
                    Escuchando: {interimText}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 px-0.5">
                  <div className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setChatMode('create')}
                      className={`rounded px-2 py-0.5 font-medium cursor-pointer transition-colors ${
                        chatMode === 'create' || externalMeta
                          ? 'bg-[#0284C7] text-white'
                          : 'text-[#64748B] dark:text-slate-400'
                      }`}
                    >
                      Nuevo
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(externalMeta)}
                      onClick={() => setChatMode('refine')}
                      className={`rounded px-2 py-0.5 font-medium cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                        chatMode === 'refine' && !externalMeta
                          ? 'bg-[#0284C7] text-white'
                          : 'text-[#64748B] dark:text-slate-400'
                      }`}
                    >
                      Modificar
                    </button>
                  </div>
                  <span className="text-[10px] text-[#64748B] dark:text-slate-500">
                    Enter para enviar
                  </span>
                </div>

                <div className="flex items-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    aria-label="Adjuntar foto de referencia"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 cursor-pointer hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors"
                  >
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    aria-pressed={isListening}
                    aria-label={isListening ? 'Detener micrófono' : 'Hablar con la IA'}
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border cursor-pointer transition-colors ${
                      isListening
                        ? 'border-rose-500 bg-rose-600 text-white'
                        : 'border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-400'
                    }`}
                  >
                    {isListening ? (
                      <MicOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Mic className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>

                  <textarea
                    rows={1}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendChat();
                      }
                    }}
                    placeholder={
                      chatMode === 'refine' && !externalMeta
                        ? 'Ej: Hazlo azul metálico con alas...'
                        : 'Ej: Un robot samurai plateado...'
                    }
                    className="flex-1 min-h-[40px] max-h-24 resize-none rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-[#0F172A] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/25"
                  />

                  <button
                    type="button"
                    disabled={isGenerating || (!draft.trim() && !attachedImgBase64)}
                    onClick={() => void handleSendChat()}
                    aria-label="Enviar al estudio 3D"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0284C7] text-white cursor-pointer hover:bg-[#0369A1] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </>
          )}
        </aside>

        {/* Right: Spacious Professional 3D Viewport + Import / Export Bar */}
        <section
          aria-label="Visor 3D profesional"
          onDragOver={(e) => {
            e.preventDefault();
            if (!isDraggingFile) setIsDraggingFile(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setIsDraggingFile(false);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingFile(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void handleUniversalFileDrop(file);
          }}
          className={`flex flex-col rounded-2xl border overflow-hidden bg-[#091324] h-[560px] lg:h-[680px] transition-colors ${
            isDraggingFile
              ? 'border-[#38BDF8] ring-2 ring-[#38BDF8]/40'
              : 'border-[#E2E8F0] dark:border-slate-800'
          }`}
        >
          {/* Top Studio Bar (outside WebGL canvas) */}
          <div
            ref={menuContainerRef}
            className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0D1A30] px-4 py-2.5"
          >
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-white">
                {displayedTitle}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">{displayedSubtitle}</p>
            </div>

            <div className="flex items-center gap-2">
              {/* Import Menu */}
              <div className="relative">
                <button
                  type="button"
                  disabled={isImporting}
                  onClick={() => setOpenMenu((m) => (m === 'import' ? null : 'import'))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/90 px-3 py-1.5 text-xs font-semibold text-slate-100 cursor-pointer hover:border-sky-400 transition-colors disabled:opacity-60"
                >
                  {isImporting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  )}
                  Importar
                </button>
                {openMenu === 'import' && (
                  <div className="absolute right-0 mt-1.5 w-56 rounded-xl border border-slate-700 bg-[#0F172A] p-1.5 shadow-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        ideaJsonInputRef.current?.click();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-slate-100 cursor-pointer hover:bg-slate-800"
                    >
                      <FileCode2 className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">Idea guardada (.JSON)</p>
                        <p className="text-[10px] text-slate-400">Edítala de nuevo por chat</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        model3dInputRef.current?.click();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-slate-100 cursor-pointer hover:bg-slate-800"
                    >
                      <FolderOpen className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">Modelo 3D (.GLB / .OBJ)</p>
                        <p className="text-[10px] text-slate-400">Abre tus propios archivos</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        imageInputRef.current?.click();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-slate-100 cursor-pointer hover:bg-slate-800"
                    >
                      <ImagePlus className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">Foto de referencia</p>
                        <p className="text-[10px] text-slate-400">La IA la replica en 3D</p>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* Export Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu((m) => (m === 'export' ? null : 'export'))}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer hover:bg-[#0369A1] transition-colors"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Exportar
                </button>
                {openMenu === 'export' && (
                  <div className="absolute right-0 mt-1.5 w-56 rounded-xl border border-slate-700 bg-[#0F172A] p-1.5 shadow-xl">
                    <button
                      type="button"
                      onClick={() => void handleExportGLB()}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-slate-100 cursor-pointer hover:bg-slate-800"
                    >
                      <Box className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">Descargar .GLB</p>
                        <p className="text-[10px] text-slate-400">Blender, Unity, Roblox, Godot</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportOBJ}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-slate-100 cursor-pointer hover:bg-slate-800"
                    >
                      <Download className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">Descargar .OBJ</p>
                        <p className="text-[10px] text-slate-400">Malla universal editable</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportIdeaJSON}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-slate-100 cursor-pointer hover:bg-slate-800"
                    >
                      <FileCode2 className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">Guardar idea (.JSON)</p>
                        <p className="text-[10px] text-slate-400">Para compartir o re-importar</p>
                      </div>
                    </button>
                    {!externalMeta && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenu(null);
                          setActiveTab('roblox');
                        }}
                        className="mt-1 flex w-full items-center gap-2.5 rounded-lg border-t border-slate-800 px-3 pt-2.5 pb-2 text-left text-xs text-sky-300 cursor-pointer hover:bg-slate-800"
                      >
                        <Plug className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <div>
                          <p className="font-semibold">Abrir en Roblox Studio</p>
                          <p className="text-[10px] text-slate-400">Convierte este modelo a Luau</p>
                        </div>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Dedicated WebGL Canvas Stage */}
          <div className="relative flex-1 min-h-0">
            <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

            <p className="pointer-events-none absolute top-3 left-3 rounded-md border border-slate-700/70 bg-[#0B1528]/88 px-2.5 py-1 text-[11px] text-slate-300">
              Arrastra para rotar · Rueda para zoom · Suelta aquí un .JSON / .GLB / .OBJ
            </p>

            {statusToast && (
              <div
                role={statusToast.kind === 'err' ? 'alert' : 'status'}
                className={`absolute top-3 right-3 max-w-xs rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  statusToast.kind === 'err'
                    ? 'border-rose-500/50 bg-[#2A1019] text-rose-200'
                    : 'border-sky-500/40 bg-[#0F2442] text-sky-100'
                }`}
              >
                {statusToast.text}
              </div>
            )}

            {isDraggingFile && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[#091324]/90 text-center">
                <Upload className="h-10 w-10 text-sky-400" aria-hidden="true" />
                <p className="mt-2 font-display text-lg font-bold text-white">
                  Suelta tu archivo aquí
                </p>
                <p className="text-xs text-slate-300">
                  Idea (.JSON), modelo (.GLB / .GLTF / .OBJ) o foto de referencia
                </p>
              </div>
            )}

            {contextLost && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#091324]/95 p-6 text-center">
                <p className="font-display text-base font-semibold text-white">
                  Se perdió el contexto gráfico 3D
                </p>
                <p className="mt-1 text-xs text-slate-300">
                  Recarga la página para restaurar el visor.
                </p>
              </div>
            )}

            {isGenerating && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#091324]/82 p-6 text-center">
                <Loader2 className="h-8 w-8 animate-spin text-sky-400" aria-hidden="true" />
                <p className="mt-3 font-display text-base font-semibold text-white">
                  Dando forma a tu modelo 3D…
                </p>
                <p className="mt-1 text-xs text-slate-300">
                  La IA está ensamblando piezas y materiales.
                </p>
              </div>
            )}
          </div>

          {/* Minimal Bottom Viewport Controls Bar (outside WebGL) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-[#0D1A30] px-4 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                aria-pressed={autoRotate}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  autoRotate
                    ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                    : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-500'
                }`}
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                Rotar
              </button>

              <button
                type="button"
                onClick={() => setWireframe((v) => !v)}
                aria-pressed={wireframe}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  wireframe
                    ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                    : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-500'
                }`}
              >
                <Grid className="h-3.5 w-3.5" aria-hidden="true" />
                Malla
              </button>

              <button
                type="button"
                onClick={() => setShowGrid((v) => !v)}
                aria-pressed={showGrid}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  showGrid
                    ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                    : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-500'
                }`}
              >
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
                Piso
              </button>

              <button
                type="button"
                onClick={handleResetCamera}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-xs font-medium text-slate-300 cursor-pointer hover:border-slate-500"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Centrar
              </button>
            </div>

            <span className="text-[11px] text-slate-400">
              {externalMeta ? 'Modo vista previa externa' : 'Listo para Blender · Unity · Roblox'}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};
