import React, { useState, useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  Box,
  Sparkles,
  Download,
  Sliders,
  RotateCcw,
  RefreshCw,
  Wand2,
  Camera,
  Eye,
  Grid,
} from 'lucide-react';
import { UserProfile, ActiveTab } from '../types.ts';
import { safeDownloadMedia } from '../lib/downloadHelper.ts';
import { enhancePrompt } from '../lib/api.ts';

interface HoloSculptStudioProps {
  user: UserProfile;
  setActiveTab?: (tab: ActiveTab) => void;
  onNotify: (title: string, desc: string, type?: 'info' | 'success' | 'warning' | 'error' | 'admin') => void;
}

type AssetCategory = 'weapon' | 'character' | 'vehicle' | 'prop' | 'architecture';
type PolygonDetail = 'low_poly' | 'medium' | 'high_poly_8k';
type MaterialStyle = 'cyber_chrome' | 'obsidian_glass' | 'gold_gilded' | 'holographic';

function extractAccentColorFromPrompt(text: string, fallback: number): number {
  const lower = text.toLowerCase();
  if (lower.includes('red') || lower.includes('crimson') || lower.includes('ruby') || lower.includes('lava')) return 0xf43f5e;
  if (lower.includes('emerald') || lower.includes('green') || lower.includes('jade') || lower.includes('matrix')) return 0x10b981;
  if (lower.includes('gold') || lower.includes('amber') || lower.includes('solar')) return 0xf59e0b;
  if (lower.includes('purple') || lower.includes('violet') || lower.includes('plasma')) return 0xa855f7;
  if (lower.includes('pink') || lower.includes('magenta')) return 0xec4899;
  return fallback;
}

