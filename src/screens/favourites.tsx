import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PromoEnd } from '@/components/promo-end';
import { Badge, Body, Card, ChainDot, Divider, Field, Heading, Row } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { CHAINS } from '@/data/catalog';
import { addEntry, priceEntry, type EntryPrices } from '@/engine/favourites';
import { formatEuro } from '@/engine/pricing';
import { loadProducts } from '@/services/feed';
import { useData } from '@/state/data';
import { useProfile } from '@/state/profile';
import type { ChainId, CityPrices, Offer, ProductRow, Profile } from '@/types';
import { getLang, nameOf, t } from '@/i18n';

const unitLabel = (u: 'kg' | 'l' | 'pc') => (getLang() === 'bg' ? { kg: 'кг', l: 'л', pc: 'бр.' } : { kg: 'kg', l: 'l', pc: 'pc' })[u];

/** A product row as an Offer, so promo badges work the same as elsewhere. */
const asOffer = (r: ProductRow): Offer => ({ n: r[2], p: r[3], ...(r[4] != null && { pp: r[4] }), ...(r[5] && { pe: r[5] }), ...(r[6] && { pb: 1 as const }) });

function ProductLine({ row, showChain = true }: { row: ProductRow; showChain?: boolean }) {
  const offer = asOffer(row);
  return (
    <Row style={styles.line}>
      {showChain ? <View style={{ paddingTop: 5 }}><ChainDot color={CHAINS[row[0]].color} /></View> : null}
      <View style={{ flex: 1, gap: 2 }}>
        {showChain ? <Text style={styles.chain}>{CHAINS[row[0]].name}</Text> : null}
        <Body muted style={{ fontSize: 13 }}>{row[2]}</Body>
        {offer.pp != null ? (
          <Row style={{ gap: 6, flexWrap: 'wrap' }}>
            <Badge label={t('Promo {price} (was {was})', { price: formatEuro(offer.pp), was: formatEuro(offer.p) })} />
            <PromoEnd offer={offer} />
          </Row>
        ) : null}
      </View>
      <Text style={styles.price}>{formatEuro(offer.pp ?? offer.p)}</Text>
    </Row>
  );
}

