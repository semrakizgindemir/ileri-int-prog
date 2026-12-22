import type { ReactNode } from "react";

export default function ApplicationsLayout({ children, detay }: { children: ReactNode; detay: ReactNode }) {
  return <>{children}{detay}</>;
}
