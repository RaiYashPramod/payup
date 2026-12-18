"use client";

/*
 * React Three Fiber's frame loop is imperative by design: useFrame mutates
 * three.js objects, textures and DOM styles directly, outside React's render.
 * The compiler's immutability rule can't model that, so it's off for this file.
 */
/* eslint-disable react-hooks/immutability */

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { RECEIPT_WIDTH } from "@/components/receipt/receipt";
import type { PrintState } from "./print-state";
import { glow, paperGrain, rollShade, rollStripes, wordmark } from "./textures";

/*
 * Units are centimetres. The printer sits at the origin, its front edge facing
 * +z (towards the bottom of the screen). The camera looks straight down.
 */
const BODY = { w: 14, h: 5.4, d: 16 };
const LID = { w: 13, h: 1.25, d: 12.6, z: -1.5 };
const LID_TOP = BODY.h + LID.h - 0.05;
const SLOT_Z = LID.z + LID.d / 2 + 0.22; // paper leaves between the lid and the cutter
const PAPER_W = 8;
const PAPER_Y = BODY.h + 0.26; // paper rides just above the cutter bar
const REST_Y = 0.02;
const DROP_FORWARD = 3.6; // how far the torn receipt slides clear of the printer
const FOV = 26;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

const COLOR = {
  body: "#2a2b2e",
  lid: "#313236",
  slot: "#0b0b0c",
  desk: "#dededa",
};

export type SceneProps = {
  state: PrintState;
  lengthCm: number;
  receiptPx: number;
  overlay: RefObject<HTMLDivElement | null>;
  clip: RefObject<HTMLDivElement | null>;
  /** Pixels kept clear for the actions once printing ends: a right-hand panel on wide screens, a bottom sheet on phones. */
  panelPx: number;
  sheetPx: number;
  /** Phones: height of the frosted header the scene should stay clear of. */
  headerPx: number;
  /** Jump the camera instead of easing it (reduced motion, skip). */
  snap: RefObject<boolean>;
  active: boolean;
  onReady: () => void;
};

export default function PrinterScene(props: SceneProps) {
  return (
    <Canvas
      shadows="percentage"
      flat
      dpr={[1, 2]}
      frameloop={props.active ? "always" : "demand"}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: FOV, near: 1, far: 400, position: [0, 60, 0] }}
      style={{ position: "absolute", inset: 0 }}
      onCreated={() => props.onReady()}
    >
      <color attach="background" args={[COLOR.desk]} />
      <Lights />
      <Desk />
      <Rig {...props} />
    </Canvas>
  );
}

function Lights() {
  const light = useRef<THREE.DirectionalLight>(null);
  useLayoutEffect(() => {
    const l = light.current;
    if (!l) return;
    const cam = l.shadow.camera;
    cam.left = cam.bottom = -30;
    cam.right = cam.top = 30;
    cam.near = 1;
    cam.far = 160;
    l.shadow.mapSize.set(2048, 2048);
    l.shadow.radius = 7;
    l.shadow.blurSamples = 16;
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.03;
    l.target.position.set(0, 0, 4);
    l.target.updateMatrixWorld();
  }, []);
  return (
    <>
      <hemisphereLight args={["#ffffff", "#c9c9c4", 1.55]} />
      {/* Key light from the upper left, like a window beside the desk. */}
      <directionalLight ref={light} castShadow position={[-22, 64, -16]} intensity={1.55} />
      <Environment resolution={128} frames={1} environmentIntensity={0.55}>
        <Lightformer form="rect" intensity={3} position={[-10, 20, -10]} scale={[30, 12, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.2} position={[18, 8, 6]} scale={[10, 20, 1]} rotation-y={-Math.PI / 2} />
        <Lightformer form="circle" intensity={0.8} position={[0, -6, 12]} scale={8} />
      </Environment>
    </>
  );
}

function Desk() {
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[600, 600]} />
        <meshStandardMaterial color={COLOR.desk} roughness={0.95} envMapIntensity={0.2} />
      </mesh>
      {/* Grounding under the printer. Rendered once: the printer doesn't move. */}
      <ContactShadows position={[0, 0.01, 0]} scale={[26, 30]} blur={2.4} far={7} opacity={0.55} resolution={512} frames={1} />
    </>
  );
}

/* ------------------------------------------------------------------ */

