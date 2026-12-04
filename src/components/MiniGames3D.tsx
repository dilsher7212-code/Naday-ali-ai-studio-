import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Gamepad2,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Trophy,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Megaphone,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { soundEngine } from '../lib/audio';

type GameKind = 'bike' | 'airplane' | 'car';

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createRoadTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 256, 512);

  // Side curbs
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(8, 0, 8, 512);
  ctx.fillRect(240, 0, 8, 512);

  // Dashed lane dividers
  ctx.fillStyle = '#38bdf8';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(84, y + 10, 5, 34);
    ctx.fillRect(167, y + 10, 5, 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function buildBikeMesh(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    metalness: 0.75,
    roughness: 0.22,
    clearcoat: 1.0,
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.35 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.85, metalness: 0.1 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfbbf24, emissiveIntensity: 2.2 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 1.75), bodyMat);
  chassis.position.set(0, 0.55, 0);
  chassis.castShadow = true;

  const frontWheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.1, 12, 24), tireMat);
  frontWheel.rotation.y = Math.PI / 2;
  frontWheel.position.set(0, 0.36, -0.78);

  const rearWheel = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.12, 12, 24), tireMat);
  rearWheel.rotation.y = Math.PI / 2;
  rearWheel.position.set(0, 0.38, 0.78);

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.78, 10), darkMetal);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 0.95, -0.52);

  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.32, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.3, roughness: 0.15, transparent: true, opacity: 0.75 })
  );
  windshield.position.set(0, 0.92, -0.62);
  windshield.rotation.x = -0.5;

  const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), glowMat);
  headlight.position.set(0, 0.72, -0.88);

  const riderTorso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.32), darkMetal);
  riderTorso.position.set(0, 1.05, 0.1);
  riderTorso.rotation.x = -0.35;

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 16), bodyMat);
  helmet.position.set(0, 1.42, -0.05);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.18), glowMat);
  visor.position.set(0, 1.42, -0.2);

  g.add(chassis, frontWheel, rearWheel, handlebar, windshield, headlight, riderTorso, helmet, visor);
  return g;
}

function buildAirplaneMesh(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    metalness: 0.88,
    roughness: 0.18,
    clearcoat: 0.9,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.22 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.2, roughness: 0.1 });
  const thrusterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x2563eb, emissiveIntensity: 2.5 });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.5, 16), hullMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.castShadow = true;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 16), goldMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 0, -1.6);

  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 0.75), hullMat);
  mainWing.position.set(0, 0, -0.1);

  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.06, 0.4), goldMat);
  tailWing.position.set(0, 0.1, 1.05);

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 0.55), goldMat);
  tailFin.position.set(0, 0.38, 1.0);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), canopyMat);
  canopy.scale.set(0.85, 0.7, 1.7);
  canopy.position.set(0, 0.24, -0.55);

  const leftThruster = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.3, 12), thrusterMat);
  leftThruster.rotation.x = Math.PI / 2;
  leftThruster.position.set(-0.4, -0.05, 1.25);

  const rightThruster = leftThruster.clone();
  rightThruster.position.x = 0.4;

  g.add(fuselage, nose, mainWing, tailWing, tailFin, canopy, leftThruster, rightThruster);
  return g;
}

function buildCarMesh(colorHex = 0x3b82f6): THREE.Group {
  const g = new THREE.Group();
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.8,
    roughness: 0.18,
    clearcoat: 1.0,
  });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.4, roughness: 0.1 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.9, metalness: 0.1 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.52, 3.1), paintMat);
  body.position.set(0, 0.48, 0);
  body.castShadow = true;

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.42, 1.55), glassMat);
  cabin.position.set(0, 0.9, 0.12);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.28), rimMat);
  spoiler.position.set(0, 0.88, 1.38);

  const wheelPositions: [number, number, number][] = [
    [-0.78, 0.3, -0.95],
    [0.78, 0.3, -0.95],
    [-0.78, 0.3, 0.95],
    [0.78, 0.3, 0.95],
  ];
  wheelPositions.forEach(([x, y, z]) => {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(x, y, z);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(x, y, z);
    g.add(tire, rim);
  });

  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.08), headMat);
  hlL.position.set(-0.5, 0.5, -1.56);
  const hlR = hlL.clone();
  hlR.position.x = 0.5;

  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.08), tailMat);
  tlL.position.set(-0.5, 0.52, 1.56);
  const tlR = tlL.clone();
  tlR.position.x = 0.5;

  g.add(body, cabin, spoiler, hlL, hlR, tlL, tlR);
  return g;
}

