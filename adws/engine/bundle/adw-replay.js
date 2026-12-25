// @bun
// bundle/adw-replay.js — made by adws/engine/build.sh with purs 0.15.16 and package set 82.0.1. Do not edit it.
// output/Data.Ordering/index.js
var LT = /* @__PURE__ */ function() {
  function LT2() {}
  LT2.value = new LT2;
  return LT2;
}();
var GT = /* @__PURE__ */ function() {
  function GT2() {}
  GT2.value = new GT2;
  return GT2;
}();
var EQ = /* @__PURE__ */ function() {
  function EQ2() {}
  EQ2.value = new EQ2;
  return EQ2;
}();
var eqOrdering = {
  eq: function(v) {
    return function(v1) {
      if (v instanceof LT && v1 instanceof LT) {
        return true;
      }
      if (v instanceof GT && v1 instanceof GT) {
        return true;
      }
      if (v instanceof EQ && v1 instanceof EQ) {
        return true;
      }
      return false;
    };
  }
};

// output/ADW.Workflow/index.js
var Met = /* @__PURE__ */ function() {
  function Met2() {}
  Met2.value = new Met2;
  return Met2;
}();
var NotMet = /* @__PURE__ */ function() {
  function NotMet2() {}
  NotMet2.value = new NotMet2;
  return NotMet2;
}();
var NotChecked = /* @__PURE__ */ function() {
  function NotChecked2() {}
  NotChecked2.value = new NotChecked2;
  return NotChecked2;
}();
var NotJudged = /* @__PURE__ */ function() {
  function NotJudged2() {}
  NotJudged2.value = new NotJudged2;
  return NotJudged2;
}();
var PlanOnly = /* @__PURE__ */ function() {
  function PlanOnly2() {}
  PlanOnly2.value = new PlanOnly2;
  return PlanOnly2;
}();
var PlanReviewBuild = /* @__PURE__ */ function() {
  function PlanReviewBuild2() {}
  PlanReviewBuild2.value = new PlanReviewBuild2;
  return PlanReviewBuild2;
}();
var FullGraded = /* @__PURE__ */ function() {
  function FullGraded2() {}
  FullGraded2.value = new FullGraded2;
  return FullGraded2;
}();
var Passed = /* @__PURE__ */ function() {
  function Passed2() {}
  Passed2.value = new Passed2;
  return Passed2;
}();
var Failed = /* @__PURE__ */ function() {
  function Failed2() {}
  Failed2.value = new Failed2;
  return Failed2;
}();
var Unknown = /* @__PURE__ */ function() {
  function Unknown2(value0) {
    this.value0 = value0;
  }
  Unknown2.create = function(value0) {
    return new Unknown2(value0);
  };
  return Unknown2;
}();
var FocusedTests = /* @__PURE__ */ function() {
  function FocusedTests2() {}
  FocusedTests2.value = new FocusedTests2;
  return FocusedTests2;
}();
var Typecheck = /* @__PURE__ */ function() {
  function Typecheck2() {}
  Typecheck2.value = new Typecheck2;
  return Typecheck2;
}();
var UnitSuite = /* @__PURE__ */ function() {
  function UnitSuite2() {}
  UnitSuite2.value = new UnitSuite2;
  return UnitSuite2;
}();
var E2eSweep = /* @__PURE__ */ function() {
  function E2eSweep2() {}
  E2eSweep2.value = new E2eSweep2;
  return E2eSweep2;
}();
var BaselineSuite = /* @__PURE__ */ function() {
  function BaselineSuite2() {}
  BaselineSuite2.value = new BaselineSuite2;
  return BaselineSuite2;
}();
var FirstCandidate = /* @__PURE__ */ function() {
  function FirstCandidate2() {}
  FirstCandidate2.value = new FirstCandidate2;
  return FirstCandidate2;
}();
var SourceChanged = /* @__PURE__ */ function() {
  function SourceChanged2() {}
  SourceChanged2.value = new SourceChanged2;
  return SourceChanged2;
}();
var TestsChanged = /* @__PURE__ */ function() {
  function TestsChanged2() {}
  TestsChanged2.value = new TestsChanged2;
  return TestsChanged2;
}();
var ProseChanged = /* @__PURE__ */ function() {
  function ProseChanged2() {}
  ProseChanged2.value = new ProseChanged2;
  return ProseChanged2;
}();
var verdictName = function(v) {
  if (v instanceof Met) {
    return "MET";
  }
  if (v instanceof NotMet) {
    return "NOT MET";
  }
  if (v instanceof NotChecked) {
    return "NOT CHECKED";
  }
  if (v instanceof NotJudged) {
    return "not judged";
  }
  throw new Error("Failed pattern match at ADW.Workflow (line 78, column 1 - line 78, column 33): " + [v.constructor.name]);
};
var variantName = function(v) {
  if (v instanceof PlanOnly) {
    return "plan-only";
  }
  if (v instanceof PlanReviewBuild) {
    return "plan-review-build";
  }
  if (v instanceof FullGraded) {
    return "full-graded";
  }
  throw new Error("Failed pattern match at ADW.Workflow (line 52, column 1 - line 52, column 33): " + [v.constructor.name]);
};
var outcomeName = function(v) {
  if (v instanceof Passed) {
    return "passed";
  }
  if (v instanceof Failed) {
    return "failed";
  }
  if (v instanceof Unknown) {
    return "unknown";
  }
  throw new Error("Failed pattern match at ADW.Workflow (line 64, column 1 - line 64, column 38): " + [v.constructor.name]);
};
var isFullCheck = function(v) {
  if (v instanceof UnitSuite) {
    return true;
  }
  if (v instanceof E2eSweep) {
    return true;
  }
  return false;
};
var eqVerdict = {
  eq: function(x) {
    return function(y) {
      if (x instanceof Met && y instanceof Met) {
        return true;
      }
      if (x instanceof NotMet && y instanceof NotMet) {
        return true;
      }
      if (x instanceof NotChecked && y instanceof NotChecked) {
        return true;
      }
      if (x instanceof NotJudged && y instanceof NotJudged) {
        return true;
      }
      return false;
    };
  }
};
var eqCheckKind = {
  eq: function(x) {
    return function(y) {
      if (x instanceof FocusedTests && y instanceof FocusedTests) {
        return true;
      }
      if (x instanceof Typecheck && y instanceof Typecheck) {
        return true;
      }
      if (x instanceof UnitSuite && y instanceof UnitSuite) {
        return true;
      }
      if (x instanceof E2eSweep && y instanceof E2eSweep) {
        return true;
      }
      if (x instanceof BaselineSuite && y instanceof BaselineSuite) {
        return true;
      }
      return false;
    };
  }
};
var eqCandidateChange = {
  eq: function(x) {
    return function(y) {
      if (x instanceof FirstCandidate && y instanceof FirstCandidate) {
        return true;
      }
      if (x instanceof SourceChanged && y instanceof SourceChanged) {
        return true;
      }
      if (x instanceof TestsChanged && y instanceof TestsChanged) {
        return true;
      }
      if (x instanceof ProseChanged && y instanceof ProseChanged) {
        return true;
      }
      return false;
    };
  }
};
var checkName = function(v) {
  if (v instanceof FocusedTests) {
    return "focused-tests";
  }
  if (v instanceof Typecheck) {
    return "typecheck";
  }
  if (v instanceof UnitSuite) {
    return "unit-suite";
  }
  if (v instanceof E2eSweep) {
    return "e2e-sweep";
  }
  if (v instanceof BaselineSuite) {
    return "baseline-suite";
  }
  throw new Error("Failed pattern match at ADW.Workflow (line 57, column 1 - line 57, column 33): " + [v.constructor.name]);
};
var changeName = function(v) {
  if (v instanceof FirstCandidate) {
    return "first candidate";
  }
  if (v instanceof SourceChanged) {
    return "source changed";
  }
  if (v instanceof TestsChanged) {
    return "tests changed";
  }
  if (v instanceof ProseChanged) {
    return "prose changed";
  }
  throw new Error("Failed pattern match at ADW.Workflow (line 69, column 1 - line 69, column 40): " + [v.constructor.name]);
};

// output/Data.Array/foreign.js
var replicateFill = function(count, value) {
  if (count < 1) {
    return [];
  }
  var result = new Array(count);
  return result.fill(value);
};
var replicatePolyfill = function(count, value) {
  var result = [];
  var n = 0;
  for (var i = 0;i < count; i++) {
    result[n++] = value;
  }
  return result;
};
var replicateImpl = typeof Array.prototype.fill === "function" ? replicateFill : replicatePolyfill;
var fromFoldableImpl = function() {
  function Cons(head, tail) {
    this.head = head;
    this.tail = tail;
  }
  var emptyList = {};
  function curryCons(head) {
    return function(tail) {
      return new Cons(head, tail);
    };
  }
  function listToArray(list) {
    var result = [];
    var count = 0;
    var xs = list;
    while (xs !== emptyList) {
      result[count++] = xs.head;
      xs = xs.tail;
    }
    return result;
  }
  return function(foldr, xs) {
    return listToArray(foldr(curryCons)(emptyList)(xs));
  };
}();
var length = function(xs) {
  return xs.length;
};
var unconsImpl = function(empty, next, xs) {
  return xs.length === 0 ? empty({}) : next(xs[0])(xs.slice(1));
};
var indexImpl = function(just, nothing, xs, i) {
  return i < 0 || i >= xs.length ? nothing : just(xs[i]);
};
var findIndexImpl = function(just, nothing, f, xs) {
  for (var i = 0, l = xs.length;i < l; i++) {
    if (f(xs[i]))
      return just(i);
  }
  return nothing;
};
var reverse = function(l) {
  return l.slice().reverse();
};
var concat = function(xss) {
  if (xss.length <= 1e4) {
    return Array.prototype.concat.apply([], xss);
  }
  var result = [];
  for (var i = 0, l = xss.length;i < l; i++) {
    var xs = xss[i];
    for (var j = 0, m = xs.length;j < m; j++) {
      result.push(xs[j]);
    }
  }
  return result;
};
var filterImpl = function(f, xs) {
  return xs.filter(f);
};
var sortByImpl = function() {
  function mergeFromTo(compare, fromOrdering, xs1, xs2, from, to) {
    var mid;
    var i;
    var j;
    var k;
    var x;
    var y;
    var c;
    mid = from + (to - from >> 1);
    if (mid - from > 1)
      mergeFromTo(compare, fromOrdering, xs2, xs1, from, mid);
    if (to - mid > 1)
      mergeFromTo(compare, fromOrdering, xs2, xs1, mid, to);
    i = from;
    j = mid;
    k = from;
    while (i < mid && j < to) {
      x = xs2[i];
      y = xs2[j];
      c = fromOrdering(compare(x)(y));
      if (c > 0) {
        xs1[k++] = y;
        ++j;
      } else {
        xs1[k++] = x;
        ++i;
      }
    }
    while (i < mid) {
      xs1[k++] = xs2[i++];
    }
    while (j < to) {
      xs1[k++] = xs2[j++];
    }
  }
  return function(compare, fromOrdering, xs) {
    var out;
    if (xs.length < 2)
      return xs;
    out = xs.slice(0);
    mergeFromTo(compare, fromOrdering, out, xs.slice(0), 0, xs.length);
    return out;
  };
}();
var sliceImpl = function(s, e, l) {
  return l.slice(s, e);
};
var anyImpl = function(p, xs) {
  var len = xs.length;
  for (var i = 0;i < len; i++) {
    if (p(xs[i]))
      return true;
  }
  return false;
};
var allImpl = function(p, xs) {
  var len = xs.length;
  for (var i = 0;i < len; i++) {
    if (!p(xs[i]))
      return false;
  }
  return true;
};
var unsafeIndexImpl = function(xs, n) {
  return xs[n];
};

// output/Data.Functor/foreign.js
var arrayMap = function(f) {
  return function(arr) {
    var l = arr.length;
    var result = new Array(l);
    for (var i = 0;i < l; i++) {
      result[i] = f(arr[i]);
    }
    return result;
  };
};

// output/Control.Semigroupoid/index.js
var semigroupoidFn = {
  compose: function(f) {
    return function(g) {
      return function(x) {
        return f(g(x));
      };
    };
  }
};

// output/Control.Category/index.js
var identity = function(dict) {
  return dict.identity;
};
var categoryFn = {
  identity: function(x) {
    return x;
  },
  Semigroupoid0: function() {
    return semigroupoidFn;
  }
};

// output/Data.Boolean/index.js
var otherwise = true;
// output/Data.Function/index.js
var flip = function(f) {
  return function(b) {
    return function(a) {
      return f(a)(b);
    };
  };
};
var $$const = function(a) {
  return function(v) {
    return a;
  };
};

// output/Data.Unit/foreign.js
var unit = undefined;
// output/Data.Functor/index.js
var map = function(dict) {
  return dict.map;
};
var $$void = function(dictFunctor) {
  return map(dictFunctor)($$const(unit));
};
var voidLeft = function(dictFunctor) {
  var map1 = map(dictFunctor);
  return function(f) {
    return function(x) {
      return map1($$const(x))(f);
    };
  };
};
var functorArray = {
  map: arrayMap
};

// output/Data.Semigroup/foreign.js
var concatArray = function(xs) {
  return function(ys) {
    if (xs.length === 0)
      return ys;
    if (ys.length === 0)
      return xs;
    return xs.concat(ys);
  };
};
// output/Data.Semigroup/index.js
var semigroupArray = {
  append: concatArray
};
var append = function(dict) {
  return dict.append;
};
// output/Control.Apply/foreign.js
var arrayApply = function(fs) {
  return function(xs) {
    var l = fs.length;
    var k = xs.length;
    var result = new Array(l * k);
    var n = 0;
    for (var i = 0;i < l; i++) {
      var f = fs[i];
      for (var j = 0;j < k; j++) {
        result[n++] = f(xs[j]);
      }
    }
    return result;
  };
};
// output/Control.Apply/index.js
var applyArray = {
  apply: arrayApply,
  Functor0: function() {
    return functorArray;
  }
};
var apply = function(dict) {
  return dict.apply;
};

// output/Control.Applicative/index.js
var pure = function(dict) {
  return dict.pure;
};
var when = function(dictApplicative) {
  var pure1 = pure(dictApplicative);
  return function(v) {
    return function(v1) {
      if (v) {
        return v1;
      }
      if (!v) {
        return pure1(unit);
      }
      throw new Error("Failed pattern match at Control.Applicative (line 62, column 1 - line 62, column 63): " + [v.constructor.name, v1.constructor.name]);
    };
  };
};
var liftA1 = function(dictApplicative) {
  var apply2 = apply(dictApplicative.Apply0());
  var pure1 = pure(dictApplicative);
  return function(f) {
    return function(a) {
      return apply2(pure1(f))(a);
    };
  };
};

// output/Control.Bind/foreign.js
var arrayBind = typeof Array.prototype.flatMap === "function" ? function(arr) {
  return function(f) {
    return arr.flatMap(f);
  };
} : function(arr) {
  return function(f) {
    var result = [];
    var l = arr.length;
    for (var i = 0;i < l; i++) {
      var xs = f(arr[i]);
      var k = xs.length;
      for (var j = 0;j < k; j++) {
        result.push(xs[j]);
      }
    }
    return result;
  };
};
// output/Control.Bind/index.js
var bindArray = {
  bind: arrayBind,
  Apply0: function() {
    return applyArray;
  }
};
var bind = function(dict) {
  return dict.bind;
};
// output/Control.Monad/index.js
var ap = function(dictMonad) {
  var bind2 = bind(dictMonad.Bind1());
  var pure2 = pure(dictMonad.Applicative0());
  return function(f) {
    return function(a) {
      return bind2(f)(function(f$prime) {
        return bind2(a)(function(a$prime) {
          return pure2(f$prime(a$prime));
        });
      });
    };
  };
};

// output/Data.Bounded/foreign.js
var topInt = 2147483647;
var bottomInt = -2147483648;
var topChar = String.fromCharCode(65535);
var bottomChar = String.fromCharCode(0);
var topNumber = Number.POSITIVE_INFINITY;
var bottomNumber = Number.NEGATIVE_INFINITY;

// output/Data.Ord/foreign.js
var unsafeCompareImpl = function(lt) {
  return function(eq) {
    return function(gt) {
      return function(x) {
        return function(y) {
          return x < y ? lt : x === y ? eq : gt;
        };
      };
    };
  };
};
var ordIntImpl = unsafeCompareImpl;
var ordNumberImpl = unsafeCompareImpl;
var ordCharImpl = unsafeCompareImpl;

// output/Data.Eq/foreign.js
var refEq = function(r1) {
  return function(r2) {
    return r1 === r2;
  };
};
var eqBooleanImpl = refEq;
var eqIntImpl = refEq;
var eqNumberImpl = refEq;
var eqCharImpl = refEq;
var eqStringImpl = refEq;

// output/Data.Eq/index.js
var eqString = {
  eq: eqStringImpl
};
var eqNumber = {
  eq: eqNumberImpl
};
var eqInt = {
  eq: eqIntImpl
};
var eqChar = {
  eq: eqCharImpl
};
var eqBoolean = {
  eq: eqBooleanImpl
};
var eq = function(dict) {
  return dict.eq;
};
var eq2 = /* @__PURE__ */ eq(eqBoolean);
var notEq = function(dictEq) {
  var eq3 = eq(dictEq);
  return function(x) {
    return function(y) {
      return eq2(eq3(x)(y))(false);
    };
  };
};

// output/Data.Semiring/foreign.js
var numAdd = function(n1) {
  return function(n2) {
    return n1 + n2;
  };
};
var numMul = function(n1) {
  return function(n2) {
    return n1 * n2;
  };
};

