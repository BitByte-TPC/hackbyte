/** Name badges on their straps, one per person. Click one to pull it closer. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { PEOPLE, type Person } from "@/content/people";
import type { CrewGroup } from "@/content/site";
import { hud } from "../core/hud";
import { motion } from "../core/motion";
import { sound } from "../core/sound";
import { isPortrait, pointer, view } from "../core/viewport";
import { COLORS, materials } from "../kit/materials";
import { damp, mix } from "../kit/math";
import { CARD, createNameBadge } from "../kit/nameBadge";
import { addSun, createCamera, createStage, hitTest } from "../kit/stage";
import type { Anchor } from "../types";

const WALL_COLOR = "#2732e5";
/** Distance between two badges, as multiples of the width of one. */
const PITCH = { x: 1.3, y: 1.62 };
const STRAP_LENGTH = 14;
/** How far up a badge goes to be out of sight. */
const LIFT = 9;
const VIEW_HEIGHT = 6.97;
/** In the story this mentor falls in from above first. It is a place in the middle of the wall. */
const FIRST = 6;
export const firstMentor = PEOPLE.filter(({ group }) => group === "Mentors")[FIRST];

/** In the story the badges share the screen with text. */
type Place = "chapter" | "page";
type Shape = "wide" | "tall";

interface Arrangement {
  /** Badges per row, from the top. Neighbouring rows differ by one, so straps pass between badges. */
  rows: number[];
  /** The space to fill, as shares of the view. The middle is 0, and y goes up. */
  x: number;
  width: number;
  top: number;
  bottom: number;
}

const AREAS: Record<Place, Record<Shape, Omit<Arrangement, "rows">>> = {
  chapter: {
    wide: { x: 0.185, width: 0.56, top: 0.35, bottom: -0.46 },
    tall: { x: 0, width: 0.92, top: 0.37, bottom: -0.17 },
  },
  page: {
    wide: { x: 0.02, width: 0.84, top: 0.33, bottom: -0.34 },
    tall: { x: 0, width: 0.92, top: 0.37, bottom: -0.35 },
  },
};
const ROWS: Record<CrewGroup, Record<Shape, number[]>> = {
  Organisers: { wide: [6, 7, 8], tall: [5, 4, 5, 4, 3] },
  Speakers: { wide: [3], tall: [2, 1] },
  Mentors: { wide: [5, 4, 5], tall: [4, 3, 4, 3] },
  Alumni: { wide: [7, 6, 7], tall: [4, 5, 4, 5, 2] },
};
const STRAP_COLORS: Record<CrewGroup, string> = {
  Organisers: "#f2ff59",
  Speakers: "#d83000",
  Mentors: COLORS.mint,
  Alumni: "#fec3b5",
};

/** What the pointer has to hit: a bit more than the card, because fingers are not precise. */
const targetGeometry = new THREE.PlaneGeometry(1.24, 1.56);
const strapGeometry = new THREE.BoxGeometry(0.13, STRAP_LENGTH, 0.012);
const clipGeometry = new RoundedBoxGeometry(0.16, 0.2, 0.09, 2, 0.02);
function createStrap(material: THREE.Material, bottom: number) {
  const strap = new THREE.Mesh(strapGeometry, material);
  strap.position.set(0, bottom + STRAP_LENGTH / 2, -0.01);
  const clip = new THREE.Mesh(clipGeometry, materials.chrome);
  clip.position.set(0, bottom, 0);
  strap.castShadow = clip.castShadow = true;
  return [strap, clip];
}

function createBadge(person: Person, index: number, strapMaterial: THREE.Material) {
  const { face, uniforms } = createNameBadge(person);
  const target = new THREE.Mesh(targetGeometry);
  target.visible = false;
  const root = new THREE.Group();
  root.add(face, target, ...createStrap(strapMaterial, CARD.height / 2 + 0.03));
  return {
    person,
    root,
    face,
    target,
    uniforms,
    phase: index * 2.4,
    ...createHanging(),
    focus: 0,
    near: 0,
  };
}

/** What makes something hang: it swings, twists, and can be pulled up out of sight. */
const createHanging = () => ({
  swing: 0,
  swingSpeed: 0,
  twist: 0,
  twistSpeed: 0,
  lift: 1,
  liftSpeed: 0,
  /** Seconds until it comes down. */
  wait: 0,
});
type Hanging = ReturnType<typeof createHanging>;