function Prices({ prices }: { prices: EntryPrices }) {
  const [open, setOpen] = useState(false);
  if (prices.kind === 'none') return <Body muted style={{ fontSize: 13 }}>{t('No official price reported for this product')}</Body>;
  if (prices.kind === 'type') {
    const { item, best } = prices;
    return (
      <View style={{ gap: Spacing.xs }}>
        <Body muted style={{ fontSize: 13 }}>{t('Cheapest {food}', { food: nameOf(item).toLowerCase() })}</Body>
        {best.map((b) => (
          <Row key={b.chain} style={styles.line}>
            <View style={{ paddingTop: 5 }}><ChainDot color={CHAINS[b.chain].color} /></View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.chain}>{CHAINS[b.chain].name}</Text>
              <Body muted style={{ fontSize: 13 }}>{b.offer.n}</Body>
              {b.offer.pp != null ? <View style={{ flexDirection: 'row' }}><PromoEnd offer={b.offer} /></View> : null}
            </View>
            <Text style={styles.price}>{formatEuro(b.unitPrice)}/{unitLabel(item.unit)}</Text>
          </Row>
        ))}
      </View>
    );
  }
  const more = prices.count > prices.best.length;
  const moreLabel = prices.count > prices.all.length
    ? t('Show the {n} cheapest of {total}', { n: prices.all.length, total: prices.count })
    : t('Show all {n} matches', { n: prices.count });
  return (
    <View style={{ gap: Spacing.xs }}>
      {(open ? prices.all : prices.best).map((r, i) => <ProductLine key={`${r[0]}-${r[2]}-${i}`} row={r} />)}
      {more ? (
        <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={8}>
          <Text style={styles.link}>{open ? t('Show the cheapest per store') : moreLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function EntryList({ field, title, hint, city, chains, rows }: {
  field: 'favourites' | 'oftenBought';
  title: string;
  hint: string;
  city: CityPrices | null;
  chains: ChainId[];
  rows: ProductRow[] | null;
}) {
  const { profile, update } = useProfile();
  const [text, setText] = useState('');
  const list = profile[field];
  const add = () => {
    const next = addEntry(list, text);
    if (next !== list) update({ [field]: next } as Partial<Profile>);
    setText('');
  };
  // memoised by the React Compiler
  const priced = list.map((e) => ({ entry: e, prices: priceEntry(e, rows, city, chains) }));

  return (
    <Card>
      <Heading>{title}</Heading>
      <Row style={{ gap: Spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Field placeholder={t('Add a product…')} value={text} onChangeText={setText} onSubmitEditing={add} returnKeyType="done" autoCorrect={false} accessibilityLabel={title} />
        </View>
        <Pressable onPress={add} accessibilityRole="button" accessibilityLabel={t('Add')} style={({ pressed }) => [styles.add, pressed && { opacity: 0.8 }]}>
          <Text style={styles.addText}>+</Text>
        </Pressable>
      </Row>
      {list.length === 0 ? <Body muted style={{ fontSize: 14 }}>{hint}</Body> : null}
      {priced.map(({ entry, prices }, i) => (
        <View key={entry} style={{ gap: Spacing.sm }}>
          {i ? <Divider /> : null}
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.entry}>{entry}</Text>
            <Pressable
              onPress={() => update({ [field]: list.filter((x) => x !== entry) } as Partial<Profile>)}
              accessibilityRole="button"
              accessibilityLabel={t('Remove {name}', { name: entry })}
              hitSlop={10}
              style={styles.remove}>
              <Text style={styles.removeText}>×</Text>
            </Pressable>
          </Row>
          <Prices prices={prices} />
        </View>
      ))}
    </Card>
  );
}

/** Favourites and most bought: typed by the user, priced at their stores, and they steer the menu. */
export function Favourites({ city }: { city: CityPrices | null }) {
  const { profile } = useProfile();
  const { refreshes } = useData();
  // the user's chains, even while city prices are still loading (rows only exist for chains in town)
  const chains = profile.chains;
  const ekatte = profile.city?.ekatte;
  const [products, setProducts] = useState<{ ekatte: string; rows: ProductRow[] } | null>(null);

  useEffect(() => {
    if (!ekatte) return;
    let live = true;
    loadProducts(ekatte).then((p) => live && p && setProducts({ ekatte, rows: p.rows }));
    return () => { live = false; };
  }, [ekatte, refreshes]);
  const rows = products && products.ekatte === ekatte ? products.rows : null;

  return (
    <>
      <EntryList
        field="favourites"
        title={t('Favourites')}
        hint={t('Type the groceries you love, brands too (e.g. кисело мляко Балкан). You get their best price, and they lead your menu.')}
        city={city}
        chains={chains}
        rows={rows}
      />
      <EntryList
        field="oftenBought"
        title={t('I buy most often')}
        hint={t('Type what you buy most (e.g. пиле, домати). Your menu is planned around it.')}
        city={city}
        chains={chains}
        rows={rows}
      />
      <Body muted style={{ fontSize: 12 }}>{t('Official КЗП prices. Checkout discounts like BILLA Card aren’t included.')}</Body>
    </>
  );
}

const styles = StyleSheet.create({
  line: { alignItems: 'flex-start', paddingLeft: Spacing.xs },
  chain: { fontSize: 15, fontWeight: '600', color: Colors.text },
  price: { fontSize: 15, fontWeight: '700', color: Colors.text, fontVariant: ['tabular-nums'] },
  entry: { flex: 1, fontSize: 16, fontWeight: '600', color: Colors.text },
  link: { fontSize: 14, fontWeight: '600', color: Colors.forest, paddingLeft: Spacing.xs },
  add: { width: 50, height: 50, borderRadius: Radius.md, backgroundColor: Colors.forest, alignItems: 'center', justifyContent: 'center' },
  addText: { color: Colors.white, fontSize: 26, fontWeight: '600', lineHeight: 28 },
  remove: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.cream },
  removeText: { fontSize: 22, color: Colors.textMuted, lineHeight: 24 },
});
