import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { StyleSheet } from 'react-native';
import { TabBar, TABS } from '@/components/TabBar';
import { useIsWide } from '@/theme';

export default function TabsLayout() {
  const isWide = useIsWide();
  return (
    <Tabs style={styles.tabs}>
      <TabSlot style={styles.screen} />
      {/* En la compu, el menú está arriba */}
      {!isWide && <TabBar />}
      <TabList style={styles.hidden}>
        {TABS.map(({ name, href }) => (
          <TabTrigger key={name} name={name} href={href} />
        ))}
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabs: { flex: 1 },
  // Le deja su lugar al menú: solo, ocuparía el alto de todo su contenido
  screen: { flex: 1, minHeight: 0 },
  // Solo dice qué pantallas hay: el menú que se ve es TabBar
  hidden: { display: 'none' },
});
