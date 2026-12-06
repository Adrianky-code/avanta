import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LoadingRow } from '@/components/preferences';
import { Badge, Body, Button, Card, ChainDot, Chip, ChipRow, Divider, Heading, Row, Screen, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { CHAINS, ITEM_BY_ID } from '@/data/catalog';
import { SLOT_LABEL } from '@/data/recipes';
import { DAYS, todayIndex, type WeekPlan } from '@/engine/planner';
import { formatEuro } from '@/engine/pricing';
import { freshnessLabel } from '@/services/feed';
import { formatKm } from '@/services/stores';
import { useData } from '@/state/data';
import { useProfile } from '@/state/profile';
import { usePurchases } from '@/state/purchases';
import { summarizeWeek, weekOf } from '@/engine/budget';
import { nameOf, t, tn } from '@/i18n';

export function Home() {
  const { profile, update } = useProfile();
  const { city, citySource, loading, error, plan, recommendation: rec, stores, checked, startNewWeek, drops } = useData();

  const { purchases } = usePurchases();
  const fresh = city ? freshnessLabel(city.date) : null;
  const total = rec?.best.productTotal ?? 0;
  const budget = plan?.budget ?? 0;
  const spent = summarizeWeek(purchases, profile.planStart, weekOf(new Date(), profile.planStart), budget).spent;
  const today = todayIndex(profile.planStart);
  const todaysMeals = plan?.meals.filter((m) => m.day === today) ?? [];
  const left = budget - total;
  const boughtCount = rec ? rec.best.lines.filter((l) => checked[l.line.item.id]).length : 0;

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={styles.brand}>Avanta</Text>
          <Pressable onPress={() => router.push('/settings')} accessibilityRole="button" style={styles.profile}>
            <Text style={styles.profileText}>{t('Profile')}</Text>
          </Pressable>
        </Row>
        <Title>{t('Your week')}</Title>
        {fresh ? (
          <Row>
            <Badge label={fresh.stale ? t('May be outdated') : t('Official КЗП data')} tone={fresh.stale ? 'danger' : 'sage'} />
            <Body muted style={{ flex: 1, fontSize: 13 }}>
              {fresh.text}
              {citySource === 'bundled' ? t(' · offline snapshot') : citySource === 'cache' ? t(' · saved copy') : ''}
            </Body>
          </Row>
        ) : null}
      </View>

      {loading && !city ? <LoadingRow label={t('Loading prices…')} /> : null}
      {error ? (
        <Card tone="danger">
          <Body>{error}</Body>
        </Card>
      ) : null}

      {rec && plan ? (
        <>
          <Card tone="forest">
            <Text style={styles.onDarkMuted}>{t('Weekly budget {amount}', { amount: formatEuro(budget) })}</Text>
            <Row style={{ alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <View>
                <Text style={styles.big}>{formatEuro(total)}</Text>
                <Text style={styles.onDarkMuted}>{t('estimated shop')}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.bigSmall, left < 0 && { color: '#F3B8AE' }]}>{formatEuro(Math.abs(left))}</Text>
                <Text style={styles.onDarkMuted}>{left >= 0 ? t('left over') : t('over budget')}</Text>
              </View>
            </Row>
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${Math.min(100, (total / Math.max(budget, 1)) * 100)}%` }]} />
            </View>
            {spent > 0 ? (
              <Pressable onPress={() => router.navigate('/budget')} accessibilityRole="button">
                <Text style={styles.onDarkMuted}>{t('Spent so far this week: {amount}', { amount: formatEuro(spent) })} ›</Text>
              </Pressable>
            ) : null}
            {rec.savingVsAverage > 0 ? (
              <Text style={styles.gold}>{t('You save {amount} compared with the average store', { amount: formatEuro(rec.savingVsAverage) })}</Text>
            ) : null}
          </Card>

          {!plan.overBudget || plan.treats.wanted ? (
            <TreatsCard treats={plan.treats} left={left} onChange={(n) => update({ treats: n })} />
          ) : null}

          {drops.length ? (
            <Card tone="sage">
              <Heading>{t('Cheaper since the last report')}</Heading>
              {drops.slice(0, 4).map((d) => (
                <Row key={`${d.chain}-${d.itemId}`} style={{ justifyContent: 'space-between' }}>
                  <Row style={{ flex: 1 }}>
                    <ChainDot color={CHAINS[d.chain].color} />
                    <Body style={{ flex: 1 }}>
                      {t('{item} at {store}', { item: nameOf(ITEM_BY_ID[d.itemId]), store: CHAINS[d.chain].name })}
                    </Body>
                  </Row>
                  <Body style={{ fontWeight: '700' }}>−{Math.round(d.pct * 100)}%</Body>
                </Row>
              ))}
              <Body muted style={{ fontSize: 13 }}>{t('Items from your meal plan, per kg, litre or piece.')}</Body>
            </Card>
          ) : null}

          {today >= DAYS ? (
            <Card tone="gold">
              <Heading>{t('Your meal plan has ended')}</Heading>
              <Button label={t('Plan a new week')} onPress={startNewWeek} />
            </Card>
          ) : todaysMeals.length ? (
            <Card>
              <Heading>{t('Today')}</Heading>
              {todaysMeals.map((m) => (
                <Row key={m.slot} style={{ alignItems: 'flex-start' }}>
                  <Text style={styles.slot} numberOfLines={1}>{SLOT_LABEL[m.slot]}</Text>
                  <Body style={{ flex: 1 }}>
                    {m.skipped ? t('Eating out') : m.recipe ? `${m.recipe.premium ? '★ ' : ''}${nameOf(m.recipe)}${m.leftover ? t(' (leftovers)') : ''}` : t('Nothing planned')}
                  </Body>
                </Row>
              ))}
              <Button label={t('See the week’s meals')} variant="secondary" onPress={() => router.navigate('/meals')} />
            </Card>
          ) : null}

          <Card>
            <Heading>{rec.best.chains.length > 1 ? t('Shop at two stores') : t('Best store this week')}</Heading>
            {rec.best.chains.map((c) => {
              const lines = rec.best.lines.filter((l) => l.priced?.chain === c);
              const sub = lines.reduce((s, l) => s + (l.priced?.cost ?? 0), 0);
              const nearest = stores.find((s) => s.chain === c);
              return (
                <Row key={c} style={{ justifyContent: 'space-between' }}>
                  <Row style={{ flex: 1 }}>
                    <ChainDot color={CHAINS[c].color} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.storeName}>{CHAINS[c].name}</Text>
                      <Body muted style={{ fontSize: 13 }}>
                        {tn(lines.length, '{n} item', '{n} items')}{nearest ? t(' · {distance} away', { distance: formatKm(nearest.distanceKm) }) : ''}
                      </Body>
                    </View>
                  </Row>
                  <Text style={styles.price}>{formatEuro(sub)}</Text>
                </Row>
              );
            })}
            <Body muted style={{ fontSize: 14 }}>{rec.reason}</Body>
            {rec.best.missing ? <Body muted style={{ fontSize: 14 }}>{tn(rec.best.missing, '{n} item not available at these stores.', '{n} items not available at these stores.')}</Body> : null}
            <Button label={boughtCount ? t('Continue list ({done}/{total})', { done: boughtCount, total: rec.best.lines.length }) : t('Open shopping list')} onPress={() => router.navigate('/list')} />
          </Card>

          <Card>
            <Heading>{t('The same list at each store')}</Heading>
            {rec.singleStore.map((p) => (
              <Row key={p.chains[0]} style={{ justifyContent: 'space-between' }}>
                <Row style={{ flex: 1 }}>
                  <ChainDot color={CHAINS[p.chains[0]].color} />
                  <Text style={styles.storeName}>{CHAINS[p.chains[0]].name}</Text>
                  {p.missing ? <Badge label={t('{n} missing', { n: p.missing })} tone="danger" /> : null}
                </Row>
                <Text style={[styles.price, p === rec.singleStore[0] && { color: Colors.forest }]}>{formatEuro(p.productTotal)}</Text>
              </Row>
            ))}
          </Card>

          {plan.overBudget || plan.cheaperMeals ? (
            <Card tone="gold">
              <Heading>{t('Budget is tight')}</Heading>
              <Body>
                {plan.overBudget
                  ? t('Even the cheapest meals cost more than your budget. Raise it in Profile, or mark some meals as eating out.')
                  : t('Cheaper meals were picked to keep the week within your budget.')}
              </Body>
            </Card>
          ) : null}
        </>
      ) : null}

      {profile.location ? (
        <Card>
          <Heading>{t('Nearby stores')}</Heading>
          {stores.length === 0 ? <Body muted>{t('No supported stores found within {n} km.', { n: profile.radiusKm })}</Body> : null}
          {stores.slice(0, 5).map((s, i) => (
            <View key={s.id}>
              {i ? <Divider /> : null}
              <Row style={{ justifyContent: 'space-between' }}>
                <Row style={{ flex: 1 }}>
                  <ChainDot color={CHAINS[s.chain].color} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.storeName}>{s.name}</Text>
                    {s.address ? <Body muted style={{ fontSize: 13 }}>{s.address}</Body> : null}
                  </View>
                </Row>
                <Body muted>{formatKm(s.distanceKm)}</Body>
              </Row>
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

/** Spend part of what the week saves on premium meals. */
function TreatsCard({ treats, left, onChange }: { treats: WeekPlan['treats']; left: number; onChange: (n: number) => void }) {
  const { wanted, placed, cost } = treats;
  return (
    <Card tone="gold">
      <Heading>{t('★ Something special')}</Heading>
      <Body muted style={{ fontSize: 14 }}>
        {t('Spend part of what you save on premium dishes: trout, pork tenderloin, stuffed chicken. At most half of the savings, never over budget.')}
      </Body>
      <Text style={styles.label}>{t('Premium meals a week')}</Text>
      <ChipRow>
        {[0, 1, 2, 3].map((n) => (
          <Chip key={n} label={String(n)} selected={wanted === n} onPress={() => onChange(n)} />
        ))}
      </ChipRow>
      {placed ? (
        <Body style={{ fontWeight: '600' }}>
          {cost >= 0.01
            ? tn(placed, '{n} premium meal planned · +{amount}', '{n} premium meals planned · +{amount}', { amount: formatEuro(cost) })
            : tn(placed, '{n} premium meal planned', '{n} premium meals planned')}
        </Body>
      ) : null}
      {placed && left > 0 ? <Body muted style={{ fontSize: 14 }}>{t('You still save {amount} this week. Look for ★ on the Meals tab.', { amount: formatEuro(left) })}</Body> : null}
      {wanted > placed ? (
        <Body muted style={{ fontSize: 14 }}>
          {placed
            ? t('Only {placed} of {wanted} fit this week: fresh meat and fish go in the first days, and treats stay within half of what you save.', { placed, wanted })
            : t('Not this week: the budget has no room to spare.')}
        </Body>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: Spacing.xs },
  brand: { fontSize: 13, fontWeight: '800', letterSpacing: 3, color: Colors.gold, textTransform: 'uppercase' },
  big: { fontSize: 40, fontWeight: '700', color: Colors.white, letterSpacing: -1 },
  bigSmall: { fontSize: 24, fontWeight: '700', color: Colors.white },
  onDarkMuted: { color: '#C9D8CE', fontSize: 14 },
  gold: { color: '#E7CF97', fontSize: 14, fontWeight: '600' },
  bar: { height: 6, borderRadius: 3, backgroundColor: '#2F6650', overflow: 'hidden', marginVertical: Spacing.xs },
  barFill: { height: 6, borderRadius: 3, backgroundColor: Colors.gold },
  profile: { minHeight: 36, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: Colors.sage, backgroundColor: Colors.white },
  profileText: { color: Colors.forest, fontWeight: '600', fontSize: 14 },
  slot: { width: 104, fontSize: 13, fontWeight: '700', color: Colors.gold, textTransform: 'uppercase', paddingTop: 2 },
  storeName: { fontSize: 16, fontWeight: '600', color: Colors.text },
  price: { fontSize: 16, fontWeight: '700', color: Colors.text, fontVariant: ['tabular-nums'] },
});
