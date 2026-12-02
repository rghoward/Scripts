"""Day 4 at-home practice: create, clean, filter, and sort a DataFrame."""

import numpy as np
import pandas as pd


def make_courses():
    """Create the DataFrame used throughout this practice."""
    return pd.DataFrame({
        "Course": ["CS2316", "CS1331", "ISYE2027", "ISYE2028"],
        "Enrollment": [150, 850, 200, 200],
        "Avg_GPA": [3.15, 2.91, np.nan, 3.11],
    })


def add_enrollment_per_gpa(courses):
    """Return a copy with an Enrollment_per_GPA calculated column."""
    result = courses.copy()
    result["Enrollment_per_GPA"] = result["Enrollment"] / result["Avg_GPA"]
    return result


def fill_missing_gpas(courses):
    """Return a copy with missing GPAs filled using the column mean."""
    result = courses.copy()
    result["Avg_GPA"] = result["Avg_GPA"].fillna(result["Avg_GPA"].mean())
    return result


def larger_courses(courses):
    """Return courses with above-average enrollment, sorted largest first."""
    average_enrollment = courses["Enrollment"].mean()
    result = courses.loc[courses["Enrollment"] > average_enrollment]
    return result.sort_values(by="Enrollment", ascending=False)


if __name__ == "__main__":
    courses = make_courses()
    cleaned_courses = fill_missing_gpas(courses)
    assert cleaned_courses["Avg_GPA"].isna().sum() == 0
    assert larger_courses(cleaned_courses).iloc[0]["Course"] == "CS1331"
    print(add_enrollment_per_gpa(cleaned_courses))
