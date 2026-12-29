import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { HASH } from "../core/shaders";

const VERTEX = /* glsl */ `
  uniform mat4 textureMatrix;
  varying vec4 vReflection;
  varying vec3 vWorld;

  void main() {
    vReflection = textureMatrix * vec4(position, 1.0);
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float strength;
  uniform vec3 tint;
  varying vec4 vReflection;
  varying vec3 vWorld;
  ${HASH}

  float noise(vec2 p) {
    vec2 cell = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x),
      mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    vec2 uv = vReflection.xy / vReflection.w;
    float wetness = noise(vWorld.xz * 1.7) * 0.6
      + noise(vWorld.xz * 5.0) * 0.3
      + noise(vWorld.xz * 17.0) * 0.1;

    // A blurred reflection: 14 taps on a spiral, wider where the floor is rougher.
    float radius = 0.004 + 0.022 * wetness;
    float angle = hash(gl_FragCoord.xy) * 6.28;
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 14; i++) {
      float turn = float(i) * 2.4 + angle;
      float reach = sqrt((float(i) + 0.5) / 14.0) * radius;
      vec2 offset = vec2(cos(turn), sin(turn) * 1.9) * reach;
      sum += min(texture2D(tDiffuse, uv + offset).rgb, vec3(1.4));
    }

    float fade = 1.0 - smoothstep(1.0, 9.0, length(vWorld.xz));
    vec3 reflection = sum / 14.0 * strength * (0.55 + 0.6 * wetness) * fade;
    gl_FragColor = vec4(tint * 0.25 + reflection, 1.0);
  }
`;

export function createWetFloor(size: number, tint = "#0a0b0d") {
  const floor = new Reflector(new THREE.PlaneGeometry(size, size), {
    textureWidth: 768,
    textureHeight: 768,
    multisample: 0,
    shader: {
      name: "WetFloor",
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        strength: { value: 0.5 },
        tint: { value: new THREE.Color(tint) },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
    },
  });
  floor.rotation.x = -Math.PI / 2;
  return floor;
}
