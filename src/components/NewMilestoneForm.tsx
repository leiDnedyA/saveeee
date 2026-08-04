"use client";

import { useActionState, useState } from "react";

import { SubmitButton } from "@/components/SubmitButton";
import { createMilestone, type FormState } from "@/lib/actions";

type Friend = { id: string; email: string };

export function NewMilestoneForm({
  friends,
  defaultFriendId,
}: {
  friends: Friend[];
  defaultFriendId?: string;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(createMilestone, null);
  // Controlled so a rejected submit doesn't make them retype the whole offer.
  const [recipientId, setRecipientId] = useState(defaultFriendId ?? "");
  const [target, setTarget] = useState("");
  const [reward, setReward] = useState("");

  return (
    <form action={formAction} className="stack card">
      <div>
        <label htmlFor="recipient_id">Friend</label>
        <select
          id="recipient_id"
          name="recipient_id"
          value={recipientId}
          onChange={(e) => setRecipientId(e.target.value)}
          required
        >
          <option value="" disabled>
            Choose a friend…
          </option>
          {friends.map((friend) => (
            <option key={friend.id} value={friend.id}>
              {friend.email}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="target_amount">If they save…</label>
        <input
          id="target_amount"
          name="target_amount"
          type="number"
          min="0.01"
          step="0.01"
          placeholder="500.00"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          required
        />
      </div>

      <div>
        <label htmlFor="reward">…you will</label>
        <input
          id="reward"
          name="reward"
          placeholder="buy you an ice cream"
          maxLength={200}
          value={reward}
          onChange={(e) => setReward(e.target.value)}
          required
        />
      </div>

      {state?.error && <p className="error">{state.error}</p>}

      <div>
        <SubmitButton pendingLabel="Proposing…">Propose milestone</SubmitButton>
      </div>
    </form>
  );
}
