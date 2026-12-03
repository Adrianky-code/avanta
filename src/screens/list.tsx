import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LoadingRow } from '@/components/preferences';
import { Badge, Body, Button, Card, ChainDot, Divider, Field, Heading, Row, Screen, Title } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { CHAINS } from '@/data/catalog';
import { estimateShop } from '@/engine/budget';
import type { PlanLine, Recommendation } from '@/engine/optimize';
import { formatAmount, formatEuro } from '@/engine/pricing';
import { useData } from '@/state/data';
import { usePurchases } from '@/state/purchases';
import type { ChainId } from '@/types';

function quantityText(l: PlanLine) {
  const p = l.priced!;
  const unit = l.line.item.unit;
  if (p.offer.w) return `${formatAmount(p.amount, unit)} by weight`;
  const pack = formatAmount(p.offer.q!, unit);
  return p.packs > 1 ? `${p.packs} × ${pack}` : pack;
}

function Line({ l, done, onToggle, usedIn }: { l: PlanLine; done: boolean; onToggle: () => void; usedIn?: string[] }) {
  const p = l.priced;
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      style={({ pressed }) => [styles.line, pressed && { opacity: 0.7 }]}>
      <View style={[styles.box, done && styles.boxDone]}>{done ? <Text style={styles.tick}>✓</Text> : null}</View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.itemName, done && styles.strike]}>{l.line.item.en}</Text>
        {p ? (
          <>
            <Text style={styles.product} numberOfLines={2}>{p.offer.n}</Text>
            <Row style={{ gap: 6, flexWrap: 'wrap' }}>
              <Body muted style={{ fontSize: 13 }}>{quantityText(l)}</Body>
              {p.promo ? <Badge label={`Promo, was ${formatEuro(p.offer.p)}`} /> : null}
              {p.offer.e ? <Badge label="Pack size estimated" tone="sage" /> : null}
            </Row>
            {usedIn?.length ? (
              <Body muted style={{ fontSize: 12 }} >
                For: {usedIn.slice(0, 3).join(', ')}
                {usedIn.length > 3 ? ` +${usedIn.length - 3} more` : ''}
              </Body>
            ) : null}
          </>
        ) : (
          <Body muted style={{ fontSize: 13 }}>Not available at your stores</Body>
        )}
      </View>
      {p ? <Text style={[styles.price, done && styles.strike]}>{formatEuro(p.cost)}</Text> : null}
    </Pressable>
  );
}

/**
 * Record what a shop actually cost. Uses the ticked items at this store
 * (or all of them if nothing is ticked) for the estimate and the saving.
 */
function LogShop({ chain, rec }: { chain: ChainId; rec: Recommendation }) {
  const { add } = usePurchases();
  const { checked, toggleChecked } = useData();
  const [open, setOpen] = useState(false);
  const [logged, setLogged] = useState<number | null>(null);
  const lines = rec.best.lines.filter((l) => l.priced?.chain === chain);
  const ticked = lines.filter((l) => checked[l.line.item.id]);
  const items = (ticked.length ? ticked : lines).map((l) => l.line.item.id);
  const est = estimateShop(rec, chain, items);
  const [amount, setAmount] = useState('');
  const value = parseFloat(amount.replace(',', '.'));

  if (logged != null) {
    return (
      <Row style={{ justifyContent: 'space-between', marginTop: Spacing.sm }}>
        <Body muted style={{ flex: 1 }}>Logged {formatEuro(logged)} to your budget.</Body>
        <Text style={styles.link} onPress={() => router.navigate('/budget')}>See budget</Text>
      </Row>
    );
  }
  if (!open) {
    return (
      <Button
        label="Log this shop"
        variant="secondary"
        onPress={() => { setAmount(est.estimated.toFixed(2)); setOpen(true); }}
        style={{ marginTop: Spacing.md }}
      />
    );
  }
  return (
    <View style={{ gap: Spacing.sm, marginTop: Spacing.md }}>
      <Field label="Receipt total (€)" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} selectTextOnFocus />
      <Body muted style={{ fontSize: 13 }}>
        {ticked.length ? `${ticked.length} ticked items` : `All ${lines.length} items`}, estimated {formatEuro(est.estimated)}.
      </Body>
      <Row style={{ gap: Spacing.md }}>
        <Button label="Cancel" variant="secondary" onPress={() => setOpen(false)} style={{ flex: 1 }} />
        <Button
          label="Save"
          disabled={!(value > 0)}
          style={{ flex: 2 }}
          onPress={() => {
            const amt = Math.round(value * 100) / 100;
            add({ date: new Date().toISOString(), chain, amount: amt, estimated: est.estimated, saved: est.saved, items });
            for (const id of items) if (!checked[id]) toggleChecked(id);
            setLogged(amt);
          }}
        />
      </Row>
    </View>
  );
}

