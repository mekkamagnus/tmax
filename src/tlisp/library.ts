/**
 * @file library.ts
 * @description The library of T-Lisp written in T-Lisp, and the loading of an embedded text.
 */

import { Either } from "../utils/task-either.ts";
import type { TLispInterpreterImpl } from "./interpreter.ts";
import { createSourceRevision } from "./source-identity.ts";

/**
 * The LIBRARY of T-Lisp: a text of T-Lisp WITHOUT `defmodule`, a string of TypeScript so that
 * the binary needs no asset.
 *
 * Each profile evaluates it in the environment of the BUILTINS when its interpreter is made
 * (`loadTlispLibrary`): the editor in its constructor, the standalone in `registerStandaloneProfile`.
 * A lookup walks the parents only, and a module is a child of that environment, so a name defined
 * here is seen by a module and by the global scope. A script is evaluated in the global scope, and
 * reaches the text of `standalone-format.ts` as it reaches this library: `registerStandaloneFormat`
 * (`src/tlisp/profiles/standalone-format.ts`) gives that text to `loadEmbeddedTlisp` too.
 *
 * It holds the two functions of macro expansion, `macroexpand-1` and `macroexpand`, `gensym`, and
 * the twelve idioms of SPEC-054 (#437): `reduce` and the eleven macros `push`, `pop`, `incf`, `decf`,
 * `case`, `ecase`, `dotimes`, `labels`, `flet`, `prog1` and `prog2`, and the six functions of the list
 * library of #438: `assoc`, `memq`, `remove`, `position`, `count` and `copy-list`, each written in T-Lisp.
 */
