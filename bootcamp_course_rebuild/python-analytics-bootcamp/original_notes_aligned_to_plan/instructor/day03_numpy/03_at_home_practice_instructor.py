"""Day 3 at-home practice: analyze a small set of exam scores with NumPy."""

import numpy as np


SCORES = np.array([
    [90, 87, 96],
    [79, 100, 92],
    [98, 60, 74],
    [88, 91, 85],
])


def exam_averages(scores):
    """Return the mean score for each exam column."""
    return scores.mean(axis=0)


def students_passing_all_exams(scores, passing_score=70):
    """Return rows for students whose score is at least passing_score everywhere."""
    passing_mask = (scores >= passing_score).all(axis=1)
    return scores[passing_mask]


def replace_low_scores(scores, minimum=70):
    """Return a copy with every score below minimum replaced by minimum."""
    adjusted = scores.copy()
    adjusted[adjusted < minimum] = minimum
    return adjusted


if __name__ == "__main__":
    assert SCORES.shape == (4, 3)
    assert np.allclose(exam_averages(SCORES), [88.75, 84.5, 86.75])
    assert students_passing_all_exams(SCORES).shape == (3, 3)
    assert replace_low_scores(SCORES)[2, 1] == 70
