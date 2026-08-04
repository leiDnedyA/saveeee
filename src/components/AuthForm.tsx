"use client";

import { useActionState, useState } from "react";

import { SubmitButton } from "@/components/SubmitButton";
import type { FormState } from "@/lib/actions";

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  /** Signup needs a minlength hint; signin should not nag about old passwords. */
  minPasswordLength?: number;
};

export function AuthForm({ action, submitLabel, minPasswordLength }: Props) {
  const [state, formAction] = useActionState<FormState, FormData>(action, null);
  // React resets a form's uncontrolled fields once its action settles, which
  // would wipe the email every time we show an error. Controlled input keeps it.
  const [email, setEmail] = useState("");

  return (
    <form action={formAction} className="stack">
      <div>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      <div>
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete={minPasswordLength ? "new-password" : "current-password"}
          minLength={minPasswordLength}
          required
        />
      </div>
      {state?.error && <p className="error">{state.error}</p>}
      <div>
        <SubmitButton pendingLabel="Working…">{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
