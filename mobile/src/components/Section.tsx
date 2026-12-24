import { type Href, router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { type Colors, space, useColors } from '@/theme';
import { Press } from './Press';
import { Text } from './Text';

export function SectionTitle({
  title,
  link,
  color = 'ink',
}: {
  title: string;
  link?: { label: string; href: Href };
  color?: keyof Colors;
}) {
  const colors = useColors();
  return (
    <View style={styles.head}>
      <Text
        variant="heading"
        color={color}
        accessibilityRole="header"
        style={styles.title}
      >
        {title}
      </Text>
      {link && (
        <Press
          accessibilityRole="link"
          accessibilityLabel={`${link.label}: ${title}`}
          style={styles.link}
          onPress={() => router.navigate(link.href)}
        >
          <Text
            variant="strong"
            color={color}
            style={[styles.label, { borderBottomColor: colors.sun }]}
          >
            {link.label}
          </Text>
        </Press>
      )}
    </View>
  );
}

export function Section({
  children,
  ...head
}: Parameters<typeof SectionTitle>[0] & { children: ReactNode }) {
  return (
    <View style={styles.section}>
      <SectionTitle {...head} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: space.xl },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.m,
    paddingHorizontal: space.l,
    paddingBottom: 6,
  },
  title: { flexShrink: 1 },
  link: { minHeight: 44, justifyContent: 'center' },
  label: { fontSize: 14.5, borderBottomWidth: 2, lineHeight: 20 },
});
