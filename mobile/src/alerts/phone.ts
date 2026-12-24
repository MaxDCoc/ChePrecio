import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import * as TaskManager from 'expo-task-manager';
import { useSyncExternalStore } from 'react';
import { AppState, Linking } from 'react-native';
import { favoritesStore } from '@/hooks/useFavorites';
import { placeStore } from '@/hooks/usePlace';
import { createStored } from '@/hooks/useStored';
import { describeDrops, isNew, nextGoodMoment, tell } from '@/lib/alerts';
import { checkPrices, dropsOf, seenStore, sentStore } from './watch';

// Los avisos con la app cerrada. El teléfono la despierta cada tanto, ella
// mira los precios y avisa: no hace falta cuenta ni mandarle nada a nadie.
export type AlertsStatus = 'on' | 'off' | 'blocked';

export const HAS_PHONE_ALERTS = true;

const TASK = 'price-drops';
const CHANNEL = 'price-drops';
// Los precios cambian una vez por día: con mirar cada seis horas alcanza
const EVERY_MINUTES = 6 * 60;

// Lo que eligió la persona. Vacío: todavía no se le ofreció.
const wantsStore = createStored<boolean | null>('phone-alerts', null);

let status: AlertsStatus = 'off';
const listeners = new Set<() => void>();
function setStatus(next: AlertsStatus) {
  if (next === status) return;
  status = next;
  listeners.forEach((listener) => listener());
}
export const useAlertsStatus = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => status,
  );

Notifications.setNotificationHandler({
  handleNotification: () =>
    Promise.resolve({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
});

async function sendDrops() {
  await Promise.all([favoritesStore.ready, placeStore.ready, wantsStore.ready]);
  const ids = favoritesStore.get().map(({ id }) => id);
  if (!wantsStore.get() || ids.length === 0) return;
  const watched = await checkPrices(ids, placeStore.get());
  const drops = dropsOf(watched).filter(
    (drop) => isNew(drop, seenStore.get()) && isNew(drop, sentStore.get()),
  );
  if (drops.length === 0) return;

  const { title, body, url } = describeDrops(drops);
  const date = nextGoodMoment(new Date());
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data: { url } },
    trigger: date
      ? {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date,
          channelId: CHANNEL,
        }
      : { channelId: CHANNEL },
  });
  sentStore.set(tell(sentStore.get(), drops));
}

// Tiene que estar definida apenas se carga la app, también cuando la abre el
// teléfono sin mostrarla
TaskManager.defineTask(TASK, async () => {
  try {
    await sendDrops();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

// Pone todo de acuerdo con lo que eligió la persona y lo que permite el teléfono
async function refresh() {
  await wantsStore.ready;
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  const isOn = granted && wantsStore.get() === true;
  const isRegistered = await TaskManager.isTaskRegisteredAsync(TASK);
  if (isOn && !isRegistered) {
    await BackgroundTask.registerTaskAsync(TASK, {
      minimumInterval: EVERY_MINUTES,
    });
  }
  if (!isOn && isRegistered) await BackgroundTask.unregisterTaskAsync(TASK);
  setStatus(isOn ? 'on' : granted || canAskAgain ? 'off' : 'blocked');
}
const refreshQuietly = () => void refresh().catch(() => {});

export async function turnOnAlerts() {
  // Android pide el permiso recién cuando existe un canal
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Bajó un favorito',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  const { granted, canAskAgain } =
    await Notifications.requestPermissionsAsync();
  wantsStore.set(granted);
  // Si ya dijo que no, solo se puede cambiar en los ajustes del teléfono
  if (!granted && !canAskAgain) await Linking.openSettings();
  await refresh();
}

export async function turnOffAlerts() {
  wantsStore.set(false);
  await refresh();
}

// Al guardar el primer favorito, que es cuando se entiende para qué es
export async function offerAlerts() {
  await wantsStore.ready;
  if (wantsStore.get() !== null) return;
  wantsStore.set(false);
  const { canAskAgain } = await Notifications.getPermissionsAsync();
  if (canAskAgain) await turnOnAlerts();
}

let opened: string | null = null;
function open(response: Notifications.NotificationResponse | null) {
  const request = response?.notification.request;
  const url = request?.content.data?.url;
  // El que abrió la app llega por dos lados
  if (!request || typeof url !== 'string' || request.identifier === opened) {
    return;
  }
  opened = request.identifier;
  router.navigate(url === '/avisos' ? url : (url as `/producto/${string}`));
}

// Se llama con las pantallas ya listas: puede que haya que abrir una
export function startAlerts() {
  refreshQuietly();
  open(Notifications.getLastNotificationResponse());
  const taps = Notifications.addNotificationResponseReceivedListener(open);
  // Puede volver de los ajustes del teléfono
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') refreshQuietly();
  });
  return () => {
    taps.remove();
    subscription.remove();
  };
}
