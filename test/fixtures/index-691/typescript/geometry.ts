/** geometry.ts - shapes on a plane. */

export enum Color {
  Red,
  Green,
  Blue,
}

export interface Shape {
  /** The area, in square units. */
  area(): number;

  /** A name for a list. */
  name(): string;
}

export type Kind = "circle" | "square";

export class Circle implements Shape {
  constructor(
    public radius: number,
    public color: Color = Color.Red,
  ) {}

  area(): number {
    return Math.PI * this.radius * this.radius;
  }

  name(): string {
    return "circle";
  }

  static unit(): Circle {
    return new Circle(1);
  }
}

export class Square implements Shape {
  constructor(public side: number) {}

  area(): number {
    return this.side * this.side;
  }

  name(): string {
    return "square";
  }
}

export function kindOf(shape: Shape): Kind {
  if (shape instanceof Circle) {
    return "circle";
  }
  return "square";
}
