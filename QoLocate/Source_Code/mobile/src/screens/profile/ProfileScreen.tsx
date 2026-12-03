import React, {useState, useEffect} from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  Modal,
  TextInput,
  Pressable,
} from 'react-native';
import {Text} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useAuthStore, useSubscriptionStore} from '../../store';
import {
  QOL_DOMAINS,
  COMMUTE_OPTIONS,
  RELATIONSHIP_OPTIONS,
  HOUSING_OPTIONS,
  METRO_MANILA_CITIES,
  WORKPLACE_OPTIONS,
} from '../../constants';
import {QoLDomain, ProfileStackParamList} from '../../types';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';
import {getDisplayName, getFirstName} from '../../utils/displayName';
import UserAvatar, {PREMIUM_GOLD} from '../../components/common/UserAvatar';

/** One row of the Account Settings / About lists: round icon, label, chevron. */
const AccountRow: React.FC<{
  icon: string;
  label: string;
  onPress?: () => void;
  right?: React.ReactNode;
  danger?: boolean;
}> = ({icon, label, onPress, right, danger = false}) => (
  <TouchableOpacity
    style={styles.accountRow}
    onPress={onPress}
    disabled={!onPress}
    activeOpacity={0.7}>
    <View style={[styles.accountIcon, danger && styles.accountIconDanger]}>
      <MaterialCommunityIcons name={icon as any} size={22} color={danger ? colors.error : colors.sageDark} />
    </View>
    <Text style={[styles.accountLabel, danger && styles.accountLabelDanger]}>{label}</Text>
    {right}
    {onPress && <MaterialCommunityIcons name="chevron-right" size={24} color={colors.sageLight} />}
  </TouchableOpacity>
);

type ProfileScreenNavigationProp = NativeStackNavigationProp<ProfileStackParamList, 'ProfileHome'>;

interface Props {
  navigation: ProfileScreenNavigationProp;
}

/**
 * The profile answers the onboarding wizard collects, made editable here.
 * Every one of these feeds `/insights/recommend`, so changing any of them
 * changes the ranking — see `preferencesRevision` in the auth store for how
 * the recommendations screen finds out.
 */
type EditableField =
  | 'monthlyIncome'
  | 'householdSize'
  | 'workplaceCity'
  | 'commuteTolerance'
  | 'schoolAgeChildren'
  | 'relationshipStatus'
  | 'housingStatus'
  | 'homeCity'
  | 'monthlyAmortization';

type FieldSpec =
  | {
      kind: 'options';
      title: string;
      description: string;
      options: {label: string; value: string | number; description?: string}[];
    }
  | {
      kind: 'money';
      title: string;
      description: string;
      min: number;
    }
  | {
      kind: 'counter';
      title: string;
      description: string;
      min: number;
      max: number;
      unit: (n: number) => string;
    };

const FIELD_SPECS: Record<EditableField, FieldSpec> = {
  monthlyIncome: {
    kind: 'money',
    title: 'Household Income',
    description:
      'Estimated total monthly income of everyone in your household who earns. Used to check each city’s rent, bills, food and commute against your budget.',
    min: 1000,
  },
  householdSize: {
    kind: 'counter',
    title: 'Household Size',
    description: 'Larger households put more weight on housing.',
    min: 1,
    max: 10,
    unit: n => (n === 1 ? 'person' : 'people'),
  },
  workplaceCity: {
    kind: 'options',
    title: 'Workplace',
    description: 'Cities closer to where you work rank higher.',
    options: WORKPLACE_OPTIONS.map(city => ({label: city, value: city})),
  },
  commuteTolerance: {
    kind: 'options',
    title: 'Commute Tolerance',
    description: 'How long a daily commute you are willing to accept.',
    options: COMMUTE_OPTIONS,
  },
  schoolAgeChildren: {
    kind: 'counter',
    title: 'School-Age Children',
    description: 'Children in the household put more weight on education.',
    min: 0,
    max: 10,
    unit: n => (n === 0 ? 'none' : n === 1 ? 'child' : 'children'),
  },
  relationshipStatus: {
    kind: 'options',
    title: 'Relationship Status',
    description: 'Shifts the balance between urban amenities and living space.',
    options: RELATIONSHIP_OPTIONS,
  },
  housingStatus: {
    kind: 'options',
    title: 'Housing Situation',
    description:
      'If you own a home, pay a home loan, or live with family, that city is left out and we suggest a city to move to.',
    options: HOUSING_OPTIONS,
  },
  homeCity: {
    kind: 'options',
    title: 'Home City',
    description: 'The city of the home you have now. It is left out of your matches.',
    options: METRO_MANILA_CITIES.map(city => ({label: city, value: city})),
  },
  monthlyAmortization: {
    kind: 'money',
    title: 'Home Loan',
    description: 'Monthly amortization on your current home. It is still paid after you move, so it is added to every city’s budget.',
    min: 1,
  },
};