export function List() {
  const { recommendation: rec, plan, loading, checked, toggleChecked, clearChecked } = useData();
  const [showExcluded, setShowExcluded] = useState(false);

  if (!rec || !plan) {
    return (
      <Screen>
        <Title>Shopping list</Title>
        {loading ? <LoadingRow label="Building your list…" /> : <Body muted>Set your city and stores in Profile to build a list.</Body>}
      </Screen>
    );
  }

  const done = rec.best.lines.filter((l) => checked[l.line.item.id]).length;
  const remaining = rec.best.lines.filter((l) => !checked[l.line.item.id]).reduce((s, l) => s + (l.priced?.cost ?? 0), 0);
  const unavailable = rec.best.lines.filter((l) => !l.priced);

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <Title>Shopping list</Title>
        <Body muted>
          Everything for {plan.meals.filter((m) => m.recipe).length} planned meals · {done}/{rec.best.lines.length} in the basket · {formatEuro(remaining)} still to buy · total {formatEuro(rec.best.productTotal)}
        </Body>
      </View>

      {rec.best.chains.map((c) => {
        const lines = rec.best.lines.filter((l) => l.priced?.chain === c);
        const sub = lines.reduce((s, l) => s + (l.priced?.cost ?? 0), 0);
        return (
          <Card key={c} style={{ gap: 0 }}>
            <Row style={{ justifyContent: 'space-between', marginBottom: Spacing.sm }}>
              <Row>
                <ChainDot color={CHAINS[c].color} />
                <Heading>{CHAINS[c].name}</Heading>
              </Row>
              <Text style={styles.price}>{formatEuro(sub)}</Text>
            </Row>
            {lines.map((l, i) => (
              <View key={l.line.item.id}>
                {i ? <Divider /> : null}
                <Line l={l} done={!!checked[l.line.item.id]} onToggle={() => toggleChecked(l.line.item.id)} usedIn={plan.usage[l.line.item.id]} />
              </View>
            ))}
            <LogShop chain={c} rec={rec} />
          </Card>
        );
      })}

      {unavailable.length ? (
        <Card tone="gold">
          <Heading>Not found at your stores</Heading>
          <Body>{unavailable.map((l) => l.line.item.en).join(', ')}</Body>
        </Card>
      ) : null}

      {done ? <Button label="Start a new shop (clear ticks)" variant="secondary" onPress={clearChecked} /> : null}

      <Pressable onPress={() => setShowExcluded(!showExcluded)}>
        <Text style={styles.link}>{showExcluded ? 'Hide' : 'Why aren’t some foods on my list?'} </Text>
      </Pressable>
      {showExcluded ? (
        <Card>
          {plan.excluded.length === 0 ? <Body muted>Nothing was excluded.</Body> : null}
          {plan.excluded.map((e) => (
            <Row key={e.item.id} style={{ justifyContent: 'space-between' }}>
              <Body>{e.item.en}</Body>
              <Body muted style={{ fontSize: 13, flexShrink: 1, textAlign: 'right' }}>{e.reason}</Body>
            </Row>
          ))}
          <Body muted style={{ fontSize: 13 }}>Other foods aren’t needed for this week’s meals. Swap meals on the Meals tab to change the list.</Body>
        </Card>
      ) : null}

      <Body muted style={{ fontSize: 12 }}>
        Prices are the official daily reports from each chain to КЗП (kolkostruva.bg). Shelf prices can differ. Always check labels for allergens.
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md, paddingVertical: Spacing.sm, minHeight: 48 },
  box: {
    width: 24,
    height: 24,
    marginTop: 2,
    borderRadius: Radius.sm - 2,
    borderWidth: 2,
    borderColor: Colors.sage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxDone: { backgroundColor: Colors.forest, borderColor: Colors.forest },
  tick: { color: Colors.white, fontWeight: '800', fontSize: 14 },
  itemName: { fontSize: 16, fontWeight: '600', color: Colors.text },
  product: { fontSize: 13, color: Colors.textMuted },
  price: { fontSize: 16, fontWeight: '700', color: Colors.text, fontVariant: ['tabular-nums'] },
  strike: { textDecorationLine: 'line-through', color: Colors.textMuted },
  link: { color: Colors.forest, fontWeight: '600', fontSize: 15 },
});
