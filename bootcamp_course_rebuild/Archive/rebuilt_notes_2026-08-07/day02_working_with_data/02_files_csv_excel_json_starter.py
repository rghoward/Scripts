"""Day 2, Lesson 2: Files, CSV, Excel, and JSON (65 minutes)."""

# === Modules and imports ===
# A module is a Python file containing reusable code. `pathlib`, `csv`, and
# `json` are standard-library modules. `import csv` means we later use names such
# as `csv.DictReader`; `from pathlib import Path` lets us write `Path(...)`
# directly. The imports below are setup for this lesson's file examples.
from pathlib import Path
import csv
import json


# === Why this matters ===
# Analytics begins by bringing stored information into Python and preserving the
# results of a small analysis in a reusable format.

# === Learning objectives ===
# Use `Path` to locate files; read and write text, CSV, and JSON data; and
# recognize when Excel files will be loaded later with pandas.

# === Project paths ===
# `__file__` is this script's location. TODO: Build paths in visible steps:
# `lesson_file_path = Path(__file__)`, then resolve it to an absolute path, move
# to its parent Day 2 folder, then move once more to `course_root`. Build the raw
# and processed-data paths from there and create the processed folder if needed.

# === Read and write a text file ===
# Use `with path.open(..., encoding="utf-8")` so Python closes the file for you.
# Mode `w` overwrites a file; `a` appends without erasing it. TODO: Write one
# Asheville note, then append a second line.
# A file cursor marks the current read position; every read advances it. `read()`
# returns one string containing the whole remaining file. `readline()` returns
# the next single line (including its `\n` when present). `readlines()` returns a
# list containing all remaining lines. TODO: Use `read()` after opening the file.
# Then reopen it, call `readline()` once, and call `readlines()` immediately after
# it. Explain why the list does not include the first line.

# === Read a CSV file ===
# First, TODO: open `stores.csv` as ordinary text. Use `readline()` for the header
# and first data row, then `readlines()` for the remaining rows. Split the first
# two lines on commas and identify the city by position. Explain why this manual
# approach is fragile when fields contain commas or quoted text.
# Then switch to `csv.reader` (positional lists) and `csv.DictReader` (named
# dictionaries). Reopen the file before each reader because reopening resets the
# cursor. Load rows with `DictReader`, print the row count and first store's name
# and city. CSV fields are text: cast the first latitude with `float()` and print
# both the original and converted types.

# === Use CSV rows in a loop ===
# TODO: Loop through the loaded `stores` dictionaries and build a dictionary
# counting stores by region. Print the result.

# === Calculate order values with error handling ===
# `orders.csv` stores quantities, prices, and discounts as text. TODO: Loop
# through it with `DictReader`, cast quantity with `int()` and unit price with
# `float()`, then calculate gross and net merchandise sales.
# A few discount fields are blank. Put `float(order['discount'])` inside `try`.
# In `except ValueError`, use `0.0` and increase a missing-discount counter. Print
# the line count, gross sales, net sales, and number of blank discounts handled.

# === Write a CSV file ===
# `csv.DictWriter` writes dictionaries. Supply field names and call
# `writeheader()` before writing rows. TODO: Export store ID, name, and city to
# a summary CSV in the processed-data folder.

# === Load and save JSON ===
# `json.load()`/`json.dump()` work with files. `json.loads()`/`json.dumps()` work
# with JSON text strings. TODO: Convert a small JSON string to a dictionary and
# back. Then load `open_meteo_sample_response.json`, print its top-level keys and
# daily dates, and save a formatted copy to processed data.

# === Use nested JSON in a loop ===
# The matching index in each `daily` list describes the same forecast day. TODO:
# loop through the date indexes, build a list of dictionaries containing date,
# maximum temperature, and precipitation, then print each daily summary.

# === Excel files ===
# Locate `customers.xlsx` with `Path`. pandas will read its worksheets on Day 4.
# TODO: Print the workbook filename.

# === Guided exercise: export southeastern stores ===
# Write a CSV with store ID, name, and city for stores whose region is
# "Southeast". TODO: Filter the loaded rows and export the result.

# === Independent challenge ===
# Build and save a JSON summary containing the stores filename, store count, and
# first store name. Expected: the count is 7.
# TODO: Create the dictionary, save it with `json.dump()`, and print it.

# === Recap and preview ===
# Next, we will request current weather data from a real API and use a local JSON
# fixture when the network is unavailable.
