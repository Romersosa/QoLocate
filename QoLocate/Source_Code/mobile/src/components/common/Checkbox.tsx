import React from 'react';
import {View, StyleSheet, TouchableOpacity} from 'react-native';
import {Text} from 'react-native-paper';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {colors, spacing, borderRadius, typography} from '../../theme';

type Props = {
  checked: boolean;
  onToggle: () => void;
  /** Plain label. Pass `children` instead when the label needs inline links. */
  label?: string;
  children?: React.ReactNode;
  /** Turns the box and its border red — used when the form was submitted unchecked. */
  invalid?: boolean;
};

/**
 * A checkbox with the whole row as its hit target, since a 20px box is a mean
 * thing to ask a thumb to find.
 */
const Checkbox: React.FC<Props> = ({
  checked,
  onToggle,
  label,
  children,
  invalid = false,
}) => (
  <TouchableOpacity
    style={styles.row}
    onPress={onToggle}
    activeOpacity={0.7}
    accessibilityRole="checkbox"
    accessibilityState={{checked}}>
    <View
      style={[
        styles.box,
        checked && styles.boxChecked,
        invalid && !checked && styles.boxInvalid,
      ]}>
      {checked && (
        <MaterialCommunityIcons name="check" size={16} color={colors.dark} />
      )}
    </View>
    <View style={styles.labelWrap}>
      {children ?? <Text style={styles.label}>{label}</Text>}
    </View>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: spacing.sm,
  },
  box: {
    width: 22,
    height: 22,
    borderRadius: borderRadius.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
    // Nudge the box onto the first line of a multi-line label.
    marginTop: 1,
  },
  boxChecked: {
    backgroundColor: colors.mint,
    borderColor: colors.mint,
  },
  boxInvalid: {
    borderColor: colors.error,
  },
  labelWrap: {
    flex: 1,
  },
  label: {
    fontSize: typography.sm,
    lineHeight: 20,
    color: colors.sage,
  },
});

export default Checkbox;
