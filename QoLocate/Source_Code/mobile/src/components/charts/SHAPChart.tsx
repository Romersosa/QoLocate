import React from 'react';
import {View, StyleSheet, Dimensions} from 'react-native';
import {Text} from 'react-native-paper';
import Svg, {Rect, Line, Text as SvgText} from 'react-native-svg';
import {SHAPContribution} from '../../types';
import {colors, spacing, typography} from '../../theme';

interface Props {
  contributions: SHAPContribution[];
  baseline: number;
}

const {width} = Dimensions.get('window');
const CHART_WIDTH = width - 80; // card padding on both sides
const ROW_HEIGHT = 32;
const LABEL_WIDTH = 110;
const VALUE_WIDTH = 44;
const BAR_AREA = CHART_WIDTH - LABEL_WIDTH - VALUE_WIDTH;
const HALF = BAR_AREA / 2; // pixels for each direction from the center line
const CENTER_X = LABEL_WIDTH + HALF;

const SHAPChart: React.FC<Props> = ({contributions, baseline}) => {
  const maxAbs = Math.max(...contributions.map(c => Math.abs(c.shap_value)), 1);
  const chartHeight = contributions.length * ROW_HEIGHT + 40;

  return (
    <View>
      {/* Baseline note */}
      <Text style={styles.baseline}>
        Metro Manila avg: {baseline.toFixed(1)} &nbsp;|&nbsp; bars show deviation per domain
      </Text>

      <Svg width={CHART_WIDTH} height={chartHeight}>
        {/* Center line */}
        <Line
          x1={CENTER_X}
          y1={0}
          x2={CENTER_X}
          y2={chartHeight - 24}
          stroke={colors.border}
          strokeWidth={1.5}
          strokeDasharray="4,3"
        />

        {contributions.map((c, i) => {
          const y = i * ROW_HEIGHT + ROW_HEIGHT / 2;
          const barLen = (Math.abs(c.shap_value) / maxAbs) * HALF * 0.9;
          const isPos = c.direction === 'positive';
          const barX = isPos ? CENTER_X : CENTER_X - barLen;
          const barColor = isPos ? colors.scoreGood : colors.scorePoor;
          const valueLabel = `${isPos ? '+' : ''}${c.shap_value.toFixed(1)}`;

          return (
            <React.Fragment key={c.domain}>
              {/* Domain label */}
              <SvgText
                x={LABEL_WIDTH - 6}
                y={y + 5}
                fill={colors.textSecondary}
                fontSize={11}
                fontWeight="500"
                textAnchor="end">
                {c.label.split(' ')[0]}
              </SvgText>

              {/* Bar */}
              <Rect
                x={barX}
                y={y - 8}
                width={Math.max(barLen, 2)}
                height={16}
                rx={4}
                fill={barColor}
                opacity={0.85}
              />

              {/* SHAP value */}
              <SvgText
                x={LABEL_WIDTH + BAR_AREA + 4}
                y={y + 5}
                fill={isPos ? colors.scoreExcellent : colors.scorePoor}
                fontSize={11}
                fontWeight="600"
                textAnchor="start">
                {valueLabel}
              </SvgText>
            </React.Fragment>
          );
        })}

        {/* X-axis labels: negative side, zero, positive side */}
        <SvgText
          x={LABEL_WIDTH}
          y={chartHeight - 6}
          fill={colors.textMuted}
          fontSize={9}
          textAnchor="start">
          negative
        </SvgText>
        <SvgText
          x={CENTER_X}
          y={chartHeight - 6}
          fill={colors.textMuted}
          fontSize={9}
          textAnchor="middle">
          0
        </SvgText>
        <SvgText
          x={LABEL_WIDTH + BAR_AREA}
          y={chartHeight - 6}
          fill={colors.textMuted}
          fontSize={9}
          textAnchor="end">
          positive
        </SvgText>
      </Svg>

      {/* Legend */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendSwatch, {backgroundColor: colors.scoreGood}]} />
          <Text style={styles.legendLabel}>Above Metro Manila avg</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendSwatch, {backgroundColor: colors.scorePoor}]} />
          <Text style={styles.legendLabel}>Below Metro Manila avg</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  baseline: {
    fontSize: typography.xs,
    color: colors.textMuted,
    marginBottom: spacing.md,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: spacing.md,
    gap: spacing.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendSwatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
    marginRight: spacing.xs,
    opacity: 0.85,
  },
  legendLabel: {
    fontSize: typography.xs,
    color: colors.textSecondary,
  },
});

export default SHAPChart;
