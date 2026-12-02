# === Tuples: basics
# tuples are non-homogeneous (can store anything)
# tuples are immutable (can't change after creation) compound data types
# structure (item1, item2, item3, ...)

# tup5[-1] = 8 # this is not allowed since tuples are immutable!

# empty or with a single element

# to create a tuple with one element, you must provide a comma after the 1st element
# this is because python has no way to differentiate between parentheses for expressions and tuples
# without the comma 

# for an emepty tuple, just use parentheses (no commas)


# concatenation


# the * makes repeated concatenations just like strings and lists



# building a tuple iteratively



# iterating through a tuple and doubling each value



# Example: Write a function that finds all indices of a
# target value in a tuple and returns them inside a new
# tuple.





# === Tuples: methods

# .count(val) method <- also works for lists
# counts how many times a value occurs in a list or tuple
# and RETURNS that value.

# .index(val) <- also works for lists
# find the first location of a value in a list or tuple
# and RETURNS that value.


# idx7 = nums.index(7) # Errors when the value is not in the tuple or list

# >>> Day 6 Miniquiz - Tuple basics


# === Tuples: unpacking
# tuple unpacking allows you to assign the elements of a tuple to multiple variables in a single statement



# (e,f,g) = (1,0) # ValueError: not enough values to unpack (expected 3, got 2)

# NOTE you can also unpack lists the same way
# NOTE you can also unpack strings the samne way




# Example: Write a function that takes a tuple with two floats
# as input and swaps the two values if the second value is less
# than the first value






# === Tuples: enumerate
# enumerate allows you to iterate over a list (or iterable) and get both the index and value
# if we cast to a list, then we get a list of tuples


# Example: Write a function that takes a str as input and
# stores the index of all vowels inside a list.
    


