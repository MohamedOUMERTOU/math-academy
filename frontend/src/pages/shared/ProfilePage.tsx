import { useEffect } from 'react';
// import { useState } from 'react'; // demande de rôle désactivée
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { KeyRound, RefreshCw, ShieldCheck, UserCog } from 'lucide-react';
import { useMe, qk } from '@/hooks/queries';
import { useAuth } from '@/auth/AuthContext';
import { userApi } from '@/services/userApi';
import { errorMessage } from '@/services/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
// import { InlineError } from '@/components/ui/ErrorState'; // demande de rôle désactivée
import { TextAreaField, TextField } from '@/components/ui/FormField';
// import { SelectField } from '@/components/ui/FormField'; // demande de rôle désactivée
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import { formatDate, roleLabel } from '@/utils/format';
import type { UserProfile } from '@/types';
// import type { UserRole } from '@/types'; // demande de rôle désactivée
import { Button } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
// import { Trans } from 'react-i18next'; // demande de rôle désactivée

/** Messages are translation keys (account namespace), translated when shown. */
const profileSchema = z.object({
  firstName: z.string().trim().min(1, 'profile.errors.required').max(100, 'profile.errors.tooLong'),
  lastName: z.string().trim().min(1, 'profile.errors.required').max(100, 'profile.errors.tooLong'),
  phone: z.string().trim().refine((v) => v === '' || /^[+0-9 ()-]{6,30}$/.test(v), 'profile.errors.phone'),
  bio: z.string().max(2000, 'profile.errors.tooLong'),
});
type ProfileValues = z.infer<typeof profileSchema>;

export function ProfilePage() {
  const me = useMe();
  if (me.isLoading) return <PageSpinner />;
  if (me.error || !me.data) return <ErrorState error={me.error} onRetry={() => me.refetch()} />;
  return <ProfileContent profile={me.data} />;
}

