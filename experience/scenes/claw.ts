/** A claw machine full of prizes. Move, drop, win. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { PRIZES, STOPS } from "@/content/site";
import { glass } from "../core/glass";
import { hud } from "../core/hud";
import { sound } from "../core/sound";
import { isPortrait, pointer } from "../core/viewport";
import { createPin } from "../kit/badges";
import { createKeycap } from "../kit/keycap";
import { createLedText, createLedWall } from "../kit/ledWall";
import { COLORS, createEnamel, materials } from "../kit/materials";
import { TAU, clamp, damp, mix, seededRandom, smooth } from "../kit/math";
import { addPointLight, addSun, createCamera, createStage, rayFrom } from "../kit/stage";
import { createWetFloor } from "../kit/wetFloor";
import type { Anchor } from "../types";

const WIDTH = 3.7;
const DEPTH = 2.9;
const FRONT = DEPTH / 2;
/** Top of the heap the prizes lie on. */
const FLOOR_Y = 1.62;
const RAIL_Y = 5.1;
const CLAW_TOP = 4.6;
const REACH = 1.35;
const PRIZE_SCALE = 0.46;
const BULB_COUNT = 40;
const BALL_COUNT = 260;
const BALL_COLORS = [COLORS.mint, COLORS.white, COLORS.ink, COLORS.white, COLORS.mint];
/** The moment between choosing a prize from the list and the drop, for the claw to get there. */
const TRAVEL_SECONDS = 0.65;

/** Seconds each phase of a drop lasts. Aiming and showing last until someone does something. */
const PHASE_SECONDS = { down: 0.75, close: 0.32, up: 0.85, fly: 0.6, home: 0.5 };
type Phase = "aim" | "show" | keyof typeof PHASE_SECONDS;

type Vector = [x: number, y: number, z: number];

function addBox(
  parent: THREE.Object3D,
  size: Vector,
  material: THREE.Material,
  position: Vector,
  radius: number,
) {
  const box = new THREE.Mesh(new RoundedBoxGeometry(...size, 5, radius), material);
  box.position.set(...position);
  box.castShadow = box.receiveShadow = true;
  parent.add(box);
  return box;
}

function buildCabinet(cabinet: THREE.Group) {
  const red = createEnamel(COLORS.red, { roughness: 0.3 });
  addBox(cabinet, [WIDTH + 0.3, 1.5, DEPTH + 0.3], red, [0, 0.8, 0], 0.16);
  addBox(cabinet, [WIDTH + 0.3, 0.95, DEPTH + 0.3], red, [0, 5.72, 0], 0.2);
  addBox(cabinet, [WIDTH + 0.12, 0.12, DEPTH + 0.12], materials.gloss, [0, 1.6, 0], 0.04);
  for (const x of [-WIDTH / 2, WIDTH / 2]) {
    for (const z of [-FRONT, FRONT]) {
      addBox(cabinet, [0.16, 3.8, 0.16], materials.chrome, [x, 3.5, z], 0.06);
    }
  }
  const pane = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    transparent: true,
    opacity: 0.07,
    roughness: 0.03,
    envMapIntensity: 2.2,
    depthWrite: false,
  });
  const panes: [size: Vector, x: number, z: number][] = [
    [[WIDTH, 3.6, 0.03], 0, FRONT],
    [[0.03, 3.6, DEPTH], WIDTH / 2, 0],
    [[0.03, 3.6, DEPTH], -WIDTH / 2, 0],
  ];
  for (const [size, x, z] of panes) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), pane);
    mesh.position.set(x, 3.45, z);
    mesh.renderOrder = 5;
    cabinet.add(mesh);
  }
  const back = new THREE.MeshStandardMaterial({ color: "#3c0d03", roughness: 0.7 });
  addBox(cabinet, [WIDTH, 3.6, 0.08], back, [0, 3.45, -FRONT], 0.02).castShadow = false;
  addBox(cabinet, [1.1, 0.62, 0.1], materials.gloss, [-0.9, 0.75, FRONT + 0.14], 0.05);
}

/** The row of bulbs above and below the sign. They run faster after a win. */
function createBulbs() {
  const mesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.055, 12, 8),
    new THREE.MeshBasicMaterial({ color: "#ffffff" }),
    BULB_COUNT,
  );
  const matrix = new THREE.Matrix4();
  const perRow = BULB_COUNT / 2;
  for (let i = 0; i < BULB_COUNT; i++) {
    const x = mix(-WIDTH / 2, WIDTH / 2, (i % perRow) / (perRow - 1));
    mesh.setMatrixAt(i, matrix.makeTranslation(x, i < perRow ? 6.08 : 5.36, FRONT + 0.17));
  }
  const bright = new THREE.Color("#ffffff");
  const dim = new THREE.Color("#5a1604");
  let shownStep = -1;
  const show = (step: number) => {
    if (step === shownStep) {
      return;
    }
    shownStep = step;
    for (let i = 0; i < BULB_COUNT; i++) {
      mesh.setColorAt(i, (i + step) % 2 ? bright : dim);
    }
    mesh.instanceColor!.needsUpdate = true;
  };
  show(0);
  return { mesh, show };
}

