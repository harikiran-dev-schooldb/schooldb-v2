"use client";

import { ReactNode } from "react";

type Props = {
  children: ReactNode;
};

export function PageContainer({ children }: Props) {
  return <div className="min-w-0 space-y-4 sm:space-y-5 pb-8">{children}</div>;
}
