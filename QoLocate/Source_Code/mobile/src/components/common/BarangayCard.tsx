import React from 'react';
import {View, StyleSheet, TouchableOpacity} from 'react-native';
import {Text} from 'react-native-paper';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {Barangay} from '../../types';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';
import {formatPopulationWithLabel} from '../../utils/formatPopulation';

interface Props {
  barangay: Barangay;
  onPress: () => void;
}

const BarangayCard: React.FC<Props> = ({barangay, onPress}) => {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <View style={styles.card}>
        <View style={styles.infoContainer}>
          <Text style={styles.name}>{barangay.name}</Text>
          {barangay.population != null && (
            <View style={styles.metaRow}>
              <MaterialCommunityIcons name="account-group-outline" size={14} color={colors.sage} />
              <Text style={styles.population}>
                {formatPopulationWithLabel(barangay.population)}
              </Text>
            </View>
          )}
        </View>

        <MaterialCommunityIcons name="chevron-right" size={24} color={colors.border} />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  infoContainer: {
    flex: 1,
  },
  name: {
    fontSize: typography.lg,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginBottom: spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  population: {
    fontSize: typography.sm,
    color: colors.sage,
  },
});

export default BarangayCard;
