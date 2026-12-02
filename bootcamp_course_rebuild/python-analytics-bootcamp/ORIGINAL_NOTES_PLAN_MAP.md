# Original Notes → Five-Day Plan Map

## Scope

This is a new planning map based only on:

- the remaining root planning files, especially `CODEX_BUILD_SPEC.md`; and
- the `original notes/` directory.

It identifies which original notes support each planned lesson, which parts are
out of sequence or out of scope, and where the plan needs new material. It does
not copy or move any note files.

The original notes use different examples and an older day order. Alignment is
based on concepts, not on their original day number or example theme.

## Teaching sequence at a glance

| Planned day | Best-aligned original notes | Main gap |
| --- | --- | --- |
| Day 1 — Python fundamentals | Original Day 1 lecture files | The planned cumulative practice lesson has no clean, in-sequence source. |
| Day 2 — Working with data | Original Days 2–4 collections, files, JSON, and requests notes | No resilient beginner API lesson or compact nested-data practice. |
| Day 3 — NumPy | `original notes/day05/lecture/new/day05a` and `day05b` | Notebook orientation and a focused practice lesson need new material. |
| Day 4 — pandas foundations | `day05c`, `day05d`, and selected `day05e` content | Inspection workflow and string cleaning are weak or absent. |
| Day 5 — Analysis workflow | Selected `day05e` and `day05f` content | No direct merging/API-normalization or end-to-end capstone notes. |

## Day 1 — Python fundamentals

### 01 Getting started and variables

**Strong alignment**

- `original notes/day01/lecture/day01a_intro.py`
  - script versus shell, comments, variable names, strings/integers/floats/
    Booleans, `type()`, casting, expressions, arithmetic, parentheses, and
    `input()`.
- `original notes/day01/lecture/day01d_f-strings_iteration.py`
  - f-string introduction only; the iteration material belongs in Lesson 03.

**Available student version**

- `original notes/day01/lecture/starter/day01a_intro.py`

**Sequence note**

- Teach expressions before using f-strings. Keep collection conversions
  (`list`, `tuple`, `set`, `dict`) for Day 2.

### 02 Conditionals

**Strong alignment**

- `original notes/day01/lecture/day01c_bools_and_cond.py`
  - comparisons, Boolean results, indentation, `if`/`elif`/`else`, condition
    ordering, separate `if` statements versus an `elif` chain, and
    `and`/`or`/`not`.

**Available student version**

- `original notes/day01/lecture/starter/day01c_bools_and_cond.py`

**Defer or minimize**

- The `in` operator is better placed after strings and collections on Day 2.
- Functions inside the conditions lesson should wait until Lesson 04.
- Nested conditionals can be a short optional comparison, not a core target.

### 03 Iteration

**Strong alignment**

- `original notes/day01/lecture/day01d_f-strings_iteration.py`
  - `for` loops over strings, `range()`, a counting accumulator, a brief
    `while` loop, `continue`, `break`, and indexed character-position work.
- `original notes/day01/lecture/day01b_functions.py`
  - `+=` and other update operators that support the accumulator pattern.

**Available student version**

- `original notes/day01/lecture/starter/day01d_f-strings_iteration.py`

**Defer**

- Nested loops and the decryption example are beyond the planned Day 1 scope.

### 04 Functions

**Strong alignment**

- `original notes/day01/lecture/day01b_functions.py`
  - repeated-code motivation, function definition/calls, parameters versus
    arguments, local scope, return values, printing versus returning, and
    combining functions.
- `original notes/day01/lecture/day01c_bools_and_cond.py`
  - Boolean-returning functions, after functions are introduced.

**Available student version**

- `original notes/day01/lecture/starter/day01b_functions.py`

**Plan gap**

- The original notes do not explicitly explain a function's default `None`
  return or give docstrings a focused treatment.

### 05 Day 1 practice

**Partial alignment**

- `original notes/day01/homework/hw01.py` includes casting, arithmetic, and
  Boolean work.

**Not a direct fit**

- The homework also introduces lists, slicing, dictionaries, membership, string
  methods, and modules, so it is not an in-sequence Day 1 practice lesson.
