import { router } from 'expo-router';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { getCompound } from '@/data/library';
import { SOURCE_LABEL, stacksWith } from '@/data/protocols';
import type { Compound } from '@/data/types';
import { checkStack, LEVEL_LABEL, LEVEL_ORDER, type StackItem } from '@/domain/interactions';
import { SourceBadge } from '@/features/protocols/components';
import { summaryLine } from '@/features/protocols/templates';
import { useStore } from '@/store';
import { TextAction } from '@/ui/controls';
import { Badge, EmptyState, Facts, LEVEL_TONE } from '@/ui/feedback';
import { Card, HStack, Screen, Section } from '@/ui/layout';
import { CompoundPicker } from '@/ui/pickers';
import { T } from '@/ui/text';
import { space, useTheme } from '@/ui/theme';

const LEVEL_HINT: Record<(typeof LEVEL_ORDER)[number], string> = {
  avoid: 'Duplicated mechanism or clear risk',
  caution: 'Additive effect to plan for',
  monitor: 'Watch symptoms or labs',
  studied: 'Tested together in trials',
  unknown: 'No rule applies',
};

export default function InteractionsScreen() {
  const { c } = useTheme();
  const protocols = useStore((s) => s.protocols);
  const [extra, setExtra] = useState<Compound[]>([]);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const stack: StackItem[] = useMemo(() => {
    const seen = new Set<string>();
    const out: StackItem[] = [];
    for (const p of protocols) {
      if (p.status !== 'active') continue;
      const key = p.compoundId ?? p.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ compound: getCompound(p.compoundId), name: p.name });
    }
    for (const x of extra) {
      if (!seen.has(x.id)) {
        seen.add(x.id);
        out.push({ compound: x, name: x.name });
      }
    }
    return out;
  }, [protocols, extra]);

  const pairs = useMemo(() => checkStack(stack), [stack]);
  const counts = LEVEL_ORDER.map((l) => ({ l, n: pairs.filter((p) => p.level === l).length })).filter((x) => x.n > 0);

  return (
    <Screen back title="Stack check">
      <T variant="small" tone="faint" style={{ marginBottom: space.lg }}>
        Each pair in your active protocols, checked against mechanism rules and named stacks.
      </T>

      <Section title="Stack" action={<TextAction title={adding ? 'Done' : 'Try adding one'} tone="accent" onPress={() => setAdding(!adding)} />}>
        <T tone="soft">
          {stack.map((s) => s.name).join(' · ') || 'No active protocols'}
        </T>
        {extra.length ? (
          <HStack wrap gap={space.lg} style={{ marginTop: space.xs }}>
            {extra.map((x) => (
              <TextAction key={x.id} title={`Remove ${x.name}`} tone="danger" onPress={() => setExtra(extra.filter((e) => e.id !== x.id))} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
            ))}
          </HStack>
        ) : null}
        {adding ? (
          <View style={{ marginTop: space.md }}>
            <CompoundPicker
              onCancel={() => setAdding(false)}
              onPick={(x) => {
                setExtra([...extra, x]);
                setAdding(false);
              }}
            />
            <T variant="small" tone="faint">
              Only for this check; nothing is saved.
            </T>
          </View>
        ) : null}
      </Section>

      {stack.length < 2 ? (
        <EmptyState title="Nothing to compare" body="Add a second compound, either as a protocol or with “Try adding one”, to check the pair." />
      ) : (
        <>
          <HStack wrap gap={space.lg} style={{ marginBottom: space.lg }}>
            {counts.map(({ l, n }) => (
              <Badge key={l} label={`${n} ${LEVEL_LABEL[l].toLowerCase()}`} tone={LEVEL_TONE[l]} />
            ))}
          </HStack>
          {pairs.map((p) => {
            const key = (p.a.compound?.id ?? p.a.name) + '|' + (p.b.compound?.id ?? p.b.name);
            const expanded = open === key;
            const named = p.a.compound && p.b.compound ? stacksWith(p.a.compound.id, p.b.compound.id) : [];
            return (
              <Card key={key} style={{ marginBottom: space.md }}>
                <Pressable onPress={() => setOpen(expanded ? null : key)} accessibilityRole="button" accessibilityState={{ expanded }}>
                  <HStack style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flex: 1 }}>
                      <Badge label={LEVEL_LABEL[p.level]} tone={LEVEL_TONE[p.level]} style={{ marginBottom: 4 }} />
                      <T variant="bodyStrong">
                        {p.a.name} + {p.b.name}
                      </T>
                      <T variant="small" tone="soft">
                        {p.findings[0].title}
                      </T>
                      {named.length ? (
                        <T variant="small" tone="accent">
                          Named stack: {named.map((t) => `${t.name} (${SOURCE_LABEL[t.source]})`).join(', ')}
                        </T>
                      ) : null}
                    </View>
                    {expanded ? <ChevronUp size={18} color={c.inkFaint} /> : <ChevronDown size={18} color={c.inkFaint} />}
                  </HStack>
                </Pressable>
                {expanded ? (
                  <View style={{ marginTop: space.md, gap: space.md }}>
                    {p.findings.map((f, i) => (
                      <View key={i}>
                        <T variant="smallStrong">{f.title}</T>
                        <T tone="soft" style={{ marginTop: 4 }}>
                          {f.detail}
                        </T>
                      </View>
                    ))}
                    {named.map((t) => (
                      <Pressable key={t.id} onPress={() => router.push(`/templates?q=${encodeURIComponent(t.name)}`)} accessibilityRole="link">
                        <HStack>
                          <SourceBadge source={t.source} />
                          <T variant="smallStrong" style={{ flex: 1 }}>
                            {t.name}
                          </T>
                        </HStack>
                        <T tone="soft" style={{ marginTop: 4 }}>
                          {summaryLine(t)}. {t.goal}
                        </T>
                      </Pressable>
                    ))}
                    {(!p.a.compound || !p.b.compound) && (
                      <T variant="small" tone="faint">
                        Custom compounds are not in the library, so no rules apply to them.
                      </T>
                    )}
                  </View>
                ) : null}
              </Card>
            );
          })}
        </>
      )}

      <Section title="Levels" style={{ marginTop: space.lg }}>
        <Card>
          <Facts
            items={LEVEL_ORDER.map((l) => ({
              label: LEVEL_LABEL[l],
              value: <Badge label={LEVEL_HINT[l]} tone={LEVEL_TONE[l]} style={{ alignSelf: 'flex-end' }} />,
            }))}
          />
        </Card>
        <T variant="small" tone="faint" style={{ marginTop: space.sm }}>
          No data is not evidence of safety.
        </T>
      </Section>
    </Screen>
  );
}
