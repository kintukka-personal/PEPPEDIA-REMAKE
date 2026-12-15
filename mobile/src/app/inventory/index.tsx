import { format } from 'date-fns';
import { router } from 'expo-router';
import { Boxes, Package, Plus } from 'lucide-react-native';
import { useMemo } from 'react';
import { View } from 'react-native';

import { alerts, ALERT_LABEL, costPerDose, forecast, monthlyCost, perVial, totalRemaining } from '@/domain/inventory';
import type { StockAlert } from '@/domain/inventory';
import type { InventoryItem } from '@/domain/model';
import { doseOn } from '@/domain/schedule';
import { formatMoney } from '@/domain/units';
import { ALERT_TONE, formatBase, itemSubtitle, linkedActive, remainingSummary } from '@/features/inventory/format';
import { Thumb } from '@/features/inventory/ui';
import { useNow } from '@/lib/hooks';
import { useStore } from '@/store';
import { Button } from '@/ui/controls';
import { Badge, EmptyState, Facts } from '@/ui/feedback';
import { Card, Gap, HStack, IconButton, Row, Screen, Section } from '@/ui/layout';
import { T } from '@/ui/text';
import { space, useTheme } from '@/ui/theme';

const SEVERITY: StockAlert[] = ['expired', 'empty', 'expiring', 'low', 'old-reconstitution'];

export default function InventoryScreen() {
  const { c } = useTheme();
  const inventory = useStore((s) => s.inventory);
  const protocols = useStore((s) => s.protocols);
  const supplies = useStore((s) => s.supplies);
  const currency = useStore((s) => s.settings.currency);
  const now = useNow();

  const sorted = useMemo(() => {
    const stocked = (i: InventoryItem) => (totalRemaining(i) > 1e-9 ? 0 : 1);
    return [...inventory].sort((a, b) => stocked(a) - stocked(b) || a.name.localeCompare(b.name));
  }, [inventory]);
  const lowSupplies = useMemo(() => supplies.filter((s) => s.count <= s.lowStockAt).length, [supplies]);

  const card = (item: InventoryItem) => {
    const linked = linkedActive(item, protocols);
    const f = forecast(item, linked, now);
    const flags = alerts(item, now);
    const costs = linked.map((p) => costPerDose(item, doseOn(p, now))).filter((x): x is number => x !== null);
    const monthly = monthlyCost(item, f.perDay);
    const base = perVial(item);
    let cost: string | null = null;
    if (costs.length > 0) {
      const lo = Math.min(...costs);
      const hi = Math.max(...costs);
      cost = Math.abs(hi - lo) < 0.005 ? `${formatMoney(lo, currency)} / dose` : `${formatMoney(lo, currency)}–${formatMoney(hi, currency)} / dose`;
      if (monthly !== null && linked.length > 1) cost += ` · ${formatMoney(monthly, currency)} / 30 days`;
    } else if (item.pricePerVial && base.value > 0) {
      cost = `${formatMoney(item.pricePerVial, currency)} / ${item.form === 'oral' ? 'unit' : 'vial'} · ${formatMoney(item.pricePerVial / base.value, currency)} / ${base.unit === 'iu' ? 'IU' : 'mg'}`;
    }
    const meta = [item.vendor, item.batch].filter(Boolean).join(' · ');
    const empty = totalRemaining(item) <= 1e-9;

    const top = [...flags].sort((a, b) => SEVERITY.indexOf(a) - SEVERITY.indexOf(b))[0];
    const forecastText =
      linked.length === 0
        ? 'No active protocol'
        : f.runsOutOn
          ? `${f.dosesLeft !== null ? `${f.dosesLeft} doses · ` : ''}${format(f.runsOutOn, 'd MMM')}`
          : f.dosesLeft !== null
            ? `${f.dosesLeft} doses left`
            : `${formatBase(totalRemaining(item), base.unit)} left`;

    return (
      <Card key={item.id} onPress={() => router.push(`/inventory/${item.id}`)} style={{ marginBottom: space.md }}>
        <HStack gap={space.md} style={{ alignItems: 'flex-start' }}>
          <Thumb uri={item.photoUri} form={item.form} />
          <View style={{ flex: 1 }}>
            <T variant="heading" numberOfLines={1}>
              {item.name}
            </T>
            <T variant="small" tone="faint" numberOfLines={2}>
              {[itemSubtitle(item), meta].filter(Boolean).join(' · ')}
            </T>
          </View>
          {top ? <Badge label={ALERT_LABEL[top]} tone={ALERT_TONE[top]} /> : null}
        </HStack>
        <Facts
          style={{ marginTop: space.sm }}
          items={[
            { label: 'Left', value: remainingSummary(item), tone: empty ? 'danger' : undefined },
            { label: 'Runs out', value: forecastText, tone: f.daysLeft !== null && f.daysLeft <= 7 ? 'warn' : undefined },
            ...(cost ? [{ label: 'Cost', value: cost }] : []),
          ]}
        />
      </Card>
    );
  };

  return (
    <Screen
      back
      title="Inventory"
      right={
        <IconButton label="Add inventory item" onPress={() => router.push('/inventory/form')}>
          <Plus size={20} color={c.ink} />
        </IconButton>
      }>
      {inventory.length === 0 ? (
        <EmptyState
          icon={<Boxes size={22} color={c.accent} />}
          title="No inventory yet"
          body="Vials, pens or capsules: concentration, doses left and when each runs out."
          action="Add an item"
          onAction={() => router.push('/inventory/form')}
        />
      ) : (
        <Section title={`${inventory.length} ${inventory.length === 1 ? 'item' : 'items'}`}>
          {sorted.map(card)}
          <Gap size={space.xs} />
          <Button title="Add an item" icon={<Plus size={18} color={c.accentInk} />} onPress={() => router.push('/inventory/form')} />
        </Section>
      )}

      <Section title="Supplies" style={{ marginTop: inventory.length === 0 ? space.xxl : 0 }}>
        <Card onPress={() => router.push('/supplies')} style={{ paddingVertical: space.xs }}>
          <Row
            title="Syringes, swabs & water"
            subtitle={
              supplies.length === 0
                ? 'Deduct consumables with each injection'
                : `${supplies.length} ${supplies.length === 1 ? 'item' : 'items'}${lowSupplies > 0 ? '' : ' · all stocked'}`
            }
            left={
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: lowSupplies > 0 ? c.warnSoft : c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Package size={18} color={lowSupplies > 0 ? c.warn : c.inkSoft} />
              </View>
            }
            right={lowSupplies > 0 ? <Badge label={`${lowSupplies} low`} tone="warn" /> : undefined}
            chevron
            last
          />
        </Card>
      </Section>
    </Screen>
  );
}