/** @param push how fast the pointer goes past, with a sign for the direction */
function hang(item: Hanging, push: number, isUp: boolean, dt: number) {
  if (motion.isReduced) {
    Object.assign(item, createHanging(), { lift: isUp ? 1 : 0 });
    return;
  }
  item.swingSpeed += (-26 * item.swing - 1.9 * item.swingSpeed + push * 3.4) * dt;
  item.swing += item.swingSpeed * dt;
  item.twistSpeed += (-34 * item.twist - 2.6 * item.twistSpeed + push * 26) * dt;
  item.twist += item.twistSpeed * dt;
  item.wait = Math.max(0, item.wait - dt);
  const target = isUp || item.wait > 0 ? 1 : 0;
  item.liftSpeed += (75 * (target - item.lift) - 11.5 * item.liftSpeed) * dt;
  item.lift += item.liftSpeed * dt;
}

/** Makes the rows longer when more people have joined than they were made for. */
function fitRows(rows: number[], count: number) {
  const missing = Math.max(0, count - rows.reduce((sum, length) => sum + length, 0));
  return rows.map(
    (length, row) => length + Math.floor((missing + rows.length - 1 - row) / rows.length),
  );
}

/** Where every place of an arrangement is, and how large a badge can be there. */
function arrange({ rows, x, width, top, bottom }: Arrangement) {
  const viewWidth = VIEW_HEIGHT * view.aspect;
  const height = (top - bottom) * VIEW_HEIGHT;
  const widest = Math.max(...rows) - 1 + 1 / PITCH.x;
  const scale = Math.min(
    (width * viewWidth) / (widest * PITCH.x),
    height / ((rows.length - 1) * PITCH.y + CARD.height),
    1.7,
  );
  const middle = ((top + bottom) / 2) * VIEW_HEIGHT;
  const slots = rows.flatMap((count, row) =>
    Array.from({ length: count }, (_, i) => ({
      x: x * viewWidth + (i - (count - 1) / 2) * PITCH.x * scale,
      y: middle + ((rows.length - 1) / 2 - row) * PITCH.y * scale,
      // Straps pass behind the badges above them.
      z: 0.5 - row * 0.12,
    })),
  );
  return { scale, slots };
}

