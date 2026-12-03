import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {HomeStackParamList} from '../../types';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';
import {feedbackService, MyComment} from '../../services/feedbackService';

type Props = NativeStackScreenProps<HomeStackParamList, 'CityFeedback'>;

const MIN_LEN = 20;
const MAX_LEN = 2000;

const STATUS_LABEL: Record<MyComment['status'], string> = {
  pending: 'Awaiting review',
  approved: 'Approved',
  rejected: 'Not accepted',
};

const STATUS_COLOR: Record<MyComment['status'], string> = {
  pending: colors.sage,
  approved: colors.mint,
  rejected: colors.error,
};

const CityFeedbackScreen: React.FC<Props> = ({route, navigation}) => {
  const {cityId, cityName} = route.params;
  const [mine, setMine] = useState<MyComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [draft, setDraft] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      setMine(await feedbackService.getMyComments(cityId));
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to load your comments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [cityId]);

  const len = draft.trim().length;
  const canSubmit = len >= MIN_LEN && len <= MAX_LEN && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      await feedbackService.submitComment(cityId, draft.trim());
      setDraft('');
      await load();
      Alert.alert('Submitted', "Thanks! An admin will review your comment before it shapes the AI.");
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.detail || e?.message || 'Failed to submit');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={22} color={colors.dark} />
        </TouchableOpacity>
        <View style={styles.topBarText}>
          <Text style={styles.topBarTitle} numberOfLines={1}>Share your experience</Text>
          <Text style={styles.topBarSubtitle} numberOfLines={1}>{cityName}</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{flex: 1}}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          <View style={styles.introCard}>
            <MaterialCommunityIcons name="account-group" size={20} color={colors.sageDark} />
            <Text style={styles.introText}>
              Tell us what life is actually like in {cityName}. Once an admin approves your
              comment, the AI explanations other people see will fold your experience into its
              advice (without quoting you word-for-word). The more residents share, the smarter
              the recommendations get.
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>Your experience</Text>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={`What's the commute like? Neighborhood vibe? Cost surprises? Schools or healthcare? (min ${MIN_LEN} characters)`}
              placeholderTextColor={colors.textMuted}
              style={styles.textarea}
              multiline
              numberOfLines={6}
              maxLength={MAX_LEN}
            />
            <View style={styles.counterRow}>
              <Text style={[styles.counter, len < MIN_LEN && styles.counterWarn]}>
                {len}/{MAX_LEN} characters {len < MIN_LEN ? `(min ${MIN_LEN})` : ''}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.submitBtn, !canSubmit && styles.submitBtnDisabled]}
              onPress={handleSubmit}
              disabled={!canSubmit}
              activeOpacity={0.85}>
              {submitting ? (
                <ActivityIndicator size="small" color={colors.dark} />
              ) : (
                <>
                  <MaterialCommunityIcons name="send-outline" size={16} color={colors.dark} />
                  <Text style={styles.submitBtnText}>Submit for review</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionHeading}>Your previous comments</Text>
          {loading ? (
            <ActivityIndicator size="large" color={colors.sage} style={{marginTop: spacing.md}} />
          ) : mine.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                You haven't shared anything about {cityName} yet.
              </Text>
            </View>
          ) : (
            mine.map(c => (
              <View key={c.id} style={styles.historyCard}>
                <View style={[styles.statusPill, {borderColor: STATUS_COLOR[c.status]}]}>
                  <View style={[styles.statusDot, {backgroundColor: STATUS_COLOR[c.status]}]} />
                  <Text style={styles.statusText}>{STATUS_LABEL[c.status]}</Text>
                </View>
                <Text style={styles.historyText}>{c.comment}</Text>
                <Text style={styles.historyMeta}>
                  {new Date(c.created_at).toLocaleString()}
                </Text>
              </View>
            ))
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  backBtn: {padding: spacing.xs},
  topBarText: {flex: 1},
  topBarTitle: {
    fontSize: typography.lg,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  topBarSubtitle: {
    fontSize: typography.xs,
    color: colors.sage,
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  introCard: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.mint + '40',
    borderRadius: borderRadius.lg,
  },
  introText: {
    flex: 1,
    fontSize: typography.sm,
    color: colors.sageDark,
    lineHeight: 20,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    ...shadows.sm,
  },
  label: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  textarea: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: typography.base,
    color: colors.dark,
    minHeight: 140,
    textAlignVertical: 'top',
  },
  counterRow: {alignItems: 'flex-end'},
  counter: {
    fontSize: typography.xs,
    color: colors.sage,
  },
  counterWarn: {color: colors.error},
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.mint,
    borderRadius: borderRadius.full,
    paddingVertical: spacing.sm + 2,
  },
  submitBtnDisabled: {opacity: 0.5},
  submitBtnText: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  sectionHeading: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginTop: spacing.md,
  },
  emptyCard: {
    padding: spacing.lg,
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    ...shadows.sm,
  },
  emptyText: {fontSize: typography.sm, color: colors.sage},
  historyCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    gap: spacing.xs,
    ...shadows.sm,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  statusDot: {width: 8, height: 8, borderRadius: 4},
  statusText: {fontSize: typography.xs, color: colors.dark, fontWeight: typography.medium},
  historyText: {
    fontSize: typography.sm,
    color: colors.dark,
    lineHeight: 20,
  },
  historyMeta: {
    fontSize: typography.xs,
    color: colors.sage,
  },
});

export default CityFeedbackScreen;
