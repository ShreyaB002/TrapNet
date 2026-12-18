import {
  Globe2,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Target,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Honeypot, MapMarker, Severity, ThreatEvent } from '../../shared/types.ts';
import { formatTimeShort, SeverityIndicator } from './SeverityTag.tsx';

const SEVERITY_COLORS: Record<Severity, string> = {
  critical: '#C9444A',
  high: '#D17638',
  medium: '#B58926',
  low: '#2E8A68',
};

const GLOBE_RADIUS = 1.72;
const DEFAULT_CAM_DISTANCE = 4.55;
const MIN_CAM_DISTANCE = 2.65;
const MAX_CAM_DISTANCE = 7.4;

const DECOY_CLUSTER_SLOTS = [
  { lat: 19.076, lon: 72.8777, city: 'Mumbai DMZ' },
  { lat: 12.9716, lon: 77.5946, city: 'Bengaluru Zone' },
  { lat: 28.6139, lon: 77.209, city: 'Delhi NCR Gateway' },
  { lat: 17.385, lon: 78.4867, city: 'Hyderabad Sensor' },
];

export interface GlobeDecoyNode {
  id: string;
  name: string;
  protocol: string;
  status: string;
  monitoringEnabled: boolean;
  interactionCount: number;
  lastActivity: string | null;
  lat: number;
  lon: number;
  city: string;
}

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _upVec = new THREE.Vector3(0, 1, 0);
const _scratchPos = new THREE.Vector3();
const _scratchNormal = new THREE.Vector3();
const _scratchDir = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _camGoal = new THREE.Vector3();
const _targetGoal = new THREE.Vector3(0, 0, 0);

function latLonToVec3(
  lat: number,
  lon: number,
  radius: number,
  out = new THREE.Vector3()
): THREE.Vector3 {
  const phi = ((lon + 180) / 360) * Math.PI * 2;
  const theta = ((90 - lat) / 180) * Math.PI;
  out.set(
    -radius * Math.cos(phi) * Math.sin(theta),
    radius * Math.cos(theta),
    radius * Math.sin(phi) * Math.sin(theta)
  );
  return out;
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return true;
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) || '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

// Detailed equirectangular continent & island polygons [lon, lat] aligned 1:1 with SphereGeometry UVs
const WORLD_POLYGONS: [number, number][][] = [
  // North America + Central America
  [
    [-168, 65], [-164, 69], [-156, 71], [-140, 70], [-126, 71], [-110, 73],
    [-92, 72], [-80, 70], [-74, 63], [-64, 60], [-55, 52], [-60, 46],
    [-67, 45], [-70, 42], [-74, 40], [-76, 35], [-81, 30], [-80, 25],
    [-82, 26], [-83, 30], [-89, 30], [-95, 29], [-97, 26], [-96, 19],
    [-91, 19], [-88, 21], [-84, 15], [-83, 10], [-78, 8], [-80, 9],
    [-85, 11], [-92, 14], [-98, 16], [-105, 20], [-109, 24], [-112, 28],
    [-115, 31], [-118, 34], [-122, 38], [-124, 42], [-125, 49], [-131, 54],
    [-138, 59], [-148, 60], [-156, 58], [-162, 55], [-166, 60],
  ],
  // Cuba & Hispaniola
  [[-85, 22], [-79, 22], [-74, 20], [-79, 20], [-84, 21]],
  [[-74, 19], [-68, 19], [-69, 18], [-73, 18]],
  // Greenland
  [[-52, 60], [-43, 60], [-32, 68], [-20, 72], [-18, 81], [-36, 83], [-54, 82], [-68, 77], [-56, 68]],
  // South America
  [
    [-78, 9], [-72, 12], [-65, 10], [-61, 10], [-52, 5], [-49, 1],
    [-42, -3], [-35, -6], [-38, -13], [-40, -21], [-45, -24], [-49, -28],
    [-53, -34], [-58, -38], [-64, -42], [-66, -50], [-68, -55], [-74, -52],
    [-75, -45], [-72, -36], [-71, -28], [-70, -18], [-76, -14], [-80, -6],
    [-81, -4], [-79, 2],
  ],
  // UK & Ireland
  [[-6, 50], [1.5, 51], [1.5, 53], [-2, 58.5], [-6, 58], [-5, 54]],
  [[-10, 52], [-6.2, 52], [-6, 55], [-9.5, 54.5]],
  // Iceland
  [[-24, 65], [-14, 66], [-14, 64], [-22, 63.5]],
  // Continental Europe & Scandinavia
  [
    [-9, 37], [-9, 43], [-2, 43.5], [-4.5, 48], [2, 51], [7, 54], [9, 57],
    [11, 58], [6, 60], [5, 62], [11, 65], [17, 69], [26, 71], [32, 70],
    [41, 67], [42, 56], [39, 47], [34, 45], [29, 41], [24, 38], [22, 37],
    [19, 40], [16, 38], [14, 41], [12, 44], [9, 44], [4, 43], [1, 41],
    [-5, 36],
  ],
  // Africa
  [
    [-17, 15], [-16, 24], [-13, 29], [-6, 36], [3, 37], [10, 37], [12, 33],
    [22, 32], [32, 31], [35, 27], [39, 20], [43, 12], [51, 12], [49, 5],
    [42, -1], [40, -11], [36, -19], [34, -25], [29, -32], [20, -35],
    [17, -33], [15, -26], [12, -16], [12, -6], [9, 4], [3, 6], [-7, 5],
    [-14, 9],
  ],
  // Madagascar
  [[44, -25], [47, -25], [50, -13], [47, -15]],
  // Asia + Middle East + India + Southeast Asia
  [
    [27, 41], [38, 42], [41, 45], [46, 67], [60, 70], [72, 73], [92, 76],
    [106, 77], [128, 73], [152, 71], [178, 66], [169, 60], [162, 55],
    [156, 51], [146, 54], [140, 50], [136, 44], [129, 38], [127, 35],
    [122, 39], [120, 35], [122, 30], [118, 24], [112, 21], [108, 19],
    [109, 12], [105, 9], [103, 2], [100, 7], [98, 14], [95, 16], [90, 22],
    [85, 19], [80, 12], [78, 8], [75, 13], [72, 20], [68, 23], [61, 25],
    [56, 26], [51, 24], [54, 21], [59, 22], [54, 16], [44, 13], [39, 21],
    [35, 29], [35, 35], [27, 37],
  ],
  // Sri Lanka
  [[80, 9.5], [81.8, 7.5], [80.5, 6], [79.8, 8]],
  // Japan
  [[130, 32], [136, 34], [140, 36], [142, 41], [145, 44], [141, 45], [138, 39], [134, 35], [130, 34]],
  // Taiwan & Philippines
  [[120.2, 22.5], [121.8, 25], [121.5, 22.2]],
  [[120, 18], [123, 14], [126, 8], [122, 7], [120, 14]],
  // Indonesia (Sumatra, Java, Borneo, Sulawesi, New Guinea)
  [[95, 5], [100, 1], [105, -5], [104, -6], [98, 0]],
  [[106, -6], [114, -8], [114, -7], [106, -7]],
  [[109, 2], [117, 5], [118, -3], [112, -3]],
  [[131, -2], [141, -3], [150, -9], [145, -9], [136, -5]],
  // Australia & Tasmania
  [
    [114, -22], [121, -18], [128, -14], [135, -12], [137, -15], [142, -11],
    [146, -18], [153, -26], [151, -34], [149, -38], [141, -38], [136, -35],
    [129, -32], [120, -34], [115, -34], [113, -26],
  ],
  [[145, -41], [148, -41], [147, -43.5], [145, -43]],
  // New Zealand
  [[167, -46], [172, -43], [177, -38], [178, -37], [174, -41], [169, -45]],
];

