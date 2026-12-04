import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LoadingRow } from '@/components/preferences';
import { Badge, Body, Card, ChainDot, Chip, ChipRow, Divider, Field, Row, Screen, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { CATALOG, CHAINS, type CatalogItem } from '@/data/catalog';
import { effectivePrice, formatEuro } from '@/engine/pricing';
import { freshnessLabel } from '@/services/feed';
import { useData } from '@/state/data';
import { useProfile } from '@/state/profile';
import type { ChainId, CityPrices, Offer } from '@/types';
import { getLang, nameOf, t } from '@/i18n';
import { PromoEnd } from '@/components/promo-end';

const unitLabel = (u: 'kg' | 'l' | 'pc') => (getLang() === 'bg' ? { kg: 'кг', l: 'л', pc: 'бр.' } : { kg: 'kg', l: 'l', pc: 'pc' })[u];

type ChainBest = { chain: ChainId; offer: Offer; unitPrice: number };

function bestPerChain(city: CityPrices, chains: ChainId[], item: CatalogItem): ChainBest[] {
  const out: ChainBest[] = [];
  for (const chain of chains) {
    let best: ChainBest | null = null;
    for (const cat of item.cats) {
      for (const offer of city.prices[chain]?.[String(cat)] ?? []) {
        if (!offer.q || offer.u !== item.unit) continue;
        const unitPrice = effectivePrice(offer) / offer.q;
        if (!best || unitPrice < best.unitPrice) best = { chain, offer, unitPrice };
      }
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => a.unitPrice - b.unitPrice);
}

function CompareRow({ item, rows }: { item: CatalogItem; rows: ChainBest[] }) {
  const [open, setOpen] = useState(false);
  const best = rows[0];
  const worst = rows.at(-1)!;
  const spread = rows.length > 1 ? Math.round((1 - best.unitPrice / worst.unitPrice) * 100) : 0;
  return (
    <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ gap: Spacing.sm }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text style={styles.itemName}>{nameOf(item)}</Text>
          {getLang() === 'en' ? <Body muted style={{ fontSize: 13 }}>{item.bg}</Body> : null}
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.price}>
            {formatEuro(best.unitPrice)}/{unitLabel(item.unit)}
          </Text>
          <Row style={{ gap: 4 }}>
            <ChainDot color={CHAINS[best.chain].color} />
            <Body muted style={{ fontSize: 13 }}>{CHAINS[best.chain].name}</Body>
          </Row>
        </View>
      </Row>
      {spread >= 15 && !open ? <Badge label={t('Up to {n}% cheaper than other stores', { n: spread })} tone="sage" /> : null}
      {open
        ? rows.map((r) => (
            <Row key={r.chain} style={styles.detail}>
              <ChainDot color={CHAINS[r.chain].color} />
              <View style={{ flex: 1 }}>
                <Text style={styles.detailName}>{CHAINS[r.chain].name}</Text>
                <Body muted style={{ fontSize: 13 }} >{r.offer.n}</Body>
                {r.offer.pp != null ? (
                  <Row style={{ gap: 6, flexWrap: 'wrap' }}>
                    <Badge label={t('Promo {price} (was {was})', { price: formatEuro(r.offer.pp), was: formatEuro(r.offer.p) })} />
                    <PromoEnd offer={r.offer} />
                  </Row>
                ) : null}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.detailPrice}>{formatEuro(effectivePrice(r.offer))}</Text>
                <Body muted style={{ fontSize: 12 }}>
                  {formatEuro(r.unitPrice)}/{unitLabel(item.unit)}
                  {r.offer.e ? '*' : ''}
                </Body>
              </View>
            </Row>
          ))
        : null}
    </Pressable>
  );
}

type Promo = { chain: ChainId; offer: Offer; off: number; label: string };

