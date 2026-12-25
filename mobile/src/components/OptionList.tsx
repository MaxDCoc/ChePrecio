import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { fold } from '@/lib/format';
import { tick } from '@/lib/haptics';
import { fonts, radius, space, TOUCH, useColors, useIsWide } from '@/theme';
import { Field } from './Field';
import { Icon } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

export interface Option<T> {
  id: T;
  label: string;
  // Un renglón más chico, debajo
  detail?: string;
  picture?: ReactNode;
}

interface Props<T> {
  options: Option<T>[];
  isSelected: (id: T) => boolean;
  onToggle: (id: T) => void;
  // Se puede elegir más de una
  isMulti?: boolean;
  // Con muchas, un buscador: "Buscá una marca"
  searchLabel?: string;
  // Cuántas se ven antes de tocar "Ver más"
  first?: number;
  // Qué decir si no hay ninguna
  empty?: string;
}

const MANY = 12;

// Una lista de opciones para tildar
export function OptionList<T extends string | number>({
  options,
  isSelected,
  onToggle,
  isMulti,
  searchLabel,
  first = Infinity,
  empty = 'No hay ninguna que se llame así.',
}: Props<T>) {
  const colors = useColors();
  const isWide = useIsWide();
  const [text, setText] = useState('');
  const [showAll, setShowAll] = useState(false);
  const found = text
    ? options.filter(({ label }) => fold(label).includes(fold(text)))
    : options;
  const shown = showAll || text ? found : found.slice(0, first);
  const hasSearch =
    searchLabel && options.length > MANY && (showAll || first === Infinity);
  return (
    <View accessibilityRole={isMulti ? undefined : 'radiogroup'}>
      {hasSearch && (
        <View style={styles.search}>
          <Field
            icon="magnify"
            label={searchLabel}
            value={text}
            onChangeText={setText}
            onClear={() => setText('')}
          />
        </View>
      )}
      {shown.map(({ id, label, detail, picture }) => {
        const isOn = isSelected(id);
        return (
          <Press
            key={id}
            accessibilityRole={isMulti ? 'checkbox' : 'radio'}
            aria-checked={isOn}
            accessibilityLabel={detail ? `${label}, ${detail}` : label}
            depth={0.985}
            style={[
              styles.option,
              { minHeight: isWide ? 38 : TOUCH },
              isOn && { backgroundColor: colors.card },
            ]}
            onPress={() => {
              tick();
              onToggle(id);
            }}
          >
            {picture}
            <View style={[styles.label, detail ? styles.twoLines : null]}>
              <Text
                style={[
                  isWide && styles.compact,
                  isOn && { fontFamily: fonts.textBold },
                ]}
              >
                {label}
              </Text>
              {detail && <Text variant="small">{detail}</Text>}
            </View>
            <Icon
              name={
                isMulti
                  ? isOn
                    ? 'checkbox-marked'
                    : 'checkbox-blank-outline'
                  : isOn
                    ? 'radiobox-marked'
                    : 'radiobox-blank'
              }
              size={22}
              color={isOn ? 'ink' : 'soft'}
            />
          </Press>
        );
      })}
      {shown.length === 0 && (
        <Text color="soft" style={styles.none}>
          {empty}
        </Text>
      )}
      {!text && options.length > first && (
        <Press
          style={styles.more}
          accessibilityRole="button"
          onPress={() => setShowAll(!showAll)}
        >
          <Text
            variant="strong"
            style={[styles.moreLabel, { borderBottomColor: colors.sun }]}
          >
            {showAll ? 'Ver menos' : `Ver ${options.length - first} más`}
          </Text>
        </Press>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  search: { marginBottom: space.s },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.s,
    borderRadius: radius.s,
  },
  label: { flex: 1 },
  twoLines: { paddingVertical: 6 },
  compact: { fontSize: 15, lineHeight: 19 },
  none: { paddingVertical: space.m },
  more: {
    minHeight: 44,
    justifyContent: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: space.s,
  },
  moreLabel: { fontSize: 14.5, lineHeight: 20, borderBottomWidth: 2 },
});
