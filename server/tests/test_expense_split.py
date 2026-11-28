from app.services.expense_split import settle_expenses

def test_settle_empty():
    result = settle_expenses([], [])
    assert result["total_expenses"] == 0.0
    assert result["settlements"] == []

def test_settle_two_people_simple():
    # Alice pays $100 for Alice and Bob
    expenses = [{"amount": 100.0, "paid_by": "Alice"}]
    members = ["Alice", "Bob"]
    result = settle_expenses(expenses, members)
    assert result["total_expenses"] == 100.0
    assert result["balances"]["Alice"] == 50.0   # Creditor (is owed $50)
    assert result["balances"]["Bob"] == -50.0   # Debtor (owes $50)
    assert len(result["settlements"]) == 1
    assert result["settlements"][0]["from_user"] == "Bob"
    assert result["settlements"][0]["to_user"] == "Alice"
    assert result["settlements"][0]["amount"] == 50.0

def test_settle_three_people():
    # Alice pays $90 (share $30 each)
    # Bob pays $30 (share $30 each)
    # Charlie pays $0
    # Total: $120 spent. Per person share: $40.
    # Alice net: paid 90 - 40 = +50
    # Bob net: paid 30 - 40 = -10
    # Charlie net: paid 0 - 40 = -40
    expenses = [
        {"amount": 90.0, "paid_by": "Alice"},
        {"amount": 30.0, "paid_by": "Bob"},
    ]
    members = ["Alice", "Bob", "Charlie"]
    result = settle_expenses(expenses, members)
    assert result["total_expenses"] == 120.0
    assert result["balances"]["Alice"] == 50.0
    assert result["balances"]["Bob"] == -10.0
    assert result["balances"]["Charlie"] == -40.0

    # Settlements: Charlie pays Alice $40, Bob pays Alice $10
    total_settled = sum(s["amount"] for s in result["settlements"])
    assert round(total_settled, 2) == 50.0
