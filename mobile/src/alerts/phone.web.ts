// En la compu no hay avisos con la app cerrada: se ven en la campana al abrirla
export type AlertsStatus = 'on' | 'off' | 'blocked';

export const HAS_PHONE_ALERTS = false;
export const useAlertsStatus = (): AlertsStatus => 'off';
export const startAlerts = () => () => {};
export const offerAlerts = () => Promise.resolve();
export const turnOnAlerts = () => Promise.resolve();
export const turnOffAlerts = () => Promise.resolve();
