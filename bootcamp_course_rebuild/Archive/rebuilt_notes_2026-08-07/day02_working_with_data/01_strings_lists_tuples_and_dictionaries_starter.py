"""Day 2, Lesson 1: Strings, lists, tuples, and dictionaries (70 minutes)."""

# === Why this matters ===
# Business data is made of text and related values. Python collections keep
# product details, store locations, and API responses organized.

# === Learning objectives ===
# Clean text with string methods; access values by position; choose between lists
# and tuples; manage lists; inspect dictionaries and nested data; and apply Day 1
# functions, conditionals, and loops to collection-based problems.

# === Useful string methods ===
# `.strip()`, `.lower()`, and `.replace()` return new strings. Keep each cleanup
# step on its own line for now. String indexes begin at 0; `[start:stop]`
# includes start and excludes stop.
raw_channel = "  ONLINE "
# TODO: Strip `raw_channel`, then lower the trimmed result. Access the first and
# final characters of "PRD-042-H" and test whether "-" appears with `in`.
# A slice has the form `[start:stop:step]`: start is included and stop is
# excluded; all three parts are optional. Try the examples below with
# `product_name = "RidgeLine"` and predict each result before running:
# product_name[1:6]     # start and stop
# product_name[:5]      # from the beginning
# product_name[5:]      # through the end
# product_name[:]       # all characters
# product_name[1:8:2]   # start, stop, and step
# product_name[::2]     # every second character
# product_name[-4:]     # the final four characters
# product_name[::-1]    # every character backward
# TODO: Split "hiking,summer,sale" into a tag list with `.split(",")`, then
# join the tags with " | ".

# === Tuples and mutability ===
# A tuple uses parentheses and is immutable: its values cannot be replaced.
# Choose it for a fixed record, such as coordinates. A list uses square brackets
# and is mutable, so it can grow or change. `()` is an empty tuple; `[]` is an
# empty list. Start with an empty list when a program will collect values.
asheville_coordinates = (35.5951, -82.5515)
restock_quantities = [12, 8, 20]
# TODO: Print the latitude and the lengths of `()` and `[]`. Append 6 to the
# list and replace 8 with 10. What happens if you try to replace the tuple's
# first value?
# TODO: Unpack the coordinates into `latitude` and `longitude`. Create a one-
# item tuple with `("STR-102",)`, then compare its type with `("STR-102")`.

# === Lists: create, access, append, and iterate ===
featured_products = ["RidgeLine Daypack", "Beacon Headlamp", "CloudPeak Fleece"]
# TODO: Print the first product and list length. Append "RiverStone Water Bottle"
# and loop through the products.
# TODO: Use `in` and `not in` to test whether products are featured.
# List indexes and slices use the same rules as strings. TODO: Use a negative
# index and a slice on a category list. Practice `.append()` (one value) versus
# `.extend()` (every value from another collection), then use `.pop()` and
# `.remove()` to remove values.

# === List aliases and copies ===
# An alias is a second name for the same mutable list. `copied = original[:]`
# creates a shallow copy, so outer-list changes to the copy do not affect the
# original. TODO: Make an alias and a slice copy of one product list; append a
# different product through each name and compare the results.

# === Dictionaries: named values ===
# Dictionaries use `{key: value}` pairs. Access a value with `record['key']`.
# Add or update a key with assignment; `.get('key', fallback)` is safe for a
# missing key.
store = {
    "store_id": "STR-102",
    "store_name": "French Broad Outfitters",
    "city": "Asheville",
}
# TODO: Print the store name, add `open_days`, and use `.get()` for a missing
# manager name. Loop through `store.items()` to print each key and value.
# TODO: Inspect `store.keys()` and `store.values()`. Test both `'city' in store`
# and `'Asheville' in store`; dictionary membership checks keys, not values.

# === Nested collections ===
# A dictionary can hold a list, and a list can hold dictionaries. TODO: Create a
# phone-order dictionary with an `items` list. Each item should have `product`
# and `quantity` keys, then loop through its items.

# === Guided exercise: identify products to restock ===
# Given a list of inventory dictionaries, TODO: define
# `products_to_restock(items, reorder_level)`. Loop through the items, use a
# conditional to identify counts below the reorder level, append matching product
# names to a new list, and return it. With a reorder level of 5, expected output:
# ['RidgeLine Daypack', 'RiverStone Water Bottle'].

# === Independent challenge ===
# Define `count_statuses(statuses)` to loop through a list of order statuses and
# return a dictionary that counts each one. Add the result to an order-summary
# dictionary alongside the order ID and whether it includes "shipped". Expected:
# the count for "shipped" is 2.
# TODO: Write the function, loop, summary dictionary, and labeled output.

# === Recap and preview ===
# Next, we will read and write these values in files.