function ProfileContent({ profile }: { profile: UserProfile }) {
  const { accountConsole, refreshRoles, roles } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { t } = useTranslation(['account', 'common']);
  const tr = (key?: string) => (key ? t(key as never) : undefined);
  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { firstName: profile.firstName ?? '', lastName: profile.lastName ?? '', phone: profile.phone ?? '', bio: profile.bio ?? '' },
  });
  useEffect(() => {
    reset({ firstName: profile.firstName ?? '', lastName: profile.lastName ?? '', phone: profile.phone ?? '', bio: profile.bio ?? '' });
  }, [profile, reset]);

  const save = useMutation({
    mutationFn: (v: ProfileValues) => userApi.updateMe({ ...v, phone: v.phone || null, bio: v.bio || null }),
    onSuccess: (p) => {
      queryClient.setQueryData(qk.me, p);
      toast.success(t('profile.updated'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  // Demande de rôle enseignant / administrateur : désactivée dans l'interface (le backend reste inchangé).
  // const [requestedRole, setRequestedRole] = useState<UserRole>('TEACHER');
  // const [message, setMessage] = useState('');
  // const requestRole = useMutation({
  //   mutationFn: () => userApi.requestRole(requestedRole, message || undefined),
  //   onSuccess: (p) => {
  //     queryClient.setQueryData(qk.me, p);
  //     toast.success(t('profile.requestSent'));
  //     setMessage('');
  //   },
  // });


  const refresh = async () => {
    await refreshRoles();
    await queryClient.invalidateQueries();
    toast.info(t('profile.accessRefreshed'));
  };

  return (
    <div className="space-y-8">
      <PageHeader title={t('profile.title')} description={t('profile.subtitle')} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className={cn(cardClasses, 'p-6')}>
          <h2 className="mb-5 flex items-center gap-2 text-lg font-bold"><UserCog className="size-5 text-brand-600" /> {t('profile.personalInfo')}</h2>
          <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-5" noValidate>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label={t('common:labels.firstName')} autoComplete="given-name" error={tr(errors.firstName?.message)} {...register('firstName')} />
              <TextField label={t('common:labels.lastName')} autoComplete="family-name" error={tr(errors.lastName?.message)} {...register('lastName')} />
            </div>
            <TextField label={t('common:labels.email')} value={profile.email ?? ''} dir="ltr" disabled hint={t('profile.emailHint')} readOnly />
            <TextField label={t('common:labels.phone')} dir="ltr" autoComplete="tel" error={tr(errors.phone?.message)} {...register('phone')} />
            <TextAreaField label={t('profile.about')} rows={4} dir="auto" error={tr(errors.bio?.message)} {...register('bio')} />
            <div className="flex justify-end">
              <Button type="submit" disabled={!isDirty || save.isPending}>{save.isPending ? t('common:buttons.saving') : t('common:buttons.save')}</Button>
            </div>
          </form>
        </section>

        <aside className="space-y-6">
          <section className={cn(cardClasses, 'p-5')}>
            <h2 className="flex items-center gap-2 font-bold"><ShieldCheck className="size-5 text-brand-600" /> {t('profile.account')}</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">{t('common:labels.roles')}</dt><dd className="flex gap-1">{roles.map((r) => <Badge key={r} variant="violet">{roleLabel(r)}</Badge>)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">{t('common:labels.status')}</dt><dd><Badge variant={profile.status === 'ACTIVE' ? 'green' : 'red'}>{profile.status === 'ACTIVE' ? t('profile.active') : t('profile.suspended')}</Badge></dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">{t('profile.memberSince')}</dt><dd>{formatDate(profile.createdAt)}</dd></div>
            </dl>
            <div className="mt-5 grid gap-2">
              <Button variant="outline" onClick={accountConsole}><KeyRound className="size-4" /> {t('profile.security')}</Button>
              <Button variant="ghost" onClick={refresh}><RefreshCw className="size-4" /> {t('profile.refreshAccess')}</Button>
            </div>
          </section>

          {/* Demande de rôle enseignant / administrateur : désactivée dans l'interface.
          {profile.role !== 'ADMIN' && (
            <section className={cn(cardClasses, 'p-5')}>
              <h2 className="font-bold">{t('profile.roleTitle')}</h2>
              {profile.roleRequestStatus === 'PENDING' ? (
                <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
                  <Trans t={t} i18nKey="profile.rolePending" values={{ role: roleLabel(profile.requestedRole ?? 'STUDENT') }} components={{ strong: <strong /> }} />
                </p>
              ) : (
                <>
                  {profile.roleRequestStatus === 'APPROVED' && (
                    <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{t('profile.roleApproved')}</p>
                  )}
                  {profile.roleRequestStatus === 'REJECTED' && (
                    <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{t('profile.roleRejected')}</p>
                  )}
                  <p className="mt-3 text-sm text-slate-600">{t('profile.roleNote')}</p>
                  <div className="mt-4 space-y-3">
                    <SelectField label={t('profile.requestedRole')} value={requestedRole} onChange={(e) => setRequestedRole(e.target.value as UserRole)}>
                      {profile.role !== 'TEACHER' && <option value="TEACHER">{roleLabel('TEACHER')}</option>}
                      <option value="ADMIN">{roleLabel('ADMIN')}</option>
                    </SelectField>
                    <TextAreaField label={t('profile.message')} rows={3} dir="auto" placeholder={t('profile.messagePlaceholder')} value={message} onChange={(e) => setMessage(e.target.value)} />
                    <InlineError message={requestRole.isError ? errorMessage(requestRole.error) : null} />
                    <Button className="w-full" onClick={() => requestRole.mutate()} disabled={requestRole.isPending}>
                      {requestRole.isPending ? t('common:buttons.sending') : t('profile.sendRequest')}
                    </Button>
                  </div>
                </>
              )}
            </section>
          )}
          */}
        </aside>
      </div>
    </div>
  );
}
