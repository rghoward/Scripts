"""Day 2, Lesson 4: Working with nested forecast data (30 minutes)."""

from pathlib import Path
import json


# === Why this matters ===
# API responses are often nested. Analysts need to turn the parts they need into
# a compact, named summary that can support an operational decision.

# === Learning objectives ===
# Load nested JSON, loop through matching lists, build dictionaries, and save a
# concise weather summary for a Blue Ridge store.

# === Business scenario ===
# Asheville staff want a three-day weather briefing before scheduling outdoor
# product displays. Use the saved fixture so this practice is deterministic.
lesson_file_path = Path(__file__)
absolute_file_path = lesson_file_path.resolve()
day02_folder_path = absolute_file_path.parent
course_root = day02_folder_path.parent
raw_data_path = course_root / "data" / "raw"
processed_data_path = course_root / "data" / "processed"
processed_data_path.mkdir(exist_ok=True)

fixture_path = raw_data_path / "open_meteo_sample_response.json"
with fixture_path.open("r", encoding="utf-8") as fixture_file:
    forecast_data = json.load(fixture_file)

daily_forecast = forecast_data["daily"]
print(f"Forecast dates: {daily_forecast['time']}")

# === Build daily forecast records ===
# Each list in `daily_forecast` uses the same index for the same day. Loop over
# the indexes and build one dictionary per day so every record has named fields.
daily_records = []
for day_index in range(len(daily_forecast["time"])):
    daily_record = {
        "date": daily_forecast["time"][day_index],
        "max_temperature_f": daily_forecast["temperature_2m_max"][day_index],
        "min_temperature_f": daily_forecast["temperature_2m_min"][day_index],
        "precipitation_mm": daily_forecast["precipitation_sum"][day_index],
        "weather_code": daily_forecast["weather_code"][day_index],
    }
    daily_records.append(daily_record)

for record in daily_records:
    print(f"{record['date']}: high {record['max_temperature_f']}°F, precipitation {record['precipitation_mm']} mm")

# === Identify weather-sensitive days ===
# A day is weather-sensitive when predicted precipitation is greater than 5 mm.
# Keep a list of the matching records for the store manager.
weather_sensitive_days = []
for record in daily_records:
    if record["precipitation_mm"] > 5:
        weather_sensitive_days.append(record)

print(f"Weather-sensitive days: {len(weather_sensitive_days)}")

# === Guided exercise: build a store briefing ===
# Create a nested summary with store information, daily records, and the count
# of weather-sensitive days. This shape is convenient to save as JSON.
store_briefing = {
    "store_name": "French Broad Outfitters",
    "city": "Asheville",
    "daily_forecast": daily_records,
    "weather_sensitive_day_count": len(weather_sensitive_days),
}
print(f"Briefing store: {store_briefing['store_name']}")
print(f"Sensitive-day count: {store_briefing['weather_sensitive_day_count']}")

# === Independent challenge ===
# Add a recommendation to the briefing. Use "Move outdoor displays inside" if
# any weather-sensitive day exists; otherwise use "Keep outdoor displays open".
if store_briefing["weather_sensitive_day_count"] > 0:
    recommendation = "Move outdoor displays inside"
else:
    recommendation = "Keep outdoor displays open"

store_briefing["recommendation"] = recommendation
briefing_path = processed_data_path / "day02_asheville_weather_briefing.json"
with briefing_path.open("w", encoding="utf-8") as briefing_file:
    json.dump(store_briefing, briefing_file, indent=2)

print(f"\nRecommendation: {store_briefing['recommendation']}")
print(f"Saved briefing: {briefing_path.name}")
# Expected output: Move outdoor displays inside

# === Recap and preview ===
# Day 2 turned text, collections, files, and a nested API response into a useful
# operational summary. Day 3 moves to notebooks and NumPy arrays.
