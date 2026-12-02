"""Day 5 at-home practice: summarize data and communicate it with a chart."""

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt


def make_courses():
    """Create a small course dataset for EDA."""
    return pd.DataFrame({
        "Course": ["CS2316", "CS1331", "ISYE2027", "ISYE2028", "MATH1552"],
        "Department": ["CS", "CS", "ISYE", "ISYE", "MATH"],
        "Enrollment": [150, 850, 200, 200, 320],
        "Avg_GPA": [3.15, 2.91, np.nan, 3.11, 2.74],
    })


def missing_values_by_column(courses):
    """Return the number of missing values in every column."""
    return courses.isna().sum()


def department_summary(courses):
    """Return mean enrollment and GPA for each department."""
    return courses.groupby("Department")[["Enrollment", "Avg_GPA"]].mean().reset_index()


def plot_department_gpas(summary):
    """Create and return a labeled bar chart of average GPA by department."""
    plt.bar(summary["Department"], summary["Avg_GPA"])
    plt.title("Average GPA by Department")
    plt.xlabel("Department")
    plt.ylabel("Average GPA")
    return plt.gca()


if __name__ == "__main__":
    courses = make_courses()
    summary = department_summary(courses)
    assert missing_values_by_column(courses)["Avg_GPA"] == 1
    assert summary.shape == (3, 3)
    plot_department_gpas(summary)
    plt.show()