function createControls(cabinet: THREE.Group) {
  const z = FRONT + 0.42;
  const panel = addBox(
    cabinet,
    [WIDTH - 0.4, 0.16, 0.8],
    materials.gloss,
    [0, 1.52, FRONT + 0.4],
    0.06,
  );
  panel.rotation.x = 0.22;
  const stick = new THREE.Group();
  stick.position.set(-0.9, 1.62, z);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.5, 16), materials.chrome);
  rod.position.y = 0.25;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 20), materials.vinyl);
  knob.position.y = 0.56;
  stick.add(rod, knob);
  const button = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.29, 0.18, 40),
    new THREE.MeshPhysicalMaterial({
      color: COLORS.mint,
      emissive: COLORS.mint,
      emissiveIntensity: 0.5,
      roughness: 0.25,
      clearcoat: 1,
    }),
  );
  button.position.set(0.85, 1.68, z);
  button.rotation.x = 0.22;
  cabinet.add(stick, button);
  return { stick, button };
}

function createBalls(random: () => number) {
  const mesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.17, 20, 14),
    new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1 }),
    BALL_COUNT,
  );
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  for (let i = 0; i < BALL_COUNT; i++) {
    matrix.makeTranslation(
      mix(-WIDTH / 2 + 0.2, WIDTH / 2 - 0.2, random()),
      FLOOR_Y + 0.12 + random() * 0.5 * (0.6 + 0.4 * Math.sin(i)),
      mix(-FRONT + 0.2, FRONT - 0.2, random()),
    );
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, color.set(BALL_COLORS[i % BALL_COLORS.length]));
  }
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function createPrizes(random: () => number) {
  return PRIZES.map((prize, i) => {
    const object = createPin(prize.pin);
    const inFront = i >= 5;
    const home = new THREE.Vector3(
      mix(-1.42, 1.42, (i % 5) / 4) + (inFront ? 0.14 : -0.06),
      FLOOR_Y + (inFront ? 0.86 : 1.08),
      inFront ? 0.72 : -0.45,
    );
    object.scale.setScalar(PRIZE_SCALE);
    object.position.copy(home);
    object.rotation.set(-0.12 + random() * 0.1, (random() - 0.5) * 0.7, (random() - 0.5) * 0.6);
    return { prize, object, home, rotation: object.rotation.clone() };
  });
}

function createClaw(cabinet: THREE.Group) {
  const head = new THREE.Group();
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 10), materials.chrome);
  const trolley = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.16, 0.5, 3, 0.05), materials.gloss);
  const rail = new THREE.Mesh(
    new RoundedBoxGeometry(WIDTH - 0.1, 0.09, 0.12, 2, 0.03),
    materials.chrome,
  );
  rail.position.y = trolley.position.y = RAIL_Y;
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 20), materials.red);
  hub.scale.y = 0.75;
  hub.castShadow = true;
  head.add(hub);
  const profile: [number, number][] = [
    [0.08, 0],
    [0.3, -0.05],
    [0.46, -0.32],
    [0.4, -0.66],
    [0.16, -0.84],
  ];
  const prongGeometry = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(profile.map(([x, y]) => new THREE.Vector3(x, y, 0))),
    24,
    0.042,
    12,
  );
  const prongs = [0, 1, 2].map((i) => {
    const arm = new THREE.Group();
    arm.rotation.y = (i * TAU) / 3 + 0.5;
    const prong = new THREE.Mesh(prongGeometry, materials.chrome);
    prong.castShadow = true;
    arm.add(prong);
    head.add(arm);
    return prong;
  });
  cabinet.add(head, wire, trolley, rail);

  return {
    head,
    /** Puts the wire, the trolley and the prongs where the head is. */
    pose(lowered: number, openness: number) {
      const { position } = head;
      position.y = CLAW_TOP - lowered;
      wire.position.set(position.x, (RAIL_Y + position.y) / 2, position.z);
      wire.scale.y = RAIL_Y - position.y;
      trolley.position.x = position.x;
      trolley.position.z = rail.position.z = position.z;
      for (const prong of prongs) {
        prong.rotation.z = mix(-0.42, 0.22, openness);
      }
    },
  };
}

