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
    <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_1.4fr]">
      <div>
        <h1 className="text-4xl font-extrabold tracking-tight">{t('contact.title')}</h1>
        <p className="mt-4 text-slate-600">{t('contact.intro')}</p>
        <ul className="mt-8 space-y-5 text-slate-700">
          <li className="flex gap-3"><MapPin className="size-5 text-brand-600" /> {t('contact.address')}</li>
          <li className="flex gap-3"><Phone className="size-5 text-brand-600" /> <span dir="ltr">+212 5 37 00 00 00</span></li>
          <li className="flex gap-3"><Mail className="size-5 text-brand-600" /> contact@mathacademy.local</li>
          <li className="flex gap-3"><Clock className="size-5 text-brand-600" /> {t('contact.hours')}</li>
        </ul>
      </div>
      <Card className="p-6 sm:p-8">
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
  );
}
