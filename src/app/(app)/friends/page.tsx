import Link from "next/link";

import { AddFriendForm } from "@/components/AddFriendForm";
import { SubmitButton } from "@/components/SubmitButton";
import { acceptFriendRequest, removeFriendship } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { listFriendsView } from "@/lib/data";

export default async function FriendsPage() {
  const user = await requireUser();
  const { friends, incoming, outgoing } = await listFriendsView(user.id);

  return (
    <>
      <h1>Friends</h1>
      <p className="subtitle">Add someone by the email they signed up with.</p>

      <AddFriendForm />

      {incoming.length > 0 && (
        <>
          <h2>Requests for you</h2>
          <ul className="list">
            {incoming.map(({ friendshipId, user: friend }) => (
              <li key={friendshipId}>
                <span className="grow">{friend.email}</span>
                <form action={acceptFriendRequest}>
                  <input type="hidden" name="id" value={friendshipId} />
                  <SubmitButton pendingLabel="…">Accept</SubmitButton>
                </form>
                <form action={removeFriendship}>
                  <input type="hidden" name="id" value={friendshipId} />
                  <SubmitButton className="danger" pendingLabel="…">
                    Decline
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}

      {outgoing.length > 0 && (
        <>
          <h2>Waiting on them</h2>
          <ul className="list">
            {outgoing.map(({ friendshipId, user: friend }) => (
              <li key={friendshipId}>
                <span className="grow">{friend.email}</span>
                <span className="badge">Pending</span>
                <form action={removeFriendship}>
                  <input type="hidden" name="id" value={friendshipId} />
                  <SubmitButton className="danger" pendingLabel="…">
                    Cancel
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2>
        {friends.length} {friends.length === 1 ? "friend" : "friends"}
      </h2>
      {friends.length === 0 ? (
        <p className="empty">No friends yet. Send a request above.</p>
      ) : (
        <ul className="list">
          {friends.map((friend) => (
            <li key={friend.id}>
              <span className="grow">{friend.email}</span>
              <Link href={`/milestones/new?friend=${friend.id}`}>Propose a milestone</Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
