"use client";

import { Check } from "lucide-react";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { updateTaskStatusAction } from "@/modules/jam/actions";

/** Takım işi: basınca biter, yeniden basınca geri açılır. Sahnedeki bayrak ve dinozor buna uyar. */
export default function TaskRow({ eventId, teamId, task }: { eventId: string; teamId: string; task: { id: string; title: string; status: string; who: string } }) {
  const [state, onSubmit, pending] = useKeepForm(updateTaskStatusAction);
  const done = task.status === "done";
  return (
    <li>
      <form onSubmit={onSubmit}>
        <input type="hidden" name="eventId" value={eventId} />
        <input type="hidden" name="teamId" value={teamId} />
        <input type="hidden" name="taskId" value={task.id} />
        <input type="hidden" name="status" value={done ? "todo" : "done"} />
        <button type="submit" className="job" aria-pressed={done} aria-busy={pending} disabled={pending}>
          <i aria-hidden>{done && <Check strokeWidth={4} />}</i>
          <span>{task.title}</span>
          <small>{task.status === "doing" ? `${task.who}, yapıyor` : task.who}</small>
        </button>
      </form>
      {state.error && <p role="alert" className="hint text-danger">{state.error}</p>}
    </li>
  );
}
