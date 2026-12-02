# 1.1 Propositional Logic - Lecture Notebook

This project produces matching landscape lecture notebooks from one LaTeX source per lesson:

- `student.tex` - prompts, partial truth tables, and generous handwriting space
- `instructor.tex` - the same pages with solutions and teaching notes
- `student-1.1b.tex` / `instructor-1.1b.tex` - 1.1b conditionals and equivalences
- `student-1.2.tex` / `instructor-1.2.tex` - 1.2 logic puzzles

Build both editions with:

```sh
mkdir -p output/pdf
tectonic -X compile --outdir output/pdf student.tex
tectonic -X compile --outdir output/pdf instructor.tex
tectonic -X compile --outdir output/pdf student-1.1b.tex
tectonic -X compile --outdir output/pdf instructor-1.1b.tex
tectonic -X compile --outdir output/pdf student-1.2.tex
tectonic -X compile --outdir output/pdf instructor-1.2.tex
```

The supplied PDF is used only for mathematical scope. The notebook deliberately restructures it into single-concept pages for projection and live annotation.
