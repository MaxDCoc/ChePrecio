import type { UserSettings } from '@/api/types';
import { createSync, type Link, type Slot } from '../sync';

// Un dispositivo de mentira, con sus datos en la memoria
function createDevice(cloud: { data: UserSettings; isDown?: boolean }) {
  const values: Record<string, unknown> = {
    payments: [],
    interests: [],
    favorites: [],
    basket: [],
    appearance: { mode: 'auto', light: 'claro', dark: 'oscuro' },
  };
  const listeners = new Map<string, () => void>();
  let onPrepare: (() => void) | undefined;
  const slot = (key: string, merge: Slot['merge']) => ({
    read: () => values[key],
    prepare: async (value: unknown) => {
      await onPrepare?.();
      return () => {
        values[key] = value;
        listeners.get(key)?.();
      };
    },
    merge,
    subscribe: (listener: () => void) => {
      listeners.set(key, listener);
      return () => void listeners.delete(key);
    },
  });
  const union = (a: unknown, b: unknown) => [
    ...new Set([...(b as unknown[]), ...(a as unknown[])]),
  ];
  let link: Link | null = null;
  const saves: UserSettings[] = [];
  const engine = createSync({
    slots: {
      payments: slot('payments', union),
      interests: slot('interests', union),
      favorites: slot('favorites', union),
      basket: slot('basket', union),
      appearance: slot('appearance', (_, saved) => saved),
    } as never,
    link: { get: () => link, set: (next) => (link = next) },
    api: {
      load: async () => {
        if (cloud.isDown) throw new Error('sin internet');
        return cloud.data;
      },
      save: async (changes) => {
        if (cloud.isDown) throw new Error('sin internet');
        saves.push(changes);
        cloud.data = { ...cloud.data, ...changes };
      },
    },
    delay: 0,
  });
  return {
    ...engine,
    values,
    saves,
    getLink: () => link,
    beforeWriting: (action: () => void) => (onPrepare = action),
    change: (key: string, value: unknown) => {
      values[key] = value;
      listeners.get(key)?.();
    },
  };
}

test('al crear la cuenta se guarda lo que ya había en el teléfono', async () => {
  const cloud = { data: {} as UserSettings };
  const phone = createDevice(cloud);
  phone.values.payments = ['MODO'];
  await phone.sync('ana');
  expect(cloud.data.payments).toEqual(['MODO']);
  expect(phone.getLink()).toEqual({ userId: 'ana', pending: [] });
});

test('en un dispositivo nuevo suma lo de los dos lados', async () => {
  const cloud = {
    data: { payments: ['MODO'], interests: ['bebes'] } as UserSettings,
  };
  const pc = createDevice(cloud);
  pc.values.payments = ['Banco Nación'];
  await pc.sync('ana');
  expect(pc.values.payments).toEqual(['MODO', 'Banco Nación']);
  expect(pc.values.interests).toEqual(['bebes']);
  expect(cloud.data.payments).toEqual(['MODO', 'Banco Nación']);
  // Lo que ya estaba igual en la cuenta no se manda de nuevo
  expect(pc.saves[0]).not.toHaveProperty('interests');
});

test('un cambio de otro dispositivo llega, también si borró algo', async () => {
  const cloud = { data: { payments: ['MODO', 'BICA'] } as UserSettings };
  const phone = createDevice(cloud);
  await phone.sync('ana');
  cloud.data = { ...cloud.data, payments: ['MODO'] };
  await phone.sync('ana');
  expect(phone.values.payments).toEqual(['MODO']);
});

test('lo que se cambia sin internet se manda después, sin pisar lo demás', async () => {
  const cloud: { data: UserSettings; isDown?: boolean } = { data: {} };
  const phone = createDevice(cloud);
  await phone.sync('ana');
  const stop = phone.watch(() => {});

  cloud.isDown = true;
  phone.change('payments', ['MODO']);
  await expect(phone.sync('ana')).rejects.toThrow('sin internet');
  expect(phone.getLink()?.pending).toEqual(['payments']);

  // Mientras tanto, desde la compu eligió qué quiere ver
  cloud.isDown = false;
  cloud.data = { ...cloud.data, interests: ['ropa'] };
  await phone.sync('ana');
  expect(cloud.data.payments).toEqual(['MODO']);
  expect(phone.values.interests).toEqual(['ropa']);
  expect(phone.getLink()?.pending).toEqual([]);
  stop();
});

test('lo que llega de la cuenta no se toma como un cambio propio', async () => {
  const cloud = { data: {} as UserSettings };
  const phone = createDevice(cloud);
  await phone.sync('ana');
  const onChange = jest.fn();
  const stop = phone.watch(onChange);
  cloud.data = { ...cloud.data, payments: ['MODO'] };
  await phone.sync('ana');
  expect(phone.getLink()?.pending).toEqual([]);
  expect(onChange).not.toHaveBeenCalled();
  stop();
});

test('si la persona cambia algo mientras llega lo de la cuenta, vale lo suyo', async () => {
  const cloud = { data: {} as UserSettings };
  const phone = createDevice(cloud);
  await phone.sync('ana');
  const stop = phone.watch(() => {});
  cloud.data = { payments: ['MODO'] };
  phone.beforeWriting(() => phone.change('payments', ['BICA']));
  await phone.sync('ana');
  expect(phone.values.payments).toEqual(['BICA']);
  expect(cloud.data.payments).toEqual(['BICA']);
  stop();
});

test('lo de una cuenta no se mezcla con lo de otra', async () => {
  const cloud = { data: { payments: ['MODO'] } as UserSettings };
  const phone = createDevice(cloud);
  await phone.sync('ana');
  const other = { interests: ['ropa'] } as UserSettings;
  cloud.data = other;
  await phone.sync('leo');
  expect(phone.values.payments).toEqual([]);
  expect(phone.values.interests).toEqual(['ropa']);
  expect(cloud.data).toEqual(other);
});