- `day01old.py` is a broad legacy survey that mixes multiple days of content.

## Day 2 — Working with data

### 01 Strings, lists, tuples, and dictionaries

**Strong alignment**

- `original notes/day02/lecture/day02a_string_stuff.py`
  - indexing, immutability, slicing, methods, `strip`, `split`, and string
    iteration.
- `original notes/day02/lecture/day02b_lists.py`
  - list creation/access, mutation, nesting, iteration, and list methods.
- `original notes/day02/lecture/day02c_tuples.py`
  - immutable tuples, empty/one-item tuples, unpacking, and iteration.
- `original notes/day02/lecture/day02d_dictionaries_try_except.py`
  - dictionary creation, lookup/update, nested access, keys/values/items, and
    counting into a dictionary.

**Available student versions**

- Corresponding files exist in `original notes/day02/lecture/starter/` for all
  four topics.

**Defer or keep optional**

- Detailed tuple methods, `enumerate`, sorting distinctions, and dictionary key
  implementation detail are extensions, not required first-pass outcomes.

### 02 Files, CSV, Excel, and JSON

**Strong alignment**

- `original notes/day03/lectures/day03a_read_write_txt.py`
  - `with open`, `read`, `readline`, `readlines`, cursor behavior, write/append
    modes, and a text-cleaning exercise.
- `original notes/day03/lectures/day03b_csv.py`
  - manual splitting as a caution, `csv.reader`/`writer`,
    `csv.DictReader`/`DictWriter`, row loops, calculations, and output files.
- `original notes/day03/lectures/day03c_json.py`
  - `loads`/`dumps`, `load`/`dump`, JSON `null` versus Python `None`, and a
    small `try`/`except` example.

**Classroom companion copies**

- `original notes/day03/lectures/in_class/day03a_read_write.ipynb`
- `original notes/day03/lectures/in_class/day03b_csv.ipynb`
- `original notes/day03/lectures/in_class/day03c_json.ipynb`

These are not explicitly labeled starters; they are alternate in-class
notebooks and should be treated separately from the `starter/` files.

**Exclude**

- `day03d_xml.py` and the older XML notes: XML is outside the planned core.
- Excel is named here as a format, but actual Excel loading belongs with pandas
  on Day 4.

### 03 Real API and error handling

**Partial alignment**

- `original notes/day04/lectures/day04a_requests_and_apis.py`
  - GET requests, status information, response text, `response.json()`, and
    looping through list/dictionary response data.
- `original notes/day04/lectures/in_class/day04a_requests_and_apis.ipynb`
  - alternate classroom copy of the same general material.
- `original notes/day03/lectures/old/APIS and requests/lecture17.py`
  - older, overlapping request/JSON examples; use only as a coverage check.

**Plan gap**

- No original note teaches the planned Open-Meteo request with parameters,
  timeout, `raise_for_status()`, a narrow `requests.RequestException`, a saved
  response, and a local fallback.

### 04 Day 2 practice

**Partial alignment**

- The original API examples loop through returned records and extract values.
- The CSV and JSON notes demonstrate calculate → summarize → write.

**Plan gap**

- There is no compact original exercise that inspects one nested API response,
  extracts selected forecast values, and saves a concise summary.

## Day 3 — NumPy

### 01 Jupyter and NumPy foundations

**Strong alignment**

- `original notes/day05/lecture/new/day05a_numpy_arrays.ipynb`
  - `np.array`, `arange`, `linspace`, random arrays, zeros/ones, dtype,
    indexing, and slicing.

**Classroom companion**

- `original notes/day05/lecture/new/in_class/day05a_numpy_arrays.ipynb`

**Plan gap**

- Notebook cells, Markdown, kernels, and the scripts-to-notebooks transition
  need a deliberate new introduction.

### 02 Vectorization and masking

**Strong alignment**

- `original notes/day05/lecture/new/day05b_masking_vectorization_attributes_where_nan_methods.ipynb`
  - vectorized arithmetic, comparisons, Boolean masks, combined masks,
    attributes, missing values, and aggregation.

**Classroom companion**

- `original notes/day05/lecture/new/in_class/day05b_masking_vectorization_attributes_where_nan_methods.ipynb`

