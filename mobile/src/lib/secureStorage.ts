import * as SecureStore from 'expo-secure-store';

// El llavero del teléfono, que guarda cifrado. Cada dato entra de a 2 KB, y una
// sesión puede ocupar más: va en partes. Primero se escriben las nuevas y recién
// después se cambia cuál vale: si se corta a la mitad, queda la anterior.
const SIZE = 1800;

interface Head {
  turn: number;
  parts: number;
}

async function readHead(key: string): Promise<Head | null> {
  const [turn, parts] = ((await SecureStore.getItemAsync(key)) ?? '').split(
    ':',
  );
  return parts ? { turn: Number(turn), parts: Number(parts) } : null;
}

const partKey = (key: string, turn: number, i: number) => `${key}.${turn}.${i}`;

async function removeParts(key: string, { turn, parts }: Head) {
  for (let i = 0; i < parts; i++) {
    await SecureStore.deleteItemAsync(partKey(key, turn, i));
  }
}

export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    const head = await readHead(key);
    if (!head) return null;
    const parts = await Promise.all(
      Array.from({ length: head.parts }, (_, i) =>
        SecureStore.getItemAsync(partKey(key, head.turn, i)),
      ),
    );
    return parts.includes(null) ? null : parts.join('');
  },
  async setItem(key: string, value: string): Promise<void> {
    const old = await readHead(key);
    const turn = old ? 1 - old.turn : 0;
    const parts = value.match(new RegExp(`[^]{1,${SIZE}}`, 'g')) ?? [];
    for (const [i, part] of parts.entries()) {
      await SecureStore.setItemAsync(partKey(key, turn, i), part);
    }
    await SecureStore.setItemAsync(key, `${turn}:${parts.length}`);
    if (old) await removeParts(key, old);
  },
  async removeItem(key: string): Promise<void> {
    const old = await readHead(key);
    await SecureStore.deleteItemAsync(key);
    if (old) await removeParts(key, old);
  },
};
