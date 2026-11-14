import { useEffect, useState } from 'react';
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
import { ErrorState, InlineError } from '@/components/ui/ErrorState';
import { TextAreaField, TextField, SelectField } from '@/components/ui/FormField';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import { formatDate, ROLE_LABELS } from '@/utils/format';
import type { UserProfile, UserRole } from '@/types';
import { Button } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const profileSchema = z.object({
  firstName: z.string().trim().min(1, 'Obligatoire').max(100),
  lastName: z.string().trim().min(1, 'Obligatoire').max(100),
  phone: z.string().trim().refine((v) => v === '' || /^[+0-9 ()-]{6,30}$/.test(v), 'Numéro de téléphone invalide'),
  bio: z.string().max(2000),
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
      toast.success('Profil mis à jour');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const [requestedRole, setRequestedRole] = useState<UserRole>('TEACHER');
  const [message, setMessage] = useState('');
  const requestRole = useMutation({
    mutationFn: () => userApi.requestRole(requestedRole, message || undefined),
    onSuccess: (p) => {
      queryClient.setQueryData(qk.me, p);
      toast.success('Demande envoyée aux administrateurs');
      setMessage('');
    },
  });

  const refresh = async () => {
    await refreshRoles();
    await queryClient.invalidateQueries();
    toast.info('Accès actualisés');
  };

  return (
    <div className="space-y-8">
      <PageHeader title="Mon profil" description="Gérez vos informations personnelles et votre compte." />
      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <section className={cn(cardClasses, 'p-6')}>
          <h2 className="mb-5 flex items-center gap-2 text-lg font-bold"><UserCog className="size-5 text-brand-600" /> Personal information</h2>
          <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-5" noValidate>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label="Prénom" autoComplete="given-name" error={errors.firstName?.message} {...register('firstName')} />
              <TextField label="Nom" autoComplete="family-name" error={errors.lastName?.message} {...register('lastName')} />
            </div>
            <TextField label="E-mail" value={profile.email ?? ''} disabled hint="L’e-mail se gère dans votre compte Keycloak." readOnly />
            <TextField label="Téléphone" autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
            <TextAreaField label="À propos de moi" rows={4} error={errors.bio?.message} {...register('bio')} />
            <div className="flex justify-end">
              <Button type="submit" disabled={!isDirty || save.isPending}>{save.isPending ? 'Enregistrement…' : 'Enregistrer'}</Button>
            </div>
          </form>
        </section>

        <aside className="space-y-6">
          <section className={cn(cardClasses, 'p-5')}>
            <h2 className="flex items-center gap-2 font-bold"><ShieldCheck className="size-5 text-violet-600" /> Account</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Rôles</dt><dd className="flex gap-1">{roles.map((r) => <Badge key={r} variant="violet">{ROLE_LABELS[r]}</Badge>)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Statut</dt><dd><Badge variant={profile.status === 'ACTIVE' ? 'green' : 'red'}>{profile.status === 'ACTIVE' ? 'Actif' : 'Suspendu'}</Badge></dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Membre depuis</dt><dd>{formatDate(profile.createdAt)}</dd></div>
            </dl>
            <div className="mt-5 grid gap-2">
              <Button variant="outline" onClick={accountConsole}><KeyRound className="size-4" /> Mot de passe et sécurité</Button>
              <Button variant="ghost" onClick={refresh}><RefreshCw className="size-4" /> Actualiser mes accès</Button>
            </div>
          </section>

          {profile.role !== 'ADMIN' && (
            <section className={cn(cardClasses, 'p-5')}>
              <h2 className="font-bold">Enseigner ou administrer</h2>
              {profile.roleRequestStatus === 'PENDING' ? (
                <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
                  Votre demande de rôle <strong>{ROLE_LABELS[profile.requestedRole ?? 'STUDENT']}</strong> attend un administrateur.
                </p>
              ) : (
                <>
                  {profile.roleRequestStatus === 'APPROVED' && (
                    <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Votre dernière demande a été acceptée. Utilisez « Actualiser mes accès » si des menus manquent.</p>
                  )}
                  {profile.roleRequestStatus === 'REJECTED' && (
                    <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">Votre dernière demande a été refusée.</p>
                  )}
                  <p className="mt-3 text-sm text-slate-600">Les comptes enseignant et administrateur doivent être validés par l’académie.</p>
                  <div className="mt-4 space-y-3">
                    <SelectField label="Rôle demandé" value={requestedRole} onChange={(e) => setRequestedRole(e.target.value as UserRole)}>
                      {profile.role !== 'TEACHER' && <option value="TEACHER">Enseignant</option>}
                      <option value="ADMIN">Administrateur</option>
                    </SelectField>
                    <TextAreaField label="Message (facultatif)" rows={3} placeholder="Vos diplômes, votre expérience…" value={message} onChange={(e) => setMessage(e.target.value)} />
                    <InlineError message={requestRole.isError ? errorMessage(requestRole.error) : null} />
                    <Button className="w-full" onClick={() => requestRole.mutate()} disabled={requestRole.isPending}>
                      {requestRole.isPending ? 'Envoi…' : 'Envoyer la demande'}
                    </Button>
                  </div>
                </>
              )}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
