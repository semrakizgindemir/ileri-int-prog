import type { ReactNode } from "react";
import FeedbackProvider from "@/components/ui/Feedback";

export default function PanelLayout({ children }: { children: ReactNode }) {
  return <div className="ui"><FeedbackProvider>{children}</FeedbackProvider></div>;
}
