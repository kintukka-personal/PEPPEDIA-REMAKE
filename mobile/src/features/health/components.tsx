import { ChevronRight, Smile, Trash2, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { scaleColor } from '@/ui/charts';
import { Button, tap } from '@/ui/controls';
import { Breathing, Ping, Sweep } from '@/ui/motion';
import { T } from '@/ui/text';
import { radius, space, useTheme } from '@/ui/theme';

import { SCALE_LABELS } from './checkin';

export function TrashButton({ onPress, label }: { onPress: () => void; label: string }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.trash, pressed && { opacity: 0.5 }]}>
      <Trash2 size={17} color={c.inkFaint} />
    </Pressable>
  );
}

/** Inline confirmation in place of a native alert (which doesn't work on web). */
export function ConfirmBar({ message, onCancel, onConfirm, confirmLabel = 'Delete' }: { message: string; onCancel: () => void; onConfirm: () => void; confirmLabel?: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.confirm, { backgroundColor: c.surfaceAlt }]}>
      <T variant="small" style={{ flexGrow: 1, flexBasis: 160, flexShrink: 1 }}>
        {message}
      </T>
      <View style={{ flexDirection: 'row', gap: space.sm, marginLeft: 'auto' }}>
        <Button title="Cancel" kind="ghost" small onPress={onCancel} style={{ paddingHorizontal: space.sm }} />
        <Button title={confirmLabel} kind="danger" small onPress={onConfirm} />
      </View>
    </View>
  );
}

/** Five equal tiles for a 1–5 rating, coloured along the scale. Tapping the current value clears it. */
/** A 1–5 scale as one track: tap or drag along it. The word on the right names the value. */
export function ScalePicker({ value, onChange, label }: { value?: number; onChange: (v: number | undefined) => void; label: string }) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const left = useRef(0);
  const pick = (x: number) => {
    if (!width) return;
    const v = Math.max(1, Math.min(5, Math.round((x / width) * 4) + 1));
    if (v !== value) {
      tap();
      onChange(v);
    }
  };
  const col = value ? scaleColor(c, value) : c.border;
  const pct = value ? ((value - 1) / 4) * 100 : 0;
  return (
    <View style={{ marginBottom: space.lg }}>
      <View style={styles.scaleHead}>
        <T variant="bodyStrong">{label}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <T variant="bodyStrong" style={{ color: value ? col : c.inkFaint }}>
            {value ? SCALE_LABELS[value - 1] : 'Not set'}
          </T>
          {value ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${label}`} hitSlop={8} onPress={() => onChange(undefined)}>
              <X size={14} color={c.inkFaint} />
            </Pressable>
          ) : null}
        </View>
      </View>
      <View
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 1, max: 5, now: value, text: value ? SCALE_LABELS[value - 1] : 'Not set' }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onChange(Math.max(1, Math.min(5, (value ?? 3) + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          left.current = e.nativeEvent.pageX - e.nativeEvent.locationX;
          pick(e.nativeEvent.locationX);
        }}
        onResponderMove={(e) => pick(e.nativeEvent.pageX - left.current)}
        style={styles.track}>
        <View pointerEvents="none" style={[styles.trackBar, { backgroundColor: c.surfaceAlt }]}>
          {value ? <View style={[styles.trackFill, { width: `${pct}%`, backgroundColor: col }]} /> : null}
        </View>
        <View pointerEvents="none" style={styles.ticks}>
          {SCALE_LABELS.map((n, i) => (
            <View key={n} style={[styles.tick, { backgroundColor: value && i + 1 <= value ? col : c.border }]} />
          ))}
        </View>
        {value ? <View pointerEvents="none" style={[styles.thumb, { left: `${pct}%`, backgroundColor: col, borderColor: c.bg }]} /> : null}
      </View>
    </View>
  );
}

/** Read-only 1–5 rating as a row of dots. */
export function ScaleDots({ label, value }: { label: string; value: number }) {
  const { c } = useTheme();
  const n = Math.max(0, Math.min(5, Math.round(value)));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 136 }} accessibilityLabel={`${label} ${n} of 5, ${SCALE_LABELS[n - 1] ?? ''}`}>
      <T variant="small" tone="faint">
        {label}
      </T>
      <View style={{ flexDirection: 'row', gap: 3 }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: i <= n ? scaleColor(c, n) : c.surfaceAlt }} />
        ))}
      </View>
      <T variant="smallStrong" tone="soft">
        {SCALE_LABELS[n - 1] ?? '—'}
      </T>
    </View>
  );
}

/** The cyan check-in call: breathing ring, radar sweep and a ping. Quiet once today's check-in is done. */
export function CheckInCall({ onPress, done, summary, style }: { onPress: () => void; done?: boolean; summary?: string; style?: object }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={done ? 'Edit today’s check-in' : 'Check in for today'}
      onPress={onPress}
      style={({ pressed }) => [styles.call, { backgroundColor: done ? c.surface : c.skySoft, borderColor: done ? c.border : c.sky + '55' }, pressed && { opacity: 0.85 }, style]}>
      {done ? (
        <View style={[styles.callIcon, { backgroundColor: c.skySoft }]}>
          <Smile size={18} color={c.sky} />
        </View>
      ) : (
        <Breathing size={40} color={c.sky}>
          <Sweep size={34} color={c.sky} />
          <Smile size={18} color={c.sky} />
        </Breathing>
      )}
      <View style={{ flex: 1 }}>
        <T variant="bodyStrong" tone={done ? 'ink' : 'sky'}>
          {done ? 'Checked in today' : 'Check in'}
        </T>
        <T variant="small" tone={done ? 'faint' : 'soft'} numberOfLines={1}>
          {summary ?? 'Mood, energy and symptoms in ten seconds'}
        </T>
      </View>
      {done ? <ChevronRight size={18} color={c.inkFaint} /> : <Ping color={c.sky} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  call: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, paddingRight: space.lg, borderRadius: radius.lg, borderWidth: 1 },
  callIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  trash: { padding: 6, borderRadius: radius.sm },
  confirm: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, padding: space.sm, paddingLeft: space.md, borderRadius: radius.md, marginBottom: space.sm },
  scaleHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.sm },
  track: { height: 32, justifyContent: 'center', marginHorizontal: 11 },
  trackBar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  trackFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3 },
  ticks: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between' },
  tick: { width: 6, height: 6, borderRadius: 3 },
  thumb: { position: 'absolute', width: 22, height: 22, marginLeft: -11, borderRadius: 11, borderWidth: 3 },
});
