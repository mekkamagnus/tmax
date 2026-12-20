"""test_stack.py - the checks of stack.py, run by hand."""

from stack import Stack, StackEmpty, is_balanced, reverse

failures = 0


def check(condition, name):
    global failures
    if not condition:
        failures += 1
        print("FAILED: " + name)


def test_new_is_empty():
    check(Stack().size() == 0, "a new stack is empty")


def test_push_then_pop():
    stack = Stack()
    stack.push(1)
    stack.push(2)
    check(stack.pop() == 2, "the last pushed is the first popped")
    check(stack.pop() == 1, "then the one before")
    check(stack.size() == 0, "and the stack is empty again")


def test_pop_empty_raises():
    try:
        Stack().pop()
        check(False, "pop on an empty stack raises")
    except StackEmpty:
        check(True, "pop on an empty stack raises")


def test_capacity():
    stack = Stack(2)
    stack.push(1)
    stack.push(2)
    try:
        stack.push(3)
        check(False, "a full stack refuses a push")
    except OverflowError:
        check(True, "a full stack refuses a push")


class ARunner:
    """Runs the checks and counts the failures."""

    def run(self):
        test_new_is_empty()
        test_push_then_pop()
        test_pop_empty_raises()
        test_capacity()
        return failures


def main():
    return ARunner().run()
