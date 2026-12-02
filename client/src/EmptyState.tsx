import type { ReactNode } from "react";

interface Props {
  title: string;
  /** One or two plain sentences on what goes here and how to start. */
  children?: ReactNode;
  /** The one action that fills the empty space. */
  action?: ReactNode;
}

/** An empty area explains itself and offers the next step. */
export function EmptyState({ title, children, action }: Props) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      {children && <p className="muted">{children}</p>}
      {action}
    </div>
  );
}
