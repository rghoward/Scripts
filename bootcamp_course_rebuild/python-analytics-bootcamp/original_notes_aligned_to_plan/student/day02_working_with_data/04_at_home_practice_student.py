"""Day 2 at-home practice.

Use strings, tuples, lists, dictionaries, CSV, and JSON to complete the
three tasks below. The supplied raw orders are intentionally inconsistent.
"""

import csv
import json


RAW_ORDERS = [
    " Avery | 12.50 ",
    "Blake|8.00",
    "avery | 4.50",
    "Casey|15.00",
]


# 1. Write clean_order(raw_order).
# Strip surrounding whitespace, split the string at "|", clean the customer
# name with strip() and lower(), and return a (customer, amount) tuple.


# 2. Write customer_totals(raw_orders).
# Loop through raw_orders, call clean_order for each value, and build a
# dictionary whose keys are customer names and values are their total spending.


# 3. Write save_totals(totals, json_filename, csv_filename).
# Save totals to JSON. Then create a CSV with a customer,total header and one
# row for every item in totals.


# Check: customer_totals(RAW_ORDERS) should produce
# {"avery": 17.0, "blake": 8.0, "casey": 15.0}
