"""Day 5 at-home practice: EDA, groupby, and visualization."""

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt


def make_courses():
    return pd.DataFrame({
        "Course": ["CS2316", "CS1331", "ISYE2027", "ISYE2028", "MATH1552"],
        "Department": ["CS", "CS", "ISYE", "ISYE", "MATH"],
        "Enrollment": [150, 850, 200, 200, 320],
        "Avg_GPA": [3.15, 2.91, np.nan, 3.11, 2.74],
    })


# 1. Write missing_values_by_column(courses).
# Return a Series that counts missing values in each column.


# 2. Write department_summary(courses).
# Group by Department and calculate the mean Enrollment and Avg_GPA for each
# group. Return a DataFrame with Department as a regular column.


# 3. Write plot_department_gpas(summary).
# Create a bar chart using Department on the x-axis and Avg_GPA on the y-axis.
# Include a title and labels for both axes. Return the axes object.


# Checks:
# missing_values_by_column(make_courses())["Avg_GPA"] should be 1
# department_summary(make_courses()).shape should be (3, 3)
