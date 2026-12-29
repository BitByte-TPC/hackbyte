/** Builds each scene the first time it is needed, and keeps it. */
import { state } from "../state";
import type { Host, SceneId, SceneModule } from "../types";
import { createBoot } from "./boot";
import { createClawMachine } from "./claw";
import { createCrew } from "./crew";
import { createHours } from "./hours";
import { createLid } from "./lid";
import { createMenu } from "./menu";
import { createOuija } from "./ouija";
import { createOut } from "./out";
import { createPhotos } from "./photos";
import { createRoom } from "./room";
import { createSwarm } from "./swarm";

export interface Scenes {
  boot: ReturnType<typeof createBoot>;
  room: ReturnType<typeof createRoom>;
  swarm: ReturnType<typeof createSwarm>;
  hours: ReturnType<typeof createHours>;
  claw: ReturnType<typeof createClawMachine>;
  lid: ReturnType<typeof createLid>;
  ouija: ReturnType<typeof createOuija>;
  out: ReturnType<typeof createOut>;
  crew: ReturnType<typeof createCrew>;
  photos: ReturnType<typeof createPhotos>;
  menu: ReturnType<typeof createMenu>;
}

let host: Host;

const factories: { [Id in SceneId]: () => Scenes[Id] } = {
  boot: () => createBoot(host, () => (state.isReady ? getScene("room") : null)),
  room: createRoom,
  swarm: createSwarm,
  hours: createHours,
  claw: createClawMachine,
  lid: createLid,
  ouija: createOuija,
  out: createOut,
  crew: () => createCrew(host),
  photos: createPhotos,
  menu: () => createMenu(host),
};

const built: Partial<Scenes> = {};

export function connectHost(value: Host) {
  host = value;
}

export function getScene<Id extends SceneId>(id: Id): Scenes[Id] {
  const existing = built[id];
  if (existing) {
    return existing;
  }
  const scene = factories[id]();
  built[id] = scene;
  return scene;
}

export const getBuiltScenes = (): SceneModule[] => Object.values(built);