export function createLanyards() {
  const scene = createStage(WALL_COLOR, 0.7);
  const camera = createCamera(30, [0, 0, 13], [0, 0, 0]);
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 40),
    new THREE.MeshStandardMaterial({ color: WALL_COLOR, roughness: 0.9 }),
  );
  wall.position.z = -0.7;
  wall.receiveShadow = true;
  scene.add(wall);
  addSun(scene, { color: "#ffffff", intensity: 2.7, from: [-5, 8, 11], shadowArea: 9 });

  type Badge = ReturnType<typeof createBadge>;
  const groups = new Map<CrewGroup, Badge[]>();
  let badges: Badge[] = [];
  let place: Place = "chapter";
  let layout = { scale: 1, slots: [] as { x: number; y: number; z: number }[] };
  let hovered: Badge | null = null;
  let underPointer: Badge | null = null;
  let picked: Badge | null = null;
  let hasArrived = false;
  let lastPointerX = 0;
  const labelPosition = new THREE.Vector3();

  function getBadges(group: CrewGroup) {
    let members = groups.get(group);
    if (!members) {
      const strap = new THREE.MeshStandardMaterial({ color: STRAP_COLORS[group], roughness: 0.7 });
      members = PEOPLE.filter((person) => person.group === group).map((person, i) =>
        createBadge(person, i, strap),
      );
      groups.set(group, members);
      scene.add(...members.map(({ root }) => root));
    }
    return members;
  }

  function updateLayout() {
    if (badges.length) {
      const shape = isPortrait() ? "tall" : "wide";
      const rows = fitRows(ROWS[badges[0].person.group][shape], badges.length);
      layout = arrange({ ...AREAS[place][shape], rows });
    }
  }

  function release() {
    if (picked) {
      picked = null;
      hud.showPerson(null);
      sound.play("slide");
    }
  }

  function pick(badge: Badge) {
    if (badge !== picked) {
      picked = badge;
      hovered = null;
      hud.showPerson(badge.person);
      sound.play("key");
    }
  }

  function badgeAt(x: number, y: number) {
    const targets = badges.map(({ target }) => target);
    const hit = hitTest(x, y, camera, targets)[0]?.object;
    return badges.find(({ target }) => target === hit) ?? null;
  }

  function updateHover() {
    const next = pointer.hasMoved && !picked ? badgeAt(pointer.easedX, pointer.easedY) : null;
    // Only when it changes, so a resting mouse does not fight the keyboard.
    if (next !== underPointer) {
      underPointer = next;
      hovered = next;
      if (next) {
        sound.play("tick");
      }
    }
  }

  /** How hard the pointer brushes past a point on the wall. */
  function getPush(x: number, y: number, speed: number) {
    const dx = (pointer.easedX * VIEW_HEIGHT * view.aspect) / 2 - x;
    const dy = (pointer.easedY * VIEW_HEIGHT) / 2 - y;
    return speed * Math.exp(-(dx * dx + dy * dy) / (0.9 * layout.scale ** 2));
  }

  function updateBadge(badge: Badge, index: number, speed: number, time: number, dt: number) {
    const { root, uniforms, phase } = badge;
    const slot = layout.slots[index];
    const isPicked = badge === picked;
    const isEarly = place === "chapter" && index === FIRST;
    const isUp = (!hasArrived && !isEarly) || (picked !== null && !isPicked);
    hang(badge, isPicked ? 0 : getPush(slot.x, slot.y, speed), isUp, dt);
    root.visible = badge.lift < 0.98;
    const ease = motion.isReduced ? 1000 : 1;
    badge.focus = damp(badge.focus, badge === hovered ? 1 : 0, 11 * ease, dt);
    badge.near = damp(badge.near, isPicked ? 1 : 0, 7 * ease, dt);
    const { focus, near } = badge;
    uniforms.reveal.value = damp(
      uniforms.reveal.value,
      isPicked || badge === hovered ? 0.95 : 0,
      5 * ease,
      dt,
    );

    const portrait = isPortrait();
    const viewWidth = VIEW_HEIGHT * view.aspect;
    const angle = badge.swing + Math.sin(time * 0.9 + phase) * 0.006;
    const reach = VIEW_HEIGHT / 2 + 1.5 - slot.y;
    root.position.set(
      mix(slot.x + Math.sin(angle) * reach, portrait ? 0 : 0.16 * viewWidth, near),
      mix(slot.y + (1 - Math.cos(angle)) * reach, portrait ? 1.05 : -0.15, near) +
        badge.lift * LIFT,
      mix(slot.z + focus * 0.7, 2, near),
    );
    root.rotation.set(
      -pointer.swayY * 0.22 * near,
      badge.twist * (1 - near) + pointer.swayX * 0.32 * near,
      angle,
    );
    root.scale.setScalar(mix(layout.scale * (1 + focus * 0.16), portrait ? 1.95 : 3, near));
  }

  return {
    scene,
    camera,
    release,

    /** The first badge falls into the scene. Its strap is already there. */
    get arrival(): Anchor | undefined {
      const badge = groups.get("Mentors")?.[FIRST];
      return badge && { object: badge.root, height: CARD.height, hide: badge.face };
    },

    /** Lets the badges of a group down, after the ones that were there. */
    showGroup(group: CrewGroup, where: Place) {
      for (const { root } of badges) {
        root.visible = false;
      }
      release();
      hovered = underPointer = null;
      place = where;
      badges = getBadges(group);
      updateLayout();
      badges.forEach((badge, i) =>
        Object.assign(badge, createHanging(), { wait: ((i * 7) % badges.length) * 0.035 }),
      );
      if (where === "chapter") {
        Object.assign(badges[FIRST], { lift: 0, wait: 0 });
      }
      hasArrived = false;
    },

    /** @param index of a person in PEOPLE */
    pick(index: number) {
      const badge = badges.find(({ person }) => person === PEOPLE[index]);
      if (badge) {
        pick(badge);
      }
    },

    /** For the keyboard: lifts the badge a focused button belongs to. */
    focus(index: number) {
      hovered = badges.find(({ person }) => person === PEOPLE[index]) ?? null;
    },

    resize: updateLayout,

    click(x: number, y: number) {
      const badge = badgeAt(x, y);
      if (picked) {
        if (badge !== picked) {
          release();
        }
      } else if (badge) {
        pick(badge);
      }
    },

    isHot: () => hovered !== null,

    update(_progress: number, time: number, dt: number, presence: number) {
      if (presence > 0.5) {
        hasArrived = true;
      }
      const speed = dt > 0 ? THREE.MathUtils.clamp((pointer.easedX - lastPointerX) / dt, -5, 5) : 0;
      lastPointerX = pointer.easedX;
      updateHover();
      badges.forEach((badge, i) => updateBadge(badge, i, speed, time, dt));
      if (hovered) {
        hovered.root.localToWorld(labelPosition.set(0, CARD.height / 2, 0)).project(camera);
        hud.label(hovered.person.name, labelPosition.x, labelPosition.y);
      } else {
        hud.label(null);
      }
      camera.position.set(pointer.swayX * 0.35, pointer.swayY * 0.15, 13);
      camera.lookAt(0, 0, 0);
    },
  };
}
