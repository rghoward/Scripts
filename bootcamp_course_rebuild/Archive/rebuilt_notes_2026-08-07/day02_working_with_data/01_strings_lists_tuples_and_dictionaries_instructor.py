"""Day 2, Lesson 1: Strings, lists, tuples, and dictionaries (70 minutes)."""

# === Why this matters ===
# Business data is made of text and related values. Python collections let us
# keep product details, store locations, and API responses organized.

# === Learning objectives ===
# Clean text with string methods; access values by position; choose between lists
# and tuples; manage lists; inspect dictionaries and nested data; and apply Day 1
# functions, conditionals, and loops to collection-based problems.

# === Useful string methods ===
# Strings are text. Methods such as `.strip()`, `.lower()`, and `.replace()`
# return new strings; the original string is unchanged. Keep each cleanup step
# on its own line for now so we can inspect the value at every stage.
raw_channel = "  ONLINE "
trimmed_channel = raw_channel.strip()
clean_channel = trimmed_channel.lower()
display_channel = clean_channel.replace("online", "Online")
print(f"Raw channel: {raw_channel!r}")
print(f"Trimmed channel: {trimmed_channel!r}")
print(f"Clean channel: {display_channel}")

# Positions in a string are indexes, beginning at 0. Negative indexes count
# backward from the end: `-1` is the final character.
product_code = "PRD-042-H"
print(f"First character: {product_code[0]}")
print(f"Final character: {product_code[-1]}")
print(f"Category code: {product_code[4:7]}")
print(f"Contains a hyphen: {'-' in product_code}")

# A slice has the full form `[start:stop:step]`. Start is included; stop is
# excluded. Every part is optional, so these forms cover the common choices.
product_name = "RidgeLine"
print(f"[start:stop]      product_name[1:6]: {product_name[1:6]}")
print(f"[:stop]           product_name[:5]: {product_name[:5]}")
print(f"[start:]          product_name[5:]: {product_name[5:]}")
print(f"[:]               product_name[:]: {product_name[:]}")
print(f"[start:stop:step] product_name[1:8:2]: {product_name[1:8:2]}")
print(f"[::step]          product_name[::2]: {product_name[::2]}")
print(f"[-start:]         product_name[-4:]: {product_name[-4:]}")
print(f"[::-1]            product_name[::-1]: {product_name[::-1]}")

# `.split()` divides one string into a list using a separator. `.join()` combines
# a collection of strings with a separator placed between each value.
product_tags = "hiking,summer,sale".split(",")
display_tags = " | ".join(product_tags)
print(f"Tag list: {product_tags}")
print(f"Display tags: {display_tags}")

# === Tuples and mutability ===
# A tuple is an ordered collection written with parentheses. Choose a tuple when
# the values describe one fixed record that should not change, such as a store's
# latitude and longitude. A tuple is immutable: its individual values cannot be
# replaced after it is created.
asheville_coordinates = (35.5951, -82.5515)
print(f"Asheville latitude: {asheville_coordinates[0]}")
# asheville_coordinates[0] = 36.0  # This would raise a TypeError.

# Tuple unpacking assigns each tuple value to a separate name. A single-value
# tuple needs a trailing comma; without it, parentheses merely group a value.
latitude, longitude = asheville_coordinates
one_store_id = ("STR-102",)
not_a_tuple = ("STR-102")
print(f"Unpacked coordinates: {latitude}, {longitude}")
print(f"Single-item tuple type: {type(one_store_id).__name__}")
print(f"Parenthesized string type: {type(not_a_tuple).__name__}")

# An empty tuple is `()`, and an empty list is `[]`. Start with an empty list
# when a program will collect values over time. Both are empty collections, so
# they have length 0 and cast to False in a Boolean context.
empty_tuple = ()
open_orders = []
print(f"Empty tuple length: {len(empty_tuple)}")
print(f"Empty list length: {len(open_orders)}")

# A list is also ordered, but it is mutable. Choose a list when we expect to add,
# remove, or update values during the program.
restock_quantities = [12, 8, 20]
restock_quantities.append(6)
restock_quantities[1] = 10
print(f"Updated restock quantities: {restock_quantities}")

# === Lists: create, access, append, and iterate ===
featured_products = ["RidgeLine Daypack", "Beacon Headlamp", "CloudPeak Fleece"]
print(f"First featured product: {featured_products[0]}")
print(f"Number of featured products: {len(featured_products)}")

featured_products.append("RiverStone Water Bottle")
for product_name in featured_products:
    print(f"Featured product: {product_name}")