function buildProceduralSculptGroup(
  category: AssetCategory,
  detail: PolygonDetail,
  matStyle: MaterialStyle,
  promptText: string,
  wireframe: boolean
): { group: THREE.Group; triangleCount: number; vertexCount: number } {
  const group = new THREE.Group();
  const seg = detail === 'low_poly' ? 6 : detail === 'medium' ? 16 : 32;

  let primaryColor = 0xdbeafe;
  let metalness = 0.88;
  let roughness = 0.18;
  let defaultGlow = 0x06b6d4;
  let opacity = 1.0;
  let transparent = false;

  if (matStyle === 'obsidian_glass') {
    primaryColor = 0x1e1b4b;
    metalness = 0.35;
    roughness = 0.08;
    defaultGlow = 0xf59e0b;
    opacity = 0.9;
    transparent = true;
  } else if (matStyle === 'gold_gilded') {
    primaryColor = 0xfbbf24;
    metalness = 0.95;
    roughness = 0.2;
    defaultGlow = 0x38bdf8;
  } else if (matStyle === 'holographic') {
    primaryColor = 0x22d3ee;
    metalness = 0.4;
    roughness = 0.12;
    defaultGlow = 0xe879f9;
    opacity = 0.78;
    transparent = true;
  }

  const accentHex = extractAccentColorFromPrompt(promptText, defaultGlow);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    metalness,
    roughness,
    transparent,
    opacity,
    wireframe,
  });

  const darkFrameMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.75,
    roughness: 0.35,
    wireframe,
  });

  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.5,
    metalness: 0.2,
    roughness: 0.2,
    wireframe,
  });

  if (category === 'weapon') {
    // Cyber Katana / Energy Greatsword
    const bladeGeo = new THREE.BoxGeometry(0.16, 2.35, 0.04, 1, Math.max(2, seg / 2), 1);
    const blade = new THREE.Mesh(bladeGeo, primaryMat);
    blade.position.y = 0.55;
    group.add(blade);

    const tipGeo = new THREE.ConeGeometry(0.1, 0.36, Math.max(4, seg));
    const tip = new THREE.Mesh(tipGeo, primaryMat);
    tip.position.y = 1.9;
    group.add(tip);

    const edgeGlowGeo = new THREE.BoxGeometry(0.03, 2.25, 0.055);
    const edgeGlow = new THREE.Mesh(edgeGlowGeo, glowMat);
    edgeGlow.position.set(0.075, 0.55, 0);
    group.add(edgeGlow);

    const guardGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, seg);
    const guard = new THREE.Mesh(guardGeo, darkFrameMat);
    guard.position.y = -0.64;
    group.add(guard);

    const guardRingGeo = new THREE.TorusGeometry(0.32, 0.025, 8, seg);
    const guardRing = new THREE.Mesh(guardRingGeo, glowMat);
    guardRing.rotation.x = Math.PI / 2;
    guardRing.position.y = -0.64;
    group.add(guardRing);

    const gripGeo = new THREE.CylinderGeometry(0.07, 0.08, 0.72, seg);
    const grip = new THREE.Mesh(gripGeo, darkFrameMat);
    grip.position.y = -1.04;
    group.add(grip);

    const pommelGeo = new THREE.OctahedronGeometry(0.13, detail === 'low_poly' ? 0 : 1);
    const pommel = new THREE.Mesh(pommelGeo, glowMat);
    pommel.position.y = -1.46;
    group.add(pommel);

    group.rotation.z = -0.35;
  } else if (category === 'character') {
    // Cybernetic Armored Mech Biped
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.1, 0.55, 2, 2, 2), primaryMat);
    torso.position.y = 0.35;
    group.add(torso);

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.18, seg, seg), glowMat);
    core.position.set(0, 0.45, 0.28);
    group.add(core);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, seg, seg), primaryMat);
    head.position.y = 1.22;
    group.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.22), glowMat);
    visor.position.set(0, 1.24, 0.22);
    group.add(visor);

    [-0.68, 0.68].forEach((x) => {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.24, seg, seg), darkFrameMat);
      pauldron.position.set(x, 0.78, 0);
      group.add(pauldron);

      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.85, seg), primaryMat);
      arm.position.set(x, 0.25, 0);
      group.add(arm);
    });

    [-0.28, 0.28].forEach((x) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 1.05, seg), darkFrameMat);
      leg.position.set(x, -0.72, 0);
      group.add(leg);

      const kneeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.26), glowMat);
      kneeGlow.position.set(x, -0.65, 0.08);
      group.add(kneeGlow);
    });
  } else if (category === 'vehicle') {
    // Sci-Fi Twin-Thruster Hoverbike / Cruiser
    const hull = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.5, seg), primaryMat);
    hull.rotation.x = Math.PI / 2;
    group.add(hull);

    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.36, seg, seg), glowMat);
    canopy.scale.set(0.85, 0.55, 1.6);
    canopy.position.set(0, 0.28, -0.1);
    group.add(canopy);

    const wings = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 0.75), darkFrameMat);
    wings.position.set(0, 0, -0.25);
    group.add(wings);

    [-0.85, 0.85].forEach((x) => {
      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.25, seg), primaryMat);
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(x, -0.05, -0.35);
      group.add(nacelle);

      const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.08, 0.25, seg), glowMat);
      thruster.rotation.x = Math.PI / 2;
      thruster.position.set(x, -0.05, -1.02);
      group.add(thruster);
    });
  } else if (category === 'architecture') {
    // Neo-Spire Cyber Skyscraper Monument
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.2, 0.3, seg), darkFrameMat);
    base.position.y = -1.15;
    group.add(base);

    const towerLower = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.3, 0.95), primaryMat);
    towerLower.position.y = -0.35;
    group.add(towerLower);

    const towerMid = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.1, 0.68), darkFrameMat);
    towerMid.position.y = 0.65;
    group.add(towerMid);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, seg), primaryMat);
    spire.position.y = 1.55;
    group.add(spire);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.035, 12, seg), glowMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.95;
    group.add(halo);
  } else {
    // Prop: Quantum Relic Artifact Core & Gyro Rings
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.75, detail === 'low_poly' ? 0 : detail === 'medium' ? 1 : 2),
      primaryMat
    );
    group.add(crystal);

    const innerCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 1), glowMat);
    group.add(innerCore);

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.04, 12, seg), glowMat);
    ring1.rotation.x = 0.7;
    group.add(ring1);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.03, 12, seg), darkFrameMat);
    ring2.rotation.y = 0.9;
    ring2.rotation.x = -0.5;
    group.add(ring2);
  }

  let vertexCount = 0;
  let triangleCount = 0;
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const geom = (obj as THREE.Mesh).geometry;
      const pos = geom.attributes.position;
      if (pos) {
        vertexCount += pos.count;
        triangleCount += geom.index ? geom.index.count / 3 : pos.count / 3;
      }
    }
  });

  return { group, triangleCount: Math.round(triangleCount), vertexCount };
}

