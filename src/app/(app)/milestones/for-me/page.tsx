import Link from "next/link";

import { MilestoneList } from "@/components/MilestoneList";
import { requireUser } from "@/lib/auth";
import { milestonesForMe } from "@/lib/data";

export default async function MilestonesForMePage() {
  const user = await requireUser();
  const milestones = await milestonesForMe(user.id);
  const reached = milestones.filter((m) => m.reached).length;

  return (
    <>
      <h1>Milestones for me</h1>
      <p className="subtitle">
        What your friends are offering if you hit their savings targets. Progress is measured
        against your <Link href="/funds">funds</Link> total.
      </p>

      {milestones.length === 0 ? (
        <p className="empty">
          Nobody has proposed a milestone for you yet. Add some{" "}
          <Link href="/friends">friends</Link> and they can.
        </p>
      ) : (
        <>
          <h2>
            {reached} of {milestones.length} reached
          </h2>
          <MilestoneList milestones={milestones} preposition="From" saverLabel="You" />
        </>
      )}
    </>
  );
}
