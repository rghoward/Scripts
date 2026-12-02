"""Portrait insert variant with larger descriptions and compact branding."""

from itertools import groupby
from pathlib import Path

from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt
from reportlab.lib.colors import Color
from reportlab.lib.utils import ImageReader, simpleSplit
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

from expo_paths import ASSETS_DIR, expo_run
from table_insert_data import load_teams_from_excel


WIDTH, HEIGHT = 8.5, 11
NAVY = (0, 48, 87)
GOLD = (179, 163, 105)
WHITE = (255, 255, 255)
BODY_WIDTH = 7.1
HEADER_HEIGHT = 0.75
LOGO_HEIGHT = 0.64
LOGO_TOP = 9.89
RULE_TOP = 9.62
LINE_SPACING = 1.24


def register_font(name, filename, fallback):
    for folder in (
        ASSETS_DIR / "fonts",
        Path("/System/Library/Fonts/Supplemental"),
        Path("/Library/Fonts"),
        Path("C:/Windows/Fonts"),
    ):
        path = folder / filename
        if path.exists():
            pdfmetrics.registerFont(TTFont(name, str(path)))
            return name
    return fallback


REGULAR = register_font("ExpoGeorgia", "Georgia.ttf", "Times-Roman")
BOLD = register_font("ExpoGeorgiaBold", "Georgia Bold.ttf", "Times-Bold")
TABLE_FONT = "Times-Bold"


def fit_text(text, font, width, height, largest, smallest):
    """Keep the full text and choose a font size that fits both dimensions."""
    text = " ".join(text.replace("\u200b", "").replace("\ufeff", "").split())
    for size in range(largest, smallest - 1, -1):
        lines = simpleSplit(text, font, size, width * 72)
        fits_width = all(pdfmetrics.stringWidth(line, font, size) <= width * 72 for line in lines)
        if fits_width and len(lines) * size * LINE_SPACING <= height * 72:
            return lines, size
    raise ValueError(f"Text needs editing to fit at {smallest} pt: {text[:90]}")


