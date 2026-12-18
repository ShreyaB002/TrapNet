import { ChevronDown, ChevronUp, Layers, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Honeypot } from '../../shared/types.ts';

type CameraPresetId = 'overview' | 'decoys' | 'vault' | 'top';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { label: 'Overview', pos: [8.8, 6.4, 10.2], target: [0.4, 1.1, 0] },
  decoys: { label: 'Decoy Cluster', pos: [5.4, 4.1, 6.8], target: [2.4, 1.0, 0.2] },
  vault: { label: 'Core Vault', pos: [-6.8, 4.4, 6.2], target: [-3.4, 1.4, 0] },
  top: { label: 'Top Grid', pos: [0.2, 12.5, 2.2], target: [0.2, 0.4, 0] },
};

// Pre-allocated math scratch objects (zero GC inside animation loop)
const _camGoal = new THREE.Vector3();
const _targetGoal = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return true;
  const probeCanvas = document.createElement('canvas');
  const gl = probeCanvas.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) || '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function createFloorGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F2EDE3';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#DDD5C5';
  ctx.lineWidth = 2;
  const step = 64;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  ctx.strokeStyle = '#E8E2D5';
  ctx.lineWidth = 1;
  for (let i = 32; i < 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createRackFaceplateTexture(
  accentHex: string,
  active: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1B1F33';
  ctx.fillRect(0, 0, 256, 512);

  // Draw 8 horizontal server blade bays
  for (let row = 0; row < 8; row++) {
    const y = 24 + row * 58;
    ctx.fillStyle = '#262B44';
    ctx.fillRect(18, y, 220, 44);

    // Ventilation slots
    ctx.fillStyle = '#131625';
    for (let s = 0; s < 10; s++) {
      ctx.fillRect(28 + s * 14, y + 12, 8, 20);
    }

    // Status LED indicators
    ctx.fillStyle = active ? (row % 3 === 0 ? accentHex : '#48A77B') : '#666B7A';
    ctx.fillRect(188, y + 16, 12, 12);
    ctx.fillStyle = active ? '#DDF4F5' : '#404556';
    ctx.fillRect(208, y + 16, 12, 12);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(32, 36, 58, 0.28)');
  grad.addColorStop(0.6, 'rgba(32, 36, 58, 0.08)');
  grad.addColorStop(1, 'rgba(32, 36, 58, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface DeceptionScene3DProps {
  honeypots?: Honeypot[];
  onSelectHoneypot?: (honeypotId: string) => void;
  heightClass?: string;
}

export function DeceptionScene3D({
  honeypots = [],
  onSelectHoneypot,
  heightClass = 'h-[460px] sm:h-[520px]',
}: DeceptionScene3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [explodeFactor, setExplodeFactor] = useState(0);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [selectedNodeInfo, setSelectedNodeInfo] = useState<{
    id: string;
    name: string;
    protocol: string;
    active: boolean;
    interactions: number;
  } | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Mutable refs read by the Three.js loop without tearing down WebGL
  const explodeTargetRef = useRef(0);
  const camTransitionRef = useRef<{ active: boolean; preset: CameraPresetId }>({
    active: false,
    preset: 'overview',
  });
  const onSelectCallbackRef = useRef(onSelectHoneypot);
  onSelectCallbackRef.current = onSelectHoneypot;

  const honeypotsRef = useRef(honeypots);
  honeypotsRef.current = honeypots;

  useEffect(() => {
    explodeTargetRef.current = explodeFactor;
  }, [explodeFactor]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const disposables: { dispose: () => void }[] = [];

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F4EFE6');
    scene.fog = new THREE.Fog('#F4EFE6', 18, 44);

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 500;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // Mandatory studio environment map via RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    disposables.push(envTex);
    roomEnv.dispose();
    pmremGenerator.dispose();

    // OrbitControls with damping
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 20;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minPolarAngle = 0.22;

    controls.addEventListener('start', () => {
      camTransitionRef.current.active = false;
    });

    // Three-point studio lighting rig
    const hemiLight = new THREE.HemisphereLight('#FAF7F0', '#E5DFD0', 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF7EB', 1.55);
    keyLight.position.set(8, 12, 7);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.left = -10;
    keyLight.shadow.camera.right = 10;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#1B7F88', 0.68);
    rimLight.position.set(-9, 6, -7);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Procedural architectural floor plane
    const floorTex = createFloorGridTexture(maxAniso);
    disposables.push(floorTex);
    const floorGeo = new THREE.PlaneGeometry(48, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.88,
      metalness: 0.05,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);
    disposables.push(floorGeo, floorMat);

    // Contact shadow grounding texture
    const contactTex = createContactShadowTexture();
    disposables.push(contactTex);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
    disposables.push(contactMat);

    // Shared PBR materials with calibrated roughness/metalness contrast
    const brushedMetalMat = new THREE.MeshPhysicalMaterial({
      color: '#D9DFEA',
      metalness: 0.85,
      roughness: 0.24,
      clearcoat: 0.35,
    });
    const darkChassisMat = new THREE.MeshStandardMaterial({
      color: '#1F2430',
      metalness: 0.35,
      roughness: 0.56,
    });
    const indigoArmorMat = new THREE.MeshPhysicalMaterial({
      color: '#3E46B3',
      metalness: 0.45,
      roughness: 0.28,
      clearcoat: 0.7,
    });
    const creamPlinthMat = new THREE.MeshStandardMaterial({
      color: '#EAE3D4',
      metalness: 0.06,
      roughness: 0.78,
    });
    const containmentGlassMat = new THREE.MeshPhysicalMaterial({
      color: '#DFF6FA',
      metalness: 0.0,
      roughness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.86,
      transparent: true,
      opacity: isSoftwareGl ? 0.32 : 1,
      ior: 1.52,
      thickness: 0.4,
      clearcoat: 1.0,
      depthWrite: false,
    });
    disposables.push(
      brushedMetalMat,
      darkChassisMat,
      indigoArmorMat,
      creamPlinthMat,
      containmentGlassMat
    );

    // -----------------------------------------------------------------------
    // 1. PROTECTED CORE INFRASTRUCTURE VAULT (Composite 6-part THREE.Group)
    // -----------------------------------------------------------------------
    const coreVaultGroup = new THREE.Group();
    coreVaultGroup.position.set(-3.6, 0, 0);

    const vaultContactGeo = new THREE.PlaneGeometry(4.4, 4.4);
    const vaultContact = new THREE.Mesh(vaultContactGeo, contactMat);
    vaultContact.rotation.x = -Math.PI / 2;
    vaultContact.position.y = 0.015;
    coreVaultGroup.add(vaultContact);

    const plinthGeo = new THREE.BoxGeometry(2.8, 0.24, 2.8);
    const plinth = new THREE.Mesh(plinthGeo, creamPlinthMat);
    plinth.position.y = 0.12;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    coreVaultGroup.add(plinth);

    // Chamfered ExtrudeGeometry vault monolith
    const vaultShape = new THREE.Shape();
    vaultShape.moveTo(-0.85, -0.85);
    vaultShape.lineTo(0.85, -0.85);
    vaultShape.lineTo(0.85, 0.85);
    vaultShape.lineTo(-0.85, 0.85);
    vaultShape.closePath();

    const vaultGeo = new THREE.ExtrudeGeometry(vaultShape, {
      depth: 2.35,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 3,
    });
    vaultGeo.rotateX(-Math.PI / 2);
    const vaultBody = new THREE.Mesh(vaultGeo, darkChassisMat);
    vaultBody.position.y = 0.24;
    vaultBody.castShadow = true;
    vaultBody.receiveShadow = true;
    coreVaultGroup.add(vaultBody);

    const capGeo = new THREE.BoxGeometry(1.92, 0.14, 1.92);
    const vaultCap = new THREE.Mesh(capGeo, brushedMetalMat);
    vaultCap.position.y = 2.74;
    vaultCap.castShadow = true;
    coreVaultGroup.add(vaultCap);

    // Cooling fins (4 vertical brushed aluminum ribs)
    const finGeo = new THREE.BoxGeometry(0.08, 1.85, 1.98);
    for (let i = -1; i <= 1; i += 2) {
      const fin = new THREE.Mesh(finGeo, brushedMetalMat);
      fin.position.set(i * 0.46, 1.42, 0);
      fin.castShadow = true;
      coreVaultGroup.add(fin);
    }

    // Security seal ring on front face
    const emblemGeo = new THREE.TorusGeometry(0.32, 0.055, 16, 36);
    const emblem = new THREE.Mesh(emblemGeo, indigoArmorMat);
    emblem.position.set(0, 1.48, 0.96);
    coreVaultGroup.add(emblem);

    scene.add(coreVaultGroup);
    disposables.push(vaultContactGeo, plinthGeo, vaultGeo, capGeo, finGeo, emblemGeo);

    // -----------------------------------------------------------------------
    // 2. ISOLATION GLASS BARRIER WALL (Composite 5-part THREE.Group)
    // -----------------------------------------------------------------------
    const barrierGroup = new THREE.Group();
    barrierGroup.position.set(-1.15, 0, 0);

    const railGeo = new THREE.BoxGeometry(0.22, 0.12, 6.2);
    const floorRail = new THREE.Mesh(railGeo, brushedMetalMat);
    floorRail.position.y = 0.06;
    floorRail.receiveShadow = true;
    barrierGroup.add(floorRail);

    const postGeo = new THREE.CylinderGeometry(0.055, 0.075, 2.75, 16);
    for (const zPos of [-2.85, 0, 2.85]) {
      const post = new THREE.Mesh(postGeo, brushedMetalMat);
      post.position.set(0, 1.38, zPos);
      post.castShadow = true;
      barrierGroup.add(post);
    }

    const glassWallGeo = new THREE.BoxGeometry(0.06, 2.55, 5.7);
    const glassWall = new THREE.Mesh(glassWallGeo, containmentGlassMat);
    glassWall.position.y = 1.4;
    glassWall.renderOrder = 4;
    barrierGroup.add(glassWall);

    scene.add(barrierGroup);
    disposables.push(railGeo, postGeo, glassWallGeo);

    // -----------------------------------------------------------------------
    // 3. CENTRAL SOC TELEMETRY COLLECTOR PILLAR (LatheGeometry + collar)
    // -----------------------------------------------------------------------
    const collectorGroup = new THREE.Group();
    collectorGroup.position.set(0.35, 0, 0);

    const lathePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.62, 0.0),
      new THREE.Vector2(0.56, 0.18),
      new THREE.Vector2(0.32, 0.35),
      new THREE.Vector2(0.26, 1.35),
      new THREE.Vector2(0.46, 1.52),
      new THREE.Vector2(0.46, 1.72),
      new THREE.Vector2(0.0, 1.82),
    ];
    const collectorGeo = new THREE.LatheGeometry(lathePts, 32);
    const collectorBody = new THREE.Mesh(collectorGeo, brushedMetalMat);
    collectorBody.castShadow = true;
    collectorBody.receiveShadow = true;
    collectorGroup.add(collectorBody);

    const collectorRingGeo = new THREE.TorusGeometry(0.49, 0.045, 16, 36);
    const collectorRing = new THREE.Mesh(collectorRingGeo, indigoArmorMat);
    collectorRing.rotation.x = Math.PI / 2;
    collectorRing.position.y = 1.62;
    collectorGroup.add(collectorRing);

    scene.add(collectorGroup);
    disposables.push(collectorGeo, collectorRingGeo);

    // -----------------------------------------------------------------------
    // 4. ISOLATED DECOY SERVER NODES (4x Composite 6-part THREE.Groups)
    // -----------------------------------------------------------------------
    const defaultDecoys = [
      { id: 'hp-cowrie-ssh', name: 'Cowrie SSH Decoy', protocol: 'SSH', active: true, interactions: 0 },
      { id: 'hp-cowrie-telnet', name: 'Cowrie Telnet Decoy', protocol: 'Telnet', active: true, interactions: 0 },
      { id: 'hp-web-portal', name: 'Enterprise Fake Web Portal', protocol: 'HTTPS', active: true, interactions: 0 },
      { id: 'hp-scada-api', name: 'Custom SCADA/API Decoy', protocol: 'Modbus/REST', active: true, interactions: 0 },
    ];

    const sourceList = (honeypotsRef.current.length > 0 ? honeypotsRef.current : defaultDecoys).slice(0, 4);
    const decoyCoords: [number, number][] = [
      [2.35, -1.9],
      [4.35, -1.9],
      [2.35, 1.9],
      [4.35, 1.9],
    ];

    const clickableMeshes: THREE.Object3D[] = [];
    const explodableHoods: { mesh: THREE.Object3D; baseY: number }[] = [];
    const explodableCaps: { mesh: THREE.Object3D; baseY: number }[] = [];
    const pulseBeacons: THREE.Mesh[] = [];

    const bladePlinthGeo = new THREE.BoxGeometry(1.45, 0.14, 1.45);
    const bladeBodyGeo = new THREE.BoxGeometry(1.06, 1.85, 1.06);
    const bladeBezelGeo = new THREE.BoxGeometry(1.12, 0.12, 1.12);
    const bladeFaceGeo = new THREE.PlaneGeometry(0.86, 1.64);
    const hoodGeo = new THREE.BoxGeometry(1.36, 2.05, 1.36);
    const beaconRingGeo = new THREE.TorusGeometry(0.32, 0.04, 12, 28);
    const decoyShadowGeo = new THREE.PlaneGeometry(2.1, 2.1);

    disposables.push(
      bladePlinthGeo,
      bladeBodyGeo,
      bladeBezelGeo,
      bladeFaceGeo,
      hoodGeo,
      beaconRingGeo,
      decoyShadowGeo
    );

    const conduitMat = new THREE.MeshStandardMaterial({
      color: '#5849D6',
      metalness: 0.25,
      roughness: 0.35,
      emissive: '#4135C8',
      emissiveIntensity: 0.28,
    });
    disposables.push(conduitMat);

    sourceList.forEach((hp, idx) => {
      const [dx, dz] = decoyCoords[idx];
      const isOnline =
        'monitoringEnabled' in hp ? hp.monitoringEnabled && hp.status !== 'paused' : hp.active;
      const interactions = 'interactionCount' in hp ? hp.interactionCount : hp.interactions;

      const nodeGroup = new THREE.Group();
      nodeGroup.position.set(dx, 0, dz);

      // Contact grounding shadow
      const shadowPlane = new THREE.Mesh(decoyShadowGeo, contactMat);
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = 0.015;
      nodeGroup.add(shadowPlane);

      // 1. Base plinth
      const base = new THREE.Mesh(bladePlinthGeo, creamPlinthMat);
      base.position.y = 0.07;
      base.castShadow = true;
      base.receiveShadow = true;
      nodeGroup.add(base);

      // 2. Dark chassis
      const chassis = new THREE.Mesh(bladeBodyGeo, darkChassisMat);
      chassis.position.y = 1.06;
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      chassis.userData.decoyMeta = {
        id: hp.id,
        name: hp.name,
        protocol: hp.protocol,
        active: isOnline,
        interactions,
      };
      clickableMeshes.push(chassis);
      nodeGroup.add(chassis);

      // 3. Procedural server faceplate texture
      const faceTex = createRackFaceplateTexture(
        isOnline ? '#5849D6' : '#858A98',
        isOnline,
        maxAniso
      );
      const faceMat = new THREE.MeshStandardMaterial({
        map: faceTex,
        roughness: 0.42,
        metalness: 0.3,
      });
      const face = new THREE.Mesh(bladeFaceGeo, faceMat);
      face.position.set(0, 1.06, 0.535);
      face.material.polygonOffset = true;
      face.material.polygonOffsetFactor = -1;
      face.material.polygonOffsetUnits = -1;
      nodeGroup.add(face);
      disposables.push(faceTex, faceMat);

      // 4. Brushed metallic top cap (moves slightly in exploded view)
      const topCap = new THREE.Mesh(bladeBezelGeo, brushedMetalMat);
      topCap.position.y = 2.04;
      topCap.castShadow = true;
      nodeGroup.add(topCap);
      explodableCaps.push({ mesh: topCap, baseY: 2.04 });

      // 5. Status beacon collar
      const beaconMat = new THREE.MeshStandardMaterial({
        color: isOnline ? '#48A77B' : '#858A98',
        roughness: 0.25,
        metalness: 0.4,
        emissive: isOnline ? '#48A77B' : '#000000',
        emissiveIntensity: isOnline ? 0.35 : 0,
      });
      const beacon = new THREE.Mesh(beaconRingGeo, beaconMat);
      beacon.rotation.x = Math.PI / 2;
      beacon.position.y = 2.13;
      nodeGroup.add(beacon);
      pulseBeacons.push(beacon);
      explodableCaps.push({ mesh: beacon, baseY: 2.13 });
      disposables.push(beaconMat);

      // 6. Translucent glass containment hood (lifts smoothly in exploded view)
      const hood = new THREE.Mesh(hoodGeo, containmentGlassMat);
      hood.position.y = 1.18;
      hood.renderOrder = 3;
      nodeGroup.add(hood);
      explodableHoods.push({ mesh: hood, baseY: 1.18 });

      // Telemetry conduit curve from decoy node to central SOC collector
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dx, 0.25, dz),
        new THREE.Vector3((dx + 0.35) * 0.55, 0.14, dz * 0.55),
        new THREE.Vector3(0.35, 0.42, 0),
      ]);
      const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.035, 8, false);
      const tube = new THREE.Mesh(tubeGeo, conduitMat);
      scene.add(tube);
      disposables.push(tubeGeo);

      scene.add(nodeGroup);
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycast click handler for selecting decoy server blades
    const raycaster = new THREE.Raycaster();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // Ignore orbit drags
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData.decoyMeta as {
          id: string;
          name: string;
          protocol: string;
          active: boolean;
          interactions: number;
        };
        if (meta) {
          setSelectedNodeInfo(meta);
          if (onSelectCallbackRef.current) {
            onSelectCallbackRef.current(meta.id);
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize observer
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Animation loop with THREE.Clock and software-WebGL afterDraw pacing
    const clock = new THREE.Clock();
    let currentExplode = 0;
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      // Smooth exponential damping for exploded containment view
      currentExplode = THREE.MathUtils.damp(
        currentExplode,
        explodeTargetRef.current,
        6,
        delta
      );
      for (const h of explodableHoods) {
        h.mesh.position.y = h.baseY + currentExplode * 1.45;
      }
      for (const c of explodableCaps) {
        c.mesh.position.y = c.baseY + currentExplode * 0.55;
      }

      // Subtle steady rotation on beacon collars
      for (const b of pulseBeacons) {
        b.rotation.z = elapsed * 0.45;
      }

      // Smooth camera preset transition
      if (camTransitionRef.current.active) {
        const preset = CAMERA_PRESETS[camTransitionRef.current.preset];
        _camGoal.set(...preset.pos);
        _targetGoal.set(...preset.target);

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 5.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 5.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 5.5, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetGoal.x, 5.5, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetGoal.y, 5.5, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetGoal.z, 5.5, delta);

        if (
          camera.position.distanceTo(_camGoal) < 0.05 &&
          controls.target.distanceTo(_targetGoal) < 0.05
        ) {
          camTransitionRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      for (const d of disposables) {
        d.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  function selectCameraPreset(preset: CameraPresetId) {
    setActivePreset(preset);
    camTransitionRef.current = { active: true, preset };
  }

  return (
    <div
      className={`relative w-full ${heightClass} bg-[#F4EFE6] border border-[#DED6C6] rounded-3xl overflow-hidden select-none`}
    >
      {/* Dedicated isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Minimal Top-Left Scene Title */}
      <div className="absolute top-4 left-4 pointer-events-none">
        <div className="bg-[#FAF7F0] border border-[#DED6C6] rounded-xl px-3.5 py-2 shadow-xs">
          <div className="text-xs font-semibold text-[#1F2430]">
            Interactive 3D Deception Sandbox
          </div>
          <div className="text-[11px] text-[#4F5666]">
            Drag to orbit · Scroll to zoom · Click a decoy rack to inspect
          </div>
        </div>
      </div>

      {contextLost && (
        <div className="absolute inset-0 bg-[#F4EFE6] flex items-center justify-center p-6 text-center">
          <div className="max-w-sm">
            <p className="font-display font-semibold text-[#1F2430]">
              3D Viewport Paused
            </p>
            <p className="text-xs text-[#4F5666] mt-1">
              WebGL context was interrupted by the browser and will restore automatically.
            </p>
          </div>
        </div>
      )}

      {/* Zero-Occlusion Collapsible Bottom Control Dock (No backdrop-filter over WebGL) */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 bottom-4 w-[min(900px,94%)] transition-transform duration-300 z-10 ${
          controlsCollapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center mb-1.5">
          <button
            type="button"
            onClick={() => setControlsCollapsed((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold text-[#1F2430] bg-[#FAF7F0] border border-[#DED6C6] rounded-lg shadow-xs hover:bg-[#EFE9DD] cursor-pointer"
          >
            {controlsCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Show Controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hide Controls</span>
              </>
            )}
          </button>
        </div>

        <div className="bg-[#FAF7F0] border border-[#DED6C6] rounded-2xl px-4 py-3 shadow-md flex flex-wrap items-center justify-between gap-4">
          {/* Camera Presets */}
          <div className="flex items-center gap-1 p-1 bg-[#EFE9DD] rounded-xl">
            {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((pid) => (
              <button
                key={pid}
                type="button"
                onClick={() => selectCameraPreset(pid)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activePreset === pid
                    ? 'bg-[#FAF7F0] text-[#3E46B3] font-semibold shadow-xs'
                    : 'text-[#4F5666] hover:text-[#1F2430]'
                }`}
              >
                {CAMERA_PRESETS[pid].label}
              </button>
            ))}
          </div>

          {/* Exploded Containment Slider */}
          <div className="flex items-center gap-2.5 min-w-[190px]">
            <Layers className="w-4 h-4 text-[#3E46B3] shrink-0" aria-hidden="true" />
            <label htmlFor="explode-slider" className="text-xs font-medium text-[#4F5666] whitespace-nowrap">
              Isolation Layer
            </label>
            <input
              id="explode-slider"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={explodeFactor}
              onChange={(e) => setExplodeFactor(Number(e.target.value))}
              className="w-24 accent-[#3E46B3] cursor-pointer"
            />
          </div>

          {/* Selected Node Info / Reset */}
          <div className="flex items-center gap-3 text-xs">
            {selectedNodeInfo ? (
              <span className="text-[#1F2430] font-medium whitespace-nowrap tabular-nums">
                {selectedNodeInfo.name} ({selectedNodeInfo.protocol})
              </span>
            ) : (
              <span className="text-[#767D8D] whitespace-nowrap">
                Core Vault Isolated · 4 Decoy Nodes
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setExplodeFactor(0);
                setSelectedNodeInfo(null);
                selectCameraPreset('overview');
              }}
              title="Reset 3D camera and isolation layer"
              className="p-1.5 rounded-lg text-[#4F5666] hover:bg-[#EFE9DD] hover:text-[#1F2430] cursor-pointer"
              aria-label="Reset 3D view"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