const ProfileScreen: React.FC<Props> = ({navigation}) => {
  const {user, preferences, logout, savePreferences, loadPreferences, updateProfile} =
    useAuthStore();
  const [showDomainModal, setShowDomainModal] = useState(false);
  const [editingField, setEditingField] = useState<EditableField | null>(null);
  const [draftValue, setDraftValue] = useState<string | number | null>(null);
  const [selectedDomains, setSelectedDomains] = useState<QoLDomain[]>(
    preferences?.selectedDomains || [],
  );
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!preferences) {
      loadPreferences();
    }
  }, []);

  // Sync local selection when store preferences load
  useEffect(() => {
    if (preferences) {
      setSelectedDomains(preferences.selectedDomains);
    }
  }, [preferences]);

  const handleLogout = () => {
    logout();
  };

  const toggleDomain = (domain: QoLDomain) => {
    if (selectedDomains.includes(domain)) {
      setSelectedDomains(selectedDomains.filter(d => d !== domain));
    } else {
      setSelectedDomains([...selectedDomains, domain]);
    }
  };

  const saveDomainPreferences = async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      await savePreferences(selectedDomains);
      setShowDomainModal(false);
    } catch {
      setSaveError('Failed to save. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const openFieldEditor = (field: EditableField) => {
    const spec = FIELD_SPECS[field];
    const current = preferences?.[field];
    setDraftValue(
      current ?? (spec.kind === 'counter' ? spec.min : null),
    );
    setSaveError(null);
    setEditingField(field);
  };

  const saveField = async () => {
    if (!editingField || draftValue === null) return;
    const spec = FIELD_SPECS[editingField];
    if (spec.kind === 'money' && (typeof draftValue !== 'number' || draftValue < spec.min)) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      await updateProfile({[editingField]: draftValue});
      setEditingField(null);
    } catch {
      setSaveError('Failed to save. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const subscription = useSubscriptionStore(state => state.status);
  const isPremium = subscription?.isPremium ?? false;

  const firstName = getFirstName(user, 'User');
  const displayName = getDisplayName(user, 'User');

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Profile Header */}
        <View style={styles.headerCard}>
          <View style={styles.avatarWrap}>
            <UserAvatar initial={firstName.charAt(0)} size={80} isPremium={isPremium} />
          </View>
          <Text style={styles.userName}>{displayName}</Text>
          <Text style={styles.userEmail}>{user?.email || 'Guest User'}</Text>
          {isPremium && (
            <View style={styles.premiumBadge}>
              <MaterialCommunityIcons name="crown" size={14} color={colors.white} />
              <Text style={styles.premiumBadgeText}>Premium Member</Text>
            </View>
          )}
        </View>

        {/* QoL Preferences */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>QoL Preferences</Text>
          <View style={styles.card}>
            <Text style={styles.cardDescription}>
              Select one or more domains that matter most to you for personalized rankings.
            </Text>

            <View style={styles.domainsContainer}>
              {selectedDomains.length > 0 ? (
                selectedDomains.map(domainKey => {
                  const domain = QOL_DOMAINS.find(d => d.key === domainKey);
                  return (
                    <View key={domainKey} style={styles.domainChip}>
                      <Text style={styles.domainChipText}>{domain?.label}</Text>
                    </View>
                  );
                })
              ) : (
                <Text style={styles.noDomains}>
                  No domains selected. Tap below to customize.
                </Text>
              )}
            </View>

            <View style={styles.preferenceActions}>
              <TouchableOpacity
                style={[styles.editButton, styles.editButtonHalf]}
                onPress={() => setShowDomainModal(true)}
                activeOpacity={0.8}>
                <MaterialCommunityIcons
                  name="pencil-outline"
                  size={18}
                  color={colors.dark}
                />
                <Text style={styles.editButtonText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.recommendButton, styles.editButtonHalf]}
                onPress={() => navigation.navigate('Recommendations')}
                activeOpacity={0.8}>
                <MaterialCommunityIcons
                  name="star-circle-outline"
                  size={18}
                  color={colors.white}
                />
                <Text style={styles.recommendButtonText}>For Me</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* My Profile */}
        {preferences?.onboardingCompleted && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>My Profile</Text>
            <Text style={styles.cardDescription}>
              Tap any answer to change it. Your city matches are re-ranked the
              next time you open your recommendations.
            </Text>
            <View style={styles.card}>
              {([
                {
                  icon: 'cash',
                  label: 'Income',
                  field: 'monthlyIncome' as EditableField,
                  value: preferences.monthlyIncome
                    ? `₱${Math.round(preferences.monthlyIncome).toLocaleString('en-PH')} / month`
                    : 'Not set',
                },
                {
                  icon: 'account-group',
                  label: 'Household',
                  field: 'householdSize' as EditableField,
                  value: preferences.householdSize ? `${preferences.householdSize} ${preferences.householdSize === 1 ? 'person' : 'people'}` : 'Not set',
                },
                {
                  icon: 'briefcase',
                  label: 'Workplace',
                  field: 'workplaceCity' as EditableField,
                  value: preferences.workplaceCity ?? 'Not set',
                },
                {
                  icon: 'clock-outline',
                  label: 'Commute',
                  field: 'commuteTolerance' as EditableField,
                  value: COMMUTE_OPTIONS.find(c => c.value === preferences.commuteTolerance)?.label ?? 'Not set',
                },
                {
                  icon: 'school',
                  label: 'Children',
                  field: 'schoolAgeChildren' as EditableField,
                  value: preferences.schoolAgeChildren && preferences.schoolAgeChildren > 0
                    ? `${preferences.schoolAgeChildren} school-age`
                    : 'None',
                },
                {
                  icon: 'heart-outline',
                  label: 'Relationship',
                  field: 'relationshipStatus' as EditableField,
                  value: RELATIONSHIP_OPTIONS.find(r => r.value === preferences.relationshipStatus)?.label ?? 'Not set',
                },
                {
                  icon: 'home-outline',
                  label: 'Housing',
                  field: 'housingStatus' as EditableField,
                  value: HOUSING_OPTIONS.find(h => h.value === preferences.housingStatus)?.label ?? 'Renting (not set)',
                },
                ...(preferences.housingStatus && preferences.housingStatus !== 'renting'
                  ? [{
                      icon: 'map-marker-outline',
                      label: 'Home city',
                      field: 'homeCity' as EditableField,
                      value: preferences.homeCity ?? 'Not set',
                    }]
                  : []),
                ...(preferences.housingStatus === 'mortgage'
                  ? [{
                      icon: 'home-city-outline',
                      label: 'Home loan',
                      field: 'monthlyAmortization' as EditableField,
                      value: preferences.monthlyAmortization
                        ? `₱${Math.round(preferences.monthlyAmortization).toLocaleString('en-PH')} / month`
                        : 'Not set',
                    }]
                  : []),
              ]).map((item, index) => (
                <React.Fragment key={item.label}>
                  {index > 0 && <View style={styles.divider} />}
                  <TouchableOpacity
                    style={styles.profileRow}
                    onPress={() => openFieldEditor(item.field)}
                    activeOpacity={0.7}>
                    <View style={styles.settingLeft}>
                      <View style={styles.settingIcon}>
                        <MaterialCommunityIcons name={item.icon as any} size={20} color={colors.sage} />
                      </View>
                      <Text style={styles.settingTitle}>{item.label}</Text>
                    </View>
                    <View style={styles.profileRowRight}>
                      <Text style={styles.profileValue} numberOfLines={1}>
                        {item.value}
                      </Text>
                      <MaterialCommunityIcons
                        name="pencil"
                        size={16}
                        color={colors.sage}
                      />
                    </View>
                  </TouchableOpacity>
                </React.Fragment>
              ))}
            </View>
          </View>
        )}

        {/* Account Settings */}
        <View style={styles.section}>
          <Text style={styles.accountSectionTitle}>Account Settings</Text>
          <View style={styles.accountCard}>
            <AccountRow
              icon="diamond-stone"
              label="Subscriptions"
              onPress={() => navigation.navigate('Premium')}
              right={
                <View style={[styles.planPill, isPremium && styles.planPillPremium]}>
                  {isPremium && <MaterialCommunityIcons name="crown" size={12} color={colors.white} />}
                  <Text style={[styles.planPillText, isPremium && styles.planPillTextPremium]}>
                    {isPremium ? 'Premium' : 'Free'}
                  </Text>
                </View>
              }
            />
            <View style={styles.accountDivider} />
            <AccountRow
              icon="bookmark-outline"
              label="Saved Shortlists"
              onPress={() => navigation.navigate('Shortlists')}
            />
            <View style={styles.accountDivider} />
            <AccountRow
              icon="lock-outline"
              label="Account Password"
              onPress={() => navigation.navigate('ChangePassword')}
            />
            <View style={styles.accountDivider} />
            <AccountRow
              icon="account-remove-outline"
              label="Delete Account"
              onPress={() => navigation.navigate('DeleteAccount')}
              danger
            />
          </View>
        </View>

        {/* About */}
        <View style={styles.section}>
          <Text style={styles.accountSectionTitle}>About</Text>
          <View style={styles.accountCard}>
            <AccountRow
              icon="database-outline"
              label="Data Sources"
              onPress={() => navigation.navigate('DataSources')}
            />
            <View style={styles.accountDivider} />
            <AccountRow
              icon="shield-account-outline"
              label="Privacy Policy"
              onPress={() => navigation.navigate('PrivacyPolicy')}
            />
            <View style={styles.accountDivider} />
            <AccountRow
              icon="file-document-outline"
              label="Terms of Service"
              onPress={() => navigation.navigate('TermsOfService')}
            />
            <View style={styles.accountDivider} />
            <AccountRow
              icon="information-outline"
              label="App Version"
              right={<Text style={styles.versionText}>1.0.0</Text>}
            />
          </View>
        </View>

        {/* Logout */}
        <View style={styles.logoutSection}>
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={handleLogout}
            activeOpacity={0.8}>
            <MaterialCommunityIcons
              name="logout"
              size={20}
              color={colors.error}
            />
            <Text style={styles.logoutText}>Log Out</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.bottomPadding} />
      </ScrollView>

      {/* Domain Selection Modal.
          React Native's Modal, not Paper's: Paper draws its backdrop as a plain
          sibling view, and on Android an `elevation` beats sibling order — so
          every elevated surface behind it (the profile cards, the avatar, the
          bottom tab bar) punched straight through the dim and stayed bright.
          RN's Modal renders in its own native window, which nothing on the
          screen below can outrank. */}
      <Modal
        visible={showDomainModal}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowDomainModal(false)}>
        <View style={styles.modalOverlay}>
          {/* Tap-outside-to-dismiss, matching Paper's onDismiss behaviour. */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowDomainModal(false)}
          />
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select QoL Domains</Text>
              <TouchableOpacity onPress={() => setShowDomainModal(false)}>
                <MaterialCommunityIcons
                  name="close"
                  size={24}
                  color={colors.sage}
                />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalDescription}>
              Choose the domains that are most important to you. You can choose
              multiple domains. These will be used to personalize your city rankings.
            </Text>

            <ScrollView
              style={styles.domainScroll}
              contentContainerStyle={styles.domainList}
              showsVerticalScrollIndicator={true}>
              {QOL_DOMAINS.map(domain => (
                <TouchableOpacity
                  key={domain.key}
                  style={styles.domainItem}
                  onPress={() => toggleDomain(domain.key)}>
                  <View style={styles.domainItemLeft}>
                    <View
                      style={[
                        styles.domainIcon,
                        {backgroundColor: colors.sage + '15'},
                      ]}>
                      <MaterialCommunityIcons
                        name={domain.icon as any}
                        size={18}
                        color={colors.sage}
                      />
                    </View>
                    <View style={styles.domainItemText}>
                      <Text style={styles.domainItemTitle}>{domain.label}</Text>
                      <Text style={styles.domainItemDescription}>
                        {domain.description}
                      </Text>
                    </View>
                  </View>
                  <View
                    style={[
                      styles.domainCheckbox,
                      selectedDomains.includes(domain.key) &&
                        styles.domainCheckboxSelected,
                    ]}>
                    {selectedDomains.includes(domain.key) && (
                      <MaterialCommunityIcons
                        name="check"
                        size={16}
                        color={colors.dark}
                      />
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Its own bordered footer, so the list scrolls behind a clear edge
                instead of running straight into the buttons. */}
            <View style={styles.modalFooter}>
              {saveError && <Text style={styles.saveError}>{saveError}</Text>}
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.modalCancelButton}
                  onPress={() => setShowDomainModal(false)}
                  disabled={isSaving}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.modalSaveButton,
                    isSaving && styles.modalSaveButtonDisabled,
                  ]}
                  onPress={saveDomainPreferences}
                  disabled={isSaving}>
                  {isSaving ? (
                    <ActivityIndicator size="small" color={colors.dark} />
                  ) : (
                    <Text style={styles.modalSaveText}>Save</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Single-field profile editor. Same RN-Modal reasoning as above, and the
          same ScrollView-with-flexShrink guard — Workplace lists 19 options and
          would otherwise spill straight out of the card. */}
      <Modal
        visible={editingField !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setEditingField(null)}>
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setEditingField(null)}
          />
          {editingField && (
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {FIELD_SPECS[editingField].title}
                </Text>
                <TouchableOpacity onPress={() => setEditingField(null)}>
                  <MaterialCommunityIcons
                    name="close"
                    size={24}
                    color={colors.sage}
                  />
                </TouchableOpacity>
              </View>

              <Text style={styles.modalDescription}>
                {FIELD_SPECS[editingField].description}
              </Text>

              {(() => {
                const spec = FIELD_SPECS[editingField];

                if (spec.kind === 'money') {
                  const amount = typeof draftValue === 'number' ? draftValue : null;
                  return (
                    <View>
                      <View style={styles.moneyRow}>
                        <Text style={styles.moneyPeso}>₱</Text>
                        <TextInput
                          style={styles.moneyInput}
                          value={amount !== null ? amount.toLocaleString('en-PH') : ''}
                          onChangeText={raw => {
                            const digits = raw.replace(/[^0-9]/g, '');
                            setDraftValue(digits ? Number(digits) : null);
                          }}
                          placeholder="e.g. 15,000"
                          placeholderTextColor={colors.textMuted}
                          keyboardType="number-pad"
                          maxLength={11}
                          autoFocus
                        />
                        <Text style={styles.moneySuffix}>/ month</Text>
                      </View>
                      {amount !== null && amount < spec.min && (
                        <Text style={styles.moneyError}>
                          Enter at least ₱{spec.min.toLocaleString('en-PH')}.
                        </Text>
                      )}
                    </View>
                  );
                }

                if (spec.kind === 'counter') {
                  const current =
                    typeof draftValue === 'number' ? draftValue : spec.min;
                  return (
                    <View style={styles.counterRow}>
                      <TouchableOpacity
                        style={[
                          styles.counterButton,
                          current <= spec.min && styles.counterButtonDisabled,
                        ]}
                        onPress={() => setDraftValue(current - 1)}
                        disabled={current <= spec.min}>
                        <MaterialCommunityIcons
                          name="minus"
                          size={26}
                          color={current <= spec.min ? colors.sageLight : colors.dark}
                        />
                      </TouchableOpacity>
                      <View style={styles.counterValue}>
                        <Text style={styles.counterNumber}>{current}</Text>
                        <Text style={styles.counterUnit}>
                          {spec.unit(current)}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={[
                          styles.counterButton,
                          current >= spec.max && styles.counterButtonDisabled,
                        ]}
                        onPress={() => setDraftValue(current + 1)}
                        disabled={current >= spec.max}>
                        <MaterialCommunityIcons
                          name="plus"
                          size={26}
                          color={current >= spec.max ? colors.sageLight : colors.dark}
                        />
                      </TouchableOpacity>
                    </View>
                  );
                }

                return (
                  <ScrollView
                    style={styles.domainScroll}
                    contentContainerStyle={styles.domainList}
                    showsVerticalScrollIndicator={true}>
                    {spec.options.map(option => {
                      const selected = draftValue === option.value;
                      return (
                        <TouchableOpacity
                          key={String(option.value)}
                          style={styles.domainItem}
                          onPress={() => setDraftValue(option.value)}>
                          <View style={styles.domainItemLeft}>
                            <View style={styles.domainItemText}>
                              <Text style={styles.domainItemTitle}>
                                {option.label}
                              </Text>
                              {option.description && (
                                <Text style={styles.domainItemDescription}>
                                  {option.description}
                                </Text>
                              )}
                            </View>
                          </View>
                          <View
                            style={[
                              styles.domainCheckbox,
                              selected && styles.domainCheckboxSelected,
                            ]}>
                            {selected && (
                              <MaterialCommunityIcons
                                name="check"
                                size={16}
                                color={colors.dark}
                              />
                            )}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                );
              })()}

              <View style={styles.modalFooter}>
                {saveError && <Text style={styles.saveError}>{saveError}</Text>}
                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.modalCancelButton}
                    onPress={() => setEditingField(null)}
                    disabled={isSaving}>
                    <Text style={styles.modalCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.modalSaveButton,
                      (isSaving || draftValue === null) &&
                        styles.modalSaveButtonDisabled,
                    ]}
                    onPress={saveField}
                    disabled={isSaving || draftValue === null}>
                    {isSaving ? (
                      <ActivityIndicator size="small" color={colors.dark} />
                    ) : (
                      <Text style={styles.modalSaveText}>Save</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  moneyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.dark,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
    backgroundColor: colors.white,
  },
  moneyPeso: {
    fontSize: typography.xl,
    fontWeight: typography.bold,
    color: colors.dark,
    marginRight: spacing.xs,
  },
  moneyInput: {
    flex: 1,
    fontSize: typography.xl,
    fontWeight: typography.semibold,
    color: colors.dark,
    paddingVertical: spacing.md,
  },
  moneySuffix: {
    fontSize: typography.sm,
    color: colors.textSecondary,
  },
  moneyError: {
    fontSize: typography.sm,
    color: colors.error,
    marginTop: spacing.xs,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  headerCard: {
    backgroundColor: colors.white,
    margin: spacing.md,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    ...shadows.md,
  },
  userName: {
    fontSize: typography.xl,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  userEmail: {
    fontSize: typography.base,
    color: colors.sage,
    marginTop: spacing.xs,
  },
  section: {
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  avatarWrap: {
    marginBottom: spacing.md,
  },
  premiumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: PREMIUM_GOLD,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
    marginTop: spacing.sm,
  },
  premiumBadgeText: {
    fontSize: typography.xs,
    fontWeight: typography.semibold,
    color: colors.white,
  },
  accountSectionTitle: {
    fontSize: typography.xl,
    fontWeight: typography.bold,
    color: colors.dark,
    marginBottom: spacing.md,
  },
  accountCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    ...shadows.sm,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  accountIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.borderLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  accountLabel: {
    flex: 1,
    fontSize: typography.lg,
    color: colors.dark,
  },
  accountIconDanger: {
    backgroundColor: '#FDECEC',
  },
  accountLabelDanger: {
    color: colors.error,
  },
  accountDivider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginLeft: 44 + spacing.md,
  },
  planPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
    backgroundColor: colors.borderLight,
    marginRight: spacing.xs,
  },
  planPillPremium: {
    backgroundColor: PREMIUM_GOLD,
  },
  planPillText: {
    fontSize: typography.xs,
    fontWeight: typography.semibold,
    color: colors.sage,
  },
  planPillTextPremium: {
    color: colors.white,
  },
  versionText: {
    fontSize: typography.sm,
    color: colors.sage,
  },
  sectionTitle: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    ...shadows.sm,
  },
  cardDescription: {
    fontSize: typography.sm,
    color: colors.sage,
    marginBottom: spacing.md,
    lineHeight: 20,
  },
  domainsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: spacing.md,
  },
  domainChip: {
    backgroundColor: colors.mint,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    marginRight: spacing.sm,
    marginBottom: spacing.sm,
  },
  domainChipText: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.dark,
  },
  noDomains: {
    fontSize: typography.sm,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  preferenceActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  editButtonHalf: {
    flex: 1,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
  },
  editButtonText: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.dark,
    marginLeft: spacing.sm,
  },
  recommendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.sage,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
  },
  recommendButtonText: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.white,
    marginLeft: spacing.sm,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  profileRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 1,
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.lg,
  },
  counterButton: {
    width: 52,
    height: 52,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.sageLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterButtonDisabled: {
    borderColor: colors.sageLight + '60',
  },
  counterValue: {
    minWidth: 96,
    alignItems: 'center',
  },
  counterNumber: {
    fontSize: typography.xxxl,
    fontWeight: '700',
    color: colors.dark,
  },
  counterUnit: {
    fontSize: typography.sm,
    color: colors.sage,
  },
  profileValue: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.sage,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  settingTitle: {
    fontSize: typography.base,
    fontWeight: typography.medium,
    color: colors.dark,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  logoutSection: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.error,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
  },
  logoutText: {
    fontSize: typography.base,
    fontWeight: typography.medium,
    color: colors.error,
    marginLeft: spacing.sm,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
  // The overlay's own padding is what keeps the card clear of the screen edges
  // (and of the tab bar sitting behind the modal window), so the card itself
  // carries no margin and can fill the space it is given.
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(26, 26, 26, 0.55)',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xxl,
  },
  modalContent: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    maxHeight: '100%',
    // The seven domain rows are taller than the cap on most phones. Without
    // clipping, RN lets the header and the Cancel/Save row escape the card and
    // render over the profile behind it and the bottom tab bar.
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    marginBottom: spacing.md,
  },
  modalTitle: {
    fontSize: typography.xl,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  modalDescription: {
    fontSize: typography.sm,
    color: colors.sage,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
    lineHeight: 20,
  },
  // flexShrink (not flex: 1) so the list absorbs the overflow when the rows are
  // taller than the card, but the card still hugs its content when they aren't.
  domainScroll: {
    flexShrink: 1,
  },
  domainList: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  domainItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  domainItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  domainIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  domainItemText: {
    flex: 1,
  },
  domainItemTitle: {
    fontSize: typography.base,
    fontWeight: typography.medium,
    color: colors.dark,
  },
  domainItemDescription: {
    fontSize: typography.xs,
    color: colors.sage,
    marginTop: spacing.xs,
  },
  domainCheckbox: {
    width: 24,
    height: 24,
    borderRadius: borderRadius.sm,
    borderWidth: 2,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  domainCheckboxSelected: {
    backgroundColor: colors.mint,
    borderColor: colors.mint,
  },
  modalFooter: {
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  modalCancelButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginRight: spacing.sm,
  },
  modalCancelText: {
    fontSize: typography.base,
    fontWeight: typography.medium,
    color: colors.sage,
  },
  modalSaveButton: {
    backgroundColor: colors.mint,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    minWidth: 70,
    alignItems: 'center',
  },
  modalSaveButtonDisabled: {
    opacity: 0.6,
  },
  modalSaveText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  saveError: {
    fontSize: typography.sm,
    color: colors.error,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
});

export default ProfileScreen;
