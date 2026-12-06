import * as RadixToast from '@radix-ui/react-toast';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { cn, TOUCH_TARGET } from '../cn';
import { ToastContext, type ToastInput, type ToastTone } from './toastContext';

const toneBorder: Record<ToastTone, string> = {
  info: 'border-border',
  success: 'border-success',
  warning: 'border-warning',
  danger: 'border-danger',
};

interface ToastItem extends ToastInput {
  id: number;
}

/** Proveedor de avisos breves (Radix Toast). Se monta una vez, cerca de la raíz. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const show = useCallback((toast: ToastInput) => {
    nextId.current += 1;
    const id = nextId.current;
    setItems((current) => [...current, { ...toast, id }]);
  }, []);

  return (
    <ToastContext value={show}>
      <RadixToast.Provider swipeDirection="down" duration={4000} label="Aviso">
        {children}
        {items.map((item) => (
          <RadixToast.Root
            key={item.id}
            onOpenChange={(open) => {
              if (!open) setItems((current) => current.filter((t) => t.id !== item.id));
            }}
            className={cn(
              'flex items-start gap-3 rounded-card border-2 bg-surface p-4 text-text shadow-lg',
              toneBorder[item.tone ?? 'info'],
            )}
          >
            <div className="flex-1">
              <RadixToast.Title className="font-bold">{item.title}</RadixToast.Title>
              {item.description && (
                <RadixToast.Description className="mt-0.5 text-sm text-muted">
                  {item.description}
                </RadixToast.Description>
              )}
            </div>
            <RadixToast.Close
              aria-label="Cerrar aviso"
              className={cn(TOUCH_TARGET, 'rounded-control text-muted')}
            >
              ✕
            </RadixToast.Close>
          </RadixToast.Root>
        ))}
        <RadixToast.Viewport className="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md flex-col gap-2 outline-none" />
      </RadixToast.Provider>
    </ToastContext>
  );
}
