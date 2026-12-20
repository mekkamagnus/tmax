"""shapes.py - plain geometry on a grid."""


class Point:
    """A point of the grid."""

    def __init__(self, x, y):
        self.x = x
        self.y = y

    def moved(self, dx, dy):
        return Point(self.x + dx, self.y + dy)

    def distance_to(self, other):
        return abs(self.x - other.x) + abs(self.y - other.y)


class Rectangle:
    """An axis-aligned rectangle."""

    def __init__(self, corner, width, height):
        self.corner = corner
        self.width = width
        self.height = height

    def area(self):
        return self.width * self.height

    def perimeter(self):
        return 2 * (self.width + self.height)

    def contains(self, point):
        dx = point.x - self.corner.x
        dy = point.y - self.corner.y
        return 0 <= dx <= self.width and 0 <= dy <= self.height


def total_area(shapes):
    """Sum the area of every shape."""
    return sum(shape.area() for shape in shapes)


def bounding_box(points):
    """The smallest rectangle around the points."""
    xs = [p.x for p in points]
    ys = [p.y for p in points]
    low = Point(min(xs), min(ys))
    return Rectangle(low, max(xs) - min(xs), max(ys) - min(ys))