export function createClawMachine() {
  const random = seededRandom(77);
  const scene = createStage("#120302", 0.55);
  const camera = createCamera(30, [0, 3, 12.5], [0, 2.9, 0]);
  const wall = createLedWall(240, 150, 0.1, {
    textColor: "#ff4a14",
    wallColor: "#d03408",
    wallLevel: 0.8,
    pool: [0.5, 0.2, 0.4, 0.42],
  });
  wall.mesh.position.set(0, 7.4, -4.5);
  scene.add(wall.mesh, createWetFloor(30, "#0d0504"));

  const cabinet = new THREE.Group();
  scene.add(cabinet);
  buildCabinet(cabinet);
  const controls = createControls(cabinet);
  const claw = createClaw(cabinet);
  const bulbs = createBulbs();
  const prizes = createPrizes(random);
  cabinet.add(bulbs.mesh, createBalls(random), ...prizes.map(({ object }) => object));

  const sign = createLedWall(110, 22, 0.0315, {
    textColor: "#fff4ee",
    wallColor: "#2a0600",
    wallLevel: 0.8,
  });
  sign.mesh.position.set(0, 5.72, FRONT + 0.16);
  cabinet.add(sign.mesh);
  const createSign = (text: string) => createLedText(110, 22, [text], { scale: 1.5 });
  const signs = {
    idle: createSign("PRIZES"),
    won: createSign("WINNER"),
    again: createSign("AGAIN?"),
  };

  // The key that fell out of the last chapter ends up in the heap.
  const { key, hue } = STOPS[STOPS.length - 2];
  const lostKey = createKeycap(key, { color: hue, textScale: 1.5 }).root;
  lostKey.scale.setScalar(0.72);
  lostKey.position.set(0.05, FLOOR_Y + 0.5, 0.3);
  lostKey.rotation.set(0.75, -0.35, 0.2);
  cabinet.add(lostKey);
  const arrival: Anchor = { object: lostKey, height: 0.6, hide: lostKey };

  addSun(scene, {
    color: "#fff1ea",
    intensity: 2.1,
    from: [-4, 8, 7],
    to: [0, 2, 0],
    shadowArea: 6,
  });
  addSun(scene, { color: "#ff4a12", intensity: 2.2, from: [5, 4, -4] });
  addPointLight(cabinet, "#fff2ea", [16, 7, 1.7], [0, 5, 0.2]);
  addPointLight(cabinet, COLORS.mint, [5, 4, 1.6], [-1.6, 2, 1.8]);

  let phase: Phase = "aim";
  let phaseTime = 0;
  let caught: (typeof prizes)[number] | null = null;
  /** Counts down while the claw drives to a prize that was picked from the list. */
  let travelTime = 0;
  let openness = 1;
  let lowered = 0;
  const aim = new THREE.Vector3(0, 0, 0.2);
  const flightStart = new THREE.Vector3();
  const target = new THREE.Vector3();
  const pointerHit = new THREE.Vector3();
  const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -3);

  function enterPhase(next: Phase) {
    phase = next;
    phaseTime = 0;
  }

  function findNearestPrize() {
    const { x, z } = claw.head.position;
    const distanceTo = ({ object: { position } }: (typeof prizes)[number]) =>
      Math.hypot(position.x - x, position.z - z);
    return prizes.reduce((best, prize) => (distanceTo(prize) < distanceTo(best) ? prize : best));
  }

  function drop() {
    if (phase === "show") {
      reset();
    } else if (phase === "aim") {
      caught = findNearestPrize();
      enterPhase("down");
      sound.play("whirr");
    }
  }

  function reset() {
    if (phase === "show" && caught) {
      hud.showPrize(null);
      flightStart.copy(caught.object.position);
      enterPhase("home");
    }
  }

  function followAim(time: number, dt: number) {
    if (travelTime > 0) {
      travelTime -= dt;
      if (travelTime <= 0) {
        drop();
        return;
      }
    } else if (pointer.hasMoved) {
      rayFrom(pointer.easedX, pointer.easedY, camera).intersectPlane(aimPlane, pointerHit);
      cabinet.worldToLocal(pointerHit);
      aim.x = clamp(mix(-1.55, 1.55, clamp(0.5 + pointerHit.x / 3.4)), -1.5, 1.5);
      aim.z = clamp(-pointer.easedY * 1.15, -0.8, 0.95);
    } else {
      aim.x = Math.sin(time * 0.7) * 1.3;
      aim.z = Math.cos(time * 0.5) * 0.7;
    }
    const { position, rotation } = claw.head;
    position.x = damp(position.x, aim.x, 4.5, dt);
    position.z = damp(position.z, aim.z, 4.5, dt);
    openness = damp(openness, 1, 8, dt);
    lowered = damp(lowered, 0, 6, dt);
    rotation.z = damp(rotation.z, (aim.x - position.x) * -0.22, 6, dt);
  }

  /** Where a prize is held up for the visitor. */
  function getShowcase() {
    const place: Vector = isPortrait() ? [0, 3.5, 7] : [-2.7, 3.95, 4.2];
    return cabinet.worldToLocal(target.set(...place));
  }

  function moveCaught(object: THREE.Object3D, dt: number) {
    const { x, z } = claw.head.position;
    const showcaseScale = isPortrait() ? 0.8 : 1.02;
    switch (phase) {
      case "close":
        object.position.lerp(target.set(x, CLAW_TOP - REACH - 0.62, z), 1 - Math.exp(-14 * dt));
        break;
      case "up":
        object.position.set(x, CLAW_TOP - lowered - 0.62, z);
        object.rotation.z = Math.sin(phaseTime * 9) * 0.18 * (1 - phaseTime);
        break;
      case "fly": {
        const flown = smooth(0, PHASE_SECONDS.fly, phaseTime);
        object.position.lerpVectors(flightStart, getShowcase(), flown);
        object.position.y += Math.sin(flown * Math.PI) * 0.4;
        object.scale.setScalar(mix(PRIZE_SCALE, showcaseScale, flown));
        object.rotation.set(0, flown * TAU * 2 + 0.2, 0);
        break;
      }
      case "show":
        object.position.copy(getShowcase());
        object.scale.setScalar(showcaseScale);
        object.rotation.set(0, 0.45 * Math.sin(phaseTime * 1.1) + pointer.easedX * 0.5, 0);
        break;
      case "home": {
        const returned = smooth(0, PHASE_SECONDS.home, phaseTime);
        object.position.lerpVectors(flightStart, caught!.home, returned);
        object.scale.setScalar(mix(showcaseScale, PRIZE_SCALE, returned));
        object.rotation.copy(caught!.rotation);
      }
    }
  }

  function finishPhase() {
    switch (phase) {
      case "down":
        enterPhase("close");
        break;
      case "close":
        sound.play("clunk");
        enterPhase("up");
        break;
      case "up":
        flightStart.copy(caught!.object.position);
        sound.play("win");
        sign.say(signs.won, 0.3);
        glass.flash(0.35);
        enterPhase("fly");
        break;
      case "fly":
        hud.showPrize(caught!.prize);
        enterPhase("show");
        break;
      case "home":
        caught = null;
        sign.say(signs.again, 0.3);
        enterPhase("aim");
    }
  }

  return {
    scene,
    camera,
    arrival,
    drop,
    reset,

    enter() {
      reset();
      sign.set(signs.idle);
    },

    /** Drives to one prize and drops on it. */
    pick(index: number) {
      reset();
      const { home } = prizes[index];
      aim.set(home.x, 0, home.z);
      travelTime = TRAVEL_SECONDS;
    },

    click: drop,

    isHot: () => phase === "aim" || phase === "show",

    update(_progress: number, time: number, dt: number) {
      const portrait = isPortrait();
      cabinet.position.x = portrait ? 0 : 2.05;
      cabinet.rotation.y = portrait ? 0 : -0.2 + pointer.easedX * 0.05;
      camera.position.set(
        pointer.easedX * 0.35,
        (portrait ? 4.6 : 3.2) + pointer.easedY * 0.12,
        portrait ? 23 : 16.1,
      );
      camera.lookAt(0, portrait ? 1.6 : 3.12, 0);

      phaseTime += dt;
      if (phase === "aim") {
        followAim(time, dt);
      } else if (phase === "down") {
        lowered = smooth(0, PHASE_SECONDS.down, phaseTime) * REACH;
      } else if (phase === "close") {
        openness = 1 - smooth(0, 0.22, phaseTime);
      } else if (phase === "up") {
        lowered = (1 - smooth(0, 0.8, phaseTime)) * REACH;
      }
      if (caught) {
        moveCaught(caught.object, dt);
      }
      if (phase !== "aim" && phase !== "show" && phaseTime >= PHASE_SECONDS[phase]) {
        finishPhase();
      }
      claw.pose(lowered, openness);

      const { position } = claw.head;
      const { stick, button } = controls;
      stick.rotation.set(
        clamp(aim.z - position.z, -0.4, 0.4),
        0,
        clamp(position.x - aim.x, -0.5, 0.5),
      );
      const isReady = phase === "aim";
      button.position.y = isReady ? 1.68 : 1.61;
      button.material.emissiveIntensity = isReady ? 0.5 + 0.4 * Math.sin(time * 5) : 0.1;
      bulbs.show(Math.floor(time * (phase === "show" ? 9 : 3)));
      wall.update(time, dt);
      sign.update(time, dt);
    },
  };
}
