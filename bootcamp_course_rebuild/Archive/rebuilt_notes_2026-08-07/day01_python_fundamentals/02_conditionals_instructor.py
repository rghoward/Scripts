"""Day 1, Lesson 2: Conditionals (40 minutes)."""

# === Why this matters ===
# Business rules turn facts about an order into consistent pricing decisions.

# === Learning objectives ===
# Use comparisons and if/elif/else statements to apply business rules. Then use
# and, or, and not to combine or reverse Boolean conditions.

# === Comparisons produce Boolean values ===
# Comparisons ask a question and evaluate to either `True` or `False`. Common
# comparison operators are `==` (equal), `!=` (not equal), `>`, `<`, `>=`, and
# `<=`.
cart_subtotal = 82.00
is_loyalty_member = True
has_promo_code = False

print(f"Cart qualifies for free shipping: {cart_subtotal >= 75}")
print(f"Customer is a loyalty member: {is_loyalty_member}")

# === Truthy and falsy values ===
# `bool()` converts a value to a Boolean. For the types we have used so far,
# `False`, numeric zero (`0` or `0.0`), and empty text (`""`) cast to False.
# Empty collections, such as an empty list (`[]`), also cast to False; we will
# study collections in depth on Day 2. Other numbers and nonempty text cast to
# True. The text `"0"` is True because it contains a character; it is not the
# numeric zero.
print(f"bool(0): {bool(0)}")
print(f"bool(12.50): {bool(12.50)}")
print(f"bool(\"\"): {bool('')}")
print(f"bool(\"0\"): {bool('0')}")

# A direct Boolean test can be useful, but explicit comparisons make business
# rules easier to read: prefer `cart_subtotal > 0` over `if cart_subtotal`.

# === Conditional blocks and indentation ===
# A conditional begins with `if`, a condition, and a colon. The indented lines
# beneath it are that condition's block; Python runs them only when the
# condition is True. The block ends when indentation returns to the left.
if cart_subtotal > 0:
    print("The cart has items to review.")
print("This line runs whether the cart has items or not.")

# === Discount tier demonstration ===
# Check the highest threshold first. That prevents a $150 order from stopping at
# the smaller $75 discount tier. In one `if`/`elif`/`else` chain, Python runs
# the first True branch and skips every branch below it.
if cart_subtotal >= 150:
    discount_rate = 0.15
elif cart_subtotal >= 75:
    discount_rate = 0.10
elif is_loyalty_member:
    discount_rate = 0.05
else:
    discount_rate = 0.00

discount_amount = cart_subtotal * discount_rate
print(f"Discount rate: {discount_rate:.0%}")
print(f"Discount amount: ${discount_amount:.2f}")

# COMMON MISTAKE: `=` assigns a value; `==` compares two values. Conditions
# need comparisons such as `cart_subtotal >= 75`.

# === One choice or multiple checks ===
# Use an `if`/`elif` chain when a value belongs in exactly one category. Use
# separate `if` statements when more than one rule may apply.
order_score = 95
if order_score >= 90:
    print("Order review: priority")
elif order_score >= 75:
    print("Order review: standard")

if order_score >= 90:
    print("Separate check: meets the priority threshold")
if order_score >= 75:
    print("Separate check: meets the standard threshold")
# The chain prints one label. The separate checks print both messages.

# === Combining conditions with Boolean operators ===
# Use `and` when both conditions must be True. Use `or` when either condition
# can be True. Use `not` to reverse a Boolean value: `not False` is True, and
# `not True` is False.
print(f"Member without a promo code: {is_loyalty_member and not has_promo_code}")
print(f"Member or promo customer: {is_loyalty_member or has_promo_code}")
print(f"Customer has no promo code: {not has_promo_code}")

# When operators appear in the same condition, Python evaluates `not` first,
# then `and`, then `or`. Parentheses make a business rule easier to read and
# prevent surprises.
priority_review = (cart_subtotal >= 150 and is_loyalty_member) or has_promo_code
print(f"Priority review needed: {priority_review}")

# === Shipping eligibility demonstration ===
discounted_subtotal = cart_subtotal - discount_amount
if discounted_subtotal >= 75 or is_loyalty_member:
    shipping_cost = 0.00
    shipping_message = "Free shipping applied"
else:
    shipping_cost = 8.99
    shipping_message = "Standard shipping applied"

print(f"{shipping_message}: ${shipping_cost:.2f}")
# Expected output includes: Free shipping applied: $0.00

# === Guided exercise: evaluate a return ===
# A return is eligible when it is within 30 days `and` the item is unopened.
days_since_purchase = 18
item_is_unopened = True

if days_since_purchase <= 30 and item_is_unopened:
    return_status = "Eligible for return"
else:
    return_status = "Review with a store associate"
print(f"\nReturn status: {return_status}")

# === Independent challenge ===
# Determine the discount rate for a $165.00 order from a non-member. Then
# decide whether it receives free shipping using the same $75 threshold.
challenge_subtotal = 165.00
challenge_member = False

if challenge_subtotal >= 150:
    challenge_discount_rate = 0.15
elif challenge_subtotal >= 75:
    challenge_discount_rate = 0.10
elif challenge_member:
    challenge_discount_rate = 0.05
else:
    challenge_discount_rate = 0.00

challenge_after_discount = challenge_subtotal * (1 - challenge_discount_rate)
if challenge_after_discount >= 75 or challenge_member:
    challenge_shipping = 0.00
else:
    challenge_shipping = 8.99
print(f"\nChallenge discount: {challenge_discount_rate:.0%}")
print(f"Challenge shipping: ${challenge_shipping:.2f}")
# Expected output: Challenge discount: 15%; Challenge shipping: $0.00

# === Optional: nested conditionals ===
# A nested conditional places one `if` block inside another. Use it when the
# second question matters only after the first condition is True. Here, customs
# paperwork matters only for an international shipment.
is_international_order = True
customs_form_complete = False

if is_international_order:
    if customs_form_complete:
        shipment_status = "International shipment is ready"
    else:
        shipment_status = "Complete the customs form before shipping"
else:
    shipment_status = "Domestic shipment is ready"

print(f"Shipment status: {shipment_status}")
# When both questions are simple requirements, a combined condition can be
# clearer: `is_international_order and customs_form_complete`.

# === Recap and preview ===
# Conditions use comparisons, indented blocks, and ordered rules to respond to
# different orders. Next, we will repeat a task for several business values with
# loops.
