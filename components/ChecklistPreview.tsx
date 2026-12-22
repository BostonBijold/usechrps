import AppIcon from "./AppIcon";
import TaskStatePill from "./TaskStatePill";

/**
 * Styled in-app style preview of a tap-verified checklist, used where a
 * solution page doesn't have a real photo yet (instead of a placeholder box).
 */
export default function ChecklistPreview({
  title,
  tasks,
  label,
}: {
  title: string;
  tasks: string[];
  /** Accessible description of the preview. */
  label: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className="flex aspect-[4/3] w-full items-center justify-center rounded-[var(--radius-card)] bg-card p-6 sm:p-10"
    >
      <div className="w-full max-w-sm rounded-[var(--radius-card)] border border-border bg-white p-5 shadow-lg">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-data text-[10px] uppercase tracking-wide text-brand">
              Ch&rsquo;rps checklist
            </p>
            <p className="mt-1 text-lg font-semibold text-ink">{title}</p>
          </div>
          <TaskStatePill state="pending" />
        </div>
        <ul className="mt-4 space-y-2.5">
          {tasks.map((t, i) => (
            <li
              key={t}
              className="flex items-center gap-3 rounded-[var(--radius-button)] bg-card/60 px-3 py-2 text-sm text-muted"
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                  i === 0 ? "bg-done text-white" : "border border-border bg-white text-brand"
                }`}
                aria-hidden="true"
              >
                {i === 0 ? "✓" : <AppIcon name="nfc" size={12} />}
              </span>
              <span className={i === 0 ? "line-through" : ""}>{t}</span>
              {i === 0 && (
                <span className="font-data ml-auto text-[10px] uppercase tracking-wide text-done">
                  Tapped
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