// output/Data.Semiring/index.js
var zero = function(dict) {
  return dict.zero;
};
var semiringNumber = {
  add: numAdd,
  zero: 0,
  mul: numMul,
  one: 1
};
var add = function(dict) {
  return dict.add;
};
// output/Data.Ord/index.js
var ordNumber = /* @__PURE__ */ function() {
  return {
    compare: ordNumberImpl(LT.value)(EQ.value)(GT.value),
    Eq0: function() {
      return eqNumber;
    }
  };
}();
var ordInt = /* @__PURE__ */ function() {
  return {
    compare: ordIntImpl(LT.value)(EQ.value)(GT.value),
    Eq0: function() {
      return eqInt;
    }
  };
}();
var ordChar = /* @__PURE__ */ function() {
  return {
    compare: ordCharImpl(LT.value)(EQ.value)(GT.value),
    Eq0: function() {
      return eqChar;
    }
  };
}();
var compare = function(dict) {
  return dict.compare;
};
var comparing = function(dictOrd) {
  var compare3 = compare(dictOrd);
  return function(f) {
    return function(x) {
      return function(y) {
        return compare3(f(x))(f(y));
      };
    };
  };
};
// output/Data.Bounded/index.js
var top = function(dict) {
  return dict.top;
};
var boundedInt = {
  top: topInt,
  bottom: bottomInt,
  Ord0: function() {
    return ordInt;
  }
};
var boundedChar = {
  top: topChar,
  bottom: bottomChar,
  Ord0: function() {
    return ordChar;
  }
};
var bottom = function(dict) {
  return dict.bottom;
};

// output/Data.Show/foreign.js
var showIntImpl = function(n) {
  return n.toString();
};
var showNumberImpl = function(n) {
  var str = n.toString();
  return isNaN(str + ".0") ? str : str + ".0";
};

// output/Data.Show/index.js
var showNumber = {
  show: showNumberImpl
};
var showInt = {
  show: showIntImpl
};
var show = function(dict) {
  return dict.show;
};

// output/Data.Maybe/index.js
var identity2 = /* @__PURE__ */ identity(categoryFn);
var Nothing = /* @__PURE__ */ function() {
  function Nothing2() {}
  Nothing2.value = new Nothing2;
  return Nothing2;
}();
var Just = /* @__PURE__ */ function() {
  function Just2(value0) {
    this.value0 = value0;
  }
  Just2.create = function(value0) {
    return new Just2(value0);
  };
  return Just2;
}();
var maybe = function(v) {
  return function(v1) {
    return function(v2) {
      if (v2 instanceof Nothing) {
        return v;
      }
      if (v2 instanceof Just) {
        return v1(v2.value0);
      }
      throw new Error("Failed pattern match at Data.Maybe (line 238, column 1 - line 238, column 51): " + [v.constructor.name, v1.constructor.name, v2.constructor.name]);
    };
  };
};
var isNothing = /* @__PURE__ */ maybe(true)(/* @__PURE__ */ $$const(false));
var isJust = /* @__PURE__ */ maybe(false)(/* @__PURE__ */ $$const(true));
var functorMaybe = {
  map: function(v) {
    return function(v1) {
      if (v1 instanceof Just) {
        return new Just(v(v1.value0));
      }
      return Nothing.value;
    };
  }
};
var map2 = /* @__PURE__ */ map(functorMaybe);
var fromMaybe = function(a) {
  return maybe(a)(identity2);
};
var fromJust = function() {
  return function(v) {
    if (v instanceof Just) {
      return v.value0;
    }
    throw new Error("Failed pattern match at Data.Maybe (line 289, column 1 - line 289, column 46): " + [v.constructor.name]);
  };
};
var eqMaybe = function(dictEq) {
  var eq3 = eq(dictEq);
  return {
    eq: function(x) {
      return function(y) {
        if (x instanceof Nothing && y instanceof Nothing) {
          return true;
        }
        if (x instanceof Just && y instanceof Just) {
          return eq3(x.value0)(y.value0);
        }
        return false;
      };
    }
  };
};
var applyMaybe = {
  apply: function(v) {
    return function(v1) {
      if (v instanceof Just) {
        return map2(v.value0)(v1);
      }
      if (v instanceof Nothing) {
        return Nothing.value;
      }
      throw new Error("Failed pattern match at Data.Maybe (line 66, column 1 - line 68, column 28): " + [v.constructor.name, v1.constructor.name]);
    };
  },
  Functor0: function() {
    return functorMaybe;
  }
};
var bindMaybe = {
  bind: function(v) {
    return function(v1) {
      if (v instanceof Just) {
        return v1(v.value0);
      }
      if (v instanceof Nothing) {
        return Nothing.value;
      }
      throw new Error("Failed pattern match at Data.Maybe (line 124, column 1 - line 126, column 27): " + [v.constructor.name, v1.constructor.name]);
    };
  },
  Apply0: function() {
    return applyMaybe;
  }
};

// output/Data.Either/index.js
var Left = /* @__PURE__ */ function() {
  function Left2(value0) {
    this.value0 = value0;
  }
  Left2.create = function(value0) {
    return new Left2(value0);
  };
  return Left2;
}();
var Right = /* @__PURE__ */ function() {
  function Right2(value0) {
    this.value0 = value0;
  }
  Right2.create = function(value0) {
    return new Right2(value0);
  };
  return Right2;
}();
var note = function(a) {
  return maybe(new Left(a))(Right.create);
};
var functorEither = {
  map: function(f) {
    return function(m) {
      if (m instanceof Left) {
        return new Left(m.value0);
      }
      if (m instanceof Right) {
        return new Right(f(m.value0));
      }
      throw new Error("Failed pattern match at Data.Either (line 0, column 0 - line 0, column 0): " + [m.constructor.name]);
    };
  }
};
var map3 = /* @__PURE__ */ map(functorEither);
var either = function(v) {
  return function(v1) {
    return function(v2) {
      if (v2 instanceof Left) {
        return v(v2.value0);
      }
      if (v2 instanceof Right) {
        return v1(v2.value0);
      }
      throw new Error("Failed pattern match at Data.Either (line 208, column 1 - line 208, column 64): " + [v.constructor.name, v1.constructor.name, v2.constructor.name]);
    };
  };
};
var applyEither = {
  apply: function(v) {
    return function(v1) {
      if (v instanceof Left) {
        return new Left(v.value0);
      }
      if (v instanceof Right) {
        return map3(v.value0)(v1);
      }
      throw new Error("Failed pattern match at Data.Either (line 70, column 1 - line 72, column 30): " + [v.constructor.name, v1.constructor.name]);
    };
  },
  Functor0: function() {
    return functorEither;
  }
};
var bindEither = {
  bind: /* @__PURE__ */ either(function(e) {
    return function(v) {
      return new Left(e);
    };
  })(function(a) {
    return function(f) {
      return f(a);
    };
  }),
  Apply0: function() {
    return applyEither;
  }
};
var applicativeEither = /* @__PURE__ */ function() {
  return {
    pure: Right.create,
    Apply0: function() {
      return applyEither;
    }
  };
}();
// output/Data.Monoid/index.js
var mempty = function(dict) {
  return dict.mempty;
};

// output/Effect/foreign.js
var pureE = function(a) {
  return function() {
    return a;
  };
};
var bindE = function(a) {
  return function(f) {
    return function() {
      return f(a())();
    };
  };
};

// output/Effect/index.js
var $runtime_lazy = function(name, moduleName, init) {
  var state = 0;
  var val;
  return function(lineNumber) {
    if (state === 2)
      return val;
    if (state === 1)
      throw new ReferenceError(name + " was needed before it finished initializing (module " + moduleName + ", line " + lineNumber + ")", moduleName, lineNumber);
    state = 1;
    val = init();
    state = 2;
    return val;
  };
};
var monadEffect = {
  Applicative0: function() {
    return applicativeEffect;
  },
  Bind1: function() {
    return bindEffect;
  }
};
var bindEffect = {
  bind: bindE,
  Apply0: function() {
    return $lazy_applyEffect(0);
  }
};
var applicativeEffect = {
  pure: pureE,
  Apply0: function() {
    return $lazy_applyEffect(0);
  }
};
var $lazy_functorEffect = /* @__PURE__ */ $runtime_lazy("functorEffect", "Effect", function() {
  return {
    map: liftA1(applicativeEffect)
  };
});
var $lazy_applyEffect = /* @__PURE__ */ $runtime_lazy("applyEffect", "Effect", function() {
  return {
    apply: ap(monadEffect),
    Functor0: function() {
      return $lazy_functorEffect(0);
    }
  };
});
var functorEffect = /* @__PURE__ */ $lazy_functorEffect(23);
// output/Control.Monad.ST.Internal/foreign.js
var map_ = function(f) {
  return function(a) {
    return function() {
      return f(a());
    };
  };
};
var pure_ = function(a) {
  return function() {
    return a;
  };
};
var bind_ = function(a) {
  return function(f) {
    return function() {
      return f(a())();
    };
  };
};
var foreach = function(as) {
  return function(f) {
    return function() {
      for (var i = 0, l = as.length;i < l; i++) {
        f(as[i])();
      }
    };
  };
};

// output/Control.Monad.ST.Internal/index.js
var $runtime_lazy2 = function(name, moduleName, init) {
  var state = 0;
  var val;
  return function(lineNumber) {
    if (state === 2)
      return val;
    if (state === 1)
      throw new ReferenceError(name + " was needed before it finished initializing (module " + moduleName + ", line " + lineNumber + ")", moduleName, lineNumber);
    state = 1;
    val = init();
    state = 2;
    return val;
  };
};
var functorST = {
  map: map_
};
var monadST = {
  Applicative0: function() {
    return applicativeST;
  },
  Bind1: function() {
    return bindST;
  }
};
var bindST = {
  bind: bind_,
  Apply0: function() {
    return $lazy_applyST(0);
  }
};
var applicativeST = {
  pure: pure_,
  Apply0: function() {
    return $lazy_applyST(0);
  }
};
var $lazy_applyST = /* @__PURE__ */ $runtime_lazy2("applyST", "Control.Monad.ST.Internal", function() {
  return {
    apply: ap(monadST),
    Functor0: function() {
      return functorST;
    }
  };
});

// output/Data.Array.ST/foreign.js
function unsafeFreezeThawImpl(xs) {
  return xs;
}
var unsafeFreezeImpl = unsafeFreezeThawImpl;
var unsafeThawImpl = unsafeFreezeThawImpl;
var sortByImpl2 = function() {
  function mergeFromTo(compare2, fromOrdering, xs1, xs2, from, to) {
    var mid;
    var i;
    var j;
    var k;
    var x;
    var y;
    var c;
    mid = from + (to - from >> 1);
    if (mid - from > 1)
      mergeFromTo(compare2, fromOrdering, xs2, xs1, from, mid);
    if (to - mid > 1)
      mergeFromTo(compare2, fromOrdering, xs2, xs1, mid, to);
    i = from;
    j = mid;
    k = from;
    while (i < mid && j < to) {
      x = xs2[i];
      y = xs2[j];
      c = fromOrdering(compare2(x)(y));
      if (c > 0) {
        xs1[k++] = y;
        ++j;
      } else {
        xs1[k++] = x;
        ++i;
      }
    }
    while (i < mid) {
      xs1[k++] = xs2[i++];
    }
    while (j < to) {
      xs1[k++] = xs2[j++];
    }
  }
  return function(compare2, fromOrdering, xs) {
    if (xs.length < 2)
      return xs;
    mergeFromTo(compare2, fromOrdering, xs, xs.slice(0), 0, xs.length);
    return xs;
  };
}();
var pushImpl = function(a, xs) {
  return xs.push(a);
};

// output/Control.Monad.ST.Uncurried/foreign.js
var runSTFn1 = function runSTFn12(fn) {
  return function(a) {
    return function() {
      return fn(a);
    };
  };
};
var runSTFn2 = function runSTFn22(fn) {
  return function(a) {
    return function(b) {
      return function() {
        return fn(a, b);
      };
    };
  };
};
// output/Data.Array.ST/index.js
var unsafeThaw = /* @__PURE__ */ runSTFn1(unsafeThawImpl);
var unsafeFreeze = /* @__PURE__ */ runSTFn1(unsafeFreezeImpl);
var push = /* @__PURE__ */ runSTFn2(pushImpl);

// output/Data.Foldable/foreign.js
var foldrArray = function(f) {
  return function(init) {
    return function(xs) {
      var acc = init;
      var len = xs.length;
      for (var i = len - 1;i >= 0; i--) {
        acc = f(xs[i])(acc);
      }
      return acc;
    };
  };
};
var foldlArray = function(f) {
  return function(init) {
    return function(xs) {
      var acc = init;
      var len = xs.length;
      for (var i = 0;i < len; i++) {
        acc = f(acc)(xs[i]);
      }
      return acc;
    };
  };
};
// output/Data.Tuple/index.js
var Tuple = /* @__PURE__ */ function() {
  function Tuple2(value0, value1) {
    this.value0 = value0;
    this.value1 = value1;
  }
  Tuple2.create = function(value0) {
    return function(value1) {
      return new Tuple2(value0, value1);
    };
  };
  return Tuple2;
}();
var snd = function(v) {
  return v.value1;
};
var fst = function(v) {
  return v.value0;
};

// output/Unsafe.Coerce/foreign.js
var unsafeCoerce2 = function(x) {
  return x;
};
// output/Data.Foldable/index.js
var foldr = function(dict) {
  return dict.foldr;
};
var foldl = function(dict) {
  return dict.foldl;
};
var sum = function(dictFoldable) {
  var foldl3 = foldl(dictFoldable);
  return function(dictSemiring) {
    return foldl3(add(dictSemiring))(zero(dictSemiring));
  };
};
var foldMapDefaultR = function(dictFoldable) {
  var foldr3 = foldr(dictFoldable);
  return function(dictMonoid) {
    var append2 = append(dictMonoid.Semigroup0());
    var mempty2 = mempty(dictMonoid);
    return function(f) {
      return foldr3(function(x) {
        return function(acc) {
          return append2(f(x))(acc);
        };
      })(mempty2);
    };
  };
};
var foldableArray = {
  foldr: foldrArray,
  foldl: foldlArray,
  foldMap: function(dictMonoid) {
    return foldMapDefaultR(foldableArray)(dictMonoid);
  }
};

// output/Data.Function.Uncurried/foreign.js
var runFn2 = function(fn) {
  return function(a) {
    return function(b) {
      return fn(a, b);
    };
  };
};
var runFn3 = function(fn) {
  return function(a) {
    return function(b) {
      return function(c) {
        return fn(a, b, c);
      };
    };
  };
};
var runFn4 = function(fn) {
  return function(a) {
    return function(b) {
      return function(c) {
        return function(d) {
          return fn(a, b, c, d);
        };
      };
    };
  };
};
// output/Data.FunctorWithIndex/foreign.js
var mapWithIndexArray = function(f) {
  return function(xs) {
    var l = xs.length;
    var result = Array(l);
    for (var i = 0;i < l; i++) {
      result[i] = f(i)(xs[i]);
    }
    return result;
  };
};

// output/Data.FunctorWithIndex/index.js
var mapWithIndex = function(dict) {
  return dict.mapWithIndex;
};
var functorWithIndexArray = {
  mapWithIndex: mapWithIndexArray,
  Functor0: function() {
    return functorArray;
  }
};

// output/Data.Traversable/foreign.js
var traverseArrayImpl = function() {
  function array1(a) {
    return [a];
  }
  function array2(a) {
    return function(b) {
      return [a, b];
    };
  }
  function array3(a) {
    return function(b) {
      return function(c) {
        return [a, b, c];
      };
    };
  }
  function concat2(xs) {
    return function(ys) {
      return xs.concat(ys);
    };
  }
  return function(apply2) {
    return function(map4) {
      return function(pure2) {
        return function(f) {
          return function(array) {
            function go(bot, top2) {
              switch (top2 - bot) {
                case 0:
                  return pure2([]);
                case 1:
                  return map4(array1)(f(array[bot]));
                case 2:
                  return apply2(map4(array2)(f(array[bot])))(f(array[bot + 1]));
                case 3:
                  return apply2(apply2(map4(array3)(f(array[bot])))(f(array[bot + 1])))(f(array[bot + 2]));
                default:
                  var pivot = bot + Math.floor((top2 - bot) / 4) * 2;
                  return apply2(map4(concat2)(go(bot, pivot)))(go(pivot, top2));
              }
            }
            return go(0, array.length);
          };
        };
      };
    };
  };
}();

// output/Data.Traversable/index.js
var identity3 = /* @__PURE__ */ identity(categoryFn);
var traverse = function(dict) {
  return dict.traverse;
};
var sequenceDefault = function(dictTraversable) {
  var traverse2 = traverse(dictTraversable);
  return function(dictApplicative) {
    return traverse2(dictApplicative)(identity3);
  };
};
var traversableArray = {
  traverse: function(dictApplicative) {
    var Apply0 = dictApplicative.Apply0();
    return traverseArrayImpl(apply(Apply0))(map(Apply0.Functor0()))(pure(dictApplicative));
  },
  sequence: function(dictApplicative) {
    return sequenceDefault(traversableArray)(dictApplicative);
  },
  Functor0: function() {
    return functorArray;
  },
  Foldable1: function() {
    return foldableArray;
  }
};

// output/Data.Unfoldable/foreign.js
var unfoldrArrayImpl = function(isNothing2) {
  return function(fromJust2) {
    return function(fst2) {
      return function(snd2) {
        return function(f) {
          return function(b) {
            var result = [];
            var value = b;
            while (true) {
              var maybe2 = f(value);
              if (isNothing2(maybe2))
                return result;
              var tuple = fromJust2(maybe2);
              result.push(fst2(tuple));
              value = snd2(tuple);
            }
          };
        };
      };
    };
  };
};

