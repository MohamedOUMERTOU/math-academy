import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './button';

export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (page: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <nav className="mt-6 flex items-center justify-between gap-4" aria-label="Pagination">
      <Button variant="outline" disabled={page === 0} onClick={() => onChange(page - 1)}>
        <ChevronLeft /> Précédent
      </Button>
      <span className="text-sm text-slate-500">
        Page <strong className="text-slate-800">{page + 1}</strong> sur {totalPages}
      </span>
      <Button variant="outline" disabled={page >= totalPages - 1} onClick={() => onChange(page + 1)}>
        Suivant <ChevronRight />
      </Button>
    </nav>
  );
}
