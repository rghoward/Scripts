"""Day 1, Lesson 4: Functions (50 minutes)."""

# === Why this matters ===
# A function gives a reusable name to a business task. It prevents us from
# rewriting the same calculation every time a new order needs the same rule.

# === Learning objectives ===
# Define and call functions; distinguish parameters from arguments; use local
# variables and return values; combine functions; and write a Boolean predicate.

# === Reducing repeated code ===
# These two lines repeat the same calculation pattern for different orders.
daypack_subtotal_without_function = 55.00 * 2
tent_subtotal_without_function = 189.00 * 1
print(f"Repeated calculations: ${daypack_subtotal_without_function:.2f} and ${tent_subtotal_without_function:.2f}")
# A function lets us write the pattern once and supply different values later.

# === Define and call a function ===
# Define a function with `def`, its name, parentheses, and a colon. The
# indented block is its body. Defining a function does not run it; calling it
# by its name followed by `()` does.
def print_order_header():
    print("Blue Ridge Outfitters | Order summary")
    print("=" * 38)


print_order_header()
print_order_header()
# Every function returns a value. If a function reaches its end without an
# explicit `return`, Python returns `None`, meaning no usable value was sent
# back to the caller. This function is useful for printing, not later math.
header_result = print_order_header()
print(f"Return value from print_order_header(): {header_result}")

# === Parameters and arguments ===
# Parameters are the input names in a function definition. Arguments are the
# actual values supplied when we call the function. Here `unit_price` and
# `quantity` are parameters; `55.00` and `2` are arguments.
def calculate_merchandise_subtotal(unit_price, quantity):
    subtotal = unit_price * quantity
    return subtotal


daypack_subtotal = calculate_merchandise_subtotal(55.00, 2)
print(f"RidgeLine Daypack subtotal: ${daypack_subtotal:.2f}")

# === Local scope ===
# Parameters and variables created inside a function are local: they exist only
# while that function runs. The name `subtotal` below is not available outside
# `calculate_merchandise_subtotal`.
# print(subtotal)  # This would raise a NameError.

# === Printing and returning ===
# `print()` displays a message. `return` sends a value back to the calling line
# so it can be stored, printed, or used in later math.
def print_order_total(total):
    print(f"Order total: ${total:.2f}")


def calculate_total_after_tax(subtotal, tax_rate):
    return subtotal * (1 + tax_rate)


print_order_total(daypack_subtotal)
daypack_total_after_tax = calculate_total_after_tax(daypack_subtotal, 0.07)
print(f"Total after tax: ${daypack_total_after_tax:.2f}")

# === Combining functions ===
# Functions can call other functions. This keeps each rule small and gives the
# final calculation a readable sequence of steps.
def calculate_discount_amount(subtotal, discount_rate):
    return subtotal * discount_rate


def calculate_order_total(unit_price, quantity, discount_rate, shipping_cost):
    merchandise_subtotal = calculate_merchandise_subtotal(unit_price, quantity)
    discount_amount = calculate_discount_amount(merchandise_subtotal, discount_rate)
    return merchandise_subtotal - discount_amount + shipping_cost


tent_total = calculate_order_total(189.00, 1, 0.10, 0.00)
print(f"Summit 2-Person Tent total: ${tent_total:.2f}")
# Expected output: Summit 2-Person Tent total: $170.10

# === Functions that return Boolean values ===
# A predicate function returns `True` or `False`. Its descriptive name makes a
# business rule easy to read at the place where it is used.
def qualifies_for_free_shipping(order_subtotal):
    return order_subtotal >= 75


small_order_qualifies = qualifies_for_free_shipping(64.00)
large_order_qualifies = qualifies_for_free_shipping(120.00)
print(f"$64.00 order qualifies: {small_order_qualifies}")
print(f"$120.00 order qualifies: {large_order_qualifies}")

# === Guided exercise: estimate margin ===
def estimate_margin(unit_price, standard_cost, quantity):
    revenue = unit_price * quantity
    cost = standard_cost * quantity
    return revenue - cost


boot_margin = estimate_margin(119.00, 68.00, 2)
print(f"TrailCore Hiking Boots estimated margin: ${boot_margin:.2f}")
# Expected output: TrailCore Hiking Boots estimated margin: $102.00

# === Independent challenge ===
# Create a reusable shipping function. Use `qualifies_for_free_shipping()` so
# one function supplies the Boolean rule and the other chooses the charge.
def shipping_charge(order_subtotal):
    if qualifies_for_free_shipping(order_subtotal):
        return 0.00
    return 8.99


small_order_shipping = shipping_charge(64.00)
large_order_shipping = shipping_charge(120.00)
print(f"\nShipping for $64.00 order: ${small_order_shipping:.2f}")
print(f"Shipping for $120.00 order: ${large_order_shipping:.2f}")
# Expected output: $8.99, then $0.00

# === Recap and preview ===
# Functions make a program easier to read, test, and reuse. The final Day 1
# practice combines variables, decisions, loops, and functions in one script.
