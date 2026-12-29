import * as THREE from "three";

export const COLORS = {
  ink: "#0b0b10",
  mint: "#5eea85",
  white: "#fcfcfc",
  red: "#d83000",
} as const;

export const materials = {
  vinyl: new THREE.MeshPhysicalMaterial({
    color: "#eceef2",
    roughness: 0.36,
    clearcoat: 0.4,
    clearcoatRoughness: 0.12,
    sheen: 0.25,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color("#ffffff"),
  }),
  eye: new THREE.MeshPhysicalMaterial({
    color: "#07070a",
    roughness: 0.35,
    specularIntensity: 0.25,
    clearcoat: 0.12,
    clearcoatRoughness: 0.1,
  }),
  ear: new THREE.MeshStandardMaterial({ color: "#2b2d33", roughness: 0.62 }),
  eyeHighlight: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
  hollow: new THREE.MeshBasicMaterial({ color: "#030304" }),
  chrome: new THREE.MeshStandardMaterial({ color: "#c3cad9", metalness: 1, roughness: 0.14 }),
  plastic: new THREE.MeshPhysicalMaterial({
    color: "#1b1c22",
    roughness: 0.42,
    clearcoat: 0.5,
    clearcoatRoughness: 0.25,
  }),
  gloss: new THREE.MeshPhysicalMaterial({
    color: COLORS.ink,
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  }),
  red: new THREE.MeshPhysicalMaterial({
    color: COLORS.red,
    roughness: 0.32,
    clearcoat: 0.8,
    clearcoatRoughness: 0.1,
  }),
};

export const createEnamel = (
  color: THREE.ColorRepresentation,
  options: THREE.MeshPhysicalMaterialParameters = {},
) =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.38,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    ...options,
  });
