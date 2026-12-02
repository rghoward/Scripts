# === Lists
# non-homogenous sequence of items
# lists are mutable meaning they can be changed
# in python, lists can contain any type of data as well as mixed data types
# don't name a list list because list is an internal python keyword


# we can iterate through the list for item in list
    # both of these print the same thing

# we can access lists by index

# we can also iterate using indices

# slicing
# slicing works the same with lists as it doesn strings, except you slice the items at given indices. 

# we can reverse a list using slicing:

# nested indexing
# the practice of accessing elements that are contained within nested or hierarchical data structures, such as lists of lists,
# to get cat from animalList, I would do animalsList[0] because cat is the first item in the list
# if I want to get the first character of the word cat, I would do animalsList[0][0]

# lists can contain any type of object
# a list is an object
# so a list can contain a list

# how could I get the 2 in the list above?

# how could I get the 1 in the 2nd list in the list above?

# mutability
# lists are mutable meaning they can be changed



# concatenation


# we can do repeated concatenation of the same list using multiplication just like with strings

# in for lists


# Example: Write a function that takes in a list
# and calculates the total cost of your shopping cart.


# first thing is the object, 2nd thing is the number of that object, the 3rd thing is the price of that object

# === Adding elements to a list
# .append() -> returns None, but changes the original list
# .append() allows us to add items at end of list

# can we store cList.append() in a new variable?
# However, did cList change again?

# however, the 1 was appended to cList

# another way to apppend (technically not appending, it is concatenating and storing the concatenation into the same var)
# +=
# the above is the same as casting a string to a list and concatenating

# Example: Write a function that takes in a list of sublists
# [pet1, pet2, ...]. Your function should output a list with
# the count of pets that correspond to the target pet.


        # countList.append(count) also works <- my preferred way
   

# .insert(index, item) -> returns None
# inserts at the given index and moves the item currently there to the right.



# since .insert() returns None, you shouldn't do things like the below

# === Removing elements from a list
# .remove(item) -> returns None
# if it exists, removes first occurrence, if not found, ERRORS

# bList.remove('godiva') # errors this time because we already removed it and it is no longer in list


# === Miscellaneous list methods
# .reverse() -> returns None





# .sort() -> returns None (list must be homogenous ie: same data types)
# .sort() sorts in place



# sorted() function
# sorted() is a function not a method and sorted() does not change the list in place
# sorted() returns a new list




# Example: Write a function that returns the scores of the
# three best figure skaters in a competition given a list.

    # we will sort the list and get the top 3 scores

