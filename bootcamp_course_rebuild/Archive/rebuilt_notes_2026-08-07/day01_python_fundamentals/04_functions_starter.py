"""Day 1, Lesson 4: Functions (50 minutes)."""

# === Why this matters ===
# Functions give a reusable name to a business calculation.

# === Learning objectives ===
# Define and call functions; distinguish parameters from arguments; use local
# variables and return values; combine functions; and write a Boolean predicate.

# === Reducing repeated code ===
# Repeating a calculation for each order is error-prone. TODO: Calculate the
# subtotals for a $55.00 item with quantity 2 and a $189.00 item with quantity
# 1. We will replace this repeated pattern with a function next.

# === Define and call a function ===
# Define a function with `def`, its name, parentheses, and a colon. Defining it
# does not run it; call it with its name followed by `()`. TODO: Define and call
# `print_order_header()` twice. It should print an order title and separator.
# Every function returns a value. If no explicit `return` is written, Python
# returns `None`, meaning no usable value was sent back. TODO: Store the result
# of calling `print_order_header()` and print it to observe `None`.

# === Parameters and arguments ===
# Parameters are the input names in a function definition. Arguments are the
# actual values supplied in a call. TODO: Define
# `calculate_merchandise_subtotal(unit_price, quantity)` and return the result.
# Call it for two RidgeLine Daypacks at $55.00 each and print the subtotal.

# === Local scope ===
# Parameters and variables created inside a function are local: they exist only
# while that function runs. TODO: In your subtotal function, create a variable
# named `subtotal`; then notice that it is not available outside the function.

# === Printing and returning ===
# `print()` displays a message. `return` sends a value back to the calling line
# so it can be stored or used in later math. TODO: Write one function that
# prints an order total and another that returns a subtotal after tax.

# === Combining functions ===
# A function can call another function. TODO: Define a discount function, then
# define `calculate_order_total(unit_price, quantity, discount_rate, shipping_cost)`
# that calls the subtotal and discount functions. Test it with a $189 tent,
# quantity 1, 10% discount, and free shipping. Expected total: $170.10.

# === Functions that return Boolean values ===
# A predicate function returns `True` or `False`. TODO: Define
# `qualifies_for_free_shipping(order_subtotal)` to return whether the subtotal
# is at least $75. Test it with $64.00 and $120.00.

# === Guided exercise: estimate margin ===
# TODO: Define `estimate_margin(unit_price, standard_cost, quantity)`.
# Test it with boots at $119.00, cost $68.00, quantity 2.
# Expected estimated margin: $102.00.

# === Independent challenge ===
# Create `shipping_charge(order_subtotal)`. Call your predicate function to
# return $0.00 at $75+ and $8.99 otherwise. Test $64.00 and $120.00 orders.
# Expected charges: $8.99 and $0.00.

# === Recap and preview ===
# The final Day 1 practice combines all four core ideas in one script.
