/** Full screen shader passes: the bloom, the seam between two chapters, and the CRT glass. */
import * as THREE from "three";
import { HASH } from "./shaders";

const FULLSCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const createPass = <Uniforms extends Record<string, THREE.IUniform>>(
  fragmentShader: string,
  uniforms: Uniforms,
) => {
  const material = new THREE.ShaderMaterial({
    vertexShader: FULLSCREEN_VERTEX,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
  return { material, uniforms };
};

/** Keeps only the light parts of the picture. */
export const brightPass = createPass(
  /* glsl */ `
    uniform sampler2D source;
    uniform vec2 texel;
    varying vec2 vUv;

    void main() {
      vec3 sum = vec3(0.0);
      for (int i = -1; i < 2; i++) {
        for (int j = -1; j < 2; j++) {
          sum += min(texture2D(source, vUv + vec2(i, j) * texel).rgb, vec3(3.0));
        }
      }
      gl_FragColor = vec4(max(sum / 9.0 - 0.42, 0.0), 1.0);
    }
  `,
  {
    source: { value: null as THREE.Texture | null },
    texel: { value: new THREE.Vector2() },
  },
);

/** One direction of a gaussian blur. */
export const blurPass = createPass(
  /* glsl */ `
    uniform sampler2D source;
    uniform vec2 direction;
    varying vec2 vUv;

    void main() {
      vec3 sum = vec3(0.0);
      float total = 0.0;
      for (int i = -7; i < 8; i++) {
        float x = float(i);
        float weight = exp(-x * x / 22.0);
        sum += texture2D(source, vUv + direction * x).rgb * weight;
        total += weight;
      }
      gl_FragColor = vec4(sum / total, 1.0);
    }
  `,
  {
    source: { value: null as THREE.Texture | null },
    direction: { value: new THREE.Vector2() },
  },
);

/**
 * Two scenes on one roll of film. `progress` is how far the next scene has scrolled in.
 * The seam melts into LED pixels, so there is never a hard line between chapters.
 */
export const seamPass = createPass(
  /* glsl */ `
    uniform sampler2D current, next;
    uniform float progress;
    uniform vec2 grid;
    varying vec2 vUv;
    ${HASH}

    void main() {
      vec2 cell = floor(vec2(vUv.x, vUv.y - progress) * grid);
      float band = 0.30 * sin(progress * 3.14159) + 1e-4;
      float position = (cell.y + 0.5) / grid.y / band + 0.5;
      float threshold = mix(hash(cell), hash(vec2(cell.x, 3.0)), 0.55);

      float currentY = abs(vUv.y - progress);
      float nextY = vUv.y + 1.0 - progress;
      nextY = nextY > 1.0 ? 2.0 - nextY : nextY;

      gl_FragColor = position > threshold
        ? texture2D(current, vec2(vUv.x, currentY))
        : texture2D(next, vec2(vUv.x, nextY));
    }
  `,
  {
    current: { value: null as THREE.Texture | null },
    next: { value: null as THREE.Texture | null },
    progress: { value: 0 },
    grid: { value: new THREE.Vector2(100, 60) },
  },
);

/** The tube itself: curve, scanlines, bloom, knocks on the glass, signal tears. */
export const crtPass = createPass(
  /* glsl */ `
    uniform sampler2D source, glowNear, glowFar;
    uniform vec2 resolution, knock;
    uniform float time, cut, cell, glass, knockAge, glow, dim, shake;
    varying vec2 vUv;
    ${HASH}

    float hash1(float n) {
      return fract(sin(n * 127.1) * 43758.5453);
    }

    vec3 linearToSrgb(vec3 c) {
      c = clamp(c, 0.0, 1.0);
      return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    }

    void main() {
      vec2 centred = vUv * 2.0 - 1.0;
      float aspect = resolution.x / resolution.y;
      float frame = floor(time * 24.0);

      // The curve of the tube.
      vec2 bent = centred * (1.0 + glass * 0.012);
      bent += bent * (bent.yx * bent.yx) * 0.035 * glass;

      // The rounded black surround.
      vec2 halfSize = resolution * 0.5;
      float radius = min(resolution.x, resolution.y) * 0.045;
      float corner = length(max(abs(bent) * halfSize - (halfSize - radius), 0.0));
      float surround = mix(1.0, 1.0 - smoothstep(radius - 1.5, radius + 0.5, corner), glass);

      vec2 uv = bent * 0.5 + 0.5;

      // Ripples from a knock on the glass.
      vec2 fromKnock = (uv - knock) * vec2(aspect, 1.0);
      float distanceToKnock = length(fromKnock);
      float ripple = sin(distanceToKnock * 46.0 - knockAge * 26.0)
        * exp(-distanceToKnock * 5.0 - knockAge * 4.5);
      uv += step(knockAge, 1.2) * glass * normalize(fromKnock + 1e-4) * ripple * 0.013;

      // The signal tears on a hard cut, and jumps when the glass is hit.
      float row = floor(uv.y * resolution.y / 11.0);
      float torn = step(1.0 - cut * 0.75, hash1(row * 0.13 + frame * 3.7 + floor(row / 6.0)));
      uv.x += cut * torn * (hash1(floor(row / 5.0) + frame) - 0.5) * 0.24;
      uv.y += cut * (hash1(frame) - 0.5) * 0.05;
      uv += shake * (vec2(hash1(frame * 1.7), hash1(frame * 2.3)) - 0.5) * 0.02;

      // Phosphor cells, with the colour channels slightly apart.
      vec2 pixel = uv * resolution / cell;
      vec2 cellCentre = (floor(pixel) + 0.5) * cell / resolution;
      vec2 at = mix(uv, mix(cellCentre, uv, 0.35), glass);
      vec2 split = vec2(cut * 0.006 + 0.0004 * glass, 0.0);
      vec3 colour = vec3(
        texture2D(source, at + split).r,
        texture2D(source, at).g,
        texture2D(source, at - split).b
      );

      if (glow > 0.0) {
        vec3 bloom = texture2D(glowNear, uv).rgb * 0.42 + texture2D(glowFar, uv).rgb * 0.5;
        colour = 1.0 - (1.0 - clamp(colour, 0.0, 1.0)) * (1.0 - clamp(bloom * glow, 0.0, 1.0));
      }
      colour = linearToSrgb(colour);

      vec2 gap = smoothstep(0.27, 0.5, abs(fract(pixel) - 0.5));
      colour *= 1.0 - glass * 0.26 * (1.0 - (1.0 - gap.x) * (1.0 - gap.y));
      colour += glass * ((hash(floor(vUv * resolution / 2.0) + frame) - 0.5) * 0.05
        + vec3(0.010, 0.011, 0.015));

      float rollingBar = exp(-pow((fract(uv.y + time * 0.07) - 0.5) / 0.05, 2.0));
      colour *= 1.0 + glass * (0.05 * rollingBar + 0.012 * sin(time * 47.0));
      colour *= 1.0 - glass * 0.42 * smoothstep(0.55, 1.75, length(centred));
      colour = mix(colour, colour * (0.4 + hash(floor(vUv * resolution / 3.0) + frame) * 1.2), cut * 0.55);

      gl_FragColor = vec4(colour * surround * dim, 1.0);
    }
  `,
  {
    source: { value: null as THREE.Texture | null },
    glowNear: { value: null as THREE.Texture | null },
    glowFar: { value: null as THREE.Texture | null },
    resolution: { value: new THREE.Vector2() },
    knock: { value: new THREE.Vector2(0.5, 0.5) },
    knockAge: { value: 9 },
    time: { value: 0 },
    cut: { value: 0 },
    cell: { value: 3 },
    glass: { value: 1 },
    glow: { value: 1 },
    dim: { value: 1 },
    shake: { value: 0 },
  },
);
