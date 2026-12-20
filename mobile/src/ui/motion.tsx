// Small looping animations. All of them stop when the system asks for reduced motion.

import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

const nativeDriver = Platform.OS !== 'web';

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduced)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

function useLoop(duration: number, run = true) {
  const [v] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!run || reduced) return;
    const anim = Animated.loop(Animated.timing(v, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: nativeDriver }));
    anim.start();
    return () => anim.stop();
  }, [v, duration, run, reduced]);
  return v;
}

/** A ring that breathes in and out around its children. */
export function Breathing({ size, color, children, run = true }: { size: number; color: string; children?: ReactNode; run?: boolean }) {
  const t = useLoop(3200, run);
  const scale = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.86, 1.08, 0.86] });
  const opacity = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.25, 0.6, 0.25] });
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: color, opacity, transform: [{ scale }] }} />
      <Animated.View style={{ position: 'absolute', width: size * 0.72, height: size * 0.72, borderRadius: size, backgroundColor: color, opacity: Animated.multiply(opacity, 0.35) }} />
      {children}
    </View>
  );
}

/** A radar sweep: a soft wedge turning round the centre. */
export function Sweep({ size, color, run = true }: { size: number; color: string; run?: boolean }) {
  const t = useLoop(2600, run);
  const rotate = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const r = size / 2;
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, transform: [{ rotate }] }}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="sweep" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={color} stopOpacity={0} />
            <Stop offset="1" stopColor={color} stopOpacity={0.45} />
          </LinearGradient>
        </Defs>
        <Path d={`M${r},${r} L${r},0 A${r},${r} 0 0,1 ${r + r * Math.sin(Math.PI / 3)},${r - r * Math.cos(Math.PI / 3)} Z`} fill="url(#sweep)" />
      </Svg>
    </Animated.View>
  );
}

/** A dot that pings: a fading ring spreading out from it. */
export function Ping({ color, size = 8, style }: { color: string; size?: number; style?: ViewStyle }) {
  const t = useLoop(1600);
  return (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Animated.View
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size,
          backgroundColor: color,
          opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
          transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 2.8] }) }],
        }}
      />
      <View style={{ width: size, height: size, borderRadius: size, backgroundColor: color }} />
    </View>
  );
}

/** Light running round the edge of a card. Put it inside a relatively positioned card. */
export function EdgeGlow({ color, radius = 18, run = true }: { color: string; radius?: number; run?: boolean }) {
  const t = useLoop(3600, run);
  const opacity = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.35, 1, 0.35] });
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', top: -1, left: -1, right: -1, bottom: -1, borderRadius: radius, borderWidth: 1.5, borderColor: color, opacity }}
    />
  );
}

/** Fades and lifts its children in once, on mount. */
export function FadeIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: ViewStyle }) {
  const [v] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) {
      v.setValue(1);
      return;
    }
    Animated.timing(v, { toValue: 1, duration: 380, delay, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver }).start();
  }, [v, delay, reduced]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>{children}</Animated.View>;
}

/** A dot-matrix ring of `count` dots, the first `lit` of them coloured. */
export function DotRing({ size, count = 36, lit, color, dim }: { size: number; count?: number; lit: number; color: string; dim: string }) {
  const r = size / 2 - 4;
  return (
    <Svg width={size} height={size}>
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 - Math.PI / 2;
        return <Circle key={i} cx={size / 2 + r * Math.cos(a)} cy={size / 2 + r * Math.sin(a)} r={2} fill={i < lit ? color : dim} />;
      })}
    </Svg>
  );
}
