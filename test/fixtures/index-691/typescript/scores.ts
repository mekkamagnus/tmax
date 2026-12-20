/** scores.ts - keep and rank the scores of players. */

export enum Tier {
  Bronze = 1,
  Silver = 2,
  Gold = 3,
}

export interface Score {
  player: string;
  points: number;
}

export type Board = Score[];

export function tierOf(points: number): Tier {
  if (points >= 30) {
    return Tier.Gold;
  }
  if (points >= 10) {
    return Tier.Silver;
  }
  return Tier.Bronze;
}

export function empty(): Board {
  return [];
}

export function record(board: Board, score: Score): Board {
  const known = board.find((entry) => entry.player === score.player);
  if (known) {
    known.points += score.points;
    return board;
  }
  board.push({ player: score.player, points: score.points });
  return board;
}

export function ranked(board: Board): Board {
  const copy = board.slice();
  copy.sort((left, right) => right.points - left.points);
  return copy;
}

export function best(board: Board): Score | undefined {
  return ranked(board)[0];
}

export function total(board: Board): number {
  return board.reduce((sum, score) => sum + score.points, 0);
}
