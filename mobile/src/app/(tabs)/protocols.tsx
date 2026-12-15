import { router } from 'expo-router';
import { CheckCircle2, History, PauseCircle, PlayCircle, Plus, Syringe } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ROUTE_SHORT } from '@/data/library';
import { forecast } from '@/domain/inventory';
import type { Protocol } from '@/domain/model';
import { describeSchedule, doseOn, nextDose, titrationStepOn } from '@/domain/schedule';
import { formatAmount } from '@/domain/units';
import { whenLabel } from '@/lib/format';
import { useNow } from '@/lib/hooks';
import { useStore } from '@/store';
import { Button, SectionTabs, TextAction } from '@/ui/controls';
import { EmptyState } from '@/ui/feedback';
import { Card, HStack, IconButton, Screen } from '@/ui/layout';
import { FadeIn } from '@/ui/motion';
import { T } from '@/ui/text';
import { space, useTheme } from '@/ui/theme';

type Tab = Protocol['status'];

export default function ProtocolsScreen() {
  const { c } = useTheme();
  const protocols = useStore((s) => s.protocols);
  const inventory = useStore((s) => s.inventory);
  const now = useNow();
  const [tab, setTab] = useState<Tab>('active');

  const groups = useMemo(() => {
    const by = (status: Protocol['status']) => protocols.filter((p) => p.status === status).sort((a, b) => a.name.localeCompare(b.name));
    return { active: by('active'), paused: by('paused'), completed: by('completed') };
  }, [protocols]);

  const card = (p: Protocol, i: number) => {
    const dose = doseOn(p, now);
    const step = titrationStepOn(p, now);
    const inv = p.inventoryId ? inventory.find((x) => x.id === p.inventoryId) : undefined;
    const f = inv ? forecast(inv, protocols.filter((x) => x.inventoryId === inv.id && x.status === 'active'), now) : null;
    const low = f?.daysLeft !== null && f?.daysLeft !== undefined && f.daysLeft <= 14;
    return (
      <FadeIn key={p.id} delay={i * 40}>
        <Card onPress={() => router.push(`/protocol/${p.id}`)} style={{ marginBottom: space.md }}>
          <HStack gap={space.md} style={{ alignItems: 'flex-start' }}>
            <View style={[styles.icon, { backgroundColor: p.color + '24' }]}>
              <Syringe size={20} color={p.color} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="heading" numberOfLines={1}>
                {p.name}
              </T>
              <T variant="small" tone="soft">
                {formatAmount(dose, true)} · {ROUTE_SHORT[p.route]} · {describeSchedule(p)}
              </T>
            </View>
            {step !== null && p.titration ? (
              <T variant="smallStrong" tone="accent" tabular>
                Step {step + 1}/{p.titration.length}
              </T>
            ) : null}
          </HStack>
          {p.status === 'active' ? (
            <View style={[styles.foot, { borderTopColor: c.border }]}>
              <View style={{ flex: 1 }}>
                <T variant="micro" tone="faint">
                  Next
                </T>
                <T variant="smallStrong">{whenLabel(nextDose(p, now))}</T>
              </View>
              <View style={{ flex: 1 }}>
                <T variant="micro" tone="faint" numberOfLines={1}>
                  {inv ? inv.name : 'Vial'}
                </T>
                {inv && f?.dosesLeft !== null && f?.dosesLeft !== undefined ? (
                  <T variant="smallStrong" tone={low ? 'warn' : 'ink'}>
                    {f.dosesLeft} {f.dosesLeft === 1 ? 'dose' : 'doses'} left
                  </T>
                ) : (
                  <T variant="small" tone="faint">
                    {inv ? 'In stock' : 'Not linked'}
                  </T>
                )}
              </View>
            </View>
          ) : null}
        </Card>
      </FadeIn>
    );
  };

  const list = groups[tab];

  return (
    <Screen
      large
      title="Protocols"
      subtitle={`${groups.active.length} active`}
      right={
        <IconButton label="Dose history" onPress={() => router.push('/history')}>
          <History size={18} color={c.ink} />
        </IconButton>
      }>
      {protocols.length === 0 ? (
        <>
          <EmptyState
            icon={<Syringe size={24} color={c.accent} />}
            title="No protocols yet"
            body="A protocol is a compound, dose and schedule you follow. Start from a label, trial, clinic or community protocol, or build your own."
            action="Create a protocol"
            onAction={() => router.push('/protocol/form')}
          />
          <TextAction title="Browse the protocol library" onPress={() => router.push('/templates')} style={{ marginTop: space.sm }} />
        </>
      ) : (
        <>
          <SectionTabs
            value={tab}
            onChange={setTab}
            options={[
              { value: 'active', label: 'Active', icon: PlayCircle, count: groups.active.length },
              { value: 'paused', label: 'Paused', icon: PauseCircle, count: groups.paused.length },
              { value: 'completed', label: 'Done', icon: CheckCircle2, count: groups.completed.length },
            ]}
            style={{ marginBottom: space.lg }}
          />
          {list.length ? (
            list.map(card)
          ) : (
            <T tone="faint" center style={{ paddingVertical: space.xxl }}>
              {tab === 'paused' ? 'Nothing paused.' : tab === 'completed' ? 'No finished protocols yet.' : 'No active protocols.'}
            </T>
          )}
          <View style={{ marginTop: space.lg }}>
            <Button title="New protocol" icon={<Plus size={18} color={c.accentInk} />} onPress={() => router.push('/protocol/form')} />
            <TextAction title="Browse the protocol library" onPress={() => router.push('/templates')} style={{ marginTop: space.xs }} />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  icon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  foot: { flexDirection: 'row', gap: space.lg, marginTop: space.md, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
