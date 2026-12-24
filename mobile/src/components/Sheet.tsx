import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Animated, {
  SlideInDown,
  useReducedMotion,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MAX_WIDTH, radius, space, themed } from '@/theme';
import { HeaderButton } from './HeaderButton';
import { Text } from './Text';

interface Props {
  title: string;
  onClose: () => void;
  // Lo que queda fijo abajo
  footer?: ReactNode;
  children: ReactNode;
}

// Un panel que sube desde abajo, sin salir de la pantalla
export function Sheet({ title, onClose, footer, children }: Props) {
  const styles = useStyles();
  const { bottom } = useSafeAreaInsets();
  const isCalm = useReducedMotion();
  return (
    <Modal
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView behavior="padding" style={base.screen}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
          style={[StyleSheet.absoluteFill, styles.veil]}
          onPress={onClose}
        />
        <Animated.View
          entering={isCalm ? undefined : SlideInDown.duration(240)}
          style={styles.panel}
        >
          <View style={base.head}>
            <Text
              variant="heading"
              accessibilityRole="header"
              style={base.title}
            >
              {title}
            </Text>
            <HeaderButton icon="close" label="Cerrar" onPress={onClose} />
          </View>
          <ScrollView
            style={base.scroll}
            contentContainerStyle={base.content}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          <View
            style={[
              footer ? styles.footer : null,
              { paddingBottom: Math.max(bottom, space.m) },
            ]}
          >
            {footer}
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const base = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'flex-end' },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: space.l,
    paddingRight: space.s,
    paddingTop: space.s,
  },
  title: { flex: 1 },
  scroll: { flexGrow: 0 },
  content: { paddingHorizontal: space.l, paddingBottom: space.m },
});

const useStyles = themed((colors) => ({
  veil: { backgroundColor: colors.veil },
  panel: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    maxHeight: '82%',
    alignSelf: 'center',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: colors.bg,
  },
  footer: {
    flexDirection: 'row',
    gap: space.m,
    paddingHorizontal: space.l,
    paddingTop: space.m,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
}));
