import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Environment, Lightformer, ContactShadows, OrbitControls, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { stageP, ease, easeOutBack, stageAt, TOTAL } from "./timeline";

export type Clock = { t: number; playing: boolean; speed: number };

const W = 4, D = 2.8, H = 1.1; // basin
const lerp = THREE.MathUtils.lerp;

function useCanvasTex(draw: (c: CanvasRenderingContext2D, s: number) => void, repeat = 1) {
  return useMemo(() => {
    const s = 256, cv = document.createElement("canvas");
    cv.width = cv.height = s;
    draw(cv.getContext("2d")!, s);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function noise(c: CanvasRenderingContext2D, s: number, base: string, dots: string[], n: number, r: number) {
  c.fillStyle = base; c.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) {
    c.fillStyle = dots[i % dots.length]!;
    c.beginPath(); c.arc(Math.random() * s, Math.random() * s, Math.random() * r, 0, 7); c.fill();
  }
}

export function Scene({ clock, onStage, onReady }: { clock: React.MutableRefObject<Clock>; onStage: (i: number) => void; onReady: () => void }) {
  const lastStage = useRef(-1);
  const ready = useRef(false);

  const charTex = useCanvasTex((c, s) => noise(c, s, "#151413", ["#2a2725", "#0a0a0a", "#3a332e"], 2500, 3), 2);
  const foamTex = useCanvasTex((c, s) => noise(c, s, "#e9e4d8", ["#d6cfbf", "#f7f4ec"], 1800, 2.5), 2);
  const clothTex = useCanvasTex((c, s) => {
    c.fillStyle = "#8fb6c9"; c.fillRect(0, 0, s, s);
    c.strokeStyle = "#a9cad9"; c.lineWidth = 2;
    for (let i = 0; i < s; i += 6) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, s); c.stroke(); c.beginPath(); c.moveTo(0, i + 3); c.lineTo(s, i + 3); c.globalAlpha = 0.5; c.stroke(); c.globalAlpha = 1; }
  }, 3);
  const groundTex = useCanvasTex((c, s) => noise(c, s, "#d9c3a0", ["#cdb48d", "#e5d2b2", "#c4a77c"], 3000, 2.2), 8);

  // refs
  const g = {
    stalks: useRef<THREE.Group>(null), kiln: useRef<THREE.Group>(null), glow: useRef<THREE.MeshStandardMaterial>(null),
    chunks: useRef<THREE.InstancedMesh>(null), basin: useRef<THREE.Group>(null), water: useRef<THREE.Mesh>(null),
    foam: useRef<THREE.Group>(null), wick: useRef<THREE.Group>(null), char: useRef<THREE.Mesh>(null),
    glassL: useRef<THREE.Group>(null), glassR: useRef<THREE.Group>(null), gutter: useRef<THREE.Group>(null),
    sun: useRef<THREE.Group>(null), rays: useRef<THREE.Group>(null), vapor: useRef<THREE.InstancedMesh>(null),
    drops: useRef<THREE.InstancedMesh>(null), fresh: useRef<THREE.Mesh>(null), heat: useRef<THREE.MeshStandardMaterial>(null),
    floatGroup: useRef<THREE.Group>(null),
  };

  const chunkSeeds = useMemo(() => Array.from({ length: 70 }, () => ({
    sx: (Math.random() - 0.5) * 0.6, sy: Math.random() * 0.4, sz: (Math.random() - 0.5) * 0.6,
    tx: (Math.random() - 0.5) * 2.9, tz: (Math.random() - 0.5) * 1.9, s: 0.05 + Math.random() * 0.06, d: Math.random() * 0.4,
  })), []);
  const vaporSeeds = useMemo(() => Array.from({ length: 60 }, () => ({ x: (Math.random() - 0.5) * 2.8, z: (Math.random() - 0.5) * 1.8, o: Math.random() })), []);
  const dropSeeds = useMemo(() => Array.from({ length: 40 }, () => ({ x: (Math.random() - 0.5) * 3.6, side: Math.random() < 0.5 ? -1 : 1, o: Math.random() })), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const ridgeY = 2.35, eaveY = H + 0.12, halfD = D / 2 + 0.05;
  const paneLen = Math.hypot(halfD, ridgeY - eaveY);
  const paneAng = Math.atan2(ridgeY - eaveY, halfD);
  const KILN = new THREE.Vector3(0, 0, 0);

  useFrame((_, delta) => {
    const c = clock.current;
    if (c.playing) c.t = Math.min(TOTAL, c.t + Math.min(delta, 0.05) * c.speed);
    const t = c.t;
    const si = stageAt(t);
    if (si !== lastStage.current) { lastStage.current = si; onStage(si); }

    // --- Stage 0: biochar production
    const p0in = stageP("biochar", t, 0, 0.35), p0burn = stageP("biochar", t, 0.3, 0.6), p0out = stageP("biochar", t, 0.6, 1);
    if (g.stalks.current) {
      g.stalks.current.children.forEach((s, i) => {
        const k = ease(p0in * 1.3 - i * 0.04);
        s.position.y = lerp(4 + i * 0.15, 0.6, k);
        s.visible = k < 0.98 && p0in < 1;
      });
    }
    if (g.kiln.current) {
      const out = ease(stageP("biochar", t, 0.85, 1));
      const inn = easeOutBack(stageP("biochar", t, 0, 0.15));
      const sc = Math.max(0.001, inn * (1 - out));
      g.kiln.current.scale.setScalar(sc);
      g.kiln.current.visible = sc > 0.01;
    }
    if (g.glow.current) g.glow.current.emissiveIntensity = Math.sin(Math.PI * p0burn) * 4 + (p0burn > 0 && p0out < 1 ? 0.5 : 0);
    if (g.chunks.current) {
      chunkSeeds.forEach((s, i) => {
        const k = ease((p0out - s.d * 0.5) / 0.6);
        const show = p0burn > 0.9;
        // fly up into a floating tray above the scene, later lands with the "char" stage
        const tx = s.tx * 0.55, ty = 3.2, tz = s.tz * 0.55;
        dummy.position.set(lerp(KILN.x + s.sx, tx, k), lerp(0.9 + s.sy, ty, k) + Math.sin(k * Math.PI) * 1.2, lerp(KILN.z + s.sz, tz, k));
        dummy.rotation.set(i, i * 2, k * 4);
        const fade = 1 - ease(stageP("biochar", t, 0.95, 1));
        dummy.scale.setScalar(show ? s.s * fade + 0.0001 : 0.0001);
        dummy.updateMatrix();
        g.chunks.current!.setMatrixAt(i, dummy.matrix);
      });
      g.chunks.current.instanceMatrix.needsUpdate = true;
    }

    // --- Assembly
    const pb = easeOutBack(stageP("basin", t, 0, 0.8));
    if (g.basin.current) { g.basin.current.position.y = lerp(-3, 0, ease(stageP("basin", t, 0, 0.8))); g.basin.current.scale.setScalar(Math.max(0.001, pb)); g.basin.current.visible = t > 0 && stageP("basin", t) > 0; }
    const pw = ease(stageP("water", t, 0.1, 0.9));
    if (g.water.current) { g.water.current.scale.y = Math.max(0.001, pw); g.water.current.visible = pw > 0.001; }
    const waterTop = 0.08 + 0.72 * pw;
    if (g.water.current) g.water.current.position.y = 0.08 + (0.72 * pw) / 2;

    const bob = si >= 3 ? Math.sin(t * 1.6) * 0.012 : 0;
    if (g.floatGroup.current) g.floatGroup.current.position.y = waterTop - 0.06 + bob;

    const pf = ease(stageP("foam", t, 0, 0.85));
    if (g.foam.current) { g.foam.current.position.y = lerp(3.5, 0, pf); g.foam.current.rotation.z = lerp(0.6, 0, pf); g.foam.current.visible = pf > 0; }
    const pk = ease(stageP("wick", t, 0, 0.6)), pk2 = ease(stageP("wick", t, 0.5, 1));
    if (g.wick.current) {
      g.wick.current.position.y = lerp(3, 0, pk); g.wick.current.visible = pk > 0;
      const top = g.wick.current.children[0]!; top.scale.set(lerp(0.3, 1, pk), 1, lerp(0.3, 1, pk));
      g.wick.current.children.slice(1).forEach((s) => { s.scale.y = Math.max(0.001, pk2); });
    }
    const pc = ease(stageP("char", t, 0, 0.85));
    if (g.char.current) { g.char.current.position.y = lerp(3.2, 0.28, pc); g.char.current.scale.set(lerp(0.55, 1, pc), 1, lerp(0.55, 1, pc)); g.char.current.visible = pc > 0; }

    const pg1 = ease(stageP("glass", t, 0, 0.6)), pg2 = ease(stageP("glass", t, 0.35, 0.95));
    if (g.glassL.current) { g.glassL.current.position.set(0, lerp(5, 0, pg1), lerp(-2.5, 0, pg1)); g.glassL.current.visible = pg1 > 0; }
    if (g.glassR.current) { g.glassR.current.position.set(0, lerp(5, 0, pg2), lerp(2.5, 0, pg2)); g.glassR.current.visible = pg2 > 0; }

    const pgu = ease(stageP("gutter", t, 0, 0.8));
    if (g.gutter.current) { g.gutter.current.position.x = lerp(5, 0, pgu); g.gutter.current.visible = pgu > 0; }

    // --- Operation
    const pr = stageP("run", t);
    const on = pr > 0;
    if (g.sun.current) { g.sun.current.visible = on; g.sun.current.scale.setScalar(Math.max(0.001, easeOutBack(pr * 5))); }
    if (g.rays.current) {
      g.rays.current.visible = on;
      g.rays.current.children.forEach((r, i) => {
        const k = ((t * 0.7 + i / g.rays.current!.children.length) % 1);
        (r as THREE.Mesh).position.set(lerp(-3.5, 0, k) + (i - 3) * 0.35, lerp(6.5, 0.6, k), lerp(-1.5, 0, k));
        ((r as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.sin(k * Math.PI) * 0.8;
      });
    }
    if (g.heat.current) g.heat.current.emissiveIntensity = on ? Math.min(1, pr * 4) * (0.12 + Math.sin(t * 3) * 0.04) : 0;
    if (g.vapor.current) {
      vaporSeeds.forEach((s, i) => {
        const k = (t * 0.35 + s.o) % 1;
        dummy.position.set(s.x + Math.sin(t + i) * 0.05, waterTop + 0.35 + k * 1.2, s.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(on && pr > 0.1 ? 0.05 + k * 0.08 : 0.0001);
        dummy.updateMatrix(); g.vapor.current!.setMatrixAt(i, dummy.matrix);
      });
      g.vapor.current.instanceMatrix.needsUpdate = true;
    }
    if (g.drops.current) {
      dropSeeds.forEach((s, i) => {
        const k = (t * 0.25 + s.o) % 1;
        const z = lerp(0.1, halfD - 0.08, k) * s.side;
        const y = lerp(ridgeY - 0.12, eaveY + 0.02, k);
        dummy.position.set(s.x, y, z);
        dummy.scale.setScalar(on && pr > 0.25 ? 0.025 + k * 0.03 : 0.0001);
        dummy.updateMatrix(); g.drops.current!.setMatrixAt(i, dummy.matrix);
      });
      g.drops.current.instanceMatrix.needsUpdate = true;
    }
    if (g.fresh.current) { const f = Math.max(0.001, ease((pr - 0.3) / 0.7)); g.fresh.current.scale.y = f; g.fresh.current.position.y = 0.05 + 0.5 * f; }

    if (!ready.current) { ready.current = true; requestAnimationFrame(onReady); }
  });

  const glassMat = <meshPhysicalMaterial color="#dff3f7" transparent opacity={0.22} roughness={0.05} metalness={0} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} />;

  return (
    <>
      <color attach="background" args={["#efe6d6"]} />
      <fog attach="fog" args={["#efe6d6", 14, 30]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[-5, 8, 4]} intensity={2.2} color="#fff1d6" castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[6, 3, -4]} intensity={0.6} color="#a9c7ff" />
      <Environment resolution={128}>
        <Lightformer intensity={2} position={[0, 5, 0]} scale={[10, 10, 1]} rotation-x={Math.PI / 2} />
        <Lightformer intensity={1} color="#ffd9a8" position={[-5, 1, -1]} rotation-y={Math.PI / 2} scale={[20, 1, 1]} />
        <Lightformer intensity={0.8} color="#bcd6ff" position={[5, 1, 1]} rotation-y={-Math.PI / 2} scale={[20, 1, 1]} />
      </Environment>

      <mesh rotation-x={-Math.PI / 2} position-y={-0.01} receiveShadow>
        <circleGeometry args={[18, 64]} />
        <meshStandardMaterial map={groundTex} roughness={1} />
      </mesh>
      <ContactShadows position={[0, 0.005, 0]} opacity={0.45} scale={14} blur={2.4} far={4} />

      {/* Stage 0: kiln + stalks */}
      <group ref={g.kiln} position={[0, 0, 0]}>
        <mesh position-y={0.7} castShadow><cylinderGeometry args={[0.8, 0.95, 1.4, 32, 1, true]} /><meshStandardMaterial color="#4b4643" metalness={0.6} roughness={0.45} side={THREE.DoubleSide} /></mesh>
        <mesh position-y={0.15}><cylinderGeometry args={[0.78, 0.78, 0.3, 32]} /><meshStandardMaterial ref={g.glow} color="#3a1a08" emissive="#ff6a1a" emissiveIntensity={0} /></mesh>
        {[0.25, 0.7, 1.15].map((y) => <mesh key={y} position-y={y} rotation-x={Math.PI / 2}><torusGeometry args={[0.92, 0.04, 8, 40]} /><meshStandardMaterial color="#b4542b" metalness={0.5} roughness={0.4} /></mesh>)}
      </group>
      <group ref={g.stalks}>
        {Array.from({ length: 14 }, (_, i) => (
          <mesh key={i} position={[Math.sin(i * 2.3) * 0.4, 4, Math.cos(i * 1.7) * 0.4]} rotation={[Math.sin(i) * 0.5, i, Math.cos(i) * 0.5]} castShadow>
            <cylinderGeometry args={[0.035, 0.045, 1.2, 6]} /><meshStandardMaterial color={i % 2 ? "#8a6a43" : "#a5845a"} roughness={0.9} />
          </mesh>
        ))}
      </group>
      <instancedMesh ref={g.chunks} args={[undefined, undefined, chunkSeeds.length]} castShadow>
        <dodecahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#1a1817" roughness={0.95} />
      </instancedMesh>

      {/* Basin */}
      <group ref={g.basin} visible={false}>
        <mesh position-y={0.04} receiveShadow castShadow><boxGeometry args={[W, 0.08, D]} /><meshStandardMaterial color="#9a5b3c" roughness={0.6} /></mesh>
        {[1, -1].map((z, i) => (
          <mesh key={i} position={[0, H / 2, (z * D) / 2]} castShadow><boxGeometry args={[W, H, 0.08]} /><meshStandardMaterial color="#b36a44" roughness={0.55} /></mesh>
        ))}
        {[-1, 1].map((s) => <mesh key={s} position={[(s * W) / 2, H / 2, 0]} castShadow><boxGeometry args={[0.08, H, D]} /><meshStandardMaterial color="#a7613e" roughness={0.55} /></mesh>)}
        <mesh ref={g.water} position-y={0.4}>
          <boxGeometry args={[W - 0.1, 0.72, D - 0.1]} /><meshPhysicalMaterial color="#3d8fa3" transparent opacity={0.72} roughness={0.08} clearcoat={1} />
        </mesh>
        {/* inlet pipe */}
        <mesh position={[-W / 2 - 0.3, H - 0.15, 0.6]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.07, 0.07, 0.6, 16]} /><meshStandardMaterial color="#7d8790" metalness={0.8} roughness={0.3} /></mesh>
      </group>

      {/* Floating stack */}
      <group ref={g.floatGroup}>
        <group ref={g.foam} visible={false}>
          <RoundedBox args={[W - 0.5, 0.22, D - 0.5]} radius={0.04} position-y={0.11} castShadow>
            <meshStandardMaterial map={foamTex} roughness={0.95} />
          </RoundedBox>
        </group>
        <group ref={g.wick} visible={false}>
          <mesh position-y={0.24}><boxGeometry args={[W - 0.42, 0.03, D - 0.42]} /><meshStandardMaterial map={clothTex} roughness={0.9} /></mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[(s * (W - 0.42)) / 2, -0.1, 0]} scale-y={0.001}>
              <boxGeometry args={[0.03, 0.7, D - 0.6]} /><meshStandardMaterial map={clothTex} roughness={0.9} />
            </mesh>
          ))}
        </group>
        <mesh ref={g.char} position-y={0.28} castShadow visible={false}>
          <boxGeometry args={[W - 0.6, 0.07, D - 0.6]} /><meshStandardMaterial ref={g.heat} map={charTex} roughness={0.85} emissive="#ff5a1f" emissiveIntensity={0} />
        </mesh>
      </group>

      {/* Glass cover */}
      {[{ r: g.glassL, s: -1 }, { r: g.glassR, s: 1 }].map(({ r, s }) => (
        <group key={s} ref={r} visible={false}>
          <mesh position={[0, (ridgeY + eaveY) / 2, (s * halfD) / 2]} rotation-x={s * paneAng}>
            <boxGeometry args={[W + 0.1, 0.02, paneLen]} />{glassMat}
          </mesh>
          {/* gable triangle */}
          {[-1, 1].map((e) => (
            <mesh key={e} position={[(e * (W + 0.1)) / 2, 0, 0]} rotation-y={Math.PI / 2}>
              <shapeGeometry args={[new THREE.Shape([new THREE.Vector2(0, ridgeY), new THREE.Vector2(-s * halfD, eaveY), new THREE.Vector2(0, eaveY)])]} />{glassMat}
            </mesh>
          ))}
          <mesh position={[0, ridgeY, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.03, 0.03, W + 0.15, 8]} /><meshStandardMaterial color="#c9ced3" metalness={0.9} roughness={0.25} /></mesh>
        </group>
      ))}
      <instancedMesh ref={g.drops} args={[undefined, undefined, dropSeeds.length]}>
        <sphereGeometry args={[1, 10, 8]} /><meshPhysicalMaterial color="#cdeefa" transparent opacity={0.85} roughness={0} clearcoat={1} />
      </instancedMesh>
      <instancedMesh ref={g.vapor} args={[undefined, undefined, vaporSeeds.length]}>
        <sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.35} depthWrite={false} />
      </instancedMesh>

      {/* Gutters + bottle */}
      <group ref={g.gutter} visible={false}>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0.15, eaveY - 0.05, s * (halfD + 0.07)]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.08, 0.08, W + 0.4, 16, 1, true, 0, Math.PI]} /><meshStandardMaterial color="#c9ced3" metalness={0.85} roughness={0.25} side={THREE.DoubleSide} />
          </mesh>
        ))}
        <mesh position={[W / 2 + 0.35, eaveY - 0.05, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.05, 0.05, D + 0.3, 12]} /><meshStandardMaterial color="#c9ced3" metalness={0.85} roughness={0.25} /></mesh>
        <mesh position={[W / 2 + 0.35, (eaveY + 1.15) / 2 - 0.05, 0]}><cylinderGeometry args={[0.05, 0.05, eaveY - 0.9, 12]} /><meshStandardMaterial color="#c9ced3" metalness={0.85} roughness={0.25} /></mesh>
        <group position={[W / 2 + 0.35, 0, 0]}>
          <mesh position-y={0.55}><cylinderGeometry args={[0.32, 0.32, 1.1, 32, 1, true]} /><meshPhysicalMaterial color="#e8f6fb" transparent opacity={0.3} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} /></mesh>
          <mesh ref={g.fresh} position-y={0.05}><cylinderGeometry args={[0.29, 0.29, 1, 32]} /><meshStandardMaterial color="#7fd0ea" transparent opacity={0.8} /></mesh>
        </group>
      </group>

      {/* Sun + rays */}
      <group ref={g.sun} position={[-4.5, 7, -2]} visible={false}>
        <mesh><sphereGeometry args={[0.6, 32, 16]} /><meshBasicMaterial color="#ffd36b" toneMapped={false} /></mesh>
        <pointLight intensity={30} color="#ffcf7a" distance={20} />
      </group>
      <group ref={g.rays} visible={false}>
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={i} rotation-z={-0.55}><boxGeometry args={[0.04, 0.6, 0.04]} /><meshBasicMaterial color="#ffc94d" transparent opacity={0.6} toneMapped={false} /></mesh>
        ))}
      </group>

      <OrbitControls makeDefault enablePan={false} minDistance={5} maxDistance={16} maxPolarAngle={Math.PI / 2.1} target={[0, 1.1, 0]} autoRotate autoRotateSpeed={0.5} />
    </>
  );
}
