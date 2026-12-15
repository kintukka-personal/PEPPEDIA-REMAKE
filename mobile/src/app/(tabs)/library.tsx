import { router } from 'expo-router';
import { ArrowDownAZ, ArrowDownWideNarrow, Bookmark, ChevronRight, Layers } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CATEGORY_LABEL, COMPOUNDS, searchCompounds } from '@/data/library';
import { PROTOCOL_TEMPLATES, stackTemplates } from '@/data/protocols';
import type { Compound, CompoundCategory, EvidenceLevel, RegulatoryStatus } from '@/data/types';
import { useStore } from '@/store';
import { Chip, FilterMenu, SearchField, tap, TextAction } from '@/ui/controls';
import { Badge, EmptyState, EvidenceMeter, STATUS_LABEL, STATUS_TONE } from '@/ui/feedback';
import { Card, HStack, Row, Screen, Section } from '@/ui/layout';
import { T } from '@/ui/text';
import { radius, space, useTheme } from '@/ui/theme';

const CATEGORY_ORDER: CompoundCategory[] = ['metabolic', 'gh-axis', 'repair', 'immune', 'cognitive', 'longevity', 'sexual-health', 'hormone', 'skin'];
const STATUSES: RegulatoryStatus[] = ['approved', 'investigational', 'unapproved'];
const EVIDENCE_RANK: Record<EvidenceLevel, number> = { extensive: 0, moderate: 1, limited: 2, preclinical: 3 };

type Sort = 'name' | 'evidence';

