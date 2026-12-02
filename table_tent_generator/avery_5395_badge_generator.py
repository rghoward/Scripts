"""Build Avery 5395 badge PDFs from the Expo RSVP export or an edited badge list."""

import argparse
import csv
import math
import re
from pathlib import Path

from openpyxl import load_workbook
from reportlab.lib.colors import Color, HexColor
from reportlab.lib.pagesizes import letter
from reportlab.lib.utils import ImageReader, simpleSplit
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas


# Avery 5395: 3-3/8 x 2-1/3 inches, two columns and four rows on US Letter.
# Geometry cross-checked with the WorldLabel WL-5030 compatible template.
# https://www.avery.com/templates/5395
# https://www.worldlabel.com/Templates/wl-ol5030PDF.htm
BADGE_W, BADGE_H = 243, 168
LEFT, TOP = 49.5, 42.75
PITCH_X, PITCH_Y = 270, 180
NAVY = HexColor("#003057")
GOLD = HexColor("#B3A369")
BASE = Path(__file__).resolve().parent
FIELDS = [
    "Include", "Badge Role", "First Name", "Last Name", "Affiliation",
    "Attendance Response", "Judging Response", "Source Rows",
]
PARTNER_AFFILIATIONS = {"GT Faculty or Staff", "GT Alumnus", "Industry CAP Partner"}


def register_font(name, filename, fallback):
    for folder in (Path("/System/Library/Fonts/Supplemental"), Path("/Library/Fonts"), Path("C:/Windows/Fonts")):
        path = folder / filename
        if path.is_file():
            pdfmetrics.registerFont(TTFont(name, str(path)))
            return name
    return fallback


def clean(value):
    return " ".join(str(value or "").split())


def find_column(headers, prefix):
    matches = [index for index, header in enumerate(headers) if clean(header).startswith(prefix)]
    if len(matches) != 1:
        raise ValueError(f"Expected one column beginning with {prefix!r}, found {len(matches)}.")
    return matches[0]


def read_rsvps(path, guest_selection, include_tentative):
    book = load_workbook(path, read_only=True, data_only=True)
    try:
        sheet = book.active
        headers, *rows = sheet.values
    finally:
        book.close()
    prefixes = {
        "first": "What is your first name?",
        "last": "What is your last name?",
        "email": "What is your email address?",
        "attendance": "Do you plan to attend",
        "judging": "While attending the expo",
        "affiliation": "What is your affiliation with Georgia Tech?",
        "company": "What Industry Partner are you affiliated with?",
        "completed": "Completion time",
    }
    cols = {key: find_column(headers, prefix) for key, prefix in prefixes.items()}
    people = {}
    source_rows = {}
    for number, row in enumerate(rows, 2):
        if not any(value is not None for value in row):
            continue
        # Email identifies repeat submissions. A normalized full name is the fallback.
        email = clean(row[cols["email"]]).casefold()
        name = (clean(row[cols["first"]]) + " " + clean(row[cols["last"]])).strip().casefold()
        key = email or name or f"row-{number}"
        source_rows.setdefault(key, []).append(number)
        completed = str(row[cols["completed"]] or "")
        if key not in people or (completed, number) > people[key][0]:
            people[key] = ((completed, number), row)

    # Catch repeat RSVPs made with different email addresses but the same name.
    by_name = {}
    name_rows = {}
    for key, (timestamp, row) in sorted(people.items(), key=lambda item: item[1][0]):
        full_name = clean(f'{row[cols["first"]] or ""} {row[cols["last"]] or ""}').casefold()
        identity = full_name or key
        name_rows.setdefault(identity, []).extend(source_rows[key])
        by_name[identity] = row

    result = []
    for key, row in by_name.items():
        attendance = clean(row[cols["attendance"]])
        judging = clean(row[cols["judging"]])
        affiliation = clean(row[cols["affiliation"]])
        company = clean(row[cols["company"]])
        role = "Judge" if judging.startswith("Yes") else "Guest"
        attending = attendance.startswith("Yes") or (include_tentative and attendance.startswith("Maybe"))
        include_guest = guest_selection == "all" or (
            guest_selection == "partners" and affiliation in PARTNER_AFFILIATIONS
        )
        include = attending and (role == "Judge" or include_guest)
        result.append({
            "Include": "Yes" if include else "No",
            "Badge Role": role,
            "First Name": clean(row[cols["first"]]),
            "Last Name": clean(row[cols["last"]]),
            "Affiliation": company or {
                "GT Alumnus": "Georgia Tech Alumni",
                "GT Faculty or Staff": "Georgia Tech",
                "Other": "",
            }.get(affiliation, affiliation),
            "Attendance Response": attendance,
            "Judging Response": judging,
            "Source Rows": ", ".join(map(str, sorted(name_rows[key]))),
        })
    return result


