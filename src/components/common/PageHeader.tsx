import type { ReactNode } from "react";
import { PageHeader as WorkspacePageHeader } from "./layout/PageHeader";

type Props = { title: string; description?: string; action?: ReactNode; eyebrow?: string };

export function PageHeader({ action, ...props }: Props) {
  return <WorkspacePageHeader {...props} actions={action} />;
}
