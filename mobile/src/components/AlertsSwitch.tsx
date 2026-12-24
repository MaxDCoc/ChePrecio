import {
  type AlertsStatus,
  HAS_PHONE_ALERTS,
  turnOffAlerts,
  turnOnAlerts,
  useAlertsStatus,
} from '@/alerts/phone';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';
import { Card } from './Card';
import { MenuRow } from './MenuRow';
import { Switch } from './Switch';

const DETAILS: Record<AlertsStatus, string> = {
  on: 'Te avisamos aunque la app esté cerrada',
  off: 'Prendelo y te avisamos aunque la app esté cerrada',
  blocked: 'El teléfono no nos deja. Tocá para cambiarlo en los ajustes',
};

// Los avisos con la app cerrada, en los teléfonos
export function AlertsSwitch() {
  const status = useAlertsStatus();
  if (!HAS_PHONE_ALERTS) return null;
  const isOn = status === 'on';
  return (
    <Card style={{ paddingVertical: space.xs }}>
      <MenuRow
        isFirst
        icon="cellphone-message"
        title="Avisos en el teléfono"
        detail={DETAILS[status]}
        isOn={isOn}
        end={<Switch isOn={isOn} />}
        onPress={() => {
          tick();
          void (isOn ? turnOffAlerts() : turnOnAlerts()).catch(() => {});
        }}
      />
    </Card>
  );
}
