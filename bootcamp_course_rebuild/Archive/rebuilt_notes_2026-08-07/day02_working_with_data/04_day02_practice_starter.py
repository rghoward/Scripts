"""Day 2, Lesson 4: Working with nested forecast data (30 minutes)."""

from pathlib import Path
import json


# === Why this matters ===
# API responses are often nested. Analysts turn selected parts into a compact,
# named summary that can support an operational decision.

# === Learning objectives ===
# Load nested JSON, loop through matching lists, build dictionaries, and save a
# concise weather summary for a Blue Ridge store.

# === Business scenario ===
# Asheville staff want a three-day weather briefing before scheduling outdoor
# product displays. TODO: Set paths and load the saved Open-Meteo fixture.

# === Build daily forecast records ===
# The matching index in each `daily` list describes the same date. TODO: Loop
# through the date indexes, build one dictionary per day with date, maximum and
# minimum temperature, precipitation, and weather code, then append each record
# to `daily_records`.

# === Identify weather-sensitive days ===
# A day is weather-sensitive when precipitation is greater than 5 mm. TODO: Loop
# through daily records and append matching records to a new list. Print its
# length.

# === Guided exercise: build a store briefing ===
# TODO: Create a nested briefing dictionary with store name, city, all daily
# records, and the weather-sensitive-day count. Print selected values by key.

# === Independent challenge ===
# Add a recommendation: "Move outdoor displays inside" when any weather-
# sensitive day exists; otherwise "Keep outdoor displays open". Save the full
# briefing to `data/processed/day02_asheville_weather_briefing.json`.
# Expected recommendation: Move outdoor displays inside.

# === Recap and preview ===
# Day 3 moves to notebooks and NumPy arrays.
