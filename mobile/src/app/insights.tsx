import { router } from 'expo-router';
import { ChevronRight, CircleCheck, Info, Lightbulb, TriangleAlert } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { buildInsights, type Insight, type InsightTone } from '@/domain/insights';
import { useNow } from '@/lib/hooks';
import { useStore } from '@/store';
import { RangeTabs } from '@/ui/controls';
import { Badge, EmptyState } from '@/ui/feedback';
import { Card, HStack, Screen } from '@/ui/layout';
import { T } from '@/ui/text';
import { radius, space, useTheme, type Palette } from '@/ui/theme';

type Window = '14' | '30' | '90';

function toneStyle(c: Palette, tone: InsightTone) {
  switch (tone) {
    case 'attention':
      return { fg: c.warn, bg: c.warnSoft, Icon: TriangleAlert };
    case 'positive':
      return { fg: c.positive, bg: c.positiveSoft, Icon: CircleCheck };
    default:
      return { fg: c.inkSoft, bg: c.surfaceAlt, Icon: Info };
  }
}

export default function InsightsScreen() {
  const { c } = useTheme();
  const protocols = useStore((s) => s.protocols);
  const logs = useStore((s) => s.logs);
  const inventory = useStore((s) => s.inventory);
  const vitals = useStore((s) => s.vitals);
  const journal = useStore((s) => s.journal);
  const labs = useStore((s) => s.labs);
  const workouts = useStore((s) => s.workouts);
  const sex = useStore((s) => s.settings.sex);
  const weightUnit = useStore((s) => s.settings.weightUnit);
  const now = useNow();
  const [windowDays, setWindowDays] = useState<Window>('14');

  const insights = useMemo(
    () => buildInsights({ protocols, logs, inventory, vitals, journal, labs, workouts, weightUnit, sex, now, windowDays: Number(windowDays) }),
    [protocols, logs, inventory, vitals, journal, labs, workouts, weightUnit, sex, now, windowDays],
  );

  const attention = insights.filter((i) => i.tone === 'attention').length;
  const good = insights.filter((i) => i.tone === 'positive').length;

  const card = (i: Insight) => {
    const t = toneStyle(c, i.tone);
    const href = i.href;
    return (
      <Card key={i.id} onPress={href ? () => router.push(href) : undefined} style={styles.card}>
        <HStack gap={space.md} style={{ alignItems: 'flex-start' }}>
          <View style={[styles.icon, { backgroundColor: t.bg }]}>
            <t.Icon size={16} color={t.fg} />
          </View>
          <View style={{ flex: 1 }}>
            <T variant="bodyStrong">{i.title}</T>
            <T variant="small" tone="soft" style={{ marginTop: 2 }}>
              {i.body}
            </T>
          </View>
          {href ? <ChevronRight size={18} color={c.inkFaint} style={{ marginTop: 6 }} /> : null}
        </HStack>
      </Card>
    );
  };

  return (
    <Screen back title="Insights">
      <RangeTabs
        value={windowDays}
        onChange={setWindowDays}
        options={[
          { value: '14', label: '14D' },
          { value: '30', label: '30D' },
          { value: '90', label: '90D' },
        ]}
        style={{ marginBottom: space.md }}
      />
      {insights.length ? (
        <HStack gap={space.lg} style={{ marginBottom: space.xl }}>
          {attention ? <Badge label={`${attention} to look at`} tone="warn" /> : null}
          {good ? <Badge label={`${good} going well`} tone="positive" /> : null}
          {insights.length - attention - good ? <Badge label={`${insights.length - attention - good} to note`} /> : null}
        </HStack>
      ) : null}

      {insights.length === 0 ? (
        <EmptyState icon={<Lightbulb size={22} color={c.accent} />} title="Nothing to show yet" body="Insights appear as you log doses, vitals, check-ins and lab results." />
      ) : (
        insights.map(card)
      )}
      <T variant="small" tone="faint" center style={{ marginTop: space.lg }}>
        Timing and trends from your records, not causes
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: space.md },
  icon: { width: 32, height: 32, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
});
