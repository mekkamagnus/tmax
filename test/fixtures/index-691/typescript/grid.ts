/** grid.ts - a grid of cells addressed by line and column. */

export type Cell = string;

export interface Address {
  line: number;
  column: number;
}

export class Row {
  constructor(
    public cells: Cell[],
    public width: number,
  ) {}

  at(column: number): Cell | undefined {
    return this.cells[column];
  }

  put(column: number, cell: Cell): void {
    this.cells[column] = cell;
  }
}

export class Grid {
  private rows: Row[] = new Array();

  constructor(public width: number, public height: number) {
    for (let line = 0; line < height; line++) {
      const cells: Cell[] = [];
      for (let column = 0; column < width; column++) {
        cells.push(".");
      }
      this.rows.push(new Row(cells, width));
    }
  }

  cellAt(address: Address): Cell | undefined {
    const row = this.rows[address.line];
    if (!row) {
      return undefined;
    }
    return row.at(address.column);
  }

  putCell(address: Address, cell: Cell): void {
    const row = this.rows[address.line];
    if (row) {
      row.put(address.column, cell);
    }
  }

  render(): string {
    return this.rows.map((row) => row.cells.join("")).join("\n");
  }
}

function parseAddress(text: string): Address {
  const parts = text.split(",").map((part) => Number(part));
  return { line: parts[0] ?? 0, column: parts[1] ?? 0 };
}

function makeGrid(width: number, height: number): Grid {
  return new Grid(width, height);
}