export default function LibraryScreen() {
  const { c } = useTheme();
  const bookmarks = useStore((s) => s.bookmarks);
  const [q, setQ] = useState('');
  const [cats, setCats] = useState<CompoundCategory[]>([]);
  const [statuses, setStatuses] = useState<RegulatoryStatus[]>([]);
  const [saved, setSaved] = useState(false);
  const [sort, setSort] = useState<Sort>('name');

  const searched = useMemo(() => {
    const list = searchCompounds(q);
    return saved ? list.filter((x) => bookmarks.includes(x.id)) : list;
  }, [q, saved, bookmarks]);

  // Counts reflect the other filters, so each number is what you'd get by ticking that box.
  const catCounts = useMemo(() => CATEGORY_ORDER.map((cat) => ({ value: cat, label: CATEGORY_LABEL[cat], count: searched.filter((x) => x.category === cat && (!statuses.length || statuses.includes(x.regulatory.status))).length })), [searched, statuses]);
  const statusCounts = useMemo(() => STATUSES.map((st) => ({ value: st, label: STATUS_LABEL[st], count: searched.filter((x) => x.regulatory.status === st && (!cats.length || cats.includes(x.category))).length })), [searched, cats]);

  const results = useMemo(() => {
    let list = searched.filter((x) => (!cats.length || cats.includes(x.category)) && (!statuses.length || statuses.includes(x.regulatory.status)));
    if (sort === 'evidence') list = [...list].sort((a, b) => EVIDENCE_RANK[a.evidence] - EVIDENCE_RANK[b.evidence] || a.name.localeCompare(b.name));
    else if (!q) list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [searched, cats, statuses, sort, q]);

  const filtered = cats.length > 0 || statuses.length > 0 || saved;
  const browsing = !q && !filtered && sort === 'name';
  const grouped = useMemo(() => (browsing ? CATEGORY_ORDER.map((cat) => ({ cat, items: results.filter((x) => x.category === cat) })).filter((g) => g.items.length > 0) : null), [results, browsing]);

  const clear = () => {
    setCats([]);
    setStatuses([]);
    setSaved(false);
  };

  const row = (x: Compound, i: number, arr: Compound[]) => (
    <Row
      key={x.id}
      title={x.name}
      subtitle={x.summary}
      onPress={() => router.push(`/compound/${x.id}`)}
      last={i === arr.length - 1}
      right={
        <View style={{ alignItems: 'flex-end', gap: 8 }}>
          <Badge label={STATUS_LABEL[x.regulatory.status]} tone={STATUS_TONE[x.regulatory.status]} />
          <EvidenceMeter level={x.evidence} />
        </View>
      }
    />
  );

  return (
    <Screen large title="Library" subtitle={`${COMPOUNDS.length} compounds · ${PROTOCOL_TEMPLATES.length} protocols`}>
      <SearchField value={q} onChangeText={setQ} placeholder="Name, alias or effect" style={{ marginBottom: space.sm }} />
      <View style={styles.filters}>
        <FilterMenu label="Category" options={catCounts} selected={cats} onChange={setCats} style={{ flex: 1 }} />
        <FilterMenu label="Status" options={statusCounts} selected={statuses} onChange={setStatuses} style={{ flex: 1 }} />
      </View>
      <HStack style={{ justifyContent: 'space-between', marginBottom: space.lg }}>
        <HStack gap={space.sm}>
          <Chip label="Saved" icon={<Bookmark size={14} color={saved ? c.accent : c.inkSoft} fill={saved ? c.accent : 'transparent'} />} selected={saved} onPress={() => setSaved(!saved)} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={sort === 'name' ? 'Sorted by name. Sort by evidence' : 'Sorted by evidence. Sort by name'}
            onPress={() => {
              tap();
              setSort(sort === 'name' ? 'evidence' : 'name');
            }}
            style={({ pressed }) => [styles.sort, { borderColor: c.border, backgroundColor: c.surface }, pressed && { opacity: 0.7 }]}>
            {sort === 'name' ? <ArrowDownAZ size={15} color={c.inkSoft} /> : <ArrowDownWideNarrow size={15} color={c.inkSoft} />}
            <T variant="smallStrong">{sort === 'name' ? 'A–Z' : 'Evidence'}</T>
          </Pressable>
        </HStack>
        <HStack gap={space.xs}>
          <T variant="small" tone="faint" tabular>
            {results.length} {results.length === 1 ? 'result' : 'results'}
          </T>
          {filtered ? <TextAction title="Clear filters" tone="accent" onPress={clear} style={{ minHeight: 32, paddingHorizontal: space.sm }} /> : null}
        </HStack>
      </HStack>

      {browsing ? (
        <Card onPress={() => router.push('/templates')} style={{ marginBottom: space.xxl }}>
          <HStack gap={space.md}>
            <View style={[styles.icon, { backgroundColor: c.accentSoft }]}>
              <Layers size={20} color={c.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="heading">Protocol library</T>
              <T variant="small" tone="soft">
                {PROTOCOL_TEMPLATES.length} protocols · {stackTemplates().length} stacks and blends
              </T>
            </View>
            <ChevronRight size={18} color={c.inkFaint} />
          </HStack>
        </Card>
      ) : null}

      {results.length === 0 ? (
        <EmptyState
          icon={<Bookmark size={22} color={c.accent} />}
          title={saved && !q ? 'Nothing saved yet' : 'No matches'}
          body={saved && !q ? 'Tap the bookmark on any compound to keep it here.' : 'Try another name, or clear the filters.'}
          action={filtered ? 'Clear filters' : undefined}
          onAction={filtered ? clear : undefined}
        />
      ) : grouped ? (
        grouped.map((g) => (
          <Section key={g.cat} title={CATEGORY_LABEL[g.cat]} action={<T variant="small" tone="faint">{g.items.length}</T>}>
            <Card style={{ paddingVertical: space.xs }}>{g.items.map(row)}</Card>
          </Section>
        ))
      ) : (
        <Card style={{ paddingVertical: space.xs, marginBottom: space.xxl }}>{results.map(row)}</Card>
      )}

      <T variant="small" tone="faint" center>
        Bars show how much human data exists.{' '}
        <T variant="small" tone="accent" onPress={() => router.push('/about')}>
          How we rate evidence
        </T>
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', gap: space.sm, marginBottom: space.sm },
  sort: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: space.md, borderRadius: radius.sm, borderWidth: StyleSheet.hairlineWidth },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
