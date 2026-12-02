"""Day 1, Lesson 1: Getting started and variables (35 minutes)."""

# === Why this matters ===
# Analysts use small scripts to make business calculations repeatable.

# === Learning objectives ===
# Create variables, recognize basic data types, and calculate an order total.

# === Run your first script ===
# A script is a saved `.py` file that runs its instructions from top to bottom.
# A Python shell lets you run one command at a time without saving a script.
print("Blue Ridge Outfitters | Order check")
print("=" * 38)

# === Comments ===
# A `#` starts a comment. Python ignores comments; they help people understand
# the code. TODO: Add a comment explaining the value below.
season = "spring"

# === Variables and basic types ===
# Use descriptive `snake_case` names: lowercase words separated by underscores,
# such as `unit_price`. Names may contain letters, numbers, and underscores,
# but cannot begin with a number or use Python keywords such as `True`.
# A variable gives a meaningful name to a value. Strings are text, floats have
# decimals, integers are whole numbers, and Booleans are True or False.
# TODO: Create variables for a product name, unit price, quantity, and loyalty status.
product_name = ""
unit_price = 0.00
quantity = 0
loyalty_member = False

# An expression is code that Python evaluates to produce a value. A variable
# name is an expression because it evaluates to its stored value. A calculation
# such as `unit_price * quantity` is also an expression.
# Examples:
#   product_name             -> the product's text value
#   quantity + 1             -> one more than the quantity
#   unit_price * quantity    -> the subtotal

# === Expressions and math operators ===
# Use `+` for addition, `-` for subtraction, and `*` for multiplication.
# `/` divides and returns a decimal; `//` divides and discards the remainder.
# `%` gives the remainder, and `**` raises a number to a power.
# TODO: Use 17 and 5 to calculate and print each result below.
# addition_result = 17 + 5
# subtraction_result = 17 - 5
# multiplication_result = 17 * 5
# division_result = 17 / 5
# floor_division_result = 17 // 5
# remainder_result = 17 % 5
# power_result = 2 ** 3
# Expected results: 22, 12, 85, 3.4, 3, 2, and 8.

# Parentheses are evaluated first. TODO: Calculate the average of `quantity`
# and 4. Hint: add the two values before dividing the total by 2.

# === Getting values with input ===
# Type conversion, also called casting, creates a value of a different type.
# For example, `int("3")` turns text into the whole number `3`, and
# `float("19.95")` turns text into the decimal number `19.95`.
# TODO: Convert the text below to a number, then print both values' types.
quantity_as_text = "3"
# quantity_as_number = int(quantity_as_text)

# `input()` pauses the script and returns what the user types as a string.
# Cast a whole-number response with `int()` or a decimal response with `float()`
# before using it in math.
# TODO: Uncomment, run, and try this example:
# entered_quantity = input("How many daypacks would you like? ")
# quantity_from_customer = int(entered_quantity)
# print(quantity_from_customer * unit_price)

# An f-string starts with `f` before the opening quotation mark. Put an
# expression inside `{}` to insert its resulting value into printed text:
# print(f"Product: {product_name}")
# print(f"One more item: {quantity + 1}")
# print(f"Subtotal: ${unit_price * quantity:.2f}")
# For a price, `:.2f` displays exactly two digits after the decimal point:
# print(f"Unit price: ${unit_price:.2f}")
# TODO: Print a labeled summary using f-strings.

# === Arithmetic and formatted output ===
# TODO: Calculate the merchandise subtotal, a $5 member discount, and the
# order total before tax. Everyone in this example receives the discount;
# Lesson 2 will decide whether a discount applies.
#
# Then calculate the final total with 7% tax. Use parentheses so Python first
# subtracts the discount and then applies tax:
# (unit_price * quantity - member_discount) * (1 + sales_tax_rate)
# Reuse the f-string format above for price output.

# === Guided exercise: calculate checkout amounts ===
# A customer buys 3 Beacon Headlamps at $25.00 each. Calculate the subtotal,
# 7% tax, and checkout total. Expected checkout total: $80.25.
# TODO: Write your calculation and labeled output.

# === Independent challenge ===
# A customer buys 2 CloudPeak Fleeces at $59.00 each. Calculate the subtotal,
# 6% tax, and final total. Expected final total: $125.08.
# TODO: Write your calculation and labeled output.

# === Recap and preview ===
# Next, the program will make decisions about an order.
