import { Redirect, Tabs } from 'expo-router';
import { BookOpen, Calculator, CalendarCheck2, LayoutGrid, Syringe } from 'lucide-react-native';
import { useEffect, useState, type ComponentProps } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/store';
import { tap } from '@/ui/controls';
import { T } from '@/ui/text';
import { space, useTheme } from '@/ui/theme';

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const ICONS = { index: CalendarCheck2, library: BookOpen, protocols: Syringe, calculator: Calculator, more: LayoutGrid } as const;

/** Bottom tabs with a sliding indicator behind the active icon. */
function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [w, setW] = useState(0);
  const [x] = useState(() => new Animated.Value(state.index));
  useEffect(() => {
    Animated.spring(x, { toValue: state.index, useNativeDriver: Platform.OS !== 'web', speed: 20, bounciness: 5 }).start();
  }, [state.index, x]);
  const n = state.routes.length;
  const cell = w / n;
  const pill = 56;
  return (
    <View style={[styles.bar, { backgroundColor: c.surface, borderTopColor: c.border, paddingBottom: Math.max(insets.bottom, space.md) }]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.indicator,
            { width: pill, backgroundColor: c.accentSoft, transform: [{ translateX: x.interpolate({ inputRange: [0, n - 1], outputRange: [cell / 2 - pill / 2, cell * (n - 1) + cell / 2 - pill / 2] }) }] },
          ]}
        />
      ) : null}
      {state.routes.map((route, i) => {
        const on = state.index === i;
        const { options } = descriptors[route.key];
        const Icon = ICONS[route.name as keyof typeof ICONS] ?? LayoutGrid;
        const label = typeof options.title === 'string' ? options.title : route.name;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={label}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!on && !event.defaultPrevented) {
                tap();
                navigateToTab(route.key);
              }
            }}
            style={styles.item}>
            <View style={styles.iconWrap}>
              <Icon size={21} color={on ? c.accent : c.inkFaint} strokeWidth={on ? 2.3 : 2} />
            </View>
            <T variant="micro" tone={on ? 'ink' : 'faint'} style={{ fontSize: 11, marginTop: 4 }}>
              {label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabLayout() {
  const { c } = useTheme();
  const onboarded = useStore((s) => s.settings.onboardedAt);
  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }}>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="library" options={{ title: 'Library' }} />
      <Tabs.Screen name="protocols" options={{ title: 'Protocols' }} />
      <Tabs.Screen name="calculator" options={{ title: 'Calculator' }} />
      <Tabs.Screen name="more" options={{ title: 'More' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm },
  indicator: { position: 'absolute', top: space.sm - 3, height: 32, borderRadius: 10 },
  item: { flex: 1, alignItems: 'center', minHeight: 48 },
  iconWrap: { height: 26, justifyContent: 'center' },
});