function Rig({ state, lengthCm, receiptPx, overlay, clip, panelPx, sheetPx, headerPx, snap }: SceneProps) {
  const { camera, size } = useThree();
  const printer = useRef<THREE.Group>(null);
  const button = useRef<THREE.Mesh>(null);
  const led = useRef<THREE.MeshStandardMaterial>(null);
  const ledGlow = useRef<THREE.SpriteMaterial>(null);
  const cutter = useRef<THREE.Mesh>(null);
  const paper = useRef<THREE.Group>(null);
  const sheet = useRef<THREE.Mesh>(null);

  // Unit-length strip from z=0 to z=1, scaled to the visible length each frame.
  const stripGeometry = useMemo(() => new THREE.BoxGeometry(PAPER_W, 0.012, 1).translate(0, 0, 0.5), []);
  useLayoutEffect(() => () => stripGeometry.dispose(), [stripGeometry]);

  const tex = useMemo(() => {
    const grain = paperGrain();
    grain.repeat.set(1.5, lengthCm / 5);
    const stripes = rollStripes();
    stripes.repeat.set(1, 1.4);
    return { grain, stripes, shade: rollShade(), wordmark: wordmark(), glow: glow() };
  }, [lengthCm]);
  useLayoutEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex]);

  // Line-by-line feed: the paper moves for the first half of each line, then holds.
  const lines = Math.max(12, Math.round(receiptPx / 20));
  const stepped = (p: number) => {
    if (p >= 1) return 1;
    const k = Math.floor(p * lines);
    const f = p * lines - k;
    return (k + THREE.MathUtils.smoothstep(f, 0, 0.55)) / lines;
  };

  const tmp = useMemo(
    () => ({
      cam: new THREE.Vector3(),
      look: new THREE.Vector3(),
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
      c: new THREE.Vector3(),
      ledOff: new THREE.Color("#2a2420"),
      amber: new THREE.Color("#ffae3b"),
      green: new THREE.Color("#3ddc84"),
      ledColor: new THREE.Color(),
    }),
    [],
  );

  useFrame((frame, delta) => {
    const t = frame.clock.elapsedTime;
    const s = state;

    /* Printer: motor hum and the cutter's kick. */
    if (printer.current) {
      const hum = s.motor * 0.012;
      printer.current.position.set(
        Math.sin(t * 91) * hum + s.cut * 0.045,
        0,
        Math.sin(t * 67 + 1.3) * hum * 0.7,
      );
    }
    if (button.current) button.current.position.y = BODY.h + 0.12 - s.press * 0.1;
    if (cutter.current) cutter.current.position.x = -PAPER_W / 2 - 0.4 + s.cut * (PAPER_W + 0.8);
    if (led.current && ledGlow.current) {
      tmp.ledColor.copy(tmp.ledOff).lerp(tmp.amber, Math.min(1, s.power * 1.4)).lerp(tmp.green, s.ready);
      const pulse = 1 + s.motor * 0.35 * Math.sin(t * 18);
      led.current.emissive.copy(tmp.ledColor);
      led.current.emissiveIntensity = 0.2 + s.power * 2.2 * pulse;
      ledGlow.current.color.copy(tmp.ledColor);
      ledGlow.current.opacity = s.power * 0.55 * pulse;
    }
    tex.stripes.offset.y = -stepped(s.feed) * lengthCm * 0.09;

    /* Paper. */
    const L = lengthCm;
    const out = stepped(s.feed) * L; // visible length
    const d = s.drop;
    const slide = DROP_FORWARD * easeOutCubic(clamp01(d / 0.45));
    const fall = clamp01((d - 0.1) / 0.5);
    const landed = clamp01((d - 0.6) / 0.4);
    const y = PAPER_Y - (PAPER_Y - REST_Y) * fall * fall + Math.sin(landed * Math.PI) * 0.06 * (1 - landed);
    if (paper.current && sheet.current) {
      paper.current.position.set(
        0.55 * easeOutCubic(d) + s.cut * 0.02,
        y,
        SLOT_Z + out - L + slide + s.cut * 0.08,
      );
      paper.current.rotation.set(
        Math.sin(fall * Math.PI) * 0.05, // the top edge trails as it falls
        -0.055 * easeOutCubic(d) - Math.sin(landed * Math.PI) * 0.008,
        0,
      );
      sheet.current.visible = out > 0.001;
      sheet.current.scale.z = Math.max(out, 0.001);
      sheet.current.position.z = L - out;
    }

    /* Camera: frame the printer, follow the paper, then settle on the receipt. */
    const paperEnd = SLOT_Z + out + slide;
    const f = easeInOut(clamp01(s.feed * 1.15));
    let zMin = THREE.MathUtils.lerp(-9.8, -2, f);
    let zMax = Math.max(11.5, paperEnd + 2.2);
    const r = easeInOut(s.reveal);
    const phone = size.width < 640;
    // Phones end on the receipt alone, with just a sliver of printer above it.
    zMin = THREE.MathUtils.lerp(zMin, phone ? SLOT_Z + DROP_FORWARD - 1.2 : SLOT_Z + 1.4, r);
    zMax = THREE.MathUtils.lerp(zMax, SLOT_Z + DROP_FORWARD + L + 1.1, r);
    // Phones (matching the CSS `sm` breakpoint) get a bottom sheet instead of a side panel,
    // and may crop the printer's sides so the receipt stays readable.
    const right = phone ? 0 : panelPx * r;
    const bottom = phone ? sheetPx * r : 0;
    const top = phone ? headerPx : 0;
    const usableW = Math.max(size.width - right, 1);
    const usableH = Math.max(size.height - bottom - top, 1);
    const fitWidth = phone
      ? THREE.MathUtils.lerp(BODY.w + 1, PAPER_W + 1.4, r)
      : BODY.w + 6;
    // Half-height of the clear area, in world units, then of the whole viewport.
    const halfClear = Math.max(
      ((zMax - zMin) / 2) * THREE.MathUtils.lerp(1.06, 1.02, r),
      fitWidth / 2 / (usableW / usableH),
    );
    const halfH = halfClear * (size.height / usableH);
    const dist = halfH / TAN;
    const worldPerPx = (2 * halfH) / size.height;
    // Slide the camera so the scene centres in the clear area.
    const xShift = (right / 2) * worldPerPx;
    const zShift = ((bottom - top) / 2) * worldPerPx;
    const focusY = THREE.MathUtils.lerp(BODY.h * 0.6, REST_Y, r);
    tmp.cam.set(xShift, focusY + dist, (zMin + zMax) / 2 + zShift);

    if (snap.current) {
      camera.position.copy(tmp.cam);
      snap.current = false;
    } else {
      const k = 1 - Math.exp(-delta * 3.2);
      camera.position.lerp(tmp.cam, k);
    }
    camera.up.set(0, 0, -1);
    tmp.look.set(camera.position.x, 0, camera.position.z);
    camera.lookAt(tmp.look);
    camera.updateMatrixWorld();

    /* Overlay: map the receipt's HTML onto the paper's three corners. */
    const el = overlay.current;
    const clipEl = clip.current;
    if (el && clipEl && paper.current) {
      paper.current.updateMatrixWorld();
      const m = paper.current.matrixWorld;
      const toPx = (v: THREE.Vector3) => {
        v.applyMatrix4(m).project(camera);
        v.set(((v.x + 1) / 2) * size.width, ((1 - v.y) / 2) * size.height, 0);
        return v;
      };
      const tl = toPx(tmp.a.set(-PAPER_W / 2, 0.002, 0));
      const tr = toPx(tmp.b.set(PAPER_W / 2, 0.002, 0));
      const bl = toPx(tmp.c.set(-PAPER_W / 2, 0.002, L));
      el.style.transform = `matrix(${(tr.x - tl.x) / RECEIPT_WIDTH},${(tr.y - tl.y) / RECEIPT_WIDTH},${(bl.x - tl.x) / receiptPx},${(bl.y - tl.y) / receiptPx},${tl.x},${tl.y})`;
      const hidden = ((L - out) / L) * receiptPx;
      clipEl.style.clipPath = `inset(${hidden.toFixed(2)}px 0 0 0)`;
      el.style.opacity = "1";
    }
  });

  return (
    <>
      <group ref={printer}>
        <PrinterBody tex={tex} button={button} led={led} ledGlow={ledGlow} cutter={cutter} />
      </group>

      <group ref={paper}>
        <mesh ref={sheet} castShadow receiveShadow>
          <primitive object={stripGeometry} attach="geometry" />
          <meshStandardMaterial map={tex.grain} color="#ffffff" roughness={0.5} envMapIntensity={0.35} />
        </mesh>
      </group>
    </>
  );
}

