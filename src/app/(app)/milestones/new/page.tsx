import Link from "next/link";

import { NewMilestoneForm } from "@/components/NewMilestoneForm";
import { requireUser } from "@/lib/auth";
import { listFriends } from "@/lib/data";

export default async function NewMilestonePage({
  searchParams,
}: {
  searchParams: Promise<{ friend?: string }>;
}) {
  const user = await requireUser();
  const [friends, { friend }] = await Promise.all([listFriends(user.id), searchParams]);

  // Ignore a ?friend= that isn't actually one of their friends.
  const defaultFriendId = friends.some((f) => f.id === friend) ? friend : undefined;

  return (
    <>
      <h1>Propose a milestone</h1>
      <p className="subtitle">
        Offer a friend something if they hit a savings target. Once proposed, it&rsquo;s locked in.
      </p>

      {friends.length === 0 ? (
        <p className="empty">
          You need a friend first — <Link href="/friends">add one</Link>.
        </p>
      ) : (
        <NewMilestoneForm friends={friends} defaultFriendId={defaultFriendId} />
      )}
    </>
  );
}