def main():
    run = expo_run(workbook="Expo Planning Excel file", table_inserts=True)
    teams = load_teams_from_excel(run.excel, draft=run.draft)
    stem = f"GT_CS_Capstone_Expo_Inserts_{run.filename_term}_8p5x11_Portrait_Spacious"
    pdf_path = run.output_dir / f"{stem}.pdf"
    pptx_path = run.output_dir / f"{stem}.pptx"
    logo_path = ASSETS_DIR / "extended-RGB.png"
    with Image.open(logo_path) as logo:
        logo_width = LOGO_HEIGHT * logo.width / logo.height

    # Preflight every sign before creating either output.
    layouts = {}
    for team in teams:
        title_lines, title_size = fit_text(
            team["team_name"], BOLD, BODY_WIDTH, 1.75, 42, 30
        )
        title_top = 2.65
        title_height = len(title_lines) * title_size * LINE_SPACING / 72
        description_top = max(5.0, title_top + title_height + 0.75)
        description_height = 9.22 - description_top
        description_lines, description_size = fit_text(
            team["description"], REGULAR, BODY_WIDTH, description_height, 17, 14
        )
        layouts[team["team_label"]] = (
            title_lines, title_size, title_top, description_lines,
            description_size, description_top,
        )

    deck = Presentation()
    deck.slide_width, deck.slide_height = Inches(WIDTH), Inches(HEIGHT)
    pdf = canvas.Canvas(str(pdf_path), pagesize=(WIDTH * 72, HEIGHT * 72))
    heading = f"Georgia Tech CS Capstone Expo – {run.term_label}"
    pdf.setTitle(f"{heading} | Portrait table inserts")

    def text(slide, lines, size, top, font=REGULAR, color=NAVY, width=BODY_WIDTH, right=False):
        """Use identical explicit line breaks and top coordinates in both formats."""
        height = len(lines) * size * LINE_SPACING / 72
        box = slide.shapes.add_textbox(
            Inches((WIDTH - width) / 2), Inches(top), Inches(width), Inches(height + 0.08)
        )
        frame = box.text_frame
        frame.clear()
        frame.word_wrap = False
        frame.margin_left = frame.margin_right = 0
        frame.margin_top = frame.margin_bottom = 0
        frame.vertical_anchor = MSO_ANCHOR.TOP
        pdf.setFont(font, size)
        pdf.setFillColor(Color(*(value / 255 for value in color)))
        for index, line in enumerate(lines):
            paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
            paragraph.alignment = PP_ALIGN.RIGHT if right else PP_ALIGN.CENTER
            paragraph.line_spacing = Pt(size * LINE_SPACING)
            paragraph.space_before = paragraph.space_after = Pt(0)
            paragraph.text = line
            paragraph.font.name = "Times New Roman" if font == TABLE_FONT else "Georgia"
            paragraph.font.size = Pt(size)
            paragraph.font.bold = font in (BOLD, TABLE_FONT)
            paragraph.font.color.rgb = RGBColor(*color)
            baseline = HEIGHT * 72 - top * 72 - pdfmetrics.getAscent(font) * size / 1000
            y = baseline - index * size * LINE_SPACING
            if right:
                pdf.drawRightString((WIDTH + width) * 36, y, line)
            else:
                pdf.drawCentredString(WIDTH * 36, y, line)

    def rectangle(slide, left, top, width, height, color):
        shape = slide.shapes.add_shape(
            MSO_SHAPE.RECTANGLE, Inches(left), Inches(top), Inches(width), Inches(height)
        )
        shape.fill.solid()
        shape.fill.fore_color.rgb = RGBColor(*color)
        shape.line.fill.background()
        pdf.setFillColor(Color(*(value / 255 for value in color)))
        pdf.rect(left * 72, (HEIGHT - top - height) * 72, width * 72, height * 72, fill=1, stroke=0)

    def new_page():
        slide = deck.slides.add_slide(deck.slide_layouts[6])
        border = slide.shapes.add_shape(
            MSO_SHAPE.RECTANGLE, 0, 0, Inches(WIDTH), Inches(HEIGHT)
        )
        border.fill.background()
        border.line.color.rgb = RGBColor(*NAVY)
        border.line.width = Pt(1.5)
        pdf.setStrokeColor(Color(*(value / 255 for value in NAVY)))
        pdf.setLineWidth(1.5)
        pdf.rect(0.75, 0.75, WIDTH * 72 - 1.5, HEIGHT * 72 - 1.5)
        rectangle(slide, 0, 0, WIDTH, HEADER_HEIGHT, NAVY)
        text(slide, [heading], 19, 0.24, BOLD, WHITE, 7.7)
        return slide

    def branding(slide):
        rectangle(slide, (WIDTH - 4.0) / 2, RULE_TOP, 4.0, 0.035, GOLD)
        left = (WIDTH - logo_width) / 2
        slide.shapes.add_picture(
            str(logo_path), Inches(left), Inches(LOGO_TOP), height=Inches(LOGO_HEIGHT)
        )
        pdf.drawImage(
            ImageReader(str(logo_path)), left * 72, (HEIGHT - LOGO_TOP - LOGO_HEIGHT) * 72,
            width=logo_width * 72, height=LOGO_HEIGHT * 72, mask="auto",
        )

    slide = new_page()
    text(slide, ["Table Inserts (Draft)" if run.draft else "Table Inserts"], 34, 3.0, BOLD)
    text(slide, ["8.5 × 11 Portrait"], 20, 3.7)
    pdf.showPage()

    for section, group in groupby(teams, key=lambda team: team["section_code"]):
        slide = new_page()
        text(slide, [f"Section {section}"], 44, 4.5, BOLD)
        text(slide, ["Capstone Teams"], 22, 5.3)
        pdf.showPage()
        for team in group:
            slide = new_page()
            branding(slide)
            text(slide, [team["table_label"]], 64, 1.25, TABLE_FONT, GOLD)
            title, title_size, title_top, description, description_size, description_top = layouts[team["team_label"]]
            text(slide, title, title_size, title_top, BOLD)
            text(slide, description, description_size, description_top)
            text(slide, [team["team_label"]], 10, 10.68, width=WIDTH - 0.56, right=True)
            pdf.showPage()

    pdf.save()
    deck.save(pptx_path)
    print(f"Created {len(teams)} signs. Complete descriptions use "
          f"{min(layout[4] for layout in layouts.values())}–"
          f"{max(layout[4] for layout in layouts.values())} pt.")
    print(pdf_path)
    print(pptx_path)


if __name__ == "__main__":
    main()
