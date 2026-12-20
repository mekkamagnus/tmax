"""stack.py - a stack with a fixed capacity."""


class StackEmpty(Exception):
    """Raised by pop and top on an empty stack."""


class Stack:
    """A last-in, first-out stack."""

    def __init__(self, capacity=16):
        self.items = []
        self.capacity = capacity

    def push(self, item):
        if len(self.items) >= self.capacity:
            raise OverflowError("the stack is full")
        self.items.append(item)

    def pop(self):
        if not self.items:
            raise StackEmpty("the stack is empty")
        return self.items.pop()

    def top(self):
        if not self.items:
            raise StackEmpty("the stack is empty")
        return self.items[-1]

    def size(self):
        return len(self.items)


def reverse(items):
    """Reverse a list with a Stack."""
    stack = Stack(len(items) + 1)
    for item in items:
        stack.push(item)
    out = []
    while stack.size() > 0:
        out.append(stack.pop())
    return out


def is_balanced(text, open="(", close=")"):
    """Say whether every opener of text is closed."""
    stack = Stack()
    for ch in text:
        if ch == open:
            stack.push(ch)
        elif ch == close:
            if stack.size() == 0:
                return False
            stack.pop()
    return stack.size() == 0