// output/Data.Unfoldable1/foreign.js
var unfoldr1ArrayImpl = function(isNothing2) {
  return function(fromJust2) {
    return function(fst2) {
      return function(snd2) {
        return function(f) {
          return function(b) {
            var result = [];
            var value = b;
            while (true) {
              var tuple = f(value);
              result.push(fst2(tuple));
              var maybe2 = snd2(tuple);
              if (isNothing2(maybe2))
                return result;
              value = fromJust2(maybe2);
            }
          };
        };
      };
    };
  };
};

// output/Data.Unfoldable1/index.js
var fromJust2 = /* @__PURE__ */ fromJust();
var unfoldable1Array = {
  unfoldr1: /* @__PURE__ */ unfoldr1ArrayImpl(isNothing)(fromJust2)(fst)(snd)
};
// output/Data.Unfoldable/index.js
var fromJust3 = /* @__PURE__ */ fromJust();
var unfoldr = function(dict) {
  return dict.unfoldr;
};
var unfoldableArray = {
  unfoldr: /* @__PURE__ */ unfoldrArrayImpl(isNothing)(fromJust3)(fst)(snd),
  Unfoldable10: function() {
    return unfoldable1Array;
  }
};
// output/Data.Array/index.js
var $$void2 = /* @__PURE__ */ $$void(functorST);
var map4 = /* @__PURE__ */ map(functorMaybe);
var map1 = /* @__PURE__ */ map(functorArray);
var map22 = /* @__PURE__ */ map(functorST);
var fromJust4 = /* @__PURE__ */ fromJust();
var when2 = /* @__PURE__ */ when(applicativeST);
var notEq2 = /* @__PURE__ */ notEq(eqOrdering);
var unsafeIndex = function() {
  return runFn2(unsafeIndexImpl);
};
var unsafeIndex1 = /* @__PURE__ */ unsafeIndex();
var uncons = /* @__PURE__ */ function() {
  return runFn3(unconsImpl)($$const(Nothing.value))(function(x) {
    return function(xs) {
      return new Just({
        head: x,
        tail: xs
      });
    };
  });
}();
var sortBy = function(comp) {
  return runFn3(sortByImpl)(comp)(function(v) {
    if (v instanceof GT) {
      return 1;
    }
    if (v instanceof EQ) {
      return 0;
    }
    if (v instanceof LT) {
      return -1 | 0;
    }
    throw new Error("Failed pattern match at Data.Array (line 895, column 38 - line 898, column 11): " + [v.constructor.name]);
  });
};
var sortWith = function(dictOrd) {
  var comparing2 = comparing(dictOrd);
  return function(f) {
    return sortBy(comparing2(f));
  };
};
var sortWith1 = /* @__PURE__ */ sortWith(ordInt);
var slice = /* @__PURE__ */ runFn3(sliceImpl);
var take = function(n) {
  return function(xs) {
    var $149 = n < 1;
    if ($149) {
      return [];
    }
    return slice(0)(n)(xs);
  };
};
var singleton2 = function(a) {
  return [a];
};
var mapWithIndex2 = /* @__PURE__ */ mapWithIndex(functorWithIndexArray);
var index = /* @__PURE__ */ function() {
  return runFn4(indexImpl)(Just.create)(Nothing.value);
}();
var last = function(xs) {
  return index(xs)(length(xs) - 1 | 0);
};
var head = function(xs) {
  return index(xs)(0);
};
var nubBy = function(comp) {
  return function(xs) {
    var indexedAndSorted = sortBy(function(x) {
      return function(y) {
        return comp(snd(x))(snd(y));
      };
    })(mapWithIndex2(Tuple.create)(xs));
    var v = head(indexedAndSorted);
    if (v instanceof Nothing) {
      return [];
    }
    if (v instanceof Just) {
      return map1(snd)(sortWith1(fst)(function __do() {
        var result = unsafeThaw(singleton2(v.value0))();
        foreach(indexedAndSorted)(function(v1) {
          return function __do2() {
            var lst = map22(function() {
              var $178 = function($180) {
                return fromJust4(last($180));
              };
              return function($179) {
                return snd($178($179));
              };
            }())(unsafeFreeze(result))();
            return when2(notEq2(comp(lst)(v1.value1))(EQ.value))($$void2(push(v1)(result)))();
          };
        })();
        return unsafeFreeze(result)();
      }()));
    }
    throw new Error("Failed pattern match at Data.Array (line 1113, column 17 - line 1121, column 28): " + [v.constructor.name]);
  };
};
var nub = function(dictOrd) {
  return nubBy(compare(dictOrd));
};
var findIndex = /* @__PURE__ */ function() {
  return runFn4(findIndexImpl)(Just.create)(Nothing.value);
}();
var find2 = function(f) {
  return function(xs) {
    return map4(unsafeIndex1(xs))(findIndex(f)(xs));
  };
};
var filter = /* @__PURE__ */ runFn2(filterImpl);
var elemIndex = function(dictEq) {
  var eq22 = eq(dictEq);
  return function(x) {
    return findIndex(function(v) {
      return eq22(v)(x);
    });
  };
};
var elem2 = function(dictEq) {
  var elemIndex1 = elemIndex(dictEq);
  return function(a) {
    return function(arr) {
      return isJust(elemIndex1(a)(arr));
    };
  };
};
var drop = function(n) {
  return function(xs) {
    var $170 = n < 1;
    if ($170) {
      return xs;
    }
    return slice(n)(length(xs))(xs);
  };
};
var takeEnd = function(n) {
  return function(xs) {
    return drop(length(xs) - n | 0)(xs);
  };
};
var concatMap = /* @__PURE__ */ flip(/* @__PURE__ */ bind(bindArray));
var any2 = /* @__PURE__ */ runFn2(anyImpl);
var all2 = /* @__PURE__ */ runFn2(allImpl);

// output/ADW.Policy/index.js
var eq3 = /* @__PURE__ */ eq(eqVerdict);
var unmet = function(cs) {
  return filter(function(c) {
    return eq3(c.verdict)(NotMet.value);
  })(cs);
};
var policy = {
  version: "rfc056-draft-1",
  bar: 9,
  identicalScores: 3,
  maxRounds: 10,
  finalAllowance: 1
};
var eligible = function(p) {
  return function(g) {
    return g.score >= p.bar && (length(unmet(g.criteria)) === 0 && g.high === 0);
  };
};

// output/ADW.Event/index.js
var GraderFallback = /* @__PURE__ */ function() {
  function GraderFallback2() {}
  GraderFallback2.value = new GraderFallback2;
  return GraderFallback2;
}();
var Scope = /* @__PURE__ */ function() {
  function Scope2() {}
  Scope2.value = new Scope2;
  return Scope2;
}();
var Policy = /* @__PURE__ */ function() {
  function Policy2() {}
  Policy2.value = new Policy2;
  return Policy2;
}();
var CandidateDisposition = /* @__PURE__ */ function() {
  function CandidateDisposition2() {}
  CandidateDisposition2.value = new CandidateDisposition2;
  return CandidateDisposition2;
}();
var Renewal = /* @__PURE__ */ function() {
  function Renewal2() {}
  Renewal2.value = new Renewal2;
  return Renewal2;
}();
var Resume = /* @__PURE__ */ function() {
  function Resume2() {}
  Resume2.value = new Resume2;
  return Resume2;
}();
var RunStarted = /* @__PURE__ */ function() {
  function RunStarted2(value0) {
    this.value0 = value0;
  }
  RunStarted2.create = function(value0) {
    return new RunStarted2(value0);
  };
  return RunStarted2;
}();
var DecisionRecorded = /* @__PURE__ */ function() {
  function DecisionRecorded2(value0) {
    this.value0 = value0;
  }
  DecisionRecorded2.create = function(value0) {
    return new DecisionRecorded2(value0);
  };
  return DecisionRecorded2;
}();
var ScopeChanged = /* @__PURE__ */ function() {
  function ScopeChanged2(value0) {
    this.value0 = value0;
  }
  ScopeChanged2.create = function(value0) {
    return new ScopeChanged2(value0);
  };
  return ScopeChanged2;
}();
var PolicyChanged = /* @__PURE__ */ function() {
  function PolicyChanged2(value0) {
    this.value0 = value0;
  }
  PolicyChanged2.create = function(value0) {
    return new PolicyChanged2(value0);
  };
  return PolicyChanged2;
}();
var CandidateRecorded = /* @__PURE__ */ function() {
  function CandidateRecorded2(value0) {
    this.value0 = value0;
  }
  CandidateRecorded2.create = function(value0) {
    return new CandidateRecorded2(value0);
  };
  return CandidateRecorded2;
}();
var CheckRequested = /* @__PURE__ */ function() {
  function CheckRequested2(value0) {
    this.value0 = value0;
  }
  CheckRequested2.create = function(value0) {
    return new CheckRequested2(value0);
  };
  return CheckRequested2;
}();
var CheckRefused = /* @__PURE__ */ function() {
  function CheckRefused2(value0) {
    this.value0 = value0;
  }
  CheckRefused2.create = function(value0) {
    return new CheckRefused2(value0);
  };
  return CheckRefused2;
}();
var CheckAbandoned = /* @__PURE__ */ function() {
  function CheckAbandoned2(value0) {
    this.value0 = value0;
  }
  CheckAbandoned2.create = function(value0) {
    return new CheckAbandoned2(value0);
  };
  return CheckAbandoned2;
}();
var CheckStarted = /* @__PURE__ */ function() {
  function CheckStarted2(value0) {
    this.value0 = value0;
  }
  CheckStarted2.create = function(value0) {
    return new CheckStarted2(value0);
  };
  return CheckStarted2;
}();
var CheckWaited = /* @__PURE__ */ function() {
  function CheckWaited2(value0) {
    this.value0 = value0;
  }
  CheckWaited2.create = function(value0) {
    return new CheckWaited2(value0);
  };
  return CheckWaited2;
}();
var CheckFinished = /* @__PURE__ */ function() {
  function CheckFinished2(value0) {
    this.value0 = value0;
  }
  CheckFinished2.create = function(value0) {
    return new CheckFinished2(value0);
  };
  return CheckFinished2;
}();
var CoachRecorded = /* @__PURE__ */ function() {
  function CoachRecorded2(value0) {
    this.value0 = value0;
  }
  CoachRecorded2.create = function(value0) {
    return new CoachRecorded2(value0);
  };
  return CoachRecorded2;
}();
var GradeRecorded = /* @__PURE__ */ function() {
  function GradeRecorded2(value0) {
    this.value0 = value0;
  }
  GradeRecorded2.create = function(value0) {
    return new GradeRecorded2(value0);
  };
  return GradeRecorded2;
}();
var EvidenceReviewed = /* @__PURE__ */ function() {
  function EvidenceReviewed2(value0) {
    this.value0 = value0;
  }
  EvidenceReviewed2.create = function(value0) {
    return new EvidenceReviewed2(value0);
  };
  return EvidenceReviewed2;
}();
var Reconciled = /* @__PURE__ */ function() {
  function Reconciled2(value0) {
    this.value0 = value0;
  }
  Reconciled2.create = function(value0) {
    return new Reconciled2(value0);
  };
  return Reconciled2;
}();
var subjectName = function(v) {
  if (v instanceof GraderFallback) {
    return "grader-fallback";
  }
  if (v instanceof Scope) {
    return "scope";
  }
  if (v instanceof Policy) {
    return "policy";
  }
  if (v instanceof CandidateDisposition) {
    return "candidate-disposition";
  }
  if (v instanceof Renewal) {
    return "renewal";
  }
  if (v instanceof Resume) {
    return "resume";
  }
  throw new Error("Failed pattern match at ADW.Event (line 76, column 1 - line 76, column 33): " + [v.constructor.name]);
};
var observationName = function(v) {
  if (v instanceof RunStarted) {
    return "run-started";
  }
  if (v instanceof DecisionRecorded) {
    return "decision-recorded";
  }
  if (v instanceof ScopeChanged) {
    return "scope-changed";
  }
  if (v instanceof PolicyChanged) {
    return "policy-changed";
  }
  if (v instanceof CandidateRecorded) {
    return "candidate-recorded";
  }
  if (v instanceof CheckRequested) {
    return "check-requested";
  }
  if (v instanceof CheckRefused) {
    return "check-refused";
  }
  if (v instanceof CheckAbandoned) {
    return "check-abandoned";
  }
  if (v instanceof CheckStarted) {
    return "check-started";
  }
  if (v instanceof CheckWaited) {
    return "check-waited";
  }
  if (v instanceof CheckFinished) {
    return "check-finished";
  }
  if (v instanceof CoachRecorded) {
    return "coach-recorded";
  }
  if (v instanceof GradeRecorded) {
    return "grade-recorded";
  }
  if (v instanceof EvidenceReviewed) {
    return "evidence-reviewed";
  }
  if (v instanceof Reconciled) {
    return "reconciled";
  }
  throw new Error("Failed pattern match at ADW.Event (line 84, column 1 - line 84, column 41): " + [v.constructor.name]);
};
var eqSubject = {
  eq: function(x) {
    return function(y) {
      if (x instanceof GraderFallback && y instanceof GraderFallback) {
        return true;
      }
      if (x instanceof Scope && y instanceof Scope) {
        return true;
      }
      if (x instanceof Policy && y instanceof Policy) {
        return true;
      }
      if (x instanceof CandidateDisposition && y instanceof CandidateDisposition) {
        return true;
      }
      if (x instanceof Renewal && y instanceof Renewal) {
        return true;
      }
      if (x instanceof Resume && y instanceof Resume) {
        return true;
      }
      return false;
    };
  }
};

// output/ADW.Command/index.js
var Allow = /* @__PURE__ */ function() {
  function Allow2() {}
  Allow2.value = new Allow2;
  return Allow2;
}();
var Deny = /* @__PURE__ */ function() {
  function Deny2() {}
  Deny2.value = new Deny2;
  return Deny2;
}();
var Hold = /* @__PURE__ */ function() {
  function Hold2() {}
  Hold2.value = new Hold2;
  return Hold2;
}();
var Require2 = /* @__PURE__ */ function() {
  function Require3() {}
  Require3.value = new Require3;
  return Require3;
}();
var Pause = /* @__PURE__ */ function() {
  function Pause2() {}
  Pause2.value = new Pause2;
  return Pause2;
}();
var Note = /* @__PURE__ */ function() {
  function Note2() {}
  Note2.value = new Note2;
  return Note2;
}();
var eqAction = {
  eq: function(x) {
    return function(y) {
      if (x instanceof Allow && y instanceof Allow) {
        return true;
      }
      if (x instanceof Deny && y instanceof Deny) {
        return true;
      }
      if (x instanceof Hold && y instanceof Hold) {
        return true;
      }
      if (x instanceof Require2 && y instanceof Require2) {
        return true;
      }
      if (x instanceof Pause && y instanceof Pause) {
        return true;
      }
      if (x instanceof Note && y instanceof Note) {
        return true;
      }
      return false;
    };
  }
};
var command = function(action) {
  return function(rule) {
    return function(subject) {
      return function(reason) {
        return {
          action,
          rule,
          subject,
          reason,
          detail: []
        };
      };
    };
  };
};
var actionName = function(v) {
  if (v instanceof Allow) {
    return "ALLOW";
  }
  if (v instanceof Deny) {
    return "DENY";
  }
  if (v instanceof Hold) {
    return "HOLD";
  }
  if (v instanceof Require2) {
    return "REQUIRE";
  }
  if (v instanceof Pause) {
    return "PAUSE";
  }
  if (v instanceof Note) {
    return "NOTE";
  }
  throw new Error("Failed pattern match at ADW.Command (line 28, column 1 - line 28, column 31): " + [v.constructor.name]);
};

