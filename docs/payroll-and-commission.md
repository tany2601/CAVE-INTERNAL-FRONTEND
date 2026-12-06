# Payroll, commission and tips

## How commission is worked out
Commission is worked on what the stylist sold on completed bills **without the tip and without the GST** (products on
the bill included, discounts already taken off). A ₹500 service billed at ₹525 (GST ₹25 on top) earns commission on
₹500. A flat rule is a percentage of that; a target rule uses the slab the month's sales reached.

Tips belong to the stylist. They carry no GST and no commission and are handed over separately ("Withdraw tips").

## How commission is paid (Admin → Employees → "How commission is paid, branch by branch")
Chosen separately for each branch; changing one branch never changes another.
- **On the spot** (standard): the manager marks the day's commission paid on the Payouts screen.
- **At month end, with salary:** the manager at that branch can no longer pay commission on the spot (the server refuses it). Tips and
  advances can still be taken during the month. Commission is paid once a month, with the salary, from Admin → Employees,
  from the last day of the month onwards.

Marking commission paid or withdrawing tips always asks how it was handed over (Cash or GPay, nothing is pre-selected)
and then asks to confirm.

## Admin → Employees (Team payroll), month by month
For each person: salary, advances, salary paid, sales (commission base), commission earned / paid / due, tips earned /
handed over / not yet handed over, and what is left to pay **without** commission and **with** commission (when month end
is on). To pay = salary − advances − salary already paid for that month; with commission adds the commission still due.
"Record payment" pays the salary part and the commission part together, for the chosen month and by the chosen method
(Cash, GPay or Bank transfer). The commission part can never be more than what is due for that month.

## Reports (Admin → Settings → Accountant reports)
"Expenses, commission and tips" gives, for any dates and one branch or all: every expense and advance with how it was paid
and its bill picture, every commission payout (who, how much, how it was paid, on the spot or with salary), every tip
handed over, totals by Cash / GPay / Bank transfer, and a summary for each person.

## Deleting an expense (Admin → Expenses)
Each expense has a Delete button that asks to confirm. What was deleted is kept in an audit trail (`AuditLog`).
