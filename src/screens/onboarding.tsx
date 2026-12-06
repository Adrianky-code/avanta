import { useState, type ComponentType } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BudgetEditor,
  ChainsEditor,
  FoodEditor,
  KitchenEditor,
  LanguageEditor,
  LocationEditor,
  MealsEditor,
  PrioritiesEditor,
  TravelEditor,
} from '@/components/preferences';
import { Body, Button, Row, Screen, Title } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useProfile } from '@/state/profile';
import type { Profile } from '@/types';
import { msg, t } from '@/i18n';

type Step = {
  title: string;
  subtitle: string;
  Editor?: ComponentType;
  canContinue?: (p: Profile) => boolean;
};

function Welcome() {
  return (
    <View style={{ gap: Spacing.lg }}>
      <LanguageEditor />
      {[
        [t('Real prices'), t('Daily prices that Lidl, Kaufland, BILLA, T MARKET, Fantastico, CBA (Бурлекс) and KAM report to the Consumer Protection Commission (КЗП).')],
        [t('Your budget'), t('A weekly list that fits what you want to spend.')],
        [t('Fewer trips'), t('A second store only when the savings are worth the trip.')],
      ].map(([h, b]) => (
        <View key={h} style={styles.point}>
          <Text style={styles.pointTitle}>{h}</Text>
          <Body muted>{b}</Body>
        </View>
      ))}
    </View>
  );
}

const STEPS: Step[] = [
  { title: msg('Spend smarter.\nLive better.'), subtitle: msg('Avanta builds your grocery list from real prices at shops near you.'), Editor: Welcome },
  { title: msg('Your budget'), subtitle: msg('How much do you want to spend on groceries?'), Editor: BudgetEditor, canContinue: (p) => p.budget.amount > 0 },
  { title: msg('Where you shop'), subtitle: msg('We use your location to find supermarkets and prices in your city.'), Editor: LocationEditor, canContinue: (p) => !!p.city },
  { title: msg('Your stores'), subtitle: msg('Pick the chains you’re happy to shop at.'), Editor: ChainsEditor, canContinue: (p) => p.chains.length > 0 },
  { title: msg('Your kitchen'), subtitle: msg('So we only suggest food you can actually cook.'), Editor: KitchenEditor },
  { title: msg('What you eat'), subtitle: msg('Preferences, allergies and ingredients to skip.'), Editor: FoodEditor },
  { title: msg('Your priorities'), subtitle: msg('What matters most in your food?'), Editor: PrioritiesEditor, canContinue: (p) => p.priorities.length > 0 },
  { title: msg('Meals at home'), subtitle: msg('Which meals should Avanta plan for you?'), Editor: MealsEditor, canContinue: (p) => p.meals.length > 0 },
  { title: msg('Getting there'), subtitle: msg('Helps decide if a second store is worth the trip.'), Editor: TravelEditor },
];

export function Onboarding() {
  const { profile, update } = useProfile();
  const [step, setStep] = useState(0);
  const insets = useSafeAreaInsets();
  const current = STEPS[step];
  const last = step === STEPS.length - 1;
  const ok = current.canContinue ? current.canContinue(profile) : true;
  const Editor = current.Editor;

  return (
    <View style={{ flex: 1, backgroundColor: Colors.cream }}>
      {/* a new key per step starts each step at the top */}
      <Screen tabs={false} key={step}>
        <View style={styles.progress}>
          {STEPS.map((_, i) => (
            <View key={i} style={[styles.progressDot, i <= step && { backgroundColor: Colors.forest }]} />
          ))}
        </View>
        {step === 0 ? <Text style={styles.brand}>Avanta</Text> : null}
        <Title>{t(current.title)}</Title>
        <Body muted>{t(current.subtitle)}</Body>
        {Editor ? <Editor /> : null}
      </Screen>
      <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.md }]}>
        <Row style={{ gap: Spacing.md }}>
          {step > 0 ? <Button label={t('Back')} variant="secondary" onPress={() => setStep(step - 1)} style={{ flex: 1 }} /> : null}
          <Button
            label={last ? t('Plan my week') : step === 0 ? t('Get started') : t('Continue')}
            disabled={!ok}
            onPress={() => (last ? update({ onboarded: true }) : setStep(step + 1))}
            style={{ flex: 2 }}
          />
        </Row>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { fontSize: 15, fontWeight: '800', letterSpacing: 3, color: Colors.gold, textTransform: 'uppercase' },
  progress: { flexDirection: 'row', gap: 6 },
  progressDot: { flex: 1, height: 4, borderRadius: 2, backgroundColor: Colors.border },
  point: { gap: 4, padding: Spacing.lg, borderRadius: Radius.lg, backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.border },
  pointTitle: { fontSize: 17, fontWeight: '700', color: Colors.forest },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    backgroundColor: Colors.cream,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
});
