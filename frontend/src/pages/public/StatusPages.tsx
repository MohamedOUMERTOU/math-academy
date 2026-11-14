import { Link } from 'react-router-dom';
import { Compass, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <Compass className="size-12 text-brand-500" aria-hidden />
      <p className="mt-4 font-display text-6xl font-extrabold text-slate-900">404</p>
      <h1 className="mt-2 text-xl font-bold">Cette page n’existe pas</h1>
      <p className="mt-2 text-slate-500">Comme une division par zéro, elle n’est pas définie.</p>
      <Link to="/" className={cn(buttonVariants(), 'mt-6')}>Retour à l’accueil</Link>
    </div>
  );
}

export function UnauthorizedPage() {
  const { logout } = useAuth();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <ShieldAlert className="size-12 text-amber-500" aria-hidden />
      <h1 className="mt-4 text-2xl font-bold">Accès restreint</h1>
      <p className="mt-2 max-w-md text-slate-500">
        Votre compte n’a pas le rôle requis pour cette page. Si un administrateur vient de valider votre demande, déconnectez-vous puis reconnectez-vous.
      </p>
      <div className="mt-6 flex gap-3">
        <Link to="/dashboard" className={buttonVariants()}>Mon espace</Link>
        <Button variant="outline" onClick={logout}>Se déconnecter</Button>
      </div>
    </div>
  );
}
