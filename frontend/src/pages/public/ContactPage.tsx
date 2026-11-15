import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { publicApi } from '@/services/publicApi';
import { errorMessage } from '@/services/api';
import { TextAreaField, TextField } from '@/components/ui/FormField';
import { InlineError } from '@/components/ui/ErrorState';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PublicHero } from '@/components/PublicHero';
import { useTranslation } from 'react-i18next';

/** Messages are translation keys (public namespace), translated when shown. */
export const contactSchema = z.object({
  name: z.string().trim().min(2, 'contact.errors.name').max(120, 'contact.errors.tooLong'),
  email: z.email('contact.errors.email').max(255, 'contact.errors.tooLong'),
  subject: z.string().trim().min(3, 'contact.errors.subject').max(200, 'contact.errors.tooLong'),
  message: z.string().trim().min(10, 'contact.errors.message').max(5000, 'contact.errors.tooLong'),
});
type ContactValues = z.infer<typeof contactSchema>;

export function ContactPage() {
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: '', email: '', subject: '', message: '' },
  });
  const send = useMutation({ mutationFn: publicApi.contact, onSuccess: () => reset() });
  const { t } = useTranslation(['public', 'common']);
  const tr = (key?: string) => (key ? t(key as never) : undefined);

  return (
    <div className="bg-paper">
    <PublicHero title={t('contact.title')} intro={t('contact.intro')} overlap />
    <div className="mx-auto grid max-w-7xl gap-8 px-4 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_1.6fr]">
      <Card className="-mt-10 h-fit p-6 shadow-[0_24px_48px_-12px_rgba(11,21,51,0.22)]">
        <ul className="space-y-5 text-slate-700">
          <li className="flex items-center gap-3"><Icon icon={MapPin} /> {t('contact.address')}</li>
          <li className="flex items-center gap-3"><Icon icon={Phone} /> <span dir="ltr">+212 5 37 00 00 00</span></li>
          <li className="flex items-center gap-3"><Icon icon={Mail} /> contact@mathacademy.local</li>
          <li className="flex items-center gap-3"><Icon icon={Clock} /> {t('contact.hours')}</li>
        </ul>
      </Card>
      <Card className="p-6 shadow-[0_24px_48px_-12px_rgba(11,21,51,0.22)] sm:p-8 lg:-mt-10">
        {send.isSuccess ? (
          <div className="flex flex-col items-center py-10 text-center" role="status">
            <CheckCircle2 className="size-12 text-emerald-500" />
            <h2 className="mt-4 text-xl font-bold">{t('contact.sentTitle')}</h2>
            <p className="mt-2 text-slate-600">{t('contact.sentText')}</p>
            <Button variant="outline" className="mt-6" onClick={() => send.reset()}>{t('contact.sendAnother')}</Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit((v) => send.mutate(v))} className="space-y-5" noValidate>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label={t('contact.fullName')} autoComplete="name" error={tr(errors.name?.message)} {...register('name')} />
              <TextField label={t('common:labels.email')} type="email" dir="ltr" autoComplete="email" error={tr(errors.email?.message)} {...register('email')} />
            </div>
            <TextField label={t('contact.subject')} error={tr(errors.subject?.message)} {...register('subject')} />
            <TextAreaField label={t('common:labels.message')} rows={6} error={tr(errors.message?.message)} {...register('message')} />
            <InlineError message={send.isError ? errorMessage(send.error) : null} />
            <Button type="submit" className="w-full sm:w-auto" disabled={send.isPending}>
              {send.isPending ? t('common:buttons.sending') : t('contact.send')}
            </Button>
          </form>
        )}
      </Card>
    </div>
    </div>
  );
}

function Icon({ icon: I }: { icon: typeof Mail }) {
  return <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><I className="size-4.5" aria-hidden /></span>;
}
