import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Input } from './input';
import { Label } from './label';
import { NativeSelect } from './native-select';
import { Textarea } from './textarea';

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
}

/** Label + control + error/hint, using the shadcn/ui Label, Input, Textarea and NativeSelect. */
function Wrapper({ id, label, error, hint, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div data-slot="form-item">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs font-medium text-red-600">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export const TextField = forwardRef<HTMLInputElement, FieldProps & InputHTMLAttributes<HTMLInputElement>>(
  ({ label, error, hint, id, ...props }, ref) => {
    const generated = useId();
    const fieldId = id ?? generated;
    return (
      <Wrapper id={fieldId} label={label} error={error} hint={hint}>
        <Input ref={ref} id={fieldId} aria-invalid={!!error} aria-describedby={error ? `${fieldId}-error` : undefined} {...props} />
      </Wrapper>
    );
  },
);
TextField.displayName = 'TextField';

export const TextAreaField = forwardRef<HTMLTextAreaElement, FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ label, error, hint, id, rows = 4, ...props }, ref) => {
    const generated = useId();
    const fieldId = id ?? generated;
    return (
      <Wrapper id={fieldId} label={label} error={error} hint={hint}>
        <Textarea ref={ref} id={fieldId} rows={rows} aria-invalid={!!error} aria-describedby={error ? `${fieldId}-error` : undefined} {...props} />
      </Wrapper>
    );
  },
);
TextAreaField.displayName = 'TextAreaField';

export const SelectField = forwardRef<HTMLSelectElement, FieldProps & SelectHTMLAttributes<HTMLSelectElement>>(
  ({ label, error, hint, id, children, ...props }, ref) => {
    const generated = useId();
    const fieldId = id ?? generated;
    return (
      <Wrapper id={fieldId} label={label} error={error} hint={hint}>
        <NativeSelect ref={ref} id={fieldId} aria-invalid={!!error} {...props}>
          {children}
        </NativeSelect>
      </Wrapper>
    );
  },
);
SelectField.displayName = 'SelectField';