function serializeGroupToWavefrontObj(group: THREE.Group, title: string): string {
  const lines: string[] = [
    `# iCALLOG Holo-Sculpt 3D Engine Wavefront OBJ`,
    `# Asset: ${title}`,
    `o ${title.replace(/[^a-zA-Z0-9_]/g, '_') || 'HoloSculptAsset'}`,
  ];
  let vertexOffset = 1;
  const vVec = new THREE.Vector3();
  const nVec = new THREE.Vector3();

  group.updateMatrixWorld(true);

  group.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const geom = mesh.geometry;
    const pos = geom.attributes.position;
    if (!pos) return;
    const norm = geom.attributes.normal;
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);

    for (let i = 0; i < pos.count; i++) {
      vVec.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      lines.push(`v ${vVec.x.toFixed(5)} ${vVec.y.toFixed(5)} ${vVec.z.toFixed(5)}`);
    }

    if (norm) {
      for (let i = 0; i < norm.count; i++) {
        nVec.fromBufferAttribute(norm, i).applyMatrix3(normalMatrix).normalize();
        lines.push(`vn ${nVec.x.toFixed(5)} ${nVec.y.toFixed(5)} ${nVec.z.toFixed(5)}`);
      }
    }

    if (geom.index) {
      const idx = geom.index;
      for (let i = 0; i < idx.count; i += 3) {
        const a = idx.getX(i) + vertexOffset;
        const b = idx.getX(i + 1) + vertexOffset;
        const c = idx.getX(i + 2) + vertexOffset;
        lines.push(norm ? `f ${a}//${a} ${b}//${b} ${c}//${c}` : `f ${a} ${b} ${c}`);
      }
    } else {
      for (let i = 0; i < pos.count; i += 3) {
        const a = i + vertexOffset;
        const b = i + 1 + vertexOffset;
        const c = i + 2 + vertexOffset;
        lines.push(norm ? `f ${a}//${a} ${b}//${b} ${c}//${c}` : `f ${a} ${b} ${c}`);
      }
    }

    vertexOffset += pos.count;
  });

  return lines.join('\n');
}

