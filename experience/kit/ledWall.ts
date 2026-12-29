/** A wall of LEDs that can show two texts and dissolve from one to the other. */
import * as THREE from "three";
import { CAP_HEIGHT, displayFont } from "../core/fonts";
import { crtPass } from "../core/postprocessing";
import { HASH, UV_VERTEX } from "../core/shaders";
import { createCanvas } from "./canvasText";

interface LedTextOptions {
  /** Canvas pixels per glyph pixel. */
  scale?: number;
  /** Top of the first line. Centred without it. */
  top?: number;
}

const LINE_GAP = 3;

/** The canvas holds one pixel per LED, so strokes always land on the grid. */
export function createLedText(
  columns: number,
  rows: number,
  lines: string[],
  { scale = 3, top }: LedTextOptions = {},
) {
  const context = createCanvas(columns, rows);
  context.fillStyle = "#fff";
  context.textAlign = "left";
  context.font = displayFont(scale);
  const capHeight = CAP_HEIGHT * scale;
  const lineHeight = capHeight + LINE_GAP * scale;
  const blockHeight = lines.length * lineHeight - LINE_GAP * scale;
  const start = top ?? Math.round((rows - blockHeight) / 2);
  lines.forEach((line, i) => {
    const width = context.measureText(line).width - scale;
    context.fillText(line, Math.round((columns - width) / 2), start + capHeight + i * lineHeight);
  });
  const texture = new THREE.CanvasTexture(context.canvas);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

const FRAGMENT = /* glsl */ `
  uniform sampler2D current, next;
  uniform float dissolve, wallLevel, hoverLevel, time, textLevel, crtCell;
  uniform vec2 grid, hover;
  uniform vec3 textColor, wallColor, ring;
  uniform vec4 pool;
  varying vec2 vUv;
  ${HASH}

  void main() {
    vec2 position = vUv * grid;
    vec2 led = floor(position);
    vec2 uv = (led + 0.5) / grid;
    float random = hash(led);

    // One lamp, or an even tone once the lamps get too small to draw.
    vec2 fromCentre = abs(fract(position) - 0.5);
    float footprint = max(fwidth(position.x), fwidth(position.y)) * crtCell;
    float lamp = mix(
      (1.0 - smoothstep(0.34, 0.47, fromCentre.x)) * (1.0 - smoothstep(0.34, 0.47, fromCentre.y)),
      0.72,
      smoothstep(0.10, 0.34, footprint)
    );

    // The text, flickering a little.
    float swapped = step(random * 0.85 + uv.x * 0.15, dissolve);
    float text = mix(texture2D(current, uv).a, texture2D(next, uv).a, swapped);
    text = step(0.5, text) * (0.86 + 0.14 * hash(led + floor(time * 9.0)));

    // A pool of light on the wall, a glow under the pointer, and a ring where someone clicked.
    vec2 fromPool = (uv - pool.xy) / pool.zw;
    float lit = exp(-dot(fromPool, fromPool) * 0.9) + 0.018;
    float toHover = length(led - hover * grid);
    float near = hoverLevel * exp(-toHover * toHover / 260.0);
    float toRing = (length(led - ring.xy * grid) - ring.z * 95.0) / 5.0;
    float wave = exp(-toRing * toRing) * exp(-ring.z * 2.2);

    vec3 colour = wallColor * wallLevel * (lit + near * 0.75 + wave * 1.3) * (0.93 + 0.14 * random);
    colour += textColor * text * textLevel * (1.0 + near * 0.35 + wave * 0.5);
    gl_FragColor = vec4(colour * (lamp * 0.93 + 0.07), 1.0);
  }
`;

const emptyTexture = new THREE.DataTexture(new Uint8Array(4), 1, 1);
emptyTexture.needsUpdate = true;

interface LedWallOptions {
  textColor?: string;
  wallColor?: string;
  /** Brightness of the wall behind the text. */
  wallLevel?: number;
  /** Centre and size of the pool of light, as shares of the wall. */
  pool?: [x: number, y: number, width: number, height: number];
}

export function createLedWall(
  columns: number,
  rows: number,
  pitch: number,
  {
    textColor = "#78ea98",
    wallColor = "#3fa868",
    wallLevel = 1,
    pool = [0.5, 0.12, 0.55, 0.5],
  }: LedWallOptions = {},
) {
  const uniforms = {
    current: { value: emptyTexture as THREE.Texture },
    next: { value: emptyTexture as THREE.Texture },
    dissolve: { value: 0 },
    grid: { value: new THREE.Vector2(columns, rows) },
    textColor: { value: new THREE.Color(textColor) },
    wallColor: { value: new THREE.Color(wallColor) },
    wallLevel: { value: wallLevel },
    crtCell: crtPass.uniforms.cell,
    pool: { value: new THREE.Vector4(...pool) },
    hover: { value: new THREE.Vector2(-9, -9) },
    hoverLevel: { value: 0 },
    /** Where the last click was, and how many seconds ago. */
    ring: { value: new THREE.Vector3(0, 0, 9) },
    time: { value: 0 },
    textLevel: { value: 1.3 },
  };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(columns * pitch, rows * pitch),
    new THREE.ShaderMaterial({ uniforms, vertexShader: UV_VERTEX, fragmentShader: FRAGMENT }),
  );
  let dissolveSeconds = 0;

  return {
    mesh,
    uniforms,

    /** Dissolves to another text. */
    say(text: THREE.Texture, seconds = 0.5) {
      const { current, next, dissolve } = uniforms;
      if (next.value === text && dissolve.value > 0) {
        return;
      }
      if (dissolve.value > 0.5) {
        current.value = next.value;
      }
      next.value = text;
      dissolve.value = 0;
      dissolveSeconds = seconds;
    },

    /** Shows a text at once. */
    set(text: THREE.Texture) {
      uniforms.current.value = uniforms.next.value = text;
      uniforms.dissolve.value = 1;
      dissolveSeconds = 0;
    },

    ping(uv: THREE.Vector2) {
      uniforms.ring.value.set(uv.x, uv.y, 0);
    },

    update(time: number, dt: number) {
      uniforms.time.value = time;
      uniforms.ring.value.z += dt;
      if (dissolveSeconds) {
        uniforms.dissolve.value = Math.min(1.01, uniforms.dissolve.value + dt / dissolveSeconds);
        if (uniforms.dissolve.value > 1) {
          dissolveSeconds = 0;
        }
      }
    },
  };
}
