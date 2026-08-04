"use client";

import { useActionState, useEffect, useState } from "react";

import { SubmitButton } from "@/components/SubmitButton";
import { removeFund, updateFundAmount, type FormState } from "@/lib/actions";
import { money } from "@/lib/money";
import type { Fund } from "@/lib/types";

/** One fund in the list, with its amount editable in place. */
export function FundRow({ fund }: { fund: Fund }) {
  const [state, formAction] = useActionState<FormState, FormData>(updateFundAmount, null);
  const [editing, setEditing] = useState(false);
  // Controlled so a rejected save keeps what was typed.
  const [amount, setAmount] = useState(fund.amount.toFixed(2));

  useEffect(() => {
    if (state?.ok) setEditing(false);
  }, [state]);

  if (!editing) {
    return (
      <li>
        <span className="grow">{fund.label}</span>
        <span className="amount">{money(fund.amount)}</span>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setAmount(fund.amount.toFixed(2));
            setEditing(true);
          }}
        >
          Edit
        </button>
        <form action={removeFund}>
          <input type="hidden" name="id" value={fund.id} />
          <SubmitButton className="danger" pendingLabel="…">
            Remove
          </SubmitButton>
        </form>
      </li>
    );
  }

  return (
    <li>
      <form action={formAction} className="row grow" style={{ alignItems: "center" }}>
        <input type="hidden" name="id" value={fund.id} />
        <span className="grow">{fund.label}</span>
        <input
          aria-label={`Amount for ${fund.label}`}
          name="amount"
          type="number"
          min="0"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          style={{ flex: "0 1 8rem" }}
          autoFocus
          required
        />
        <SubmitButton pendingLabel="Saving…">Save</SubmitButton>
        <button type="button" className="secondary" onClick={() => setEditing(false)}>
          Cancel
        </button>
        {state?.error && (
          <p className="error" style={{ flexBasis: "100%" }}>
            {state.error}
          </p>
        )}
      </form>
    </li>
  );
}