interface EarthTextures {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function createVibrantEarthTextures(maxAnisotropy: number): EarthTextures {
  const w = 2048;
  const h = 1024;

  // 1. Albedo / Color Canvas (Deep Oceans + Turquoise Shelves + Emerald/Teal Continents)
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d')!;

  // Rich blue ocean bathymetry gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, h);
  oceanGrad.addColorStop(0, '#1D4ED8');
  oceanGrad.addColorStop(0.18, '#0D4A8F');
  oceanGrad.addColorStop(0.5, '#0B3F7C');
  oceanGrad.addColorStop(0.82, '#0D4A8F');
  oceanGrad.addColorStop(1, '#1D4ED8');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle ocean current / depth bands
  for (let i = 0; i < 6; i++) {
    const cx = (w * (i + 0.5)) / 6;
    const cy = h * (0.35 + (i % 2) * 0.3);
    const rg = ctx.createRadialGradient(cx, cy, 20, cx, cy, 340);
    rg.addColorStop(0, 'rgba(22, 184, 212, 0.24)');
    rg.addColorStop(0.5, 'rgba(17, 110, 178, 0.10)');
    rg.addColorStop(1, 'rgba(11, 63, 124, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
  }

  // Cartographic latitude / longitude graticules
  ctx.strokeStyle = 'rgba(97, 216, 208, 0.16)';
  ctx.lineWidth = 1.2;
  for (let lon = -150; lon <= 180; lon += 30) {
    const x = ((lon + 180) / 360) * w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = ((90 - lat) / 180) * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(97, 216, 208, 0.30)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  // Coastal shallow turquoise shelf glow before landmass fill
  const drawPolygonsPath = (targetCtx: CanvasRenderingContext2D) => {
    for (const poly of WORLD_POLYGONS) {
      targetCtx.beginPath();
      poly.forEach(([lon, lat], idx) => {
        const x = ((lon + 180) / 360) * w;
        const y = ((90 - lat) / 180) * h;
        if (idx === 0) targetCtx.moveTo(x, y);
        else targetCtx.lineTo(x, y);
      });
      targetCtx.closePath();
    }
  };

  // Wide turquoise coastal shelf under-glow
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(56, 217, 210, 0.36)';
  ctx.lineWidth = 18;
  for (const poly of WORLD_POLYGONS) {
    ctx.beginPath();
    poly.forEach(([lon, lat], idx) => {
      const x = ((lon + 180) / 360) * w;
      const y = ((90 - lat) / 180) * h;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();

  // Vibrant emerald-to-turquoise landmass gradient
  const landGrad = ctx.createLinearGradient(0, 0, w, h);
  landGrad.addColorStop(0, '#12B981');
  landGrad.addColorStop(0.28, '#14B8A6');
  landGrad.addColorStop(0.55, '#10B981');
  landGrad.addColorStop(0.8, '#0D9488');
  landGrad.addColorStop(1, '#16B8D4');

  ctx.save();
  ctx.fillStyle = landGrad;
  ctx.strokeStyle = '#7CEBE2';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  for (const poly of WORLD_POLYGONS) {
    ctx.beginPath();
    poly.forEach(([lon, lat], idx) => {
      const x = ((lon + 180) / 360) * w;
      const y = ((90 - lat) / 180) * h;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Clip inside continents to paint rich biome/topography highlights & telemetry grid dots
  ctx.save();
  drawPolygonsPath(ctx);
  // Build unified clip path
  ctx.beginPath();
  for (const poly of WORLD_POLYGONS) {
    poly.forEach(([lon, lat], idx) => {
      const x = ((lon + 180) / 360) * w;
      const y = ((90 - lat) / 180) * h;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
  }
  ctx.clip();

  // Warm emerald & cyan elevation washes inside landmasses
  const highland1 = ctx.createRadialGradient(w * 0.72, h * 0.36, 15, w * 0.72, h * 0.36, 260);
  highland1.addColorStop(0, 'rgba(52, 211, 153, 0.55)');
  highland1.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = highland1;
  ctx.fillRect(0, 0, w, h);

  const highland2 = ctx.createRadialGradient(w * 0.28, h * 0.34, 15, w * 0.28, h * 0.34, 240);
  highland2.addColorStop(0, 'rgba(97, 216, 208, 0.45)');
  highland2.addColorStop(1, 'rgba(20, 184, 166, 0)');
  ctx.fillStyle = highland2;
  ctx.fillRect(0, 0, w, h);

  const highland3 = ctx.createRadialGradient(w * 0.54, h * 0.48, 15, w * 0.54, h * 0.48, 220);
  highland3.addColorStop(0, 'rgba(110, 231, 183, 0.42)');
  highland3.addColorStop(1, 'rgba(13, 148, 136, 0)');
  ctx.fillStyle = highland3;
  ctx.fillRect(0, 0, w, h);

  // Crisp cyan matrix points over continents for subtle cyber-intelligence relief
  ctx.fillStyle = 'rgba(237, 245, 255, 0.22)';
  for (let x = 12; x < w; x += 18) {
    for (let y = 12; y < h; y += 18) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
  ctx.restore();

  // Polar ice shelf accent
  const polarNorth = ctx.createLinearGradient(0, 0, 0, 72);
  polarNorth.addColorStop(0, 'rgba(224, 247, 250, 0.85)');
  polarNorth.addColorStop(1, 'rgba(224, 247, 250, 0)');
  ctx.fillStyle = polarNorth;
  ctx.fillRect(0, 0, w, 72);

  const polarSouth = ctx.createLinearGradient(0, h - 68, 0, h);
  polarSouth.addColorStop(0, 'rgba(224, 247, 250, 0)');
  polarSouth.addColorStop(1, 'rgba(224, 247, 250, 0.85)');
  ctx.fillStyle = polarSouth;
  ctx.fillRect(0, h - 68, w, 68);

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = maxAnisotropy;

  // 2. Bump Map (Raised Continents vs Flat Ocean)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 1024;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#242424';
  bCtx.fillRect(0, 0, 1024, 512);
  bCtx.fillStyle = '#D8D8D8';
  bCtx.strokeStyle = '#909090';
  bCtx.lineWidth = 3;
  for (const poly of WORLD_POLYGONS) {
    bCtx.beginPath();
    poly.forEach(([lon, lat], idx) => {
      const x = ((lon + 180) / 360) * 1024;
      const y = ((90 - lat) / 180) * 512;
      if (idx === 0) bCtx.moveTo(x, y);
      else bCtx.lineTo(x, y);
    });
    bCtx.closePath();
    bCtx.fill();
    bCtx.stroke();
  }
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  // 3. Roughness Map (Glossy water reflections vs matte textured continents)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 1024;
  roughCanvas.height = 512;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#484848'; // Glossy oceans (~0.28 roughness)
  rCtx.fillRect(0, 0, 1024, 512);
  rCtx.fillStyle = '#C8C8C8'; // Matte continents (~0.78 roughness)
  for (const poly of WORLD_POLYGONS) {
    rCtx.beginPath();
    poly.forEach(([lon, lat], idx) => {
      const x = ((lon + 180) / 360) * 1024;
      const y = ((90 - lat) / 180) * 512;
      if (idx === 0) rCtx.moveTo(x, y);
      else rCtx.lineTo(x, y);
    });
    rCtx.closePath();
    rCtx.fill();
  }
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  return { colorMap, bumpMap, roughnessMap };
}

interface GlobalThreatMapProps {
  markers: MapMarker[];
  honeypots?: Honeypot[];
  recentEvents?: ThreatEvent[];
}

export function GlobalThreatMap({
  markers,
  honeypots = [],
  recentEvents = [],
}: GlobalThreatMapProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedMarker, setSelectedMarker] = useState<MapMarker | null>(null);
  const [selectedDecoy, setSelectedDecoy] = useState<GlobeDecoyNode | null>(null);
  const [livePulseBanner, setLivePulseBanner] = useState<ThreatEvent | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const decoyNodes: GlobeDecoyNode[] = useMemo(() => {
    if (honeypots.length === 0) {
      return [
        {
          id: 'hp-cowrie-ssh',
          name: 'Cowrie SSH Decoy',
          protocol: 'SSH · Port 2222',
          status: 'active',
          monitoringEnabled: true,
          interactionCount: 0,
          lastActivity: null,
          ...DECOY_CLUSTER_SLOTS[0],
        },
        {
          id: 'hp-web-portal',
          name: 'Enterprise Fake Web Portal',
          protocol: 'HTTPS · Port 8443',
          status: 'active',
          monitoringEnabled: true,
          interactionCount: 0,
          lastActivity: null,
          ...DECOY_CLUSTER_SLOTS[1],
        },
      ];
    }
    return honeypots.slice(0, 4).map((hp, i) => {
      const slot = DECOY_CLUSTER_SLOTS[i % DECOY_CLUSTER_SLOTS.length];
      return {
        id: hp.id,
        name: hp.name,
        protocol: `${hp.protocol} · Port ${hp.port}`,
        status: hp.status,
        monitoringEnabled: hp.monitoringEnabled,
        interactionCount: hp.interactionCount,
        lastActivity: hp.lastActivity,
        lat: slot.lat,
        lon: slot.lon,
        city: slot.city,
      };
    });
  }, [honeypots]);

  const verifiedGeo = markers.filter(
    (m) => m.geoVerified && m.latitude !== null && m.longitude !== null
  );
  const simulatedGeo = markers.filter(
    (m) => m.isSimulated && !m.geoVerified && m.latitude !== null && m.longitude !== null
  );
  const unknownGeo = markers.filter((m) => !m.geoVerified && !m.isSimulated);

  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const camActionRef = useRef<{
    active: boolean;
    focusLat: number;
    focusLon: number;
    distance: number;
  }>({
    active: false,
    focusLat: 20,
    focusLon: 65,
    distance: DEFAULT_CAM_DISTANCE,
  });

  const zoomStepRef = useRef(0);
  const destinationPulseUntilRef = useRef(0);
  const lastSeenEventIdRef = useRef<string | null>(null);
  const hasSeededRef = useRef(false);

  // Trigger destination decoy pulse + event tooltip when a brand-new event arrives over WebSocket
  const newestEvent = recentEvents[0] || null;
  useEffect(() => {
    if (!newestEvent) {
      hasSeededRef.current = true;
      return;
    }
    const isFreshRecent = Date.now() - new Date(newestEvent.timestamp).getTime() < 12_000;
    if (
      (hasSeededRef.current && lastSeenEventIdRef.current !== newestEvent.id) ||
      (!lastSeenEventIdRef.current && isFreshRecent)
    ) {
      destinationPulseUntilRef.current = performance.now() + 2800;
      setLivePulseBanner(newestEvent);
      const timer = window.setTimeout(() => {
        setLivePulseBanner((curr) => (curr?.id === newestEvent.id ? null : curr));
      }, 5000);
      lastSeenEventIdRef.current = newestEvent.id;
      hasSeededRef.current = true;
      return () => window.clearTimeout(timer);
    }
    lastSeenEventIdRef.current = newestEvent.id;
    hasSeededRef.current = true;
  }, [newestEvent]);

  const markerKey = markers
    .map((m) => `${m.id}:${m.severity}:${m.eventCount}:${m.latitude}:${m.longitude}`)
    .join('|');
  const decoyKey = decoyNodes
    .map((d) => `${d.id}:${d.status}:${d.monitoringEnabled}:${d.interactionCount}`)
    .join('|');

  const markersRef = useRef(markers);
  markersRef.current = markers;
  const decoyNodesRef = useRef(decoyNodes);
  decoyNodesRef.current = decoyNodes;

  const rebuildDynamicRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (rebuildDynamicRef.current) {
      rebuildDynamicRef.current();
    }
  }, [markerKey, decoyKey]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const staticDisposables: { dispose: () => void }[] = [];
    let dynamicDisposables: { dispose: () => void }[] = [];

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: true,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const scene = new THREE.Scene();

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 440;

    const camera = new THREE.PerspectiveCamera(39, width / height, 0.1, 100);
    latLonToVec3(22, 58, DEFAULT_CAM_DISTANCE, camera.position);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    // Studio PBR environment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    staticDisposables.push(envTex);
    roomEnv.dispose();
    pmrem.dispose();

    // Rich 3-point celestial / studio lighting
    const hemi = new THREE.HemisphereLight('#E0F2FE', '#1E3A8A', 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF8ED', 1.65);
    keyLight.position.set(6, 5, 6);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#61D8D0', 0.65);
    fillLight.position.set(-5, 2, 4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#7357ED', 0.85);
    rimLight.position.set(-6, -3, -6);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = MIN_CAM_DISTANCE;
    controls.maxDistance = MAX_CAM_DISTANCE;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.8;
    controls.autoRotate = !isSoftwareGl;
    controls.autoRotateSpeed = 0.55;

    controls.addEventListener('start', () => {
      camActionRef.current.active = false;
    });

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    // 1. Vibrant Earth Sphere (Albedo + Bump + Roughness)
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const { colorMap, bumpMap, roughnessMap } = createVibrantEarthTextures(maxAniso);
    const globeGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 72, 54);
    const globeMat = new THREE.MeshPhysicalMaterial({
      map: colorMap,
      bumpMap,
      bumpScale: 0.032,
      roughnessMap,
      roughness: 0.82,
      metalness: 0.08,
      clearcoat: 0.24,
      clearcoatRoughness: 0.35,
    });
    const globeMesh = new THREE.Mesh(globeGeo, globeMat);
    globeGroup.add(globeMesh);
    staticDisposables.push(colorMap, bumpMap, roughnessMap, globeGeo, globeMat);

    // 2. Two-Layer Cyan + Violet Atmospheric Glow Halo
    const innerAtmosGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.035, 48, 36);
    const innerAtmosMat = new THREE.MeshBasicMaterial({
      color: '#16B8D4',
      transparent: true,
      opacity: 0.16,
      side: THREE.BackSide,
      depthWrite: false,
    });
    globeGroup.add(new THREE.Mesh(innerAtmosGeo, innerAtmosMat));

    const outerAtmosGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.075, 48, 36);
    const outerAtmosMat = new THREE.MeshBasicMaterial({
      color: '#7357ED',
      transparent: true,
      opacity: 0.11,
      side: THREE.BackSide,
      depthWrite: false,
    });
    globeGroup.add(new THREE.Mesh(outerAtmosGeo, outerAtmosMat));
    staticDisposables.push(innerAtmosGeo, innerAtmosMat, outerAtmosGeo, outerAtmosMat);

    // 3. Tilted Orbital Telemetry Ring around Earth
    const orbitRingGeo = new THREE.TorusGeometry(GLOBE_RADIUS * 1.24, 0.006, 8, 96);
    const orbitRingMat = new THREE.MeshBasicMaterial({
      color: '#16B8D4',
      transparent: true,
      opacity: 0.32,
    });
    const orbitRing = new THREE.Mesh(orbitRingGeo, orbitRingMat);
    orbitRing.rotation.x = Math.PI * 0.42;
    orbitRing.rotation.y = Math.PI * 0.12;
    scene.add(orbitRing);
    staticDisposables.push(orbitRingGeo, orbitRingMat);

    // Dynamic markers, decoy beacons, and animated signal arcs
    const dynamicGroup = new THREE.Group();
    globeGroup.add(dynamicGroup);

    const clickableMeshes: THREE.Object3D[] = [];
    const pulseRings: { mesh: THREE.Mesh; phase: number; isDecoy: boolean }[] = [];
    const decoyCrystals: THREE.Mesh[] = [];
    const travelingSignals: {
      mesh: THREE.Mesh;
      curve: THREE.CatmullRomCurve3;
      speed: number;
      offset: number;
    }[] = [];

    const hubPlinthGeo = new THREE.CylinderGeometry(0.044, 0.056, 0.026, 16);
    const hubCrystalGeo = new THREE.OctahedronGeometry(0.052, 0);
    const hubRingGeo = new THREE.RingGeometry(0.068, 0.095, 24);
    const stemGeo = new THREE.CylinderGeometry(0.008, 0.013, 0.085, 8);
    const tipGeo = new THREE.SphereGeometry(0.036, 16, 16);
    const collarGeo = new THREE.RingGeometry(0.045, 0.068, 20);
    const pulseBeadGeo = new THREE.SphereGeometry(0.024, 12, 12);

    staticDisposables.push(
      hubPlinthGeo,
      hubCrystalGeo,
      hubRingGeo,
      stemGeo,
      tipGeo,
      collarGeo,
      pulseBeadGeo
    );

    function rebuildDynamic() {
      while (dynamicGroup.children.length > 0) {
        dynamicGroup.remove(dynamicGroup.children[0]);
      }
      for (const d of dynamicDisposables) {
        d.dispose();
      }
      dynamicDisposables = [];
      clickableMeshes.length = 0;
      pulseRings.length = 0;
      decoyCrystals.length = 0;
      travelingSignals.length = 0;

      const decoys = decoyNodesRef.current;

      // A. Render TrapNet Decoy Cluster Beacons (Violet / Cyan)
      decoys.forEach((node, dIdx) => {
        const isOnline = node.monitoringEnabled && node.status === 'active';
        const decoyGrp = new THREE.Group();
        latLonToVec3(node.lat, node.lon, GLOBE_RADIUS, _scratchPos);
        _scratchNormal.copy(_scratchPos).normalize();
        decoyGrp.position.copy(_scratchPos);
        decoyGrp.quaternion.setFromUnitVectors(_upVec, _scratchNormal);

        const crystalMat = new THREE.MeshPhysicalMaterial({
          color: isOnline ? '#16B8D4' : '#F08A45',
          metalness: 0.4,
          roughness: 0.16,
          clearcoat: 0.9,
          emissive: isOnline ? '#7357ED' : '#F08A45',
          emissiveIntensity: 0.42,
        });
        const plinthMat = new THREE.MeshStandardMaterial({
          color: '#17213D',
          metalness: 0.5,
          roughness: 0.35,
        });
        const ringMat = new THREE.MeshBasicMaterial({
          color: isOnline ? '#61D8D0' : '#F08A45',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        });
        dynamicDisposables.push(crystalMat, plinthMat, ringMat);

        const plinth = new THREE.Mesh(hubPlinthGeo, plinthMat);
        plinth.position.y = 0.013;
        decoyGrp.add(plinth);

        const crystal = new THREE.Mesh(hubCrystalGeo, crystalMat);
        crystal.position.y = 0.082;
        crystal.userData.decoyNode = node;
        clickableMeshes.push(crystal);
        decoyCrystals.push(crystal);
        decoyGrp.add(crystal);

        const ring = new THREE.Mesh(hubRingGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.012;
        decoyGrp.add(ring);
        pulseRings.push({ mesh: ring, phase: dIdx * 0.4, isDecoy: true });

        dynamicGroup.add(decoyGrp);
      });

      // B. Render Threat Origin Markers & Severity-Colored Animated Arcs
      const activeMarkers = markersRef.current.filter(
        (m) => m.latitude !== null && m.longitude !== null
      );

      activeMarkers.forEach((m, idx) => {
        const sevColor = SEVERITY_COLORS[m.severity] || '#7357ED';
        const markerGrp = new THREE.Group();

        latLonToVec3(m.latitude!, m.longitude!, GLOBE_RADIUS, _scratchPos);
        _scratchNormal.copy(_scratchPos).normalize();
        markerGrp.position.copy(_scratchPos);
        markerGrp.quaternion.setFromUnitVectors(_upVec, _scratchNormal);

        const pinMat = new THREE.MeshStandardMaterial({
          color: m.geoVerified ? sevColor : '#F0EDFF',
          emissive: sevColor,
          emissiveIntensity: m.geoVerified ? 0.55 : 0.25,
          roughness: 0.28,
          metalness: 0.25,
        });
        const collarMat = new THREE.MeshBasicMaterial({
          color: sevColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        });
        dynamicDisposables.push(pinMat, collarMat);

        const collar = new THREE.Mesh(collarGeo, collarMat);
        collar.rotation.x = -Math.PI / 2;
        collar.position.y = 0.012;
        markerGrp.add(collar);
        pulseRings.push({ mesh: collar, phase: idx * 0.35, isDecoy: false });

        const stem = new THREE.Mesh(stemGeo, pinMat);
        stem.position.y = 0.042;
        markerGrp.add(stem);

        const tip = new THREE.Mesh(tipGeo, pinMat);
        tip.position.y = 0.092;
        tip.userData.marker = m;
        clickableMeshes.push(tip);
        markerGrp.add(tip);

        dynamicGroup.add(markerGrp);

        // Route arc to matching honeypot decoy node (or primary Mumbai cluster)
        const targetDecoy =
          decoys.find((d) => d.name === m.honeypotName) || decoys[idx % decoys.length];
        const destVec = latLonToVec3(
          targetDecoy.lat,
          targetDecoy.lon,
          GLOBE_RADIUS + 0.03,
          new THREE.Vector3()
        );

        const startPt = _scratchPos.clone().addScaledVector(_scratchNormal, 0.025);
        const chordDist = startPt.distanceTo(destVec);
        if (chordDist > 0.08) {
          const midPt = startPt
            .clone()
            .add(destVec)
            .multiplyScalar(0.5)
            .normalize()
            .multiplyScalar(GLOBE_RADIUS + Math.min(0.74, 0.22 + chordDist * 0.24));

          const curve = new THREE.CatmullRomCurve3([startPt, midPt, destVec]);
          const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.0085, 6, false);
          const tubeMat = new THREE.MeshBasicMaterial({
            color: m.geoVerified ? sevColor : '#7357ED',
            transparent: true,
            opacity: m.isSimulated ? 0.55 : 0.85,
          });
          const arcMesh = new THREE.Mesh(tubeGeo, tubeMat);
          dynamicGroup.add(arcMesh);
          dynamicDisposables.push(tubeGeo, tubeMat);

          // Traveling telemetry bead along arc
          const beadMat = new THREE.MeshBasicMaterial({
            color: m.severity === 'critical' ? '#FFFFFF' : sevColor,
          });
          const bead = new THREE.Mesh(pulseBeadGeo, beadMat);
          dynamicGroup.add(bead);
          dynamicDisposables.push(beadMat);
          travelingSignals.push({
            mesh: bead,
            curve,
            speed: 0.34 + (idx % 3) * 0.07,
            offset: (idx * 0.27) % 1,
          });
        }
      });
    }

    rebuildDynamicRef.current = rebuildDynamic;
    rebuildDynamic();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting for both Decoy Beacons and Threat Source Pins
    const raycaster = new THREE.Raycaster();
    let downPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        const decoyHit = hitObj.userData.decoyNode as GlobeDecoyNode | undefined;
        const markerHit = hitObj.userData.marker as MapMarker | undefined;
        if (decoyHit) {
          setSelectedMarker(null);
          setSelectedDecoy(decoyHit);
        } else if (markerHit) {
          setSelectedDecoy(null);
          setSelectedMarker(markerHit);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 440;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    const clock = new THREE.Clock();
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

      controls.autoRotate = !isSoftwareGl && autoRotateRef.current;

      // Handle zoom step buttons smoothly
      if (zoomStepRef.current !== 0) {
        const currDist = camera.position.length();
        const nextDist = THREE.MathUtils.clamp(
          currDist + zoomStepRef.current,
          MIN_CAM_DISTANCE,
          MAX_CAM_DISTANCE
        );
        _scratchDir.copy(camera.position).normalize();
        camera.position.copy(_scratchDir.multiplyScalar(nextDist));
        zoomStepRef.current = 0;
      }

      // Spin decoy crystal beacons gently & pulse on incoming live event
      const boostPulse = performance.now() < destinationPulseUntilRef.current ? 1.38 : 1.0;
      for (const crystal of decoyCrystals) {
        crystal.rotation.y = elapsed * 1.1;
        const targetS = boostPulse;
        crystal.scale.setScalar(THREE.MathUtils.damp(crystal.scale.x, targetS, 7, delta));
      }

      // Pulsating surface rings on threat origins & decoys
      for (const pr of pulseRings) {
        const wave = ((elapsed * (pr.isDecoy ? 0.65 : 0.9) + pr.phase) % 1);
        const s = 0.85 + wave * (pr.isDecoy ? 0.75 : 0.9);
        pr.mesh.scale.set(s, s, 1);
        const mat = pr.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - wave) * (pr.isDecoy ? 0.8 : 0.92);
      }

      // Traveling signal beads along curved attack paths
      for (const sig of travelingSignals) {
        const t = (elapsed * sig.speed + sig.offset) % 1;
        sig.curve.getPointAt(t, _scratchPos);
        sig.mesh.position.copy(_scratchPos);
      }

      // Smooth damped camera focus / reset transitions
      if (camActionRef.current.active) {
        latLonToVec3(
          camActionRef.current.focusLat,
          camActionRef.current.focusLon,
          camActionRef.current.distance,
          _camGoal
        );
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 5.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 5.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 5.5, delta);
        controls.target.lerp(_targetGoal, 1 - Math.exp(-5.5 * delta));
        if (camera.position.distanceTo(_camGoal) < 0.04) {
          camActionRef.current.active = false;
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
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      controls.dispose();
      for (const d of dynamicDisposables) d.dispose();
      for (const d of staticDisposables) d.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="trapnet-card rounded-3xl p-6 flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div>
          <h3 className="font-display text-[20px] font-bold text-[#1F2430]">
            Global Threat Activity Globe
          </h3>
          <p className="text-[15px] text-[#4F5666] mt-0.5">
            Interactive 3D Earth tracking verified origins, decoy clusters, and live trap captures.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#4F5666]">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#1B7F88] inline-block" aria-hidden="true" />
            Decoy Cluster
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-full bg-[#C9444A] inline-block" aria-hidden="true" />
            Verified Source
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="w-2.5 h-2.5 rounded-full border-2 border-[#5A54CC] bg-[#ECEAF7] inline-block"
              aria-hidden="true"
            />
            Simulated Origin
          </span>
        </div>
      </div>

      {/* Interactive 3D Earth Viewport */}
      <div
        className="relative rounded-2xl overflow-hidden border border-[#DED6C6] h-[380px] sm:h-[440px]"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, #E7EEF2 0%, #E5E7E4 58%, #E3DDD0 100%)',
        }}
      >
        {!webglUnavailable ? (
          <div
            ref={mountRef}
            className="w-full h-full cursor-grab active:cursor-grabbing"
            aria-label="Interactive 3D Global Threat Activity Globe"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
            <Globe2 className="w-12 h-12 text-[#3E46B3] mb-3" />
            <p className="font-display text-lg font-bold text-[#1F2430]">
              3D Globe Requires WebGL
            </p>
            <p className="text-sm text-[#4F5666] max-w-sm mt-1">
              {verifiedGeo.length} verified sources and {simulatedGeo.length} simulated origins are active across {decoyNodes.length} isolated decoys.
            </p>
          </div>
        )}

        {contextLost && (
          <div className="absolute inset-0 bg-[#EFE9DD] flex items-center justify-center p-4 text-sm text-[#4F5666]">
            WebGL globe context paused — restoring automatically.
          </div>
        )}

        {/* Live Incoming Event Notification Tooltip (Top-Left) */}
        {livePulseBanner && !selectedMarker && !selectedDecoy && (
          <div className="absolute top-3.5 left-3.5 bg-[#FAF7F0] border border-[#C4BCE6] rounded-2xl px-4 py-3 shadow-md max-w-[310px] animate-event-enter z-10">
            <div className="flex items-center justify-between gap-2">
              <SeverityIndicator severity={livePulseBanner.severity} />
              <span className="text-[11px] font-mono text-[#767D8D] tabular-nums">
                {formatTimeShort(livePulseBanner.timestamp)}
              </span>
            </div>
            <div className="text-xs font-semibold text-[#1F2430] mt-1 truncate">
              {livePulseBanner.sourceIp} → {livePulseBanner.honeypotName}
            </div>
            <div className="text-[11px] text-[#4F5666] mt-0.5 truncate">
              {livePulseBanner.summary}
            </div>
          </div>
        )}

        {/* Selected Threat Origin Tooltip */}
        {selectedMarker && (
          <div className="absolute top-3.5 left-3.5 bg-[#FAF7F0] border border-[#DED6C6] rounded-2xl px-4 py-3 shadow-md text-xs max-w-[290px] z-10 animate-view-enter">
            <div className="flex items-start justify-between gap-3">
              <div className="font-mono font-bold text-[#1F2430] text-sm tabular-nums">
                {selectedMarker.sourceIp}
              </div>
              <button
                type="button"
                onClick={() => setSelectedMarker(null)}
                className="p-0.5 text-[#767D8D] hover:text-[#1F2430] cursor-pointer"
                aria-label="Close source tooltip"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-1">
              <SeverityIndicator severity={selectedMarker.severity} />
            </div>
            <div className="text-[#4F5666] mt-1.5">
              {selectedMarker.label} → <strong>{selectedMarker.honeypotName}</strong>
            </div>
            <div className="text-[#767D8D] mt-1 tabular-nums">
              {selectedMarker.eventCount} event{selectedMarker.eventCount === 1 ? '' : 's'} ·{' '}
              {selectedMarker.isSimulated
                ? 'Simulated Demo Origin'
                : selectedMarker.geoVerified
                ? 'Verified Geolocation'
                : 'Unverified Geolocation'}
            </div>
          </div>
        )}

        {/* Selected Decoy Infrastructure Card */}
        {selectedDecoy && (
          <div className="absolute top-3.5 left-3.5 bg-[#FAF7F0] border border-[#C4BCE6] rounded-2xl px-4 py-3.5 shadow-lg text-xs w-[290px] z-10 animate-view-enter">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold text-[#3E46B3]">
                  TrapNet Decoy Node · {selectedDecoy.city}
                </div>
                <div className="font-display font-bold text-sm text-[#1F2430] mt-0.5">
                  {selectedDecoy.name}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDecoy(null)}
                className="p-0.5 text-[#767D8D] hover:text-[#1F2430] cursor-pointer"
                aria-label="Close decoy details"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-2.5 pt-2.5 border-t border-[#DED6C6] grid grid-cols-2 gap-2">
              <div>
                <span className="text-[#767D8D] block">Protocol</span>
                <span className="font-mono font-semibold text-[#1F2430]">
                  {selectedDecoy.protocol}
                </span>
              </div>
              <div>
                <span className="text-[#767D8D] block">Current Status</span>
                <span
                  className={`font-semibold ${
                    selectedDecoy.monitoringEnabled && selectedDecoy.status === 'active'
                      ? 'text-[#2E8A68]'
                      : 'text-[#D17638]'
                  }`}
                >
                  {selectedDecoy.monitoringEnabled && selectedDecoy.status === 'active'
                    ? 'Active & Capturing'
                    : 'Paused / Isolated'}
                </span>
              </div>
              <div>
                <span className="text-[#767D8D] block">Total Interactions</span>
                <span className="font-mono font-bold text-[#3E46B3] tabular-nums">
                  {selectedDecoy.interactionCount}
                </span>
              </div>
              <div>
                <span className="text-[#767D8D] block">Recent Activity</span>
                <span className="font-mono text-[#1F2430] tabular-nums">
                  {formatTimeShort(selectedDecoy.lastActivity)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Unified Bottom Globe Control Dock (Zero backdrop-filter over WebGL) */}
        <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 bg-[#FAF7F0] border border-[#DED6C6] rounded-xl px-2.5 py-1.5 shadow-md flex items-center gap-1.5 text-xs z-10 max-w-[96%] overflow-x-auto">
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-semibold text-[#1F2430] hover:bg-[#ECEAF7] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {autoRotate ? (
              <>
                <Pause className="w-3.5 h-3.5 text-[#3E46B3]" aria-hidden="true" />
                <span>Auto Rotate: ON</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-[#3E46B3]" aria-hidden="true" />
                <span>Auto Rotate: OFF</span>
              </>
            )}
          </button>

          <span className="h-4 w-px bg-[#DED6C6] shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={() => {
              camActionRef.current = {
                active: true,
                focusLat: 20,
                focusLon: 75,
                distance: 3.35,
              };
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-semibold text-[#3E46B3] hover:bg-[#ECEAF7] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Target className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Focus Decoys</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedMarker(null);
              setSelectedDecoy(null);
              camActionRef.current = {
                active: true,
                focusLat: 22,
                focusLon: 58,
                distance: DEFAULT_CAM_DISTANCE,
              };
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-medium text-[#4F5666] hover:bg-[#EFE9DD] hover:text-[#1F2430] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset View</span>
          </button>

          <span className="h-4 w-px bg-[#DED6C6] shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={() => {
              zoomStepRef.current = -0.55;
            }}
            aria-label="Zoom in globe"
            title="Zoom In"
            className="p-1.5 rounded-lg text-[#4F5666] hover:bg-[#EFE9DD] hover:text-[#1F2430] shrink-0 cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              zoomStepRef.current = 0.55;
            }}
            aria-label="Zoom out globe"
            title="Zoom Out"
            className="p-1.5 rounded-lg text-[#4F5666] hover:bg-[#EFE9DD] hover:text-[#1F2430] shrink-0 cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Clear Summary Strip Separating Verified, Simulated, and Unknown Origins */}
      <div className="mt-4 pt-3.5 border-t border-[#DED6C6] flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#4F5666]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#3E46B3]" aria-hidden="true" />
          <span>
            Active Decoys:{' '}
            <strong className="text-[#1F2430] tabular-nums">{decoyNodes.length}</strong>{' '}
            isolated clusters (click any beacon)
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 tabular-nums">
          <span>
            Verified Geo: <strong className="text-[#1F2430]">{verifiedGeo.length}</strong>
          </span>
          <span>
            Simulated Demo: <strong className="text-[#3E46B3]">{simulatedGeo.length}</strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <Globe2 className="w-3.5 h-3.5 text-[#767D8D]" aria-hidden="true" />
            Unknown Origins: <strong className="text-[#1F2430]">{unknownGeo.length}</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
