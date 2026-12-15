import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';

import { getCompound } from '@/data/library';
import { PROTOCOL_TEMPLATES, SOURCE_BLURB, SOURCE_LABEL } from '@/data/protocols';
import type { ProtocolSource, ProtocolTemplate } from '@/data/types';
import { TemplateCard } from '@/features/protocols/components';
import { FilterMenu, SearchField, Segmented } from '@/ui/controls';
import { EmptyState } from '@/ui/feedback';
import { HStack, Screen, Section } from '@/ui/layout';
import { T } from '@/ui/text';
import { space } from '@/ui/theme';

type Kind = 'all' | 'single' | 'combo';

const SOURCES: ProtocolSource[] = ['label', 'trial', 'clinic', 'community', 'vendor'];

function haystack(t: ProtocolTemplate): string {
  const names = t.components.flatMap((c) => {
    const compound = getCompound(c.compoundId);
    return compound ? [compound.name, ...compound.aliases] : [c.compoundId];
  });
  return [t.name, t.goal, t.reportedBy, ...names].join(' ').toLowerCase();
}

const kindOk = (t: ProtocolTemplate, kind: Kind) => kind === 'all' || (kind === 'single' ? t.kind === 'single' : t.kind !== 'single');

/** Every protocol template in one place, filterable by source and by single vs stack/blend. */
export default function TemplatesScreen() {
  const params = useLocalSearchParams<{ q?: string }>();
  const [q, setQ] = useState(params.q ?? '');
  const [sources, setSources] = useState<ProtocolSource[]>([]);
  const [kind, setKind] = useState<Kind>('all');

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return PROTOCOL_TEMPLATES.filter(
      (t) => (!sources.length || sources.includes(t.source)) && kindOk(t, kind) && (!needle || haystack(t).includes(needle)),
    ).sort((a, b) => (getCompound(a.components[0].compoundId)?.name ?? '').localeCompare(getCompound(b.components[0].compoundId)?.name ?? '') || SOURCES.indexOf(a.source) - SOURCES.indexOf(b.source));
  }, [q, sources, kind]);

  return (
    <Screen back title="Protocol library">
      <SearchField value={q} onChangeText={setQ} placeholder="Search compound, goal or source" style={{ marginBottom: space.md }} />
      <HStack style={{ marginBottom: space.md }}>
        <FilterMenu<ProtocolSource>
          label="Source"
          selected={sources}
          onChange={setSources}
          options={SOURCES.map((s) => ({ value: s, label: SOURCE_LABEL[s], count: PROTOCOL_TEMPLATES.filter((t) => t.source === s && kindOk(t, kind)).length }))}
          style={{ flex: 1 }}
        />
      </HStack>
      <Segmented<Kind>
        value={kind}
        onChange={setKind}
        options={[
          { value: 'all', label: 'All' },
          { value: 'single', label: 'Single' },
          { value: 'combo', label: 'Stacks' },
        ]}
        style={{ marginBottom: space.lg }}
      />
      {sources.length === 1 ? (
        <T variant="small" tone="faint" style={{ marginBottom: space.md }}>
          {SOURCE_BLURB[sources[0]]}
        </T>
      ) : null}

      {list.length === 0 ? (
        <EmptyState title="No protocols match" body="Try another name or clear a filter." action={sources.length || q ? 'Clear filters' : undefined} onAction={() => (setSources([]), setQ(''), setKind('all'))} />
      ) : (
        <Section title={`${list.length} protocol${list.length === 1 ? '' : 's'}`}>
          {list.map((t) => (
            <TemplateCard key={t.id} template={t} showCompounds />
          ))}
        </Section>
      )}
    </Screen>
  );
}