// output/ADW.State/index.js
var eq5 = /* @__PURE__ */ eq(eqAction);
var eq22 = /* @__PURE__ */ eq(eqSubject);
var map5 = /* @__PURE__ */ map(functorArray);
var eq32 = /* @__PURE__ */ eq(/* @__PURE__ */ eqMaybe(eqString));
var append2 = /* @__PURE__ */ append(semigroupArray);
var eq4 = /* @__PURE__ */ eq(eqCandidateChange);
var Pending = /* @__PURE__ */ function() {
  function Pending2() {}
  Pending2.value = new Pending2;
  return Pending2;
}();
var Refused = /* @__PURE__ */ function() {
  function Refused2() {}
  Refused2.value = new Refused2;
  return Refused2;
}();
var Abandoned = /* @__PURE__ */ function() {
  function Abandoned2() {}
  Abandoned2.value = new Abandoned2;
  return Abandoned2;
}();
var Waiting = /* @__PURE__ */ function() {
  function Waiting2() {}
  Waiting2.value = new Waiting2;
  return Waiting2;
}();
var InFlight = /* @__PURE__ */ function() {
  function InFlight2() {}
  InFlight2.value = new InFlight2;
  return InFlight2;
}();
var Finished = /* @__PURE__ */ function() {
  function Finished2() {}
  Finished2.value = new Finished2;
  return Finished2;
}();
var statusOf = function(l) {
  if (isJust(l.outcome)) {
    return Finished.value;
  }
  if (l.refused !== "") {
    return Refused.value;
  }
  if (l.abandoned !== "") {
    return Abandoned.value;
  }
  if (l.started) {
    return InFlight.value;
  }
  if (l.waited > 0) {
    return Waiting.value;
  }
  if (otherwise) {
    return Pending.value;
  }
  throw new Error("Failed pattern match at ADW.State (line 66, column 1 - line 66, column 35): " + [l.constructor.name]);
};
var initial = /* @__PURE__ */ function() {
  return {
    run: "",
    variant: FullGraded.value,
    revision: 1,
    decisions: [],
    candidates: [],
    requests: [],
    grades: [],
    coached: [],
    accepted: Nothing.value,
    invalidated: [],
    carried: [],
    awaiting: [],
    paused: Nothing.value
  };
}();
var hasCommand = function(a) {
  return function(cs) {
    return any2(function(c) {
      return eq5(c.action)(a);
    })(cs);
  };
};
var firstRule = function(a) {
  return function(cs) {
    var v = find2(function(c) {
      return eq5(c.action)(a);
    })(cs);
    if (v instanceof Just) {
      return new Just(v.value0.rule);
    }
    if (v instanceof Nothing) {
      return Nothing.value;
    }
    throw new Error("Failed pattern match at ADW.State (line 123, column 18 - line 125, column 21): " + [v.constructor.name]);
  };
};
var findRequest = function(s) {
  return function(request) {
    return find2(function(l) {
      return l.request === request;
    })(s.requests);
  };
};
var findDecisionWithId = function(s) {
  return function(subject) {
    return function(idText) {
      return find2(function(d) {
        return eq22(d.subject)(subject) && d.id === idText;
      })(s.decisions);
    };
  };
};
var findDecision = function(s) {
  return function(subject) {
    return function(about) {
      return find2(function(d) {
        return eq22(d.subject)(subject) && d.about === about;
      })(s.decisions);
    };
  };
};
var eqLaunchStatus = {
  eq: function(x) {
    return function(y) {
      if (x instanceof Pending && y instanceof Pending) {
        return true;
      }
      if (x instanceof Refused && y instanceof Refused) {
        return true;
      }
      if (x instanceof Abandoned && y instanceof Abandoned) {
        return true;
      }
      if (x instanceof Waiting && y instanceof Waiting) {
        return true;
      }
      if (x instanceof InFlight && y instanceof InFlight) {
        return true;
      }
      if (x instanceof Finished && y instanceof Finished) {
        return true;
      }
      return false;
    };
  }
};
var emptyLaunch = function(request) {
  return function(check) {
    return function(sha) {
      return function(at) {
        return function(decision) {
          return {
            request,
            check,
            sha,
            at,
            decision,
            refused: "",
            abandoned: "",
            started: false,
            waited: 0,
            waitResult: "",
            outcome: Nothing.value,
            seconds: 0,
            passed: 0,
            failed: 0
          };
        };
      };
    };
  };
};
var editRequest = function(request) {
  return function(f) {
    return map5(function(l) {
      var $40 = l.request === request;
      if ($40) {
        return f(l);
      }
      return l;
    });
  };
};
var decisionOf = function(cs) {
  if (hasCommand(Deny.value)(cs)) {
    return new Just(Deny.value);
  }
  if (hasCommand(Hold.value)(cs)) {
    return new Just(Hold.value);
  }
  if (hasCommand(Allow.value)(cs)) {
    return new Just(Allow.value);
  }
  if (otherwise) {
    return Nothing.value;
  }
  throw new Error("Failed pattern match at ADW.State (line 115, column 1 - line 115, column 44): " + [cs.constructor.name]);
};
var step = function(p) {
  return function(cmds) {
    return function(v) {
      return function(s) {
        var resumed = function() {
          if (v.o instanceof DecisionRecorded && eq22(v.o.value0.subject)(Resume.value)) {
            return eq32(s.paused)(new Just(v.o.value0.about));
          }
          return false;
        }();
        var paused = function() {
          var v1 = firstRule(Pause.value)(cmds);
          if (v1 instanceof Just) {
            return new Just(v1.value0);
          }
          if (v1 instanceof Nothing) {
            if (resumed) {
              return Nothing.value;
            }
            return s.paused;
          }
          throw new Error("Failed pattern match at ADW.State (line 165, column 12 - line 169, column 20): " + [v1.constructor.name]);
        }();
        var withPause = function(r) {
          return {
            accepted: r.accepted,
            awaiting: r.awaiting,
            candidates: r.candidates,
            carried: r.carried,
            coached: r.coached,
            decisions: r.decisions,
            grades: r.grades,
            invalidated: r.invalidated,
            requests: r.requests,
            revision: r.revision,
            run: r.run,
            variant: r.variant,
            paused
          };
        };
        var onRequests = function(f) {
          return function(st) {
            return {
              accepted: st.accepted,
              awaiting: st.awaiting,
              candidates: st.candidates,
              carried: st.carried,
              coached: st.coached,
              decisions: st.decisions,
              grades: st.grades,
              invalidated: st.invalidated,
              paused: st.paused,
              revision: st.revision,
              run: st.run,
              variant: st.variant,
              requests: f(st.requests)
            };
          };
        };
        var fold2 = function(v1) {
          if (v1 instanceof RunStarted) {
            return {
              accepted: s.accepted,
              awaiting: s.awaiting,
              candidates: s.candidates,
              carried: s.carried,
              coached: s.coached,
              decisions: s.decisions,
              grades: s.grades,
              invalidated: s.invalidated,
              paused: s.paused,
              requests: s.requests,
              revision: s.revision,
              run: v1.value0.run,
              variant: v1.value0.variant
            };
          }
          if (v1 instanceof DecisionRecorded) {
            return {
              accepted: s.accepted,
              awaiting: s.awaiting,
              candidates: s.candidates,
              carried: s.carried,
              coached: s.coached,
              grades: s.grades,
              invalidated: s.invalidated,
              paused: s.paused,
              requests: s.requests,
              revision: s.revision,
              run: s.run,
              variant: s.variant,
              decisions: append2(s.decisions)([v1.value0])
            };
          }
          if (v1 instanceof ScopeChanged) {
            return {
              awaiting: s.awaiting,
              candidates: s.candidates,
              carried: s.carried,
              coached: s.coached,
              decisions: s.decisions,
              grades: s.grades,
              paused: s.paused,
              requests: s.requests,
              run: s.run,
              variant: s.variant,
              revision: v1.value0.revision,
              accepted: Nothing.value,
              invalidated: function() {
                if (s.accepted instanceof Just) {
                  return append2(s.invalidated)([s.accepted.value0]);
                }
                if (s.accepted instanceof Nothing) {
                  return s.invalidated;
                }
                throw new Error("Failed pattern match at ADW.State (line 179, column 21 - line 181, column 33): " + [s.accepted.constructor.name]);
              }()
            };
          }
          if (v1 instanceof PolicyChanged) {
            return s;
          }
          if (v1 instanceof CandidateRecorded) {
            return {
              accepted: s.accepted,
              awaiting: s.awaiting,
              coached: s.coached,
              decisions: s.decisions,
              grades: s.grades,
              invalidated: s.invalidated,
              paused: s.paused,
              requests: s.requests,
              revision: s.revision,
              run: s.run,
              variant: s.variant,
              candidates: append2(s.candidates)([{
                sha: v1.value0.sha,
                change: v1.value0.change
              }]),
              carried: function() {
                var $61 = isJust(s.accepted) && eq4(v1.value0.change)(ProseChanged.value);
                if ($61) {
                  return append2(s.carried)([v1.value0.sha]);
                }
                return s.carried;
              }()
            };
          }
          if (v1 instanceof CheckRequested) {
            var $65 = isJust(findRequest(s)(v1.value0.request));
            if ($65) {
              return s;
            }
            return onRequests(function(rs) {
              return append2(rs)([emptyLaunch(v1.value0.request)(v1.value0.check)(v1.value0.sha)(v.at)(decisionOf(cmds))]);
            })(s);
          }
          if (v1 instanceof CheckRefused) {
            return onRequests(editRequest(v1.value0.request)(function(l) {
              return {
                request: l.request,
                check: l.check,
                sha: l.sha,
                at: l.at,
                decision: l.decision,
                abandoned: l.abandoned,
                started: l.started,
                waited: l.waited,
                waitResult: l.waitResult,
                outcome: l.outcome,
                seconds: l.seconds,
                passed: l.passed,
                failed: l.failed,
                refused: v1.value0.by
              };
            }))(s);
          }
          if (v1 instanceof CheckAbandoned) {
            return onRequests(editRequest(v1.value0.request)(function(l) {
              return {
                request: l.request,
                check: l.check,
                sha: l.sha,
                at: l.at,
                decision: l.decision,
                refused: l.refused,
                started: l.started,
                waited: l.waited,
                waitResult: l.waitResult,
                outcome: l.outcome,
                seconds: l.seconds,
                passed: l.passed,
                failed: l.failed,
                abandoned: v1.value0.by
              };
            }))(s);
          }
          if (v1 instanceof CheckStarted) {
            return onRequests(editRequest(v1.value0.request)(function(l) {
              return {
                request: l.request,
                check: l.check,
                sha: l.sha,
                at: l.at,
                decision: l.decision,
                refused: l.refused,
                abandoned: l.abandoned,
                waited: l.waited,
                waitResult: l.waitResult,
                outcome: l.outcome,
                seconds: l.seconds,
                passed: l.passed,
                failed: l.failed,
                started: true
              };
            }))(s);
          }
          if (v1 instanceof CheckWaited) {
            return onRequests(editRequest(v1.value0.request)(function(l) {
              return {
                request: l.request,
                check: l.check,
                sha: l.sha,
                at: l.at,
                decision: l.decision,
                refused: l.refused,
                abandoned: l.abandoned,
                started: l.started,
                outcome: l.outcome,
                seconds: l.seconds,
                passed: l.passed,
                failed: l.failed,
                waited: l.waited + v1.value0.seconds,
                waitResult: v1.value0.result
              };
            }))(s);
          }
          if (v1 instanceof CheckFinished) {
            var unknown = function() {
              if (v1.value0.outcome instanceof Unknown) {
                return true;
              }
              return false;
            }();
            return onRequests(editRequest(v1.value0.request)(function(l) {
              return {
                request: l.request,
                check: l.check,
                sha: l.sha,
                at: l.at,
                decision: l.decision,
                refused: l.refused,
                abandoned: l.abandoned,
                started: l.started,
                waited: l.waited,
                waitResult: l.waitResult,
                outcome: new Just(v1.value0.outcome),
                seconds: l.seconds + v1.value0.seconds,
                passed: v1.value0.passed,
                failed: v1.value0.failed
              };
            }))(function() {
              if (unknown) {
                return {
                  requests: s.requests,
                  accepted: s.accepted,
                  candidates: s.candidates,
                  carried: s.carried,
                  coached: s.coached,
                  decisions: s.decisions,
                  grades: s.grades,
                  invalidated: s.invalidated,
                  paused: s.paused,
                  revision: s.revision,
                  run: s.run,
                  variant: s.variant,
                  awaiting: append2(s.awaiting)([v1.value0.request])
                };
              }
              return s;
            }());
          }
          if (v1 instanceof CoachRecorded) {
            return {
              accepted: s.accepted,
              awaiting: s.awaiting,
              candidates: s.candidates,
              carried: s.carried,
              decisions: s.decisions,
              grades: s.grades,
              invalidated: s.invalidated,
              paused: s.paused,
              requests: s.requests,
              revision: s.revision,
              run: s.run,
              variant: s.variant,
              coached: append2(s.coached)([v1.value0.round])
            };
          }
          if (v1 instanceof GradeRecorded) {
            return {
              awaiting: s.awaiting,
              candidates: s.candidates,
              carried: s.carried,
              coached: s.coached,
              decisions: s.decisions,
              invalidated: s.invalidated,
              paused: s.paused,
              requests: s.requests,
              revision: s.revision,
              run: s.run,
              variant: s.variant,
              grades: append2(s.grades)([{
                g: v1.value0,
                revision: s.revision
              }]),
              accepted: function() {
                var $93 = isNothing(s.paused) && eligible(p)(v1.value0);
                if ($93) {
                  return new Just(v1.value0);
                }
                return s.accepted;
              }()
            };
          }
          if (v1 instanceof EvidenceReviewed) {
            return s;
          }
          if (v1 instanceof Reconciled) {
            return {
              accepted: s.accepted,
              candidates: s.candidates,
              carried: s.carried,
              coached: s.coached,
              decisions: s.decisions,
              grades: s.grades,
              invalidated: s.invalidated,
              paused: s.paused,
              requests: s.requests,
              revision: s.revision,
              run: s.run,
              variant: s.variant,
              awaiting: filter(function(i) {
                return v1.value0.about !== "" && i !== v1.value0.about;
              })(s.awaiting)
            };
          }
          throw new Error("Failed pattern match at ADW.State (line 172, column 3 - line 172, column 74): " + [v1.constructor.name]);
        };
        return withPause(fold2(v.o));
      };
    };
  };
};

// output/Data.String.Common/foreign.js
var joinWith = function(s) {
  return function(xs) {
    return xs.join(s);
  };
};

// output/Data.String.Common/index.js
var $$null = function(s) {
  return s === "";
};

