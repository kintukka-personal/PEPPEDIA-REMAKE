import { router } from 'expo-router';
import { Activity, BookOpenCheck, Lock, Syringe } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { COMPOUNDS } from '@/data/library';
import { useStore } from '@/store';
import { importData } from '@/store/backup';
import { buildSample } from '@/store/sample';
import { PROTOCOL_TEMPLATES } from '@/data/protocols';
import { Button, TextAction } from '@/ui/controls';
import { HStack, Screen } from '@/ui/layout';
import { T } from '@/ui/text';
import { DotRing, FadeIn } from '@/ui/motion';
import { space, useTheme } from '@/ui/theme';

export default function Onboarding() {
  const { c } = useTheme();
  const update = useStore((s) => s.updateSettings);

  const finish = async (sample: boolean) => {
    const onboardedAt = new Date().toISOString();
    if (sample) {
      const data = buildSample();
      await importData({ ...data, settings: { ...data.settings, onboardedAt } });
    } else update({ onboardedAt });
    router.replace('/');
  };

  const points = [
    { Icon: BookOpenCheck, color: c.accent, title: 'The whole picture', body: `${COMPOUNDS.length} compounds and ${PROTOCOL_TEMPLATES.length} protocols, each labelled by source.` },
    { Icon: Syringe, color: c.violet, title: 'A precise log', body: 'Titration, reminders, vial maths, estimated levels and site rotation.' },
    { Icon: Activity, color: c.positive, title: 'Google Fit, connected', body: 'Steps, workouts, sleep, heart rate and weight through Health Connect.' },
    { Icon: Lock, color: c.sky, title: 'Yours alone', body: 'No account. Records stay on this phone, with snapshots and export.' },
  ];

  return (
    <Screen>
      <FadeIn>
        <View style={styles.hero}>
          <DotRing size={132} count={40} lit={28} color={c.accent} dim={c.border} />
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            <View style={[styles.logo, { backgroundColor: c.accent, shadowColor: c.accent }]}>
              <T variant="title" style={{ color: c.accentInk, fontSize: 28, lineHeight: 32 }}>
                T
              </T>
            </View>
          </View>
        </View>
        <T variant="display" center>
          Welcome to Titra
        </T>
        <T tone="soft" center style={{ marginTop: space.sm, marginBottom: space.xxl, fontSize: 17, lineHeight: 25 }}>
          Every protocol worth knowing, and a log that never loses your history.
        </T>
      </FadeIn>

      {points.map(({ Icon, color, title, body }, i) => (
        <FadeIn key={title} delay={120 + i * 70}>
          <HStack gap={space.md} style={{ alignItems: 'flex-start', marginBottom: space.lg }}>
            <View style={[styles.icon, { backgroundColor: color + '22' }]}>
              <Icon size={20} color={color} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">{title}</T>
              <T tone="soft">{body}</T>
            </View>
          </HStack>
        </FadeIn>
      ))}

      <View style={{ height: space.lg }} />
      <Button title="Start with an empty log" onPress={() => finish(false)} />
      <TextAction title="Explore with sample data" onPress={() => finish(true)} style={{ marginTop: space.xs }} />
      <T variant="small" tone="faint" center>
        Tirzepatide, TRT with hCG and a repair blend. Clear it in Settings.
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { width: 132, height: 132, alignSelf: 'center', marginTop: space.xl, marginBottom: space.xl },
  center: { alignItems: 'center', justifyContent: 'center' },
  logo: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.4, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } },
  icon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
