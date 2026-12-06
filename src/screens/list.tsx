import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { openLink } from '@/services/open-link';

import { LoadingRow } from '@/components/preferences';
import { Badge, Body, Button, Card, ChainDot, Divider, Field, Heading, Row, Screen, Title } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { CHAINS } from '@/data/catalog';
import { estimateShop, MAX_EXPENSE, parseEuro } from '@/engine/budget';
import { directionsUrl, storeOrder } from '@/engine/extras';
import type { PlanLine, Recommendation } from '@/engine/optimize';
import { tidyName } from '@/engine/names';
import { formatAmount, formatEuro } from '@/engine/pricing';
import { useData } from '@/state/data';
import { useProfile } from '@/state/profile';
import { formatKm } from '@/services/stores';
import { usePurchases } from '@/state/purchases';
import type { ChainId } from '@/types';
import { nameOf, t, tn } from '@/i18n';
import { PromoEnd } from '@/components/promo-end';

function quantityText(l: PlanLine) {
  const p = l.priced!;
  const unit = l.line.item.unit;
  if (p.offer.w) return t('{amount} by weight', { amount: formatAmount(p.amount, unit) });
  const pack = formatAmount(p.offer.q!, unit);
  return p.packs > 1 ? `${p.packs} × ${pack}` : pack;
}

