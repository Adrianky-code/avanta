import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { openLink } from '@/services/open-link';

import { PromoEnd } from '@/components/promo-end';
import { Body, Card, ChainDot, Divider, Field, Heading, Row } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { CHAINS } from '@/data/catalog';
import { addEntry, ebagFor, offersFor, priceEntry, suggest, type EntryPrices } from '@/engine/favourites';
import { tidyName } from '@/engine/names';
import { formatEuro, localDay, rowsWithoutEndedPromos } from '@/engine/pricing';
import { ebagPrice } from '@/services/ebag';
import { loadEbagIndex, loadOffers, loadProducts } from '@/services/feed';
import { useData } from '@/state/data';
import { useProfile } from '@/state/profile';
import { useToday } from '@/state/today';
import type { ChainId, CityPrices, EbagIndex, EbagPrice, Offer, OfferRow, ProductRow, Profile } from '@/types';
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
        <Body muted style={{ fontSize: 13 }}>{tidyName(row[2])}</Body>
        {offer.pp != null ? <View style={{ flexDirection: 'row' }}><PromoEnd offer={offer} /></View> : null}
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[styles.price, offer.pp != null && { color: Colors.forest }]}>{formatEuro(offer.pp ?? offer.p)}</Text>
        {offer.pp != null ? <Text style={styles.was} accessibilityLabel={t('was {price}', { price: formatEuro(offer.p) })}>{formatEuro(offer.p)}</Text> : null}
      </View>
    </Row>
  );
}

/** Opens a web search for prices of something the official data doesn't cover. */
function SearchOnline({ entry }: { entry: string }) {
  const q = encodeURIComponent(`${entry} ${getLang() === 'bg' ? 'цена' : 'price'}`);
  return (
    <Text style={styles.link} onPress={() => openLink(`https://www.google.com/search?q=${q}`)} accessibilityRole="link" suppressHighlighting>
      {t('Search prices online')} →
    </Text>
  );
}

/** A chain's own offer: its dates work like a promo's. */
function OfferLine({ row }: { row: OfferRow }) {
  const [chain, name, price, old, from, to] = row;
  const offer: Offer = { n: name, p: old ?? price, ...(old != null && { pp: price }), pe: to };
  const today = localDay();
  return (
    <Row style={styles.line}>
      <View style={{ paddingTop: 5 }}><ChainDot color={CHAINS[chain].color} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.chain}>{CHAINS[chain].name}</Text>
        <Body muted style={{ fontSize: 13 }}>{tidyName(name)}</Body>
        <Row style={{ gap: 6, flexWrap: 'wrap' }}>
          {from && from > today ? <Text style={styles.soon}>{t('From {date}', { date: from.slice(8, 10) + '.' + from.slice(5, 7) })}</Text> : null}
          <PromoEnd offer={offer} />
        </Row>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[styles.price, old != null && { color: Colors.forest }]}>{formatEuro(price)}</Text>
        {old != null ? <Text style={styles.was}>{formatEuro(old)}</Text> : null}
      </View>
    </Row>
  );
}

