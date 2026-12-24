import type { UserSettings } from '@/api/types';

export type Key = keyof UserSettings;

type Commit = () => void;

// Una de las cosas que se guardan en la cuenta: cómo se lee y se escribe en
// este dispositivo, y cómo se junta lo que ya había acá con lo de la cuenta.
// "prepare" trae lo que haga falta y devuelve cómo escribirlo, de una vez.
export interface Slot<T = unknown> {
  read: () => T;
  prepare: (value: T) => Commit | Promise<Commit>;
  merge: (here: T, saved: T) => T;
  subscribe: (listener: () => void) => () => void;
}

// Con qué cuenta está unido el dispositivo y qué cambió desde la última vez
export interface Link {
  userId: string;
  pending: Key[];
}

interface Options {
  slots: { [K in Key]-?: Slot<NonNullable<UserSettings[K]>> };
  link: { get: () => Link | null; set: (link: Link | null) => void };
  api: {
    load: () => Promise<UserSettings>;
    save: (changes: UserSettings) => Promise<unknown>;
  };
  // Cuánto espera después de un cambio, para juntar varios en un solo envío
  delay?: number;
}

const isSame = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

// Todo funciona primero en el dispositivo y sin internet. Lo que cambia se
// anota y se manda cuando se puede; de cada cosa vale lo último que se cambió.
export function createSync({ slots, link, api, delay = 1500 }: Options) {
  const all = slots as Record<Key, Slot>;
  const keys = Object.keys(all) as Key[];
  let isWriting = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> | null = null;

  const setPending = (pending: Key[]) => {
    const current = link.get();
    if (current) link.set({ ...current, pending });
  };

  async function apply(key: Key, value: unknown) {
    if (value === undefined || isSame(value, all[key].read())) return;
    const commit = await all[key].prepare(value);
    // Mientras tanto la persona lo pudo cambiar: vale lo suyo
    if (link.get()?.pending.includes(key)) return;
    // Lo que viene de la cuenta no es un cambio para mandar
    isWriting = true;
    commit();
    isWriting = false;
  }

  async function push() {
    const pending = link.get()?.pending ?? [];
    if (pending.length === 0) return;
    const sent = Object.fromEntries(
      pending.map((key) => [key, all[key].read()]),
    ) as UserSettings;
    await api.save(sent);
    // Si cambió de nuevo mientras se mandaba, sigue anotado
    setPending(
      (link.get()?.pending ?? []).filter(
        (key) => !(key in sent) || !isSame(sent[key], all[key].read()),
      ),
    );
  }

  async function run(userId: string) {
    const saved = await api.load();
    const current = link.get();
    if (current?.userId === userId) {
      for (const key of keys) {
        if (!link.get()?.pending.includes(key)) await apply(key, saved[key]);
      }
      return push();
    }
    // La primera vez en este dispositivo se suma lo que ya había. Si lo que hay
    // es de otra cuenta, no se mezcla.
    const isNew = current === null;
    for (const key of keys) {
      const here = all[key].read();
      if (!isNew) await apply(key, saved[key] ?? emptyLike(here));
      else if (saved[key] !== undefined) {
        await apply(key, all[key].merge(here, saved[key]));
      }
    }
    link.set({
      userId,
      pending: isNew
        ? keys.filter((key) => !isSame(all[key].read(), saved[key]))
        : [],
    });
    return push();
  }

  // De a uno por vez: dos juntos se pisarían
  function sync(userId: string): Promise<void> {
    running ??= run(userId).finally(() => (running = null));
    return running;
  }

  // Avisa de cada cambio a "onChange", que decide cuándo mandarlo
  function watch(onChange: () => void): () => void {
    const stops = keys.map((key) =>
      all[key].subscribe(() => {
        const pending = link.get()?.pending;
        if (isWriting || !pending) return;
        if (!pending.includes(key)) setPending([...pending, key]);
        clearTimeout(timer);
        timer = setTimeout(onChange, delay);
      }),
    );
    return () => {
      clearTimeout(timer);
      stops.forEach((stop) => stop());
    };
  }

  return { sync, watch };
}

const emptyLike = (value: unknown) => (Array.isArray(value) ? [] : value);