function Line({ l, done, onToggle, usedIn, onHave }: { l: PlanLine; done: boolean; onToggle: () => void; usedIn?: string[]; onHave: () => void }) {
  const p = l.priced;
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      style={({ pressed }) => [styles.line, pressed && { opacity: 0.7 }]}>
      <View style={[styles.box, done && styles.boxDone]}>{done ? <Text style={styles.tick}>✓</Text> : null}</View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.itemName, done && styles.strike]}>{nameOf(l.line.item)}</Text>
        {p ? (
          <>
            <Text style={styles.product} numberOfLines={2}>{tidyName(p.offer.n)}</Text>
            <Row style={{ gap: 6, flexWrap: 'wrap' }}>
              <Body muted style={{ fontSize: 13 }}>{quantityText(l)}</Body>
              {p.promo ? <Badge label={t('Promo, was {amount}', { amount: formatEuro(p.offer.p) })} /> : null}
              <PromoEnd offer={p.offer} />
              {p.offer.e ? <Badge label={t('Pack size estimated')} tone="sage" /> : null}
            </Row>
            {usedIn?.length ? (
              <Body muted style={{ fontSize: 12 }} >
                {t('For: {meals}', { meals: usedIn.slice(0, 3).join(', ') })}
                {usedIn.length > 3 ? t(' +{n} more', { n: usedIn.length - 3 }) : ''}
              </Body>
            ) : null}
            <Pressable onPress={onHave} accessibilityRole="button" accessibilityLabel={t('I already have {item}', { item: nameOf(l.line.item) })} hitSlop={6} style={{ alignSelf: 'flex-start', paddingTop: 2 }}>
              <Text style={styles.have}>{t('I have this')}</Text>
            </Pressable>
          </>
        ) : (
          <Body muted style={{ fontSize: 13 }}>{t('Not available at your stores')}</Body>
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
  const value = parseEuro(amount);
  const invalid = amount.trim() !== '' && value == null;

  if (logged != null) {
    return (
      <Row style={{ justifyContent: 'space-between', marginTop: Spacing.sm }}>
        <Body muted style={{ flex: 1 }}>{t('Logged {amount} to your budget.', { amount: formatEuro(logged) })}</Body>
        <Text style={styles.link} onPress={() => router.navigate('/budget')}>{t('See budget')}</Text>
      </Row>
    );
  }
  if (!open) {
    return (
      <Button
        label={t('Log this shop')}
        variant="secondary"
        onPress={() => { setAmount(est.estimated > 0 ? est.estimated.toFixed(2) : ''); setOpen(true); }}
        style={{ marginTop: Spacing.md }}
      />
    );
  }
  return (
    <View style={{ gap: Spacing.sm, marginTop: Spacing.md }}>
      <Field label={t('Receipt total (€)')} keyboardType="decimal-pad" value={amount} onChangeText={setAmount} selectTextOnFocus />
      {invalid ? <Body style={styles.error}>{t('Enter an amount between {min} and {max}.', { min: formatEuro(0.01), max: formatEuro(MAX_EXPENSE, 0) })}</Body> : null}
      <Body muted style={{ fontSize: 13 }}>
        {ticked.length ? tn(ticked.length, '{n} ticked item', '{n} ticked items') : tn(lines.length, 'The {n} item', 'All {n} items')}, {t('estimated {amount}.', { amount: formatEuro(est.estimated) })}
      </Body>
      <Row style={{ gap: Spacing.md }}>
        <Button label={t('Cancel')} variant="secondary" onPress={() => setOpen(false)} style={{ flex: 1 }} />
        <Button
          label={t('Save')}
          disabled={value == null}
          style={{ flex: 2 }}
          onPress={() => {
            if (value == null) return;
            const amt = value;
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
  const { recommendation: rec, plan, loading, checked, toggleChecked, clearChecked, stores } = useData();
  const { profile, update } = useProfile();
  const setPantry = (id: string, have: boolean) =>
    update({ pantry: have ? [...new Set([...profile.pantry, id])] : profile.pantry.filter((x) => x !== id) });
  const [showExcluded, setShowExcluded] = useState(false);

  if (!rec || !plan) {
    return (
      <Screen>
        <Title>{t('Shopping list')}</Title>
        {loading ? <LoadingRow label={t('Building your list…')} /> : <Body muted>{t('Set your city and stores in Profile to build a list.')}</Body>}
      </Screen>
    );
  }

  const done = rec.best.lines.filter((l) => checked[l.line.item.id]).length;
  const remaining = rec.best.lines.filter((l) => !checked[l.line.item.id]).reduce((s, l) => s + (l.priced?.cost ?? 0), 0);
  const unavailable = rec.best.lines.filter((l) => !l.priced);

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <Title>{t('Shopping list')}</Title>
        <Body muted>
          {t('Everything for {meals} planned meals · {done}/{count} in the basket · {remaining} still to buy · total {total}', { meals: plan.meals.filter((m) => m.recipe).length, done, count: rec.best.lines.length, remaining: formatEuro(remaining), total: formatEuro(rec.best.productTotal) })}
        </Body>
      </View>

      {storeOrder(rec.best.chains, stores).map((c, stop, order) => {
        const lines = rec.best.lines.filter((l) => l.priced?.chain === c);
        const nearest = stores.find((st) => st.chain === c);
        const sub = lines.reduce((s, l) => s + (l.priced?.cost ?? 0), 0);
        return (
          <Card key={c} style={{ gap: 0 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: Spacing.sm }}>
              <Row style={{ flex: 1, alignItems: 'flex-start' }}>
                <View style={{ paddingTop: order.length > 1 ? 24 : 8 }}><ChainDot color={CHAINS[c].color} /></View>
                <View style={{ flex: 1 }}>
                  {order.length > 1 ? <Text style={styles.stop}>{t('Stop {n}', { n: stop + 1 })}</Text> : null}
                  <Heading>{CHAINS[c].name}</Heading>
                  {nearest ? (
                    <>
                      <Body muted style={{ fontSize: 14 }}>{nearest.address ?? nearest.name} · {formatKm(nearest.distanceKm)}</Body>
                      <Text style={styles.link} onPress={() => openLink(directionsUrl(nearest, profile.travel))} accessibilityRole="link">
                        {t('Directions')} →
                      </Text>
                    </>
                  ) : null}
                </View>
              </Row>
              <Text style={[styles.price, { paddingTop: order.length > 1 ? 18 : 2 }]}>{formatEuro(sub)}</Text>
            </Row>
            {lines.map((l, i) => (
              <View key={l.line.item.id}>
                {i ? <Divider /> : null}
                <Line l={l} done={!!checked[l.line.item.id]} onToggle={() => toggleChecked(l.line.item.id)} usedIn={plan.usage[l.line.item.id]} onHave={() => setPantry(l.line.item.id, true)} />
              </View>
            ))}
            <LogShop chain={c} rec={rec} />
          </Card>
        );
      })}

      {plan.fromPantry.length ? (
        <Card tone="sage">
          <Heading>{t('Already at home')}</Heading>
          <Body muted style={{ fontSize: 13 }}>{t('Used in your meals but not on the list.')}</Body>
          {plan.fromPantry.map((l) => (
            <Row key={l.item.id} style={{ justifyContent: 'space-between' }}>
              <Body style={{ flex: 1 }}>
                {nameOf(l.item)} <Text style={{ color: Colors.textMuted }}>· {t('{amount} needed', { amount: formatAmount(l.needed, l.item.unit) })}</Text>
              </Body>
              <Pressable onPress={() => setPantry(l.item.id, false)} accessibilityRole="button" hitSlop={6}>
                <Text style={styles.link}>{t('Need to buy')}</Text>
              </Pressable>
            </Row>
          ))}
        </Card>
      ) : null}

      {unavailable.length ? (
        <Card tone="gold">
          <Heading>{t('Not found at your stores')}</Heading>
          <Body>{unavailable.map((l) => nameOf(l.line.item)).join(', ')}</Body>
        </Card>
      ) : null}

      {done ? <Button label={t('Start a new shop (clear ticks)')} variant="secondary" onPress={clearChecked} /> : null}

      <Pressable onPress={() => setShowExcluded(!showExcluded)}>
        <Text style={styles.link}>{showExcluded ? t('Hide') : t('Why aren’t some foods on my list?')} </Text>
      </Pressable>
      {showExcluded ? (
        <Card>
          {plan.excluded.length === 0 ? <Body muted>{t('Nothing was excluded.')}</Body> : null}
          {plan.excluded.map((e) => (
            <Row key={e.item.id} style={{ justifyContent: 'space-between' }}>
              <Body>{nameOf(e.item)}</Body>
              <Body muted style={{ fontSize: 13, flexShrink: 1, textAlign: 'right' }}>{e.reason}</Body>
            </Row>
          ))}
          <Body muted style={{ fontSize: 13 }}>{t('Other foods aren’t needed for this week’s meals. Swap meals on the Meals tab to change the list.')}</Body>
        </Card>
      ) : null}

      <Body muted style={{ fontSize: 12 }}>
        {t('Prices are the official daily reports from each chain to КЗП (kolkostruva.bg). Shelf prices can differ. Always check labels for allergens.')}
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
  have: { fontSize: 13, color: Colors.forest, fontWeight: '600' },
  stop: { fontSize: 12, fontWeight: '700', color: Colors.gold, textTransform: 'uppercase', letterSpacing: 0.8 },
  link: { color: Colors.forest, fontWeight: '600', fontSize: 15 },
  error: { color: Colors.danger, fontSize: 13 },
});
