// @bun
// bundle/adw-gate.js — made by adws/engine/build.sh with purs 0.15.16 and package set 82.0.1. Do not edit it.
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
var $$const = function(a) {
  return function(v) {
    return a;
  };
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

// output/Data.Unit/foreign.js
var unit = undefined;
// output/Data.Functor/index.js
var map = function(dict) {
  return dict.map;
};
var functorArray = {
  map: arrayMap
};
// output/Control.Apply/index.js
var apply = function(dict) {
  return dict.apply;
};

// output/Control.Applicative/index.js
var pure = function(dict) {
  return dict.pure;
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
// output/Control.Bind/index.js
var bind = function(dict) {
  return dict.bind;
};

// output/Data.Argonaut.Core/foreign.js
function id(x) {
  return x;
}
var jsonNull = null;
function stringify(j) {
  return JSON.stringify(j);
}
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

// output/Data.Eq/foreign.js
var refEq = function(r1) {
  return function(r2) {
    return r1 === r2;
  };
};
var eqBooleanImpl = refEq;
var eqIntImpl = refEq;
var eqCharImpl = refEq;
var eqStringImpl = refEq;
var eqArrayImpl = function(f) {
  return function(xs) {
    return function(ys) {
      if (xs.length !== ys.length)
        return false;
      for (var i = 0;i < xs.length; i++) {
        if (!f(xs[i])(ys[i]))
          return false;
      }
      return true;
    };
  };
};
// output/Data.Eq/index.js
var eqString = {
  eq: eqStringImpl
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
var eqArray = function(dictEq) {
  return {
    eq: eqArrayImpl(eq(dictEq))
  };
};
var notEq = function(dictEq) {
  var eq3 = eq(dictEq);
  return function(x) {
    return function(y) {
      return eq2(eq3(x)(y))(false);
    };
  };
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
var ordCharImpl = unsafeCompareImpl;

// output/Data.Ordering/index.js
var LT = /* @__PURE__ */ function() {
  function LT() {}
  LT.value = new LT;
  return LT;
}();
var GT = /* @__PURE__ */ function() {
  function GT() {}
  GT.value = new GT;
  return GT;
}();
var EQ = /* @__PURE__ */ function() {
  function EQ() {}
  EQ.value = new EQ;
  return EQ;
}();

// output/Data.Ring/foreign.js
var intSub = function(x) {
  return function(y) {
    return x - y | 0;
  };
};

// output/Data.Semiring/foreign.js
var intAdd = function(x) {
  return function(y) {
    return x + y | 0;
  };
};
var intMul = function(x) {
  return function(y) {
    return x * y | 0;
  };
};

// output/Data.Semiring/index.js
var semiringInt = {
  add: intAdd,
  zero: 0,
  mul: intMul,
  one: 1
};
// output/Data.Ring/index.js
var ringInt = {
  sub: intSub,
  Semiring0: function() {
    return semiringInt;
  }
};
// output/Data.Ord/index.js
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
var max = function(dictOrd) {
  var compare3 = compare(dictOrd);
  return function(x) {
    return function(y) {
      var v = compare3(x)(y);
      if (v instanceof LT) {
        return y;
      }
      if (v instanceof EQ) {
        return x;
      }
      if (v instanceof GT) {
        return x;
      }
      throw new Error("Failed pattern match at Data.Ord (line 181, column 3 - line 184, column 12): " + [v.constructor.name]);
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
  function Nothing() {}
  Nothing.value = new Nothing;
  return Nothing;
}();
var Just = /* @__PURE__ */ function() {
  function Just(value0) {
    this.value0 = value0;
  }
  Just.create = function(value0) {
    return new Just(value0);
  };
  return Just;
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

// output/Foreign.Object/foreign.js
function _copyST(m) {
  return function() {
    var r = {};
    for (var k in m) {
      if (hasOwnProperty.call(m, k)) {
        r[k] = m[k];
      }
    }
    return r;
  };
}
var empty = {};
function runST(f) {
  return f();
}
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

// output/Data.Either/index.js
var Left = /* @__PURE__ */ function() {
  function Left(value0) {
    this.value0 = value0;
  }
  Left.create = function(value0) {
    return new Left(value0);
  };
  return Left;
}();
var Right = /* @__PURE__ */ function() {
  function Right(value0) {
    this.value0 = value0;
  }
  Right.create = function(value0) {
    return new Right(value0);
  };
  return Right;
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

// output/Data.EuclideanRing/foreign.js
var intDegree = function(x) {
  return Math.min(Math.abs(x), 2147483647);
};
var intDiv = function(x) {
  return function(y) {
    if (y === 0)
      return 0;
    return y > 0 ? Math.floor(x / y) : -Math.floor(x / -y);
  };
};
var intMod = function(x) {
  return function(y) {
    if (y === 0)
      return 0;
    var yy = Math.abs(y);
    return (x % yy + yy) % yy;
  };
};
// output/Data.CommutativeRing/index.js
var commutativeRingInt = {
  Ring0: function() {
    return ringInt;
  }
};

// output/Data.EuclideanRing/index.js
var mod = function(dict) {
  return dict.mod;
};
var euclideanRingInt = {
  degree: intDegree,
  div: intDiv,
  mod: intMod,
  CommutativeRing0: function() {
    return commutativeRingInt;
  }
};
var div = function(dict) {
  return dict.div;
};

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
var findIndexImpl = function(just, nothing, f, xs) {
  for (var i = 0, l = xs.length;i < l; i++) {
    if (f(xs[i]))
      return just(i);
  }
  return nothing;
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

// output/Data.Array.ST/foreign.js
var sortByImpl2 = function() {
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
    if (xs.length < 2)
      return xs;
    mergeFromTo(compare, fromOrdering, xs, xs.slice(0), 0, xs.length);
    return xs;
  };
}();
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
  function Tuple(value0, value1) {
    this.value0 = value0;
    this.value1 = value1;
  }
  Tuple.create = function(value0) {
    return function(value1) {
      return new Tuple(value0, value1);
    };
  };
  return Tuple;
}();
var snd = function(v) {
  return v.value1;
};
var fst = function(v) {
  return v.value0;
};
// output/Data.Foldable/index.js
var foldr = function(dict) {
  return dict.foldr;
};
var foldl = function(dict) {
  return dict.foldl;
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
  return function(apply) {
    return function(map) {
      return function(pure) {
        return function(f) {
          return function(array) {
            function go(bot, top) {
              switch (top - bot) {
                case 0:
                  return pure([]);
                case 1:
                  return map(array1)(f(array[bot]));
                case 2:
                  return apply(map(array2)(f(array[bot])))(f(array[bot + 1]));
                case 3:
                  return apply(apply(map(array3)(f(array[bot])))(f(array[bot + 1])))(f(array[bot + 2]));
                default:
                  var pivot = bot + Math.floor((top - bot) / 4) * 2;
                  return apply(map(concat2)(go(bot, pivot)))(go(pivot, top));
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
var sequence = function(dict) {
  return dict.sequence;
};

// output/Data.Unfoldable/foreign.js
var unfoldrArrayImpl = function(isNothing) {
  return function(fromJust) {
    return function(fst) {
      return function(snd) {
        return function(f) {
          return function(b) {
            var result = [];
            var value = b;
            while (true) {
              var maybe = f(value);
              if (isNothing(maybe))
                return result;
              var tuple = fromJust(maybe);
              result.push(fst(tuple));
              value = snd(tuple);
            }
          };
        };
      };
    };
  };
};

// output/Data.Unfoldable1/foreign.js
var unfoldr1ArrayImpl = function(isNothing) {
  return function(fromJust) {
    return function(fst) {
      return function(snd) {
        return function(f) {
          return function(b) {
            var result = [];
            var value = b;
            while (true) {
              var tuple = f(value);
              result.push(fst(tuple));
              var maybe = snd(tuple);
              if (isNothing(maybe))
                return result;
              value = fromJust(maybe);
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
var slice = /* @__PURE__ */ runFn3(sliceImpl);
var mapWithIndex2 = /* @__PURE__ */ mapWithIndex(functorWithIndexArray);
var foldl2 = /* @__PURE__ */ foldl(foldableArray);
var findIndex = /* @__PURE__ */ function() {
  return runFn4(findIndexImpl)(Just.create)(Nothing.value);
}();
var filter = /* @__PURE__ */ runFn2(filterImpl);
var elemIndex = function(dictEq) {
  var eq2 = eq(dictEq);
  return function(x) {
    return findIndex(function(v) {
      return eq2(v)(x);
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

// output/Foreign.Object.ST/foreign.js
function poke2(k) {
  return function(v) {
    return function(m) {
      return function() {
        m[k] = v;
        return m;
      };
    };
  };
}
// output/Foreign.Object/index.js
var thawST = _copyST;
var mutate = function(f) {
  return function(m) {
    return runST(function __do() {
      var s = thawST(m)();
      f(s)();
      return s;
    });
  };
};
var lookup = /* @__PURE__ */ function() {
  return runFn4(_lookup)(Nothing.value)(Just.create);
}();
var insert = function(k) {
  return function(v) {
    return mutate(poke2(k)(v));
  };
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
var fromStringAsImpl = function(just) {
  return function(nothing) {
    return function(radix) {
      var digits;
      if (radix < 11) {
        digits = "[0-" + (radix - 1).toString() + "]";
      } else if (radix === 11) {
        digits = "[0-9a]";
      } else {
        digits = "[0-9a-" + String.fromCharCode(86 + radix) + "]";
      }
      var pattern = new RegExp("^[\\+\\-]?" + digits + "+$", "i");
      return function(s) {
        if (pattern.test(s)) {
          var i = parseInt(s, radix);
          return (i | 0) === i ? just(i) : nothing;
        } else {
          return nothing;
        }
      };
    };
  };
};

// output/Data.Number/foreign.js
var isFiniteImpl = isFinite;
var round = Math.round;
// output/Data.Int/index.js
var top2 = /* @__PURE__ */ top(boundedInt);
var bottom2 = /* @__PURE__ */ bottom(boundedInt);
var fromStringAs = /* @__PURE__ */ function() {
  return fromStringAsImpl(Just.create)(Nothing.value);
}();
var fromString = /* @__PURE__ */ fromStringAs(10);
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

// output/ADW.Json/index.js
var bind2 = /* @__PURE__ */ bind(bindMaybe);
var bind1 = /* @__PURE__ */ bind(bindEither);
var show2 = /* @__PURE__ */ show(showNumber);
var traverse2 = /* @__PURE__ */ traverse(traversableArray)(applicativeEither);
var stringify2 = /* @__PURE__ */ stringifyWithIndent(2);
var parse = jsonParser;
var jStr = id;
var jNum = id;
var jNull = jsonNull;
var jInt = function($7) {
  return id(toNumber2($7));
};
var jArr = id;
var enc = /* @__PURE__ */ function() {
  var $8 = foldl2(function(o) {
    return function(f) {
      return insert(f.k)(f.v)(o);
    };
  })(empty);
  return function($9) {
    return id($8($9));
  };
}();
var decStr = function(k) {
  return function(o) {
    return note("field `" + (k + "`: missing, or not a string"))(bind2(lookup(k)(o))(toString));
  };
};
var decObj = function(what) {
  return function(j) {
    return note(what + ": not an object")(toObject(j));
  };
};
var decNum = function(k) {
  return function(o) {
    return note("field `" + (k + "`: missing, or not a number"))(bind2(lookup(k)(o))(toNumber));
  };
};
var decInt = function(k) {
  return function(o) {
    return bind1(decNum(k)(o))(function(n) {
      return note("field `" + (k + ("`: " + (show2(n) + " is not a whole number"))))(fromNumber(n));
    });
  };
};
var decArrStr = function(k) {
  return function(o) {
    return bind1(note("field `" + (k + "`: missing, or not an array"))(bind2(lookup(k)(o))(toArray)))(function(js) {
      return traverse2(function(x) {
        return note("field `" + (k + "`: an element is not a string"))(toString(x));
      })(js);
    });
  };
};
var compact = stringify;

// output/Data.String.Common/foreign.js
var split = function(sep) {
  return function(s) {
    return s.split(sep);
  };
};
var trim = function(s) {
  return s.trim();
};
var joinWith = function(s) {
  return function(xs) {
    return xs.join(s);
  };
};
// output/ADW.Gate.Journal/index.js
var show3 = /* @__PURE__ */ show(showNumber);
var show1 = /* @__PURE__ */ show(showInt);
var elem3 = /* @__PURE__ */ elem2(eqString);
var append1 = /* @__PURE__ */ append(semigroupArray);
var map4 = /* @__PURE__ */ map(functorArray);
var bind3 = /* @__PURE__ */ bind(bindEither);
var pure2 = /* @__PURE__ */ pure(applicativeEither);
var traverse3 = /* @__PURE__ */ traverse(traversableArray)(applicativeEither);
var secondsOf = function(ms) {
  return show3(toNumber2(round2(ms / 10)) / 100);
};
var reserve = function(p) {
  return function(e) {
    var bad = function(text) {
      return new Left("entry " + (show1(e.seq) + (" (" + (e.kind + ("): " + text)))));
    };
    var $41 = e.command === "" || length(e.cmd) === 0;
    if ($41) {
      return bad("no command line is given");
    }
    var $42 = elem3(e.command)(p.commands);
    if ($42) {
      return bad("the command `" + (e.command + "` is reserved twice"));
    }
    var $43 = isJust(p.pending);
    if ($43) {
      return bad("a command is open already");
    }
    var $44 = e.attempt !== (p.attempts + 1 | 0);
    if ($44) {
      return bad("it is attempt " + (show1(e.attempt) + ("; the journal knows " + show1(p.attempts))));
    }
    if (p.held instanceof Just && !elem3(p.held.value0.command)(p.reconciled)) {
      return bad("the stage is held, and the hold is not reconciled");
    }
    return new Right({
      gen: p.gen,
      held: p.held,
      policy: p.policy,
      reconciled: p.reconciled,
      released: p.released,
      run: p.run,
      stage: p.stage,
      seq: e.seq,
      lastAt: e.at,
      commands: append1(p.commands)([e.command]),
      attempts: e.attempt,
      cmd: e.cmd,
      pending: new Just({
        command: e.command,
        attempt: e.attempt,
        cmd: e.cmd,
        attached: Nothing.value,
        ended: Nothing.value
      }),
      lastOutcome: Nothing.value
    });
  };
};
var nextCommand = function(p) {
  return "c" + show1(p.attempts + 1 | 0);
};
var knownVerdicts = ["abandoned"];
var knownOutcomes = ["passed", "failed"];
var step = function(p) {
  return function(e) {
    var pending = function(q) {
      return {
        attempts: p.attempts,
        cmd: p.cmd,
        commands: p.commands,
        gen: p.gen,
        held: p.held,
        lastOutcome: p.lastOutcome,
        policy: p.policy,
        reconciled: p.reconciled,
        released: p.released,
        run: p.run,
        stage: p.stage,
        seq: e.seq,
        lastAt: e.at,
        pending: new Just(q)
      };
    };
    var bad = function(x) {
      return function(text) {
        return new Left("entry " + (show1(x.seq) + (" (" + (x.kind + ("): " + text)))));
      };
    };
    var $47 = e.kind === "journal-opened";
    if ($47) {
      var $48 = e.seq !== 0;
      if ($48) {
        return bad(e)("the journal is opened at a seq other than 0");
      }
      var $49 = p.run !== "";
      if ($49) {
        return bad(e)("the journal is opened twice");
      }
      var $50 = e.run === "";
      if ($50) {
        return bad(e)("no run is named");
      }
      var $51 = e.gen !== 0 || e.at < 0;
      if ($51) {
        return bad(e)("a field does not stand");
      }
      return new Right({
        attempts: p.attempts,
        cmd: p.cmd,
        commands: p.commands,
        gen: p.gen,
        held: p.held,
        lastOutcome: p.lastOutcome,
        pending: p.pending,
        reconciled: p.reconciled,
        released: p.released,
        run: e.run,
        stage: e.stage,
        policy: e.policy,
        seq: 0,
        lastAt: e.at
      });
    }
    var $52 = p.run === "";
    if ($52) {
      return bad(e)("the journal is not opened");
    }
    var $53 = e.seq !== (p.seq + 1 | 0);
    if ($53) {
      return bad(e)("its seq is not " + show1(p.seq + 1 | 0));
    }
    var $54 = e.at < p.lastAt;
    if ($54) {
      return bad(e)("its time is before the time of the event before it");
    }
    var $55 = e.kind === "lease-taken";
    if ($55) {
      var $56 = e.gen !== (p.gen + 1 | 0) || e.previousGen !== p.gen;
      if ($56) {
        return bad(e)("a lease of generation " + (show1(e.gen) + (" after generation " + show1(p.gen))));
      }
      var $57 = e.pid <= 0;
      if ($57) {
        return bad(e)("no owner is named");
      }
      return new Right({
        attempts: p.attempts,
        cmd: p.cmd,
        commands: p.commands,
        held: p.held,
        lastOutcome: p.lastOutcome,
        pending: p.pending,
        policy: p.policy,
        reconciled: p.reconciled,
        run: p.run,
        stage: p.stage,
        gen: e.gen,
        released: false,
        seq: e.seq,
        lastAt: e.at
      });
    }
    var $58 = e.gen !== p.gen;
    if ($58) {
      return bad(e)("it names generation " + (show1(e.gen) + ("; the owner is generation " + show1(p.gen))));
    }
    var $59 = p.released && e.kind !== "lease-released";
    if ($59) {
      return bad(e)("the lease of the owner was released");
    }
    if (e.kind === "lease-released") {
      if (p.released) {
        return bad(e)("the lease of the owner was released already");
      }
      return new Right({
        attempts: p.attempts,
        cmd: p.cmd,
        commands: p.commands,
        gen: p.gen,
        held: p.held,
        lastOutcome: p.lastOutcome,
        pending: p.pending,
        policy: p.policy,
        reconciled: p.reconciled,
        run: p.run,
        stage: p.stage,
        released: true,
        seq: e.seq,
        lastAt: e.at
      });
    }
    if (e.kind === "command-reserved") {
      return reserve(p)(e);
    }
    if (e.kind === "child-attached") {
      if (p.pending instanceof Just && (p.pending.value0.command === e.command && (isNothing(p.pending.value0.attached) && (isNothing(p.pending.value0.ended) && e.pid > 0)))) {
        return new Right(pending({
          attempt: p.pending.value0.attempt,
          cmd: p.pending.value0.cmd,
          command: p.pending.value0.command,
          ended: p.pending.value0.ended,
          attached: new Just({
            pid: e.pid,
            at: e.at
          })
        }));
      }
      return bad(e)("no command is open for a child to attach to, or one is attached already");
    }
    if (e.kind === "child-ended") {
      if (p.pending instanceof Just && (p.pending.value0.command === e.command && (isJust(p.pending.value0.attached) && isNothing(p.pending.value0.ended)))) {
        return new Right(pending({
          attached: p.pending.value0.attached,
          attempt: p.pending.value0.attempt,
          cmd: p.pending.value0.cmd,
          command: p.pending.value0.command,
          ended: new Just({
            exitCode: e.exitCode,
            at: e.at
          })
        }));
      }
      return bad(e)("no attached command is open to end, or it is ended already");
    }
    if (e.kind === "stage-finished") {
      if (p.pending instanceof Just && (p.pending.value0.command === e.command && isJust(p.pending.value0.ended))) {
        var $67 = !elem3(e.outcome)(knownOutcomes);
        if ($67) {
          return bad(e)("unknown outcome `" + (e.outcome + "`"));
        }
        var $68 = e.outcome === "passed" !== (e.exitCode === 0);
        if ($68) {
          return bad(e)("the outcome and the exit code disagree");
        }
        return new Right({
          attempts: p.attempts,
          cmd: p.cmd,
          commands: p.commands,
          gen: p.gen,
          held: p.held,
          policy: p.policy,
          reconciled: p.reconciled,
          released: p.released,
          run: p.run,
          stage: p.stage,
          seq: e.seq,
          lastAt: e.at,
          pending: Nothing.value,
          lastOutcome: new Just({
            command: e.command,
            outcome: e.outcome,
            exitCode: e.exitCode
          })
        });
      }
      return bad(e)("no ended command is open to finish");
    }
    if (e.kind === "held") {
      if (p.pending instanceof Just && (p.pending.value0.command === e.command && (isNothing(p.pending.value0.ended) && isNothing(p.held)))) {
        var $71 = e.reason === "";
        if ($71) {
          return bad(e)("no reason is given");
        }
        return new Right({
          attempts: p.attempts,
          cmd: p.cmd,
          commands: p.commands,
          gen: p.gen,
          lastOutcome: p.lastOutcome,
          pending: p.pending,
          policy: p.policy,
          reconciled: p.reconciled,
          released: p.released,
          run: p.run,
          stage: p.stage,
          seq: e.seq,
          lastAt: e.at,
          held: new Just({
            command: e.command,
            reason: e.reason
          })
        });
      }
      return bad(e)("no open command is there to hold, or it is held already");
    }
    if (e.kind === "reconciled") {
      if (p.held instanceof Just && (p.held.value0.command === e.command && !elem3(e.command)(p.reconciled))) {
        var $74 = !elem3(e.verdict)(knownVerdicts);
        if ($74) {
          return bad(e)("unknown verdict `" + (e.verdict + "`"));
        }
        return new Right({
          attempts: p.attempts,
          cmd: p.cmd,
          commands: p.commands,
          gen: p.gen,
          held: p.held,
          lastOutcome: p.lastOutcome,
          policy: p.policy,
          released: p.released,
          run: p.run,
          stage: p.stage,
          seq: e.seq,
          lastAt: e.at,
          reconciled: append1(p.reconciled)([e.command]),
          pending: Nothing.value
        });
      }
      return bad(e)("no hold of that command is there to reconcile, or it is reconciled already");
    }
    return bad(e)("unknown kind `" + (e.kind + "`"));
  };
};
var knownKinds = ["journal-opened", "lease-taken", "command-reserved", "child-attached", "child-ended", "stage-finished", "held", "reconciled", "lease-released"];
var journalLines = function(text) {
  return filter(function(l) {
    return l !== "";
  })(map4(trim)(split(`
`)(text)));
};
var encodeReceipt = function(r) {
  return compact(enc([{
    k: "pid",
    v: jInt(r.pid)
  }, {
    k: "exitCode",
    v: jInt(r.exitCode)
  }, {
    k: "startedAt",
    v: jNum(r.startedAt)
  }, {
    k: "endedAt",
    v: jNum(r.endedAt)
  }])) + `
`;
};
var encodeEvent = function(e) {
  return compact(enc([{
    k: "v",
    v: jInt(1)
  }, {
    k: "seq",
    v: jInt(e.seq)
  }, {
    k: "at",
    v: jNum(e.at)
  }, {
    k: "kind",
    v: jStr(e.kind)
  }, {
    k: "gen",
    v: jInt(e.gen)
  }, {
    k: "pid",
    v: jInt(e.pid)
  }, {
    k: "previousGen",
    v: jInt(e.previousGen)
  }, {
    k: "command",
    v: jStr(e.command)
  }, {
    k: "attempt",
    v: jInt(e.attempt)
  }, {
    k: "cmd",
    v: jArr(map4(jStr)(e.cmd))
  }, {
    k: "exitCode",
    v: jInt(e.exitCode)
  }, {
    k: "outcome",
    v: jStr(e.outcome)
  }, {
    k: "reason",
    v: jStr(e.reason)
  }, {
    k: "verdict",
    v: jStr(e.verdict)
  }, {
    k: "run",
    v: jStr(e.run)
  }, {
    k: "stage",
    v: jStr(e.stage)
  }, {
    k: "policy",
    v: jStr(e.policy)
  }])) + `
`;
};
var emptyPosition = /* @__PURE__ */ function() {
  return {
    run: "",
    stage: "",
    policy: "",
    gen: 0,
    released: false,
    seq: -1 | 0,
    lastAt: 0,
    commands: [],
    attempts: 0,
    cmd: [],
    pending: Nothing.value,
    lastOutcome: Nothing.value,
    held: Nothing.value,
    reconciled: []
  };
}();
var decodeReceipt = function(text) {
  return bind3(bind3(parse(text))(decObj("a receipt")))(function(o) {
    return bind3(decInt("pid")(o))(function(pid) {
      return bind3(decInt("exitCode")(o))(function(exitCode) {
        return bind3(decNum("startedAt")(o))(function(startedAt) {
          return bind3(decNum("endedAt")(o))(function(endedAt) {
            return bind3(function() {
              var $76 = pid > 0;
              if ($76) {
                return new Right(unit);
              }
              return new Left("field `pid`: not a pid");
            }())(function() {
              return pure2({
                pid,
                exitCode,
                startedAt,
                endedAt
              });
            });
          });
        });
      });
    });
  });
};
var decodeLine = function(number) {
  return function(text) {
    var ctx = function(v) {
      return function(v1) {
        if (v1 instanceof Left) {
          return new Left(v + v1.value0);
        }
        if (v1 instanceof Right) {
          return new Right(v1.value0);
        }
        throw new Error("Failed pattern match at ADW.Gate.Journal (line 206, column 3 - line 206, column 43): " + [v.constructor.name, v1.constructor.name]);
      };
    };
    return ctx("line " + (show1(number) + ": "))(bind3(bind3(parse(text))(decObj("not an object")))(function(o) {
      return bind3(decInt("v")(o))(function(v) {
        return bind3(function() {
          var $81 = v === 1;
          if ($81) {
            return new Right(unit);
          }
          return new Left("version " + (show1(v) + " is not 1"));
        }())(function() {
          return bind3(decInt("seq")(o))(function(seq) {
            return bind3(decNum("at")(o))(function(at) {
              return bind3(decStr("kind")(o))(function(kind) {
                return bind3(function() {
                  var $82 = elem3(kind)(knownKinds);
                  if ($82) {
                    return new Right(unit);
                  }
                  return new Left("unknown kind `" + (kind + "`"));
                }())(function() {
                  return bind3(decInt("gen")(o))(function(gen) {
                    return bind3(decInt("pid")(o))(function(pid) {
                      return bind3(decInt("previousGen")(o))(function(previousGen) {
                        return bind3(decStr("command")(o))(function(command) {
                          return bind3(decInt("attempt")(o))(function(attempt) {
                            return bind3(decArrStr("cmd")(o))(function(cmd) {
                              return bind3(decInt("exitCode")(o))(function(exitCode) {
                                return bind3(decStr("outcome")(o))(function(outcome) {
                                  return bind3(decStr("reason")(o))(function(reason) {
                                    return bind3(decStr("verdict")(o))(function(verdict) {
                                      return bind3(decStr("run")(o))(function(run) {
                                        return bind3(decStr("stage")(o))(function(stage) {
                                          return bind3(decStr("policy")(o))(function(policy) {
                                            return pure2({
                                              seq,
                                              at,
                                              kind,
                                              gen,
                                              pid,
                                              previousGen,
                                              command,
                                              attempt,
                                              cmd,
                                              exitCode,
                                              outcome,
                                              reason,
                                              verdict,
                                              run,
                                              stage,
                                              policy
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
    }));
  };
};
var readJournal = function(text) {
  var fold = function(v) {
    return function(v1) {
      return function(v2) {
        if (v2.length === 0) {
          return new Right(v1);
        }
        var v3 = uncons(v2);
        if (v3 instanceof Nothing) {
          return new Right(v1);
        }
        if (v3 instanceof Just) {
          return bind3(v(v1)(v3.value0.head))(function(p$prime) {
            return fold(v)(p$prime)(v3.value0.tail);
          });
        }
        throw new Error("Failed pattern match at ADW.Gate.Journal (line 237, column 21 - line 241, column 21): " + [v3.constructor.name]);
      };
    };
  };
  return bind3(traverse3(function(p) {
    return decodeLine(p.i + 1 | 0)(p.x);
  })(mapWithIndex2(function(i) {
    return function(x) {
      return {
        i,
        x
      };
    };
  })(journalLines(text))))(function(events) {
    return fold(step)(emptyPosition)(events);
  });
};
var blank = {
  seq: 0,
  at: 0,
  kind: "",
  gen: 0,
  pid: 0,
  previousGen: 0,
  command: "",
  attempt: 0,
  cmd: [],
  exitCode: 0,
  outcome: "",
  reason: "",
  verdict: "",
  run: "",
  stage: "",
  policy: ""
};

// output/ADW.Gate.Plan/index.js
var show4 = /* @__PURE__ */ show(showInt);
var elem4 = /* @__PURE__ */ elem2(eqString);
var Launch = /* @__PURE__ */ function() {
  function Launch() {}
  Launch.value = new Launch;
  return Launch;
}();
var ReconcileAndLaunch = /* @__PURE__ */ function() {
  function ReconcileAndLaunch(value0) {
    this.value0 = value0;
  }
  ReconcileAndLaunch.create = function(value0) {
    return new ReconcileAndLaunch(value0);
  };
  return ReconcileAndLaunch;
}();
var Reattach = /* @__PURE__ */ function() {
  function Reattach() {}
  Reattach.value = new Reattach;
  return Reattach;
}();
var RecoverReceipt = /* @__PURE__ */ function() {
  function RecoverReceipt() {}
  RecoverReceipt.value = new RecoverReceipt;
  return RecoverReceipt;
}();
var Hold = /* @__PURE__ */ function() {
  function Hold(value0) {
    this.value0 = value0;
  }
  Hold.create = function(value0) {
    return new Hold(value0);
  };
  return Hold;
}();
var Conclude = /* @__PURE__ */ function() {
  function Conclude() {}
  Conclude.value = new Conclude;
  return Conclude;
}();
var Finished = /* @__PURE__ */ function() {
  function Finished(value0) {
    this.value0 = value0;
  }
  Finished.create = function(value0) {
    return new Finished(value0);
  };
  return Finished;
}();
var openCommand = function(p) {
  if (p.pending instanceof Just) {
    return p.pending.value0.command;
  }
  if (p.pending instanceof Nothing) {
    return "no command";
  }
  throw new Error("Failed pattern match at ADW.Gate.Plan (line 95, column 17 - line 97, column 26): " + [p.pending.constructor.name]);
};
var sayPlan = function(p) {
  return function(v) {
    if (v instanceof Launch) {
      return ["would reserve " + (nextCommand(p) + (" (attempt " + (show4(p.attempts + 1 | 0) + ") and start it: nothing is reserved or started now")))];
    }
    if (v instanceof ReconcileAndLaunch) {
      return ["would record the reconciliation `abandoned` of " + (v.value0 + (" (by --reconcile), then " + ("reserve " + (nextCommand(p) + (" (attempt " + (show4(p.attempts + 1 | 0) + ") and start it"))))))];
    }
    if (v instanceof Reattach) {
      return ["would wait for the receipt of " + (openCommand(p) + ": its child is alive")];
    }
    if (v instanceof RecoverReceipt) {
      return ["would read the receipt of " + (openCommand(p) + " and conclude from it, with no launch")];
    }
    if (v instanceof Hold) {
      return ["would hold: " + v.value0];
    }
    if (v instanceof Conclude) {
      return ["would write the outcome of " + (openCommand(p) + " from the journal, with no launch")];
    }
    if (v instanceof Finished) {
      return ["nothing to run: the stage is over (outcome " + (v.value0 + ")")];
    }
    throw new Error("Failed pattern match at ADW.Gate.Plan (line 83, column 13 - line 92, column 90): " + [v.constructor.name]);
  };
};
var deadlineMs = /* @__PURE__ */ function() {
  return 20 * 60 * 1000;
}();
var plan = function(o) {
  return function(p) {
    return function(facts) {
      if (p.pending instanceof Nothing) {
        if (p.lastOutcome instanceof Just) {
          return new Finished(p.lastOutcome.value0.outcome);
        }
        if (p.lastOutcome instanceof Nothing) {
          return Launch.value;
        }
        throw new Error("Failed pattern match at ADW.Gate.Plan (line 58, column 14 - line 60, column 22): " + [p.lastOutcome.constructor.name]);
      }
      if (p.pending instanceof Just) {
        if (p.pending.value0.ended instanceof Just) {
          return Conclude.value;
        }
        if (p.pending.value0.ended instanceof Nothing) {
          if (facts.receipt) {
            return RecoverReceipt.value;
          }
          if (p.held instanceof Just && !elem4(p.held.value0.command)(p.reconciled)) {
            if (o.reconcile) {
              return new ReconcileAndLaunch(p.held.value0.command);
            }
            return new Hold("the stage is held (" + (p.held.value0.reason + ") and the hold is not reconciled"));
          }
          if (facts.overDeadline) {
            return new Hold("the child of " + (p.pending.value0.command + (" ran longer than the stage deadline of " + (secondsOf(deadlineMs) + " s and is still alive: it is not killed by this controller"))));
          }
          if (p.pending.value0.attached instanceof Just) {
            if (facts.childAlive) {
              return Reattach.value;
            }
            if (otherwise) {
              return new Hold("the child (pid " + (show4(p.pending.value0.attached.value0.pid) + (") of " + (p.pending.value0.command + " is gone and left no receipt: its outcome is not known"))));
            }
          }
          if (p.pending.value0.attached instanceof Nothing) {
            return new Hold("the command " + (p.pending.value0.command + (" is reserved and no child is attached to it: the owner" + " that reserved it may have died before or after the spawn, and whether a process was started is not known")));
          }
          throw new Error("Failed pattern match at ADW.Gate.Plan (line 73, column 14 - line 79, column 126): " + [p.pending.value0.attached.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Gate.Plan (line 61, column 16 - line 79, column 126): " + [p.pending.value0.ended.constructor.name]);
      }
      throw new Error("Failed pattern match at ADW.Gate.Plan (line 57, column 18 - line 79, column 126): " + [p.pending.constructor.name]);
    };
  };
};

// output/ADW.Policy/index.js
var policy = {
  version: "rfc056-draft-1",
  bar: 9,
  identicalScores: 3,
  maxRounds: 10,
  finalAllowance: 1
};

// output/ADW.Gate.Check/index.js
var map5 = /* @__PURE__ */ map(functorArray);
var bind4 = /* @__PURE__ */ bind(bindEither);
var append2 = /* @__PURE__ */ append(semigroupArray);
var pure3 = /* @__PURE__ */ pure(applicativeEither);
var elem5 = /* @__PURE__ */ elem2(eqString);
var show5 = /* @__PURE__ */ show(showInt);
var statusFor = function(p) {
  if (p.lastOutcome instanceof Just) {
    if (p.lastOutcome.value0.outcome === "passed") {
      return "completed";
    }
    if (otherwise) {
      return "failed";
    }
  }
  if (p.lastOutcome instanceof Nothing) {
    return "running";
  }
  throw new Error("Failed pattern match at ADW.Gate.Check (line 107, column 15 - line 111, column 23): " + [p.lastOutcome.constructor.name]);
};
var projection = function(p) {
  return [{
    k: "stage",
    v: jStr(p.stage)
  }, {
    k: "policy",
    v: jStr(p.policy)
  }, {
    k: "generation",
    v: jInt(p.gen)
  }, {
    k: "journal_seq",
    v: jInt(p.seq)
  }, {
    k: "commands",
    v: jArr(map5(jStr)(p.commands))
  }, {
    k: "attempts",
    v: jInt(p.attempts)
  }, {
    k: "pending",
    v: function() {
      if (p.pending instanceof Nothing) {
        return jNull;
      }
      if (p.pending instanceof Just) {
        return enc([{
          k: "command",
          v: jStr(p.pending.value0.command)
        }, {
          k: "attempt",
          v: jInt(p.pending.value0.attempt)
        }, {
          k: "cmd",
          v: jArr(map5(jStr)(p.pending.value0.cmd))
        }, {
          k: "child_pid",
          v: function() {
            if (p.pending.value0.attached instanceof Nothing) {
              return jNull;
            }
            if (p.pending.value0.attached instanceof Just) {
              return jInt(p.pending.value0.attached.value0.pid);
            }
            throw new Error("Failed pattern match at ADW.Gate.Check (line 140, column 36 - line 142, column 41): " + [p.pending.value0.attached.constructor.name]);
          }()
        }, {
          k: "exit_code",
          v: function() {
            if (p.pending.value0.ended instanceof Nothing) {
              return jNull;
            }
            if (p.pending.value0.ended instanceof Just) {
              return jInt(p.pending.value0.ended.value0.exitCode);
            }
            throw new Error("Failed pattern match at ADW.Gate.Check (line 143, column 36 - line 145, column 51): " + [p.pending.value0.ended.constructor.name]);
          }()
        }]);
      }
      throw new Error("Failed pattern match at ADW.Gate.Check (line 133, column 24 - line 147, column 10): " + [p.pending.constructor.name]);
    }()
  }, {
    k: "outcome",
    v: function() {
      if (p.lastOutcome instanceof Nothing) {
        return jNull;
      }
      if (p.lastOutcome instanceof Just) {
        return enc([{
          k: "command",
          v: jStr(p.lastOutcome.value0.command)
        }, {
          k: "outcome",
          v: jStr(p.lastOutcome.value0.outcome)
        }, {
          k: "exitCode",
          v: jInt(p.lastOutcome.value0.exitCode)
        }]);
      }
      throw new Error("Failed pattern match at ADW.Gate.Check (line 148, column 24 - line 151, column 118): " + [p.lastOutcome.constructor.name]);
    }()
  }, {
    k: "held",
    v: function() {
      if (p.held instanceof Nothing) {
        return jNull;
      }
      if (p.held instanceof Just) {
        return enc([{
          k: "command",
          v: jStr(p.held.value0.command)
        }, {
          k: "reason",
          v: jStr(p.held.value0.reason)
        }]);
      }
      throw new Error("Failed pattern match at ADW.Gate.Check (line 152, column 21 - line 154, column 109): " + [p.held.constructor.name]);
    }()
  }, {
    k: "reconciled",
    v: jArr(map5(jStr)(p.reconciled))
  }, {
    k: "deadline_ms",
    v: jNum(deadlineMs)
  }];
};
var outcomeOf = function(exitCode) {
  var $33 = exitCode === 0;
  if ($33) {
    return "passed";
  }
  return "failed";
};
var knownStatuses = ["running", "completed", "failed", "planned", "setup"];
var foldFields = function(fields) {
  return function(o) {
    return foldl2(function(acc) {
      return function(f) {
        return insert(f.k)(f.v)(acc);
      };
    })(o)(fields);
  };
};
var projectState = function(old) {
  return function(p) {
    return bind4(bind4(parse(old))(decObj("adw-state.json")))(function(o) {
      var updated = foldFields(append2([{
        k: "status",
        v: jStr(statusFor(p))
      }, {
        k: "p2_gate",
        v: enc(projection(p))
      }])(function() {
        var $34 = statusFor(p) === "failed";
        if ($34) {
          return [{
            k: "failed_stage",
            v: jStr("gate")
          }];
        }
        return [];
      }()))(o);
      return pure3(stringify2(id(updated)) + `
`);
    });
  };
};
var encodeLease = function(l) {
  return compact(enc([{
    k: "gen",
    v: jInt(l.gen)
  }, {
    k: "owner",
    v: jInt(l.owner)
  }, {
    k: "at",
    v: jNum(l.at)
  }])) + `
`;
};
var decodeLease = function(text) {
  return bind4(bind4(parse(text))(decObj("the lease file")))(function(o) {
    return bind4(decInt("gen")(o))(function(gen) {
      return bind4(decInt("owner")(o))(function(owner) {
        return bind4(decNum("at")(o))(function(at) {
          return bind4(function() {
            var $35 = gen >= 1;
            if ($35) {
              return new Right(unit);
            }
            return new Left("field `gen`: a lease is of generation 1 or later");
          }())(function() {
            return bind4(function() {
              var $36 = owner > 0;
              if ($36) {
                return new Right(unit);
              }
              return new Left("field `owner`: not a pid");
            }())(function() {
              return pure3({
                gen,
                owner,
                at
              });
            });
          });
        });
      });
    });
  });
};
var codeOf = function(outcome) {
  var $37 = outcome === "passed";
  if ($37) {
    return 0;
  }
  return 1;
};
var check = function(i) {
  var joined = function(xs) {
    return "`" + (joinWith("`, `")(xs) + "`");
  };
  return bind4(note("no workspace agents/" + (i.id + "/adw-state.json: nothing to run"))(i.state))(function(stateText) {
    return bind4(bind4(parse(stateText))(decObj("agents/" + (i.id + "/adw-state.json"))))(function(o) {
      return bind4(decStr("adw_id")(o))(function(runId) {
        return bind4(function() {
          var $38 = runId === i.id;
          if ($38) {
            return new Right(unit);
          }
          return new Left("agents/" + (i.id + ("/adw-state.json names the run `" + (runId + ("`, not `" + (i.id + "`"))))));
        }())(function() {
          return bind4(function() {
            var v = lookup("status")(o);
            if (v instanceof Nothing) {
              return new Right(Nothing.value);
            }
            if (v instanceof Just) {
              return bind4(decStr("status")(o))(function(s) {
                return bind4(function() {
                  var $40 = elem5(s)(knownStatuses);
                  if ($40) {
                    return new Right(unit);
                  }
                  return new Left("field `status`: `" + (s + ("` is not one of " + joined(knownStatuses))));
                }())(function() {
                  return pure3(new Just(s));
                });
              });
            }
            throw new Error("Failed pattern match at ADW.Gate.Check (line 77, column 13 - line 83, column 20): " + [v.constructor.name]);
          }())(function(status) {
            return bind4(function() {
              if (i.journal instanceof Nothing) {
                return new Right(emptyPosition);
              }
              if (i.journal instanceof Just) {
                return readJournal(i.journal.value0);
              }
              throw new Error("Failed pattern match at ADW.Gate.Check (line 84, column 15 - line 86, column 34): " + [i.journal.constructor.name]);
            }())(function(position) {
              return bind4(function() {
                var $44 = position.run === "" || position.run === i.id;
                if ($44) {
                  return new Right(unit);
                }
                return new Left("the journal is of the run `" + (position.run + ("`, not `" + (i.id + "`"))));
              }())(function() {
                return bind4(function() {
                  var $45 = position.stage === "" || position.stage === "gate";
                  if ($45) {
                    return new Right(unit);
                  }
                  return new Left("the journal is of the stage `" + (position.stage + "`, not of the gate"));
                }())(function() {
                  return bind4(function() {
                    var $46 = position.policy === "" || position.policy === policy.version;
                    if ($46) {
                      return new Right(unit);
                    }
                    return new Left("the journal is under the policy `" + (position.policy + ("`; this controller is " + policy.version)));
                  }())(function() {
                    return bind4(function() {
                      if (i.lease instanceof Nothing) {
                        return new Right(Nothing.value);
                      }
                      if (i.lease instanceof Just) {
                        return bind4(function() {
                          var $48 = i.lease.value0.gen >= position.gen;
                          if ($48) {
                            return new Right(unit);
                          }
                          return new Left("stale lease: the newest is of generation " + (show5(i.lease.value0.gen) + (" and the journal is at " + show5(position.gen))));
                        }())(function() {
                          return pure3(new Just(i.lease.value0));
                        });
                      }
                      throw new Error("Failed pattern match at ADW.Gate.Check (line 93, column 12 - line 101, column 20): " + [i.lease.constructor.name]);
                    }())(function(lease) {
                      return pure3({
                        status,
                        position,
                        lease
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
  });
};

// output/ADW.Host/foreign.js
import { spawnSync } from "child_process";
import { dirname } from "path";
import * as fs from "fs";
var nowMs = () => Date.now();
var thisPid = () => process.pid;
var thisScript = () => Bun.main;
var thisExec = () => process.execPath;
var thisCwd = () => process.cwd();
var pidAlive = (pid) => () => {
  try {
    process.kill(pid, 0);
  } catch (e) {
    return e.code === "EPERM";
  }
  const state = Bun.spawnSync(["ps", "-o", "stat=", "-p", String(pid)]);
  if (state.exitCode !== 0)
    return false;
  const stat = state.stdout.toString().trim();
  return stat !== "" && !stat.startsWith("Z");
};
var sleepMs = (ms) => () => Bun.sleepSync(ms);
var pathExists = (path) => () => fs.existsSync(path);
var readText = (path) => () => fs.readFileSync(path, "utf8");
var listDir = (path) => () => fs.existsSync(path) ? fs.readdirSync(path).sort() : [];
var appendLine = (path) => (line) => () => {
  fs.mkdirSync(dirname(path), { recursive: true });
  fs.appendFileSync(path, line);
};
var writeAtomic = (path) => (text) => () => {
  fs.mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, path);
};
var createExclusive = (path) => (text) => () => {
  fs.mkdirSync(dirname(path), { recursive: true });
  try {
    const fd = fs.openSync(path, "wx");
    fs.writeFileSync(fd, text);
    fs.closeSync(fd);
    return true;
  } catch (e) {
    if (e.code === "EEXIST")
      return false;
    throw e;
  }
};
var spawnDetached = (command) => (args) => (cwd) => () => {
  const child = Bun.spawn({ cmd: [command, ...args], cwd, stdin: "ignore", stdout: "ignore", stderr: "ignore" });
  child.unref();
  return child.pid;
};
var runLogged = (logPath) => (command) => (args) => () => {
  fs.mkdirSync(dirname(logPath), { recursive: true });
  const fd = fs.openSync(logPath, "a");
  try {
    const result = spawnSync(command, args, { stdio: ["ignore", fd, fd] });
    return result.status ?? -1;
  } finally {
    fs.closeSync(fd);
  }
};
// output/Data.String.CodePoints/foreign.js
var hasArrayFrom = typeof Array.from === "function";
var hasStringIterator = typeof Symbol !== "undefined" && Symbol != null && typeof Symbol.iterator !== "undefined" && typeof String.prototype[Symbol.iterator] === "function";
var hasFromCodePoint = typeof String.prototype.fromCodePoint === "function";
var hasCodePointAt = typeof String.prototype.codePointAt === "function";
var _unsafeCodePointAt0 = function(fallback) {
  return hasCodePointAt ? function(str) {
    return str.codePointAt(0);
  } : fallback;
};
var _singleton = function(fallback) {
  return hasFromCodePoint ? String.fromCodePoint : fallback;
};
var _take = function(fallback) {
  return function(n) {
    if (hasStringIterator) {
      return function(str) {
        var accum = "";
        var iter = str[Symbol.iterator]();
        for (var i = 0;i < n; ++i) {
          var o = iter.next();
          if (o.done)
            return accum;
          accum += o.value;
        }
        return accum;
      };
    }
    return fallback(n);
  };
};
var _toCodePointArray = function(fallback) {
  return function(unsafeCodePointAt0) {
    if (hasArrayFrom) {
      return function(str) {
        return Array.from(str, unsafeCodePointAt0);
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
var toEnum = function(dict) {
  return dict.toEnum;
};
var fromEnum = function(dict) {
  return dict.fromEnum;
};
var toEnumWithDefaults = function(dictBoundedEnum) {
  var toEnum1 = toEnum(dictBoundedEnum);
  var fromEnum1 = fromEnum(dictBoundedEnum);
  var bottom2 = bottom(dictBoundedEnum.Bounded0());
  return function(low) {
    return function(high) {
      return function(x) {
        var v = toEnum1(x);
        if (v instanceof Just) {
          return v.value0;
        }
        if (v instanceof Nothing) {
          var $139 = x < fromEnum1(bottom2);
          if ($139) {
            return low;
          }
          return high;
        }
        throw new Error("Failed pattern match at Data.Enum (line 176, column 33 - line 178, column 62): " + [v.constructor.name]);
      };
    };
  };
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
var singleton3 = function(c) {
  return c;
};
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
var map6 = /* @__PURE__ */ map(functorMaybe);
var unfoldr2 = /* @__PURE__ */ unfoldr(unfoldableArray);
var div2 = /* @__PURE__ */ div(euclideanRingInt);
var mod2 = /* @__PURE__ */ mod(euclideanRingInt);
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
  return map6(function(v) {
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
var fromCharCode2 = /* @__PURE__ */ function() {
  var $75 = toEnumWithDefaults(boundedEnumChar)(bottom(boundedChar))(top(boundedChar));
  return function($76) {
    return singleton3($75($76));
  };
}();
var singletonFallback = function(v) {
  if (v <= 65535) {
    return fromCharCode2(v);
  }
  var lead = div2(v - 65536 | 0)(1024) + 55296 | 0;
  var trail = mod2(v - 65536 | 0)(1024) + 56320 | 0;
  return fromCharCode2(lead) + fromCharCode2(trail);
};
var singleton4 = /* @__PURE__ */ _singleton(singletonFallback);
var takeFallback = function(v) {
  return function(v1) {
    if (v < 1) {
      return "";
    }
    var v2 = uncons2(v1);
    if (v2 instanceof Just) {
      return singleton4(v2.value0.head) + takeFallback(v - 1 | 0)(v2.value0.tail);
    }
    return v1;
  };
};
var take2 = /* @__PURE__ */ _take(takeFallback);
var drop3 = function(n) {
  return function(s) {
    return drop2(length2(take2(n)(s)))(s);
  };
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

// output/ADW.Gate.Run/index.js
var traverse4 = /* @__PURE__ */ traverse(traversableArray)(applicativeEffect);
var pure4 = /* @__PURE__ */ pure(applicativeEffect);
var map7 = /* @__PURE__ */ map(functorEither);
var compare2 = /* @__PURE__ */ compare(ordInt);
var sequence2 = /* @__PURE__ */ sequence(traversableArray)(applicativeEither);
var map1 = /* @__PURE__ */ map(functorEffect);
var error3 = /* @__PURE__ */ error2(monadEffectEffect);
var show6 = /* @__PURE__ */ show(showInt);
var append12 = /* @__PURE__ */ append(semigroupArray);
var identity4 = /* @__PURE__ */ identity(categoryFn);
var notEq2 = /* @__PURE__ */ notEq(/* @__PURE__ */ eqArray(eqString));
var elem6 = /* @__PURE__ */ elem2(eqString);
var bind12 = /* @__PURE__ */ bind(bindMaybe);
var bind22 = /* @__PURE__ */ bind(bindEither);
var map22 = /* @__PURE__ */ map(functorArray);
var max3 = /* @__PURE__ */ max(ordInt);
var div3 = /* @__PURE__ */ div(euclideanRingInt);
var Start = /* @__PURE__ */ function() {
  function Start() {}
  Start.value = new Start;
  return Start;
}();
var Resume = /* @__PURE__ */ function() {
  function Resume() {}
  Resume.value = new Resume;
  return Resume;
}();
var Status = /* @__PURE__ */ function() {
  function Status() {}
  Status.value = new Status;
  return Status;
}();
var Shadow = /* @__PURE__ */ function() {
  function Shadow() {}
  Shadow.value = new Shadow;
  return Shadow;
}();
var topLease = function(leases) {
  var lastOf = function($copy_xs) {
    var $tco_done = false;
    var $tco_result;
    function $tco_loop(xs) {
      var v = uncons(xs);
      if (v instanceof Just && v.value0.tail.length === 0) {
        $tco_done = true;
        return v.value0.head;
      }
      if (v instanceof Just) {
        $copy_xs = v.value0.tail;
        return;
      }
      if (v instanceof Nothing) {
        $tco_done = true;
        return {
          gen: 0,
          owner: 0,
          at: 0
        };
      }
      throw new Error("Failed pattern match at ADW.Gate.Run (line 162, column 15 - line 165, column 45): " + [v.constructor.name]);
    }
    while (!$tco_done) {
      $tco_result = $tco_loop($copy_xs);
    }
    return $tco_result;
  };
  if (leases.length === 0) {
    return Nothing.value;
  }
  return new Just(lastOf(leases));
};
var refused = function(code) {
  return function(text) {
    return {
      code,
      launches: 0,
      kind: "refused",
      said: [text]
    };
  };
};
var receiptPath = function(ctx) {
  return function(command) {
    return ctx.dir + ("/receipts/" + (command + ".json"));
  };
};
var readLeases = function(ctx) {
  return function __do() {
    var names = listDir(ctx.leasesDir)();
    var decoded = traverse4(function(name) {
      return function __do() {
        var text = readText(ctx.leasesDir + ("/" + name))();
        return decodeLease(text);
      };
    })(names)();
    return map7(sortBy(function(a) {
      return function(b) {
        return compare2(a.gen)(b.gen);
      };
    }))(sequence2(decoded));
  };
};
var readIfExists = function(path) {
  return function __do() {
    var there = pathExists(path)();
    if (there) {
      return map1(Just.create)(readText(path))();
    }
    return Nothing.value;
  };
};
var project = function(ctx) {
  return function(p) {
    return function __do() {
      var old = readText(ctx.statePath)();
      var v = projectState(old)(p);
      if (v instanceof Left) {
        return error3("adw-gate: adw-state.json was not rewritten: " + v.value0)();
      }
      if (v instanceof Right) {
        return writeAtomic(ctx.statePath)(v.value0)();
      }
      throw new Error("Failed pattern match at ADW.Gate.Run (line 322, column 3 - line 324, column 49): " + [v.constructor.name]);
    };
  };
};
var pollMs = 50;
var paths = function(agentsDir) {
  return function(id) {
    return {
      dir: agentsDir + ("/" + (id + "/p2-gate")),
      journalPath: agentsDir + ("/" + (id + "/p2-gate/journal.jsonl")),
      leasesDir: agentsDir + ("/" + (id + "/p2-gate/leases")),
      statePath: agentsDir + ("/" + (id + "/adw-state.json"))
    };
  };
};
var padded = function(gen) {
  var text = "00000000000000" + show6(gen);
  return drop3(length3(text) - 10 | 0)(text);
};
var ownerLine = function(lease) {
  return "another owner holds the lease of this stage: " + function() {
    if (lease instanceof Just) {
      return "pid " + (show6(lease.value0.owner) + (", generation " + show6(lease.value0.gen)));
    }
    if (lease instanceof Nothing) {
      return "a lease of an unknown generation";
    }
    throw new Error("Failed pattern match at ADW.Gate.Run (line 225, column 70 - line 227, column 48): " + [lease.constructor.name]);
  }();
};
var over = function(outcome) {
  return function(launches) {
    return function(said) {
      return {
        code: codeOf(outcome),
        launches,
        kind: outcome,
        said: append12(["the stage is over: " + outcome])(said)
      };
    };
  };
};
var openCommand2 = function(p) {
  if (p.pending instanceof Just) {
    return p.pending.value0.command;
  }
  if (p.pending instanceof Nothing) {
    return "";
  }
  throw new Error("Failed pattern match at ADW.Gate.Run (line 277, column 17 - line 279, column 16): " + [p.pending.constructor.name]);
};
var logPath = function(ctx) {
  return function(command) {
    return ctx.dir + ("/receipts/" + (command + ".log"));
  };
};
var leaseState = function(ctx) {
  return function(p) {
    return function __do() {
      var e = readLeases(ctx)();
      if (e instanceof Left) {
        return new Left(e.value0);
      }
      if (e instanceof Right) {
        var v = topLease(e.value0);
        if (v instanceof Nothing) {
          return new Right({
            lease: Nothing.value,
            alive: false,
            dead: []
          });
        }
        if (v instanceof Just) {
          var alive = pidAlive(v.value0.owner)();
          return new Right({
            lease: new Just(v.value0),
            alive,
            dead: filter(function(x) {
              return x.gen > p.gen;
            })(e.value0)
          });
        }
        throw new Error("Failed pattern match at ADW.Gate.Run (line 185, column 21 - line 189, column 89): " + [v.constructor.name]);
      }
      throw new Error("Failed pattern match at ADW.Gate.Run (line 183, column 3 - line 189, column 89): " + [e.constructor.name]);
    };
  };
};
var leasePath = function(ctx) {
  return function(gen) {
    return ctx.leasesDir + ("/" + (padded(gen) + ".lock"));
  };
};
var internal = function(text) {
  return {
    code: 3,
    launches: 0,
    kind: "internal",
    said: ["the controller stopped on a state it cannot handle: " + text]
  };
};
var held = function(reason) {
  return function(launches) {
    return function(said) {
      return {
        code: 6,
        launches,
        kind: "held",
        said: append12(["held for a reconciliation: " + reason])(said)
      };
    };
  };
};
var factsOf = function(ctx) {
  return function(p) {
    return function __do() {
      var now = nowMs();
      if (p.pending instanceof Nothing) {
        return {
          receipt: false,
          childAlive: false,
          overDeadline: false,
          now
        };
      }
      if (p.pending instanceof Just) {
        var receipt = pathExists(receiptPath(ctx)(p.pending.value0.command))();
        var childAlive = function() {
          if (p.pending.value0.attached instanceof Just) {
            return pidAlive(p.pending.value0.attached.value0.pid)();
          }
          if (p.pending.value0.attached instanceof Nothing) {
            return false;
          }
          throw new Error("Failed pattern match at ADW.Gate.Run (line 290, column 21 - line 292, column 30): " + [p.pending.value0.attached.constructor.name]);
        }();
        var since = function() {
          if (p.pending.value0.attached instanceof Just) {
            return p.pending.value0.attached.value0.at;
          }
          if (p.pending.value0.attached instanceof Nothing) {
            return now;
          }
          throw new Error("Failed pattern match at ADW.Gate.Run (line 294, column 17 - line 296, column 25): " + [p.pending.value0.attached.constructor.name]);
        }();
        return {
          receipt,
          childAlive,
          overDeadline: since < now - deadlineMs,
          now
        };
      }
      throw new Error("Failed pattern match at ADW.Gate.Run (line 286, column 3 - line 297, column 80): " + [p.pending.constructor.name]);
    };
  };
};
var observe = function(ctx) {
  return function(reconcile) {
    return function(checked) {
      return function __do() {
        var st = leaseState(ctx)(checked.position)();
        if (st instanceof Left) {
          return new Left(st.value0);
        }
        if (st instanceof Right) {
          var facts = factsOf(ctx)(checked.position)();
          return new Right({
            checked: {
              position: checked.position,
              status: checked.status,
              lease: st.value0.lease
            },
            leaseOwnerAlive: st.value0.alive,
            facts,
            plan: plan({
              reconcile
            })(checked.position)(facts)
          });
        }
        throw new Error("Failed pattern match at ADW.Gate.Run (line 302, column 3 - line 313, column 10): " + [st.constructor.name]);
      };
    };
  };
};
var eqMode = {
  eq: function(x) {
    return function(y) {
      if (x instanceof Start && y instanceof Start) {
        return true;
      }
      if (x instanceof Resume && y instanceof Resume) {
        return true;
      }
      if (x instanceof Status && y instanceof Status) {
        return true;
      }
      if (x instanceof Shadow && y instanceof Shadow) {
        return true;
      }
      return false;
    };
  }
};
var eq12 = /* @__PURE__ */ eq(eqMode);
var emit = function(ctx) {
  return function(p) {
    return function(kind) {
      return function(fill) {
        return function __do() {
          var now = nowMs();
          var e = fill({
            pid: blank.pid,
            previousGen: blank.previousGen,
            command: blank.command,
            attempt: blank.attempt,
            cmd: blank.cmd,
            exitCode: blank.exitCode,
            outcome: blank.outcome,
            reason: blank.reason,
            verdict: blank.verdict,
            run: blank.run,
            stage: blank.stage,
            policy: blank.policy,
            seq: p.seq + 1 | 0,
            at: now,
            kind,
            gen: p.gen
          });
          var v = step(p)(e);
          if (v instanceof Left) {
            error3("adw-gate: an event was not written: " + v.value0)();
            return new Left(v.value0);
          }
          if (v instanceof Right) {
            appendLine(ctx.journalPath)(encodeEvent(e))();
            return new Right(v.value0);
          }
          throw new Error("Failed pattern match at ADW.Gate.Run (line 238, column 3 - line 244, column 22): " + [v.constructor.name]);
        };
      };
    };
  };
};
var holdWith = function(ctx) {
  return function(p) {
    return function(launches) {
      return function(said) {
        return function(reason) {
          return function __do() {
            var h = emit(ctx)(p)("held")(function(v) {
              return {
                seq: v.seq,
                at: v.at,
                kind: v.kind,
                gen: v.gen,
                pid: v.pid,
                previousGen: v.previousGen,
                attempt: v.attempt,
                cmd: v.cmd,
                exitCode: v.exitCode,
                outcome: v.outcome,
                verdict: v.verdict,
                run: v.run,
                stage: v.stage,
                policy: v.policy,
                command: openCommand2(p),
                reason
              };
            })();
            if (h instanceof Left) {
              return internal(h.value0);
            }
            if (h instanceof Right) {
              project(ctx)(h.value0)();
              var released = emit(ctx)(h.value0)("lease-released")(identity4)();
              if (released instanceof Left) {
                return internal(released.value0);
              }
              if (released instanceof Right) {
                return held(reason)(launches)(said);
              }
              throw new Error("Failed pattern match at ADW.Gate.Run (line 445, column 7 - line 447, column 52): " + [released.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 440, column 3 - line 447, column 52): " + [h.constructor.name]);
          };
        };
      };
    };
  };
};
var taken = function(ctx) {
  return function(l) {
    return function(q) {
      return emit(ctx)(q)("lease-taken")(function(v) {
        return {
          seq: v.seq,
          at: v.at,
          kind: v.kind,
          command: v.command,
          attempt: v.attempt,
          cmd: v.cmd,
          exitCode: v.exitCode,
          outcome: v.outcome,
          reason: v.reason,
          verdict: v.verdict,
          run: v.run,
          stage: v.stage,
          policy: v.policy,
          gen: l.gen,
          pid: l.owner,
          previousGen: l.gen - 1 | 0
        };
      });
    };
  };
};
var ctxOf = function(args) {
  return function __do() {
    var script = thisScript();
    var exec = thisExec();
    var myPid = thisPid();
    var p = paths(args.agentsDir)(args.id);
    return {
      args,
      dir: p.dir,
      journalPath: p.journalPath,
      leasesDir: p.leasesDir,
      statePath: p.statePath,
      script,
      exec,
      myPid
    };
  };
};
var conclude = function(ctx) {
  return function(p) {
    return function(launches) {
      return function(said) {
        return function(exitCode) {
          var outcome = outcomeOf(exitCode);
          var command = openCommand2(p);
          return function __do() {
            var finished = emit(ctx)(p)("stage-finished")(function(v) {
              return {
                seq: v.seq,
                at: v.at,
                kind: v.kind,
                gen: v.gen,
                pid: v.pid,
                previousGen: v.previousGen,
                attempt: v.attempt,
                cmd: v.cmd,
                reason: v.reason,
                verdict: v.verdict,
                run: v.run,
                stage: v.stage,
                policy: v.policy,
                command,
                outcome,
                exitCode
              };
            })();
            if (finished instanceof Left) {
              return internal(finished.value0);
            }
            if (finished instanceof Right) {
              project(ctx)(finished.value0)();
              var released = emit(ctx)(finished.value0)("lease-released")(identity4)();
              if (released instanceof Left) {
                return internal(released.value0);
              }
              if (released instanceof Right) {
                return {
                  code: codeOf(outcome),
                  launches,
                  kind: outcome,
                  said: append12([command + (" ended with exit code " + (show6(exitCode) + (": the stage " + outcome)))])(said)
                };
              }
              throw new Error("Failed pattern match at ADW.Gate.Run (line 410, column 7 - line 417, column 12): " + [released.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 405, column 3 - line 417, column 12): " + [finished.constructor.name]);
          };
        };
      };
    };
  };
};
var commandOf = function(ctx) {
  return function(p) {
    var lastOf = function($copy_xs) {
      var $tco_done = false;
      var $tco_result;
      function $tco_loop(xs) {
        var v = uncons(xs);
        if (v instanceof Just && v.value0.tail.length === 0) {
          $tco_done = true;
          return v.value0.head;
        }
        if (v instanceof Just) {
          $copy_xs = v.value0.tail;
          return;
        }
        if (v instanceof Nothing) {
          $tco_done = true;
          return "the stage";
        }
        throw new Error("Failed pattern match at ADW.Gate.Run (line 334, column 17 - line 337, column 29): " + [v.constructor.name]);
      }
      while (!$tco_done) {
        $tco_result = $tco_loop($copy_xs);
      }
      return $tco_result;
    };
    var $115 = length(ctx.args.command) > 0 && (length(p.cmd) > 0 && notEq2(ctx.args.command)(p.cmd));
    if ($115) {
      return new Left("the command line given differs from the one reserved for " + (lastOf(p.commands) + ": a resume runs the command on record, or none"));
    }
    var $116 = length(ctx.args.command) > 0;
    if ($116) {
      return new Right(ctx.args.command);
    }
    var $117 = length(p.cmd) > 0;
    if ($117) {
      return new Right(p.cmd);
    }
    return new Left("no command line: none is on record, and none is given after `--`");
  };
};
var recover = function(ctx) {
  return function(p) {
    return function(launches) {
      return function(said) {
        var command = openCommand2(p);
        return function __do() {
          var text = readText(receiptPath(ctx)(command))();
          var v = decodeReceipt(text);
          if (v instanceof Left) {
            return holdWith(ctx)(p)(launches)(said)("the receipt of " + (command + (" is there and cannot be read (" + (v.value0 + ")"))))();
          }
          if (v instanceof Right) {
            var ended = emit(ctx)(p)("child-ended")(function(v1) {
              return {
                seq: v1.seq,
                at: v1.at,
                kind: v1.kind,
                gen: v1.gen,
                previousGen: v1.previousGen,
                attempt: v1.attempt,
                cmd: v1.cmd,
                outcome: v1.outcome,
                reason: v1.reason,
                verdict: v1.verdict,
                run: v1.run,
                stage: v1.stage,
                policy: v1.policy,
                command,
                pid: v.value0.pid,
                exitCode: v.value0.exitCode
              };
            })();
            if (ended instanceof Left) {
              return internal(ended.value0);
            }
            if (ended instanceof Right) {
              return driveFrom(ctx)(ended.value0)(launches)(append12(["the result of " + (command + (" was read from the receipt its child wrote: exit code " + (show6(v.value0.exitCode) + ", no new launch")))])(said))();
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 431, column 7 - line 434, column 160): " + [ended.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Gate.Run (line 426, column 3 - line 434, column 160): " + [v.constructor.name]);
        };
      };
    };
  };
};
var launch = function(ctx) {
  return function(p) {
    return function(launches) {
      return function(said) {
        var v = commandOf(ctx)(p);
        if (v instanceof Left) {
          return pure4({
            code: 2,
            launches,
            kind: "refused",
            said: append12([v.value0])(said)
          });
        }
        if (v instanceof Right) {
          if (p.held instanceof Just && !elem6(p.held.value0.command)(p.reconciled)) {
            return pure4(internal("a launch is planned while the hold is not reconciled"));
          }
          var command = nextCommand(p);
          return function __do() {
            var reserved = emit(ctx)(p)("command-reserved")(function(v1) {
              return {
                seq: v1.seq,
                at: v1.at,
                kind: v1.kind,
                gen: v1.gen,
                pid: v1.pid,
                previousGen: v1.previousGen,
                exitCode: v1.exitCode,
                outcome: v1.outcome,
                reason: v1.reason,
                verdict: v1.verdict,
                run: v1.run,
                stage: v1.stage,
                policy: v1.policy,
                command,
                attempt: p.attempts + 1 | 0,
                cmd: v.value0
              };
            })();
            if (reserved instanceof Left) {
              return internal(reserved.value0);
            }
            if (reserved instanceof Right) {
              var cwd = thisCwd();
              var pid = spawnDetached(ctx.exec)(append12([ctx.script, "child", "--receipt", receiptPath(ctx)(command), "--log", logPath(ctx)(command), "--"])(v.value0))(cwd)();
              var attached = emit(ctx)(reserved.value0)("child-attached")(function(v1) {
                return {
                  seq: v1.seq,
                  at: v1.at,
                  kind: v1.kind,
                  gen: v1.gen,
                  previousGen: v1.previousGen,
                  attempt: v1.attempt,
                  cmd: v1.cmd,
                  exitCode: v1.exitCode,
                  outcome: v1.outcome,
                  reason: v1.reason,
                  verdict: v1.verdict,
                  run: v1.run,
                  stage: v1.stage,
                  policy: v1.policy,
                  command,
                  pid
                };
              })();
              if (attached instanceof Left) {
                return internal(attached.value0);
              }
              if (attached instanceof Right) {
                return driveFrom(ctx)(attached.value0)(launches + 1 | 0)(said)();
              }
              throw new Error("Failed pattern match at ADW.Gate.Run (line 363, column 11 - line 365, column 61): " + [attached.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 355, column 7 - line 365, column 61): " + [reserved.constructor.name]);
          };
        }
        throw new Error("Failed pattern match at ADW.Gate.Run (line 347, column 30 - line 365, column 61): " + [v.constructor.name]);
      };
    };
  };
};
var driveFrom = function(ctx) {
  return function(p) {
    return function(launches) {
      return function(said) {
        return function __do() {
          var facts = factsOf(ctx)(p)();
          var v = plan({
            reconcile: ctx.args.reconcile
          })(p)(facts);
          if (v instanceof Finished) {
            return over(v.value0)(launches)(said);
          }
          if (v instanceof Conclude) {
            var v1 = bind12(p.pending)(function(v2) {
              return v2.ended;
            });
            if (v1 instanceof Just) {
              return conclude(ctx)(p)(launches)(said)(v1.value0.exitCode)();
            }
            if (v1 instanceof Nothing) {
              return internal("a command is to conclude and has no end");
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 377, column 17 - line 379, column 75): " + [v1.constructor.name]);
          }
          if (v instanceof RecoverReceipt) {
            return recover(ctx)(p)(launches)(said)();
          }
          if (v instanceof Reattach) {
            sleepMs(pollMs)();
            return driveFrom(ctx)(p)(launches)(said)();
          }
          if (v instanceof Hold) {
            if (p.held instanceof Just) {
              var released = emit(ctx)(p)("lease-released")(identity4)();
              if (released instanceof Left) {
                return internal(released.value0);
              }
              if (released instanceof Right) {
                return held(v.value0)(launches)(said);
              }
              throw new Error("Failed pattern match at ADW.Gate.Run (line 387, column 9 - line 389, column 54): " + [released.constructor.name]);
            }
            if (p.held instanceof Nothing) {
              return holdWith(ctx)(p)(launches)(said)(v.value0)();
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 384, column 20 - line 390, column 53): " + [p.held.constructor.name]);
          }
          if (v instanceof ReconcileAndLaunch) {
            var r = emit(ctx)(p)("reconciled")(function(v1) {
              return {
                seq: v1.seq,
                at: v1.at,
                kind: v1.kind,
                gen: v1.gen,
                previousGen: v1.previousGen,
                attempt: v1.attempt,
                cmd: v1.cmd,
                exitCode: v1.exitCode,
                outcome: v1.outcome,
                reason: v1.reason,
                run: v1.run,
                stage: v1.stage,
                policy: v1.policy,
                command: v.value0,
                verdict: "abandoned",
                pid: ctx.myPid
              };
            })();
            if (r instanceof Left) {
              return internal(r.value0);
            }
            if (r instanceof Right) {
              return launch(ctx)(r.value0)(launches)(append12([v.value0 + " is reconciled as abandoned by --reconcile"])(said))();
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 393, column 7 - line 395, column 113): " + [r.constructor.name]);
          }
          if (v instanceof Launch) {
            return launch(ctx)(p)(launches)(said)();
          }
          throw new Error("Failed pattern match at ADW.Gate.Run (line 375, column 3 - line 396, column 41): " + [v.constructor.name]);
        };
      };
    };
  };
};
var drive = function(ctx) {
  return function(p) {
    return driveFrom(ctx)(p)(0)([]);
  };
};
var checkFiles = function(ctx) {
  return function __do() {
    var state = readIfExists(ctx.statePath)();
    var journal = readIfExists(ctx.journalPath)();
    var leasesE = readLeases(ctx)();
    return bind22(leasesE)(function(leases) {
      return check({
        id: ctx.args.id,
        state,
        journal,
        lease: topLease(leases)
      });
    });
  };
};
var chain = function(v) {
  return function(v1) {
    if (v1 instanceof Left) {
      return pure4(new Left(v1.value0));
    }
    if (v.length === 0 && v1 instanceof Right) {
      return pure4(new Right(v1.value0));
    }
    if (v1 instanceof Right) {
      var v2 = uncons(v);
      if (v2 instanceof Nothing) {
        return pure4(new Right(v1.value0));
      }
      if (v2 instanceof Just) {
        return function __do() {
          var r = v2.value0.head(v1.value0)();
          return chain(v2.value0.tail)(r)();
        };
      }
      throw new Error("Failed pattern match at ADW.Gate.Run (line 249, column 25 - line 253, column 17): " + [v2.constructor.name]);
    }
    throw new Error("Failed pattern match at ADW.Gate.Run (line 246, column 1 - line 246, column 122): " + [v.constructor.name, v1.constructor.name]);
  };
};
var openJournal = function(ctx) {
  return function(p) {
    return function(mine) {
      return function __do() {
        var st = leaseState(ctx)(p)();
        var dead = function() {
          if (st instanceof Right) {
            return filter(function(x) {
              return x.gen > p.gen && x.gen < mine.gen;
            })(st.value0.dead);
          }
          if (st instanceof Left) {
            return [];
          }
          throw new Error("Failed pattern match at ADW.Gate.Run (line 268, column 12 - line 270, column 19): " + [st.constructor.name]);
        }();
        var opened = function() {
          var $162 = p.run === "";
          if ($162) {
            return emit(ctx)(p)("journal-opened")(function(v) {
              return {
                seq: v.seq,
                at: v.at,
                kind: v.kind,
                gen: v.gen,
                pid: v.pid,
                previousGen: v.previousGen,
                command: v.command,
                attempt: v.attempt,
                cmd: v.cmd,
                exitCode: v.exitCode,
                outcome: v.outcome,
                reason: v.reason,
                verdict: v.verdict,
                run: ctx.args.id,
                stage: "gate",
                policy: policy.version
              };
            })();
          }
          return new Right(p);
        }();
        var r1 = chain(map22(function(l) {
          return taken(ctx)(l);
        })(dead))(opened)();
        return chain([taken(ctx)(mine)])(r1)();
      };
    };
  };
};
var acquire = function(ctx) {
  return function(mode) {
    return function(p) {
      if (eq12(mode)(Start.value) && p.run !== "") {
        return pure4(new Left(refused(4)("this stage was started already: resume it")));
      }
      if (otherwise) {
        var go = function(v) {
          if (v === 0) {
            return pure4(new Left(refused(5)("the lease changed hands while it was asked for; try once more")));
          }
          return function __do() {
            var st = leaseState(ctx)(p)();
            if (st instanceof Left) {
              return new Left(refused(2)(st.value0));
            }
            if (st instanceof Right) {
              if (st.value0.alive) {
                var $169 = v > 8;
                if ($169) {
                  sleepMs(pollMs)();
                  return go(v - 1 | 0)();
                }
                return new Left(refused(5)(ownerLine(st.value0.lease)));
              }
              if (otherwise) {
                var now = nowMs();
                var gen = function() {
                  if (st.value0.lease instanceof Just) {
                    return st.value0.lease.value0.gen + 1 | 0;
                  }
                  if (st.value0.lease instanceof Nothing) {
                    return p.gen + 1 | 0;
                  }
                  throw new Error("Failed pattern match at ADW.Gate.Run (line 215, column 21 - line 217, column 37): " + [st.value0.lease.constructor.name]);
                }();
                var mine = {
                  gen,
                  owner: ctx.myPid,
                  at: now
                };
                var made = createExclusive(leasePath(ctx)(gen))(encodeLease(mine))();
                if (made) {
                  return new Right({
                    mine
                  });
                }
                return go(v - 1 | 0)();
              }
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 204, column 5 - line 222, column 28): " + [st.constructor.name]);
          };
        };
        return go(8 + max3(0)(div3(ctx.args.waitMs)(pollMs)) | 0);
      }
      throw new Error("Failed pattern match at ADW.Gate.Run (line 196, column 1 - line 196, column 80): " + [ctx.constructor.name, mode.constructor.name, p.constructor.name]);
    };
  };
};

// output/Node.Process/foreign.js
import process2 from "process";
var abortImpl = process2.abort ? () => process2.abort() : null;
var argv = () => process2.argv.slice();
var channelRefImpl = process2.channel && process2.channel.ref ? () => process2.channel.ref() : null;
var channelUnrefImpl = process2.channel && process2.channel.unref ? () => process2.channel.unref() : null;
var debugPort = process2.debugPort;
var disconnectImpl = process2.disconnect ? () => process2.disconnect() : null;
var setExitCodeImpl = (code) => {
  process2.exitCode = code;
};
var pid = process2.pid;
var platformStr = process2.platform;
var ppid = process2.ppid;
var stdin = process2.stdin;
var stdout = process2.stdout;
var stderr = process2.stderr;
var stdinIsTTY = process2.stdinIsTTY;
var stdoutIsTTY = process2.stdoutIsTTY;
var stderrIsTTY = process2.stderrIsTTY;
var version = process2.version;
// output/Node.Process/index.js
var setExitCode = function(code) {
  return function() {
    return setExitCodeImpl(code);
  };
};

// output/ADW.Gate.CLI/index.js
var show7 = /* @__PURE__ */ show(showInt);
var pure5 = /* @__PURE__ */ pure(applicativeEffect);
var append13 = /* @__PURE__ */ append(semigroupArray);
var map8 = /* @__PURE__ */ map(functorArray);
var identity5 = /* @__PURE__ */ identity(categoryFn);
var eq3 = /* @__PURE__ */ eq(eqMode);
var elem7 = /* @__PURE__ */ elem2(eqString);
var error4 = /* @__PURE__ */ error2(monadEffectEffect);
var log4 = /* @__PURE__ */ log3(monadEffectEffect);
var show12 = /* @__PURE__ */ show(showNumber);
var map12 = /* @__PURE__ */ map(functorEffect);
var Run = /* @__PURE__ */ function() {
  function Run(value0) {
    this.value0 = value0;
  }
  Run.create = function(value0) {
    return new Run(value0);
  };
  return Run;
}();
var Child = /* @__PURE__ */ function() {
  function Child(value0) {
    this.value0 = value0;
  }
  Child.create = function(value0) {
    return new Child(value0);
  };
  return Child;
}();
var usage = /* @__PURE__ */ function() {
  return `usage: bun adws/engine/bundle/adw-gate.js <start|resume|status|shadow> --id <workspace id> [options]
` + (`  The gate stage (RFC-056 phase 2), opt-in: one local command, run as a supervised child of the
` + (`  workspace agents/<id>/ (adw-state.json of the TypeScript runner). Decisions are in PureScript.
` + (`    start   --id <id> [--agents-dir <dir>] -- <command\u2026>   reserve, start, wait, record the outcome
` + (`    resume  --id <id> [--agents-dir <dir>] [--reconcile] [--wait <ms>]   take over after an interruption
` + (`    status  --id <id> [--agents-dir <dir>]                read only: the stage as it stands
` + (`    shadow  --id <id> [--agents-dir <dir>] [--reconcile]  read only: what would run; nothing runs
` + ("  --reconcile   records `abandoned` for the command that is held, and opens the next attempt\n" + (`  --wait <ms>    while another owner is alive, wait that long for the lease before refusing
` + (`  --json        print the report as JSON (schema 1)
` + "  exit: 0 passed, 1 failed, 2 refused, 3 stopped, 4 started already, 5 owned by another, 6 held")))))))));
}();
var parseChild = function(words$prime) {
  return function(receipt) {
    return function(logFile) {
      return function(command) {
        var withValue = function(flag) {
          return function(xs) {
            return function(k) {
              var v = uncons(xs);
              if (v instanceof Just) {
                return k(v.value0.head)(v.value0.tail);
              }
              if (v instanceof Nothing) {
                return new Left("child: " + (flag + " needs a value"));
              }
              throw new Error("Failed pattern match at ADW.Gate.CLI (line 116, column 25 - line 118, column 60): " + [v.constructor.name]);
            };
          };
        };
        var v = uncons(words$prime);
        if (v instanceof Nothing) {
          if (receipt instanceof Just && logFile instanceof Just) {
            return new Right(new Child({
              receipt: receipt.value0,
              logFile: logFile.value0,
              command
            }));
          }
          if (receipt instanceof Nothing) {
            return new Left("child: no --receipt <file>");
          }
          if (logFile instanceof Nothing) {
            return new Left("child: no --log <file>");
          }
          throw new Error("Failed pattern match at ADW.Gate.CLI (line 106, column 14 - line 109, column 48): " + [receipt.constructor.name, logFile.constructor.name]);
        }
        if (v instanceof Just) {
          if (v.value0.head === "--receipt") {
            return withValue(v.value0.head)(v.value0.tail)(function(v1) {
              return function(more) {
                return parseChild(more)(new Just(v1))(logFile)(command);
              };
            });
          }
          if (v.value0.head === "--log") {
            return withValue(v.value0.head)(v.value0.tail)(function(v1) {
              return function(more) {
                return parseChild(more)(receipt)(new Just(v1))(command);
              };
            });
          }
          if (v.value0.head === "--") {
            return parseChild([])(receipt)(logFile)(v.value0.tail);
          }
          return new Left("child: unknown argument `" + (v.value0.head + "`"));
        }
        throw new Error("Failed pattern match at ADW.Gate.CLI (line 105, column 45 - line 114, column 64): " + [v.constructor.name]);
      };
    };
  };
};
var modeName = function(v) {
  if (v instanceof Start) {
    return "start";
  }
  if (v instanceof Resume) {
    return "resume";
  }
  if (v instanceof Status) {
    return "status";
  }
  if (v instanceof Shadow) {
    return "shadow";
  }
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 259, column 1 - line 259, column 27): " + [v.constructor.name]);
};
var leaseLine = function(seen) {
  return "the lease: " + function() {
    if (seen.checked.lease instanceof Nothing) {
      return "no owner ever took it";
    }
    if (seen.checked.lease instanceof Just) {
      return "pid " + (show7(seen.checked.lease.value0.owner) + (", generation " + (show7(seen.checked.lease.value0.gen) + (" (" + (function() {
        if (seen.leaseOwnerAlive) {
          return "alive";
        }
        return "dead";
      }() + ")")))));
    }
    throw new Error("Failed pattern match at ADW.Gate.CLI (line 168, column 35 - line 170, column 137): " + [seen.checked.lease.constructor.name]);
  }();
};
var look = function(ctx) {
  return function(reconcile) {
    return function(kind) {
      return function(checked) {
        return function __do() {
          var seenE = observe(ctx)(reconcile)(checked)();
          if (seenE instanceof Left) {
            return {
              out: refused(2)(seenE.value0),
              position: new Just(checked.position)
            };
          }
          if (seenE instanceof Right) {
            return {
              out: {
                code: 0,
                launches: 0,
                kind,
                said: append13([leaseLine(seenE.value0)])(map8(function(s) {
                  return "next: " + s;
                })(sayPlan(checked.position)(seenE.value0.plan)))
              },
              position: new Just(checked.position)
            };
          }
          throw new Error("Failed pattern match at ADW.Gate.CLI (line 154, column 3 - line 165, column 8): " + [seenE.constructor.name]);
        };
      };
    };
  };
};
var jsonOf = function(args) {
  return function(elapsed) {
    return function(out) {
      return function(position) {
        return enc([{
          k: "tool",
          v: jStr("adw-gate")
        }, {
          k: "schema",
          v: jInt(1)
        }, {
          k: "mode",
          v: jStr(modeName(args.mode))
        }, {
          k: "run",
          v: jStr(args.id)
        }, {
          k: "stage",
          v: jStr("gate")
        }, {
          k: "policy",
          v: jStr(policy.version)
        }, {
          k: "exit",
          v: jInt(out.code)
        }, {
          k: "kind",
          v: jStr(out.kind)
        }, {
          k: "launches",
          v: jInt(out.launches)
        }, {
          k: "said",
          v: jArr(map8(jStr)(out.said))
        }, {
          k: "elapsedMs",
          v: jNum(elapsed)
        }, {
          k: "position",
          v: function() {
            if (position instanceof Nothing) {
              return jNull;
            }
            if (position instanceof Just) {
              return enc(projection(position.value0));
            }
            throw new Error("Failed pattern match at ADW.Gate.CLI (line 296, column 25 - line 298, column 35): " + [position.constructor.name]);
          }()
        }]);
      };
    };
  };
};
var joinLines = /* @__PURE__ */ joinWith(`
`);
var isJustHeld = function(p) {
  if (p.held instanceof Just) {
    return true;
  }
  if (p.held instanceof Nothing) {
    return false;
  }
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 227, column 16 - line 229, column 19): " + [p.held.constructor.name]);
};
var ownStage = function(ctx) {
  return function(mode) {
    return function(reconcile) {
      return function(checked) {
        return function __do() {
          var facts = factsOf(ctx)(checked.position)();
          var v = plan({
            reconcile
          })(checked.position)(facts);
          if (v instanceof Finished) {
            return {
              out: over(v.value0)(0)([]),
              position: new Just(checked.position)
            };
          }
          if (v instanceof Hold && (!reconcile && isJustHeld(checked.position))) {
            return {
              out: held(v.value0)(0)([]),
              position: new Just(checked.position)
            };
          }
          var takenE = acquire(ctx)(mode)(checked.position)();
          if (takenE instanceof Left) {
            return {
              out: takenE.value0,
              position: new Just(checked.position)
            };
          }
          if (takenE instanceof Right) {
            var freshE = checkFiles(ctx)();
            if (freshE instanceof Left) {
              return {
                out: refused(2)(freshE.value0),
                position: new Just(checked.position)
              };
            }
            if (freshE instanceof Right) {
              var openedE = openJournal(ctx)(freshE.value0.position)(takenE.value0.mine)();
              if (openedE instanceof Left) {
                return {
                  out: internal(openedE.value0),
                  position: new Just(freshE.value0.position)
                };
              }
              if (openedE instanceof Right) {
                var now = factsOf(ctx)(openedE.value0)();
                var v1 = plan({
                  reconcile
                })(openedE.value0)(now);
                if (v1 instanceof Finished) {
                  var released = emit(ctx)(openedE.value0)("lease-released")(identity5)();
                  if (released instanceof Left) {
                    return {
                      out: internal(released.value0),
                      position: new Just(openedE.value0)
                    };
                  }
                  if (released instanceof Right) {
                    return {
                      out: over(v1.value0)(0)(["the stage was finished by another owner while this one waited"]),
                      position: new Just(openedE.value0)
                    };
                  }
                  throw new Error("Failed pattern match at ADW.Gate.CLI (line 209, column 23 - line 215, column 30): " + [released.constructor.name]);
                }
                var out = drive(ctx)(openedE.value0)();
                var finalE = checkFiles(ctx)();
                return {
                  out,
                  position: function() {
                    if (finalE instanceof Right) {
                      return new Just(finalE.value0.position);
                    }
                    if (finalE instanceof Left) {
                      return new Just(openedE.value0);
                    }
                    throw new Error("Failed pattern match at ADW.Gate.CLI (line 221, column 37 - line 223, column 45): " + [finalE.constructor.name]);
                  }()
                };
              }
              throw new Error("Failed pattern match at ADW.Gate.CLI (line 201, column 15 - line 224, column 26): " + [openedE.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Gate.CLI (line 197, column 11 - line 224, column 26): " + [freshE.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Gate.CLI (line 190, column 7 - line 224, column 26): " + [takenE.constructor.name]);
        };
      };
    };
  };
};
var own = function(ctx) {
  return function(mode) {
    return function(reconcile) {
      return function(checked) {
        var $82 = eq3(mode)(Start.value) && checked.position.run !== "";
        if ($82) {
          return pure5({
            out: refused(4)("this stage was started already: resume it"),
            position: new Just(checked.position)
          });
        }
        return ownStage(ctx)(mode)(reconcile)(checked);
      };
    };
  };
};
var run3 = function(args) {
  return function __do() {
    var ctx = ctxOf(args)();
    var checkedE = checkFiles(ctx)();
    if (checkedE instanceof Left) {
      return {
        out: refused(2)(checkedE.value0),
        position: Nothing.value
      };
    }
    if (checkedE instanceof Right) {
      if (args.mode instanceof Shadow) {
        return look(ctx)(args.reconcile)("shadow")(checkedE.value0)();
      }
      if (args.mode instanceof Status) {
        return look(ctx)(false)("status")(checkedE.value0)();
      }
      return own(ctx)(args.mode)(args.reconcile)(checkedE.value0)();
    }
    throw new Error("Failed pattern match at ADW.Gate.CLI (line 143, column 3 - line 148, column 52): " + [checkedE.constructor.name]);
  };
};
var flags = ["--id", "--agents-dir", "--reconcile", "--wait", "--json", "--"];
var parseRun = function(mode) {
  return function(words$prime) {
    return function(a) {
      var withValue = function(flag) {
        return function(xs) {
          return function(k) {
            var v = uncons(xs);
            if (v instanceof Just && !elem7(v.value0.head)(flags)) {
              return k(v.value0.head)(v.value0.tail);
            }
            return new Left(flag + " needs a value");
          };
        };
      };
      var v = uncons(words$prime);
      if (v instanceof Nothing) {
        var $92 = a.id === "";
        if ($92) {
          return new Left("no --id <workspace id>");
        }
        return new Right(new Run({
          mode,
          id: a.id,
          agentsDir: a.agentsDir,
          reconcile: a.reconcile,
          asJson: a.asJson,
          waitMs: a.waitMs,
          command: a.command
        }));
      }
      if (v instanceof Just) {
        if (v.value0.head === "--") {
          return parseRun(mode)([])({
            agentsDir: a.agentsDir,
            id: a.id,
            reconcile: a.reconcile,
            asJson: a.asJson,
            waitMs: a.waitMs,
            command: v.value0.tail
          });
        }
        if (v.value0.head === "--reconcile") {
          return parseRun(mode)(v.value0.tail)({
            agentsDir: a.agentsDir,
            id: a.id,
            asJson: a.asJson,
            waitMs: a.waitMs,
            command: a.command,
            reconcile: true
          });
        }
        if (v.value0.head === "--wait") {
          return withValue(v.value0.head)(v.value0.tail)(function(v1) {
            return function(more) {
              return parseRun(mode)(more)({
                agentsDir: a.agentsDir,
                id: a.id,
                reconcile: a.reconcile,
                asJson: a.asJson,
                command: a.command,
                waitMs: fromMaybe(0)(fromString(v1))
              });
            };
          });
        }
        if (v.value0.head === "--json") {
          return parseRun(mode)(v.value0.tail)({
            agentsDir: a.agentsDir,
            id: a.id,
            reconcile: a.reconcile,
            waitMs: a.waitMs,
            command: a.command,
            asJson: true
          });
        }
        if (v.value0.head === "--id") {
          return withValue(v.value0.head)(v.value0.tail)(function(v1) {
            return function(more) {
              return parseRun(mode)(more)({
                agentsDir: a.agentsDir,
                reconcile: a.reconcile,
                asJson: a.asJson,
                waitMs: a.waitMs,
                command: a.command,
                id: v1
              });
            };
          });
        }
        if (v.value0.head === "--agents-dir") {
          return withValue(v.value0.head)(v.value0.tail)(function(v1) {
            return function(more) {
              return parseRun(mode)(more)({
                id: a.id,
                reconcile: a.reconcile,
                asJson: a.asJson,
                waitMs: a.waitMs,
                command: a.command,
                agentsDir: v1
              });
            };
          });
        }
        return new Left("unknown argument `" + (v.value0.head + "`"));
      }
      throw new Error("Failed pattern match at ADW.Gate.CLI (line 87, column 26 - line 98, column 57): " + [v.constructor.name]);
    };
  };
};
var parseCommand = function(words$prime) {
  var defaults = {
    agentsDir: "agents",
    id: "",
    reconcile: false,
    asJson: false,
    waitMs: 0,
    command: []
  };
  var v = uncons(words$prime);
  if (v instanceof Nothing) {
    return new Left("no command");
  }
  if (v instanceof Just) {
    if (v.value0.head === "child") {
      return parseChild(v.value0.tail)(Nothing.value)(Nothing.value)([]);
    }
    if (v.value0.head === "start") {
      return parseRun(Start.value)(v.value0.tail)(defaults);
    }
    if (v.value0.head === "resume") {
      return parseRun(Resume.value)(v.value0.tail)(defaults);
    }
    if (v.value0.head === "status") {
      return parseRun(Status.value)(v.value0.tail)(defaults);
    }
    if (v.value0.head === "shadow") {
      return parseRun(Shadow.value)(v.value0.tail)(defaults);
    }
    return new Left("unknown command `" + (v.value0.head + "`"));
  }
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 73, column 23 - line 81, column 56): " + [v.constructor.name]);
};
var child = function(receipt) {
  return function(logFile) {
    return function(command) {
      var v = uncons(command);
      if (v instanceof Nothing) {
        return function __do() {
          error4("adw-gate child: no command after `--`")();
          return setExitCode(2)();
        };
      }
      if (v instanceof Just) {
        return function __do() {
          var startedAt = nowMs();
          var pid = thisPid();
          var code = runLogged(logFile)(v.value0.head)(v.value0.tail)();
          var endedAt = nowMs();
          writeAtomic(receipt)(encodeReceipt({
            pid,
            exitCode: code,
            startedAt,
            endedAt
          }))();
          return setExitCode(function() {
            var $103 = code < 0;
            if ($103) {
              return 1;
            }
            return code;
          }())();
        };
      }
      throw new Error("Failed pattern match at ADW.Gate.CLI (line 123, column 33 - line 133, column 47): " + [v.constructor.name]);
    };
  };
};
var attemptLine = function(n) {
  return "attempt " + show7(n);
};
var positionLines = function(v) {
  if (v instanceof Nothing) {
    return [];
  }
  if (v instanceof Just) {
    var commands = function() {
      if (v.value0.pending instanceof Nothing) {
        if (v.value0.lastOutcome instanceof Just) {
          return v.value0.lastOutcome.value0.command + (" " + v.value0.lastOutcome.value0.outcome);
        }
        if (v.value0.lastOutcome instanceof Nothing) {
          return "no command";
        }
        throw new Error("Failed pattern match at ADW.Gate.CLI (line 273, column 16 - line 275, column 30): " + [v.value0.lastOutcome.constructor.name]);
      }
      if (v.value0.pending instanceof Just) {
        if (v.value0.pending.value0.ended instanceof Just) {
          return v.value0.pending.value0.command + (" ended with exit code " + show7(v.value0.pending.value0.ended.value0.exitCode));
        }
        if (v.value0.pending.value0.ended instanceof Nothing) {
          return v.value0.pending.value0.command + (" open (" + (attemptLine(v.value0.pending.value0.attempt) + ")"));
        }
        throw new Error("Failed pattern match at ADW.Gate.CLI (line 276, column 18 - line 278, column 78): " + [v.value0.pending.value0.ended.constructor.name]);
      }
      throw new Error("Failed pattern match at ADW.Gate.CLI (line 272, column 14 - line 278, column 78): " + [v.value0.pending.constructor.name]);
    }();
    return ["the stage as the journal stands it: generation " + (show7(v.value0.gen) + (", journal seq " + (show7(v.value0.seq) + (", " + (show7(v.value0.attempts) + (" attempt(s): " + commands))))))];
  }
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 265, column 1 - line 265, column 48): " + [v.constructor.name]);
};
var tell = function(args) {
  return function(started) {
    return function(out) {
      return function(position) {
        return function __do() {
          var now = nowMs();
          var p = paths(args.agentsDir)(args.id);
          var elapsed = now - started;
          if (args.asJson) {
            return log4(stringify2(jsonOf(args)(elapsed)(out)(position)))();
          }
          return log4(joinLines(append13(["adw-gate (RFC-056 phase 2, policy " + (policy.version + (') \u2014 the stage "gate" of run ' + (args.id + (", workspace " + p.dir)))), "mode: " + (modeName(args.mode) + "; owner of this invocation: the process that wrote the journal")])(append13(map8(function(s) {
            return "- " + s;
          })(out.said))(append13(positionLines(position))(["exit " + (show7(out.code) + (" (" + (out.kind + ("); launches by this invocation: " + (show7(out.launches) + ("; this invocation took " + (show12(elapsed) + " ms")))))))])))))();
        };
      };
    };
  };
};
var main = function __do() {
  var started = nowMs();
  var words$prime = map12(drop(2))(argv)();
  var v = parseCommand(words$prime);
  if (v instanceof Left) {
    error4("adw-gate: " + v.value0)();
    error4(usage)();
    return setExitCode(2)();
  }
  if (v instanceof Right && v.value0 instanceof Child) {
    return child(v.value0.value0.receipt)(v.value0.value0.logFile)(v.value0.value0.command)();
  }
  if (v instanceof Right && v.value0 instanceof Run) {
    var r = run3(v.value0.value0)();
    tell(v.value0.value0)(started)(r.out)(r.position)();
    return setExitCode(r.out.code)();
  }
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 56, column 3 - line 65, column 29): " + [v.constructor.name]);
};

// entry-stage.js
main();
