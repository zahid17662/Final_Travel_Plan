import json
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
import psycopg
from app.core.dependencies import require_trip_role
from app.core.security import generate_id
from app.db.session import get_db
from app.schemas.schemas import ExpenseCreate, ExpenseResponse, SettleUpResponse
from app.services.expense_split import settle_expenses

router = APIRouter(prefix="/trips/{trip_id}/expenses", tags=["Expenses & Budget"])

@router.get("", response_model=List[ExpenseResponse])
def get_trip_expenses(
    trip_id: str,
    user_context: dict = Depends(require_trip_role("viewer")),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute(
            """
            SELECT e.id, e.trip_id, e.amount, e.category, e.paid_by, e.description, e.date, e.created_at
            FROM expenses e
            WHERE e.trip_id = %s
            ORDER BY e.created_at DESC
            """,
            (trip_id,),
        )
        expenses = cur.fetchall()

        result = []
        for exp in expenses:
            cur.execute(
                "SELECT user_id, share FROM expense_splits WHERE expense_id = %s",
                (exp["id"],),
            )
            splits = cur.fetchall()
            result.append(
                ExpenseResponse(
                    id=exp["id"],
                    trip_id=exp["trip_id"],
                    amount=float(exp["amount"]),
                    category=exp["category"],
                    paid_by=exp["paid_by"],
                    description=exp["description"],
                    date=exp["date"],
                    splits=[dict(s) for s in splits],
                    created_at=str(exp["created_at"]) if exp["created_at"] else None,
                )
            )

    return result


@router.post("", response_model=ExpenseResponse, status_code=status.HTTP_201_CREATED)
def create_trip_expense(
    trip_id: str,
    payload: ExpenseCreate,
    user_context: dict = Depends(require_trip_role("editor")),
    db: psycopg.Connection = Depends(get_db),
):
    exp_id = generate_id()
    with db.cursor() as cur:
        cur.execute(
            """
            INSERT INTO expenses (id, trip_id, amount, category, paid_by, description, date)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            RETURNING id, trip_id, amount, category, paid_by, description, date, created_at
            """,
            (
                exp_id,
                trip_id,
                payload.amount,
                payload.category,
                payload.paid_by.strip(),
                payload.description.strip(),
                payload.date,
            ),
        )
        e = cur.fetchone()

        splits_data = []
        if payload.splits:
            for s in payload.splits:
                sp_id = generate_id()
                cur.execute(
                    """
                    INSERT INTO expense_splits (id, expense_id, user_id, share)
                    VALUES (%s, %s, %s, %s)
                    """,
                    (sp_id, exp_id, s.user_id, s.share),
                )
                splits_data.append({"user_id": s.user_id, "share": s.share})
        db.commit()

    return ExpenseResponse(
        id=e["id"],
        trip_id=e["trip_id"],
        amount=float(e["amount"]),
        category=e["category"],
        paid_by=e["paid_by"],
        description=e["description"],
        date=e["date"],
        splits=splits_data,
        created_at=str(e["created_at"]),
    )


@router.delete("/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_trip_expense(
    trip_id: str,
    expense_id: str,
    user_context: dict = Depends(require_trip_role("editor")),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute("DELETE FROM expenses WHERE id = %s AND trip_id = %s", (expense_id, trip_id))
        db.commit()
    return None


# ----------------- Smart Feature: Expense Settle-Up -----------------
@router.get("/settle-up", response_model=SettleUpResponse)
def get_trip_settle_up(
    trip_id: str,
    user_context: dict = Depends(require_trip_role("viewer")),
    db: psycopg.Connection = Depends(get_db),
):
    """
    Computes net balance per traveler and optimal transactions to settle debts.
    """
    with db.cursor() as cur:
        # Get trip members
        cur.execute(
            """
            SELECT u.name
            FROM trip_members tm
            JOIN users u ON tm.user_id = u.id
            WHERE tm.trip_id = %s
            """,
            (trip_id,),
        )
        member_rows = cur.fetchall()
        members = [r["name"] for r in member_rows]

        # Also get collaborators field from trip
        cur.execute("SELECT collaborators FROM trips WHERE id = %s", (trip_id,))
        t_row = cur.fetchone()
        if t_row and t_row["collaborators"]:
            collabs = t_row["collaborators"]
            if isinstance(collabs, str):
                try: collabs = json.loads(collabs)
                except Exception: collabs = []
            for c in collabs:
                if c not in members:
                    members.append(c)

        # Get all expenses
        cur.execute(
            """
            SELECT id, amount, paid_by
            FROM expenses
            WHERE trip_id = %s
            """,
            (trip_id,),
        )
        expenses_raw = cur.fetchall()

        expenses_list = []
        for exp in expenses_raw:
            cur.execute("SELECT user_id, share FROM expense_splits WHERE expense_id = %s", (exp["id"],))
            sp_rows = cur.fetchall()
            expenses_list.append({
                "amount": float(exp["amount"]),
                "paid_by": exp["paid_by"],
                "splits": [dict(s) for s in sp_rows],
            })

    settle_data = settle_expenses(expenses_list, members)
    return SettleUpResponse(**settle_data)
