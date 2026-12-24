import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import type { ListedProduct } from '@/api/types';
import { favoritesStore } from '@/hooks/useFavorites';
import { placeStore } from '@/hooks/usePlace';
import { offerAlerts, turnOffAlerts, turnOnAlerts } from '../phone';
import { checkPrices, dropsOf, seenStore } from '../watch';

// Un teléfono de mentira: guarda en la memoria, y contesta los permisos
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: () => Promise.resolve(null),
  setItem: () => Promise.resolve(),
}));
jest.mock('expo-router', () => ({ router: { navigate: jest.fn() } }));
jest.mock('expo-task-manager', () => ({
  defineTask: jest.fn(),
  isTaskRegisteredAsync: jest.fn(),
}));
jest.mock('expo-background-task', () => ({
  BackgroundTaskResult: { Success: 1, Failed: 2 },
  registerTaskAsync: jest.fn(),
  unregisterTaskAsync: jest.fn(),
}));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
}));

const defined = jest.mocked(TaskManager.defineTask).mock.calls[0];
// Lo que hace el teléfono cuando despierta a la app
const wakeUp = () => (defined[1] as () => Promise<number>)();
const sent = jest.mocked(Notifications.scheduleNotificationAsync);
const { getPermissionsAsync, requestPermissionsAsync } =
  jest.mocked(Notifications);

let isRegistered = false;
let price: number | null = 500000;
let isDown = false;

const allow = (granted: boolean, canAskAgain = true) => {
  const answer = { granted, canAskAgain } as never;
  getPermissionsAsync.mockResolvedValue(answer);
  requestPermissionsAsync.mockResolvedValue(answer);
};

beforeAll(() => {
  jest.useFakeTimers({
    now: new Date(2026, 11, 24, 15),
    doNotFake: ['nextTick', 'setImmediate'],
  });
  jest
    .mocked(TaskManager.isTaskRegisteredAsync)
    .mockImplementation(() => Promise.resolve(isRegistered));
  jest.mocked(BackgroundTask.registerTaskAsync).mockImplementation(() => {
    isRegistered = true;
    return Promise.resolve();
  });
  jest.mocked(BackgroundTask.unregisterTaskAsync).mockImplementation(() => {
    isRegistered = false;
    return Promise.resolve();
  });
  globalThis.fetch = jest.fn(() => {
    if (isDown) return Promise.reject(new TypeError('Sin internet'));
    const product: ListedProduct = {
      id: '1',
      name: 'Yerba Playadito 1 kg',
      brand: null,
      imageUrl: null,
      places: 3,
      cents: 1,
      here:
        price === null
          ? null
          : { cents: price, chain: 'Coto', isOnline: true, km: null },
    };
    return Promise.resolve(
      new Response(JSON.stringify([product]), {
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  }) as never;
});

beforeEach(() => sent.mockClear());

const save = () =>
  favoritesStore.set([
    {
      id: '1',
      name: 'Yerba',
      brand: null,
      imageUrl: null,
      places: 3,
      cents: 1,
      savedAt: '2026-12-01',
    },
  ]);

it('ofrece los avisos una sola vez, con el primer favorito', async () => {
  allow(false);
  await offerAlerts();
  expect(requestPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(isRegistered).toBe(false);
  // Dijo que no: no se insiste
  await offerAlerts();
  expect(requestPermissionsAsync).toHaveBeenCalledTimes(1);
});

it('con los avisos apagados no manda nada', async () => {
  save();
  await wakeUp();
  price = 400000;
  await wakeUp();
  expect(sent).not.toHaveBeenCalled();
});

it('avisa una vez cuando baja, y otra si baja más', async () => {
  allow(true);
  await turnOnAlerts();
  expect(isRegistered).toBe(true);

  price = 600000;
  await wakeUp();
  expect(sent).not.toHaveBeenCalled();
  price = 480000;
  expect(await wakeUp()).toBe(BackgroundTask.BackgroundTaskResult.Success);
  expect(sent).toHaveBeenCalledTimes(1);
  expect(sent.mock.calls[0][0]).toMatchObject({
    content: {
      // El número no se separa de su unidad
      title: 'Bajó 20%: Yerba Playadito 1\u00a0kg',
      data: { url: '/producto/1' },
    },
    trigger: { channelId: 'price-drops' },
  });
  await wakeUp();
  expect(sent).toHaveBeenCalledTimes(1);
  price = 300000;
  await wakeUp();
  expect(sent).toHaveBeenCalledTimes(2);
});

it('no avisa de lo que ya se vio en la app', async () => {
  price = 250000;
  const drops = dropsOf(await checkPrices(['1'], placeStore.get()));
  seenStore.set(Object.fromEntries(drops.map(({ id, cents }) => [id, cents])));
  await wakeUp();
  expect(sent).not.toHaveBeenCalled();
});

it('de madrugada lo deja para las 9', async () => {
  jest.setSystemTime(new Date(2026, 11, 25, 4));
  price = 200000;
  await wakeUp();
  expect(sent.mock.calls[0][0].trigger).toMatchObject({
    type: 'date',
    date: new Date(2026, 11, 25, 9),
  });
});

it('sin internet le dice al teléfono que no pudo', async () => {
  isDown = true;
  expect(await wakeUp()).toBe(BackgroundTask.BackgroundTaskResult.Failed);
  isDown = false;
});

it('al apagarlos, el teléfono deja de despertar a la app', async () => {
  await turnOffAlerts();
  expect(isRegistered).toBe(false);
});
