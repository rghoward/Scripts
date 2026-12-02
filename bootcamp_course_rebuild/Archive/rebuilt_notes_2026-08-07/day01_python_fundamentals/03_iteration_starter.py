"""Day 1, Lesson 3: Iteration (50 minutes)."""

# === Why this matters ===
# Loops help analysts repeat one calculation across several values.

# === Learning objectives ===
# Explain iteration; use `for` with strings, lists, and `range()`; build totals
# and counters; find a character position; and use a simple `while`, `continue`,
# and `break` loop.

# === What iteration means ===
# Iteration means repeating a block of code. A `for` loop takes one value at a
# time from a sequence and runs its indented block once for each value.
product_code = "BR-42"
# TODO: Loop through `product_code` and print each character.

# === Counting occurrences in a string ===
# A counter starts at zero and increases only when a value matches the target.
# TODO: Count the letter "a" in `product_description`. Expected count: 3.
product_description = "trail daypack"
target_character = "a"
# target_count = 0
# for character in product_description:
#     if character == target_character:
#         target_count += 1

# === range() for a known number of repeats ===
# `range(stop)` starts at 0 and excludes stop. `range(start, stop)` excludes
# stop too. `range(start, stop, step)` uses the given step size.
# TODO: Write loops for each range below. Predict their values before running.
# range(3)          # 0, 1, 2
# range(1, 4)       # 1, 2, 3
# range(2, 9, 2)    # 2, 4, 6, 8
# range(3, 0, -1)   # 3, 2, 1

# === A brief list preview ===
# A list stores an ordered group of values between square brackets. A `for` loop
# can visit each value in a list. `len(list_name)` gives the number of values.
daily_sales = [1240.50, 980.25, 1455.75, 1120.00, 1315.40]
# TODO: Print the number of sales values with `len(daily_sales)`.

# === Totals and counters ===
# An accumulator starts before a loop and is updated on each pass. `+=` is
# shorthand: `total_sales += sales_amount` means add `sales_amount` to the
# current total. A counter is an accumulator used to count occurrences.
# TODO: Create `total_sales`, loop through `daily_sales`, and print each running
# total. Then calculate the average. Expected total: $6111.90.
# TODO: Count sales values below $1200.00. Expected count: 2.

# === while loops and termination ===
# A `while` loop repeats while its condition is True. It needs an initial value,
# a condition, and an update that moves toward making the condition False.
# `-=` subtracts and stores the result: `inventory_count -= 1` means
# `inventory_count = inventory_count - 1`.
# TODO: Starting with `inventory_count = 3`, print and reduce the count to zero.

# === Skipping or stopping a loop ===
# `continue` skips the rest of the current pass. `break` stops the whole loop.
shipment_codes = ["READY", "", "READY", "HOLD", "READY"]
# TODO: Loop over shipment codes. Skip blank codes, stop at "HOLD", and print
# the codes that can be processed.

# === Finding a character position ===
# A character's position is its index. Python uses zero-based indexing: the
# first character is at index 0, then 1, then 2. `text[index]` retrieves the
# character at that position, and `range(len(text))` gives every valid index.
# TODO: Find the index of "-" in `product_code`. Start `target_position` at -1
# (meaning "not found"), update it when the character matches, then `break`.
# Expected: '-' is at index 2 in BR-42.

# === Independent challenge ===
# For [86.50, 42.00, 119.75], calculate the total, average, and number of
# transactions above $75.00. Expected: $248.25, $82.75, and 2.
# TODO: Write a loop-based solution and labeled output.

# === Recap and preview ===
# Next, we will package repeated calculations into functions.
