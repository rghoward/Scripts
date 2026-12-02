"""Day 1, Lesson 3: Iteration (50 minutes)."""

# === Why this matters ===
# Analysts often repeat the same check or calculation across many product codes,
# dates, orders, or sales values. A loop describes that repeated work once.

# === Learning objectives ===
# Explain iteration; use `for` with strings, lists, and `range()`; build totals
# and counters; find a character position; and use a simple `while`, `continue`,
# and `break` loop.

# === What iteration means ===
# Iteration means repeating a block of code. A `for` loop takes one value at a
# time from a sequence and runs its indented block once for each value. The name
# after `for` is a new variable for the value on the current pass.
product_code = "BR-42"
for character in product_code:
    print(f"Checking character: {character}")

# INSTRUCTOR NOTE: Trace this loop aloud: `character` is "B", then "R", then
# "-", then "4", then "2". Python finishes one indented block before moving
# to the next value.

# === Counting occurrences in a string ===
# A counter starts at zero and increases only when a value matches our target.
# This example counts the letter "a" in a product description.
product_description = "trail daypack"
target_character = "a"
target_count = 0

for character in product_description:
    if character == target_character:
        target_count += 1

print(f"The letter '{target_character}' appears {target_count} times.")
# Expected output: The letter 'a' appears 3 times.

# === range() for a known number of repeats ===
# `range()` creates a sequence of whole numbers. Its ending value is always
# excluded: `range(3)` gives 0, 1, 2; `range(1, 4)` gives 1, 2, 3; and the
# third argument is the step size.
for check_in_number in range(3):
    print(f"Zero-based check-in: {check_in_number}")

for check_in_number in range(1, 4):
    print(f"Store check-in {check_in_number}: ready for opening")

for aisle_number in range(2, 9, 2):
    print(f"Inspect aisle {aisle_number}")

for countdown in range(3, 0, -1):
    print(f"Store opens in {countdown}")

# === A brief list preview ===
# A list stores an ordered group of values between square brackets. Day 2 will
# explore lists in depth. For now, we need only two ideas: a `for` loop can
# visit each value in a list, and `len(list_name)` gives its number of values.
daily_sales = [1240.50, 980.25, 1455.75, 1120.00, 1315.40]
print(f"Sales values to review: {len(daily_sales)}")

# === Totals and counters ===
# An accumulator keeps a running total. Create it before the loop, then update
# it on every pass. `+=` is shorthand: `total_sales += sales_amount` means
# `total_sales = total_sales + sales_amount`.
total_sales = 0
for sales_amount in daily_sales:
    total_sales += sales_amount
    print(f"Added ${sales_amount:.2f}; running total: ${total_sales:.2f}")

average_sales = total_sales / len(daily_sales)
print(f"\nFive-day total: ${total_sales:.2f}")
print(f"Average daily sales: ${average_sales:.2f}")
# Expected output: Five-day total: $6111.90

# A counter is an accumulator that counts how many times something occurs.
target_sales = 1200.00
days_below_target = 0
for sales_amount in daily_sales:
    if sales_amount < target_sales:
        days_below_target += 1
print(f"Days below ${target_sales:.2f}: {days_below_target}")
# Expected output: Days below $1200.00: 2

# === while loops and termination ===
# A `while` loop repeats while its condition is True. It needs three pieces:
# (1) an initialization, (2) a condition, and (3) an update that moves toward
# making the condition False. Missing the update can create an infinite loop.
# `-=` is subtraction shorthand: `inventory_count -= 1` means
# `inventory_count = inventory_count - 1`.
inventory_count = 3
while inventory_count > 0:
    print(f"Packing one daypack; {inventory_count} ready to ship.")
    inventory_count -= 1
print("All daypacks are packed.")

# Use a `for` loop when a sequence already supplies the values to visit; use a
# `while` loop when repetition should continue until a changing condition ends.

# === Skipping or stopping a loop ===
# `continue` skips the rest of the current pass and moves to the next value.
# `break` stops the entire loop immediately.
shipment_codes = ["READY", "", "READY", "HOLD", "READY"]
for shipment_code in shipment_codes:
    if shipment_code == "":
        continue
    if shipment_code == "HOLD":
        print("Hold found; stop processing this batch.")
        break
    print(f"Process shipment: {shipment_code}")

# === Finding a character position ===
# A position in a string is called an index. Python uses zero-based indexing, so
# the first character is at index 0, the second is at index 1, and so on.
# `text[index]` retrieves the character at that position. `range(len(text))`
# creates every valid index from 0 through the final character's index.
target_character = "-"
target_position = -1  # -1 means "not found" until we locate the character.
for position in range(len(product_code)):
    if product_code[position] == target_character:
        target_position = position
        break

print(f"'{target_character}' is at index {target_position} in {product_code}.")
# Expected output: '-' is at index 2 in BR-42.

# === Independent challenge ===
# Find the total, average, and number of transactions above $75.00 for these
# Asheville store transactions. Use a running total and a counter.
asheville_transactions = [86.50, 42.00, 119.75]
transaction_total = 0
transactions_above_75 = 0
for transaction in asheville_transactions:
    transaction_total += transaction
    if transaction > 75:
        transactions_above_75 += 1

transaction_average = transaction_total / len(asheville_transactions)
print(f"\nAsheville transaction total: ${transaction_total:.2f}")
print(f"Asheville transaction average: ${transaction_average:.2f}")
print(f"Transactions above $75.00: {transactions_above_75}")
# Expected output: total $248.25; average $82.75; count 2

# === Recap and preview ===
# Loops repeat clear operations across a sequence or until a condition changes.
# Next, we will package repeated calculations into functions.
