/** The class photo. Pick a group and everyone else turns their back. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CREW, CREW_GROUPS, type CrewGroup } from "@/content/site";
import { glass } from "../core/glass";
import { hud } from "../core/hud";
import { sound } from "../core/sound";
import { isPortrait, pointer, view } from "../core/viewport";
import { assets } from "../kit/assets";
import { createLedWall } from "../kit/ledWall";
import { COLORS, materials } from "../kit/materials";
import { TAU, clamp, damp, seededRandom } from "../kit/math";
import { addSun, createCamera, createFloor, createStage, findRoot, hitTest } from "../kit/stage";
import type { Host } from "../types";
import { createHat } from "./hats";

const PER_ROW = 14;
const ROW_HEIGHT = 0.72;
const ROW_DEPTH = 1.35;
const PHOTO_DELAY_MS = 700;

/** Everyone, with the groups mixed through each other but always in the same order. */
function getPeople() {
  const people = CREW_GROUPS.flatMap((group) => CREW[group].map((name) => ({ group, name })));
  return people
    .map((person, i) => ({ person, order: (i * 37) % people.length }))
    .sort((a, b) => a.order - b.order)
    .map(({ person }) => person);
}

function createMembers() {
  const random = seededRandom(5);
  const skin = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.38,
    clearcoat: 0.4,
    clearcoatRoughness: 0.15,
  });
  return getPeople().map((person, i) => {
    const row = Math.floor(i / PER_ROW);
    const root = new THREE.Group();
    const body = assets.crowdGhost.clone();
    body.material = skin;
    body.castShadow = body.receiveShadow = true;
    root.add(body);
    root.scale.setScalar(0.58 + random() * 0.13);
    const hat = createHat(i * 5 + row);
    if (hat) {
      hat.position.set(0.02, 1.7, 0);
      hat.rotation.z = (random() - 0.5) * 0.24;
      root.add(hat);
    }
    return {
      ...person,
      root,
      x: ((i % PER_ROW) - (PER_ROW - 1) / 2) * 1.22 + (row % 2 ? 0.3 : -0.3),
      row,
      phase: random() * 9,
      slouch: (random() - 0.5) * 0.4,
      jump: 0,
      turned: 0,
    };
  });
}

function createStand(row: number) {
  const stand = new THREE.Mesh(
    new RoundedBoxGeometry(17.6, ROW_HEIGHT * row, 1.35, 3, 0.05),
    materials.plastic,
  );
  stand.position.set(0, (ROW_HEIGHT * row) / 2, -ROW_DEPTH * row);
  stand.castShadow = stand.receiveShadow = true;
  return stand;
}

export function createCrew(host: Host) {
  const scene = createStage("#3fc06c", 0.6);
  const camera = createCamera(24, [0, 3.4, 20], [0, 2, 0]);
  const wall = createLedWall(260, 170, 0.1, {
    wallColor: "#5ce08a",
    textColor: COLORS.ink,
    pool: [0.5, 0.4, 0.7, 0.7],
  });
  wall.mesh.position.set(0, 6.5, -7);
  addSun(scene, {
    color: "#ffffff",
    intensity: 2.8,
    from: [-7, 11, 12],
    to: [0, 1, -2],
    shadowArea: 13,
  });
  addSun(scene, { color: "#ffffff", intensity: 0.5, from: [8, 4, 6] });
  const members = createMembers();
  const roots = members.map(({ root }) => root);
  const rows = Math.ceil(members.length / PER_ROW);
  const stands = Array.from({ length: rows - 1 }, (_, i) => createStand(i + 1));
  scene.add(
    wall.mesh,
    createFloor(60, new THREE.MeshStandardMaterial({ color: "#46cf78", roughness: 0.8 })),
    ...stands,
    ...roots,
  );

  let hovered: (typeof members)[number] | null = null;
  let shownGroup: CrewGroup | null = null;
  const labelPosition = new THREE.Vector3();

  function takePhoto() {
    glass.flash(1);
    sound.play("shutter");
  }

  function updateHover() {
    const [hit] = hitTest(pointer.easedX, pointer.easedY, camera, roots);
    const root = findRoot(hit?.object, roots);
    const next = members.find((member) => member.root === root) ?? null;
    if (next !== hovered) {
      hovered = next;
      if (next) {
        sound.play("tick");
        next.jump = Math.max(next.jump, 0.6);
      }
    }
  }

  function updateMember(member: (typeof members)[number], time: number, dt: number) {
    const { root, x, row, phase, slouch } = member;
    const isShown = !shownGroup || member.group === shownGroup;
    member.jump = Math.max(0, member.jump - dt * 1.6);
    member.turned = damp(member.turned, isShown ? 0 : Math.PI, 7, dt);
    const hop = Math.abs(Math.sin(member.jump * TAU)) * 0.6 * member.jump;
    const breath = Math.max(0, Math.sin(time * 2 + phase)) * 0.02;
    root.position.set(x, row * ROW_HEIGHT + 0.04 + hop + breath, -row * ROW_DEPTH);
    const attention = clamp(pointer.easedX * 8.5 - x, -6, 6) * 0.07;
    root.rotation.y = member.turned + (isShown ? attention + slouch * 0.3 : slouch);
    root.rotation.z = Math.sin(time * 1.1 + phase) * 0.025;
  }

  return {
    scene,
    camera,

    /** Turns everyone outside this group around. `null` shows them all. */
    showGroup(group: CrewGroup | null) {
      shownGroup = group;
      sound.play("swarm");
    },

    enter() {
      setTimeout(() => host.isActive("crew") && takePhoto(), PHOTO_DELAY_MS);
    },

    click() {
      if (hovered) {
        hovered.jump = 1;
        sound.play("boop");
      } else {
        takePhoto();
      }
    },

    isHot: () => hovered !== null,

    update(_progress: number, time: number, dt: number) {
      updateHover();
      for (const member of members) {
        updateMember(member, time, dt);
      }
      if (hovered) {
        hovered.root.localToWorld(labelPosition.set(0, 2.3, 0)).project(camera);
        hud.label(hovered.name, labelPosition.x, labelPosition.y);
      } else {
        hud.label(null);
      }
      const portrait = isPortrait();
      // On a phone the row is wider than the screen, so there the pan is the way to see everyone.
      const pan = portrait ? pointer.easedX * 5 : pointer.swayX * 1.2;
      const distance = portrait ? 27 : Math.max(21, 36 / view.aspect);
      camera.position.set(pan, 3.6 + pointer.swayY * 0.4, distance);
      camera.lookAt(portrait ? pan : 0, portrait ? 1 : 2.55, -1.5);
      wall.update(time, dt);
    },
  };
}
