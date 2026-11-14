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

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Veuillez saisir votre nom').max(120),
  email: z.email('Veuillez saisir un e-mail valide').max(255),
  subject: z.string().trim().min(3, 'Veuillez indiquer un objet').max(200),
  message: z.string().trim().min(10, 'Votre message est trop court').max(5000),
});
type ContactValues = z.infer<typeof contactSchema>;

export function ContactPage() {
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: '', email: '', subject: '', message: '' },
  });
  const send = useMutation({ mutationFn: publicApi.contact, onSuccess: () => reset() });

  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
      <div>
        <h1 className="text-4xl font-extrabold tracking-tight">Contactez-nous</h1>
        <p className="mt-4 text-slate-600">Une question sur un programme, une inscription ou un paiement ? Notre équipe répond sous un jour ouvré.</p>
        <ul className="mt-8 space-y-5 text-slate-700">
          <li className="flex gap-3"><MapPin className="size-5 text-brand-600" /> Avenue Mohammed V, Rabat, Maroc</li>
          <li className="flex gap-3"><Phone className="size-5 text-brand-600" /> +212 5 37 00 00 00</li>
          <li className="flex gap-3"><Mail className="size-5 text-brand-600" /> contact@mathacademy.local</li>
          <li className="flex gap-3"><Clock className="size-5 text-brand-600" /> Lun–sam, 9 h–19 h</li>
        </ul>
      </div>
      <Card className="p-6 sm:p-8">
        {send.isSuccess ? (
          <div className="flex flex-col items-center py-10 text-center" role="status">
            <CheckCircle2 className="size-12 text-emerald-500" />
            <h2 className="mt-4 text-xl font-bold">Message envoyé</h2>
            <p className="mt-2 text-slate-600">Merci ! Nous vous répondrons très vite.</p>
            <Button variant="outline" className="mt-6" onClick={() => send.reset()}>Envoyer un autre message</Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit((v) => send.mutate(v))} className="space-y-5" noValidate>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label="Nom complet" autoComplete="name" error={errors.name?.message} {...register('name')} />
              <TextField label="E-mail" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
            </div>
            <TextField label="Objet" error={errors.subject?.message} {...register('subject')} />
            <TextAreaField label="Message" rows={6} error={errors.message?.message} {...register('message')} />
            <InlineError message={send.isError ? errorMessage(send.error) : null} />
            <Button type="submit" className="w-full sm:w-auto" disabled={send.isPending}>
              {send.isPending ? 'Envoi…' : 'Envoyer le message'}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
