import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { LoadingRow } from '@/components/preferences';
import { Badge, Body, Button, Card, ChainDot, Divider, Heading, Row, Screen, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { CHAINS } from '@/data/catalog';
import { formatEuro } from '@/engine/pricing';
import { freshnessLabel } from '@/services/feed';
import { formatKm } from '@/services/stores';
import { useData } from '@/state/data';
import { useProfile } from '@/state/profile';

export function Home() {
  const { profile } = useProfile();
  const { city, citySource, loading, error, list, recommendation: rec, stores, checked } = useData();

  const fresh = city ? freshnessLabel(city.date) : null;
  const total = rec?.best.productTotal ?? 0;
  const budget = list?.budget ?? 0;
  const left = budget - total;
  const boughtCount = rec ? rec.best.lines.filter((l) => checked[l.line.item.id]).length : 0;

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <Text style={styles.brand}>Avanta</Text>
        <Title>Your week</Title>
        {fresh ? (
          <Row>
            <Badge label={fresh.stale ? 'May be outdated' : 'Official КЗП data'} tone={fresh.stale ? 'danger' : 'sage'} />
            <Body muted style={{ flex: 1, fontSize: 13 }}>
              {fresh.text}
              {citySource === 'bundled' ? ' · offline snapshot' : citySource === 'cache' ? ' · saved copy' : ''}
            </Body>
          </Row>
        ) : null}
      </View>

      {loading && !city ? <LoadingRow label="Loading prices…" /> : null}
      {error ? (
        <Card tone="danger">
          <Body>{error}</Body>
        </Card>
      ) : null}

      {rec && list ? (
        <>
          <Card tone="forest">
            <Text style={styles.onDarkMuted}>Weekly budget {formatEuro(budget)}</Text>
            <Row style={{ alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <View>
                <Text style={styles.big}>{formatEuro(total)}</Text>
                <Text style={styles.onDarkMuted}>estimated shop</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.bigSmall, left < 0 && { color: '#F3B8AE' }]}>{formatEuro(Math.abs(left))}</Text>
                <Text style={styles.onDarkMuted}>{left >= 0 ? 'left over' : 'over budget'}</Text>
              </View>
            </Row>
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${Math.min(100, (total / Math.max(budget, 1)) * 100)}%` }]} />
            </View>
            {rec.savingVsAverage > 0 ? (
              <Text style={styles.gold}>You save {formatEuro(rec.savingVsAverage)} compared with the average store</Text>
            ) : null}
          </Card>

          <Card>
            <Heading>{rec.best.chains.length > 1 ? 'Shop at two stores' : 'Best store this week'}</Heading>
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
                        {lines.length} items{nearest ? ` · ${formatKm(nearest.distanceKm)} away` : ''}
                      </Body>
                    </View>
                  </Row>
                  <Text style={styles.price}>{formatEuro(sub)}</Text>
                </Row>
              );
            })}
            <Body muted style={{ fontSize: 14 }}>{rec.reason}</Body>
            {rec.best.missing ? <Body muted style={{ fontSize: 14 }}>{rec.best.missing} item(s) not available at these stores.</Body> : null}
            <Button label={boughtCount ? `Continue list (${boughtCount}/${rec.best.lines.length})` : 'Open shopping list'} onPress={() => router.navigate('/list')} />
          </Card>

          <Card>
            <Heading>The same list at each store</Heading>
            {rec.singleStore.map((p) => (
              <Row key={p.chains[0]} style={{ justifyContent: 'space-between' }}>
                <Row style={{ flex: 1 }}>
                  <ChainDot color={CHAINS[p.chains[0]].color} />
                  <Text style={styles.storeName}>{CHAINS[p.chains[0]].name}</Text>
                  {p.missing ? <Badge label={`${p.missing} missing`} tone="danger" /> : null}
                </Row>
                <Text style={[styles.price, p === rec.singleStore[0] && { color: Colors.forest }]}>{formatEuro(p.productTotal)}</Text>
              </Row>
            ))}
          </Card>

          {list.dropped.length || list.overBudget ? (
            <Card tone="gold">
              <Heading>Budget is tight</Heading>
              <Body>
                {list.dropped.length ? `Left out to stay in budget: ${list.dropped.map((i) => i.en.toLowerCase()).join(', ')}. ` : ''}
                {list.overBudget ? 'Even the basics cost more than your budget. Consider raising it in Profile.' : ''}
              </Body>
            </Card>
          ) : null}
        </>
      ) : null}

      {profile.location ? (
        <Card>
          <Heading>Nearby stores</Heading>
          {stores.length === 0 ? <Body muted>No supported stores found within {profile.radiusKm} km.</Body> : null}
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

const styles = StyleSheet.create({
  brand: { fontSize: 13, fontWeight: '800', letterSpacing: 3, color: Colors.gold, textTransform: 'uppercase' },
  big: { fontSize: 40, fontWeight: '700', color: Colors.white, letterSpacing: -1 },
  bigSmall: { fontSize: 24, fontWeight: '700', color: Colors.white },
  onDarkMuted: { color: '#C9D8CE', fontSize: 14 },
  gold: { color: '#E7CF97', fontSize: 14, fontWeight: '600' },
  bar: { height: 6, borderRadius: 3, backgroundColor: '#2F6650', overflow: 'hidden', marginVertical: Spacing.xs },
  barFill: { height: 6, borderRadius: 3, backgroundColor: Colors.gold },
  storeName: { fontSize: 16, fontWeight: '600', color: Colors.text },
  price: { fontSize: 16, fontWeight: '700', color: Colors.text, fontVariant: ['tabular-nums'] },
});