**Defer**

- Matrix multiplication, detailed copying/aliasing, reshape/transpose/resize,
  sorting, concatenation, text loading/saving, and extended `np.where` work go
  beyond the planned first pass.

### 03 NumPy practice

**Partial alignment**

- Practice cells at the ends of the original NumPy notebooks cover array
  creation, indexing/slicing, aggregation, and masks.

**Plan gap**

- No standalone original practice lesson provides the planned cumulative
  analytics exercise.

## Day 4 — pandas foundations

### 01 DataFrame foundations

**Strong alignment**

- `original notes/day05/lecture/new/day05c_pandas_series.ipynb`
  - Series bridge, labels, selection, sorting, and updates.
- `original notes/day05/lecture/new/day05d_pd_dataframe.ipynb`
  - `read_csv`, DataFrame access, `iloc`, `loc`, column selection, updates,
    calculated columns, and sorting.
- `original notes/day05/lecture/new/day05e_pd_operations_methods.ipynb`
  - `read_excel` appears here, though it should be introduced earlier in the
    planned sequence.

**Plan gap**

- The planned inspection workflow—`head`, `info`, `shape`, `columns`, and
  `dtypes`—is not a focused original lesson sequence.

### 02 Filter, sort, and transform

**Strong alignment**

- `original notes/day05/lecture/new/day05d_pd_dataframe.ipynb`
  - calculated columns and sorting.
- `original notes/day05/lecture/new/day05e_pd_operations_methods.ipynb`
  - Boolean filtering, sorting, missing data (`dropna`, `fillna`, `isna`), and
    file input/output.

**Plan gap and deferrals**

- Practical string cleaning for DataFrame columns is not a focused original
  topic.
- `apply`, `map`, concatenation, renaming, and broader DataFrame manipulation
  should be deferred unless the core lesson has time.

## Day 5 — Analysis workflow

### 01 EDA, groupby, and missing data

**Partial alignment**

- `original notes/day05/lecture/new/day05e_pd_operations_methods.ipynb`
  - missing-data handling, aggregation, `groupby`, filtering, and export.

**Plan gap**

- The plan's intentional EDA routine—`head`, `info`, `describe`,
  `value_counts`, and `isna().sum()`—is not presented as one cohesive original
  workflow.

### 02 Merging and API normalization

**No direct original note match**

- The original notes contain prerequisites (CSV/Excel reading, JSON loading,
  API response parsing, lists, and dictionaries), but no DataFrame merge/join
  lesson and no API-list normalization-to-table lesson.

### 03 Visualization and capstone

**Partial alignment**

- `original notes/day05/lecture/new/day05f_pd_visualizations.ipynb`
  - scatter, line, bar, and horizontal bar charts; labels/titles; and basic
    grouped plots.
- `original notes/day05/homework/hw05.py`
  - calculated columns, filtering, charts, and CSV export as individual skills.

**Defer or exclude**

- Trend lines, multiple axes, and detailed matplotlib state are beyond the
  planned simple-pandas-plot scope.
- No original note provides the complete planned capstone: merge the course
  datasets and API data, answer a business question, and export a result.

## Original notes not in the core sequence

| Original-note material | Decision |
| --- | --- |
| `day01old.py`, old notebook copies, checkpoints, and duplicate in-class copies | Reference only; they duplicate or mix the sequence. |
| XML notes | Exclude; XML is outside the planned core. |
| Regular-expression notes | Exclude; advanced regex is outside the planned core. |
| Beautiful Soup and HTML-scraping notes | Optional only; the plan permits only a short optional demonstration. |
| HTTP POST homework work | Exclude from core API instruction. |
| Homework solutions and original datasets | Do not use as primary lesson material; they are not mapped to the planned lesson flow. |

## Conclusion

The original notes provide strong material for Day 1 fundamentals, Day 2
collections/files/CSV/JSON, introductory NumPy, pandas foundations, missing
data/groupby, and simple charts. New material is still needed for the planned
notebook transition, resilient API work, a compact API practice, DataFrame
inspection/string cleaning, merging/API normalization, and the final capstone.