def fit_lines(text, font, width, max_lines, largest, smallest):
    if not text:
        return [], largest
    for size in range(largest, smallest - 1, -1):
        lines = simpleSplit(text, font, size, width)
        if len(lines) <= max_lines and all(pdfmetrics.stringWidth(line, font, size) <= width for line in lines):
            return lines, size
    raise ValueError(f"Text does not fit on a badge. Shorten it in the badge list: {text!r}")


def prepare_badge(row, regular, bold):
    full_name = clean(f'{row["First Name"]} {row["Last Name"]}')
    if not full_name:
        raise ValueError(f'Selected attendee has no name. Check source rows {row["Source Rows"]}.')
    if row["Badge Role"] not in {"Judge", "Guest", "Presenter"}:
        raise ValueError(f"Badge Role must be Judge, Guest, or Presenter for {full_name}.")
    name = fit_lines(full_name, bold, BADGE_W - 36, 2, 25, 14)
    team_label = fit_lines(row.get("Team Label", ""), regular, BADGE_W - 36, 2, 10, 8)
    return row, name, team_label


def draw_badge(pdf, x, y, prepared, regular, bold, term, logo):
    row, (name_lines, name_size), (team_lines, team_size) = prepared
    # All printing stays inset from the die cut, including the header.
    pdf.setFillColor(NAVY)
    pdf.roundRect(x + 9, y + BADGE_H - 35, BADGE_W - 18, 25, 3, fill=1, stroke=0)
    pdf.setFillColor(HexColor("#FFFFFF"))
    pdf.setFont(bold, 10)
    pdf.drawCentredString(x + BADGE_W / 2, y + BADGE_H - 26, "Georgia Tech CS Capstone Expo")

    pdf.setFillColor(NAVY)
    pdf.setFont(bold, name_size)
    block_height = len(name_lines) * name_size * 1.12
    name_center = 104 if team_lines else 100
    baseline = y + name_center + block_height / 2 - name_size * 0.83
    for index, line in enumerate(name_lines):
        pdf.drawCentredString(x + BADGE_W / 2, baseline - index * name_size * 1.12, line)

    if team_lines:
        pdf.setFillColor(NAVY)
        pdf.setFont(regular, team_size)
        first_baseline = y + 62 if len(team_lines) == 1 else y + 67
        for index, line in enumerate(team_lines):
            pdf.drawCentredString(x + BADGE_W / 2, first_baseline - index * team_size * 1.12, line)

    pdf.setFillColor(GOLD)
    pdf.setFont(bold, 15)
    pdf.drawCentredString(x + BADGE_W / 2, y + 40, row["Badge Role"].upper())
    if logo:
        pdf.drawImage(logo, x + (BADGE_W - 92) / 2, y + 11, width=92, height=20.72, mask="auto")
    else:
        pdf.setFillColor(NAVY)
        pdf.setFont(regular, 8)
        pdf.drawCentredString(x + BADGE_W / 2, y + 15, term)


