import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, BadgeCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import PageSpinner from '@/components/common/PageSpinner';
import ToneBadge from '@/components/common/ToneBadge';
import { getUser, updateUser } from '@/api/users';
import { getPremiumStatus, grantPremium, revokePremium, type PremiumStatus } from '@/api/subscriptions';
import type { UserDetail } from '@/types';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-b py-3 last:border-b-0 sm:last:border-b">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 flex flex-wrap items-center gap-1 text-sm break-all">{children}</dd>
    </div>
  );
}

export default function UserDetailPage() {
  const { userId } = useParams<{ userId: string }>();
  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [premium, setPremium] = useState<PremiumStatus | null>(null);
  const navigate = useNavigate();

  const fetchPremium = async () => {
    if (!userId) return;
    try {
      setPremium(await getPremiumStatus(userId));
    } catch {
      setPremium(null);
    }
  };

  const handleGrant = async () => {
    if (!userId) return;
    try {
      await grantPremium(userId, 30);
      toast.success('Premium granted for 30 days');
      fetchPremium();
    } catch {
      toast.error('Failed to grant Premium');
    }
  };

  const handleRevoke = async () => {
    if (!userId) return;
    try {
      await revokePremium(userId);
      toast.success('Premium revoked');
      fetchPremium();
    } catch {
      toast.error('Failed to revoke Premium');
    }
  };

  const fetchDetail = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      setDetail(await getUser(userId));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
    fetchPremium();
  }, [userId]);

  const handleRoleChange = async (role: string) => {
    if (!userId) return;
    await updateUser(userId, { role });
    toast.success('Role updated');
    fetchDetail();
  };

  const handleToggleActive = async () => {
    if (!userId || !detail) return;
    await updateUser(userId, { is_active: !detail.user.is_active });
    toast.success(detail.user.is_active ? 'User deactivated' : 'User activated');
    fetchDetail();
  };

  // Admins never delete accounts: users delete their own from the app.
  const handleToggleRestricted = async () => {
    if (!userId || !detail) return;
    await updateUser(userId, { is_restricted: !detail.user.is_restricted });
    toast.success(detail.user.is_restricted ? 'User unrestricted' : 'User restricted from posting comments');
    fetchDetail();
  };

  if (loading) return <PageSpinner />;
  if (!detail) return <p className="text-sm text-muted-foreground">User not found</p>;

  const { user, preferences } = detail;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Button variant="outline" size="sm" onClick={() => navigate('/users')}>
          <ArrowLeft />
          Back
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight">User Details</h1>
      </div>

      <Card className="mb-4">
        <CardContent>
          <dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            <Field label="Email">{user.email}</Field>
            <Field label="ID">
              <span className="font-mono text-xs">{user.id}</span>
            </Field>
            <Field label="Role">
              <Select value={user.role} onValueChange={handleRoleChange}>
                <SelectTrigger className="w-32" size="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Verified">
              <ToneBadge tone={user.is_verified ? 'green' : 'orange'}>
                {user.is_verified ? 'Yes' : 'No'}
              </ToneBadge>
            </Field>
            <Field label="Access">
              <ToneBadge tone={user.is_active ? 'green' : 'gray'}>
                {user.is_active ? 'Active' : 'Deactivated'}
              </ToneBadge>
            </Field>
            <Field label="Comments">
              <ToneBadge tone={user.is_restricted ? 'amber' : 'green'}>
                {user.is_restricted ? 'Restricted' : 'Allowed'}
              </ToneBadge>
            </Field>
            <Field label="Created">{new Date(user.created_at).toLocaleString()}</Field>
          </dl>

          <div className="mt-6 flex flex-wrap gap-2">
            <Button
              variant={user.is_active ? 'outline' : 'secondary'}
              className={user.is_active ? 'text-destructive hover:text-destructive' : undefined}
              onClick={handleToggleActive}
            >
              {user.is_active ? 'Deactivate Account' : 'Activate Account'}
            </Button>
            <ConfirmDialog
              trigger={
                <Button variant="outline">
                  {user.is_restricted ? 'Unrestrict Comments' : 'Restrict Comments'}
                </Button>
              }
              title={user.is_restricted ? 'Allow this user to post comments again?' : 'Restrict this user?'}
              description={
                user.is_restricted
                  ? 'The user will be able to submit resident comments again.'
                  : 'The user can keep using the app but can no longer submit resident comments. Deactivating the account blocks the app entirely. Only the user can delete their own account.'
              }
              confirmLabel={user.is_restricted ? 'Unrestrict' : 'Restrict'}
              onConfirm={handleToggleRestricted}
            />
          </div>
        </CardContent>
      </Card>

      <Card className="mb-4">
        <CardHeader>
          <CardTitle>Premium Subscription</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            <Field label="Status">
              {premium?.isPremium ? (
                <ToneBadge tone="green">
                  <BadgeCheck className="mr-1 size-3" />
                  Premium
                </ToneBadge>
              ) : (
                <ToneBadge tone="gray">Free</ToneBadge>
              )}
            </Field>
            <Field label="Expires">
              {premium?.expiresAt ? new Date(premium.expiresAt).toLocaleString() : '-'}
            </Field>
          </dl>
          <div className="mt-6 flex flex-wrap gap-2">
            <ConfirmDialog
              trigger={<Button variant="secondary">Grant Premium (30 days)</Button>}
              title="Grant Premium?"
              description="Gives this account 30 days of Premium without a payment, for demos or support. If the account is already Premium, the 30 days are added after the current expiry. This is recorded in the activity log."
              confirmLabel="Grant"
              onConfirm={handleGrant}
            />
            {premium?.isPremium && (
              <ConfirmDialog
                trigger={
                  <Button variant="outline" className="text-destructive hover:text-destructive">
                    Revoke Premium
                  </Button>
                }
                title="Revoke Premium?"
                description="Ends this account's Premium immediately, including any time that was paid for. This is recorded in the activity log."
                confirmLabel="Revoke"
                destructive
                onConfirm={handleRevoke}
              />
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Preferences</CardTitle>
        </CardHeader>
        <CardContent>
          {preferences ? (
            <dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
              <Field label="Selected Domains">
                {preferences.preferred_domains?.length
                  ? preferences.preferred_domains.map((d) => (
                      <ToneBadge key={d} tone="indigo">
                        {d}
                      </ToneBadge>
                    ))
                  : 'None'}
              </Field>
              <Field label="Household Size">{preferences.household_size || 'N/A'}</Field>
              <Field label="Monthly Income">
                {preferences.monthly_income
                  ? `PHP ${preferences.monthly_income.toLocaleString()}`
                  : 'N/A'}
              </Field>
              <Field label="Workplace City">{preferences.workplace_city || 'N/A'}</Field>
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">No preferences set</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