export const MiniGames3D: React.FC = () => {
  const { gameScores, recordGameResult } = useStudio();
  const [selectedGame, setSelectedGame] = useState<GameKind | null>(null);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [runId, setRunId] = useState(0);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(false);
  const soundRef = useRef(true);
  const inputRef = useRef({ left: false, right: false, up: false, down: false });
  const scoreRef = useRef(0);
  const recordRef = useRef(recordGameResult);
  recordRef.current = recordGameResult;

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    soundRef.current = soundOn;
    soundEngine.enabled = soundOn;
  }, [soundOn]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'KeyA'].includes(e.code)) inputRef.current.left = true;
      if (['ArrowRight', 'KeyD'].includes(e.code)) inputRef.current.right = true;
      if (['ArrowUp', 'KeyW'].includes(e.code)) inputRef.current.up = true;
      if (['ArrowDown', 'KeyS'].includes(e.code)) inputRef.current.down = true;
      if (e.code === 'Space' && selectedGame === 'car' && !pausedRef.current) {
        soundEngine.playHorn();
      }
      if (e.code === 'KeyP') setPaused((p) => !p);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'KeyA'].includes(e.code)) inputRef.current.left = false;
      if (['ArrowRight', 'KeyD'].includes(e.code)) inputRef.current.right = false;
      if (['ArrowUp', 'KeyW'].includes(e.code)) inputRef.current.up = false;
      if (['ArrowDown', 'KeyS'].includes(e.code)) inputRef.current.down = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [selectedGame]);

  useEffect(() => {
    if (!selectedGame || !mountRef.current) return;

    const container = mountRef.current;
    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 480;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgHex = selectedGame === 'airplane' ? 0x0c1330 : 0x060814;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, selectedGame === 'airplane' ? 0.018 : 0.025);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(65, width / height, 0.1, 180);
    camera.position.set(0, selectedGame === 'airplane' ? 2.6 : 3.4, 7.2);
    camera.lookAt(0, 0.8, -8);

    // 3-point warm/cool lighting
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, 0.85);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfef3c7, 1.5);
    keyLight.position.set(8, 16, 10);
    keyLight.castShadow = !isSoftwareGl;
    scene.add(keyLight);

    // Road / Environment
    let roadTex: THREE.CanvasTexture | null = null;
    if (selectedGame === 'bike' || selectedGame === 'car') {
      roadTex = createRoadTexture(renderer.capabilities.getMaxAnisotropy());
      const road = new THREE.Mesh(
        new THREE.PlaneGeometry(11, 140),
        new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.72, metalness: 0.15 })
      );
      road.rotation.x = -Math.PI / 2;
      road.position.z = -50;
      road.receiveShadow = true;
      scene.add(road);

      // Extended outer terrain so never floating in a boxed void
      const terrain = new THREE.Mesh(
        new THREE.PlaneGeometry(180, 180),
        new THREE.MeshStandardMaterial({ color: 0x090d1a, roughness: 0.95 })
      );
      terrain.rotation.x = -Math.PI / 2;
      terrain.position.y = -0.04;
      terrain.position.z = -50;
      scene.add(terrain);

      // Side streetlamps
      const poleGeo = new THREE.CylinderGeometry(0.08, 0.08, 4, 8);
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 });
      const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 2 });
      for (let z = 0; z > -100; z -= 14) {
        [-6.2, 6.2].forEach((x) => {
          const pole = new THREE.Mesh(poleGeo, poleMat);
          pole.position.set(x, 2, z);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), bulbMat);
          bulb.position.set(x, 4, z);
          scene.add(pole, bulb);
        });
      }
    } else {
      // Clouds for airplane
      const cloudGeo = new THREE.SphereGeometry(1.4, 12, 12);
      const cloudMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9, transparent: true, opacity: 0.55 });
      for (let i = 0; i < 24; i++) {
        const c = new THREE.Mesh(cloudGeo, cloudMat);
        c.scale.set(2.4, 0.7, 1.6);
        c.position.set((Math.random() - 0.5) * 40, -4 + Math.random() * 12, -10 - Math.random() * 90);
        scene.add(c);
      }
    }

    // Player Vehicle
    const player =
      selectedGame === 'bike'
        ? buildBikeMesh()
        : selectedGame === 'airplane'
        ? buildAirplaneMesh()
        : buildCarMesh(0x2563eb);
    player.position.set(0, selectedGame === 'airplane' ? 1.5 : 0, 1.5);
    scene.add(player);

    // Obstacles & Coins pools
    const obstacles: THREE.Group[] = [];
    const coins: THREE.Mesh[] = [];
    const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.6,
      metalness: 0.9,
      roughness: 0.15,
    });

    const spawnObstacle = (z: number) => {
      if (selectedGame === 'airplane') {
        const rock = new THREE.Group();
        const core = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.95, 0),
          new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5, metalness: 0.25 })
        );
        rock.add(core);
        rock.position.set((Math.random() - 0.5) * 8.5, 0.3 + Math.random() * 4.2, z);
        scene.add(rock);
        obstacles.push(rock);
      } else {
        const lanes = [-3.2, 0, 3.2];
        const laneX = lanes[Math.floor(Math.random() * lanes.length)];
        const colors = [0xef4444, 0x8b5cf6, 0x10b981, 0xf97316];
        const enemy = buildCarMesh(colors[Math.floor(Math.random() * colors.length)]);
        enemy.position.set(laneX, 0, z);
        scene.add(enemy);
        obstacles.push(enemy);
      }
    };

    const spawnCoin = (z: number) => {
      const c = new THREE.Mesh(coinGeo, coinMat);
      c.rotation.x = Math.PI / 2;
      const x = selectedGame === 'airplane' ? (Math.random() - 0.5) * 8 : [-3.2, 0, 3.2][Math.floor(Math.random() * 3)];
      const y = selectedGame === 'airplane' ? 0.6 + Math.random() * 3.8 : 0.75;
      c.position.set(x, y, z);
      scene.add(c);
      coins.push(c);
    };

    for (let i = 0; i < 6; i++) {
      spawnObstacle(-26 - i * 16);
      spawnCoin(-20 - i * 14);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let alive = true;
    let speed = selectedGame === 'airplane' ? 20 : 18;
    let engineTimer = 0;
    scoreRef.current = 0;
    setScore(0);
    setLevel(1);
    setGameOver(false);

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!alive) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (!alive) return;
      const delta = Math.min(clock.getDelta(), 0.06);

      if (!pausedRef.current) {
        const curScore = scoreRef.current + delta * 18;
        scoreRef.current = curScore;
        const curLevel = 1 + Math.floor(curScore / 250);
        speed = (selectedGame === 'airplane' ? 21 : 18) + curLevel * 2.8;

        // Player movement
        const moveSpeed = 9.5;
        if (inputRef.current.left) player.position.x -= moveSpeed * delta;
        if (inputRef.current.right) player.position.x += moveSpeed * delta;
        player.position.x = THREE.MathUtils.clamp(player.position.x, -4.1, 4.1);

        if (selectedGame === 'airplane') {
          if (inputRef.current.up) player.position.y += 6.5 * delta;
          if (inputRef.current.down) player.position.y -= 6.5 * delta;
          player.position.y = THREE.MathUtils.clamp(player.position.y, 0.3, 4.8);
          player.rotation.z = THREE.MathUtils.damp(
            player.rotation.z,
            (inputRef.current.left ? 0.38 : 0) + (inputRef.current.right ? -0.38 : 0),
            8,
            delta
          );
          player.rotation.x = THREE.MathUtils.damp(
            player.rotation.x,
            (inputRef.current.up ? 0.25 : 0) + (inputRef.current.down ? -0.25 : 0),
            8,
            delta
          );
        } else {
          const leanTarget =
            selectedGame === 'bike'
              ? (inputRef.current.left ? 0.32 : 0) + (inputRef.current.right ? -0.32 : 0)
              : (inputRef.current.left ? 0.08 : 0) + (inputRef.current.right ? -0.08 : 0);
          player.rotation.z = THREE.MathUtils.damp(player.rotation.z, leanTarget, 10, delta);
        }

        if (roadTex) {
          roadTex.offset.y -= delta * (speed * 0.12);
        }

        // Subtle engine pulse sound
        engineTimer += delta;
        if (engineTimer > 0.26 && soundRef.current) {
          engineTimer = 0;
          soundEngine.playEnginePulse(selectedGame === 'bike' ? 115 + curLevel * 6 : 78 + curLevel * 5);
        }

        // Move & collide obstacles
        for (const obs of obstacles) {
          obs.position.z += speed * delta;
          if (obs.position.z > 9) {
            obs.position.z = -90 - Math.random() * 25;
            obs.position.x =
              selectedGame === 'airplane'
                ? (Math.random() - 0.5) * 8.5
                : [-3.2, 0, 3.2][Math.floor(Math.random() * 3)];
            if (selectedGame === 'airplane') obs.position.y = 0.4 + Math.random() * 4.2;
          }
          const dx = Math.abs(obs.position.x - player.position.x);
          const dy = selectedGame === 'airplane' ? Math.abs(obs.position.y - player.position.y) : 0;
          const dz = Math.abs(obs.position.z - player.position.z);
          const hitX = selectedGame === 'bike' ? 0.88 : 1.15;
          const hitZ = selectedGame === 'airplane' ? 1.2 : 1.75;
          if (dx < hitX && dy < 1.05 && dz < hitZ) {
            alive = false;
            if (soundRef.current) soundEngine.playCrash();
            setScore(Math.floor(scoreRef.current));
            setLevel(curLevel);
            setGameOver(true);
            recordRef.current(selectedGame, Math.floor(scoreRef.current));
            return;
          }
        }

        // Move & collect coins
        for (const c of coins) {
          c.position.z += speed * delta;
          c.rotation.z += delta * 4;
          if (c.position.z > 9) {
            c.position.z = -85 - Math.random() * 20;
            c.position.x =
              selectedGame === 'airplane'
                ? (Math.random() - 0.5) * 8
                : [-3.2, 0, 3.2][Math.floor(Math.random() * 3)];
          }
          const dx = Math.abs(c.position.x - player.position.x);
          const dy = selectedGame === 'airplane' ? Math.abs(c.position.y - player.position.y) : 0;
          const dz = Math.abs(c.position.z - player.position.z);
          if (dx < 1.1 && dy < 1.1 && dz < 1.3) {
            scoreRef.current += 50;
            if (soundRef.current) soundEngine.playCoin();
            c.position.z = -90 - Math.random() * 25;
          }
        }

        setScore(Math.floor(scoreRef.current));
        setLevel(curLevel);
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      alive = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      roadTex?.dispose();
      renderer.dispose();
    };
  }, [selectedGame, runId]);

  const cards: { id: GameKind; title: string; subtitle: string; thumb: string }[] = [
    {
      id: 'bike',
      title: '3D Bike Rider',
      subtitle: 'Dodge highway traffic, collect golden coins & accelerate.',
      thumb: '/src/assets/images/game_bike_thumb_1796386803022.jpg',
    },
    {
      id: 'airplane',
      title: '3D Sky Jet',
      subtitle: 'Fly through twilight clouds, dodge storm rocks & score.',
      thumb: '/src/assets/images/game_plane_thumb_1796386802617.jpg',
    },
    {
      id: 'car',
      title: '3D Highway Coupe',
      subtitle: 'Lane-switch at speed with engine sound & horn.',
      thumb: '/src/assets/images/game_car_thumb_1796386803932.jpg',
    },
  ];

  const holdBtn = (dir: 'left' | 'right' | 'up' | 'down') => ({
    onPointerDown: () => {
      inputRef.current[dir] = true;
    },
    onPointerUp: () => {
      inputRef.current[dir] = false;
    },
    onPointerLeave: () => {
      inputRef.current[dir] = false;
    },
  });

  if (!selectedGame) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold font-display text-white flex items-center gap-2.5">
            <Gamepad2 className="w-7 h-7 text-sky-400" />
            3D Mini Games Arcade
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Real playable Three.js 3D games with keyboard & mobile touch controls, synthesized audio, and saved High Scores.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {cards.map((c) => (
            <div key={c.id} className="glass-card rounded-2xl overflow-hidden flex flex-col justify-between">
              <div>
                <img
                  src={c.thumb}
                  alt={c.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-48 object-cover"
                />
                <div className="p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-amber-300 font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <Trophy className="w-3.5 h-3.5" />
                      High Score: {gameScores[c.id].highScore}
                    </span>
                    <span className="text-slate-400">Plays: {gameScores[c.id].gamesPlayed}</span>
                  </div>
                  <h3 className="text-lg font-bold text-white">{c.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{c.subtitle}</p>
                </div>
              </div>
              <div className="px-5 pb-5">
                <button
                  onClick={() => {
                    setSelectedGame(c.id);
                    setPaused(false);
                    setGameOver(false);
                    setRunId((r) => r + 1);
                  }}
                  className="w-full glow-btn-gold py-2.5 px-4 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  Play 3D Game
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSelectedGame(null)}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
          >
            Back to Arcade
          </button>
          <div>
            <h3 className="text-base font-bold text-white">
              {cards.find((c) => c.id === selectedGame)?.title}
            </h3>
            <p className="text-xs text-slate-400">
              High Score: <span className="text-amber-300 font-mono-nums">{Math.max(gameScores[selectedGame].highScore, score)}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <span className="text-[11px] text-slate-400 block">Score · Level {level}</span>
            <span className="text-xl font-bold font-mono-nums text-amber-300">{score}</span>
          </div>
          <button
            onClick={() => setPaused((p) => !p)}
            className="px-3.5 py-2 rounded-xl bg-blue-600/80 hover:bg-blue-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            onClick={() => setSoundOn((s) => !s)}
            className="p-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 3D Viewport (no backdrop-filter over active WebGL canvas!) */}
      <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#05060b] h-[440px] sm:h-[520px]">
        <div ref={mountRef} className="w-full h-full" />

        {gameOver && (
          <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <Trophy className="w-12 h-12 text-amber-400" />
            <h3 className="text-3xl font-extrabold font-display text-white">Game Over</h3>
            <p className="text-sm text-slate-300">
              Final Score: <span className="font-mono-nums text-amber-300 font-bold text-lg">{score}</span> · Level {level}
            </p>
            <button
              onClick={() => {
                setGameOver(false);
                setPaused(false);
                setRunId((r) => r + 1);
              }}
              className="glow-btn-gold px-6 py-3 rounded-xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Restart Game
            </button>
          </div>
        )}
      </div>

      {/* Touch & Keyboard Controls Bar */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-slate-400">
          Desktop: Arrow Keys / WASD {selectedGame === 'car' ? '· Space for Horn' : ''} · P to Pause
        </p>
        <div className="flex items-center gap-2.5 select-none">
          <button
            {...holdBtn('left')}
            className="w-12 h-12 rounded-xl bg-white/10 active:bg-amber-400 active:text-black flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          {selectedGame === 'airplane' && (
            <>
              <button
                {...holdBtn('up')}
                className="w-12 h-12 rounded-xl bg-white/10 active:bg-amber-400 active:text-black flex items-center justify-center cursor-pointer"
              >
                <ArrowUp className="w-5 h-5" />
              </button>
              <button
                {...holdBtn('down')}
                className="w-12 h-12 rounded-xl bg-white/10 active:bg-amber-400 active:text-black flex items-center justify-center cursor-pointer"
              >
                <ArrowDown className="w-5 h-5" />
              </button>
            </>
          )}
          <button
            {...holdBtn('right')}
            className="w-12 h-12 rounded-xl bg-white/10 active:bg-amber-400 active:text-black flex items-center justify-center cursor-pointer"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          {selectedGame === 'car' && (
            <button
              onClick={() => soundEngine.playHorn()}
              className="px-4 h-12 rounded-xl bg-amber-400/20 border border-amber-400/40 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Megaphone className="w-4 h-4" />
              Horn
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