def generate_pdf(path, badges, regular, bold, term, logo, x_offset, y_offset):
    pdf = canvas.Canvas(str(path), pagesize=letter)
    pdf.setTitle(f"CS Capstone Expo {term} | Avery 5395 | {path.stem}")
    for index, prepared in enumerate(badges):
        if index and index % 8 == 0:
            pdf.showPage()
        slot = index % 8
        x = LEFT + (slot % 2) * PITCH_X + x_offset
        y = letter[1] - TOP - (slot // 2) * PITCH_Y - BADGE_H - y_offset
        draw_badge(pdf, x, y, prepared, regular, bold, term, logo)
    pdf.save()


def alignment_sheet(path, x_offset, y_offset):
    pdf = canvas.Canvas(str(path), pagesize=letter)
    pdf.setTitle("Avery 5395 alignment test - print on plain paper at actual size")
    pdf.setFont("Helvetica", 9)
    pdf.drawCentredString(306, 775, "Avery 5395 alignment test - US Letter - print at 100% / Actual Size")
    for slot in range(8):
        x = LEFT + (slot % 2) * PITCH_X + x_offset
        y = letter[1] - TOP - (slot // 2) * PITCH_Y - BADGE_H - y_offset
        pdf.setStrokeColor(HexColor("#888888"))
        pdf.setLineWidth(0.5)
        pdf.roundRect(x, y, BADGE_W, BADGE_H, 8, fill=0)
        pdf.setFont("Helvetica", 12)
        pdf.drawCentredString(x + BADGE_W / 2, y + BADGE_H / 2, f"Badge {slot + 1}")
    pdf.save()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--rsvp", type=Path, help="Microsoft Forms RSVP workbook")
    source.add_argument("--badge-list", type=Path, help="Previously generated CSV with edited Include/Badge Role fields")
    parser.add_argument("--output", required=True, type=Path, help="New or empty output folder")
    parser.add_argument("--term", default="Fall 2026")
    parser.add_argument("--guests", choices=["all", "partners", "none"], default="all",
                        help="Guest selection when reading an RSVP workbook")
    parser.add_argument("--include-tentative", action="store_true", help="Include tentative attendees")
    parser.add_argument("--x-offset", type=float, default=0, help="Printer correction in points, positive moves right")
    parser.add_argument("--y-offset", type=float, default=0, help="Printer correction in points, positive moves down")
    args = parser.parse_args()
    if args.output.exists() and (not args.output.is_dir() or any(args.output.iterdir())):
        parser.error("choose a new or empty output folder")
    if abs(args.x_offset) > 18 or abs(args.y_offset) > 18:
        parser.error("alignment offsets must be within 18 points (1/4 inch)")
    if args.rsvp:
        rows = read_rsvps(args.rsvp, args.guests, args.include_tentative)
    else:
        with args.badge_list.open(encoding="utf-8-sig", newline="") as file:
            reader = csv.DictReader(file)
            if not set(FIELDS).issubset(reader.fieldnames or []):
                parser.error("badge list is missing required columns")
            rows = list(reader)
    for row in rows:
        if clean(row["Include"]).casefold() not in {"yes", "no"}:
            parser.error("Include must be Yes or No")
    regular = register_font("BadgeGeorgia", "Georgia.ttf", "Times-Roman")
    bold = register_font("BadgeGeorgiaBold", "Georgia Bold.ttf", "Times-Bold")
    selected = [r for r in rows if clean(r["Include"]).casefold() == "yes"]
    names = [clean(f'{r["First Name"]} {r["Last Name"]}').casefold() for r in selected]
    if len(names) != len(set(names)):
        parser.error("selected badge list contains duplicate full names")
    selected.sort(key=lambda row: (row["Last Name"].casefold(), row["First Name"].casefold()))
    prepared = [prepare_badge(row, regular, bold) for row in selected]
    if not prepared:
        parser.error("no attendees selected")
    logo_path = BASE / "assets" / "extended-RGB.png"
    logo = ImageReader(str(logo_path)) if logo_path.exists() else None
    args.output.mkdir(parents=True, exist_ok=True)
    with (args.output / "badge-list.csv").open("w", encoding="utf-8-sig", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(sorted(rows, key=lambda row: (row["Last Name"].casefold(), row["First Name"].casefold())))
    for role in ("Judge", "Guest"):
        badges = [item for item in prepared if item[0]["Badge Role"] == role]
        if badges:
            generate_pdf(args.output / f"{role.lower()}-badges-avery-5395.pdf", badges,
                         regular, bold, args.term, logo, args.x_offset, args.y_offset)
            print(f"{role}: {len(badges)} badges, {math.ceil(len(badges) / 8)} label sheets")
    generate_pdf(args.output / "all-attendee-badges-avery-5395.pdf", prepared,
                 regular, bold, args.term, logo, args.x_offset, args.y_offset)
    print(f"Combined: {len(prepared)} badges, {math.ceil(len(prepared) / 8)} label sheets")
    alignment_sheet(args.output / "avery-5395-alignment-test.pdf", args.x_offset, args.y_offset)
    print(f"{len(rows)} people after deduplication; {len(rows) - len(selected)} excluded.")
    print(f"Badge list and PDFs saved to {args.output}")
    print("Print US Letter at 100% / Actual Size. Check the alignment sheet on plain paper first.")


if __name__ == "__main__":
    main()
