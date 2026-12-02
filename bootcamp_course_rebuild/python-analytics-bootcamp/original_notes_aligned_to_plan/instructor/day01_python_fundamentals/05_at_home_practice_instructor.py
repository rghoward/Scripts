"""Day 1 at-home practice: functions, conditions, loops, and f-strings."""


def order_total(prices, loyalty_member):
    """Return the total price after a $5 loyalty discount when it applies."""
    total = 0
    for price in prices:
        total += price

    if loyalty_member and total >= 25:
        total -= 5
    return total


def count_lowercase(text):
    """Return the number of lowercase letters in text."""
    count = 0
    for character in text:
        if character.islower():
            count += 1
    return count


def order_message(name, prices, loyalty_member):
    """Build a receipt message using the other two functions."""
    total = order_total(prices, loyalty_member)
    return f"{name}'s order total is ${total:.2f}."


if __name__ == "__main__":
    assert order_total([10, 15, 8], True) == 28
    assert order_total([10, 5], True) == 15
    assert count_lowercase("PyTHon 3!") == 4
    print(order_message("Avery", [10, 15, 8], True))
