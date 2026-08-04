"use client";

import { useActionState, useEffect, useState } from "react";

import { SubmitButton } from "@/components/SubmitButton";
import { sendFriendRequest, type FormState } from "@/lib/actions";

export function AddFriendForm() {
  const [state, formAction] = useActionState<FormState, FormData>(sendFriendRequest, null);
  // Controlled so a rejected submit keeps the address; cleared on success.
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (state?.ok) setEmail("");
  }, [state]);

  return (
    <form action={formAction} className="stack card">
      <div>
        <label htmlFor="friend-email">Their email</label>
        <input
          id="friend-email"
          name="email"
          type="email"
          placeholder="friend@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      {state?.error && <p className="error">{state.error}</p>}
      {state?.ok && <p className="meta">Request sent.</p>}
      <div>
        <SubmitButton pendingLabel="Sending…">Send request</SubmitButton>
      </div>
    </form>
  );
}