/** eBag prices for products КЗП doesn't list: read from eBag's pages by the phone, only for these entries. */
function EbagPrices({ rows }: { rows: EbagIndex['rows'] }) {
  const [found, setFound] = useState<EbagPrice[] | null>(null);
  const ids = rows.map((r) => r[0]).join(',');
  useEffect(() => {
    let live = true;
    Promise.all(rows.map(([id, slug]) => ebagPrice(id, slug))).then((p) => live && setFound(p.filter((x): x is EbagPrice => !!x)));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);
  if (!found?.length) return null;
  // same name, other pack sizes: the cheapest is enough
  const shown = found.filter((p) => !found.some((q) => q.name === p.name && q.price < p.price));
  return (
    <View style={{ gap: Spacing.xs }}>
      <Text style={styles.source}>{t('Online at eBag (for reference)')}</Text>
      {shown.map((p) => (
        <Row key={p.id} style={styles.line}>
          <View style={{ paddingTop: 5 }}><ChainDot color={Colors.textMuted} /></View>
          <View style={{ flex: 1, gap: 2 }}>
            <Body muted style={{ fontSize: 13 }}>{p.name}</Body>
            <Text style={styles.small} onPress={() => openLink(p.url)} accessibilityRole="link">{t('Open in eBag')} →</Text>
          </View>
          <Text style={styles.price}>{formatEuro(p.price)}</Text>
        </Row>
      ))}
    </View>
  );
}

/** Other sources for one entry: the chains' offers first (real store prices), then eBag. */
function MoreSources({ offers, ebag }: { offers: OfferRow[]; ebag: EbagIndex['rows'] }) {
  if (!offers.length && !ebag.length) return null;
  return (
    <View style={{ gap: Spacing.sm }}>
      {offers.length ? (
        <View style={{ gap: Spacing.xs }}>
          <Text style={styles.source}>{t('Chain offers')}</Text>
          {offers.slice(0, 5).map((r, i) => <OfferLine key={`${r[0]}-${r[1]}-${i}`} row={r} />)}
        </View>
      ) : null}
      {ebag.length ? <EbagPrices rows={ebag} /> : null}
    </View>
  );
}

function Prices({ entry, prices }: { entry: string; prices: EntryPrices }) {
  const [open, setOpen] = useState(false);
  if (prices.kind === 'none') {
    return (
      <View style={{ gap: Spacing.xs }}>
        <Body muted style={{ fontSize: 13 }}>{t('Shops don’t report this to КЗП, so there’s no official price. It stays in your favourites; a shorter name (just the product or the brand) may find similar products.')}</Body>
        <SearchOnline entry={entry} />
      </View>
    );
  }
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
              <Body muted style={{ fontSize: 13 }}>{tidyName(b.offer.n)}</Body>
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
    ? t('Show {n} of {total}', { n: prices.all.length, total: prices.count })
    : t('Show all {n} matches', { n: prices.count });
  const note = prices.kind === 'similar'
    ? t('Shops don’t report “{missing}” to КЗП. Closest products:', { missing: prices.missing.join(' ') })
    : prices.fuzzy ? t('Closest matches') : null;
  return (
    <View style={{ gap: Spacing.xs }}>
      {note ? <Body muted style={{ fontSize: 13 }}>{note}</Body> : null}
      {(open ? prices.all : prices.best).map((r, i) => <ProductLine key={`${r[0]}-${r[2]}-${i}`} row={r} />)}
      {more ? (
        <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={8}>
          <Text style={styles.link}>{open ? t('Show the cheapest per store') : moreLabel}</Text>
        </Pressable>
      ) : null}
      {prices.kind === 'similar' ? <SearchOnline entry={entry} /> : null}
    </View>
  );
}

function EntryList({ field, title, hint, city, chains, rows, offers, ebag, needEbag }: {
  field: 'favourites' | 'oftenBought';
  title: string;
  hint: string;
  city: CityPrices | null;
  chains: ChainId[];
  rows: ProductRow[] | null;
  offers: OfferRow[] | null;
  ebag: EbagIndex | null;
  needEbag: () => void;
}) {
  const { profile, update } = useProfile();
  const [text, setText] = useState('');
  const list = profile[field];
  const add = (value = text) => {
    const next = addEntry(list, value);
    if (next !== list) update({ [field]: next } as Partial<Profile>);
    setText('');
  };
  // memoised by the React Compiler
  const priced = list.map((e) => {
    const prices = priceEntry(e, rows, city, chains);
    // other sources only where the official lists have no exact product
    const missing = prices.kind !== 'products' || !!prices.fuzzy;
    return { entry: e, prices, offers: missing ? offersFor(e, offers, chains) : [], ebag: missing ? ebagFor(e, ebag) : [], missing };
  });
  const wantsEbag = rows != null && priced.some((p) => p.missing);
  useEffect(() => { if (wantsEbag) needEbag(); }, [wantsEbag, needEbag]);
  const taken = new Set(list.map((e) => e.toLowerCase()));
  const ideas = text.trim().length >= 2 ? suggest(text, rows, chains).filter((s) => !taken.has(s.toLowerCase())) : [];

  return (
    <Card>
      <Heading>{title}</Heading>
      <Row style={{ gap: Spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Field placeholder={t('Add a product…')} value={text} onChangeText={setText} onSubmitEditing={() => add()} submitBehavior="submit" returnKeyType="done" autoCorrect={false} accessibilityLabel={title} />
        </View>
        <Pressable onPress={() => add()} accessibilityRole="button" accessibilityLabel={t('Add')} style={({ pressed }) => [styles.add, pressed && { opacity: 0.8 }]}>
          <Text style={styles.addText}>+</Text>
        </Pressable>
      </Row>
      {ideas.length ? (
        <View style={styles.ideas}>
          {ideas.map((idea) => (
            <Pressable key={idea} onPress={() => add(idea)} accessibilityRole="button" accessibilityLabel={t('Add {name}', { name: idea })} style={({ pressed }) => [styles.idea, pressed && { backgroundColor: Colors.sageLight }]}>
              <Text style={styles.ideaText} numberOfLines={1}>+ {idea}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {list.length === 0 ? <Body muted style={{ fontSize: 14 }}>{hint}</Body> : null}
      {priced.map(({ entry, prices, offers: deals, ebag: online }, i) => (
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
          <MoreSources offers={deals} ebag={online} />
          {deals.length || online.length ? <Text style={styles.source}>{t('Official КЗП prices')}</Text> : null}
          <Prices entry={entry} prices={prices} />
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
  const today = useToday();
  const loaded = products && products.ekatte === ekatte ? products.rows : null;
  const rows = useMemo(() => (loaded ? rowsWithoutEndedPromos(loaded, today) : null), [loaded, today]);
  const [offers, setOffers] = useState<OfferRow[] | null>(null);
  const [ebag, setEbag] = useState<EbagIndex | null>(null);
  const [ebagWanted, setEbagWanted] = useState(false);
  useEffect(() => {
    let live = true;
    loadOffers().then((o) => live && o && setOffers(o.rows));
    return () => { live = false; };
  }, [refreshes]);
  useEffect(() => {
    if (!ebagWanted) return;
    let live = true;
    loadEbagIndex().then((x) => live && x && setEbag(x));
    return () => { live = false; };
  }, [ebagWanted, refreshes]);
  const needEbag = () => setEbagWanted(true);

  return (
    <>
      <EntryList
        field="favourites"
        title={t('Favourites')}
        hint={t('Type the groceries you love, brands too (e.g. кисело мляко Балкан). You get their best price, and they lead your menu.')}
        city={city}
        chains={chains}
        rows={rows}
        offers={offers}
        ebag={ebag}
        needEbag={needEbag}
      />
      <EntryList
        field="oftenBought"
        title={t('I buy most often')}
        hint={t('Type what you buy most (e.g. пиле, домати). Your menu is planned around it.')}
        city={city}
        chains={chains}
        rows={rows}
        offers={offers}
        ebag={ebag}
        needEbag={needEbag}
      />
      <Body muted style={{ fontSize: 12 }}>{t('Official КЗП prices, plus the chains’ own offers and eBag online prices for products КЗП doesn’t list. Checkout discounts like BILLA Card aren’t included.')}</Body>
    </>
  );
}

const styles = StyleSheet.create({
  line: { alignItems: 'flex-start', paddingLeft: Spacing.xs },
  chain: { fontSize: 15, fontWeight: '600', color: Colors.text },
  price: { fontSize: 15, fontWeight: '700', color: Colors.text, fontVariant: ['tabular-nums'] },
  entry: { flex: 1, fontSize: 16, fontWeight: '600', color: Colors.text },
  source: { fontSize: 12, fontWeight: '700', color: Colors.gold, textTransform: 'uppercase', letterSpacing: 0.5, paddingLeft: Spacing.xs },
  small: { fontSize: 13, fontWeight: '600', color: Colors.forest },
  soon: { fontSize: 12, fontWeight: '700', color: Colors.forest, paddingVertical: 3 },
  was: { fontSize: 12, color: Colors.textMuted, textDecorationLine: 'line-through', fontVariant: ['tabular-nums'] },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  idea: { borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.sage, backgroundColor: Colors.white, paddingHorizontal: 12, paddingVertical: 8, maxWidth: '100%' },
  ideaText: { fontSize: 14, color: Colors.forest, fontWeight: '600' },
  link: { fontSize: 14, fontWeight: '600', color: Colors.forest, paddingLeft: Spacing.xs },
  add: { width: 50, height: 50, borderRadius: Radius.md, backgroundColor: Colors.forest, alignItems: 'center', justifyContent: 'center' },
  addText: { color: Colors.white, fontSize: 26, fontWeight: '600', lineHeight: 28 },
  remove: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.cream },
  removeText: { fontSize: 22, color: Colors.textMuted, lineHeight: 24 },
});
