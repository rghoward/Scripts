"""Day 3 at-home practice: NumPy score analysis."""

import numpy as np


SCORES = np.array([
    [90, 87, 96],
    [79, 100, 92],
    [98, 60, 74],
    [88, 91, 85],
])


# 1. Write exam_averages(scores).
# Return the mean for each exam column. The result should have three values.


# 2. Write students_passing_all_exams(scores, passing_score=70).
# Use a Boolean mask to return only rows where every score is at least passing_score.


# 3. Write replace_low_scores(scores, minimum=70).
# Make a copy. Use a mask to replace values below minimum, then return the copy.


# Checks:
# SCORES.shape is (4, 3)
# exam_averages(SCORES) is [88.75, 84.5, 86.75]
# students_passing_all_exams(SCORES).shape is (3, 3)
