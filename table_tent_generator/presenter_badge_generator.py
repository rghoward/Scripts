"""Generate Avery 5395 presenter badges from CATME rosters, grouped by course team number."""

import argparse
import csv
import math
import re
from pathlib import Path

from openpyxl import load_workbook
from reportlab.lib.utils import ImageReader

from avery_5395_badge_generator import (
    BASE, alignment_sheet, clean, generate_pdf, prepare_badge, register_font,
)


def load_assignments(path):
    book = load_workbook(path, read_only=True, data_only=True)
    try:
        headers, *rows = book.active.values
    finally:
        book.close()
    columns = {name: headers.index(name) for name in ("Table Number", "Team Number", "Course Section", "Team Name")}
    assignments = {}
    for row in rows:
        if row[columns["Team Number"]] is None:
            continue
        key = (clean(row[columns["Course Section"]]), int(row[columns["Team Number"]]))
        if key in assignments:
            raise ValueError(f"Duplicate team in assignments: {key}")
        assignments[key] = (int(row[columns["Table Number"]]), clean(row[columns["Team Name"]]))
    return assignments


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rosters", nargs="+", required=True, type=Path)
    parser.add_argument("--assignments", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path, help="New or empty output directory")
    parser.add_argument("--term", default="Fall 2026")
    args = parser.parse_args()
    if args.output.exists() and (not args.output.is_dir() or any(args.output.iterdir())):
        parser.error("choose a new or empty output directory")
    assignments = load_assignments(args.assignments)
    people = {}
    names = {}
    for roster in args.rosters:
        with roster.open(encoding="utf-8-sig", newline="") as file:
            reader = csv.DictReader(file)
            if not {"first", "last", "email", "id", "team"}.issubset(reader.fieldnames or []):
                parser.error(f"Expected CATME columns first, last, email, id, team in {roster}")
            for number, record in enumerate(reader, 2):
                match = re.fullmatch(r"(DC[A-Z])\s+(\d+)", clean(record["team"]), re.I)
                if not match:
                    parser.error(f"{roster.name} row {number}: invalid team {record['team']!r}")
                section, team = match.group(1).upper(), int(match.group(2))
                if (section, team) not in assignments:
                    parser.error(f"{roster.name} row {number}: no table assignment for {section}-{team}")
                given_names = clean(record["first"]).split()
                first = given_names[0] if given_names else ""
                last = clean(record["last"])
                full_name = clean(f"{first} {last}").casefold()
                identity = clean(record["id"]).casefold() or clean(record["email"]).casefold() or full_name
                if not full_name or not identity:
                    parser.error(f"{roster.name} row {number}: missing presenter name")
                table, project = assignments[(section, team)]
                person = {
                    "First Name": first, "Last Name": last, "Section": section,
                    "Team Number": team, "Table Number": table, "Project Name": project,
                }
                if identity in people:
                    if people[identity] != person:
                        parser.error(f"Conflicting roster entries for {first} {last}")
                    continue
                if full_name in names and names[full_name] != identity:
                    parser.error(f"Repeated name with different IDs needs review: {first} {last}")
                names[full_name] = identity
                people[identity] = person

    ordered = sorted(people.values(), key=lambda r: (
        r["Team Number"], r["Section"], r["Last Name"].casefold(), r["First Name"].casefold()
    ))
    regular = register_font("BadgeGeorgia", "Georgia.ttf", "Times-Roman")
    bold = register_font("BadgeGeorgiaBold", "Georgia Bold.ttf", "Times-Bold")
    badges = []
    for person in ordered:
        badge = {
            **person, "Badge Role": "Presenter", "Source Rows": "",
            "Team Label": person["Project Name"],
        }
        badges.append(prepare_badge(badge, regular, bold))
    if not badges:
        parser.error("no presenters found")
    args.output.mkdir(parents=True, exist_ok=True)
    pdf_path = args.output / "presenter-badges-by-team-avery-5395.pdf"
    logo = ImageReader(str(BASE / "assets" / "extended-RGB.png"))
    generate_pdf(pdf_path, badges, regular, bold, args.term, logo, 0, 0)
    with (args.output / "presenter-badge-list.csv").open("w", encoding="utf-8-sig", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=[
            "Team Number", "Section", "Table Number", "First Name", "Last Name", "Project Name",
        ])
        writer.writeheader()
        writer.writerows(ordered)
    alignment_sheet(args.output / "avery-5395-alignment-test.pdf", 0, 0)
    print(f"Created {len(badges)} unique presenter badges for "
          f"{len({(r['Section'], r['Team Number']) for r in ordered})} teams "
          f"on {math.ceil(len(badges) / 8)} Avery 5395 sheets.")
    print(pdf_path)


if __name__ == "__main__":
    main()
