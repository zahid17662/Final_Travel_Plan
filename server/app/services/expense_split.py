from collections import defaultdict
from typing import Dict, List, Any

def settle_expenses(expenses: List[Dict[str, Any]], members: List[str]) -> Dict[str, Any]:
    """
    Computes net balance per person and matches debtors to creditors.
    Each expense has:
      - amount: float
      - paid_by: str (name or user_id)
      - splits (optional list of user shares, defaults to equal split among members)
    """
    all_members = set(m.strip() for m in members if m and m.strip())
    
    # Also collect paid_by from expenses if not in members
    for exp in expenses:
        if exp.get("paid_by"):
            all_members.add(exp["paid_by"].strip())
        for sp in exp.get("splits", []):
            if sp.get("user_id"):
                all_members.add(sp["user_id"].strip())

    member_list = sorted(list(all_members))
    if not member_list:
        return {
            "total_expenses": 0.0,
            "balances": {},
            "settlements": [],
        }

    # Net balance map: positive means owed money (creditor), negative means owes money (debtor)
    balances = defaultdict(float)
    total_spent = 0.0

    for exp in expenses:
        amt = float(exp.get("amount", 0.0))
        paid_by = exp.get("paid_by", "").strip()
        if amt <= 0 or not paid_by:
            continue
        total_spent += amt
        balances[paid_by] += amt

        # Determine shares
        splits = exp.get("splits")
        if splits and len(splits) > 0:
            for s in splits:
                u = s.get("user_id", "").strip()
                share = float(s.get("share", 0.0))
                balances[u] -= share
        else:
            # Equal split among all trip members
            equal_share = amt / len(member_list)
            for m in member_list:
                balances[m] -= equal_share

    # Round balances
    rounded_balances = {m: round(balances[m], 2) for m in member_list}

    # Separate into creditors and debtors
    creditors = []  # (person, amount_owed_to_them)
    debtors = []    # (person, amount_they_owe)

    for person, bal in rounded_balances.items():
        if bal > 0.01:
            creditors.append([person, bal])
        elif bal < -0.01:
            debtors.append([person, -bal])

    # Sort descending by amount
    creditors.sort(key=lambda x: x[1], reverse=True)
    debtors.sort(key=lambda x: x[1], reverse=True)

    settlements = []
    c_idx, d_idx = 0, 0

    while c_idx < len(creditors) and d_idx < len(debtors):
        cred_person, cred_amt = creditors[c_idx]
        deb_person, deb_amt = debtors[d_idx]

        settle_amt = min(cred_amt, deb_amt)
        if settle_amt > 0.01:
            settlements.append({
                "from_user": deb_person,
                "to_user": cred_person,
                "amount": round(settle_amt, 2),
                "instruction": f"{deb_person} pays {cred_person} ${settle_amt:.2f}",
            })

        creditors[c_idx][1] -= settle_amt
        debtors[d_idx][1] -= settle_amt

        if creditors[c_idx][1] <= 0.01:
            c_idx += 1
        if debtors[d_idx][1] <= 0.01:
            d_idx += 1

    return {
        "total_expenses": round(total_spent, 2),
        "balances": rounded_balances,
        "settlements": settlements,
    }
