import { StyleSheet, View } from 'react-native';
import { space } from '@/theme';
import { Text } from './Text';

export interface Part {
  title: string;
  // Cada texto es un párrafo
  text: string[];
}

// Un texto largo, con sus títulos
export function Reading({ parts }: { parts: Part[] }) {
  return parts.map(({ title, text }) => (
    <View key={title} style={styles.part}>
      <Text variant="heading" accessibilityRole="header">
        {title}
      </Text>
      {text.map((paragraph) => (
        <Text key={paragraph}>{paragraph}</Text>
      ))}
    </View>
  ));
}

const styles = StyleSheet.create({ part: { gap: space.s } });