// output/ADW.Decide/index.js
var show2 = /* @__PURE__ */ show(showInt);
var show1 = /* @__PURE__ */ show(showNumber);
var map6 = /* @__PURE__ */ map(functorArray);
var nub2 = /* @__PURE__ */ nub(ordInt);
var eq23 = /* @__PURE__ */ eq(eqVerdict);
var append1 = /* @__PURE__ */ append(semigroupArray);
var eq42 = /* @__PURE__ */ eq(eqCheckKind);
var notEq22 = /* @__PURE__ */ notEq(eqLaunchStatus);
var eq52 = /* @__PURE__ */ eq(eqLaunchStatus);
var elem3 = /* @__PURE__ */ elem2(eqString);
var eq6 = /* @__PURE__ */ eq(/* @__PURE__ */ eqMaybe(eqVerdict));
var eq7 = /* @__PURE__ */ eq(eqSubject);
var elem1 = /* @__PURE__ */ elem2(eqInt);
var voidLeft2 = /* @__PURE__ */ voidLeft(functorEither);
var eq8 = /* @__PURE__ */ eq(eqCandidateChange);
var compare2 = /* @__PURE__ */ compare(ordNumber);
var bind2 = /* @__PURE__ */ bind(bindMaybe);
var whereMsg = function(at) {
  return function(g) {
    return "grade of round " + (show2(g.round) + (" at " + (at + ": ")));
  };
};
var verdictOf = function(cid) {
  return function(g) {
    var v = find2(function(c) {
      return c.id === cid;
    })(g.criteria);
    if (v instanceof Just) {
      return new Just(v.value0.verdict);
    }
    if (v instanceof Nothing) {
      return Nothing.value;
    }
    throw new Error("Failed pattern match at ADW.Decide (line 287, column 19 - line 289, column 21): " + [v.constructor.name]);
  };
};
var validate = function(at) {
  return function(s) {
    return function(g) {
      if (g.score < 0 || g.score > 10) {
        return new Left(whereMsg(at)(g) + ("the score " + (show1(g.score) + " is not between 0 and 10")));
      }
      if (any2(function(x) {
        return x.g.round >= g.round;
      })(s.grades)) {
        return new Left(whereMsg(at)(g) + "its round is not after the last round on record");
      }
      if (!any2(function(c) {
        return c.sha === g.sha;
      })(s.candidates)) {
        return new Left(whereMsg(at)(g) + ("no candidate is recorded with the head " + g.sha));
      }
      if (length(map6(function(c) {
        return c.id;
      })(g.criteria)) !== length(nub2(map6(function(c) {
        return c.id;
      })(g.criteria)))) {
        return new Left(whereMsg(at)(g) + "a criterion id is there twice");
      }
      if (otherwise) {
        return new Right(g);
      }
      throw new Error("Failed pattern match at ADW.Decide (line 355, column 1 - line 355, column 63): " + [at.constructor.name, s.constructor.name, g.constructor.name]);
    };
  };
};
var unmetOf = function(g) {
  return length(filter(function(c) {
    return eq23(c.verdict)(NotMet.value);
  })(g.criteria));
};
var stuckScore = function(p) {
  return function(s) {
    return function(g) {
      var tailScores = takeEnd(p.identicalScores)(append1(map6(function(x) {
        return x.g.score;
      })(s.grades))([g.score]));
      return length(tailScores) === p.identicalScores && all2(function(x) {
        return x === g.score;
      })(tailScores);
    };
  };
};
var resultNote = function(p) {
  return function(s) {
    return function(g) {
      return function(subject) {
        if (isJust(s.accepted)) {
          return [command(Pause.value)("grade-after-acceptance")(subject)("a candidate is already accepted: grading stops at the first eligible grade")];
        }
        if (g.score >= p.bar && unmetOf(g) > 0) {
          return [command(Pause.value)("score-with-unmet-criterion")(subject)("the score " + (show1(g.score) + (" reaches the bar with " + (show2(unmetOf(g)) + " criteria NOT MET: inconsistent; stop for adjudication"))))];
        }
        if (g.score >= p.bar && g.high > 0) {
          return [command(Pause.value)("score-with-blocking-finding")(subject)("the score " + (show1(g.score) + (" reaches the bar with " + (show2(g.high) + " HIGH findings: inconsistent; stop for adjudication"))))];
        }
        if (g.score >= p.bar) {
          return [command(Note.value)("accepted")(subject)("the candidate " + (g.sha + (" is accepted: score " + (show1(g.score) + ", no criterion NOT MET, no HIGH finding; grading stops here"))))];
        }
        if (stuckScore(p)(s)(g)) {
          return [command(Pause.value)("stuck-grade")(subject)(show2(p.identicalScores) + (" identical scores under the bar (" + (show1(g.score) + "): pause with the score history, the outstanding findings and the spend; only a recorded user decision resumes")))];
        }
        if (g.round >= p.maxRounds) {
          return [command(Pause.value)("round-cap")(subject)(show2(g.round) + " rounds without acceptance: pause; only a recorded user decision resumes")];
        }
        if (otherwise) {
          return [];
        }
        throw new Error("Failed pattern match at ADW.Decide (line 318, column 1 - line 318, column 69): " + [p.constructor.name, s.constructor.name, g.constructor.name, subject.constructor.name]);
      };
    };
  };
};
var renewed = function(s) {
  return function(request) {
    return isJust(findDecision(s)(Renewal.value)(request));
  };
};
var pausedBlocker = function(s) {
  return function(request) {
    return function(what) {
      if (s.paused instanceof Just) {
        return [command(Hold.value)("paused")(request)(what + (": the run is paused (" + (s.paused.value0 + "); only a recorded user decision resumes it")))];
      }
      if (s.paused instanceof Nothing) {
        return [];
      }
      throw new Error("Failed pattern match at ADW.Decide (line 111, column 32 - line 116, column 16): " + [s.paused.constructor.name]);
    };
  };
};
var inFlight = function(s) {
  return function(check) {
    return function(sha) {
      return function(request) {
        return map6(function(v) {
          return v.request;
        })(filter(function(l) {
          return l.request !== request && (eq42(l.check)(check) && (l.sha === sha && (notEq22(statusOf(l))(Finished.value) && (notEq22(statusOf(l))(Refused.value) && notEq22(statusOf(l))(Abandoned.value)))));
        })(s.requests));
      };
    };
  };
};
var finished = function(s) {
  return function(check) {
    return function(sha) {
      return any2(function(l) {
        return eq42(l.check)(check) && (l.sha === sha && eq52(statusOf(l))(Finished.value));
      })(s.requests);
    };
  };
};
var disposed = function(s) {
  return function(sha) {
    return isJust(findDecision(s)(CandidateDisposition.value)(sha)) || elem3(sha)(s.carried);
  };
};
var criterionNote = function(s) {
  return function(subject) {
    return function(c) {
      return append1(function() {
        var $52 = any2(function(x) {
          return x.revision === s.revision && eq6(verdictOf(c.id)(x.g))(new Just(NotMet.value));
        })(s.grades);
        if ($52) {
          return [command(Require2.value)("criterion-fails-twice")(subject)("criterion " + (show2(c.id) + (" is NOT MET and was NOT MET before in scope revision " + (show2(s.revision) + ": the coach compares every location of this class against the inventory, and a regression test must fail on the candidate before"))))];
        }
        return [];
      }())(function() {
        var $53 = any2(function(x) {
          return eq6(verdictOf(c.id)(x.g))(new Just(Met.value));
        })(s.grades);
        if ($53) {
          return [command(Require2.value)("reopened-criterion")(subject)("criterion " + (show2(c.id) + " is NOT MET and was MET at a round before: it is reopened, and its regression test joins every remaining focused run"))];
        }
        return [];
      }());
    };
  };
};
var decideGrade = function(p) {
  return function(s) {
    return function(at) {
      return function(g) {
        var subject = "grade of round " + show2(g.round);
        var previous = function() {
          if (s.grades.length === 0) {
            return Nothing.value;
          }
          return index(s.grades)(length(s.grades) - 1 | 0);
        }();
        var pausedNote = function() {
          if (s.paused instanceof Just) {
            return [command(Hold.value)("paused")(subject)("the run is paused (" + (s.paused.value0 + "): a grade made now is held; only a recorded user decision resumes it"))];
          }
          if (s.paused instanceof Nothing) {
            return [];
          }
          throw new Error("Failed pattern match at ADW.Decide (line 244, column 16 - line 249, column 18): " + [s.paused.constructor.name]);
        }();
        var graderNote = function() {
          if (previous instanceof Nothing) {
            return [];
          }
          if (previous instanceof Just) {
            var $58 = previous.value0.g.grader === g.grader;
            if ($58) {
              return [];
            }
            var v = find2(function(d) {
              return eq7(d.subject)(GraderFallback.value) && (d.about === previous.value0.g.grader || d.about === g.grader);
            })(s.decisions);
            if (v instanceof Just) {
              return [command(Note.value)("grader-change")(subject)("the grader changed from " + (previous.value0.g.grader + (" to " + (g.grader + ("; the decision " + (v.value0.id + (" is on record (" + (v.value0.text + ")"))))))))];
            }
            if (v instanceof Nothing) {
              return [command(Hold.value)("grader-change")(subject)("the grader changed from " + (previous.value0.g.grader + (" to " + (g.grader + "; a change of grader requires a decision on record, and none is"))))];
            }
            throw new Error("Failed pattern match at ADW.Decide (line 256, column 12 - line 268, column 12): " + [v.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Decide (line 250, column 16 - line 268, column 12): " + [previous.constructor.name]);
        }();
        var coachNote = function() {
          if (previous instanceof Just && (previous.value0.g.score < p.bar && !elem1(previous.value0.g.round)(s.coached))) {
            return [command(Require2.value)("missing-coach")(subject)("round " + (show2(previous.value0.g.round) + (" scored " + (show1(previous.value0.g.score) + ", under the bar, and has no coach on record: below the bar a coach result is required before a fix and another grade"))))];
          }
          return [];
        }();
        var candidateNote = function() {
          if (previous instanceof Just && previous.value0.g.sha === g.sha) {
            return [command(Require2.value)("unchanged-candidate")(subject)("the candidate " + (g.sha + (" was already graded at round " + (show2(previous.value0.g.round) + ": an unchanged candidate with unchanged unresolved findings cannot enter another grade"))))];
          }
          return [];
        }();
        return voidLeft2(validate(at)(s)(g))(concat([pausedNote, graderNote, candidateNote, coachNote, concatMap(criterionNote(s)(subject))(filter(function(c) {
          return eq23(c.verdict)(NotMet.value);
        })(g.criteria)), resultNote(p)(s)(g)(subject)]));
      };
    };
  };
};
var candidateCommands = function(s) {
  return function(sha) {
    return function(change) {
      if (s.accepted instanceof Nothing) {
        return [];
      }
      if (s.accepted instanceof Just) {
        var $67 = sha === s.accepted.value0.sha;
        if ($67) {
          return [];
        }
        var $68 = eq8(change)(ProseChanged.value);
        if ($68) {
          return [command(Note.value)("prose-only-change")(sha)("prose changed after the grade of round " + (show2(s.accepted.value0.round) + (" (" + (s.accepted.value0.sha + ("): the eligibility carries to " + (sha + "; no code grade and no disposition are needed"))))))];
        }
        var $69 = isJust(findDecision(s)(CandidateDisposition.value)(sha));
        if ($69) {
          return [command(Note.value)("candidate-changed-after-acceptance")(sha)(changeName(change) + (" after the grade of round " + (show2(s.accepted.value0.round) + (" (" + (s.accepted.value0.sha + ("); the disposition on record carries to " + sha))))))];
        }
        return [command(Require2.value)("candidate-changed-after-acceptance")(sha)(changeName(change) + (" after the grade of round " + (show2(s.accepted.value0.round) + (" (" + (s.accepted.value0.sha + "): the verdict was given to that candidate; a new linked candidate and an explicit disposition of the prior acceptance are required, and no full check is allowed until they are on record")))))];
      }
      throw new Error("Failed pattern match at ADW.Decide (line 205, column 34 - line 226, column 8): " + [s.accepted.constructor.name]);
    };
  };
};
var bestSoFar = function(p) {
  return function(s) {
    var v = take(1)(sortBy(function(a) {
      return function(b) {
        return compare2(b.g.score)(a.g.score);
      };
    })(s.grades));
    if (v.length === 1) {
      return "the best score so far is " + (show1(v[0].g.score) + (" of 10 at round " + (show2(v[0].g.round) + (" on " + (v[0].g.sha + (", and the bar is " + show1(p.bar)))))));
    }
    return "no round is graded yet, and the bar is " + show1(p.bar);
  };
};
var awaitingBlockers = function(s) {
  return function(request) {
    return function(what) {
      var $73 = length(s.awaiting) === 0;
      if ($73) {
        return [];
      }
      return [command(Hold.value)("unknown-outcome")(request)(what + (": held until the outcome of " + (joinWith(", ")(s.awaiting) + " is reconciled")))];
    };
  };
};
var allowance = function(p) {
  return function(s) {
    return function(request) {
      return function(check) {
        return function(sha) {
          if (s.accepted instanceof Nothing) {
            return command(Deny.value)("full-check-before-acceptance")(request)(checkName(check) + (" on " + (sha + (": refused before any spawn; " + bestSoFar(p)(s)))));
          }
          if (s.accepted instanceof Just) {
            var rule = function() {
              var $75 = s.accepted.value0.sha === sha;
              if ($75) {
                return "final-allowance";
              }
              return "final-allowance-by-disposition";
            }();
            return command(Allow.value)(rule)(request)(checkName(check) + (" on " + (sha + (": one allowance on the " + (function() {
              var $76 = rule === "final-allowance";
              if ($76) {
                return "accepted";
              }
              return "disposed";
            }() + (" candidate (graded at round " + (show2(s.accepted.value0.round) + ")")))))));
          }
          throw new Error("Failed pattern match at ADW.Decide (line 161, column 35 - line 174, column 44): " + [s.accepted.constructor.name]);
        };
      };
    };
  };
};
var acceptanceBlockers = function(p) {
  return function(s) {
    return function(request) {
      return function(check) {
        return function(sha) {
          var what = checkName(check) + (" on " + sha);
          if (s.accepted instanceof Nothing) {
            return [command(Deny.value)("full-check-before-acceptance")(request)(what + (": refused before any spawn; " + bestSoFar(p)(s)))];
          }
          if (s.accepted instanceof Just) {
            return append1(function() {
              var $79 = sha !== s.accepted.value0.sha && !disposed(s)(sha);
              if ($79) {
                return [command(Hold.value)("candidate-not-eligible")(request)(what + (": the accepted candidate is " + (s.accepted.value0.sha + (" (round " + (show2(s.accepted.value0.round) + ("); " + (sha + " is another candidate: the eligibility is never inferred")))))))];
              }
              return [];
            }())(append1(function() {
              var $80 = !renewed(s)(request) && finished(s)(check)(sha);
              if ($80) {
                return [command(Hold.value)("allowance-used")(request)(what + (": its allowance of " + (show2(p.finalAllowance) + " is used; a new attempt needs a linked reason and a renewed allowance")))];
              }
              return [];
            }())(function() {
              var $81 = length(inFlight(s)(check)(sha)(request)) > 0;
              if ($81) {
                return [command(Hold.value)("check-in-flight")(request)(what + (": the same check is already asked for and not ended (" + (joinWith(", ")(inFlight(s)(check)(sha)(request)) + "): the request joins it; a second launch is not started")))];
              }
              return [];
            }()));
          }
          throw new Error("Failed pattern match at ADW.Decide (line 128, column 44 - line 155, column 17): " + [s.accepted.constructor.name]);
        };
      };
    };
  };
};
var requestCommands = function(p) {
  return function(s) {
    return function(request) {
      return function(check) {
        return function(sha) {
          var what = checkName(check) + (" on " + sha);
          var blockers = function() {
            if (s.paused instanceof Just) {
              return pausedBlocker(s)(request)(what);
            }
            if (s.paused instanceof Nothing) {
              return append1(awaitingBlockers(s)(request)(what))(acceptanceBlockers(p)(s)(request)(check)(sha));
            }
            throw new Error("Failed pattern match at ADW.Decide (line 106, column 14 - line 108, column 91): " + [s.paused.constructor.name]);
          }();
          var $85 = eq42(check)(BaselineSuite.value);
          if ($85) {
            return [command(Allow.value)("baseline-diagnostic")(request)("the unit suite on a clean base: a diagnostic run with its own allowance, not a full check of the candidate")];
          }
          var $86 = !isFullCheck(check);
          if ($86) {
            return [command(Allow.value)("focused-check")(request)("a focused check: outside the final gate these are the checks offered")];
          }
          var $87 = length(blockers) === 0;
          if ($87) {
            return [allowance(p)(s)(request)(check)(sha)];
          }
          return blockers;
        };
      };
    };
  };
};
var decide = function(p) {
  return function(s) {
    return function(v) {
      var showIds = function(added) {
        return joinWith(", ")(map6(function(i) {
          return show2(i);
        })(added));
      };
      if (v.o instanceof RunStarted) {
        return new Right([]);
      }
      if (v.o instanceof DecisionRecorded) {
        return new Right([]);
      }
      if (v.o instanceof ScopeChanged) {
        return new Right([function() {
          var v1 = findDecisionWithId(s)(Scope.value)(v.o.value0.decision);
          if (v1 instanceof Just) {
            return command(Note.value)("scope-change")("scope revision " + show2(v.o.value0.revision))("the scope is revision " + (show2(v.o.value0.revision) + (" and adds criterion " + (showIds(v.o.value0.added) + (": the decision " + (v1.value0.id + (" is on record (" + (v1.value0.text + ")"))))))));
          }
          if (v1 instanceof Nothing) {
            return command(Hold.value)("scope-change-without-decision")("scope revision " + show2(v.o.value0.revision))("the scope changed to revision " + (show2(v.o.value0.revision) + (" and adds criterion " + (showIds(v.o.value0.added) + (", and the decision " + (v.o.value0.decision + " is NOT on record: the run waits for it"))))));
          }
          throw new Error("Failed pattern match at ADW.Decide (line 40, column 7 - line 50, column 14): " + [v1.constructor.name]);
        }()]);
      }
      if (v.o instanceof PolicyChanged) {
        return new Right([command(Note.value)("policy-change")("the rules of the loop")("the rules changed in the middle of the run: " + v.o.value0.text)]);
      }
      if (v.o instanceof CandidateRecorded) {
        return new Right(candidateCommands(s)(v.o.value0.sha)(v.o.value0.change));
      }
      if (v.o instanceof CheckRequested) {
        return new Right(function() {
          var $105 = isJust(findRequest(s)(v.o.value0.request));
          if ($105) {
            return [];
          }
          return requestCommands(p)(s)(v.o.value0.request)(v.o.value0.check)(v.o.value0.sha);
        }());
      }
      if (v.o instanceof CheckRefused) {
        return new Right([command(Note.value)("refused-before-start")(v.o.value0.request)("refused before a start by " + (v.o.value0.by + ": no launch, no worker minute"))]);
      }
      if (v.o instanceof CheckAbandoned) {
        return new Right([command(Note.value)("abandoned-wait")(v.o.value0.request)("given up after its wait by " + (v.o.value0.by + ": no launch, no worker minute, nothing in flight"))]);
      }
      if (v.o instanceof CheckStarted) {
        return new Right(function() {
          var v1 = bind2(findRequest(s)(v.o.value0.request))(function(v2) {
            return v2.decision;
          });
          if (v1 instanceof Just && v1.value0 instanceof Deny) {
            return [command(Note.value)("started-anyway")(v.o.value0.request)("a launch started although the policy would DENY the request")];
          }
          if (v1 instanceof Just && v1.value0 instanceof Hold) {
            return [command(Note.value)("started-anyway")(v.o.value0.request)("a launch started although the policy would HOLD the request")];
          }
          return [];
        }());
      }
      if (v.o instanceof CheckWaited) {
        return new Right([command(Note.value)("wait-not-launch")(v.o.value0.request)("waited " + (show1(v.o.value0.seconds) + (" s and " + (v.o.value0.result + ": a wait, not a launch; no worker minute"))))]);
      }
      if (v.o instanceof CheckFinished) {
        return new Right(function() {
          if (v.o.value0.outcome instanceof Unknown) {
            return [command(Require2.value)("unknown-outcome")(v.o.value0.request)("the outcome is UNKNOWN after " + (show1(v.o.value0.seconds) + " s: it requires a reconciliation; every full check asked later is held until one is recorded"))];
          }
          return [];
        }());
      }
      if (v.o instanceof CoachRecorded) {
        return new Right([]);
      }
      if (v.o instanceof GradeRecorded) {
        return decideGrade(p)(s)(v.at)(v.o.value0);
      }
      if (v.o instanceof EvidenceReviewed) {
        return new Right([]);
      }
      if (v.o instanceof Reconciled) {
        return new Right([command(Note.value)("reconciled")(v.o.value0.about)("the unknown outcome is reconciled: " + v.o.value0.text)]);
      }
      throw new Error("Failed pattern match at ADW.Decide (line 36, column 24 - line 85, column 88): " + [v.o.constructor.name]);
    };
  };
};

// output/ADW.Replay/index.js
var map7 = /* @__PURE__ */ map(functorArray);
var append3 = /* @__PURE__ */ append(semigroupArray);
var Observed = /* @__PURE__ */ function() {
  function Observed2() {}
  Observed2.value = new Observed2;
  return Observed2;
}();
var Synthetic = /* @__PURE__ */ function() {
  function Synthetic2() {}
  Synthetic2.value = new Synthetic2;
  return Synthetic2;
}();
var ofCommands = function(n) {
  return function(e) {
    return function(cmds) {
      return map7(function(c) {
        return {
          seq: n,
          at: e.at,
          source: e.source,
          observation: observationName(e.o),
          action: c.action,
          rule: c.rule,
          subject: c.subject,
          reason: c.reason,
          detail: c.detail
        };
      })(cmds);
    };
  };
};
var replay = function(p) {
  return function(basis) {
    var go = function($copy_n) {
      return function($copy_s) {
        return function($copy_acc) {
          return function($copy_entries) {
            var $tco_var_n = $copy_n;
            var $tco_var_s = $copy_s;
            var $tco_var_acc = $copy_acc;
            var $tco_done = false;
            var $tco_result;
            function $tco_loop(n, s, acc, entries) {
              var v = uncons(entries);
              if (v instanceof Nothing) {
                $tco_done = true;
                return {
                  basis,
                  state: s,
                  interventions: reverse(acc),
                  violation: Nothing.value
                };
              }
              if (v instanceof Just) {
                var v1 = decide(p)(s)(v.value0.head);
                if (v1 instanceof Left) {
                  $tco_done = true;
                  return {
                    basis,
                    state: s,
                    interventions: reverse(acc),
                    violation: new Just({
                      seq: n,
                      at: v.value0.head.at,
                      source: v.value0.head.source,
                      observation: observationName(v.value0.head.o),
                      text: v1.value0
                    })
                  };
                }
                if (v1 instanceof Right) {
                  $tco_var_n = n + 1 | 0;
                  $tco_var_s = step(p)(v1.value0)(v.value0.head)(s);
                  $tco_var_acc = append3(reverse(ofCommands(n)(v.value0.head)(v1.value0)))(acc);
                  $copy_entries = v.value0.tail;
                  return;
                }
                throw new Error("Failed pattern match at ADW.Replay (line 69, column 37 - line 77, column 93): " + [v1.constructor.name]);
              }
              throw new Error("Failed pattern match at ADW.Replay (line 67, column 24 - line 77, column 93): " + [v.constructor.name]);
            }
            while (!$tco_done) {
              $tco_result = $tco_loop($tco_var_n, $tco_var_s, $tco_var_acc, $copy_entries);
            }
            return $tco_result;
          };
        };
      };
    };
    return go(1)(initial)([]);
  };
};
var eqBasis = {
  eq: function(x) {
    return function(y) {
      if (x instanceof Observed && y instanceof Observed) {
        return true;
      }
      if (x instanceof Synthetic && y instanceof Synthetic) {
        return true;
      }
      return false;
    };
  }
};
var basisName = function(v) {
  if (v instanceof Observed) {
    return "observed";
  }
  if (v instanceof Synthetic) {
    return "synthetic";
  }
  throw new Error("Failed pattern match at ADW.Replay (line 30, column 1 - line 30, column 29): " + [v.constructor.name]);
};

// output/Data.Argonaut.Core/foreign.js
function id(x) {
  return x;
}
var jsonNull = null;
function stringifyWithIndent(i) {
  return function(j) {
    return JSON.stringify(j, null, i);
  };
}
function _caseJson(isNull, isBool, isNum, isStr, isArr, isObj, j) {
  if (j == null)
    return isNull();
  else if (typeof j === "boolean")
    return isBool(j);
  else if (typeof j === "number")
    return isNum(j);
  else if (typeof j === "string")
    return isStr(j);
  else if (Object.prototype.toString.call(j) === "[object Array]")
    return isArr(j);
  else
    return isObj(j);
}

// output/Foreign.Object/foreign.js
function _lookup(no, yes, k, m) {
  return k in m ? yes(m[k]) : no;
}
function toArrayWithKey(f) {
  return function(m) {
    var r = [];
    for (var k in m) {
      if (hasOwnProperty.call(m, k)) {
        r.push(f(k)(m[k]));
      }
    }
    return r;
  };
}
var keys = Object.keys || toArrayWithKey(function(k) {
  return function() {
    return k;
  };
});
// output/Foreign.Object/index.js
var lookup = /* @__PURE__ */ function() {
  return runFn4(_lookup)(Nothing.value)(Just.create);
}();
var fromHomogeneous = function() {
  return unsafeCoerce2;
};
// output/Data.Argonaut.Core/index.js
var verbJsonType = function(def) {
  return function(f) {
    return function(g) {
      return g(def)(f);
    };
  };
};
var toJsonType = /* @__PURE__ */ function() {
  return verbJsonType(Nothing.value)(Just.create);
}();
var caseJsonString = function(d) {
  return function(f) {
    return function(j) {
      return _caseJson($$const(d), $$const(d), $$const(d), f, $$const(d), $$const(d), j);
    };
  };
};
var toString = /* @__PURE__ */ toJsonType(caseJsonString);
var caseJsonObject = function(d) {
  return function(f) {
    return function(j) {
      return _caseJson($$const(d), $$const(d), $$const(d), $$const(d), $$const(d), f, j);
    };
  };
};
var toObject = /* @__PURE__ */ toJsonType(caseJsonObject);
var caseJsonNumber = function(d) {
  return function(f) {
    return function(j) {
      return _caseJson($$const(d), $$const(d), f, $$const(d), $$const(d), $$const(d), j);
    };
  };
};
var toNumber = /* @__PURE__ */ toJsonType(caseJsonNumber);
var caseJsonArray = function(d) {
  return function(f) {
    return function(j) {
      return _caseJson($$const(d), $$const(d), $$const(d), $$const(d), f, $$const(d), j);
    };
  };
};
var toArray = /* @__PURE__ */ toJsonType(caseJsonArray);

// output/Data.Int/foreign.js
var fromNumberImpl = function(just) {
  return function(nothing) {
    return function(n) {
      return (n | 0) === n ? just(n) : nothing;
    };
  };
};
var toNumber2 = function(n) {
  return n;
};

// output/Data.Number/foreign.js
var isFiniteImpl = isFinite;
var round = Math.round;
// output/Data.Int/index.js
var top2 = /* @__PURE__ */ top(boundedInt);
var bottom2 = /* @__PURE__ */ bottom(boundedInt);
var fromNumber = /* @__PURE__ */ function() {
  return fromNumberImpl(Just.create)(Nothing.value);
}();
var unsafeClamp = function(x) {
  if (!isFiniteImpl(x)) {
    return 0;
  }
  if (x >= toNumber2(top2)) {
    return top2;
  }
  if (x <= toNumber2(bottom2)) {
    return bottom2;
  }
  if (otherwise) {
    return fromMaybe(0)(fromNumber(x));
  }
  throw new Error("Failed pattern match at Data.Int (line 72, column 1 - line 72, column 29): " + [x.constructor.name]);
};
var round2 = function($35) {
  return unsafeClamp(round($35));
};

// output/ADW.Recording/index.js
var bind3 = /* @__PURE__ */ bind(bindMaybe);
var bind1 = /* @__PURE__ */ bind(bindEither);
var show3 = /* @__PURE__ */ show(showNumber);
var traverse2 = /* @__PURE__ */ traverse(traversableArray)(applicativeEither);
var map8 = /* @__PURE__ */ map(functorArray);
var pure2 = /* @__PURE__ */ pure(applicativeEither);
var show12 = /* @__PURE__ */ show(showInt);
var append12 = /* @__PURE__ */ append(semigroupArray);
var identity4 = /* @__PURE__ */ identity(categoryFn);
var map12 = /* @__PURE__ */ map(functorEither);
var eq12 = /* @__PURE__ */ eq(eqBasis);
var verdicts = /* @__PURE__ */ function() {
  return [{
    k: verdictName(Met.value),
    v: Met.value
  }, {
    k: verdictName(NotMet.value),
    v: NotMet.value
  }, {
    k: verdictName(NotChecked.value),
    v: NotChecked.value
  }, {
    k: verdictName(NotJudged.value),
    v: NotJudged.value
  }];
}();
var variants = /* @__PURE__ */ function() {
  return [{
    k: variantName(PlanOnly.value),
    v: PlanOnly.value
  }, {
    k: variantName(PlanReviewBuild.value),
    v: PlanReviewBuild.value
  }, {
    k: variantName(FullGraded.value),
    v: FullGraded.value
  }];
}();
var subjects = /* @__PURE__ */ function() {
  return [{
    k: subjectName(GraderFallback.value),
    v: GraderFallback.value
  }, {
    k: subjectName(Scope.value),
    v: Scope.value
  }, {
    k: subjectName(Policy.value),
    v: Policy.value
  }, {
    k: subjectName(CandidateDisposition.value),
    v: CandidateDisposition.value
  }, {
    k: subjectName(Renewal.value),
    v: Renewal.value
  }, {
    k: subjectName(Resume.value),
    v: Resume.value
  }];
}();
var object = function(what) {
  return function(j) {
    return note(what + ": not an object")(toObject(j));
  };
};
var field = function(k) {
  return function(read3) {
    return function(o) {
      var v = bind3(lookup(k)(o))(read3);
      if (v instanceof Just) {
        return new Right(v.value0);
      }
      if (v instanceof Nothing) {
        return new Left("field `" + (k + "`: missing, or of another kind"));
      }
      throw new Error("Failed pattern match at ADW.Recording (line 298, column 18 - line 300, column 71): " + [v.constructor.name]);
    };
  };
};
var num = function(k) {
  return function(o) {
    return field(k)(toNumber)(o);
  };
};
var $$int = function(k) {
  return function(o) {
    return bind1(num(k)(o))(function(n) {
      return note("field `" + (k + ("`: " + (show3(n) + " is not a whole number"))))(fromNumber(n));
    });
  };
};
var nums = function(k) {
  return function(o) {
    return bind1(field(k)(toArray)(o))(function(raw) {
      return traverse2(function(x) {
        return note("field `" + (k + "`: an element is not a number"))(toNumber(x));
      })(raw);
    });
  };
};
var ints = function(k) {
  return function(o) {
    return bind1(nums(k)(o))(function(raw) {
      return traverse2(function(x) {
        return note("field `" + (k + ("`: " + (show3(x) + " is not a whole number"))))(fromNumber(x));
      })(raw);
    });
  };
};
var str = function(k) {
  return function(o) {
    return field(k)(toString)(o);
  };
};
var pick = function(k) {
  return function(table) {
    return function(o) {
      return bind1(str(k)(o))(function(x) {
        var v = find2(function(t) {
          return t.k === x;
        })(table);
        if (v instanceof Just) {
          return new Right(v.value0.v);
        }
        if (v instanceof Nothing) {
          return new Left("field `" + (k + ("`: `" + (x + ("` is not one of " + joinWith(", ")(map8(function(t) {
            return t.k;
          })(table)))))));
        }
        throw new Error("Failed pattern match at ADW.Recording (line 331, column 3 - line 333, column 115): " + [v.constructor.name]);
      });
    };
  };
};
var strs = function(k) {
  return function(o) {
    return bind1(field(k)(toArray)(o))(function(raw) {
      return traverse2(function(x) {
        return note("field `" + (k + "`: an element is not a string"))(toString(x));
      })(raw);
    });
  };
};
var decision = function(o) {
  return bind1(str("id")(o))(function(idText) {
    return bind1(str("by")(o))(function(by) {
      return bind1(pick("subject")(subjects)(o))(function(subject) {
        return bind1(str("about")(o))(function(about) {
          return bind1(str("text")(o))(function(text) {
            return pure2({
              id: idText,
              by,
              subject,
              about,
              text
            });
          });
        });
      });
    });
  });
};
var ctx = function(v) {
  return function(v1) {
    if (v1 instanceof Left) {
      return new Left(v + v1.value0);
    }
    if (v1 instanceof Right) {
      return new Right(v1.value0);
    }
    throw new Error("Failed pattern match at ADW.Recording (line 290, column 1 - line 290, column 62): " + [v.constructor.name, v1.constructor.name]);
  };
};
var grade = function(o) {
  var criterion = function(j) {
    return ctx("a criterion verdict: ")(bind1(object("not an object")(j))(function(c) {
      return bind1($$int("id")(c))(function(idNumber) {
        return bind1(pick("verdict")(verdicts)(c))(function(verdict) {
          return pure2({
            id: idNumber,
            verdict
          });
        });
      });
    }));
  };
  return bind1($$int("round")(o))(function(round3) {
    return bind1(str("sha")(o))(function(sha) {
      return bind1(str("grader")(o))(function(grader) {
        return bind1(num("score")(o))(function(score) {
          return bind1(field("criteria")(toArray)(o))(function(raw) {
            return bind1(traverse2(criterion)(raw))(function(criteria) {
              return bind1($$int("high")(o))(function(high) {
                return bind1($$int("medium")(o))(function(medium) {
                  return bind1($$int("low")(o))(function(low) {
                    return pure2({
                      round: round3,
                      sha,
                      grader,
                      score,
                      criteria,
                      high,
                      medium,
                      low
                    });
                  });
                });
              });
            });
          });
        });
      });
    });
  });
};
var checks = /* @__PURE__ */ function() {
  return [{
    k: checkName(FocusedTests.value),
    v: FocusedTests.value
  }, {
    k: checkName(Typecheck.value),
    v: Typecheck.value
  }, {
    k: checkName(UnitSuite.value),
    v: UnitSuite.value
  }, {
    k: checkName(E2eSweep.value),
    v: E2eSweep.value
  }, {
    k: checkName(BaselineSuite.value),
    v: BaselineSuite.value
  }];
}();
var checkHistory = function(runId) {
  return function(entries) {
    var why = function(n) {
      return function(e) {
        return function(text) {
          return "entry " + (show12(n) + (" (" + (observationName(e.o) + ("): " + text))));
        };
      };
    };
    var waitedProblem = function(k) {
      if (k.ended) {
        return new Just("waits after its end");
      }
      if (otherwise) {
        return Nothing.value;
      }
      throw new Error("Failed pattern match at ADW.Recording (line 120, column 3 - line 122, column 26): " + [k.constructor.name]);
    };
    var startedProblem = function(k) {
      if (k.started) {
        return new Just("is started twice");
      }
      if (k.ended) {
        return new Just("is started after its end");
      }
      if (otherwise) {
        return Nothing.value;
      }
      throw new Error("Failed pattern match at ADW.Recording (line 105, column 3 - line 108, column 26): " + [k.constructor.name]);
    };
    var refusedProblem = function(k) {
      if (k.started) {
        return new Just("is refused after a start");
      }
      if (k.ended) {
        return new Just("is refused after its end");
      }
      if (otherwise) {
        return Nothing.value;
      }
      throw new Error("Failed pattern match at ADW.Recording (line 115, column 3 - line 118, column 26): " + [k.constructor.name]);
    };
    var markStarted = function(k) {
      return {
        ended: k.ended,
        request: k.request,
        started: true
      };
    };
    var markEnded = function(k) {
      return {
        request: k.request,
        started: k.started,
        ended: true
      };
    };
    var knownRequest = function(request) {
      return function(known) {
        return find2(function(k) {
          return k.request === request;
        })(known);
      };
    };
    var ofRequest = function(n) {
      return function(e) {
        return function(request) {
          return function(known) {
            return function(problem) {
              return function(write3) {
                var v = knownRequest(request)(known);
                if (v instanceof Nothing) {
                  return new Left(why(n)(e)("speaks of the request `" + (request + "`, which was never asked for")));
                }
                if (v instanceof Just) {
                  var v1 = problem(v.value0);
                  if (v1 instanceof Just) {
                    return new Left(why(n)(e)("the request `" + (request + ("` " + v1.value0))));
                  }
                  if (v1 instanceof Nothing) {
                    return new Right(map8(function(k$prime) {
                      var $49 = k$prime.request === request;
                      if ($49) {
                        return write3(k$prime);
                      }
                      return k$prime;
                    })(known));
                  }
                  throw new Error("Failed pattern match at ADW.Recording (line 129, column 17 - line 131, column 93): " + [v1.constructor.name]);
                }
                throw new Error("Failed pattern match at ADW.Recording (line 127, column 5 - line 131, column 93): " + [v.constructor.name]);
              };
            };
          };
        };
      };
    };
    var endedProblem = function(k) {
      if (k.ended) {
        return new Just("is ended twice");
      }
      if (!k.started) {
        return new Just("ends without a start");
      }
      if (otherwise) {
        return Nothing.value;
      }
      throw new Error("Failed pattern match at ADW.Recording (line 110, column 3 - line 113, column 26): " + [k.constructor.name]);
    };
    var judge = function(n) {
      return function(known) {
        return function(e) {
          if (e.o instanceof RunStarted) {
            if (e.o.value0.run !== runId) {
              return new Left(why(n)(e)("names another run than the header of the recording"));
            }
            if (n > 1) {
              return new Left(why(n)(e)("a run is started twice"));
            }
            if (otherwise) {
              return new Right(known);
            }
          }
          if (e.o instanceof CheckRequested) {
            var $55 = isJust(knownRequest(e.o.value0.request)(known));
            if ($55) {
              return new Left(why(n)(e)("the request `" + (e.o.value0.request + "` is asked for twice")));
            }
            return new Right(append12(known)([{
              request: e.o.value0.request,
              started: false,
              ended: false
            }]));
          }
          if (e.o instanceof CheckStarted) {
            return ofRequest(n)(e)(e.o.value0.request)(known)(startedProblem)(markStarted);
          }
          if (e.o instanceof CheckFinished) {
            return ofRequest(n)(e)(e.o.value0.request)(known)(endedProblem)(markEnded);
          }
          if (e.o instanceof CheckRefused) {
            return ofRequest(n)(e)(e.o.value0.request)(known)(refusedProblem)(markEnded);
          }
          if (e.o instanceof CheckWaited) {
            return ofRequest(n)(e)(e.o.value0.request)(known)(waitedProblem)(identity4);
          }
          if (e.o instanceof CheckAbandoned) {
            return ofRequest(n)(e)(e.o.value0.request)(known)(refusedProblem)(markEnded);
          }
          if (e.o instanceof Reconciled) {
            var $68 = e.o.value0.about !== "" && !isJust(knownRequest(e.o.value0.about)(known));
            if ($68) {
              return new Left(why(n)(e)("reconciles the request `" + (e.o.value0.about + "`, which was never asked for")));
            }
            return new Right(known);
          }
          return new Right(known);
        };
      };
    };
    var go = function(v) {
      return function(v1) {
        return function(v2) {
          if (v2.length === 0) {
            return new Right(unit);
          }
          var v3 = uncons(v2);
          if (v3 instanceof Nothing) {
            return new Right(unit);
          }
          if (v3 instanceof Just) {
            return bind1(judge(v)(v1)(v3.value0.head))(function(known$prime) {
              return go(v + 1 | 0)(known$prime)(v3.value0.tail);
            });
          }
          throw new Error("Failed pattern match at ADW.Recording (line 68, column 25 - line 72, column 29): " + [v3.constructor.name]);
        };
      };
    };
    return go(1)([])(entries);
  };
};
var changes = /* @__PURE__ */ function() {
  return [{
    k: "first-candidate",
    v: FirstCandidate.value
  }, {
    k: "source-changed",
    v: SourceChanged.value
  }, {
    k: "tests-changed",
    v: TestsChanged.value
  }, {
    k: "prose-changed",
    v: ProseChanged.value
  }];
}();
var observation = function(o) {
  return function(v) {
    if (v === "run-started") {
      return bind1(str("run")(o))(function(run3) {
        return bind1(pick("variant")(variants)(o))(function(variant) {
          return pure2(new RunStarted({
            run: run3,
            variant
          }));
        });
      });
    }
    if (v === "decision-recorded") {
      return map12(DecisionRecorded.create)(decision(o));
    }
    if (v === "scope-changed") {
      return bind1($$int("revision")(o))(function(revision) {
        return bind1(ints("added")(o))(function(added) {
          return bind1(str("decision")(o))(function(decisionId) {
            return pure2(new ScopeChanged({
              revision,
              added,
              decision: decisionId
            }));
          });
        });
      });
    }
    if (v === "policy-changed") {
      return map12(function(text) {
        return new PolicyChanged({
          text
        });
      })(str("text")(o));
    }
    if (v === "candidate-recorded") {
      return bind1(str("sha")(o))(function(sha) {
        return bind1(pick("change")(changes)(o))(function(change) {
          return pure2(new CandidateRecorded({
            sha,
            change
          }));
        });
      });
    }
    if (v === "check-requested") {
      return bind1(str("request")(o))(function(request) {
        return bind1(pick("check")(checks)(o))(function(check) {
          return bind1(str("sha")(o))(function(sha) {
            return pure2(new CheckRequested({
              request,
              check,
              sha
            }));
          });
        });
      });
    }
    if (v === "check-refused") {
      return bind1(str("request")(o))(function(request) {
        return bind1(str("by")(o))(function(by) {
          return pure2(new CheckRefused({
            request,
            by
          }));
        });
      });
    }
    if (v === "check-abandoned") {
      return bind1(str("request")(o))(function(request) {
        return bind1(str("by")(o))(function(by) {
          return pure2(new CheckAbandoned({
            request,
            by
          }));
        });
      });
    }
    if (v === "check-started") {
      return bind1(str("request")(o))(function(request) {
        return bind1(nums("loads")(o))(function(loads) {
          return pure2(new CheckStarted({
            request,
            loads
          }));
        });
      });
    }
    if (v === "check-waited") {
      return bind1(str("request")(o))(function(request) {
        return bind1(num("seconds")(o))(function(seconds) {
          return bind1(str("result")(o))(function(result) {
            return pure2(new CheckWaited({
              request,
              seconds,
              result
            }));
          });
        });
      });
    }
    if (v === "check-finished") {
      return bind1(str("request")(o))(function(request) {
        return bind1(str("outcome")(o))(function(outcomeName$prime) {
          return bind1(function() {
            if (outcomeName$prime === "passed") {
              return new Right(Passed.value);
            }
            if (outcomeName$prime === "failed") {
              return new Right(Failed.value);
            }
            if (outcomeName$prime === "unknown") {
              return map12(Unknown.create)(str("outcomeNote")(o));
            }
            return new Left("field `outcome`: `" + (outcomeName$prime + "` is not passed, failed or unknown"));
          }())(function(outcome) {
            return bind1(num("seconds")(o))(function(seconds) {
              return bind1($$int("passed")(o))(function(passed) {
                return bind1($$int("failed")(o))(function(failed) {
                  return pure2(new CheckFinished({
                    request,
                    outcome,
                    seconds,
                    passed,
                    failed
                  }));
                });
              });
            });
          });
        });
      });
    }
    if (v === "coach-recorded") {
      return bind1($$int("round")(o))(function(round3) {
        return bind1(str("reader")(o))(function(reader) {
          return pure2(new CoachRecorded({
            round: round3,
            reader
          }));
        });
      });
    }
    if (v === "grade-recorded") {
      return map12(GradeRecorded.create)(grade(o));
    }
    if (v === "evidence-reviewed") {
      return bind1(str("verdict")(o))(function(verdict) {
        return bind1(str("reader")(o))(function(reader) {
          return pure2(new EvidenceReviewed({
            verdict,
            reader
          }));
        });
      });
    }
    if (v === "reconciled") {
      return bind1(str("about")(o))(function(about) {
        return bind1(str("text")(o))(function(text) {
          return pure2(new Reconciled({
            about,
            text
          }));
        });
      });
    }
    return new Left("unknown kind `" + (v + "`"));
  };
};
var entry = function(basis) {
  return function(v) {
    return ctx("entry " + (show12(v.i) + ": "))(bind1(object("not an object")(v.x))(function(o) {
      return bind1(str("source")(o))(function(source) {
        return bind1(str("at")(o))(function(at) {
          return bind1(str("kind")(o))(function(kind) {
            return bind1(observation(o)(kind))(function(obs) {
              return bind1(function() {
                var $82 = eq12(basis)(Synthetic.value) || !$$null(source);
                if ($82) {
                  return new Right(unit);
                }
                return new Left("an entry of an observed recording names no source");
              }())(function() {
                return pure2({
                  source,
                  at,
                  o: obs
                });
              });
            });
          });
        });
      });
    }));
  };
};
var decodeRecording = function(j) {
  var started = function(e) {
    if (e.o instanceof RunStarted) {
      return true;
    }
    return false;
  };
  return bind1(object("the recording")(j))(function(o) {
    return bind1(pick("basis")([{
      k: basisName(Observed.value),
      v: Observed.value
    }, {
      k: basisName(Synthetic.value),
      v: Synthetic.value
    }])(o))(function(basis) {
      return bind1(str("run")(o))(function(run3) {
        return bind1(str("note")(o))(function(noteText) {
          return bind1(strs("unknowns")(o))(function(unknowns) {
            return bind1(field("entries")(toArray)(o))(function(raw) {
              return bind1(traverse2(entry(basis))(mapWithIndex2(function(i) {
                return function(x) {
                  return {
                    i: i + 1 | 0,
                    x
                  };
                };
              })(raw)))(function(entries) {
                return bind1(function() {
                  var v = index(entries)(0);
                  if (v instanceof Just && started(v.value0)) {
                    return new Right(unit);
                  }
                  return new Left("entry 1: a recording begins with run-started");
                }())(function() {
                  return bind1(checkHistory(run3)(entries))(function() {
                    return pure2({
                      basis,
                      run: run3,
                      note: noteText,
                      unknowns,
                      entries
                    });
                  });
                });
              });
            });
          });
        });
      });
    });
  });
};

// output/Data.String.CodePoints/foreign.js
var hasArrayFrom = typeof Array.from === "function";
var hasStringIterator = typeof Symbol !== "undefined" && Symbol != null && typeof Symbol.iterator !== "undefined" && typeof String.prototype[Symbol.iterator] === "function";
var hasFromCodePoint = typeof String.prototype.fromCodePoint === "function";
var hasCodePointAt = typeof String.prototype.codePointAt === "function";
var _unsafeCodePointAt0 = function(fallback) {
  return hasCodePointAt ? function(str2) {
    return str2.codePointAt(0);
  } : fallback;
};
var _toCodePointArray = function(fallback) {
  return function(unsafeCodePointAt0) {
    if (hasArrayFrom) {
      return function(str2) {
        return Array.from(str2, unsafeCodePointAt0);
      };
    }
    return fallback;
  };
};

// output/Data.Enum/foreign.js
function toCharCode(c) {
  return c.charCodeAt(0);
}
function fromCharCode(c) {
  return String.fromCharCode(c);
}
// output/Data.Enum/index.js
var bottom1 = /* @__PURE__ */ bottom(boundedChar);
var top1 = /* @__PURE__ */ top(boundedChar);
var fromEnum = function(dict) {
  return dict.fromEnum;
};
var defaultSucc = function(toEnum$prime) {
  return function(fromEnum$prime) {
    return function(a) {
      return toEnum$prime(fromEnum$prime(a) + 1 | 0);
    };
  };
};
var defaultPred = function(toEnum$prime) {
  return function(fromEnum$prime) {
    return function(a) {
      return toEnum$prime(fromEnum$prime(a) - 1 | 0);
    };
  };
};
var charToEnum = function(n) {
  var $173 = n >= toCharCode(bottom1) && n <= toCharCode(top1);
  if ($173) {
    return new Just(fromCharCode(n));
  }
  return Nothing.value;
};
var enumChar = {
  succ: /* @__PURE__ */ defaultSucc(charToEnum)(toCharCode),
  pred: /* @__PURE__ */ defaultPred(charToEnum)(toCharCode),
  Ord0: function() {
    return ordChar;
  }
};
var boundedEnumChar = /* @__PURE__ */ function() {
  return {
    cardinality: toCharCode(top1) - toCharCode(bottom1) | 0,
    toEnum: charToEnum,
    fromEnum: toCharCode,
    Bounded0: function() {
      return boundedChar;
    },
    Enum1: function() {
      return enumChar;
    }
  };
}();

// output/Data.String.CodeUnits/foreign.js
var length2 = function(s) {
  return s.length;
};
var drop2 = function(n) {
  return function(s) {
    return s.substring(n);
  };
};

// output/Data.String.Unsafe/foreign.js
var charAt = function(i) {
  return function(s) {
    if (i >= 0 && i < s.length)
      return s.charAt(i);
    throw new Error("Data.String.Unsafe.charAt: Invalid index.");
  };
};
// output/Data.String.CodePoints/index.js
var fromEnum2 = /* @__PURE__ */ fromEnum(boundedEnumChar);
var map9 = /* @__PURE__ */ map(functorMaybe);
var unfoldr2 = /* @__PURE__ */ unfoldr(unfoldableArray);
var unsurrogate = function(lead) {
  return function(trail) {
    return (((lead - 55296 | 0) * 1024 | 0) + (trail - 56320 | 0) | 0) + 65536 | 0;
  };
};
var isTrail = function(cu) {
  return 56320 <= cu && cu <= 57343;
};
var isLead = function(cu) {
  return 55296 <= cu && cu <= 56319;
};
var uncons2 = function(s) {
  var v = length2(s);
  if (v === 0) {
    return Nothing.value;
  }
  if (v === 1) {
    return new Just({
      head: fromEnum2(charAt(0)(s)),
      tail: ""
    });
  }
  var cu1 = fromEnum2(charAt(1)(s));
  var cu0 = fromEnum2(charAt(0)(s));
  var $43 = isLead(cu0) && isTrail(cu1);
  if ($43) {
    return new Just({
      head: unsurrogate(cu0)(cu1),
      tail: drop2(2)(s)
    });
  }
  return new Just({
    head: cu0,
    tail: drop2(1)(s)
  });
};
var unconsButWithTuple = function(s) {
  return map9(function(v) {
    return new Tuple(v.head, v.tail);
  })(uncons2(s));
};
var toCodePointArrayFallback = function(s) {
  return unfoldr2(unconsButWithTuple)(s);
};
var unsafeCodePointAt0Fallback = function(s) {
  var cu0 = fromEnum2(charAt(0)(s));
  var $47 = isLead(cu0) && length2(s) > 1;
  if ($47) {
    var cu1 = fromEnum2(charAt(1)(s));
    var $48 = isTrail(cu1);
    if ($48) {
      return unsurrogate(cu0)(cu1);
    }
    return cu0;
  }
  return cu0;
};
var unsafeCodePointAt0 = /* @__PURE__ */ _unsafeCodePointAt0(unsafeCodePointAt0Fallback);
var toCodePointArray = /* @__PURE__ */ _toCodePointArray(toCodePointArrayFallback)(unsafeCodePointAt0);
var length3 = function($74) {
  return length(toCodePointArray($74));
};

// output/ADW.Report/index.js
var eq9 = /* @__PURE__ */ eq(eqVerdict);
var eq13 = /* @__PURE__ */ eq(/* @__PURE__ */ eqMaybe(eqAction));
var eq24 = /* @__PURE__ */ eq(eqLaunchStatus);
var notEq1 = /* @__PURE__ */ notEq(eqCheckKind);
var show4 = /* @__PURE__ */ show(showNumber);
var sum2 = /* @__PURE__ */ sum(foldableArray)(semiringNumber);
var map10 = /* @__PURE__ */ map(functorArray);
var fromHomogeneous2 = /* @__PURE__ */ fromHomogeneous();
var eq33 = /* @__PURE__ */ eq(eqCheckKind);
var show13 = /* @__PURE__ */ show(showInt);
var append13 = /* @__PURE__ */ append(semigroupArray);
var unmetOf2 = function(x) {
  return length(filter(function(c) {
    return eq9(c.verdict)(NotMet.value);
  })(x.g.criteria));
};
var tally = function(ls) {
  var keep = function(f) {
    return filter(f)(ls);
  };
  return {
    denied: keep(function(l) {
      return eq13(l.decision)(new Just(Deny.value)) && l.started;
    }),
    held: keep(function(l) {
      return eq13(l.decision)(new Just(Hold.value)) && l.started;
    }),
    allowed: keep(function(l) {
      return eq13(l.decision)(new Just(Allow.value)) && l.started;
    }),
    unknown: keep(function(l) {
      if (l.outcome instanceof Just && l.outcome.value0 instanceof Unknown) {
        return true;
      }
      return false;
    }),
    never: keep(function(l) {
      return eq24(statusOf(l))(Abandoned.value);
    }),
    refused: keep(function(l) {
      return l.refused !== "";
    })
  };
};
var tableRows = function(s) {
  return filter(function(l) {
    return notEq1(l.check)(FocusedTests.value) && notEq1(l.check)(Typecheck.value);
  })(s.requests);
};
var secs = function(n) {
  return show4(toNumber2(round2(n * 100)) / 100);
};
var secondsOf = function(ls) {
  return sum2(map10(function(l) {
    return l.seconds;
  })(ls));
};
var pad = function(n) {
  return function(s) {
    if (length3(s) >= n) {
      return s;
    }
    if (otherwise) {
      var spaces = function(v) {
        if (v === 0) {
          return "";
        }
        return " " + spaces(v - 1 | 0);
      };
      return s + spaces(n - length3(s) | 0);
    }
    throw new Error("Failed pattern match at ADW.Report (line 66, column 1 - line 66, column 31): " + [n.constructor.name, s.constructor.name]);
  };
};
var obj = function() {
  return function(r) {
    return id(fromHomogeneous2(r));
  };
};
var obj1 = /* @__PURE__ */ obj();
var violationJson = function(v) {
  return obj1({
    seq: id(toNumber2(v.seq)),
    at: id(v.at),
    source: id(v.source),
    observation: id(v.observation),
    text: id(v.text)
  });
};
var maybeJson = function(v) {
  return function(v1) {
    if (v1 instanceof Just) {
      return v(v1.value0);
    }
    if (v1 instanceof Nothing) {
      return jsonNull;
    }
    throw new Error("Failed pattern match at ADW.Report (line 284, column 1 - line 284, column 54): " + [v.constructor.name, v1.constructor.name]);
  };
};
var launchJson = function(l) {
  return obj1({
    request: id(l.request),
    check: id(checkName(l.check)),
    head: id(l.sha),
    policy: maybeJson(function($58) {
      return id(actionName($58));
    })(l.decision),
    started: id(l.started),
    refusedBy: id(l.refused),
    waitedSeconds: id(l.waited),
    status: id(function() {
      var v = statusOf(l);
      if (v instanceof Pending) {
        return "pending";
      }
      if (v instanceof Refused) {
        return "refused";
      }
      if (v instanceof Abandoned) {
        return "abandoned";
      }
      if (v instanceof Waiting) {
        return "waiting";
      }
      if (v instanceof InFlight) {
        return "in-flight";
      }
      if (v instanceof Finished) {
        return "finished";
      }
      throw new Error("Failed pattern match at ADW.Report (line 264, column 27 - line 270, column 29): " + [v.constructor.name]);
    }()),
    outcome: maybeJson(function(o) {
      return id(outcomeName(o));
    })(l.outcome),
    workerSeconds: id(l.seconds)
  });
};
var interventionJson = function(i) {
  return obj1({
    seq: id(toNumber2(i.seq)),
    at: id(i.at),
    source: id(i.source),
    observation: id(i.observation),
    action: id(actionName(i.action)),
    rule: id(i.rule),
    subject: id(i.subject),
    reason: id(i.reason),
    detail: id(map10(id)(i.detail))
  });
};
var fullChecks = function(s) {
  return filter(function(l) {
    return eq33(l.check)(UnitSuite.value) || eq33(l.check)(E2eSweep.value);
  })(s.requests);
};
var reportJson = function(p) {
  return function(rec) {
    return function(r) {
      var count$prime = function(ls) {
        return id(toNumber2(length(ls)));
      };
      var launchesJson = function(ls) {
        return obj1({
          count: count$prime(ls),
          workerSeconds: id(secondsOf(ls)),
          requests: id(map10(function(l) {
            return id(l.request);
          })(ls))
        });
      };
      var waitsJson = function(ls) {
        return obj1({
          count: count$prime(ls),
          waitSeconds: id(sum2(map10(function(l) {
            return l.waited;
          })(ls))),
          requests: id(map10(function(l) {
            return id(l.request);
          })(ls))
        });
      };
      var allT = tally(fullChecks(r.state));
      return stringifyWithIndent(2)(obj1({
        tool: id("adw-replay"),
        schema: id(1),
        readOnly: id(true),
        basis: id(basisName(r.basis)),
        policy: id(p.version),
        run: id(r.state.run),
        observations: id(toNumber2(length(rec.entries))),
        interventions: id(map10(interventionJson)(r.interventions)),
        fullChecks: id(map10(launchJson)(fullChecks(r.state))),
        repeatedWork: obj1({
          unitOfTime: id("seconds read from the logs of launches; not a saving"),
          deniedThenStarted: launchesJson(allT.denied),
          heldThenStarted: launchesJson(allT.held),
          allowedThenStarted: launchesJson(allT.allowed),
          unknownOutcome: launchesJson(allT.unknown),
          neverStartedAfterWait: waitsJson(allT.never),
          refusedBeforeStart: launchesJson(allT.refused),
          tokenCost: id("unknown")
        }),
        unknowns: id(map10(id)(rec.unknowns)),
        endState: obj1({
          acceptedCandidate: maybeJson(function(g) {
            return id(g.sha);
          })(r.state.accepted),
          awaitingReconciliation: id(map10(id)(r.state.awaiting)),
          acceptancesInvalidatedByScopeChange: id(map10(function(g) {
            return obj1({
              round: id(toNumber2(g.round)),
              head: id(g.sha)
            });
          })(r.state.invalidated)),
          pausedBy: maybeJson(id)(r.state.paused),
          scopeRevision: id(toNumber2(r.state.revision))
        }),
        violation: maybeJson(violationJson)(r.violation)
      }));
    };
  };
};
var count = function(ls) {
  return show13(length(ls));
};
var reportText = function(p) {
  return function(rec) {
    return function(r) {
      var said = function(l) {
        if (l.decision instanceof Just) {
          return actionName(l.decision.value0);
        }
        if (l.decision instanceof Nothing) {
          return "-";
        }
        throw new Error("Failed pattern match at ADW.Report (line 128, column 12 - line 130, column 19): " + [l.decision.constructor.name]);
      };
      var roundLine = function(x) {
        return "  " + joinWith("  ")([pad(6)(show13(x.g.round)), pad(10)(x.g.sha), pad(12)(x.g.grader), pad(6)(show4(x.g.score)), pad(6)(show13(x.g.high) + (" " + (show13(x.g.medium) + (" " + show13(x.g.low))))), show13(unmetOf2(x))]);
      };
      var outcome = function(l) {
        var v = statusOf(l);
        if (v instanceof Pending) {
          return "pending: no start";
        }
        if (v instanceof Refused) {
          return "refused before start";
        }
        if (v instanceof Waiting) {
          return "waiting: no start yet";
        }
        if (v instanceof Abandoned) {
          return "waited, then given up: no start";
        }
        if (v instanceof InFlight) {
          return "in flight: no end";
        }
        if (v instanceof Finished) {
          if (l.outcome instanceof Just) {
            return "ended " + (outcomeName(l.outcome.value0) + (" " + (show13(l.passed) + ("/" + show13(l.failed)))));
          }
          if (l.outcome instanceof Nothing) {
            return "ended";
          }
          throw new Error("Failed pattern match at ADW.Report (line 137, column 17 - line 139, column 25): " + [l.outcome.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Report (line 131, column 15 - line 139, column 25): " + [v.constructor.name]);
      };
      var lsOf = function(c) {
        return filter(function(l) {
          return eq33(l.check)(c);
        })(fullChecks(r.state));
      };
      var line = function(label) {
        return function(ls) {
          return "    " + (pad(52)(label) + (count(ls) + function() {
            var $46 = length(ls) > 0;
            if ($46) {
              return "  (" + (secs(secondsOf(ls)) + " s)");
            }
            return "";
          }()));
        };
      };
      var perCheck = function(c) {
        var ls = lsOf(c);
        var t = tally(ls);
        return append13(["  " + (checkName(c) + (": " + (count(ls) + (" requests, " + (count(filter(function(l) {
          return l.started;
        })(ls)) + " started")))))])(append13([line("started although the policy would DENY")(t.denied)])(append13([line("started although the policy would HOLD")(t.held)])(append13([line("started with an allowance")(t.allowed)])(append13([line("outcome unknown: a reconciliation is required")(t.unknown)])(append13([line("refused before a start (no launch)")(t.refused)])([line("waited and never started (wait, no worker minute)")(t.never)]))))));
      };
      var launchLine = function(l) {
        return "  " + joinWith("  ")([pad(15)(l.request), pad(15)(checkName(l.check)), pad(10)(l.sha), pad(7)(said(l)), pad(9)(function() {
          if (l.started) {
            return "yes";
          }
          return "no";
        }()), pad(22)(outcome(l)), secs(l.seconds)]);
      };
      var kinds = [UnitSuite.value, E2eSweep.value];
      var interventionLine = function(i) {
        return "  " + (pad(5)(show13(i.seq) + ".") + (pad(21)(function() {
          var $48 = i.at === "";
          if ($48) {
            return "(time not recorded)";
          }
          return i.at;
        }()) + (" [" + (actionName(i.action) + ("] " + (i.rule + (" \u2014 " + (i.subject + (": " + (i.reason + joinWith("")(map10(function(d) {
          return `
        - ` + d;
        })(i.detail))))))))))));
      };
      var header = ["adw-replay \u2014 RFC-056 phase 1, policy " + (p.version + ". READ-ONLY REPLAY."), "Nothing here happened: no worker was started, and nothing was allowed, denied or held in fact.", function() {
        if (r.basis instanceof Observed) {
          return "basis: OBSERVED \u2014 the record of a run; every observation names the file it was read from.";
        }
        if (r.basis instanceof Synthetic) {
          return "basis: SYNTHETIC \u2014 not the record of any run; it shows what the policy would do.";
        }
        throw new Error("Failed pattern match at ADW.Report (line 104, column 7 - line 106, column 104): " + [r.basis.constructor.name]);
      }(), "run: " + (r.state.run + (" (" + (variantName(r.state.variant) + ("), scope revision " + (show13(r.state.revision) + ("; " + (show13(length(rec.entries)) + " observations."))))))), "note of the record: " + rec.note, "", "Rounds as recorded:", "  " + joinWith("  ")([pad(6)("round"), pad(10)("head"), pad(12)("grader"), pad(6)("score"), pad(6)("H M L"), "not met"])];
      var decisionLine = function(d) {
        return "  " + (d.id + (" by " + (d.by + (": " + (subjectName(d.subject) + (" " + (d.about + (" \u2014 " + d.text))))))));
      };
      var count$prime = function(xs) {
        return show13(length(xs));
      };
      var allT = tally(fullChecks(r.state));
      var repeated = append13(["Repeated work \u2014 counts read from the record. They are NOT a saving."])(append13(concatMap(perCheck)(kinds))(["  In all: " + (count(allT.denied) + (" launches the policy would have denied (" + (secs(secondsOf(allT.denied)) + (" s of worker time) and " + (count(allT.held) + (" it would have held (" + (secs(secondsOf(allT.held)) + (" s); " + (count(allT.unknown) + (" with no verdict (" + (secs(secondsOf(allT.unknown)) + (" s); " + (count(allT.never) + (" that waited " + (secs(sum2(map10(function(l) {
        return l.waited;
      })(allT.never))) + " s and never started."))))))))))))))), "  A launch denied is not work avoided: the same check may be needed at the final gate, and a finding an early launch made comes later.", "  Token cost: unknown. The logs of an observed recording hold none, and this tool estimates nothing."]));
      var accepted = function() {
        if (r.state.accepted instanceof Just) {
          return r.state.accepted.value0.sha + (" (round " + (show13(r.state.accepted.value0.round) + (", score " + (show4(r.state.accepted.value0.score) + (", " + (r.state.accepted.value0.grader + "): the only candidate with a final allowance"))))));
        }
        if (r.state.accepted instanceof Nothing) {
          return "none";
        }
        throw new Error("Failed pattern match at ADW.Report (line 176, column 14 - line 178, column 22): " + [r.state.accepted.constructor.name]);
      }();
      var theEnd = append13(["The state at the end of the record:", "  accepted candidate: " + accepted, "  awaiting a reconciliation: " + function() {
        var $52 = length(r.state.awaiting) === 0;
        if ($52) {
          return "none";
        }
        return joinWith(", ")(r.state.awaiting);
      }(), "  acceptances a scope change took away: " + function() {
        var $53 = length(r.state.invalidated) === 0;
        if ($53) {
          return "none";
        }
        return joinWith(", ")(map10(function(g) {
          return "round " + (show13(g.round) + (" (" + (g.sha + ")")));
        })(r.state.invalidated));
      }(), "  paused: " + function() {
        if (r.state.paused instanceof Just) {
          return "yes, by " + r.state.paused.value0;
        }
        if (r.state.paused instanceof Nothing) {
          return "no";
        }
        throw new Error("Failed pattern match at ADW.Report (line 186, column 24 - line 188, column 24): " + [r.state.paused.constructor.name]);
      }()])(function() {
        if (r.violation instanceof Just) {
          return ["", "VIOLATION at observation " + (show13(r.violation.value0.seq) + (" (" + (r.violation.value0.observation + (", " + (r.violation.value0.at + (", " + (r.violation.value0.source + ("): " + (r.violation.value0.text + " The replay stopped there.")))))))))];
        }
        if (r.violation instanceof Nothing) {
          return [];
        }
        throw new Error("Failed pattern match at ADW.Report (line 190, column 10 - line 192, column 22): " + [r.violation.constructor.name]);
      }());
      return joinWith(`
`)(append13(header)(append13(map10(roundLine)(r.state.grades))(append13([""])(append13(["Decisions on record:"])(append13(map10(decisionLine)(r.state.decisions))(append13([""])(append13(["Interventions (" + (count$prime(r.interventions) + "): what the policy WOULD do. Nothing was done. The number is the observation.")])(append13(map10(interventionLine)(r.interventions))(append13([""])(append13(["Full checks as recorded (a request is not a start; a wait is not a launch):"])(append13(["  " + joinWith("  ")([pad(15)("request"), pad(15)("check"), pad(10)("head"), pad(7)("policy"), pad(9)("started"), pad(22)("outcome"), "worker s"])])(append13(map10(launchLine)(tableRows(r.state)))(append13([""])(append13(repeated)(append13([""])(append13(["Unknowns of the record (kept, not filled):"])(append13(map10(function(u) {
        return "  - " + u;
      })(rec.unknowns))(append13([""])(theEnd)))))))))))))))))));
    };
  };
};

// output/Data.Argonaut.Parser/foreign.js
function _jsonParser(fail, succ, s) {
  try {
    return succ(JSON.parse(s));
  } catch (e) {
    return fail(e.message);
  }
}

// output/Data.Argonaut.Parser/index.js
var jsonParser = function(j) {
  return _jsonParser(Left.create, Right.create, j);
};

// output/Effect.Class/index.js
var monadEffectEffect = {
  liftEffect: /* @__PURE__ */ identity(categoryFn),
  Monad0: function() {
    return monadEffect;
  }
};
var liftEffect = function(dict) {
  return dict.liftEffect;
};

// output/Effect.Console/foreign.js
var log2 = function(s) {
  return function() {
    console.log(s);
  };
};
var error = function(s) {
  return function() {
    console.error(s);
  };
};
// output/Effect.Class.Console/index.js
var log3 = function(dictMonadEffect) {
  var $67 = liftEffect(dictMonadEffect);
  return function($68) {
    return $67(log2($68));
  };
};
var error2 = function(dictMonadEffect) {
  var $79 = liftEffect(dictMonadEffect);
  return function($80) {
    return $79(error($80));
  };
};

// output/Effect.Exception/foreign.js
function catchException(c) {
  return function(t) {
    return function() {
      try {
        return t();
      } catch (e) {
        if (e instanceof Error || Object.prototype.toString.call(e) === "[object Error]") {
          return c(e)();
        } else {
          return c(new Error(e.toString()))();
        }
      }
    };
  };
}

// output/Effect.Exception/index.js
var pure3 = /* @__PURE__ */ pure(applicativeEffect);
var map11 = /* @__PURE__ */ map(functorEffect);
var $$try = function(action) {
  return catchException(function($3) {
    return pure3(Left.create($3));
  })(map11(Right.create)(action));
};

// output/Node.Encoding/index.js
var ASCII = /* @__PURE__ */ function() {
  function ASCII2() {}
  ASCII2.value = new ASCII2;
  return ASCII2;
}();
var UTF8 = /* @__PURE__ */ function() {
  function UTF82() {}
  UTF82.value = new UTF82;
  return UTF82;
}();
var UTF16LE = /* @__PURE__ */ function() {
  function UTF16LE2() {}
  UTF16LE2.value = new UTF16LE2;
  return UTF16LE2;
}();
var UCS2 = /* @__PURE__ */ function() {
  function UCS22() {}
  UCS22.value = new UCS22;
  return UCS22;
}();
var Base64 = /* @__PURE__ */ function() {
  function Base642() {}
  Base642.value = new Base642;
  return Base642;
}();
var Base64Url = /* @__PURE__ */ function() {
  function Base64Url2() {}
  Base64Url2.value = new Base64Url2;
  return Base64Url2;
}();
var Latin1 = /* @__PURE__ */ function() {
  function Latin12() {}
  Latin12.value = new Latin12;
  return Latin12;
}();
var Binary = /* @__PURE__ */ function() {
  function Binary2() {}
  Binary2.value = new Binary2;
  return Binary2;
}();
var Hex = /* @__PURE__ */ function() {
  function Hex2() {}
  Hex2.value = new Hex2;
  return Hex2;
}();
var showEncoding = {
  show: function(v) {
    if (v instanceof ASCII) {
      return "ASCII";
    }
    if (v instanceof UTF8) {
      return "UTF8";
    }
    if (v instanceof UTF16LE) {
      return "UTF16LE";
    }
    if (v instanceof UCS2) {
      return "UCS2";
    }
    if (v instanceof Base64) {
      return "Base64";
    }
    if (v instanceof Base64Url) {
      return "Base64Url";
    }
    if (v instanceof Latin1) {
      return "Latin1";
    }
    if (v instanceof Binary) {
      return "Binary";
    }
    if (v instanceof Hex) {
      return "Hex";
    }
    throw new Error("Failed pattern match at Node.Encoding (line 22, column 1 - line 31, column 19): " + [v.constructor.name]);
  }
};

// output/Node.FS.Sync/foreign.js
import {
  accessSync,
  copyFileSync,
  mkdtempSync,
  renameSync,
  truncateSync,
  chownSync,
  chmodSync,
  statSync,
  lstatSync,
  linkSync,
  symlinkSync,
  readlinkSync,
  realpathSync,
  unlinkSync,
  rmdirSync,
  rmSync,
  mkdirSync,
  readdirSync,
  utimesSync,
  readFileSync,
  writeFileSync,
  appendFileSync,
  existsSync,
  openSync,
  readSync,
  writeSync,
  fsyncSync,
  closeSync
} from "fs";
// output/Node.FS.Constants/foreign.js
import { constants } from "fs";
var f_OK = constants.F_OK;
var r_OK = constants.R_OK;
var w_OK = constants.W_OK;
var x_OK = constants.X_OK;
var copyFile_EXCL = constants.COPYFILE_EXCL;
var copyFile_FICLONE = constants.COPYFILE_FICLONE;
var copyFile_FICLONE_FORCE = constants.COPYFILE_FICLONE_FORCE;
// output/Node.FS.Sync/index.js
var show5 = /* @__PURE__ */ show(showEncoding);
var readTextFile = function(encoding) {
  return function(file) {
    return function() {
      return readFileSync(file, {
        encoding: show5(encoding)
      });
    };
  };
};

// output/Node.Process/foreign.js
import process from "process";
var abortImpl = process.abort ? () => process.abort() : null;
var argv = () => process.argv.slice();
var channelRefImpl = process.channel && process.channel.ref ? () => process.channel.ref() : null;
var channelUnrefImpl = process.channel && process.channel.unref ? () => process.channel.unref() : null;
var debugPort = process.debugPort;
var disconnectImpl = process.disconnect ? () => process.disconnect() : null;
var setExitCodeImpl = (code) => {
  process.exitCode = code;
};
var pid = process.pid;
var platformStr = process.platform;
var ppid = process.ppid;
var stdin = process.stdin;
var stdout = process.stdout;
var stderr = process.stderr;
var stdinIsTTY = process.stdinIsTTY;
var stdoutIsTTY = process.stdoutIsTTY;
var stderrIsTTY = process.stderrIsTTY;
var version = process.version;
// output/Node.Process/index.js
var setExitCode = function(code) {
  return function() {
    return setExitCodeImpl(code);
  };
};

// output/ADW.CLI/index.js
var error4 = /* @__PURE__ */ error2(monadEffectEffect);
var bind12 = /* @__PURE__ */ bind(bindEither);
var log4 = /* @__PURE__ */ log3(monadEffectEffect);
var usage = /* @__PURE__ */ function() {
  return `usage: bun adws/engine/bundle/adw-replay.js <recording.json> [--json]
` + (`  A read-only replay of a recorded run (RFC-056 phase 1): it starts no worker and writes nothing.
` + "  --json  print the report as JSON (schema 1) instead of text");
}();
var run3 = function(path) {
  return function(asJson) {
    return function __do() {
      var read4 = $$try(readTextFile(UTF8.value)(path))();
      if (read4 instanceof Left) {
        error4("adw-replay: cannot read " + path)();
        return setExitCode(2)();
      }
      if (read4 instanceof Right) {
        var v = bind12(jsonParser(read4.value0))(decodeRecording);
        if (v instanceof Left) {
          error4("adw-replay: the recording is refused: " + v.value0)();
          error4("  Nothing was replayed. A recording with a missing field, a value of another kind or an unknown name is refused whole.")();
          return setExitCode(2)();
        }
        if (v instanceof Right) {
          var result = replay(policy)(v.value0.basis)(v.value0.entries);
          var report = function() {
            if (asJson) {
              return reportJson(policy)(v.value0)(result);
            }
            return reportText(policy)(v.value0)(result);
          }();
          log4(report)();
          if (result.violation instanceof Just) {
            return setExitCode(3)();
          }
          if (result.violation instanceof Nothing) {
            return unit;
          }
          throw new Error("Failed pattern match at ADW.CLI (line 63, column 9 - line 65, column 31): " + [result.violation.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.CLI (line 50, column 19 - line 65, column 31): " + [v.constructor.name]);
      }
      throw new Error("Failed pattern match at ADW.CLI (line 46, column 3 - line 65, column 31): " + [read4.constructor.name]);
    };
  };
};
var main = function __do() {
  var args = map(functorEffect)(drop(2))(argv)();
  if (args.length === 1) {
    return run3(args[0])(false)();
  }
  if (args.length === 2 && args[1] === "--json") {
    return run3(args[0])(true)();
  }
  if (args.length === 2 && args[0] === "--json") {
    return run3(args[1])(true)();
  }
  error4(usage)();
  return setExitCode(2)();
};

// entry.js
main();
