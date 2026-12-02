"""Day 4 at-home practice: pandas DataFrame foundations."""

import numpy as np
import pandas as pd


def make_courses():
    return pd.DataFrame({
        "Course": ["CS2316", "CS1331", "ISYE2027", "ISYE2028"],
        "Enrollment": [150, 850, 200, 200],
        "Avg_GPA": [3.15, 2.91, np.nan, 3.11],
    })


# 1. Write add_enrollment_per_gpa(courses).
# Return a copy with a new Enrollment_per_GPA column calculated from Enrollment
# divided by Avg_GPA.


# 2. Write fill_missing_gpas(courses).
# Return a copy. Fill the missing Avg_GPA value with the mean Avg_GPA.


# 3. Write larger_courses(courses).
# Use a Boolean condition and .loc to select courses with Enrollment above the
# average Enrollment. Sort the result from largest enrollment to smallest.


# Checks:
# fill_missing_gpas(make_courses())["Avg_GPA"].isna().sum() should be 0
# larger_courses(fill_missing_gpas(make_courses())).iloc[0]["Course"] should be "CS1331"