export const TLISP_LIBRARY_SOURCE = `;; The library of T-Lisp.
;; Loaded in the environment of the builtins when the interpreter of a profile is made
;; (src/tlisp/library.ts). Not a module: a module, the global scope and a
;; script all reach the names defined here.

(defun macroexpand-1 (form)
  "Give FORM expanded once by the macro bound to its head. The arguments of the macro are not
evaluated. FORM is given as it is when it is not a list, when the list is empty and when its head
is bound to no macro in the global scope. An error made by the macro is signalled."
  (let ((expansion (expand-macro-call form)))
    (if expansion
        (nth 0 expansion)
        form)))

(defun macroexpand (form)
  "Give FORM expanded by the macro bound to its head, then by the macro bound to the head of that
expansion, until the head is bound to no macro in the global scope or the while stops after
100000 turns. The forms inside the result are not expanded. FORM is given as it is when its head
is bound to no macro. When every expansion is a call of the same macro again, the stop is an
error, and not a loop without end."
  (let ((current form)
        (again t))
    (while again
      (let ((expansion (expand-macro-call current)))
        (if expansion
            (setq current (nth 0 expansion))
            (setq again nil))))
    current))

;; The counter of gensym and the names it made are a closure: a variable of this file made by defvar
;; would be a variable of every code of both profiles. Both start empty when the file is evaluated,
;; once by interpreter.
(defvar gensym (let ((counter 0) (made (list)))
  (lambda (&optional (prefix "G"))
    "Give a symbol whose name is #:G and the number of the call for no argument, PREFIX and that
number for a string. The number is 1 for the first call in an interpreter and grows by one at
each call that is accepted. No call gives a name an earlier call of the same interpreter made:
when the prefix and the number give a name that was made before (a prefix x1 at the first call
and the prefix x at the eleventh give both x11), the name gains a # at its end, as many as
needed. The symbol is not uninterned as in Common Lisp: a symbol of the same name made by
intern, or written in a source when that name reads as one symbol, is the same symbol. PREFIX
must be a string; another value is an error, and it does not use a number."
    (if (stringp prefix)
        (progn
          (setq counter (+ counter 1))
          (let ((name (string-append "#:" prefix (number-to-string counter))))
            (while (member name made)
              (setq name (string-append name "#")))
            (setq made (cons name made))
            (intern name)))
        (error "gensym requires a string argument")))))

;; SPEC-437: the twelve idioms of SPEC-054 (from here)
(defun reduce (function initial list)
  "Give INITIAL folded by FUNCTION over LIST, from the left. FUNCTION is called with the value so far and
one element of LIST, for each element of LIST in its order, and what it gives is the value so far. With no
element in LIST the answer is INITIAL. FUNCTION is called as funcall calls it, and is not called when LIST holds no element. LIST must be a list:
nil is not one. A FUNCTION that is not callable, or that takes other arguments, makes the error of the
call that reaches it."
  (if (atom list)
      (error "reduce requires a function, an initial value and a list")
      (let ((so-far initial)
            (rest list))
        (while (not (null rest))
          (setq so-far (funcall function so-far (car rest)))
          (setq rest (cdr rest)))
        so-far)))

;; The place of push, pop, incf and decf is the name of a variable alone. A place of any other kind (the car
;; of a list, an element of a vector), which Common Lisp takes, is out of the scope of RFC-016 and is not built.

(defmacro push (item place)
  "Put ITEM at the head of the variable PLACE and give the new list. ITEM is evaluated once, before PLACE
is read. A variable that holds nil takes its first value: after (push 1 s) and (push 2 s), a s that held
nil holds (2 1). PLACE must be the name of a bound variable."
  (if (symbolp place)
      (let ((value (gensym)))
        \`(let ((,value ,item))
           (if (null ,place)
               (set! ,place (list ,value))
               (set! ,place (cons ,value ,place)))
           ,place))
      (error "push requires the name of a variable as its place")))

(defmacro pop (place)
  "Give the first element of the variable PLACE and make PLACE the rest of its list. PLACE is read once.
A variable that holds nil, or the empty list, gives nil and keeps its value. PLACE must be the name of a
bound variable."
  (if (symbolp place)
      (let ((value (gensym)))
        \`(let ((,value ,place))
           (if (null ,value)
               nil
               (progn (set! ,place (cdr ,value)) (car ,value)))))
      (error "pop requires the name of a variable as its place")))

(defmacro incf (&rest args)
  "Add to the variable PLACE the number DELTA, 1 when DELTA is not written, and give the new value. DELTA
is evaluated before PLACE is read. A variable that holds no number makes the error of +."
  (if (not (and (>= (length args) 1) (<= (length args) 2)))
      (error "incf takes a variable and at most one delta")
      (if (symbolp (car args))
          (let ((old (gensym)) (delta (gensym)))
            \`(let* ((,delta ,(if (null (cdr args)) 1 (car (cdr args)))) (,old ,(car args)))
               (set! ,(car args) (+ ,old ,delta))))
          (error "incf requires the name of a variable as its place"))))

(defmacro decf (&rest args)
  "Take from the variable PLACE the number DELTA, 1 when DELTA is not written, and give the new value.
DELTA is evaluated before PLACE is read. A variable that holds no number makes the error of -."
  (if (not (and (>= (length args) 1) (<= (length args) 2)))
      (error "decf takes a variable and at most one delta")
      (if (symbolp (car args))
          (let ((old (gensym)) (delta (gensym)))
            \`(let* ((,delta ,(if (null (cdr args)) 1 (car (cdr args)))) (,old ,(car args)))
               (set! ,(car args) (- ,old ,delta))))
          (error "decf requires the name of a variable as its place"))))

(defmacro case (&rest args)
  "Give what the first clause of CLAUSES whose keys hold KEY gives; nil when no clause holds KEY. The
first argument is KEY, evaluated once. Each other argument is a clause (KEYS BODY...): KEYS is a list of
values, or one value alone, none of them evaluated; a clause is chosen when one of them is equal to KEY.
The clause whose first element is t or otherwise holds every key, and is chosen when no clause before it
does; an empty clause, and a clause whose keys are the empty list, are never chosen. The BODY of the
chosen clause is evaluated and its last value is given; a clause with no BODY gives nil."
  (if (null args)
      (error "case takes a key and its clauses")
      (let ((expression (lambda (forms)
                          (if (null forms)
                              nil
                              (if (null (cdr forms))
                                  (car forms)
                                  (cons 'progn forms)))))
            (test (lambda (keys given)
                    (if (or (eq keys t) (eq keys 'otherwise))
                        t
                        (let ((chosen (list)) (each (if (listp keys) keys (list keys))))
                          (while (not (null each))
                            (setq chosen (cons (list 'equal given (list 'quote (car each))) chosen))
                            (setq each (cdr each)))
                          (if (null (cdr chosen))
                              (car chosen)
                              (cons 'or (reverse chosen)))))))
            (key (gensym))
            (built (list))
            (clauses (cdr args)))
        (while (not (null clauses))
          (if (not (listp (car clauses)))
              (error "each clause of case must be a list")
              (let ((clause (car clauses)))
                (setq built (cons (if (null clause)
                                     (list nil nil)
                                     (list (test (car clause) key) (expression (cdr clause))))
                                 built))))
          (setq clauses (cdr clauses)))
        \`(let ((,key ,(car args)))
           (cond ,@(if (null built) (list (list nil nil)) (reverse built)))))))

(defmacro ecase (&rest args)
  "Give what the first clause of CLAUSES whose keys hold KEY gives, as case does, and make an error when
no clause holds KEY. The first argument is KEY, evaluated once. Each other argument is a clause (KEYS
BODY...). A clause whose first element is t or otherwise is refused: it would hide the error. The error
names KEY and the keys of the clauses."
  (if (null args)
      (error "ecase takes a key and its clauses")
      (let ((key (gensym)) (wanted (list)) (clauses (cdr args)) (kept (list)))
        (while (not (null clauses))
          (let ((clause (car clauses)))
            (if (not (listp clause))
                (error "each clause of ecase must be a list")
                (if (or (eq (car clause) t) (eq (car clause) 'otherwise))
                    (error "ecase takes no clause of t or otherwise")
                    (progn
                      (setq wanted (append wanted (if (null clause) (list) (if (listp (car clause)) (car clause) (list (car clause))))))
                      (setq kept (cons clause kept))))))
          (setq clauses (cdr clauses)))
        \`(let ((,key ,(car args)))
           (case ,key ,@(reverse kept)
             (t (error 'ecase: ,key 'fell 'through 'the 'ecase 'expression: 'wanted 'one 'of ',wanted)))))))

(defmacro dotimes (&rest args)
  "Evaluate BODY with VAR bound to 0, 1, and so on while VAR is less than COUNT, then give RESULT, or nil
when RESULT is not written. The first argument is the list (VAR COUNT [RESULT]). COUNT is evaluated
once, before the first turn. RESULT is evaluated with VAR bound to the value it has when the loop ends.
With a COUNT of zero or less, BODY is not evaluated. BODY sees VAR and can change it: the next turn adds 1
to the value it has then, and the loop ends when that value is not less than COUNT."
  (if (or (null args) (not (listp (car args))) (< (length (car args)) 2) (> (length (car args)) 3) (not (symbolp (car (car args)))))
      (error "dotimes takes the list (VAR COUNT [RESULT]) and a body")
      (let ((limit (gensym)))
        \`(let ((,(car (car args)) 0) (,limit ,(car (cdr (car args)))))
           (while (< ,(car (car args)) ,limit)
             ,@(if (null (cdr args)) (list nil) (cdr args))
             (set! ,(car (car args)) (+ ,(car (car args)) 1)))
           ,(if (= (length (car args)) 3) (car (cdr (cdr (car args)))) nil)))))

(defmacro labels (&rest args)
  "Evaluate BODY with each NAME of BINDINGS bound to a function, and give its last value. The first
argument is a list of bindings (NAME PARAMETERS BODY...). Each function sees every NAME of the list, so
the functions can call each other; the NAMEs are bound in BODY and in these functions only. PARAMETERS
are what a lambda takes. A NAME written twice keeps its last function. A BODY of no expression gives
nil."
  (if (or (null args) (not (listp (car args))))
      (error "labels takes a list of bindings and a body")
      (let ((bindings (car args)) (made (list)) (given (list)))
        (while (not (null bindings))
          (let ((binding (car bindings)))
            (if (not (and (listp binding) (>= (length binding) 2) (symbolp (car binding)) (listp (car (cdr binding)))))
                (error "each binding of labels must be (NAME PARAMETERS BODY...)")
                (let ((body (cdr (cdr binding))))
                  (setq made (cons (list (car binding) nil) made))
                  (setq given (cons (list 'set! (car binding)
                                          (cons 'lambda (cons (car (cdr binding)) (if (null body) (list nil) body))))
                                    given)))))
          (setq bindings (cdr bindings)))
        \`(let ,(reverse made)
           ,@(reverse given)
           ,@(if (null (cdr args)) (list nil) (cdr args))))))

(defmacro flet (&rest args)
  "Evaluate BODY with each NAME of BINDINGS bound to a function, and give its last value. The first
argument is a list of bindings (NAME PARAMETERS BODY...). Each function is made before the NAMEs are
bound, so it does not see the other NAMEs of the list: a NAME called inside one of them is the one
outside this flet. PARAMETERS are what a lambda takes. A NAME written twice keeps its last function. A
BODY of no expression gives nil."
  (if (or (null args) (not (listp (car args))))
      (error "flet takes a list of bindings and a body")
      (let ((bindings (car args)) (made (list)))
        (while (not (null bindings))
          (let ((binding (car bindings)))
            (if (not (and (listp binding) (>= (length binding) 2) (symbolp (car binding)) (listp (car (cdr binding)))))
                (error "each binding of flet must be (NAME PARAMETERS BODY...)")
                (let ((body (cdr (cdr binding))))
                  (setq made (cons (list (car binding)
                                       (cons 'lambda (cons (car (cdr binding)) (if (null body) (list nil) body))))
                                 made)))))
          (setq bindings (cdr bindings)))
        \`(let ,(reverse made)
           ,@(if (null (cdr args)) (list nil) (cdr args))))))

(defmacro prog1 (&rest args)
  "Evaluate EXPRESSION and every expression after it, in their order, and give the value of EXPRESSION. It
takes at least one expression."
  (if (null args)
      (error "prog1 takes at least one expression")
      (let ((value (gensym)))
        \`(let ((,value ,(car args)))
           ,@(cdr args)
           ,value))))

(defmacro prog2 (&rest args)
  "Evaluate EXPRESSION, the expression after it and every expression after that, in their order, and give
the value of the second. It takes at least two expressions."
  (if (or (null args) (null (cdr args)))
      (error "prog2 takes at least two expressions")
      (let ((value (gensym)))
        \`(let ((,value (progn ,(car args) ,(car (cdr args)))))
           ,@(cdr (cdr args))
           ,value))))
;; SPEC-437: the twelve idioms of SPEC-054 (to here)
;; SPEC-438: the list library (from here)
;; assoc, remove, position and count compare with equal; memq compares as the builtin member does.

(defun assoc (key alist)
  "Give the first element of ALIST whose first element is equal to KEY, or nil when there is none. The
element is given as it is, with all it holds, and the elements after it are not read. An element of ALIST
that is empty, nil or the empty list, is passed over; one that is not a list makes an error. KEY is
compared with equal, which answers t when it writes KEY and the element alike: a list is equal to a list
that holds the same values at every depth, 1 to 1.0, a string or a symbol to the one written the same,
and nil is not equal to the empty list. Two lists are equal too when a string of one reads as two
elements of the other. Any two functions written in T-Lisp are equal to equal, whatever their text. Two
hashmaps are equal when they hold the same entries in the same order. ALIST must be a list: nil is not
one. It takes two arguments exactly. The primitives it calls are the
builtin ones, whatever a program defines under their names. A variable
bound under the name assoc hides the function where it is bound."
  (if (atom alist)
      (error "assoc requires a key and a list")
      (let ((index 0)
            (size (length alist))
            (entry nil)
            (found nil))
        (while (and (null found) (< index size))
          (let ((each (nth index alist)))
            (cond ((null each) (setq index (+ index 1)))
                  ((not (listp each)) (error "assoc requires each element of the list to be a list"))
                  ((equal (car each) key) (progn (setq entry each) (setq found t)))
                  (t (setq index (+ index 1))))))
        entry)))

(defun memq (x list)
  "Give a new list with the elements of LIST from the first that is X to the last, or nil when there is
none. X is compared as the builtin member compares it: a number, a string, a boolean, a symbol or nil
by what it holds (1 and 1.0 are the same number); a list, a hashmap or a function of T-Lisp only with
itself; and a function of TypeScript by its implementation, so that sort is found in a list that holds
stable-sort, where eq answers nil for the two. For two arguments memq gives what the builtin member
gives, the errors for LIST included, whatever a program defines under that name. Another number of
arguments is the arity error of a function of T-Lisp. LIST must be a list: nil is not one. A variable
bound under the name memq hides the function where it is bound."
  (member x list))

(defun remove (x list)
  "Give a new list with the elements of LIST that are not equal to X, in their order: every element equal
to X is left out. Each element of the new list is the element of LIST itself; a list among them is not
copied. X is compared with equal, which answers t when it writes X and the element alike: a list is equal
to a list that holds the same values at every depth, 1 to 1.0, a string or a symbol to the one written
the same, and nil is not equal to the empty list. Two lists are equal too when a string of one reads as
two elements of the other. Any two functions written in T-Lisp are equal to equal, whatever their text.
Two hashmaps are equal when they hold the same entries in the same order. LIST must be a list: nil is not
one. It takes two arguments exactly. The primitives it calls are the
builtin ones, whatever a program defines under their names. A variable
bound under the name remove hides the function where it is bound."
  (if (atom list)
      (error "remove requires an item and a list")
      (filter (lambda (element) (not (equal element x))) list)))

(defun position (x list)
  "Give the place of the first element of LIST that is equal to X, counting from 0, or nil when there is
none. The first element is at place 0. X is compared with equal, which answers t when it writes X and the
element alike: a list is equal to a list that holds the same values at every depth, 1 to 1.0, a string or
a symbol to the one written the same, and nil is not equal to the empty list. Two lists are equal too
when a string of one reads as two elements of the other. Any two functions written in T-Lisp are equal to
equal, whatever their text. Two hashmaps are equal when they hold the same entries in the same order.
LIST must be a list: nil is not one. It takes two arguments exactly. The primitives it calls are the
builtin ones, whatever a program defines under their names. A variable
bound under the name position hides the function where it is bound."
  (if (atom list)
      (error "position requires an item and a list")
      (let ((index 0)
            (size (length list))
            (place nil))
        (while (and (null place) (< index size))
          (if (equal (nth index list) x)
              (setq place index)
              (setq index (+ index 1))))
        place)))

(defun count (x list)
  "Give the number of the elements of LIST that are equal to X: 0 when there is none. X is compared with
equal, which answers t when it writes X and the element alike: a list is equal to a list that holds the
same values at every depth, 1 to 1.0, a string or a symbol to the one written the same, and nil is not
equal to the empty list. Two lists are equal too when a string of one reads as two elements of the
other. Any two functions written in T-Lisp are equal to equal, whatever their text. Two hashmaps are
equal when they hold the same entries in the same order. LIST must be a list: nil is not one. It takes
two arguments exactly. The primitives it calls are the
builtin ones, whatever a program defines under their names. A variable
bound under the name count hides the function where it is bound."
  (if (atom list)
      (error "count requires an item and a list")
      (length (filter (lambda (element) (equal element x)) list))))

(defun copy-list (list)
  "Give a new list with the elements of LIST in their order. Each element is the element of LIST itself; a
list among them is not copied. LIST must be a list: nil is not one. It takes one argument exactly. The
primitives it calls are the builtin ones, whatever a program defines under their names. A variable
bound under the name copy-list hides the function where it is bound."
  (if (atom list)
      (error "copy-list requires a list")
      (append list '())))
;; SPEC-438: the list library (to here)
`;

/**
 * Evaluate an embedded text of T-Lisp in the environment of the BUILTINS of the interpreter.
 * @param interpreter - The interpreter whose environment of the builtins receives the names
 * @param name - The name of the text: the definitions made in the text have their source at `<embedded:name>`,
 *   and the error thrown when it does not evaluate begins with the name
 * @param source - The text
 * @throws An error that names the text when it does not evaluate
 */
export function loadEmbeddedTlisp(interpreter: TLispInterpreterImpl, name: string, source: string): void {
  const revision = createSourceRevision({ module: name, origin: "embedded", location: `<embedded:${name}>` }, source);
  const result = interpreter.execute(source, interpreter.builtinsEnv, revision);
  if (Either.isLeft(result)) throw new Error(`${name}: ${result.left.message}`);
}

/**
 * Load the library of T-Lisp into the environment of the builtins of the interpreter.
 * @param interpreter - The interpreter of either profile
 * @throws An error that names the library when its text does not evaluate
 */
export function loadTlispLibrary(interpreter: TLispInterpreterImpl): void {
  loadEmbeddedTlisp(interpreter, "tlisp-library", TLISP_LIBRARY_SOURCE);
}
