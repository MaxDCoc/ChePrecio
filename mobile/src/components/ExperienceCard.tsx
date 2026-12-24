import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { experienceQuery } from '@/api/queries';
import type { ProductDetail } from '@/api/types';
import { describeExperience } from '@/lib/items';
import { space } from '@/theme';
import { Button } from './Button';
import { Card } from './Card';
import { Text } from './Text';

// Lo que contó la gente de esa marca, y la invitación a contarlo
export function ExperienceCard({ product }: { product: ProductDetail }) {
  const { data } = useQuery(experienceQuery(product.id));
  const text = data && product.brand && describeExperience(data, product.brand);
  return (
    <Card style={styles.card}>
      <Text variant="heading" accessibilityRole="header">
        {text ? 'Lo que cuenta la gente' : '¿Tenés o tuviste uno?'}
      </Text>
      <Text color={text ? 'ink' : 'soft'}>
        {text ??
          'Contá cuánto te duró: con lo que cuentan todos se sabe qué marcas duran de verdad.'}
      </Text>
      <Button
        kind="quiet"
        icon="calendar-clock"
        label="Contar cuánto me duró"
        onPress={() =>
          router.push({
            pathname: '/cosas/[id]',
            params: { id: 'nueva', producto: product.id },
          })
        }
      />
    </Card>
  );
}

const styles = StyleSheet.create({ card: { gap: space.m } });
