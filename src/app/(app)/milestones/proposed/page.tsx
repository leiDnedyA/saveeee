import Link from "next/link";

import { MilestoneList } from "@/components/MilestoneList";
import { requireUser } from "@/lib/auth";
import { milestonesForFriends } from "@/lib/data";

export default async function MilestonesForFriendsPage() {
  const user = await requireUser();
  const milestones = await milestonesForFriends(user.id);
  const reached = milestones.filter((m) => m.reached).length;

  return (
    <>
      <h1>Milestones for my friends</h1>
      <p className="subtitle">
        What you&rsquo;ve promised, and how close they are. These can&rsquo;t be edited once
        created &mdash; a promise is a promise.
      </p>

      <p>
        <Link href="/milestones/new">Propose a new milestone →</Link>
      </p>

      {milestones.length === 0 ? (
        <p className="empty">You haven&rsquo;t proposed any milestones yet.</p>
      ) : (
        <>
          <h2>
            {reached} of {milestones.length} reached
          </h2>
          <MilestoneList milestones={milestones} preposition="For" saverLabel="They" />
        </>
      )}
    </>
  );
}
