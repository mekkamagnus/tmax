import type { TLispValue, TLispFunctionImpl } from "../../tlisp/types.ts";
import { createNil, createNumber } from "../../tlisp/values.ts";
import { Either } from "../../utils/task-either.ts";
import type { AppError, EvalError } from "../../error/types.ts";
import { createValidationError } from "../../error/types.ts";
import { reportCallbackResult } from "../error-report.ts";
import { currentScope, runInScope, type EvaluationScope } from "../../tlisp/evaluation-scope.ts";

/**
 * @file timer-ops.ts
 * @description #807 piece 2 — a timer that T-Lisp can arm. The completion at point arms its pause with
 * it (the trigger shows the popup when the typing rests); nothing else in the tree answers a timer to
 * T-Lisp. The primitive carries NO decision about the editor: the form it runs later decides everything,
 * and the scope of the chain that armed it is the scope the form runs in (a key press names its frame, so
 * a popup that the form shows belongs to that frame — the server hands it over).
 */

export interface TimerHost {
  /** Evaluate a T-Lisp expression against the editor's interpreter (the make-process/tick precedent). */
  evalTlisp?: (expr: string, filename?: string) => unknown;
  /** Where an error T-Lisp did not handle is reported. */
  reportCallbackError?: (error: EvalError) => void;
}

/**
 * `(run-after MS FORM)` — run the FORM (a string of T-Lisp) once, MS milliseconds from now. Answers the
 * number of the timer, for `cancel-timer`. The form runs in the scope of the chain that armed the timer
 * (a key press: its frame; an eval: the socket), and an error it does not handle is reported the way a
 * callback's is.
 */
export function createTimerOps(host: TimerHost): Map<string, TLispFunctionImpl> {
  const api = new Map<string, TLispFunctionImpl>();
  const live = new Map<number, ReturnType<typeof setTimeout>>();
  let nextId = 1;

  api.set("run-after", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const wrong = (why: string): Either<AppError, TLispValue> =>
      Either.left(createValidationError("ConstraintViolation", `run-after ${why}`, "args", args, "a whole number of milliseconds from zero, and a form that is a string"));
    if (args.length !== 2) return wrong("takes two arguments");
    const [ms, form] = args;
    if (ms?.type !== "number" || !Number.isInteger(ms.value) || (ms.value as number) < 0) return wrong("requires a whole number of milliseconds from zero");
    if (form?.type !== "string") return wrong("requires a form that is a string");
    // The scope of the arming chain: a key press carries its frame's owner, and the fire runs there.
    const scope: EvaluationScope = currentScope() ?? { origin: "callback" };
    const id = nextId++;
    const expr = form.value as string;
    const timer = setTimeout(() => {
      live.delete(id);
      reportCallbackResult(host.reportCallbackError, host.evalTlisp ? runInScope(scope, () => host.evalTlisp!(expr)) : undefined);
    }, ms.value as number);
    live.set(id, timer);
    return Either.right(createNumber(id));
  });

  /** `(cancel-timer TIMER)` — forget a timer of `run-after` that has not run yet. */
  api.set("cancel-timer", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 1 || args[0]?.type !== "number" || !Number.isInteger(args[0]!.value) || (args[0]!.value as number) < 1) {
      return Either.left(createValidationError("ConstraintViolation", "cancel-timer requires the number of a timer of run-after", "args", args, "a number"));
    }
    const timer = live.get(args[0]!.value as number);
    if (timer !== undefined) {
      clearTimeout(timer);
      live.delete(args[0]!.value as number);
    }
    return Either.right(createNil());
  });

  return api;
}
