"""Day 2 at-home practice: clean records, summarize them, and save results."""

import csv
import json


RAW_ORDERS = [
    " Avery | 12.50 ",
    "Blake|8.00",
    "avery | 4.50",
    "Casey|15.00",
]


def clean_order(raw_order):
    """Return a (customer, amount) tuple from one raw order string."""
    customer, amount = raw_order.strip().split("|")
    return customer.strip().lower(), float(amount.strip())


def customer_totals(raw_orders):
    """Return a dictionary of total spending by customer."""
    totals = {}
    for raw_order in raw_orders:
        customer, amount = clean_order(raw_order)
        if customer in totals:
            totals[customer] += amount
        else:
            totals[customer] = amount
    return totals


def save_totals(totals, json_filename, csv_filename):
    """Save one summary in both JSON and CSV formats."""
    with open(json_filename, "w") as json_file:
        json.dump(totals, json_file, indent=2)

    with open(csv_filename, "w", newline="") as csv_file:
        writer = csv.writer(csv_file)
        writer.writerow(["customer", "total"])
        for customer, total in totals.items():
            writer.writerow([customer, total])


if __name__ == "__main__":
    totals = customer_totals(RAW_ORDERS)
    assert totals == {"avery": 17.0, "blake": 8.0, "casey": 15.0}
    save_totals(totals, "order_totals.json", "order_totals.csv")
