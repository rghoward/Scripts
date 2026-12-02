"""Day 1, Lesson 1: Getting started and variables (35 minutes)."""

# === Why this matters ===
# Analysts turn business questions into small, transparent calculations. A script
# makes every step repeatable and gives us a place to check intermediate values.

# === Learning objectives ===
# By the end, students can run a Python script, create descriptive variables,
# identify basic data types, and calculate an order total.

# === Run your first script ===
# A script is a saved `.py` file containing Python instructions. Run this file
# from an editor or terminal to execute its instructions from top to bottom. A
# Python shell is different: it is a place to type and run one command at a
# time, without automatically saving those commands in a file.
print("Blue Ridge Outfitters | Order check")
print("=" * 38)

# === Comments ===
# A `#` starts a comment. Python ignores the comment; it is for people reading
# the code. Use comments to explain a decision or give useful context.
season = "spring"  # This value is used in the next sales report.

# === Variables and basic types ===
# Use descriptive `snake_case` names: lowercase words separated by underscores,
# such as `unit_price`. A name can contain letters, numbers, and underscores,
# but it cannot begin with a number or use a Python keyword such as `True`.
# Variables give a meaningful name to a value we will use later.
product_name = "RidgeLine Daypack"       # string: text in quotation marks
unit_price = 55.00                       # float: a number with decimals
quantity = 2                             # integer: a whole number
loyalty_member = True                    # Boolean: True or False

# An expression is code that Python evaluates to produce a value. A variable
# name such as `product_name` is an expression because it evaluates to the
# value stored in that variable. `unit_price * quantity` is also an expression:
# Python evaluates it by multiplying the two values.
#
# Examples:
#   product_name             -> "RidgeLine Daypack"
#   quantity + 1             -> 3
#   unit_price * quantity    -> 110.0

# === Expressions and math operators ===
# These operators let us build numeric expressions. Division `/` always
# produces a decimal (float), while floor division `//` discards the remainder.
# Modulo `%` gives that remainder, and `**` raises a number to a power.
sample_total = 17 + 5          # addition: 22
sample_difference = 17 - 5     # subtraction: 12
sample_product = 17 * 5        # multiplication: 85
sample_quotient = 17 / 5       # division: 3.4
sample_whole_groups = 17 // 5  # floor division: 3
sample_remainder = 17 % 5      # modulo (remainder): 2
sample_power = 2 ** 3          # exponentiation: 8

print("17 + 5 =", sample_total)
print("17 - 5 =", sample_difference)
print("17 * 5 =", sample_product)
print("17 / 5 =", sample_quotient)
print("17 // 5 =", sample_whole_groups, "whole groups")
print("17 % 5 =", sample_remainder, "left over")
print("2 ** 3 =", sample_power)

# Python evaluates parentheses first, then powers, then multiplication and
# division, then addition and subtraction. Use parentheses when they make a
# calculation's intended grouping clearer.
average_of_two_counts = (quantity + 4) / 2
print("Average of", quantity, "and 4:", average_of_two_counts)

# === Getting values with input ===
# Type conversion, also called casting, creates a value of a different type.
# For example, `int("3")` converts text to the whole number `3`, and
# `float("19.95")` converts text to the decimal number `19.95`. The original
# text value is unchanged unless we store the converted result in a variable.
quantity_as_text = "3"
quantity_as_number = int(quantity_as_text)
print("Text quantity type:", type(quantity_as_text))
print("Number quantity type:", type(quantity_as_number))

# `input()` pauses the script, shows a prompt, and returns what the user types
# as a string—even when the user enters digits. Convert that text with `int()`
# or `float()` (cast it) before using it in a numeric calculation.
#
# Uncomment and run these lines during the live demonstration. They remain
# commented so this reference file can run without waiting for keyboard input.
# entered_quantity = input("How many daypacks would you like? ")
# quantity_from_customer = int(entered_quantity)
# print(quantity_from_customer * unit_price)
# For decimal input, use `float()` instead: float(input("Enter a price: "))

# An f-string is a string that starts with `f` before its opening quotation
# mark. Put an expression inside `{}` to insert its resulting value into the
# text that is printed. This keeps labels and values together.
print(f"The selected product is {product_name}.")
print(f"One more item would make the quantity {quantity + 1}.")
print(f"Two items cost ${unit_price * quantity:.2f} before discounts.")

# `:.2f` is optional formatting for a number: it displays exactly two digits
# after the decimal point, which is useful for prices.
print(f"Product: {product_name}")
print(f"Unit price: ${unit_price:.2f}")
print(f"Quantity: {quantity}")
print(f"Loyalty member: {loyalty_member}")
print(f"The price is stored as a {type(unit_price).__name__}.")

# INSTRUCTOR NOTE: Pause here to have students run the file and deliberately
# change one value. The script should respond without changing any formula.

# === Arithmetic and formatted output ===
# Python follows the usual order of operations. Parentheses make a business
# formula easier for another analyst to review.
merchandise_subtotal = unit_price * quantity
# This example assumes the customer already qualifies for a $5 discount.
# Lesson 2 will use a conditional to decide whether a discount applies.
member_discount = 5.00
order_total = merchandise_subtotal - member_discount

print(f"Merchandise subtotal: ${merchandise_subtotal:.2f}")
print(f"Member discount: -${member_discount:.2f}")
print(f"Order total before tax: ${order_total:.2f}")
# Expected output includes: Order total before tax: $105.00

# A more complete checkout calculation combines multiplication, subtraction,
# addition, and parentheses. The parentheses make the intended order explicit:
# first price the items, subtract the discount, then apply tax to that amount.
sales_tax_rate = 0.07
total_after_discount_and_tax = (
    (unit_price * quantity - member_discount) * (1 + sales_tax_rate)
)
print(f"Order total after 7% tax: ${total_after_discount_and_tax:.2f}")
# Expected output: Order total after 7% tax: $112.35

# COMMON MISTAKE: `55.00` is a number, while `"55.00"` is text. Python cannot
# multiply text by a price formula in the way a business calculation needs.

# === Guided exercise: calculate checkout amounts ===
# A customer adds a Beacon Headlamp to an order. Work through the calculation
# in visible steps so the receipt is easy to audit.
headlamp_price = 25.00
headlamp_quantity = 3
sales_tax_rate = 0.07

retail_subtotal = headlamp_price * headlamp_quantity
sales_tax = retail_subtotal * sales_tax_rate
checkout_total = retail_subtotal + sales_tax

print(f"\nBeacon Headlamp subtotal: ${retail_subtotal:.2f}")
print(f"Sales tax: ${sales_tax:.2f}")
print(f"Checkout total: ${checkout_total:.2f}")
# Expected output: Checkout total: $80.25

# === Independent challenge ===
# Blue Ridge Outfitters sells a CloudPeak Fleece for $59.00. Calculate the
# subtotal, 6% tax, and final total for a customer buying 2 fleeces.
fleece_price = 59.00
fleece_quantity = 2
fleece_tax_rate = 0.06
fleece_subtotal = fleece_price * fleece_quantity
fleece_tax = fleece_subtotal * fleece_tax_rate
fleece_total = fleece_subtotal + fleece_tax
print(f"\nCloudPeak Fleece final total: ${fleece_total:.2f}")
# Expected output: CloudPeak Fleece final total: $125.08

# === Recap and preview ===
# We used names, values, arithmetic, and formatted output to make a small
# order calculation. Next, the program will make decisions about an order.
