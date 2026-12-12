// @bun
// bundle/adw-gate.js — made by adws/engine/build.sh with purs 0.15.16 and package set 82.0.1. Do not edit it.
// output/ADW.Host/foreign.js
import { spawn, spawnSync } from "child_process";
import { dirname } from "path";
import * as fs from "fs";
import { randomBytes } from "crypto";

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
// output/Type.Proxy/index.js
var $$Proxy = /* @__PURE__ */ function() {
  function $$Proxy() {}
  $$Proxy.value = new $$Proxy;
  return $$Proxy;
}();

// output/Data.Functor/index.js
var map = function(dict) {
  return dict.map;
};
var $$void = function(dictFunctor) {
  return map(dictFunctor)($$const(unit));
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

// output/Data.Symbol/index.js
var reflectSymbol = function(dict) {
  return dict.reflectSymbol;
};

// output/Record.Unsafe/foreign.js
var unsafeGet = function(label) {
  return function(rec) {
    return rec[label];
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
var ordStringImpl = unsafeCompareImpl;
var ordCharImpl = unsafeCompareImpl;
var ordArrayImpl = function(f) {
  return function(xs) {
    return function(ys) {
      var i = 0;
      var xlen = xs.length;
      var ylen = ys.length;
      while (i < xlen && i < ylen) {
        var x = xs[i];
        var y = ys[i];
        var o = f(x)(y);
        if (o !== 0) {
          return o;
        }
        i++;
      }
      if (xlen === ylen) {
        return 0;
      } else if (xlen > ylen) {
        return -1;
      } else {
        return 1;
      }
    };
  };
};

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
var eqRowNil = {
  eqRecord: function(v) {
    return function(v1) {
      return function(v2) {
        return true;
      };
    };
  }
};
var eqRecord = function(dict) {
  return dict.eqRecord;
};
var eqRec = function() {
  return function(dictEqRecord) {
    return {
      eq: eqRecord(dictEqRecord)($$Proxy.value)
    };
  };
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
var eqArray = function(dictEq) {
  return {
    eq: eqArrayImpl(eq(dictEq))
  };
};
var eqRowCons = function(dictEqRecord) {
  var eqRecord1 = eqRecord(dictEqRecord);
  return function() {
    return function(dictIsSymbol) {
      var reflectSymbol2 = reflectSymbol(dictIsSymbol);
      return function(dictEq) {
        var eq3 = eq(dictEq);
        return {
          eqRecord: function(v) {
            return function(ra) {
              return function(rb) {
                var tail = eqRecord1($$Proxy.value)(ra)(rb);
                var key = reflectSymbol2($$Proxy.value);
                var get = unsafeGet(key);
                return eq3(get(ra))(get(rb)) && tail;
              };
            };
          }
        };
      };
    };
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
var semigroupOrdering = {
  append: function(v) {
    return function(v1) {
      if (v instanceof LT) {
        return LT.value;
      }
      if (v instanceof GT) {
        return GT.value;
      }
      if (v instanceof EQ) {
        return v1;
      }
      throw new Error("Failed pattern match at Data.Ordering (line 21, column 1 - line 24, column 18): " + [v.constructor.name, v1.constructor.name]);
    };
  }
};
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
var semiringNumber = {
  add: numAdd,
  zero: 0,
  mul: numMul,
  one: 1
};
var semiringInt = {
  add: intAdd,
  zero: 0,
  mul: intMul,
  one: 1
};
var add = function(dict) {
  return dict.add;
};
// output/Data.Ring/index.js
var ringInt = {
  sub: intSub,
  Semiring0: function() {
    return semiringInt;
  }
};
// output/Data.Ord/index.js
var ordString = /* @__PURE__ */ function() {
  return {
    compare: ordStringImpl(LT.value)(EQ.value)(GT.value),
    Eq0: function() {
      return eqString;
    }
  };
}();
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
var compare2 = /* @__PURE__ */ compare(ordInt);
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
var ordArray = function(dictOrd) {
  var compare3 = compare(dictOrd);
  var eqArray2 = eqArray(dictOrd.Eq0());
  return {
    compare: function() {
      var toDelta = function(x) {
        return function(y) {
          var v = compare3(x)(y);
          if (v instanceof EQ) {
            return 0;
          }
          if (v instanceof LT) {
            return 1;
          }
          if (v instanceof GT) {
            return -1 | 0;
          }
          throw new Error("Failed pattern match at Data.Ord (line 79, column 7 - line 82, column 17): " + [v.constructor.name]);
        };
      };
      return function(xs) {
        return function(ys) {
          return compare2(0)(ordArrayImpl(toDelta)(xs)(ys));
        };
      };
    }(),
    Eq0: function() {
      return eqArray2;
    }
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
var applicativeMaybe = /* @__PURE__ */ function() {
  return {
    pure: Just.create,
    Apply0: function() {
      return applyMaybe;
    }
  };
}();

// output/ADW.Host/foreign.js
var nowMs = () => Date.now();
var thisPid = () => process.pid;
var thisScript = () => Bun.main;
var thisExec = () => process.execPath;
var thisCwd = () => process.cwd();
var putEnv = (name) => (value) => () => {
  process.env[name] = value;
};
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
var listDir = (path) => () => fs.existsSync(path) ? fs.readdirSync(path).filter((name) => !name.includes(".tmp-")).sort() : [];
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
var exclusiveCount = 0;
var createExclusive = (path) => (text) => () => {
  fs.mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp-${process.pid}-${exclusiveCount++}`;
  fs.writeFileSync(tmp, text);
  try {
    fs.linkSync(tmp, path);
    return true;
  } catch (e) {
    if (e.code === "EEXIST")
      return false;
    throw e;
  } finally {
    fs.unlinkSync(tmp);
  }
};
var spawnDetached = (command) => (args) => (cwd) => () => {
  const child = Bun.spawn({ cmd: [command, ...args], cwd, stdin: "ignore", stdout: "ignore", stderr: "ignore" });
  child.unref();
  return child.pid;
};
var makePrivate = (path) => () => {
  fs.chmodSync(path, 384);
};
var getEnv = (name) => () => {
  const value = process.env[name];
  return typeof value === "string" ? new Just(value) : Nothing;
};
var runPrivate = (outPath) => (errPath) => (input) => (command) => (args) => (cwd) => (deadlineMs) => () => {
  fs.mkdirSync(dirname(outPath), { recursive: true, mode: 448 });
  const out = fs.openSync(outPath, "wx", 384);
  let err;
  try {
    err = fs.openSync(errPath, "wx", 384);
    const result = spawnSync(command, args, {
      cwd,
      input,
      stdio: ["pipe", out, err],
      env: { ...process.env },
      timeout: deadlineMs > 0 ? deadlineMs : undefined
    });
    if (result.error) {
      if (result.error.code === "ETIMEDOUT")
        return 124;
      if (result.error.code === "ENOENT")
        return 127;
      return 126;
    }
    return result.status ?? 129;
  } finally {
    fs.closeSync(out);
    if (err !== undefined)
      fs.closeSync(err);
  }
};
var randomHex = (n) => () => {
  if (process.env.ADW_TEST_HOOKS === "1") {
    const given = process.env.ADW_TEST_IDS;
    if (given) {
      const ids = given.split(",");
      const first = ids.shift();
      if (first) {
        process.env.ADW_TEST_IDS = ids.join(",");
        return first;
      }
    }
  }
  return randomBytes(n).toString("hex");
};
var makeDirs = (path) => () => {
  fs.mkdirSync(path, { recursive: true });
};
var makeDirExclusive = (path) => () => {
  try {
    fs.mkdirSync(path);
    return true;
  } catch (e) {
    if (e.code === "EEXIST")
      return false;
    throw e;
  }
};
var askServer = (command) => (args) => (hello) => (rest) => (ids) => (deadlineMs) => (k) => () => {
  let child;
  try {
    child = spawn(command, args, { stdio: ["pipe", "pipe", "ignore"] });
  } catch (e) {
    k({ text: "", code: 3 })();
    return;
  }
  let text = "";
  let pending = "";
  let greeted = false;
  let ended = false;
  const wanted = new Set(ids);
  const finish = (code) => {
    if (ended)
      return;
    ended = true;
    clearTimeout(timer);
    child.kill();
    k({ text, code })();
  };
  const timer = setTimeout(() => finish(2), deadlineMs);
  child.stdin.on("error", () => {});
  child.stdout.on("data", (chunk) => {
    const piece = chunk.toString();
    text += piece;
    pending += piece;
    let cut = pending.indexOf(`
`);
    while (cut >= 0) {
      const line = pending.slice(0, cut);
      pending = pending.slice(cut + 1);
      cut = pending.indexOf(`
`);
      let reply;
      try {
        reply = JSON.parse(line);
      } catch (e) {
        continue;
      }
      if (!reply || typeof reply.id !== "number" || "method" in reply)
        continue;
      if (!greeted) {
        greeted = true;
        child.stdin.write(rest);
      }
      wanted.delete(reply.id);
      if (wanted.size === 0)
        finish(0);
    }
  });
  child.on("exit", () => finish(1));
  child.on("error", () => finish(3));
  child.stdin.write(hello);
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
var eqEither = function(dictEq) {
  var eq2 = eq(dictEq);
  return function(dictEq1) {
    var eq1 = eq(dictEq1);
    return {
      eq: function(x) {
        return function(y) {
          if (x instanceof Left && y instanceof Left) {
            return eq2(x.value0)(y.value0);
          }
          if (x instanceof Right && y instanceof Right) {
            return eq1(x.value0)(y.value0);
          }
          return false;
        };
      }
    };
  };
};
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

// output/Data.Array/foreign.js
var rangeImpl = function(start, end) {
  var step = start > end ? -1 : 1;
  var result = new Array(step * (end - start) + 1);
  var i = start, n = 0;
  while (i !== end) {
    result[n++] = i;
    i += step;
  }
  result[n] = i;
  return result;
};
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

// output/Data.Array.ST/foreign.js
function unsafeFreezeThawImpl(xs) {
  return xs;
}
var unsafeFreezeImpl = unsafeFreezeThawImpl;
var unsafeThawImpl = unsafeFreezeThawImpl;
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
var pushImpl = function(a, xs) {
  return xs.push(a);
};

// output/Control.Monad.ST.Uncurried/foreign.js
var runSTFn1 = function runSTFn1(fn) {
  return function(a) {
    return function() {
      return fn(a);
    };
  };
};
var runSTFn2 = function runSTFn2(fn) {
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

// output/Data.Bifunctor/index.js
var identity3 = /* @__PURE__ */ identity(categoryFn);
var bimap = function(dict) {
  return dict.bimap;
};
var lmap = function(dictBifunctor) {
  var bimap1 = bimap(dictBifunctor);
  return function(f) {
    return bimap1(f)(identity3);
  };
};
var bifunctorEither = {
  bimap: function(v) {
    return function(v1) {
      return function(v2) {
        if (v2 instanceof Left) {
          return new Left(v(v2.value0));
        }
        if (v2 instanceof Right) {
          return new Right(v1(v2.value0));
        }
        throw new Error("Failed pattern match at Data.Bifunctor (line 38, column 1 - line 40, column 36): " + [v.constructor.name, v1.constructor.name, v2.constructor.name]);
      };
    };
  }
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
var identity4 = /* @__PURE__ */ identity(categoryFn);
var traverse = function(dict) {
  return dict.traverse;
};
var sequenceDefault = function(dictTraversable) {
  var traverse2 = traverse(dictTraversable);
  return function(dictApplicative) {
    return traverse2(dictApplicative)(identity4);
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
var $$void2 = /* @__PURE__ */ $$void(functorST);
var map4 = /* @__PURE__ */ map(functorMaybe);
var map1 = /* @__PURE__ */ map(functorArray);
var map22 = /* @__PURE__ */ map(functorST);
var fromJust4 = /* @__PURE__ */ fromJust();
var when2 = /* @__PURE__ */ when(applicativeST);
var notEq2 = /* @__PURE__ */ notEq(eqOrdering);
var append2 = /* @__PURE__ */ append(semigroupArray);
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
var singleton2 = function(a) {
  return [a];
};
var range2 = /* @__PURE__ */ runFn2(rangeImpl);
var $$null = function(xs) {
  return length(xs) === 0;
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
          return function __do() {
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
var foldl2 = /* @__PURE__ */ foldl(foldableArray);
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
var cons = function(x) {
  return function(xs) {
    return append2([x])(xs);
  };
};
var concatMap = /* @__PURE__ */ flip(/* @__PURE__ */ bind(bindArray));
var mapMaybe = function(f) {
  return concatMap(function() {
    var $184 = maybe([])(singleton2);
    return function($185) {
      return $184(f($185));
    };
  }());
};
var catMaybes = /* @__PURE__ */ mapMaybe(/* @__PURE__ */ identity(categoryFn));
var any2 = /* @__PURE__ */ runFn2(anyImpl);
var all2 = /* @__PURE__ */ runFn2(allImpl);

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
var member = /* @__PURE__ */ runFn4(_lookup)(false)(/* @__PURE__ */ $$const(true));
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
var caseJsonBoolean = function(d) {
  return function(f) {
    return function(j) {
      return _caseJson($$const(d), f, $$const(d), $$const(d), $$const(d), $$const(d), j);
    };
  };
};
var toBoolean = /* @__PURE__ */ toJsonType(caseJsonBoolean);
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
function fromStringImpl(str, isFinite2, just, nothing) {
  var num = parseFloat(str);
  if (isFinite2(num)) {
    return just(num);
  } else {
    return nothing;
  }
}
var round = Math.round;
// output/Data.Number/index.js
var fromString = function(str) {
  return fromStringImpl(str, isFiniteImpl, Just.create, Nothing.value);
};

// output/Data.Int/index.js
var top2 = /* @__PURE__ */ top(boundedInt);
var bottom2 = /* @__PURE__ */ bottom(boundedInt);
var fromStringAs = /* @__PURE__ */ function() {
  return fromStringAsImpl(Just.create)(Nothing.value);
}();
var fromString2 = /* @__PURE__ */ fromStringAs(10);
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
var jBool = id;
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
var decBool = function(k) {
  return function(o) {
    return note("field `" + (k + "`: missing, or not a boolean"))(bind2(lookup(k)(o))(toBoolean));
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
var singleton4 = function(c) {
  return c;
};
var length2 = function(s) {
  return s.length;
};
var _indexOf = function(just) {
  return function(nothing) {
    return function(x) {
      return function(s) {
        var i = s.indexOf(x);
        return i === -1 ? nothing : just(i);
      };
    };
  };
};
var drop2 = function(n) {
  return function(s) {
    return s.substring(n);
  };
};
var splitAt = function(i) {
  return function(s) {
    return { before: s.substring(0, i), after: s.substring(i) };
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
// output/Data.String.CodeUnits/index.js
var stripSuffix = function(v) {
  return function(str) {
    var v1 = splitAt(length2(str) - length2(v) | 0)(str);
    var $14 = v1.after === v;
    if ($14) {
      return new Just(v1.before);
    }
    return Nothing.value;
  };
};
var stripPrefix = function(v) {
  return function(str) {
    var v1 = splitAt(length2(v))(str);
    var $20 = v1.before === v;
    if ($20) {
      return new Just(v1.after);
    }
    return Nothing.value;
  };
};
var startsWith = function(pat) {
  var $23 = stripPrefix(pat);
  return function($24) {
    return isJust($23($24));
  };
};
var indexOf = /* @__PURE__ */ function() {
  return _indexOf(Just.create)(Nothing.value);
}();
var endsWith = function(pat) {
  var $25 = stripSuffix(pat);
  return function($26) {
    return isJust($25($26));
  };
};
var contains = function(pat) {
  var $27 = indexOf(pat);
  return function($28) {
    return isJust($27($28));
  };
};

// output/Data.String.Common/foreign.js
var split = function(sep) {
  return function(s) {
    return s.split(sep);
  };
};
var toLower = function(s) {
  return s.toLowerCase();
};
var trim = function(s) {
  return s.trim();
};
var joinWith = function(s) {
  return function(xs) {
    return xs.join(s);
  };
};
// output/Data.String.CodePoints/index.js
var fromEnum2 = /* @__PURE__ */ fromEnum(boundedEnumChar);
var map5 = /* @__PURE__ */ map(functorMaybe);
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
  return map5(function(v) {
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
    return singleton4($75($76));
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
var singleton5 = /* @__PURE__ */ _singleton(singletonFallback);
var takeFallback = function(v) {
  return function(v1) {
    if (v < 1) {
      return "";
    }
    var v2 = uncons2(v1);
    if (v2 instanceof Just) {
      return singleton5(v2.value0.head) + takeFallback(v - 1 | 0)(v2.value0.tail);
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

// output/ADW.Codex/index.js
var pure2 = /* @__PURE__ */ pure(applicativeEffect);
var map6 = /* @__PURE__ */ map(functorEffect);
var show22 = /* @__PURE__ */ show(showInt);
var eqArray2 = /* @__PURE__ */ eqArray(eqString);
var notEq3 = /* @__PURE__ */ notEq(eqArray2);
var nub2 = /* @__PURE__ */ nub(ordString);
var map12 = /* @__PURE__ */ map(functorArray);
var bind12 = /* @__PURE__ */ bind(bindEither);
var pure1 = /* @__PURE__ */ pure(applicativeEither);
var bind22 = /* @__PURE__ */ bind(bindMaybe);
var identity5 = /* @__PURE__ */ identity(categoryFn);
var append1 = /* @__PURE__ */ append(semigroupArray);
var error3 = /* @__PURE__ */ error2(monadEffectEffect);
var Success = /* @__PURE__ */ function() {
  function Success() {}
  Success.value = new Success;
  return Success;
}();
var Failed = /* @__PURE__ */ function() {
  function Failed(value0) {
    this.value0 = value0;
  }
  Failed.create = function(value0) {
    return new Failed(value0);
  };
  return Failed;
}();
var OtherModel = /* @__PURE__ */ function() {
  function OtherModel(value0) {
    this.value0 = value0;
  }
  OtherModel.create = function(value0) {
    return new OtherModel(value0);
  };
  return OtherModel;
}();
var whenJust = function(v) {
  return function(v1) {
    if (v instanceof Just) {
      return v1(v.value0);
    }
    if (v instanceof Nothing) {
      return pure2(unit);
    }
    throw new Error("Failed pattern match at ADW.Codex (line 401, column 1 - line 401, column 67): " + [v.constructor.name, v1.constructor.name]);
  };
};
var whenJustM = function(e) {
  return function(f) {
    return function __do() {
      var a = e();
      return whenJust(a)(f)();
    };
  };
};
var usageJson = function(asked) {
  return function(models) {
    return function(u) {
      var named = function() {
        if (models.length === 1) {
          return models[0];
        }
        return asked;
      }();
      return compact(enc([{
        k: "inputTokens",
        v: jInt(u.input)
      }, {
        k: "outputTokens",
        v: jInt(u.output)
      }, {
        k: "cachedTokens",
        v: jInt(u.cached)
      }, {
        k: "model",
        v: jStr(named)
      }]));
    };
  };
};
var readIfExists = function(path) {
  return function __do() {
    var there = pathExists(path)();
    if (there) {
      return map6(Just.create)(readText(path))();
    }
    return Nothing.value;
  };
};
var providerCommand = function(job) {
  if (job.provider === "codex") {
    return new Right("codex");
  }
  if (contains("/")(job.provider) && !contains(" ")(job.provider)) {
    return new Right(job.provider);
  }
  if (otherwise) {
    return new Left("--provider is `codex` or the path of one executable file");
  }
  throw new Error("Failed pattern match at ADW.Codex (line 100, column 1 - line 100, column 47): " + [job.constructor.name]);
};
var processWhy = function(code) {
  if (code === 124) {
    return "the deadline ended the command: the work it did is left as it is";
  }
  if (code === 127) {
    return "the command of the provider cannot be found";
  }
  if (code === 126) {
    return "the command could not start";
  }
  if (code === 129) {
    return "a signal ended the command";
  }
  return "the command ended with the exit code " + (show22(code) + " before a turn that stands");
};
var processStatus = function(code) {
  if (code === 124) {
    return "timed-out";
  }
  if (code === 127) {
    return "not-found";
  }
  if (code === 126) {
    return "not-started";
  }
  if (code === 129) {
    return "signalled";
  }
  return "crashed";
};
var limitSaid = function(said) {
  var low = toLower(said);
  var $84 = contains("limit")(low) || contains("quota")(low);
  if ($84) {
    return "it reached a usage limit: the work it did is left as it is; nothing was retried, and no other provider was started";
  }
  return "the turn failed (" + (said + ")");
};
var judge = function(model) {
  return function(ev) {
    if (length(ev.failures) > 0) {
      return new Failed("Codex stopped: " + limitSaid(joinWith("; ")(ev.failures)));
    }
    if (!ev.completed) {
      return new Failed("no turn of Codex completed");
    }
    if (length(ev.models) > 0 && notEq3(nub2(ev.models))([model])) {
      return new OtherModel(ev.models);
    }
    if (otherwise) {
      return Success.value;
    }
    throw new Error("Failed pattern match at ADW.Codex (line 225, column 1 - line 225, column 37): " + [model.constructor.name, ev.constructor.name]);
  };
};
var jobJson = function(job) {
  return function(model) {
    return function(prompt) {
      return function(answer) {
        return function(outcome) {
          var countOf = function(t) {
            return length(filter(function(x) {
              return x === t;
            })(outcome.items));
          };
          return stringify2(enc([{
            k: "tool",
            v: jStr("adw-codex")
          }, {
            k: "schema",
            v: jInt(1)
          }, {
            k: "status",
            v: jStr(outcome.status)
          }, {
            k: "exit",
            v: jInt(outcome.exit)
          }, {
            k: "why",
            v: jStr(outcome.why)
          }, {
            k: "model",
            v: jStr(model)
          }, {
            k: "reportedModels",
            v: jArr(map12(jStr)(outcome.models))
          }, {
            k: "identity",
            v: jStr(outcome.identity)
          }, {
            k: "sandbox",
            v: jStr(fromMaybe("")(job.sandbox))
          }, {
            k: "items",
            v: enc(map12(function(t) {
              return {
                k: t,
                v: jInt(countOf(t))
              };
            })(nub2(outcome.items)))
          }, {
            k: "elapsedMs",
            v: jNum(outcome.elapsedMs)
          }, {
            k: "deadlineMs",
            v: jInt(job.deadlineMs)
          }, {
            k: "promptCharacters",
            v: jInt(length3(prompt))
          }, {
            k: "answerCharacters",
            v: jInt(length3(fromMaybe("")(answer)))
          }, {
            k: "tokens",
            v: function() {
              if (outcome.usage instanceof Nothing) {
                return jNull;
              }
              if (outcome.usage instanceof Just) {
                return enc([{
                  k: "inputTokens",
                  v: jInt(outcome.usage.value0.input)
                }, {
                  k: "outputTokens",
                  v: jInt(outcome.usage.value0.output)
                }, {
                  k: "cachedTokens",
                  v: jInt(outcome.usage.value0.cached)
                }]);
              }
              throw new Error("Failed pattern match at ADW.Codex (line 374, column 23 - line 376, column 144): " + [outcome.usage.constructor.name]);
            }()
          }]));
        };
      };
    };
  };
};
var execArgs = function(job) {
  return bind12(function() {
    if (job.sandbox instanceof Just && (job.sandbox.value0 === "read-only" || job.sandbox.value0 === "workspace-write")) {
      return new Right(job.sandbox.value0);
    }
    return new Left("--sandbox is one of read-only, workspace-write (it is never taken from a configuration)");
  }())(function(sandbox) {
    return bind12(function() {
      if (job.model instanceof Just && job.model.value0 !== "") {
        return new Right(job.model.value0);
      }
      return new Left("no --model: a job of Codex runs the model the ledger names, and no other");
    }())(function(model) {
      return bind12(function() {
        if (job.cwd instanceof Just) {
          return new Right(job.cwd.value0);
        }
        if (job.cwd instanceof Nothing) {
          return new Left("no --cwd <folder>");
        }
        throw new Error("Failed pattern match at ADW.Codex (line 117, column 10 - line 119, column 40): " + [job.cwd.constructor.name]);
      }())(function(cwd) {
        return pure1(["exec", "--json", "--color", "never", "--ephemeral", "--ignore-user-config", "-s", sandbox, "-C", cwd, "-m", model, "-c", 'approval_policy="never"', "-c", 'web_search="disabled"', "-c", "sandbox_workspace_write.network_access=false", "-c", "sandbox_workspace_write.writable_roots=[]", "--disable", "apps", "--disable", "browser_use", "--disable", "browser_use_external", "--disable", "computer_use", "--disable", "hooks", "--disable", "image_generation", "-o", job.out + "/answer.md", "-"]);
      });
    });
  });
};
var emptyEvents = /* @__PURE__ */ function() {
  return {
    usage: Nothing.value,
    completed: false,
    failures: [],
    models: [],
    items: []
  };
}();
var eitherToMaybe = function(v) {
  if (v instanceof Left) {
    return Nothing.value;
  }
  if (v instanceof Right) {
    return new Just(v.value0);
  }
  throw new Error("Failed pattern match at ADW.Codex (line 410, column 1 - line 410, column 51): " + [v.constructor.name]);
};
var readEvents = function(text) {
  var named = function(o) {
    return either($$const([]))(function(m) {
      return [m];
    })(decStr("model")(o));
  };
  var maybeObject = function(line) {
    return eitherToMaybe(bind12(parse(line))(decObj("an event")));
  };
  var inner = function(key) {
    return function(o) {
      var v = lookup(key)(o);
      if (v instanceof Just) {
        return eitherToMaybe(bind12(parse(compact(v.value0)))(decObj(key)));
      }
      if (v instanceof Nothing) {
        return Nothing.value;
      }
      throw new Error("Failed pattern match at ADW.Codex (line 164, column 17 - line 166, column 23): " + [v.constructor.name]);
    };
  };
  var itemType = function(o) {
    var v = bind22(inner("item")(o))(function(i) {
      return eitherToMaybe(decStr("type")(i));
    });
    if (v instanceof Just) {
      return [v.value0];
    }
    if (v instanceof Nothing) {
      return [];
    }
    throw new Error("Failed pattern match at ADW.Codex (line 195, column 16 - line 197, column 18): " + [v.constructor.name]);
  };
  var saidOf = function(o) {
    var v = bind22(inner("error")(o))(function(e) {
      return eitherToMaybe(decStr("message")(e));
    });
    if (v instanceof Just) {
      return v.value0;
    }
    if (v instanceof Nothing) {
      return either($$const(""))(identity5)(decStr("message")(o));
    }
    throw new Error("Failed pattern match at ADW.Codex (line 189, column 14 - line 191, column 63): " + [v.constructor.name]);
  };
  var usageOf = function(o) {
    var v = inner("usage")(o);
    if (v instanceof Nothing) {
      return Nothing.value;
    }
    if (v instanceof Just) {
      return eitherToMaybe(bind12(decInt("input_tokens")(v.value0))(function(input) {
        return bind12(decInt("cached_input_tokens")(v.value0))(function(cached) {
          return bind12(decInt("output_tokens")(v.value0))(function(output) {
            return pure1({
              input,
              cached,
              output
            });
          });
        });
      }));
    }
    throw new Error("Failed pattern match at ADW.Codex (line 180, column 15 - line 186, column 37): " + [v.constructor.name]);
  };
  var step = function(ev) {
    return function(o) {
      var v = decStr("type")(o);
      if (v instanceof Left) {
        return ev;
      }
      if (v instanceof Right) {
        if (v.value0 === "turn.completed") {
          return {
            failures: ev.failures,
            models: ev.models,
            items: ev.items,
            completed: true,
            usage: usageOf(o)
          };
        }
        if (v.value0 === "turn.failed") {
          return {
            completed: ev.completed,
            usage: ev.usage,
            models: ev.models,
            items: ev.items,
            failures: append1(ev.failures)([saidOf(o)])
          };
        }
        if (v.value0 === "error") {
          return {
            completed: ev.completed,
            usage: ev.usage,
            models: ev.models,
            items: ev.items,
            failures: append1(ev.failures)([saidOf(o)])
          };
        }
        if (v.value0 === "thread.started") {
          return {
            completed: ev.completed,
            failures: ev.failures,
            usage: ev.usage,
            items: ev.items,
            models: append1(ev.models)(named(o))
          };
        }
        if (v.value0 === "turn.started") {
          return {
            completed: ev.completed,
            failures: ev.failures,
            usage: ev.usage,
            items: ev.items,
            models: append1(ev.models)(named(o))
          };
        }
        if (v.value0 === "item.completed") {
          return {
            completed: ev.completed,
            failures: ev.failures,
            models: ev.models,
            usage: ev.usage,
            items: append1(ev.items)(itemType(o))
          };
        }
        if (v.value0 === "item.done") {
          return {
            completed: ev.completed,
            failures: ev.failures,
            models: ev.models,
            usage: ev.usage,
            items: append1(ev.items)(itemType(o))
          };
        }
        return ev;
      }
      throw new Error("Failed pattern match at ADW.Codex (line 168, column 15 - line 178, column 14): " + [v.constructor.name]);
    };
  };
  return foldl2(step)(emptyEvents)(catMaybes(map12(maybeObject)(split(`
`)(text))));
};
var outcomeOf = function(model) {
  return function(code) {
    return function(text) {
      return function(elapsed) {
        var $116 = code !== 0 && code !== 1;
        if ($116) {
          var ev = readEvents(text);
          return {
            exit: code,
            status: processStatus(code),
            why: processWhy(code),
            identity: "not confirmed: the command did not end well",
            usage: ev.usage,
            models: [],
            items: [],
            elapsedMs: elapsed
          };
        }
        var ev = readEvents(text);
        var base = {
          exit: 0,
          status: "",
          why: "",
          identity: "",
          usage: ev.usage,
          models: nub2(ev.models),
          items: ev.items,
          elapsedMs: elapsed
        };
        var v = judge(model)(ev);
        if (v instanceof Success && code === 1) {
          return {
            usage: base.usage,
            models: base.models,
            items: base.items,
            elapsedMs: base.elapsedMs,
            exit: 1,
            status: "failed",
            why: "the command ended with the exit code 1: no success is read into it",
            identity: "not confirmed"
          };
        }
        if (v instanceof Success) {
          return {
            exit: base.exit,
            why: base.why,
            usage: base.usage,
            models: base.models,
            items: base.items,
            elapsedMs: base.elapsedMs,
            status: "success",
            identity: function() {
              var v2 = nub2(ev.models);
              if (v2.length === 1) {
                return "confirmed: the run names the model `" + (v2[0] + "`");
              }
              return "rests on the command line (`-m " + (model + "`): the run does not say which model answered");
            }()
          };
        }
        if (v instanceof Failed) {
          return {
            usage: base.usage,
            models: base.models,
            items: base.items,
            elapsedMs: base.elapsedMs,
            exit: 1,
            status: "failed",
            why: v.value0,
            identity: "not confirmed: the turn did not succeed"
          };
        }
        if (v instanceof OtherModel) {
          return {
            usage: base.usage,
            models: base.models,
            items: base.items,
            elapsedMs: base.elapsedMs,
            exit: 3,
            status: "other-model",
            why: "the run names the model(s) " + (joinWith(", ")(v.value0) + (", not `" + (model + "`"))),
            identity: "not confirmed"
          };
        }
        throw new Error("Failed pattern match at ADW.Codex (line 271, column 7 - line 288, column 14): " + [v.constructor.name]);
      };
    };
  };
};
var launch = function(job) {
  var v = providerCommand(job);
  if (v instanceof Left) {
    return pure2(new Left(v.value0));
  }
  if (v instanceof Right) {
    return function __do() {
      var there = pathExists(job.promptFile)();
      var taken = pathExists(job.out)();
      var cwd = function() {
        if (job.cwd instanceof Just) {
          return job.cwd.value0;
        }
        if (job.cwd instanceof Nothing) {
          return thisCwd();
        }
        throw new Error("Failed pattern match at ADW.Codex (line 327, column 12 - line 329, column 25): " + [job.cwd.constructor.name]);
      }();
      var $126 = !there;
      if ($126) {
        return new Left("the prompt file is not there: " + job.promptFile);
      }
      if (taken) {
        return new Left("the folder of the job is there already: " + (job.out + " (give a folder that is not there yet: nothing of an old job is overwritten)"));
      }
      var v1 = execArgs({
        provider: job.provider,
        promptFile: job.promptFile,
        out: job.out,
        model: job.model,
        sandbox: job.sandbox,
        deadlineMs: job.deadlineMs,
        cwd: new Just(cwd)
      });
      if (v1 instanceof Left) {
        return new Left(v1.value0);
      }
      if (v1 instanceof Right) {
        var prompt = readText(job.promptFile)();
        var started = nowMs();
        var code = runPrivate(job.out + "/stdout.jsonl")(job.out + "/stderr.log")(prompt)(v.value0)(v1.value0)(cwd)(job.deadlineMs)();
        var ended = nowMs();
        var outText = readIfExists(job.out + "/stdout.jsonl")();
        var answer = readIfExists(job.out + "/answer.md")();
        var model = fromMaybe("")(job.model);
        var outcome = outcomeOf(model)(code)(fromMaybe("")(outText))(ended - started);
        writeAtomic(job.out + "/job.json")(jobJson(job)(model)(prompt)(answer)(outcome))();
        whenJust(outcome.usage)(function(u) {
          return whenJustM(getEnv("ADW_TASK_USAGE"))(function(path) {
            return writeAtomic(path)(usageJson(model)(outcome.models)(u));
          });
        })();
        makePrivate(job.out + "/job.json")();
        return new Right(outcome.exit);
      }
      throw new Error("Failed pattern match at ADW.Codex (line 333, column 10 - line 349, column 34): " + [v1.constructor.name]);
    };
  }
  throw new Error("Failed pattern match at ADW.Codex (line 322, column 14 - line 349, column 34): " + [v.constructor.name]);
};
var defaults = /* @__PURE__ */ function() {
  return {
    provider: "codex",
    cwd: Nothing.value,
    promptFile: "",
    out: "",
    model: Nothing.value,
    sandbox: Nothing.value,
    deadlineMs: 900000
  };
}();
var parseJob = /* @__PURE__ */ function() {
  var whole = function(text) {
    return function(fallback) {
      var v = fromString2(text);
      if (v instanceof Just) {
        return v.value0;
      }
      if (v instanceof Nothing) {
        return fallback;
      }
      throw new Error("Failed pattern match at ADW.Codex (line 93, column 25 - line 95, column 24): " + [v.constructor.name]);
    };
  };
  var go = function($copy_job) {
    return function($copy_rest) {
      var $tco_var_job = $copy_job;
      var $tco_done = false;
      var $tco_result;
      function $tco_loop(job, rest) {
        var v = uncons(rest);
        if (v instanceof Nothing) {
          $tco_done = true;
          return new Right(job);
        }
        if (v instanceof Just) {
          var v1 = uncons(v.value0.tail);
          if (v1 instanceof Nothing) {
            $tco_done = true;
            return new Left(v.value0.head + " needs a value");
          }
          if (v1 instanceof Just) {
            if (v.value0.head === "--provider") {
              $tco_var_job = {
                cwd: job.cwd,
                promptFile: job.promptFile,
                out: job.out,
                model: job.model,
                sandbox: job.sandbox,
                deadlineMs: job.deadlineMs,
                provider: v1.value0.head
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--cwd") {
              $tco_var_job = {
                provider: job.provider,
                promptFile: job.promptFile,
                out: job.out,
                model: job.model,
                sandbox: job.sandbox,
                deadlineMs: job.deadlineMs,
                cwd: new Just(v1.value0.head)
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--prompt") {
              $tco_var_job = {
                provider: job.provider,
                cwd: job.cwd,
                out: job.out,
                model: job.model,
                sandbox: job.sandbox,
                deadlineMs: job.deadlineMs,
                promptFile: v1.value0.head
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--out") {
              $tco_var_job = {
                provider: job.provider,
                cwd: job.cwd,
                promptFile: job.promptFile,
                model: job.model,
                sandbox: job.sandbox,
                deadlineMs: job.deadlineMs,
                out: v1.value0.head
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--model") {
              $tco_var_job = {
                provider: job.provider,
                cwd: job.cwd,
                promptFile: job.promptFile,
                out: job.out,
                sandbox: job.sandbox,
                deadlineMs: job.deadlineMs,
                model: new Just(v1.value0.head)
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--sandbox") {
              $tco_var_job = {
                provider: job.provider,
                cwd: job.cwd,
                promptFile: job.promptFile,
                out: job.out,
                model: job.model,
                deadlineMs: job.deadlineMs,
                sandbox: new Just(v1.value0.head)
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--deadline-ms") {
              $tco_var_job = {
                provider: job.provider,
                cwd: job.cwd,
                promptFile: job.promptFile,
                out: job.out,
                model: job.model,
                sandbox: job.sandbox,
                deadlineMs: whole(v1.value0.head)(job.deadlineMs)
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            $tco_done = true;
            return new Left("unknown argument `" + (v.value0.head + "`"));
          }
          throw new Error("Failed pattern match at ADW.Codex (line 81, column 28 - line 91, column 61): " + [v1.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Codex (line 79, column 17 - line 91, column 61): " + [v.constructor.name]);
      }
      while (!$tco_done) {
        $tco_result = $tco_loop($tco_var_job, $copy_rest);
      }
      return $tco_result;
    };
  };
  return go(defaults);
}();
var run3 = function(args) {
  return function __do() {
    var result = function() {
      var v = parseJob(args);
      if (v instanceof Left) {
        return new Left(v.value0);
      }
      if (v instanceof Right) {
        if (v.value0.promptFile === "" || v.value0.out === "") {
          return new Left("no --prompt <file> and --out <folder>");
        }
        if (otherwise) {
          return launch(v.value0)();
        }
      }
      throw new Error("Failed pattern match at ADW.Codex (line 310, column 13 - line 314, column 32): " + [v.constructor.name]);
    }();
    if (result instanceof Left) {
      error3("adw-codex: " + result.value0)();
      return setExitCode(2)();
    }
    if (result instanceof Right) {
      return setExitCode(result.value0)();
    }
    throw new Error("Failed pattern match at ADW.Codex (line 315, column 3 - line 319, column 35): " + [result.constructor.name]);
  };
};

// output/ADW.GLM/index.js
var pure3 = /* @__PURE__ */ pure(applicativeEffect);
var append3 = /* @__PURE__ */ append(semigroupArray);
var add2 = /* @__PURE__ */ add(semiringInt);
var show3 = /* @__PURE__ */ show(showInt);
var show1 = /* @__PURE__ */ show(showNumber);
var map7 = /* @__PURE__ */ map(functorEffect);
var bind13 = /* @__PURE__ */ bind(bindEither);
var eqArray3 = /* @__PURE__ */ eqArray(eqString);
var notEq1 = /* @__PURE__ */ notEq(eqArray3);
var map13 = /* @__PURE__ */ map(functorArray);
var pure12 = /* @__PURE__ */ pure(applicativeEither);
var sequence2 = /* @__PURE__ */ sequence(traversableArray);
var sequence12 = /* @__PURE__ */ sequence2(applicativeEither);
var map23 = /* @__PURE__ */ map(functorMaybe);
var sequence22 = /* @__PURE__ */ sequence2(applicativeMaybe);
var error4 = /* @__PURE__ */ error2(monadEffectEffect);
var Success2 = /* @__PURE__ */ function() {
  function Success() {}
  Success.value = new Success;
  return Success;
}();
var Failed2 = /* @__PURE__ */ function() {
  function Failed(value0) {
    this.value0 = value0;
  }
  Failed.create = function(value0) {
    return new Failed(value0);
  };
  return Failed;
}();
var OtherModel2 = /* @__PURE__ */ function() {
  function OtherModel(value0) {
    this.value0 = value0;
  }
  OtherModel.create = function(value0) {
    return new OtherModel(value0);
  };
  return OtherModel;
}();
var whenJust2 = function(v) {
  return function(v1) {
    if (v instanceof Just) {
      return v1(v.value0);
    }
    if (v instanceof Nothing) {
      return pure3(unit);
    }
    throw new Error("Failed pattern match at ADW.GLM (line 509, column 1 - line 509, column 67): " + [v.constructor.name, v1.constructor.name]);
  };
};
var whenJustM2 = function(e) {
  return function(f) {
    return function __do() {
      var a = e();
      return whenJust2(a)(f)();
    };
  };
};
var usageJson2 = function(asked) {
  return function(outcome) {
    return function(u) {
      var named = function() {
        if (outcome.models.length === 1) {
          return outcome["models"][0];
        }
        return asked;
      }();
      return compact(enc(append3([{
        k: "inputTokens",
        v: jInt(u.inputTokens)
      }, {
        k: "outputTokens",
        v: jInt(u.outputTokens)
      }, {
        k: "cachedTokens",
        v: jInt(u.cachedTokens)
      }, {
        k: "model",
        v: jStr(named)
      }])(function() {
        if (outcome.turns instanceof Just) {
          return [{
            k: "turns",
            v: jInt(outcome.turns.value0)
          }];
        }
        if (outcome.turns instanceof Nothing) {
          return [];
        }
        throw new Error("Failed pattern match at ADW.GLM (line 497, column 11 - line 499, column 24): " + [outcome.turns.constructor.name]);
      }())));
    };
  };
};
var usageFileOf = function(report) {
  if (report.usage instanceof Nothing) {
    return Nothing.value;
  }
  if (report.usage instanceof Just) {
    var tokens = report.usage.value0.input + report.usage.value0.output | 0;
    return new Just({
      inputTokens: report.usage.value0.input,
      outputTokens: report.usage.value0.output,
      cachedTokens: report.usage.value0.cacheRead,
      estimateMilli: function() {
        if (report.costUsd instanceof Just && report.costUsd.value0 > 0) {
          return new Just(round2(report.costUsd.value0 * 1000));
        }
        return Nothing.value;
      }(),
      note: function() {
        if (report.costUsd instanceof Nothing) {
          return "the CLI reported no dollars";
        }
        if (report.costUsd instanceof Just && report.costUsd.value0 === 0) {
          return "the CLI estimated 0 USD for " + (show3(tokens) + " tokens: no price for this model in its table");
        }
        if (report.costUsd instanceof Just) {
          return "the CLI estimates " + (show1(report.costUsd.value0) + " USD by its price table");
        }
        throw new Error("Failed pattern match at ADW.GLM (line 308, column 17 - line 311, column 82): " + [report.costUsd.constructor.name]);
      }()
    });
  }
  throw new Error("Failed pattern match at ADW.GLM (line 293, column 22 - line 312, column 10): " + [report.usage.constructor.name]);
};
var toolsOf = function(review) {
  if (review) {
    return {
      all: "Read,Grep,Glob",
      allowed: ["Read", "Grep", "Glob"]
    };
  }
  return {
    all: "Read,Edit,Grep,Glob",
    allowed: ["Read", "Grep", "Glob", "Edit"]
  };
};
var sumOf = /* @__PURE__ */ foldl2(add2)(0);
var sumNum = /* @__PURE__ */ foldl2(/* @__PURE__ */ add(semiringNumber))(0);
var readIfExists2 = function(path) {
  return function __do() {
    var there = pathExists(path)();
    if (there) {
      return map7(Just.create)(readText(path))();
    }
    return Nothing.value;
  };
};
var providerCommand2 = function(job) {
  if (job.provider === "claude") {
    return new Right("claude");
  }
  if (contains("/")(job.provider) && !contains(" ")(job.provider)) {
    return new Right(job.provider);
  }
  if (otherwise) {
    return new Left("--provider is `claude` or the path of one executable file");
  }
  throw new Error("Failed pattern match at ADW.GLM (line 114, column 1 - line 114, column 47): " + [job.constructor.name]);
};
var processWhy2 = function(code) {
  if (code === 124) {
    return "the deadline ended the command";
  }
  if (code === 127) {
    return "the command of the provider cannot be found";
  }
  if (code === 126) {
    return "the command could not start";
  }
  if (code === 129) {
    return "a signal ended the command";
  }
  return "the command ended with the exit code " + (show3(code) + " before an answer that stands");
};
var processStatus2 = function(code) {
  if (code === 124) {
    return "timed-out";
  }
  if (code === 127) {
    return "not-found";
  }
  if (code === 126) {
    return "not-started";
  }
  if (code === 129) {
    return "signalled";
  }
  return "crashed";
};
var modelOf = function(job) {
  if (job.model instanceof Just) {
    return pure3(new Right(job.model.value0));
  }
  if (job.model instanceof Nothing) {
    return function __do() {
      var home = getEnv("HOME")();
      var file = function() {
        var $103 = job.settings !== "";
        if ($103) {
          return job.settings;
        }
        return fromMaybe("")(home) + "/.claude/settings.json";
      }();
      var there = pathExists(file)();
      var $104 = !there;
      if ($104) {
        return new Left("no model: give --model, or name a settings file that has one (" + (file + " is not there)"));
      }
      var text = readText(file)();
      var v = bind13(bind13(parse(text))(decObj("the settings file")))(decStr("model"));
      if (v instanceof Left) {
        return new Left("no model: " + (file + " names none (give --model)"));
      }
      if (v instanceof Right) {
        return new Right(v.value0);
      }
      throw new Error("Failed pattern match at ADW.GLM (line 136, column 11 - line 138, column 31): " + [v.constructor.name]);
    };
  }
  throw new Error("Failed pattern match at ADW.GLM (line 122, column 15 - line 139, column 10): " + [job.model.constructor.name]);
};
var maybeJson = function(v) {
  return function(v1) {
    if (v1 instanceof Nothing) {
      return jNull;
    }
    if (v1 instanceof Just) {
      return v(v1.value0);
    }
    throw new Error("Failed pattern match at ADW.GLM (line 529, column 1 - line 529, column 54): " + [v.constructor.name, v1.constructor.name]);
  };
};
var judge2 = function(model) {
  return function(report) {
    if (report.isError) {
      return new Failed2("the CLI reports an error (subtype `" + (report.subtype + "`)"));
    }
    var $112 = report.subtype !== "success";
    if ($112) {
      return new Failed2("the job ended as `" + (report.subtype + "`, not `success`"));
    }
    var $113 = notEq1(map13(function(v) {
      return v.model;
    })(report.models))([model]);
    if ($113) {
      return new OtherModel2(map13(function(v) {
        return v.model;
      })(report.models));
    }
    return Success2.value;
  };
};
var jobJson2 = function(job) {
  return function(model) {
    return function(prompt) {
      return function(outcome) {
        return stringify2(enc([{
          k: "tool",
          v: jStr("adw-glm")
        }, {
          k: "schema",
          v: jInt(2)
        }, {
          k: "status",
          v: jStr(outcome.status)
        }, {
          k: "exit",
          v: jInt(outcome.exit)
        }, {
          k: "why",
          v: jStr(outcome.why)
        }, {
          k: "model",
          v: jStr(model)
        }, {
          k: "reportedModels",
          v: jArr(map13(jStr)(outcome.models))
        }, {
          k: "identity",
          v: jStr(outcome.identity)
        }, {
          k: "subtype",
          v: jStr(outcome.subtype)
        }, {
          k: "tools",
          v: jStr(toolsOf(job.review).all)
        }, {
          k: "turns",
          v: maybeJson(jInt)(outcome.turns)
        }, {
          k: "providerDurationMs",
          v: maybeJson(jNum)(outcome.providerMs)
        }, {
          k: "elapsedMs",
          v: jNum(outcome.elapsedMs)
        }, {
          k: "deadlineMs",
          v: jInt(job.deadlineMs)
        }, {
          k: "promptCharacters",
          v: jInt(length3(prompt))
        }, {
          k: "answerCharacters",
          v: jInt(length3(outcome.result))
        }, {
          k: "tokens",
          v: function() {
            if (outcome.usage instanceof Nothing) {
              return jNull;
            }
            if (outcome.usage instanceof Just) {
              return enc([{
                k: "inputTokens",
                v: jInt(outcome.usage.value0.inputTokens)
              }, {
                k: "outputTokens",
                v: jInt(outcome.usage.value0.outputTokens)
              }, {
                k: "cachedTokens",
                v: jInt(outcome.usage.value0.cachedTokens)
              }]);
            }
            throw new Error("Failed pattern match at ADW.GLM (line 467, column 23 - line 473, column 10): " + [outcome.usage.constructor.name]);
          }()
        }, {
          k: "estimatedMilliUsd",
          v: maybeJson(jInt)(function() {
            if (outcome.usage instanceof Just) {
              return outcome.usage.value0.estimateMilli;
            }
            if (outcome.usage instanceof Nothing) {
              return Nothing.value;
            }
            throw new Error("Failed pattern match at ADW.GLM (line 477, column 50 - line 479, column 25): " + [outcome.usage.constructor.name]);
          }())
        }, {
          k: "estimateNote",
          v: jStr(function() {
            if (outcome.usage instanceof Just) {
              return outcome.usage.value0.note;
            }
            if (outcome.usage instanceof Nothing) {
              return "the CLI reported no usage";
            }
            throw new Error("Failed pattern match at ADW.GLM (line 480, column 35 - line 482, column 45): " + [outcome.usage.constructor.name]);
          }())
        }]));
      };
    };
  };
};
var eitherToMaybe2 = function(v) {
  if (v instanceof Left) {
    return Nothing.value;
  }
  if (v instanceof Right) {
    return new Just(v.value0);
  }
  throw new Error("Failed pattern match at ADW.GLM (line 525, column 1 - line 525, column 51): " + [v.constructor.name]);
};
var readModelUse = function(m) {
  return function(model) {
    var v = lookup(model)(m);
    if (v instanceof Just) {
      return bind13(bind13(parse(compact(v.value0)))(decObj("modelUsage." + model)))(function(o) {
        return bind13(decInt("inputTokens")(o))(function(inputTokens) {
          return bind13(decInt("outputTokens")(o))(function(outputTokens) {
            return bind13(decInt("cacheReadInputTokens")(o))(function(cacheRead) {
              return bind13(decInt("cacheCreationInputTokens")(o))(function(cacheCreation) {
                return pure12({
                  model,
                  inputTokens,
                  outputTokens,
                  cacheRead,
                  cacheCreation,
                  costUsd: eitherToMaybe2(decNum("costUSD")(o))
                });
              });
            });
          });
        });
      });
    }
    if (v instanceof Nothing) {
      return new Left("modelUsage." + (model + " is not an object"));
    }
    throw new Error("Failed pattern match at ADW.GLM (line 246, column 24 - line 254, column 66): " + [v.constructor.name]);
  };
};
var readReport = function(text) {
  return bind13(bind13(parse(text))(decObj("the answer of the CLI")))(function(o) {
    return bind13(decStr("type")(o))(function(kind) {
      return bind13(function() {
        var $131 = kind === "result";
        if ($131) {
          return new Right(unit);
        }
        return new Left("the answer is of type `" + (kind + "`, not `result`"));
      }())(function() {
        return bind13(decStr("subtype")(o))(function(subtype) {
          return bind13(decBool("is_error")(o))(function(isError) {
            return bind13(decStr("result")(o))(function(result) {
              return bind13(function() {
                var v = lookup("modelUsage")(o);
                if (v instanceof Just) {
                  return bind13(bind13(parse(compact(v.value0)))(decObj("modelUsage")))(function(m) {
                    return sequence12(map13(readModelUse(m))(keys(m)));
                  });
                }
                if (v instanceof Nothing) {
                  return new Right([]);
                }
                throw new Error("Failed pattern match at ADW.GLM (line 209, column 13 - line 213, column 24): " + [v.constructor.name]);
              }())(function(models) {
                return bind13(function() {
                  var v = lookup("usage")(o);
                  if (v instanceof Just) {
                    return bind13(bind13(parse(compact(v.value0)))(decObj("usage")))(function(u) {
                      return bind13(decInt("input_tokens")(u))(function(input) {
                        return bind13(decInt("output_tokens")(u))(function(output) {
                          return bind13(decInt("cache_creation_input_tokens")(u))(function(cacheCreation) {
                            return bind13(decInt("cache_read_input_tokens")(u))(function(cacheRead) {
                              return pure12(new Just({
                                input,
                                output,
                                cacheRead,
                                cacheCreation
                              }));
                            });
                          });
                        });
                      });
                    });
                  }
                  if (v instanceof Nothing) {
                    return new Right(Nothing.value);
                  }
                  throw new Error("Failed pattern match at ADW.GLM (line 214, column 15 - line 222, column 29): " + [v.constructor.name]);
                }())(function(topUsage) {
                  return bind13(function() {
                    var v = lookup("total_cost_usd")(o);
                    if (v instanceof Just) {
                      return new Right(eitherToMaybe2(decNum("total_cost_usd")(o)));
                    }
                    if (v instanceof Nothing) {
                      return new Right(Nothing.value);
                    }
                    throw new Error("Failed pattern match at ADW.GLM (line 223, column 14 - line 225, column 29): " + [v.constructor.name]);
                  }())(function(topCost) {
                    return pure12({
                      subtype,
                      isError,
                      result,
                      durationMs: eitherToMaybe2(decNum("duration_ms")(o)),
                      numTurns: eitherToMaybe2(decInt("num_turns")(o)),
                      usage: function() {
                        var $138 = length(models) > 0;
                        if ($138) {
                          return new Just({
                            input: sumOf(map13(function(m) {
                              return (m.inputTokens + m.cacheCreation | 0) + m.cacheRead | 0;
                            })(models)),
                            output: sumOf(map13(function(v) {
                              return v.outputTokens;
                            })(models)),
                            cacheRead: sumOf(map13(function(v) {
                              return v.cacheRead;
                            })(models)),
                            cacheCreation: sumOf(map13(function(v) {
                              return v.cacheCreation;
                            })(models))
                          });
                        }
                        return topUsage;
                      }(),
                      models,
                      costUsd: function() {
                        var $139 = length(models) > 0;
                        if ($139) {
                          return map23(sumNum)(sequence22(map13(function(v) {
                            return v.costUsd;
                          })(models)));
                        }
                        return topCost;
                      }()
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
var outcomeOf2 = function(model) {
  return function(code) {
    return function(text) {
      return function(elapsed) {
        var responseOutcome = function() {
          var v = readReport(text);
          if (v instanceof Left) {
            return {
              exit: 2,
              status: "invalid-response",
              why: v.value0,
              identity: "not confirmed: the answer cannot be read",
              result: "",
              usage: Nothing.value,
              subtype: "",
              models: [],
              turns: Nothing.value,
              providerMs: Nothing.value,
              elapsedMs: elapsed
            };
          }
          if (v instanceof Right) {
            var base = {
              exit: 0,
              status: "",
              why: "",
              identity: "",
              result: v.value0.result,
              usage: usageFileOf(v.value0),
              subtype: v.value0.subtype,
              models: map13(function(v1) {
                return v1.model;
              })(v.value0.models),
              turns: v.value0.numTurns,
              providerMs: v.value0.durationMs,
              elapsedMs: elapsed
            };
            var v1 = judge2(model)(v.value0);
            if (v1 instanceof Success2) {
              return {
                elapsedMs: base.elapsedMs,
                exit: base.exit,
                models: base.models,
                providerMs: base.providerMs,
                result: base.result,
                subtype: base.subtype,
                turns: base.turns,
                usage: base.usage,
                why: base.why,
                status: "success",
                identity: "confirmed: the CLI names the model `" + (model + "` and no other")
              };
            }
            if (v1 instanceof Failed2) {
              return {
                elapsedMs: base.elapsedMs,
                models: base.models,
                providerMs: base.providerMs,
                subtype: base.subtype,
                turns: base.turns,
                usage: base.usage,
                exit: 1,
                status: "failed",
                why: v1.value0,
                identity: "not confirmed: the job did not succeed",
                result: ""
              };
            }
            if (v1 instanceof OtherModel2) {
              return {
                elapsedMs: base.elapsedMs,
                models: base.models,
                providerMs: base.providerMs,
                subtype: base.subtype,
                turns: base.turns,
                usage: base.usage,
                exit: 3,
                status: "other-model",
                why: "the CLI names the model(s) " + (joinWith(", ")(v1.value0) + (", not `" + (model + "`"))),
                identity: "not confirmed",
                result: ""
              };
            }
            throw new Error("Failed pattern match at ADW.GLM (line 364, column 9 - line 372, column 16): " + [v1.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.GLM (line 353, column 21 - line 372, column 16): " + [v.constructor.name]);
        }();
        var processOutcome = function() {
          var report = eitherToMaybe2(readReport(text));
          return {
            exit: code,
            status: processStatus2(code),
            why: processWhy2(code),
            identity: "not confirmed: the command did not end well",
            result: "",
            usage: function() {
              if (report instanceof Just) {
                return usageFileOf(report.value0);
              }
              if (report instanceof Nothing) {
                return Nothing.value;
              }
              throw new Error("Failed pattern match at ADW.GLM (line 343, column 16 - line 345, column 29): " + [report.constructor.name]);
            }(),
            subtype: "",
            models: [],
            turns: Nothing.value,
            providerMs: Nothing.value,
            elapsedMs: elapsed
          };
        }();
        var $148 = code !== 0;
        if ($148) {
          return processOutcome;
        }
        return responseOutcome;
      };
    };
  };
};
var defaults2 = /* @__PURE__ */ function() {
  return {
    settings: "",
    provider: "claude",
    cwd: Nothing.value,
    promptFile: "",
    out: "",
    model: Nothing.value,
    deadlineMs: 900000,
    budget: Nothing.value,
    review: false
  };
}();
var parseJob2 = /* @__PURE__ */ function() {
  var whole = function(text) {
    return function(fallback) {
      var v = fromString2(text);
      if (v instanceof Just) {
        return v.value0;
      }
      if (v instanceof Nothing) {
        return fallback;
      }
      throw new Error("Failed pattern match at ADW.GLM (line 107, column 25 - line 109, column 24): " + [v.constructor.name]);
    };
  };
  var go = function($copy_job) {
    return function($copy_rest) {
      var $tco_var_job = $copy_job;
      var $tco_done = false;
      var $tco_result;
      function $tco_loop(job, rest) {
        var v = uncons(rest);
        if (v instanceof Nothing) {
          $tco_done = true;
          return new Right(job);
        }
        if (v instanceof Just) {
          if (v.value0.head === "--review") {
            $tco_var_job = {
              settings: job.settings,
              provider: job.provider,
              cwd: job.cwd,
              promptFile: job.promptFile,
              out: job.out,
              model: job.model,
              deadlineMs: job.deadlineMs,
              budget: job.budget,
              review: true
            };
            $copy_rest = v.value0.tail;
            return;
          }
          var v1 = uncons(v.value0.tail);
          if (v1 instanceof Nothing) {
            $tco_done = true;
            return new Left(v.value0.head + " needs a value");
          }
          if (v1 instanceof Just) {
            if (v.value0.head === "--settings") {
              $tco_var_job = {
                review: job.review,
                provider: job.provider,
                cwd: job.cwd,
                promptFile: job.promptFile,
                out: job.out,
                model: job.model,
                deadlineMs: job.deadlineMs,
                budget: job.budget,
                settings: v1.value0.head
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--provider") {
              $tco_var_job = {
                review: job.review,
                settings: job.settings,
                cwd: job.cwd,
                promptFile: job.promptFile,
                out: job.out,
                model: job.model,
                deadlineMs: job.deadlineMs,
                budget: job.budget,
                provider: v1.value0.head
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--cwd") {
              $tco_var_job = {
                review: job.review,
                settings: job.settings,
                provider: job.provider,
                promptFile: job.promptFile,
                out: job.out,
                model: job.model,
                deadlineMs: job.deadlineMs,
                budget: job.budget,
                cwd: new Just(v1.value0.head)
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--prompt") {
              $tco_var_job = {
                review: job.review,
                settings: job.settings,
                provider: job.provider,
                cwd: job.cwd,
                out: job.out,
                model: job.model,
                deadlineMs: job.deadlineMs,
                budget: job.budget,
                promptFile: v1.value0.head
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--out") {
              $tco_var_job = {
                review: job.review,
                settings: job.settings,
                provider: job.provider,
                cwd: job.cwd,
                promptFile: job.promptFile,
                model: job.model,
                deadlineMs: job.deadlineMs,
                budget: job.budget,
                out: v1.value0.head
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--model") {
              $tco_var_job = {
                review: job.review,
                settings: job.settings,
                provider: job.provider,
                cwd: job.cwd,
                promptFile: job.promptFile,
                out: job.out,
                deadlineMs: job.deadlineMs,
                budget: job.budget,
                model: new Just(v1.value0.head)
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--deadline-ms") {
              $tco_var_job = {
                review: job.review,
                settings: job.settings,
                provider: job.provider,
                cwd: job.cwd,
                promptFile: job.promptFile,
                out: job.out,
                model: job.model,
                budget: job.budget,
                deadlineMs: whole(v1.value0.head)(job.deadlineMs)
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--max-budget-milli-usd") {
              $tco_var_job = {
                review: job.review,
                settings: job.settings,
                provider: job.provider,
                cwd: job.cwd,
                promptFile: job.promptFile,
                out: job.out,
                model: job.model,
                deadlineMs: job.deadlineMs,
                budget: new Just(whole(v1.value0.head)(0))
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            $tco_done = true;
            return new Left("unknown argument `" + (v.value0.head + "`"));
          }
          throw new Error("Failed pattern match at ADW.GLM (line 94, column 12 - line 105, column 63): " + [v1.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.GLM (line 90, column 17 - line 105, column 63): " + [v.constructor.name]);
      }
      while (!$tco_done) {
        $tco_result = $tco_loop($tco_var_job, $copy_rest);
      }
      return $tco_result;
    };
  };
  return go(defaults2);
}();
var cliArgsFor = function(review) {
  return function(model) {
    return function(budget) {
      var t = toolsOf(review);
      return append3(["-p", "--output-format", "json", "--model", model, "--no-session-persistence", "--disable-slash-commands", "--strict-mcp-config", "--tools", t.all, "--allowedTools"])(append3(t.allowed)(append3(["--disallowedTools", "Write", "Bash", "Task", "Agent", "Skill", "WebFetch", "WebSearch"])(append3(function() {
        if (review) {
          return ["Edit"];
        }
        return [];
      }())(function() {
        if (budget instanceof Just) {
          return ["--max-budget-usd", show1(toNumber2(budget.value0) / 1000)];
        }
        if (budget instanceof Nothing) {
          return [];
        }
        throw new Error("Failed pattern match at ADW.GLM (line 164, column 9 - line 166, column 22): " + [budget.constructor.name]);
      }()))));
    };
  };
};
var launch2 = function(job) {
  var v = providerCommand2(job);
  if (v instanceof Left) {
    return pure3(new Left(v.value0));
  }
  if (v instanceof Right) {
    return function __do() {
      var modelE = modelOf(job)();
      if (modelE instanceof Left) {
        return new Left(modelE.value0);
      }
      if (modelE instanceof Right) {
        var there = pathExists(job.promptFile)();
        var taken = pathExists(job.out)();
        var $168 = !there;
        if ($168) {
          return new Left("the prompt file is not there: " + job.promptFile);
        }
        if (taken) {
          return new Left("the folder of the job is there already: " + (job.out + " (give a folder that is not there yet: it is made for the owner alone, nothing of an old job is overwritten, and no permission of a folder is changed)"));
        }
        var prompt = readText(job.promptFile)();
        var cwd = function() {
          if (job.cwd instanceof Just) {
            return job.cwd.value0;
          }
          if (job.cwd instanceof Nothing) {
            return thisCwd();
          }
          throw new Error("Failed pattern match at ADW.GLM (line 425, column 18 - line 427, column 31): " + [job.cwd.constructor.name]);
        }();
        var started = nowMs();
        var code = runPrivate(job.out + "/stdout.json")(job.out + "/stderr.log")(prompt)(v.value0)(cliArgsFor(job.review)(modelE.value0)(job.budget))(cwd)(job.deadlineMs)();
        var ended = nowMs();
        var outText = readIfExists2(job.out + "/stdout.json")();
        var outcome = outcomeOf2(modelE.value0)(code)(fromMaybe("")(outText))(ended - started);
        writeAtomic(job.out + "/job.json")(jobJson2(job)(modelE.value0)(prompt)(outcome))();
        whenJust2(outcome.usage)(function(u) {
          return whenJustM2(getEnv("ADW_TASK_USAGE"))(function(path) {
            return writeAtomic(path)(usageJson2(modelE.value0)(outcome)(u));
          });
        })();
        makePrivate(job.out + "/job.json")();
        return new Right(outcome.exit);
      }
      throw new Error("Failed pattern match at ADW.GLM (line 410, column 5 - line 440, column 36): " + [modelE.constructor.name]);
    };
  }
  throw new Error("Failed pattern match at ADW.GLM (line 406, column 14 - line 440, column 36): " + [v.constructor.name]);
};
var run4 = function(args) {
  return function __do() {
    var result = function() {
      var v = parseJob2(args);
      if (v instanceof Left) {
        return new Left(v.value0);
      }
      if (v instanceof Right) {
        if (v.value0.promptFile === "" || v.value0.out === "") {
          return new Left("no --prompt <file> and --out <folder>");
        }
        if (otherwise) {
          return launch2(v.value0)();
        }
      }
      throw new Error("Failed pattern match at ADW.GLM (line 394, column 13 - line 398, column 32): " + [v.constructor.name]);
    }();
    if (result instanceof Left) {
      error4("adw-glm: " + result.value0)();
      return setExitCode(2)();
    }
    if (result instanceof Right) {
      return setExitCode(result.value0)();
    }
    throw new Error("Failed pattern match at ADW.GLM (line 399, column 3 - line 403, column 35): " + [result.constructor.name]);
  };
};

// output/ADW.Gate.Journal/index.js
var show4 = /* @__PURE__ */ show(showNumber);
var show12 = /* @__PURE__ */ show(showInt);
var elem3 = /* @__PURE__ */ elem2(eqString);
var append12 = /* @__PURE__ */ append(semigroupArray);
var map8 = /* @__PURE__ */ map(functorArray);
var bind3 = /* @__PURE__ */ bind(bindEither);
var pure4 = /* @__PURE__ */ pure(applicativeEither);
var traverse3 = /* @__PURE__ */ traverse(traversableArray)(applicativeEither);
var secondsOf = function(ms) {
  return show4(toNumber2(round2(ms / 10)) / 100);
};
var reserve = function(p) {
  return function(e) {
    var bad = function(text) {
      return new Left("entry " + (show12(e.seq) + (" (" + (e.kind + ("): " + text)))));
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
      return bad("it is attempt " + (show12(e.attempt) + ("; the journal knows " + show12(p.attempts))));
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
      commands: append12(p.commands)([e.command]),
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
  return "c" + show12(p.attempts + 1 | 0);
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
        return new Left("entry " + (show12(x.seq) + (" (" + (x.kind + ("): " + text)))));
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
      return bad(e)("its seq is not " + show12(p.seq + 1 | 0));
    }
    var $54 = e.at < p.lastAt;
    if ($54) {
      return bad(e)("its time is before the time of the event before it");
    }
    var $55 = e.kind === "lease-taken";
    if ($55) {
      var $56 = e.gen !== (p.gen + 1 | 0) || e.previousGen !== p.gen;
      if ($56) {
        return bad(e)("a lease of generation " + (show12(e.gen) + (" after generation " + show12(p.gen))));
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
      return bad(e)("it names generation " + (show12(e.gen) + ("; the owner is generation " + show12(p.gen))));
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
          reconciled: append12(p.reconciled)([e.command]),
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
  })(map8(trim)(split(`
`)(text)));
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
    v: jArr(map8(jStr)(e.cmd))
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
              return pure4({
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
    return ctx("line " + (show12(number) + ": "))(bind3(bind3(parse(text))(decObj("not an object")))(function(o) {
      return bind3(decInt("v")(o))(function(v) {
        return bind3(function() {
          var $81 = v === 1;
          if ($81) {
            return new Right(unit);
          }
          return new Left("version " + (show12(v) + " is not 1"));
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
                                            return pure4({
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
var show5 = /* @__PURE__ */ show(showInt);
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
      return ["would reserve " + (nextCommand(p) + (" (attempt " + (show5(p.attempts + 1 | 0) + ") and start it: nothing is reserved or started now")))];
    }
    if (v instanceof ReconcileAndLaunch) {
      return ["would record the reconciliation `abandoned` of " + (v.value0 + (" (by --reconcile), then " + ("reserve " + (nextCommand(p) + (" (attempt " + (show5(p.attempts + 1 | 0) + ") and start it"))))))];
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
              return new Hold("the child (pid " + (show5(p.pending.value0.attached.value0.pid) + (") of " + (p.pending.value0.command + " is gone and left no receipt: its outcome is not known"))));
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
var map9 = /* @__PURE__ */ map(functorArray);
var bind4 = /* @__PURE__ */ bind(bindEither);
var append4 = /* @__PURE__ */ append(semigroupArray);
var pure5 = /* @__PURE__ */ pure(applicativeEither);
var elem5 = /* @__PURE__ */ elem2(eqString);
var show6 = /* @__PURE__ */ show(showInt);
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
    v: jArr(map9(jStr)(p.commands))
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
          v: jArr(map9(jStr)(p.pending.value0.cmd))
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
    v: jArr(map9(jStr)(p.reconciled))
  }, {
    k: "deadline_ms",
    v: jNum(deadlineMs)
  }];
};
var outcomeOf3 = function(exitCode) {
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
      var updated = foldFields(append4([{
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
      return pure5(stringify2(id(updated)) + `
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
              return pure5({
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
                  return pure5(new Just(s));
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
                          return new Left("stale lease: the newest is of generation " + (show6(i.lease.value0.gen) + (" and the journal is at " + show6(position.gen))));
                        }())(function() {
                          return pure5(new Just(i.lease.value0));
                        });
                      }
                      throw new Error("Failed pattern match at ADW.Gate.Check (line 93, column 12 - line 101, column 20): " + [i.lease.constructor.name]);
                    }())(function(lease) {
                      return pure5({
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

// output/ADW.Gate.Run/index.js
var traverse4 = /* @__PURE__ */ traverse(traversableArray)(applicativeEffect);
var pure6 = /* @__PURE__ */ pure(applicativeEffect);
var map10 = /* @__PURE__ */ map(functorEither);
var compare3 = /* @__PURE__ */ compare(ordInt);
var sequence3 = /* @__PURE__ */ sequence(traversableArray)(applicativeEither);
var map14 = /* @__PURE__ */ map(functorEffect);
var error5 = /* @__PURE__ */ error2(monadEffectEffect);
var show7 = /* @__PURE__ */ show(showInt);
var append13 = /* @__PURE__ */ append(semigroupArray);
var identity6 = /* @__PURE__ */ identity(categoryFn);
var notEq4 = /* @__PURE__ */ notEq(/* @__PURE__ */ eqArray(eqString));
var elem6 = /* @__PURE__ */ elem2(eqString);
var bind14 = /* @__PURE__ */ bind(bindMaybe);
var bind23 = /* @__PURE__ */ bind(bindEither);
var map24 = /* @__PURE__ */ map(functorArray);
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
    return map10(sortBy(function(a) {
      return function(b) {
        return compare3(a.gen)(b.gen);
      };
    }))(sequence3(decoded));
  };
};
var readIfExists3 = function(path) {
  return function __do() {
    var there = pathExists(path)();
    if (there) {
      return map14(Just.create)(readText(path))();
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
        return error5("adw-gate: adw-state.json was not rewritten: " + v.value0)();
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
  var text = "00000000000000" + show7(gen);
  return drop3(length3(text) - 10 | 0)(text);
};
var ownerLine = function(lease) {
  return "another owner holds the lease of this stage: " + function() {
    if (lease instanceof Just) {
      return "pid " + (show7(lease.value0.owner) + (", generation " + show7(lease.value0.gen)));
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
        said: append13(["the stage is over: " + outcome])(said)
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
        said: append13(["held for a reconciliation: " + reason])(said)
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
            error5("adw-gate: an event was not written: " + v.value0)();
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
              var released = emit(ctx)(h.value0)("lease-released")(identity6)();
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
          var outcome = outcomeOf3(exitCode);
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
              var released = emit(ctx)(finished.value0)("lease-released")(identity6)();
              if (released instanceof Left) {
                return internal(released.value0);
              }
              if (released instanceof Right) {
                return {
                  code: codeOf(outcome),
                  launches,
                  kind: outcome,
                  said: append13([command + (" ended with exit code " + (show7(exitCode) + (": the stage " + outcome)))])(said)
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
    var $115 = length(ctx.args.command) > 0 && (length(p.cmd) > 0 && notEq4(ctx.args.command)(p.cmd));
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
              return driveFrom(ctx)(ended.value0)(launches)(append13(["the result of " + (command + (" was read from the receipt its child wrote: exit code " + (show7(v.value0.exitCode) + ", no new launch")))])(said))();
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 431, column 7 - line 434, column 160): " + [ended.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Gate.Run (line 426, column 3 - line 434, column 160): " + [v.constructor.name]);
        };
      };
    };
  };
};
var launch3 = function(ctx) {
  return function(p) {
    return function(launches) {
      return function(said) {
        var v = commandOf(ctx)(p);
        if (v instanceof Left) {
          return pure6({
            code: 2,
            launches,
            kind: "refused",
            said: append13([v.value0])(said)
          });
        }
        if (v instanceof Right) {
          if (p.held instanceof Just && !elem6(p.held.value0.command)(p.reconciled)) {
            return pure6(internal("a launch is planned while the hold is not reconciled"));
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
              var pid = spawnDetached(ctx.exec)(append13([ctx.script, "child", "--receipt", receiptPath(ctx)(command), "--log", logPath(ctx)(command), "--"])(v.value0))(cwd)();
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
            var v1 = bind14(p.pending)(function(v2) {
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
              var released = emit(ctx)(p)("lease-released")(identity6)();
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
              return launch3(ctx)(r.value0)(launches)(append13([v.value0 + " is reconciled as abandoned by --reconcile"])(said))();
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 393, column 7 - line 395, column 113): " + [r.constructor.name]);
          }
          if (v instanceof Launch) {
            return launch3(ctx)(p)(launches)(said)();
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
    var state = readIfExists3(ctx.statePath)();
    var journal = readIfExists3(ctx.journalPath)();
    var leasesE = readLeases(ctx)();
    return bind23(leasesE)(function(leases) {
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
      return pure6(new Left(v1.value0));
    }
    if (v.length === 0 && v1 instanceof Right) {
      return pure6(new Right(v1.value0));
    }
    if (v1 instanceof Right) {
      var v2 = uncons(v);
      if (v2 instanceof Nothing) {
        return pure6(new Right(v1.value0));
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
        var r1 = chain(map24(function(l) {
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
        return pure6(new Left(refused(4)("this stage was started already: resume it")));
      }
      if (otherwise) {
        var go = function(v) {
          if (v === 0) {
            return pure6(new Left(refused(5)("the lease changed hands while it was asked for; try once more")));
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

// output/ADW.Task.Ledger/index.js
var map11 = /* @__PURE__ */ map(functorArray);
var append5 = /* @__PURE__ */ append(semigroupArray);
var show8 = /* @__PURE__ */ show(showInt);
var bind5 = /* @__PURE__ */ bind(bindEither);
var elem7 = /* @__PURE__ */ elem2(eqString);
var pure7 = /* @__PURE__ */ pure(applicativeEither);
var elem1 = /* @__PURE__ */ elem2(/* @__PURE__ */ eqRec()(/* @__PURE__ */ eqRowCons(/* @__PURE__ */ eqRowCons(eqRowNil)()({
  reflectSymbol: function() {
    return "request";
  }
})(eqString))()({
  reflectSymbol: function() {
    return "gap";
  }
})(eqString)));
var withAttempt = function(t) {
  return function(request) {
    return function(f) {
      return {
        opened: t.opened,
        calls: t.calls,
        timeMs: t.timeMs,
        tokens: t.tokens,
        baseCalls: t.baseCalls,
        baseTimeMs: t.baseTimeMs,
        baseTokens: t.baseTokens,
        extensions: t.extensions,
        holds: t.holds,
        held: t.held,
        warned: t.warned,
        denials: t.denials,
        approved: t.approved,
        reportsNotCounted: t.reportsNotCounted,
        seqOf: t.seqOf,
        lastAt: t.lastAt,
        attempts: map11(function(a) {
          var $60 = a.request === request;
          if ($60) {
            return f(a);
          }
          return a;
        })(t.attempts)
      };
    };
  };
};
var usedValues = ["used", "unused", "unknown"];
var unknownTokens = /* @__PURE__ */ function() {
  return -1 | 0;
}();
var unknownCredits = /* @__PURE__ */ function() {
  return -1;
}();
var unheldOnTokens = function(t) {
  if (t.held instanceof Just && t.held.value0.rule === "limit-tokens") {
    return {
      opened: t.opened,
      calls: t.calls,
      timeMs: t.timeMs,
      tokens: t.tokens,
      baseCalls: t.baseCalls,
      baseTimeMs: t.baseTimeMs,
      baseTokens: t.baseTokens,
      extensions: t.extensions,
      holds: t.holds,
      attempts: t.attempts,
      warned: t.warned,
      denials: t.denials,
      approved: t.approved,
      reportsNotCounted: t.reportsNotCounted,
      seqOf: t.seqOf,
      lastAt: t.lastAt,
      held: Nothing.value
    };
  }
  return t;
};
var unheld = function(t) {
  return {
    opened: t.opened,
    calls: t.calls,
    timeMs: t.timeMs,
    tokens: t.tokens,
    baseCalls: t.baseCalls,
    baseTimeMs: t.baseTimeMs,
    baseTokens: t.baseTokens,
    extensions: t.extensions,
    holds: t.holds,
    attempts: t.attempts,
    warned: t.warned,
    denials: t.denials,
    approved: t.approved,
    reportsNotCounted: t.reportsNotCounted,
    seqOf: t.seqOf,
    lastAt: t.lastAt,
    held: Nothing.value
  };
};
var room = function(base) {
  return function(current) {
    return base - (current - base | 0) | 0;
  };
};
var requestKinds = ["search", "read", "delegate", "tool", "check"];
var replaceAttempt = function(request) {
  return function(a) {
    return function(xs) {
      var $63 = any2(function(x) {
        return x.request === request;
      })(xs);
      if ($63) {
        return map11(function(x) {
          var $64 = x.request === request;
          if ($64) {
            return a;
          }
          return x;
        })(xs);
      }
      return append5(xs)([a]);
    };
  };
};
var knownResources = ["calls", "time", "tokens"];
var knownKinds2 = ["task-opened", "reserved", "settled", "denied", "warned", "held", "extended", "delegation", "approved", "reported"];
var findAttempt = function(t) {
  return function(request) {
    return find2(function(a) {
      return a.request === request;
    })(t.attempts);
  };
};
var reservedAlready = function(t) {
  return function(request) {
    var v = findAttempt(t)(request);
    if (v instanceof Just) {
      return v.value0.state !== "denied";
    }
    if (v instanceof Nothing) {
      return false;
    }
    throw new Error("Failed pattern match at ADW.Task.Ledger (line 451, column 29 - line 453, column 19): " + [v.constructor.name]);
  };
};
var encodeLine = function(l) {
  return compact(enc([{
    k: "v",
    v: jInt(1)
  }, {
    k: "seq",
    v: jInt(l.seq)
  }, {
    k: "at",
    v: jNum(l.at)
  }, {
    k: "kind",
    v: jStr(l.kind)
  }, {
    k: "request",
    v: jStr(l.request)
  }, {
    k: "rkind",
    v: jStr(l.rkind)
  }, {
    k: "question",
    v: jStr(l.question)
  }, {
    k: "role",
    v: jStr(l.role)
  }, {
    k: "provider",
    v: jStr(l.provider)
  }, {
    k: "model",
    v: jStr(l.model)
  }, {
    k: "calls",
    v: jInt(l.calls)
  }, {
    k: "timeMs",
    v: jInt(l.timeMs)
  }, {
    k: "tokens",
    v: jInt(l.tokens)
  }, {
    k: "cached",
    v: jInt(l.cached)
  }, {
    k: "credits",
    v: jNum(l.credits)
  }, {
    k: "costSource",
    v: jStr(l.costSource)
  }, {
    k: "exitCode",
    v: jInt(l.exitCode)
  }, {
    k: "rule",
    v: jStr(l.rule)
  }, {
    k: "reason",
    v: jStr(l.reason)
  }, {
    k: "by",
    v: jStr(l.by)
  }, {
    k: "note",
    v: jStr(l.note)
  }, {
    k: "used",
    v: jStr(l.used)
  }, {
    k: "counted",
    v: jBool(l.counted)
  }, {
    k: "how",
    v: jStr(l.how)
  }, {
    k: "resource",
    v: jStr(l.resource)
  }])) + `
`;
};
var emptyTask = /* @__PURE__ */ function() {
  return {
    opened: false,
    calls: 0,
    timeMs: 0,
    tokens: 0,
    baseCalls: 0,
    baseTimeMs: 0,
    baseTokens: 0,
    extensions: 0,
    holds: 0,
    attempts: [],
    held: Nothing.value,
    warned: [],
    denials: [],
    approved: [],
    reportsNotCounted: 0,
    seqOf: -1 | 0,
    lastAt: 0
  };
}();
var decodeLine2 = function(number) {
  return function(text) {
    var ctx = function(v) {
      if (v instanceof Left) {
        return new Left("record " + (show8(number) + (": " + v.value0)));
      }
      if (v instanceof Right) {
        return new Right(v.value0);
      }
      throw new Error("Failed pattern match at ADW.Task.Ledger (line 279, column 3 - line 279, column 66): " + [v.constructor.name]);
    };
    return bind5(bind5(parse(text))(decObj("not a record")))(function(o) {
      return bind5(decInt("v")(o))(function(v) {
        return bind5(ctx(function() {
          var $70 = v === 1;
          if ($70) {
            return new Right(unit);
          }
          return new Left("version " + (show8(v) + " is not 1"));
        }()))(function() {
          return bind5(decInt("seq")(o))(function(seq) {
            return bind5(decNum("at")(o))(function(at) {
              return bind5(decStr("kind")(o))(function(kind) {
                return bind5(ctx(function() {
                  var $71 = elem7(kind)(knownKinds2);
                  if ($71) {
                    return new Right(unit);
                  }
                  return new Left("unknown kind `" + (kind + "`"));
                }()))(function() {
                  return bind5(decStr("request")(o))(function(request) {
                    return bind5(decStr("rkind")(o))(function(rkind) {
                      return bind5(decStr("question")(o))(function(question) {
                        return bind5(decStr("role")(o))(function(role) {
                          return bind5(decStr("provider")(o))(function(provider) {
                            return bind5(decStr("model")(o))(function(model) {
                              return bind5(decInt("calls")(o))(function(calls) {
                                return bind5(decInt("timeMs")(o))(function(timeMs) {
                                  return bind5(decInt("tokens")(o))(function(tokens) {
                                    return bind5(decInt("cached")(o))(function(cached) {
                                      return bind5(decNum("credits")(o))(function(credits) {
                                        return bind5(decStr("costSource")(o))(function(costSource) {
                                          return bind5(decInt("exitCode")(o))(function(exitCode) {
                                            return bind5(decStr("rule")(o))(function(rule) {
                                              return bind5(decStr("reason")(o))(function(reason) {
                                                return bind5(decStr("by")(o))(function(by) {
                                                  return bind5(decStr("note")(o))(function(note) {
                                                    return bind5(decStr("used")(o))(function(used) {
                                                      return bind5(decBool("counted")(o))(function(counted) {
                                                        return bind5(decStr("how")(o))(function(how) {
                                                          return bind5(decStr("resource")(o))(function(resource) {
                                                            return pure7({
                                                              seq,
                                                              at,
                                                              kind,
                                                              request,
                                                              rkind,
                                                              question,
                                                              role,
                                                              provider,
                                                              model,
                                                              calls,
                                                              timeMs,
                                                              tokens,
                                                              cached,
                                                              credits,
                                                              costSource,
                                                              exitCode,
                                                              rule,
                                                              reason,
                                                              by,
                                                              note,
                                                              used,
                                                              counted,
                                                              how,
                                                              resource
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
};
var blank2 = {
  seq: 0,
  at: 0,
  kind: "",
  request: "",
  rkind: "",
  question: "",
  role: "",
  provider: "",
  model: "",
  calls: 0,
  timeMs: 0,
  tokens: 0,
  cached: 0,
  credits: 0,
  costSource: "",
  exitCode: 0,
  rule: "",
  reason: "",
  by: "",
  note: "",
  used: "",
  counted: false,
  how: "",
  resource: ""
};
var attemptOf = function(l) {
  return {
    request: l.request,
    rkind: l.rkind,
    question: l.question,
    role: l.role,
    provider: l.provider,
    model: l.model,
    calls: l.calls,
    timeMs: l.timeMs,
    tokens: l.tokens,
    cached: l.cached,
    credits: l.credits,
    exitCode: l.exitCode,
    state: "open",
    costSource: "",
    reported: false,
    used: ""
  };
};
var foldFrom = /* @__PURE__ */ function() {
  var reserve = function(t) {
    return function(l) {
      var bad = function(why) {
        return new Left("record " + (show8(l.seq) + (" (" + (l.kind + ("): " + why)))));
      };
      var $72 = l.request === "";
      if ($72) {
        return bad("no request is named");
      }
      var $73 = !elem7(l.rkind)(requestKinds);
      if ($73) {
        return bad("unknown kind of request `" + (l.rkind + "`"));
      }
      var $74 = reservedAlready(t)(l.request);
      if ($74) {
        return bad("the request `" + (l.request + "` is reserved already"));
      }
      var $75 = l.calls !== 1;
      if ($75) {
        return bad("a request reserves one call");
      }
      var $76 = l.timeMs < 0 || l.tokens < unknownTokens;
      if ($76) {
        return bad("a reservation is negative");
      }
      var $77 = l.rkind === "tool" && (l.note === "new-tool" && l.question === "");
      if ($77) {
        return bad("a new tool names its gap");
      }
      var $78 = l.rkind === "tool" && (l.note === "new-tool" && !elem1({
        request: l.request,
        gap: l.question
      })(t.approved));
      if ($78) {
        return bad("a new tool is reserved without the approval of the coordinator on record, for its gap");
      }
      return new Right({
        approved: t.approved,
        baseCalls: t.baseCalls,
        baseTimeMs: t.baseTimeMs,
        baseTokens: t.baseTokens,
        calls: t.calls,
        denials: t.denials,
        extensions: t.extensions,
        held: t.held,
        holds: t.holds,
        opened: t.opened,
        reportsNotCounted: t.reportsNotCounted,
        timeMs: t.timeMs,
        tokens: t.tokens,
        warned: t.warned,
        seqOf: l.seq,
        lastAt: l.at,
        attempts: replaceAttempt(l.request)(attemptOf(l))(t.attempts)
      });
    };
  };
  var step = function(t) {
    return function(l) {
      var next = function(t$prime) {
        return {
          approved: t$prime.approved,
          attempts: t$prime.attempts,
          baseCalls: t$prime.baseCalls,
          baseTimeMs: t$prime.baseTimeMs,
          baseTokens: t$prime.baseTokens,
          calls: t$prime.calls,
          denials: t$prime.denials,
          extensions: t$prime.extensions,
          held: t$prime.held,
          holds: t$prime.holds,
          opened: t$prime.opened,
          reportsNotCounted: t$prime.reportsNotCounted,
          timeMs: t$prime.timeMs,
          tokens: t$prime.tokens,
          warned: t$prime.warned,
          seqOf: l.seq,
          lastAt: l.at
        };
      };
      var bad = function(why) {
        return new Left("record " + (show8(l.seq) + (" (" + (l.kind + ("): " + why)))));
      };
      var $79 = l.kind === "task-opened";
      if ($79) {
        var $80 = l.seq !== 0;
        if ($80) {
          return bad("the task is opened at another number than 0");
        }
        if (t.opened) {
          return bad("the task is opened twice");
        }
        var $82 = l.calls < 0 || (l.timeMs < 0 || l.tokens < unknownTokens);
        if ($82) {
          return bad("an allowance is missing or negative");
        }
        return new Right({
          approved: emptyTask.approved,
          attempts: emptyTask.attempts,
          denials: emptyTask.denials,
          extensions: emptyTask.extensions,
          held: emptyTask.held,
          holds: emptyTask.holds,
          reportsNotCounted: emptyTask.reportsNotCounted,
          warned: emptyTask.warned,
          opened: true,
          calls: l.calls,
          timeMs: l.timeMs,
          tokens: l.tokens,
          baseCalls: l.calls,
          baseTimeMs: l.timeMs,
          baseTokens: l.tokens,
          seqOf: 0,
          lastAt: l.at
        });
      }
      var $83 = !t.opened;
      if ($83) {
        return bad("the task is not opened");
      }
      var $84 = l.seq !== (t.seqOf + 1 | 0);
      if ($84) {
        return bad("its number is not " + show8(t.seqOf + 1 | 0));
      }
      var $85 = l.at < t.lastAt;
      if ($85) {
        return bad("its time is before the time of the record before it");
      }
      var $86 = l.kind === "reserved";
      if ($86) {
        return reserve(t)(l);
      }
      var $87 = l.kind === "settled";
      if ($87) {
        var v = findAttempt(t)(l.request);
        if (v instanceof Just) {
          var $89 = v.value0.state !== "open";
          if ($89) {
            return bad("that request is not open");
          }
          var $90 = l.timeMs < 0;
          if ($90) {
            return bad("the time settled is negative");
          }
          var $91 = l.tokens < unknownTokens || l.credits < unknownCredits;
          if ($91) {
            return bad("the tokens or the credits settled are below unknown: the receipt is malformed");
          }
          var $92 = l.model !== "" && l.model !== v.value0.model;
          if ($92) {
            return bad("the receipt names the model `" + (l.model + ("`, and the reservation names `" + (v.value0.model + "`"))));
          }
          var $95 = l.how === "abandoned" && function() {
            if (t.held instanceof Just) {
              return t.held.value0.request === l.request;
            }
            if (t.held instanceof Nothing) {
              return false;
            }
            throw new Error("Failed pattern match at ADW.Task.Ledger (line 336, column 44 - line 338, column 29): " + [t.held.constructor.name]);
          }();
          if ($95) {
            return new Right(next(unheld(withAttempt(t)(l.request)(function(a$prime) {
              return {
                request: a$prime.request,
                rkind: a$prime.rkind,
                question: a$prime.question,
                role: a$prime.role,
                provider: a$prime.provider,
                model: a$prime.model,
                calls: a$prime.calls,
                costSource: a$prime.costSource,
                reported: a$prime.reported,
                used: a$prime.used,
                state: "settled",
                timeMs: l.timeMs,
                tokens: l.tokens,
                cached: l.cached,
                credits: l.credits,
                exitCode: l.exitCode
              };
            }))));
          }
          return new Right(next(withAttempt(t)(l.request)(function(a$prime) {
            return {
              request: a$prime.request,
              rkind: a$prime.rkind,
              question: a$prime.question,
              role: a$prime.role,
              provider: a$prime.provider,
              model: a$prime.model,
              calls: a$prime.calls,
              used: a$prime.used,
              state: "settled",
              timeMs: l.timeMs,
              tokens: function() {
                var $96 = l.tokens === unknownTokens;
                if ($96) {
                  return v.value0.tokens;
                }
                return l.tokens;
              }(),
              cached: l.cached,
              credits: l.credits,
              costSource: function() {
                var $97 = l.credits === unknownCredits;
                if ($97) {
                  return "";
                }
                var $98 = l.costSource !== "";
                if ($98) {
                  return l.costSource;
                }
                return "receipt";
              }(),
              exitCode: l.exitCode,
              reported: l.tokens !== unknownTokens
            };
          })));
        }
        if (v instanceof Nothing) {
          return bad("no reservation of that request is there to settle");
        }
        throw new Error("Failed pattern match at ADW.Task.Ledger (line 324, column 40 - line 350, column 75): " + [v.constructor.name]);
      }
      var $100 = l.kind === "denied";
      if ($100) {
        var $101 = l.rule === "" || l.reason === "";
        if ($101) {
          return bad("a denial names its rule and its reason");
        }
        return new Right(next({
          seqOf: t.seqOf,
          lastAt: t.lastAt,
          approved: t.approved,
          baseCalls: t.baseCalls,
          baseTimeMs: t.baseTimeMs,
          baseTokens: t.baseTokens,
          calls: t.calls,
          extensions: t.extensions,
          held: t.held,
          holds: t.holds,
          opened: t.opened,
          reportsNotCounted: t.reportsNotCounted,
          timeMs: t.timeMs,
          tokens: t.tokens,
          warned: t.warned,
          denials: append5(t.denials)([{
            rule: l.rule,
            reason: l.reason
          }]),
          attempts: function() {
            var v1 = findAttempt(t)(l.request);
            if (v1 instanceof Just) {
              return t.attempts;
            }
            if (v1 instanceof Nothing) {
              return append5(t.attempts)([function() {
                var v2 = attemptOf(l);
                return {
                  request: v2.request,
                  rkind: v2.rkind,
                  question: v2.question,
                  role: v2.role,
                  provider: v2.provider,
                  model: v2.model,
                  cached: v2.cached,
                  costSource: v2.costSource,
                  exitCode: v2.exitCode,
                  reported: v2.reported,
                  used: v2.used,
                  state: "denied",
                  calls: 0,
                  timeMs: 0,
                  tokens: unknownTokens,
                  credits: unknownCredits
                };
              }()]);
            }
            throw new Error("Failed pattern match at ADW.Task.Ledger (line 356, column 28 - line 359, column 132): " + [v1.constructor.name]);
          }()
        }));
      }
      var $104 = l.kind === "warned";
      if ($104) {
        var $105 = !elem7(l.resource)(knownResources);
        if ($105) {
          return bad("unknown resource `" + (l.resource + "`"));
        }
        var $106 = elem7(l.resource)(t.warned);
        if ($106) {
          return bad("the " + (l.resource + " allowance was warned already"));
        }
        return new Right(next({
          seqOf: t.seqOf,
          lastAt: t.lastAt,
          approved: t.approved,
          attempts: t.attempts,
          baseCalls: t.baseCalls,
          baseTimeMs: t.baseTimeMs,
          baseTokens: t.baseTokens,
          calls: t.calls,
          denials: t.denials,
          extensions: t.extensions,
          held: t.held,
          holds: t.holds,
          opened: t.opened,
          reportsNotCounted: t.reportsNotCounted,
          timeMs: t.timeMs,
          tokens: t.tokens,
          warned: append5(t.warned)([l.resource])
        }));
      }
      var $107 = l.kind === "held";
      if ($107) {
        var $108 = l.rule === "" || l.reason === "";
        if ($108) {
          return bad("a hold names its rule and its reason");
        }
        var $109 = isJust(t.held);
        if ($109) {
          return bad("the task is held already");
        }
        return new Right(next({
          seqOf: t.seqOf,
          lastAt: t.lastAt,
          approved: t.approved,
          attempts: t.attempts,
          baseCalls: t.baseCalls,
          baseTimeMs: t.baseTimeMs,
          baseTokens: t.baseTokens,
          calls: t.calls,
          denials: t.denials,
          extensions: t.extensions,
          opened: t.opened,
          reportsNotCounted: t.reportsNotCounted,
          timeMs: t.timeMs,
          tokens: t.tokens,
          warned: t.warned,
          held: new Just({
            request: l.request,
            rule: l.rule,
            gap: l.question,
            reason: l.reason
          }),
          holds: t.holds + 1 | 0
        }));
      }
      var $110 = l.kind === "extended";
      if ($110) {
        var $111 = l.by === "" || l.reason === "";
        if ($111) {
          return bad("an extension names who gave it and why");
        }
        var $112 = l.calls < 0 || (l.timeMs < 0 || l.tokens < 0);
        if ($112) {
          return bad("an extension adds calls, time or tokens");
        }
        var $113 = l.calls === 0 && (l.timeMs === 0 && l.tokens === 0);
        if ($113) {
          return bad("an extension adds calls, time or tokens");
        }
        var $114 = l.tokens > 0 && t.tokens === unknownTokens;
        if ($114) {
          return bad("the task has no token allowance: tokens cannot be extended");
        }
        var $115 = l.calls > room(t.baseCalls)(t.calls);
        if ($115) {
          return bad("the extension goes past twice the calls at the opening (room left: " + (show8(room(t.baseCalls)(t.calls)) + ")"));
        }
        var $116 = l.timeMs > room(t.baseTimeMs)(t.timeMs);
        if ($116) {
          return bad("the extension goes past twice the time at the opening (room left: " + (show8(room(t.baseTimeMs)(t.timeMs)) + " ms)"));
        }
        var $117 = l.tokens > 0 && l.tokens > room(t.baseTokens)(t.tokens);
        if ($117) {
          return bad("the extension goes past twice the tokens at the opening (room left: " + (show8(room(t.baseTokens)(t.tokens)) + ")"));
        }
        return new Right(next({
          seqOf: t.seqOf,
          lastAt: t.lastAt,
          approved: t.approved,
          attempts: t.attempts,
          baseCalls: t.baseCalls,
          baseTimeMs: t.baseTimeMs,
          baseTokens: t.baseTokens,
          denials: t.denials,
          holds: t.holds,
          opened: t.opened,
          reportsNotCounted: t.reportsNotCounted,
          warned: t.warned,
          calls: t.calls + l.calls | 0,
          timeMs: t.timeMs + l.timeMs | 0,
          tokens: function() {
            var $118 = t.tokens === unknownTokens;
            if ($118) {
              return t.tokens;
            }
            return t.tokens + l.tokens | 0;
          }(),
          extensions: t.extensions + 1 | 0,
          held: function() {
            if (t.held instanceof Just) {
              if (t.held.value0.rule === "limit-calls" && l.calls > 0) {
                return Nothing.value;
              }
              if (t.held.value0.rule === "limit-time" && l.timeMs > 0) {
                return Nothing.value;
              }
              if (t.held.value0.rule === "limit-tokens" && l.tokens > 0) {
                return Nothing.value;
              }
              if (otherwise) {
                return new Just(t.held.value0);
              }
            }
            return t.held;
          }()
        }));
      }
      var $121 = l.kind === "delegation";
      if ($121) {
        var v = findAttempt(t)(l.request);
        if (v instanceof Just) {
          var $123 = v.value0.rkind !== "delegate";
          if ($123) {
            return bad("that request is not a delegation");
          }
          var $124 = !elem7(l.used)(usedValues);
          if ($124) {
            return bad("unknown outcome `" + (l.used + "`"));
          }
          var $125 = v.value0.used !== "";
          if ($125) {
            return bad("that delegation has an outcome already");
          }
          return new Right(next(withAttempt(t)(l.request)(function(a$prime) {
            return {
              request: a$prime.request,
              rkind: a$prime.rkind,
              question: a$prime.question,
              role: a$prime.role,
              provider: a$prime.provider,
              model: a$prime.model,
              calls: a$prime.calls,
              timeMs: a$prime.timeMs,
              tokens: a$prime.tokens,
              cached: a$prime.cached,
              credits: a$prime.credits,
              costSource: a$prime.costSource,
              exitCode: a$prime.exitCode,
              state: a$prime.state,
              reported: a$prime.reported,
              used: l.used
            };
          })));
        }
        if (v instanceof Nothing) {
          return bad("no delegation of that request is there");
        }
        throw new Error("Failed pattern match at ADW.Task.Ledger (line 402, column 43 - line 408, column 64): " + [v.constructor.name]);
      }
      var $127 = l.kind === "approved";
      if ($127) {
        var $128 = l.request === "" || (l.by === "" || l.note === "");
        if ($128) {
          return bad("an approval names the request, the gap it approves and who gave it");
        }
        var $129 = elem1({
          request: l.request,
          gap: l.note
        })(t.approved);
        if ($129) {
          return bad("that gap of that request is approved already");
        }
        return new Right(next({
          seqOf: t.seqOf,
          lastAt: t.lastAt,
          attempts: t.attempts,
          baseCalls: t.baseCalls,
          baseTimeMs: t.baseTimeMs,
          baseTokens: t.baseTokens,
          calls: t.calls,
          denials: t.denials,
          extensions: t.extensions,
          holds: t.holds,
          opened: t.opened,
          reportsNotCounted: t.reportsNotCounted,
          timeMs: t.timeMs,
          tokens: t.tokens,
          warned: t.warned,
          approved: append5(t.approved)([{
            request: l.request,
            gap: l.note
          }]),
          held: function() {
            if (t.held instanceof Just && (t.held.value0.request === l.request && (t.held.value0.rule === "tooling-approval" && t.held.value0.gap === l.note))) {
              return Nothing.value;
            }
            return t.held;
          }()
        }));
      }
      var $132 = l.kind === "reported";
      if ($132) {
        var v = findAttempt(t)(l.request);
        if (v instanceof Just) {
          var $134 = v.value0.state !== "settled";
          if ($134) {
            return bad("that request is not settled");
          }
          var $135 = l.counted && l.tokens < 0;
          if ($135) {
            return bad("a report that is counted names its tokens (0 or more): none were given");
          }
          var $136 = l.counted && (v.value0.reported || l.tokens === unknownTokens);
          if ($136) {
            return new Right(next({
              seqOf: t.seqOf,
              lastAt: t.lastAt,
              approved: t.approved,
              attempts: t.attempts,
              baseCalls: t.baseCalls,
              baseTimeMs: t.baseTimeMs,
              baseTokens: t.baseTokens,
              calls: t.calls,
              denials: t.denials,
              extensions: t.extensions,
              held: t.held,
              holds: t.holds,
              opened: t.opened,
              timeMs: t.timeMs,
              tokens: t.tokens,
              warned: t.warned,
              reportsNotCounted: t.reportsNotCounted + 1 | 0
            }));
          }
          if (l.counted) {
            return new Right(next(unheldOnTokens(withAttempt(t)(l.request)(function(a$prime) {
              return {
                request: a$prime.request,
                rkind: a$prime.rkind,
                question: a$prime.question,
                role: a$prime.role,
                provider: a$prime.provider,
                model: a$prime.model,
                calls: a$prime.calls,
                timeMs: a$prime.timeMs,
                costSource: a$prime.costSource,
                exitCode: a$prime.exitCode,
                state: a$prime.state,
                used: a$prime.used,
                tokens: l.tokens,
                cached: l.cached,
                credits: l.credits,
                reported: true
              };
            }))));
          }
          return new Right(next({
            seqOf: t.seqOf,
            lastAt: t.lastAt,
            approved: t.approved,
            attempts: t.attempts,
            baseCalls: t.baseCalls,
            baseTimeMs: t.baseTimeMs,
            baseTokens: t.baseTokens,
            calls: t.calls,
            denials: t.denials,
            extensions: t.extensions,
            held: t.held,
            holds: t.holds,
            opened: t.opened,
            timeMs: t.timeMs,
            tokens: t.tokens,
            warned: t.warned,
            reportsNotCounted: t.reportsNotCounted + 1 | 0
          }));
        }
        if (v instanceof Nothing) {
          return bad("no settled request of that name is there");
        }
        throw new Error("Failed pattern match at ADW.Task.Ledger (line 420, column 41 - line 430, column 66): " + [v.constructor.name]);
      }
      return bad("unknown kind");
    };
  };
  var go = function(t) {
    return function(records) {
      var v = uncons(records);
      if (v instanceof Nothing) {
        return new Right(t);
      }
      if (v instanceof Just) {
        return bind5(step(t)(v.value0.head))(function(t$prime) {
          return go(t$prime)(v.value0.tail);
        });
      }
      throw new Error("Failed pattern match at ADW.Task.Ledger (line 293, column 18 - line 297, column 17): " + [v.constructor.name]);
    };
  };
  return go;
}();
var foldLines = /* @__PURE__ */ foldFrom(emptyTask);

// output/ADW.Task.Decide/index.js
var add3 = /* @__PURE__ */ add(semiringInt);
var map15 = /* @__PURE__ */ map(functorArray);
var elem8 = /* @__PURE__ */ elem2(eqString);
var append6 = /* @__PURE__ */ append(semigroupArray);
var eq22 = /* @__PURE__ */ eq(/* @__PURE__ */ eqArray(eqString));
var add1 = /* @__PURE__ */ add(semiringNumber);
var nub3 = /* @__PURE__ */ nub(/* @__PURE__ */ ordArray(ordString));
var show9 = /* @__PURE__ */ show(showInt);
var elem12 = /* @__PURE__ */ elem2(/* @__PURE__ */ eqRec()(/* @__PURE__ */ eqRowCons(/* @__PURE__ */ eqRowCons(eqRowNil)()({
  reflectSymbol: function() {
    return "request";
  }
})(eqString))()({
  reflectSymbol: function() {
    return "gap";
  }
})(eqString)));
var Allow = /* @__PURE__ */ function() {
  function Allow(value0, value1, value2, value3) {
    this.value0 = value0;
    this.value1 = value1;
    this.value2 = value2;
    this.value3 = value3;
  }
  Allow.create = function(value0) {
    return function(value1) {
      return function(value2) {
        return function(value3) {
          return new Allow(value0, value1, value2, value3);
        };
      };
    };
  };
  return Allow;
}();
var Deny = /* @__PURE__ */ function() {
  function Deny(value0, value1) {
    this.value0 = value0;
    this.value1 = value1;
  }
  Deny.create = function(value0) {
    return function(value1) {
      return new Deny(value0, value1);
    };
  };
  return Deny;
}();
var Hold2 = /* @__PURE__ */ function() {
  function Hold(value0, value1) {
    this.value0 = value0;
    this.value1 = value1;
  }
  Hold.create = function(value0) {
    return function(value1) {
      return new Hold(value0, value1);
    };
  };
  return Hold;
}();
var used = function(t) {
  var live = filter(function(a) {
    return a.state !== "denied";
  })(t.attempts);
  var known = function(a) {
    var $41 = a.tokens === unknownTokens;
    if ($41) {
      return 0;
    }
    return a.tokens;
  };
  return {
    calls: length(live),
    timeMs: foldl2(add3)(0)(map15(function(a) {
      return a.timeMs;
    })(live)),
    tokens: foldl2(add3)(0)(map15(known)(live))
  };
};
var warningsAfter = function(t) {
  var warn = function(resource) {
    return function(limit) {
      return function(after) {
        var $42 = !elem8(resource)(t.warned) && toNumber2(after) * 5 >= toNumber2(limit) * 4;
        if ($42) {
          return [resource];
        }
        return [];
      };
    };
  };
  var u = used(t);
  return append6(warn("calls")(t.calls)(u.calls))(append6(warn("time")(t.timeMs)(u.timeMs))(function() {
    var $43 = t.tokens !== unknownTokens;
    if ($43) {
      return warn("tokens")(t.tokens)(u.tokens);
    }
    return [];
  }()));
};
var usageOf = function(t) {
  var settled = filter(function(a) {
    return a.state === "settled";
  })(t.attempts);
  var part = function(n) {
    return function(xs) {
      return fromMaybe("")(index(xs)(n));
    };
  };
  var keyOf = function(a) {
    return [a.role, a.provider, a.model];
  };
  var groupOf = function(key) {
    var role = part(0)(key);
    var provider = part(1)(key);
    var model = part(2)(key);
    var mine = filter(function(a) {
      return eq22([a.role, a.provider, a.model])(key);
    })(settled);
    var paid = filter(function(a) {
      return a.credits !== unknownCredits;
    })(mine);
    var reported = filter(function(a) {
      return a.reported;
    })(mine);
    return {
      role,
      provider,
      model,
      attempts: length(mine),
      calls: length(mine),
      timeMs: foldl2(add3)(0)(map15(function(a) {
        return a.timeMs;
      })(mine)),
      tokensCharged: foldl2(add3)(0)(map15(function(a) {
        var $44 = a.tokens === unknownTokens;
        if ($44) {
          return 0;
        }
        return a.tokens;
      })(mine)),
      tokensReported: foldl2(add3)(0)(map15(function(a) {
        return a.tokens;
      })(reported)),
      tokensUnknown: length(mine) - length(reported) | 0,
      creditsKnown: foldl2(add1)(0)(map15(function(a) {
        return a.credits;
      })(paid)),
      creditsUnknown: length(mine) - length(paid) | 0
    };
  };
  return map15(groupOf)(nub3(map15(keyOf)(settled)));
};
var normalize = function(text) {
  return joinWith(" ")(filter(function(w) {
    return w !== "";
  })(map15(trim)(split(" ")(text))));
};
var names = "search, read, delegate, tool, check";
var kinds = ["search", "read", "delegate", "tool", "check"];
var shapeOf = function(r) {
  if (r.id === "") {
    return new Deny("no-request-id", "a request names itself (--request <id>): it is what a retry or a resume is known by");
  }
  if (!elem8(r.kind)(kinds)) {
    return new Deny("unknown-kind", "`" + (r.kind + ("` is not one of " + names)));
  }
  if (r.kind === "search" && (r.question === "" || r.target === "")) {
    return new Deny("search-needs-a-target", "a search names its question (--question) and where it looks (--target)");
  }
  if (r.kind === "read" && (r.question === "" || r.target === "")) {
    return new Deny("search-needs-a-target", "a read names its question (--question) and what it reads (--target)");
  }
  if (r.kind === "read" && r.whyBroad === "") {
    return new Deny("broad-read-needs-a-reason", "a broad read says why it is broad (--why-broad): the question the targeted search did not answer, the result of that search, and the scope it adds");
  }
  if (r.kind === "delegate" && (r.question === "" || (r.reason === "" || (r.scope === "" || (r.expect === "" || r.stop === ""))))) {
    return new Deny("delegation-needs-a-justification", "a delegation names five things: the question (--question), why the worker cannot answer it efficiently (--reason), the bounded scope (--scope), the expected result (--expect) and the stop condition (--stop)");
  }
  if (r.kind === "tool" && r.checked === "") {
    return new Deny("tooling-needs-a-check", "before new tooling, name the existing option tried (--checked): the requirement, the simplest option there is, and the gap that remains");
  }
  if (r.estimateMs <= 0) {
    return new Deny("estimate-needed", "a request estimates its time (--estimate-ms, more than 0): the estimate is what it reserves");
  }
  if (otherwise) {
    return new Allow(1, r.estimateMs, r.estimateTokens, []);
  }
  throw new Error("Failed pattern match at ADW.Task.Decide (line 105, column 1 - line 105, column 31): " + [r.constructor.name]);
};
var holdText = function(t) {
  return function(r) {
    var said = function(text) {
      var $46 = trim(text) === "";
      if ($46) {
        return "(not given)";
      }
      return text;
    };
    var u = used(t);
    return "the allowance of the task is used: " + (show9(u.calls) + (" of " + (show9(t.calls) + (" calls and " + (show9(u.timeMs) + (" of " + (show9(t.timeMs) + (" ms are settled or reserved; the request `" + (r.id + ("` would reserve " + (show9(r.estimateMs) + (" ms and is not launched. Spend: " + (show9(u.calls) + (" calls, " + (show9(u.timeMs) + (" ms. Findings: " + (said(r.findings) + (". Remaining question: " + (said(r.remaining) + (". The smallest proposed extension: " + (said(r.proposal) + " (task extend --by <who> --calls <n> --time-ms <n> --reason <why>)")))))))))))))))))))));
  };
};
var followsASearch = function(t) {
  return function(r) {
    return r.kind !== "read" || function() {
      var v = findAttempt(t)(r.after);
      if (v instanceof Just) {
        return v.value0.rkind === "search" && v.value0.state === "settled";
      }
      if (v instanceof Nothing) {
        return false;
      }
      throw new Error("Failed pattern match at ADW.Task.Decide (line 129, column 8 - line 131, column 23): " + [v.constructor.name]);
    }();
  };
};
var duplicateDelegation = function(t) {
  return function(r) {
    return r.kind === "delegate" && any2(function(a) {
      return a.rkind === "delegate" && (a.state !== "denied" && a.question === normalize(r.question));
    })(t.attempts);
  };
};
var budgetOf = function(t) {
  return function(r) {
    var warn = function(resource) {
      return function(limit) {
        return function(after) {
          var $58 = !elem8(resource)(t.warned) && toNumber2(after) * 5 >= toNumber2(limit) * 4;
          if ($58) {
            return [resource];
          }
          return [];
        };
      };
    };
    var u = used(t);
    var remainingTokens = t.tokens - u.tokens | 0;
    var remainingTime = t.timeMs - u.timeMs | 0;
    var remainingCalls = t.calls - u.calls | 0;
    var hasTokens = t.tokens !== unknownTokens;
    var $59 = remainingCalls < 1;
    if ($59) {
      return new Hold2("limit-calls", holdText(t)(r));
    }
    var $60 = r.estimateMs > remainingTime;
    if ($60) {
      return new Hold2("limit-time", holdText(t)(r));
    }
    var $61 = hasTokens && r.estimateTokens <= 0;
    if ($61) {
      return new Deny("estimate-tokens-needed", "the task has a token allowance: a request estimates the tokens it will use (--estimate-tokens, more than 0); the usage reported at the end is what is charged");
    }
    var $62 = hasTokens && r.estimateTokens > remainingTokens;
    if ($62) {
      return new Hold2("limit-tokens", holdText(t)(r));
    }
    return new Allow(1, r.estimateMs, function() {
      if (hasTokens) {
        return r.estimateTokens;
      }
      return unknownTokens;
    }(), append6(warn("calls")(t.calls)(u.calls + 1 | 0))(append6(warn("time")(t.timeMs)(u.timeMs + r.estimateMs | 0))(function() {
      if (hasTokens) {
        return warn("tokens")(t.tokens)(u.tokens + r.estimateTokens | 0);
      }
      return [];
    }())));
  };
};
var decide = function(t) {
  return function(r) {
    var v = shapeOf(r);
    if (v instanceof Deny) {
      return new Deny(v.value0, v.value1);
    }
    var $68 = r.kind === "tool" && (r.newTool && !elem12({
      request: r.id,
      gap: r.checked
    })(t.approved));
    if ($68) {
      return new Hold2("tooling-approval", "a new tool is proposed without the approval of the coordinator on record: the gap is `" + (r.checked + ("`; ask for it (task approve --request " + (r.id + " --gap <that gap> --by <who>) and ask again"))));
    }
    var $69 = !followsASearch(t)(r);
    if ($69) {
      return new Deny("broad-read-follows-a-search", "a broad read follows a targeted search of this task that ended: name it (--after <request id>). " + "What was searched and found is the reason the read is broad (--why-broad)");
    }
    var $70 = isJust(t.held);
    if ($70) {
      return new Hold2("at-the-limit", holdText(t)(r));
    }
    var $71 = duplicateDelegation(t)(r);
    if ($71) {
      return new Deny("duplicate-assignment", "the question was assigned already: `" + (normalize(r.question) + "`"));
    }
    return budgetOf(t)(r);
  };
};

// output/ADW.Route/foreign.js
var NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
var shanghai = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Shanghai",
  weekday: "short",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23"
});
var utcStamp = (ms) => new Date(ms).toISOString();
var shanghaiOf = (ms) => {
  const p = Object.fromEntries(shanghai.formatToParts(new Date(ms)).map((part) => [part.type, part.value]));
  return {
    weekday: NAMES.indexOf(p.weekday),
    minutes: Number(p.hour) * 60 + Number(p.minute),
    stamp: `${p.weekday} ${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`
  };
};

// output/ADW.Route/index.js
var show10 = /* @__PURE__ */ show(showInt);
var map16 = /* @__PURE__ */ map(functorArray);
var bind6 = /* @__PURE__ */ bind(bindEither);
var bind15 = /* @__PURE__ */ bind(bindMaybe);
var eqEither2 = /* @__PURE__ */ eqEither(eqString);
var eq3 = /* @__PURE__ */ eq(/* @__PURE__ */ eqEither2(eqInt));
var show13 = /* @__PURE__ */ show(showNumber);
var eq13 = /* @__PURE__ */ eq(/* @__PURE__ */ eqEither2(eqBoolean));
var identity7 = /* @__PURE__ */ identity(categoryFn);
var CodexFirst = /* @__PURE__ */ function() {
  function CodexFirst() {}
  CodexFirst.value = new CodexFirst;
  return CodexFirst;
}();
var GlmAuto = /* @__PURE__ */ function() {
  function GlmAuto() {}
  GlmAuto.value = new GlmAuto;
  return GlmAuto;
}();
var Build = /* @__PURE__ */ function() {
  function Build() {}
  Build.value = new Build;
  return Build;
}();
var Review = /* @__PURE__ */ function() {
  function Review() {}
  Review.value = new Review;
  return Review;
}();
var Capacity = /* @__PURE__ */ function() {
  function Capacity(value0) {
    this.value0 = value0;
  }
  Capacity.create = function(value0) {
    return new Capacity(value0);
  };
  return Capacity;
}();
var Exhausted = /* @__PURE__ */ function() {
  function Exhausted(value0, value1) {
    this.value0 = value0;
    this.value1 = value1;
  }
  Exhausted.create = function(value0) {
    return function(value1) {
      return new Exhausted(value0, value1);
    };
  };
  return Exhausted;
}();
var Unreadable = /* @__PURE__ */ function() {
  function Unreadable(value0) {
    this.value0 = value0;
  }
  Unreadable.create = function(value0) {
    return new Unreadable(value0);
  };
  return Unreadable;
}();
var windowSaid = function(w) {
  return w.name + (" " + (show10(round2(w.usedPercent)) + (" % used, resets at " + (show10(round2(w.resetsAt)) + (" (" + (utcStamp(w.resetsAt * 1000) + ")"))))));
};
var sandboxOf = function(v) {
  if (v instanceof Build) {
    return "workspace-write";
  }
  if (v instanceof Review) {
    return "read-only";
  }
  throw new Error("Failed pattern match at ADW.Route (line 91, column 1 - line 91, column 28): " + [v.constructor.name]);
};
var routeOf = function(text) {
  if (text === "codex-first") {
    return new Right(CodexFirst.value);
  }
  if (text === "glm-auto") {
    return new Right(GlmAuto.value);
  }
  return new Left("--route is one of codex-first, glm-auto (not `" + (text + "`)"));
};
var roleOf = function(text) {
  if (text === "build") {
    return new Right(Build.value);
  }
  if (text === "review") {
    return new Right(Review.value);
  }
  return new Left("--role is one of build, review (not `" + (text + "`): a job supports no other role; give task ask for one"));
};
var rest = /* @__PURE__ */ function() {
  return joinWith(`
`)([compact(enc([{
    k: "method",
    v: jStr("initialized")
  }, {
    k: "params",
    v: enc([])
  }])), compact(enc([{
    k: "id",
    v: jInt(2)
  }, {
    k: "method",
    v: jStr("account/rateLimits/read")
  }, {
    k: "params",
    v: enc([])
  }])), compact(enc([{
    k: "id",
    v: jInt(3)
  }, {
    k: "method",
    v: jStr("config/read")
  }, {
    k: "params",
    v: enc([])
  }]))]) + `
`;
}();
var replyIds = [2, 3];
var readingSaid = function(r) {
  return joinWith("; ")(map16(windowSaid)(r.windows)) + function() {
    if (r.credits instanceof Just) {
      return "; " + r.credits.value0;
    }
    if (r.credits instanceof Nothing) {
      return "";
    }
    throw new Error("Failed pattern match at ADW.Route (line 220, column 61 - line 222, column 16): " + [r.credits.constructor.name]);
  }();
};
var peakSaid = function(peak) {
  if (peak) {
    return "peak hours: Monday to Friday 14:00 to 18:00 Asia/Shanghai";
  }
  return "outside the peak hours";
};
var isPeak = function(c) {
  return c.weekday >= 1 && (c.weekday <= 5 && (c.minutes >= 840 && c.minutes < 1080));
};
var hello = /* @__PURE__ */ function() {
  return compact(enc([{
    k: "id",
    v: jInt(1)
  }, {
    k: "method",
    v: jStr("initialize")
  }, {
    k: "params",
    v: enc([{
      k: "clientInfo",
      v: enc([{
        k: "name",
        v: jStr("tmax_adw_route")
      }, {
        k: "version",
        v: jStr("1")
      }])
    }])
  }])) + `
`;
}();
var flash = "glm-5.3-flash";
var flagship = "glm-5.4";
var eqRole = {
  eq: function(x) {
    return function(y) {
      if (x instanceof Build && y instanceof Build) {
        return true;
      }
      if (x instanceof Review && y instanceof Review) {
        return true;
      }
      return false;
    };
  }
};
var eitherToMaybe3 = function(v) {
  if (v instanceof Left) {
    return Nothing.value;
  }
  if (v instanceof Right) {
    return new Just(v.value0);
  }
  throw new Error("Failed pattern match at ADW.Route (line 352, column 1 - line 352, column 51): " + [v.constructor.name]);
};
var inner = function(key) {
  return function(o) {
    var v = lookup(key)(o);
    if (v instanceof Just) {
      return eitherToMaybe3(bind6(parse(compact(v.value0)))(decObj(key)));
    }
    if (v instanceof Nothing) {
      return Nothing.value;
    }
    throw new Error("Failed pattern match at ADW.Route (line 175, column 15 - line 177, column 21): " + [v.constructor.name]);
  };
};
var snapshotOf = function(result) {
  var legacy = function() {
    var v = lookup("rateLimits")(result);
    if (v instanceof Just) {
      return bind6(parse(compact(v.value0)))(decObj("rateLimits"));
    }
    if (v instanceof Nothing) {
      return new Left("the answer has no rate limits");
    }
    throw new Error("Failed pattern match at ADW.Route (line 277, column 12 - line 279, column 52): " + [v.constructor.name]);
  }();
  var v = lookup("rateLimitsByLimitId")(result);
  if (v instanceof Just) {
    var v1 = bind6(parse(compact(v.value0)))(decObj("rateLimitsByLimitId"));
    if (v1 instanceof Left) {
      return new Left("rateLimitsByLimitId: " + v1.value0);
    }
    if (v1 instanceof Right) {
      var v2 = inner("codex")(v1.value0);
      if (v2 instanceof Just) {
        return new Right(v2.value0);
      }
      if (v2 instanceof Nothing) {
        return legacy;
      }
      throw new Error("Failed pattern match at ADW.Route (line 272, column 16 - line 274, column 24): " + [v2.constructor.name]);
    }
    throw new Error("Failed pattern match at ADW.Route (line 270, column 16 - line 274, column 24): " + [v1.constructor.name]);
  }
  if (v instanceof Nothing) {
    return legacy;
  }
  throw new Error("Failed pattern match at ADW.Route (line 269, column 21 - line 275, column 20): " + [v.constructor.name]);
};
var messageOf = function(o) {
  var v = bind15(inner("error")(o))(function(e) {
    return eitherToMaybe3(decStr("message")(e));
  });
  if (v instanceof Just) {
    return v.value0;
  }
  if (v instanceof Nothing) {
    return "no message";
  }
  throw new Error("Failed pattern match at ADW.Route (line 191, column 15 - line 193, column 26): " + [v.constructor.name]);
};
var replyOf = function(wanted) {
  return function(text) {
    var maybeObject = function(line) {
      return eitherToMaybe3(bind6(parse(line))(decObj("a line")));
    };
    var isIt = function(o) {
      return eq3(decInt("id")(o))(new Right(wanted)) && !member("method")(o);
    };
    var v = filter(isIt)(catMaybes(map16(maybeObject)(split(`
`)(text))));
    if (v.length === 1) {
      return new Just(v[0]);
    }
    return Nothing.value;
  };
};
var windowOf = function(now) {
  return function(name) {
    return function(snapshot) {
      var v = inner(name)(snapshot);
      if (v instanceof Nothing) {
        return new Left("the " + (name + " window is not in the answer"));
      }
      if (v instanceof Just) {
        return bind6(either(function(v1) {
          return new Left("the used percent of the " + (name + " window is not a number"));
        })(Right.create)(decNum("usedPercent")(v.value0)))(function(used) {
          return bind6(either(function(v1) {
            return new Left("the " + (name + " window has no reset time that can be read"));
          })(Right.create)(decNum("resetsAt")(v.value0)))(function(resetSeconds) {
            var reset = resetSeconds * 1000;
            var $88 = used < 0 || used > 100;
            if ($88) {
              return new Left("the used percent of the " + (name + (" window is not a percentage: " + show13(used))));
            }
            var $89 = reset <= now;
            if ($89) {
              return new Left("the " + (name + (" window reset at " + (utcStamp(reset) + ", before this reading: the reading is stale; read again"))));
            }
            return new Right({
              name,
              usedPercent: used,
              resetsAt: resetSeconds,
              durationMins: eitherToMaybe3(decNum("windowDurationMins")(v.value0))
            });
          });
        });
      }
      throw new Error("Failed pattern match at ADW.Route (line 282, column 30 - line 291, column 128): " + [v.constructor.name]);
    };
  };
};
var readingOf = function(now) {
  return function(result) {
    return bind6(snapshotOf(result))(function(snapshot) {
      return bind6(windowOf(now)("primary")(snapshot))(function(primary) {
        return bind6(windowOf(now)("secondary")(snapshot))(function(secondary) {
          var reading = {
            windows: [primary, secondary],
            credits: function() {
              var v = inner("credits")(snapshot);
              if (v instanceof Just) {
                return new Just("purchased credits: " + (function() {
                  var $92 = eq13(decBool("hasCredits")(v.value0))(new Right(true));
                  if ($92) {
                    return "some";
                  }
                  return "none";
                }() + function() {
                  var $93 = eq13(decBool("unlimited")(v.value0))(new Right(true));
                  if ($93) {
                    return ", unlimited";
                  }
                  return "";
                }()));
              }
              if (v instanceof Nothing) {
                return Nothing.value;
              }
              throw new Error("Failed pattern match at ADW.Route (line 250, column 18 - line 256, column 29): " + [v.constructor.name]);
            }()
          };
          var usedUp = filter(function(w) {
            return w.usedPercent >= 100;
          })(reading.windows);
          var notAllowed = eq13(decBool("ordinaryUsageAllowed")(result))(new Right(false));
          var $95 = length(usedUp) > 0;
          if ($95) {
            return new Right(new Exhausted(usedUp, reading));
          }
          if (notAllowed) {
            return new Left("the server says ordinary usage is not allowed, and no window reads 100 per cent: that is not a confirmed exhaustion; the job goes nowhere");
          }
          return new Right(new Capacity(reading));
        });
      });
    });
  };
};
var quotaOf = function(now) {
  return function(probe) {
    if (probe.code === 3) {
      return new Unreadable("the Codex app server could not start");
    }
    if (probe.code === 2) {
      return new Unreadable("the Codex app server did not answer in time");
    }
    if (probe.code === 1) {
      return new Unreadable("the Codex app server ended before it answered the question of the quota");
    }
    if (otherwise) {
      var v = replyOf(2)(probe.text);
      if (v instanceof Nothing) {
        return new Unreadable("no answer to the question of the quota is in what the server wrote");
      }
      if (v instanceof Just) {
        if (member("error")(v.value0)) {
          return new Unreadable("the server answered an error (" + (messageOf(v.value0) + ")"));
        }
        if (otherwise) {
          var v1 = inner("result")(v.value0);
          if (v1 instanceof Nothing) {
            return new Unreadable("the answer of the quota has no result");
          }
          if (v1 instanceof Just) {
            return either(Unreadable.create)(identity7)(readingOf(now)(v1.value0));
          }
          throw new Error("Failed pattern match at ADW.Route (line 238, column 24 - line 240, column 77): " + [v1.constructor.name]);
        }
      }
      throw new Error("Failed pattern match at ADW.Route (line 234, column 17 - line 240, column 77): " + [v.constructor.name]);
    }
    throw new Error("Failed pattern match at ADW.Route (line 229, column 1 - line 229, column 36): " + [now.constructor.name, probe.constructor.name]);
  };
};
var codexModelOf = function(text) {
  var v = replyOf(3)(text);
  if (v instanceof Nothing) {
    return new Left("no answer to the question of the configuration is in what the server wrote");
  }
  if (v instanceof Just) {
    if (member("error")(v.value0)) {
      return new Left("the server answered an error on the configuration (" + (messageOf(v.value0) + ")"));
    }
    if (otherwise) {
      var v1 = bind15(inner("result")(v.value0))(inner("config"));
      if (v1 instanceof Nothing) {
        return new Left("the answer of the configuration has no config");
      }
      if (v1 instanceof Just) {
        var v2 = either(function(v3) {
          return "";
        })(identity7)(decStr("model_provider")(v1.value0));
        if (v2 !== "" && v2 !== "openai") {
          return new Left("the effective configuration of Codex names the provider `" + (v2 + "`: the quota of the plan says nothing about it"));
        }
        if (otherwise) {
          var v3 = decStr("model")(v1.value0);
          if (v3 instanceof Right && v3.value0 !== "") {
            return new Right(v3.value0);
          }
          return new Left("the effective configuration of Codex names no model: the ledger could not name the one that answers");
        }
        throw new Error("Failed pattern match at ADW.Route (line 303, column 24 - line 309, column 128): " + [v2.constructor.name]);
      }
      throw new Error("Failed pattern match at ADW.Route (line 301, column 20 - line 309, column 128): " + [v1.constructor.name]);
    }
  }
  throw new Error("Failed pattern match at ADW.Route (line 297, column 21 - line 309, column 128): " + [v.constructor.name]);
};
var autoModel = function(ms) {
  var c = shanghaiOf(ms);
  var peak = isPeak(c);
  return {
    model: function() {
      if (peak) {
        return flash;
      }
      return flagship;
    }(),
    peak,
    clock: c
  };
};
var toGlm = function(now) {
  return function(said) {
    var m = autoModel(now);
    return {
      provider: "glm",
      model: m.model,
      why: said + ("; glm/" + (m.model + (" (" + (peakSaid(m.peak) + (", " + (m.clock.stamp + ")"))))))
    };
  };
};
var choose = function(v) {
  return function(v1) {
    return function(v2) {
      if (v instanceof GlmAuto) {
        return new Right(toGlm(v1)("route glm-auto"));
      }
      if (v instanceof CodexFirst && v2 instanceof Just) {
        var v3 = quotaOf(v1)(v2.value0);
        if (v3 instanceof Unreadable) {
          return new Left("the quota of Codex cannot be read, so no job goes anywhere: " + v3.value0);
        }
        if (v3 instanceof Exhausted) {
          return new Right(toGlm(v1)("route codex-first: Codex is passed over, its included quota used up: " + readingSaid(v3.value1)));
        }
        if (v3 instanceof Capacity) {
          var v4 = codexModelOf(v2.value0.text);
          if (v4 instanceof Left) {
            return new Left("Codex is not dispatched: " + v4.value0);
          }
          if (v4 instanceof Right) {
            return new Right({
              provider: "codex",
              model: v4.value0,
              why: "route codex-first: Codex/" + (v4.value0 + ("; quota read at " + (utcStamp(v1) + (": " + readingSaid(v3.value0)))))
            });
          }
          throw new Error("Failed pattern match at ADW.Route (line 329, column 23 - line 336, column 10): " + [v4.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Route (line 325, column 38 - line 336, column 10): " + [v3.constructor.name]);
      }
      if (v instanceof CodexFirst && v2 instanceof Nothing) {
        return new Left("the quota of Codex was not read");
      }
      throw new Error("Failed pattern match at ADW.Route (line 323, column 1 - line 323, column 68): " + [v.constructor.name, v1.constructor.name, v2.constructor.name]);
    };
  };
};

// output/ADW.Task.Run/index.js
var show11 = /* @__PURE__ */ show(showInt);
var show14 = /* @__PURE__ */ show(showNumber);
var bind7 = /* @__PURE__ */ bind(bindEither);
var pure8 = /* @__PURE__ */ pure(applicativeEither);
var pure13 = /* @__PURE__ */ pure(applicativeEffect);
var notEq5 = /* @__PURE__ */ notEq(/* @__PURE__ */ eqArray(eqString));
var map17 = /* @__PURE__ */ map(functorArray);
var traverse5 = /* @__PURE__ */ traverse(traversableArray)(applicativeEffect);
var sequence4 = /* @__PURE__ */ sequence(traversableArray)(applicativeEither);
var error6 = /* @__PURE__ */ error2(monadEffectEffect);
var append14 = /* @__PURE__ */ append(semigroupArray);
var usagePath = function(ctx) {
  return function(request) {
    return ctx.dir + ("/receipts/" + (request + ".usage.json"));
  };
};
var slotName = function(n) {
  var text = "00000000000" + show11(n);
  return drop3(length3(text) - 8 | 0)(text);
};
var refused2 = function(code) {
  return function(text) {
    return {
      code,
      launches: 0,
      kind: "refused",
      said: [text]
    };
  };
};
var receiptPath2 = function(ctx) {
  return function(request) {
    return ctx.dir + ("/receipts/" + (request + ".json"));
  };
};
var readReceipt = function(text) {
  var creditsOf = function(o) {
    var v = decNum("credits")(o);
    if (v instanceof Left) {
      return new Right(unknownCredits);
    }
    if (v instanceof Right) {
      var $61 = v.value0 >= 0;
      if ($61) {
        return new Right(v.value0);
      }
      return new Left("field `credits`: " + (show14(v.value0) + " is below zero: the receipt is malformed"));
    }
    throw new Error("Failed pattern match at ADW.Task.Run (line 226, column 17 - line 230, column 94): " + [v.constructor.name]);
  };
  var count = function(key) {
    return function(o) {
      var v = decInt(key)(o);
      if (v instanceof Left) {
        return new Right(unknownTokens);
      }
      if (v instanceof Right) {
        var $65 = v.value0 >= 0;
        if ($65) {
          return new Right(v.value0);
        }
        return new Left("field `" + (key + ("`: " + (show11(v.value0) + " is below zero: the receipt is malformed"))));
      }
      throw new Error("Failed pattern match at ADW.Task.Run (line 220, column 17 - line 224, column 100): " + [v.constructor.name]);
    };
  };
  return bind7(bind7(parse(text))(decObj("a receipt")))(function(o) {
    return bind7(decInt("pid")(o))(function(pid) {
      return bind7(decInt("exitCode")(o))(function(exitCode) {
        return bind7(decNum("startedAt")(o))(function(startedAt) {
          return bind7(decNum("endedAt")(o))(function(endedAt) {
            return bind7(function() {
              var $67 = pid > 0;
              if ($67) {
                return new Right(unit);
              }
              return new Left("field `pid`: not a pid");
            }())(function() {
              return bind7(function() {
                var $68 = endedAt >= startedAt;
                if ($68) {
                  return new Right(unit);
                }
                return new Left("the receipt ends before it starts");
              }())(function() {
                var word = function(key) {
                  var v = decStr(key)(o);
                  if (v instanceof Right) {
                    return v.value0;
                  }
                  if (v instanceof Left) {
                    return "";
                  }
                  throw new Error("Failed pattern match at ADW.Task.Run (line 210, column 16 - line 212, column 19): " + [v.constructor.name]);
                };
                return bind7(count("tokens")(o))(function(tokens) {
                  return bind7(count("cached")(o))(function(cached) {
                    return bind7(creditsOf(o))(function(credits) {
                      return pure8({
                        pid,
                        exitCode,
                        startedAt,
                        endedAt,
                        tokens,
                        cached,
                        credits,
                        costSource: word("costSource"),
                        model: word("model")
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
var readPid = function(text) {
  var v = bind7(bind7(parse('{ "pid": ' + (trim(text) + " }")))(decObj("the pid file")))(decInt("pid"));
  if (v instanceof Right) {
    return v.value0;
  }
  if (v instanceof Left) {
    return 0;
  }
  throw new Error("Failed pattern match at ADW.Task.Run (line 234, column 16 - line 236, column 14): " + [v.constructor.name]);
};
var readLedger = function(ctx) {
  var readSlot = function(n) {
    return function __do() {
      var text = readText(ctx.ledgerDir + ("/" + slotName(n)))();
      return decodeLine2(n)(text);
    };
  };
  return function __do() {
    var names = listDir(ctx.ledgerDir)();
    var numbers = function() {
      var $75 = length(names) === 0;
      if ($75) {
        return [];
      }
      return range2(0)(length(names) - 1 | 0);
    }();
    var $76 = notEq5(names)(map17(slotName)(numbers));
    if ($76) {
      return new Left("the ledger has a file that is not the next number: " + joinWith(", ")(names));
    }
    var slots = traverse5(readSlot)(numbers)();
    var decoded = sequence4(slots);
    return bind7(decoded)(foldLines);
  };
};
var record = function(ctx) {
  return function(tries) {
    return function(build) {
      if (tries <= 0) {
        return pure13(new Left("the ledger changed under this worker sixteen times; ask once more"));
      }
      if (otherwise) {
        return function __do() {
          var tE = readLedger(ctx)();
          if (tE instanceof Left) {
            return new Left(tE.value0);
          }
          if (tE instanceof Right) {
            var builtE = build(tE.value0)();
            if (builtE instanceof Left) {
              return new Left(builtE.value0);
            }
            if (builtE instanceof Right) {
              var now = nowMs();
              var l = {
                by: builtE.value0.by,
                cached: builtE.value0.cached,
                calls: builtE.value0.calls,
                costSource: builtE.value0.costSource,
                counted: builtE.value0.counted,
                credits: builtE.value0.credits,
                exitCode: builtE.value0.exitCode,
                how: builtE.value0.how,
                kind: builtE.value0.kind,
                model: builtE.value0.model,
                note: builtE.value0.note,
                provider: builtE.value0.provider,
                question: builtE.value0.question,
                reason: builtE.value0.reason,
                request: builtE.value0.request,
                resource: builtE.value0.resource,
                rkind: builtE.value0.rkind,
                role: builtE.value0.role,
                rule: builtE.value0.rule,
                timeMs: builtE.value0.timeMs,
                tokens: builtE.value0.tokens,
                used: builtE.value0.used,
                seq: tE.value0.seqOf + 1 | 0,
                at: now
              };
              var v = foldFrom(tE.value0)([l]);
              if (v instanceof Left) {
                error6("adw-task: a record was not written: " + v.value0)();
                return new Left(v.value0);
              }
              if (v instanceof Right) {
                var made = createExclusive(ctx.ledgerDir + ("/" + slotName(l.seq)))(encodeLine(l))();
                if (made) {
                  return new Right({
                    task: v.value0,
                    line: l
                  });
                }
                return record(ctx)(tries - 1 | 0)(build)();
              }
              throw new Error("Failed pattern match at ADW.Task.Run (line 155, column 15 - line 162, column 52): " + [v.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Task.Run (line 149, column 11 - line 162, column 52): " + [builtE.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Task.Run (line 145, column 7 - line 162, column 52): " + [tE.constructor.name]);
        };
      }
      throw new Error("Failed pattern match at ADW.Task.Run (line 140, column 1 - line 140, column 119): " + [ctx.constructor.name, tries.constructor.name, build.constructor.name]);
    };
  };
};
var warnAll = function(ctx) {
  return function(warnings) {
    var warn = function(resource) {
      return function __do() {
        var rE = record(ctx)(16)(function(t) {
          return pure13(new Right({
            at: blank2.at,
            by: blank2.by,
            cached: blank2.cached,
            calls: blank2.calls,
            costSource: blank2.costSource,
            counted: blank2.counted,
            credits: blank2.credits,
            exitCode: blank2.exitCode,
            how: blank2.how,
            model: blank2.model,
            note: blank2.note,
            provider: blank2.provider,
            question: blank2.question,
            reason: blank2.reason,
            request: blank2.request,
            rkind: blank2.rkind,
            role: blank2.role,
            rule: blank2.rule,
            timeMs: blank2.timeMs,
            tokens: blank2.tokens,
            used: blank2.used,
            seq: t.seqOf + 1 | 0,
            kind: "warned",
            resource
          }));
        })();
        if (rE instanceof Left) {
          return "";
        }
        if (rE instanceof Right) {
          return "warned: 80 per cent of the " + (resource + " allowance is used");
        }
        throw new Error("Failed pattern match at ADW.Task.Run (line 408, column 9 - line 410, column 87): " + [rE.constructor.name]);
      };
    };
    return traverse5(warn)(warnings);
  };
};
var settleAbandoned = function(ctx) {
  return function(request) {
    return function __do() {
      var tE = readLedger(ctx)();
      if (tE instanceof Left) {
        return refused2(2)(tE.value0);
      }
      if (tE instanceof Right) {
        var v = findAttempt(tE.value0)(request);
        if (v instanceof Just && v.value0.state === "open") {
          var rE = record(ctx)(16)(function(v1) {
            return pure13(new Right({
              at: blank2.at,
              calls: blank2.calls,
              costSource: blank2.costSource,
              counted: blank2.counted,
              model: blank2.model,
              note: blank2.note,
              provider: blank2.provider,
              question: blank2.question,
              reason: blank2.reason,
              resource: blank2.resource,
              rkind: blank2.rkind,
              role: blank2.role,
              rule: blank2.rule,
              seq: blank2.seq,
              used: blank2.used,
              kind: "settled",
              request,
              exitCode: -1 | 0,
              timeMs: v.value0.timeMs,
              tokens: v.value0.tokens,
              cached: unknownTokens,
              credits: unknownCredits,
              how: "abandoned",
              by: "reconciled"
            }));
          })();
          if (rE instanceof Left) {
            return refused2(2)(rE.value0);
          }
          if (rE instanceof Right) {
            return {
              code: 0,
              launches: 0,
              kind: "reconciled",
              said: [request + (" is settled as abandoned: the " + (show11(v.value0.timeMs) + " ms it reserved are charged; nothing was launched"))]
            };
          }
          throw new Error("Failed pattern match at ADW.Task.Run (line 494, column 9 - line 499, column 14): " + [rE.constructor.name]);
        }
        return refused2(2)("no open reservation of `" + (request + "` is there to reconcile"));
      }
      throw new Error("Failed pattern match at ADW.Task.Run (line 488, column 3 - line 500, column 97): " + [tE.constructor.name]);
    };
  };
};
var pidPath = function(ctx) {
  return function(request) {
    return ctx.dir + ("/receipts/" + (request + ".pid"));
  };
};
var paths2 = function(agentsDir) {
  return function(id) {
    return {
      dir: agentsDir + ("/" + (id + "/p2-task")),
      ledgerDir: agentsDir + ("/" + (id + "/p2-task/ledger")),
      statePath: agentsDir + ("/" + (id + "/adw-state.json"))
    };
  };
};
var logPath2 = function(ctx) {
  return function(request) {
    return ctx.dir + ("/receipts/" + (request + ".log"));
  };
};
var knownRequest = function(ctx) {
  return function(rid) {
    return function __do() {
      var tE = readLedger(ctx)();
      if (tE instanceof Right) {
        var v = findAttempt(tE.value0)(rid);
        if (v instanceof Just) {
          return v.value0.state !== "denied";
        }
        if (v instanceof Nothing) {
          return false;
        }
        throw new Error("Failed pattern match at ADW.Task.Run (line 319, column 20 - line 321, column 27): " + [v.constructor.name]);
      }
      if (tE instanceof Left) {
        return false;
      }
      throw new Error("Failed pattern match at ADW.Task.Run (line 318, column 7 - line 322, column 24): " + [tE.constructor.name]);
    };
  };
};
var internal2 = function(text) {
  return {
    code: 3,
    launches: 0,
    kind: "internal",
    said: ["the controller stopped on a state it cannot handle: " + text]
  };
};
var heldAgain = function(rule) {
  return function(reason) {
    return {
      code: 6,
      launches: 0,
      kind: "held",
      said: [rule + (": " + reason), "the task is held: the hold is a record of the ledger; nothing was launched"]
    };
  };
};
var encodeReceipt = function(r) {
  return compact(enc(append14([{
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
  }])(append14(function() {
    var $106 = r.tokens >= 0;
    if ($106) {
      return [{
        k: "tokens",
        v: jInt(r.tokens)
      }];
    }
    return [];
  }())(append14(function() {
    var $107 = r.cached >= 0;
    if ($107) {
      return [{
        k: "cached",
        v: jInt(r.cached)
      }];
    }
    return [];
  }())(append14(function() {
    var $108 = r.credits >= 0;
    if ($108) {
      return [{
        k: "credits",
        v: jNum(r.credits)
      }];
    }
    return [];
  }())(append14(function() {
    var $109 = r.costSource !== "";
    if ($109) {
      return [{
        k: "costSource",
        v: jStr(r.costSource)
      }];
    }
    return [];
  }())(function() {
    var $110 = r.model !== "";
    if ($110) {
      return [{
        k: "model",
        v: jStr(r.model)
      }];
    }
    return [];
  }()))))))) + `
`;
};
var ctxOf2 = function(agentsDir) {
  return function(id) {
    return function __do() {
      var script = thisScript();
      var exec = thisExec();
      var myPid = thisPid();
      var p = paths2(agentsDir)(id);
      return {
        id,
        dir: p.dir,
        ledgerDir: p.ledgerDir,
        statePath: p.statePath,
        script,
        exec,
        myPid
      };
    };
  };
};
var costBy = function(source) {
  if (source === "receipt") {
    return "its receipt";
  }
  if (source === "report") {
    return "a report given by hand";
  }
  return source;
};
var waitAndSettle = function(ctx) {
  return function(request) {
    var hold = function(reason) {
      return record(ctx)(16)(function(t) {
        return pure13(new Right({
          at: blank2.at,
          by: blank2.by,
          cached: blank2.cached,
          calls: blank2.calls,
          costSource: blank2.costSource,
          counted: blank2.counted,
          credits: blank2.credits,
          exitCode: blank2.exitCode,
          how: blank2.how,
          model: blank2.model,
          note: blank2.note,
          provider: blank2.provider,
          question: blank2.question,
          resource: blank2.resource,
          rkind: blank2.rkind,
          role: blank2.role,
          timeMs: blank2.timeMs,
          tokens: blank2.tokens,
          used: blank2.used,
          seq: t.seqOf + 1 | 0,
          kind: "held",
          request,
          rule: "unknown-outcome",
          reason
        }));
      });
    };
    var settle = function __do() {
      var text = readText(receiptPath2(ctx)(request))();
      var v = readReceipt(text);
      if (v instanceof Left) {
        hold("the receipt of " + (request + (" cannot be read (" + (v.value0 + ")"))))();
        return {
          code: 6,
          launches: 0,
          kind: "held",
          said: ["the receipt cannot be read: " + v.value0]
        };
      }
      if (v instanceof Right) {
        var timeMs = round2(v.value0.endedAt - v.value0.startedAt);
        var rE = record(ctx)(16)(function(t) {
          return pure13(new Right({
            at: blank2.at,
            by: blank2.by,
            calls: blank2.calls,
            counted: blank2.counted,
            note: blank2.note,
            provider: blank2.provider,
            question: blank2.question,
            reason: blank2.reason,
            resource: blank2.resource,
            rkind: blank2.rkind,
            role: blank2.role,
            rule: blank2.rule,
            used: blank2.used,
            seq: t.seqOf + 1 | 0,
            kind: "settled",
            request,
            exitCode: v.value0.exitCode,
            timeMs,
            tokens: v.value0.tokens,
            cached: v.value0.cached,
            credits: v.value0.credits,
            costSource: v.value0.costSource,
            model: v.value0.model,
            how: "receipt"
          }));
        })();
        if (rE instanceof Left) {
          hold("the receipt of " + (request + (" was refused by the ledger (" + (rE.value0 + ")"))))();
          return {
            code: 6,
            launches: 0,
            kind: "held",
            said: ["the receipt of " + (request + (" cannot be settled: " + rE.value0)), "the reservation stays open; reconcile it (task reconcile --request " + (request + ")")]
          };
        }
        if (rE instanceof Right) {
          return {
            code: function() {
              var $116 = v.value0.exitCode === 0;
              if ($116) {
                return 0;
              }
              return 1;
            }(),
            launches: 0,
            kind: "settled",
            said: [request + (" ended with exit code " + (show11(v.value0.exitCode) + (" after " + (show11(timeMs) + (" ms; " + (function() {
              var $117 = v.value0.tokens === unknownTokens;
              if ($117) {
                return "its tokens are unknown (it reported none)";
              }
              return "it reported " + (show11(v.value0.tokens) + " tokens");
            }() + ("; " + (function() {
              var $118 = v.value0.credits === unknownCredits;
              if ($118) {
                return "its cost is unknown (none was supplied)";
              }
              return "its cost is " + (show14(v.value0.credits) + (" USD, by " + (costBy(v.value0.costSource) + " (the cost of the provider: not a credit of another program)")));
            }() + ("; settled" + function() {
              var $119 = v.value0.exitCode === 0;
              if ($119) {
                return "";
              }
              return "; what the command printed is in " + logPath2(ctx)(request);
            }())))))))))]
          };
        }
        throw new Error("Failed pattern match at ADW.Task.Run (line 452, column 9 - line 477, column 14): " + [rE.constructor.name]);
      }
      throw new Error("Failed pattern match at ADW.Task.Run (line 442, column 5 - line 477, column 14): " + [v.constructor.name]);
    };
    var loop = function(tries) {
      return function __do() {
        var there = pathExists(receiptPath2(ctx)(request))();
        if (there) {
          return settle();
        }
        var started = pathExists(pidPath(ctx)(request))();
        var alive = function() {
          if (started) {
            var text = readText(pidPath(ctx)(request))();
            return pidAlive(readPid(text))();
          }
          return true;
        }();
        var lost = started && (!alive && tries >= 4) || !started && tries >= 40;
        if (lost) {
          hold(request + " is reserved and its child left no receipt: whether it ran is not known")();
          return {
            code: 6,
            launches: 0,
            kind: "held",
            said: ["the reservation of " + (request + (" stays open; reconcile it (task reconcile --request " + (request + ")")))]
          };
        }
        sleepMs(pollMs)();
        return loop(tries + 1 | 0)();
      };
    };
    return loop(0);
  };
};
var childCommand = function(ctx) {
  return function(request) {
    return function(command) {
      return append14([ctx.script, "child", "--receipt", receiptPath2(ctx)(request), "--log", logPath2(ctx)(request), "--usage", usagePath(ctx)(request), "--pid", pidPath(ctx)(request), "--"])(command);
    };
  };
};
var built = function(r) {
  return function(t) {
    return function(decision) {
      var said = function(text) {
        var $125 = text === "";
        if ($125) {
          return "(not given)";
        }
        return text;
      };
      if (decision instanceof Allow) {
        return {
          at: blank2.at,
          cached: blank2.cached,
          credits: blank2.credits,
          costSource: blank2.costSource,
          exitCode: blank2.exitCode,
          rule: blank2.rule,
          reason: blank2.reason,
          by: blank2.by,
          used: blank2.used,
          counted: blank2.counted,
          how: blank2.how,
          resource: blank2.resource,
          seq: t.seqOf + 1 | 0,
          kind: "reserved",
          request: r.id,
          rkind: r.kind,
          question: function() {
            var $127 = r.kind === "tool";
            if ($127) {
              return r.checked;
            }
            return normalize(r.question);
          }(),
          role: r.role,
          provider: r.provider,
          model: r.model,
          calls: 1,
          timeMs: decision.value1,
          tokens: decision.value2,
          note: function() {
            var $128 = r.kind === "tool" && r.newTool;
            if ($128) {
              return "new-tool";
            }
            return r.note;
          }()
        };
      }
      if (decision instanceof Deny) {
        return {
          at: blank2.at,
          question: blank2.question,
          role: blank2.role,
          provider: blank2.provider,
          model: blank2.model,
          calls: blank2.calls,
          timeMs: blank2.timeMs,
          tokens: blank2.tokens,
          cached: blank2.cached,
          credits: blank2.credits,
          costSource: blank2.costSource,
          exitCode: blank2.exitCode,
          by: blank2.by,
          note: blank2.note,
          used: blank2.used,
          counted: blank2.counted,
          how: blank2.how,
          resource: blank2.resource,
          seq: t.seqOf + 1 | 0,
          kind: "denied",
          request: r.id,
          rkind: r.kind,
          rule: decision.value0,
          reason: decision.value1
        };
      }
      if (decision instanceof Hold2) {
        return {
          at: blank2.at,
          role: blank2.role,
          provider: blank2.provider,
          model: blank2.model,
          calls: blank2.calls,
          timeMs: blank2.timeMs,
          tokens: blank2.tokens,
          cached: blank2.cached,
          credits: blank2.credits,
          costSource: blank2.costSource,
          exitCode: blank2.exitCode,
          by: blank2.by,
          used: blank2.used,
          counted: blank2.counted,
          how: blank2.how,
          resource: blank2.resource,
          seq: t.seqOf + 1 | 0,
          kind: "held",
          request: r.id,
          rkind: r.kind,
          rule: decision.value0,
          reason: decision.value1,
          question: function() {
            var $135 = r.kind === "tool";
            if ($135) {
              return r.checked;
            }
            return normalize(r.question);
          }(),
          note: "findings: " + (said(r.findings) + ("; remaining question: " + (said(r.remaining) + ("; proposed extension: " + said(r.proposal)))))
        };
      }
      throw new Error("Failed pattern match at ADW.Task.Run (line 352, column 22 - line 364, column 146): " + [decision.constructor.name]);
    };
  };
};
var decideAndRecord = function(ctx) {
  return function(tries) {
    return function(request) {
      if (tries <= 0) {
        return pure13(new Left("the ledger changed under this worker sixteen times; ask once more"));
      }
      if (otherwise) {
        return function __do() {
          var tE = readLedger(ctx)();
          if (tE instanceof Left) {
            return new Left(tE.value0);
          }
          if (tE instanceof Right) {
            var v = decide(tE.value0)(request);
            if (v instanceof Hold2 && isJust(tE.value0.held)) {
              return new Right(new Left(heldAgain(v.value0)(v.value1)));
            }
            var now = nowMs();
            var l = function() {
              var v1 = built(request)(tE.value0)(v);
              return {
                by: v1.by,
                cached: v1.cached,
                calls: v1.calls,
                costSource: v1.costSource,
                counted: v1.counted,
                credits: v1.credits,
                exitCode: v1.exitCode,
                how: v1.how,
                kind: v1.kind,
                model: v1.model,
                note: v1.note,
                provider: v1.provider,
                question: v1.question,
                reason: v1.reason,
                request: v1.request,
                resource: v1.resource,
                rkind: v1.rkind,
                role: v1.role,
                rule: v1.rule,
                timeMs: v1.timeMs,
                tokens: v1.tokens,
                used: v1.used,
                seq: tE.value0.seqOf + 1 | 0,
                at: now
              };
            }();
            var v1 = foldFrom(tE.value0)([l]);
            if (v1 instanceof Left) {
              error6("adw-task: a record was not written: " + v1.value0)();
              return new Left(v1.value0);
            }
            if (v1 instanceof Right) {
              var made = createExclusive(ctx.ledgerDir + ("/" + slotName(l.seq)))(encodeLine(l))();
              if (made) {
                return new Right(new Right({
                  task: v1.value0,
                  line: l
                }));
              }
              return decideAndRecord(ctx)(tries - 1 | 0)(request)();
            }
            throw new Error("Failed pattern match at ADW.Task.Run (line 392, column 13 - line 399, column 61): " + [v1.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Task.Run (line 384, column 7 - line 399, column 61): " + [tE.constructor.name]);
        };
      }
      throw new Error("Failed pattern match at ADW.Task.Run (line 379, column 1 - line 379, column 114): " + [ctx.constructor.name, tries.constructor.name, request.constructor.name]);
    };
  };
};
var reserve2 = function(ctx) {
  return function(request) {
    return function(command) {
      return function __do() {
        var rE = decideAndRecord(ctx)(16)(request)();
        if (rE instanceof Left) {
          return refused2(2)(rE.value0);
        }
        if (rE instanceof Right && rE.value0 instanceof Left) {
          return rE.value0.value0;
        }
        if (rE instanceof Right && rE.value0 instanceof Right) {
          if (rE.value0.value0.line.kind === "reserved") {
            var warned = warnAll(ctx)(warningsAfter(rE.value0.value0.task))();
            var cwd = thisCwd();
            var pid = spawnDetached(ctx.exec)(childCommand(ctx)(request.id)(command))(cwd)();
            var out = waitAndSettle(ctx)(request.id)();
            return {
              code: out.code,
              kind: out.kind,
              launches: 1,
              said: append14(["reserved as record " + (show11(rE.value0.value0.line.seq) + (" (" + (show11(rE.value0.value0.line.calls) + (" call, " + (show11(rE.value0.value0.line.timeMs) + (" ms" + (function() {
                var $156 = rE.value0.value0.line.tokens === unknownTokens;
                if ($156) {
                  return "";
                }
                return ", " + (show11(rE.value0.value0.line.tokens) + " tokens");
              }() + ("), then started: the child is pid " + show11(pid)))))))))])(append14(warned)(out.said))
            };
          }
          if (rE.value0.value0.line.kind === "denied") {
            return {
              code: 4,
              launches: 0,
              kind: "denied",
              said: [rE.value0.value0.line.rule + (": " + rE.value0.value0.line.reason), "nothing was launched"]
            };
          }
          if (rE.value0.value0.line.kind === "held") {
            return {
              code: 6,
              launches: 0,
              kind: "held",
              said: [rE.value0.value0.line.rule + (": " + rE.value0.value0.line.reason), "the hold is a record of the ledger; nothing was launched"]
            };
          }
          return internal2("a record of another kind was written: " + rE.value0.value0.line.kind);
        }
        throw new Error("Failed pattern match at ADW.Task.Run (line 328, column 3 - line 348, column 83): " + [rE.constructor.name]);
      };
    };
  };
};
var ask = function(ctx) {
  return function(request) {
    return function(command) {
      return function __do() {
        var known = knownRequest(ctx)(request.id)();
        var $161 = length(command) === 0 && !known;
        if ($161) {
          return refused2(2)("no command after `--`");
        }
        var tE = readLedger(ctx)();
        if (tE instanceof Right && isJust(tE.value0.held)) {
          var v = decide(tE.value0)(request);
          if (v instanceof Hold2) {
            return {
              code: 6,
              launches: 0,
              kind: "held",
              said: [v.value0 + (": " + v.value1), "the task is held: the hold is a record of the ledger; nothing was launched"]
            };
          }
          return reserve2(ctx)(request)(command)();
        }
        return reserve2(ctx)(request)(command)();
      };
    };
  };
};
var dispatch = function(ctx) {
  return function(request) {
    return function(shadow) {
      return function(command) {
        var tokensSaid = function(tokens) {
          var $167 = tokens === unknownTokens;
          if ($167) {
            return "";
          }
          return " and " + (show11(tokens) + " tokens");
        };
        var shadowSaid = function(v) {
          if (v instanceof Allow) {
            return "ALLOWED: it would reserve " + (show11(v.value1) + (" ms" + (tokensSaid(v.value2) + function() {
              var $169 = length(v.value3) === 0;
              if ($169) {
                return "";
              }
              return "; it would warn: 80 per cent of the " + (joinWith(", ")(v.value3) + " allowance");
            }())));
          }
          if (v instanceof Deny) {
            return "DENIED (" + (v.value0 + ("): " + v.value1));
          }
          if (v instanceof Hold2) {
            return "HELD (" + (v.value0 + ("): " + v.value1));
          }
          throw new Error("Failed pattern match at ADW.Task.Run (line 286, column 3 - line 288, column 129): " + [v.constructor.name]);
        };
        var shadowOf = function(t) {
          var d = decide(t)(request);
          return {
            code: 0,
            launches: 0,
            kind: "shadow",
            said: ["the request `" + (request.id + ("` (" + (request.kind + (") would be " + shadowSaid(d))))), function() {
              var v = findAttempt(t)(request.id);
              if (v instanceof Just) {
                return "the ledger knows this request: " + v.value0.state;
              }
              if (v instanceof Nothing) {
                return "the ledger does not know this request";
              }
              throw new Error("Failed pattern match at ADW.Task.Run (line 279, column 13 - line 281, column 65): " + [v.constructor.name]);
            }(), "nothing was written and nothing was started"]
          };
        };
        return function __do() {
          var tE = readLedger(ctx)();
          if (tE instanceof Left) {
            return refused2(2)(tE.value0);
          }
          if (tE instanceof Right) {
            if (shadow) {
              return shadowOf(tE.value0);
            }
            var v = findAttempt(tE.value0)(request.id);
            if (v instanceof Just && v.value0.state === "settled") {
              return {
                code: function() {
                  var $184 = v.value0.exitCode === 0;
                  if ($184) {
                    return 0;
                  }
                  return 1;
                }(),
                launches: 0,
                kind: "settled-before",
                said: ["the request `" + (request.id + ("` was settled already (exit code " + (show11(v.value0.exitCode) + "): a retry launches nothing")))]
              };
            }
            if (v instanceof Just && v.value0.state === "open") {
              var out = waitAndSettle(ctx)(request.id)();
              return {
                code: out.code,
                kind: out.kind,
                launches: out.launches,
                said: append14(["the request `" + (request.id + ("` was reserved already (" + (show11(v.value0.timeMs) + " ms): nothing is launched again")))])(out.said)
              };
            }
            return ask(ctx)(request)(command)();
          }
          throw new Error("Failed pattern match at ADW.Task.Run (line 251, column 3 - line 268, column 37): " + [tE.constructor.name]);
        };
      };
    };
  };
};

// output/ADW.Task.Job/index.js
var append7 = /* @__PURE__ */ append(semigroupArray);
var show15 = /* @__PURE__ */ show(showInt);
var eq14 = /* @__PURE__ */ eq(eqRole);
var bind8 = /* @__PURE__ */ bind(bindEither);
var log4 = /* @__PURE__ */ log3(monadEffectEffect);
var pure9 = /* @__PURE__ */ pure(applicativeEffect);
var error7 = /* @__PURE__ */ error2(monadEffectEffect);
var stageCommand = function(ctx) {
  return function(a) {
    return function(role) {
      return function(selection) {
        return append7([ctx.exec, ctx.script, selection.provider, "--prompt", a.prompt, "--out", a.out, "--cwd", a.cwd, "--model", selection.model])(append7(["--deadline-ms", show15(a.deadlineMs)])(function() {
          var $24 = selection.provider === "glm";
          if ($24) {
            return append7(["--provider", a.glm])(function() {
              var $25 = eq14(role)(Review.value);
              if ($25) {
                return ["--review"];
              }
              return [];
            }());
          }
          return ["--sandbox", sandboxOf(role), "--provider", a.codex];
        }()));
      };
    };
  };
};
var roleName = function(v) {
  if (v instanceof Build) {
    return "build";
  }
  if (v instanceof Review) {
    return "review";
  }
  throw new Error("Failed pattern match at ADW.Task.Job (line 138, column 1 - line 138, column 27): " + [v.constructor.name]);
};
var check2 = function(a) {
  return bind8(routeOf(a.route))(function(route) {
    return bind8(roleOf(a.role))(function(role) {
      var $27 = a.prompt === "" || (a.out === "" || a.cwd === "");
      if ($27) {
        return new Left("no --prompt <file>, --out <new folder> and --cwd <folder>");
      }
      return new Right({
        route,
        role
      });
    });
  });
};
var job = function(ctx) {
  return function(request) {
    return function(a) {
      return function(shadow) {
        var finish = function(r) {
          return function __do() {
            log4(joinWith(`
`)(r.said))();
            return setExitCode(r.code)();
          };
        };
        var decided = function(ok) {
          return function(selectionE) {
            if (selectionE instanceof Left) {
              return finish(function() {
                var v = refused2(2)(selectionE.value0);
                return {
                  code: v.code,
                  kind: v.kind,
                  launches: v.launches,
                  said: [selectionE.value0, "nothing was written and nothing was launched"]
                };
              }());
            }
            if (selectionE instanceof Right) {
              var r = {
                after: request.after,
                checked: request.checked,
                estimateMs: request.estimateMs,
                estimateTokens: request.estimateTokens,
                expect: request.expect,
                findings: request.findings,
                id: request.id,
                newTool: request.newTool,
                proposal: request.proposal,
                question: request.question,
                reason: request.reason,
                remaining: request.remaining,
                scope: request.scope,
                stop: request.stop,
                target: request.target,
                whyBroad: request.whyBroad,
                kind: "delegate",
                role: roleName(ok.role),
                provider: selectionE.value0.provider,
                model: selectionE.value0.model,
                note: selectionE.value0.why
              };
              var command = stageCommand(ctx)(a)(ok.role)(selectionE.value0);
              return function __do() {
                var out = dispatch(ctx)(r)(shadow)(command)();
                return finish({
                  code: out.code,
                  kind: out.kind,
                  launches: out.launches,
                  said: cons(selectionE.value0.why)(out.said)
                })();
              };
            }
            throw new Error("Failed pattern match at ADW.Task.Job (line 113, column 27 - line 129, column 53): " + [selectionE.constructor.name]);
          };
        };
        var clock = function() {
          var $31 = a.nowMs >= 0;
          if ($31) {
            return pure9(a.nowMs);
          }
          return nowMs;
        }();
        var start = function(ok) {
          if (ok.route instanceof GlmAuto) {
            return function __do() {
              var now = clock();
              return decided(ok)(choose(GlmAuto.value)(now)(Nothing.value))();
            };
          }
          if (ok.route instanceof CodexFirst) {
            return askServer(a.codex)(["app-server"])(hello)(rest)(replyIds)(a.quotaDeadlineMs)(function(probe) {
              return function __do() {
                var now = clock();
                return decided(ok)(choose(CodexFirst.value)(now)(new Just(probe)))();
              };
            });
          }
          throw new Error("Failed pattern match at ADW.Task.Job (line 104, column 14 - line 111, column 56): " + [ok.route.constructor.name]);
        };
        var v = check2(a);
        if (v instanceof Left) {
          return function __do() {
            error7("adw-task: " + v.value0)();
            return setExitCode(2)();
          };
        }
        if (v instanceof Right) {
          if (request.id === "") {
            return function __do() {
              error7("adw-task: no --request <id>")();
              return setExitCode(2)();
            };
          }
          if (otherwise) {
            return function __do() {
              var tE = readLedger(ctx)();
              if (tE instanceof Left) {
                return finish(function() {
                  var v1 = refused2(2)(tE.value0);
                  return {
                    code: v1.code,
                    kind: v1.kind,
                    launches: v1.launches,
                    said: ["adw-task: the ledger cannot be read: " + tE.value0]
                  };
                }())();
              }
              if (tE instanceof Right) {
                var v1 = findAttempt(tE.value0)(request.id);
                if (v1 instanceof Just && v1.value0.state !== "denied") {
                  var saidLine = "the request `" + (request.id + ("` is in the ledger already (" + (v1.value0.state + (", " + (v1.value0.provider + ("/" + (v1.value0.model + "): where a job goes is decided for a NEW job only; nothing is selected again")))))));
                  if (shadow) {
                    return finish({
                      code: 0,
                      launches: 0,
                      kind: "shadow",
                      said: [saidLine, "nothing was written and nothing was started"]
                    })();
                  }
                  var out = dispatch(ctx)({
                    id: request.id,
                    kind: request.kind,
                    question: request.question,
                    target: request.target,
                    whyBroad: request.whyBroad,
                    after: request.after,
                    reason: request.reason,
                    scope: request.scope,
                    expect: request.expect,
                    stop: request.stop,
                    checked: request.checked,
                    newTool: request.newTool,
                    estimateMs: request.estimateMs,
                    estimateTokens: request.estimateTokens,
                    role: request.role,
                    note: request.note,
                    findings: request.findings,
                    remaining: request.remaining,
                    proposal: request.proposal,
                    provider: v1.value0.provider,
                    model: v1.value0.model
                  })(false)([])();
                  return finish({
                    code: out.code,
                    kind: out.kind,
                    launches: out.launches,
                    said: cons(saidLine)(out.said)
                  })();
                }
                return start(v.value0)();
              }
              throw new Error("Failed pattern match at ADW.Task.Job (line 72, column 9 - line 93, column 26): " + [tE.constructor.name]);
            };
          }
        }
        throw new Error("Failed pattern match at ADW.Task.Job (line 62, column 28 - line 93, column 26): " + [v.constructor.name]);
      };
    };
  };
};

// output/ADW.Task.CLI/index.js
var log5 = /* @__PURE__ */ log3(monadEffectEffect);
var map18 = /* @__PURE__ */ map(functorArray);
var show16 = /* @__PURE__ */ show(showInt);
var pure10 = /* @__PURE__ */ pure(applicativeEffect);
var error8 = /* @__PURE__ */ error2(monadEffectEffect);
var elem9 = /* @__PURE__ */ elem2(eqString);
var append15 = /* @__PURE__ */ append(semigroupArray);
var show17 = /* @__PURE__ */ show(showNumber);
var map19 = /* @__PURE__ */ map(functorMaybe);
var nub4 = /* @__PURE__ */ nub(ordString);
var bind16 = /* @__PURE__ */ bind(bindEither);
var valueFlags = ["--id", "--agents-dir", "--request", "--kind", "--question", "--target", "--why-broad", "--reason", "--scope", "--expect", "--stop", "--checked", "--after", "--gap", "--estimate-ms", "--estimate-tokens", "--role", "--provider", "--model", "--findings", "--remaining", "--proposal", "--calls", "--time-ms", "--tokens", "--by", "--used", "--note", "--route", "--prompt", "--out", "--cwd", "--deadline-ms", "--quota-deadline-ms", "--now-ms", "--codex", "--glm", "--input", "--output", "--cached", "--credits-milli"];
var usage = /* @__PURE__ */ function() {
  return `usage: bun adws/engine/bundle/adw-gate.js task <open|ask|status|extend|approve|outcome|report|reconcile|shadow> --id <id> [options]
` + (`  The controls of exploration of one task (RFC-056 \xA74.1), opt-in. A request is launched only after
` + (`  its reservation is a record of the ledger of the task (agents/<id>/p2-task/ledger/).
` + (`    open      --calls <n> --time-ms <n> [--tokens <n>] [--by <who>]      the allowances of the task
` + (`    ask       --request <id> --kind <kind> [the fields of the kind] [--estimate-ms <n> --estimate-tokens <n>]
` + (`              [--role <role> --provider <p> --model <m>] -- <command\u2026>
` + (`    status    [--json]
` + (`    extend    --by <who> [--calls <n>] [--time-ms <n>] [--tokens <n>] --reason <why>   at most twice the opening allowance
` + (`    approve   --request <id> --gap <the gap as the request names it> --by <who>   a new tool, before its launch
` + (`    outcome   --request <id> --used <used|unused|unknown>              whether a delegation's result was used
` + (`    report    --request <id> --input <n> --output <n> [--cached <n>] [--credits-milli <n>]   usage the receipt did not
` + (`              carry; counted once. The tokens must be given (an explicit 0 reports zero)
` + (`    reconcile --request <id>                                            an open reservation nobody can settle: charged as abandoned
` + ("    shadow    the flags of `ask`: the decision only; nothing is written or started\n" + (`  Kinds of request: search (--question --target); read (besides: --why-broad, and --after <a search of
` + (`  this task that ended>); delegate (besides:
` + (`  --reason --scope --expect --stop); tool (--checked <the existing option tried> [--new-tool]); check.
` + (`  The command may report its tokens: it writes { inputTokens, outputTokens, cachedTokens } to the file
` + (`  named by ADW_TASK_USAGE. Roles: build | explore | monitor | review | correct.
` + "  Exit: 0 done, 1 the command failed, 2 refused, 3 stopped, 4 denied, 6 held."))))))))))))))))));
}();
var say = function(r) {
  return function __do() {
    log5(joinWith(`
`)(map18(function(s) {
      return "- " + s;
    })(r.said)))();
    return log5("exit " + (show16(r.code) + (" (" + (r.kind + ("); launches by this invocation: " + show16(r.launches))))))();
  };
};
var plain = function(ctx) {
  return function(sub) {
    return function(fill) {
      return function __do() {
        var rE = record(ctx)(16)(function(t) {
          return pure10(new Right(fill({
            at: blank2.at,
            request: blank2.request,
            rkind: blank2.rkind,
            question: blank2.question,
            role: blank2.role,
            provider: blank2.provider,
            model: blank2.model,
            calls: blank2.calls,
            timeMs: blank2.timeMs,
            tokens: blank2.tokens,
            cached: blank2.cached,
            credits: blank2.credits,
            costSource: blank2.costSource,
            exitCode: blank2.exitCode,
            rule: blank2.rule,
            reason: blank2.reason,
            by: blank2.by,
            note: blank2.note,
            used: blank2.used,
            counted: blank2.counted,
            how: blank2.how,
            resource: blank2.resource,
            seq: t.seqOf + 1 | 0,
            kind: sub
          })));
        })();
        if (rE instanceof Left) {
          error8("adw-task: refused: " + rE.value0)();
          return setExitCode(2)();
        }
        if (rE instanceof Right) {
          log5("record " + (show16(rE.value0.line.seq) + (" (" + (rE.value0.line.kind + ") is on record; nothing was launched"))))();
          return setExitCode(0)();
        }
        throw new Error("Failed pattern match at ADW.Task.CLI (line 245, column 3 - line 251, column 20): " + [rE.constructor.name]);
      };
    };
  };
};
var nameFlags = ["--new-tool", "--json", "--shadow"];
var parse2 = function(words$prime) {
  var go = function($copy_rest) {
    return function($copy_p) {
      var $tco_var_rest = $copy_rest;
      var $tco_done = false;
      var $tco_result;
      function $tco_loop(rest, p) {
        var v = uncons(rest);
        if (v instanceof Nothing) {
          $tco_done = true;
          return new Right(p);
        }
        if (v instanceof Just) {
          var $66 = v.value0.head === "--";
          if ($66) {
            $tco_done = true;
            return new Right({
              flags: p.flags,
              sub: p.sub,
              command: v.value0.tail
            });
          }
          var $67 = elem9(v.value0.head)(valueFlags);
          if ($67) {
            var v1 = uncons(v.value0.tail);
            if (v1 instanceof Just) {
              $tco_var_rest = v1.value0.tail;
              $copy_p = {
                command: p.command,
                sub: p.sub,
                flags: append15(p.flags)([{
                  k: v.value0.head,
                  v: v1.value0.head
                }])
              };
              return;
            }
            if (v1 instanceof Nothing) {
              $tco_done = true;
              return new Left(v.value0.head + " needs a value");
            }
            throw new Error("Failed pattern match at ADW.Task.CLI (line 133, column 41 - line 135, column 51): " + [v1.constructor.name]);
          }
          var $72 = elem9(v.value0.head)(nameFlags);
          if ($72) {
            $tco_var_rest = v.value0.tail;
            $copy_p = {
              command: p.command,
              sub: p.sub,
              flags: append15(p.flags)([{
                k: v.value0.head,
                v: ""
              }])
            };
            return;
          }
          $tco_done = true;
          return new Left("unknown argument `" + (v.value0.head + "`"));
        }
        throw new Error("Failed pattern match at ADW.Task.CLI (line 129, column 15 - line 137, column 54): " + [v.constructor.name]);
      }
      while (!$tco_done) {
        $tco_result = $tco_loop($tco_var_rest, $copy_p);
      }
      return $tco_result;
    };
  };
  var v = uncons(words$prime);
  if (v instanceof Nothing) {
    return new Right({
      sub: "",
      flags: [],
      command: []
    });
  }
  if (v instanceof Just) {
    return go(v.value0.tail)({
      sub: v.value0.head,
      flags: [],
      command: []
    });
  }
  throw new Error("Failed pattern match at ADW.Task.CLI (line 125, column 16 - line 127, column 71): " + [v.constructor.name]);
};
var maybeInt = function(n) {
  var $80 = n === unknownTokens;
  if ($80) {
    return jNull;
  }
  return jInt(n);
};
var groupLines = function(g) {
  return ["  " + (g.role + (", " + (g.provider + (", " + (g.model + (": " + (show16(g.attempts) + (" attempt(s), " + (show16(g.timeMs) + (" ms; tokens charged " + (show16(g.tokensCharged) + (" (reported " + (show16(g.tokensReported) + ("; " + (show16(g.tokensUnknown) + (" attempt(s) not reported, their reservation charged); credits " + (show17(g.creditsKnown) + (" known, " + (show16(g.creditsUnknown) + " unknown")))))))))))))))))))];
};
var groupJson = function(g) {
  return enc([{
    k: "role",
    v: jStr(g.role)
  }, {
    k: "provider",
    v: jStr(g.provider)
  }, {
    k: "model",
    v: jStr(g.model)
  }, {
    k: "attempts",
    v: jInt(g.attempts)
  }, {
    k: "calls",
    v: jInt(g.calls)
  }, {
    k: "timeMs",
    v: jInt(g.timeMs)
  }, {
    k: "tokensCharged",
    v: jInt(g.tokensCharged)
  }, {
    k: "tokensReported",
    v: jInt(g.tokensReported)
  }, {
    k: "tokensUnknown",
    v: jInt(g.tokensUnknown)
  }, {
    k: "creditsKnown",
    v: function() {
      var $81 = g.attempts > 0 && g.creditsUnknown === g.attempts;
      if ($81) {
        return jNull;
      }
      return jNum(g.creditsKnown);
    }()
  }, {
    k: "creditsUnknown",
    v: jInt(g.creditsUnknown)
  }]);
};
var first = function($copy_p) {
  return function($copy_xs) {
    var $tco_var_p = $copy_p;
    var $tco_done = false;
    var $tco_result;
    function $tco_loop(p, xs) {
      var v = uncons(xs);
      if (v instanceof Nothing) {
        $tco_done = true;
        return Nothing.value;
      }
      if (v instanceof Just) {
        var $83 = p(v.value0.head);
        if ($83) {
          $tco_done = true;
          return new Just(v.value0.head);
        }
        $tco_var_p = p;
        $copy_xs = v.value0.tail;
        return;
      }
      throw new Error("Failed pattern match at ADW.Task.CLI (line 211, column 14 - line 215, column 22): " + [v.constructor.name]);
    }
    while (!$tco_done) {
      $tco_result = $tco_loop($tco_var_p, $copy_xs);
    }
    return $tco_result;
  };
};
var givenOf = function(key) {
  return function(flags) {
    return map19(function(v) {
      return v.v;
    })(first(function(x) {
      return x.k === key;
    })(flags));
  };
};
var f = function(key) {
  return function(fallback) {
    return function(flags) {
      return fromMaybe(fallback)(map19(function(v) {
        return v.v;
      })(first(function(x) {
        return x.k === "--" + key;
      })(reverse(flags))));
    };
  };
};
var fi = function(key) {
  return function(fallback) {
    return function(flags) {
      return fromMaybe(fallback)(fromString2(f(key)("")(flags)));
    };
  };
};
var on2 = function(key) {
  return function(flags) {
    var given = length(filter(function(x) {
      return x.k === key;
    })(flags)) > 0;
    return f(key)("")(flags) !== "" || given;
  };
};
var openedWith = function(ctx) {
  return function(flags) {
    var tokens = fi("tokens")(unknownTokens)(flags);
    return function __do() {
      var rE = record(ctx)(1)(function(v) {
        return pure10(new Right({
          at: blank2.at,
          cached: blank2.cached,
          costSource: blank2.costSource,
          counted: blank2.counted,
          credits: blank2.credits,
          exitCode: blank2.exitCode,
          how: blank2.how,
          model: blank2.model,
          note: blank2.note,
          provider: blank2.provider,
          question: blank2.question,
          reason: blank2.reason,
          request: blank2.request,
          resource: blank2.resource,
          rkind: blank2.rkind,
          role: blank2.role,
          rule: blank2.rule,
          used: blank2.used,
          seq: 0,
          kind: "task-opened",
          calls: fi("calls")(-1 | 0)(flags),
          timeMs: fi("time-ms")(-1 | 0)(flags),
          tokens,
          by: f("by")("")(flags)
        }));
      })();
      if (rE instanceof Left) {
        error8("adw-task: the task was not opened: " + rE.value0)();
        return setExitCode(2)();
      }
      if (rE instanceof Right) {
        log5("the task " + (ctx.id + (" is opened: " + (show16(fi("calls")(-1 | 0)(flags)) + (" calls, " + (show16(fi("time-ms")(-1 | 0)(flags)) + (" ms" + function() {
          var $89 = tokens === unknownTokens;
          if ($89) {
            return ", no token allowance (tokens will be unknown unless reported)";
          }
          return ", " + (show16(tokens) + " tokens");
        }())))))))();
        return setExitCode(0)();
      }
      throw new Error("Failed pattern match at ADW.Task.CLI (line 232, column 3 - line 239, column 20): " + [rE.constructor.name]);
    };
  };
};
var requestOf = function(flags) {
  return {
    id: f("request")("")(flags),
    kind: f("kind")("")(flags),
    question: f("question")("")(flags),
    target: f("target")("")(flags),
    whyBroad: f("why-broad")("")(flags),
    after: f("after")("")(flags),
    reason: f("reason")("")(flags),
    scope: f("scope")("")(flags),
    expect: f("expect")("")(flags),
    stop: f("stop")("")(flags),
    checked: f("checked")("")(flags),
    newTool: on2("--new-tool")(flags),
    estimateMs: fi("estimate-ms")(0)(flags),
    estimateTokens: fi("estimate-tokens")(unknownTokens)(flags),
    role: f("role")("explore")(flags),
    provider: f("provider")("unknown")(flags),
    note: "",
    model: f("model")("unknown")(flags),
    findings: f("findings")("")(flags),
    remaining: f("remaining")("")(flags),
    proposal: f("proposal")("")(flags)
  };
};
var creditSourcesOf = function(t) {
  return nub4(map18(function(v) {
    return v.costSource;
  })(filter(function(a) {
    return a.costSource !== "";
  })(t.attempts)));
};
var countsOf = function(t) {
  var live = function(kind) {
    return length(filter(function(a) {
      return a.rkind === kind && a.state !== "denied";
    })(t.attempts));
  };
  var deleg = function(value) {
    return length(filter(function(a) {
      return a.rkind === "delegate" && (a.state !== "denied" && a.used === value);
    })(t.attempts));
  };
  return {
    open: map18(function(a) {
      return {
        request: a.request,
        timeMs: a.timeMs
      };
    })(filter(function(a) {
      return a.state === "open";
    })(t.attempts)),
    reads: live("read"),
    tools: live("tool"),
    delegations: {
      used: deleg("used"),
      unused: deleg("unused"),
      unknown: deleg("unknown"),
      unsaid: deleg("")
    }
  };
};
var jsonOf = function(t) {
  var u = used(t);
  var c = countsOf(t);
  return enc([{
    k: "tool",
    v: jStr("adw-task")
  }, {
    k: "schema",
    v: jInt(1)
  }, {
    k: "allowance",
    v: enc([{
      k: "calls",
      v: jInt(t.calls)
    }, {
      k: "timeMs",
      v: jInt(t.timeMs)
    }, {
      k: "tokens",
      v: maybeInt(t.tokens)
    }])
  }, {
    k: "used",
    v: enc([{
      k: "calls",
      v: jInt(u.calls)
    }, {
      k: "timeMs",
      v: jInt(u.timeMs)
    }, {
      k: "tokens",
      v: maybeInt(function() {
        var $91 = t.tokens === unknownTokens;
        if ($91) {
          return unknownTokens;
        }
        return u.tokens;
      }())
    }])
  }, {
    k: "openReservations",
    v: jArr(map18(function(a) {
      return enc([{
        k: "request",
        v: jStr(a.request)
      }, {
        k: "timeMs",
        v: jInt(a.timeMs)
      }]);
    })(c.open))
  }, {
    k: "warned",
    v: jArr(map18(jStr)(t.warned))
  }, {
    k: "held",
    v: function() {
      if (t.held instanceof Nothing) {
        return jNull;
      }
      if (t.held instanceof Just) {
        return enc(append15([{
          k: "request",
          v: jStr(t.held.value0.request)
        }, {
          k: "rule",
          v: jStr(t.held.value0.rule)
        }, {
          k: "reason",
          v: jStr(t.held.value0.reason)
        }])(function() {
          var $93 = t.held.value0.gap === "";
          if ($93) {
            return [];
          }
          return [{
            k: "gap",
            v: jStr(t.held.value0.gap)
          }];
        }()));
      }
      throw new Error("Failed pattern match at ADW.Task.CLI (line 437, column 21 - line 443, column 12): " + [t.held.constructor.name]);
    }()
  }, {
    k: "holds",
    v: jInt(t.holds)
  }, {
    k: "extensions",
    v: jInt(t.extensions)
  }, {
    k: "denials",
    v: jArr(map18(function(d) {
      return enc([{
        k: "rule",
        v: jStr(d.rule)
      }, {
        k: "reason",
        v: jStr(d.reason)
      }]);
    })(t.denials))
  }, {
    k: "widenedSearches",
    v: jInt(c.reads)
  }, {
    k: "delegations",
    v: enc([{
      k: "used",
      v: jInt(c.delegations.used)
    }, {
      k: "unused",
      v: jInt(c.delegations.unused)
    }, {
      k: "unknown",
      v: jInt(c.delegations.unknown)
    }, {
      k: "unsaid",
      v: jInt(c.delegations.unsaid)
    }])
  }, {
    k: "toolingExceptions",
    v: jInt(c.tools)
  }, {
    k: "approved",
    v: jArr(map18(function(x) {
      return enc([{
        k: "request",
        v: jStr(x.request)
      }, {
        k: "gap",
        v: jStr(x.gap)
      }]);
    })(t.approved))
  }, {
    k: "usage",
    v: jArr(map18(groupJson)(usageOf(t)))
  }, {
    k: "reportsNotCounted",
    v: jInt(t.reportsNotCounted)
  }, {
    k: "creditSources",
    v: jArr(map18(jStr)(creditSourcesOf(t)))
  }, {
    k: "creditNote",
    v: jStr("the cost of the provider as each source reports it: not a credit of another program")
  }, {
    k: "coverage",
    v: jStr("mediated requests only: what a worker reads or searches inside its own process is not observable")
  }]);
};
var linesOf = function(t) {
  var u = used(t);
  var listed = function(xs) {
    var $95 = length(xs) === 0;
    if ($95) {
      return "none";
    }
    return joinWith(", ")(xs);
  };
  var c = countsOf(t);
  return append15(["the task as its ledger stands it: " + (show16(length(t.attempts)) + (" requests, " + (show16(t.extensions) + (" extension(s), " + function() {
    var $96 = isJust(t.held);
    if ($96) {
      return "HELD";
    }
    return "not held";
  }())))), "allowance: " + (show16(t.calls) + (" calls, " + (show16(t.timeMs) + (" ms" + function() {
    var $97 = t.tokens === unknownTokens;
    if ($97) {
      return ", no token allowance";
    }
    return ", " + (show16(t.tokens) + " tokens");
  }())))), "used (settled and reserved): " + (show16(u.calls) + (" calls, " + (show16(u.timeMs) + (" ms" + function() {
    var $98 = t.tokens === unknownTokens;
    if ($98) {
      return "";
    }
    return ", " + (show16(u.tokens) + " tokens");
  }())))), "open reservations: " + (show16(length(c.open)) + (" (" + (joinWith(", ")(map18(function(a) {
    return a.request + (": " + (show16(a.timeMs) + " ms"));
  })(c.open)) + ")"))), "warned at 80 per cent: " + listed(t.warned), "holds: " + (show16(t.holds) + ("; extensions: " + (show16(t.extensions) + ("; denials: " + show16(length(t.denials)))))), "widened searches (read): " + (show16(c.reads) + ("; delegations: used " + (show16(c.delegations.used) + (", unused " + (show16(c.delegations.unused) + (", unknown " + (show16(c.delegations.unknown) + (", not said " + (show16(c.delegations.unsaid) + ("; tooling exceptions: " + (show16(c.tools) + (", approved " + show16(length(t.approved)))))))))))))), "usage by role, provider and model (mediated requests only; each attempt once):"])(append15(concatMap(groupLines)(usageOf(t)))(append15(["the cost is reported by: " + (listed(creditSourcesOf(t)) + " (the cost of the provider by that source: not a credit of another program)")])(["not observable here: what a worker reads or searches inside its own process; only mediated requests are counted"])));
};
var status = function(ctx) {
  return function(flags) {
    return function __do() {
      var tE = readLedger(ctx)();
      if (tE instanceof Left) {
        error8("adw-task: the ledger cannot be read: " + tE.value0)();
        return setExitCode(2)();
      }
      if (tE instanceof Right) {
        if (!tE.value0.opened) {
          error8("adw-task: the ledger cannot be read: the task is not opened (task open --calls <n> --time-ms <n>)")();
          return setExitCode(2)();
        }
        if (otherwise) {
          (function() {
            var $101 = on2("--json")(flags);
            if ($101) {
              return log5(stringify2(jsonOf(tE.value0)))();
            }
            return log5(joinWith(`
`)(linesOf(tE.value0)))();
          })();
          return setExitCode(0)();
        }
      }
      throw new Error("Failed pattern match at ADW.Task.CLI (line 256, column 3 - line 267, column 24): " + [tE.constructor.name]);
    };
  };
};
var amountLimit = 1073741823;
var amountOf = function(given) {
  var v = fromString2(given);
  if (v instanceof Just && (v.value0 >= 0 && v.value0 <= amountLimit)) {
    return new Just(v.value0);
  }
  return Nothing.value;
};
var milliCredits = function(flags) {
  var v = givenOf("--credits-milli")(flags);
  if (v instanceof Nothing) {
    return new Right(unknownCredits);
  }
  if (v instanceof Just) {
    var v1 = amountOf(v.value0);
    if (v1 instanceof Just) {
      return new Right(toNumber2(v1.value0) / 1000);
    }
    if (v1 instanceof Nothing) {
      return new Left("--credits-milli needs a whole number from 0 to " + (show16(amountLimit) + (", not `" + (v.value0 + "`"))));
    }
    throw new Error("Failed pattern match at ADW.Task.CLI (line 201, column 17 - line 203, column 121): " + [v1.constructor.name]);
  }
  throw new Error("Failed pattern match at ADW.Task.CLI (line 199, column 22 - line 203, column 121): " + [v.constructor.name]);
};
var wholeFlags = function(flags) {
  return function(keys) {
    var go = function($copy_rest) {
      var $tco_done = false;
      var $tco_result;
      function $tco_loop(rest) {
        var v = uncons(rest);
        if (v instanceof Nothing) {
          $tco_done = true;
          return new Right(unit);
        }
        if (v instanceof Just) {
          var v1 = givenOf(v.value0.head)(flags);
          if (v1 instanceof Nothing) {
            $copy_rest = v.value0.tail;
            return;
          }
          if (v1 instanceof Just) {
            var v2 = amountOf(v1.value0);
            if (v2 instanceof Just) {
              $copy_rest = v.value0.tail;
              return;
            }
            if (v2 instanceof Nothing) {
              $tco_done = true;
              return new Left(v.value0.head + (" needs a whole number from 0 to " + (show16(amountLimit) + (", not `" + (v1.value0 + "`")))));
            }
            throw new Error("Failed pattern match at ADW.Task.CLI (line 160, column 21 - line 162, column 118): " + [v2.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Task.CLI (line 158, column 28 - line 162, column 118): " + [v1.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Task.CLI (line 156, column 13 - line 162, column 118): " + [v.constructor.name]);
      }
      while (!$tco_done) {
        $tco_result = $tco_loop($copy_rest);
      }
      return $tco_result;
    };
    return go(keys);
  };
};
var ask2 = function(ctx) {
  return function(flags) {
    return function(command) {
      return function(shadow) {
        var request = requestOf(flags);
        var $117 = f("request")("")(flags) === "";
        if ($117) {
          return function __do() {
            error8("adw-task: no --request <id>")();
            return setExitCode(2)();
          };
        }
        var $118 = !elem9(request.kind)(requestKinds);
        if ($118) {
          return function __do() {
            error8("adw-task: --kind is one of " + joinWith(", ")(requestKinds))();
            return setExitCode(2)();
          };
        }
        var v = wholeFlags(flags)(["--estimate-ms", "--estimate-tokens", "--cached"]);
        if (v instanceof Left) {
          return function __do() {
            error8("adw-task: " + v.value0)();
            return setExitCode(2)();
          };
        }
        if (v instanceof Right) {
          return function __do() {
            var r = dispatch(ctx)(request)(shadow)(command)();
            say(r)();
            return setExitCode(r.code)();
          };
        }
        throw new Error("Failed pattern match at ADW.Task.CLI (line 312, column 8 - line 319, column 25): " + [v.constructor.name]);
      };
    };
  };
};
var job2 = function(ctx) {
  return function(flags) {
    return function(shadow) {
      var request = function() {
        var v = requestOf(flags);
        return {
          after: v.after,
          checked: v.checked,
          estimateMs: v.estimateMs,
          estimateTokens: v.estimateTokens,
          expect: v.expect,
          findings: v.findings,
          id: v.id,
          model: v.model,
          newTool: v.newTool,
          note: v.note,
          proposal: v.proposal,
          provider: v.provider,
          question: v.question,
          reason: v.reason,
          remaining: v.remaining,
          role: v.role,
          scope: v.scope,
          stop: v.stop,
          target: v.target,
          whyBroad: v.whyBroad,
          kind: "delegate"
        };
      }();
      var a = {
        route: f("route")("")(flags),
        role: f("role")("")(flags),
        prompt: f("prompt")("")(flags),
        out: f("out")("")(flags),
        cwd: f("cwd")("")(flags),
        deadlineMs: fi("deadline-ms")(900000)(flags),
        quotaDeadlineMs: fi("quota-deadline-ms")(20000)(flags),
        nowMs: fromMaybe(-1)(fromString(f("now-ms")("")(flags))),
        codex: f("codex")("codex")(flags),
        glm: f("glm")("claude")(flags)
      };
      var $122 = f("request")("")(flags) === "";
      if ($122) {
        return function __do() {
          error8("adw-task: no --request <id>")();
          return setExitCode(2)();
        };
      }
      var v = wholeFlags(flags)(["--estimate-ms", "--estimate-tokens", "--deadline-ms", "--quota-deadline-ms"]);
      if (v instanceof Left) {
        return function __do() {
          error8("adw-task: " + v.value0)();
          return setExitCode(2)();
        };
      }
      if (v instanceof Right) {
        var $125 = f("now-ms")("")(flags) !== "" && a.nowMs < 0;
        if ($125) {
          return function __do() {
            error8("adw-task: --now-ms needs a number of 0 or more (milliseconds since the epoch), not `" + (f("now-ms")("")(flags) + "`"))();
            return setExitCode(2)();
          };
        }
        return job(ctx)(request)(a)(shadow);
      }
      throw new Error("Failed pattern match at ADW.Task.CLI (line 292, column 8 - line 300, column 40): " + [v.constructor.name]);
    };
  };
};
var opened = function(ctx) {
  return function(flags) {
    var v = wholeFlags(flags)(["--calls", "--time-ms", "--tokens"]);
    if (v instanceof Left) {
      return function __do() {
        error8("adw-task: " + v.value0)();
        return setExitCode(2)();
      };
    }
    if (v instanceof Right) {
      return openedWith(ctx)(flags);
    }
    throw new Error("Failed pattern match at ADW.Task.CLI (line 220, column 20 - line 224, column 34): " + [v.constructor.name]);
  };
};
var amount = function(key) {
  return function(required) {
    return function(flags) {
      var v = givenOf(key)(flags);
      if (v instanceof Nothing) {
        if (required) {
          return new Left(key + " is missing: a report names its tokens (--input <n> --output <n>); an explicit 0 is a report of zero");
        }
        return new Right(unknownTokens);
      }
      if (v instanceof Just) {
        var v1 = amountOf(v.value0);
        if (v1 instanceof Just) {
          return new Right(v1.value0);
        }
        if (v1 instanceof Nothing) {
          return new Left(key + (" needs a whole number from 0 to " + (show16(amountLimit) + (", not `" + (v.value0 + "`")))));
        }
        throw new Error("Failed pattern match at ADW.Task.CLI (line 194, column 17 - line 196, column 113): " + [v1.constructor.name]);
      }
      throw new Error("Failed pattern match at ADW.Task.CLI (line 190, column 29 - line 196, column 113): " + [v.constructor.name]);
    };
  };
};
var reportOf = function(flags) {
  return bind16(amount("--input")(true)(flags))(function(input) {
    return bind16(amount("--output")(true)(flags))(function(output) {
      return bind16(amount("--cached")(false)(flags))(function(cached) {
        return bind16(milliCredits(flags))(function(milli) {
          var total = input + output | 0;
          return new Right(function(b) {
            return {
              at: b.at,
              calls: b.calls,
              costSource: b.costSource,
              exitCode: b.exitCode,
              kind: b.kind,
              model: b.model,
              provider: b.provider,
              question: b.question,
              reason: b.reason,
              resource: b.resource,
              rkind: b.rkind,
              role: b.role,
              rule: b.rule,
              seq: b.seq,
              timeMs: b.timeMs,
              used: b.used,
              request: f("request")("")(flags),
              tokens: total,
              cached,
              credits: milli,
              counted: true,
              how: "reported",
              by: f("by")("")(flags),
              note: "input " + (show16(input) + (" + output " + show16(output)))
            };
          });
        });
      });
    });
  });
};
var task = function(words$prime) {
  var v = parse2(words$prime);
  if (v instanceof Left) {
    return function __do() {
      error8("adw-task: " + v.value0)();
      error8(usage)();
      return setExitCode(2)();
    };
  }
  if (v instanceof Right) {
    var $137 = v.value0.sub === "";
    if ($137) {
      return function __do() {
        error8(usage)();
        return setExitCode(2)();
      };
    }
    var $138 = f("id")("")(v.value0.flags) === "";
    if ($138) {
      return function __do() {
        error8("adw-task: no --id <workspace id>")();
        return setExitCode(2)();
      };
    }
    return function __do() {
      var ctx = ctxOf2(f("agents-dir")("agents")(v.value0.flags))(f("id")("")(v.value0.flags))();
      if (v.value0.sub === "open") {
        return opened(ctx)(v.value0.flags)();
      }
      if (v.value0.sub === "job") {
        return job2(ctx)(v.value0.flags)(on2("--shadow")(v.value0.flags))();
      }
      if (v.value0.sub === "ask") {
        return ask2(ctx)(v.value0.flags)(v.value0.command)(false)();
      }
      if (v.value0.sub === "shadow") {
        return ask2(ctx)(v.value0.flags)(v.value0.command)(true)();
      }
      if (v.value0.sub === "status") {
        return status(ctx)(v.value0.flags)();
      }
      if (v.value0.sub === "extend") {
        var v1 = wholeFlags(v.value0.flags)(["--calls", "--time-ms", "--tokens"]);
        if (v1 instanceof Left) {
          error8("adw-task: " + v1.value0)();
          return setExitCode(2)();
        }
        if (v1 instanceof Right) {
          return plain(ctx)("extended")(function(b) {
            return {
              seq: b.seq,
              at: b.at,
              kind: b.kind,
              request: b.request,
              rkind: b.rkind,
              question: b.question,
              role: b.role,
              provider: b.provider,
              model: b.model,
              cached: b.cached,
              credits: b.credits,
              costSource: b.costSource,
              exitCode: b.exitCode,
              rule: b.rule,
              note: b.note,
              used: b.used,
              counted: b.counted,
              how: b.how,
              resource: b.resource,
              by: f("by")("")(v.value0.flags),
              calls: fi("calls")(0)(v.value0.flags),
              timeMs: fi("time-ms")(0)(v.value0.flags),
              tokens: fi("tokens")(0)(v.value0.flags),
              reason: f("reason")("")(v.value0.flags)
            };
          })();
        }
        throw new Error("Failed pattern match at ADW.Task.CLI (line 82, column 21 - line 88, column 168): " + [v1.constructor.name]);
      }
      if (v.value0.sub === "approve") {
        return plain(ctx)("approved")(function(b) {
          return {
            seq: b.seq,
            at: b.at,
            kind: b.kind,
            rkind: b.rkind,
            question: b.question,
            role: b.role,
            provider: b.provider,
            model: b.model,
            calls: b.calls,
            timeMs: b.timeMs,
            tokens: b.tokens,
            cached: b.cached,
            credits: b.credits,
            costSource: b.costSource,
            exitCode: b.exitCode,
            rule: b.rule,
            reason: b.reason,
            used: b.used,
            counted: b.counted,
            how: b.how,
            resource: b.resource,
            request: f("request")("")(v.value0.flags),
            note: f("gap")("")(v.value0.flags),
            by: f("by")("")(v.value0.flags)
          };
        })();
      }
      if (v.value0.sub === "outcome") {
        return plain(ctx)("delegation")(function(b) {
          return {
            seq: b.seq,
            at: b.at,
            kind: b.kind,
            rkind: b.rkind,
            question: b.question,
            role: b.role,
            provider: b.provider,
            model: b.model,
            calls: b.calls,
            timeMs: b.timeMs,
            tokens: b.tokens,
            cached: b.cached,
            credits: b.credits,
            costSource: b.costSource,
            exitCode: b.exitCode,
            rule: b.rule,
            reason: b.reason,
            by: b.by,
            counted: b.counted,
            how: b.how,
            resource: b.resource,
            request: f("request")("")(v.value0.flags),
            used: f("used")("")(v.value0.flags),
            note: f("note")("")(v.value0.flags)
          };
        })();
      }
      if (v.value0.sub === "report") {
        var v1 = reportOf(v.value0.flags);
        if (v1 instanceof Left) {
          error8("adw-task: " + v1.value0)();
          return setExitCode(2)();
        }
        if (v1 instanceof Right) {
          var $145 = f("request")("")(v.value0.flags) === "";
          if ($145) {
            error8("adw-task: no --request <id>")();
            return setExitCode(2)();
          }
          return plain(ctx)("reported")(v1.value0)();
        }
        throw new Error("Failed pattern match at ADW.Task.CLI (line 91, column 21 - line 99, column 43): " + [v1.constructor.name]);
      }
      if (v.value0.sub === "reconcile") {
        var r = settleAbandoned(ctx)(f("request")("")(v.value0.flags))();
        say(r)();
        return setExitCode(r.code)();
      }
      error8("adw-task: unknown task command `" + (v.value0.sub + "`"))();
      return setExitCode(2)();
    };
  }
  throw new Error("Failed pattern match at ADW.Task.CLI (line 62, column 15 - line 106, column 24): " + [v.constructor.name]);
};

// output/ADW.Args/index.js
var map20 = /* @__PURE__ */ map(functorArray);
var error9 = /* @__PURE__ */ error2(monadEffectEffect);
var elem10 = /* @__PURE__ */ elem2(eqString);
var append16 = /* @__PURE__ */ append(semigroupArray);
var valuesOf = function(key) {
  return function(flags) {
    return map20(function(v) {
      return v.v;
    })(filter(function(f) {
      return f.k === key;
    })(flags));
  };
};
var valueOf = function(key) {
  return function(fallback) {
    return function(flags) {
      return fromMaybe(fallback)(last(map20(function(v) {
        return v.v;
      })(filter(function(f) {
        return f.k === key;
      })(flags))));
    };
  };
};
var refuseWith = function(tool) {
  return function(why) {
    return function __do() {
      error9(tool + (": " + why))();
      return setExitCode(2)();
    };
  };
};
var parse3 = function(valueFlags) {
  var go = function($copy_acc) {
    return function($copy_rest) {
      var $tco_var_acc = $copy_acc;
      var $tco_done = false;
      var $tco_result;
      function $tco_loop(acc, rest) {
        var v = uncons(rest);
        if (v instanceof Nothing) {
          $tco_done = true;
          return new Right(acc);
        }
        if (v instanceof Just) {
          var v1 = uncons(v.value0.tail);
          if (v1 instanceof Just && elem10(v.value0.head)(valueFlags)) {
            $tco_var_acc = append16(acc)([{
              k: v.value0.head,
              v: v1.value0.head
            }]);
            $copy_rest = v1.value0.tail;
            return;
          }
          var $19 = v.value0.head === "--json";
          if ($19) {
            $tco_var_acc = append16(acc)([{
              k: "--json",
              v: ""
            }]);
            $copy_rest = v.value0.tail;
            return;
          }
          var $20 = elem10(v.value0.head)(valueFlags);
          if ($20) {
            $tco_done = true;
            return new Left(v.value0.head + " needs a value");
          }
          $tco_done = true;
          return new Left("unknown argument `" + (v.value0.head + "`"));
        }
        throw new Error("Failed pattern match at ADW.Args (line 30, column 17 - line 38, column 56): " + [v.constructor.name]);
      }
      while (!$tco_done) {
        $tco_result = $tco_loop($tco_var_acc, $copy_rest);
      }
      return $tco_result;
    };
  };
  return go([]);
};
var on3 = function(name) {
  return function(flags) {
    return elem10(name)(map20(function(v) {
      return v.k;
    })(flags));
  };
};
var givenOrNothing = function(v) {
  if (v === "") {
    return Nothing.value;
  }
  return new Just(v);
};

// output/ADW.Workspace/index.js
var elem11 = /* @__PURE__ */ elem2(eqString);
var map21 = /* @__PURE__ */ map(functorArray);
var bind9 = /* @__PURE__ */ bind(bindEither);
var lmap2 = /* @__PURE__ */ lmap(bifunctorEither);
var pure11 = /* @__PURE__ */ pure(applicativeEither);
var pure14 = /* @__PURE__ */ pure(applicativeEffect);
var map110 = /* @__PURE__ */ map(functorEffect);
var map25 = /* @__PURE__ */ map(functorEither);
var traverse6 = /* @__PURE__ */ traverse(traversableArray);
var traverse1 = /* @__PURE__ */ traverse6(applicativeEffect);
var sequence5 = /* @__PURE__ */ sequence(traversableArray)(applicativeEither);
var append17 = /* @__PURE__ */ append(semigroupOrdering);
var compare4 = /* @__PURE__ */ compare(ordNumber);
var compare12 = /* @__PURE__ */ compare(ordInt);
var bind24 = /* @__PURE__ */ bind(bindMaybe);
var traverse22 = /* @__PURE__ */ traverse6(applicativeEither);
var nub5 = /* @__PURE__ */ nub(ordString);
var append22 = /* @__PURE__ */ append(semigroupArray);
var LegacyLayout = /* @__PURE__ */ function() {
  function LegacyLayout() {}
  LegacyLayout.value = new LegacyLayout;
  return LegacyLayout;
}();
var RunLayout = /* @__PURE__ */ function() {
  function RunLayout(value0) {
    this.value0 = value0;
  }
  RunLayout.create = function(value0) {
    return new RunLayout(value0);
  };
  return RunLayout;
}();
var workspaceFile = function(agents) {
  return function(id) {
    return agents + ("/" + (id + "/workspace.json"));
  };
};
var safeName = function(text) {
  return text !== "" && (text !== "." && (text !== ".." && (!contains("/")(text) && (!contains("\\")(text) && !contains("\x00")(text)))));
};
var runsDir = function(agents) {
  return function(id) {
    return agents + ("/" + (id + "/runs"));
  };
};
var runDir = function(agents) {
  return function(id) {
    return function(run) {
      return runsDir(agents)(id) + ("/" + run);
    };
  };
};
var runFile = function(agents) {
  return function(id) {
    return function(run) {
      return runDir(agents)(id)(run) + "/run.json";
    };
  };
};
var stagesDir = function(agents) {
  return function(id) {
    return function(run) {
      return runDir(agents)(id)(run) + "/stages";
    };
  };
};
var relationshipsFile = function(agents) {
  return function(id) {
    return agents + ("/" + (id + "/relationships.json"));
  };
};
var newIdLength = 8;
var legacyIdLength = 10;
var kindOfPath = function(path) {
  var name = fromMaybe(path)(last(split("/")(path)));
  var word = fromMaybe("")(head(split("-")(name)));
  var kinds = [{
    word: "RFC",
    kind: "rfc"
  }, {
    word: "ADR",
    kind: "adr"
  }, {
    word: "SPEC",
    kind: "spec"
  }, {
    word: "BUG",
    kind: "bug"
  }, {
    word: "CHORE",
    kind: "chore"
  }];
  var kindOf = function(k) {
    var $47 = k.word === word;
    if ($47) {
      return new Just(k.kind);
    }
    return Nothing.value;
  };
  return fromMaybe("document")(head(mapMaybe(kindOf)(kinds)));
};
var isLegacyId = function(text) {
  var crockford = split("")("0123456789ABCDEFGHJKMNPQRSTVWXYZ");
  return length3(text) === legacyIdLength && all2(function(c) {
    return elem11(c)(crockford);
  })(split("")(text));
};
var isHexOf = function(n) {
  return function(text) {
    var hexDigits = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "a", "b", "c", "d", "e", "f"];
    return length3(text) === n && all2(function(c) {
      return elem11(c)(hexDigits);
    })(split("")(text));
  };
};
var encodeWorkspace = function(w) {
  return stringify2(enc([{
    k: "schema",
    v: jInt(1)
  }, {
    k: "id",
    v: jStr(w.id)
  }, {
    k: "createdAt",
    v: jStr(w.createdAt)
  }, {
    k: "createdAtMs",
    v: jNum(w.createdAtMs)
  }, {
    k: "description",
    v: jStr(w.description)
  }, {
    k: "repository",
    v: jStr(w.repository)
  }, {
    k: "issues",
    v: jArr(map21(jStr)(w.issues))
  }]));
};
var encodeRun = function(r) {
  return stringify2(enc([{
    k: "schema",
    v: jInt(1)
  }, {
    k: "id",
    v: jStr(r.id)
  }, {
    k: "workspace",
    v: jStr(r.workspace)
  }, {
    k: "createdAt",
    v: jStr(r.createdAt)
  }, {
    k: "createdAtMs",
    v: jNum(r.createdAtMs)
  }, {
    k: "sequence",
    v: jInt(r.sequence)
  }, {
    k: "description",
    v: jStr(r.description)
  }]));
};
var encodeArtifact = function(a) {
  return enc([{
    k: "path",
    v: jStr(a.path)
  }, {
    k: "kind",
    v: jStr(a.kind)
  }, {
    k: "origin",
    v: jBool(a.origin)
  }, {
    k: "registeredAt",
    v: jStr(a.registeredAt)
  }]);
};
var encodeRelationships = function(r) {
  return stringify2(enc([{
    k: "schema",
    v: jInt(1)
  }, {
    k: "parents",
    v: jArr(map21(jStr)(r.parents))
  }, {
    k: "children",
    v: jArr(map21(jStr)(r.children))
  }, {
    k: "related",
    v: jArr(map21(jStr)(r.related))
  }, {
    k: "artifacts",
    v: jArr(map21(encodeArtifact)(r.artifacts))
  }]));
};
var writeRelationships = function(agents) {
  return function(id) {
    return function(r) {
      return writeAtomic(relationshipsFile(agents)(id))(encodeRelationships(r));
    };
  };
};
var emptyRelationships = {
  parents: [],
  children: [],
  related: [],
  artifacts: []
};
var decodeWorkspace = function(text) {
  return bind9(bind9(lmap2(function(v) {
    return "workspace.json: " + v;
  })(parse(text)))(decObj("workspace.json")))(function(o) {
    return bind9(decInt("schema")(o))(function(schema) {
      return bind9(note("workspace.json: the schema is not 1")(function() {
        var $48 = schema === 1;
        if ($48) {
          return new Just(unit);
        }
        return Nothing.value;
      }()))(function() {
        return bind9(decStr("id")(o))(function(id) {
          return bind9(decStr("createdAt")(o))(function(createdAt) {
            return bind9(decNum("createdAtMs")(o))(function(createdAtMs) {
              return bind9(decStr("description")(o))(function(description) {
                return bind9(decStr("repository")(o))(function(repository) {
                  return bind9(decArrStr("issues")(o))(function(issues) {
                    return pure11({
                      id,
                      createdAt,
                      createdAtMs,
                      description,
                      repository,
                      issues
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
var readWorkspace$prime = function(agents) {
  return function(id) {
    return function __do() {
      var there = pathExists(workspaceFile(agents)(id))();
      var $49 = !there;
      if ($49) {
        return new Left("`" + (id + ("` is not a workspace of the new layout: " + (workspaceFile(agents)(id) + " is not there"))));
      }
      var text = readText(workspaceFile(agents)(id))();
      return bind9(lmap2(function(v) {
        return v + (" (" + (workspaceFile(agents)(id) + ")"));
      })(decodeWorkspace(text)))(function(w) {
        return bind9(note("workspace.json names the workspace `" + (w.id + ("`, in the folder of `" + (id + "`: ambiguous"))))(function() {
          var $50 = w.id === id;
          if ($50) {
            return new Just(unit);
          }
          return Nothing.value;
        }()))(function() {
          return pure11(w);
        });
      });
    };
  };
};
var readWorkspace = function(agents) {
  return function(id) {
    if (!safeName(id)) {
      return pure14(new Left("`" + (id + "` is not a name a workspace can have: no slash, no `..`, never empty")));
    }
    if (otherwise) {
      return readWorkspace$prime(agents)(id);
    }
    throw new Error("Failed pattern match at ADW.Workspace (line 333, column 1 - line 333, column 70): " + [agents.constructor.name, id.constructor.name]);
  };
};
var layoutOf = function(agents) {
  return function(id) {
    if (!safeName(id)) {
      return pure14(new Left("`" + (id + "` is not a name a workspace can have: no slash, no `..`, never empty")));
    }
    if (otherwise) {
      return function __do() {
        var hasWorkspace = pathExists(workspaceFile(agents)(id))();
        if (hasWorkspace) {
          return map110(map25(RunLayout.create))(readWorkspace(agents)(id))();
        }
        var $56 = isHexOf(newIdLength)(id);
        if ($56) {
          return new Left("`" + (id + ("` is shaped like a workspace of the new layout but has no workspace.json: ambiguous. " + "Make it (`ws new`), or give a name that is not eight lowercase hex characters.")));
        }
        return new Right(LegacyLayout.value);
      };
    }
    throw new Error("Failed pattern match at ADW.Workspace (line 386, column 1 - line 386, column 62): " + [agents.constructor.name, id.constructor.name]);
  };
};
var workspaceExists = function(agents) {
  return function(id) {
    if (!safeName(id)) {
      return pure14(new Left("`" + (id + "` is not a name a workspace can have")));
    }
    if (isHexOf(newIdLength)(id)) {
      return function __do() {
        var r = readWorkspace(agents)(id)();
        return map25($$const(true))(r);
      };
    }
    if (isLegacyId(id)) {
      return function __do() {
        var there = pathExists(agents + ("/" + id))();
        if (there) {
          return new Right(false);
        }
        return new Left("`" + (id + "` is not a workspace that is there"));
      };
    }
    if (otherwise) {
      return pure14(new Left("`" + (id + ("` is not the id of a workspace: eight lowercase hex characters, or ten of the old layout " + "(Crockford's alphabet, uppercase: 0-9 A-H J K M N P-T V-Z)"))));
    }
    throw new Error("Failed pattern match at ADW.Workspace (line 402, column 1 - line 402, column 70): " + [agents.constructor.name, id.constructor.name]);
  };
};
var decodeRun = function(text) {
  return bind9(bind9(lmap2(function(v) {
    return "run.json: " + v;
  })(parse(text)))(decObj("run.json")))(function(o) {
    return bind9(decInt("schema")(o))(function(schema) {
      return bind9(note("run.json: the schema is not 1")(function() {
        var $60 = schema === 1;
        if ($60) {
          return new Just(unit);
        }
        return Nothing.value;
      }()))(function() {
        return bind9(decStr("id")(o))(function(id) {
          return bind9(decStr("workspace")(o))(function(workspace) {
            return bind9(decStr("createdAt")(o))(function(createdAt) {
              return bind9(decNum("createdAtMs")(o))(function(createdAtMs) {
                return bind9(decInt("sequence")(o))(function(sequence1) {
                  return bind9(decStr("description")(o))(function(description) {
                    return pure11({
                      id,
                      workspace,
                      createdAt,
                      createdAtMs,
                      sequence: sequence1,
                      description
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
var readRun$prime = function(agents) {
  return function(id) {
    return function(run) {
      return function __do() {
        var there = pathExists(runFile(agents)(id)(run))();
        var $61 = !there;
        if ($61) {
          return new Left("the workspace `" + (id + ("` has no run `" + (run + "`"))));
        }
        var text = readText(runFile(agents)(id)(run))();
        return bind9(lmap2(function(v) {
          return v + (" (" + (runFile(agents)(id)(run) + ")"));
        })(decodeRun(text)))(function(r) {
          return bind9(note("run.json of the run `" + (run + ("` names another workspace (`" + (r.workspace + ("`) or another run (`" + (r.id + "`): ambiguous"))))))(function() {
            var $62 = r.workspace === id && r.id === run;
            if ($62) {
              return new Just(unit);
            }
            return Nothing.value;
          }()))(function() {
            return pure11(r);
          });
        });
      };
    };
  };
};
var readRun = function(agents) {
  return function(id) {
    return function(run) {
      if (!isHexOf(newIdLength)(run)) {
        return pure14(new Left("`" + (run + "` is not the id of a run: eight lowercase hex characters")));
      }
      if (otherwise) {
        return readRun$prime(agents)(id)(run);
      }
      throw new Error("Failed pattern match at ADW.Workspace (line 361, column 1 - line 361, column 68): " + [agents.constructor.name, id.constructor.name, run.constructor.name]);
    };
  };
};
var runsOf = function(agents) {
  return function(id) {
    return function __do() {
      var there = pathExists(runsDir(agents)(id))();
      var $66 = !there;
      if ($66) {
        return new Right([]);
      }
      var names = listDir(runsDir(agents)(id))();
      var candidates = filter(function(n) {
        return safeName(n) && isHexOf(newIdLength)(n);
      })(names);
      var read = traverse1(readRun(agents)(id))(candidates)();
      return bind9(sequence5(read))(function(runs) {
        return pure11(sortBy(function(a) {
          return function(b) {
            return append17(compare4(a.createdAtMs)(b.createdAtMs))(compare12(a.sequence)(b.sequence));
          };
        })(runs));
      });
    };
  };
};
var resolveRun = function(agents) {
  return function(id) {
    return function(given) {
      if (given instanceof Just) {
        if (!isHexOf(newIdLength)(given.value0)) {
          return pure14(new Left("--run is eight lowercase hex characters (not `" + (given.value0 + "`)")));
        }
        if (otherwise) {
          return readRun(agents)(id)(given.value0);
        }
      }
      if (given instanceof Nothing) {
        return function __do() {
          var runsE = runsOf(agents)(id)();
          return bind9(runsE)(function(runs) {
            return note("the workspace `" + (id + ("` has no run: make one (`run new --id " + (id + "`)"))))(last(runs));
          });
        };
      }
      throw new Error("Failed pattern match at ADW.Workspace (line 583, column 30 - line 591, column 107): " + [given.constructor.name]);
    };
  };
};
var decodeArtifact = function(j) {
  return bind9(bind9(parse(compact(j)))(decObj("an artifact")))(function(a) {
    return bind9(decStr("path")(a))(function(path) {
      return bind9(decStr("kind")(a))(function(kind) {
        return bind9(decBool("origin")(a))(function(origin) {
          return bind9(decStr("registeredAt")(a))(function(registeredAt) {
            return pure11({
              path,
              kind,
              origin,
              registeredAt
            });
          });
        });
      });
    });
  });
};
var decodeRelationships = function(text) {
  return bind9(bind9(lmap2(function(v) {
    return "relationships.json: " + v;
  })(parse(text)))(decObj("relationships.json")))(function(o) {
    return bind9(decArrStr("parents")(o))(function(parents) {
      return bind9(decArrStr("children")(o))(function(children) {
        return bind9(decArrStr("related")(o))(function(related) {
          return bind9(note("relationships.json: `artifacts` is missing, or is not an array")(bind24(lookup("artifacts")(o))(toArray)))(function(items) {
            return bind9(traverse22(decodeArtifact)(items))(function(artifacts) {
              return pure11({
                parents,
                children,
                related,
                artifacts
              });
            });
          });
        });
      });
    });
  });
};
var readRelationships = function(agents) {
  return function(id) {
    return function __do() {
      var there = pathExists(relationshipsFile(agents)(id))();
      var $69 = !there;
      if ($69) {
        return new Right(emptyRelationships);
      }
      var text = readText(relationshipsFile(agents)(id))();
      return lmap2(function(v) {
        return v + (" (" + (relationshipsFile(agents)(id) + ")"));
      })(decodeRelationships(text));
    };
  };
};
var linkParent = function(agents) {
  return function(child) {
    return function(parent) {
      if (child === parent) {
        return pure14(new Left("a workspace is not its own parent"));
      }
      if (otherwise) {
        return function __do() {
          var pE = workspaceExists(agents)(parent)();
          if (pE instanceof Left) {
            return new Left(pE.value0);
          }
          if (pE instanceof Right) {
            var cE = readRelationships(agents)(child)();
            var pE$prime = function() {
              if (pE.value0) {
                return readRelationships(agents)(parent)();
              }
              return new Right(emptyRelationships);
            }();
            if (cE instanceof Right && pE$prime instanceof Right) {
              if (elem11(child)(pE$prime.value0.parents)) {
                return new Left("`" + (parent + ("` is a child of `" + (child + "` already: the link would make a cycle"))));
              }
              if (otherwise) {
                writeRelationships(agents)(child)({
                  children: cE.value0.children,
                  related: cE.value0.related,
                  artifacts: cE.value0.artifacts,
                  parents: nub5(append22(cE.value0.parents)([parent]))
                })();
                (function() {
                  if (pE.value0) {
                    return writeRelationships(agents)(parent)({
                      parents: pE$prime.value0.parents,
                      related: pE$prime.value0.related,
                      artifacts: pE$prime.value0.artifacts,
                      children: nub5(append22(pE$prime.value0.children)([child]))
                    })();
                  }
                  return unit;
                })();
                return new Right(unit);
              }
            }
            if (cE instanceof Left) {
              return new Left(cE.value0);
            }
            if (pE$prime instanceof Left) {
              return new Left(pE$prime.value0);
            }
            throw new Error("Failed pattern match at ADW.Workspace (line 448, column 11 - line 456, column 43): " + [cE.constructor.name, pE$prime.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Workspace (line 443, column 7 - line 456, column 43): " + [pE.constructor.name]);
        };
      }
      throw new Error("Failed pattern match at ADW.Workspace (line 438, column 1 - line 438, column 72): " + [agents.constructor.name, child.constructor.name, parent.constructor.name]);
    };
  };
};
var linkRelated = function(agents) {
  return function(one) {
    return function(other) {
      if (one === other) {
        return pure14(new Left("a workspace is not related to itself"));
      }
      if (otherwise) {
        return function __do() {
          var oE = workspaceExists(agents)(other)();
          if (oE instanceof Left) {
            return new Left(oE.value0);
          }
          if (oE instanceof Right && !oE.value0) {
            return new Left("`" + (other + "` is a workspace of the old layout: a link of related workspaces needs workspace.json on both sides (give it as a parent instead)"));
          }
          if (oE instanceof Right && oE.value0) {
            var aE = readRelationships(agents)(one)();
            var bE = readRelationships(agents)(other)();
            if (aE instanceof Right && bE instanceof Right) {
              writeRelationships(agents)(one)({
                parents: aE.value0.parents,
                children: aE.value0.children,
                artifacts: aE.value0.artifacts,
                related: nub5(append22(aE.value0.related)([other]))
              })();
              writeRelationships(agents)(other)({
                parents: bE.value0.parents,
                children: bE.value0.children,
                artifacts: bE.value0.artifacts,
                related: nub5(append22(bE.value0.related)([one]))
              })();
              return new Right(unit);
            }
            if (aE instanceof Left) {
              return new Left(aE.value0);
            }
            if (bE instanceof Left) {
              return new Left(bE.value0);
            }
            throw new Error("Failed pattern match at ADW.Workspace (line 470, column 11 - line 476, column 43): " + [aE.constructor.name, bE.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Workspace (line 464, column 7 - line 476, column 43): " + [oE.constructor.name]);
        };
      }
      throw new Error("Failed pattern match at ADW.Workspace (line 459, column 1 - line 459, column 73): " + [agents.constructor.name, one.constructor.name, other.constructor.name]);
    };
  };
};
var checkedId = function(what) {
  return function __do() {
    var id = randomHex(4)();
    var $97 = isHexOf(newIdLength)(id);
    if ($97) {
      return new Right(id);
    }
    return new Left("the source of ids handed out `" + (id + ("` for a " + (what + "`: not eight lowercase hex characters. Nothing is made."))));
  };
};
var createRun = function(agents) {
  return function(id) {
    return function(description) {
      var takeId = function(tries) {
        return function(sequence1) {
          if (tries <= 0) {
            return pure14(new Left("no free id for a run was found in 16 tries: nothing was made"));
          }
          if (otherwise) {
            return function __do() {
              var checked = checkedId("run")();
              if (checked instanceof Left) {
                return new Left(checked.value0);
              }
              if (checked instanceof Right) {
                makeDirs(runsDir(agents)(id))();
                var made = makeDirExclusive(runDir(agents)(id)(checked.value0))();
                var $102 = !made;
                if ($102) {
                  return takeId(tries - 1 | 0)(sequence1)();
                }
                var now = nowMs();
                var r = {
                  id: checked.value0,
                  workspace: id,
                  createdAt: utcStamp(now),
                  createdAtMs: now,
                  sequence: sequence1,
                  description
                };
                writeAtomic(runFile(agents)(id)(checked.value0))(encodeRun(r))();
                return new Right(r);
              }
              throw new Error("Failed pattern match at ADW.Workspace (line 545, column 9 - line 563, column 29): " + [checked.constructor.name]);
            };
          }
          throw new Error("Failed pattern match at ADW.Workspace (line 540, column 3 - line 540, column 53): " + [tries.constructor.name, sequence1.constructor.name]);
        };
      };
      return function __do() {
        var lE = layoutOf(agents)(id)();
        if (lE instanceof Left) {
          return new Left(lE.value0);
        }
        if (lE instanceof Right && lE.value0 instanceof LegacyLayout) {
          return new Left("`" + (id + "` is a workspace of the old layout: its files are at the root of its folder, and it has no runs"));
        }
        if (lE instanceof Right && lE.value0 instanceof RunLayout) {
          var runsE = runsOf(agents)(id)();
          if (runsE instanceof Left) {
            return new Left(runsE.value0);
          }
          if (runsE instanceof Right) {
            return takeId(16)(length(runsE.value0) + 1 | 0)();
          }
          throw new Error("Failed pattern match at ADW.Workspace (line 536, column 7 - line 538, column 50): " + [runsE.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Workspace (line 531, column 3 - line 538, column 50): " + [lE.constructor.name]);
      };
    };
  };
};
var createWorkspace = function(agents) {
  return function(ask) {
    var takeId = function(tries) {
      if (tries <= 0) {
        return pure14(new Right(Nothing.value));
      }
      if (otherwise) {
        return function __do() {
          var checked = checkedId("workspace")();
          if (checked instanceof Left) {
            return new Left(checked.value0);
          }
          if (checked instanceof Right) {
            makeDirs(agents)();
            var made = makeDirExclusive(agents + ("/" + checked.value0))();
            if (made) {
              return new Right(new Just(checked.value0));
            }
            return takeId(tries - 1 | 0)();
          }
          throw new Error("Failed pattern match at ADW.Workspace (line 519, column 9 - line 524, column 72): " + [checked.constructor.name]);
        };
      }
      throw new Error("Failed pattern match at ADW.Workspace (line 514, column 3 - line 514, column 57): " + [tries.constructor.name]);
    };
    var make = function __do() {
      var taken = takeId(16)();
      if (taken instanceof Left) {
        return new Left(taken.value0);
      }
      if (taken instanceof Right && taken.value0 instanceof Nothing) {
        return new Left("no free id for a workspace was found in 16 tries: nothing was made");
      }
      if (taken instanceof Right && taken.value0 instanceof Just) {
        var now = nowMs();
        var w = {
          id: taken.value0.value0,
          createdAt: utcStamp(now),
          createdAtMs: now,
          description: ask.description,
          repository: ask.repository,
          issues: nub5(ask.issues)
        };
        writeAtomic(workspaceFile(agents)(taken.value0.value0))(encodeWorkspace(w))();
        writeRelationships(agents)(taken.value0.value0)(emptyRelationships)();
        var linked = function() {
          if (ask.parent instanceof Just) {
            return linkParent(agents)(taken.value0.value0)(ask.parent.value0)();
          }
          if (ask.parent instanceof Nothing) {
            return new Right(unit);
          }
          throw new Error("Failed pattern match at ADW.Workspace (line 508, column 19 - line 510, column 39): " + [ask.parent.constructor.name]);
        }();
        return map25($$const(w))(linked);
      }
      throw new Error("Failed pattern match at ADW.Workspace (line 492, column 5 - line 511, column 34): " + [taken.constructor.name]);
    };
    if (ask.parent instanceof Just) {
      return function __do() {
        var okE = workspaceExists(agents)(ask.parent.value0)();
        if (okE instanceof Left) {
          return new Left("--parent: " + okE.value0);
        }
        if (okE instanceof Right) {
          return make();
        }
        throw new Error("Failed pattern match at ADW.Workspace (line 485, column 5 - line 487, column 22): " + [okE.constructor.name]);
      };
    }
    if (ask.parent instanceof Nothing) {
      return make;
    }
    throw new Error("Failed pattern match at ADW.Workspace (line 482, column 30 - line 488, column 18): " + [ask.parent.constructor.name]);
  };
};
var checkRepoPath = function(path) {
  var parts = split("/")(path);
  var $130 = startsWith("/")(path);
  if ($130) {
    return new Left("`" + (path + "` is an absolute path: give the path of the document in the repository"));
  }
  var $131 = contains("\\")(path) || (contains(`
`)(path) || contains("\t")(path));
  if ($131) {
    return new Left("`" + (path + "` has a backslash or a line break in it"));
  }
  var $132 = elem11("..")(parts) || (elem11(".")(parts) || elem11("")(parts));
  if ($132) {
    return new Left("`" + (path + "` has an empty part, a `.` or a `..` in it"));
  }
  var $133 = !endsWith(".md")(path);
  if ($133) {
    return new Left("`" + (path + "` is not a Markdown file"));
  }
  return new Right(unit);
};
var attemptsOf = function(stage) {
  var numberOf = function(name) {
    return fromString2(drop3(8)(name));
  };
  return function __do() {
    var names = listDir(stage)();
    return mapMaybe(numberOf)(filter(function(n) {
      return startsWith("attempt-")(n);
    })(names));
  };
};

// output/ADW.Run/index.js
var traverse7 = /* @__PURE__ */ traverse(traversableArray)(applicativeEffect);
var map26 = /* @__PURE__ */ map(functorEffect);
var compare5 = /* @__PURE__ */ compare(ordString);
var map111 = /* @__PURE__ */ map(functorArray);
var show18 = /* @__PURE__ */ show(showInt);
var log6 = /* @__PURE__ */ log3(monadEffectEffect);
var stagesView = function(stages) {
  return function __do() {
    var names = listDir(stages)();
    var views = traverse7(function(x) {
      return map26(function(numbers) {
        return {
          stage: x,
          attempts: numbers
        };
      })(attemptsOf(stages + ("/" + x)));
    })(names)();
    return sortBy(function(a) {
      return function(b) {
        return compare5(a.stage)(b.stage);
      };
    })(views);
  };
};
var jsonOf2 = function(w) {
  return function(r) {
    return function(views) {
      return enc([{
        k: "workspace",
        v: jStr(w.id)
      }, {
        k: "run",
        v: jStr(r.id)
      }, {
        k: "createdAt",
        v: jStr(r.createdAt)
      }, {
        k: "sequence",
        v: jInt(r.sequence)
      }, {
        k: "stages",
        v: jArr(map111(function(v) {
          return enc([{
            k: "stage",
            v: jStr(v.stage)
          }, {
            k: "attempts",
            v: jArr(map111(jInt)(v.attempts))
          }]);
        })(views))
      }]);
    };
  };
};
var showRun = function(flags) {
  var saidStage = function(v) {
    return v.stage + (" (attempts " + (joinWith(", ")(map111(show18)(v.attempts)) + ")"));
  };
  var saidDescription = function(r) {
    var $13 = r.description === "";
    if ($13) {
      return "(no description)";
    }
    return r.description;
  };
  var id = valueOf("--id")("")(flags);
  var agents = valueOf("--agents-dir")("agents")(flags);
  return function __do() {
    (function() {
      var $14 = id === "";
      if ($14) {
        return refuseWith("adw-run")("no --id <workspace>")();
      }
      return unit;
    })();
    var wE = readWorkspace(agents)(id)();
    if (wE instanceof Left) {
      refuseWith("adw-run")(wE.value0)();
      return setExitCode(1)();
    }
    if (wE instanceof Right) {
      var rE = resolveRun(agents)(id)(givenOrNothing(valueOf("--run")("")(flags)))();
      if (rE instanceof Left) {
        refuseWith("adw-run")(rE.value0)();
        return setExitCode(1)();
      }
      if (rE instanceof Right) {
        var views = stagesView(stagesDir(agents)(id)(rE.value0.id))();
        (function() {
          var $19 = on3("--json")(flags);
          if ($19) {
            return log6(stringify2(jsonOf2(wE.value0)(rE.value0)(views)))();
          }
          log6("the run " + (rE.value0.id + (" of the workspace " + (wE.value0.id + (" (" + (rE.value0.createdAt + (", its run number " + (show18(rE.value0.sequence) + ("): " + saidDescription(rE.value0))))))))))();
          log6("its files: " + (runDir(agents)(id)(rE.value0.id) + "/ (run.json, p2-task/, stages/)"))();
          return log6("stages: " + function() {
            var $20 = $$null(views);
            if ($20) {
              return "(none yet)";
            }
            return joinWith("; ")(map111(saidStage)(views));
          }())();
        })();
        return setExitCode(0)();
      }
      throw new Error("Failed pattern match at ADW.Run (line 57, column 7 - line 68, column 24): " + [rE.constructor.name]);
    }
    throw new Error("Failed pattern match at ADW.Run (line 51, column 3 - line 68, column 24): " + [wE.constructor.name]);
  };
};

// output/ADW.Workspace.CLI/index.js
var pure15 = /* @__PURE__ */ pure(applicativeEffect);
var error10 = /* @__PURE__ */ error2(monadEffectEffect);
var log7 = /* @__PURE__ */ log3(monadEffectEffect);
var map27 = /* @__PURE__ */ map(functorArray);
var map112 = /* @__PURE__ */ map(functorMaybe);
var append18 = /* @__PURE__ */ append(semigroupArray);
var nub6 = /* @__PURE__ */ nub(ordString);
var workspaceOf = function(tool) {
  return function(agents) {
    return function(flags) {
      if (valueOf("--id")("")(flags) === "") {
        return function __do() {
          refuseWith(tool)("no --id <workspace>")();
          return new Left("no --id <workspace>");
        };
      }
      if (otherwise) {
        return function __do() {
          var rE = readWorkspace(agents)(valueOf("--id")("")(flags))();
          if (rE instanceof Left) {
            error10(tool + (": " + rE.value0))();
            setExitCode(1)();
            return new Left(rE.value0);
          }
          if (rE instanceof Right) {
            return new Right(rE.value0);
          }
          throw new Error("Failed pattern match at ADW.Workspace.CLI (line 52, column 7 - line 57, column 34): " + [rE.constructor.name]);
        };
      }
      throw new Error("Failed pattern match at ADW.Workspace.CLI (line 45, column 1 - line 45, column 77): " + [tool.constructor.name, agents.constructor.name, flags.constructor.name]);
    };
  };
};
var showWorkspace = function(flags) {
  var saidArtifact = function(a) {
    return a.path + (" (" + (a.kind + (function() {
      if (a.origin) {
        return ", made by this workspace";
      }
      return "";
    }() + ")")));
  };
  var said = function(xs) {
    var $31 = $$null(xs);
    if ($31) {
      return "(none)";
    }
    return joinWith(", ")(xs);
  };
  var id = valueOf("--id")("")(flags);
  var agents = valueOf("--agents-dir")("agents")(flags);
  return function __do() {
    var wE = workspaceOf("adw-ws")(agents)(flags)();
    if (wE instanceof Left) {
      return unit;
    }
    if (wE instanceof Right) {
      var rE = readRelationships(agents)(id)();
      var runsE = runsOf(agents)(id)();
      if (rE instanceof Right && runsE instanceof Right) {
        (function() {
          var $36 = on3("--json")(flags);
          if ($36) {
            return log7(stringify2(enc([{
              k: "id",
              v: jStr(wE.value0.id)
            }, {
              k: "createdAt",
              v: jStr(wE.value0.createdAt)
            }, {
              k: "description",
              v: jStr(wE.value0.description)
            }, {
              k: "repository",
              v: jStr(wE.value0.repository)
            }, {
              k: "issues",
              v: jArr(map27(jStr)(wE.value0.issues))
            }, {
              k: "parents",
              v: jArr(map27(jStr)(rE.value0.parents))
            }, {
              k: "children",
              v: jArr(map27(jStr)(rE.value0.children))
            }, {
              k: "related",
              v: jArr(map27(jStr)(rE.value0.related))
            }, {
              k: "artifacts",
              v: jArr(map27(encodeArtifact)(rE.value0.artifacts))
            }, {
              k: "runs",
              v: jArr(map27(function(x) {
                return jStr(x.id);
              })(runsE.value0))
            }])))();
          }
          log7("the workspace " + (wE.value0.id + (" (created " + (wE.value0.createdAt + ("): " + wE.value0.description)))))();
          log7("repository: " + function() {
            var $37 = wE.value0.repository === "";
            if ($37) {
              return "(not said)";
            }
            return wE.value0.repository;
          }())();
          log7("known issues: " + said(wE.value0.issues))();
          log7("parents: " + (said(rE.value0.parents) + ("; children: " + (said(rE.value0.children) + ("; related: " + said(rE.value0.related))))))();
          log7("documents: " + said(map27(saidArtifact)(rE.value0.artifacts)))();
          log7("runs, by the time they were made: " + said(map27(function(x) {
            return x.id + (" (" + (x.createdAt + ")"));
          })(runsE.value0)))();
          return log7("the trailer of its commits: ADW-ID: " + wE.value0.id)();
        })();
        return setExitCode(0)();
      }
      if (rE instanceof Left) {
        return refuseWith("adw-ws")(rE.value0)();
      }
      if (runsE instanceof Left) {
        return refuseWith("adw-ws")(runsE.value0)();
      }
      throw new Error("Failed pattern match at ADW.Workspace.CLI (line 105, column 7 - line 134, column 47): " + [rE.constructor.name, runsE.constructor.name]);
    }
    throw new Error("Failed pattern match at ADW.Workspace.CLI (line 100, column 3 - line 134, column 47): " + [wE.constructor.name]);
  };
};
var registerArtifact = function(agents) {
  return function(id) {
    return function(path) {
      return function(kindGiven) {
        var v = checkRepoPath(path);
        if (v instanceof Left) {
          return pure15(new Left(v.value0));
        }
        if (v instanceof Right) {
          return function __do() {
            var rE = readRelationships(agents)(id)();
            if (rE instanceof Left) {
              return new Left(rE.value0);
            }
            if (rE instanceof Right) {
              var now = nowMs();
              var kept = filter(function(a) {
                return a.path === path;
              })(rE.value0.artifacts);
              var entry = {
                path,
                kind: function() {
                  var $47 = kindGiven !== "";
                  if ($47) {
                    return kindGiven;
                  }
                  return kindOfPath(path);
                }(),
                origin: fromMaybe(false)(map112(function(v1) {
                  return v1.origin;
                })(head(kept))),
                registeredAt: fromMaybe(utcStamp(now))(map112(function(v1) {
                  return v1.registeredAt;
                })(head(kept)))
              };
              writeRelationships(agents)(id)({
                parents: rE.value0.parents,
                children: rE.value0.children,
                related: rE.value0.related,
                artifacts: append18(filter(function(a) {
                  return a.path !== path;
                })(rE.value0.artifacts))([entry])
              })();
              return new Right(unit);
            }
            throw new Error("Failed pattern match at ADW.Workspace.CLI (line 200, column 5 - line 214, column 26): " + [rE.constructor.name]);
          };
        }
        throw new Error("Failed pattern match at ADW.Workspace.CLI (line 196, column 45 - line 214, column 26): " + [v.constructor.name]);
      };
    };
  };
};
var relate = function(flags) {
  var related = valueOf("--related")("")(flags);
  var parent = valueOf("--parent")("")(flags);
  var child = valueOf("--child")("")(flags);
  var artifact = valueOf("--artifact")("")(flags);
  var agents = valueOf("--agents-dir")("agents")(flags);
  var v = uncons(filter(function(x) {
    return x !== "";
  })([artifact, parent, child, related]));
  if (v instanceof Nothing) {
    return refuseWith("adw-ws")("give one of --artifact, --parent, --child, --related");
  }
  if (v instanceof Just) {
    if (length(v.value0.tail) > 0) {
      return refuseWith("adw-ws")("one link at a time");
    }
    if (otherwise) {
      return function __do() {
        var wE = workspaceOf("adw-ws")(agents)(flags)();
        if (wE instanceof Left) {
          return unit;
        }
        if (wE instanceof Right) {
          var outE = function() {
            var $53 = artifact !== "";
            if ($53) {
              return registerArtifact(agents)(wE.value0.id)(artifact)(valueOf("--kind")("")(flags))();
            }
            var $54 = parent !== "";
            if ($54) {
              return linkParent(agents)(wE.value0.id)(parent)();
            }
            var $55 = child !== "";
            if ($55) {
              return linkParent(agents)(child)(wE.value0.id)();
            }
            return linkRelated(agents)(wE.value0.id)(related)();
          }();
          if (outE instanceof Left) {
            return refuseWith("adw-ws")(outE.value0)();
          }
          if (outE instanceof Right) {
            log7(function() {
              var $58 = artifact !== "";
              if ($58) {
                return "the document " + (artifact + (" is an artifact of the workspace " + (wE.value0.id + (" (" + (kindOfPath(artifact) + ")")))));
              }
              var $59 = parent !== "";
              if ($59) {
                return "the workspace " + (parent + (" drives the workspace " + wE.value0.id));
              }
              var $60 = child !== "";
              if ($60) {
                return "the workspace " + (wE.value0.id + (" drives the workspace " + child));
              }
              return "the workspaces " + (wE.value0.id + (" and " + (related + " are related")));
            }())();
            return setExitCode(0)();
          }
          throw new Error("Failed pattern match at ADW.Workspace.CLI (line 183, column 15 - line 192, column 32): " + [outE.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Workspace.CLI (line 176, column 11 - line 192, column 32): " + [wE.constructor.name]);
      };
    }
  }
  throw new Error("Failed pattern match at ADW.Workspace.CLI (line 170, column 3 - line 192, column 32): " + [v.constructor.name]);
};
var newWorkspace = function(flags) {
  if (valueOf("--description")("")(flags) === "") {
    return refuseWith("adw-ws")('no --description "<text>"');
  }
  if (otherwise) {
    var agents = valueOf("--agents-dir")("agents")(flags);
    return function __do() {
      var rE = createWorkspace(agents)({
        description: valueOf("--description")("")(flags),
        repository: valueOf("--repository")("")(flags),
        issues: valuesOf("--issue")(flags),
        parent: givenOrNothing(valueOf("--parent")("")(flags))
      })();
      if (rE instanceof Left) {
        return refuseWith("adw-ws")(rE.value0)();
      }
      if (rE instanceof Right) {
        log7("the workspace " + (rE.value0.id + (" is created (" + (rE.value0.createdAt + ("): " + rE.value0.description)))))();
        log7("its files: " + (agents + ("/" + (rE.value0.id + "/ (workspace.json, relationships.json, runs/)"))))();
        log7("to work in it: `run new --id " + (rE.value0.id + ("`, then `task \u2026 --id " + (rE.value0.id + ("`; the trailer of its commits: ADW-ID: " + rE.value0.id)))))();
        return setExitCode(0)();
      }
      throw new Error("Failed pattern match at ADW.Workspace.CLI (line 85, column 7 - line 91, column 24): " + [rE.constructor.name]);
    };
  }
  throw new Error("Failed pattern match at ADW.Workspace.CLI (line 73, column 1 - line 73, column 37): " + [flags.constructor.name]);
};
var newRun = function(flags) {
  var agents = valueOf("--agents-dir")("agents")(flags);
  return function __do() {
    var wE = workspaceOf("adw-run")(agents)(flags)();
    if (wE instanceof Left) {
      return unit;
    }
    if (wE instanceof Right) {
      var rE = createRun(agents)(wE.value0.id)(valueOf("--description")("")(flags))();
      if (rE instanceof Left) {
        return refuseWith("adw-run")(rE.value0)();
      }
      if (rE instanceof Right) {
        log7("the run " + (rE.value0.id + (" of the workspace " + (wE.value0.id + (" is made (" + (rE.value0.createdAt + "): it starts fresh"))))))();
        log7("to work in it: `task \u2026 --id " + (wE.value0.id + (" --run " + (rE.value0.id + "` (or no --run: the latest run is taken)"))))();
        return setExitCode(0)();
      }
      throw new Error("Failed pattern match at ADW.Workspace.CLI (line 237, column 7 - line 242, column 24): " + [rE.constructor.name]);
    }
    throw new Error("Failed pattern match at ADW.Workspace.CLI (line 233, column 3 - line 242, column 24): " + [wE.constructor.name]);
  };
};
var runCommand = function(words$prime) {
  var v = uncons(words$prime);
  if (v instanceof Nothing) {
    return refuseWith("adw-run")("no run command");
  }
  if (v instanceof Just) {
    var v1 = parse3(["--agents-dir", "--id", "--run", "--description"])(v.value0.tail);
    if (v1 instanceof Left) {
      return refuseWith("adw-run")(v1.value0);
    }
    if (v1 instanceof Right) {
      if (v.value0.head === "new") {
        return newRun(v1.value0);
      }
      if (v.value0.head === "show") {
        return showRun(v1.value0);
      }
      return refuseWith("adw-run")("unknown run command `" + (v.value0.head + "`"));
    }
    throw new Error("Failed pattern match at ADW.Workspace.CLI (line 221, column 26 - line 226, column 78): " + [v1.constructor.name]);
  }
  throw new Error("Failed pattern match at ADW.Workspace.CLI (line 219, column 21 - line 226, column 78): " + [v.constructor.name]);
};
var addIssue = function(flags) {
  var issueText = valueOf("--issue")("")(flags);
  var agents = valueOf("--agents-dir")("agents")(flags);
  return function __do() {
    (function() {
      var $83 = issueText === "";
      if ($83) {
        return refuseWith("adw-ws")("no --issue <n>")();
      }
      return unit;
    })();
    var wE = workspaceOf("adw-ws")(agents)(flags)();
    if (wE instanceof Left) {
      return unit;
    }
    if (wE instanceof Right) {
      writeAtomic(workspaceFile(agents)(wE.value0.id))(encodeWorkspace({
        id: wE.value0.id,
        createdAt: wE.value0.createdAt,
        createdAtMs: wE.value0.createdAtMs,
        description: wE.value0.description,
        repository: wE.value0.repository,
        issues: nub6(append18(wE.value0.issues)([issueText]))
      }))();
      log7("the workspace " + (wE.value0.id + (" knows the issue " + issueText)))();
      return setExitCode(0)();
    }
    throw new Error("Failed pattern match at ADW.Workspace.CLI (line 148, column 3 - line 154, column 20): " + [wE.constructor.name]);
  };
};
var ws = function(words$prime) {
  var v = uncons(words$prime);
  if (v instanceof Nothing) {
    return refuseWith("adw-ws")("no ws command");
  }
  if (v instanceof Just) {
    var v1 = parse3(["--agents-dir", "--id", "--description", "--repository", "--issue", "--parent", "--child", "--related", "--artifact", "--kind"])(v.value0.tail);
    if (v1 instanceof Left) {
      return refuseWith("adw-ws")(v1.value0);
    }
    if (v1 instanceof Right) {
      if (v.value0.head === "new") {
        return newWorkspace(v1.value0);
      }
      if (v.value0.head === "show") {
        return showWorkspace(v1.value0);
      }
      if (v.value0.head === "issue") {
        return addIssue(v1.value0);
      }
      if (v.value0.head === "relate") {
        return relate(v1.value0);
      }
      return refuseWith("adw-ws")("unknown ws command `" + (v.value0.head + "`"));
    }
    throw new Error("Failed pattern match at ADW.Workspace.CLI (line 64, column 26 - line 71, column 76): " + [v1.constructor.name]);
  }
  throw new Error("Failed pattern match at ADW.Workspace.CLI (line 62, column 13 - line 71, column 76): " + [v.constructor.name]);
};

// output/ADW.Gate.CLI/index.js
var bind10 = /* @__PURE__ */ bind(bindEither);
var show19 = /* @__PURE__ */ show(showInt);
var pure16 = /* @__PURE__ */ pure(applicativeEffect);
var append19 = /* @__PURE__ */ append(semigroupArray);
var map28 = /* @__PURE__ */ map(functorArray);
var identity8 = /* @__PURE__ */ identity(categoryFn);
var eq4 = /* @__PURE__ */ eq(eqMode);
var elem13 = /* @__PURE__ */ elem2(eqString);
var error11 = /* @__PURE__ */ error2(monadEffectEffect);
var log8 = /* @__PURE__ */ log3(monadEffectEffect);
var show110 = /* @__PURE__ */ show(showNumber);
var map113 = /* @__PURE__ */ map(functorEffect);
var Run = /* @__PURE__ */ function() {
  function Run(value0) {
    this.value0 = value0;
  }
  Run.create = function(value0) {
    return new Run(value0);
  };
  return Run;
}();
var TaskOf = /* @__PURE__ */ function() {
  function TaskOf(value0) {
    this.value0 = value0;
  }
  TaskOf.create = function(value0) {
    return new TaskOf(value0);
  };
  return TaskOf;
}();
var Glm = /* @__PURE__ */ function() {
  function Glm(value0) {
    this.value0 = value0;
  }
  Glm.create = function(value0) {
    return new Glm(value0);
  };
  return Glm;
}();
var Codex = /* @__PURE__ */ function() {
  function Codex(value0) {
    this.value0 = value0;
  }
  Codex.create = function(value0) {
    return new Codex(value0);
  };
  return Codex;
}();
var Ws = /* @__PURE__ */ function() {
  function Ws(value0) {
    this.value0 = value0;
  }
  Ws.create = function(value0) {
    return new Ws(value0);
  };
  return Ws;
}();
var RunOf = /* @__PURE__ */ function() {
  function RunOf(value0) {
    this.value0 = value0;
  }
  RunOf.create = function(value0) {
    return new RunOf(value0);
  };
  return RunOf;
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
var usageText = function(key) {
  return function(text) {
    var v = bind10(bind10(parse(text))(decObj("the usage file")))(decStr(key));
    if (v instanceof Right) {
      return v.value0;
    }
    if (v instanceof Left) {
      return "";
    }
    throw new Error("Failed pattern match at ADW.Gate.CLI (line 198, column 22 - line 200, column 15): " + [v.constructor.name]);
  };
};
var usageField = function(cached) {
  return function(text) {
    var orZero = function(result) {
      if (result instanceof Left) {
        return 0;
      }
      if (result instanceof Right) {
        return result.value0;
      }
      throw new Error("Failed pattern match at ADW.Gate.CLI (line 218, column 19 - line 220, column 17): " + [result.constructor.name]);
    };
    var v = bind10(parse(text))(decObj("the usage file"));
    if (v instanceof Left) {
      return unknownTokens;
    }
    if (v instanceof Right) {
      var output = orZero(decInt("outputTokens")(v.value0));
      var input = orZero(decInt("inputTokens")(v.value0));
      var cachedTokens = orZero(decInt("cachedTokens")(v.value0));
      if (cached) {
        return cachedTokens;
      }
      return input + output | 0;
    }
    throw new Error("Failed pattern match at ADW.Gate.CLI (line 205, column 26 - line 216, column 26): " + [v.constructor.name]);
  };
};
var usageCredits = function(text) {
  var v = bind10(bind10(parse(text))(decObj("the usage file")))(decNum("credits"));
  if (v instanceof Right && v.value0 >= 0) {
    return v.value0;
  }
  return unknownCredits;
};
var usage2 = /* @__PURE__ */ function() {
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
      return function(usageFile) {
        return function(pidFile) {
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
                  throw new Error("Failed pattern match at ADW.Gate.CLI (line 145, column 25 - line 147, column 60): " + [v.constructor.name]);
                };
              };
            };
            var v = uncons(words$prime);
            if (v instanceof Nothing) {
              if (receipt instanceof Just && logFile instanceof Just) {
                return new Right(new Child({
                  receipt: receipt.value0,
                  logFile: logFile.value0,
                  usageFile,
                  pidFile,
                  command
                }));
              }
              if (receipt instanceof Nothing) {
                return new Left("child: no --receipt <file>");
              }
              if (logFile instanceof Nothing) {
                return new Left("child: no --log <file>");
              }
              throw new Error("Failed pattern match at ADW.Gate.CLI (line 133, column 14 - line 136, column 48): " + [receipt.constructor.name, logFile.constructor.name]);
            }
            if (v instanceof Just) {
              if (v.value0.head === "--receipt") {
                return withValue(v.value0.head)(v.value0.tail)(function(v1) {
                  return function(more) {
                    return parseChild(more)(new Just(v1))(logFile)(usageFile)(pidFile)(command);
                  };
                });
              }
              if (v.value0.head === "--log") {
                return withValue(v.value0.head)(v.value0.tail)(function(v1) {
                  return function(more) {
                    return parseChild(more)(receipt)(new Just(v1))(usageFile)(pidFile)(command);
                  };
                });
              }
              if (v.value0.head === "--usage") {
                return withValue(v.value0.head)(v.value0.tail)(function(v1) {
                  return function(more) {
                    return parseChild(more)(receipt)(logFile)(new Just(v1))(pidFile)(command);
                  };
                });
              }
              if (v.value0.head === "--pid") {
                return withValue(v.value0.head)(v.value0.tail)(function(v1) {
                  return function(more) {
                    return parseChild(more)(receipt)(logFile)(usageFile)(new Just(v1))(command);
                  };
                });
              }
              if (v.value0.head === "--") {
                return parseChild([])(receipt)(logFile)(usageFile)(pidFile)(v.value0.tail);
              }
              return new Left("child: unknown argument `" + (v.value0.head + "`"));
            }
            throw new Error("Failed pattern match at ADW.Gate.CLI (line 132, column 63 - line 143, column 64): " + [v.constructor.name]);
          };
        };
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
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 346, column 1 - line 346, column 27): " + [v.constructor.name]);
};
var leaseLine = function(seen) {
  return "the lease: " + function() {
    if (seen.checked.lease instanceof Nothing) {
      return "no owner ever took it";
    }
    if (seen.checked.lease instanceof Just) {
      return "pid " + (show19(seen.checked.lease.value0.owner) + (", generation " + (show19(seen.checked.lease.value0.gen) + (" (" + (function() {
        if (seen.leaseOwnerAlive) {
          return "alive";
        }
        return "dead";
      }() + ")")))));
    }
    throw new Error("Failed pattern match at ADW.Gate.CLI (line 255, column 35 - line 257, column 137): " + [seen.checked.lease.constructor.name]);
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
                said: append19([leaseLine(seenE.value0)])(map28(function(s) {
                  return "next: " + s;
                })(sayPlan(checked.position)(seenE.value0.plan)))
              },
              position: new Just(checked.position)
            };
          }
          throw new Error("Failed pattern match at ADW.Gate.CLI (line 241, column 3 - line 252, column 8): " + [seenE.constructor.name]);
        };
      };
    };
  };
};
var jsonOf3 = function(args) {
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
          v: jArr(map28(jStr)(out.said))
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
            throw new Error("Failed pattern match at ADW.Gate.CLI (line 383, column 25 - line 385, column 35): " + [position.constructor.name]);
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
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 314, column 16 - line 316, column 19): " + [p.held.constructor.name]);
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
                  var released = emit(ctx)(openedE.value0)("lease-released")(identity8)();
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
                  throw new Error("Failed pattern match at ADW.Gate.CLI (line 296, column 23 - line 302, column 30): " + [released.constructor.name]);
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
                    throw new Error("Failed pattern match at ADW.Gate.CLI (line 308, column 37 - line 310, column 45): " + [finalE.constructor.name]);
                  }()
                };
              }
              throw new Error("Failed pattern match at ADW.Gate.CLI (line 288, column 15 - line 311, column 26): " + [openedE.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Gate.CLI (line 284, column 11 - line 311, column 26): " + [freshE.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Gate.CLI (line 277, column 7 - line 311, column 26): " + [takenE.constructor.name]);
        };
      };
    };
  };
};
var own = function(ctx) {
  return function(mode) {
    return function(reconcile) {
      return function(checked) {
        var $100 = eq4(mode)(Start.value) && checked.position.run !== "";
        if ($100) {
          return pure16({
            out: refused(4)("this stage was started already: resume it"),
            position: new Just(checked.position)
          });
        }
        return ownStage(ctx)(mode)(reconcile)(checked);
      };
    };
  };
};
var run5 = function(args) {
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
    throw new Error("Failed pattern match at ADW.Gate.CLI (line 230, column 3 - line 235, column 52): " + [checkedE.constructor.name]);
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
            if (v instanceof Just && !elem13(v.value0.head)(flags)) {
              return k(v.value0.head)(v.value0.tail);
            }
            return new Left(flag + " needs a value");
          };
        };
      };
      var v = uncons(words$prime);
      if (v instanceof Nothing) {
        var $110 = a.id === "";
        if ($110) {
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
                waitMs: fromMaybe(0)(fromString2(v1))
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
      throw new Error("Failed pattern match at ADW.Gate.CLI (line 114, column 26 - line 125, column 57): " + [v.constructor.name]);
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
      return parseChild(v.value0.tail)(Nothing.value)(Nothing.value)(Nothing.value)(Nothing.value)([]);
    }
    if (v.value0.head === "task") {
      return new Right(new TaskOf(v.value0.tail));
    }
    if (v.value0.head === "glm") {
      return new Right(new Glm(v.value0.tail));
    }
    if (v.value0.head === "codex") {
      return new Right(new Codex(v.value0.tail));
    }
    if (v.value0.head === "ws") {
      return new Right(new Ws(v.value0.tail));
    }
    if (v.value0.head === "run") {
      return new Right(new RunOf(v.value0.tail));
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
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 95, column 23 - line 108, column 56): " + [v.constructor.name]);
};
var child = function(c) {
  var v = uncons(c.command);
  if (v instanceof Nothing) {
    return function __do() {
      error11("adw-gate child: no command after `--`")();
      return setExitCode(2)();
    };
  }
  if (v instanceof Just) {
    return function __do() {
      var startedAt = nowMs();
      var pid = thisPid();
      (function() {
        if (c.pidFile instanceof Just) {
          return writeAtomic(c.pidFile.value0)(show19(pid))();
        }
        if (c.pidFile instanceof Nothing) {
          return unit;
        }
        throw new Error("Failed pattern match at ADW.Gate.CLI (line 162, column 5 - line 164, column 27): " + [c.pidFile.constructor.name]);
      })();
      (function() {
        if (c.usageFile instanceof Just) {
          return putEnv("ADW_TASK_USAGE")(c.usageFile.value0)();
        }
        if (c.usageFile instanceof Nothing) {
          return unit;
        }
        throw new Error("Failed pattern match at ADW.Gate.CLI (line 165, column 5 - line 167, column 27): " + [c.usageFile.constructor.name]);
      })();
      var code = runLogged(c.logFile)(v.value0.head)(v.value0.tail)();
      var endedAt = nowMs();
      var receiptText = function() {
        if (c.usageFile instanceof Nothing) {
          return encodeReceipt({
            pid,
            exitCode: code,
            startedAt,
            endedAt,
            tokens: unknownTokens,
            cached: unknownTokens,
            credits: unknownCredits,
            costSource: "",
            model: ""
          });
        }
        if (c.usageFile instanceof Just) {
          var there = pathExists(c.usageFile.value0)();
          var text = function() {
            if (there) {
              return readText(c.usageFile.value0)();
            }
            return "";
          }();
          return encodeReceipt({
            pid,
            exitCode: code,
            startedAt,
            endedAt,
            tokens: usageField(false)(text),
            cached: usageField(true)(text),
            credits: usageCredits(text),
            costSource: usageText("costSource")(text),
            model: usageText("model")(text)
          });
        }
        throw new Error("Failed pattern match at ADW.Gate.CLI (line 171, column 20 - line 184, column 12): " + [c.usageFile.constructor.name]);
      }();
      writeAtomic(c.receipt)(receiptText)();
      return setExitCode(function() {
        var $128 = code < 0;
        if ($128) {
          return 1;
        }
        return code;
      }())();
    };
  }
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 154, column 11 - line 186, column 47): " + [v.constructor.name]);
};
var attemptLine = function(n) {
  return "attempt " + show19(n);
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
        throw new Error("Failed pattern match at ADW.Gate.CLI (line 360, column 16 - line 362, column 30): " + [v.value0.lastOutcome.constructor.name]);
      }
      if (v.value0.pending instanceof Just) {
        if (v.value0.pending.value0.ended instanceof Just) {
          return v.value0.pending.value0.command + (" ended with exit code " + show19(v.value0.pending.value0.ended.value0.exitCode));
        }
        if (v.value0.pending.value0.ended instanceof Nothing) {
          return v.value0.pending.value0.command + (" open (" + (attemptLine(v.value0.pending.value0.attempt) + ")"));
        }
        throw new Error("Failed pattern match at ADW.Gate.CLI (line 363, column 18 - line 365, column 78): " + [v.value0.pending.value0.ended.constructor.name]);
      }
      throw new Error("Failed pattern match at ADW.Gate.CLI (line 359, column 14 - line 365, column 78): " + [v.value0.pending.constructor.name]);
    }();
    return ["the stage as the journal stands it: generation " + (show19(v.value0.gen) + (", journal seq " + (show19(v.value0.seq) + (", " + (show19(v.value0.attempts) + (" attempt(s): " + commands))))))];
  }
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 352, column 1 - line 352, column 48): " + [v.constructor.name]);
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
            return log8(stringify2(jsonOf3(args)(elapsed)(out)(position)))();
          }
          return log8(joinLines(append19(["adw-gate (RFC-056 phase 2, policy " + (policy.version + (') \u2014 the stage "gate" of run ' + (args.id + (", workspace " + p.dir)))), "mode: " + (modeName(args.mode) + "; owner of this invocation: the process that wrote the journal")])(append19(map28(function(s) {
            return "- " + s;
          })(out.said))(append19(positionLines(position))(["exit " + (show19(out.code) + (" (" + (out.kind + ("); launches by this invocation: " + (show19(out.launches) + ("; this invocation took " + (show110(elapsed) + " ms")))))))])))))();
        };
      };
    };
  };
};
var main = function __do() {
  var started = nowMs();
  var words$prime = map113(drop(2))(argv)();
  var v = parseCommand(words$prime);
  if (v instanceof Left) {
    error11("adw-gate: " + v.value0)();
    error11(usage2)();
    return setExitCode(2)();
  }
  if (v instanceof Right && v.value0 instanceof TaskOf) {
    return task(v.value0.value0)();
  }
  if (v instanceof Right && v.value0 instanceof Glm) {
    return run4(v.value0.value0)();
  }
  if (v instanceof Right && v.value0 instanceof Codex) {
    return run3(v.value0.value0)();
  }
  if (v instanceof Right && v.value0 instanceof Ws) {
    return ws(v.value0.value0)();
  }
  if (v instanceof Right && v.value0 instanceof RunOf) {
    return runCommand(v.value0.value0)();
  }
  if (v instanceof Right && v.value0 instanceof Child) {
    return child({
      receipt: v.value0.value0.receipt,
      logFile: v.value0.value0.logFile,
      usageFile: v.value0.value0.usageFile,
      pidFile: v.value0.value0.pidFile,
      command: v.value0.value0.command
    })();
  }
  if (v instanceof Right && v.value0 instanceof Run) {
    var r = run5(v.value0.value0)();
    tell(v.value0.value0)(started)(r.out)(r.position)();
    return setExitCode(r.out.code)();
  }
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 73, column 3 - line 87, column 29): " + [v.constructor.name]);
};

// entry-stage.js
main();
