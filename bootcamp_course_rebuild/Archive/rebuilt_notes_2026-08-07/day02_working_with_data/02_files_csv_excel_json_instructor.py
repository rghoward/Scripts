"""Day 2, Lesson 2: Files, CSV, Excel, and JSON (65 minutes)."""

# === Modules and imports ===
# A module is a Python file containing reusable code. `pathlib`, `csv`, and
# `json` are modules in Python's standard library, so they are available without
# installing anything extra. `import csv` keeps the module name, which is why we
# later write `csv.DictReader`. `from pathlib import Path` brings just `Path` into
# this file, so we can write `Path(...)` directly.
from pathlib import Path
import csv
import json


# === Why this matters ===
# Analytics begins by bringing stored information into Python and preserving the
# results of a small analysis in a format another person can inspect or reuse.

# === Learning objectives ===
# Use `Path` to locate files; read and write text, CSV, and JSON data; and
# recognize when Excel files will be loaded later with pandas.

# === Project paths ===
# `__file__` is the location of this running Python file. `Path(...)` turns that
# text location into a Path object. `.resolve()` makes it an absolute path.
# From there, `.parent` moves up one folder at a time: first to the Day 2 folder,
# then to the course root. Writing the steps separately makes each value clear.
lesson_file_path = Path(__file__)
absolute_file_path = lesson_file_path.resolve()
day02_folder_path = absolute_file_path.parent
course_root = day02_folder_path.parent
raw_data_path = course_root / "data" / "raw"
processed_data_path = course_root / "data" / "processed"
processed_data_path.mkdir(exist_ok=True)

# === Read and write a text file ===
# `with path.open(...)` closes a file automatically after its indented block.
# Always specify UTF-8 encoding for text files. Mode `w` writes a fresh file and
# overwrites its old contents; mode `a` appends to the end without erasing it.
note_path = processed_data_path / "day02_store_note.txt"
with note_path.open("w", encoding="utf-8") as note_file:
    note_file.write("Asheville store: review rainy-day inventory.\n")

with note_path.open("a", encoding="utf-8") as note_file:
    note_file.write("Check the rain-shell display before opening.\n")

# `read()` reads the entire remaining file and returns one string. Use it for a
# small file when you want all of its text at once.
with note_path.open("r", encoding="utf-8") as note_file:
    complete_note_text = note_file.read()
print(f"Text from read(): {complete_note_text!r}")

# A file has a cursor: its current reading position. Every read moves the cursor
# forward. `readline()` reads one line (including its trailing `\n` when one
# exists), leaving the cursor at the start of the next line. `readlines()` then
# reads every line from that new cursor position into a list of strings.
with note_path.open("r", encoding="utf-8") as note_file:
    first_note_line = note_file.readline()
    remaining_note_lines = note_file.readlines()
print(f"First line from readline(): {first_note_line!r}")
print(f"Remaining lines from readlines(): {remaining_note_lines}")
# `readlines()` is convenient for a small file; for a large file, loop over the
# file instead of loading every remaining line into a list.

# === Read a CSV file ===
# A CSV is plain text with comma-separated fields. We can read its lines with
# ordinary file methods, but splitting text ourselves is fragile when a field
# contains a comma or quoted text. The `csv` module handles those CSV rules.
stores_path = raw_data_path / "stores.csv"
with stores_path.open("r", encoding="utf-8", newline="") as stores_file:
    header_line = stores_file.readline().strip()
    first_data_line = stores_file.readline().strip()
    remaining_store_lines = stores_file.readlines()

header_columns = header_line.split(",")
first_csv_values = first_data_line.split(",")
print(f"Manual header columns: {header_columns}")
print(f"Manual first city: {first_csv_values[2]}")
print(f"Rows remaining after two readline() calls: {len(remaining_store_lines)}")

# Reopen the file to reset its cursor to the beginning. `csv.reader` now handles
# parsing each row into a list. `next(reader)` takes one row and advances the
# reader to the next, just as `readline()` advanced the text-file cursor.
with stores_path.open("r", encoding="utf-8", newline="") as stores_file:
    basic_reader = csv.reader(stores_file)
    csv_header = next(basic_reader)
    first_csv_row = next(basic_reader)
print(f"csv.reader header: {csv_header}")
print(f"csv.reader first city: {first_csv_row[2]}")

stores = []
with stores_path.open("r", encoding="utf-8", newline="") as stores_file:
    store_reader = csv.DictReader(stores_file)
    for store_row in store_reader:
        stores.append(store_row)

print(f"Store rows loaded: {len(stores)}")
print(f"First store: {stores[0]['store_name']} in {stores[0]['city']}")

# CSV fields arrive as text. Cast a field before numeric math: the latitude is
# read as a string, while `float(...)` gives us a decimal number.
atlanta_latitude_text = stores[0]["latitude"]
atlanta_latitude = float(atlanta_latitude_text)
print(f"Latitude types: {type(atlanta_latitude_text).__name__} -> {type(atlanta_latitude).__name__}")

# === Use CSV rows in a loop ===
# The loaded CSV rows are dictionaries, so a loop can use descriptive field
# names. Build a dictionary that counts how many stores are in each region.
stores_by_region = {}
for store in stores:
    region = store["region"]
    if region in stores_by_region:
        stores_by_region[region] += 1
    else:
        stores_by_region[region] = 1
print(f"Stores by region: {stores_by_region}")

