import React from 'react';
import {View, StyleSheet, Dimensions} from 'react-native';
import {Text} from 'react-native-paper';
import Svg, {Polygon, Line, Circle, Text as SvgText} from 'react-native-svg';
import {QoLIndex} from '../../types';
import {QOL_DOMAINS} from '../../constants';
import {colors, spacing, typography} from '../../theme';

interface Props {
  qolIndex: QoLIndex;
}

const {width} = Dimensions.get('window');
const CHART_SIZE = Math.min(width - 80, 320);
const CENTER = CHART_SIZE / 2;
const RADIUS = CHART_SIZE / 2 - 50;

const RadarChart: React.FC<Props> = ({qolIndex}) => {
  const domains = QOL_DOMAINS;
  const numSides = domains.length;
  const angleStep = (2 * Math.PI) / numSides;

  const getPoint = (index: number, value: number) => {
    const angle = angleStep * index - Math.PI / 2;
    const normalizedValue = (value / 100) * RADIUS;
    return {
      x: CENTER + normalizedValue * Math.cos(angle),
      y: CENTER + normalizedValue * Math.sin(angle),
    };
  };

  const domainScores: Record<string, number> = {
    housing: qolIndex.housingScore,
    income: qolIndex.incomeScore,
    health: qolIndex.healthScore,
    urban_development: qolIndex.urbanDevScore,
    education: qolIndex.educationScore,
    environment: qolIndex.environmentScore,
    cost_of_living: qolIndex.costLivingScore,
  };

  const dataPoints = domains.map((domain, index) => {
    const score = domainScores[domain.key] || 0;
    return getPoint(index, score);
  });

  const polygonPoints = dataPoints.map(p => `${p.x},${p.y}`).join(' ');

  const gridLevels = [25, 50, 75, 100];

  return (
    <View style={styles.container}>
      <Svg width={CHART_SIZE} height={CHART_SIZE}>
        {/* Grid circles */}
        {gridLevels.map(level => (
          <Circle
            key={level}
            cx={CENTER}
            cy={CENTER}
            r={(level / 100) * RADIUS}
            stroke={colors.border}
            strokeWidth={1}
            fill="none"
            strokeDasharray={level === 100 ? '0' : '4,4'}
          />
        ))}

        {/* Grid lines from center */}
        {domains.map((_, index) => {
          const point = getPoint(index, 100);
          return (
            <Line
              key={index}
              x1={CENTER}
              y1={CENTER}
              x2={point.x}
              y2={point.y}
              stroke={colors.border}
              strokeWidth={1}
            />
          );
        })}

        {/* Data polygon - filled area */}
        <Polygon
          points={polygonPoints}
          fill={colors.mint + '40'}
          stroke={colors.sage}
          strokeWidth={2}
        />

        {/* Data points */}
        {dataPoints.map((point, index) => (
          <Circle
            key={index}
            cx={point.x}
            cy={point.y}
            r={5}
            fill={colors.white}
            stroke={colors.sage}
            strokeWidth={2}
          />
        ))}

        {/* Labels */}
        {domains.map((domain, index) => {
          const labelPoint = getPoint(index, 130);
          return (
            <SvgText
              key={domain.key}
              x={labelPoint.x}
              y={labelPoint.y}
              fill={colors.textSecondary}
              fontSize={11}
              fontWeight="500"
              textAnchor="middle"
              alignmentBaseline="middle">
              {domain.label.split(' ')[0]}
            </SvgText>
          );
        })}
      </Svg>

      {/* Legend */}
      <View style={styles.legend}>
        {domains.map(domain => {
          const score = domainScores[domain.key] || 0;
          return (
            <View key={domain.key} style={styles.legendItem}>
              <View style={[styles.legendDot, {backgroundColor: colors.sage}]} />
              <Text style={styles.legendLabel}>
                {domain.label}: {score.toFixed(0)}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.sm,
    marginBottom: spacing.sm,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: spacing.xs,
  },
  legendLabel: {
    fontSize: typography.xs,
    color: colors.textSecondary,
    fontWeight: typography.medium,
  },
});

export default RadarChart;
