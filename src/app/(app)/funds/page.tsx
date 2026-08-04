import { AddFundForm } from "@/components/AddFundForm";
import { FundRow } from "@/components/FundRow";
import { requireUser } from "@/lib/auth";
import { listFunds } from "@/lib/data";
import { money } from "@/lib/money";

export default async function FundsPage() {
  const user = await requireUser();
  const funds = await listFunds(user.id);
  const total = funds.reduce((sum, fund) => sum + fund.amount, 0);

  return (
    <>
      <h1>Your funds</h1>
      <p className="subtitle">
        Everything you&rsquo;ve saved, added by hand. The total is what milestones are measured
        against.
      </p>

      <p className="total">{money(total)}</p>

      <h2>Add a fund</h2>
      <AddFundForm />

      <h2>
        {funds.length} {funds.length === 1 ? "fund" : "funds"}
      </h2>
      {funds.length === 0 ? (
        <p className="empty">No funds yet. Add your first one above.</p>
      ) : (
        <ul className="list">
          {funds.map((fund) => (
            <FundRow key={fund.id} fund={fund} />
          ))}
        </ul>
      )}
    </>
  );
}
