"use client";

import { useActionState, useEffect, useState } from "react";

import { SubmitButton } from "@/components/SubmitButton";
import { addFund, type FormState } from "@/lib/actions";

export function AddFundForm() {
  const [state, formAction] = useActionState<FormState, FormData>(addFund, null);
  // Controlled so a rejected submit keeps what was typed; cleared on success.
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");

  useEffect(() => {
    if (state?.ok) {
      setLabel("");
      setAmount("");
    }
  }, [state]);

  return (
    <form action={formAction} className="stack card">
      <div className="row" style={{ gap: "0.75rem" }}>
        <div style={{ flex: "2 1 14rem" }}>
          <label htmlFor="label">Label</label>
          <input
            id="label"
            name="label"
            placeholder="Navigant Savings"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            required
          />
        </div>
        <div style={{ flex: "1 1 8rem" }}>
          <label htmlFor="amount">Amount</label>
          <input
            id="amount"
            name="amount"
            type="number"
            min="0"
            step="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>
      </div>
      {state?.error && <p className="error">{state.error}</p>}
      <div>
        <SubmitButton pendingLabel="Adding…">Add fund</SubmitButton>
      </div>
    </form>
  );
}
