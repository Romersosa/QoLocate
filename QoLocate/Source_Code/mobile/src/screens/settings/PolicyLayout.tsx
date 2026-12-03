import React from 'react';
import {View, ScrollView, StyleSheet, TouchableOpacity, Linking} from 'react-native';
import {Text} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {colors, spacing, typography, borderRadius} from '../../theme';

export type PolicySection = {
  heading: string;
  /** Each string renders as its own paragraph. */
  paragraphs?: string[];
  /** Rendered as a bulleted list beneath the paragraphs. */
  bullets?: string[];
};

type Props = {
  /** Shown in the callout at the top — what this document is, in one line. */
  summary: string;
  /** Rendered as "Last updated <date>" beneath the summary. */
  lastUpdated: string;
  sections: PolicySection[];
  /** Address shown in the closing "Contact" block. */
  contactEmail: string;
};

/**
 * Shared chrome for the Privacy Policy and Terms of Service screens, so the
 * two documents cannot drift apart visually and neither has to re-declare
 * a full stylesheet for what is only ever headings, paragraphs and bullets.
 */
const PolicyLayout: React.FC<Props> = ({
  summary,
  lastUpdated,
  sections,
  contactEmail,
}) => {
  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryText}>{summary}</Text>
        </View>
        <Text style={styles.lastUpdated}>Last updated {lastUpdated}</Text>

        {sections.map(section => (
          <View key={section.heading} style={styles.section}>
            <Text style={styles.heading}>{section.heading}</Text>
            {section.paragraphs?.map((p, i) => (
              <Text key={i} style={styles.paragraph}>
                {p}
              </Text>
            ))}
            {section.bullets?.map((b, i) => (
              <View key={i} style={styles.bulletRow}>
                <Text style={styles.bulletDot}>•</Text>
                <Text style={styles.bulletText}>{b}</Text>
              </View>
            ))}
          </View>
        ))}

        <View style={styles.contactBox}>
          <Text style={styles.contactHeading}>Contact</Text>
          <Text style={styles.paragraph}>
            Questions about this document, or a request about your data, can be
            sent to:
          </Text>
          <TouchableOpacity
            onPress={() => Linking.openURL(`mailto:${contactEmail}`).catch(() => {})}>
            <Text style={styles.contactLink}>{contactEmail}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  content: {padding: spacing.md, paddingBottom: spacing.xxl},
  summaryBox: {
    backgroundColor: colors.mintLight,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },
  summaryText: {
    fontSize: typography.sm,
    lineHeight: 20,
    color: colors.dark,
  },
  lastUpdated: {
    fontSize: typography.xs,
    color: colors.textMuted,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  section: {marginBottom: spacing.lg},
  heading: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginBottom: spacing.xs,
  },
  paragraph: {
    fontSize: typography.sm,
    lineHeight: 21,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  bulletRow: {
    flexDirection: 'row',
    marginTop: spacing.xs,
    paddingRight: spacing.sm,
  },
  bulletDot: {
    fontSize: typography.sm,
    lineHeight: 21,
    color: colors.sage,
    width: 16,
  },
  bulletText: {
    flex: 1,
    fontSize: typography.sm,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  contactBox: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  contactHeading: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  contactLink: {
    fontSize: typography.sm,
    color: colors.sageDark,
    textDecorationLine: 'underline',
    marginTop: spacing.xs,
  },
});

export default PolicyLayout;
