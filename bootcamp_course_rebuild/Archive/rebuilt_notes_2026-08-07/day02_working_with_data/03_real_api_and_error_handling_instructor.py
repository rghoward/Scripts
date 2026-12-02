"""Day 2, Lesson 3: Getting data from a real API (55 minutes)."""

from pathlib import Path
import json

import requests


# === Why this matters ===
# An API lets a Python program ask another service for current or searchable
# data. The returned data can be inspected, summarized, and saved like any other
# data source.

# === Learning objectives ===
# Make a GET request, inspect its JSON response, extract values from nested
# dictionaries and lists, and use a local fixture if the live request fails.

# === APIs, requests, and JSON ===
# An API (application programming interface) is a way for programs to exchange
# data. A request asks an API for something; a response is what it sends back.
# `requests` is an installed Python package that makes HTTP requests. This API
# returns JSON, a text format that Python converts into dictionaries and lists.

# === Make a search request ===
# An endpoint is a URL for one API service. This Open Library endpoint searches
# its book catalog. Query parameters refine a request; here, `q` is the search
# text and `limit` keeps the example response small.
api_url = "https://openlibrary.org/search.json"
search_parameters = {
    "q": "outdoor adventure",
    "limit": 3,
}

# `requests.get()` sends the request and returns a response object. A status code
# of 200 means the server successfully handled it. `raise_for_status()` stops us
# from treating an unsuccessful response as usable data.
fixture_path = Path(__file__).with_name("open_library_sample_response.json")
try:
    response = requests.get(api_url, params=search_parameters, timeout=10)
    response.raise_for_status()
    search_data = response.json()
    data_source = "live Open Library response"
    print(f"Live response status: {response.status_code}")
except requests.RequestException as error:
    print(f"Live request unavailable: {error}")
    with fixture_path.open("r", encoding="utf-8") as fixture_file:
        search_data = json.load(fixture_file)
    data_source = "local sample response"

print(f"Data source: {data_source}")

# === Inspect the JSON response ===
# `response.json()` has converted JSON into a dictionary. This response includes
# `numFound`, the number of matches, and `docs`, a list of matching book records.
print(f"Top-level keys: {list(search_data.keys())}")
print(f"Books found: {search_data['numFound']}")
book_records = search_data["docs"]
print(f"Book records returned: {len(book_records)}")

# === Extract useful book data ===
# Each book record is a dictionary. `author_name` is a list because a book can
# have more than one author. `.get()` supplies a fallback if a field is missing.
book_summaries = []
for book in book_records:
    authors = book.get("author_name", ["Unknown author"])
    book_summary = {
        "title": book.get("title", "Untitled"),
        "author": authors[0],
        "first_publish_year": book.get("first_publish_year", "Unknown"),
    }
    book_summaries.append(book_summary)

for book_summary in book_summaries:
    print(
        f"{book_summary['title']} by {book_summary['author']} "
        f"({book_summary['first_publish_year']})"
    )

# === Guided exercise: count older books ===
# Count the returned books first published before 2000. A missing publication
# year should be skipped rather than compared to a number.
older_book_count = 0
for book_summary in book_summaries:
    published_year = book_summary["first_publish_year"]
    if published_year != "Unknown" and published_year < 2000:
        older_book_count += 1
print(f"Books first published before 2000: {older_book_count}")

# === Independent challenge ===
# Build a concise catalog summary and save it beside this lesson. The same Path
# pattern locates the output beside this script; it does not affect the API call.
catalog_summary = {
    "query": search_parameters["q"],
    "source": data_source,
    "books_returned": len(book_summaries),
    "books_before_2000": older_book_count,
    "books": book_summaries,
}
summary_path = Path(__file__).with_name("open_library_search_summary.json")
with summary_path.open("w", encoding="utf-8") as summary_file:
    json.dump(catalog_summary, summary_file, indent=2)

print(f"Saved catalog summary: {summary_path.name}")
# Expected output includes a three-book summary and a saved JSON file.

# === Recap and preview ===
# The workflow is request, response, JSON, extraction, and summary. If the live
# service is unavailable, the local fixture preserves the same JSON structure.
# Next, practice applies these same ideas to a nested forecast response.
