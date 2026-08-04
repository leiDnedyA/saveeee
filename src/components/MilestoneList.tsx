import type { MilestoneView } from "@/lib/data";
import { money } from "@/lib/money";

type Props = {
  milestones: MilestoneView[];
  /** How to describe the friend on the other side, e.g. "from" or "for". */
  preposition: string;
  /** Whose savings the progress bar tracks. */
  saverLabel: "You" | "They";
};

export function MilestoneList({ milestones, preposition, saverLabel }: Props) {
  return (
    <ul className="list">
      {milestones.map((m) => {
        const progress = Math.min(100, (m.saved / m.target_amount) * 100);
        const remaining = Math.max(0, m.target_amount - m.saved);

        return (
          <li key={m.id} style={{ display: "block" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <span className="grow">
                <strong>{m.reward}</strong>
              </span>
              <span className={m.reached ? "badge reached" : "badge"}>
                {m.reached ? "Reached" : "In progress"}
              </span>
            </div>

            <p className="meta" style={{ margin: "0.35rem 0 0" }}>
              {preposition} {m.counterpart.email} · save {money(m.target_amount)}
            </p>

            <div className="bar" aria-hidden="true">
              <span style={{ width: `${progress}%` }} />
            </div>

            <p className="meta" style={{ margin: "0.4rem 0 0" }}>
              <span className="amount">{money(m.saved)}</span> of{" "}
              <span className="amount">{money(m.target_amount)}</span>
              {m.reached
                ? " — done!"
                : ` — ${saverLabel === "You" ? "you need" : "they need"} ${money(remaining)} more.`}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
