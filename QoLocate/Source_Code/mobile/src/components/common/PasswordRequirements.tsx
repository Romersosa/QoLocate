import React from 'react';
import {View, StyleSheet} from 'react-native';
import {Text} from 'react-native-paper';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {PASSWORD_RULES} from '../../utils/passwordPolicy';
import {colors, spacing, typography} from '../../theme';

type Props = {
  password: string;
  /**
   * Before the first submit we only ever show neutral or satisfied rules —
   * marking something "failed" that the user is still halfway through typing
   * reads as nagging. After a failed submit, unmet rules turn red.
   */
  showErrors?: boolean;
};

/** Live checklist under a password field. */
const PasswordRequirements: React.FC<Props> = ({
  password,
  showErrors = false,
}) => (
  <View style={styles.container}>
    {PASSWORD_RULES.map(rule => {
      const met = rule.test(password);
      const failed = !met && showErrors;
      return (
        <View key={rule.key} style={styles.row}>
          {/* colors.success is an alias for the pale mint accent, which is
              invisible at this size on white — use the darker score green. */}
          <MaterialCommunityIcons
            name={met ? 'check-circle' : failed ? 'close-circle' : 'circle-outline'}
            size={15}
            color={
              met
                ? colors.scoreExcellent
                : failed
                ? colors.error
                : colors.textMuted
            }
          />
          <Text
            style={[
              styles.label,
              met && styles.labelMet,
              failed && styles.labelFailed,
            ]}>
            {rule.label}
          </Text>
        </View>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  container: {
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  label: {
    fontSize: typography.xs,
    color: colors.textMuted,
  },
  // Not the green used for the tick: at 12px it would fail contrast on white.
  labelMet: {
    color: colors.sageDark,
  },
  labelFailed: {
    color: colors.error,
  },
});

export default PasswordRequirements;