export function Deals() {
  const { profile } = useProfile();
  const { city, loading } = useData();
  const [mode, setMode] = useState<'compare' | 'promos'>('compare');
  const [query, setQuery] = useState('');
  const chains = profile.chains.filter((c) => city?.prices[c]);

  const compare = useMemo(() => {
    if (!city) return [];
    const q = query.trim().toLowerCase();
    return CATALOG.filter((i) => !q || i.en.toLowerCase().includes(q) || i.bg.toLowerCase().includes(q))
      .map((item) => ({ item, rows: bestPerChain(city, chains, item) }))
      .filter((r) => r.rows.length);
  }, [city, chains, query]);

  const promos = useMemo(() => {
    if (!city) return [];
    const labels = new Map<string, string>();
    for (const i of CATALOG) for (const c of i.cats) labels.set(String(c), nameOf(i));
    const out: Promo[] = [];
    const q = query.trim().toLowerCase();
    for (const chain of chains) {
      for (const [cat, offers] of Object.entries(city.prices[chain] ?? {})) {
        for (const offer of offers) {
          if (offer.pp == null) continue;
          if (q && !offer.n.toLowerCase().includes(q)) continue;
          out.push({ chain, offer, off: 1 - offer.pp / offer.p, label: labels.get(cat) ?? '' });
        }
      }
    }
    return out.sort((a, b) => b.off - a.off).slice(0, 60);
  }, [city, chains, query]);

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <Title>{t('Prices')}</Title>
        {city ? <Body muted>{freshnessLabel(city.date).text} · {profile.city?.name}</Body> : null}
      </View>
      <ChipRow>
        <Chip label={t('Compare')} selected={mode === 'compare'} onPress={() => setMode('compare')} />
        <Chip label={t('Promotions')} selected={mode === 'promos'} onPress={() => setMode('promos')} />
      </ChipRow>
      <Field placeholder={mode === 'compare' ? t('Search food (e.g. eggs, ориз)') : t('Search promotions')} value={query} onChangeText={setQuery} autoCorrect={false} />

      {loading && !city ? <LoadingRow label={t('Loading prices…')} /> : null}

      {mode === 'compare' ? (
        <Card>
          {compare.length === 0 ? <Body muted>{t('No matches.')}</Body> : null}
          {compare.map((r, i) => (
            <View key={r.item.id}>
              {i ? <Divider /> : null}
              <CompareRow item={r.item} rows={r.rows} />
            </View>
          ))}
          <Body muted style={{ fontSize: 12 }}>{t('Tap a row to see each store. * pack size estimated.')}</Body>
        </Card>
      ) : (
        <Card>
          {promos.length === 0 ? <Body muted>{t('No promotions reported at your stores.')}</Body> : null}
          {promos.map((p, i) => (
            <View key={`${p.chain}-${p.offer.n}-${i}`}>
              {i ? <Divider /> : null}
              <Row style={{ alignItems: 'flex-start' }}>
                <View style={{ paddingTop: 6 }}>
                  <ChainDot color={CHAINS[p.chain].color} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.detailName}>{p.offer.n}</Text>
                  <Body muted style={{ fontSize: 13 }}>
                    {CHAINS[p.chain].name}
                    {p.label ? ` · ${p.label}` : ''}
                  </Body>
                  <View style={{ flexDirection: 'row' }}>
                    <PromoEnd offer={p.offer} />
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                  <Text style={styles.detailPrice}>{formatEuro(p.offer.pp!)}</Text>
                  <Text style={styles.was}>{formatEuro(p.offer.p)}</Text>
                  <Badge label={`−${Math.round(p.off * 100)}%`} />
                </View>
              </Row>
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  itemName: { fontSize: 16, fontWeight: '600', color: Colors.text },
  price: { fontSize: 16, fontWeight: '700', color: Colors.forest, fontVariant: ['tabular-nums'] },
  detail: { alignItems: 'flex-start', paddingLeft: Spacing.xs },
  detailName: { fontSize: 15, fontWeight: '600', color: Colors.text },
  detailPrice: { fontSize: 15, fontWeight: '700', color: Colors.text, fontVariant: ['tabular-nums'] },
  was: { fontSize: 12, color: Colors.textMuted, textDecorationLine: 'line-through' },
});
