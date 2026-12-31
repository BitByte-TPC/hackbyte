/**
 * A dead monitor on a desk. Something in it is awake. Needs no downloads, so it can be turned on
 * while the ghost is still on his way. There is no room then, and the monitor shows static.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { renderer } from "../core/renderer";
import { HASH } from "../core/shaders";
import { sound } from "../core/sound";
import { motion } from "../core/motion";
import { isPortrait, pointer, view } from "../core/viewport";
import { createPin } from "../kit/badges";
import { COLORS } from "../kit/materials";
import { damp, mix } from "../kit/math";
import { createMonitor } from "../kit/monitor";
import { addPointLight, addSun, createCamera, createStage, hitTest } from "../kit/stage";
import type { Host, SceneModule } from "../types";

/** How far the power up goes without a room. The screen is all static at this point. */
const STATIC_AT = 0.2;
/** How far the power up is when the camera starts to fly into the screen. */
const DIVE_AT = 0.34;
const getPowerOnSeconds = () => (motion.isReduced ? 0.5 : 2.6);
const SCREEN_ASPECT = 1.31;
const ROOM_FOV = 30;
const KNOCK_DELAYS_MS = [0, 190, 380];

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView, vToEye;

  void main() {
    vUv = uv;
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalMatrix * normal;
    vToEye = -viewPosition.xyz;
    gl_Position = projectionMatrix * viewPosition;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D picture;
  uniform float power, time, blink;
  uniform vec2 gaze;
  varying vec2 vUv;
  varying vec3 vNormalView, vToEye;
  ${HASH}

  float bar(vec2 p, vec2 halfSize, float angle) {
    p = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * p;
    vec2 d = abs(p) - halfSize;
    return 1.0 - smoothstep(0.0, 0.006, max(d.x, d.y));
  }

  void main() {
    vec2 grid = vec2(160.0, 122.0);
    vec2 cell = floor(vUv * grid);
    vec2 f = abs(fract(vUv * grid) - 0.5);
    float mask = 1.0
      - 0.4 * (1.0 - (1.0 - smoothstep(0.3, 0.5, f.x)) * (1.0 - smoothstep(0.3, 0.5, f.y)));

    // Off: two glowing eyes that follow the pointer.
    vec2 p = ((cell + 0.5) / grid - 0.5) * vec2(1.31, 1.0) - gaze * 0.05;
    float open = 1.0 - blink;
    float eyes = max(
      bar(p + vec2(0.13, -0.02), vec2(0.042, 0.105 * open + 0.006), 0.06),
      bar(p - vec2(0.12, 0.0), vec2(0.088, 0.034 * open + 0.006), -0.14)
    );
    vec3 off = vec3(0.37, 0.92, 0.52) * eyes * 1.15 + vec3(0.002, 0.006, 0.004)
      + hash(cell + floor(time * 18.0)) * vec3(0.004, 0.010, 0.006);

    // On: a line that opens up into the picture, through static.
    float line = smoothstep(0.0, 0.35, power);
    float opening = smoothstep(line * line + 0.01, line * line, abs(vUv.y - 0.5) * 2.0);
    vec3 noise = vec3(0.8, 1.2, 0.9) * hash(cell + floor(time * 30.0));
    vec3 on = mix(texture2D(picture, vUv).rgb, noise, (1.0 - smoothstep(0.3, 1.0, power)) * 0.7);

    vec3 colour = mix(off, on * opening, step(0.01, power)) * mask;
    float facing = max(dot(normalize(vNormalView), normalize(vToEye)), 0.0);
    float rim = pow(1.0 - facing, 3.0);
    gl_FragColor = vec4(colour + rim * vec3(0.05, 0.07, 0.08) * (1.0 - power), 1.0);
  }
`;

export function createBoot(host: Host, getRoom: () => SceneModule | null) {
  const scene = createStage("#020203", 0.16);
  const camera = createCamera(28, [0, 0.5, 9.5], [0, 0.1, 0]);

  const picture = new THREE.WebGLRenderTarget(1024, 782, {
    samples: 2,
    resolveDepthBuffer: false,
    type: THREE.HalfFloatType,
  });
  const uniforms = {
    picture: { value: picture.texture },
    power: { value: 0 },
    time: { value: 0 },
    blink: { value: 0 },
    gaze: { value: new THREE.Vector2() },
  };
  const monitor = createMonitor(
    new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT }),
  );
  monitor.powerButton.material.emissive.set("#ff2a00");
  scene.add(monitor.root);

  const desk = new THREE.Mesh(
    new RoundedBoxGeometry(16, 0.3, 6, 3, 0.06),
    new THREE.MeshStandardMaterial({ color: "#0d0e12", roughness: 0.5 }),
  );
  desk.position.set(0, -1.44, -0.3);
  desk.receiveShadow = true;
  const mug = createPin("coffee-mug");
  mug.scale.setScalar(0.46);
  mug.position.set(-2.35, -0.83, 0.7);
  mug.rotation.set(-0.1, 0.35, 0.02);
  const duck = createPin("rubber-duck");
  duck.scale.setScalar(0.42);
  duck.position.set(2.2, -0.87, 0.8);
  duck.rotation.set(-0.12, -0.4, 0);
  scene.add(desk, mug, duck);

  const sun = addSun(scene, { color: "#cfe0ff", intensity: 0.55, from: [-5, 6, 4], shadowArea: 5 });
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  addSun(scene, { color: COLORS.mint, intensity: 0.5, from: [6, 2, -4] });
  const screenLight = addPointLight(scene, "#e8fff0", [0, 9, 1.4], [0, 0.1, 1.6]);
  const standbyLight = addPointLight(scene, "#ff3a10", [0.5, 1.4, 2], [0.98, -0.92, 0.55]);

  let isOn = false;
  let elapsed = 0;
  /** The hero room, from the moment the monitor shows it. */
  let room: SceneModule | null = null;
  let nextKnock = 2.2;
  let isDiving = false;
  let jolt = 0;
  let nextBlink = 2;
  let blink = 0;

  function knockFromInside() {
    for (const delay of KNOCK_DELAYS_MS) {
      setTimeout(() => {
        if (!isOn && host.isActive("boot")) {
          jolt = 1;
          sound.play("knock");
        }
      }, delay);
    }
  }

  /** Draws the hero room onto the monitor, framed so it matches once the camera is inside. */
  function drawPicture(room: SceneModule, zoom: number, time: number, dt: number) {
    const halfFov = Math.tan(THREE.MathUtils.degToRad(ROOM_FOV / 2));
    const fitted = THREE.MathUtils.radToDeg(
      2 * Math.atan(halfFov * Math.max(1, view.aspect / SCREEN_ASPECT)),
    );
    room.camera.aspect = SCREEN_ASPECT;
    room.camera.fov = mix(fitted, ROOM_FOV, zoom);
    room.camera.updateProjectionMatrix();
    room.update(0, time, dt, 1);
    renderer.setRenderTarget(picture);
    renderer.clear();
    renderer.render(room.scene, room.camera);
    room.camera.aspect = view.aspect;
    room.camera.fov = ROOM_FOV;
    room.camera.updateProjectionMatrix();
  }

  return {
    scene,
    camera,

    get isOn() {
      return isOn;
    },

    enter() {
      isOn = false;
      elapsed = 0;
      room = null;
      isDiving = false;
      nextKnock = 2.2;
    },

    turnOn() {
      if (!isOn) {
        isOn = true;
        sound.play("tube");
      }
    },

    click(x: number, y: number) {
      if (hitTest(x, y, camera, [monitor.root]).length) {
        host.powerOn();
      }
    },

    isHot: (x: number, y: number) => !isOn && hitTest(x, y, camera, [monitor.root]).length > 0,

    update(_progress: number, time: number, dt: number) {
      uniforms.time.value = time;
      const { gaze } = uniforms;
      gaze.value.set(
        damp(gaze.value.x, pointer.easedX, 4, dt),
        damp(gaze.value.y, pointer.easedY, 4, dt),
      );

      nextBlink -= dt;
      if (nextBlink < 0) {
        nextBlink = 1.6 + Math.random() * 3;
        blink = 1;
      }
      blink = Math.max(0, blink - dt * 6);
      uniforms.blink.value = Math.sin(blink * Math.PI);

      nextKnock -= dt;
      if (!isOn && nextKnock < 0) {
        nextKnock = 4.6;
        knockFromInside();
      }
      // Only a knock moves a caster. Include the frame that returns it to rest.
      if (jolt > 0) sun.shadow.needsUpdate = true;
      jolt = Math.max(0, jolt - dt * 7);
      monitor.root.rotation.z = Math.sin(time * 70) * jolt * 0.006;
      monitor.root.position.y = jolt * 0.012;

      const standby = isOn ? 0 : 0.5 + 0.5 * Math.sin(time * 3.2);
      monitor.powerButton.material.emissiveIntensity = standby;
      standbyLight.intensity = standby;

      let zoom = 0;
      if (isOn) {
        if (!room) {
          room = getRoom();
          room?.enter?.();
        }
        elapsed += dt / getPowerOnSeconds();
        if (!room) {
          elapsed = Math.min(elapsed, STATIC_AT);
        }
        zoom = Math.max(0, (elapsed - DIVE_AT) / (1 - DIVE_AT)) ** 3;
        if (elapsed >= DIVE_AT && !isDiving) {
          isDiving = true;
          if (!motion.isReduced) {
            sound.play("dive");
          }
        }
        screenLight.intensity = 7 * Math.min(1, elapsed * 3) * (1 - zoom);
        if (room) {
          drawPicture(room, zoom, time, dt);
        }
        if (elapsed >= 1) {
          host.startStory();
        }
      }
      uniforms.power.value = isOn ? Math.min(1, elapsed * 2.4) : 0;

      const distance = isPortrait() ? 17 : 9.5;
      camera.position.set(
        mix(pointer.swayX * 0.55, 0, zoom),
        mix(0.5 + pointer.swayY * 0.25, 0.1, zoom),
        mix(distance, 0.95, zoom),
      );
      camera.lookAt(0, mix(isPortrait() ? -0.6 : -0.12, 0.1, zoom), 0);
    },
  };
}
