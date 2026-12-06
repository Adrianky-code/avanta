import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { BackButton, Badge, Body, Card, ChainDot, Chip, Divider, Heading, Row, Screen, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { APPLIANCES, CHAINS, ITEM_BY_ID } from '@/data/catalog';
import { RECIPE_BY_ID, SLOT_LABEL, stepsOf } from '@/data/recipes';
import { servingCost } from '@/engine/planner';
import { formatAmount, formatEuro } from '@/engine/pricing';
import { useData } from '@/state/data';
import { useProfile } from '@/state/profile';
import { getLang, nameOf, t, tn } from '@/i18n';

export function RecipeScreen() {
  const { id, portions: portionsParam } = useLocalSearchParams<{ id: string; portions?: string }>();
  const { profile, update } = useProfile();
  const { plan, unitCost, recommendation } = useData();
  const recipe = RECIPE_BY_ID[id];
  const facts = plan?.facts[recipe?.id ?? ''];
  const portions = Math.min(50, Math.max(1, parseInt(portionsParam ?? '', 10) || profile.household || 1));

  const likedRecipes = profile.likedRecipes ?? [];
  const liked = !!recipe && likedRecipes.includes(recipe.id);

  if (!recipe || !plan || !facts) {
    return (
      <Screen tabs={false}>
        <BackButton />
        <Body muted>{t('This recipe doesn’t fit your current settings.')}</Body>
      </Screen>
    );
  }

  const storeOf = (itemId: string) => recommendation?.best.lines.find((l) => l.line.item.id === itemId)?.priced?.chain;
  const usable = recipe.needs?.filter((a) => profile.appliances.includes(a)) ?? [];
  const skippedOptional = recipe.ingredients.filter((i) => i.optional && !facts.ingredients.some((f) => f.item.id === i.item));

  return (
    <Screen tabs={false}>
      <BackButton />
      <View style={{ gap: 4 }}>
        <Text style={styles.slots}>{recipe.slots.map((s) => SLOT_LABEL[s]).join(' · ')}{recipe.premium ? ` · ${t('★ Premium')}` : ''}</Text>
        <Title>{nameOf(recipe)}</Title>
        {getLang() === 'en' ? <Body muted>{recipe.bg}</Body> : null}
      </View>
      <View style={{ gap: 4 }}>
        <Row>
          <Chip
            label={liked ? t('♥ You like this') : t('♡ I like this')}
            selected={liked}
            onPress={() => update({ likedRecipes: liked ? likedRecipes.filter((x) => x !== recipe.id) : [...likedRecipes, recipe.id] })}
          />
        </Row>
        {liked ? <Body muted style={{ fontSize: 13 }}>{t('Avanta plans this dish more often, as long as it fits your food choices, kitchen and budget.')}</Body> : null}
      </View>

      <Row style={{ flexWrap: 'wrap', gap: Spacing.sm }}>
        <Badge label={t('{n} min', { n: recipe.minutes })} tone="sage" />
        <Badge label={t('{amount} per serving', { amount: formatEuro(servingCost(plan, recipe.id, unitCost)) })} />
        <Badge label={t('{n} kcal', { n: facts.kcal })} tone="sage" />
        <Badge label={t('{n} g protein', { n: facts.protein })} tone="sage" />
      </Row>
      {usable.length ? (
        <Body muted style={{ fontSize: 14 }}>
          {t('With your {appliances}.', { appliances: usable.map((a) => APPLIANCES.find((x) => x.id === a)?.label.toLowerCase()).join(t(' or ')) })}
        </Body>
      ) : null}

      <Card>
        <Heading>{tn(portions, 'Ingredients for {n} serving', 'Ingredients for {n} servings')}</Heading>
        {facts.ingredients.map((ing, i) => {
          const chain = storeOf(ing.item.id);
          return (
            <View key={ing.item.id}>
              {i ? <Divider /> : null}
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ingredient}>
                    {nameOf(ing.item)}
                    {ing.optional ? <Text style={styles.optional}>  {t('optional')}</Text> : null}
                  </Text>
                  {getLang() === 'en' ? <Body muted style={{ fontSize: 13 }}>{ing.item.bg}</Body> : null}
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.amount}>{formatAmount(ing.qty * portions, ing.item.unit)}</Text>
                  {chain ? (
                    <Row style={{ gap: 4 }}>
                      <ChainDot color={CHAINS[chain].color} />
                      <Body muted style={{ fontSize: 12 }}>{CHAINS[chain].name}</Body>
                    </Row>
                  ) : ing.optional ? (
                    <Body muted style={{ fontSize: 12 }}>{t('if you have it')}</Body>
                  ) : null}
                </View>
              </Row>
            </View>
          );
        })}
        <Body muted style={{ fontSize: 13 }}>{t('Plus salt, pepper and spices.')}</Body>
        {skippedOptional.length ? (
          <Body muted style={{ fontSize: 13 }}>{t('Left out for you: {items}.', { items: skippedOptional.map((i) => nameOf(ITEM_BY_ID[i.item]).toLowerCase()).join(', ') })}</Body>
        ) : null}
      </Card>

      <Card>
        <Heading>{t('Method')}</Heading>
        {stepsOf(recipe).map((step, i) => (
          <Row key={i} style={{ alignItems: 'flex-start', gap: Spacing.md }}>
            <View style={styles.stepNum}>
              <Text style={styles.stepNumText}>{i + 1}</Text>
            </View>
            <Body style={{ flex: 1 }}>{step}</Body>
          </Row>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  slots: { fontSize: 13, fontWeight: '700', color: Colors.gold, textTransform: 'uppercase', letterSpacing: 0.8 },
  ingredient: { fontSize: 16, fontWeight: '600', color: Colors.text },
  optional: { fontSize: 13, fontWeight: '400', color: Colors.textMuted },
  amount: { fontSize: 15, fontWeight: '700', color: Colors.text },
  stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: Colors.sageLight, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { fontWeight: '700', color: Colors.forest },
});
