"""csv_report.py - read rows of text and print a table."""


def parse_row(line, separator=","):
    """Split one line and drop the spaces around its fields."""
    return [field.strip() for field in line.split(separator)]


def read_rows(lines):
    """Read lines into rows; a blank line or a comment is skipped."""
    rows = []
    for line in lines:
        if not line or line.startswith("#"):
            continue
        rows.append(parse_row(line))
    return rows


def column(rows, index):
    """The cells of one column."""
    return [row[index] for row in rows if index < len(row)]


def widths(rows):
    """The width every column needs."""
    out = []
    for index in range(max(len(row) for row in rows)):
        out.append(max(len(cell) for cell in column(rows, index)))
    return out


def format_table(rows):
    """Rows as text, every column of its width."""
    out = []
    padding = widths(rows)
    for row in rows:
        cells = []
        for index, cell in enumerate(row):
            cells.append(cell.ljust(padding[index]))
        out.append("  ".join(cells).rstrip())
    return "\n".join(out)


def main(argv):
    """Print the table of the rows read from the standard input."""
    rows = read_rows(argv[1:])
    if not rows:
        return "no rows"
    return format_table(rows)
