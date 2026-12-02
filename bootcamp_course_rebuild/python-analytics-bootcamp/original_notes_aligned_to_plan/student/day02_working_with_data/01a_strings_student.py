# === String indexing
# string indexing allows access to individual characters in a string
# indexing starts at 0 (not 1)
# i.e to get the first character, you are getting the 0th character


# to get first character:

# length function: 
# gives the length of the string

# to get last character of string:
# this won't work because len(my_str) is 24 but since we start indexing at 0,
# the last character is at index 23
# my_str[len(my_str)] # IndexError: string index out of range


# another way to get last character:

# === String iteration

# Example: looping through the indices vs looping through the characters


# recall that the stop value of range is exclusive
# thus if we want to print out each character, 
# we can use range(len(phrase)) since it will start at 0 inclusive and go to last index




# === String immutability

# immutability means that the object cannot be changed after creation
# strings are immutable

# Example: Making the first letter of a sentence uppercase

# sentence[0] = "T" # does not work! because strings are immutable

# the following does work but not because we changed the original string
# but because we stored a different string into the same variable.

# === String slicing
# Basics (start:end, start:end:step)



#print(test[100]) # index out of range error!
# us an empty string

# Example: Getting pairs of characters out of a string
# print(letterPairs("spongebobs")) # -> sp-on-ge-bo-bs



#print(letterPairs("spongebobs"))



# === String methods: .isupper(), .islower(), .isdigit(), .isalpha()

# What is a method?
# a method is a function associated with some object
# methods can be thought of as a behavior of some object
# for example: len(my_str) is a function
# my_str.lower() a string has the ability to make itself lowercase


# aStr.methodName()

#.isupper() returns True if all letters are uppercase, False if not



#.islower() returns True if all letters are lowercase, False if not


#.isdigit() returns True if all characters are digits, False if not


#.isalpha() returns True if all characters are letters, False if not


# Example: checking whether a password meets the following requirements:
# it has at least one upper case, one lower case and one digit






# === String methods: .upper(), .lower()

#.upper() returns upper case version of some str

#.lower() returns lower case version of some str


# Example: Counting how many birthdays in a given month

        # we do steps of 4 since the beginning of each month is on a multiple of 4 


# === String methods: .replace()


#.replace(substr, newsubstr) replaces all occurences of substr
# in a str with newsubstr


# Example: Making a recipe vegan


# Example: Bleeping out a target word in a sentence



# === Strings: escape sequences
# newline character -> \n
# tab character -> \t
# backslash -> \\

# " -> \"
# ' -> \'

# Both \n and \t are considered whitespace characters. A space is also a whitespace character. 

# even though we type two characters when making \n, python interprets as a single character the new line character

# we create tabs using \t

# We can use \ as escape characters.
# by putting a \ in front of the 's python treats the ' as an actual character.

# we can put a \ in front of a \ in order to print a single \

# what if I want to actually print the string \n instead of a new line?
# well, I stick a \ in front of it


# === Strings: .strip()

# the .strip() method is a string method that removes leading and trailing whitespace characters (such as \n, \t or spaces)

# notice that if I reprint aMessySent, it is still the ugly whitespace string
# this is because .strip() returns a new string.  It does not change the current string because it is immutable.

# you could store the cleaned string in a new or the same var.

# === Strings into lists: .split()
# The basics
#.split() method takes a string and splits it into a list and returns that list
# the default behavior of .split() is to separate on spaces
# but you could pass a string into .split() and separate on that instead

# we can also split on a character or characters of our choosing

# you can also split on a multistring substring

# Example: Use the split function to form a list of
# substrings of a grocery list, provided as a str
# with items separated by commas.

# comma separated strings are very common in the real world since they are stored in csv files
