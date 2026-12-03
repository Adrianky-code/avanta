import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { formatEuro } from '@/engine/pricing';
import { t } from '@/i18n';

const PLOT_HEIGHT = 120;

type Bar = { label: string; value: number; detail: string; over?: boolean };

/**
 * Vertical bar chart: one series, thin bars with rounded tops anchored to the baseline,
 * an optional dashed reference line, and tap-to-read values (the mobile hover).
 */
export function BarChart({ bars, reference, referenceLabel, initial }: { bars: Bar[]; reference?: number; referenceLabel?: string; initial?: number }) {
  const [selected, setSelected] = useState<number | null>(initial ?? null);
  const max = Math.max(1, reference ?? 0, ...bars.map((b) => b.value)) * 1.1;
  const peak = bars.reduce((best, b, i) => (b.value > bars[best].value ? i : best), 0);
  const shown = selected ?? (bars[peak]?.value ? peak : null);

  return (
    <View style={{ gap: Spacing.sm }}>
      <Text style={styles.readout} accessibilityLiveRegion="polite">
        {shown != null ? `${bars[shown].detail}: ${formatEuro(bars[shown].value)}` : t('Tap a bar to see the amount')}
      </Text>
      <View style={[styles.plot, { height: PLOT_HEIGHT }]}>
        {reference ? (
          <View style={[styles.reference, { bottom: (reference / max) * PLOT_HEIGHT }]} pointerEvents="none">
            {referenceLabel ? <Text style={styles.referenceLabel}>{referenceLabel}</Text> : null}
          </View>
        ) : null}
        {bars.map((b, i) => {
          const h = b.value > 0 ? Math.max(3, (b.value / max) * PLOT_HEIGHT) : 0;
          return (
            <Pressable
              key={i}
              onPress={() => setSelected(i === selected ? null : i)}
              accessibilityRole="button"
              accessibilityLabel={`${b.detail}: ${formatEuro(b.value)}${b.over ? t(', over budget') : ''}`}
              style={styles.slot}>
              {b.over && h ? <Text style={styles.over}>{t('over')}</Text> : null}
              <View
                style={[
                  styles.bar,
                  { height: h, backgroundColor: b.over ? Colors.danger : Colors.forest },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.axis}>
        {bars.map((b, i) => (
          <Text key={i} style={[styles.axisLabel, shown === i && { color: Colors.text, fontWeight: '700' }]}>
            {b.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** Horizontal bars with the name and value as text, so identity never depends on color. */
export function HBars({ rows }: { rows: { label: string; value: number; dot?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <View style={{ gap: Spacing.md }}>
      {rows.map((r) => (
        <View key={r.label} style={{ gap: 4 }}>
          <View style={styles.hRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {r.dot ? <View style={[styles.dot, { backgroundColor: r.dot }]} /> : null}
              <Text style={styles.hLabel}>{r.label}</Text>
            </View>
            <Text style={styles.hValue}>{formatEuro(r.value)}</Text>
          </View>
          <View style={styles.hTrack}>
            <View style={[styles.hBar, { width: `${(r.value / max) * 100}%` }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  readout: { fontSize: 14, color: Colors.textMuted, fontVariant: ['tabular-nums'] },
  plot: { flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderBottomColor: Colors.border },
  slot: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: '56%', maxWidth: 28, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  over: { fontSize: 10, fontWeight: '700', color: Colors.danger, marginBottom: 2 },
  reference: { position: 'absolute', left: 0, right: 0, zIndex: 2, borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: Colors.gold },
  referenceLabel: { position: 'absolute', right: 0, top: -17, fontSize: 11, color: '#7A5B1E', backgroundColor: Colors.white, paddingHorizontal: 4, borderRadius: 4, overflow: 'hidden' },
  axis: { flexDirection: 'row' },
  axisLabel: { flex: 1, textAlign: 'center', fontSize: 11, color: Colors.textMuted },
  hRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hLabel: { fontSize: 15, color: Colors.text, fontWeight: '600' },
  hValue: { fontSize: 15, color: Colors.text, fontWeight: '700', fontVariant: ['tabular-nums'] },
  hTrack: { height: 8, borderRadius: 4, backgroundColor: Colors.sageLight, overflow: 'hidden' },
  hBar: { height: 8, borderRadius: 4, backgroundColor: Colors.forest },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
