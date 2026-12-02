"""Day 1, Lesson 2: Conditionals (40 minutes)."""

# === Why this matters ===
# Business rules turn order details into consistent decisions.

# === Learning objectives ===
# Use comparisons and conditional statements for discounts and shipping. Then
# use and, or, and not to combine or reverse Boolean conditions.

# === Comparisons produce Boolean values ===
# Comparisons evaluate to `True` or `False`. Common operators are `==` (equal),
# `!=` (not equal), `>`, `<`, `>=`, and `<=`.
cart_subtotal = 82.00
is_loyalty_member = True
has_promo_code = False
# TODO: Print whether the cart reaches $75 and whether the customer is a member.

# === Truthy and falsy values ===
# `bool()` converts a value to a Boolean. For the types used so far, `False`,
# numeric zero (`0` or `0.0`), and empty text (`"")` cast to False. Other
# empty collections, such as `[]`, also cast to False; collections are covered
# in depth on Day 2. Other numbers and nonempty text cast to True. `"0"` is
# True because it is text with one character, not the numeric zero.
# TODO: Print and predict these results: `bool(0)`, `bool(12.50)`, `bool("")`,
# and `bool("0")`.
# Use explicit comparisons for business rules: `cart_subtotal > 0` is clearer
# than relying on `if cart_subtotal`.

# === Conditional blocks and indentation ===
# A conditional ends its first line with `:`. The indented lines below are its
# block and run only if its condition is True. The block ends when indentation
# returns to the left. TODO: If `cart_subtotal` is greater than 0, print a
# message that the cart has items; then print a line that always runs.

# === Discount tier demonstration ===
# `if` checks a condition. `elif` gives another condition; `else` covers all
# remaining cases. TODO: Assign a discount rate: 15% at $150+, 10% at $75+,
# 5% for remaining loyalty members, otherwise 0%. Put the highest threshold
# first: an `if`/`elif`/`else` chain runs only its first True branch.

# === One choice or multiple checks ===
# An `if`/`elif` chain selects one matching category. Separate `if` statements
# each run when their own condition is True. TODO: With `order_score = 95`,
# write an `if`/`elif` chain for priority (90+) or standard (75+) review. Then
# write two separate `if` statements using the same thresholds. Predict which
# messages each approach prints.

# === Combining conditions with Boolean operators ===
# `and` is True only when both conditions are True. `or` is True when at least
# one condition is True. `not` reverses a Boolean value: `not False` is True.
# TODO: Print each expression below and predict its result first:
# is_loyalty_member and not has_promo_code
# is_loyalty_member or has_promo_code
# not has_promo_code
# `not` is evaluated first, then `and`, then `or`. Use parentheses to make a
# combined business rule clear. TODO: Predict the result before printing:
# (cart_subtotal >= 150 and is_loyalty_member) or has_promo_code

# === Shipping eligibility demonstration ===
# TODO: After applying the discount, give free shipping at $75+ or to members;
# otherwise use $8.99 shipping. Print a helpful message.

# === Guided exercise: evaluate a return ===
# A return is eligible when it is within 30 days `and` the item is unopened.
# Use `days_since_purchase = 18` and `item_is_unopened = True`.
# Expected status: Eligible for return.
# TODO: Write the conditional and print the result.

# === Independent challenge ===
# For a $165.00 non-member order, calculate the discount rate and shipping cost
# using the same rules. Expected: 15% discount and $0.00 shipping.
# TODO: Write the conditional logic and labeled output.

# === Optional: nested conditionals ===
# A nested conditional puts one `if` block inside another. Use it when a second
# question matters only after the first is True. TODO: With
# `is_international_order = True` and `customs_form_complete = False`, write a
# nested conditional that prints one of these statuses:
# - "International shipment is ready"
# - "Complete the customs form before shipping"
# - "Domestic shipment is ready"
# For simple requirements, consider whether a combined `and` condition would be
# clearer than nesting.

# === Recap and preview ===
# Next, we will repeat a task for several business values with loops.
