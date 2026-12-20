/** handlers.ts - the handlers of a small JSON API. */

import { Shape } from "./geometry";

export interface Reply {
  status: number;
  body: string;
}

export function ok(body: string): Reply {
  return { status: 200, body };
}

export function notFound(what: string): Reply {
  return { status: 404, body: what };
}

export function readShape(text: string): Shape | undefined {
  const parsed: Shape | undefined = JSON.parse(text);
  return parsed;
}

export const describe = async (shape: Shape): Promise<string> => {
  const area = shape.area();
  return "area " + area;
};

export function handle(text: string): void {
  const refuse = (why: string): Reply => ({ status: 400, body: why });
  const shape: Shape = JSON.parse(text);
  if (shape.area() < 0) {
    send(refuse("negative area"));
    return;
  }
  send(ok("fine"));
}

const send = function (reply: Reply): void {
  process.stdout.write(reply.body);
};
