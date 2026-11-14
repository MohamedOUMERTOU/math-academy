import { Toaster as Sonner, type ToasterProps } from 'sonner';

function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="bottom-right"
      richColors
      closeButton
      duration={4500}
      visibleToasts={4}
      toastOptions={{ classNames: { toast: 'rounded-xl! font-sans!' } }}
      {...props}
    />
  );
}

export { Toaster };