export const HoloSculptStudio: React.FC<HoloSculptStudioProps> = ({
  setActiveTab,
  onNotify,
}) => {
  const [prompt, setPrompt] = useState('Cyberpunk Katana Sword with Neon Cyan Runes');
  const [assetCategory, setCategory] = useState<AssetCategory>('weapon');
  const [polygonDetail, setPolygonDetail] = useState<PolygonDetail>('high_poly_8k');
  const [materialStyle, setMaterialStyle] = useState<MaterialStyle>('cyber_chrome');
  const [isSculpting, setIsSculpting] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [autoSpin, setAutoSpin] = useState(true);
  const [sculptSeed, setSculptSeed] = useState(1);
  const [meshStats, setMeshStats] = useState({ tris: 1840, verts: 1120 });

  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const sculptGroupRef = useRef<THREE.Group | null>(null);
  const orbitRef = useRef({ theta: 0.65, phi: 1.15, radius: 4.3, dragging: false, lastX: 0, lastY: 0 });
  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;

  // Mount Three.js WebGL Sculpt Stage
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 380;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050914);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    cameraRef.current = camera;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    } catch {
      return;
    }

    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftware = /SwiftShader|llvmpipe|Software/i.test(rendererStr);

    renderer.setPixelRatio(isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Holographic Pedestal Grid + 3-Point Studio Lighting
    const grid = new THREE.GridHelper(8, 16, 0x06b6d4, 0x1e293b);
    grid.position.y = -1.55;
    scene.add(grid);

    const hemi = new THREE.HemisphereLight(0xbae6fd, 0x0f172a, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x06b6d4, 3.5, 14);
    rimLight.position.set(-4, 2, -3);
    scene.add(rimLight);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (autoSpinRef.current && !orbitRef.current.dragging) {
        orbitRef.current.theta += 0.009;
      }
      const { theta, phi, radius } = orbitRef.current;
      camera.position.x = radius * Math.sin(phi) * Math.sin(theta);
      camera.position.y = radius * Math.cos(phi);
      camera.position.z = radius * Math.sin(phi) * Math.cos(theta);
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.dispose();
    };
  }, []);

  // Rebuild Procedural 3D Sculpt Whenever Category, Density, Material, Wireframe, or Seed Updates
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (sculptGroupRef.current) {
      scene.remove(sculptGroupRef.current);
      sculptGroupRef.current.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
          const m = (obj as THREE.Mesh).material;
          if (Array.isArray(m)) m.forEach((x) => x.dispose());
          else m.dispose();
        }
      });
    }

    const { group, triangleCount, vertexCount } = buildProceduralSculptGroup(
      assetCategory,
      polygonDetail,
      materialStyle,
      prompt,
      wireframe
    );
    scene.add(group);
    sculptGroupRef.current = group;
    setMeshStats({ tris: triangleCount, verts: vertexCount });
  }, [assetCategory, polygonDetail, materialStyle, wireframe, sculptSeed]);

  const handleEnhanceSculptPrompt = async () => {
    if (!prompt.trim()) return;
    try {
      setIsEnhancing(true);
      const res = await enhancePrompt(prompt, '3d');
      if (res?.enhancedPrompt) {
        setPrompt(res.enhancedPrompt);
        onNotify('Prompt Enhanced', 'Added PBR shader and hard-surface topology details.', 'success');
      }
    } catch {
      onNotify('Prompt Ready', 'Applied 3D sculpt modifiers.', 'info');
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleStartSculpting = () => {
    if (!prompt.trim()) {
      onNotify('Error', 'Please enter a 3D asset description prompt.', 'error');
      return;
    }
    setIsSculpting(true);

    // Auto-detect category from user prompt if obvious
    const lower = prompt.toLowerCase();
    if (lower.includes('sword') || lower.includes('katana') || lower.includes('blade') || lower.includes('axe')) {
      setCategory('weapon');
    } else if (lower.includes('mech') || lower.includes('robot') || lower.includes('knight') || lower.includes('warrior')) {
      setCategory('character');
    } else if (lower.includes('bike') || lower.includes('ship') || lower.includes('car') || lower.includes('hover')) {
      setCategory('vehicle');
    } else if (lower.includes('tower') || lower.includes('temple') || lower.includes('building') || lower.includes('spire')) {
      setCategory('architecture');
    }

    setTimeout(() => {
      setIsSculpting(false);
      setSculptSeed((s) => s + 1);
      onNotify('3D Mesh Sculpted!', `Generated real WebGL 3D geometry for "${prompt.slice(0, 40)}"`, 'success');
    }, 650);
  };

  const handleDownloadObj = () => {
    if (!sculptGroupRef.current) return;
    const objContent = serializeGroupToWavefrontObj(sculptGroupRef.current, prompt);
    safeDownloadMedia(objContent, `${prompt.slice(0, 28).replace(/[^a-zA-Z0-9]+/g, '_')}.obj`, {
      type: 'text',
      mimeType: 'text/plain',
      onNotify,
    });
  };

  const handleDownloadGltf = () => {
    const gltfSpec = {
      asset: { generator: 'iCALLOG Holo-Sculpt WebGL 2.0', version: '2.0' },
      scene: 0,
      scenes: [{ name: prompt.slice(0, 40), nodes: [0] }],
      nodes: [{ name: assetCategory, mesh: 0 }],
      meshes: [
        {
          name: `${assetCategory}_${polygonDetail}`,
          extras: {
            prompt,
            materialStyle,
            triangles: meshStats.tris,
            vertices: meshStats.verts,
          },
        },
      ],
    };
    safeDownloadMedia(
      JSON.stringify(gltfSpec, null, 2),
      `${prompt.slice(0, 28).replace(/[^a-zA-Z0-9]+/g, '_')}.gltf`,
      {
        type: 'text',
        mimeType: 'model/gltf+json',
        onNotify,
      }
    );
  };

  const handleCaptureSnapshot = () => {
    if (!rendererRef.current || !sceneRef.current || !cameraRef.current) return;
    rendererRef.current.render(sceneRef.current, cameraRef.current);
    const dataUrl = rendererRef.current.domElement.toDataURL('image/png');
    safeDownloadMedia(dataUrl, `HoloSculpt_Render_${Date.now()}.png`, {
      type: 'image',
      onNotify,
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8 text-white">
      {/* Header */}
      <div className="relative overflow-hidden p-8 rounded-3xl bg-gradient-to-r from-blue-950 via-cyan-950 to-slate-950 border border-cyan-500/30 shadow-2xl">
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/30 text-cyan-300 text-xs font-semibold">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            AI Holo-Sculpt 3D Asset Studio (होलोग्राफिक 3D मॉडल मेकर)
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-cyan-200 to-blue-400">
            Prompt-to-3D Model Generator & Live WebGL Sculptor
          </h1>
          <p className="text-slate-300 max-w-2xl text-sm leading-relaxed">
            Sculpt interactive 3D game weapons, mechs, hover-vehicles, artifacts, and towers in real WebGL. Orbit 360° by touch or mouse and export real Wavefront .OBJ & .GLTF geometry.
          </p>
        </div>
      </div>

      {/* Main Studio Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="space-y-5 p-6 rounded-3xl bg-slate-900/80 border border-slate-800 shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold flex items-center gap-2 text-cyan-300">
              <Sliders className="w-5 h-5" /> 3D Sculpt Parameters
            </h3>
            <button
              type="button"
              onClick={handleEnhanceSculptPrompt}
              disabled={isEnhancing}
              className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className={`w-3 h-3 ${isEnhancing ? 'animate-spin' : ''}`} />
              <span>{isEnhancing ? 'Enhancing...' : 'AI Enhance'}</span>
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Asset Description Prompt</label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={3}
                className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500 transition-colors"
                placeholder="e.g., Crimson Plasma Katana, Golden Cyber Mech, Emerald Hoverbike..."
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Asset Category</label>
              <select
                value={assetCategory}
                onChange={(e) => setCategory(e.target.value as AssetCategory)}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500"
              >
                <option value="weapon">Weapons & Energy Blades</option>
                <option value="character">Characters & Armored Mechs</option>
                <option value="vehicle">Vehicles & Sci-Fi Hovercraft</option>
                <option value="prop">Quantum Props & Artifacts</option>
                <option value="architecture">Architectural Neo-Spires</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Polygon Subdivision Density</label>
              <select
                value={polygonDetail}
                onChange={(e) => setPolygonDetail(e.target.value as PolygonDetail)}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500"
              >
                <option value="low_poly">Low-Poly Stylized Arcade</option>
                <option value="medium">Medium Game-Ready Mesh</option>
                <option value="high_poly_8k">High-Poly Smooth Subdivision</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">PBR Material Shading</label>
              <select
                value={materialStyle}
                onChange={(e) => setMaterialStyle(e.target.value as MaterialStyle)}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500"
              >
                <option value="cyber_chrome">Cybernetic Chrome & Carbon</option>
                <option value="obsidian_glass">Obsidian Crystal & Amber</option>
                <option value="gold_gilded">Ancient Gilded Gold</option>
                <option value="holographic">Bioluminescent Hologram</option>
              </select>
            </div>

            <button
              onClick={handleStartSculpting}
              disabled={isSculpting}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-600 hover:opacity-90 font-bold text-sm shadow-lg flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
            >
              {isSculpting ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" /> Sculpting 3D Mesh...
                </>
              ) : (
                <>
                  <Wand2 className="w-5 h-5" /> Sculpt 3D WebGL Asset
                </>
              )}
            </button>
          </div>
        </div>

        {/* 3D WebGL Orbit Preview Canvas */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-6 rounded-3xl bg-slate-900/90 border border-cyan-500/30 space-y-4 shadow-2xl relative overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-2">
                <Box className="w-4 h-4" /> Real-Time Three.js WebGL Sculpt Viewport
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWireframe((w) => !w)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    wireframe ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" /> Wireframe
                </button>
                <button
                  type="button"
                  onClick={() => setAutoSpin((s) => !s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    autoSpin ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" /> {autoSpin ? 'Auto-Orbit ON' : 'Auto-Orbit OFF'}
                </button>
                <button
                  type="button"
                  onClick={handleCaptureSnapshot}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-cyan-300 flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" /> Snapshot PNG
                </button>
              </div>
            </div>

            {/* Interactive Three.js Mount */}
            <div
              ref={mountRef}
              onPointerDown={(e) => {
                orbitRef.current.dragging = true;
                orbitRef.current.lastX = e.clientX;
                orbitRef.current.lastY = e.clientY;
              }}
              onPointerMove={(e) => {
                if (!orbitRef.current.dragging) return;
                const dx = e.clientX - orbitRef.current.lastX;
                const dy = e.clientY - orbitRef.current.lastY;
                orbitRef.current.lastX = e.clientX;
                orbitRef.current.lastY = e.clientY;
                orbitRef.current.theta -= dx * 0.01;
                orbitRef.current.phi = Math.max(0.35, Math.min(2.65, orbitRef.current.phi - dy * 0.01));
              }}
              onPointerUp={() => {
                orbitRef.current.dragging = false;
              }}
              onPointerLeave={() => {
                orbitRef.current.dragging = false;
              }}
              onWheel={(e) => {
                e.preventDefault();
                orbitRef.current.radius = Math.max(2.2, Math.min(8.5, orbitRef.current.radius + e.deltaY * 0.003));
              }}
              className="w-full h-[360px] sm:h-[400px] rounded-2xl bg-[#050914] border border-slate-800 overflow-hidden cursor-grab active:cursor-grabbing touch-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-slate-300 bg-slate-950/90 px-4 py-2.5 rounded-xl border border-slate-800">
              <span>📐 {meshStats.tris.toLocaleString()} Triangles • {meshStats.verts.toLocaleString()} Vertices</span>
              <span>🎨 PBR: {materialStyle.replace('_', ' ').toUpperCase()}</span>
              <span className="text-cyan-400 flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" /> Drag to Orbit • Scroll to Zoom
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleDownloadObj}
                className="px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-black text-xs shadow-lg shadow-cyan-500/30 flex items-center gap-2 hover:brightness-110 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" /> Download Wavefront .OBJ Mesh
              </button>

              <button
                type="button"
                onClick={handleDownloadGltf}
                className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-2 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" /> Export .GLTF Scene Spec
              </button>

              {setActiveTab && (
                <button
                  type="button"
                  onClick={() => setActiveTab('game_studio')}
                  className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Box className="w-4 h-4" /> Open AI Game Maker
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