# Use `in` to test whether a value is present in a collection. `not in` tests
# the opposite. Membership checks are case-sensitive for strings.
print(f"Headlamp featured: {'Beacon Headlamp' in featured_products}")
print(f"Tent not featured: {'Summit 2-Person Tent' not in featured_products}")

# List indexes and slices follow the same rules as string indexes and slices.
# Negative indexes count from the end, and `[start:stop]` returns a new list.
product_categories = ["Camping", "Hiking", "Apparel", "Hydration", "Accessories"]
print(f"Final category: {product_categories[-1]}")
print(f"Middle categories: {product_categories[1:4]}")

# `.append()` adds one value to the end of a list. `.extend()` adds every value
# from another collection. Use `.pop()` to remove and return an item (the final
# item by default); use `.remove()` to remove a known value.
new_arrivals = ["RidgeLine Daypack"]
new_arrivals.append("Beacon Headlamp")
new_arrivals.extend(["CloudPeak Fleece", "Campfire Cook Set"])
last_arrival = new_arrivals.pop()
new_arrivals.remove("Beacon Headlamp")
print(f"Current arrivals: {new_arrivals}; popped: {last_arrival}")

# === List aliases and copies ===
# An alias is a second name for the same list. A change through either name
# changes that one shared list. A slice with `[:]` makes a shallow copy, so
# changes to the copied outer list do not affect the original.
priority_products = ["TrailCore Hiking Boots", "Alpine Sleeping Bag"]
same_products = priority_products
copied_products = priority_products[:]
same_products.append("Switchback Trekking Poles")
copied_products.append("Beacon Headlamp")
print(f"Original through alias: {priority_products}")
print(f"Separate copied list: {copied_products}")

# === Dictionaries: named values ===
# A dictionary stores named key-value pairs in braces. Choose a dictionary when
# labels matter more than positions, such as the fields for one store.
store = {
    "store_id": "STR-102",
    "store_name": "French Broad Outfitters",
    "city": "Asheville",
    "region": "Southeast",
}
print(f"Store name: {store['store_name']}")

# Add a new key or update an existing key with assignment. `.get()` provides a
# fallback instead of raising an error when a key is not present.
store["open_days"] = 7
store["region"] = "Southeast"
manager_name = store.get("manager_name", "Not assigned")
print(f"Open days: {store['open_days']}; manager: {manager_name}")

for key, value in store.items():
    print(f"{key}: {value}")

# `.keys()` and `.values()` let us inspect one side of every key-value pair.
# Membership in a dictionary checks keys, not values.
print(f"Store keys: {list(store.keys())}")
print(f"Store values: {list(store.values())}")
print(f"Has a city key: {'city' in store}")
print(f"Has an Asheville key: {'Asheville' in store}")

# === Nested collections ===
# Real records often contain collections inside collections. This order is a
# dictionary whose `items` value is a list of dictionaries.
phone_order = {
    "order_id": "PHONE-204",
    "customer": "Morgan Lee",
    "items": [
        {"product": "RidgeLine Daypack", "quantity": 1},
        {"product": "RiverStone Water Bottle", "quantity": 2},
    ],
}

for item in phone_order["items"]:
    print(f"{item['quantity']} × {item['product']}")

# === Guided exercise: identify products to restock ===
# Use a function, a loop, a conditional, and an accumulator list to find product
# names whose on-hand count is below the reorder level.
inventory_items = [
    {"product": "RidgeLine Daypack", "on_hand": 4},
    {"product": "Beacon Headlamp", "on_hand": 12},
    {"product": "RiverStone Water Bottle", "on_hand": 2},
]


def products_to_restock(items, reorder_level):
    restock_list = []
    for item in items:
        if item["on_hand"] < reorder_level:
            restock_list.append(item["product"])
    return restock_list


restock_products = products_to_restock(inventory_items, 5)
print(f"\nProducts to restock: {restock_products}")
# Expected output: ['RidgeLine Daypack', 'RiverStone Water Bottle']

# === Independent challenge ===
# Create a function that loops through order-status strings and returns a
# dictionary counting each status. Then add that dictionary to an order summary.
order_statuses = ["received", "packed", "shipped", "packed", "shipped"]


def count_statuses(statuses):
    status_counts = {}
    for status in statuses:
        if status in status_counts:
            status_counts[status] += 1
        else:
            status_counts[status] = 1
    return status_counts


status_summary = {
    "order_id": "ORD-2401",
    "statuses": order_statuses,
    "is_shipped": "shipped" in order_statuses,
    "status_counts": count_statuses(order_statuses),
}
print(f"\nOrder summary: {status_summary}")
# Expected output includes: 'shipped': 2

# === Recap and preview ===
# Strings, tuples, lists, and dictionaries organize business values in different
# ways. Next, we will read and write those values in files.