# === Calculate order values with error handling ===
# The orders CSV has numeric values stored as text. Convert quantity and price
# before calculating. A few discount fields are blank, so `float(...)` raises a
# `ValueError`. `try` runs the conversion; `except ValueError` handles only that
# expected problem, applies a 0% discount for this small example, and lets the
# loop continue with the next order row.
orders_path = raw_data_path / "orders.csv"
gross_merchandise_sales = 0
net_merchandise_sales = 0
missing_discount_count = 0
order_line_count = 0

with orders_path.open("r", encoding="utf-8", newline="") as orders_file:
    order_reader = csv.DictReader(orders_file)
    for order in order_reader:
        quantity = int(order["quantity"])
        unit_price = float(order["unit_price"])
        try:
            discount_rate = float(order["discount"])
        except ValueError:
            discount_rate = 0.0
            missing_discount_count += 1

        gross_line_sales = quantity * unit_price
        net_line_sales = gross_line_sales * (1 - discount_rate)
        gross_merchandise_sales += gross_line_sales
        net_merchandise_sales += net_line_sales
        order_line_count += 1

print(f"Order lines processed: {order_line_count}")
print(f"Gross merchandise sales: ${gross_merchandise_sales:,.2f}")
print(f"Net merchandise sales: ${net_merchandise_sales:,.2f}")
print(f"Blank discounts replaced with 0%: {missing_discount_count}")

# === Write a CSV file ===
# `csv.DictWriter` writes dictionaries using the field names we specify. Its
# `writeheader()` method creates the first row with column labels.
store_summary_path = processed_data_path / "day02_store_summary.csv"
summary_fields = ["store_id", "store_name", "city"]
with store_summary_path.open("w", encoding="utf-8", newline="") as summary_file:
    summary_writer = csv.DictWriter(summary_file, fieldnames=summary_fields)
    summary_writer.writeheader()
    for store in stores:
        summary_writer.writerow({field: store[field] for field in summary_fields})
print(f"Wrote CSV summary: {store_summary_path.name}")

# === Load and save JSON ===
# JSON represents nested data. `json.load()` turns JSON from a file into Python
# dictionaries and lists; `json.dump()` saves Python data to a file. The `s`
# versions work with JSON text strings: `loads()` reads a string and `dumps()`
# creates one.
store_json_text = '{"store_id": "STR-102", "open_days": 7}'
store_from_text = json.loads(store_json_text)
store_json_again = json.dumps(store_from_text)
print(f"JSON text becomes a {type(store_from_text).__name__}: {store_from_text}")
print(f"Dictionary becomes JSON text: {store_json_again}")

fixture_path = raw_data_path / "open_meteo_sample_response.json"
with fixture_path.open("r", encoding="utf-8") as fixture_file:
    forecast_data = json.load(fixture_file)

print(f"Top-level JSON keys: {list(forecast_data.keys())}")
print(f"Forecast dates: {forecast_data['daily']['time']}")

# === Use nested JSON in a loop ===
# The `daily` dictionary contains matching lists: index 0 in every list refers
# to the same forecast day. Loop through the date indexes to create readable
# dictionaries with named values.
daily_forecast = forecast_data["daily"]
daily_snapshots = []
for day_index in range(len(daily_forecast["time"])):
    daily_snapshot = {
        "date": daily_forecast["time"][day_index],
        "max_temperature_f": daily_forecast["temperature_2m_max"][day_index],
        "precipitation_mm": daily_forecast["precipitation_sum"][day_index],
    }
    daily_snapshots.append(daily_snapshot)

for snapshot in daily_snapshots:
    print(f"{snapshot['date']}: {snapshot['max_temperature_f']}°F, {snapshot['precipitation_mm']} mm")

forecast_copy_path = processed_data_path / "day02_forecast_copy.json"
with forecast_copy_path.open("w", encoding="utf-8") as copy_file:
    json.dump(forecast_data, copy_file, indent=2)
print(f"Wrote JSON copy: {forecast_copy_path.name}")

# === Excel files ===
# `customers.xlsx` is a spreadsheet workbook. We can locate it with `Path`, but
# pandas will load its worksheets more conveniently on Day 4.
customers_workbook_path = raw_data_path / "customers.xlsx"
print(f"Excel workbook available: {customers_workbook_path.name}")

# === Guided exercise: export southeastern stores ===
# Use the loaded store dictionaries to write a CSV containing only store ID,
# name, and city for Southeast-region stores.
southeast_path = processed_data_path / "day02_southeast_stores.csv"
with southeast_path.open("w", encoding="utf-8", newline="") as southeast_file:
    southeast_writer = csv.DictWriter(southeast_file, fieldnames=summary_fields)
    southeast_writer.writeheader()
    for store in stores:
        if store["region"] == "Southeast":
            southeast_writer.writerow({field: store[field] for field in summary_fields})
print(f"Wrote Southeast store CSV: {southeast_path.name}")

# === Independent challenge ===
# Build a compact JSON summary containing the source file name, the number of
# stores, and the first store's name. Save it in the processed-data folder.
file_summary = {
    "source_file": stores_path.name,
    "store_count": len(stores),
    "first_store": stores[0]["store_name"],
}
file_summary_path = processed_data_path / "day02_file_summary.json"
with file_summary_path.open("w", encoding="utf-8") as summary_file:
    json.dump(file_summary, summary_file, indent=2)
print(f"\nFile summary: {file_summary}")
# Expected output includes: 'store_count': 7

# === Recap and preview ===
# Files make data durable. Next, we will request current weather data from a
# real API and use the saved JSON fixture when the network is unavailable.
