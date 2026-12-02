"""Day 2, Lesson 3: Getting data from a real API (55 minutes)."""

from pathlib import Path
import json

import requests


# === Why this matters ===
# An API lets Python ask another service for data that we can inspect, summarize,
# and save like any other data source.

# === Learning objectives ===
# Make a GET request, inspect its JSON response, extract values from nested
# dictionaries and lists, and use a local fixture if the live request fails.

# === APIs, requests, and JSON ===
# An API lets programs exchange data. A request asks for data; a response is what
# comes back. `requests` makes HTTP requests. JSON response text becomes Python
# dictionaries and lists when we call `response.json()`.

# === Make a search request ===
# Open Library's search endpoint is `https://openlibrary.org/search.json`. TODO:
# create parameters with `q` set to "outdoor adventure" and `limit` set to 3.
# Use `requests.get(api_url, params=search_parameters, timeout=10)`, then call
# `raise_for_status()` and convert the response with `.json()`.
# If a `requests.RequestException` occurs, load the matching
# `open_library_sample_response.json` fixture beside this script with `json.load()`.

# === Inspect the JSON response ===
# The response is a dictionary. `numFound` is the number of matches; `docs` is a
# list of matching book dictionaries. TODO: Print the top-level keys, number of
# matches, and number of returned book records.

# === Extract useful book data ===
# TODO: Loop through `docs`. Build a list of dictionaries containing each book's
# title, first author, and first publication year. Use `.get()` fallbacks for
# missing fields, and remember `author_name` is a list.

# === Guided exercise: count older books ===
# TODO: Count returned books first published before 2000. Skip any book whose
# publication year is missing rather than comparing it to a number.

# === Independent challenge ===
# Build a catalog-summary dictionary with the query, data source, number of books
# returned, number published before 2000, and book summaries. Save it beside this
# lesson as `open_library_search_summary.json`.
# TODO: Create, save, and print the summary.

# === Recap and preview ===
# Next, practice applies request-response JSON ideas to a nested forecast response.
