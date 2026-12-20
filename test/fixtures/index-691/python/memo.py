"""memo.py - keep the answers of slow functions."""


class Cache:
    """Answers kept by key, with a count of the hits."""

    def __init__(self):
        self.answers = {}
        self.hits = 0
        self.misses = 0

    def known(self, key):
        return key in self.answers

    def get(self, key):
        if key in self.answers:
            self.hits += 1
            return self.answers[key]
        self.misses += 1
        return None

    def put(self, key, value):
        self.answers[key] = value

    def stats(self):
        return self.hits, self.misses


class LimitedCache(Cache):
    """A cache that forgets its oldest answer past a size."""

    def __init__(self, size=100):
        Cache.__init__(self)
        self.size = size
        self.order = []

    def put(self, key, value):
        if len(self.order) >= self.size:
            oldest = self.order[0]
            del self.order[0]
            del self.answers[oldest]
        Cache.put(self, key, value)
        self.order.append(key)


def memoize(function, cache=None):
    """Wrap function so that it computes an answer once by key."""
    holder = cache if cache is not None else Cache()

    def wrapped(key):
        if holder.known(key):
            return holder.get(key)
        value = function(key)
        holder.put(key, value)
        return value

    return wrapped


def slow_square(n):
    """A function slow enough to be worth a cache."""
    total = 0
    for _ in range(n):
        total += n
    return total


def fib(n):
    """The n-th Fibonacci number, from the start."""
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)
