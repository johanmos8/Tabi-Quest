import * as Dialog from '@radix-ui/react-dialog';
import type { ReactNode } from 'react';
import { cn, TOUCH_TARGET } from '../cn';

export interface SheetProps {
  /** Título obligatorio: es el nombre accesible del diálogo. */
  title: string;
  description?: string;
  /** Elemento que abre la hoja (se usa con asChild: debe aceptar ref, p. ej. <Button>). */
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}

/** Hoja inferior (bottom sheet) sobre Radix Dialog: atrapa el foco y se cierra con Escape. */
export function Sheet({ title, description, trigger, open, onOpenChange, children }: SheetProps) {
  const control = {
    ...(open !== undefined && { open }),
    ...(onOpenChange && { onOpenChange }),
  };

  return (
    <Dialog.Root {...control}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 animate-[jq-fade-in_200ms_ease] bg-scrim/60" />
        <Dialog.Content
          {...(!description && { 'aria-describedby': undefined })}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[90dvh] max-w-md animate-[jq-sheet-in_250ms_ease] flex-col gap-3 overflow-y-auto rounded-t-[20px] border-t border-border bg-surface px-4 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-text focus:outline-none"
        >
          <div aria-hidden className="mx-auto h-1 w-10 rounded-full bg-border" />
          <div className="flex items-start gap-2">
            <div className="flex-1">
              <Dialog.Title className="font-display text-xl font-bold">{title}</Dialog.Title>
              {description && (
                <Dialog.Description className="mt-1 text-sm text-muted">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close
              aria-label="Cerrar"
              className={cn(TOUCH_TARGET, 'rounded-control text-muted')}
            >
              ✕
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
