import type { ReactNode } from 'react';
import { Hanko } from './Hanko';

export interface EmptyStateProps {
  /** Invitación, no disculpa: "Propón el primer lugar". */
  title: string;
  description?: string;
  /** Normalmente un <Button> con un verbo. */
  action?: ReactNode;
  /** Por defecto, un sello 空 ("vacío") en tono apagado. */
  illustration?: ReactNode;
}

export function EmptyState({ title, description, action, illustration }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      {illustration ?? <Hanko char="空" size="lg" tone="muted" />}
      <h2 className="font-display text-xl font-bold">{title}</h2>
      {description && <p className="max-w-[32ch] text-muted">{description}</p>}
      {action}
    </div>
  );
}