function PrinterBody({
  tex,
  button,
  led,
  ledGlow,
  cutter,
}: {
  tex: { stripes: THREE.Texture; shade: THREE.Texture; wordmark: THREE.Texture; glow: THREE.Texture };
  button: RefObject<THREE.Mesh | null>;
  led: RefObject<THREE.MeshStandardMaterial | null>;
  ledGlow: RefObject<THREE.SpriteMaterial | null>;
  cutter: RefObject<THREE.Mesh | null>;
}) {
  const deckZ = (SLOT_Z + BODY.d / 2) / 2 + 0.15; // middle of the front deck
  const windowZ = LID.z - 0.6;
  return (
    <group>
      {/* Base */}
      <RoundedBox args={[BODY.w, BODY.h, BODY.d]} radius={0.85} smoothness={6} position={[0, BODY.h / 2, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color={COLOR.body} roughness={0.62} clearcoat={0.15} clearcoatRoughness={0.6} envMapIntensity={0.6} />
      </RoundedBox>

      {/* Shadow line where the lid meets the base */}
      <RoundedBox args={[LID.w + 0.16, 0.2, LID.d + 0.16]} radius={0.08} position={[0, BODY.h + 0.02, LID.z]}>
        <meshBasicMaterial color="#121214" />
      </RoundedBox>

      {/* Lid */}
      <RoundedBox args={[LID.w, LID.h, LID.d]} radius={0.5} smoothness={6} position={[0, BODY.h + LID.h / 2 - 0.05, LID.z]} castShadow receiveShadow>
        <meshPhysicalMaterial color={COLOR.lid} roughness={0.42} clearcoat={0.4} clearcoatRoughness={0.35} envMapIntensity={0.8} />
      </RoundedBox>

      {/* Smoked window over the paper roll */}
      <group position={[0, LID_TOP + 0.004, windowZ]} rotation-x={-Math.PI / 2}>
        <mesh>
          <planeGeometry args={[9.2, 6.4]} />
          <meshBasicMaterial map={tex.stripes} color="#d9d9d3" />
        </mesh>
        <mesh position-z={0.002}>
          <planeGeometry args={[9.2, 6.4]} />
          <meshBasicMaterial map={tex.shade} transparent depthWrite={false} />
        </mesh>
        <mesh position-z={0.004}>
          <planeGeometry args={[9.2, 6.4]} />
          <meshPhysicalMaterial color="#0d0d10" transparent opacity={0.32} roughness={0.12} clearcoat={1} envMapIntensity={1.4} depthWrite={false} />
        </mesh>
      </group>
      {/* Window bezel */}
      <mesh position={[0, LID_TOP + 0.002, windowZ]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[9.5, 6.7]} />
        <meshBasicMaterial color="#1a1a1d" />
      </mesh>

      {/* Vents along the back of the lid */}
      {Array.from({ length: 11 }, (_, i) => (
        <mesh key={i} position={[(i - 5) * 0.55, LID_TOP + 0.003, LID.z - LID.d / 2 + 1.25]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[0.16, 1.1]} />
          <meshBasicMaterial color="#141416" />
        </mesh>
      ))}

      {/* Paper slot: the dark mouth between lid and cutter */}
      <mesh position={[0, BODY.h + 0.006, SLOT_Z - 0.05]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[PAPER_W + 1.2, 0.42]} />
        <meshBasicMaterial color={COLOR.slot} />
      </mesh>

      {/* Cutter bar */}
      <RoundedBox args={[PAPER_W + 1.6, 0.22, 0.42]} radius={0.06} position={[0, BODY.h + 0.08, SLOT_Z + 0.42]} castShadow>
        <meshStandardMaterial color="#a4a6aa" metalness={1} roughness={0.28} envMapIntensity={1.2} />
      </RoundedBox>
      {/* The blade, which sweeps across once on the cut */}
      <mesh ref={cutter} position={[-PAPER_W / 2 - 0.4, BODY.h + 0.2, SLOT_Z + 0.2]}>
        <boxGeometry args={[0.5, 0.05, 0.1]} />
        <meshStandardMaterial color="#d8dadd" metalness={1} roughness={0.2} />
      </mesh>

      {/* Front deck: wordmark left, status light and feed button right */}
      <mesh position={[-(PAPER_W / 2 + 1.3), BODY.h + 0.004, deckZ]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[2.0, 0.62]} />
        <meshBasicMaterial map={tex.wordmark} transparent depthWrite={false} />
      </mesh>

      <mesh position={[PAPER_W / 2 + 0.75, BODY.h + 0.02, deckZ]}>
        <cylinderGeometry args={[0.16, 0.16, 0.06, 24]} />
        <meshStandardMaterial ref={led} color="#1a1a1a" emissive="#000000" roughness={0.3} />
      </mesh>
      <sprite position={[PAPER_W / 2 + 0.75, BODY.h + 0.12, deckZ]} scale={1.3}>
        <spriteMaterial ref={ledGlow} map={tex.glow} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>

      <RoundedBox ref={button} args={[0.9, 0.24, 0.56]} radius={0.1} smoothness={4} position={[PAPER_W / 2 + 1.75, BODY.h + 0.12, deckZ]} castShadow>
        <meshPhysicalMaterial color="#232427" roughness={0.5} clearcoat={0.3} envMapIntensity={0.7} />
      </RoundedBox>
    </group>
  );
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
