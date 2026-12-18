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
var identity2 = /* @__PURE__ */ identity(categoryFn);
var applyArray = {
  apply: arrayApply,
  Functor0: function() {
    return functorArray;
  }
};
var apply = function(dict) {
  return dict.apply;
};
var applySecond = function(dictApply) {
  var apply1 = apply(dictApply);
  var map2 = map(dictApply.Functor0());
  return function(a) {
    return function(b) {
      return apply1(map2($$const(identity2))(a))(b);
    };
  };
};

// output/Control.Applicative/index.js
var pure = function(dict) {
  return dict.pure;
};
var unless = function(dictApplicative) {
  var pure1 = pure(dictApplicative);
  return function(v) {
    return function(v1) {
      if (!v) {
        return v1;
      }
      if (v) {
        return pure1(unit);
      }
      throw new Error("Failed pattern match at Control.Applicative (line 67, column 1 - line 67, column 65): " + [v.constructor.name, v1.constructor.name]);
    };
  };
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
var zero = function(dict) {
  return dict.zero;
};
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
var min = function(dictOrd) {
  var compare3 = compare(dictOrd);
  return function(x) {
    return function(y) {
      var v = compare3(x)(y);
      if (v instanceof LT) {
        return x;
      }
      if (v instanceof EQ) {
        return x;
      }
      if (v instanceof GT) {
        return y;
      }
      throw new Error("Failed pattern match at Data.Ord (line 172, column 3 - line 175, column 12): " + [v.constructor.name]);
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
var identity3 = /* @__PURE__ */ identity(categoryFn);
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
  return maybe(a)(identity3);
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
  var eq2 = eq(dictEq);
  return {
    eq: function(x) {
      return function(y) {
        if (x instanceof Nothing && y instanceof Nothing) {
          return true;
        }
        if (x instanceof Just && y instanceof Just) {
          return eq2(x.value0)(y.value0);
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
  return typeof value === "string" ? new Just(value) : Nothing.value;
};
var runObserved = (outPath) => (errPath) => (input) => (command) => (args) => (cwd) => (deadlineMs) => (events) => (limitTokens) => (everyMs) => (observe) => (done) => () => {
  fs.mkdirSync(dirname(outPath), { recursive: true, mode: 448 });
  const out = fs.openSync(outPath, "wx", 384);
  let err;
  let reader;
  try {
    err = fs.openSync(errPath, "wx", 384);
    reader = fs.openSync(outPath, "r");
  } catch (e) {
    fs.closeSync(out);
    throw e;
  }
  const close = () => {
    fs.closeSync(out);
    fs.closeSync(err);
    fs.closeSync(reader);
  };
  let child;
  try {
    child = spawn(command, args, { cwd, stdio: ["pipe", out, err], env: { ...process.env } });
  } catch (e) {
    close();
    done(e.code === "ENOENT" ? 127 : 126)();
    return;
  }
  const pid = child.pid ?? 0;
  const started = Date.now();
  let ended = null;
  let signal = "";
  let notStarted = null;
  let byDeadline = false;
  let offset = 0;
  let partial = "";
  let over = false;
  let stoppedBy = "";
  let grace = null;
  let tokens = 0;
  let outputTokens = 0;
  let cacheRead = 0;
  let messages = 0;
  let unmetered = 0;
  const counted = new Map;
  const unreadable = new Set;
  const usageOf = (line) => {
    const at = line.lastIndexOf('"usage":{');
    if (at < 0)
      return null;
    const from = at + '"usage":'.length;
    let depth = 0;
    let inString = false;
    for (let i = from;i < line.length && i < from + 2048; i++) {
      const c = line[i];
      if (inString) {
        if (c === "\\")
          i++;
        else if (c === '"')
          inString = false;
      } else if (c === '"')
        inString = true;
      else if (c === "{")
        depth++;
      else if (c === "}") {
        depth--;
        if (depth === 0) {
          try {
            const u = JSON.parse(line.slice(from, i + 1));
            return typeof u.input_tokens === "number" ? u : null;
          } catch (e) {
            return null;
          }
        }
      }
    }
    return null;
  };
  const meter = (id, line) => {
    const u = usageOf(line);
    if (!id) {
      if (!u)
        unmetered++;
      return;
    }
    const before = counted.get(id);
    if (!u) {
      if (!before)
        unreadable.add(id);
      return;
    }
    const said = {
      tokens: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.output_tokens || 0),
      output: u.output_tokens || 0,
      cacheRead: u.cache_read_input_tokens || 0
    };
    if (before && said.tokens <= before.tokens)
      return;
    if (before) {
      tokens -= before.tokens;
      outputTokens -= before.output;
      cacheRead -= before.cacheRead;
    } else {
      messages++;
      unreadable.delete(id);
    }
    counted.set(id, said);
    tokens += said.tokens;
    outputTokens += said.output;
    cacheRead += said.cacheRead;
  };
  const held = [];
  const read = () => {
    const lines = [];
    try {
      const outBytes = fs.fstatSync(out).size;
      if ((events || limitTokens > 0) && outBytes > offset) {
        const take = Math.min(outBytes - offset, limitTokens > 0 ? 4194304 : 262144);
        const buf = Buffer.alloc(take);
        const n = fs.readSync(reader, buf, 0, take, offset);
        offset += n;
        if (partial.length > 65536 && limitTokens <= 0)
          partial = "";
        partial += buf.toString("utf8", 0, n);
        const pieces = partial.split(`
`);
        partial = pieces.pop();
        if (partial.length > 8388608) {
          partial = "";
          if (limitTokens > 0)
            unmetered++;
        }
        for (const piece of pieces) {
          if (lines.length < 200)
            lines.push(piece.slice(0, 2048));
          if (events && held.length < 2000)
            held.push(piece.slice(0, 2048));
          if (limitTokens > 0) {
            if (piece.startsWith('{"type":"assistant"'))
              meter(/"id":"([^"]{1,200})"/.exec(piece.slice(0, 4096))?.[1], piece);
            else if (piece.startsWith('{"type":"stream_event","event":{"type":"message_delta"'))
              meter(/"api_message_id":"([^"]{1,200})"/.exec(piece)?.[1], piece);
          }
        }
      }
    } catch (e) {}
    return lines;
  };
  const stopAtLimit = () => {
    if (limitTokens <= 0 || over || stoppedBy !== "" || notStarted !== null || ended !== null)
      return;
    if (tokens < limitTokens)
      return;
    stoppedBy = "token-limit";
    child.kill("SIGTERM");
    grace = setTimeout(() => {
      if (!over && ended === null)
        child.kill("SIGKILL");
    }, 5000);
    if (grace.unref)
      grace.unref();
  };
  const look = () => {
    read();
    const lines = held.splice(0, held.length);
    let outBytes = 0;
    let errBytes = 0;
    try {
      outBytes = fs.fstatSync(out).size;
      errBytes = fs.fstatSync(err).size;
    } catch (e) {}
    const running = notStarted === null && ended === null;
    observe({ at: Date.now(), pid, running, exitCode: running ? -1 : ended ?? notStarted ?? 129, signal, byDeadline, stoppedBy, tokens, outputTokens, cacheRead, messages, unmetered: unmetered + unreadable.size, outBytes, errBytes, lines })();
    stopAtLimit();
  };
  const finish = (code) => {
    if (over)
      return;
    over = true;
    clearInterval(timer);
    if (meterTick)
      clearInterval(meterTick);
    if (grace)
      clearTimeout(grace);
    clearTimeout(killer);
    look();
    close();
    done(stoppedBy === "token-limit" ? 125 : code)();
  };
  const killer = deadlineMs > 0 ? setTimeout(() => {
    byDeadline = true;
    child.kill("SIGTERM");
  }, deadlineMs) : null;
  const timer = setInterval(() => {
    if (!over)
      look();
  }, everyMs);
  const meterTick = limitTokens > 0 && everyMs > 100 ? setInterval(() => {
    if (!over)
      look();
  }, 100) : null;
  child.stdin.on("error", () => {});
  child.stdin.end(input);
  child.on("error", (e) => {
    notStarted = e.code === "ENOENT" ? 127 : 126;
    setTimeout(() => finish(notStarted), 0);
  });
  child.on("exit", (code, sig) => {
    ended = code === null ? 129 : code;
    signal = sig ?? "";
  });
  child.on("close", () => finish(byDeadline ? 124 : ended ?? notStarted ?? 129));
  look();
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
var removeDirWithOnly = (path) => (names) => () => {
  let entries;
  try {
    entries = fs.readdirSync(path).sort();
  } catch (e) {
    return false;
  }
  const wanted = [...names].sort();
  if (entries.length !== wanted.length || entries.some((name, i) => name !== wanted[i]))
    return false;
  fs.rmSync(path, { recursive: true });
  return true;
};
var listUntracked = (repo) => (folder) => () => {
  const r = spawnSync("git", ["-C", repo, "ls-files", "--others", "--exclude-standard", "--", folder], { encoding: "utf8" });
  return { code: r.status ?? 1, out: r.stdout.toString() };
};
var listTracked = (repo) => (folder) => () => {
  const r = spawnSync("git", ["-C", repo, "ls-files", "--", folder], { encoding: "utf8" });
  return { code: r.status ?? 1, out: r.stdout.toString() };
};
var writePrivateExclusive = (path) => (text) => () => {
  fs.mkdirSync(dirname(path), { recursive: true, mode: 448 });
  try {
    fs.writeFileSync(path, text, { mode: 384, flag: "wx" });
    return true;
  } catch (e) {
    if (e.code === "EEXIST")
      return false;
    throw e;
  }
};
var copyFile = (from) => (to) => () => fs.copyFileSync(from, to);
var removeFile = (path) => () => {
  fs.rmSync(path, { force: true });
};
var exitCodeIs = () => process.exitCode ?? 0;
var gitIn = (repo) => (args) => () => {
  const r = spawnSync("git", ["-C", repo, ...args], { encoding: "utf8" });
  return { code: r.status ?? 1, out: r.stdout.toString() };
};
var gitWithIndex = (repo) => (index) => (args) => () => {
  const r = spawnSync("git", ["-C", repo, ...args], { encoding: "utf8", env: { ...process.env, GIT_INDEX_FILE: index } });
  return { code: r.status ?? 1, out: r.stdout.toString() };
};
var realPath = (path) => () => fs.realpathSync(path);
var readQuota = (url) => (settingsPath) => (timeoutMs) => (done) => () => {
  try {
    const settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
    const key = settings?.env?.ANTHROPIC_AUTH_TOKEN;
    if (typeof key !== "string" || key === "") {
      done({ ok: false, why: "no key in the settings file", percent: -1, resetAt: -1 })();
      return;
    }
    const controller = new AbortController;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const answer = (r) => () => {
      clearTimeout(timer);
      done(r)();
    };
    fetch(url, { headers: { Authorization: `Bearer ${key}` }, signal: controller.signal }).then((res) => res.json()).then((body) => {
      const limits = body?.data?.limits;
      const five = Array.isArray(limits) ? limits.find((l) => l && l.unit === 3) : null;
      if (body?.code !== 200 || !five || typeof five.percentage !== "number") {
        answer({ ok: false, why: `the quota did not answer as expected (code ${body?.code ?? "none"})`, percent: -1, resetAt: -1 })();
        return;
      }
      answer({ ok: true, why: "", percent: five.percentage, resetAt: typeof five.nextResetTime === "number" ? five.nextResetTime : -1 })();
    }).catch((e) => answer({ ok: false, why: `the quota could not be reached (${e?.name ?? "error"})`, percent: -1, resetAt: -1 })());
  } catch (e) {
    done({ ok: false, why: "the settings file cannot be read", percent: -1, resetAt: -1 })();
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
    const result = spawnSync(command, args, { stdio: ["ignore", fd, fd], env: { ...process.env } });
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
var discard = function(dict) {
  return dict.discard;
};
var bindArray = {
  bind: arrayBind,
  Apply0: function() {
    return applyArray;
  }
};
var bind = function(dict) {
  return dict.bind;
};
var discardUnit = {
  discard: function(dictBind) {
    return bind(dictBind);
  }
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

// output/Effect.Ref/foreign.js
var _new = function(val) {
  return function() {
    return { value: val };
  };
};
var read = function(ref) {
  return function() {
    return ref.value;
  };
};
var write = function(val) {
  return function(ref) {
    return function() {
      ref.value = val;
    };
  };
};
// output/Effect.Ref/index.js
var $$new = _new;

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

// output/Data.HeytingAlgebra/foreign.js
var boolConj = function(b1) {
  return function(b2) {
    return b1 && b2;
  };
};
var boolDisj = function(b1) {
  return function(b2) {
    return b1 || b2;
  };
};
var boolNot = function(b) {
  return !b;
};

// output/Data.HeytingAlgebra/index.js
var not = function(dict) {
  return dict.not;
};
var disj = function(dict) {
  return dict.disj;
};
var heytingAlgebraBoolean = {
  ff: false,
  tt: true,
  implies: function(a) {
    return function(b) {
      return disj(heytingAlgebraBoolean)(not(heytingAlgebraBoolean)(a))(b);
    };
  },
  conj: boolConj,
  disj: boolDisj,
  not: boolNot
};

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
var identity4 = /* @__PURE__ */ identity(categoryFn);
var bimap = function(dict) {
  return dict.bimap;
};
var lmap = function(dictBifunctor) {
  var bimap1 = bimap(dictBifunctor);
  return function(f) {
    return bimap1(f)(identity4);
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
var eq12 = /* @__PURE__ */ eq(eqOrdering);
var foldr = function(dict) {
  return dict.foldr;
};
var traverse_ = function(dictApplicative) {
  var applySecond2 = applySecond(dictApplicative.Apply0());
  var pure2 = pure(dictApplicative);
  return function(dictFoldable) {
    var foldr3 = foldr(dictFoldable);
    return function(f) {
      return foldr3(function($473) {
        return applySecond2(f($473));
      })(pure2(unit));
    };
  };
};
var for_ = function(dictApplicative) {
  var traverse_1 = traverse_(dictApplicative);
  return function(dictFoldable) {
    return flip(traverse_1(dictFoldable));
  };
};
var foldl = function(dict) {
  return dict.foldl;
};
var maximumBy = function(dictFoldable) {
  var foldl3 = foldl(dictFoldable);
  return function(cmp) {
    var max$prime = function(v) {
      return function(v1) {
        if (v instanceof Nothing) {
          return new Just(v1);
        }
        if (v instanceof Just) {
          return new Just(function() {
            var $308 = eq12(cmp(v.value0)(v1))(GT.value);
            if ($308) {
              return v.value0;
            }
            return v1;
          }());
        }
        throw new Error("Failed pattern match at Data.Foldable (line 499, column 3 - line 499, column 26): " + [v.constructor.name, v1.constructor.name]);
      };
    };
    return foldl3(max$prime)(Nothing.value);
  };
};
var maximum = function(dictOrd) {
  var compare2 = compare(dictOrd);
  return function(dictFoldable) {
    return maximumBy(dictFoldable)(compare2);
  };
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
var identity5 = /* @__PURE__ */ identity(categoryFn);
var traverse = function(dict) {
  return dict.traverse;
};
var sequenceDefault = function(dictTraversable) {
  var traverse2 = traverse(dictTraversable);
  return function(dictApplicative) {
    return traverse2(dictApplicative)(identity5);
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
var sort = function(dictOrd) {
  var compare2 = compare(dictOrd);
  return function(xs) {
    return sortBy(compare2)(xs);
  };
};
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
var range2 = /* @__PURE__ */ runFn2(rangeImpl);
var $$null = function(xs) {
  return length(xs) === 0;
};
var mapWithIndex2 = /* @__PURE__ */ mapWithIndex(functorWithIndexArray);
var init = function(xs) {
  if ($$null(xs)) {
    return Nothing.value;
  }
  if (otherwise) {
    return new Just(slice(0)(length(xs) - 1 | 0)(xs));
  }
  throw new Error("Failed pattern match at Data.Array (line 349, column 1 - line 349, column 45): " + [xs.constructor.name]);
};
var index = /* @__PURE__ */ function() {
  return runFn4(indexImpl)(Just.create)(Nothing.value);
}();
var last = function(xs) {
  return index(xs)(length(xs) - 1 | 0);
};
var span = function(p) {
  return function(arr) {
    var go = function($copy_i) {
      var $tco_done = false;
      var $tco_result;
      function $tco_loop(i) {
        var v = index(arr)(i);
        if (v instanceof Just) {
          var $153 = p(v.value0);
          if ($153) {
            $copy_i = i + 1 | 0;
            return;
          }
          $tco_done = true;
          return new Just(i);
        }
        if (v instanceof Nothing) {
          $tco_done = true;
          return Nothing.value;
        }
        throw new Error("Failed pattern match at Data.Array (line 1033, column 5 - line 1035, column 25): " + [v.constructor.name]);
      }
      while (!$tco_done) {
        $tco_result = $tco_loop($copy_i);
      }
      return $tco_result;
    };
    var breakIndex = go(0);
    if (breakIndex instanceof Just && breakIndex.value0 === 0) {
      return {
        init: [],
        rest: arr
      };
    }
    if (breakIndex instanceof Just) {
      return {
        init: slice(0)(breakIndex.value0)(arr),
        rest: slice(breakIndex.value0)(length(arr))(arr)
      };
    }
    if (breakIndex instanceof Nothing) {
      return {
        init: arr,
        rest: []
      };
    }
    throw new Error("Failed pattern match at Data.Array (line 1020, column 3 - line 1026, column 30): " + [breakIndex.constructor.name]);
  };
};
var takeWhile = function(p) {
  return function(xs) {
    return span(p)(xs).init;
  };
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
var notElem2 = function(dictEq) {
  var elemIndex1 = elemIndex(dictEq);
  return function(a) {
    return function(arr) {
      return isNothing(elemIndex1(a)(arr));
    };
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
var floor = Math.floor;
var log = Math.log;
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
var floor2 = function($37) {
  return unsafeClamp(floor($37));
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

// output/Data.String.Common/foreign.js
var replaceAll = function(s1) {
  return function(s2) {
    return function(s3) {
      return s3.replace(new RegExp(s1.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&"), "g"), s2);
    };
  };
};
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
// output/ADW.Job.Report/index.js
var show22 = /* @__PURE__ */ show(showInt);
var elem3 = /* @__PURE__ */ elem2(eqString);
var bind3 = /* @__PURE__ */ bind(bindMaybe);
var max3 = /* @__PURE__ */ max(ordInt);
var min3 = /* @__PURE__ */ min(ordInt);
var div1 = /* @__PURE__ */ div(euclideanRingInt);
var bind12 = /* @__PURE__ */ bind(bindEither);
var map5 = /* @__PURE__ */ map(functorArray);
var map12 = /* @__PURE__ */ map(functorMaybe);
var pure2 = /* @__PURE__ */ pure(applicativeEither);
var traverse3 = /* @__PURE__ */ traverse(traversableArray)(applicativeEither);
var append1 = /* @__PURE__ */ append(semigroupArray);
var identity6 = /* @__PURE__ */ identity(categoryFn);
var FirstOutput = /* @__PURE__ */ function() {
  function FirstOutput(value0) {
    this.value0 = value0;
  }
  FirstOutput.create = function(value0) {
    return new FirstOutput(value0);
  };
  return FirstOutput;
}();
var NewKind = /* @__PURE__ */ function() {
  function NewKind(value0, value1) {
    this.value0 = value0;
    this.value1 = value1;
  }
  NewKind.create = function(value0) {
    return function(value1) {
      return new NewKind(value0, value1);
    };
  };
  return NewKind;
}();
var ProviderOver = /* @__PURE__ */ function() {
  function ProviderOver(value0, value1, value2) {
    this.value0 = value0;
    this.value1 = value1;
    this.value2 = value2;
  }
  ProviderOver.create = function(value0) {
    return function(value1) {
      return function(value2) {
        return new ProviderOver(value0, value1, value2);
      };
    };
  };
  return ProviderOver;
}();
var UsageAt = /* @__PURE__ */ function() {
  function UsageAt(value0, value1) {
    this.value0 = value0;
    this.value1 = value1;
  }
  UsageAt.create = function(value0) {
    return function(value1) {
      return new UsageAt(value0, value1);
    };
  };
  return UsageAt;
}();
var StoppedAtLimit = /* @__PURE__ */ function() {
  function StoppedAtLimit(value0) {
    this.value0 = value0;
  }
  StoppedAtLimit.create = function(value0) {
    return new StoppedAtLimit(value0);
  };
  return StoppedAtLimit;
}();
var UsageSilent = /* @__PURE__ */ function() {
  function UsageSilent(value0, value1) {
    this.value0 = value0;
    this.value1 = value1;
  }
  UsageSilent.create = function(value0) {
    return function(value1) {
      return new UsageSilent(value0, value1);
    };
  };
  return UsageSilent;
}();
var plainName = function(text) {
  var chars = split("")("abcdefghijklmnopqrstuvwxyz0123456789_.:");
  var n = length(split("")(text));
  return n > 0 && (n <= 40 && all2(function(c) {
    return elem3(c)(chars);
  })(split("")(text)));
};
var over = function(r) {
  return function(e) {
    return {
      v: r.v,
      stage: r.stage,
      role: r.role,
      model: r.model,
      worktree: r.worktree,
      stagePid: r.stagePid,
      startedAt: r.startedAt,
      at: r.at,
      deadlineAt: r.deadlineAt,
      output: r.output,
      events: r.events,
      usage: r.usage,
      state: "over",
      endedByDeadline: e.byDeadline,
      stoppedBy: e.stoppedBy,
      provider: {
        startedAt: r.provider.startedAt,
        pid: e.pid,
        state: function() {
          var $102 = e.pid <= 0;
          if ($102) {
            return "never started";
          }
          return "exited";
        }(),
        exitCode: e.exitCode,
        signal: e.signal,
        exitedAt: e.at
      }
    };
  };
};
var objIn = function(k) {
  return function(o) {
    return note("field `" + (k + "`: missing, or not an object"))(bind3(lookup(k)(o))(toObject));
  };
};
var markOf = function(tokens) {
  return function(limit) {
    if (limit <= 0) {
      var $105 = tokens <= 0;
      if ($105) {
        return 0;
      }
      return floor2(log(toNumber2(max3(1)(tokens))) / log(2));
    }
    if (otherwise) {
      return min3(10)(div1(((max3(0)(tokens) * 10 | 0) + limit | 0) - 1 | 0)(limit));
    }
    throw new Error("Failed pattern match at ADW.Job.Report (line 328, column 1 - line 328, column 28): " + [tokens.constructor.name, limit.constructor.name]);
  };
};
var kindsKept = 16;
var eventOf = function(line) {
  var v = bind12(parse(line))(decObj("an event"));
  if (v instanceof Left) {
    return Nothing.value;
  }
  if (v instanceof Right) {
    var v1 = decStr("type")(v.value0);
    if (v1 instanceof Left) {
      return Nothing.value;
    }
    if (v1 instanceof Right) {
      if (!plainName(v1.value0)) {
        return Nothing.value;
      }
      if (v1.value0 === "user") {
        var v2 = bind3(bind3(lookup("message")(v.value0))(toObject))(function(m) {
          return bind3(bind3(lookup("content")(m))(toArray))(uncons);
        });
        if (v2 instanceof Just) {
          var isToolResult = function() {
            var v3 = toObject(v2.value0.head);
            if (v3 instanceof Nothing) {
              return false;
            }
            if (v3 instanceof Just) {
              return either($$const(false))(function(v4) {
                return v4 === "tool_result";
              })(decStr("type")(v3.value0));
            }
            throw new Error("Failed pattern match at ADW.Job.Report (line 253, column 32 - line 255, column 96): " + [v3.constructor.name]);
          }();
          return new Just(function() {
            if (isToolResult) {
              return "user/tool_result";
            }
            return v1.value0;
          }());
        }
        if (v2 instanceof Nothing) {
          return new Just(v1.value0);
        }
        throw new Error("Failed pattern match at ADW.Job.Report (line 250, column 11 - line 258, column 30): " + [v2.constructor.name]);
      }
      if (v1.value0 === "stream_event") {
        var v2 = bind3(lookup("event")(v.value0))(toObject);
        if (v2 instanceof Nothing) {
          return new Just(v1.value0);
        }
        if (v2 instanceof Just) {
          var v3 = decStr("type")(v2.value0);
          if (v3 instanceof Right && plainName(v3.value0)) {
            return new Just(v1.value0 + ("/" + v3.value0));
          }
          return new Just(v1.value0);
        }
        throw new Error("Failed pattern match at ADW.Job.Report (line 261, column 11 - line 265, column 26): " + [v2.constructor.name]);
      }
      if (elem3(v1.value0)(["item.started", "item.completed"])) {
        var v2 = bind3(lookup("item")(v.value0))(toObject);
        if (v2 instanceof Nothing) {
          return new Just(v1.value0);
        }
        if (v2 instanceof Just) {
          var v3 = decStr("type")(v2.value0);
          if (v3 instanceof Right && plainName(v3.value0)) {
            return new Just(v1.value0 + (":" + v3.value0));
          }
          return new Just(v1.value0);
        }
        throw new Error("Failed pattern match at ADW.Job.Report (line 267, column 11 - line 271, column 26): " + [v2.constructor.name]);
      }
      if (otherwise) {
        return new Just(v1.value0);
      }
    }
    throw new Error("Failed pattern match at ADW.Job.Report (line 243, column 14 - line 272, column 28): " + [v1.constructor.name]);
  }
  throw new Error("Failed pattern match at ADW.Job.Report (line 241, column 16 - line 272, column 28): " + [v.constructor.name]);
};
var eqChange = {
  eq: function(x) {
    return function(y) {
      if (x instanceof FirstOutput && y instanceof FirstOutput) {
        return x.value0 === y.value0;
      }
      if (x instanceof NewKind && y instanceof NewKind) {
        return x.value0 === y.value0 && x.value1 === y.value1;
      }
      if (x instanceof ProviderOver && y instanceof ProviderOver) {
        return x.value0 === y.value0 && x.value1 === y.value1 && x.value2 === y.value2;
      }
      if (x instanceof UsageAt && y instanceof UsageAt) {
        return x.value0 === y.value0 && x.value1 === y.value1;
      }
      if (x instanceof StoppedAtLimit && y instanceof StoppedAtLimit) {
        return x.value0 === y.value0;
      }
      if (x instanceof UsageSilent && y instanceof UsageSilent) {
        return x.value0 === y.value0 && x.value1 === y.value1;
      }
      return false;
    };
  }
};
var encodeUsage = function(u) {
  return enc([{
    k: "tokens",
    v: jInt(u.tokens)
  }, {
    k: "messages",
    v: jInt(u.messages)
  }, {
    k: "unmetered",
    v: jInt(u.unmetered)
  }, {
    k: "limit",
    v: jInt(u.limit)
  }]);
};
var encodeEvents = function(e) {
  return enc([{
    k: "count",
    v: jInt(e.count)
  }, {
    k: "byKind",
    v: jArr(map5(function(k) {
      return enc([{
        k: "kind",
        v: jStr(k.kind)
      }, {
        k: "n",
        v: jInt(k.n)
      }]);
    })(e.byKind))
  }, {
    k: "firstAt",
    v: jNum(e.firstAt)
  }, {
    k: "lastAt",
    v: jNum(e.lastAt)
  }, {
    k: "lastKind",
    v: jStr(e.lastKind)
  }, {
    k: "rejected",
    v: jInt(e.rejected)
  }]);
};
var encodeReport = function(r) {
  return compact(enc([{
    k: "v",
    v: jInt(r.v)
  }, {
    k: "stage",
    v: jStr(r.stage)
  }, {
    k: "role",
    v: jStr(r.role)
  }, {
    k: "model",
    v: jStr(r.model)
  }, {
    k: "worktree",
    v: jStr(r.worktree)
  }, {
    k: "stagePid",
    v: jInt(r.stagePid)
  }, {
    k: "startedAt",
    v: jNum(r.startedAt)
  }, {
    k: "at",
    v: jNum(r.at)
  }, {
    k: "state",
    v: jStr(r.state)
  }, {
    k: "provider",
    v: enc([{
      k: "pid",
      v: jInt(r.provider.pid)
    }, {
      k: "state",
      v: jStr(r.provider.state)
    }, {
      k: "exitCode",
      v: jInt(r.provider.exitCode)
    }, {
      k: "signal",
      v: jStr(r.provider.signal)
    }, {
      k: "startedAt",
      v: jNum(r.provider.startedAt)
    }, {
      k: "exitedAt",
      v: jNum(r.provider.exitedAt)
    }])
  }, {
    k: "deadlineAt",
    v: jNum(r.deadlineAt)
  }, {
    k: "endedByDeadline",
    v: jBool(r.endedByDeadline)
  }, {
    k: "stoppedBy",
    v: jStr(r.stoppedBy)
  }, {
    k: "output",
    v: enc([{
      k: "bytes",
      v: jInt(r.output.bytes)
    }, {
      k: "errorBytes",
      v: jInt(r.output.errorBytes)
    }, {
      k: "firstAt",
      v: jNum(r.output.firstAt)
    }])
  }, {
    k: "events",
    v: fromMaybe(jNull)(map12(encodeEvents)(r.events))
  }, {
    k: "usage",
    v: fromMaybe(jNull)(map12(encodeUsage)(r.usage))
  }, {
    k: "privacy",
    v: jStr("pids, times, sizes and the KINDS of the events of the provider, and the COUNTS of its usage: no prompt, no answer, no text of its output")
  }]));
};
var decodeReport = function(text) {
  var kindOf = function(j) {
    return bind12(decObj("a kind")(j))(function(k) {
      return bind12(decStr("kind")(k))(function(kind) {
        return bind12(decInt("n")(k))(function(n) {
          return pure2({
            kind,
            n
          });
        });
      });
    });
  };
  return bind12(bind12(parse(text))(decObj("not a report of a job")))(function(o) {
    return bind12(decInt("v")(o))(function(v) {
      return bind12(function() {
        var $150 = v === 1;
        if ($150) {
          return new Right(unit);
        }
        return new Left("a report of version " + show22(v));
      }())(function() {
        return bind12(decStr("stage")(o))(function(stage) {
          return bind12(decStr("role")(o))(function(role) {
            return bind12(decStr("model")(o))(function(model) {
              return bind12(decStr("worktree")(o))(function(worktree) {
                return bind12(decInt("stagePid")(o))(function(stagePid) {
                  return bind12(decNum("startedAt")(o))(function(startedAt) {
                    return bind12(decNum("at")(o))(function(at) {
                      return bind12(decStr("state")(o))(function(state) {
                        return bind12(objIn("provider")(o))(function(p) {
                          return bind12(decInt("pid")(p))(function(pid) {
                            return bind12(decStr("state")(p))(function(pstate) {
                              return bind12(decInt("exitCode")(p))(function(exitCode) {
                                return bind12(decStr("signal")(p))(function(signal) {
                                  return bind12(decNum("startedAt")(p))(function(pStarted) {
                                    return bind12(decNum("exitedAt")(p))(function(pExited) {
                                      return bind12(decNum("deadlineAt")(o))(function(deadlineAt) {
                                        return bind12(decBool("endedByDeadline")(o))(function(endedByDeadline) {
                                          return bind12(objIn("output")(o))(function(out) {
                                            return bind12(decInt("bytes")(out))(function(bytes) {
                                              return bind12(decInt("errorBytes")(out))(function(errorBytes) {
                                                return bind12(decNum("firstAt")(out))(function(firstAt) {
                                                  return bind12(function() {
                                                    var v1 = bind3(lookup("events")(o))(toObject);
                                                    if (v1 instanceof Nothing) {
                                                      return new Right(Nothing.value);
                                                    }
                                                    if (v1 instanceof Just) {
                                                      return bind12(decInt("count")(v1.value0))(function(count$prime) {
                                                        return bind12(note("`byKind` is not an array")(bind3(lookup("byKind")(v1.value0))(toArray)))(function(kinds) {
                                                          return bind12(traverse3(kindOf)(kinds))(function(byKind) {
                                                            return bind12(decNum("firstAt")(v1.value0))(function(firstAt$prime) {
                                                              return bind12(decNum("lastAt")(v1.value0))(function(lastAt) {
                                                                return bind12(decStr("lastKind")(v1.value0))(function(lastKind) {
                                                                  return bind12(decInt("rejected")(v1.value0))(function(rejected) {
                                                                    return pure2(new Just({
                                                                      count: count$prime,
                                                                      byKind,
                                                                      firstAt: firstAt$prime,
                                                                      lastAt,
                                                                      lastKind,
                                                                      rejected
                                                                    }));
                                                                  });
                                                                });
                                                              });
                                                            });
                                                          });
                                                        });
                                                      });
                                                    }
                                                    throw new Error("Failed pattern match at ADW.Job.Report (line 414, column 13 - line 424, column 91): " + [v1.constructor.name]);
                                                  }())(function(events) {
                                                    return bind12(function() {
                                                      var v1 = bind3(lookup("usage")(o))(toObject);
                                                      if (v1 instanceof Nothing) {
                                                        return new Right(Nothing.value);
                                                      }
                                                      if (v1 instanceof Just) {
                                                        return bind12(decInt("tokens")(v1.value0))(function(tokens) {
                                                          return bind12(decInt("messages")(v1.value0))(function(messages) {
                                                            return bind12(decInt("unmetered")(v1.value0))(function(unmetered) {
                                                              return bind12(decInt("limit")(v1.value0))(function(limit) {
                                                                return pure2(new Just({
                                                                  tokens,
                                                                  messages,
                                                                  unmetered,
                                                                  limit
                                                                }));
                                                              });
                                                            });
                                                          });
                                                        });
                                                      }
                                                      throw new Error("Failed pattern match at ADW.Job.Report (line 426, column 12 - line 433, column 57): " + [v1.constructor.name]);
                                                    }())(function(usage) {
                                                      var stoppedBy = function() {
                                                        var v1 = decStr("stoppedBy")(o);
                                                        if (v1 instanceof Right) {
                                                          return v1.value0;
                                                        }
                                                        if (v1 instanceof Left) {
                                                          return "";
                                                        }
                                                        throw new Error("Failed pattern match at ADW.Job.Report (line 435, column 17 - line 437, column 19): " + [v1.constructor.name]);
                                                      }();
                                                      return pure2({
                                                        v,
                                                        stage,
                                                        role,
                                                        model,
                                                        worktree,
                                                        stagePid,
                                                        startedAt,
                                                        at,
                                                        state,
                                                        provider: {
                                                          pid,
                                                          state: pstate,
                                                          exitCode,
                                                          signal,
                                                          startedAt: pStarted,
                                                          exitedAt: pExited
                                                        },
                                                        deadlineAt,
                                                        endedByDeadline,
                                                        stoppedBy,
                                                        output: {
                                                          bytes,
                                                          errorBytes,
                                                          firstAt
                                                        },
                                                        events,
                                                        usage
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
var blank = function(a) {
  return {
    v: 1,
    stage: a.stage,
    role: a.role,
    model: a.model,
    worktree: a.worktree,
    stagePid: a.stagePid,
    startedAt: a.startedAt,
    at: a.startedAt,
    state: "running",
    provider: {
      pid: 0,
      state: "running",
      exitCode: -1 | 0,
      signal: "",
      startedAt: -1,
      exitedAt: -1
    },
    deadlineAt: function() {
      var $158 = a.deadlineMs > 0;
      if ($158) {
        return a.startedAt + toNumber2(a.deadlineMs);
      }
      return -1;
    }(),
    endedByDeadline: false,
    stoppedBy: "",
    output: {
      bytes: 0,
      errorBytes: 0,
      firstAt: -1
    },
    events: function() {
      if (a.events) {
        return new Just({
          count: 0,
          byKind: [],
          firstAt: -1,
          lastAt: -1,
          lastKind: "",
          rejected: 0
        });
      }
      return Nothing.value;
    }(),
    usage: function() {
      var $160 = a.limitTokens >= 0;
      if ($160) {
        return new Just({
          tokens: 0,
          messages: 0,
          unmetered: 0,
          limit: a.limitTokens
        });
      }
      return Nothing.value;
    }()
  };
};
var any3 = function(f) {
  return function(xs) {
    return length(filter(f)(xs)) > 0;
  };
};
var countAt = function(v) {
  return function(v1) {
    return function(v2) {
      if (v2 instanceof Nothing) {
        return {
          count: v1.count,
          byKind: v1.byKind,
          firstAt: v1.firstAt,
          lastAt: v1.lastAt,
          lastKind: v1.lastKind,
          rejected: v1.rejected + 1 | 0
        };
      }
      if (v2 instanceof Just) {
        var known = any3(function(k) {
          return k.kind === v2.value0;
        })(v1.byKind);
        var kept = function() {
          var $164 = known || length(v1.byKind) < kindsKept;
          if ($164) {
            return v2.value0;
          }
          return "other";
        }();
        var hasOther = any3(function(k) {
          return k.kind === "other";
        })(v1.byKind);
        var byKind = function() {
          if (known) {
            return map5(function(k) {
              var $165 = k.kind === v2.value0;
              if ($165) {
                return {
                  kind: k.kind,
                  n: k.n + 1 | 0
                };
              }
              return k;
            })(v1.byKind);
          }
          if (kept === "other" && hasOther) {
            return map5(function(k) {
              var $166 = k.kind === "other";
              if ($166) {
                return {
                  kind: k.kind,
                  n: k.n + 1 | 0
                };
              }
              return k;
            })(v1.byKind);
          }
          if (kept === "other") {
            return append1(v1.byKind)([{
              kind: "other",
              n: 1
            }]);
          }
          if (otherwise) {
            return append1(v1.byKind)([{
              kind: v2.value0,
              n: 1
            }]);
          }
          throw new Error("Failed pattern match at ADW.Job.Report (line 223, column 5 - line 227, column 51): " + []);
        }();
        return {
          rejected: v1.rejected,
          count: v1.count + 1 | 0,
          byKind,
          firstAt: function() {
            var $167 = v1.firstAt < 0;
            if ($167) {
              return v;
            }
            return v1.firstAt;
          }(),
          lastAt: v,
          lastKind: v2.value0
        };
      }
      throw new Error("Failed pattern match at ADW.Job.Report (line 213, column 1 - line 213, column 54): " + [v.constructor.name, v1.constructor.name, v2.constructor.name]);
    };
  };
};
var observe = function(r) {
  return function(o) {
    var provider$prime = {
      exitCode: r.provider.exitCode,
      exitedAt: r.provider.exitedAt,
      signal: r.provider.signal,
      state: r.provider.state,
      pid: function() {
        var $169 = o.pid > 0;
        if ($169) {
          return o.pid;
        }
        return r.provider.pid;
      }(),
      startedAt: function() {
        var $170 = o.pid > 0 && r.provider.startedAt < 0;
        if ($170) {
          return o.at;
        }
        return r.provider.startedAt;
      }()
    };
    var firstOut = function() {
      var $171 = r.output.firstAt < 0 && (o.outBytes > 0 || o.errBytes > 0);
      if ($171) {
        return o.at;
      }
      return r.output.firstAt;
    }();
    return {
      v: r.v,
      stage: r.stage,
      role: r.role,
      model: r.model,
      worktree: r.worktree,
      stagePid: r.stagePid,
      startedAt: r.startedAt,
      state: r.state,
      deadlineAt: r.deadlineAt,
      endedByDeadline: r.endedByDeadline,
      at: o.at,
      provider: provider$prime,
      output: {
        bytes: o.outBytes,
        errorBytes: o.errBytes,
        firstAt: firstOut
      },
      events: map12(function(e) {
        return foldl2(countAt(o.at))(e)(map5(eventOf)(o.lines));
      })(r.events),
      stoppedBy: o.stoppedBy,
      usage: map12(function(u) {
        return {
          limit: u.limit,
          tokens: max3(u.tokens)(o.tokens),
          messages: o.messages,
          unmetered: o.unmetered
        };
      })(r.usage)
    };
  };
};
var endedCalls = function(v) {
  if (v instanceof Nothing) {
    return 0;
  }
  if (v instanceof Just) {
    var nOf = function(kind) {
      return foldl2(function(n) {
        return function(k) {
          var $173 = k.kind === kind;
          if ($173) {
            return n + k.n | 0;
          }
          return n;
        };
      })(0)(v.value0.byKind);
    };
    var raw = nOf("stream_event/message_stop");
    var anyRaw = any3(function(k) {
      return length(split("stream_event/")(k.kind)) > 1;
    })(v.value0.byKind);
    var $174 = raw > 0;
    if ($174) {
      return raw;
    }
    var $175 = !anyRaw && nOf("user/tool_result") > 0;
    if ($175) {
      return 1;
    }
    return 0;
  }
  throw new Error("Failed pattern match at ADW.Job.Report (line 313, column 1 - line 313, column 34): " + [v.constructor.name]);
};
var changes = function(before) {
  return function(now) {
    return append1(function() {
      var $177 = before.output.firstAt < 0 && now.output.firstAt >= 0;
      if ($177) {
        return [new FirstOutput(now.output.firstAt)];
      }
      return [];
    }())(append1(function() {
      if (now.events instanceof Just && before.events instanceof Just) {
        return mapMaybe(function(k) {
          var $180 = any3(function(x) {
            return x.kind === k.kind;
          })(before.events.value0.byKind);
          if ($180) {
            return Nothing.value;
          }
          return new Just(new NewKind(k.kind, now.events.value0.count));
        })(now.events.value0.byKind);
      }
      return [];
    }())(append1(function() {
      if (now.usage instanceof Just && before.usage instanceof Just) {
        if (endedCalls(before.events) === 0 && (endedCalls(now.events) > 0 && now.usage.value0.tokens === 0)) {
          return [new UsageSilent(endedCalls(now.events), now.usage.value0.limit)];
        }
        if (before.usage.value0.tokens === 0 && now.usage.value0.tokens > 0) {
          return [new UsageAt(now.usage.value0.tokens, now.usage.value0.limit)];
        }
        if (now.usage.value0.tokens > before.usage.value0.tokens && markOf(now.usage.value0.tokens)(now.usage.value0.limit) > markOf(before.usage.value0.tokens)(before.usage.value0.limit)) {
          return [new UsageAt(now.usage.value0.tokens, now.usage.value0.limit)];
        }
        if (otherwise) {
          return [];
        }
      }
      return [];
    }())(append1(function() {
      var $187 = now.stoppedBy === "token-limit" && before.stoppedBy !== "token-limit";
      if ($187) {
        return [new StoppedAtLimit(fromMaybe(0)(map12(function(v) {
          return v.tokens;
        })(now.usage)))];
      }
      return [];
    }())(function() {
      var $188 = before.provider.state === "running" && now.provider.state !== "running";
      if ($188) {
        return [new ProviderOver(now.provider.exitCode, now.endedByDeadline, now.provider.exitedAt)];
      }
      return [];
    }()))));
  };
};
var sameSeeing = function(a) {
  return function(b) {
    return a.provider.pid === b.provider.pid && (a.provider.state === b.provider.state && (a.provider.exitCode === b.provider.exitCode && (a.provider.signal === b.provider.signal && (a.provider.startedAt === b.provider.startedAt && (a.provider.exitedAt === b.provider.exitedAt && (a.output.bytes === b.output.bytes && (a.output.errorBytes === b.output.errorBytes && (a.output.firstAt === b.output.firstAt && (a.stoppedBy === b.stoppedBy && (all2(identity6)(function() {
      if (a.events instanceof Nothing && b.events instanceof Nothing) {
        return [true];
      }
      if (a.events instanceof Just && b.events instanceof Just) {
        return [a.events.value0.count === b.events.value0.count, a.events.value0.rejected === b.events.value0.rejected, all2(function(k) {
          return any3(function(l) {
            return l.kind === k.kind && l.n === k.n;
          })(b.events.value0.byKind);
        })(a.events.value0.byKind)];
      }
      return [false];
    }()) && all2(identity6)(function() {
      if (a.usage instanceof Nothing && b.usage instanceof Nothing) {
        return [true];
      }
      if (a.usage instanceof Just && b.usage instanceof Just) {
        return [a.usage.value0.tokens === b.usage.value0.tokens, a.usage.value0.messages === b.usage.value0.messages, a.usage.value0.unmetered === b.usage.value0.unmetered, a.usage.value0.limit === b.usage.value0.limit];
      }
      return [false];
    }())))))))))));
  };
};

// output/ADW.Job.Live/index.js
var notEq3 = /* @__PURE__ */ notEq(/* @__PURE__ */ eqMaybe(eqString));
var reportEveryMs = 1000;
var nothing = function(at) {
  return {
    at,
    pid: 0,
    running: false,
    exitCode: -1 | 0,
    signal: "",
    byDeadline: false,
    outBytes: 0,
    errBytes: 0,
    lines: [],
    tokens: 0,
    outputTokens: 0,
    cacheRead: 0,
    messages: 0,
    unmetered: 0,
    stoppedBy: ""
  };
};
var looksKept = function __do() {
  var hooked = getEnv("ADW_TEST_HOOKS")();
  var asked = getEnv("ADW_TEST_NO_REPORT")();
  var $15 = notEq3(hooked)(new Just("1"));
  if ($15) {
    return -1 | 0;
  }
  if (asked instanceof Just && asked.value0 === "1") {
    return 0;
  }
  if (asked instanceof Just && asked.value0 === "2") {
    return 1;
  }
  return -1 | 0;
};
var endOf = function(s) {
  return function(code) {
    return {
      at: s.last.at,
      pid: s.report.provider.pid,
      exitCode: code,
      signal: s.last.signal,
      byDeadline: code === 124,
      stoppedBy: s.last.stoppedBy
    };
  };
};
var open = function(out) {
  return function(a) {
    return function __do() {
      var kept = looksKept();
      var seen = $$new({
        report: blank(a),
        last: nothing(a.startedAt)
      })();
      var looks = $$new(0)();
      var writtenAt = $$new(a.startedAt)();
      var file = out + "/report.json";
      var keep = function(again) {
        return function(text) {
          return function __do() {
            var n = read(looks)();
            (function() {
              if (again) {
                return write(n + 1 | 0)(looks)();
              }
              return unit;
            })();
            var $20 = kept < 0 || n < kept;
            if ($20) {
              writeAtomic(file)(text)();
              return makePrivate(file)();
            }
            return unit;
          };
        };
      };
      return {
        look: function(o) {
          return function __do() {
            var s = read(seen)();
            var r = observe(s.report)(o);
            write({
              report: r,
              last: o
            })(seen)();
            var wrote = read(writtenAt)();
            var $21 = sameSeeing(s.report)(r) && o.at - wrote < toNumber2(reportEveryMs);
            if ($21) {
              return unit;
            }
            keep(true)(encodeReport(r))();
            return write(o.at)(writtenAt)();
          };
        },
        over: function(code) {
          return function __do() {
            var s = read(seen)();
            keep(false)(encodeReport(over(s.report)(endOf(s)(code))))();
            return nowMs();
          };
        }
      };
    };
  };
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
var _countPrefix = function(fallback) {
  return function(unsafeCodePointAt0) {
    if (hasStringIterator) {
      return function(pred) {
        return function(str) {
          var iter = str[Symbol.iterator]();
          for (var cpCount = 0;; ++cpCount) {
            var o = iter.next();
            if (o.done)
              return cpCount;
            var cp = unsafeCodePointAt0(o.value);
            if (!pred(cp))
              return cpCount;
          }
        };
      };
    }
    return fallback;
  };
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
var toCharArray = function(s) {
  return s.split("");
};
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
var _lastIndexOf = function(just) {
  return function(nothing) {
    return function(x) {
      return function(s) {
        var i = s.lastIndexOf(x);
        return i === -1 ? nothing : just(i);
      };
    };
  };
};
var take2 = function(n) {
  return function(s) {
    return s.substr(0, n);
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
var lastIndexOf = /* @__PURE__ */ function() {
  return _lastIndexOf(Just.create)(Nothing.value);
}();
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
var lastIndexOf2 = function(p) {
  return function(s) {
    return map6(function(i) {
      return length3(take2(i)(s));
    })(lastIndexOf(p)(s));
  };
};
var indexOf2 = function(p) {
  return function(s) {
    return map6(function(i) {
      return length3(take2(i)(s));
    })(indexOf(p)(s));
  };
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
var take3 = /* @__PURE__ */ _take(takeFallback);
var drop3 = function(n) {
  return function(s) {
    return drop2(length2(take3(n)(s)))(s);
  };
};
var countTail = function($copy_p) {
  return function($copy_s) {
    return function($copy_accum) {
      var $tco_var_p = $copy_p;
      var $tco_var_s = $copy_s;
      var $tco_done = false;
      var $tco_result;
      function $tco_loop(p, s, accum) {
        var v = uncons2(s);
        if (v instanceof Just) {
          var $61 = p(v.value0.head);
          if ($61) {
            $tco_var_p = p;
            $tco_var_s = v.value0.tail;
            $copy_accum = accum + 1 | 0;
            return;
          }
          $tco_done = true;
          return accum;
        }
        $tco_done = true;
        return accum;
      }
      while (!$tco_done) {
        $tco_result = $tco_loop($tco_var_p, $tco_var_s, $copy_accum);
      }
      return $tco_result;
    };
  };
};
var countFallback = function(p) {
  return function(s) {
    return countTail(p)(s)(0);
  };
};
var countPrefix2 = /* @__PURE__ */ _countPrefix(countFallback)(unsafeCodePointAt0);
var takeWhile2 = function(p) {
  return function(s) {
    return take3(countPrefix2(p)(s))(s);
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
var pure3 = /* @__PURE__ */ pure(applicativeEffect);
var map7 = /* @__PURE__ */ map(functorEffect);
var show23 = /* @__PURE__ */ show(showInt);
var eqArray2 = /* @__PURE__ */ eqArray(eqString);
var notEq4 = /* @__PURE__ */ notEq(eqArray2);
var nub2 = /* @__PURE__ */ nub(ordString);
var map13 = /* @__PURE__ */ map(functorArray);
var bind13 = /* @__PURE__ */ bind(bindEither);
var pure1 = /* @__PURE__ */ pure(applicativeEither);
var bind22 = /* @__PURE__ */ bind(bindMaybe);
var identity7 = /* @__PURE__ */ identity(categoryFn);
var append12 = /* @__PURE__ */ append(semigroupArray);
var eq3 = /* @__PURE__ */ eq(/* @__PURE__ */ eqMaybe(eqString));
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
      return pure3(unit);
    }
    throw new Error("Failed pattern match at ADW.Codex (line 412, column 1 - line 412, column 67): " + [v.constructor.name, v1.constructor.name]);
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
      return map7(Just.create)(readText(path))();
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
  throw new Error("Failed pattern match at ADW.Codex (line 101, column 1 - line 101, column 47): " + [job.constructor.name]);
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
  return "the command ended with the exit code " + (show23(code) + " before a turn that stands");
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
  var $87 = contains("limit")(low) || contains("quota")(low);
  if ($87) {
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
    if (length(ev.models) > 0 && notEq4(nub2(ev.models))([model])) {
      return new OtherModel(ev.models);
    }
    if (otherwise) {
      return Success.value;
    }
    throw new Error("Failed pattern match at ADW.Codex (line 226, column 1 - line 226, column 37): " + [model.constructor.name, ev.constructor.name]);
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
            v: jArr(map13(jStr)(outcome.models))
          }, {
            k: "identity",
            v: jStr(outcome.identity)
          }, {
            k: "sandbox",
            v: jStr(fromMaybe("")(job.sandbox))
          }, {
            k: "items",
            v: enc(map13(function(t) {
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
              throw new Error("Failed pattern match at ADW.Codex (line 385, column 23 - line 387, column 144): " + [outcome.usage.constructor.name]);
            }()
          }]));
        };
      };
    };
  };
};
var execArgs = function(job) {
  return bind13(function() {
    if (job.sandbox instanceof Just && (job.sandbox.value0 === "read-only" || job.sandbox.value0 === "workspace-write")) {
      return new Right(job.sandbox.value0);
    }
    return new Left("--sandbox is one of read-only, workspace-write (it is never taken from a configuration)");
  }())(function(sandbox) {
    return bind13(function() {
      if (job.model instanceof Just && job.model.value0 !== "") {
        return new Right(job.model.value0);
      }
      return new Left("no --model: a job of Codex runs the model the ledger names, and no other");
    }())(function(model) {
      return bind13(function() {
        if (job.cwd instanceof Just) {
          return new Right(job.cwd.value0);
        }
        if (job.cwd instanceof Nothing) {
          return new Left("no --cwd <folder>");
        }
        throw new Error("Failed pattern match at ADW.Codex (line 118, column 10 - line 120, column 40): " + [job.cwd.constructor.name]);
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
  throw new Error("Failed pattern match at ADW.Codex (line 421, column 1 - line 421, column 51): " + [v.constructor.name]);
};
var readEvents = function(text) {
  var named = function(o) {
    return either($$const([]))(function(m) {
      return [m];
    })(decStr("model")(o));
  };
  var maybeObject = function(line) {
    return eitherToMaybe(bind13(parse(line))(decObj("an event")));
  };
  var inner = function(key) {
    return function(o) {
      var v = lookup(key)(o);
      if (v instanceof Just) {
        return eitherToMaybe(bind13(parse(compact(v.value0)))(decObj(key)));
      }
      if (v instanceof Nothing) {
        return Nothing.value;
      }
      throw new Error("Failed pattern match at ADW.Codex (line 165, column 17 - line 167, column 23): " + [v.constructor.name]);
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
    throw new Error("Failed pattern match at ADW.Codex (line 196, column 16 - line 198, column 18): " + [v.constructor.name]);
  };
  var saidOf = function(o) {
    var v = bind22(inner("error")(o))(function(e) {
      return eitherToMaybe(decStr("message")(e));
    });
    if (v instanceof Just) {
      return v.value0;
    }
    if (v instanceof Nothing) {
      return either($$const(""))(identity7)(decStr("message")(o));
    }
    throw new Error("Failed pattern match at ADW.Codex (line 190, column 14 - line 192, column 63): " + [v.constructor.name]);
  };
  var usageOf = function(o) {
    var v = inner("usage")(o);
    if (v instanceof Nothing) {
      return Nothing.value;
    }
    if (v instanceof Just) {
      return eitherToMaybe(bind13(decInt("input_tokens")(v.value0))(function(input) {
        return bind13(decInt("cached_input_tokens")(v.value0))(function(cached) {
          return bind13(decInt("output_tokens")(v.value0))(function(output) {
            return pure1({
              input,
              cached,
              output
            });
          });
        });
      }));
    }
    throw new Error("Failed pattern match at ADW.Codex (line 181, column 15 - line 187, column 37): " + [v.constructor.name]);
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
            failures: append12(ev.failures)([saidOf(o)])
          };
        }
        if (v.value0 === "error") {
          return {
            completed: ev.completed,
            usage: ev.usage,
            models: ev.models,
            items: ev.items,
            failures: append12(ev.failures)([saidOf(o)])
          };
        }
        if (v.value0 === "thread.started") {
          return {
            completed: ev.completed,
            failures: ev.failures,
            usage: ev.usage,
            items: ev.items,
            models: append12(ev.models)(named(o))
          };
        }
        if (v.value0 === "turn.started") {
          return {
            completed: ev.completed,
            failures: ev.failures,
            usage: ev.usage,
            items: ev.items,
            models: append12(ev.models)(named(o))
          };
        }
        if (v.value0 === "item.completed") {
          return {
            completed: ev.completed,
            failures: ev.failures,
            models: ev.models,
            usage: ev.usage,
            items: append12(ev.items)(itemType(o))
          };
        }
        if (v.value0 === "item.done") {
          return {
            completed: ev.completed,
            failures: ev.failures,
            models: ev.models,
            usage: ev.usage,
            items: append12(ev.items)(itemType(o))
          };
        }
        return ev;
      }
      throw new Error("Failed pattern match at ADW.Codex (line 169, column 15 - line 179, column 14): " + [v.constructor.name]);
    };
  };
  return foldl2(step)(emptyEvents)(catMaybes(map13(maybeObject)(split(`
`)(text))));
};
var outcomeOf = function(model) {
  return function(code) {
    return function(text) {
      return function(elapsed) {
        var $119 = code !== 0 && code !== 1;
        if ($119) {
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
        throw new Error("Failed pattern match at ADW.Codex (line 272, column 7 - line 289, column 14): " + [v.constructor.name]);
      };
    };
  };
};
var launch = function(job) {
  return function(k) {
    var v = providerCommand(job);
    if (v instanceof Left) {
      return k(new Left(v.value0));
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
          throw new Error("Failed pattern match at ADW.Codex (line 334, column 12 - line 336, column 25): " + [job.cwd.constructor.name]);
        }();
        var $129 = !there;
        if ($129) {
          return k(new Left("the prompt file is not there: " + job.promptFile))();
        }
        if (taken) {
          return k(new Left("the folder of the job is there already: " + (job.out + " (give a folder that is not there yet: nothing of an old job is overwritten)")))();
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
          return k(new Left(v1.value0))();
        }
        if (v1 instanceof Right) {
          var prompt = readText(job.promptFile)();
          var pid = thisPid();
          var started = nowMs();
          var eyes = open(job.out)({
            stage: "codex",
            role: function() {
              var $133 = eq3(job.sandbox)(new Just("read-only"));
              if ($133) {
                return "review";
              }
              return "build";
            }(),
            model: fromMaybe("")(job.model),
            worktree: cwd,
            stagePid: pid,
            startedAt: started,
            deadlineMs: job.deadlineMs,
            events: true,
            limitTokens: -1 | 0
          })();
          return runObserved(job.out + "/stdout.jsonl")(job.out + "/stderr.log")(prompt)(v.value0)(v1.value0)(cwd)(job.deadlineMs)(true)(0)(reportEveryMs)(eyes.look)(function(code) {
            return function __do() {
              var ended = eyes.over(code)();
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
              return k(new Right(outcome.exit))();
            };
          })();
        }
        throw new Error("Failed pattern match at ADW.Codex (line 340, column 10 - line 360, column 33): " + [v1.constructor.name]);
      };
    }
    throw new Error("Failed pattern match at ADW.Codex (line 329, column 16 - line 360, column 33): " + [v.constructor.name]);
  };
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
      throw new Error("Failed pattern match at ADW.Codex (line 94, column 25 - line 96, column 24): " + [v.constructor.name]);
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
          throw new Error("Failed pattern match at ADW.Codex (line 82, column 28 - line 92, column 61): " + [v1.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Codex (line 80, column 17 - line 92, column 61): " + [v.constructor.name]);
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
  var refused = function(why) {
    return function __do() {
      error3("adw-codex: " + why)();
      return setExitCode(2)();
    };
  };
  var v = parseJob(args);
  if (v instanceof Left) {
    return refused(v.value0);
  }
  if (v instanceof Right) {
    if (v.value0.promptFile === "" || v.value0.out === "") {
      return refused("no --prompt <file> and --out <folder>");
    }
    if (otherwise) {
      return launch(v.value0)(function(result) {
        if (result instanceof Left) {
          return refused(result.value0);
        }
        if (result instanceof Right) {
          return setExitCode(result.value0);
        }
        throw new Error("Failed pattern match at ADW.Codex (line 314, column 42 - line 316, column 39): " + [result.constructor.name]);
      });
    }
  }
  throw new Error("Failed pattern match at ADW.Codex (line 310, column 12 - line 316, column 39): " + [v.constructor.name]);
};

// output/ADW.Args/index.js
var map8 = /* @__PURE__ */ map(functorArray);
var error4 = /* @__PURE__ */ error2(monadEffectEffect);
var elem4 = /* @__PURE__ */ elem2(eqString);
var append13 = /* @__PURE__ */ append(semigroupArray);
var valuesOf = function(key) {
  return function(flags) {
    return map8(function(v) {
      return v.v;
    })(filter(function(f) {
      return f.k === key;
    })(flags));
  };
};
var valueOf = function(key) {
  return function(fallback) {
    return function(flags) {
      return fromMaybe(fallback)(last(map8(function(v) {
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
      error4(tool + (": " + why))();
      return setExitCode(2)();
    };
  };
};
var parse2 = function(valueFlags) {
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
          if (v1 instanceof Just && elem4(v.value0.head)(valueFlags)) {
            $tco_var_acc = append13(acc)([{
              k: v.value0.head,
              v: v1.value0.head
            }]);
            $copy_rest = v1.value0.tail;
            return;
          }
          var $19 = v.value0.head === "--json";
          if ($19) {
            $tco_var_acc = append13(acc)([{
              k: "--json",
              v: ""
            }]);
            $copy_rest = v.value0.tail;
            return;
          }
          var $20 = elem4(v.value0.head)(valueFlags);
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
var on2 = function(name) {
  return function(flags) {
    return elem4(name)(map8(function(v) {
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
var show3 = /* @__PURE__ */ show(showInt);
var map9 = /* @__PURE__ */ map(functorArray);
var bind4 = /* @__PURE__ */ bind(bindEither);
var bind14 = /* @__PURE__ */ bind(bindMaybe);
var eqEither2 = /* @__PURE__ */ eqEither(eqString);
var eq4 = /* @__PURE__ */ eq(/* @__PURE__ */ eqEither2(eqInt));
var show1 = /* @__PURE__ */ show(showNumber);
var eq13 = /* @__PURE__ */ eq(/* @__PURE__ */ eqEither2(eqBoolean));
var identity8 = /* @__PURE__ */ identity(categoryFn);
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
  return w.name + (" " + (show3(round2(w.usedPercent)) + (" % used, resets at " + (show3(round2(w.resetsAt)) + (" (" + (utcStamp(w.resetsAt * 1000) + ")"))))));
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
  return joinWith("; ")(map9(windowSaid)(r.windows)) + function() {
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
var eitherToMaybe2 = function(v) {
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
      return eitherToMaybe2(bind4(parse(compact(v.value0)))(decObj(key)));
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
      return bind4(parse(compact(v.value0)))(decObj("rateLimits"));
    }
    if (v instanceof Nothing) {
      return new Left("the answer has no rate limits");
    }
    throw new Error("Failed pattern match at ADW.Route (line 277, column 12 - line 279, column 52): " + [v.constructor.name]);
  }();
  var v = lookup("rateLimitsByLimitId")(result);
  if (v instanceof Just) {
    var v1 = bind4(parse(compact(v.value0)))(decObj("rateLimitsByLimitId"));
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
  var v = bind14(inner("error")(o))(function(e) {
    return eitherToMaybe2(decStr("message")(e));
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
      return eitherToMaybe2(bind4(parse(line))(decObj("a line")));
    };
    var isIt = function(o) {
      return eq4(decInt("id")(o))(new Right(wanted)) && !member("method")(o);
    };
    var v = filter(isIt)(catMaybes(map9(maybeObject)(split(`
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
        return bind4(either(function(v1) {
          return new Left("the used percent of the " + (name + " window is not a number"));
        })(Right.create)(decNum("usedPercent")(v.value0)))(function(used) {
          return bind4(either(function(v1) {
            return new Left("the " + (name + " window has no reset time that can be read"));
          })(Right.create)(decNum("resetsAt")(v.value0)))(function(resetSeconds) {
            var reset = resetSeconds * 1000;
            var $88 = used < 0 || used > 100;
            if ($88) {
              return new Left("the used percent of the " + (name + (" window is not a percentage: " + show1(used))));
            }
            var $89 = reset <= now;
            if ($89) {
              return new Left("the " + (name + (" window reset at " + (utcStamp(reset) + ", before this reading: the reading is stale; read again"))));
            }
            return new Right({
              name,
              usedPercent: used,
              resetsAt: resetSeconds,
              durationMins: eitherToMaybe2(decNum("windowDurationMins")(v.value0))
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
    return bind4(snapshotOf(result))(function(snapshot) {
      return bind4(windowOf(now)("primary")(snapshot))(function(primary) {
        return bind4(windowOf(now)("secondary")(snapshot))(function(secondary) {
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
            return either(Unreadable.create)(identity8)(readingOf(now)(v1.value0));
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
      var v1 = bind14(inner("result")(v.value0))(inner("config"));
      if (v1 instanceof Nothing) {
        return new Left("the answer of the configuration has no config");
      }
      if (v1 instanceof Just) {
        var v2 = either(function(v3) {
          return "";
        })(identity8)(decStr("model_provider")(v1.value0));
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

// output/ADW.Workspace/index.js
var pure4 = /* @__PURE__ */ pure(applicativeEffect);
var elem5 = /* @__PURE__ */ elem2(eqString);
var map10 = /* @__PURE__ */ map(functorArray);
var bind15 = /* @__PURE__ */ bind(bindEither);
var lmap2 = /* @__PURE__ */ lmap(bifunctorEither);
var pure12 = /* @__PURE__ */ pure(applicativeEither);
var map14 = /* @__PURE__ */ map(functorEffect);
var map23 = /* @__PURE__ */ map(functorEither);
var traverse4 = /* @__PURE__ */ traverse(traversableArray);
var traverse1 = /* @__PURE__ */ traverse4(applicativeEffect);
var sequence2 = /* @__PURE__ */ sequence(traversableArray)(applicativeEither);
var append14 = /* @__PURE__ */ append(semigroupOrdering);
var compare3 = /* @__PURE__ */ compare(ordNumber);
var compare12 = /* @__PURE__ */ compare(ordInt);
var bind23 = /* @__PURE__ */ bind(bindMaybe);
var traverse22 = /* @__PURE__ */ traverse4(applicativeEither);
var nub3 = /* @__PURE__ */ nub(ordString);
var append22 = /* @__PURE__ */ append(semigroupArray);
var show4 = /* @__PURE__ */ show(showInt);
var maximum2 = /* @__PURE__ */ maximum(ordInt)(foldableArray);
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
var stageDir = function(agents) {
  return function(id) {
    return function(run) {
      return function(stage) {
        return stagesDir(agents)(id)(run) + ("/" + stage);
      };
    };
  };
};
var releaseAttempt = function(dir) {
  return removeDirWithOnly(dir)(["attempt.json"]);
};
var releaseAttemptIn = function(stages) {
  return function(stage) {
    return function(dir) {
      return function __do() {
        var givenBack = releaseAttempt(dir)();
        removeDirWithOnly(stages + ("/" + stage))([])();
        return givenBack;
      };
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
    var $50 = k.word === word;
    if ($50) {
      return new Just(k.kind);
    }
    return Nothing.value;
  };
  return fromMaybe("document")(head(mapMaybe(kindOf)(kinds)));
};
var isLegacyId = function(text) {
  var crockford = split("")("0123456789ABCDEFGHJKMNPQRSTVWXYZ");
  return length3(text) === legacyIdLength && all2(function(c) {
    return elem5(c)(crockford);
  })(split("")(text));
};
var isHexOf = function(n) {
  return function(text) {
    var hexDigits = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "a", "b", "c", "d", "e", "f"];
    return length3(text) === n && all2(function(c) {
      return elem5(c)(hexDigits);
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
    v: jArr(map10(jStr)(w.issues))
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
    v: jArr(map10(jStr)(r.parents))
  }, {
    k: "children",
    v: jArr(map10(jStr)(r.children))
  }, {
    k: "related",
    v: jArr(map10(jStr)(r.related))
  }, {
    k: "artifacts",
    v: jArr(map10(encodeArtifact)(r.artifacts))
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
  return bind15(bind15(lmap2(function(v) {
    return "workspace.json: " + v;
  })(parse(text)))(decObj("workspace.json")))(function(o) {
    return bind15(decInt("schema")(o))(function(schema) {
      return bind15(note("workspace.json: the schema is not 1")(function() {
        var $51 = schema === 1;
        if ($51) {
          return new Just(unit);
        }
        return Nothing.value;
      }()))(function() {
        return bind15(decStr("id")(o))(function(id) {
          return bind15(decStr("createdAt")(o))(function(createdAt) {
            return bind15(decNum("createdAtMs")(o))(function(createdAtMs) {
              return bind15(decStr("description")(o))(function(description) {
                return bind15(decStr("repository")(o))(function(repository) {
                  return bind15(decArrStr("issues")(o))(function(issues) {
                    return pure12({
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
      var $52 = !there;
      if ($52) {
        return new Left("`" + (id + ("` is not a workspace of the new layout: " + (workspaceFile(agents)(id) + " is not there"))));
      }
      var text = readText(workspaceFile(agents)(id))();
      return bind15(lmap2(function(v) {
        return v + (" (" + (workspaceFile(agents)(id) + ")"));
      })(decodeWorkspace(text)))(function(w) {
        return bind15(note("workspace.json names the workspace `" + (w.id + ("`, in the folder of `" + (id + "`: ambiguous"))))(function() {
          var $53 = w.id === id;
          if ($53) {
            return new Just(unit);
          }
          return Nothing.value;
        }()))(function() {
          return pure12(w);
        });
      });
    };
  };
};
var readWorkspace = function(agents) {
  return function(id) {
    if (!safeName(id)) {
      return pure4(new Left("`" + (id + "` is not a name a workspace can have: no slash, no `..`, never empty")));
    }
    if (otherwise) {
      return readWorkspace$prime(agents)(id);
    }
    throw new Error("Failed pattern match at ADW.Workspace (line 366, column 1 - line 366, column 70): " + [agents.constructor.name, id.constructor.name]);
  };
};
var layoutOf = function(agents) {
  return function(id) {
    if (!safeName(id)) {
      return pure4(new Left("`" + (id + "` is not a name a workspace can have: no slash, no `..`, never empty")));
    }
    if (otherwise) {
      return function __do() {
        var hasWorkspace = pathExists(workspaceFile(agents)(id))();
        if (hasWorkspace) {
          return map14(map23(RunLayout.create))(readWorkspace(agents)(id))();
        }
        var $59 = isHexOf(newIdLength)(id);
        if ($59) {
          return new Left("`" + (id + ("` is shaped like a workspace of the new layout but has no workspace.json: ambiguous. " + "Make it (`ws new`), or give a name that is not eight lowercase hex characters.")));
        }
        return new Right(LegacyLayout.value);
      };
    }
    throw new Error("Failed pattern match at ADW.Workspace (line 419, column 1 - line 419, column 62): " + [agents.constructor.name, id.constructor.name]);
  };
};
var workspaceExists = function(agents) {
  return function(id) {
    if (!safeName(id)) {
      return pure4(new Left("`" + (id + "` is not a name a workspace can have")));
    }
    if (isHexOf(newIdLength)(id)) {
      return function __do() {
        var r = readWorkspace(agents)(id)();
        return map23($$const(true))(r);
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
      return pure4(new Left("`" + (id + ("` is not the id of a workspace: eight lowercase hex characters, or ten of the old layout " + "(Crockford's alphabet, uppercase: 0-9 A-H J K M N P-T V-Z)"))));
    }
    throw new Error("Failed pattern match at ADW.Workspace (line 435, column 1 - line 435, column 70): " + [agents.constructor.name, id.constructor.name]);
  };
};
var decodeRun = function(text) {
  return bind15(bind15(lmap2(function(v) {
    return "run.json: " + v;
  })(parse(text)))(decObj("run.json")))(function(o) {
    return bind15(decInt("schema")(o))(function(schema) {
      return bind15(note("run.json: the schema is not 1")(function() {
        var $63 = schema === 1;
        if ($63) {
          return new Just(unit);
        }
        return Nothing.value;
      }()))(function() {
        return bind15(decStr("id")(o))(function(id) {
          return bind15(decStr("workspace")(o))(function(workspace) {
            return bind15(decStr("createdAt")(o))(function(createdAt) {
              return bind15(decNum("createdAtMs")(o))(function(createdAtMs) {
                return bind15(decInt("sequence")(o))(function(sequence1) {
                  return bind15(decStr("description")(o))(function(description) {
                    return pure12({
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
        var $64 = !there;
        if ($64) {
          return new Left("the workspace `" + (id + ("` has no run `" + (run + "`"))));
        }
        var text = readText(runFile(agents)(id)(run))();
        return bind15(lmap2(function(v) {
          return v + (" (" + (runFile(agents)(id)(run) + ")"));
        })(decodeRun(text)))(function(r) {
          return bind15(note("run.json of the run `" + (run + ("` names another workspace (`" + (r.workspace + ("`) or another run (`" + (r.id + "`): ambiguous"))))))(function() {
            var $65 = r.workspace === id && r.id === run;
            if ($65) {
              return new Just(unit);
            }
            return Nothing.value;
          }()))(function() {
            return pure12(r);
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
        return pure4(new Left("`" + (run + "` is not the id of a run: eight lowercase hex characters")));
      }
      if (otherwise) {
        return readRun$prime(agents)(id)(run);
      }
      throw new Error("Failed pattern match at ADW.Workspace (line 394, column 1 - line 394, column 68): " + [agents.constructor.name, id.constructor.name, run.constructor.name]);
    };
  };
};
var runsOf = function(agents) {
  return function(id) {
    return function __do() {
      var there = pathExists(runsDir(agents)(id))();
      var $69 = !there;
      if ($69) {
        return new Right([]);
      }
      var names = listDir(runsDir(agents)(id))();
      var candidates = filter(function(n) {
        return safeName(n) && isHexOf(newIdLength)(n);
      })(names);
      var read = traverse1(readRun(agents)(id))(candidates)();
      return bind15(sequence2(read))(function(runs) {
        return pure12(sortBy(function(a) {
          return function(b) {
            return append14(compare3(a.createdAtMs)(b.createdAtMs))(compare12(a.sequence)(b.sequence));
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
          return pure4(new Left("--run is eight lowercase hex characters (not `" + (given.value0 + "`)")));
        }
        if (otherwise) {
          return readRun(agents)(id)(given.value0);
        }
      }
      if (given instanceof Nothing) {
        return function __do() {
          var runsE = runsOf(agents)(id)();
          return bind15(runsE)(function(runs) {
            return note("the workspace `" + (id + ("` has no run: make one (`run new --id " + (id + "`)"))))(last(runs));
          });
        };
      }
      throw new Error("Failed pattern match at ADW.Workspace (line 616, column 30 - line 624, column 107): " + [given.constructor.name]);
    };
  };
};
var decodeArtifact = function(j) {
  return bind15(bind15(parse(compact(j)))(decObj("an artifact")))(function(a) {
    return bind15(decStr("path")(a))(function(path) {
      return bind15(decStr("kind")(a))(function(kind) {
        return bind15(decBool("origin")(a))(function(origin) {
          return bind15(decStr("registeredAt")(a))(function(registeredAt) {
            return pure12({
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
  return bind15(bind15(lmap2(function(v) {
    return "relationships.json: " + v;
  })(parse(text)))(decObj("relationships.json")))(function(o) {
    return bind15(decArrStr("parents")(o))(function(parents) {
      return bind15(decArrStr("children")(o))(function(children) {
        return bind15(decArrStr("related")(o))(function(related) {
          return bind15(note("relationships.json: `artifacts` is missing, or is not an array")(bind23(lookup("artifacts")(o))(toArray)))(function(items) {
            return bind15(traverse22(decodeArtifact)(items))(function(artifacts) {
              return pure12({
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
      var $72 = !there;
      if ($72) {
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
        return pure4(new Left("a workspace is not its own parent"));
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
              if (elem5(child)(pE$prime.value0.parents)) {
                return new Left("`" + (parent + ("` is a child of `" + (child + "` already: the link would make a cycle"))));
              }
              if (otherwise) {
                writeRelationships(agents)(child)({
                  children: cE.value0.children,
                  related: cE.value0.related,
                  artifacts: cE.value0.artifacts,
                  parents: nub3(append22(cE.value0.parents)([parent]))
                })();
                (function() {
                  if (pE.value0) {
                    return writeRelationships(agents)(parent)({
                      parents: pE$prime.value0.parents,
                      related: pE$prime.value0.related,
                      artifacts: pE$prime.value0.artifacts,
                      children: nub3(append22(pE$prime.value0.children)([child]))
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
            throw new Error("Failed pattern match at ADW.Workspace (line 481, column 11 - line 489, column 43): " + [cE.constructor.name, pE$prime.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Workspace (line 476, column 7 - line 489, column 43): " + [pE.constructor.name]);
        };
      }
      throw new Error("Failed pattern match at ADW.Workspace (line 471, column 1 - line 471, column 72): " + [agents.constructor.name, child.constructor.name, parent.constructor.name]);
    };
  };
};
var linkRelated = function(agents) {
  return function(one) {
    return function(other) {
      if (one === other) {
        return pure4(new Left("a workspace is not related to itself"));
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
                related: nub3(append22(aE.value0.related)([other]))
              })();
              writeRelationships(agents)(other)({
                parents: bE.value0.parents,
                children: bE.value0.children,
                artifacts: bE.value0.artifacts,
                related: nub3(append22(bE.value0.related)([one]))
              })();
              return new Right(unit);
            }
            if (aE instanceof Left) {
              return new Left(aE.value0);
            }
            if (bE instanceof Left) {
              return new Left(bE.value0);
            }
            throw new Error("Failed pattern match at ADW.Workspace (line 503, column 11 - line 509, column 43): " + [aE.constructor.name, bE.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Workspace (line 497, column 7 - line 509, column 43): " + [oE.constructor.name]);
        };
      }
      throw new Error("Failed pattern match at ADW.Workspace (line 492, column 1 - line 492, column 73): " + [agents.constructor.name, one.constructor.name, other.constructor.name]);
    };
  };
};
var checkedId = function(what) {
  return function __do() {
    var id = randomHex(4)();
    var $100 = isHexOf(newIdLength)(id);
    if ($100) {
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
            return pure4(new Left("no free id for a run was found in 16 tries: nothing was made"));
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
                var $105 = !made;
                if ($105) {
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
              throw new Error("Failed pattern match at ADW.Workspace (line 578, column 9 - line 596, column 29): " + [checked.constructor.name]);
            };
          }
          throw new Error("Failed pattern match at ADW.Workspace (line 573, column 3 - line 573, column 53): " + [tries.constructor.name, sequence1.constructor.name]);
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
          throw new Error("Failed pattern match at ADW.Workspace (line 569, column 7 - line 571, column 50): " + [runsE.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Workspace (line 564, column 3 - line 571, column 50): " + [lE.constructor.name]);
      };
    };
  };
};
var createWorkspace = function(agents) {
  return function(ask) {
    var takeId = function(tries) {
      if (tries <= 0) {
        return pure4(new Right(Nothing.value));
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
          throw new Error("Failed pattern match at ADW.Workspace (line 552, column 9 - line 557, column 72): " + [checked.constructor.name]);
        };
      }
      throw new Error("Failed pattern match at ADW.Workspace (line 547, column 3 - line 547, column 57): " + [tries.constructor.name]);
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
          issues: nub3(ask.issues)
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
          throw new Error("Failed pattern match at ADW.Workspace (line 541, column 19 - line 543, column 39): " + [ask.parent.constructor.name]);
        }();
        return map23($$const(w))(linked);
      }
      throw new Error("Failed pattern match at ADW.Workspace (line 525, column 5 - line 544, column 34): " + [taken.constructor.name]);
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
        throw new Error("Failed pattern match at ADW.Workspace (line 518, column 5 - line 520, column 22): " + [okE.constructor.name]);
      };
    }
    if (ask.parent instanceof Nothing) {
      return make;
    }
    throw new Error("Failed pattern match at ADW.Workspace (line 515, column 30 - line 521, column 18): " + [ask.parent.constructor.name]);
  };
};
var checkStage = function(text) {
  var letters = split("")("abcdefghijklmnopqrstuvwxyz0123456789-");
  var ok = length3(text) >= 1 && (length3(text) <= 32 && (!startsWith("-")(text) && all2(function(c) {
    return elem5(c)(letters);
  })(split("")(text))));
  if (ok) {
    return new Right(unit);
  }
  return new Left("--stage is one to thirty-two lowercase letters, digits and dashes, and does not start with a dash (not `" + (text + "`)"));
};
var checkRepoPath = function(path) {
  var parts = split("/")(path);
  var $133 = startsWith("/")(path);
  if ($133) {
    return new Left("`" + (path + "` is an absolute path: give the path of the document in the repository"));
  }
  var $134 = contains("\\")(path) || (contains(`
`)(path) || contains("\t")(path));
  if ($134) {
    return new Left("`" + (path + "` has a backslash or a line break in it"));
  }
  var $135 = elem5("..")(parts) || (elem5(".")(parts) || elem5("")(parts));
  if ($135) {
    return new Left("`" + (path + "` has an empty part, a `.` or a `..` in it"));
  }
  var $136 = !endsWith(".md")(path);
  if ($136) {
    return new Left("`" + (path + "` is not a Markdown file"));
  }
  return new Right(unit);
};
var recordArtifact = function(agents) {
  return function(id) {
    return function(path) {
      return function(kind) {
        return function(keepOrigin) {
          var v = checkRepoPath(path);
          if (v instanceof Left) {
            return pure4(new Left(v.value0));
          }
          if (v instanceof Right) {
            return function __do() {
              var rE = readRelationships(agents)(id)();
              if (rE instanceof Left) {
                return new Left(rE.value0);
              }
              if (rE instanceof Right) {
                var now = nowMs();
                var saidBefore = function() {
                  var v1 = filter(function(a) {
                    return a.path === path;
                  })(rE.value0.artifacts);
                  if (v1.length === 1) {
                    return new Just(v1[0]);
                  }
                  return Nothing.value;
                }();
                var entry = {
                  path,
                  kind: function() {
                    var $143 = kind !== "";
                    if ($143) {
                      return kind;
                    }
                    return kindOfPath(path);
                  }(),
                  origin: function() {
                    if (saidBefore instanceof Just && !keepOrigin) {
                      return saidBefore.value0.origin;
                    }
                    return keepOrigin;
                  }(),
                  registeredAt: function() {
                    if (saidBefore instanceof Just) {
                      return saidBefore.value0.registeredAt;
                    }
                    if (saidBefore instanceof Nothing) {
                      return utcStamp(now);
                    }
                    throw new Error("Failed pattern match at ADW.Workspace (line 359, column 29 - line 361, column 40): " + [saidBefore.constructor.name]);
                  }()
                };
                writeRelationships(agents)(id)({
                  parents: rE.value0.parents,
                  children: rE.value0.children,
                  related: rE.value0.related,
                  artifacts: append22(filter(function(a) {
                    return a.path !== path;
                  })(rE.value0.artifacts))([entry])
                })();
                return new Right(unit);
              }
              throw new Error("Failed pattern match at ADW.Workspace (line 343, column 5 - line 364, column 26): " + [rE.constructor.name]);
            };
          }
          throw new Error("Failed pattern match at ADW.Workspace (line 339, column 49 - line 364, column 26): " + [v.constructor.name]);
        };
      };
    };
  };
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
var attemptName = function(n) {
  var pad = function($copy_text) {
    var $tco_done = false;
    var $tco_result;
    function $tco_loop(text) {
      var $150 = length3(text) >= 3;
      if ($150) {
        $tco_done = true;
        return text;
      }
      $copy_text = "0" + text;
      return;
    }
    while (!$tco_done) {
      $tco_result = $tco_loop($copy_text);
    }
    return $tco_result;
  };
  return "attempt-" + pad(show4(n));
};
var attemptJson = function(n) {
  return function(label) {
    return function(createdAt) {
      return compact(enc([{
        k: "schema",
        v: jInt(1)
      }, {
        k: "attempt",
        v: jInt(n)
      }, {
        k: "label",
        v: jStr(label)
      }, {
        k: "createdAt",
        v: jStr(createdAt)
      }]));
    };
  };
};
var attemptFile = function(dir) {
  return dir + "/attempt.json";
};
var attemptDir = function(stage) {
  return function(n) {
    return stage + ("/" + attemptName(n));
  };
};
var allocateAttempt = function(stages) {
  return function(stage) {
    return function(label) {
      var go = function(n) {
        return function(tries) {
          if (tries <= 0) {
            return pure4(new Left("the next number of the stage `" + (stage + "` was taken by another worker eight times: ask once more")));
          }
          if (otherwise) {
            return function __do() {
              var made = makeDirExclusive(attemptDir(stages + ("/" + stage))(n))();
              var $153 = !made;
              if ($153) {
                return go(n + 1 | 0)(tries - 1 | 0)();
              }
              var now = nowMs();
              writeAtomic(attemptFile(attemptDir(stages + ("/" + stage))(n)))(attemptJson(n)(label)(utcStamp(now)))();
              return new Right({
                attempt: n,
                dir: attemptDir(stages + ("/" + stage))(n)
              });
            };
          }
          throw new Error("Failed pattern match at ADW.Workspace (line 645, column 3 - line 653, column 82): " + [n.constructor.name, tries.constructor.name]);
        };
      };
      return function __do() {
        makeDirs(stages + ("/" + stage))();
        var numbers = attemptsOf(stages + ("/" + stage))();
        return go(fromMaybe(0)(maximum2(numbers)) + 1 | 0)(8)();
      };
    };
  };
};

// output/ADW.Flow/index.js
var append3 = /* @__PURE__ */ append(semigroupArray);
var map11 = /* @__PURE__ */ map(functorMaybe);
var map15 = /* @__PURE__ */ map(functorArray);
var elem6 = /* @__PURE__ */ elem2(eqString);
var traverse_2 = /* @__PURE__ */ traverse_(applicativeEither)(foldableArray);
var bind5 = /* @__PURE__ */ bind(bindEither);
var traverse5 = /* @__PURE__ */ traverse(traversableArray)(applicativeEither);
var nub4 = /* @__PURE__ */ nub(ordString);
var pure5 = /* @__PURE__ */ pure(applicativeEither);
var show5 = /* @__PURE__ */ show(showInt);
var bind16 = /* @__PURE__ */ bind(bindMaybe);
var Model = /* @__PURE__ */ function() {
  function Model(value0, value1) {
    this.value0 = value0;
    this.value1 = value1;
  }
  Model.create = function(value0) {
    return function(value1) {
      return new Model(value0, value1);
    };
  };
  return Model;
}();
var Check = /* @__PURE__ */ function() {
  function Check(value0) {
    this.value0 = value0;
  }
  Check.create = function(value0) {
    return new Check(value0);
  };
  return Check;
}();
var Loop2 = /* @__PURE__ */ function() {
  function Loop(value0) {
    this.value0 = value0;
  }
  Loop.create = function(value0) {
    return new Loop(value0);
  };
  return Loop;
}();
var DocsStep = /* @__PURE__ */ function() {
  function DocsStep() {}
  DocsStep.value = new DocsStep;
  return DocsStep;
}();
var withDocs = function(r) {
  return {
    name: r.name,
    said: r.said,
    steps: append3(r.steps)([{
      name: "document",
      title: "the documentation of what the run changed",
      kind: DocsStep.value
    }])
  };
};
var verifyTitle = "the checks the operator named";
var read3 = function(name) {
  return function(title) {
    return function(asks) {
      return {
        name,
        title,
        kind: new Model(Review.value, asks)
      };
    };
  };
};
var researchStep = /* @__PURE__ */ read3("research")("answer the question from what the repository holds")("Answer the request from the code, the tests and the documents of this checkout. Read narrowly: the files, the symbols and the tests that the request names, then what they call. Do not change anything. Your final answer states what is there, what is missing, and the files a change would touch, each with its path.");
var reviewStep = /* @__PURE__ */ read3("review")("review what the run changed")("Review the changes of this run: `git log` and `git diff` from the commit the worktree started at. Read what each changed behaviour depends on: who writes it, who reads it, where it is created and where it ends. Do not change anything. Your final answer is a list of findings, each with the file and line, what is wrong, and why; and a line saying what you did not look at. Report only what you verified: before you report a finding, read the lines again and make sure they say what you will say they say, and for a behaviour you call broken name the concrete input and the wrong output you observed. Leave out what you did not verify, what is a guess, and matters of taste.");
var plan = function(r) {
  return function(t) {
    return function(journals) {
      var one = function(s) {
        var mine = filter(function(a) {
          return take3(length3(s.name) + 1 | 0)(a.request) === s.name + ".";
        })(t.attempts);
        var loopState = function() {
          if (journals.loop === "verified") {
            return "ok";
          }
          if (journals.loop === "failed") {
            return "failed";
          }
          if (journals.loop === "blocked") {
            return "failed";
          }
          if (journals.loop === "") {
            return "pending";
          }
          return "open";
        }();
        var lastA = last(mine);
        var docsState = function() {
          if (journals.docs === "none") {
            return "ok";
          }
          if (journals.docs === "verified") {
            return "ok";
          }
          if (journals.docs === "failed") {
            return "failed";
          }
          if (journals.docs === "blocked") {
            return "failed";
          }
          if (journals.docs === "") {
            return "pending";
          }
          return "open";
        }();
        var state = function() {
          if (s.kind instanceof Loop2) {
            return loopState;
          }
          if (s.kind instanceof DocsStep) {
            return docsState;
          }
          if (lastA instanceof Nothing) {
            return "pending";
          }
          if (lastA instanceof Just) {
            var $39 = lastA.value0.state === "open";
            if ($39) {
              return "open";
            }
            var $40 = lastA.value0.state === "settled" && lastA.value0.exitCode === 0;
            if ($40) {
              return "ok";
            }
            var $41 = lastA.value0.state === "settled";
            if ($41) {
              return "failed";
            }
            return "denied";
          }
          throw new Error("Failed pattern match at ADW.Flow (line 457, column 11 - line 463, column 28): " + [lastA.constructor.name]);
        }();
        return {
          name: s.name,
          state,
          attempts: length(mine),
          exitCode: fromMaybe(0)(map11(function(v) {
            return v.exitCode;
          })(lastA)),
          request: fromMaybe("")(map11(function(v) {
            return v.request;
          })(lastA))
        };
      };
      var steps = map15(one)(r.steps);
      return {
        steps,
        current: find2(function(s) {
          return s.state !== "ok";
        })(steps)
      };
    };
  };
};
var parseCriterion = function(given) {
  var allowed = split("")("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_");
  var okId = function(id) {
    return length3(id) >= 1 && (length3(id) <= 32 && all2(function(c) {
      return elem6(c)(allowed);
    })(split("")(id)));
  };
  var v = indexOf2(":")(given);
  if (v instanceof Nothing) {
    return new Left("--criterion is `<id>: <the criterion>`, not `" + (given + "`"));
  }
  if (v instanceof Just) {
    var text = trim(drop3(v.value0 + 1 | 0)(given));
    var id = take3(v.value0)(given);
    var $44 = !okId(id);
    if ($44) {
      return new Left("--criterion: the id `" + (id + "` is not 1 to 32 letters, digits, dashes or underscores"));
    }
    var $45 = text === "";
    if ($45) {
      return new Left("--criterion " + (id + " says nothing: the text after the colon is the criterion"));
    }
    return new Right({
      id,
      text
    });
  }
  throw new Error("Failed pattern match at ADW.Flow (line 95, column 24 - line 105, column 30): " + [v.constructor.name]);
};
var isIssue = function(text) {
  var allowed = split("")("0123456789");
  var body = function() {
    var $47 = take3(1)(text) === "#";
    if ($47) {
      return drop3(1)(text);
    }
    return text;
  }();
  return length3(body) > 0 && all2(function(c) {
    return elem6(c)(allowed);
  })(split("")(body));
};
var extraChecks = function(graded) {
  return function(docs) {
    return append3(function() {
      if (graded) {
        return ["build", "final"];
      }
      return [];
    }())(function() {
      if (docs) {
        return ["docs"];
      }
      return [];
    }());
  };
};
var encodeFlow = function(fl) {
  return stringify2(enc([{
    k: "v",
    v: jInt(1)
  }, {
    k: "recipe",
    v: jStr(fl.recipe)
  }, {
    k: "request",
    v: jStr(fl.request)
  }, {
    k: "spec",
    v: jStr(fl.spec)
  }, {
    k: "issues",
    v: jArr(map15(jStr)(fl.issues))
  }, {
    k: "checks",
    v: jArr(map15(function(c) {
      return enc([{
        k: "name",
        v: jStr(c.name)
      }, {
        k: "argv",
        v: jArr(map15(jStr)(c.argv))
      }]);
    })(fl.checks))
  }, {
    k: "base",
    v: jStr(fl.base)
  }, {
    k: "by",
    v: jStr(fl.by)
  }, {
    k: "route",
    v: jStr(fl.route)
  }, {
    k: "codex",
    v: jStr(fl.codex)
  }, {
    k: "glm",
    v: jStr(fl.glm)
  }, {
    k: "graded",
    v: jBool(fl.graded)
  }, {
    k: "docs",
    v: jBool(fl.docs)
  }, {
    k: "criteria",
    v: jArr(map15(function(c) {
      return enc([{
        k: "id",
        v: jStr(c.id)
      }, {
        k: "text",
        v: jStr(c.text)
      }]);
    })(fl.criteria))
  }])) + `
`;
};
var checkNames = function(r) {
  var only = function(s) {
    if (s.kind instanceof Check) {
      return s.kind.value0;
    }
    if (s.kind instanceof Loop2) {
      return s.kind.value0;
    }
    if (s.kind instanceof DocsStep) {
      return "";
    }
    return "";
  };
  var isCheck = function(v) {
    if (v instanceof Check) {
      return true;
    }
    if (v instanceof Loop2) {
      return true;
    }
    return false;
  };
  return map15(only)(filter(function(s) {
    return isCheck(s.kind);
  })(r.steps));
};
var check = function(name) {
  return function(title) {
    return {
      name,
      title,
      kind: new Check(name)
    };
  };
};
var build = function(name) {
  return function(title) {
    return function(asks) {
      return {
        name,
        title,
        kind: new Model(Build.value, asks)
      };
    };
  };
};
var recipes = [{
  name: "research",
  said: "researched: an answer, and no change",
  steps: [researchStep]
}, {
  name: "rfc",
  said: "drafted: an RFC in the worktree, and nothing approved",
  steps: [researchStep, /* @__PURE__ */ build("rfc")("write the RFC")("Write the RFC of the request under `docs/rfcs/`, in the form of the RFCs that are there, with the next free number. Add its row to `docs/rfcs/index.md`."), /* @__PURE__ */ check("rfc-check")("the checks of the RFC the operator named")]
}, {
  name: "planning",
  said: "planned: a specification, and nothing built or verified",
  steps: [/* @__PURE__ */ build("spec")("write the specification")("Write the specification the request asks for under `docs/specs/`, in the form of the specifications that are there, with the next free number: the goal, the criteria a build is held to, and what is out of scope."), reviewStep]
}, {
  name: "implement",
  said: "built, checked and reviewed: not graded, and not landed",
  steps: [/* @__PURE__ */ build("build")("implement the specification")("Implement the specification in the worktree, in the style of the code around it. Add the tests the specification asks for, and run them if your tools let you."), /* @__PURE__ */ check("verify")(verifyTitle), reviewStep]
}, {
  name: "bugfix",
  said: "fixed, checked and reviewed: not graded, and not landed",
  steps: [researchStep, /* @__PURE__ */ build("fix")("fix what the research found")("Fix the cause the research found, in the smallest change that holds. Add a test that fails without the fix, and run it if your tools let you."), /* @__PURE__ */ check("verify")(verifyTitle), reviewStep]
}, {
  name: "patch",
  said: "patched, checked and reviewed: not graded, and not landed",
  steps: [/* @__PURE__ */ build("patch")("make the change the request names")("Make the change the request names, in the smallest way that holds, in the style of the code around it. Add or change the tests it needs, and run them if your tools let you."), /* @__PURE__ */ check("verify")(verifyTitle), reviewStep]
}, {
  name: "docs",
  said: "documented and checked: not reviewed for what it says",
  steps: [/* @__PURE__ */ build("docs")("write the documentation")("Write or change the documents the request names, in the form of the documents that are there, and the indexes that list them. Change nothing outside them."), /* @__PURE__ */ check("docs-check")("the checks of the documentation the operator named")]
}, {
  name: "delivery",
  said: "taken from the research to the review: not graded, and not landed",
  steps: [researchStep, /* @__PURE__ */ build("rfc")("write the RFC")("Write the RFC of the request under `docs/rfcs/`, in the form of the RFCs that are there, with the next free number. Add its row to `docs/rfcs/index.md`."), /* @__PURE__ */ check("rfc-check")("the checks of the RFC the operator named"), /* @__PURE__ */ build("spec")("write the specification")("Write the specification of the RFC under `docs/specs/`, in the form of the specifications that are there, with the next free number."), /* @__PURE__ */ build("build")("implement the specification")("Implement the specification in the worktree, in the style of the code around it. Add the tests the specification asks for, and run them if your tools let you."), /* @__PURE__ */ check("verify")(verifyTitle), reviewStep]
}];
var recipeOf = function(name) {
  var v = find2(function(r) {
    return r.name === name;
  })(recipes);
  if (v instanceof Just) {
    return new Right(v.value0);
  }
  if (v instanceof Nothing) {
    return new Left("--recipe is one of " + (joinWith(", ")(map15(function(v1) {
      return v1.name;
    })(recipes)) + (" (not `" + (name + "`)"))));
  }
  throw new Error("Failed pattern match at ADW.Flow (line 232, column 17 - line 234, column 111): " + [v.constructor.name]);
};
var knownChecks = function(extra) {
  return function(recipe) {
    return function(cs) {
      var one = function(r) {
        return function(c) {
          var $58 = elem6(c.name)(checkNames(r)) || elem6(c.name)(extra);
          if ($58) {
            return new Right(unit);
          }
          return new Left("--check-" + (c.name + (" was given, and the recipe `" + (r.name + "` has no such check"))));
        };
      };
      var v = recipeOf(recipe);
      if (v instanceof Left) {
        return new Right(unit);
      }
      if (v instanceof Right) {
        return traverse_2(one(v.value0))(cs);
      }
      throw new Error("Failed pattern match at ADW.Flow (line 304, column 31 - line 306, column 34): " + [v.constructor.name]);
    };
  };
};
var scopeOf = function(given) {
  return bind5(recipeOf(given.recipe))(function() {
    return bind5(function() {
      var $62 = trim(given.request) === "";
      if ($62) {
        return new Left("no --input <text>: what the work is");
      }
      return new Right(unit);
    }())(function() {
      return bind5(function() {
        var $63 = isHexOf(40)(given.base);
        if ($63) {
          return new Right(unit);
        }
        return new Left("the base is not the full id of a commit: `" + (given.base + "`"));
      }())(function() {
        return bind5(knownChecks(extraChecks(given.graded)(given.docs))(given.recipe)(given.checks))(function() {
          return bind5(traverse5(parseCriterion)(given.criteria))(function(criteria) {
            return bind5(function() {
              var $64 = length(nub4(map15(function(v) {
                return v.id;
              })(criteria))) === length(criteria);
              if ($64) {
                return new Right(unit);
              }
              return new Left("a criterion is given twice under one id");
            }())(function() {
              return bind5(traverse5(function(i) {
                var $65 = isIssue(i);
                if ($65) {
                  return new Right(unit);
                }
                return new Left("--issue is a number, with or without `#` (not `" + (i + "`)"));
              })(given.issues))(function() {
                return pure5({
                  recipe: given.recipe,
                  request: trim(given.request),
                  spec: given.spec,
                  issues: given.issues,
                  checks: given.checks,
                  base: given.base,
                  by: given.by,
                  route: given.route,
                  codex: given.codex,
                  glm: given.glm,
                  graded: given.graded,
                  criteria,
                  docs: given.docs
                });
              });
            });
          });
        });
      });
    });
  });
};
var flowOf = function(given) {
  var hasCommand = function(r) {
    return function(name) {
      var v = find2(function(c) {
        return c.name === name && length(c.argv) > 0;
      })(given.checks);
      if (v instanceof Just) {
        return new Right(unit);
      }
      if (v instanceof Nothing) {
        return new Left("the recipe `" + (r.name + ("` has the check `" + (name + ("`: give its command (--check-" + (name + ' "<command>")'))))));
      }
      throw new Error("Failed pattern match at ADW.Flow (line 342, column 23 - line 344, column 142): " + [v.constructor.name]);
    };
  };
  var absolute = function(name) {
    return function(exe) {
      var $68 = contains("/")(exe) && !startsWith("/")(exe);
      if ($68) {
        return new Left("--" + (name + (" is a name of the PATH, or an absolute path (not `" + (exe + "`): a job runs in the worktree of its run"))));
      }
      return new Right(unit);
    };
  };
  return bind5(scopeOf(given))(function(fl) {
    return bind5(recipeOf(fl.recipe))(function(r) {
      return bind5(routeOf(given.route))(function() {
        return bind5(function() {
          var $69 = given.codex !== "" && given.glm !== "";
          if ($69) {
            return new Right(unit);
          }
          return new Left("no executable was named for a job of a model");
        }())(function() {
          return bind5(absolute("codex")(given.codex))(function() {
            return bind5(absolute("glm")(given.glm))(function() {
              return bind5(traverse5(hasCommand(r))(checkNames(r)))(function() {
                return bind5(function() {
                  var $70 = !fl.docs || isJust(find2(function(c) {
                    return c.name === "docs" && length(c.argv) > 0;
                  })(given.checks));
                  if ($70) {
                    return new Right(unit);
                  }
                  return new Left('a run with --docs validates its documentation: --check-docs "<command>" (run once, on the documentation)');
                }())(function() {
                  return bind5(function() {
                    var $71 = !fl.graded || length(fl.criteria) > 0;
                    if ($71) {
                      return new Right(unit);
                    }
                    return new Left('a graded run is held to at least one criterion: --criterion "<id>: <the criterion>"');
                  }())(function() {
                    return bind5(function() {
                      var $72 = !fl.graded || isJust(find2(function(c) {
                        return c.name === "final" && length(c.argv) > 0;
                      })(given.checks));
                      if ($72) {
                        return new Right(unit);
                      }
                      return new Left('a graded run has final checks: --check-final "<command>" (run once, on the candidate that was accepted)');
                    }())(function() {
                      return pure5(fl);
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
var decodeFlow = function(text) {
  var oneCheck = function(j) {
    return bind5(note("a check: not an object")(toObject(j)))(function(c) {
      return bind5(decStr("name")(c))(function(name) {
        return bind5(decArrStr("argv")(c))(function(argv) {
          return pure5({
            name,
            argv
          });
        });
      });
    });
  };
  var criterionText = function(j) {
    return bind5(bind5(parse(compact(j)))(decObj("a criterion")))(function(c) {
      return bind5(decStr("id")(c))(function(id) {
        return bind5(decStr("text")(c))(function(t) {
          return pure5(id + (": " + t));
        });
      });
    });
  };
  return bind5(bind5(parse(text))(decObj("the flow of the run")))(function(o) {
    return bind5(decInt("v")(o))(function(v) {
      return bind5(function() {
        var $73 = v === 1;
        if ($73) {
          return new Right(unit);
        }
        return new Left("the flow of the run is of version " + (show5(v) + ": this runner reads version 1"));
      }())(function() {
        return bind5(decStr("recipe")(o))(function(recipe) {
          return bind5(decStr("request")(o))(function(request) {
            return bind5(decStr("spec")(o))(function(spec) {
              return bind5(decArrStr("issues")(o))(function(issues) {
                return bind5(bind5(note("field `checks`: missing, or not an array")(bind16(lookup("checks")(o))(toArray)))(function(js) {
                  return traverse5(oneCheck)(js);
                }))(function(checks) {
                  return bind5(decStr("base")(o))(function(base) {
                    return bind5(decStr("by")(o))(function(by) {
                      return bind5(decStr("route")(o))(function(route) {
                        return bind5(decStr("codex")(o))(function(codex) {
                          return bind5(decStr("glm")(o))(function(glm) {
                            return bind5(decBool("graded")(o))(function(graded) {
                              return bind5(decBool("docs")(o))(function(docs) {
                                return bind5(note("field `criteria`: missing, or not an array")(bind16(lookup("criteria")(o))(toArray)))(function(criteriaJs) {
                                  return bind5(traverse5(criterionText)(criteriaJs))(function(criteriaTexts) {
                                    return flowOf({
                                      recipe,
                                      request,
                                      spec,
                                      issues,
                                      checks,
                                      base,
                                      by,
                                      route,
                                      codex,
                                      glm,
                                      graded,
                                      docs,
                                      criteria: criteriaTexts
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
var attemptCap = 3;
var answerLimit = 20000;
var carried = function(text) {
  var $74 = length3(text) <= answerLimit;
  if ($74) {
    return text;
  }
  return take3(answerLimit)(text) + (`

(the answer is cut here: ` + (show5(length3(text)) + " characters in all; the whole of it is kept with the run)"));
};
var promptText = function(fr) {
  return function(fl) {
    return function(r) {
      return function(s) {
        return function(said) {
          return function(before) {
            var asks = function() {
              if (s.kind instanceof Model) {
                return s.kind.value1;
              }
              if (s.kind instanceof Check) {
                return "";
              }
              if (s.kind instanceof Loop2) {
                return "";
              }
              if (s.kind instanceof DocsStep) {
                return "";
              }
              throw new Error("Failed pattern match at ADW.Flow (line 544, column 10 - line 548, column 19): " + [s.kind.constructor.name]);
            }();
            return joinWith(`
`)(append3(["# " + (r.name + (": " + s.title)), "", "You are one step of a workflow in the checkout `" + (fr.worktree + ("` (branch `" + (fr.branch + ("`, started from the commit `" + (fl.base + ("`). Workspace `" + (fr.workspace + ("`, run `" + (fr.run + ("`, step `" + (s.name + ("`, " + (said + "."))))))))))))), "", "## The work", "", fl.request])(append3(function() {
              var $80 = fl.spec === "";
              if ($80) {
                return [];
              }
              return ["", "The specification, in this checkout: `" + (fl.spec + "`.")];
            }())(append3(function() {
              var $81 = length(fl.issues) === 0;
              if ($81) {
                return [];
              }
              return ["", "The issue" + (function() {
                var $82 = length(fl.issues) === 1;
                if ($82) {
                  return "";
                }
                return "s";
              }() + (": " + (joinWith(", ")(fl.issues) + ".")))];
            }())(append3(["", "## What this step asks", "", asks])(append3(function() {
              var $83 = length(before) === 0;
              if ($83) {
                return ["", "## What came before", "", "Nothing: this is the first step."];
              }
              return append3(["", "## What came before", ""])(concatMap(function(b) {
                return ["- `" + (b.step + ("` (attempt " + (show5(b.attempt) + ") ended well. Its answer is below; the checkout holds what it changed."))), "", "### The answer of `" + (b.step + "`"), "", carried(b.answer)];
              })(before));
            }())(["", "## Rules", "", "- Work inside that checkout only. Touch no other folder, and push nothing.", function() {
              if (s.kind instanceof Model && s.kind.value0 instanceof Build) {
                return "- Change the checkout and commit nothing: your changes stay in the worktree, and the operator commits them (the last line of the message is `ADW-ID: " + (fr.workspace + "`).");
              }
              if (s.kind instanceof Model && s.kind.value0 instanceof Review) {
                return "- Change nothing: not a file, not a commit. Your final answer is what this step gives.";
              }
              if (s.kind instanceof Check) {
                return "- Give your result as your final answer.";
              }
              if (s.kind instanceof Loop2) {
                return "";
              }
              if (s.kind instanceof DocsStep) {
                return "";
              }
              throw new Error("Failed pattern match at ADW.Flow (line 531, column 12 - line 538, column 28): " + [s.kind.constructor.name]);
            }(), "- Read narrowly first: what the request names, then what that calls. Read the whole repository only when you say why.", "- Stop when the step is done, or when you cannot do it: say which, and why."]))))));
          };
        };
      };
    };
  };
};

// output/ADW.Flow.Baseline/index.js
var nub5 = /* @__PURE__ */ nub(ordString);
var sort2 = /* @__PURE__ */ sort(ordString);
var map16 = /* @__PURE__ */ map(functorArray);
var elem7 = /* @__PURE__ */ elem2(eqString);
var normalize = function(s0) {
  var s1 = trim(s0);
  var s2 = function() {
    var v = lastIndexOf2(" [")(s1);
    if (v instanceof Just && endsWith("]")(s1)) {
      return take3(v.value0)(s1);
    }
    return s1;
  }();
  var s3 = trim(s2);
  var s4 = function() {
    var $15 = endsWith(":")(s3);
    if ($15) {
      return take3(length3(s3) - 1 | 0)(s3);
    }
    return s3;
  }();
  var $16 = startsWith("./")(s4);
  if ($16) {
    return drop3(2)(s4);
  }
  return s4;
};
var noneGiven = `# no baseline of main was given: a failed check fails
`;
var namesOf = function(text) {
  var isComment = function(s) {
    return s === "#" || startsWith("# ")(s);
  };
  var isName = function(line) {
    return trim(line) !== "" && !isComment(trim(line));
  };
  return nub5(sort2(map16(normalize)(filter(isName)(split(`
`)(text)))));
};
var isNoneGiven = function(text) {
  return trim(text) === trim(noneGiven);
};
var fresh = function(failures) {
  return function(baseline) {
    return filter(function(name) {
      return !elem7(name)(baseline);
    })(failures);
  };
};
var failuresOf = function(text) {
  var after = function(line) {
    var v = lastIndexOf2("(fail)")(line);
    if (v instanceof Just) {
      return new Just(drop3(v.value0 + 6 | 0)(line));
    }
    if (v instanceof Nothing) {
      return Nothing.value;
    }
    throw new Error("Failed pattern match at ADW.Flow.Baseline (line 44, column 16 - line 46, column 23): " + [v.constructor.name]);
  };
  return nub5(sort2(map16(normalize)(catMaybes(map16(after)(split(`
`)(text))))));
};

// output/ADW.Flow.Docs/index.js
var show12 = /* @__PURE__ */ show(showInt);
var elem8 = /* @__PURE__ */ elem2(eqString);
var bind6 = /* @__PURE__ */ bind(bindEither);
var pure6 = /* @__PURE__ */ pure(applicativeEither);
var bind17 = /* @__PURE__ */ bind(bindMaybe);
var traverse6 = /* @__PURE__ */ traverse(traversableArray)(applicativeEither);
var map17 = /* @__PURE__ */ map(functorArray);
var nub6 = /* @__PURE__ */ nub(ordString);
var append15 = /* @__PURE__ */ append(semigroupArray);
var ReadImpact = /* @__PURE__ */ function() {
  function ReadImpact() {}
  ReadImpact.value = new ReadImpact;
  return ReadImpact;
}();
var Write = /* @__PURE__ */ function() {
  function Write() {}
  Write.value = new Write;
  return Write;
}();
var Check2 = /* @__PURE__ */ function() {
  function Check() {}
  Check.value = new Check;
  return Check;
}();
var Over = /* @__PURE__ */ function() {
  function Over(value0, value1) {
    this.value0 = value0;
    this.value1 = value1;
  }
  Over.create = function(value0) {
    return function(value1) {
      return new Over(value0, value1);
    };
  };
  return Over;
}();
var ruleSaid = function(rule) {
  if (rule === "no-impact") {
    return "nothing a user or a maintainer reads is touched by the change";
  }
  if (rule === "candidate-changed") {
    return "the worktree changed under the documentation step: what was verified is not what is there";
  }
  if (rule === "docs-missing") {
    return "documents the impact named did not change";
  }
  if (rule === "verified") {
    return "the documentation was written, changed no code, and passed its validation";
  }
  if (rule === "impact-invalid") {
    return "the answer of the impact is not an impact that stands";
  }
  if (rule === "impact-failed") {
    return "the job that reads the impact did not end well";
  }
  if (rule === "docs-failed") {
    return "the job that writes the documentation did not end well";
  }
  if (rule === "docs-overreach") {
    return "the documentation job changed something that is not a document: the verified candidate is kept, and the step is blocked";
  }
  if (rule === "docs-check-failed") {
    return "the validation of the documentation failed";
  }
  return "a request of the documentation did not end well";
};
var phaseName = function(v) {
  if (v instanceof ReadImpact) {
    return "the impact of the change on the documentation";
  }
  if (v instanceof Write) {
    return "the writing of the documentation";
  }
  if (v instanceof Check2) {
    return "the validation of the documentation";
  }
  if (v instanceof Over) {
    return "nothing: the documentation is over";
  }
  throw new Error("Failed pattern match at ADW.Flow.Docs (line 235, column 1 - line 235, column 29): " + [v.constructor.name]);
};
var step = function(d) {
  return function(e) {
    var unexpected = function(got) {
      return new Left("event " + (show12(e.seq) + (" (" + (e.kind + (") where the step waited for " + (phaseName(d.phase) + (" (got " + (got + ")"))))))));
    };
    var isOver = function(v) {
      if (v instanceof Over) {
        return true;
      }
      return false;
    };
    var next = function(d$prime) {
      if (d$prime.phase instanceof ReadImpact && e.kind === "begin") {
        var $64 = d$prime.before !== "";
        if ($64) {
          return new Left("event " + (show12(e.seq) + ": the documentation began already"));
        }
        var $65 = e.candidate === "";
        if ($65) {
          return new Left("event " + (show12(e.seq) + ": the beginning pins the tree"));
        }
        return new Right({
          phase: d$prime.phase,
          adr: d$prime.adr,
          documents: d$prime.documents,
          after: d$prime.after,
          seqOf: d$prime.seqOf,
          before: e.candidate
        });
      }
      if (d$prime.phase instanceof ReadImpact && e.kind === "impact") {
        var $66 = d$prime.before === "";
        if ($66) {
          return new Left("event " + (show12(e.seq) + ": the impact came before the beginning: the tree was not written first"));
        }
        var $67 = e.candidate === "";
        if ($67) {
          return new Left("event " + (show12(e.seq) + ": the impact pins the tree the documentation begins from"));
        }
        var $68 = e.candidate !== d$prime.before;
        if ($68) {
          return new Left("event " + (show12(e.seq) + ": the tree changed while the impact was read"));
        }
        var $69 = length(e.documents) === 0 && !e.adr;
        if ($69) {
          return new Right({
            before: d$prime.before,
            after: d$prime.after,
            seqOf: d$prime.seqOf,
            documents: e.documents,
            adr: e.adr,
            phase: new Over("none", "no-impact")
          });
        }
        return new Right({
          before: d$prime.before,
          after: d$prime.after,
          seqOf: d$prime.seqOf,
          documents: e.documents,
          adr: e.adr,
          phase: Write.value
        });
      }
      if (d$prime.phase instanceof Write && e.kind === "docs") {
        var $70 = e.candidate === "";
        if ($70) {
          return new Left("event " + (show12(e.seq) + ": the documentation pins the tree it wrote"));
        }
        var $71 = e.candidate === d$prime.before;
        if ($71) {
          return new Right({
            adr: d$prime.adr,
            before: d$prime.before,
            documents: d$prime.documents,
            seqOf: d$prime.seqOf,
            after: e.candidate,
            phase: new Over("blocked", "docs-missing")
          });
        }
        return new Right({
          adr: d$prime.adr,
          before: d$prime.before,
          documents: d$prime.documents,
          seqOf: d$prime.seqOf,
          after: e.candidate,
          phase: Check2.value
        });
      }
      if (d$prime.phase instanceof Check2 && e.kind === "checked") {
        var $72 = e.exitCode === 0;
        if ($72) {
          return new Right({
            adr: d$prime.adr,
            after: d$prime.after,
            before: d$prime.before,
            documents: d$prime.documents,
            seqOf: d$prime.seqOf,
            phase: new Over("verified", "verified")
          });
        }
        return new Right({
          adr: d$prime.adr,
          after: d$prime.after,
          before: d$prime.before,
          documents: d$prime.documents,
          seqOf: d$prime.seqOf,
          phase: new Over("failed", "docs-check-failed")
        });
      }
      if (e.kind === "over") {
        var $73 = isOver(d$prime.phase);
        if ($73) {
          return new Left("event " + (show12(e.seq) + ": the documentation is over already"));
        }
        var $74 = elem8(e.state)(["none", "verified", "failed", "blocked"]) && e.rule !== "";
        if ($74) {
          return new Right({
            adr: d$prime.adr,
            after: d$prime.after,
            before: d$prime.before,
            documents: d$prime.documents,
            seqOf: d$prime.seqOf,
            phase: new Over(e.state, e.rule)
          });
        }
        return new Left("event " + (show12(e.seq) + ": an end names its state and its rule"));
      }
      return unexpected(e.kind);
    };
    return bind6(function() {
      var $75 = e.seq === (d.seqOf + 1 | 0);
      if ($75) {
        return new Right(unit);
      }
      return new Left("event " + (show12(e.seq) + (" does not follow " + show12(d.seqOf))));
    }())(function() {
      return next({
        phase: d.phase,
        before: d.before,
        adr: d.adr,
        documents: d.documents,
        after: d.after,
        seqOf: e.seq
      });
    });
  };
};
var objectIn = function(text) {
  var lastBrace = function(t) {
    var go = function($copy_found) {
      return function($copy_offset) {
        return function($copy_rest) {
          var $tco_var_found = $copy_found;
          var $tco_var_offset = $copy_offset;
          var $tco_done = false;
          var $tco_result;
          function $tco_loop(found, offset, rest) {
            var v = indexOf2("}")(rest);
            if (v instanceof Nothing) {
              $tco_done = true;
              return found;
            }
            if (v instanceof Just) {
              $tco_var_found = new Just(offset + v.value0 | 0);
              $tco_var_offset = (offset + v.value0 | 0) + 1 | 0;
              $copy_rest = drop3(v.value0 + 1 | 0)(rest);
              return;
            }
            throw new Error("Failed pattern match at ADW.Flow.Docs (line 131, column 28 - line 133, column 84): " + [v.constructor.name]);
          }
          while (!$tco_done) {
            $tco_result = $tco_loop($tco_var_found, $tco_var_offset, $copy_rest);
          }
          return $tco_result;
        };
      };
    };
    return go(Nothing.value)(0)(t);
  };
  var v = lastBrace(text);
  var v1 = indexOf2("{")(text);
  if (v1 instanceof Just && (v instanceof Just && v.value0 > v1.value0)) {
    return bind6(parse(take3((v.value0 - v1.value0 | 0) + 1 | 0)(drop3(v1.value0)(text))))(decObj("not a JSON object"));
  }
  return new Left("no JSON object in the answer");
};
var leadingDigits = /* @__PURE__ */ function() {
  var go = function(chars) {
    var v = uncons(chars);
    if (v instanceof Just && elem8(v.value0.head)(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"])) {
      return v.value0.head + go(v.value0.tail);
    }
    return "";
  };
  var $102 = split("");
  return function($103) {
    return go($102($103));
  };
}();
var isDocPath = function(path) {
  return path !== "" && (!startsWith("/")(path) && (!contains("..")(path) && (!contains("\\")(path) && (!contains("\x00")(path) && (endsWith(".md")(path) || (endsWith(".texi")(path) || endsWith(".info")(path)))))));
};
var parseImpact = function(text) {
  var oneDoc = function(j) {
    return bind6(bind6(parse(compact(j)))(decObj("a document")))(function(d) {
      return bind6(decStr("path")(d))(function(path) {
        return bind6(decStr("change")(d))(function(change) {
          return pure6({
            path,
            change
          });
        });
      });
    });
  };
  return bind6(objectIn(text))(function(o) {
    return bind6(bind6(note("no `impact` in the answer")(lookup("impact")(o)))(function(j) {
      return bind6(parse(compact(j)))(decObj("`impact` is not an object"));
    }))(function(im) {
      return bind6(bind6(note("field `documents`: missing, or not an array")(bind17(lookup("documents")(im))(toArray)))(traverse6(oneDoc)))(function(ds) {
        return bind6(bind6(note("field `adr`: missing, or not an object")(lookup("adr")(im)))(function(j) {
          return bind6(parse(compact(j)))(decObj("`adr` is not an object"));
        }))(function(a) {
          return bind6(decBool("proposed")(a))(function(proposed) {
            return bind6(decStr("title")(a))(function(title) {
              return bind6(decStr("because")(a))(function(becauseAdr) {
                return bind6(decStr("because")(im))(function(because) {
                  return bind6(function() {
                    var $86 = all2(function(d) {
                      return isDocPath(d.path);
                    })(ds);
                    if ($86) {
                      return new Right(unit);
                    }
                    return new Left("a document is not a path of documentation in the repository: " + joinWith(", ")(map17(function(v) {
                      return v.path;
                    })(filter(function(d) {
                      return !isDocPath(d.path);
                    })(ds))));
                  }())(function() {
                    return bind6(function() {
                      var $87 = length(map17(function(v) {
                        return v.path;
                      })(ds)) === length(nub6(map17(function(v) {
                        return v.path;
                      })(ds)));
                      if ($87) {
                        return new Right(unit);
                      }
                      return new Left("a document is named twice");
                    }())(function() {
                      return bind6(function() {
                        var $88 = all2(function(d) {
                          return trim(d.change) !== "";
                        })(ds);
                        if ($88) {
                          return new Right(unit);
                        }
                        return new Left("a document is named without what changes in it");
                      }())(function() {
                        return bind6(function() {
                          var $89 = proposed && (trim(title) === "" || trim(becauseAdr) === "");
                          if ($89) {
                            return new Left("an ADR is proposed without a title, or without why");
                          }
                          return new Right(unit);
                        }())(function() {
                          return bind6(function() {
                            var $90 = trim(because) !== "";
                            if ($90) {
                              return new Right(unit);
                            }
                            return new Left("the impact says nothing of why: what of the change a reader meets, or why nothing is touched");
                          }())(function() {
                            return pure6({
                              documents: ds,
                              adr: {
                                proposed,
                                title: trim(title),
                                because: trim(becauseAdr)
                              },
                              because: trim(because)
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
var isAdrPath = function(path) {
  var rest = drop3(length3("docs/adrs/ADR-"))(path);
  var digits = leadingDigits(rest);
  return startsWith("docs/adrs/ADR-")(path) && (endsWith(".md")(path) && (length3(digits) > 0 && take3(1)(drop3(length3(digits))(rest)) === "-"));
};
var judge2 = function(named) {
  return function(adr) {
    return function(changes) {
      var changed = map17(function(v) {
        return v.path;
      })(changes);
      var allowed = function(c) {
        return elem8(c.path)(named) && c.status !== "D" || adr && (c.status === "A" && isAdrPath(c.path));
      };
      var added = filter(function(c) {
        return c.status === "A";
      })(changes);
      var newAdrs = filter(function(c) {
        return isAdrPath(c.path);
      })(added);
      return {
        missing: append15(filter(function(x) {
          return !elem8(x)(changed);
        })(named))(function() {
          var $91 = adr && length(newAdrs) === 0;
          if ($91) {
            return ["a new ADR under docs/adrs/ (ADR-<number>-<name>.md)"];
          }
          return [];
        }()),
        overreach: append15(map17(function(v) {
          return v.path;
        })(drop(1)(newAdrs)))(map17(function(v) {
          return v.path;
        })(filter(function(c) {
          return !allowed(c);
        })(changes)))
      };
    };
  };
};
var impactFormat = /* @__PURE__ */ function() {
  return joinWith(`
`)(["Your final answer is ONE JSON object, and nothing else:", '{"impact":{"documents":[{"path":"docs/<a document of this repository>","change":"<what has to change there>"}],' + '"adr":{"proposed":<true or false>,"title":"<the title of the ADR>","because":"<why an ADR is asked>"},"because":"<what of the change a reader meets; or why nothing is touched>"}}', "`documents` names the manuals, their pages and the indexes that list them which this change makes wrong or incomplete, each once, by its path in the repository: say what has to change there.", "An ADR is proposed only for a decision of architecture the change makes that a later reader has to know: a title, and why.", "When nothing a user or a maintainer reads is touched, `documents` is empty, no ADR is proposed, and `because` says why."]);
}();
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
    k: "candidate",
    v: jStr(e.candidate)
  }, {
    k: "documents",
    v: jArr(map17(jStr)(e.documents))
  }, {
    k: "adr",
    v: jBool(e.adr)
  }, {
    k: "exitCode",
    v: jInt(e.exitCode)
  }, {
    k: "state",
    v: jStr(e.state)
  }, {
    k: "rule",
    v: jStr(e.rule)
  }, {
    k: "why",
    v: jStr(e.why)
  }])) + `
`;
};
var emptyDocs = /* @__PURE__ */ function() {
  return {
    phase: ReadImpact.value,
    before: "",
    after: "",
    documents: [],
    adr: false,
    seqOf: -1 | 0
  };
}();
var foldEvents = function(events) {
  return foldl2(function(acc) {
    return function(x) {
      return bind6(acc)(function(d) {
        return step(d)(x);
      });
    };
  })(new Right(emptyDocs))(events);
};
var decodeEvent = function(text) {
  return bind6(bind6(parse(text))(decObj("not an event of the documentation")))(function(o) {
    return bind6(decInt("v")(o))(function(v) {
      return bind6(function() {
        var $98 = v === 1;
        if ($98) {
          return new Right(unit);
        }
        return new Left("an event of the documentation of version " + (show12(v) + ": this runner reads version 1"));
      }())(function() {
        return bind6(decInt("seq")(o))(function(seq) {
          return bind6(decNum("at")(o))(function(at) {
            return bind6(decStr("kind")(o))(function(kind) {
              return bind6(function() {
                var $99 = elem8(kind)(["begin", "impact", "docs", "checked", "over"]);
                if ($99) {
                  return new Right(unit);
                }
                return new Left("unknown kind `" + (kind + "`"));
              }())(function() {
                return bind6(decStr("candidate")(o))(function(candidate) {
                  return bind6(decArrStr("documents")(o))(function(documents) {
                    return bind6(decBool("adr")(o))(function(adr) {
                      return bind6(decInt("exitCode")(o))(function(exitCode) {
                        return bind6(decStr("state")(o))(function(state) {
                          return bind6(decStr("rule")(o))(function(rule) {
                            return bind6(decStr("why")(o))(function(why) {
                              return pure6({
                                seq,
                                at,
                                kind,
                                candidate,
                                documents,
                                adr,
                                exitCode,
                                state,
                                rule,
                                why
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
var changesOf = /* @__PURE__ */ function() {
  var one = function(line) {
    var v = indexOf2("\t")(line);
    if (v instanceof Just && v.value0 > 0) {
      return new Just({
        status: take3(v.value0)(line),
        path: drop3(v.value0 + 1 | 0)(line)
      });
    }
    return Nothing.value;
  };
  return mapMaybe(one);
}();
var blankEvent = {
  seq: 0,
  at: 0,
  kind: "",
  candidate: "",
  documents: [],
  adr: false,
  exitCode: 0,
  state: "",
  rule: "",
  why: ""
};

// output/ADW.Flow.Loop/index.js
var map18 = /* @__PURE__ */ map(functorArray);
var show6 = /* @__PURE__ */ show(showInt);
var bind7 = /* @__PURE__ */ bind(bindEither);
var pure7 = /* @__PURE__ */ pure(applicativeEither);
var bind18 = /* @__PURE__ */ bind(bindMaybe);
var traverse7 = /* @__PURE__ */ traverse(traversableArray)(applicativeEither);
var nub7 = /* @__PURE__ */ nub(ordString);
var elem9 = /* @__PURE__ */ elem2(eqString);
var identity9 = /* @__PURE__ */ identity(categoryFn);
var append16 = /* @__PURE__ */ append(semigroupArray);
var OpenRound = /* @__PURE__ */ function() {
  function OpenRound(value0) {
    this.value0 = value0;
  }
  OpenRound.create = function(value0) {
    return new OpenRound(value0);
  };
  return OpenRound;
}();
var VerifyRound = /* @__PURE__ */ function() {
  function VerifyRound() {}
  VerifyRound.value = new VerifyRound;
  return VerifyRound;
}();
var ReviewRound = /* @__PURE__ */ function() {
  function ReviewRound() {}
  ReviewRound.value = new ReviewRound;
  return ReviewRound;
}();
var CoachRound = /* @__PURE__ */ function() {
  function CoachRound() {}
  CoachRound.value = new CoachRound;
  return CoachRound;
}();
var CorrectRound = /* @__PURE__ */ function() {
  function CorrectRound(value0) {
    this.value0 = value0;
  }
  CorrectRound.create = function(value0) {
    return new CorrectRound(value0);
  };
  return CorrectRound;
}();
var FinalChecks = /* @__PURE__ */ function() {
  function FinalChecks() {}
  FinalChecks.value = new FinalChecks;
  return FinalChecks;
}();
var Over2 = /* @__PURE__ */ function() {
  function Over(value0, value1) {
    this.value0 = value0;
    this.value1 = value1;
  }
  Over.create = function(value0) {
    return function(value1) {
      return new Over(value0, value1);
    };
  };
  return Over;
}();
var withLoop = function(r) {
  var loop = function(name) {
    return {
      name: "loop",
      title: "the bounded loop of build, verify, review and correct",
      kind: new Loop2(name)
    };
  };
  var isReview = function(v) {
    if (v instanceof Model && v.value0 instanceof Review) {
      return true;
    }
    return false;
  };
  var isCheck = function(v) {
    if (v instanceof Check) {
      return true;
    }
    return false;
  };
  var checkNameOf = function(v) {
    if (v instanceof Check) {
      return v.value0;
    }
    return "";
  };
  var go = function(steps) {
    var v = uncons(steps);
    if (v instanceof Nothing) {
      return [];
    }
    if (v instanceof Just) {
      var v1 = uncons(v.value0.tail);
      if (v1 instanceof Just && (isCheck(v.value0.head.kind) && isReview(v1.value0.head.kind))) {
        return cons(loop(checkNameOf(v.value0.head.kind)))(go(v1.value0.tail));
      }
      return cons(v.value0.head)(go(v.value0.tail));
    }
    throw new Error("Failed pattern match at ADW.Flow.Loop (line 226, column 14 - line 231, column 27): " + [v.constructor.name]);
  };
  return {
    name: r.name,
    said: r.said,
    steps: go(r.steps)
  };
};
var verdictFormat = function(pinned) {
  return joinWith(`
`)(["Your final answer is ONE JSON object, and nothing else:", '{"verdict":{"score":<0 to 10>,"criteria":[{"id":"<id>","met":<true or false>,"evidence":"<what you read that shows it>"}],' + ('"findings":[{"id":"F1","criterion":"<id>","severity":"blocking|major|minor","location":"<file:line>","what":"<the defect>",' + '"evidence":"<the lines you read, quoted; or the input and the wrong output you observed>"}]}}'), "The criteria, each once, by these ids and no others: " + joinWith("; ")(map18(function(c) {
    return c.id + (" (" + (c.text + ")"));
  })(pinned)), "A finding is about one of them, has an id of its own, a severity among blocking, major and minor, a location, what is wrong, and its evidence.", "The score agrees with the rest: 9 or 10 only with every criterion met and no blocking or major finding; below 9 only with a finding or a criterion not met.", "Report only what you verified. Before you report a finding, read the lines again and make sure they say what you will say they say;" + " for a behaviour you call broken, name the concrete input and the wrong output you observed, or that the code plainly produces. A finding whose evidence does not hold is worse than no finding.", "Leave out what you did not verify, what is a guess, what might be a problem in other circumstances, and matters of taste."]);
};
var severities = ["blocking", "major", "minor"];
var ruleSaid2 = function(rule) {
  if (rule === "verified") {
    return "the candidate was accepted and the final checks passed on it";
  }
  if (rule === "final-checks-failed") {
    return "the final checks failed on the candidate that was accepted";
  }
  if (rule === "verify-failed-twice") {
    return "the check failed twice in a row: a correction did not make it pass";
  }
  if (rule === "build-failed-twice") {
    return "the build failed twice in a row: a correction did not make it pass";
  }
  if (rule === "grade-stalled") {
    return "the same score three rounds in a row, below the bar";
  }
  if (rule === "rounds-exhausted") {
    return "ten rounds without acceptance";
  }
  if (rule === "verdict-invalid") {
    return "the answer of the review is not a verdict that stands";
  }
  if (rule === "coach-invalid") {
    return "the answer of the coach is not a plan that covers the findings";
  }
  if (rule === "candidate-unchanged") {
    return "the correction changed nothing: the candidate of this round is the candidate of the round before";
  }
  if (rule === "candidate-changed") {
    return "the worktree changed under the loop: what was verified or accepted is not what is there";
  }
  return "a request of the loop did not end well";
};
var requestId = function(l) {
  if (l.phase instanceof VerifyRound) {
    return "verify." + show6(l.round);
  }
  if (l.phase instanceof ReviewRound) {
    return "review." + show6(l.round);
  }
  if (l.phase instanceof CoachRound) {
    return "coach." + show6(l.round);
  }
  if (l.phase instanceof CorrectRound) {
    return "correct." + show6(l.round);
  }
  if (l.phase instanceof FinalChecks) {
    return "final.1";
  }
  return "";
};
var phaseName2 = function(v) {
  if (v instanceof OpenRound) {
    return "the opening of round " + show6(v.value0);
  }
  if (v instanceof VerifyRound) {
    return "the check of the round";
  }
  if (v instanceof ReviewRound) {
    return "the verdict of the round";
  }
  if (v instanceof CoachRound) {
    return "the plan of the coach";
  }
  if (v instanceof CorrectRound) {
    return "the correction (" + (v.value0 + ")");
  }
  if (v instanceof FinalChecks) {
    return "the final checks";
  }
  if (v instanceof Over2) {
    return "nothing: the loop is over";
  }
  throw new Error("Failed pattern match at ADW.Flow.Loop (line 268, column 1 - line 268, column 29): " + [v.constructor.name]);
};
var objectIn2 = function(text) {
  var v = lastIndexOf2("}")(text);
  var v1 = indexOf2("{")(text);
  if (v1 instanceof Just && (v instanceof Just && v.value0 > v1.value0)) {
    return bind7(parse(take3((v.value0 - v1.value0 | 0) + 1 | 0)(drop3(v1.value0)(text))))(decObj("not a JSON object"));
  }
  return new Left("no JSON object in the answer");
};
var parseCoach = function(v) {
  return function(text) {
    var nonEmpty = function(k) {
      return function(o) {
        return bind7(decStr(k)(o))(function(s) {
          return bind7(function() {
            var $105 = trim(s) !== "";
            if ($105) {
              return new Right(unit);
            }
            return new Left("field `" + (k + "` is empty"));
          }())(function() {
            return pure7(s);
          });
        });
      };
    };
    var one = function(j) {
      return bind7(bind7(parse(compact(j)))(decObj("an entry of the plan")))(function(c) {
        return bind7(decStr("finding")(c))(function(finding) {
          return bind7(nonEmpty("class")(c))(function(classOf) {
            return bind7(decArrStr("locations")(c))(function(locations) {
              return bind7(function() {
                var $106 = length(locations) > 0;
                if ($106) {
                  return new Right(unit);
                }
                return new Left("the plan names no location for the finding " + finding);
              }())(function() {
                return bind7(nonEmpty("correction")(c))(function(correction) {
                  return pure7({
                    finding,
                    classOf,
                    locations,
                    correction
                  });
                });
              });
            });
          });
        });
      });
    };
    return bind7(objectIn2(text))(function(o) {
      return bind7(note("no `coach` list in the answer")(bind18(lookup("coach")(o))(toArray)))(function(js) {
        return bind7(traverse7(one)(js))(function(plan) {
          var wanted = map18(function(v1) {
            return v1.id;
          })(v.findings);
          var ids = map18(function(v1) {
            return v1.finding;
          })(plan);
          return bind7(function() {
            var $107 = length(ids) === length(nub7(ids));
            if ($107) {
              return new Right(unit);
            }
            return new Left("a finding is in the plan twice");
          }())(function() {
            return bind7(function() {
              var $108 = all2(function(i) {
                return elem9(i)(wanted);
              })(ids) && all2(function(i) {
                return elem9(i)(ids);
              })(wanted);
              if ($108) {
                return new Right(unit);
              }
              return new Left("the plan does not cover every finding of the verdict, or names one that is not a finding");
            }())(function() {
              return pure7(plan);
            });
          });
        });
      });
    });
  };
};
var maxRounds = 10;
var eqPhase = {
  eq: function(x) {
    return function(y) {
      if (x instanceof OpenRound && y instanceof OpenRound) {
        return x.value0 === y.value0;
      }
      if (x instanceof VerifyRound && y instanceof VerifyRound) {
        return true;
      }
      if (x instanceof ReviewRound && y instanceof ReviewRound) {
        return true;
      }
      if (x instanceof CoachRound && y instanceof CoachRound) {
        return true;
      }
      if (x instanceof CorrectRound && y instanceof CorrectRound) {
        return x.value0 === y.value0;
      }
      if (x instanceof FinalChecks && y instanceof FinalChecks) {
        return true;
      }
      if (x instanceof Over2 && y instanceof Over2) {
        return x.value0 === y.value0 && x.value1 === y.value1;
      }
      return false;
    };
  }
};
var encodeEvent2 = function(e) {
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
    k: "round",
    v: jInt(e.round)
  }, {
    k: "request",
    v: jStr(e.request)
  }, {
    k: "exitCode",
    v: jInt(e.exitCode)
  }, {
    k: "candidate",
    v: jStr(e.candidate)
  }, {
    k: "score",
    v: jInt(e.score)
  }, {
    k: "blocking",
    v: jInt(e.blocking)
  }, {
    k: "major",
    v: jInt(e.major)
  }, {
    k: "minor",
    v: jInt(e.minor)
  }, {
    k: "unmet",
    v: jInt(e.unmet)
  }, {
    k: "findings",
    v: jArr(map18(jStr)(e.findings))
  }, {
    k: "state",
    v: jStr(e.state)
  }, {
    k: "rule",
    v: jStr(e.rule)
  }, {
    k: "why",
    v: jStr(e.why)
  }])) + `
`;
};
var emptyLoop = /* @__PURE__ */ function() {
  return {
    round: 0,
    phase: new OpenRound(1),
    scores: [],
    verifyFails: 0,
    built: -1 | 0,
    buildFails: 0,
    candidate: "",
    seqOf: -1 | 0
  };
}();
var decodeEvent2 = function(text) {
  return bind7(bind7(parse(text))(decObj("not an event of the loop")))(function(o) {
    return bind7(decInt("v")(o))(function(v) {
      return bind7(function() {
        var $119 = v === 1;
        if ($119) {
          return new Right(unit);
        }
        return new Left("an event of the loop of version " + (show6(v) + ": this runner reads version 1"));
      }())(function() {
        return bind7(decInt("seq")(o))(function(seq) {
          return bind7(decNum("at")(o))(function(at) {
            return bind7(decStr("kind")(o))(function(kind) {
              return bind7(function() {
                var $120 = elem9(kind)(["round", "build", "verify", "verdict", "coach", "corrected", "final", "over"]);
                if ($120) {
                  return new Right(unit);
                }
                return new Left("unknown kind `" + (kind + "`"));
              }())(function() {
                return bind7(decInt("round")(o))(function(round) {
                  return bind7(decStr("request")(o))(function(request) {
                    return bind7(decInt("exitCode")(o))(function(exitCode) {
                      return bind7(decStr("candidate")(o))(function(candidate) {
                        return bind7(decInt("score")(o))(function(score) {
                          return bind7(decInt("blocking")(o))(function(blocking) {
                            return bind7(decInt("major")(o))(function(major) {
                              return bind7(decInt("minor")(o))(function(minor) {
                                return bind7(decInt("unmet")(o))(function(unmet) {
                                  return bind7(decArrStr("findings")(o))(function(findings) {
                                    return bind7(decStr("state")(o))(function(state) {
                                      return bind7(decStr("rule")(o))(function(rule) {
                                        return bind7(decStr("why")(o))(function(why) {
                                          return pure7({
                                            seq,
                                            at,
                                            kind,
                                            round,
                                            request,
                                            exitCode,
                                            candidate,
                                            score,
                                            blocking,
                                            major,
                                            minor,
                                            unmet,
                                            findings,
                                            state,
                                            rule,
                                            why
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
var coachFormat = function(v) {
  return joinWith(`
`)(["Your final answer is ONE JSON object, and nothing else:", '{"coach":[{"finding":"<id of a finding>","class":"<the defect class>","locations":["<file:line>","<every other place of that class>"],' + '"correction":"<the smallest correction that covers the whole class>"}]}', "One entry for every finding, by its id: " + joinWith(", ")(map18(function(f) {
    return f.id + (" (" + (f.severity + (", " + (f.criterion + (", " + (f.location + (": " + (f.what + ")"))))))));
  })(v.findings))]);
};
var blankEvent2 = {
  seq: 0,
  at: 0,
  kind: "",
  round: 0,
  request: "",
  exitCode: 0,
  candidate: "",
  score: 0,
  blocking: 0,
  major: 0,
  minor: 0,
  unmet: 0,
  findings: [],
  state: "",
  rule: "",
  why: ""
};
var bar = 9;
var parseVerdict = function(pinned) {
  return function(text) {
    var oneFinding = function(j) {
      return bind7(bind7(parse(compact(j)))(decObj("a finding")))(function(f) {
        return bind7(decStr("id")(f))(function(id) {
          return bind7(decStr("criterion")(f))(function(criterion) {
            return bind7(decStr("severity")(f))(function(severity) {
              return bind7(function() {
                var $121 = elem9(severity)(severities);
                if ($121) {
                  return new Right(unit);
                }
                return new Left("the severity `" + (severity + ("` is not one of " + joinWith(", ")(severities))));
              }())(function() {
                return bind7(decStr("location")(f))(function(location) {
                  return bind7(decStr("what")(f))(function(what) {
                    var evidence = either($$const(""))(identity9)(decStr("evidence")(f));
                    return bind7(function() {
                      var $122 = trim(evidence) !== "";
                      if ($122) {
                        return new Right(unit);
                      }
                      return new Left("the finding " + (id + " has no evidence: say what you read, or the input and the wrong output you observed"));
                    }())(function() {
                      return pure7({
                        id,
                        criterion,
                        severity,
                        location,
                        what,
                        evidence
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
    var oneCriterion = function(j) {
      return bind7(bind7(parse(compact(j)))(decObj("a criterion")))(function(c) {
        return bind7(decStr("id")(c))(function(id) {
          return bind7(decBool("met")(c))(function(met) {
            return bind7(decStr("evidence")(c))(function(evidence) {
              return pure7({
                id,
                met,
                evidence
              });
            });
          });
        });
      });
    };
    return bind7(objectIn2(text))(function(o) {
      return bind7(bind7(note("no `verdict` in the answer")(lookup("verdict")(o)))(function(j) {
        return bind7(parse(compact(j)))(decObj("`verdict` is not an object"));
      }))(function(v) {
        return bind7(decInt("score")(v))(function(score) {
          return bind7(function() {
            var $123 = score >= 0 && score <= 10;
            if ($123) {
              return new Right(unit);
            }
            return new Left("the score " + (show6(score) + " is not between 0 and 10"));
          }())(function() {
            return bind7(bind7(note("field `criteria`: missing, or not an array")(bind18(lookup("criteria")(v))(toArray)))(traverse7(oneCriterion)))(function(cs) {
              return bind7(bind7(note("field `findings`: missing, or not an array")(bind18(lookup("findings")(v))(toArray)))(traverse7(oneFinding)))(function(fs) {
                var wanted = map18(function(v1) {
                  return v1.id;
                })(pinned);
                var unmet = length(filter(function($156) {
                  return !function(v1) {
                    return v1.met;
                  }($156);
                })(cs)) > 0;
                var ids = map18(function(v1) {
                  return v1.id;
                })(cs);
                var heavy = length(filter(function(f) {
                  return f.severity === "blocking" || f.severity === "major";
                })(fs)) > 0;
                var findingIds = map18(function(v1) {
                  return v1.id;
                })(fs);
                return bind7(function() {
                  var $124 = length(ids) === length(nub7(ids));
                  if ($124) {
                    return new Right(unit);
                  }
                  return new Left("a criterion has a verdict twice");
                }())(function() {
                  return bind7(function() {
                    var $125 = all2(function(i) {
                      return elem9(i)(wanted);
                    })(ids) && all2(function(i) {
                      return elem9(i)(ids);
                    })(wanted);
                    if ($125) {
                      return new Right(unit);
                    }
                    return new Left("the verdict is not about the criteria pinned (" + (joinWith(", ")(wanted) + ("): it names " + joinWith(", ")(ids))));
                  }())(function() {
                    return bind7(function() {
                      var $126 = length(findingIds) === length(nub7(findingIds));
                      if ($126) {
                        return new Right(unit);
                      }
                      return new Left("a finding has an id twice");
                    }())(function() {
                      return bind7(function() {
                        var $127 = all2(function(f) {
                          return elem9(f.criterion)(ids) && f.id !== "";
                        })(fs);
                        if ($127) {
                          return new Right(unit);
                        }
                        return new Left("a finding names no criterion of the verdict, or has no id");
                      }())(function() {
                        var $128 = score >= bar && heavy;
                        if ($128) {
                          return new Left("inconsistent: the score " + (show6(score) + " with a blocking or major finding"));
                        }
                        var $129 = score >= bar && unmet;
                        if ($129) {
                          return new Left("inconsistent: the score " + (show6(score) + " with a criterion not met"));
                        }
                        var $130 = score < bar && (length(fs) === 0 && !unmet);
                        if ($130) {
                          return new Left("inconsistent: the score " + (show6(score) + " with nothing found and every criterion met"));
                        }
                        return new Right({
                          score,
                          criteria: cs,
                          findings: fs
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
var step2 = function(l) {
  return function(e) {
    var unexpected = function(wanted) {
      return new Left("event " + (show6(e.seq) + (" (" + (e.kind + (") where the loop waited for " + wanted)))));
    };
    var isOver = function(v) {
      if (v instanceof Over2) {
        return true;
      }
      return false;
    };
    var next = function(l$prime) {
      if (l$prime.phase instanceof OpenRound && e.kind === "round") {
        var $136 = e.round !== l$prime.phase.value0;
        if ($136) {
          return unexpected(phaseName2(l$prime.phase));
        }
        var $137 = e.candidate === "";
        if ($137) {
          return new Left("event " + (show6(e.seq) + ": a round pins a candidate"));
        }
        var $138 = l$prime.round > 0 && e.candidate === l$prime.candidate;
        if ($138) {
          return new Right({
            built: l$prime.built,
            buildFails: l$prime.buildFails,
            verifyFails: l$prime.verifyFails,
            scores: l$prime.scores,
            seqOf: l$prime.seqOf,
            round: l$prime.phase.value0,
            candidate: e.candidate,
            phase: new Over2("blocked", "candidate-unchanged")
          });
        }
        return new Right({
          built: l$prime.built,
          buildFails: l$prime.buildFails,
          verifyFails: l$prime.verifyFails,
          scores: l$prime.scores,
          seqOf: l$prime.seqOf,
          round: l$prime.phase.value0,
          candidate: e.candidate,
          phase: VerifyRound.value
        });
      }
      if (l$prime.phase instanceof OpenRound && e.kind === "build") {
        var $140 = e.round !== l$prime.phase.value0;
        if ($140) {
          return unexpected(phaseName2(l$prime.phase));
        }
        var $141 = l$prime.built === l$prime.phase.value0;
        if ($141) {
          return new Left("event " + (show6(e.seq) + (": a second build for round " + show6(l$prime.phase.value0))));
        }
        var $142 = e.exitCode === 0;
        if ($142) {
          return new Right({
            candidate: l$prime.candidate,
            phase: l$prime.phase,
            round: l$prime.round,
            verifyFails: l$prime.verifyFails,
            scores: l$prime.scores,
            seqOf: l$prime.seqOf,
            built: l$prime.phase.value0,
            buildFails: 0
          });
        }
        var $143 = (l$prime.buildFails + 1 | 0) >= 2;
        if ($143) {
          return new Right({
            built: l$prime.built,
            candidate: l$prime.candidate,
            verifyFails: l$prime.verifyFails,
            scores: l$prime.scores,
            seqOf: l$prime.seqOf,
            round: l$prime.phase.value0,
            phase: new Over2("blocked", "build-failed-twice"),
            buildFails: l$prime.buildFails + 1 | 0
          });
        }
        return new Right({
          built: l$prime.built,
          candidate: l$prime.candidate,
          verifyFails: l$prime.verifyFails,
          scores: l$prime.scores,
          seqOf: l$prime.seqOf,
          round: l$prime.phase.value0,
          phase: new CorrectRound("build-failed"),
          buildFails: l$prime.buildFails + 1 | 0
        });
      }
      if (l$prime.phase instanceof VerifyRound && e.kind === "verify") {
        var $145 = e.exitCode === 0;
        if ($145) {
          return new Right({
            buildFails: l$prime.buildFails,
            built: l$prime.built,
            candidate: l$prime.candidate,
            round: l$prime.round,
            scores: l$prime.scores,
            seqOf: l$prime.seqOf,
            phase: ReviewRound.value,
            verifyFails: 0
          });
        }
        var $146 = (l$prime.verifyFails + 1 | 0) >= 2;
        if ($146) {
          return new Right({
            buildFails: l$prime.buildFails,
            built: l$prime.built,
            candidate: l$prime.candidate,
            round: l$prime.round,
            scores: l$prime.scores,
            seqOf: l$prime.seqOf,
            phase: new Over2("blocked", "verify-failed-twice"),
            verifyFails: l$prime.verifyFails + 1 | 0
          });
        }
        return new Right({
          buildFails: l$prime.buildFails,
          built: l$prime.built,
          candidate: l$prime.candidate,
          round: l$prime.round,
          scores: l$prime.scores,
          seqOf: l$prime.seqOf,
          phase: new CorrectRound("verify-failed"),
          verifyFails: l$prime.verifyFails + 1 | 0
        });
      }
      if (l$prime.phase instanceof ReviewRound && e.kind === "verdict") {
        return bind7(function() {
          var $147 = e.score >= 0 && e.score <= 10;
          if ($147) {
            return new Right(unit);
          }
          return new Left("event " + (show6(e.seq) + ": a score out of scale"));
        }())(function() {
          var scores = append16(l$prime.scores)([e.score]);
          var stalled = length(scores) >= 3 && all2(function(s) {
            return s === e.score;
          })(drop(length(scores) - 3 | 0)(scores));
          var $148 = e.score >= bar;
          if ($148) {
            return new Right({
              buildFails: l$prime.buildFails,
              built: l$prime.built,
              candidate: l$prime.candidate,
              round: l$prime.round,
              verifyFails: l$prime.verifyFails,
              seqOf: l$prime.seqOf,
              phase: FinalChecks.value,
              scores
            });
          }
          if (stalled) {
            return new Right({
              buildFails: l$prime.buildFails,
              built: l$prime.built,
              candidate: l$prime.candidate,
              round: l$prime.round,
              verifyFails: l$prime.verifyFails,
              seqOf: l$prime.seqOf,
              phase: new Over2("blocked", "grade-stalled"),
              scores
            });
          }
          var $150 = l$prime.round >= maxRounds;
          if ($150) {
            return new Right({
              buildFails: l$prime.buildFails,
              built: l$prime.built,
              candidate: l$prime.candidate,
              round: l$prime.round,
              verifyFails: l$prime.verifyFails,
              seqOf: l$prime.seqOf,
              phase: new Over2("blocked", "rounds-exhausted"),
              scores
            });
          }
          return new Right({
            buildFails: l$prime.buildFails,
            built: l$prime.built,
            candidate: l$prime.candidate,
            round: l$prime.round,
            verifyFails: l$prime.verifyFails,
            seqOf: l$prime.seqOf,
            phase: CoachRound.value,
            scores
          });
        });
      }
      if (l$prime.phase instanceof CoachRound && e.kind === "coach") {
        return new Right({
          buildFails: l$prime.buildFails,
          built: l$prime.built,
          candidate: l$prime.candidate,
          round: l$prime.round,
          scores: l$prime.scores,
          verifyFails: l$prime.verifyFails,
          seqOf: l$prime.seqOf,
          phase: new CorrectRound("below-the-bar")
        });
      }
      if (l$prime.phase instanceof CorrectRound && e.kind === "corrected") {
        return new Right({
          buildFails: l$prime.buildFails,
          built: l$prime.built,
          candidate: l$prime.candidate,
          round: l$prime.round,
          scores: l$prime.scores,
          verifyFails: l$prime.verifyFails,
          seqOf: l$prime.seqOf,
          phase: new OpenRound(l$prime.round + 1 | 0)
        });
      }
      if (l$prime.phase instanceof FinalChecks && e.kind === "final") {
        var $152 = e.exitCode === 0;
        if ($152) {
          return new Right({
            buildFails: l$prime.buildFails,
            built: l$prime.built,
            candidate: l$prime.candidate,
            round: l$prime.round,
            scores: l$prime.scores,
            verifyFails: l$prime.verifyFails,
            seqOf: l$prime.seqOf,
            phase: new Over2("verified", "verified")
          });
        }
        return new Right({
          buildFails: l$prime.buildFails,
          built: l$prime.built,
          candidate: l$prime.candidate,
          round: l$prime.round,
          scores: l$prime.scores,
          verifyFails: l$prime.verifyFails,
          seqOf: l$prime.seqOf,
          phase: new Over2("failed", "final-checks-failed")
        });
      }
      if (e.kind === "over") {
        var $153 = isOver(l$prime.phase);
        if ($153) {
          return new Left("event " + (show6(e.seq) + ": the loop is over already"));
        }
        var $154 = elem9(e.state)(["verified", "failed", "blocked"]) && e.rule !== "";
        if ($154) {
          return new Right({
            buildFails: l$prime.buildFails,
            built: l$prime.built,
            candidate: l$prime.candidate,
            round: l$prime.round,
            scores: l$prime.scores,
            verifyFails: l$prime.verifyFails,
            seqOf: l$prime.seqOf,
            phase: new Over2(e.state, e.rule)
          });
        }
        return new Left("event " + (show6(e.seq) + ": an end names its state and its rule"));
      }
      return unexpected(phaseName2(l$prime.phase) + (" (got " + (e.kind + ")")));
    };
    return bind7(function() {
      var $155 = e.seq === (l.seqOf + 1 | 0);
      if ($155) {
        return new Right(unit);
      }
      return new Left("event " + (show6(e.seq) + (" does not follow " + show6(l.seqOf))));
    }())(function() {
      return next({
        phase: l.phase,
        round: l.round,
        candidate: l.candidate,
        built: l.built,
        buildFails: l.buildFails,
        verifyFails: l.verifyFails,
        scores: l.scores,
        seqOf: e.seq
      });
    });
  };
};
var foldEvents2 = function(events) {
  return foldl2(function(acc) {
    return function(e) {
      return bind7(acc)(function(l) {
        return step2(l)(e);
      });
    };
  })(new Right(emptyLoop))(events);
};

// output/ADW.Task.Ledger/index.js
var map19 = /* @__PURE__ */ map(functorArray);
var append4 = /* @__PURE__ */ append(semigroupArray);
var show7 = /* @__PURE__ */ show(showInt);
var bind8 = /* @__PURE__ */ bind(bindEither);
var elem10 = /* @__PURE__ */ elem2(eqString);
var pure8 = /* @__PURE__ */ pure(applicativeEither);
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
        attempts: map19(function(a) {
          var $61 = a.request === request;
          if ($61) {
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
var unheldOnQuota = function(t) {
  if (t.held instanceof Just && t.held.value0.rule === "quota-window") {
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
      var $66 = any2(function(x) {
        return x.request === request;
      })(xs);
      if ($66) {
        return map19(function(x) {
          var $67 = x.request === request;
          if ($67) {
            return a;
          }
          return x;
        })(xs);
      }
      return append4(xs)([a]);
    };
  };
};
var knownResources = ["calls", "time", "tokens"];
var knownKinds = ["task-opened", "reserved", "settled", "denied", "warned", "held", "extended", "delegation", "approved", "reported", "resumed", "run-ended"];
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
    throw new Error("Failed pattern match at ADW.Task.Ledger (line 494, column 29 - line 496, column 19): " + [v.constructor.name]);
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
  }, {
    k: "workspace",
    v: jStr(l.workspace)
  }, {
    k: "run",
    v: jStr(l.run)
  }, {
    k: "stage",
    v: jStr(l.stage)
  }, {
    k: "attempt",
    v: jInt(l.attempt)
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
var decodeLine = function(number) {
  return function(text) {
    var keptStr = function(key) {
      return function(o) {
        var $70 = member(key)(o);
        if ($70) {
          return decStr(key)(o);
        }
        return new Right("");
      };
    };
    var keptInt = function(key) {
      return function(o) {
        var $71 = member(key)(o);
        if ($71) {
          return decInt(key)(o);
        }
        return new Right(0);
      };
    };
    var ctx = function(v) {
      if (v instanceof Left) {
        return new Left("record " + (show7(number) + (": " + v.value0)));
      }
      if (v instanceof Right) {
        return new Right(v.value0);
      }
      throw new Error("Failed pattern match at ADW.Task.Ledger (line 309, column 3 - line 309, column 66): " + [v.constructor.name]);
    };
    return bind8(bind8(parse(text))(decObj("not a record")))(function(o) {
      return bind8(decInt("v")(o))(function(v) {
        return bind8(ctx(function() {
          var $75 = v === 1;
          if ($75) {
            return new Right(unit);
          }
          return new Left("version " + (show7(v) + " is not 1"));
        }()))(function() {
          return bind8(decInt("seq")(o))(function(seq) {
            return bind8(decNum("at")(o))(function(at) {
              return bind8(decStr("kind")(o))(function(kind) {
                return bind8(ctx(function() {
                  var $76 = elem10(kind)(knownKinds);
                  if ($76) {
                    return new Right(unit);
                  }
                  return new Left("unknown kind `" + (kind + "`"));
                }()))(function() {
                  return bind8(decStr("request")(o))(function(request) {
                    return bind8(decStr("rkind")(o))(function(rkind) {
                      return bind8(decStr("question")(o))(function(question) {
                        return bind8(decStr("role")(o))(function(role) {
                          return bind8(decStr("provider")(o))(function(provider) {
                            return bind8(decStr("model")(o))(function(model) {
                              return bind8(decInt("calls")(o))(function(calls) {
                                return bind8(decInt("timeMs")(o))(function(timeMs) {
                                  return bind8(decInt("tokens")(o))(function(tokens) {
                                    return bind8(decInt("cached")(o))(function(cached) {
                                      return bind8(decNum("credits")(o))(function(credits) {
                                        return bind8(decStr("costSource")(o))(function(costSource) {
                                          return bind8(decInt("exitCode")(o))(function(exitCode) {
                                            return bind8(decStr("rule")(o))(function(rule) {
                                              return bind8(decStr("reason")(o))(function(reason) {
                                                return bind8(decStr("by")(o))(function(by) {
                                                  return bind8(decStr("note")(o))(function(note) {
                                                    return bind8(decStr("used")(o))(function(used) {
                                                      return bind8(decBool("counted")(o))(function(counted) {
                                                        return bind8(decStr("how")(o))(function(how) {
                                                          return bind8(decStr("resource")(o))(function(resource) {
                                                            return bind8(keptStr("workspace")(o))(function(workspace) {
                                                              return bind8(keptStr("run")(o))(function(run) {
                                                                return bind8(keptStr("stage")(o))(function(stage) {
                                                                  return bind8(keptInt("attempt")(o))(function(attempt) {
                                                                    return pure8({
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
                                                                      resource,
                                                                      workspace,
                                                                      run,
                                                                      stage,
                                                                      attempt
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
  resource: "",
  workspace: "",
  run: "",
  stage: "",
  attempt: 0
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
    reservedTokens: l.tokens,
    reservedMs: l.timeMs,
    cached: l.cached,
    credits: l.credits,
    exitCode: l.exitCode,
    state: "open",
    costSource: "",
    reported: false,
    used: "",
    stage: l.stage,
    attempt: l.attempt
  };
};
var foldFrom = /* @__PURE__ */ function() {
  var reserve = function(t) {
    return function(l) {
      var bad = function(why) {
        return new Left("record " + (show7(l.seq) + (" (" + (l.kind + ("): " + why)))));
      };
      var $77 = l.request === "";
      if ($77) {
        return bad("no request is named");
      }
      var $78 = !elem10(l.rkind)(requestKinds);
      if ($78) {
        return bad("unknown kind of request `" + (l.rkind + "`"));
      }
      var $79 = reservedAlready(t)(l.request);
      if ($79) {
        return bad("the request `" + (l.request + "` is reserved already"));
      }
      var $80 = l.calls !== 1;
      if ($80) {
        return bad("a request reserves one call");
      }
      var $81 = l.timeMs < 0 || l.tokens < unknownTokens;
      if ($81) {
        return bad("a reservation is negative");
      }
      var $82 = l.rkind === "tool" && (l.note === "new-tool" && l.question === "");
      if ($82) {
        return bad("a new tool names its gap");
      }
      var $83 = l.rkind === "tool" && (l.note === "new-tool" && !elem1({
        request: l.request,
        gap: l.question
      })(t.approved));
      if ($83) {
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
        return new Left("record " + (show7(l.seq) + (" (" + (l.kind + ("): " + why)))));
      };
      var $84 = l.kind === "task-opened";
      if ($84) {
        var $85 = l.seq !== 0;
        if ($85) {
          return bad("the task is opened at another number than 0");
        }
        if (t.opened) {
          return bad("the task is opened twice");
        }
        var $87 = l.calls < 0 || (l.timeMs < 0 || l.tokens < unknownTokens);
        if ($87) {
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
      var $88 = !t.opened;
      if ($88) {
        return bad("the task is not opened");
      }
      var $89 = l.seq !== (t.seqOf + 1 | 0);
      if ($89) {
        return bad("its number is not " + show7(t.seqOf + 1 | 0));
      }
      var $90 = l.at < t.lastAt;
      if ($90) {
        return bad("its time is before the time of the record before it");
      }
      var $91 = l.kind === "reserved";
      if ($91) {
        return reserve(t)(l);
      }
      var $92 = l.kind === "settled";
      if ($92) {
        var v = findAttempt(t)(l.request);
        if (v instanceof Just) {
          var $94 = v.value0.state !== "open";
          if ($94) {
            return bad("that request is not open");
          }
          var $95 = l.timeMs < 0;
          if ($95) {
            return bad("the time settled is negative");
          }
          var $96 = l.tokens < unknownTokens || l.credits < unknownCredits;
          if ($96) {
            return bad("the tokens or the credits settled are below unknown: the receipt is malformed");
          }
          var $97 = l.model !== "" && l.model !== v.value0.model;
          if ($97) {
            return bad("the receipt names the model `" + (l.model + ("`, and the reservation names `" + (v.value0.model + "`"))));
          }
          var $100 = l.how === "abandoned" && function() {
            if (t.held instanceof Just) {
              return t.held.value0.request === l.request;
            }
            if (t.held instanceof Nothing) {
              return false;
            }
            throw new Error("Failed pattern match at ADW.Task.Ledger (line 372, column 44 - line 374, column 29): " + [t.held.constructor.name]);
          }();
          if ($100) {
            return new Right(next(unheld(withAttempt(t)(l.request)(function(a$prime) {
              return {
                request: a$prime.request,
                rkind: a$prime.rkind,
                question: a$prime.question,
                role: a$prime.role,
                provider: a$prime.provider,
                model: a$prime.model,
                calls: a$prime.calls,
                reservedTokens: a$prime.reservedTokens,
                reservedMs: a$prime.reservedMs,
                costSource: a$prime.costSource,
                reported: a$prime.reported,
                used: a$prime.used,
                stage: a$prime.stage,
                attempt: a$prime.attempt,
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
              reservedTokens: a$prime.reservedTokens,
              reservedMs: a$prime.reservedMs,
              used: a$prime.used,
              stage: a$prime.stage,
              attempt: a$prime.attempt,
              state: "settled",
              timeMs: l.timeMs,
              tokens: function() {
                var $101 = l.tokens === unknownTokens;
                if ($101) {
                  return v.value0.tokens;
                }
                return l.tokens;
              }(),
              cached: l.cached,
              credits: l.credits,
              costSource: function() {
                var $102 = l.credits === unknownCredits;
                if ($102) {
                  return "";
                }
                var $103 = l.costSource !== "";
                if ($103) {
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
        throw new Error("Failed pattern match at ADW.Task.Ledger (line 360, column 40 - line 386, column 75): " + [v.constructor.name]);
      }
      var $105 = l.kind === "resumed";
      if ($105) {
        return new Right(next(unheldOnQuota(t)));
      }
      var $106 = l.kind === "run-ended";
      if ($106) {
        return new Right(next(t));
      }
      var $107 = l.kind === "denied";
      if ($107) {
        var $108 = l.rule === "" || l.reason === "";
        if ($108) {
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
          denials: append4(t.denials)([{
            rule: l.rule,
            reason: l.reason
          }]),
          attempts: function() {
            var v1 = findAttempt(t)(l.request);
            if (v1 instanceof Just) {
              return t.attempts;
            }
            if (v1 instanceof Nothing) {
              return append4(t.attempts)([function() {
                var v2 = attemptOf(l);
                return {
                  request: v2.request,
                  rkind: v2.rkind,
                  question: v2.question,
                  role: v2.role,
                  provider: v2.provider,
                  model: v2.model,
                  reservedTokens: v2.reservedTokens,
                  reservedMs: v2.reservedMs,
                  cached: v2.cached,
                  costSource: v2.costSource,
                  exitCode: v2.exitCode,
                  reported: v2.reported,
                  used: v2.used,
                  stage: v2.stage,
                  attempt: v2.attempt,
                  state: "denied",
                  calls: 0,
                  timeMs: 0,
                  tokens: unknownTokens,
                  credits: unknownCredits
                };
              }()]);
            }
            throw new Error("Failed pattern match at ADW.Task.Ledger (line 399, column 28 - line 402, column 132): " + [v1.constructor.name]);
          }()
        }));
      }
      var $111 = l.kind === "warned";
      if ($111) {
        var $112 = !elem10(l.resource)(knownResources);
        if ($112) {
          return bad("unknown resource `" + (l.resource + "`"));
        }
        var $113 = elem10(l.resource)(t.warned);
        if ($113) {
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
          warned: append4(t.warned)([l.resource])
        }));
      }
      var $114 = l.kind === "held";
      if ($114) {
        var $115 = l.rule === "" || l.reason === "";
        if ($115) {
          return bad("a hold names its rule and its reason");
        }
        var $116 = isJust(t.held);
        if ($116) {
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
      var $117 = l.kind === "extended";
      if ($117) {
        var $118 = l.by === "" || l.reason === "";
        if ($118) {
          return bad("an extension names who gave it and why");
        }
        var $119 = l.calls < 0 || (l.timeMs < 0 || l.tokens < 0);
        if ($119) {
          return bad("an extension adds calls, time or tokens");
        }
        var $120 = l.calls === 0 && (l.timeMs === 0 && l.tokens === 0);
        if ($120) {
          return bad("an extension adds calls, time or tokens");
        }
        var $121 = l.tokens > 0 && t.tokens === unknownTokens;
        if ($121) {
          return bad("the task has no token allowance: tokens cannot be extended");
        }
        var $122 = l.calls > room(t.baseCalls)(t.calls);
        if ($122) {
          return bad("the extension goes past twice the calls at the opening (room left: " + (show7(room(t.baseCalls)(t.calls)) + ")"));
        }
        var $123 = l.timeMs > room(t.baseTimeMs)(t.timeMs);
        if ($123) {
          return bad("the extension goes past twice the time at the opening (room left: " + (show7(room(t.baseTimeMs)(t.timeMs)) + " ms)"));
        }
        var $124 = l.tokens > 0 && l.tokens > room(t.baseTokens)(t.tokens);
        if ($124) {
          return bad("the extension goes past twice the tokens at the opening (room left: " + (show7(room(t.baseTokens)(t.tokens)) + ")"));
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
            var $125 = t.tokens === unknownTokens;
            if ($125) {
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
      var $128 = l.kind === "delegation";
      if ($128) {
        var v = findAttempt(t)(l.request);
        if (v instanceof Just) {
          var $130 = v.value0.rkind !== "delegate";
          if ($130) {
            return bad("that request is not a delegation");
          }
          var $131 = !elem10(l.used)(usedValues);
          if ($131) {
            return bad("unknown outcome `" + (l.used + "`"));
          }
          var $132 = v.value0.used !== "";
          if ($132) {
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
              reservedTokens: a$prime.reservedTokens,
              reservedMs: a$prime.reservedMs,
              cached: a$prime.cached,
              credits: a$prime.credits,
              costSource: a$prime.costSource,
              exitCode: a$prime.exitCode,
              state: a$prime.state,
              reported: a$prime.reported,
              stage: a$prime.stage,
              attempt: a$prime.attempt,
              used: l.used
            };
          })));
        }
        if (v instanceof Nothing) {
          return bad("no delegation of that request is there");
        }
        throw new Error("Failed pattern match at ADW.Task.Ledger (line 445, column 43 - line 451, column 64): " + [v.constructor.name]);
      }
      var $134 = l.kind === "approved";
      if ($134) {
        var $135 = l.request === "" || (l.by === "" || l.note === "");
        if ($135) {
          return bad("an approval names the request, the gap it approves and who gave it");
        }
        var $136 = elem1({
          request: l.request,
          gap: l.note
        })(t.approved);
        if ($136) {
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
          approved: append4(t.approved)([{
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
      var $139 = l.kind === "reported";
      if ($139) {
        var v = findAttempt(t)(l.request);
        if (v instanceof Just) {
          var $141 = v.value0.state !== "settled";
          if ($141) {
            return bad("that request is not settled");
          }
          var $142 = l.counted && l.tokens < 0;
          if ($142) {
            return bad("a report that is counted names its tokens (0 or more): none were given");
          }
          var $143 = l.counted && (v.value0.reported || l.tokens === unknownTokens);
          if ($143) {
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
                reservedTokens: a$prime.reservedTokens,
                reservedMs: a$prime.reservedMs,
                costSource: a$prime.costSource,
                exitCode: a$prime.exitCode,
                state: a$prime.state,
                used: a$prime.used,
                stage: a$prime.stage,
                attempt: a$prime.attempt,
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
        throw new Error("Failed pattern match at ADW.Task.Ledger (line 463, column 41 - line 473, column 66): " + [v.constructor.name]);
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
        return bind8(step(t)(v.value0.head))(function(t$prime) {
          return go(t$prime)(v.value0.tail);
        });
      }
      throw new Error("Failed pattern match at ADW.Task.Ledger (line 329, column 18 - line 333, column 17): " + [v.constructor.name]);
    };
  };
  return go;
}();
var foldLines = /* @__PURE__ */ foldFrom(emptyTask);

// output/ADW.Gate.Journal/index.js
var show8 = /* @__PURE__ */ show(showNumber);
var show13 = /* @__PURE__ */ show(showInt);
var elem11 = /* @__PURE__ */ elem2(eqString);
var append17 = /* @__PURE__ */ append(semigroupArray);
var map20 = /* @__PURE__ */ map(functorArray);
var bind9 = /* @__PURE__ */ bind(bindEither);
var pure9 = /* @__PURE__ */ pure(applicativeEither);
var traverse8 = /* @__PURE__ */ traverse(traversableArray)(applicativeEither);
var secondsOf = function(ms) {
  return show8(toNumber2(round2(ms / 10)) / 100);
};
var reserve = function(p) {
  return function(e) {
    var bad = function(text) {
      return new Left("entry " + (show13(e.seq) + (" (" + (e.kind + ("): " + text)))));
    };
    var $41 = e.command === "" || length(e.cmd) === 0;
    if ($41) {
      return bad("no command line is given");
    }
    var $42 = elem11(e.command)(p.commands);
    if ($42) {
      return bad("the command `" + (e.command + "` is reserved twice"));
    }
    var $43 = isJust(p.pending);
    if ($43) {
      return bad("a command is open already");
    }
    var $44 = e.attempt !== (p.attempts + 1 | 0);
    if ($44) {
      return bad("it is attempt " + (show13(e.attempt) + ("; the journal knows " + show13(p.attempts))));
    }
    if (p.held instanceof Just && !elem11(p.held.value0.command)(p.reconciled)) {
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
      commands: append17(p.commands)([e.command]),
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
  return "c" + show13(p.attempts + 1 | 0);
};
var knownVerdicts = ["abandoned"];
var knownOutcomes = ["passed", "failed"];
var step3 = function(p) {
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
        return new Left("entry " + (show13(x.seq) + (" (" + (x.kind + ("): " + text)))));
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
      return bad(e)("its seq is not " + show13(p.seq + 1 | 0));
    }
    var $54 = e.at < p.lastAt;
    if ($54) {
      return bad(e)("its time is before the time of the event before it");
    }
    var $55 = e.kind === "lease-taken";
    if ($55) {
      var $56 = e.gen !== (p.gen + 1 | 0) || e.previousGen !== p.gen;
      if ($56) {
        return bad(e)("a lease of generation " + (show13(e.gen) + (" after generation " + show13(p.gen))));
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
      return bad(e)("it names generation " + (show13(e.gen) + ("; the owner is generation " + show13(p.gen))));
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
        var $67 = !elem11(e.outcome)(knownOutcomes);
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
      if (p.held instanceof Just && (p.held.value0.command === e.command && !elem11(e.command)(p.reconciled))) {
        var $74 = !elem11(e.verdict)(knownVerdicts);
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
          reconciled: append17(p.reconciled)([e.command]),
          pending: Nothing.value
        });
      }
      return bad(e)("no hold of that command is there to reconcile, or it is reconciled already");
    }
    return bad(e)("unknown kind `" + (e.kind + "`"));
  };
};
var knownKinds2 = ["journal-opened", "lease-taken", "command-reserved", "child-attached", "child-ended", "stage-finished", "held", "reconciled", "lease-released"];
var journalLines = function(text) {
  return filter(function(l) {
    return l !== "";
  })(map20(trim)(split(`
`)(text)));
};
var encodeEvent3 = function(e) {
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
    v: jArr(map20(jStr)(e.cmd))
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
  return bind9(bind9(parse(text))(decObj("a receipt")))(function(o) {
    return bind9(decInt("pid")(o))(function(pid) {
      return bind9(decInt("exitCode")(o))(function(exitCode) {
        return bind9(decNum("startedAt")(o))(function(startedAt) {
          return bind9(decNum("endedAt")(o))(function(endedAt) {
            return bind9(function() {
              var $76 = pid > 0;
              if ($76) {
                return new Right(unit);
              }
              return new Left("field `pid`: not a pid");
            }())(function() {
              return pure9({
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
var decodeLine2 = function(number) {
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
    return ctx("line " + (show13(number) + ": "))(bind9(bind9(parse(text))(decObj("not an object")))(function(o) {
      return bind9(decInt("v")(o))(function(v) {
        return bind9(function() {
          var $81 = v === 1;
          if ($81) {
            return new Right(unit);
          }
          return new Left("version " + (show13(v) + " is not 1"));
        }())(function() {
          return bind9(decInt("seq")(o))(function(seq) {
            return bind9(decNum("at")(o))(function(at) {
              return bind9(decStr("kind")(o))(function(kind) {
                return bind9(function() {
                  var $82 = elem11(kind)(knownKinds2);
                  if ($82) {
                    return new Right(unit);
                  }
                  return new Left("unknown kind `" + (kind + "`"));
                }())(function() {
                  return bind9(decInt("gen")(o))(function(gen) {
                    return bind9(decInt("pid")(o))(function(pid) {
                      return bind9(decInt("previousGen")(o))(function(previousGen) {
                        return bind9(decStr("command")(o))(function(command) {
                          return bind9(decInt("attempt")(o))(function(attempt) {
                            return bind9(decArrStr("cmd")(o))(function(cmd) {
                              return bind9(decInt("exitCode")(o))(function(exitCode) {
                                return bind9(decStr("outcome")(o))(function(outcome) {
                                  return bind9(decStr("reason")(o))(function(reason) {
                                    return bind9(decStr("verdict")(o))(function(verdict) {
                                      return bind9(decStr("run")(o))(function(run) {
                                        return bind9(decStr("stage")(o))(function(stage) {
                                          return bind9(decStr("policy")(o))(function(policy) {
                                            return pure9({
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
          return bind9(v(v1)(v3.value0.head))(function(p$prime) {
            return fold(v)(p$prime)(v3.value0.tail);
          });
        }
        throw new Error("Failed pattern match at ADW.Gate.Journal (line 237, column 21 - line 241, column 21): " + [v3.constructor.name]);
      };
    };
  };
  return bind9(traverse8(function(p) {
    return decodeLine2(p.i + 1 | 0)(p.x);
  })(mapWithIndex2(function(i) {
    return function(x) {
      return {
        i,
        x
      };
    };
  })(journalLines(text))))(function(events) {
    return fold(step3)(emptyPosition)(events);
  });
};
var blank3 = {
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
var show9 = /* @__PURE__ */ show(showInt);
var elem12 = /* @__PURE__ */ elem2(eqString);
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
      return ["would reserve " + (nextCommand(p) + (" (attempt " + (show9(p.attempts + 1 | 0) + ") and start it: nothing is reserved or started now")))];
    }
    if (v instanceof ReconcileAndLaunch) {
      return ["would record the reconciliation `abandoned` of " + (v.value0 + (" (by --reconcile), then " + ("reserve " + (nextCommand(p) + (" (attempt " + (show9(p.attempts + 1 | 0) + ") and start it"))))))];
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
var plan2 = function(o) {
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
          if (p.held instanceof Just && !elem12(p.held.value0.command)(p.reconciled)) {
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
              return new Hold("the child (pid " + (show9(p.pending.value0.attached.value0.pid) + (") of " + (p.pending.value0.command + " is gone and left no receipt: its outcome is not known"))));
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
var map21 = /* @__PURE__ */ map(functorArray);
var bind10 = /* @__PURE__ */ bind(bindEither);
var append5 = /* @__PURE__ */ append(semigroupArray);
var pure10 = /* @__PURE__ */ pure(applicativeEither);
var elem13 = /* @__PURE__ */ elem2(eqString);
var show10 = /* @__PURE__ */ show(showInt);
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
    v: jArr(map21(jStr)(p.commands))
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
          v: jArr(map21(jStr)(p.pending.value0.cmd))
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
    v: jArr(map21(jStr)(p.reconciled))
  }, {
    k: "deadline_ms",
    v: jNum(deadlineMs)
  }];
};
var outcomeOf2 = function(exitCode) {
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
    return bind10(bind10(parse(old))(decObj("adw-state.json")))(function(o) {
      var updated = foldFields(append5([{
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
      return pure10(stringify2(id(updated)) + `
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
  return bind10(bind10(parse(text))(decObj("the lease file")))(function(o) {
    return bind10(decInt("gen")(o))(function(gen) {
      return bind10(decInt("owner")(o))(function(owner) {
        return bind10(decNum("at")(o))(function(at) {
          return bind10(function() {
            var $35 = gen >= 1;
            if ($35) {
              return new Right(unit);
            }
            return new Left("field `gen`: a lease is of generation 1 or later");
          }())(function() {
            return bind10(function() {
              var $36 = owner > 0;
              if ($36) {
                return new Right(unit);
              }
              return new Left("field `owner`: not a pid");
            }())(function() {
              return pure10({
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
var check2 = function(i) {
  var joined = function(xs) {
    return "`" + (joinWith("`, `")(xs) + "`");
  };
  return bind10(note("no workspace agents/" + (i.id + "/adw-state.json: nothing to run"))(i.state))(function(stateText) {
    return bind10(bind10(parse(stateText))(decObj("agents/" + (i.id + "/adw-state.json"))))(function(o) {
      return bind10(decStr("adw_id")(o))(function(runId) {
        return bind10(function() {
          var $38 = runId === i.id;
          if ($38) {
            return new Right(unit);
          }
          return new Left("agents/" + (i.id + ("/adw-state.json names the run `" + (runId + ("`, not `" + (i.id + "`"))))));
        }())(function() {
          return bind10(function() {
            var v = lookup("status")(o);
            if (v instanceof Nothing) {
              return new Right(Nothing.value);
            }
            if (v instanceof Just) {
              return bind10(decStr("status")(o))(function(s) {
                return bind10(function() {
                  var $40 = elem13(s)(knownStatuses);
                  if ($40) {
                    return new Right(unit);
                  }
                  return new Left("field `status`: `" + (s + ("` is not one of " + joined(knownStatuses))));
                }())(function() {
                  return pure10(new Just(s));
                });
              });
            }
            throw new Error("Failed pattern match at ADW.Gate.Check (line 77, column 13 - line 83, column 20): " + [v.constructor.name]);
          }())(function(status) {
            return bind10(function() {
              if (i.journal instanceof Nothing) {
                return new Right(emptyPosition);
              }
              if (i.journal instanceof Just) {
                return readJournal(i.journal.value0);
              }
              throw new Error("Failed pattern match at ADW.Gate.Check (line 84, column 15 - line 86, column 34): " + [i.journal.constructor.name]);
            }())(function(position) {
              return bind10(function() {
                var $44 = position.run === "" || position.run === i.id;
                if ($44) {
                  return new Right(unit);
                }
                return new Left("the journal is of the run `" + (position.run + ("`, not `" + (i.id + "`"))));
              }())(function() {
                return bind10(function() {
                  var $45 = position.stage === "" || position.stage === "gate";
                  if ($45) {
                    return new Right(unit);
                  }
                  return new Left("the journal is of the stage `" + (position.stage + "`, not of the gate"));
                }())(function() {
                  return bind10(function() {
                    var $46 = position.policy === "" || position.policy === policy.version;
                    if ($46) {
                      return new Right(unit);
                    }
                    return new Left("the journal is under the policy `" + (position.policy + ("`; this controller is " + policy.version)));
                  }())(function() {
                    return bind10(function() {
                      if (i.lease instanceof Nothing) {
                        return new Right(Nothing.value);
                      }
                      if (i.lease instanceof Just) {
                        return bind10(function() {
                          var $48 = i.lease.value0.gen >= position.gen;
                          if ($48) {
                            return new Right(unit);
                          }
                          return new Left("stale lease: the newest is of generation " + (show10(i.lease.value0.gen) + (" and the journal is at " + show10(position.gen))));
                        }())(function() {
                          return pure10(new Just(i.lease.value0));
                        });
                      }
                      throw new Error("Failed pattern match at ADW.Gate.Check (line 93, column 12 - line 101, column 20): " + [i.lease.constructor.name]);
                    }())(function(lease) {
                      return pure10({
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
var traverse9 = /* @__PURE__ */ traverse(traversableArray)(applicativeEffect);
var pure11 = /* @__PURE__ */ pure(applicativeEffect);
var map24 = /* @__PURE__ */ map(functorEither);
var compare4 = /* @__PURE__ */ compare(ordInt);
var sequence3 = /* @__PURE__ */ sequence(traversableArray)(applicativeEither);
var map110 = /* @__PURE__ */ map(functorEffect);
var error5 = /* @__PURE__ */ error2(monadEffectEffect);
var show11 = /* @__PURE__ */ show(showInt);
var append18 = /* @__PURE__ */ append(semigroupArray);
var identity10 = /* @__PURE__ */ identity(categoryFn);
var notEq5 = /* @__PURE__ */ notEq(/* @__PURE__ */ eqArray(eqString));
var elem14 = /* @__PURE__ */ elem2(eqString);
var bind19 = /* @__PURE__ */ bind(bindMaybe);
var bind24 = /* @__PURE__ */ bind(bindEither);
var map25 = /* @__PURE__ */ map(functorArray);
var max4 = /* @__PURE__ */ max(ordInt);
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
    var decoded = traverse9(function(name) {
      return function __do() {
        var text = readText(ctx.leasesDir + ("/" + name))();
        return decodeLease(text);
      };
    })(names)();
    return map24(sortBy(function(a) {
      return function(b) {
        return compare4(a.gen)(b.gen);
      };
    }))(sequence3(decoded));
  };
};
var readIfExists2 = function(path) {
  return function __do() {
    var there = pathExists(path)();
    if (there) {
      return map110(Just.create)(readText(path))();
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
      throw new Error("Failed pattern match at ADW.Gate.Run (line 325, column 3 - line 327, column 49): " + [v.constructor.name]);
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
  var text = "00000000000000" + show11(gen);
  return drop3(length3(text) - 10 | 0)(text);
};
var ownerLine = function(lease) {
  return "another owner holds the lease of this stage: " + function() {
    if (lease instanceof Just) {
      return "pid " + (show11(lease.value0.owner) + (", generation " + show11(lease.value0.gen)));
    }
    if (lease instanceof Nothing) {
      return "a lease of an unknown generation";
    }
    throw new Error("Failed pattern match at ADW.Gate.Run (line 225, column 70 - line 227, column 48): " + [lease.constructor.name]);
  }();
};
var over2 = function(outcome) {
  return function(launches) {
    return function(said) {
      return {
        code: codeOf(outcome),
        launches,
        kind: outcome,
        said: append18(["the stage is over: " + outcome])(said)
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
        said: append18(["held for a reconciliation: " + reason])(said)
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
        var childAlive = function() {
          if (p.pending.value0.attached instanceof Just) {
            return pidAlive(p.pending.value0.attached.value0.pid)();
          }
          if (p.pending.value0.attached instanceof Nothing) {
            return false;
          }
          throw new Error("Failed pattern match at ADW.Gate.Run (line 292, column 21 - line 294, column 30): " + [p.pending.value0.attached.constructor.name]);
        }();
        var receipt = pathExists(receiptPath(ctx)(p.pending.value0.command))();
        var since = function() {
          if (p.pending.value0.attached instanceof Just) {
            return p.pending.value0.attached.value0.at;
          }
          if (p.pending.value0.attached instanceof Nothing) {
            return now;
          }
          throw new Error("Failed pattern match at ADW.Gate.Run (line 297, column 17 - line 299, column 25): " + [p.pending.value0.attached.constructor.name]);
        }();
        return {
          receipt,
          childAlive,
          overDeadline: since < now - deadlineMs,
          now
        };
      }
      throw new Error("Failed pattern match at ADW.Gate.Run (line 286, column 3 - line 300, column 80): " + [p.pending.constructor.name]);
    };
  };
};
var observe2 = function(ctx) {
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
            plan: plan2({
              reconcile
            })(checked.position)(facts)
          });
        }
        throw new Error("Failed pattern match at ADW.Gate.Run (line 305, column 3 - line 316, column 10): " + [st.constructor.name]);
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
var eq14 = /* @__PURE__ */ eq(eqMode);
var emit = function(ctx) {
  return function(p) {
    return function(kind) {
      return function(fill) {
        return function __do() {
          var now = nowMs();
          var e = fill({
            pid: blank3.pid,
            previousGen: blank3.previousGen,
            command: blank3.command,
            attempt: blank3.attempt,
            cmd: blank3.cmd,
            exitCode: blank3.exitCode,
            outcome: blank3.outcome,
            reason: blank3.reason,
            verdict: blank3.verdict,
            run: blank3.run,
            stage: blank3.stage,
            policy: blank3.policy,
            seq: p.seq + 1 | 0,
            at: now,
            kind,
            gen: p.gen
          });
          var v = step3(p)(e);
          if (v instanceof Left) {
            error5("adw-gate: an event was not written: " + v.value0)();
            return new Left(v.value0);
          }
          if (v instanceof Right) {
            appendLine(ctx.journalPath)(encodeEvent3(e))();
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
              var released = emit(ctx)(h.value0)("lease-released")(identity10)();
              if (released instanceof Left) {
                return internal(released.value0);
              }
              if (released instanceof Right) {
                return held(reason)(launches)(said);
              }
              throw new Error("Failed pattern match at ADW.Gate.Run (line 448, column 7 - line 450, column 52): " + [released.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 443, column 3 - line 450, column 52): " + [h.constructor.name]);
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
          var outcome = outcomeOf2(exitCode);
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
              var released = emit(ctx)(finished.value0)("lease-released")(identity10)();
              if (released instanceof Left) {
                return internal(released.value0);
              }
              if (released instanceof Right) {
                return {
                  code: codeOf(outcome),
                  launches,
                  kind: outcome,
                  said: append18([command + (" ended with exit code " + (show11(exitCode) + (": the stage " + outcome)))])(said)
                };
              }
              throw new Error("Failed pattern match at ADW.Gate.Run (line 413, column 7 - line 420, column 12): " + [released.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 408, column 3 - line 420, column 12): " + [finished.constructor.name]);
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
        throw new Error("Failed pattern match at ADW.Gate.Run (line 337, column 17 - line 340, column 29): " + [v.constructor.name]);
      }
      while (!$tco_done) {
        $tco_result = $tco_loop($copy_xs);
      }
      return $tco_result;
    };
    var $115 = length(ctx.args.command) > 0 && (length(p.cmd) > 0 && notEq5(ctx.args.command)(p.cmd));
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
              return driveFrom(ctx)(ended.value0)(launches)(append18(["the result of " + (command + (" was read from the receipt its child wrote: exit code " + (show11(v.value0.exitCode) + ", no new launch")))])(said))();
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 434, column 7 - line 437, column 160): " + [ended.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Gate.Run (line 429, column 3 - line 437, column 160): " + [v.constructor.name]);
        };
      };
    };
  };
};
var launch2 = function(ctx) {
  return function(p) {
    return function(launches) {
      return function(said) {
        var v = commandOf(ctx)(p);
        if (v instanceof Left) {
          return pure11({
            code: 2,
            launches,
            kind: "refused",
            said: append18([v.value0])(said)
          });
        }
        if (v instanceof Right) {
          if (p.held instanceof Just && !elem14(p.held.value0.command)(p.reconciled)) {
            return pure11(internal("a launch is planned while the hold is not reconciled"));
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
              var pid = spawnDetached(ctx.exec)(append18([ctx.script, "child", "--receipt", receiptPath(ctx)(command), "--log", logPath(ctx)(command), "--"])(v.value0))(cwd)();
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
              throw new Error("Failed pattern match at ADW.Gate.Run (line 366, column 11 - line 368, column 61): " + [attached.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 358, column 7 - line 368, column 61): " + [reserved.constructor.name]);
          };
        }
        throw new Error("Failed pattern match at ADW.Gate.Run (line 350, column 30 - line 368, column 61): " + [v.constructor.name]);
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
          var v = plan2({
            reconcile: ctx.args.reconcile
          })(p)(facts);
          if (v instanceof Finished) {
            return over2(v.value0)(launches)(said);
          }
          if (v instanceof Conclude) {
            var v1 = bind19(p.pending)(function(v2) {
              return v2.ended;
            });
            if (v1 instanceof Just) {
              return conclude(ctx)(p)(launches)(said)(v1.value0.exitCode)();
            }
            if (v1 instanceof Nothing) {
              return internal("a command is to conclude and has no end");
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 380, column 17 - line 382, column 75): " + [v1.constructor.name]);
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
              var released = emit(ctx)(p)("lease-released")(identity10)();
              if (released instanceof Left) {
                return internal(released.value0);
              }
              if (released instanceof Right) {
                return held(v.value0)(launches)(said);
              }
              throw new Error("Failed pattern match at ADW.Gate.Run (line 390, column 9 - line 392, column 54): " + [released.constructor.name]);
            }
            if (p.held instanceof Nothing) {
              return holdWith(ctx)(p)(launches)(said)(v.value0)();
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 387, column 20 - line 393, column 53): " + [p.held.constructor.name]);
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
              return launch2(ctx)(r.value0)(launches)(append18([v.value0 + " is reconciled as abandoned by --reconcile"])(said))();
            }
            throw new Error("Failed pattern match at ADW.Gate.Run (line 396, column 7 - line 398, column 113): " + [r.constructor.name]);
          }
          if (v instanceof Launch) {
            return launch2(ctx)(p)(launches)(said)();
          }
          throw new Error("Failed pattern match at ADW.Gate.Run (line 378, column 3 - line 399, column 41): " + [v.constructor.name]);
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
    var state = readIfExists2(ctx.statePath)();
    var journal = readIfExists2(ctx.journalPath)();
    var leasesE = readLeases(ctx)();
    return bind24(leasesE)(function(leases) {
      return check2({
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
      return pure11(new Left(v1.value0));
    }
    if (v.length === 0 && v1 instanceof Right) {
      return pure11(new Right(v1.value0));
    }
    if (v1 instanceof Right) {
      var v2 = uncons(v);
      if (v2 instanceof Nothing) {
        return pure11(new Right(v1.value0));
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
        var r1 = chain(map25(function(l) {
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
      if (eq14(mode)(Start.value) && p.run !== "") {
        return pure11(new Left(refused(4)("this stage was started already: resume it")));
      }
      if (otherwise) {
        var go = function(v) {
          if (v === 0) {
            return pure11(new Left(refused(5)("the lease changed hands while it was asked for; try once more")));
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
        return go(8 + max4(0)(div3(ctx.args.waitMs)(pollMs)) | 0);
      }
      throw new Error("Failed pattern match at ADW.Gate.Run (line 196, column 1 - line 196, column 80): " + [ctx.constructor.name, mode.constructor.name, p.constructor.name]);
    };
  };
};

// output/ADW.Task.Decide/index.js
var add2 = /* @__PURE__ */ add(semiringInt);
var map26 = /* @__PURE__ */ map(functorArray);
var elem15 = /* @__PURE__ */ elem2(eqString);
var append6 = /* @__PURE__ */ append(semigroupArray);
var eq22 = /* @__PURE__ */ eq(/* @__PURE__ */ eqArray(eqString));
var add1 = /* @__PURE__ */ add(semiringNumber);
var nub8 = /* @__PURE__ */ nub(/* @__PURE__ */ ordArray(ordString));
var show14 = /* @__PURE__ */ show(showInt);
var elem16 = /* @__PURE__ */ elem2(/* @__PURE__ */ eqRec()(/* @__PURE__ */ eqRowCons(/* @__PURE__ */ eqRowCons(eqRowNil)()({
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
    timeMs: foldl2(add2)(0)(map26(function(a) {
      return a.timeMs;
    })(live)),
    tokens: foldl2(add2)(0)(map26(known)(live))
  };
};
var warningsAfter = function(t) {
  var warn = function(resource) {
    return function(limit) {
      return function(after) {
        var $42 = !elem15(resource)(t.warned) && toNumber2(after) * 5 >= toNumber2(limit) * 4;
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
      timeMs: foldl2(add2)(0)(map26(function(a) {
        return a.timeMs;
      })(mine)),
      tokensCharged: foldl2(add2)(0)(map26(function(a) {
        var $44 = a.tokens === unknownTokens;
        if ($44) {
          return 0;
        }
        return a.tokens;
      })(mine)),
      tokensReported: foldl2(add2)(0)(map26(function(a) {
        return a.tokens;
      })(reported)),
      tokensUnknown: length(mine) - length(reported) | 0,
      creditsKnown: foldl2(add1)(0)(map26(function(a) {
        return a.credits;
      })(paid)),
      creditsUnknown: length(mine) - length(paid) | 0
    };
  };
  return map26(groupOf)(nub8(map26(keyOf)(settled)));
};
var normalize2 = function(text) {
  return joinWith(" ")(filter(function(w) {
    return w !== "";
  })(map26(trim)(split(" ")(text))));
};
var names = "search, read, delegate, tool, check";
var kinds = ["search", "read", "delegate", "tool", "check"];
var shapeOf = function(r) {
  if (r.id === "") {
    return new Deny("no-request-id", "a request names itself (--request <id>): it is what a retry or a resume is known by");
  }
  if (!elem15(r.kind)(kinds)) {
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
  throw new Error("Failed pattern match at ADW.Task.Decide (line 109, column 1 - line 109, column 31): " + [r.constructor.name]);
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
    return "the allowance of the task is used: " + (show14(u.calls) + (" of " + (show14(t.calls) + (" calls and " + (show14(u.timeMs) + (" of " + (show14(t.timeMs) + (" ms are settled or reserved; the request `" + (r.id + ("` would reserve " + (show14(r.estimateMs) + (" ms and is not launched. Spend: " + (show14(u.calls) + (" calls, " + (show14(u.timeMs) + (" ms. Findings: " + (said(r.findings) + (". Remaining question: " + (said(r.remaining) + (". The smallest proposed extension: " + (said(r.proposal) + " (task extend --by <who> --calls <n> --time-ms <n> --reason <why>)")))))))))))))))))))));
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
      throw new Error("Failed pattern match at ADW.Task.Decide (line 133, column 8 - line 135, column 23): " + [v.constructor.name]);
    }();
  };
};
var duplicateDelegation = function(t) {
  return function(r) {
    return r.kind === "delegate" && any2(function(a) {
      return a.rkind === "delegate" && (a.state !== "denied" && a.question === normalize2(r.question));
    })(t.attempts);
  };
};
var budgetOf = function(t) {
  return function(r) {
    var warn = function(resource) {
      return function(limit) {
        return function(after) {
          var $58 = !elem15(resource)(t.warned) && toNumber2(after) * 5 >= toNumber2(limit) * 4;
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
    var $68 = r.kind === "tool" && (r.newTool && !elem16({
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
      return new Deny("duplicate-assignment", "the question was assigned already: `" + (normalize2(r.question) + "`"));
    }
    return budgetOf(t)(r);
  };
};

// output/ADW.Task.Live/index.js
var show15 = /* @__PURE__ */ show(showInt);
var pure13 = /* @__PURE__ */ pure(applicativeEffect);
var error6 = /* @__PURE__ */ error2(monadEffectEffect);
var append19 = /* @__PURE__ */ append(semigroupArray);
var min4 = /* @__PURE__ */ min(ordInt);
var div12 = /* @__PURE__ */ div(euclideanRingInt);
var map27 = /* @__PURE__ */ map(functorMaybe);
var notEq1 = /* @__PURE__ */ notEq(/* @__PURE__ */ eqArray(eqChange));
var usageSaid = function(r) {
  if (r.usage instanceof Nothing) {
    return "; its usage is known at its end only (the provider reports none while it runs)";
  }
  if (r.usage instanceof Just) {
    if (r.usage.value0.limit > 0) {
      return "; its usage is counted as the provider reports it (a lower bound), and the job ends at " + (show15(r.usage.value0.limit) + " tokens when it reports that many");
    }
    if (otherwise) {
      return "; its events are named as they come; no usage is counted in flight (no limit), and the job is bounded by its deadline";
    }
  }
  throw new Error("Failed pattern match at ADW.Task.Live (line 162, column 15 - line 168, column 139): " + [r.usage.constructor.name]);
};
var unseen = /* @__PURE__ */ function() {
  return {
    report: Nothing.value,
    unconfirmed: false,
    lastSaidAt: -1
  };
}();
var stillEveryMs = function __do() {
  var hooked = getEnv("ADW_TEST_HOOKS")();
  var given = getEnv("ADW_LIVE_STILL_MS")();
  var v = fromString2(fromMaybe("")(given));
  if (hooked instanceof Just && (hooked.value0 === "1" && (v instanceof Just && v.value0 > 0))) {
    return toNumber2(v.value0);
  }
  return 60000;
};
var say = function(t) {
  return function(at) {
    return function(kind) {
      return function(fields) {
        return function(line) {
          return function __do() {
            error6(line)();
            return appendLine(t.journal)(compact(enc(append19([{
              k: "at",
              v: jNum(at)
            }, {
              k: "request",
              v: jStr(t.request)
            }, {
              k: "event",
              v: jStr(kind)
            }])(fields))) + `
`)();
          };
        };
      };
    };
  };
};
var privacyNote = "pids, times, sizes and the KINDS of the events of a provider: no prompt, no answer, no text of an output";
var percentOf = function(tokens) {
  return function(limit) {
    var $52 = limit <= 0;
    if ($52) {
      return 0;
    }
    return min4(100)(floor2(toNumber2(tokens) * 100 / toNumber2(limit)));
  };
};
var howLong = function(ms) {
  var restOf = function(s) {
    return function(n) {
      return s - (div12(s)(n) * n | 0) | 0;
    };
  };
  var said = function(s) {
    if (s < 1) {
      return "under 1 s";
    }
    if (s < 60) {
      return show15(s) + " s";
    }
    if (s < 3600) {
      return show15(div12(s)(60)) + (" min" + function() {
        var $54 = restOf(s)(60) === 0;
        if ($54) {
          return "";
        }
        return " " + (show15(restOf(s)(60)) + " s");
      }());
    }
    if (otherwise) {
      return show15(div12(s)(3600)) + (" h" + function() {
        var $55 = div12(restOf(s)(3600))(60) === 0;
        if ($55) {
          return "";
        }
        return " " + (show15(div12(restOf(s)(3600))(60)) + " min");
      }());
    }
    throw new Error("Failed pattern match at ADW.Task.Live (line 292, column 3 - line 296, column 130): " + [s.constructor.name]);
  };
  return said(floor2(ms / 1000));
};
var endOf2 = function(r) {
  if (r.state === "over") {
    return append19(function() {
      var $57 = r.stoppedBy === "token-limit";
      if ($57) {
        return [new StoppedAtLimit(fromMaybe(0)(map27(function(v) {
          return v.tokens;
        })(r.usage)))];
      }
      return [];
    }())([new ProviderOver(r.provider.exitCode, r.endedByDeadline, r.provider.exitedAt)]);
  }
  if (otherwise) {
    return [];
  }
  throw new Error("Failed pattern match at ADW.Task.Live (line 151, column 1 - line 151, column 32): " + [r.constructor.name]);
};
var confirmMs = function __do() {
  var hooked = getEnv("ADW_TEST_HOOKS")();
  var given = getEnv("ADW_LIVE_CONFIRM_MS")();
  var v = fromString2(fromMaybe("")(given));
  if (hooked instanceof Just && (hooked.value0 === "1" && (v instanceof Just && v.value0 > 0))) {
    return toNumber2(v.value0);
  }
  return 1e4;
};
var clock = function(at) {
  return take3(8)(drop3(11)(utcStamp(at)));
};
var sayChanges = function(t) {
  return function(r) {
    var sayOne = function(v) {
      if (v instanceof FirstOutput) {
        return say(t)(v.value0)("first-output")([{
          k: "providerPid",
          v: jInt(r.provider.pid)
        }])("live: `" + (t.request + ("` " + (clock(v.value0) + (": the provider wrote its first output, " + (howLong(v.value0 - r.provider.startedAt) + " after its start"))))));
      }
      if (v instanceof NewKind) {
        return say(t)(r.at)("event")([{
          k: "kind",
          v: jStr(v.value0)
        }, {
          k: "soFar",
          v: jInt(v.value1)
        }])("live: `" + (t.request + ("` " + (clock(r.at) + (": the provider's first event of the kind `" + (v.value0 + ("` (" + (show15(v.value1) + " so far)"))))))));
      }
      if (v instanceof ProviderOver && r.provider.pid <= 0) {
        return say(t)(v.value2)("never-started")([{
          k: "exitCode",
          v: jInt(v.value0)
        }])("live: `" + (t.request + ("` " + (clock(v.value2) + (": the provider never started: the stage answers with exit code " + show15(v.value0))))));
      }
      if (v instanceof UsageAt) {
        return say(t)(r.at)("usage")([{
          k: "tokensSoFar",
          v: jInt(v.value0)
        }, {
          k: "limit",
          v: jInt(v.value1)
        }, {
          k: "messages",
          v: jInt(fromMaybe(0)(map27(function(v1) {
            return v1.messages;
          })(r.usage)))
        }])("live: `" + (t.request + ("` " + (clock(r.at) + (": the provider reports at least " + (show15(v.value0) + (" tokens so far" + (function() {
          var $69 = v.value1 > 0;
          if ($69) {
            return " (" + (show15(percentOf(v.value0)(v.value1)) + (" % of its limit of " + (show15(v.value1) + ")")));
          }
          return " (no limit)";
        }() + " \u2014 what came whole is counted; the turn in flight is not"))))))));
      }
      if (v instanceof UsageSilent) {
        return say(t)(r.at)("usage")(append19([{
          k: "tokensSoFar",
          v: jInt(0)
        }, {
          k: "callsEnded",
          v: jInt(v.value0)
        }])(function() {
          var $72 = v.value1 > 0;
          if ($72) {
            return [{
              k: "limit",
              v: jInt(v.value1)
            }];
          }
          return [];
        }()))("live: `" + (t.request + ("` " + (clock(r.at) + (": the provider's first call" + (function() {
          var $73 = v.value0 > 1;
          if ($73) {
            return "s";
          }
          return "";
        }() + (" ended with no usage reported (it reports none while a job runs)" + function() {
          var $74 = v.value1 > 0;
          if ($74) {
            return ": the limit of " + (show15(v.value1) + " tokens holds nothing in flight \u2014 the job is bounded by its deadline");
          }
          return "";
        }())))))));
      }
      if (v instanceof StoppedAtLimit) {
        return say(t)(r.at)("stopped-at-limit")([{
          k: "tokensSoFar",
          v: jInt(v.value0)
        }])("live: `" + (t.request + ("` " + (clock(r.at) + (": the provider passed its limit of tokens (at least " + (show15(v.value0) + (" reported): it was told to end" + " \u2014 the job will have no answer, and its usage is a lower bound")))))));
      }
      if (v instanceof ProviderOver) {
        return say(t)(v.value2)("over")([{
          k: "exitCode",
          v: jInt(v.value0)
        }, {
          k: "byDeadline",
          v: jBool(v.value1)
        }, {
          k: "stoppedBy",
          v: jStr(r.stoppedBy)
        }, {
          k: "signal",
          v: jStr(r.provider.signal)
        }, {
          k: "bytes",
          v: jInt(r.output.bytes)
        }, {
          k: "firstOutputAt",
          v: jNum(r.output.firstAt)
        }])("live: `" + (t.request + ("` " + (clock(v.value2) + (": the provider ended with exit code " + (show15(v.value0) + (" after " + (howLong(v.value2 - r.provider.startedAt) + (function() {
          var $78 = r.stoppedBy === "token-limit";
          if ($78) {
            return " \u2014 its limit of tokens ended it";
          }
          if (v.value1) {
            return " \u2014 its deadline ended it";
          }
          return "";
        }() + function() {
          var $80 = r.provider.signal === "";
          if ($80) {
            return "";
          }
          return " (" + (r.provider.signal + ")");
        }())))))))));
      }
      throw new Error("Failed pattern match at ADW.Task.Live (line 208, column 12 - line 250, column 10): " + [v.constructor.name]);
    };
    var go = function(cs) {
      var v = uncons(cs);
      if (v instanceof Nothing) {
        return pure13(unit);
      }
      if (v instanceof Just) {
        return function __do() {
          sayOne(v.value0.head)();
          return go(v.value0.tail)();
        };
      }
      throw new Error("Failed pattern match at ADW.Task.Live (line 202, column 11 - line 206, column 14): " + [v.constructor.name]);
    };
    return go;
  };
};
var sayStart = function(t) {
  return function(r) {
    if (r.provider.state !== "running") {
      return pure13(unit);
    }
    if (otherwise) {
      return say(t)(r.at)("started")(append19([{
        k: "stage",
        v: jStr(r.stage)
      }, {
        k: "role",
        v: jStr(r.role)
      }, {
        k: "model",
        v: jStr(r.model)
      }, {
        k: "worktree",
        v: jStr(r.worktree)
      }, {
        k: "stagePid",
        v: jInt(r.stagePid)
      }, {
        k: "providerPid",
        v: jInt(r.provider.pid)
      }, {
        k: "providerStartedAt",
        v: jNum(r.provider.startedAt)
      }, {
        k: "deadlineAt",
        v: jNum(r.deadlineAt)
      }])(function() {
        if (r.events instanceof Just) {
          return [];
        }
        if (r.events instanceof Nothing) {
          return [{
            k: "events",
            v: jStr("none while it runs")
          }];
        }
        throw new Error("Failed pattern match at ADW.Task.Live (line 185, column 17 - line 187, column 77): " + [r.events.constructor.name]);
      }()))("live: `" + (t.request + ("` " + (clock(r.provider.startedAt) + (": the provider is pid " + (show15(r.provider.pid) + (" (" + (r.stage + (", " + (r.model + ("; role " + (r.role + ("), started " + (clock(r.provider.startedAt) + (" in " + (r.worktree + ("; its deadline is " + (clock(r.deadlineAt) + (" (" + (howLong(r.deadlineAt - r.startedAt) + (" after the stage began it)" + (" \u2014 a living pid says nothing of its progress" + function() {
        if (r.events instanceof Just) {
          return usageSaid(r);
        }
        if (r.events instanceof Nothing) {
          return "; the provider reports no events and no usage while it runs (one answer at its end)";
        }
        throw new Error("Failed pattern match at ADW.Task.Live (line 194, column 17 - line 196, column 113): " + [r.events.constructor.name]);
      }()))))))))))))))))))))));
    }
    throw new Error("Failed pattern match at ADW.Task.Live (line 175, column 1 - line 175, column 44): " + [t.constructor.name, r.constructor.name]);
  };
};
var sayStill = function(t) {
  return function(r) {
    return function(now) {
      return say(t)(now)("still")(append19([{
        k: "providerPid",
        v: jInt(r.provider.pid)
      }, {
        k: "bytes",
        v: jInt(r.output.bytes)
      }, {
        k: "runningMs",
        v: jNum(now - r.provider.startedAt)
      }])(function() {
        if (r.events instanceof Just) {
          return [{
            k: "events",
            v: jInt(r.events.value0.count)
          }];
        }
        if (r.events instanceof Nothing) {
          return [];
        }
        throw new Error("Failed pattern match at ADW.Task.Live (line 259, column 13 - line 261, column 26): " + [r.events.constructor.name]);
      }()))("live: `" + (t.request + ("` " + (clock(now) + (": the provider is still running, " + (howLong(now - r.provider.startedAt) + (" after its start; it has written " + (show15(r.output.bytes) + (" bytes so far" + (function() {
        if (r.events instanceof Just) {
          return " and " + (show15(r.events.value0.count) + " event(s)");
        }
        if (r.events instanceof Nothing) {
          return " and no event (the provider reports none while it runs)";
        }
        throw new Error("Failed pattern match at ADW.Task.Live (line 265, column 13 - line 267, column 81): " + [r.events.constructor.name]);
      }() + (function() {
        if (r.usage instanceof Just) {
          if (r.usage.value0.tokens > 0) {
            return "; it reports at least " + (show15(r.usage.value0.tokens) + (" tokens so far" + function() {
              var $99 = r.usage.value0.limit > 0;
              if ($99) {
                return " (" + (show15(percentOf(r.usage.value0.tokens)(r.usage.value0.limit)) + " % of its limit)");
              }
              return "";
            }()));
          }
          if (endedCalls(r.events) > 0) {
            return "; the provider reports no usage while a job runs (" + (show15(endedCalls(r.events)) + (" call(s) ended and said none)" + function() {
              var $100 = r.usage.value0.limit > 0;
              if ($100) {
                return ": the limit of tokens holds nothing in flight";
              }
              return "";
            }()));
          }
          if (otherwise) {
            return "; the provider reported no usage yet (what it reports while it runs is counted: a lower bound)";
          }
        }
        return "";
      }() + (" \u2014 a living pid says nothing of its progress" + function() {
        var $102 = r.deadlineAt > 0;
        if ($102) {
          return "; its deadline is " + (clock(r.deadlineAt) + (" (in " + (howLong(r.deadlineAt - now) + ")")));
        }
        return "";
      }()))))))))))));
    };
  };
};
var watch = function(t) {
  return function(spawnedAt) {
    return function(seen) {
      return function __do() {
        var there = pathExists(t.report)();
        if (there) {
          var text = readText(t.report)();
          var v1 = decodeReport(text);
          if (v1 instanceof Right && seen.report instanceof Nothing) {
            sayStart(t)(v1.value0)();
            var neverSeen = {
              at: v1.value0.at,
              deadlineAt: v1.value0.deadlineAt,
              endedByDeadline: v1.value0.endedByDeadline,
              model: v1.value0.model,
              provider: v1.value0.provider,
              role: v1.value0.role,
              stage: v1.value0.stage,
              stagePid: v1.value0.stagePid,
              startedAt: v1.value0.startedAt,
              state: v1.value0.state,
              v: v1.value0.v,
              worktree: v1.value0.worktree,
              output: {
                bytes: v1.value0.output.bytes,
                errorBytes: v1.value0.output.errorBytes,
                firstAt: -1
              },
              events: map27(function(e) {
                return {
                  firstAt: e.firstAt,
                  lastAt: e.lastAt,
                  lastKind: e.lastKind,
                  count: 0,
                  byKind: [],
                  rejected: 0
                };
              })(v1.value0.events),
              usage: map27(function(u) {
                return {
                  limit: u.limit,
                  tokens: 0,
                  messages: 0,
                  unmetered: 0
                };
              })(v1.value0.usage),
              stoppedBy: ""
            };
            sayChanges(t)(v1.value0)(append19(changes(neverSeen)(v1.value0))(endOf2(v1.value0)))();
            return {
              unconfirmed: seen.unconfirmed,
              report: new Just(v1.value0),
              lastSaidAt: v1.value0.at
            };
          }
          if (v1 instanceof Right && seen.report instanceof Just) {
            var changes2 = changes(seen.report.value0)(v1.value0);
            sayChanges(t)(v1.value0)(changes2)();
            var $107 = notEq1(changes2)([]);
            if ($107) {
              return {
                unconfirmed: seen.unconfirmed,
                report: new Just(v1.value0),
                lastSaidAt: v1.value0.at
              };
            }
            var now = nowMs();
            var since = function() {
              var $108 = seen.lastSaidAt < 0;
              if ($108) {
                return now - v1.value0.provider.startedAt;
              }
              return now - seen.lastSaidAt;
            }();
            var every = stillEveryMs();
            var $109 = v1.value0.provider.state !== "running" || since < every;
            if ($109) {
              return {
                lastSaidAt: seen.lastSaidAt,
                unconfirmed: seen.unconfirmed,
                report: new Just(v1.value0)
              };
            }
            sayStill(t)(v1.value0)(now)();
            return {
              unconfirmed: seen.unconfirmed,
              report: new Just(v1.value0),
              lastSaidAt: now
            };
          }
          if (v1 instanceof Left) {
            return seen;
          }
          throw new Error("Failed pattern match at ADW.Task.Live (line 102, column 5 - line 135, column 29): " + [v1.constructor.name, seen.report.constructor.name]);
        }
        var now = nowMs();
        var limit = confirmMs();
        var $113 = seen.unconfirmed || now - spawnedAt < limit;
        if ($113) {
          return seen;
        }
        var alive = pidAlive(t.wrapper)();
        say(t)(now)("unconfirmed")([{
          k: "wrapper",
          v: jInt(t.wrapper)
        }, {
          k: "wrapperAlive",
          v: jBool(alive)
        }])("live: `" + (t.request + ("` " + (clock(now) + (": " + (howLong(now - spawnedAt) + (" after the start the stage has reported nothing: the wrapper (pid " + (show15(t.wrapper) + (") is " + (function() {
          if (alive) {
            return "alive";
          }
          return "gone";
        }() + ", and that says nothing of the provider"))))))))))();
        return {
          lastSaidAt: seen.lastSaidAt,
          report: seen.report,
          unconfirmed: true
        };
      };
    };
  };
};

// output/ADW.Task.Run/index.js
var pure14 = /* @__PURE__ */ pure(applicativeEffect);
var show16 = /* @__PURE__ */ show(showInt);
var show17 = /* @__PURE__ */ show(showNumber);
var bind110 = /* @__PURE__ */ bind(bindEither);
var pure15 = /* @__PURE__ */ pure(applicativeEither);
var lmap3 = /* @__PURE__ */ lmap(bifunctorEither);
var notEq6 = /* @__PURE__ */ notEq(/* @__PURE__ */ eqArray(eqString));
var map28 = /* @__PURE__ */ map(functorArray);
var map111 = /* @__PURE__ */ map(functorEffect);
var sequence4 = /* @__PURE__ */ sequence(traversableArray)(applicativeEither);
var traverse10 = /* @__PURE__ */ traverse(traversableArray)(applicativeEffect);
var map29 = /* @__PURE__ */ map(functorEither);
var error7 = /* @__PURE__ */ error2(monadEffectEffect);
var append110 = /* @__PURE__ */ append(semigroupArray);
var mod3 = /* @__PURE__ */ mod(euclideanRingInt);
var div4 = /* @__PURE__ */ div(euclideanRingInt);
var usagePath = function(ctx) {
  return function(request) {
    return ctx.dir + ("/receipts/" + (request + ".usage.json"));
  };
};
var takeAttempt = function(ctx) {
  return function(request) {
    if (ctx.run === "") {
      return pure14(new Right({
        request,
        dir: Nothing.value
      }));
    }
    if (request.attempt > 0) {
      return pure14(new Right({
        request,
        dir: Nothing.value
      }));
    }
    if (otherwise) {
      var v = checkStage(request.stage);
      if (v instanceof Left) {
        return pure14(new Left(v.value0));
      }
      if (v instanceof Right) {
        return function __do() {
          var aE = allocateAttempt(ctx.stages)(request.stage)(request.id)();
          if (aE instanceof Left) {
            return new Left(aE.value0);
          }
          if (aE instanceof Right) {
            return new Right({
              request: {
                after: request.after,
                checked: request.checked,
                estimateMs: request.estimateMs,
                estimateTokens: request.estimateTokens,
                expect: request.expect,
                findings: request.findings,
                id: request.id,
                kind: request.kind,
                model: request.model,
                newTool: request.newTool,
                note: request.note,
                proposal: request.proposal,
                provider: request.provider,
                question: request.question,
                reason: request.reason,
                remaining: request.remaining,
                role: request.role,
                scope: request.scope,
                stage: request.stage,
                stop: request.stop,
                target: request.target,
                whyBroad: request.whyBroad,
                attempt: aE.value0.attempt
              },
              dir: new Just(aE.value0.dir)
            });
          }
          throw new Error("Failed pattern match at ADW.Task.Run (line 489, column 13 - line 495, column 20): " + [aE.constructor.name]);
        };
      }
      throw new Error("Failed pattern match at ADW.Task.Run (line 484, column 17 - line 496, column 12): " + [v.constructor.name]);
    }
    throw new Error("Failed pattern match at ADW.Task.Run (line 480, column 1 - line 480, column 100): " + [ctx.constructor.name, request.constructor.name]);
  };
};
var stampSettled = function(ctx) {
  return function(t) {
    return function(request) {
      return function(l) {
        return {
          seq: l.seq,
          at: l.at,
          kind: l.kind,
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
          costSource: l.costSource,
          exitCode: l.exitCode,
          rule: l.rule,
          reason: l.reason,
          by: l.by,
          note: l.note,
          used: l.used,
          counted: l.counted,
          how: l.how,
          resource: l.resource,
          workspace: ctx.workspace,
          run: ctx.run,
          stage: function() {
            var v1 = findAttempt(t)(request);
            if (v1 instanceof Just) {
              return v1.value0.stage;
            }
            if (v1 instanceof Nothing) {
              return "";
            }
            throw new Error("Failed pattern match at ADW.Task.Run (line 468, column 15 - line 470, column 22): " + [v1.constructor.name]);
          }(),
          attempt: function() {
            var v1 = findAttempt(t)(request);
            if (v1 instanceof Just) {
              return v1.value0.attempt;
            }
            if (v1 instanceof Nothing) {
              return 0;
            }
            throw new Error("Failed pattern match at ADW.Task.Run (line 471, column 17 - line 473, column 21): " + [v1.constructor.name]);
          }()
        };
      };
    };
  };
};
var stamp = function(ctx) {
  return function(request) {
    return function(l) {
      return {
        seq: l.seq,
        at: l.at,
        kind: l.kind,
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
        costSource: l.costSource,
        exitCode: l.exitCode,
        rule: l.rule,
        reason: l.reason,
        by: l.by,
        note: l.note,
        used: l.used,
        counted: l.counted,
        how: l.how,
        resource: l.resource,
        workspace: ctx.workspace,
        run: ctx.run,
        stage: request.stage,
        attempt: request.attempt
      };
    };
  };
};
var slotName = function(n) {
  var text = "00000000000" + show16(n);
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
      var $90 = v.value0 >= 0;
      if ($90) {
        return new Right(v.value0);
      }
      return new Left("field `credits`: " + (show17(v.value0) + " is below zero: the receipt is malformed"));
    }
    throw new Error("Failed pattern match at ADW.Task.Run (line 278, column 17 - line 282, column 94): " + [v.constructor.name]);
  };
  var count = function(key) {
    return function(o) {
      var v = decInt(key)(o);
      if (v instanceof Left) {
        return new Right(unknownTokens);
      }
      if (v instanceof Right) {
        var $94 = v.value0 >= 0;
        if ($94) {
          return new Right(v.value0);
        }
        return new Left("field `" + (key + ("`: " + (show16(v.value0) + " is below zero: the receipt is malformed"))));
      }
      throw new Error("Failed pattern match at ADW.Task.Run (line 272, column 17 - line 276, column 100): " + [v.constructor.name]);
    };
  };
  return bind110(bind110(parse(text))(decObj("a receipt")))(function(o) {
    return bind110(decInt("pid")(o))(function(pid) {
      return bind110(decInt("exitCode")(o))(function(exitCode) {
        return bind110(decNum("startedAt")(o))(function(startedAt) {
          return bind110(decNum("endedAt")(o))(function(endedAt) {
            return bind110(function() {
              var $96 = pid > 0;
              if ($96) {
                return new Right(unit);
              }
              return new Left("field `pid`: not a pid");
            }())(function() {
              return bind110(function() {
                var $97 = endedAt >= startedAt;
                if ($97) {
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
                  throw new Error("Failed pattern match at ADW.Task.Run (line 262, column 16 - line 264, column 19): " + [v.constructor.name]);
                };
                return bind110(count("tokens")(o))(function(tokens) {
                  return bind110(count("cached")(o))(function(cached) {
                    return bind110(creditsOf(o))(function(credits) {
                      return pure15({
                        pid,
                        exitCode,
                        startedAt,
                        endedAt,
                        tokens,
                        cached,
                        credits,
                        costSource: word("costSource"),
                        model: word("model"),
                        stopped: word("stopped")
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
  var v = bind110(bind110(parse('{ "pid": ' + (trim(text) + " }")))(decObj("the pid file")))(decInt("pid"));
  if (v instanceof Right) {
    return v.value0;
  }
  if (v instanceof Left) {
    return 0;
  }
  throw new Error("Failed pattern match at ADW.Task.Run (line 286, column 16 - line 288, column 14): " + [v.constructor.name]);
};
var readLedgerLines = function(ctx) {
  var readSlot = function(n) {
    return function __do() {
      var text = readText(ctx.ledgerDir + ("/" + slotName(n)))();
      return lmap3(function(v) {
        return v + (" (" + (ctx.ledgerDir + ("/" + (slotName(n) + ")"))));
      })(decodeLine(n)(text));
    };
  };
  return function __do() {
    var names = listDir(ctx.ledgerDir)();
    var numbers = function() {
      var $104 = length(names) === 0;
      if ($104) {
        return [];
      }
      return range2(0)(length(names) - 1 | 0);
    }();
    var $105 = notEq6(names)(map28(slotName)(numbers));
    if ($105) {
      return new Left("the ledger has a file that is not the next number: " + joinWith(", ")(names));
    }
    return map111(sequence4)(traverse10(readSlot)(numbers))();
  };
};
var runIsEnded = function(ctx) {
  return function __do() {
    var recordsE = readLedgerLines(ctx)();
    return map29(function(records) {
      return length(filter(function(l) {
        return l.kind === "run-ended";
      })(records)) > 0;
    })(recordsE);
  };
};
var readLedger = function(ctx) {
  return map111(function(rE) {
    return bind110(rE)(foldLines);
  })(readLedgerLines(ctx));
};
var record = function(ctx) {
  return function(tries) {
    return function(build) {
      if (tries <= 0) {
        return pure14(new Left("the ledger changed under this worker sixteen times; ask once more"));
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
                attempt: builtE.value0.attempt,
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
                run: builtE.value0.run,
                stage: builtE.value0.stage,
                timeMs: builtE.value0.timeMs,
                tokens: builtE.value0.tokens,
                used: builtE.value0.used,
                workspace: builtE.value0.workspace,
                seq: tE.value0.seqOf + 1 | 0,
                at: now
              };
              var v = foldFrom(tE.value0)([l]);
              if (v instanceof Left) {
                error7("adw-task: a record was not written: " + v.value0)();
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
              throw new Error("Failed pattern match at ADW.Task.Run (line 206, column 15 - line 213, column 52): " + [v.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Task.Run (line 200, column 11 - line 213, column 52): " + [builtE.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Task.Run (line 196, column 7 - line 213, column 52): " + [tE.constructor.name]);
        };
      }
      throw new Error("Failed pattern match at ADW.Task.Run (line 191, column 1 - line 191, column 119): " + [ctx.constructor.name, tries.constructor.name, build.constructor.name]);
    };
  };
};
var warnAll = function(ctx) {
  return function(warnings) {
    var warn = function(resource) {
      return function __do() {
        var rE = record(ctx)(16)(function(t) {
          return pure14(new Right({
            at: blank2.at,
            attempt: blank2.attempt,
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
            run: blank2.run,
            stage: blank2.stage,
            timeMs: blank2.timeMs,
            tokens: blank2.tokens,
            used: blank2.used,
            workspace: blank2.workspace,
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
        throw new Error("Failed pattern match at ADW.Task.Run (line 558, column 9 - line 560, column 87): " + [rE.constructor.name]);
      };
    };
    return traverse10(warn)(warnings);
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
          var rE = record(ctx)(16)(function(t$prime) {
            return pure14(new Right(stampSettled(ctx)(t$prime)(request)({
              seq: blank2.seq,
              at: blank2.at,
              rkind: blank2.rkind,
              question: blank2.question,
              role: blank2.role,
              provider: blank2.provider,
              model: blank2.model,
              calls: blank2.calls,
              costSource: blank2.costSource,
              rule: blank2.rule,
              reason: blank2.reason,
              note: blank2.note,
              used: blank2.used,
              counted: blank2.counted,
              resource: blank2.resource,
              workspace: blank2.workspace,
              run: blank2.run,
              stage: blank2.stage,
              attempt: blank2.attempt,
              kind: "settled",
              request,
              exitCode: -1 | 0,
              timeMs: v.value0.timeMs,
              tokens: v.value0.tokens,
              cached: unknownTokens,
              credits: unknownCredits,
              how: "abandoned",
              by: "reconciled"
            })));
          })();
          if (rE instanceof Left) {
            return refused2(2)(rE.value0);
          }
          if (rE instanceof Right) {
            return {
              code: 0,
              launches: 0,
              kind: "reconciled",
              said: [request + (" is settled as abandoned: the " + (show16(v.value0.timeMs) + " ms it reserved are charged; nothing was launched"))]
            };
          }
          throw new Error("Failed pattern match at ADW.Task.Run (line 724, column 9 - line 729, column 14): " + [rE.constructor.name]);
        }
        return refused2(2)("no open reservation of `" + (request + "` is there to reconcile"));
      }
      throw new Error("Failed pattern match at ADW.Task.Run (line 718, column 3 - line 730, column 97): " + [tE.constructor.name]);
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
        throw new Error("Failed pattern match at ADW.Task.Run (line 396, column 20 - line 398, column 27): " + [v.constructor.name]);
      }
      if (tE instanceof Left) {
        return false;
      }
      throw new Error("Failed pattern match at ADW.Task.Run (line 395, column 7 - line 399, column 24): " + [tE.constructor.name]);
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
  return compact(enc(append110([{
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
  }])(append110(function() {
    var $135 = r.tokens >= 0;
    if ($135) {
      return [{
        k: "tokens",
        v: jInt(r.tokens)
      }];
    }
    return [];
  }())(append110(function() {
    var $136 = r.cached >= 0;
    if ($136) {
      return [{
        k: "cached",
        v: jInt(r.cached)
      }];
    }
    return [];
  }())(append110(function() {
    var $137 = r.credits >= 0;
    if ($137) {
      return [{
        k: "credits",
        v: jNum(r.credits)
      }];
    }
    return [];
  }())(append110(function() {
    var $138 = r.costSource !== "";
    if ($138) {
      return [{
        k: "costSource",
        v: jStr(r.costSource)
      }];
    }
    return [];
  }())(append110(function() {
    var $139 = r.model !== "";
    if ($139) {
      return [{
        k: "model",
        v: jStr(r.model)
      }];
    }
    return [];
  }())(function() {
    var $140 = r.stopped !== "";
    if ($140) {
      return [{
        k: "stopped",
        v: jStr(r.stopped)
      }];
    }
    return [];
  }())))))))) + `
`;
};
var ctxOf2 = function(agentsDir) {
  return function(id) {
    return function(run) {
      return function __do() {
        var lE = layoutOf(agentsDir)(id)();
        var script = thisScript();
        var exec = thisExec();
        var myPid = thisPid();
        var base = function() {
          var p = paths2(agentsDir)(id);
          return {
            id,
            script,
            exec,
            myPid,
            agents: agentsDir,
            workspace: id,
            run: "",
            dir: p.dir,
            ledgerDir: p.ledgerDir,
            statePath: p.statePath,
            stages: "",
            childCwd: ""
          };
        }();
        if (lE instanceof Left) {
          return new Left(lE.value0);
        }
        if (lE instanceof Right && lE.value0 instanceof LegacyLayout) {
          return new Right(base);
        }
        if (lE instanceof Right && lE.value0 instanceof RunLayout) {
          var rE = resolveRun(agentsDir)(id)(run)();
          if (rE instanceof Left) {
            return new Left(rE.value0);
          }
          if (rE instanceof Right) {
            var d = runDir(agentsDir)(id)(rE.value0.id);
            return new Right({
              agents: base.agents,
              childCwd: base.childCwd,
              exec: base.exec,
              id: base.id,
              myPid: base.myPid,
              script: base.script,
              workspace: id,
              run: rE.value0.id,
              dir: d + "/p2-task",
              ledgerDir: d + "/p2-task/ledger",
              statePath: d + "/adw-state.json",
              stages: stagesDir(agentsDir)(id)(rE.value0.id)
            });
          }
          throw new Error("Failed pattern match at ADW.Task.Run (line 136, column 14 - line 152, column 18): " + [rE.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Task.Run (line 131, column 3 - line 152, column 18): " + [lE.constructor.name]);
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
var waitWith = function(live) {
  return function(wrapper) {
    return function(spawnedAt) {
      return function(ctx) {
        return function(request) {
          var tenths = function(t) {
            var $150 = mod3(t)(10) === 0;
            if ($150) {
              return show16(div4(t)(10));
            }
            return show16(div4(t)(10)) + ("." + show16(mod3(t)(10)));
          };
          var hold = function(reason) {
            return record(ctx)(16)(function(t) {
              return pure14(new Right({
                at: blank2.at,
                attempt: blank2.attempt,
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
                run: blank2.run,
                stage: blank2.stage,
                timeMs: blank2.timeMs,
                tokens: blank2.tokens,
                used: blank2.used,
                workspace: blank2.workspace,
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
              var beforeE = readLedger(ctx)();
              var usedBefore = function() {
                if (beforeE instanceof Right) {
                  return used(beforeE.value0).tokens;
                }
                return 0;
              }();
              var times = function(n) {
                return function(d) {
                  return tenths(round2(toNumber2(n) * 10 / toNumber2(d)));
                };
              };
              var reserved = function() {
                var v1 = function(v2) {
                  return unknownTokens;
                };
                if (beforeE instanceof Right) {
                  var $156 = findAttempt(beforeE.value0)(request);
                  if ($156 instanceof Just) {
                    return $156.value0.tokens;
                  }
                  return v1(true);
                }
                return v1(true);
              }();
              var overReservation = function() {
                var $159 = v.value0.tokens >= 0 && (reserved >= 0 && v.value0.tokens > reserved);
                if ($159) {
                  return new Just(v.value0.tokens - reserved | 0);
                }
                return Nothing.value;
              }();
              var allowance = function() {
                if (beforeE instanceof Right) {
                  return beforeE.value0.tokens;
                }
                return unknownTokens;
              }();
              var overAllowance = ((usedBefore - function() {
                var $162 = reserved >= 0;
                if ($162) {
                  return reserved;
                }
                return 0;
              }() | 0) + v.value0.tokens | 0) - allowance | 0;
              var passedAllowance = allowance >= 0 && (v.value0.tokens >= 0 && ((usedBefore - function() {
                var $163 = reserved >= 0;
                if ($163) {
                  return reserved;
                }
                return 0;
              }() | 0) + v.value0.tokens | 0) > allowance);
              var rE = record(ctx)(16)(function(t) {
                return pure14(new Right(stampSettled(ctx)(t)(request)({
                  at: blank2.at,
                  rkind: blank2.rkind,
                  question: blank2.question,
                  role: blank2.role,
                  provider: blank2.provider,
                  calls: blank2.calls,
                  rule: blank2.rule,
                  reason: blank2.reason,
                  by: blank2.by,
                  note: blank2.note,
                  used: blank2.used,
                  counted: blank2.counted,
                  resource: blank2.resource,
                  workspace: blank2.workspace,
                  run: blank2.run,
                  stage: blank2.stage,
                  attempt: blank2.attempt,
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
                })));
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
                    var $166 = v.value0.exitCode === 0;
                    if ($166) {
                      return 0;
                    }
                    return 1;
                  }(),
                  launches: 0,
                  kind: "settled",
                  said: [request + (" ended with exit code " + (show16(v.value0.exitCode) + (" after " + (show16(timeMs) + (" ms; " + (function() {
                    var $167 = v.value0.tokens === unknownTokens;
                    if ($167) {
                      return "its tokens are unknown (it reported none)";
                    }
                    var $168 = v.value0.stopped === "";
                    if ($168) {
                      return "it reported " + (show16(v.value0.tokens) + " tokens");
                    }
                    return "it reported at least " + (show16(v.value0.tokens) + (" tokens (" + (function() {
                      var $169 = v.value0.stopped === "token-limit";
                      if ($169) {
                        return "it was stopped at its limit of tokens in flight: a lower bound";
                      }
                      return "stopped: " + v.value0.stopped;
                    }() + ")")));
                  }() + ("; " + (function() {
                    var $170 = v.value0.credits === unknownCredits;
                    if ($170) {
                      return "its cost is unknown (none was supplied)";
                    }
                    return "its cost is " + (show17(v.value0.credits) + (" USD, by " + (costBy(v.value0.costSource) + " (the cost of the provider: not a credit of another program)")));
                  }() + ("; settled" + (function() {
                    if (overReservation instanceof Just) {
                      return "; it passed its reservation of " + (show16(reserved) + (" tokens by " + (show16(overReservation.value0) + (" (" + (times(v.value0.tokens)(reserved) + " times it)")))));
                    }
                    if (overReservation instanceof Nothing) {
                      return "";
                    }
                    throw new Error("Failed pattern match at ADW.Task.Run (line 694, column 25 - line 696, column 38): " + [overReservation.constructor.name]);
                  }() + (function() {
                    if (passedAllowance) {
                      return "; the allowance of tokens of the task is passed by " + (show16(overAllowance) + (" (" + (times(allowance + overAllowance | 0)(allowance) + " times it): nothing more is launched in it until the allowance is extended (task extend)")));
                    }
                    return "";
                  }() + function() {
                    var $174 = v.value0.exitCode === 0;
                    if ($174) {
                      return "";
                    }
                    return "; what the command printed is in " + logPath2(ctx)(request);
                  }())))))))))))]
                };
              }
              throw new Error("Failed pattern match at ADW.Task.Run (line 666, column 9 - line 704, column 14): " + [rE.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Task.Run (line 625, column 5 - line 704, column 14): " + [v.constructor.name]);
          };
          var loop = function(seen) {
            return function(tries) {
              return function __do() {
                var seen$prime = function() {
                  if (live instanceof Just) {
                    return watch(live.value0)(spawnedAt)(seen)();
                  }
                  if (live instanceof Nothing) {
                    return seen;
                  }
                  throw new Error("Failed pattern match at ADW.Task.Run (line 581, column 14 - line 583, column 27): " + [live.constructor.name]);
                }();
                var started = pathExists(pidPath(ctx)(request))();
                var pidText = function() {
                  if (started) {
                    return readText(pidPath(ctx)(request))();
                  }
                  return "";
                }();
                var alive = function() {
                  if (started) {
                    return pidAlive(readPid(pidText))();
                  }
                  return true;
                }();
                var there = pathExists(receiptPath2(ctx)(request))();
                if (there) {
                  return settle();
                }
                var wrapperAlive = function() {
                  var $182 = started || (tries < 40 || wrapper <= 0);
                  if ($182) {
                    return false;
                  }
                  return pidAlive(wrapper)();
                }();
                var wrapperSaid = function() {
                  var $183 = wrapper > 0;
                  if ($183) {
                    return "the wrapper (pid " + (show16(wrapper) + ")");
                  }
                  return "the wrapper (its pid is not known)";
                }();
                var whatWasSeen = function() {
                  if (started) {
                    return "its child (pid " + (show16(readPid(pidText)) + ") is gone and wrote no receipt");
                  }
                  var $185 = tries >= 600;
                  if ($185) {
                    return "30 s after its launch " + (wrapperSaid + " wrote no pid file");
                  }
                  return wrapperSaid + " is gone and wrote no pid file";
                }();
                var lost = started && (!alive && tries >= 4) || !started && (tries >= 40 && (!wrapperAlive || tries >= 600));
                if (lost) {
                  hold(request + (" is reserved and " + (whatWasSeen + ": whether it ran is not known")))();
                  return {
                    code: 6,
                    launches: 0,
                    kind: "held",
                    said: ["the reservation of " + (request + (" stays open; reconcile it (task reconcile --request " + (request + ")")))]
                  };
                }
                sleepMs(pollMs)();
                return loop(seen$prime)(tries + 1 | 0)();
              };
            };
          };
          return loop(unseen)(0);
        };
      };
    };
  };
};
var waitAndSettle = function(ctx) {
  return function(request) {
    return waitWith(Nothing.value)(0)(0)(ctx)(request);
  };
};
var childCommand = function(ctx) {
  return function(request) {
    return function(command) {
      return append110([ctx.script, "child", "--receipt", receiptPath2(ctx)(request), "--log", logPath2(ctx)(request), "--usage", usagePath(ctx)(request), "--pid", pidPath(ctx)(request), "--"])(command);
    };
  };
};
var built = function(ctx) {
  return function(r) {
    return function(t) {
      return function(decision) {
        var said = function(text) {
          var $187 = text === "";
          if ($187) {
            return "(not given)";
          }
          return text;
        };
        if (decision instanceof Allow) {
          return stamp(ctx)(r)({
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
            workspace: blank2.workspace,
            run: blank2.run,
            stage: blank2.stage,
            attempt: blank2.attempt,
            seq: t.seqOf + 1 | 0,
            kind: "reserved",
            request: r.id,
            rkind: r.kind,
            question: function() {
              var $189 = r.kind === "tool";
              if ($189) {
                return r.checked;
              }
              return normalize2(r.question);
            }(),
            role: r.role,
            provider: r.provider,
            model: r.model,
            calls: 1,
            timeMs: decision.value1,
            tokens: decision.value2,
            note: function() {
              var $190 = r.kind === "tool" && r.newTool;
              if ($190) {
                return "new-tool";
              }
              return r.note;
            }()
          });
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
            workspace: blank2.workspace,
            run: blank2.run,
            stage: blank2.stage,
            attempt: blank2.attempt,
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
            workspace: blank2.workspace,
            run: blank2.run,
            stage: blank2.stage,
            attempt: blank2.attempt,
            seq: t.seqOf + 1 | 0,
            kind: "held",
            request: r.id,
            rkind: r.kind,
            rule: decision.value0,
            reason: decision.value1,
            question: function() {
              var $197 = r.kind === "tool";
              if ($197) {
                return r.checked;
              }
              return normalize2(r.question);
            }(),
            note: "findings: " + (said(r.findings) + ("; remaining question: " + (said(r.remaining) + ("; proposed extension: " + said(r.proposal)))))
          };
        }
        throw new Error("Failed pattern match at ADW.Task.Run (line 501, column 26 - line 514, column 146): " + [decision.constructor.name]);
      };
    };
  };
};
var decideAndRecord = function(ctx) {
  return function(tries) {
    return function(request) {
      if (tries <= 0) {
        return pure14(new Left("the ledger changed under this worker sixteen times; ask once more"));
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
              var v1 = built(ctx)(request)(tE.value0)(v);
              return {
                attempt: v1.attempt,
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
                run: v1.run,
                stage: v1.stage,
                timeMs: v1.timeMs,
                tokens: v1.tokens,
                used: v1.used,
                workspace: v1.workspace,
                seq: tE.value0.seqOf + 1 | 0,
                at: now
              };
            }();
            var v1 = foldFrom(tE.value0)([l]);
            if (v1 instanceof Left) {
              error7("adw-task: a record was not written: " + v1.value0)();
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
            throw new Error("Failed pattern match at ADW.Task.Run (line 542, column 13 - line 549, column 61): " + [v1.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Task.Run (line 534, column 7 - line 549, column 61): " + [tE.constructor.name]);
        };
      }
      throw new Error("Failed pattern match at ADW.Task.Run (line 529, column 1 - line 529, column 114): " + [ctx.constructor.name, tries.constructor.name, request.constructor.name]);
    };
  };
};
var reserve2 = function(ctx) {
  return function(request) {
    return function(command) {
      return function __do() {
        var takenE = takeAttempt(ctx)(request)();
        if (takenE instanceof Left) {
          return refused2(2)(takenE.value0);
        }
        if (takenE instanceof Right) {
          var rE = decideAndRecord(ctx)(16)(takenE.value0.request)();
          var notTaken = function(out) {
            return function __do() {
              (function() {
                if (takenE.value0.dir instanceof Just) {
                  return releaseAttemptIn(ctx.stages)(request.stage)(takenE.value0.dir.value0)();
                }
                if (takenE.value0.dir instanceof Nothing) {
                  return false;
                }
                throw new Error("Failed pattern match at ADW.Task.Run (line 412, column 16 - line 414, column 34): " + [takenE.value0.dir.constructor.name]);
              })();
              return out;
            };
          };
          if (rE instanceof Left) {
            return notTaken(refused2(2)(rE.value0))();
          }
          if (rE instanceof Right && rE.value0 instanceof Left) {
            return notTaken(rE.value0.value0)();
          }
          if (rE instanceof Right && rE.value0 instanceof Right) {
            if (rE.value0.value0.line.kind === "reserved") {
              var warned = warnAll(ctx)(warningsAfter(rE.value0.value0.task))();
              var cwd = function() {
                var $222 = ctx.childCwd === "";
                if ($222) {
                  return thisCwd();
                }
                return ctx.childCwd;
              }();
              var pid = spawnDetached(ctx.exec)(childCommand(ctx)(request.id)(command))(cwd)();
              var spawnedAt = nowMs();
              var live = function() {
                if (ctx.run !== "" && (rE.value0.value0.line.rkind === "delegate" && takenE.value0.request.attempt > 0)) {
                  return new Just({
                    request: request.id,
                    wrapper: pid,
                    report: attemptDir(stageDir(ctx.agents)(ctx.workspace)(ctx.run)(takenE.value0.request.stage))(takenE.value0.request.attempt) + "/private/report.json",
                    journal: runDir(ctx.agents)(ctx.workspace)(ctx.run) + "/live.jsonl"
                  });
                }
                if (otherwise) {
                  return Nothing.value;
                }
                throw new Error("Failed pattern match at ADW.Task.Run (line 434, column 15 - line 442, column 38): " + []);
              }();
              var out = waitWith(live)(pid)(spawnedAt)(ctx)(request.id)();
              return {
                code: out.code,
                kind: out.kind,
                launches: 1,
                said: append110(["reserved as record " + (show16(rE.value0.value0.line.seq) + (" (" + (show16(rE.value0.value0.line.calls) + (" call, " + (show16(rE.value0.value0.line.timeMs) + (" ms" + (function() {
                  var $223 = rE.value0.value0.line.tokens === unknownTokens;
                  if ($223) {
                    return "";
                  }
                  return ", " + (show16(rE.value0.value0.line.tokens) + " tokens");
                }() + ("), then started: the child is pid " + show16(pid)))))))))])(append110(warned)(out.said))
              };
            }
            if (rE.value0.value0.line.kind === "denied") {
              return notTaken({
                code: 4,
                launches: 0,
                kind: "denied",
                said: [rE.value0.value0.line.rule + (": " + rE.value0.value0.line.reason), "nothing was launched"]
              })();
            }
            if (rE.value0.value0.line.kind === "held") {
              return notTaken({
                code: 6,
                launches: 0,
                kind: "held",
                said: [rE.value0.value0.line.rule + (": " + rE.value0.value0.line.reason), "the hold is a record of the ledger; nothing was launched"]
              })();
            }
            return notTaken(internal2("a record of another kind was written: " + rE.value0.value0.line.kind))();
          }
          throw new Error("Failed pattern match at ADW.Task.Run (line 416, column 7 - line 454, column 91): " + [rE.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Task.Run (line 405, column 3 - line 454, column 91): " + [takenE.constructor.name]);
      };
    };
  };
};
var ask = function(ctx) {
  return function(request) {
    return function(command) {
      return function __do() {
        var known = knownRequest(ctx)(request.id)();
        var $231 = length(command) === 0 && !known;
        if ($231) {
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
var dispatchIn = function(ctx) {
  return function(request) {
    return function(shadow) {
      return function(command) {
        var tokensSaid = function(tokens) {
          var $237 = tokens === unknownTokens;
          if ($237) {
            return "";
          }
          return " and " + (show16(tokens) + " tokens");
        };
        var shadowSaid = function(v) {
          if (v instanceof Allow) {
            return "ALLOWED: it would reserve " + (show16(v.value1) + (" ms" + (tokensSaid(v.value2) + function() {
              var $239 = length(v.value3) === 0;
              if ($239) {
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
          throw new Error("Failed pattern match at ADW.Task.Run (line 363, column 3 - line 365, column 129): " + [v.constructor.name]);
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
              throw new Error("Failed pattern match at ADW.Task.Run (line 356, column 13 - line 358, column 65): " + [v.constructor.name]);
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
                  var $254 = v.value0.exitCode === 0;
                  if ($254) {
                    return 0;
                  }
                  return 1;
                }(),
                launches: 0,
                kind: "settled-before",
                said: ["the request `" + (request.id + ("` was settled already (exit code " + (show16(v.value0.exitCode) + "): a retry launches nothing")))]
              };
            }
            if (v instanceof Just && v.value0.state === "open") {
              var out = waitAndSettle(ctx)(request.id)();
              return {
                code: out.code,
                kind: out.kind,
                launches: out.launches,
                said: append110(["the request `" + (request.id + ("` was reserved already (" + (show16(v.value0.timeMs) + " ms): nothing is launched again")))])(out.said)
              };
            }
            return ask(ctx)(request)(command)();
          }
          throw new Error("Failed pattern match at ADW.Task.Run (line 328, column 3 - line 345, column 37): " + [tE.constructor.name]);
        };
      };
    };
  };
};
var dispatch = function(ctx) {
  return function(request) {
    return function(shadow) {
      return function(command) {
        return function __do() {
          var endedE = runIsEnded(ctx)();
          if (endedE instanceof Left) {
            return refused2(2)(endedE.value0);
          }
          if (endedE instanceof Right && endedE.value0) {
            return refused2(2)("the run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" was ended (a record of its ledger says so): nothing is dispatched in it. " + ("A new run starts with `run new --id " + (ctx.workspace + "`.")))))));
          }
          if (endedE instanceof Right && !endedE.value0) {
            return dispatchIn(ctx)(request)(shadow)(command)();
          }
          throw new Error("Failed pattern match at ADW.Task.Run (line 314, column 3 - line 323, column 57): " + [endedE.constructor.name]);
        };
      };
    };
  };
};

// output/Data.Char/index.js
var toCharCode2 = /* @__PURE__ */ fromEnum(boundedEnumChar);

// output/ADW.Ledger/index.js
var elem17 = /* @__PURE__ */ elem2(eqString);
var show18 = /* @__PURE__ */ show(showInt);
var append111 = /* @__PURE__ */ append(semigroupArray);
var bind11 = /* @__PURE__ */ bind(bindEither);
var bind111 = /* @__PURE__ */ bind(bindMaybe);
var traverse11 = /* @__PURE__ */ traverse(traversableArray);
var traverse12 = /* @__PURE__ */ traverse11(applicativeEither);
var pure16 = /* @__PURE__ */ pure(applicativeEither);
var identity11 = /* @__PURE__ */ identity(categoryFn);
var not2 = /* @__PURE__ */ not(heytingAlgebraBoolean);
var pure17 = /* @__PURE__ */ pure(applicativeEffect);
var lmap4 = /* @__PURE__ */ lmap(bifunctorEither);
var map30 = /* @__PURE__ */ map(functorArray);
var map112 = /* @__PURE__ */ map(functorEffect);
var map210 = /* @__PURE__ */ map(functorEither);
var sequence5 = /* @__PURE__ */ sequence(traversableArray)(applicativeEither);
var traverse23 = /* @__PURE__ */ traverse11(applicativeEffect);
var sum2 = /* @__PURE__ */ sum(foldableArray);
var sum1 = /* @__PURE__ */ sum2(semiringNumber);
var notElem3 = /* @__PURE__ */ notElem2(eqString);
var sum22 = /* @__PURE__ */ sum2(semiringInt);
var workspaceFileOf = function(ledgerDir) {
  return function(workspace) {
    return ledgerDir + ("/adw-" + (workspace + ".jsonl"));
  };
};
var runFileOf = function(ledgerDir) {
  return function(workspace) {
    return function(run) {
      return ledgerDir + ("/adw-" + (workspace + ("-" + (run + ".jsonl"))));
    };
  };
};
var ruleName = function(text) {
  var allowed = split("")("abcdefghijklmnopqrstuvwxyz0123456789-");
  var $66 = length3(text) >= 1 && (length3(text) <= 48 && all2(function(c) {
    return elem17(c)(allowed);
  })(split("")(text)));
  if ($66) {
    return text;
  }
  var $67 = text === "";
  if ($67) {
    return "";
  }
  return "unclassified";
};
var unitOf = function(w) {
  return function(run) {
    return function(l) {
      return "adw-" + (w.id + ("-" + (run.id + ("/" + function() {
        var $68 = l.stage === "";
        if ($68) {
          return "record-" + show18(l.seq);
        }
        return ruleName(l.stage) + ("/" + attemptName(l.attempt));
      }()))));
    };
  };
};
var usageOf2 = function(l) {
  return [{
    k: "tokens",
    v: function() {
      var $69 = l.tokens === unknownTokens;
      if ($69) {
        return jNull;
      }
      return jInt(l.tokens);
    }()
  }, {
    k: "tokens-reported",
    v: jBool(l.tokens !== unknownTokens)
  }, {
    k: "cached-tokens",
    v: function() {
      var $70 = l.cached === unknownTokens;
      if ($70) {
        return jNull;
      }
      return jInt(l.cached);
    }()
  }, {
    k: "credits",
    v: function() {
      var $71 = l.credits === unknownCredits;
      if ($71) {
        return jNull;
      }
      return jNum(l.credits);
    }()
  }, {
    k: "cost-source",
    v: jStr(ruleName(l.costSource))
  }, {
    k: "exit-code",
    v: jInt(l.exitCode)
  }, {
    k: "how",
    v: jStr(ruleName(l.how))
  }];
};
var routeOf2 = function(l) {
  if (take3(18)(l.note) === "route codex-first:") {
    return [{
      k: "route",
      v: jStr("codex-first")
    }, {
      k: "route-outcome",
      v: jStr(function() {
        var $73 = take3(34)(l.note) === "route codex-first: Codex is passed";
        if ($73) {
          return "glm";
        }
        return "codex";
      }())
    }];
  }
  if (take3(14)(l.note) === "route glm-auto") {
    return [{
      k: "route",
      v: jStr("glm-auto")
    }, {
      k: "route-outcome",
      v: jStr("glm")
    }];
  }
  if (otherwise) {
    return [];
  }
  throw new Error("Failed pattern match at ADW.Ledger (line 150, column 1 - line 150, column 52): " + [l.constructor.name]);
};
var reservedOf = function(records) {
  return function(l) {
    var v = uncons(filter(function(r) {
      return r.kind === "reserved" && (r.request === l.request && r.request !== "");
    })(records));
    if (v instanceof Just) {
      return v.value0.head;
    }
    if (v instanceof Nothing) {
      return l;
    }
    throw new Error("Failed pattern match at ADW.Ledger (line 199, column 24 - line 201, column 15): " + [v.constructor.name]);
  };
};
var requestOf = function(l) {
  return append111([{
    k: "request",
    v: jStr("record-" + show18(l.seq))
  }, {
    k: "kind",
    v: jStr(ruleName(l.rkind))
  }, {
    k: "stage",
    v: jStr(ruleName(l.stage))
  }, {
    k: "attempt",
    v: jInt(l.attempt)
  }, {
    k: "role",
    v: jStr(ruleName(l.role))
  }, {
    k: "provider",
    v: jStr(ruleName(l.provider))
  }, {
    k: "model",
    v: jStr(l.model)
  }, {
    k: "calls",
    v: jInt(l.calls)
  }, {
    k: "time-reserved-ms",
    v: jInt(l.timeMs)
  }, {
    k: "tokens-reserved",
    v: function() {
      var $77 = l.tokens === unknownTokens;
      if ($77) {
        return jNull;
      }
      return jInt(l.tokens);
    }()
  }])(routeOf2(l));
};
var releaseLock = removeFile;
var recordOf = function(text) {
  return bind11(bind11(parse(text))(decObj("not a JSON object")))(function(o) {
    return bind11(decStr("event")(o))(function(event) {
      return bind11(decStr("ts")(o))(function() {
        return bind11(bind11(note("no `adw` object: not a record of an ADW ledger")(lookup("adw")(o)))(function(j) {
          return bind11(parse(compact(j)))(decObj("adw"));
        }))(function(a) {
          return bind11(decStr("key")(a))(function(key) {
            return bind11(decStr("workspace")(a))(function(workspace) {
              return bind11(decStr("run")(a))(function(run) {
                return bind11(note("`documents` is not an array")(bind111(lookup("documents")(a))(toArray)))(function(documents) {
                  return bind11(traverse12(function(j) {
                    return bind11(bind11(parse(compact(j)))(decObj("a document")))(decStr("path"));
                  })(documents))(function(paths) {
                    return pure16({
                      key,
                      event,
                      workspace,
                      run,
                      result: either($$const(""))(identity11)(decStr("result")(a)),
                      issues: either($$const([]))(identity11)(decArrStr("issues")(a)),
                      documents: paths,
                      sha: either($$const(""))(identity11)(decStr("sha")(o)),
                      line: text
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
var readTheLock = function(lockPath) {
  return function __do() {
    var there = pathExists(lockPath)();
    var $78 = !there;
    if ($78) {
      return new Right([]);
    }
    var text = readText(lockPath)();
    return new Right(filter(function(l) {
      return l !== "";
    })(split(`
`)(text)));
  };
};
var readRecords = function(file) {
  var numbered = function() {
    var go = function(n) {
      return function(rest) {
        var v = uncons(rest);
        if (v instanceof Nothing) {
          return [];
        }
        if (v instanceof Just) {
          return append111([{
            n,
            text: v.value0.head
          }])(go(n + 1 | 0)(v.value0.tail));
        }
        throw new Error("Failed pattern match at ADW.Ledger (line 511, column 17 - line 513, column 70): " + [v.constructor.name]);
      };
    };
    return go(1);
  }();
  var linesOf = function(text) {
    return filter(function(l) {
      return l !== "";
    })(split(`
`)(text));
  };
  return function __do() {
    var there = pathExists(file)();
    var $83 = !there;
    if ($83) {
      return new Right([]);
    }
    var text = readText(file)();
    return traverse12(function(at) {
      return lmap4(function(why) {
        return file + (":" + (show18(at.n) + (": " + why)));
      })(recordOf(at.text));
    })(numbered(linesOf(text)));
  };
};
var linksFields = function(links) {
  return [{
    k: "parents",
    v: jArr(map30(jStr)(links.parents))
  }, {
    k: "children",
    v: jArr(map30(jStr)(links.children))
  }, {
    k: "related",
    v: jArr(map30(jStr)(links.related))
  }, {
    k: "issues",
    v: jArr(map30(jStr)(links.issues))
  }, {
    k: "documents",
    v: jArr(map30(function(d) {
      return enc([{
        k: "path",
        v: jStr(d.path)
      }, {
        k: "origin",
        v: jBool(d.origin)
      }]);
    })(links.documents))
  }];
};
var isWorkspaceId = function(id) {
  return isHexOf(newIdLength)(id) || isLegacyId(id);
};
var isLedgerFile = function(name) {
  if (take3(4)(name) !== "adw-") {
    return false;
  }
  if (length3(name) < 15) {
    return false;
  }
  if (take3(6)(drop3(length3(name) - 6 | 0)(name)) !== ".jsonl") {
    return false;
  }
  if (otherwise) {
    var v = split("-")(take3(length3(name) - 10 | 0)(drop3(4)(name)));
    if (v.length === 1) {
      return isHexOf(newIdLength)(v[0]);
    }
    if (v.length === 2) {
      return isHexOf(newIdLength)(v[0]) && isHexOf(newIdLength)(v[1]);
    }
    return false;
  }
  throw new Error("Failed pattern match at ADW.Ledger (line 486, column 1 - line 486, column 34): " + [name.constructor.name]);
};
var recordsOf = function(ledgerDir) {
  var ofFile = function(name) {
    return map112(map210(function(records) {
      return {
        file: ledgerDir + ("/" + name),
        records
      };
    }))(readRecords(ledgerDir + ("/" + name)));
  };
  return function __do() {
    var there = pathExists(ledgerDir)();
    var $89 = !there;
    if ($89) {
      return new Right([]);
    }
    var names = listDir(ledgerDir)();
    return map112(sequence5)(traverse23(ofFile)(filter(isLedgerFile)(names)))();
  };
};
var fingerprint = function(text) {
  var step = function(h) {
    return function(c) {
      return (h * 131 | 0) + c | 0;
    };
  };
  return show18(foldl2(step)(5381)(map30(toCharCode2)(toCharArray(text))));
};
var linksKey = function(links) {
  return "links-" + fingerprint(compact(enc(linksFields(links))));
};
var endedRecord = function(run) {
  return function(now) {
    return function(by) {
      return function(records) {
        var usedOf = function(request) {
          return length(filter(function(l) {
            return l.kind === "delegation" && (l.request === request && l.used === "used");
          })(records)) > 0;
        };
        var usageRecordsOf = function(request) {
          return filter(function(l) {
            return l.request === request && (l.kind === "settled" || l.kind === "reported");
          })(records);
        };
        var reserved = filter(function(l) {
          return l.kind === "reserved";
        })(records);
        var openedAt = function() {
          var v = uncons(records);
          if (v instanceof Just) {
            return v.value0.head.at;
          }
          if (v instanceof Nothing) {
            return now;
          }
          throw new Error("Failed pattern match at ADW.Ledger (line 442, column 14 - line 444, column 19): " + [v.constructor.name]);
        }();
        var open = filter(function(l) {
          return length(usageRecordsOf(l.request)) === 0;
        })(reserved);
        var lastOf = function(request) {
          var v = uncons(reverse(usageRecordsOf(request)));
          if (v instanceof Just) {
            return v.value0.head;
          }
          if (v instanceof Nothing) {
            return {
              at: blank2.at,
              attempt: blank2.attempt,
              by: blank2.by,
              cached: blank2.cached,
              calls: blank2.calls,
              costSource: blank2.costSource,
              counted: blank2.counted,
              exitCode: blank2.exitCode,
              how: blank2.how,
              kind: blank2.kind,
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
              run: blank2.run,
              seq: blank2.seq,
              stage: blank2.stage,
              timeMs: blank2.timeMs,
              used: blank2.used,
              workspace: blank2.workspace,
              tokens: unknownTokens,
              credits: unknownCredits
            };
          }
          throw new Error("Failed pattern match at ADW.Ledger (line 436, column 20 - line 438, column 74): " + [v.constructor.name]);
        };
        var held = filter(function(l) {
          return length(filter(function(h) {
            return (h.kind === "held" || h.kind === "denied") && h.request === l.request;
          })(records)) > 0;
        })(reserved);
        var allUsages = map30(function(l) {
          return lastOf(l.request);
        })(reserved);
        var accepted = filter(function(l) {
          return usedOf(l.request);
        })(reserved);
        return bind11(function() {
          var $96 = length(filter(function(l) {
            return l.kind === "run-ended";
          })(records)) === 0;
          if ($96) {
            return new Right(unit);
          }
          return new Left("the run " + (run.id + " was ended already: its record of the end stands, and nothing was written"));
        }())(function() {
          return bind11(function() {
            var $97 = length(open) === 0;
            if ($97) {
              return new Right(unit);
            }
            return new Left("the run " + (run.id + (" does not end: " + (show18(length(open)) + (" reservation(s) of it are still open (records " + (joinWith(", ")(map30(function(l) {
              return show18(l.seq);
            })(open)) + "). Their outcome is not known: reconcile them first (`task reconcile`)."))))));
          }())(function() {
            var tokensKnown = length(reserved) > 0 && all2(function(l) {
              return l.tokens !== unknownTokens;
            })(allUsages);
            var creditsKnown = length(reserved) > 0 && all2(function(l) {
              return l.credits !== unknownCredits;
            })(allUsages);
            return pure16({
              at: blank2.at,
              attempt: blank2.attempt,
              cached: blank2.cached,
              calls: blank2.calls,
              costSource: blank2.costSource,
              counted: blank2.counted,
              credits: blank2.credits,
              exitCode: blank2.exitCode,
              how: blank2.how,
              model: blank2.model,
              provider: blank2.provider,
              question: blank2.question,
              reason: blank2.reason,
              request: blank2.request,
              resource: blank2.resource,
              rkind: blank2.rkind,
              role: blank2.role,
              rule: blank2.rule,
              run: blank2.run,
              seq: blank2.seq,
              stage: blank2.stage,
              timeMs: blank2.timeMs,
              tokens: blank2.tokens,
              used: blank2.used,
              workspace: blank2.workspace,
              kind: "run-ended",
              by,
              note: compact(enc([{
                k: "accepted",
                v: jInt(length(accepted))
              }, {
                k: "blocked",
                v: jInt(length(held))
              }, {
                k: "unclassified",
                v: jInt((length(reserved) - length(accepted) | 0) - length(held) | 0)
              }, {
                k: "calls",
                v: jInt(length(reserved))
              }, {
                k: "wallMinutes",
                v: jNum((now - openedAt) / 60000)
              }, {
                k: "tokens",
                v: function() {
                  if (tokensKnown) {
                    return jNum(sum1(map30(function(l) {
                      return toNumber2(l.tokens);
                    })(allUsages)));
                  }
                  return jNum(-1);
                }()
              }, {
                k: "credits",
                v: function() {
                  if (creditsKnown) {
                    return jNum(sum1(map30(function(v1) {
                      return v1.credits;
                    })(allUsages)));
                  }
                  return jNum(-1);
                }()
              }]))
            });
          });
        });
      };
    };
  };
};
var digits = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
var isIssueNumber = function(text) {
  var body = function() {
    var $100 = take3(1)(text) === "#";
    if ($100) {
      return drop3(1)(text);
    }
    return text;
  }();
  return length3(body) > 0 && all2(function(c) {
    return elem17(c)(digits);
  })(split("")(body));
};
var linksOf = function(w) {
  return function(r) {
    return {
      parents: filter(isWorkspaceId)(r.parents),
      children: filter(isWorkspaceId)(r.children),
      related: filter(isWorkspaceId)(r.related),
      issues: filter(isIssueNumber)(w.issues),
      documents: map30(function(a) {
        return {
          path: a.path,
          origin: a.origin
        };
      })(r.artifacts)
    };
  };
};
var readPidOf = function(holder) {
  var v = fromString2(takeWhile2(function(c) {
    return elem17(singleton5(c))(digits);
  })(holder));
  if (v instanceof Just) {
    return v.value0;
  }
  if (v instanceof Nothing) {
    return 0;
  }
  throw new Error("Failed pattern match at ADW.Ledger (line 659, column 20 - line 661, column 17): " + [v.constructor.name]);
};
var takeLock = function(lockPath) {
  var underGuard = function(path) {
    return function __do() {
      var holderE = readTheLock(path)();
      if (holderE instanceof Right && holderE.value0.length === 1) {
        var alive = pidAlive(readPidOf(holderE["value0"][0]))();
        if (alive) {
          return unit;
        }
        return removeFile(path)();
      }
      return unit;
    };
  };
  var takeover = function __do() {
    var pid = thisPid();
    var guardPath = lockPath + ".takeover";
    var made = createExclusive(guardPath)(show18(pid))();
    var $107 = !made;
    if ($107) {
      var holderE = readTheLock(guardPath)();
      if (holderE instanceof Right && holderE.value0.length === 1) {
        var alive = pidAlive(readPidOf(holderE["value0"][0]))();
        if (alive) {
          return unit;
        }
        return removeFile(guardPath)();
      }
      return unit;
    }
    underGuard(lockPath)();
    return removeFile(guardPath)();
  };
  var take = function(tries) {
    if (tries <= 0) {
      return pure17(false);
    }
    if (otherwise) {
      return function __do() {
        var pid = thisPid();
        var made = createExclusive(lockPath)(show18(pid))();
        if (made) {
          return true;
        }
        var holderE = readTheLock(lockPath)();
        var dead = function() {
          if (holderE instanceof Right && holderE.value0.length === 1) {
            return map112(not2)(pidAlive(readPidOf(holderE["value0"][0])))();
          }
          return false;
        }();
        if (dead) {
          takeover();
          return take(tries - 1 | 0)();
        }
        sleepMs(50)();
        return take(tries - 1 | 0)();
      };
    }
    throw new Error("Failed pattern match at ADW.Ledger (line 595, column 3 - line 611, column 29): " + [tries.constructor.name]);
  };
  return function __do() {
    var taken = take(40)();
    if (taken) {
      return new Right(unit);
    }
    return new Left("another writer holds the lock (" + (lockPath + ")"));
  };
};
var withLock = function(lockPath) {
  return function(act) {
    return function __do() {
      var taken = takeLock(lockPath)();
      if (taken instanceof Left) {
        return new Left("another writer holds the lock of these ledgers (" + (lockPath + ("): nothing was written. " + "If no sync is running, a writer died holding it: remove that one file by its exact name.")));
      }
      if (taken instanceof Right) {
        var out = act();
        releaseLock(lockPath)();
        return out;
      }
      throw new Error("Failed pattern match at ADW.Ledger (line 574, column 3 - line 585, column 15): " + [taken.constructor.name]);
    };
  };
};
var appendIn = function(file) {
  return function(entry) {
    return function __do() {
      var read = readRecords(file)();
      if (read instanceof Left) {
        return new Left(read.value0);
      }
      if (read instanceof Right) {
        var $124 = elem17(entry.key)(map30(function(v) {
          return v.key;
        })(read.value0));
        if ($124) {
          return new Right(false);
        }
        appendLine(file)(entry.line + `
`)();
        return new Right(true);
      }
      throw new Error("Failed pattern match at ADW.Ledger (line 558, column 3 - line 564, column 26): " + [read.constructor.name]);
    };
  };
};
var adwOf = function(key) {
  return function(workspace) {
    return function(run) {
      return function(links) {
        return function(more) {
          return enc(append111([{
            k: "key",
            v: jStr(key)
          }, {
            k: "workspace",
            v: jStr(workspace)
          }, {
            k: "run",
            v: jStr(run)
          }])(append111(more)(linksFields(links))));
        };
      };
    };
  };
};
var endedOf = function(w) {
  return function(run) {
    return function(links) {
      return function(l) {
        var v = bind11(parse(l.note))(decObj("the summary of the end"));
        if (v instanceof Left) {
          return new Left("record " + (show18(l.seq) + (" of the run " + (run.id + (" (run-ended): its summary cannot be read: " + "nothing was written to the ledger of agents")))));
        }
        if (v instanceof Right) {
          return bind11(decInt("accepted")(v.value0))(function(accepted) {
            return bind11(decInt("blocked")(v.value0))(function(blocked) {
              return bind11(function() {
                var v1 = lookup("unclassified")(v.value0);
                if (v1 instanceof Nothing) {
                  return new Right(Nothing.value);
                }
                if (v1 instanceof Just) {
                  return map210(Just.create)(decInt("unclassified")(v.value0));
                }
                throw new Error("Failed pattern match at ADW.Ledger (line 333, column 21 - line 335, column 49): " + [v1.constructor.name]);
              }())(function(unclassified) {
                return bind11(decInt("calls")(v.value0))(function(calls) {
                  return bind11(decNum("wallMinutes")(v.value0))(function(wall) {
                    return bind11(decNum("tokens")(v.value0))(function(tokens) {
                      return bind11(decNum("credits")(v.value0))(function(credits) {
                        var unclassifiedField = function() {
                          if (unclassified instanceof Just) {
                            return [{
                              k: "units-unclassified",
                              v: jInt(unclassified.value0)
                            }];
                          }
                          if (unclassified instanceof Nothing) {
                            return [];
                          }
                          throw new Error("Failed pattern match at ADW.Ledger (line 343, column 27 - line 345, column 22): " + [unclassified.constructor.name]);
                        }();
                        var orNull = function(n) {
                          var $132 = n < 0;
                          if ($132) {
                            return jNull;
                          }
                          return jNum(n);
                        };
                        var fields = append111([{
                          k: "event",
                          v: jStr("run-end")
                        }, {
                          k: "ts",
                          v: jStr(utcStamp(l.at))
                        }, {
                          k: "units-accepted",
                          v: jInt(accepted)
                        }, {
                          k: "units-blocked",
                          v: jInt(blocked)
                        }])(append111(unclassifiedField)([{
                          k: "totals",
                          v: enc([{
                            k: "calls",
                            v: jInt(calls)
                          }, {
                            k: "wall-minutes",
                            v: jNum(wall)
                          }, {
                            k: "tokens",
                            v: orNull(tokens)
                          }, {
                            k: "in-tokens",
                            v: jNull
                          }, {
                            k: "out-tokens",
                            v: jNull
                          }, {
                            k: "credits",
                            v: orNull(credits)
                          }])
                        }, {
                          k: "adw",
                          v: adwOf("record-" + show18(l.seq))(w.id)(run.id)(links)([{
                            k: "result",
                            v: jStr("ended")
                          }, {
                            k: "ended-by",
                            v: jStr(ruleName(l.by))
                          }])
                        }]));
                        return pure16(new Just({
                          key: "record-" + show18(l.seq),
                          line: compact(enc(fields))
                        }));
                      });
                    });
                  });
                });
              });
            });
          });
        }
        throw new Error("Failed pattern match at ADW.Ledger (line 322, column 25 - line 366, column 77): " + [v.constructor.name]);
      };
    };
  };
};
var escalationOf = function(w) {
  return function(run) {
    return function(links) {
      return function(reserved) {
        return function(l) {
          return function(result) {
            return {
              key: "record-" + show18(l.seq),
              line: compact(enc([{
                k: "event",
                v: jStr("escalation")
              }, {
                k: "ts",
                v: jStr(utcStamp(l.at))
              }, {
                k: "reason",
                v: jStr("blocked")
              }, {
                k: "action",
                v: jStr(function() {
                  var $134 = result === "held";
                  if ($134) {
                    return "held by the task controls: ";
                  }
                  return "denied by the task controls: ";
                }() + ruleName(l.rule))
              }, {
                k: "adw",
                v: adwOf("record-" + show18(l.seq))(w.id)(run.id)(links)(append111(requestOf(reserved))([{
                  k: "rule",
                  v: jStr(ruleName(l.rule))
                }, {
                  k: "result",
                  v: jStr(result)
                }]))
              }]))
            };
          };
        };
      };
    };
  };
};
var linkEntry = function(run) {
  return function(links) {
    return function(now) {
      return function(sha) {
        return {
          key: "link-" + sha,
          line: compact(enc([{
            k: "event",
            v: jStr("commit-link")
          }, {
            k: "ts",
            v: jStr(utcStamp(now))
          }, {
            k: "sha",
            v: jStr(sha)
          }, {
            k: "adw",
            v: adwOf("link-" + sha)(run.workspace)(run.id)(links)([{
              k: "result",
              v: jStr("linked")
            }])
          }]))
        };
      };
    };
  };
};
var linksEntry = function(workspace) {
  return function(links) {
    return function(now) {
      return {
        key: linksKey(links),
        line: compact(enc([{
          k: "event",
          v: jStr("workspace-links")
        }, {
          k: "ts",
          v: jStr(utcStamp(now))
        }, {
          k: "adw",
          v: adwOf(linksKey(links))(workspace)("")(links)([{
            k: "result",
            v: jStr("links")
          }])
        }]))
      };
    };
  };
};
var telemetryOf = function(w) {
  return function(run) {
    return function(links) {
      return function(openedAt) {
        return function(reserved) {
          return function(l) {
            return function(source) {
              var resultOf = function(line) {
                var $135 = line.kind === "reported";
                if ($135) {
                  return "reported";
                }
                var $136 = line.exitCode === 0;
                if ($136) {
                  return "exit-0";
                }
                return "failed";
              };
              return {
                key: "record-" + show18(l.seq),
                line: compact(enc([{
                  k: "event",
                  v: jStr("telemetry")
                }, {
                  k: "ts",
                  v: jStr(utcStamp(l.at))
                }, {
                  k: "wall-minutes",
                  v: jNum((l.at - openedAt) / 60000)
                }, {
                  k: "active-minutes",
                  v: jNull
                }, {
                  k: "in-tokens",
                  v: jNull
                }, {
                  k: "out-tokens",
                  v: jNull
                }, {
                  k: "ctx-remaining-pct",
                  v: jNull
                }, {
                  k: "source",
                  v: jStr(source)
                }, {
                  k: "adw",
                  v: adwOf("record-" + show18(l.seq))(w.id)(run.id)(links)(append111(requestOf(reserved))(append111(usageOf2(l))([{
                    k: "result",
                    v: jStr(resultOf(l))
                  }])))
                }]))
              };
            };
          };
        };
      };
    };
  };
};
var entryFor = function(w) {
  return function(run) {
    return function(links) {
      return function(openedAt) {
        return function(records) {
          return function(l) {
            if (l.kind === "task-opened") {
              return pure16(new Just({
                key: "record-" + show18(l.seq),
                line: compact(enc([{
                  k: "event",
                  v: jStr("run-start")
                }, {
                  k: "ts",
                  v: jStr(utcStamp(l.at))
                }, {
                  k: "label",
                  v: jStr("adw-" + (w.id + ("-" + run.id)))
                }, {
                  k: "goal",
                  v: jStr("workspace " + (w.id + (", run " + (run.id + (" (number " + (show18(run.sequence) + "), of the PureScript ADW"))))))
                }, {
                  k: "model",
                  v: jStr("not known yet: no job of a model has answered in this run")
                }, {
                  k: "order-file-ref",
                  v: jStr("ADW-ID: " + w.id)
                }, {
                  k: "adw",
                  v: adwOf("record-" + show18(l.seq))(w.id)(run.id)(links)([{
                    k: "result",
                    v: jStr("opened")
                  }])
                }]))
              }));
            }
            if (l.kind === "reserved") {
              return pure16(new Just({
                key: "record-" + show18(l.seq),
                line: compact(enc([{
                  k: "event",
                  v: jStr("unit-start")
                }, {
                  k: "ts",
                  v: jStr(utcStamp(l.at))
                }, {
                  k: "unit",
                  v: jStr(unitOf(w)(run)(l))
                }, {
                  k: "adw",
                  v: adwOf("record-" + show18(l.seq))(w.id)(run.id)(links)(append111(requestOf(l))([{
                    k: "result",
                    v: jStr("reserved")
                  }]))
                }]))
              }));
            }
            if (l.kind === "settled") {
              return pure16(new Just(telemetryOf(w)(run)(links)(openedAt)(reservedOf(records)(l))(l)("adw-receipt")));
            }
            if (l.kind === "reported") {
              return pure16(new Just(telemetryOf(w)(run)(links)(openedAt)(reservedOf(records)(l))(l)("adw-report")));
            }
            if (l.kind === "held") {
              return pure16(new Just(escalationOf(w)(run)(links)(reservedOf(records)(l))(l)("held")));
            }
            if (l.kind === "denied") {
              return pure16(new Just(escalationOf(w)(run)(links)(reservedOf(records)(l))(l)("denied")));
            }
            if (l.kind === "run-ended") {
              return endedOf(w)(run)(links)(l);
            }
            return pure16(Nothing.value);
          };
        };
      };
    };
  };
};
var eventsFor = function(w) {
  return function(run) {
    return function(links) {
      return function(records) {
        var openedAt = function() {
          var v = uncons(records);
          if (v instanceof Just) {
            return v.value0.head.at;
          }
          if (v instanceof Nothing) {
            return 0;
          }
          throw new Error("Failed pattern match at ADW.Ledger (line 192, column 14 - line 194, column 19): " + [v.constructor.name]);
        }();
        return bind11(traverse12(entryFor(w)(run)(links)(openedAt)(records))(records))(function(found) {
          return pure16(catMaybes(found));
        });
      };
    };
  };
};
var syncRun = function(ask) {
  var kindInLine = function(line) {
    return takeWhile2(function(c) {
      return singleton5(c) !== '"';
    })(drop3(10)(line));
  };
  var syncAll = function(ws) {
    return function(lk) {
      return function(runs) {
        var syncOne = function(w) {
          return function(links) {
            return function(run) {
              return function __do() {
                var ctxE = ctxOf2(ask.agentsDir)(w.id)(new Just(run.id))();
                if (ctxE instanceof Left) {
                  return new Left(ctxE.value0);
                }
                if (ctxE instanceof Right) {
                  var recordsE = readLedgerLines(ctxE.value0)();
                  if (recordsE instanceof Left) {
                    return new Left(recordsE.value0);
                  }
                  if (recordsE instanceof Right) {
                    var v = eventsFor(w)(run)(links)(recordsE.value0);
                    if (v instanceof Left) {
                      return new Left(v.value0);
                    }
                    if (v instanceof Right) {
                      var file = runFileOf(ask.ledgerDir)(w.id)(run.id);
                      var read = readRecords(file)();
                      if (read instanceof Left) {
                        return new Left(read.value0);
                      }
                      if (read instanceof Right) {
                        var missing = filter(function(e) {
                          return notElem3(e.key)(map30(function(v1) {
                            return v1.key;
                          })(read.value0));
                        })(v.value0);
                        var writtenE = traverse23(appendIn(file))(missing)();
                        var v1 = sequence5(writtenE);
                        if (v1 instanceof Left) {
                          return new Left(v1.value0);
                        }
                        if (v1 instanceof Right) {
                          return new Right({
                            appended: length(missing),
                            said: map30(function(e) {
                              return "appended " + (kindInLine(e.line) + (" (" + (e.key + (") to adw-" + (w.id + ("-" + (run.id + ".jsonl")))))));
                            })(missing)
                          });
                        }
                        throw new Error("Failed pattern match at ADW.Ledger (line 717, column 21 - line 725, column 28): " + [v1.constructor.name]);
                      }
                      throw new Error("Failed pattern match at ADW.Ledger (line 711, column 17 - line 725, column 28): " + [read.constructor.name]);
                    }
                    throw new Error("Failed pattern match at ADW.Ledger (line 705, column 30 - line 725, column 28): " + [v.constructor.name]);
                  }
                  throw new Error("Failed pattern match at ADW.Ledger (line 703, column 11 - line 725, column 28): " + [recordsE.constructor.name]);
                }
                throw new Error("Failed pattern match at ADW.Ledger (line 699, column 7 - line 725, column 28): " + [ctxE.constructor.name]);
              };
            };
          };
        };
        return function __do() {
          var outs = traverse23(syncOne(ws)(lk))(runs)();
          var v = sequence5(outs);
          if (v instanceof Left) {
            return new Left(v.value0);
          }
          if (v instanceof Right) {
            var now = nowMs();
            var appended = appendIn(workspaceFileOf(ask.ledgerDir)(ws.id))(linksEntry(ws.id)(lk)(now))();
            if (appended instanceof Left) {
              return new Left(appended.value0);
            }
            if (appended instanceof Right && appended.value0) {
              return new Right({
                appended: sum22(map30(function(v1) {
                  return v1.appended;
                })(v.value0)) + 1 | 0,
                said: append111(concat(map30(function(v1) {
                  return v1.said;
                })(v.value0)))(["appended workspace-links to adw-" + (ws.id + ".jsonl")])
              });
            }
            if (appended instanceof Right && !appended.value0) {
              return new Right({
                appended: sum22(map30(function(v1) {
                  return v1.appended;
                })(v.value0)),
                said: concat(map30(function(v1) {
                  return v1.said;
                })(v.value0))
              });
            }
            throw new Error("Failed pattern match at ADW.Ledger (line 692, column 9 - line 695, column 116): " + [appended.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Ledger (line 687, column 5 - line 695, column 116): " + [v.constructor.name]);
        };
      };
    };
  };
  return function __do() {
    var wE = readWorkspace(ask.agentsDir)(ask.workspace)();
    if (wE instanceof Left) {
      return new Left(wE.value0);
    }
    if (wE instanceof Right) {
      var rE = readRelationships(ask.agentsDir)(wE.value0.id)();
      var runsE = function() {
        if (ask.run instanceof Just) {
          return map112(map210(function(x) {
            return [x];
          }))(resolveRun(ask.agentsDir)(wE.value0.id)(new Just(ask.run.value0)))();
        }
        if (ask.run instanceof Nothing) {
          return runsOf(ask.agentsDir)(wE.value0.id)();
        }
        throw new Error("Failed pattern match at ADW.Ledger (line 677, column 16 - line 679, column 45): " + [ask.run.constructor.name]);
      }();
      if (rE instanceof Right && runsE instanceof Right) {
        return withLock(ask.agentsDir + ("/" + (wE.value0.id + "/ledger.lock")))(syncAll(wE.value0)(linksOf(wE.value0)(rE.value0))(runsE.value0))();
      }
      if (rE instanceof Left) {
        return new Left(rE.value0);
      }
      if (runsE instanceof Left) {
        return new Left(runsE.value0);
      }
      throw new Error("Failed pattern match at ADW.Ledger (line 680, column 7 - line 683, column 39): " + [rE.constructor.name, runsE.constructor.name]);
    }
    throw new Error("Failed pattern match at ADW.Ledger (line 673, column 3 - line 683, column 39): " + [wE.constructor.name]);
  };
};

// output/ADW.Flow.Worktree/index.js
var bind112 = /* @__PURE__ */ bind(bindEither);
var show19 = /* @__PURE__ */ show(showInt);
var pure18 = /* @__PURE__ */ pure(applicativeEither);
var map31 = /* @__PURE__ */ map(functorArray);
var elem18 = /* @__PURE__ */ elem2(eqString);
var rootOf = function(root) {
  return function __do() {
    var r = gitIn(root)(["rev-parse", "--show-toplevel"])();
    var $15 = r.code !== 0;
    if ($15) {
      return new Left("`" + (root + "` is not a checkout Git reads"));
    }
    var real = realPath(trim(r.out))();
    return new Right(real);
  };
};
var resolveBase = function(source) {
  return function(given) {
    return function __do() {
      var r = gitIn(source)(["rev-parse", "--verify", "--quiet", given + "^{commit}"])();
      var $16 = r.code !== 0;
      if ($16) {
        return new Left("`" + (given + ("` is not a commit in " + source)));
      }
      var sha = trim(r.out);
      var $17 = isHexOf(40)(sha);
      if ($17) {
        return new Right(sha);
      }
      return new Left("`" + (given + "` does not resolve to one commit"));
    };
  };
};
var encodeWorktree = function(w) {
  return stringify2(enc([{
    k: "v",
    v: jInt(1)
  }, {
    k: "source",
    v: jStr(w.source)
  }, {
    k: "base",
    v: jStr(w.base)
  }, {
    k: "path",
    v: jStr(w.path)
  }, {
    k: "branch",
    v: jStr(w.branch)
  }])) + `
`;
};
var destination = function(source) {
  return function(run) {
    return source + (".adw-" + run);
  };
};
var decodeWorktree = function(text) {
  return bind112(bind112(parse(text))(decObj("the record of the worktree")))(function(o) {
    return bind112(decInt("v")(o))(function(v) {
      return bind112(function() {
        var $18 = v === 1;
        if ($18) {
          return new Right(unit);
        }
        return new Left("the record of the worktree is of version " + (show19(v) + ": this runner reads version 1"));
      }())(function() {
        return bind112(decStr("source")(o))(function(source) {
          return bind112(decStr("base")(o))(function(base) {
            return bind112(decStr("path")(o))(function(path) {
              return bind112(decStr("branch")(o))(function(branch) {
                return bind112(function() {
                  var $19 = isHexOf(40)(base);
                  if ($19) {
                    return new Right(unit);
                  }
                  return new Left("field `base`: not the full id of a commit");
                }())(function() {
                  return bind112(function() {
                    var $20 = startsWith("/")(source) && startsWith("/")(path);
                    if ($20) {
                      return new Right(unit);
                    }
                    return new Left("the source and the worktree are recorded by absolute paths, and these are not");
                  }())(function() {
                    return pure18({
                      source,
                      base,
                      path,
                      branch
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
var commonDir = function(root) {
  return function __do() {
    var r = gitIn(root)(["rev-parse", "--path-format=absolute", "--git-common-dir"])();
    var $21 = r.code !== 0;
    if ($21) {
      return new Left("`" + (root + "` is not a checkout Git reads"));
    }
    var real = realPath(trim(r.out))();
    return new Right(real);
  };
};
var make = function(w) {
  var add = function __do() {
    var beforeE = gitIn(w.source)(["rev-parse", "--verify", "--quiet", "refs/heads/" + w.branch])();
    var commonE = commonDir(w.source)();
    var rE = function() {
      if (commonE instanceof Right) {
        return withLock(commonE.value0 + "/adw-worktree-add.lock")(function __do() {
          var r = gitIn(w.source)(["worktree", "add", "-q", "-b", w.branch, w.path, w.base])();
          return new Right(r);
        })();
      }
      if (commonE instanceof Left) {
        var r = gitIn(w.source)(["worktree", "add", "-q", "-b", w.branch, w.path, w.base])();
        return new Right(r);
      }
      throw new Error("Failed pattern match at ADW.Flow.Worktree (line 160, column 11 - line 164, column 118): " + [commonE.constructor.name]);
    }();
    if (rE instanceof Left) {
      return new Left("another command is adding a worktree to the repository of " + (w.source + ": nothing was made. Start again in a moment."));
    }
    if (rE instanceof Right) {
      if (rE.value0.code !== 0) {
        var afterE = gitIn(w.source)(["rev-parse", "--verify", "--quiet", "refs/heads/" + w.branch])();
        var begun = beforeE.code !== 0 && (afterE.code === 0 && trim(afterE.out) === w.base);
        (function() {
          if (begun) {
            return gitIn(w.source)(["update-ref", "-d", "refs/heads/" + w.branch])();
          }
          return {
            code: 0,
            out: ""
          };
        })();
        return new Left("git could not add the worktree " + (w.path + (" on the branch " + (w.branch + (" at " + (w.base + (" (exit code " + (show19(rE.value0.code) + (function() {
          var $28 = beforeE.code === 0;
          if ($28) {
            return "; a branch of that name is there already";
          }
          return "";
        }() + (")" + function() {
          if (begun) {
            return ". The branch it had begun to make was removed: nothing is left in the repository";
          }
          return "";
        }()))))))))));
      }
      if (otherwise) {
        var real = realPath(w.path)();
        return new Right({
          base: w.base,
          branch: w.branch,
          source: w.source,
          path: real
        });
      }
    }
    throw new Error("Failed pattern match at ADW.Flow.Worktree (line 165, column 5 - line 193, column 43): " + [rE.constructor.name]);
  };
  return function __do() {
    var there = pathExists(w.path)();
    var rootE = rootOf(w.source)();
    if (there) {
      return new Left("the worktree of this run is there already: " + (w.path + " (a run works in a worktree of its own; nothing is overwritten)"));
    }
    if (rootE instanceof Left) {
      return new Left("--repo: " + rootE.value0);
    }
    if (rootE instanceof Right) {
      var $34 = rootE.value0 !== w.source;
      if ($34) {
        return new Left("--repo: the source " + (w.source + (" is not the root of a checkout (its root is " + (rootE.value0 + ")"))));
      }
      return add();
    }
    throw new Error("Failed pattern match at ADW.Flow.Worktree (line 149, column 8 - line 153, column 15): " + [rootE.constructor.name]);
  };
};
var branchName = function(workspace) {
  return function(run) {
    return "adw/" + (workspace + ("-" + run));
  };
};
var blocksOf = function(text) {
  return map31(split(`
`))(filter(function(b) {
    return b !== "";
  })(split(`

`)(text)));
};
var verify = function(run) {
  return function(w) {
    var moved = function(what) {
      return function(recorded) {
        return function(now) {
          return new Left("the path of " + (what + (" is not what was recorded (" + (recorded + ("): it is " + (now + ". A link took its place, or it was moved."))))));
        };
      };
    };
    return function __do() {
      var sourceThere = pathExists(w.source)();
      var pathThere = pathExists(w.path)();
      var sourceReal = function() {
        if (sourceThere) {
          return realPath(w.source)();
        }
        return "";
      }();
      var pathReal = function() {
        if (pathThere) {
          return realPath(w.path)();
        }
        return "";
      }();
      var sourceRootE = rootOf(w.source)();
      var commonE = function() {
        if (pathThere) {
          return commonDir(w.path)();
        }
        return new Left("not there");
      }();
      var sourceCommonE = commonDir(w.source)();
      var listed = gitIn(w.source)(["worktree", "list", "--porcelain"])();
      var onBranch = gitIn(w.path)(["rev-parse", "--abbrev-ref", "HEAD"])();
      var headOf = gitIn(w.path)(["rev-parse", "--verify", "--quiet", "HEAD"])();
      var onBase = gitIn(w.path)(["merge-base", "--is-ancestor", w.base, "HEAD"])();
      var status = gitIn(w.path)(["status", "--porcelain"])();
      var registered = function() {
        var v = find2(function(b) {
          return elem18("worktree " + w.path)(b);
        })(blocksOf(listed.out));
        if (v instanceof Nothing) {
          return false;
        }
        if (v instanceof Just) {
          return elem18("branch refs/heads/" + w.branch)(v.value0);
        }
        throw new Error("Failed pattern match at ADW.Flow.Worktree (line 221, column 18 - line 223, column 58): " + [v.constructor.name]);
      }();
      var head = trim(headOf.out);
      return bind112(function() {
        if (sourceThere) {
          return new Right(unit);
        }
        return new Left("the source checkout " + (w.source + " is not there any more"));
      }())(function() {
        return bind112(function() {
          var $42 = sourceReal === w.source;
          if ($42) {
            return new Right(unit);
          }
          return moved("the source checkout")(w.source)(sourceReal);
        }())(function() {
          return bind112(sourceRootE)(function(sourceRoot) {
            return bind112(function() {
              var $43 = sourceRoot === w.source;
              if ($43) {
                return new Right(unit);
              }
              return new Left("the source checkout " + (w.source + (" is not the root of a checkout any more (its root is " + (sourceRoot + ")"))));
            }())(function() {
              return bind112(function() {
                if (pathThere) {
                  return new Right(unit);
                }
                return new Left("the worktree of this run is not there: " + w.path);
              }())(function() {
                return bind112(function() {
                  var $45 = w.path === destination(w.source)(run);
                  if ($45) {
                    return new Right(unit);
                  }
                  return new Left("the worktree of this run is not where a run's worktree goes (" + (destination(w.source)(run) + ("): " + w.path)));
                }())(function() {
                  return bind112(function() {
                    var $46 = pathReal === w.path;
                    if ($46) {
                      return new Right(unit);
                    }
                    return moved("the worktree")(w.path)(pathReal);
                  }())(function() {
                    return bind112(commonE)(function(common) {
                      return bind112(sourceCommonE)(function(sourceCommon) {
                        return bind112(function() {
                          var $47 = common === sourceCommon;
                          if ($47) {
                            return new Right(unit);
                          }
                          return new Left("`" + (w.path + ("` does not belong to the source " + (w.source + (": its objects and references are in " + (common + (", and those of the source in " + sourceCommon)))))));
                        }())(function() {
                          return bind112(function() {
                            if (registered) {
                              return new Right(unit);
                            }
                            return new Left("the worktree " + (w.path + (" is not registered in " + (w.source + (" on the branch " + (w.branch + ": it was removed, pruned or made by hand. Nothing is dispatched in it."))))));
                          }())(function() {
                            return bind112(function() {
                              var $49 = trim(onBranch.out) === w.branch;
                              if ($49) {
                                return new Right(unit);
                              }
                              return new Left("the worktree " + (w.path + (" is on `" + (trim(onBranch.out) + ("`, not on its branch " + w.branch)))));
                            }())(function() {
                              return bind112(function() {
                                var $50 = headOf.code === 0 && isHexOf(40)(head);
                                if ($50) {
                                  return new Right(unit);
                                }
                                return new Left("the commit the worktree " + (w.path + " is on cannot be read"));
                              }())(function() {
                                return bind112(function() {
                                  var $51 = onBase.code === 0;
                                  if ($51) {
                                    return new Right(unit);
                                  }
                                  return new Left("the worktree " + (w.path + (" is not on the commit it started from (" + (take3(12)(w.base) + "): it was rebased or reset"))));
                                }())(function() {
                                  return new Right({
                                    head,
                                    changed: trim(status.out) !== ""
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
};

// output/ADW.Document/index.js
var elem19 = /* @__PURE__ */ elem2(eqString);
var append112 = /* @__PURE__ */ append(semigroupArray);
var elemIndex2 = /* @__PURE__ */ elemIndex(eqString);
var sort3 = /* @__PURE__ */ sort(ordString);
var nub9 = /* @__PURE__ */ nub(ordString);
var map32 = /* @__PURE__ */ map(functorArray);
var eqMaybe2 = /* @__PURE__ */ eqMaybe(eqString);
var elemIndex1 = /* @__PURE__ */ elemIndex(eqMaybe2);
var bind20 = /* @__PURE__ */ bind(bindEither);
var eq23 = /* @__PURE__ */ eq(eqMaybe2);
var pure19 = /* @__PURE__ */ pure(applicativeEither);
var pure110 = /* @__PURE__ */ pure(applicativeEffect);
var yamlNumber = function(id) {
  var digits = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  var allDigits = function(text) {
    return length3(text) > 0 && length(filter(function(c) {
      return elem19(c)(digits);
    })(split("")(text))) === length(split("")(text));
  };
  var v = split("e")(id);
  if (v.length === 2) {
    return allDigits(v[0]) && allDigits(v[1]);
  }
  var v1 = split("E")(id);
  if (v1.length === 2) {
    return allDigits(v1[0]) && allDigits(v1[1]);
  }
  return allDigits(id);
};
var written = function(id) {
  var $43 = yamlNumber(id);
  if ($43) {
    return '"' + (id + '"');
  }
  return id;
};
var valueAfter = function(key) {
  return function(line) {
    return trim(drop3(length3(key) + 1 | 0)(line));
  };
};
var unquoted = function(text) {
  var n = length3(text);
  var last = take3(1)(drop3(n - 1 | 0)(text));
  var first = take3(1)(text);
  var $44 = n >= 2 && (first === last && (first === '"' || first === "'"));
  if ($44) {
    return take3(n - 2 | 0)(drop3(1)(text));
  }
  return text;
};
var setAt = function(i) {
  return function(line) {
    return function(xs) {
      return append112(take(i)(xs))(append112([line])(drop(i + 1 | 0)(xs)));
    };
  };
};
var keyOf = function(line) {
  var keyChars = split("")("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-");
  var key = takeWhile2(function(c) {
    return elem19(singleton5(c))(keyChars);
  })(line);
  var $45 = key !== "" && take3(1)(drop3(length3(key))(line)) === ":";
  if ($45) {
    return new Just(key);
  }
  return Nothing.value;
};
var isWorkspaceId2 = function(id) {
  return isHexOf(newIdLength)(id) || isLegacyId(id);
};
var insertMany = function(i) {
  return function(lines) {
    return function(xs) {
      return append112(take(i)(xs))(append112(lines)(drop(i)(xs)));
    };
  };
};
var indent = "  ";
var frontmatter = function(lines) {
  var v = uncons(lines);
  if (v instanceof Just && v.value0.head === "---") {
    var v1 = elemIndex2("---")(v.value0.tail);
    if (v1 instanceof Nothing) {
      return new Left("the YAML at the head is opened and never closed: no second line `---`: nothing is stamped and the file is left as it is");
    }
    if (v1 instanceof Just) {
      return new Right({
        front: take(v1.value0)(v.value0.tail),
        rest: drop(v1.value0)(v.value0.tail),
        had: true
      });
    }
    throw new Error("Failed pattern match at ADW.Document (line 117, column 24 - line 119, column 77): " + [v1.constructor.name]);
  }
  return new Right({
    front: [],
    rest: lines,
    had: false
  });
};
var documentsIn = function(paths) {
  var isOne = function(path) {
    var v = checkRepoPath(path);
    if (v instanceof Left) {
      return false;
    }
    if (v instanceof Right) {
      return take3(5)(path) === "docs/" && kindOfPath(path) !== "document";
    }
    throw new Error("Failed pattern match at ADW.Document (line 298, column 16 - line 300, column 75): " + [v.constructor.name]);
  };
  return sort3(nub9(filter(isOne)(paths)));
};
var at = function(xs) {
  return function(i) {
    return fromMaybe("")(index(xs)(i));
  };
};
var withRelated = function(wanted) {
  return function(front) {
    var checkIds = function(there) {
      return function(result) {
        var v = filter(function(x) {
          return !isWorkspaceId2(x);
        })(there);
        if (v.length === 0) {
          return result;
        }
        return new Left("`related_adws` names `" + (joinWith("`, `")(v) + "`, which is not the id of a workspace: nothing is stamped and the file is left as it is"));
      };
    };
    var onOneLine = function(i) {
      return function(value) {
        var closed = trim(value);
        var inner = take3(length3(closed) - 2 | 0)(drop3(1)(closed));
        var there = map32(function($92) {
          return unquoted(trim($92));
        })(filter(function(x) {
          return trim(x) !== "";
        })(split(",")(inner)));
        var missing = filter(function(x) {
          return !elem19(x)(there);
        })(wanted);
        var $56 = !endsWith("]")(closed);
        if ($56) {
          return new Left("the YAML at the head: `related_adws` is a list on one line that is never closed (no `]`): nothing is stamped and the file is left as it is");
        }
        return checkIds(there)(new Right(function() {
          var $57 = length(missing) === 0;
          if ($57) {
            return front;
          }
          return setAt(i)("related_adws: [" + (function() {
            var $58 = trim(inner) === "";
            if ($58) {
              return joinWith(", ")(missing);
            }
            return inner + (", " + joinWith(", ")(missing));
          }() + "]"))(front);
        }()));
      };
    };
    var block = function(indentation) {
      return function(ids) {
        return append112(["related_adws:"])(map32(function(x) {
          return indentation + ("- " + written(x));
        })(ids));
      };
    };
    var asItems = function(i) {
      var isItem = function(line) {
        return take3(2)(trim(line)) === "- ";
      };
      var items = takeWhile(isItem)(drop(i + 1 | 0)(front));
      var there = map32(function(line) {
        return unquoted(trim(drop3(1)(trim(line))));
      })(items);
      var missing = filter(function(x) {
        return !elem19(x)(there);
      })(wanted);
      var indentation = function() {
        var v = uncons(items);
        if (v instanceof Just) {
          return takeWhile2(function(c) {
            return singleton5(c) === " ";
          })(v.value0.head);
        }
        if (v instanceof Nothing) {
          return indent;
        }
        throw new Error("Failed pattern match at ADW.Document (line 256, column 21 - line 258, column 26): " + [v.constructor.name]);
      }();
      return checkIds(there)(new Right(function() {
        var $62 = length(missing) === 0;
        if ($62) {
          return front;
        }
        return insertMany((i + 1 | 0) + length(items) | 0)(map32(function(x) {
          return indentation + ("- " + written(x));
        })(missing))(front);
      }()));
    };
    var v = elemIndex1(new Just("related_adws"))(map32(keyOf)(front));
    if (v instanceof Nothing) {
      var $64 = length(wanted) === 0;
      if ($64) {
        return new Right(front);
      }
      var v1 = elemIndex1(new Just("adw_id"))(map32(keyOf)(front));
      if (v1 instanceof Just) {
        return new Right(insertMany(v1.value0 + 1 | 0)(block(indent)(wanted))(front));
      }
      if (v1 instanceof Nothing) {
        return new Right(append112(block(indent)(wanted))(front));
      }
      throw new Error("Failed pattern match at ADW.Document (line 199, column 10 - line 201, column 54): " + [v1.constructor.name]);
    }
    if (v instanceof Just) {
      var value = valueAfter("related_adws")(at(front)(v.value0));
      var $67 = take3(1)(value) === "[";
      if ($67) {
        return onOneLine(v.value0)(value);
      }
      var $68 = value === "";
      if ($68) {
        return asItems(v.value0);
      }
      return new Left("the YAML at the head: `related_adws` is not a list (it reads `" + (value + ("` on one line, with no `[`): " + "nothing is stamped and the file is left as it is")));
    }
    throw new Error("Failed pattern match at ADW.Document (line 195, column 28 - line 212, column 12): " + [v.constructor.name]);
  };
};
var stamp2 = function(id) {
  return function(related) {
    return function(text) {
      return bind20(function() {
        var $70 = isWorkspaceId2(id);
        if ($70) {
          return new Right(unit);
        }
        return new Left("`" + (id + "` is not the id of a workspace"));
      }())(function() {
        return bind20(function() {
          var $71 = all2(isWorkspaceId2)(related);
          if ($71) {
            return new Right(unit);
          }
          return new Left("among the related workspaces there is one that is not the id of a workspace: nothing is stamped and the file is left as it is");
        }())(function() {
          var nl = function() {
            var $72 = contains(`\r
`)(text);
            if ($72) {
              return `\r
`;
            }
            return `
`;
          }();
          return bind20(frontmatter(split(nl)(text)))(function(parts) {
            var keys = map32(keyOf)(parts.front);
            var idAt = elemIndex1(new Just("adw_id"))(keys);
            var existing = function() {
              if (idAt instanceof Just) {
                return unquoted(valueAfter("adw_id")(at(parts.front)(idAt.value0)));
              }
              if (idAt instanceof Nothing) {
                return "";
              }
              throw new Error("Failed pattern match at ADW.Document (line 152, column 16 - line 154, column 20): " + [idAt.constructor.name]);
            }();
            return bind20(function() {
              var $75 = length(filter(function(k) {
                return eq23(k)(new Just("adw_id"));
              })(keys)) <= 1 && length(filter(function(k) {
                return eq23(k)(new Just("related_adws"));
              })(keys)) <= 1;
              if ($75) {
                return new Right(unit);
              }
              return new Left("the YAML at the head says `adw_id` or `related_adws` more than once: nothing is stamped and the file is left as it is");
            }())(function() {
              return bind20(function() {
                if (idAt instanceof Just && existing === "") {
                  return new Left("the document has an `adw_id` with no value: an origin is named, or there is none (nothing is stamped and the file is left as it is)");
                }
                return new Right(unit);
              }())(function() {
                return bind20(function() {
                  var $78 = existing === "" || isWorkspaceId2(existing);
                  if ($78) {
                    return new Right(unit);
                  }
                  return new Left("the document says its origin is `" + (existing + ("`, which is not the id of a workspace: " + "nothing is stamped and the file is left as it is")));
                }())(function() {
                  var origin = existing === "" || existing === id;
                  var wanted = nub9(function() {
                    if (origin) {
                      return related;
                    }
                    return [id];
                  }());
                  var frontWithId = function() {
                    if (idAt instanceof Nothing) {
                      return append112(["adw_id: " + written(id)])(parts.front);
                    }
                    if (idAt instanceof Just) {
                      return parts.front;
                    }
                    throw new Error("Failed pattern match at ADW.Document (line 175, column 19 - line 177, column 28): " + [idAt.constructor.name]);
                  }();
                  return bind20(withRelated(wanted)(frontWithId))(function(front$prime) {
                    var lines$prime = function() {
                      if (parts.had) {
                        return append112(["---"])(append112(front$prime)(parts.rest));
                      }
                      return append112(["---"])(append112(front$prime)(append112(["---"])(parts.rest)));
                    }();
                    var text$prime = joinWith(nl)(lines$prime);
                    return pure19({
                      text: text$prime,
                      origin,
                      changed: text$prime !== text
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
};
var stampFile = function(ask) {
  var v = checkRepoPath(ask.path);
  if (v instanceof Left) {
    return pure110(new Left(v.value0));
  }
  if (v instanceof Right) {
    return function __do() {
      var root = realPath(ask.repo)();
      var file = ask.repo + ("/" + ask.path);
      var there = pathExists(file)();
      var $85 = !there;
      if ($85) {
        return new Left("`" + (ask.path + ("` is not a document that is there, in " + ask.repo)));
      }
      var real = realPath(file)();
      var $86 = take3(length3(root) + 1 | 0)(real) !== root + "/";
      if ($86) {
        return new Left("`" + (ask.path + ("` is not in the repository: it leads out of " + ask.repo)));
      }
      var text = readText(file)();
      var v1 = stamp2(ask.id)(ask.related)(text);
      if (v1 instanceof Left) {
        return new Left(ask.path + (": " + v1.value0));
      }
      if (v1 instanceof Right) {
        (function() {
          if (v1.value0.changed) {
            return writeAtomic(file)(v1.value0.text)();
          }
          return unit;
        })();
        return new Right({
          path: ask.path,
          kind: kindOfPath(ask.path),
          origin: v1.value0.origin,
          changed: v1.value0.changed
        });
      }
      throw new Error("Failed pattern match at ADW.Document (line 285, column 9 - line 289, column 109): " + [v1.constructor.name]);
    };
  }
  throw new Error("Failed pattern match at ADW.Document (line 271, column 17 - line 289, column 109): " + [v.constructor.name]);
};

// output/ADW.Task.Job/index.js
var append7 = /* @__PURE__ */ append(semigroupArray);
var show20 = /* @__PURE__ */ show(showInt);
var eq15 = /* @__PURE__ */ eq(eqRole);
var pure20 = /* @__PURE__ */ pure(applicativeEffect);
var bind113 = /* @__PURE__ */ bind(bindEither);
var max5 = /* @__PURE__ */ max(ordInt);
var min5 = /* @__PURE__ */ min(ordInt);
var nub10 = /* @__PURE__ */ nub(ordString);
var elem20 = /* @__PURE__ */ elem2(eqString);
var traverse13 = /* @__PURE__ */ traverse(traversableArray)(applicativeEffect);
var map33 = /* @__PURE__ */ map(functorArray);
var when3 = /* @__PURE__ */ when(applicativeEffect);
var unless2 = /* @__PURE__ */ unless(applicativeEffect);
var identity12 = /* @__PURE__ */ identity(categoryFn);
var log4 = /* @__PURE__ */ log3(monadEffectEffect);
var error8 = /* @__PURE__ */ error2(monadEffectEffect);
var stampRun = function(ctx) {
  return function(l) {
    return {
      seq: l.seq,
      at: l.at,
      kind: l.kind,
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
      costSource: l.costSource,
      exitCode: l.exitCode,
      rule: l.rule,
      reason: l.reason,
      by: l.by,
      note: l.note,
      used: l.used,
      counted: l.counted,
      how: l.how,
      resource: l.resource,
      stage: l.stage,
      attempt: l.attempt,
      workspace: ctx.workspace,
      run: ctx.run
    };
  };
};
var stageCommand = function(ctx) {
  return function(a) {
    return function(role) {
      return function(selection) {
        return function(limit) {
          return append7([ctx.exec, ctx.script, selection.provider, "--prompt", a.prompt, "--out", a.out, "--cwd", a.cwd, "--model", selection.model])(append7(["--deadline-ms", show20(a.deadlineMs)])(function() {
            var $54 = selection.provider === "glm";
            if ($54) {
              return append7(["--provider", a.glm])(append7(function() {
                var $55 = eq15(role)(Review.value);
                if ($55) {
                  return ["--review"];
                }
                return [];
              }())(maybe([])(function(l) {
                var $56 = l.n > 0;
                if ($56) {
                  return ["--max-tokens", show20(l.n)];
                }
                return ["--stream-usage"];
              })(limit)));
            }
            return ["--sandbox", sandboxOf(role), "--provider", a.codex];
          }()));
        };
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
  throw new Error("Failed pattern match at ADW.Task.Job (line 450, column 1 - line 450, column 27): " + [v.constructor.name]);
};
var releaseQuotaHold = function(ctx) {
  return function(requestId) {
    return function __do() {
      record(ctx)(16)(function(t) {
        return pure20(new Right(stampRun(ctx)({
          at: blank2.at,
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
          used: blank2.used,
          counted: blank2.counted,
          how: blank2.how,
          resource: blank2.resource,
          workspace: blank2.workspace,
          run: blank2.run,
          stage: blank2.stage,
          attempt: blank2.attempt,
          seq: t.seqOf + 1 | 0,
          kind: "resumed",
          request: requestId,
          by: "adw-task",
          note: "the plan's window of five hours has room again: the hold `quota-window` ends"
        })));
      })();
      return unit;
    };
  };
};
var quotaTimeoutMs = 1e4;
var quotaSettingsPath = function(a) {
  var $58 = a.quotaSettings !== "";
  if ($58) {
    return pure20(a.quotaSettings);
  }
  return function __do() {
    var home = getEnv("HOME")();
    return fromMaybe("")(home) + "/.claude/settings.json";
  };
};
var quotaAddress = "https://api.z.ai/api/monitor/usage/quota/limit";
var limitNotHeld = function(ctx) {
  return function(r) {
    return function(limit) {
      return function(provider) {
        return function(folder) {
          var inFlightOf = function(dir) {
            return function __do() {
              var there = pathExists(dir + "/report.json")();
              var $59 = !there;
              if ($59) {
                return Nothing.value;
              }
              var text = readText(dir + "/report.json")();
              return either($$const(Nothing.value))(Just.create)(bind113(bind113(parse(text))(decObj("usage")))(function(u) {
                return decInt("tokens")(u);
              }));
            };
          };
          if (limit instanceof Just && (provider === "glm" && limit.value0.n > 0)) {
            return function __do() {
              var tE = readLedger(ctx)();
              var reported = inFlightOf(folder)();
              if (tE instanceof Right) {
                var v = findAttempt(tE.value0)(r.id);
                if (v instanceof Just && (v.value0.state === "settled" && (v.value0.reported && (v.value0.exitCode !== 125 && v.value0.tokens > limit.value0.n)))) {
                  return [function() {
                    if (reported instanceof Just && reported.value0 > 0) {
                      return "the job passed its limit of " + (show20(limit.value0.n) + (" tokens by " + (show20(v.value0.tokens - limit.value0.n | 0) + (" and was not stopped: the usage that passed it (" + (show20(reported.value0) + " tokens reported while it ran) came as the job ended, with its answer")))));
                    }
                    return "the limit of tokens in flight did NOT hold: the job reported " + (show20(v.value0.tokens) + (" tokens at its end, " + (show20(v.value0.tokens - limit.value0.n | 0) + (" more than the limit of " + (show20(limit.value0.n) + " \u2014 the provider reported no usage while it ran, so nothing stopped it; it was bounded by its deadline only")))));
                  }()];
                }
                return [];
              }
              return [];
            };
          }
          return pure20([]);
        };
      };
    };
  };
};
var isHeldByQuota = function(ctx) {
  return function __do() {
    var tE = readLedger(ctx)();
    return either($$const(false))(function(t) {
      return maybe(false)(function(h) {
        return h.rule === "quota-window";
      })(t.held);
    })(tE);
  };
};
var inFlightLimit = function(ctx) {
  return function(given) {
    if (given < 0) {
      return pure20(Nothing.value);
    }
    if (otherwise) {
      var unbounded = function() {
        var $71 = given === 0;
        if ($71) {
          return new Just({
            n: 0,
            fromFlag: false
          });
        }
        return new Just({
          n: given,
          fromFlag: true
        });
      }();
      return function __do() {
        var tE = readLedger(ctx)();
        if (tE instanceof Left) {
          return unbounded;
        }
        if (tE instanceof Right) {
          var remaining = tE.value0.tokens - used(tE.value0).tokens | 0;
          var $74 = tE.value0.tokens === unknownTokens;
          if ($74) {
            return unbounded;
          }
          var $75 = given === 0;
          if ($75) {
            return new Just({
              n: max5(1)(remaining),
              fromFlag: false
            });
          }
          return new Just({
            n: min5(given)(max5(1)(remaining)),
            fromFlag: true
          });
        }
        throw new Error("Failed pattern match at ADW.Task.Job (line 427, column 7 - line 435, column 73): " + [tE.constructor.name]);
      };
    }
    throw new Error("Failed pattern match at ADW.Task.Job (line 421, column 1 - line 421, column 80): " + [ctx.constructor.name, given.constructor.name]);
  };
};
var holdForQuota = function(ctx) {
  return function(request) {
    return function(stands) {
      return function(limit) {
        return function __do() {
          record(ctx)(16)(function(t) {
            return pure20(new Right(stamp(ctx)(request)({
              at: blank2.at,
              rkind: blank2.rkind,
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
              note: blank2.note,
              used: blank2.used,
              counted: blank2.counted,
              how: blank2.how,
              resource: blank2.resource,
              workspace: blank2.workspace,
              run: blank2.run,
              stage: blank2.stage,
              attempt: blank2.attempt,
              seq: t.seqOf + 1 | 0,
              kind: "held",
              request: request.id,
              rule: "quota-window",
              reason: stands + (": the launch is held at --quota-limit " + show20(limit)),
              question: "resume the flow when the window has room",
              by: "adw-task"
            })));
          })();
          return unit;
        };
      };
    };
  };
};
var documentsNow = function(repo) {
  var paths = function(out) {
    return filter(function(l) {
      return l !== "";
    })(split(`
`)(out));
  };
  return function __do() {
    var untracked = listUntracked(repo)("docs")();
    var tracked = listTracked(repo)("docs")();
    var $77 = untracked.code !== 0 || tracked.code !== 0;
    if ($77) {
      return new Left("not a repository");
    }
    return new Right(nub10(append7(paths(untracked.out))(paths(tracked.out))));
  };
};
var stampMade = function(ctx) {
  return function(repo) {
    return function(before) {
      var one = function(parents) {
        return function(path) {
          return function __do() {
            var sE = stampFile({
              repo,
              path,
              id: ctx.workspace,
              related: parents
            })();
            if (sE instanceof Left) {
              return new Left("NOT stamped " + sE.value0);
            }
            if (sE instanceof Right) {
              var kept = recordArtifact(ctx.agents)(ctx.workspace)(path)(sE.value0.kind)(sE.value0.origin)();
              if (kept instanceof Left) {
                return new Left("NOT kept as an artifact: " + kept.value0);
              }
              if (kept instanceof Right) {
                return new Right(function() {
                  if (sE.value0.changed) {
                    return "stamped ";
                  }
                  return "already marked, nothing to add: ";
                }() + (path + (" (" + (sE.value0.kind + (")" + function() {
                  if (sE.value0.origin) {
                    return "";
                  }
                  return ": another workspace is its origin, this one is among its related ones";
                }())))));
              }
              throw new Error("Failed pattern match at ADW.Task.Job (line 482, column 13 - line 488, column 20): " + [kept.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Task.Job (line 477, column 5 - line 489, column 12): " + [sE.constructor.name]);
          };
        };
      };
      return function __do() {
        var after = documentsNow(repo)();
        if (before instanceof Right && after instanceof Right) {
          var rE = readRelationships(ctx.agents)(ctx.workspace)();
          if (rE instanceof Left) {
            return ["the documents the job made were not stamped: " + rE.value0];
          }
          if (rE instanceof Right) {
            var paths = documentsIn(filter(function(p) {
              return !elem20(p)(before.value0);
            })(after.value0));
            var marked = traverse13(one(rE.value0.parents))(paths)();
            return concat(map33(either(function(why) {
              return [why];
            })(function(said) {
              return [said];
            }))(marked));
          }
          throw new Error("Failed pattern match at ADW.Task.Job (line 465, column 7 - line 472, column 84): " + [rE.constructor.name]);
        }
        return ["the documents the job made were not looked for: " + (repo + " is not a repository git reads (nothing was stamped)")];
      };
    };
  };
};
var clockUtc = function(at) {
  return take3(8)(drop3(11)(utcStamp(at))) + " UTC";
};
var quotaBefore = function(ctx) {
  return function(request) {
    return function(a) {
      return function(shadow) {
        return function(provider) {
          return function(next) {
            if (a.noQuota) {
              return next(new Right([]));
            }
            if (otherwise) {
              return function __do() {
                var heldByQuota = isHeldByQuota(ctx)();
                var $99 = provider !== "glm";
                if ($99) {
                  when3(heldByQuota)(releaseQuotaHold(ctx)(request.id))();
                  return next(new Right([]))();
                }
                var settings = quotaSettingsPath(a)();
                var there = pathExists(settings)();
                var $100 = !there && a.quotaSettings === "";
                if ($100) {
                  return next(new Right([]))();
                }
                return readQuota(function() {
                  var $101 = a.quotaUrl === "";
                  if ($101) {
                    return quotaAddress;
                  }
                  return a.quotaUrl;
                }())(settings)(quotaTimeoutMs)(function(q) {
                  return function __do() {
                    var now = nowMs();
                    var stands = "the plan's window of five hours is at " + (show20(q.percent) + (" % used; it resets at " + (clockUtc(q.resetAt) + function() {
                      var $102 = q.resetAt > now;
                      if ($102) {
                        return " (in " + (howLong(q.resetAt - now) + ")");
                      }
                      return "";
                    }())));
                    var room = q.ok && q.percent < a.quotaLimit;
                    var $103 = !q.ok;
                    if ($103) {
                      return next(new Right(["the plan's window of five hours was NOT read (" + (q.why + "): the launch is not held by it")]))();
                    }
                    if (room) {
                      when3(heldByQuota)(releaseQuotaHold(ctx)(request.id))();
                      return next(new Right([stands]))();
                    }
                    if (shadow) {
                      return next(new Right([stands + (": the launch WOULD be held (quota-window: --quota-limit " + (show20(a.quotaLimit) + ")"))]))();
                    }
                    var $106 = request.id === "";
                    if ($106) {
                      return next(new Left([stands]))();
                    }
                    unless2(heldByQuota)(holdForQuota(ctx)(request)(stands)(a.quotaLimit))();
                    return next(new Left(["quota-window: " + (stands + (": the launch of `" + (request.id + ("` is held (--quota-limit " + (show20(a.quotaLimit) + ") \u2014 resume the flow when the window has room"))))), "the hold is a record of the ledger; nothing was launched"]))();
                  };
                })();
              };
            }
            throw new Error("Failed pattern match at ADW.Task.Job (line 256, column 1 - line 256, column 131): " + [ctx.constructor.name, request.constructor.name, a.constructor.name, shadow.constructor.name, provider.constructor.name, next.constructor.name]);
          };
        };
      };
    };
  };
};
var withRoom = function(ctx) {
  return function(a) {
    return function(next) {
      return quotaBefore(ctx)({
        id: "",
        kind: "",
        question: "",
        target: "",
        whyBroad: "",
        after: "",
        reason: "",
        scope: "",
        expect: "",
        stop: "",
        checked: "",
        newTool: false,
        estimateMs: 0,
        estimateTokens: 0,
        role: "",
        provider: "",
        model: "",
        note: "",
        stage: "",
        attempt: 0,
        findings: "",
        remaining: "",
        proposal: ""
      })(a)(false)("glm")(function(r) {
        return next(either(identity12)(identity12)(r))(either($$const(false))($$const(true))(r));
      });
    };
  };
};
var check3 = function(a) {
  return bind113(routeOf(a.route))(function(route) {
    return bind113(roleOf(a.role))(function(role) {
      var $107 = a.prompt === "" || a.cwd === "";
      if ($107) {
        return new Left("no --prompt <file> and --cwd <folder>");
      }
      return new Right({
        route,
        role
      });
    });
  });
};
var jobOf = function(ctx) {
  return function(request) {
    return function(a) {
      return function(shadow) {
        return function(after) {
          var finish = function(r) {
            return function __do() {
              log4(joinWith(`
`)(r.said))();
              setExitCode(r.code)();
              return after();
            };
          };
          var decidedWith = function(said) {
            return function(ok) {
              return function(selectionE) {
                if (selectionE instanceof Left) {
                  return finish(function() {
                    var v = refused2(2)(selectionE.value0);
                    return {
                      code: v.code,
                      kind: v.kind,
                      launches: v.launches,
                      said: append7(said)([selectionE.value0, "nothing was written and nothing was launched"])
                    };
                  }());
                }
                if (selectionE instanceof Right) {
                  var r = {
                    after: request.after,
                    attempt: request.attempt,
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
                    stage: request.stage,
                    stop: request.stop,
                    target: request.target,
                    whyBroad: request.whyBroad,
                    kind: "delegate",
                    role: roleName(ok.role),
                    provider: selectionE.value0.provider,
                    model: selectionE.value0.model,
                    note: selectionE.value0.why
                  };
                  return function __do() {
                    var limit = inFlightLimit(ctx)(a.maxTokens)();
                    var limitSaid = function() {
                      if (limit instanceof Just && selectionE.value0.provider === "glm") {
                        if (limit.value0.n > 0) {
                          return "the job is bounded in flight: it ends when its provider reports " + (show20(limit.value0.n) + (" tokens (" + (function() {
                            var $112 = a.maxTokens > 0;
                            if ($112) {
                              return "--max-tokens" + function() {
                                var $113 = limit.value0.n < a.maxTokens;
                                if ($113) {
                                  return ", the smaller of it and what remains of the allowance of the task";
                                }
                                return "";
                              }();
                            }
                            return "what remains of the allowance of tokens of the task, at least 1 \u2014 the default; --max-tokens says another limit, --no-token-limit says none";
                          }() + ") \u2014 the usage of a call is known when the call ends (the raw events of its API), and the call in flight is not in it: a bound, not a hard cap; the job is bounded by its deadline too")));
                        }
                        if (otherwise) {
                          return "no limit of tokens in flight: the task has no allowance of tokens, and none was asked (--max-tokens not given); the stream is asked and its events are named as they come, but no usage is counted in flight \u2014 the job is bounded by its deadline, and what the provider reports at its end is charged";
                        }
                      }
                      if (selectionE.value0.provider === "glm") {
                        return "no limit of tokens in flight: none was asked (--no-token-limit); the provider answers once, at its end, and what it reports then is charged";
                      }
                      return "no limit of tokens in flight for codex: its usage is known at its end only (the job is bounded by its deadline), and what it reports then is charged";
                    }();
                    if (shadow) {
                      var out = dispatch(ctx)(r)(true)(stageCommand(ctx)(a)(ok.role)(selectionE.value0)(limit))();
                      return finish({
                        code: out.code,
                        kind: out.kind,
                        launches: out.launches,
                        said: append7(said)(append7([selectionE.value0.why, limitSaid])(out.said))
                      })();
                    }
                    var takenE = takeAttempt(ctx)(r)();
                    if (takenE instanceof Left) {
                      return finish(function() {
                        var v = refused2(2)(takenE.value0);
                        return {
                          code: v.code,
                          kind: v.kind,
                          launches: v.launches,
                          said: [takenE.value0, "nothing was written and nothing was launched"]
                        };
                      }())();
                    }
                    if (takenE instanceof Right) {
                      var folder = function() {
                        if (a.out === "") {
                          if (takenE.value0.dir instanceof Just) {
                            return takenE.value0.dir.value0 + "/private";
                          }
                          if (takenE.value0.dir instanceof Nothing) {
                            return "";
                          }
                          throw new Error("Failed pattern match at ADW.Task.Job (line 206, column 23 - line 208, column 32): " + [takenE.value0.dir.constructor.name]);
                        }
                        return a.out;
                      }();
                      var $121 = folder === "";
                      if ($121) {
                        return finish(function() {
                          var v = refused2(2)("no --out <new folder>: a job in a task of the old layout needs one (in a run it is kept under the attempt of the job)");
                          return {
                            code: v.code,
                            kind: v.kind,
                            launches: v.launches,
                            said: ["no --out <new folder>: a job in a task of the old layout needs one (in a run it is kept under the attempt of the job)", "nothing was written and nothing was launched"]
                          };
                        }())();
                      }
                      var beforeE = function() {
                        var $122 = ctx.run !== "" && (a.stamp && eq15(ok.role)(Build.value));
                        if ($122) {
                          return documentsNow(a.cwd)();
                        }
                        return new Right([]);
                      }();
                      var out = dispatch(ctx)(takenE.value0.request)(false)(stageCommand(ctx)({
                        route: a.route,
                        role: a.role,
                        prompt: a.prompt,
                        cwd: a.cwd,
                        deadlineMs: a.deadlineMs,
                        quotaDeadlineMs: a.quotaDeadlineMs,
                        nowMs: a.nowMs,
                        codex: a.codex,
                        glm: a.glm,
                        stamp: a.stamp,
                        maxTokens: a.maxTokens,
                        quotaUrl: a.quotaUrl,
                        quotaSettings: a.quotaSettings,
                        quotaLimit: a.quotaLimit,
                        noQuota: a.noQuota,
                        out: folder
                      })(ok.role)(selectionE.value0)(limit))();
                      (function() {
                        var $123 = out.launches === 0;
                        if ($123) {
                          if (takenE.value0.dir instanceof Just) {
                            return releaseAttemptIn(ctx.stages)(takenE.value0.request.stage)(takenE.value0.dir.value0)();
                          }
                          if (takenE.value0.dir instanceof Nothing) {
                            return false;
                          }
                          throw new Error("Failed pattern match at ADW.Task.Job (line 222, column 43 - line 224, column 40): " + [takenE.value0.dir.constructor.name]);
                        }
                        return false;
                      })();
                      var marked = function() {
                        var $126 = out.launches === 1 && (out.code === 0 && (ctx.run !== "" && (a.stamp && eq15(ok.role)(Build.value))));
                        if ($126) {
                          return stampMade(ctx)(a.cwd)(beforeE)();
                        }
                        return [];
                      }();
                      var unheld = limitNotHeld(ctx)(takenE.value0.request)(limit)(selectionE.value0.provider)(folder)();
                      return finish({
                        code: out.code,
                        kind: out.kind,
                        launches: out.launches,
                        said: append7(said)(append7([selectionE.value0.why, limitSaid])(append7(out.said)(append7(marked)(unheld))))
                      })();
                    }
                    throw new Error("Failed pattern match at ADW.Task.Job (line 201, column 9 - line 231, column 105): " + [takenE.constructor.name]);
                  };
                }
                throw new Error("Failed pattern match at ADW.Task.Job (line 161, column 36 - line 231, column 105): " + [selectionE.constructor.name]);
              };
            };
          };
          var decided = function(ok) {
            return function(selectionE) {
              return quotaBefore(ctx)(request)(a)(shadow)(either($$const(""))(function(v) {
                return v.provider;
              })(selectionE))(function(lines) {
                if (lines instanceof Left) {
                  return finish({
                    code: 6,
                    launches: 0,
                    kind: "held",
                    said: lines.value0
                  });
                }
                if (lines instanceof Right) {
                  return decidedWith(lines.value0)(ok)(selectionE);
                }
                throw new Error("Failed pattern match at ADW.Task.Job (line 156, column 17 - line 158, column 53): " + [lines.constructor.name]);
              });
            };
          };
          var clock = function() {
            var $134 = a.nowMs >= 0;
            if ($134) {
              return pure20(a.nowMs);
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
            throw new Error("Failed pattern match at ADW.Task.Job (line 144, column 14 - line 151, column 56): " + [ok.route.constructor.name]);
          };
          var v = check3(a);
          if (v instanceof Left) {
            return function __do() {
              error8("adw-task: " + v.value0)();
              return setExitCode(2)();
            };
          }
          if (v instanceof Right) {
            if (request.id === "") {
              return function __do() {
                error8("adw-task: no --request <id>")();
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
                      stage: request.stage,
                      attempt: request.attempt,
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
                throw new Error("Failed pattern match at ADW.Task.Job (line 109, column 9 - line 130, column 26): " + [tE.constructor.name]);
              };
            }
          }
          throw new Error("Failed pattern match at ADW.Task.Job (line 99, column 36 - line 130, column 26): " + [v.constructor.name]);
        };
      };
    };
  };
};
var job = function(ctx) {
  return function(request) {
    return function(a) {
      return function(shadow) {
        return function(after) {
          return jobOf(ctx)(function() {
            var $145 = ctx.run === "";
            if ($145) {
              return {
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
                provider: request.provider,
                model: request.model,
                note: request.note,
                attempt: request.attempt,
                findings: request.findings,
                remaining: request.remaining,
                proposal: request.proposal,
                stage: ""
              };
            }
            return request;
          }())(a)(shadow)(after);
        };
      };
    };
  };
};

// output/ADW.Task.CLI/index.js
var log5 = /* @__PURE__ */ log3(monadEffectEffect);
var map34 = /* @__PURE__ */ map(functorArray);
var show21 = /* @__PURE__ */ show(showInt);
var pure21 = /* @__PURE__ */ pure(applicativeEffect);
var error9 = /* @__PURE__ */ error2(monadEffectEffect);
var elem21 = /* @__PURE__ */ elem2(eqString);
var append113 = /* @__PURE__ */ append(semigroupArray);
var show110 = /* @__PURE__ */ show(showNumber);
var map113 = /* @__PURE__ */ map(functorMaybe);
var nub11 = /* @__PURE__ */ nub(ordString);
var bind114 = /* @__PURE__ */ bind(bindEither);
var withStage = function(ctx) {
  return function(request) {
    return function(byItself) {
      if (ctx.run === "" || request.stage !== "") {
        return request;
      }
      if (otherwise) {
        return {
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
          provider: request.provider,
          model: request.model,
          note: request.note,
          attempt: request.attempt,
          findings: request.findings,
          remaining: request.remaining,
          proposal: request.proposal,
          stage: byItself
        };
      }
      throw new Error("Failed pattern match at ADW.Task.CLI (line 439, column 1 - line 439, column 49): " + [ctx.constructor.name, request.constructor.name, byItself.constructor.name]);
    };
  };
};
var valueFlags = ["--id", "--agents-dir", "--request", "--kind", "--question", "--target", "--why-broad", "--reason", "--scope", "--expect", "--stop", "--checked", "--after", "--gap", "--estimate-ms", "--estimate-tokens", "--role", "--provider", "--model", "--findings", "--remaining", "--proposal", "--calls", "--time-ms", "--tokens", "--by", "--used", "--note", "--route", "--prompt", "--out", "--cwd", "--deadline-ms", "--quota-deadline-ms", "--now-ms", "--codex", "--glm", "--max-tokens", "--quota-url", "--quota-settings", "--quota-limit", "--input", "--output", "--cached", "--credits-milli", "--run", "--stage", "--ledger-dir"];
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
` + (`  --ledger-dir <folder>  where the committed record of the run goes (default <agents-dir>/ledger);
` + (`  --no-ledger            this command writes nothing there (the next one that writes takes every record).
` + "  Exit: 0 done, 1 the command failed, 2 refused, 3 stopped, 4 denied, 6 held."))))))))))))))))))));
}();
var stageCheck = function(ctx) {
  return function(request) {
    if (ctx.run === "") {
      return new Right(unit);
    }
    if (otherwise) {
      return checkStage(request.stage);
    }
    throw new Error("Failed pattern match at ADW.Task.CLI (line 445, column 1 - line 445, column 51): " + [ctx.constructor.name, request.constructor.name]);
  };
};
var say2 = function(r) {
  return function __do() {
    log5(joinWith(`
`)(map34(function(s) {
      return "- " + s;
    })(r.said)))();
    return log5("exit " + (show21(r.code) + (" (" + (r.kind + ("); launches by this invocation: " + show21(r.launches))))))();
  };
};
var plain = function(ctx) {
  return function(sub) {
    return function(fill) {
      return function __do() {
        var rE = record(ctx)(16)(function(t) {
          return pure21(new Right(fill({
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
            workspace: blank2.workspace,
            run: blank2.run,
            stage: blank2.stage,
            attempt: blank2.attempt,
            seq: t.seqOf + 1 | 0,
            kind: sub
          })));
        })();
        if (rE instanceof Left) {
          error9("adw-task: refused: " + rE.value0)();
          return setExitCode(2)();
        }
        if (rE instanceof Right) {
          log5("record " + (show21(rE.value0.line.seq) + (" (" + (rE.value0.line.kind + ") is on record; nothing was launched"))))();
          return setExitCode(0)();
        }
        throw new Error("Failed pattern match at ADW.Task.CLI (line 342, column 3 - line 348, column 20): " + [rE.constructor.name]);
      };
    };
  };
};
var nameFlags = ["--new-tool", "--json", "--shadow", "--no-stamp", "--no-ledger", "--no-token-limit", "--no-quota"];
var parse3 = function(words$prime) {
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
          var $77 = v.value0.head === "--";
          if ($77) {
            $tco_done = true;
            return new Right({
              flags: p.flags,
              sub: p.sub,
              command: v.value0.tail
            });
          }
          var $78 = elem21(v.value0.head)(valueFlags);
          if ($78) {
            var v1 = uncons(v.value0.tail);
            if (v1 instanceof Just) {
              $tco_var_rest = v1.value0.tail;
              $copy_p = {
                command: p.command,
                sub: p.sub,
                flags: append113(p.flags)([{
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
            throw new Error("Failed pattern match at ADW.Task.CLI (line 193, column 41 - line 195, column 51): " + [v1.constructor.name]);
          }
          var $83 = elem21(v.value0.head)(nameFlags);
          if ($83) {
            $tco_var_rest = v.value0.tail;
            $copy_p = {
              command: p.command,
              sub: p.sub,
              flags: append113(p.flags)([{
                k: v.value0.head,
                v: ""
              }])
            };
            return;
          }
          $tco_done = true;
          return new Left("unknown argument `" + (v.value0.head + "`"));
        }
        throw new Error("Failed pattern match at ADW.Task.CLI (line 189, column 15 - line 197, column 54): " + [v.constructor.name]);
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
  throw new Error("Failed pattern match at ADW.Task.CLI (line 185, column 16 - line 187, column 71): " + [v.constructor.name]);
};
var maybeInt = function(n) {
  var $91 = n === unknownTokens;
  if ($91) {
    return jNull;
  }
  return jInt(n);
};
var linesOfRun = function(ctx) {
  return function(t) {
    if (ctx.run === "") {
      return [];
    }
    if (otherwise) {
      var pad = function($copy_text) {
        var $tco_done = false;
        var $tco_result;
        function $tco_loop(text) {
          var $94 = length3(text) >= 3;
          if ($94) {
            $tco_done = true;
            return text;
          }
          $copy_text = "0" + text;
          return;
        }
        while (!$tco_done) {
          $tco_result = $tco_loop($copy_text);
        }
        return $tco_result;
      };
      var saidAttempt = function(a) {
        return a.request + (" [" + (function() {
          var $95 = a.stage === "";
          if ($95) {
            return "no stage";
          }
          return a.stage + ("/attempt-" + pad(show21(a.attempt)));
        }() + ("] " + (a.state + (function() {
          var $96 = a.provider !== "" && a.provider !== "unknown";
          if ($96) {
            return " " + (a.provider + ("/" + a.model));
          }
          return "";
        }() + function() {
          var $97 = a.state === "settled";
          if ($97) {
            return " (exit " + (show21(a.exitCode) + ")");
          }
          return "";
        }())))));
      };
      return ["workspace " + (ctx.workspace + (", run " + ctx.run)), "attempts (" + (show21(length(t.attempts)) + ("), each with its stage and its number: " + joinWith(", ")(map34(saidAttempt)(t.attempts))))];
    }
    throw new Error("Failed pattern match at ADW.Task.CLI (line 558, column 1 - line 558, column 42): " + [ctx.constructor.name, t.constructor.name]);
  };
};
var groupLines = function(g) {
  return ["  " + (g.role + (", " + (g.provider + (", " + (g.model + (": " + (show21(g.attempts) + (" attempt(s), " + (show21(g.timeMs) + (" ms; tokens charged " + (show21(g.tokensCharged) + (" (reported " + (show21(g.tokensReported) + ("; " + (show21(g.tokensUnknown) + (" attempt(s) not reported, their reservation charged); credits " + (show110(g.creditsKnown) + (" known, " + (show21(g.creditsUnknown) + " unknown")))))))))))))))))))];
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
      var $98 = g.attempts > 0 && g.creditsUnknown === g.attempts;
      if ($98) {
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
        var $100 = p(v.value0.head);
        if ($100) {
          $tco_done = true;
          return new Just(v.value0.head);
        }
        $tco_var_p = p;
        $copy_xs = v.value0.tail;
        return;
      }
      throw new Error("Failed pattern match at ADW.Task.CLI (line 271, column 14 - line 275, column 22): " + [v.constructor.name]);
    }
    while (!$tco_done) {
      $tco_result = $tco_loop($tco_var_p, $copy_xs);
    }
    return $tco_result;
  };
};
var givenOf = function(key) {
  return function(flags) {
    return map113(function(v) {
      return v.v;
    })(first(function(x) {
      return x.k === key;
    })(flags));
  };
};
var f = function(key) {
  return function(fallback) {
    return function(flags) {
      return fromMaybe(fallback)(map113(function(v) {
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
var on3 = function(key) {
  return function(flags) {
    var given = length(filter(function(x) {
      return x.k === key;
    })(flags)) > 0;
    return f(key)("")(flags) !== "" || given;
  };
};
var mirrorOf = function(ctx) {
  return function(sub) {
    return function(flags) {
      if (ctx.run === "") {
        return pure21(unit);
      }
      if (sub === "status" || (sub === "shadow" || sub === "job")) {
        return pure21(unit);
      }
      if (on3("--no-ledger")(flags)) {
        return pure21(unit);
      }
      if (otherwise) {
        return function __do() {
          var out = syncRun({
            ledgerDir: f("ledger-dir")(ctx.agents + "/ledger")(flags),
            agentsDir: ctx.agents,
            workspace: ctx.workspace,
            run: new Just(ctx.run)
          })();
          if (out instanceof Left) {
            var code = exitCodeIs();
            error9("adw-ledger: the record of the run in agents/ledger was not written (" + (out.value0 + ("): run `ledger sync --id " + (ctx.workspace + (" --run " + (ctx.run + "`"))))))();
            var $108 = code === 0;
            if ($108) {
              return setExitCode(2)();
            }
            return unit;
          }
          if (out instanceof Right) {
            if (out.value0.appended > 0) {
              return error9("adw-ledger: " + (show21(out.value0.appended) + " record(s) of this run written to agents/ledger"))();
            }
            if (otherwise) {
              return unit;
            }
          }
          throw new Error("Failed pattern match at ADW.Task.CLI (line 154, column 7 - line 164, column 35): " + [out.constructor.name]);
        };
      }
      throw new Error("Failed pattern match at ADW.Task.CLI (line 145, column 1 - line 145, column 50): " + [ctx.constructor.name, sub.constructor.name, flags.constructor.name]);
    };
  };
};
var requestOf2 = function(flags) {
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
    newTool: on3("--new-tool")(flags),
    estimateMs: fi("estimate-ms")(0)(flags),
    estimateTokens: fi("estimate-tokens")(unknownTokens)(flags),
    role: f("role")("explore")(flags),
    provider: f("provider")("unknown")(flags),
    note: "",
    stage: f("stage")("")(flags),
    attempt: 0,
    model: f("model")("unknown")(flags),
    findings: f("findings")("")(flags),
    remaining: f("remaining")("")(flags),
    proposal: f("proposal")("")(flags)
  };
};
var openedWith = function(ctx) {
  return function(flags) {
    var tokens = fi("tokens")(unknownTokens)(flags);
    var noStage = function() {
      var v = requestOf2([]);
      return {
        after: v.after,
        checked: v.checked,
        estimateMs: v.estimateMs,
        estimateTokens: v.estimateTokens,
        expect: v.expect,
        findings: v.findings,
        id: v.id,
        kind: v.kind,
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
        stage: "",
        attempt: 0
      };
    }();
    var openedNow = function __do() {
      var rE = record(ctx)(1)(function(v) {
        return pure21(new Right(stamp(ctx)(noStage)({
          at: blank2.at,
          request: blank2.request,
          rkind: blank2.rkind,
          question: blank2.question,
          role: blank2.role,
          provider: blank2.provider,
          model: blank2.model,
          cached: blank2.cached,
          credits: blank2.credits,
          costSource: blank2.costSource,
          exitCode: blank2.exitCode,
          rule: blank2.rule,
          reason: blank2.reason,
          note: blank2.note,
          used: blank2.used,
          counted: blank2.counted,
          how: blank2.how,
          resource: blank2.resource,
          workspace: blank2.workspace,
          run: blank2.run,
          stage: blank2.stage,
          attempt: blank2.attempt,
          seq: 0,
          kind: "task-opened",
          calls: fi("calls")(-1 | 0)(flags),
          timeMs: fi("time-ms")(-1 | 0)(flags),
          tokens,
          by: f("by")("")(flags)
        })));
      })();
      if (rE instanceof Left) {
        error9("adw-task: the task was not opened: " + rE.value0)();
        return setExitCode(2)();
      }
      if (rE instanceof Right) {
        log5("the task " + (ctx.id + (function() {
          var $114 = ctx.run !== "";
          if ($114) {
            return " (run " + (ctx.run + ")");
          }
          return "";
        }() + (" is opened: " + (show21(fi("calls")(-1 | 0)(flags)) + (" calls, " + (show21(fi("time-ms")(-1 | 0)(flags)) + (" ms" + function() {
          var $115 = tokens === unknownTokens;
          if ($115) {
            return ", no token allowance (tokens will be unknown unless reported)";
          }
          return ", " + (show21(tokens) + " tokens");
        }()))))))))();
        return setExitCode(0)();
      }
      throw new Error("Failed pattern match at ADW.Task.CLI (line 326, column 5 - line 336, column 22): " + [rE.constructor.name]);
    };
    var resumed = function(t) {
      return function __do() {
        var endedE = runIsEnded(ctx)();
        if (endedE instanceof Left) {
          error9("adw-task: " + endedE.value0)();
          return setExitCode(2)();
        }
        if (endedE instanceof Right && endedE.value0) {
          error9("adw-task: the run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" was ended (a record of its ledger says so): " + ("it is not resumed and nothing is dispatched in it. A new run starts with `run new --id " + (ctx.workspace + "`.")))))))();
          return setExitCode(2)();
        }
        if (endedE instanceof Right && !endedE.value0) {
          record(ctx)(16)(function(t$prime) {
            return pure21(new Right(stamp(ctx)(noStage)({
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
              note: blank2.note,
              used: blank2.used,
              counted: blank2.counted,
              how: blank2.how,
              resource: blank2.resource,
              workspace: blank2.workspace,
              run: blank2.run,
              stage: blank2.stage,
              attempt: blank2.attempt,
              seq: t$prime.seqOf + 1 | 0,
              kind: "resumed",
              by: f("by")("")(flags)
            })));
          })();
          log5("the run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" is resumed: its ledger is kept (" + (show21(length(t.attempts)) + (" request(s), " + (show21(t.extensions) + (" extension(s), " + (function() {
            var $120 = isJust(t.held);
            if ($120) {
              return "HELD";
            }
            return "not held";
          }() + ")"))))))))))();
          return setExitCode(0)();
        }
        throw new Error("Failed pattern match at ADW.Task.CLI (line 303, column 5 - line 321, column 22): " + [endedE.constructor.name]);
      };
    };
    return function __do() {
      var tE = readLedger(ctx)();
      if (tE instanceof Right && (tE.value0.opened && ctx.run !== "")) {
        return resumed(tE.value0)();
      }
      return openedNow();
    };
  };
};
var creditSourcesOf = function(t) {
  return nub11(map34(function(v) {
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
    open: map34(function(a) {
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
var linesOf = function(t) {
  var u = used(t);
  var listed = function(xs) {
    var $124 = length(xs) === 0;
    if ($124) {
      return "none";
    }
    return joinWith(", ")(xs);
  };
  var c = countsOf(t);
  return append113(["the task as its ledger stands it: " + (show21(length(t.attempts)) + (" requests, " + (show21(t.extensions) + (" extension(s), " + function() {
    var $125 = isJust(t.held);
    if ($125) {
      return "HELD";
    }
    return "not held";
  }())))), "allowance: " + (show21(t.calls) + (" calls, " + (show21(t.timeMs) + (" ms" + function() {
    var $126 = t.tokens === unknownTokens;
    if ($126) {
      return ", no token allowance";
    }
    return ", " + (show21(t.tokens) + " tokens");
  }())))), "used (settled and reserved): " + (show21(u.calls) + (" calls, " + (show21(u.timeMs) + (" ms" + function() {
    var $127 = t.tokens === unknownTokens;
    if ($127) {
      return "";
    }
    return ", " + (show21(u.tokens) + " tokens");
  }())))), "open reservations: " + (show21(length(c.open)) + (" (" + (joinWith(", ")(map34(function(a) {
    return a.request + (": " + (show21(a.timeMs) + " ms"));
  })(c.open)) + ")"))), "warned at 80 per cent: " + listed(t.warned), "holds: " + (show21(t.holds) + ("; extensions: " + (show21(t.extensions) + ("; denials: " + show21(length(t.denials)))))), "widened searches (read): " + (show21(c.reads) + ("; delegations: used " + (show21(c.delegations.used) + (", unused " + (show21(c.delegations.unused) + (", unknown " + (show21(c.delegations.unknown) + (", not said " + (show21(c.delegations.unsaid) + ("; tooling exceptions: " + (show21(c.tools) + (", approved " + show21(length(t.approved)))))))))))))), "usage by role, provider and model (mediated requests only; each attempt once):"])(append113(concatMap(groupLines)(usageOf(t)))(append113(["the cost is reported by: " + (listed(creditSourcesOf(t)) + " (the cost of the provider by that source: not a credit of another program)")])(["not observable here: what a worker reads or searches inside its own process; only mediated requests are counted"])));
};
var attemptJson2 = function(a) {
  return enc([{
    k: "request",
    v: jStr(a.request)
  }, {
    k: "kind",
    v: jStr(a.rkind)
  }, {
    k: "stage",
    v: jStr(a.stage)
  }, {
    k: "attempt",
    v: jInt(a.attempt)
  }, {
    k: "state",
    v: jStr(a.state)
  }, {
    k: "role",
    v: jStr(a.role)
  }, {
    k: "provider",
    v: jStr(a.provider)
  }, {
    k: "model",
    v: jStr(a.model)
  }, {
    k: "calls",
    v: jInt(a.calls)
  }, {
    k: "timeMs",
    v: jInt(a.timeMs)
  }, {
    k: "tokens",
    v: function() {
      var $128 = a.tokens === unknownTokens;
      if ($128) {
        return jNull;
      }
      return jInt(a.tokens);
    }()
  }, {
    k: "reservedTokens",
    v: function() {
      var $129 = a.reservedTokens === unknownTokens;
      if ($129) {
        return jNull;
      }
      return jInt(a.reservedTokens);
    }()
  }, {
    k: "cached",
    v: function() {
      var $130 = a.cached === unknownTokens;
      if ($130) {
        return jNull;
      }
      return jInt(a.cached);
    }()
  }, {
    k: "credits",
    v: function() {
      var $131 = a.credits === unknownCredits;
      if ($131) {
        return jNull;
      }
      return jNum(a.credits);
    }()
  }, {
    k: "costSource",
    v: jStr(a.costSource)
  }, {
    k: "exitCode",
    v: jInt(a.exitCode)
  }, {
    k: "reported",
    v: jBool(a.reported)
  }, {
    k: "used",
    v: jStr(a.used)
  }]);
};
var jsonOf = function(ctx) {
  return function(t) {
    var u = used(t);
    var c = countsOf(t);
    return enc([{
      k: "tool",
      v: jStr("adw-task")
    }, {
      k: "schema",
      v: jInt(1)
    }, {
      k: "workspace",
      v: jStr(ctx.workspace)
    }, {
      k: "run",
      v: jStr(ctx.run)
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
          var $132 = t.tokens === unknownTokens;
          if ($132) {
            return unknownTokens;
          }
          return u.tokens;
        }())
      }])
    }, {
      k: "openReservations",
      v: jArr(map34(function(a) {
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
      v: jArr(map34(jStr)(t.warned))
    }, {
      k: "held",
      v: function() {
        if (t.held instanceof Nothing) {
          return jNull;
        }
        if (t.held instanceof Just) {
          return enc(append113([{
            k: "request",
            v: jStr(t.held.value0.request)
          }, {
            k: "rule",
            v: jStr(t.held.value0.rule)
          }, {
            k: "reason",
            v: jStr(t.held.value0.reason)
          }])(function() {
            var $134 = t.held.value0.gap === "";
            if ($134) {
              return [];
            }
            return [{
              k: "gap",
              v: jStr(t.held.value0.gap)
            }];
          }()));
        }
        throw new Error("Failed pattern match at ADW.Task.CLI (line 610, column 21 - line 616, column 12): " + [t.held.constructor.name]);
      }()
    }, {
      k: "holds",
      v: jInt(t.holds)
    }, {
      k: "extensions",
      v: jInt(t.extensions)
    }, {
      k: "denials",
      v: jArr(map34(function(d) {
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
      v: jArr(map34(function(x) {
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
      v: jArr(map34(groupJson)(usageOf(t)))
    }, {
      k: "attempts",
      v: jArr(map34(attemptJson2)(t.attempts))
    }, {
      k: "reportsNotCounted",
      v: jInt(t.reportsNotCounted)
    }, {
      k: "creditSources",
      v: jArr(map34(jStr)(creditSourcesOf(t)))
    }, {
      k: "creditNote",
      v: jStr("the cost of the provider as each source reports it: not a credit of another program")
    }, {
      k: "coverage",
      v: jStr("mediated requests only: what a worker reads or searches inside its own process is not observable")
    }]);
  };
};
var status = function(ctx) {
  return function(flags) {
    return function __do() {
      var tE = readLedger(ctx)();
      if (tE instanceof Left) {
        error9("adw-task: the ledger cannot be read: " + tE.value0)();
        return setExitCode(2)();
      }
      if (tE instanceof Right) {
        if (!tE.value0.opened) {
          error9("adw-task: the ledger cannot be read: the task is not opened (task open --calls <n> --time-ms <n>)")();
          return setExitCode(2)();
        }
        if (otherwise) {
          (function() {
            var $138 = on3("--json")(flags);
            if ($138) {
              return log5(stringify2(jsonOf(ctx)(tE.value0)))();
            }
            return log5(joinWith(`
`)(append113(linesOfRun(ctx)(tE.value0))(linesOf(tE.value0))))();
          })();
          return setExitCode(0)();
        }
      }
      throw new Error("Failed pattern match at ADW.Task.CLI (line 353, column 3 - line 364, column 24): " + [tE.constructor.name]);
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
      return new Left("--credits-milli needs a whole number from 0 to " + (show21(amountLimit) + (", not `" + (v.value0 + "`"))));
    }
    throw new Error("Failed pattern match at ADW.Task.CLI (line 261, column 17 - line 263, column 121): " + [v1.constructor.name]);
  }
  throw new Error("Failed pattern match at ADW.Task.CLI (line 259, column 22 - line 263, column 121): " + [v.constructor.name]);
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
              return new Left(v.value0.head + (" needs a whole number from 0 to " + (show21(amountLimit) + (", not `" + (v1.value0 + "`")))));
            }
            throw new Error("Failed pattern match at ADW.Task.CLI (line 220, column 21 - line 222, column 118): " + [v2.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Task.CLI (line 218, column 28 - line 222, column 118): " + [v1.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Task.CLI (line 216, column 13 - line 222, column 118): " + [v.constructor.name]);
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
        var asked = requestOf2(flags);
        var request = withStage(ctx)(asked)(asked.kind);
        var $154 = f("request")("")(flags) === "";
        if ($154) {
          return function __do() {
            error9("adw-task: no --request <id>")();
            return setExitCode(2)();
          };
        }
        var $155 = !elem21(request.kind)(requestKinds);
        if ($155) {
          return function __do() {
            error9("adw-task: --kind is one of " + joinWith(", ")(requestKinds))();
            return setExitCode(2)();
          };
        }
        var v = wholeFlags(flags)(["--estimate-ms", "--estimate-tokens", "--cached"]);
        if (v instanceof Left) {
          return function __do() {
            error9("adw-task: " + v.value0)();
            return setExitCode(2)();
          };
        }
        if (v instanceof Right) {
          var v1 = stageCheck(ctx)(request);
          if (v1 instanceof Left) {
            return function __do() {
              error9("adw-task: " + v1.value0)();
              return setExitCode(2)();
            };
          }
          if (v1 instanceof Right) {
            return function __do() {
              var r = dispatch(ctx)(request)(shadow)(command)();
              say2(r)();
              return setExitCode(r.code)();
            };
          }
          throw new Error("Failed pattern match at ADW.Task.CLI (line 428, column 16 - line 435, column 27): " + [v1.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Task.CLI (line 424, column 8 - line 435, column 27): " + [v.constructor.name]);
      };
    };
  };
};
var job2 = function(ctx) {
  return function(flags) {
    return function(shadow) {
      return function(after) {
        var request = function() {
          var v = requestOf2(flags);
          return {
            after: v.after,
            attempt: v.attempt,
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
            kind: "delegate",
            stage: f("stage")(f("role")("")(flags))(flags)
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
          glm: f("glm")("claude")(flags),
          stamp: !on3("--no-stamp")(flags),
          maxTokens: function() {
            var $162 = on3("--no-token-limit")(flags);
            if ($162) {
              return -1 | 0;
            }
            return fi("max-tokens")(0)(flags);
          }(),
          quotaUrl: f("quota-url")("")(flags),
          quotaSettings: f("quota-settings")("")(flags),
          quotaLimit: fi("quota-limit")(90)(flags),
          noQuota: on3("--no-quota")(flags)
        };
        var $163 = f("request")("")(flags) === "";
        if ($163) {
          return function __do() {
            error9("adw-task: no --request <id>")();
            return setExitCode(2)();
          };
        }
        var v = wholeFlags(flags)(["--estimate-ms", "--estimate-tokens", "--deadline-ms", "--quota-deadline-ms", "--max-tokens", "--quota-limit"]);
        if (v instanceof Left) {
          return function __do() {
            error9("adw-task: " + v.value0)();
            return setExitCode(2)();
          };
        }
        if (v instanceof Right) {
          var $166 = f("now-ms")("")(flags) !== "" && a.nowMs < 0;
          if ($166) {
            return function __do() {
              error9("adw-task: --now-ms needs a number of 0 or more (milliseconds since the epoch), not `" + (f("now-ms")("")(flags) + "`"))();
              return setExitCode(2)();
            };
          }
          var v1 = stageCheck(ctx)(request);
          if (v1 instanceof Left) {
            return function __do() {
              error9("adw-task: " + v1.value0)();
              return setExitCode(2)();
            };
          }
          if (v1 instanceof Right) {
            return job(ctx)(request)(a)(shadow)(after);
          }
          throw new Error("Failed pattern match at ADW.Task.CLI (line 406, column 12 - line 410, column 54): " + [v1.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Task.CLI (line 398, column 8 - line 410, column 54): " + [v.constructor.name]);
      };
    };
  };
};
var opened = function(ctx) {
  return function(flags) {
    var v = wholeFlags(flags)(["--calls", "--time-ms", "--tokens"]);
    if (v instanceof Left) {
      return function __do() {
        error9("adw-task: " + v.value0)();
        return setExitCode(2)();
      };
    }
    if (v instanceof Right) {
      return openedWith(ctx)(flags);
    }
    throw new Error("Failed pattern match at ADW.Task.CLI (line 280, column 20 - line 284, column 34): " + [v.constructor.name]);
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
          return new Left(key + (" needs a whole number from 0 to " + (show21(amountLimit) + (", not `" + (v.value0 + "`")))));
        }
        throw new Error("Failed pattern match at ADW.Task.CLI (line 254, column 17 - line 256, column 113): " + [v1.constructor.name]);
      }
      throw new Error("Failed pattern match at ADW.Task.CLI (line 250, column 29 - line 256, column 113): " + [v.constructor.name]);
    };
  };
};
var reportOf = function(flags) {
  return bind114(amount("--input")(true)(flags))(function(input) {
    return bind114(amount("--output")(true)(flags))(function(output) {
      return bind114(amount("--cached")(false)(flags))(function(cached) {
        return bind114(milliCredits(flags))(function(milli) {
          var total = input + output | 0;
          return new Right(function(b) {
            return {
              at: b.at,
              attempt: b.attempt,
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
              run: b.run,
              seq: b.seq,
              stage: b.stage,
              timeMs: b.timeMs,
              used: b.used,
              workspace: b.workspace,
              request: f("request")("")(flags),
              tokens: total,
              cached,
              credits: milli,
              counted: true,
              how: "reported",
              by: f("by")("")(flags),
              note: "input " + (show21(input) + (" + output " + show21(output)))
            };
          });
        });
      });
    });
  });
};
var task = function(words$prime) {
  var commandOf = function(ctx) {
    return function(sub) {
      return function(flags) {
        return function(command) {
          if (sub === "open") {
            return opened(ctx)(flags);
          }
          if (sub === "job") {
            return job2(ctx)(flags)(on3("--shadow")(flags))(function() {
              var $180 = on3("--shadow")(flags);
              if ($180) {
                return pure21(unit);
              }
              return mirrorOf(ctx)("job-ended")(flags);
            }());
          }
          if (sub === "ask") {
            return ask2(ctx)(flags)(command)(false);
          }
          if (sub === "shadow") {
            return ask2(ctx)(flags)(command)(true);
          }
          if (sub === "status") {
            return status(ctx)(flags);
          }
          if (sub === "extend") {
            var v = wholeFlags(flags)(["--calls", "--time-ms", "--tokens"]);
            if (v instanceof Left) {
              return function __do() {
                error9("adw-task: " + v.value0)();
                return setExitCode(2)();
              };
            }
            if (v instanceof Right) {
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
                  workspace: b.workspace,
                  run: b.run,
                  stage: b.stage,
                  attempt: b.attempt,
                  by: f("by")("")(flags),
                  calls: fi("calls")(0)(flags),
                  timeMs: fi("time-ms")(0)(flags),
                  tokens: fi("tokens")(0)(flags),
                  reason: f("reason")("")(flags)
                };
              });
            }
            throw new Error("Failed pattern match at ADW.Task.CLI (line 114, column 19 - line 120, column 166): " + [v.constructor.name]);
          }
          if (sub === "approve") {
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
                workspace: b.workspace,
                run: b.run,
                stage: b.stage,
                attempt: b.attempt,
                request: f("request")("")(flags),
                note: f("gap")("")(flags),
                by: f("by")("")(flags)
              };
            });
          }
          if (sub === "outcome") {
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
                workspace: b.workspace,
                run: b.run,
                stage: b.stage,
                attempt: b.attempt,
                request: f("request")("")(flags),
                used: f("used")("")(flags),
                note: f("note")("")(flags)
              };
            });
          }
          if (sub === "report") {
            var v = reportOf(flags);
            if (v instanceof Left) {
              return function __do() {
                error9("adw-task: " + v.value0)();
                return setExitCode(2)();
              };
            }
            if (v instanceof Right) {
              var $186 = f("request")("")(flags) === "";
              if ($186) {
                return function __do() {
                  error9("adw-task: no --request <id>")();
                  return setExitCode(2)();
                };
              }
              return plain(ctx)("reported")(v.value0);
            }
            throw new Error("Failed pattern match at ADW.Task.CLI (line 123, column 19 - line 131, column 41): " + [v.constructor.name]);
          }
          if (sub === "reconcile") {
            return function __do() {
              var r = settleAbandoned(ctx)(f("request")("")(flags))();
              say2(r)();
              return setExitCode(r.code)();
            };
          }
          return function __do() {
            error9("adw-task: unknown task command `" + (sub + "`"))();
            return setExitCode(2)();
          };
        };
      };
    };
  };
  var v = parse3(words$prime);
  if (v instanceof Left) {
    return function __do() {
      error9("adw-task: " + v.value0)();
      error9(usage)();
      return setExitCode(2)();
    };
  }
  if (v instanceof Right) {
    if (v.value0.sub === "") {
      return function __do() {
        error9(usage)();
        return setExitCode(2)();
      };
    }
    if (f("id")("")(v.value0.flags) === "") {
      return function __do() {
        error9("adw-task: no --id <workspace id>")();
        return setExitCode(2)();
      };
    }
    if (otherwise) {
      return function __do() {
        var ctxE = ctxOf2(f("agents-dir")("agents")(v.value0.flags))(f("id")("")(v.value0.flags))(givenOrNothing(f("run")("")(v.value0.flags)))();
        if (ctxE instanceof Left) {
          error9("adw-task: " + ctxE.value0)();
          return setExitCode(2)();
        }
        if (ctxE instanceof Right) {
          var endedE = function() {
            var $192 = ctxE.value0.run === "" || v.value0.sub === "status";
            if ($192) {
              return new Right(false);
            }
            return runIsEnded(ctxE.value0)();
          }();
          if (endedE instanceof Left) {
            error9("adw-task: " + endedE.value0)();
            return setExitCode(2)();
          }
          if (endedE instanceof Right && endedE.value0) {
            error9("adw-task: the run " + (ctxE.value0.run + (" of the workspace " + (ctxE.value0.workspace + (" was ended (a record of its ledger says so): " + ("nothing is written in it and nothing is dispatched in it. A new run starts with `run new --id " + (ctxE.value0.workspace + "`.")))))))();
            return setExitCode(2)();
          }
          if (endedE instanceof Right && !endedE.value0) {
            commandOf(ctxE.value0)(v.value0.sub)(v.value0.flags)(v.value0.command)();
            return mirrorOf(ctxE.value0)(v.value0.sub)(v.value0.flags)();
          }
          throw new Error("Failed pattern match at ADW.Task.CLI (line 94, column 13 - line 106, column 43): " + [endedE.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Task.CLI (line 86, column 9 - line 106, column 43): " + [ctxE.constructor.name]);
      };
    }
  }
  throw new Error("Failed pattern match at ADW.Task.CLI (line 69, column 15 - line 106, column 43): " + [v.constructor.name]);
};

// output/Effect.Unsafe/foreign.js
var unsafePerformEffect = function(f) {
  return f();
};
// output/ADW.Flow.CLI/index.js
var append114 = /* @__PURE__ */ append(semigroupArray);
var show24 = /* @__PURE__ */ show(showInt);
var map35 = /* @__PURE__ */ map(functorArray);
var nub12 = /* @__PURE__ */ nub(ordString);
var show111 = /* @__PURE__ */ show(showNumber);
var pure22 = /* @__PURE__ */ pure(applicativeEffect);
var eq5 = /* @__PURE__ */ eq(/* @__PURE__ */ eqMaybe(eqString));
var elem22 = /* @__PURE__ */ elem2(eqString);
var max6 = /* @__PURE__ */ max(ordInt);
var bind115 = /* @__PURE__ */ bind(bindEither);
var map114 = /* @__PURE__ */ map(functorEffect);
var mod4 = /* @__PURE__ */ mod(euclideanRingInt);
var div5 = /* @__PURE__ */ div(euclideanRingInt);
var add3 = /* @__PURE__ */ add(semiringInt);
var traverse14 = /* @__PURE__ */ traverse(traversableArray);
var traverse15 = /* @__PURE__ */ traverse14(applicativeEither);
var log6 = /* @__PURE__ */ log3(monadEffectEffect);
var error10 = /* @__PURE__ */ error2(monadEffectEffect);
var pure111 = /* @__PURE__ */ pure(applicativeEither);
var map211 = /* @__PURE__ */ map(functorMaybe);
var identity13 = /* @__PURE__ */ identity(categoryFn);
var traverse24 = /* @__PURE__ */ traverse14(applicativeEffect);
var sequence6 = /* @__PURE__ */ sequence(traversableArray)(applicativeEffect);
var eq32 = /* @__PURE__ */ eq(eqPhase);
var writeInstruction = "Write the documentation the impact names: change the manuals, pages and indexes it names as it says, and write the ADR proposed as a proposal in the form of the ADRs of this repository, under `docs/adrs/`, with the next free number. Change nothing that is not a document: no code, no test, no configuration.";
var worktreeFile = function(ctx) {
  return runDir(ctx.agents)(ctx.workspace)(ctx.run) + "/worktree.json";
};
var wordsOf = function(text) {
  return filter(function(w) {
    return w !== "";
  })(split(" ")(text));
};
var verdictText = function(v) {
  return joinWith(`
`)(append114(["score " + show24(v.score)])(append114(map35(function(c) {
    return function() {
      if (c.met) {
        return "MET ";
      }
      return "NOT MET ";
    }() + (c.id + (": " + c.evidence));
  })(v.criteria))(map35(function(x) {
    return "finding " + (x.id + (" (" + (x.severity + (", " + (x.criterion + (", " + (x.location + ("): " + (x.what + (" \u2014 evidence: " + x.evidence))))))))));
  })(v.findings))));
};
var valueFlags2 = /* @__PURE__ */ append114(["--agents-dir", "--ledger-dir", "--id", "--run", "--recipe", "--input", "--spec", "--base", "--baseline", "--repo", "--route", "--issue", "--by", "--calls", "--time-ms", "--tokens", "--estimate-ms", "--estimate-tokens", "--deadline-ms", "--quota-deadline-ms", "--max-tokens", "--quota-url", "--quota-settings", "--quota-limit", "--now-ms", "--codex", "--glm", "--criterion", "--final-estimate-ms", "--heavy-lock-dir"])(/* @__PURE__ */ append114(/* @__PURE__ */ map35(function(n) {
  return "--check-" + n;
})(/* @__PURE__ */ nub12(/* @__PURE__ */ concatMap(checkNames)(recipes))))(["--check-build", "--check-final", "--check-docs"]));
var usageOf3 = function(a) {
  return function() {
    var $163 = a.tokens < 0;
    if ($163) {
      return "tokens unknown";
    }
    var $164 = a.state !== "settled";
    if ($164) {
      return show24(a.tokens) + " tokens reserved";
    }
    var $165 = !a.reported;
    if ($165) {
      return show24(a.tokens) + " tokens (not reported: the estimate is charged)";
    }
    return show24(a.tokens) + " tokens";
  }() + (", " + function() {
    var $166 = a.state !== "settled";
    if ($166) {
      return "cost pending";
    }
    var $167 = a.credits < 0;
    if ($167) {
      return "cost unknown";
    }
    return "cost " + show111(a.credits);
  }());
};
var usage2 = /* @__PURE__ */ function() {
  return `usage: bun adws/engine/bundle/adw-gate.js flow <recipes|preview|start|resume|status> [options]
` + (`  Workflows of typed steps, opt-in (RFC-056, checkpoint 6). A run works in a worktree of its own.
` + (`    recipes                               the recipes, and their steps
` + (`    preview   [--recipe <name>] [the scope: --input --spec --issue --check-<name> "<command>" --base --repo]
` + (`    preview   --id <workspace> [--run <run>] --shadow    what would be decided for each step left; nothing runs
` + (`    start     the scope, --route codex-first|glm-auto, and for a new run --calls <n> --time-ms <n> [--tokens <n>]
` + (`              [--id <workspace>] (a new one when not given) [--run <run>] [--by <who>]
` + (`    resume    --id <workspace> [--run <run>] [--retry]   go on where the run stands; --retry tries a failed step once more
` + (`    status    [--id <workspace>] [--run <run>] [--json]   read only
` + (`  --graded             the bounded loop of build, verify, review and correct (RFC-056 \xA73 and \xA74): needs
` + (`                       --criterion "<id>: <the criterion>" (one or more) and --check-final "<command>"
` + (`  --check-build "<command>"   (graded, optional) a command of the OPERATOR, run in the worktree after the fix and after
` + (`                       each correction, BEFORE the round pins its candidate: a file that is built and committed is
` + (`                       rebuilt by it (no build of a model has a shell). Its failure goes to the correction, told by
` + (`                       what it printed; twice in a row the loop is BLOCKED (build-failed-twice)
` + (`  --repo <folder>      the source checkout the worktree is made from (default: this folder; it is read, never written)
` + (`  --base <rev>         the commit the worktree starts from (default HEAD): a full id, a short id, a branch
` + (`  --baseline <file>    the failing tests of the baseline of main, one name by line, as the test command names
` + (`                       them: the same check, run once on origin/main. A graded run keeps the file in its record;
` + (`                       a check that failed and whose failures are ALL in it is verified, by name; a failure
` + (`                       that main has not blocks. Without it a failed check fails (2026-12-17)
` + (`  --max-tokens <n>     the limit of tokens in flight of a job of GLM: the CLI is asked for its stream
` + (`                       with the raw events of its API, and the job is told to end when the usage its
` + (`                       calls report reaches n (capped at what remains of the allowance of the task).
` + (`                       The call in flight is not in it: a bound, not a hard cap. Give it again at a resume
` + (`                       Without it (the default) the stream is asked and the job ends at what remains of
` + (`                       the allowance of tokens of the task; a task without one has no limit
` + (`  --no-token-limit     says that no limit is asked and no stream either: the CLI of GLM answers once,
` + (`                       at its end
` + (`  --quota-limit <pct>  before a job of GLM is launched, the window of five hours of the plan is read (docs/glm-usage.md,
` + (`                       section 10.2: one request that calls no model) and said; at this percentage used or more (90 by
` + (`                       default) the launch is HELD (quota-window) until a resume finds room. --quota-url <url> and
` + (`                       --quota-settings <file> say where it is read and where the key of the plan is
` + (`                       (~/.claude/settings.json); --no-quota reads nothing
` + (`  --docs               after the steps, the documentation of what the run changed: an impact is read, the
` + (`                       documentation is written, and only documents may differ from the verified candidate;
` + (`                       needs --check-docs "<command>" (its validation, once)
` + "  Exit: 0 done, 1 a step failed, 2 refused, 3 stopped, 4 denied by the task controls, 6 held."))))))))))))))))))))))))))))))))))));
}();
var testStopIn = function(name) {
  return function(kind) {
    return function __do() {
      var hooks = getEnv("ADW_TEST_HOOKS")();
      var after = getEnv(name)();
      return eq5(hooks)(new Just("1")) && eq5(after)(new Just(kind));
    };
  };
};
var testStopBefore = /* @__PURE__ */ testStopIn("ADW_TEST_STOP_BEFORE");
var testStop = /* @__PURE__ */ testStopIn("ADW_TEST_STOP_AFTER");
var takeFlags = /* @__PURE__ */ function() {
  var go = function($copy_g) {
    return function($copy_rest) {
      var $tco_var_g = $copy_g;
      var $tco_done = false;
      var $tco_result;
      function $tco_loop(g, rest) {
        var v = uncons(rest);
        if (v instanceof Nothing) {
          $tco_done = true;
          return g;
        }
        if (v instanceof Just) {
          var v1 = uncons(v.value0.tail);
          if (v1 instanceof Just && elem22(v.value0.head)(valueFlags2)) {
            $tco_var_g = {
              shadow: g.shadow,
              retry: g.retry,
              graded: g.graded,
              docs: g.docs,
              noTokenLimit: g.noTokenLimit,
              noQuota: g.noQuota,
              words: append114(g.words)([v.value0.head, v1.value0.head])
            };
            $copy_rest = v1.value0.tail;
            return;
          }
          var $173 = v.value0.head === "--shadow";
          if ($173) {
            $tco_var_g = {
              words: g.words,
              retry: g.retry,
              graded: g.graded,
              docs: g.docs,
              noTokenLimit: g.noTokenLimit,
              noQuota: g.noQuota,
              shadow: true
            };
            $copy_rest = v.value0.tail;
            return;
          }
          var $174 = v.value0.head === "--retry";
          if ($174) {
            $tco_var_g = {
              words: g.words,
              shadow: g.shadow,
              graded: g.graded,
              docs: g.docs,
              noTokenLimit: g.noTokenLimit,
              noQuota: g.noQuota,
              retry: true
            };
            $copy_rest = v.value0.tail;
            return;
          }
          var $175 = v.value0.head === "--graded";
          if ($175) {
            $tco_var_g = {
              words: g.words,
              shadow: g.shadow,
              retry: g.retry,
              docs: g.docs,
              noTokenLimit: g.noTokenLimit,
              noQuota: g.noQuota,
              graded: true
            };
            $copy_rest = v.value0.tail;
            return;
          }
          var $176 = v.value0.head === "--docs";
          if ($176) {
            $tco_var_g = {
              words: g.words,
              shadow: g.shadow,
              retry: g.retry,
              graded: g.graded,
              noTokenLimit: g.noTokenLimit,
              noQuota: g.noQuota,
              docs: true
            };
            $copy_rest = v.value0.tail;
            return;
          }
          var $177 = v.value0.head === "--no-token-limit";
          if ($177) {
            $tco_var_g = {
              words: g.words,
              shadow: g.shadow,
              retry: g.retry,
              graded: g.graded,
              docs: g.docs,
              noQuota: g.noQuota,
              noTokenLimit: true
            };
            $copy_rest = v.value0.tail;
            return;
          }
          var $178 = v.value0.head === "--no-quota";
          if ($178) {
            $tco_var_g = {
              words: g.words,
              shadow: g.shadow,
              retry: g.retry,
              graded: g.graded,
              docs: g.docs,
              noTokenLimit: g.noTokenLimit,
              noQuota: true
            };
            $copy_rest = v.value0.tail;
            return;
          }
          $tco_var_g = {
            shadow: g.shadow,
            retry: g.retry,
            graded: g.graded,
            docs: g.docs,
            noTokenLimit: g.noTokenLimit,
            noQuota: g.noQuota,
            words: append114(g.words)([v.value0.head])
          };
          $copy_rest = v.value0.tail;
          return;
        }
        throw new Error("Failed pattern match at ADW.Flow.CLI (line 162, column 15 - line 174, column 55): " + [v.constructor.name]);
      }
      while (!$tco_done) {
        $tco_result = $tco_loop($tco_var_g, $copy_rest);
      }
      return $tco_result;
    };
  };
  return go({
    words: [],
    shadow: false,
    retry: false,
    graded: false,
    docs: false,
    noTokenLimit: false,
    noQuota: false
  });
}();
var tailOf = function(file) {
  var ls = function(text) {
    return filter(function(x) {
      return x !== "";
    })(split(`
`)(text));
  };
  return function __do() {
    var there = pathExists(file)();
    var $182 = !there;
    if ($182) {
      return "(the check left no output)";
    }
    var text = readText(file)();
    return joinWith(`
`)(drop(max6(0)(length(ls(text)) - 60 | 0))(ls(text)));
  };
};
var seedOf = function(worktree) {
  return function(index) {
    var resolve = function(given) {
      var $183 = startsWith("/")(given);
      if ($183) {
        return given;
      }
      return worktree + ("/" + given);
    };
    return function __do() {
      var whereE = gitIn(worktree)(["rev-parse", "--git-path", "index"])();
      var $184 = whereE.code !== 0;
      if ($184) {
        return new Left("the index of the worktree " + (worktree + " cannot be found"));
      }
      var real = resolve(trim(whereE.out));
      var there = pathExists(real)();
      if (there) {
        copyFile(real)(index)();
        return new Right(unit);
      }
      var r = gitWithIndex(worktree)(index)(["read-tree", "HEAD"])();
      var $186 = r.code === 0;
      if ($186) {
        return new Right(unit);
      }
      return new Left("the tree of HEAD cannot be read in the worktree " + worktree);
    };
  };
};
var scoresText = function(l) {
  var $187 = length(l.scores) === 0;
  if ($187) {
    return "none yet";
  }
  return joinWith(", ")(map35(show24)(l.scores));
};
var runLockOf = function(ctx) {
  return ctx.agents + ("/" + (ctx.workspace + ("/flow-" + (ctx.run + ".lock"))));
};
var roleName2 = function(v) {
  if (v instanceof Build) {
    return "build";
  }
  if (v instanceof Review) {
    return "review";
  }
  throw new Error("Failed pattern match at ADW.Flow.CLI (line 408, column 1 - line 408, column 27): " + [v.constructor.name]);
};
var reviewInstruction = "Review the changes of this run against the criteria this candidate is held to. Read `git status` and `git diff` of the checkout from the commit it started at, and what each changed behaviour depends on. Do not change anything. Report only what you verified: a finding whose evidence does not hold is worse than no finding.";
var resultIn = function(text) {
  var one = function(l) {
    var v = bind115(parse(l))(decObj("an answer"));
    if (v instanceof Left) {
      return Nothing.value;
    }
    if (v instanceof Right) {
      var v1 = decStr("result")(v.value0);
      var v2 = decStr("type")(v.value0);
      if (v2 instanceof Right && (v2.value0 === "result" && v1 instanceof Right)) {
        return new Just(v1.value0);
      }
      return Nothing.value;
    }
    throw new Error("Failed pattern match at ADW.Flow.CLI (line 999, column 11 - line 1003, column 22): " + [v.constructor.name]);
  };
  return last(mapMaybe(one)(filter(function(l) {
    return l !== "";
  })(split(`
`)(text))));
};
var recipeFor = function(graded) {
  return function(docs) {
    return function(r0) {
      var r1 = function() {
        if (graded) {
          return withLoop(r0);
        }
        return r0;
      }();
      if (docs) {
        return withDocs(r1);
      }
      return r1;
    };
  };
};
var readIfThere = function(file) {
  return function __do() {
    var there = pathExists(file)();
    var $198 = !there;
    if ($198) {
      return Nothing.value;
    }
    return map114(Just.create)(readText(file))();
  };
};
var ratio = function(n) {
  return function(d) {
    var tenths = function(t) {
      var $199 = mod4(t)(10) === 0;
      if ($199) {
        return show24(div5(t)(10));
      }
      return show24(div5(t)(10)) + ("." + show24(mod4(t)(10)));
    };
    return tenths(round2(toNumber2(n) * 10 / toNumber2(d)));
  };
};
var promptSuffix = function($$try) {
  var $200 = $$try <= 1;
  if ($200) {
    return "";
  }
  return "-" + show24($$try);
};
var promptFile = function(ctx) {
  return function(step) {
    return function(n) {
      return function($$try) {
        return runDir(ctx.agents)(ctx.workspace)(ctx.run) + ("/flow/" + (step + ("." + (show24(n) + (promptSuffix($$try) + ".prompt.md")))));
      };
    };
  };
};
var writePrompt = function(ctx) {
  return function(step) {
    return function(n) {
      return function(text) {
        var go = function($$try) {
          if ($$try > 50) {
            return pure22(Nothing.value);
          }
          if (otherwise) {
            var file = promptFile(ctx)(step)(n)($$try);
            return function __do() {
              var made = writePrivateExclusive(file)(text)();
              if (made) {
                return new Just(file);
              }
              return go($$try + 1 | 0)();
            };
          }
          throw new Error("Failed pattern match at ADW.Flow.CLI (line 556, column 3 - line 562, column 56): " + [$$try.constructor.name]);
        };
        return go(1);
      };
    };
  };
};
var privateOf = function(ctx) {
  return function(step) {
    return function(n) {
      return attemptDir(stageDir(ctx.agents)(ctx.workspace)(ctx.run)(step))(n) + "/private";
    };
  };
};
var positionOf = function(r) {
  return function(name) {
    var go = function($copy_i) {
      return function($copy_rest) {
        var $tco_var_i = $copy_i;
        var $tco_done = false;
        var $tco_result;
        function $tco_loop(i, rest) {
          var v = uncons(rest);
          if (v instanceof Nothing) {
            $tco_done = true;
            return 0;
          }
          if (v instanceof Just) {
            var $204 = v.value0.head.name === name;
            if ($204) {
              $tco_done = true;
              return i;
            }
            $tco_var_i = i + 1 | 0;
            $copy_rest = v.value0.tail;
            return;
          }
          throw new Error("Failed pattern match at ADW.Flow.CLI (line 863, column 15 - line 867, column 27): " + [v.constructor.name]);
        }
        while (!$tco_done) {
          $tco_result = $tco_loop($tco_var_i, $copy_rest);
        }
        return $tco_result;
      };
    };
    return go(1)(r.steps);
  };
};
var stepLine = function(r) {
  return function(s) {
    return function(n) {
      return "step " + (show24(positionOf(r)(s.name)) + (" of " + (show24(length(r.steps)) + (": `" + (s.name + ("`, attempt " + (show24(n) + (" of " + show24(attemptCap)))))))));
    };
  };
};
var overReservationOf = function(a) {
  if (a.state === "settled" && (a.reported && (a.reservedTokens > 0 && a.tokens > a.reservedTokens))) {
    return " (" + (ratio(a.tokens)(a.reservedTokens) + (" times its reservation of " + (show24(a.reservedTokens) + ")")));
  }
  if (otherwise) {
    return "";
  }
  throw new Error("Failed pattern match at ADW.Flow.CLI (line 1411, column 1 - line 1411, column 39): " + [a.constructor.name]);
};
var loopStateOf = function(l) {
  if (l.seqOf < 0) {
    return "";
  }
  if (otherwise) {
    if (l.phase instanceof Over2) {
      return l.phase.value0;
    }
    return "in-progress";
  }
  throw new Error("Failed pattern match at ADW.Flow.CLI (line 1925, column 1 - line 1925, column 32): " + [l.constructor.name]);
};
var loopSaid = function(l) {
  if (l.phase instanceof Over2) {
    return function() {
      if (l.phase.value0 === "verified") {
        return "VERIFIED";
      }
      if (l.phase.value0 === "failed") {
        return "FAILED";
      }
      return "BLOCKED";
    }() + (" (" + (l.phase.value1 + ("): " + ruleSaid2(l.phase.value1))));
  }
  return "IN PROGRESS (round " + (show24(l.round) + (", next: " + (phaseName2(l.phase) + ")")));
};
var loopIndex = function(ctx) {
  return runDir(ctx.agents)(ctx.workspace)(ctx.run) + "/loop-index";
};
var loopFile = function(ctx) {
  return runDir(ctx.agents)(ctx.workspace)(ctx.run) + "/loop.jsonl";
};
var readLoop = function(ctx) {
  return function __do() {
    var there = pathExists(loopFile(ctx))();
    var $217 = !there;
    if ($217) {
      return new Right(emptyLoop);
    }
    var text = readText(loopFile(ctx))();
    return bind115(traverse15(decodeEvent2)(filter(function(x) {
      return x !== "";
    })(split(`
`)(text))))(foldEvents2);
  };
};
var liveSaid = function(now) {
  return function(head) {
    return function(a) {
      return function(r) {
        return function(file) {
          var usageJson = function() {
            if (r.usage instanceof Nothing) {
              return jNull;
            }
            if (r.usage instanceof Just) {
              return enc([{
                k: "tokensSoFar",
                v: jInt(r.usage.value0.tokens)
              }, {
                k: "messages",
                v: jInt(r.usage.value0.messages)
              }, {
                k: "unmetered",
                v: jInt(r.usage.value0.unmetered)
              }, {
                k: "limit",
                v: jInt(r.usage.value0.limit)
              }]);
            }
            throw new Error("Failed pattern match at ADW.Flow.CLI (line 1362, column 17 - line 1364, column 176): " + [r.usage.constructor.name]);
          }();
          var running = r.provider.state === "running";
          var rejected = function(e) {
            var $220 = e.rejected > 0;
            if ($220) {
              return "; " + (show24(e.rejected) + " line(s) were not an event and were dropped");
            }
            return "";
          };
          var outputLine = function() {
            if ((r.output.bytes + r.output.errorBytes | 0) === 0) {
              return "  it wrote nothing yet";
            }
            if (otherwise) {
              return "  it wrote " + (show24(r.output.bytes) + (" bytes" + (function() {
                var $221 = r.output.errorBytes > 0;
                if ($221) {
                  return " and " + (show24(r.output.errorBytes) + " to its error output");
                }
                return "";
              }() + (", the first " + (howLong(r.output.firstAt - r.provider.startedAt) + " after its start")))));
            }
            throw new Error("Failed pattern match at ADW.Flow.CLI (line 1328, column 5 - line 1332, column 110): " + []);
          }();
          var limitOf = function(u) {
            var $222 = u.limit > 0;
            if ($222) {
              return "it ends at " + (show24(u.limit) + " tokens");
            }
            return "no limit";
          };
          var usageLine = function() {
            if (r.usage instanceof Nothing) {
              return "  its usage is known at its end only (the provider reports none while it runs)";
            }
            if (r.usage instanceof Just) {
              if (r.usage.value0.tokens <= 0 && endedCalls(r.events) > 0) {
                return "  the provider reports no usage while a job runs (" + (show24(endedCalls(r.events)) + (" call(s) ended and said none)" + (function() {
                  var $224 = r.usage.value0.limit > 0;
                  if ($224) {
                    return ": the limit of " + (show24(r.usage.value0.limit) + " tokens holds nothing in flight");
                  }
                  return "";
                }() + " \u2014 the job is bounded by its deadline")));
              }
              if (r.usage.value0.tokens <= 0) {
                return "  no usage reported yet (it is counted as the provider reports it; " + (limitOf(r.usage.value0) + ")");
              }
              if (otherwise) {
                return "  it reports at least " + (show24(r.usage.value0.tokens) + (" tokens so far" + (function() {
                  var $225 = r.usage.value0.limit > 0;
                  if ($225) {
                    return " (" + (show24(percentOf(r.usage.value0.tokens)(r.usage.value0.limit)) + (" % of its limit of " + (show24(r.usage.value0.limit) + ")")));
                  }
                  return "";
                }() + (function() {
                  var $226 = r.stoppedBy === "token-limit";
                  if ($226) {
                    return " \u2014 PASSED ITS LIMIT: the provider was told to end";
                  }
                  return "";
                }() + (function() {
                  var $227 = r.usage.value0.unmetered > 0;
                  if ($227) {
                    return "; " + (show24(r.usage.value0.unmetered) + " message(s) whose usage could not be read");
                  }
                  return "";
                }() + " \u2014 what came whole is counted; the turn in flight is not")))));
              }
            }
            throw new Error("Failed pattern match at ADW.Flow.CLI (line 1345, column 17 - line 1358, column 76): " + [r.usage.constructor.name]);
          }();
          var lastLine = "  the report holds " + (privacyNote + (": " + (file + " (private)")));
          var eventsLine = function() {
            if (r.events instanceof Nothing) {
              return "  the provider reports no events while it runs (one answer at its end)";
            }
            if (r.events instanceof Just) {
              if (r.events.value0.count === 0) {
                return "  no event of the provider yet (it reports events while it runs)" + rejected(r.events.value0);
              }
              if (otherwise) {
                return "  " + (show24(r.events.value0.count) + (" events, the last `" + (r.events.value0.lastKind + ("` " + (howLong(now - r.events.value0.lastAt) + (" ago: " + (joinWith(", ")(map35(function(k) {
                  return k.kind + (" " + show24(k.n));
                })(r.events.value0.byKind)) + rejected(r.events.value0))))))));
              }
            }
            throw new Error("Failed pattern match at ADW.Flow.CLI (line 1334, column 18 - line 1341, column 28): " + [r.events.constructor.name]);
          }();
          var deadline = function() {
            if (r.deadlineAt < 0) {
              return "none";
            }
            if (r.deadlineAt >= now) {
              return clock(r.deadlineAt) + (" (in " + (howLong(r.deadlineAt - now) + ")"));
            }
            if (otherwise) {
              return clock(r.deadlineAt) + (" (PASSED " + (howLong(now - r.deadlineAt) + " ago)"));
            }
            throw new Error("Failed pattern match at ADW.Flow.CLI (line 1305, column 5 - line 1308, column 107): " + []);
          }();
          var asked = "  asked: role " + (r.role + ("; " + (r.stage + (" " + (r.model + ("; in the worktree " + (r.worktree + ("; the deadline of the provider is " + deadline))))))));
          var age = now - r.at;
          var providerLine = function() {
            if (!running && r.provider.state === "never started") {
              return "  the provider never started: the stage answers with exit code " + (show24(r.provider.exitCode) + "; its receipt is not there yet");
            }
            if (!running) {
              return "  the provider ended at " + (clock(r.provider.exitedAt) + (" with exit code " + (show24(r.provider.exitCode) + (function() {
                if (r.endedByDeadline) {
                  return " (its deadline ended it)";
                }
                return "";
              }() + (function() {
                var $232 = r.stoppedBy === "token-limit";
                if ($232) {
                  return " (its limit of tokens ended it)";
                }
                return "";
              }() + (function() {
                var $233 = r.provider.signal === "";
                if ($233) {
                  return "";
                }
                return " (" + (r.provider.signal + ")");
              }() + (", " + (howLong(r.provider.exitedAt - r.provider.startedAt) + " after its start; its receipt is not settled yet"))))))));
            }
            if (age > 5000) {
              return "  NO LOOK FOR " + (howLong(age) + (": the stage that reports the provider (pid " + (show24(r.stagePid) + (") wrote nothing since " + (clock(r.at) + (" \u2014 the provider (pid " + (show24(r.provider.pid) + ") may be blocked, or its reporter gone")))))));
            }
            if (otherwise) {
              return "  the provider is pid " + (show24(r.provider.pid) + (", looked at " + (howLong(age) + (" ago: alive " + (howLong(now - r.provider.startedAt) + " \u2014 a living pid says nothing of its progress")))));
            }
            throw new Error("Failed pattern match at ADW.Flow.CLI (line 1312, column 5 - line 1326, column 107): " + []);
          }();
          return {
            lines: [head, "  " + (clock(r.startedAt) + (": the stage started (pid " + (show24(r.stagePid) + ")"))), asked, providerLine, outputLine, eventsLine, usageLine, lastLine],
            json: enc(append114([{
              k: "request",
              v: jStr(a.request)
            }, {
              k: "state",
              v: jStr(r.provider.state)
            }, {
              k: "report",
              v: jStr(file)
            }, {
              k: "stageStartedAt",
              v: jNum(r.startedAt)
            }, {
              k: "providerPid",
              v: jInt(r.provider.pid)
            }, {
              k: "providerStartedAt",
              v: jNum(r.provider.startedAt)
            }, {
              k: "lookedAt",
              v: jNum(r.at)
            }, {
              k: "lookAgeMs",
              v: jNum(age)
            }, {
              k: "deadlineAt",
              v: jNum(r.deadlineAt)
            }, {
              k: "exitCode",
              v: jInt(r.provider.exitCode)
            }, {
              k: "endedByDeadline",
              v: jBool(r.endedByDeadline)
            }, {
              k: "outputBytes",
              v: jInt(r.output.bytes)
            }, {
              k: "stoppedBy",
              v: jStr(r.stoppedBy)
            }, {
              k: "usage",
              v: usageJson
            }])(function() {
              if (r.events instanceof Nothing) {
                return [{
                  k: "events",
                  v: jNull
                }];
              }
              if (r.events instanceof Just) {
                return [{
                  k: "events",
                  v: enc([{
                    k: "count",
                    v: jInt(r.events.value0.count)
                  }, {
                    k: "lastKind",
                    v: jStr(r.events.value0.lastKind)
                  }, {
                    k: "lastAt",
                    v: jNum(r.events.value0.lastAt)
                  }, {
                    k: "rejected",
                    v: jInt(r.events.value0.rejected)
                  }])
                }];
              }
              throw new Error("Failed pattern match at ADW.Flow.CLI (line 1384, column 16 - line 1386, column 201): " + [r.events.constructor.name]);
            }()))
          };
        };
      };
    };
  };
};
var latestOf = function(t) {
  return function(name) {
    return last(filter(function(a) {
      return take3(length3(name) + 1 | 0)(a.request) === name + ".";
    })(t.attempts));
  };
};
var liveOf = function(ctx) {
  return function(recipe) {
    return function(current) {
      return function(t) {
        var none = pure22({
          lines: [],
          json: jNull
        });
        var isModel = function(step) {
          if (step.kind instanceof Model) {
            return true;
          }
          return false;
        };
        if (current instanceof Just && (current.value0.state === "open" || current.value0.state === "pending")) {
          var v = latestOf(t)(current.value0.name);
          var v1 = find2(function(x) {
            return x.name === current.value0.name;
          })(recipe.steps);
          if (v1 instanceof Just && (v instanceof Just && (v.value0.state === "open" && isModel(v1.value0)))) {
            return function __do() {
              var now = nowMs();
              var head = "now " + (clock(now) + (": `" + (v.value0.request + ("` is open" + (" (role " + (v.value0.role + ("; " + (v.value0.provider + (" " + (v.value0.model + ")"))))))))));
              var file = privateOf(ctx)(current.value0.name)(v.value0.attempt) + "/report.json";
              var there = pathExists(file)();
              var $242 = !there;
              if ($242) {
                return {
                  lines: [head, "  no report of a stage is there for it yet: only its receipt will say how it ended"],
                  json: enc([{
                    k: "request",
                    v: jStr(v.value0.request)
                  }, {
                    k: "state",
                    v: jStr("no-report")
                  }])
                };
              }
              var text = readText(file)();
              var v2 = decodeReport(text);
              if (v2 instanceof Left) {
                return {
                  lines: [head, "  the report of the stage cannot be read (" + (file + ")")],
                  json: enc([{
                    k: "request",
                    v: jStr(v.value0.request)
                  }, {
                    k: "state",
                    v: jStr("unreadable")
                  }])
                };
              }
              if (v2 instanceof Right) {
                return liveSaid(now)(head)(v.value0)(v2.value0)(file);
              }
              throw new Error("Failed pattern match at ADW.Flow.CLI (line 1281, column 19 - line 1287, column 65): " + [v2.constructor.name]);
            };
          }
          return none;
        }
        return none;
      };
    };
  };
};
var kindName = function(v) {
  if (v instanceof Model && v.value0 instanceof Build) {
    return "a job of a model, role build (it writes)";
  }
  if (v instanceof Model && v.value0 instanceof Review) {
    return "a job of a model, role review (it reads only)";
  }
  if (v instanceof Check) {
    return "a check: a command of the operator, with a receipt";
  }
  if (v instanceof Loop2) {
    return "the bounded loop of build, verify, review and correct (a graded run)";
  }
  if (v instanceof DocsStep) {
    return "the documentation of what the run changed: an impact read, a documentation job, a validation (--docs)";
  }
  throw new Error("Failed pattern match at ADW.Flow.CLI (line 395, column 1 - line 395, column 31): " + [v.constructor.name]);
};
var listRecipes = /* @__PURE__ */ function() {
  var one = function(r) {
    return append114(["`" + (r.name + ("` (" + (show24(length(r.steps)) + (" steps): " + r.said))))])(append114(map35(function(s) {
      return "    " + (s.name + ("  " + kindName(s.kind)));
    })(r.steps))([""]));
  };
  return function __do() {
    log6(joinWith(`
`)(concatMap(one)(recipes)))();
    return setExitCode(0)();
  };
}();
var keepAnswerIn = function(dir) {
  return function __do() {
    var hasAnswer = pathExists(dir + "/answer.md")();
    var hasOut = pathExists(dir + "/stdout.json")();
    var $256 = hasAnswer || !hasOut;
    if ($256) {
      return unit;
    }
    var text = readText(dir + "/stdout.json")();
    var v = resultIn(text);
    if (v instanceof Nothing) {
      return unit;
    }
    if (v instanceof Just) {
      writePrivateExclusive(dir + "/answer.md")(v.value0 + `
`)();
      return unit;
    }
    throw new Error("Failed pattern match at ADW.Flow.CLI (line 989, column 7 - line 993, column 20): " + [v.constructor.name]);
  };
};
var keepAnswer = function(ctx) {
  return function(step) {
    return function(t) {
      if (step.kind instanceof Check) {
        return pure22(unit);
      }
      if (step.kind instanceof Loop2) {
        return pure22(unit);
      }
      if (step.kind instanceof DocsStep) {
        return pure22(unit);
      }
      if (step.kind instanceof Model) {
        var v = latestOf(t)(step.name);
        if (v instanceof Just && (v.value0.state === "settled" && v.value0.exitCode === 0)) {
          return keepAnswerIn(privateOf(ctx)(step.name)(v.value0.attempt));
        }
        return pure22(unit);
      }
      throw new Error("Failed pattern match at ADW.Flow.CLI (line 971, column 25 - line 978, column 19): " + [step.kind.constructor.name]);
    };
  };
};
var impactText = function(im) {
  return joinWith(`
`)(append114(["## The impact of the change on the documentation"])(append114(map35(function(x) {
    return "- `" + (x.path + ("`: " + x.change));
  })(im.documents))(append114(function() {
    if (im.adr.proposed) {
      return ["- an ADR is proposed: " + (im.adr.title + (" \u2014 because " + im.adr.because))];
    }
    return ["- no ADR is proposed"];
  }())(["", "Why: " + im.because]))));
};
var impactInstruction = "Say what the change of this run does to the documentation of the repository: which manuals, pages and the indexes that list them it makes wrong or incomplete, and whether it asks for an ADR. Read the change (`git status` and `git diff` from the commit the worktree started at) and the documents it touches. Do not change anything. Name only what you read and found wrong or incomplete: a document you did not read is not named.";
var held2 = /* @__PURE__ */ function() {
  return unsafePerformEffect($$new(Nothing.value));
}();
var release = function __do() {
  var pathE = read(held2)();
  if (pathE instanceof Just) {
    releaseLock(pathE.value0)();
    return write(Nothing.value)(held2)();
  }
  if (pathE instanceof Nothing) {
    return unit;
  }
  throw new Error("Failed pattern match at ADW.Flow.CLI (line 208, column 3 - line 212, column 25): " + [pathE.constructor.name]);
};
var stop = function(code) {
  return function(lines) {
    return function __do() {
      release();
      (function() {
        var $269 = code === 2 || code === 3;
        if ($269) {
          return error10;
        }
        return log6;
      })()(joinWith(`
`)(lines))();
      return setExitCode(code)();
    };
  };
};
var orStop = function(v) {
  return function(v1) {
    if (v instanceof Left) {
      return stop(2)(["adw-flow: " + v.value0]);
    }
    if (v instanceof Right) {
      return v1(v.value0);
    }
    throw new Error("Failed pattern match at ADW.Flow.CLI (line 275, column 1 - line 275, column 73): " + [v.constructor.name, v1.constructor.name]);
  };
};
var orStopM = function(act) {
  return function(next) {
    return function __do() {
      var r = act();
      return orStop(r)(next)();
    };
  };
};
var underRunLock = function(ctx) {
  return function(act) {
    return function __do() {
      var taken = takeLock(runLockOf(ctx))();
      if (taken instanceof Left) {
        return stop(2)(["adw-flow: another command is working in this run (it holds " + (runLockOf(ctx) + "): nothing was done here."), "If no command is, the one that held it died: its lock is taken over by the next command."])();
      }
      if (taken instanceof Right) {
        write(new Just(runLockOf(ctx)))(held2)();
        return act();
      }
      throw new Error("Failed pattern match at ADW.Flow.CLI (line 224, column 3 - line 232, column 10): " + [taken.constructor.name]);
    };
  };
};
var flowFile = function(ctx) {
  return runDir(ctx.agents)(ctx.workspace)(ctx.run) + "/flow.json";
};
var readFlow = function(ctx) {
  return function __do() {
    var hasFlow = pathExists(flowFile(ctx))();
    var hasWorktree = pathExists(worktreeFile(ctx))();
    var $277 = !hasFlow;
    if ($277) {
      return new Left("the run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" was given no flow (" + (flowFile(ctx) + " is not there): start one with `flow start`"))))));
    }
    var $278 = !hasWorktree;
    if ($278) {
      return new Left("the record of the worktree of the run is not there (" + (worktreeFile(ctx) + ")"));
    }
    var flText = readText(flowFile(ctx))();
    var wtText = readText(worktreeFile(ctx))();
    return bind115(decodeFlow(flText))(function(fl) {
      return bind115(recipeOf(fl.recipe))(function(given) {
        return bind115(pure111(recipeFor(fl.graded)(fl.docs)(given)))(function(r) {
          return bind115(decodeWorktree(wtText))(function(wt) {
            return bind115(function() {
              var $279 = wt.base === fl.base;
              if ($279) {
                return new Right(unit);
              }
              return new Left("the worktree of the run starts from another commit than its flow records: the two records disagree");
            }())(function() {
              return bind115(function() {
                var $280 = wt.branch === branchName(ctx.workspace)(ctx.run);
                if ($280) {
                  return new Right(unit);
                }
                return new Left("the worktree of the run is recorded on another branch than the run's own (" + (wt.branch + ")"));
              }())(function() {
                return pure111({
                  recipe: r,
                  flow: fl,
                  worktree: wt
                });
              });
            });
          });
        });
      });
    });
  };
};
var f2 = function(key) {
  return function(fallback) {
    return function(flags) {
      return valueOf("--" + key)(fallback)(flags);
    };
  };
};
var fi2 = function(key) {
  return function(fallback) {
    return function(flags) {
      return fromMaybe(fallback)(fromString2(f2(key)("")(flags)));
    };
  };
};
var loopRequest = function(flags) {
  return function(fl) {
    return function(stage) {
      return function(request) {
        return function(kind) {
          return function(title) {
            return function(role) {
              return {
                id: request,
                kind,
                question: title + (" (round " + (fromMaybe("")(last(split(".")(request))) + ")")),
                target: "",
                whyBroad: "",
                after: "",
                reason: "a request of the loop of the flow `" + (fl.recipe + "`: the loop assigns it, a worker does not choose it"),
                scope: "the worktree of the run, and nothing outside it",
                expect: title,
                stop: "when it is done, or at its deadline",
                checked: "",
                newTool: false,
                estimateMs: function() {
                  var $281 = kind === "delegate";
                  if ($281) {
                    return fi2("estimate-ms")(1200000)(flags);
                  }
                  var $282 = stage === "final";
                  if ($282) {
                    return fi2("final-estimate-ms")(1800000)(flags);
                  }
                  return 600000;
                }(),
                estimateTokens: function() {
                  var $283 = kind === "delegate";
                  if ($283) {
                    return fi2("estimate-tokens")(1e5)(flags);
                  }
                  return 1;
                }(),
                role: function() {
                  var $284 = kind === "delegate";
                  if ($284) {
                    return roleName2(role);
                  }
                  return "check";
                }(),
                provider: "",
                model: "",
                note: "",
                stage,
                attempt: 0,
                findings: "",
                remaining: "",
                proposal: ""
              };
            };
          };
        };
      };
    };
  };
};
var requestOf3 = function(flags) {
  return function(r) {
    return function(step) {
      return function(n) {
        return {
          id: step.name + ("." + show24(n)),
          kind: function() {
            if (step.kind instanceof Model) {
              return "delegate";
            }
            if (step.kind instanceof Check) {
              return "check";
            }
            if (step.kind instanceof Loop2) {
              return "check";
            }
            if (step.kind instanceof DocsStep) {
              return "check";
            }
            throw new Error("Failed pattern match at ADW.Flow.CLI (line 873, column 11 - line 877, column 26): " + [step.kind.constructor.name]);
          }(),
          question: step.title + (" (attempt " + (show24(n) + ")")),
          target: "",
          whyBroad: "",
          after: "",
          reason: "a step of the flow `" + (r.name + "`: the recipe assigns the step, a worker does not choose it"),
          scope: "the worktree of the run, and nothing outside it",
          expect: step.title,
          stop: "when the step is done, or at its deadline",
          checked: "",
          newTool: false,
          estimateMs: function() {
            if (step.kind instanceof Model) {
              return fi2("estimate-ms")(1200000)(flags);
            }
            if (step.kind instanceof Check) {
              return 600000;
            }
            if (step.kind instanceof Loop2) {
              return 600000;
            }
            if (step.kind instanceof DocsStep) {
              return 600000;
            }
            throw new Error("Failed pattern match at ADW.Flow.CLI (line 891, column 17 - line 895, column 25): " + [step.kind.constructor.name]);
          }(),
          estimateTokens: function() {
            if (step.kind instanceof Model) {
              return fi2("estimate-tokens")(1e5)(flags);
            }
            if (step.kind instanceof Check) {
              return 1;
            }
            if (step.kind instanceof Loop2) {
              return 1;
            }
            if (step.kind instanceof DocsStep) {
              return 1;
            }
            throw new Error("Failed pattern match at ADW.Flow.CLI (line 896, column 21 - line 900, column 20): " + [step.kind.constructor.name]);
          }(),
          role: function() {
            if (step.kind instanceof Model) {
              return roleName2(step.kind.value0);
            }
            if (step.kind instanceof Check) {
              return "check";
            }
            if (step.kind instanceof Loop2) {
              return "check";
            }
            if (step.kind instanceof DocsStep) {
              return "check";
            }
            throw new Error("Failed pattern match at ADW.Flow.CLI (line 901, column 11 - line 905, column 26): " + [step.kind.constructor.name]);
          }(),
          provider: "",
          model: "",
          note: "",
          stage: step.name,
          attempt: 0,
          findings: "",
          remaining: "",
          proposal: ""
        };
      };
    };
  };
};
var heavyLockDirOf = function(v) {
  return function(flags) {
    return f2("heavy-lock-dir")("")(flags);
  };
};
var mirror = function(ctx) {
  return function(flags) {
    return function __do() {
      var out = syncRun({
        ledgerDir: f2("ledger-dir")(ctx.agents + "/ledger")(flags),
        agentsDir: ctx.agents,
        workspace: ctx.workspace,
        run: new Just(ctx.run)
      })();
      if (out instanceof Left) {
        error10("adw-ledger: the record of the run in agents/ledger was not written (" + (out.value0 + ("): run `ledger sync --id " + (ctx.workspace + (" --run " + (ctx.run + "`"))))))();
        return false;
      }
      if (out instanceof Right) {
        if (out.value0.appended > 0) {
          error10("adw-ledger: " + (show24(out.value0.appended) + " record(s) of this run written to agents/ledger"))();
          return true;
        }
        if (otherwise) {
          return true;
        }
      }
      throw new Error("Failed pattern match at ADW.Flow.CLI (line 1010, column 3 - line 1021, column 31): " + [out.constructor.name]);
    };
  };
};
var needAllowances = function(flags) {
  var v = fromString2(f2("time-ms")("")(flags));
  var v1 = fromString2(f2("calls")("")(flags));
  if (v1 instanceof Just && (v instanceof Just && (v1.value0 > 0 && v.value0 > 0))) {
    return new Right(unit);
  }
  return new Left("the task of the run is not opened: a new run needs its allowances (--calls <n> --time-ms <n> [--tokens <n>]); " + "a run that has them keeps them");
};
var scopeFrom = function(base) {
  return function(flags) {
    return function(graded) {
      return function(docs) {
        return scopeOf({
          recipe: f2("recipe")("")(flags),
          request: f2("input")("")(flags),
          spec: f2("spec")("")(flags),
          issues: valuesOf("--issue")(flags),
          checks: [],
          base,
          by: f2("by")("")(flags),
          route: f2("route")("")(flags),
          codex: f2("codex")("codex")(flags),
          glm: f2("glm")("claude")(flags),
          graded,
          docs,
          criteria: valuesOf("--criterion")(flags)
        });
      };
    };
  };
};
var flowFrom = function(base) {
  return function(flags) {
    return function(graded) {
      return function(docs) {
        return bind115(scopeFrom(base)(flags)(graded)(docs))(function(bare) {
          return bind115(recipeOf(bare.recipe))(function(r) {
            var names = append114(checkNames(r))(extraChecks(graded)(docs));
            return bind115(traverse15(function(name) {
              var $313 = !elem22(name)(names) && length(wordsOf(f2("check-" + name)("")(flags))) > 0;
              if ($313) {
                return new Left("--check-" + (name + (" was given, and the recipe `" + (r.name + "` has no such check"))));
              }
              return new Right(unit);
            })(["build", "final", "docs"]))(function() {
              return bind115(traverse15(function(name) {
                return new Right({
                  name,
                  argv: wordsOf(f2("check-" + name)("")(flags))
                });
              })(names))(function(checks) {
                return bind115(flowOf({
                  recipe: bare.recipe,
                  request: bare.request,
                  spec: bare.spec,
                  issues: bare.issues,
                  checks,
                  base,
                  by: bare.by,
                  route: bare.route,
                  codex: bare.codex,
                  glm: bare.glm,
                  graded,
                  docs,
                  criteria: valuesOf("--criterion")(flags)
                }))(function(fl) {
                  return pure111({
                    recipe: r,
                    flow: fl
                  });
                });
              });
            });
          });
        });
      };
    };
  };
};
var exitOf = function(a) {
  var $314 = a.state === "settled";
  if ($314) {
    return "exit " + show24(a.exitCode);
  }
  return "exit pending";
};
var statusLine = function(r) {
  return function(t) {
    return function(i) {
      return function(s) {
        var v = latestOf(t)(s.name);
        var v1 = find2(function(x) {
          return x.name === s.name;
        })(r.steps);
        if (v1 instanceof Just && v instanceof Just) {
          return show24(i) + (". " + (s.name + ("  " + (s.state + ("  " + (s.request + ("  " + (exitOf(v.value0) + ("  " + (usageOf3(v.value0) + (overReservationOf(v.value0) + function() {
            if (v1.value0.kind instanceof Model) {
              return "  its result: " + function() {
                var $318 = v.value0.state !== "settled";
                if ($318) {
                  return "not yet";
                }
                var $319 = v.value0.used === "";
                if ($319) {
                  return "outcome not recorded";
                }
                return v.value0.used;
              }();
            }
            if (v1.value0.kind instanceof Check) {
              return "";
            }
            if (v1.value0.kind instanceof Loop2) {
              return "";
            }
            if (v1.value0.kind instanceof DocsStep) {
              return "";
            }
            throw new Error("Failed pattern match at ADW.Flow.CLI (line 1396, column 11 - line 1400, column 25): " + [v1.value0.kind.constructor.name]);
          }())))))))))));
        }
        return show24(i) + (". " + (s.name + ("  " + s.state)));
      };
    };
  };
};
var emit2 = function(ctx) {
  return function(l) {
    return function(fill) {
      return function __do() {
        var now = nowMs();
        var e = function() {
          var v = fill(blankEvent2);
          return {
            blocking: v.blocking,
            candidate: v.candidate,
            exitCode: v.exitCode,
            findings: v.findings,
            kind: v.kind,
            major: v.major,
            minor: v.minor,
            request: v.request,
            round: v.round,
            rule: v.rule,
            score: v.score,
            state: v.state,
            unmet: v.unmet,
            why: v.why,
            seq: l.seqOf + 1 | 0,
            at: now
          };
        }();
        var v = step2(l)(e);
        if (v instanceof Left) {
          return new Left("the journal of the loop cannot take event " + (show24(e.seq) + (": " + v.value0)));
        }
        if (v instanceof Right) {
          var $328 = l.seqOf < 0;
          if ($328) {
            var made = writePrivateExclusive(loopFile(ctx))(encodeEvent2(e))();
            if (made) {
              return new Right(v.value0);
            }
            return new Left("the journal of the loop is there already (" + (loopFile(ctx) + ")"));
          }
          appendLine(loopFile(ctx))(encodeEvent2(e))();
          return new Right(v.value0);
        }
        throw new Error("Failed pattern match at ADW.Flow.CLI (line 1947, column 3 - line 1955, column 24): " + [v.constructor.name]);
      };
    };
  };
};
var doneOf = function(ctx) {
  return function(flags) {
    return function(r) {
      return function(fl) {
        return function(wt) {
          return function __do() {
            var ok = mirror(ctx)(flags)();
            return stop(function() {
              if (ok) {
                return 0;
              }
              return 2;
            }())(["the flow `" + (r.name + ("` in run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" is DONE: " + (show24(length(r.steps)) + (" of " + (show24(length(r.steps)) + " steps."))))))))), "the recipe ends at: " + function() {
              if (fl.graded) {
                return "GRADED: the candidate was accepted by the review and the final checks passed on it. That is the verdict of one review of a model, read strictly: not a landing, and not a judgement of a human.";
              }
              return r.said;
            }(), "the worktree: " + (wt.path + (" (branch " + (wt.branch + "). The flow pushes nothing and lands nothing: those are the operator's decisions."))), "An exit code of 0 does not say that the result of a job of a model was used: `task outcome --id " + (ctx.workspace + (" --run " + (ctx.run + " --request <request> --used used|unused` records it.")))])();
          };
        };
      };
    };
  };
};
var docsStateOf = function(d) {
  if (d.seqOf < 0) {
    return "";
  }
  if (otherwise) {
    if (d.phase instanceof Over) {
      return d.phase.value0;
    }
    return "in-progress";
  }
  throw new Error("Failed pattern match at ADW.Flow.CLI (line 1609, column 1 - line 1609, column 32): " + [d.constructor.name]);
};
var docsSaid = function(d) {
  if (d.phase instanceof Over) {
    return function() {
      if (d.phase.value0 === "verified") {
        return "VERIFIED";
      }
      if (d.phase.value0 === "failed") {
        return "FAILED";
      }
      if (d.phase.value0 === "none") {
        return "NO IMPACT";
      }
      return "BLOCKED";
    }() + (" (" + (d.phase.value1 + ("): " + ruleSaid(d.phase.value1))));
  }
  return "IN PROGRESS (next: " + (phaseName(d.phase) + ")");
};
var docsFile = function(ctx) {
  return runDir(ctx.agents)(ctx.workspace)(ctx.run) + "/docs.jsonl";
};
var emitDocs = function(ctx) {
  return function(d) {
    return function(fill) {
      return function __do() {
        var now = nowMs();
        var e = function() {
          var v = fill(blankEvent);
          return {
            adr: v.adr,
            candidate: v.candidate,
            documents: v.documents,
            exitCode: v.exitCode,
            kind: v.kind,
            rule: v.rule,
            state: v.state,
            why: v.why,
            seq: d.seqOf + 1 | 0,
            at: now
          };
        }();
        var v = step(d)(e);
        if (v instanceof Left) {
          return new Left("the journal of the documentation cannot take event " + (show24(e.seq) + (": " + v.value0)));
        }
        if (v instanceof Right) {
          var $343 = d.seqOf < 0;
          if ($343) {
            var made = writePrivateExclusive(docsFile(ctx))(encodeEvent(e))();
            if (made) {
              return new Right(v.value0);
            }
            return new Left("the journal of the documentation is there already (" + (docsFile(ctx) + ")"));
          }
          appendLine(docsFile(ctx))(encodeEvent(e))();
          return new Right(v.value0);
        }
        throw new Error("Failed pattern match at ADW.Flow.CLI (line 1622, column 3 - line 1630, column 24): " + [v.constructor.name]);
      };
    };
  };
};
var readDocs = function(ctx) {
  return function __do() {
    var there = pathExists(docsFile(ctx))();
    var $346 = !there;
    if ($346) {
      return new Right(emptyDocs);
    }
    var text = readText(docsFile(ctx))();
    return bind115(traverse15(decodeEvent)(filter(function(x) {
      return x !== "";
    })(split(`
`)(text))))(foldEvents);
  };
};
var criteriaText = function(fl) {
  return `## The criteria this candidate is held to
` + joinWith(`
`)(map35(function(c) {
    return "- " + (c.id + (": " + c.text));
  })(fl.criteria));
};
var correctInstruction = "Correct the checkout as you are told below: the smallest change that covers what the review found, or that makes the check pass. Add or change the tests it needs, and run them if your tools let you.";
var commandOf2 = function(fl) {
  return function(name) {
    return fromMaybe([])(map211(function(v) {
      return v.argv;
    })(find2(function(c) {
      return c.name === name;
    })(fl.checks)));
  };
};
var coachInstruction = "You are the coach of a correction. For every finding of the review, name the defect class, every location of that class in this checkout, and the smallest correction that covers the whole class. Do not change anything.";
var checksOfRound = function(ctx) {
  return function(fl) {
    return function(round) {
      var one = function(name) {
        var v = commandOf2(fl)(name);
        if (v.length === 0) {
          return pure22(Nothing.value);
        }
        var request = name + ("." + show24(round));
        var base = ctx.dir + ("/receipts/" + request);
        return function __do() {
          var codeM = readIfThere(base + ".json")();
          var journalM = readIfThere(runDir(ctx.agents)(ctx.workspace)(ctx.run) + "/loop.jsonl")();
          var printed = tailOf(base + ".log")();
          var saidOf = function() {
            if (journalM instanceof Nothing) {
              return "";
            }
            if (journalM instanceof Just) {
              var v1 = last(mapMaybe(function(line) {
                var v2 = decodeEvent2(line);
                if (v2 instanceof Left) {
                  return Nothing.value;
                }
                if (v2 instanceof Right) {
                  return new Just(v2.value0);
                }
                throw new Error("Failed pattern match at ADW.Flow.CLI (line 2144, column 31 - line 2146, column 40): " + [v2.constructor.name]);
              })(filter(function(x) {
                return x !== "";
              })(split(`
`)(journalM.value0))));
              if (v1 instanceof Just && (v1.value0.request === request && v1.value0.why !== "")) {
                return " \u2014 " + v1.value0.why;
              }
              return "";
            }
            throw new Error("Failed pattern match at ADW.Flow.CLI (line 2138, column 18 - line 2151, column 22): " + [journalM.constructor.name]);
          }();
          var code = function() {
            if (codeM instanceof Nothing) {
              return "not kept";
            }
            if (codeM instanceof Just) {
              var v1 = bind115(bind115(parse(codeM.value0))(decObj("the receipt")))(function(o) {
                return decInt("exitCode")(o);
              });
              if (v1 instanceof Right) {
                return show24(v1.value0);
              }
              if (v1 instanceof Left) {
                return "not read";
              }
              throw new Error("Failed pattern match at ADW.Flow.CLI (line 2132, column 24 - line 2134, column 33): " + [v1.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Flow.CLI (line 2130, column 16 - line 2134, column 33): " + [codeM.constructor.name]);
          }();
          return new Just("### `" + (request + ("` \u2014 `" + (joinWith(" ")(v) + ("` \u2014 exit code " + (code + (saidOf + (`

The end of what it printed:

\`\`\`
` + (printed + "\n```")))))))));
        };
      };
      return function __do() {
        var parts = map114(mapMaybe(identity13))(traverse24(one)(["build", "verify"]))();
        var $360 = length(parts) === 0;
        if ($360) {
          return "";
        }
        return joinWith(`
`)(["## The checks of this round, as they ended", "", "Commands of the OPERATOR, run in this checkout before you were asked. Their exit code and what they printed are facts of this round: a criterion that asks whether a test or a typecheck passes is read in them. What they did not run is still to be said.", "", joinWith(`

`)(parts), ""]);
      };
    };
  };
};
var checkoutOf = function(script) {
  return joinWith("/")(foldl2(function(parts) {
    return function(v) {
      return fromMaybe([])(init(parts));
    };
  })(split("/")(script))([1, 2, 3, 4]));
};
var underHeavyLock = function(ctx) {
  return function(flags) {
    return function(label) {
      return function(act) {
        return function __do() {
          var hooks = getEnv("ADW_TEST_HOOKS")();
          var lockEnv = getEnv("TMAX_HEAVY_LOCK_DIR")();
          var script = checkoutOf(ctx.script) + "/scripts/heavy-run.ts";
          var logPath = ctx.dir + "/heavy-lock.log";
          var dir = heavyLockDirOf(ctx)(flags);
          var dirArgs = function() {
            var $361 = dir === "";
            if ($361) {
              return [];
            }
            return ["--lock-dir", dir];
          }();
          var $362 = eq5(hooks)(new Just("1")) && (dir === "" && (eq5(lockEnv)(Nothing.value) || eq5(lockEnv)(new Just(""))));
          if ($362) {
            return new Left("a run under the test hooks gives a folder of its own for the lock: --heavy-lock-dir <folder> (a test never takes the lock of the machine)");
          }
          var code = runLogged(logPath)(ctx.exec)(append114([script, "acquire", "--as", show24(ctx.myPid), "--label", label])(dirArgs))();
          var saidM = readIfThere(logPath)();
          var said = fromMaybe("")(saidM);
          log6(said)();
          var $363 = code !== 0;
          if ($363) {
            return new Left("scripts/heavy-run.ts acquire exited with " + (show24(code) + (": " + said)));
          }
          var outE = act();
          runLogged(logPath)(ctx.exec)(append114([script, "release", "--as", show24(ctx.myPid)])(dirArgs))();
          return outE;
        };
      };
    };
  };
};
var candidateOf = function(worktree) {
  return function(index) {
    return function __do() {
      var seeded = seedOf(worktree)(index)();
      var added = gitWithIndex(worktree)(index)(["add", "-A"])();
      var tree = gitWithIndex(worktree)(index)(["write-tree"])();
      removeFile(index)();
      return bind115(seeded)(function(v) {
        var $364 = added.code !== 0 || tree.code !== 0;
        if ($364) {
          return new Left("the tree of the worktree " + (worktree + " cannot be read"));
        }
        var sha = trim(tree.out);
        var $365 = isHexOf(40)(sha);
        if ($365) {
          return new Right(sha);
        }
        return new Left("the tree of the worktree " + (worktree + " is not named as a tree"));
      });
    };
  };
};
var budgetLines = function(t) {
  if (t.seqOf < 0) {
    return [];
  }
  if (otherwise) {
    var u = used(t);
    var withinTokens = "; " + (show24(floor2(toNumber2(u.tokens) * 100 / toNumber2(t.tokens))) + " % of the token allowance");
    var overTokens = "; OVER the token allowance by " + (show24(u.tokens - t.tokens | 0) + (" (" + (ratio(u.tokens)(t.tokens) + " times it)")));
    var allowedTokens = function() {
      var $367 = t.tokens === unknownTokens;
      if ($367) {
        return "no tokens";
      }
      return show24(t.tokens) + " tokens";
    }();
    return ["budget: " + (show24(t.calls) + (" calls, " + (howLong(toNumber2(t.timeMs)) + (" and " + (allowedTokens + " allowed"))))), "  used (settled and reserved): " + (show24(u.calls) + (" calls, " + (howLong(toNumber2(u.timeMs)) + (", " + (show24(u.tokens) + (" tokens" + (function() {
      var $368 = t.tokens === unknownTokens;
      if ($368) {
        return " (the task has no allowance of tokens)";
      }
      var $369 = u.tokens > t.tokens;
      if ($369) {
        return overTokens;
      }
      return withinTokens;
    }() + (function() {
      var $370 = u.calls > t.calls;
      if ($370) {
        return "; OVER the allowance of calls by " + show24(u.calls - t.calls | 0);
      }
      return "";
    }() + function() {
      var $371 = u.timeMs > t.timeMs;
      if ($371) {
        return "; OVER the allowance of time by " + howLong(toNumber2(u.timeMs - t.timeMs | 0));
      }
      return "";
    }()))))))))];
  }
  throw new Error("Failed pattern match at ADW.Flow.CLI (line 1428, column 1 - line 1428, column 36): " + [t.constructor.name]);
};
var budgetJson = function(t) {
  if (t.seqOf < 0) {
    return jNull;
  }
  if (otherwise) {
    var u = used(t);
    var reported = foldl2(add3)(0)(map35(function(a) {
      var $373 = a.state === "settled" && (a.reported && a.tokens >= 0);
      if ($373) {
        return a.tokens;
      }
      return 0;
    })(t.attempts));
    var estimated = u.tokens - reported | 0;
    return enc([{
      k: "calls",
      v: enc([{
        k: "allowance",
        v: jInt(t.calls)
      }, {
        k: "used",
        v: jInt(u.calls)
      }])
    }, {
      k: "timeMs",
      v: enc([{
        k: "allowance",
        v: jInt(t.timeMs)
      }, {
        k: "used",
        v: jInt(u.timeMs)
      }])
    }, {
      k: "tokens",
      v: enc(append114([{
        k: "allowance",
        v: function() {
          var $374 = t.tokens === unknownTokens;
          if ($374) {
            return jNull;
          }
          return jInt(t.tokens);
        }()
      }, {
        k: "used",
        v: jInt(u.tokens)
      }, {
        k: "reported",
        v: jInt(reported)
      }, {
        k: "estimated",
        v: jInt(estimated)
      }])(function() {
        var $375 = t.tokens === unknownTokens;
        if ($375) {
          return [];
        }
        return [{
          k: "overBy",
          v: jInt(max6(0)(u.tokens - t.tokens | 0))
        }];
      }()))
    }]);
  }
  throw new Error("Failed pattern match at ADW.Flow.CLI (line 1448, column 1 - line 1448, column 27): " + [t.constructor.name]);
};
var jsonOf2 = function(ctx) {
  return function(kept) {
    return function(state) {
      return function(t) {
        return function(p) {
          return function(l) {
            return function(dd) {
              return function(live) {
                var loopJson = function() {
                  var $376 = !kept.flow.graded;
                  if ($376) {
                    return jNull;
                  }
                  var $377 = l.seqOf < 0;
                  if ($377) {
                    return enc([{
                      k: "state",
                      v: jStr("not-begun")
                    }]);
                  }
                  return enc([{
                    k: "state",
                    v: jStr(loopStateOf(l))
                  }, {
                    k: "round",
                    v: jInt(l.round)
                  }, {
                    k: "next",
                    v: jStr(phaseName2(l.phase))
                  }, {
                    k: "scores",
                    v: jArr(map35(jInt)(l.scores))
                  }, {
                    k: "candidate",
                    v: jStr(l.candidate)
                  }, function() {
                    if (l.phase instanceof Over2) {
                      return {
                        k: "rule",
                        v: jStr(l.phase.value1)
                      };
                    }
                    return {
                      k: "rule",
                      v: jNull
                    };
                  }()]);
                }();
                var isLoop = function(v) {
                  if (v instanceof Loop2) {
                    return true;
                  }
                  return false;
                };
                var isDocs = function(v) {
                  if (v instanceof DocsStep) {
                    return true;
                  }
                  return false;
                };
                var stepJson = function(i) {
                  return function(s) {
                    var v = latestOf(t)(s.name);
                    var v1 = index(kept.recipe.steps)(i);
                    if (v1 instanceof Just && (isLoop(v1.value0.kind) || isDocs(v1.value0.kind))) {
                      return enc([{
                        k: "name",
                        v: jStr(s.name)
                      }, {
                        k: "kind",
                        v: jStr(function() {
                          var $386 = isLoop(v1.value0.kind);
                          if ($386) {
                            return "loop";
                          }
                          return "docs";
                        }())
                      }, {
                        k: "role",
                        v: jStr("")
                      }, {
                        k: "state",
                        v: jStr(s.state)
                      }, {
                        k: "attempts",
                        v: jInt(s.attempts)
                      }, {
                        k: "request",
                        v: jStr("")
                      }, {
                        k: "exitCode",
                        v: jNull
                      }, {
                        k: "tokens",
                        v: jNull
                      }, {
                        k: "credits",
                        v: jNull
                      }, {
                        k: "outcome",
                        v: jNull
                      }]);
                    }
                    if (v1 instanceof Just && v instanceof Just) {
                      return enc([{
                        k: "name",
                        v: jStr(s.name)
                      }, {
                        k: "kind",
                        v: jStr(function() {
                          if (v1.value0.kind instanceof Model) {
                            return "model";
                          }
                          if (v1.value0.kind instanceof Check) {
                            return "check";
                          }
                          if (v1.value0.kind instanceof Loop2) {
                            return "loop";
                          }
                          if (v1.value0.kind instanceof DocsStep) {
                            return "docs";
                          }
                          throw new Error("Failed pattern match at ADW.Flow.CLI (line 1561, column 33 - line 1565, column 31): " + [v1.value0.kind.constructor.name]);
                        }())
                      }, {
                        k: "role",
                        v: jStr(function() {
                          if (v1.value0.kind instanceof Model) {
                            return roleName2(v1.value0.kind.value0);
                          }
                          return "";
                        }())
                      }, {
                        k: "state",
                        v: jStr(s.state)
                      }, {
                        k: "attempts",
                        v: jInt(s.attempts)
                      }, {
                        k: "request",
                        v: jStr(s.request)
                      }, {
                        k: "exitCode",
                        v: function() {
                          var $396 = v.value0.state === "settled";
                          if ($396) {
                            return jInt(v.value0.exitCode);
                          }
                          return jNull;
                        }()
                      }, {
                        k: "tokens",
                        v: function() {
                          var $397 = v.value0.tokens < 0 || v.value0.state === "settled" && !v.value0.reported;
                          if ($397) {
                            return jNull;
                          }
                          return jInt(v.value0.tokens);
                        }()
                      }, {
                        k: "credits",
                        v: function() {
                          var $398 = v.value0.state !== "settled" || v.value0.credits < 0;
                          if ($398) {
                            return jNull;
                          }
                          return jNum(v.value0.credits);
                        }()
                      }, {
                        k: "open",
                        v: jBool(v.value0.state !== "settled")
                      }, {
                        k: "reservedTokens",
                        v: function() {
                          var $399 = v.value0.reservedTokens === unknownTokens;
                          if ($399) {
                            return jNull;
                          }
                          return jInt(v.value0.reservedTokens);
                        }()
                      }, {
                        k: "outcome",
                        v: fromMaybe(jNull)(map211(jStr)(givenOrNothing(v.value0.used)))
                      }]);
                    }
                    return enc([{
                      k: "name",
                      v: jStr(s.name)
                    }, {
                      k: "state",
                      v: jStr(s.state)
                    }]);
                  };
                };
                var docsJson = function() {
                  var $402 = !kept.flow.docs;
                  if ($402) {
                    return jNull;
                  }
                  var $403 = dd.seqOf < 0;
                  if ($403) {
                    return enc([{
                      k: "state",
                      v: jStr("not-begun")
                    }]);
                  }
                  return enc([{
                    k: "state",
                    v: jStr(docsStateOf(dd))
                  }, {
                    k: "next",
                    v: jStr(phaseName(dd.phase))
                  }, {
                    k: "documents",
                    v: jArr(map35(jStr)(dd.documents))
                  }, {
                    k: "adrProposed",
                    v: jBool(dd.adr)
                  }, {
                    k: "candidateBefore",
                    v: jStr(dd.before)
                  }, {
                    k: "candidateWithDocs",
                    v: jStr(dd.after)
                  }, function() {
                    if (dd.phase instanceof Over) {
                      return {
                        k: "rule",
                        v: jStr(dd.phase.value1)
                      };
                    }
                    return {
                      k: "rule",
                      v: jNull
                    };
                  }()]);
                }();
                var fields = [{
                  k: "v",
                  v: jInt(1)
                }, {
                  k: "workspace",
                  v: jStr(ctx.workspace)
                }, {
                  k: "run",
                  v: jStr(ctx.run)
                }, {
                  k: "recipe",
                  v: jStr(kept.recipe.name)
                }, {
                  k: "state",
                  v: jStr(state)
                }, {
                  k: "current",
                  v: fromMaybe(jNull)(map211(function(s) {
                    return jStr(s.name);
                  })(p.current))
                }, {
                  k: "base",
                  v: jStr(kept.flow.base)
                }, {
                  k: "worktree",
                  v: enc([{
                    k: "path",
                    v: jStr(kept.worktree.path)
                  }, {
                    k: "branch",
                    v: jStr(kept.worktree.branch)
                  }, {
                    k: "source",
                    v: jStr(kept.worktree.source)
                  }])
                }, {
                  k: "loop",
                  v: loopJson
                }, {
                  k: "docs",
                  v: docsJson
                }, {
                  k: "live",
                  v: live
                }, {
                  k: "budget",
                  v: budgetJson(t)
                }, {
                  k: "steps",
                  v: jArr(mapWithIndex2(function(i) {
                    return function(s) {
                      return stepJson(i)(s);
                    };
                  })(p.steps))
                }];
                return stringify2(enc(fields));
              };
            };
          };
        };
      };
    };
  };
};
var blockedOf = function(ctx) {
  return function(r) {
    return function(s) {
      return function(l) {
        var v = find2(function(x) {
          return x.name === s.name;
        })(r.steps);
        if (v instanceof Nothing) {
          return stop(3)(["adw-flow: the step `" + (s.name + ("` is not a step of the recipe `" + (r.name + "`")))]);
        }
        if (v instanceof Just) {
          if (v.value0.kind instanceof DocsStep) {
            return orStopM(readDocs(ctx))(function(d) {
              if (d.phase instanceof Over) {
                return stop(1)(["the flow `" + (r.name + ("` in run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" is BLOCKED at step " + (show24(positionOf(r)(s.name)) + (" of " + (show24(length(r.steps)) + (": the documentation is over, " + (function() {
                  var $410 = d.phase.value0 === "failed";
                  if ($410) {
                    return "FAILED";
                  }
                  return "BLOCKED";
                }() + (" (" + (d.phase.value1 + ("): " + ruleSaid(d.phase.value1))))))))))))))), "The documentation step is not opened again by `--retry`: another try is a new run (`flow start --id " + (ctx.workspace + " \u2026`), and that is a decision. The candidate that was verified is kept as it was.")]);
              }
              return stop(3)(["adw-flow: the documentation stands in the middle: `flow resume` goes on from its journal"]);
            });
          }
          if (v.value0.kind instanceof Loop2) {
            if (l.phase instanceof Over2) {
              return stop(1)(["the flow `" + (r.name + ("` in run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" is BLOCKED at step " + (show24(positionOf(r)(s.name)) + (" of " + (show24(length(r.steps)) + (": the loop is over, " + (function() {
                var $414 = l.phase.value0 === "verified";
                if ($414) {
                  return "VERIFIED";
                }
                var $415 = l.phase.value0 === "failed";
                if ($415) {
                  return "FAILED";
                }
                return "BLOCKED";
              }() + (" (" + (l.phase.value1 + ("): " + ruleSaid2(l.phase.value1))))))))))))))), "rounds: " + (show24(l.round) + ("; scores: " + (scoresText(l) + ("; the candidate last pinned: " + take3(12)(l.candidate))))), "The loop is not opened again by `--retry`: another round is a new run (`flow start --id " + (ctx.workspace + " \u2026`), and that is a decision. What the review and the coach said is kept with the run, under the attempts of `review` and `coach`.")]);
            }
            return stop(3)(["adw-flow: the loop stands in the middle of round " + (show24(l.round) + ": `flow resume` goes on from its journal")]);
          }
          var whereToLook = function() {
            if (v.value0.kind instanceof Check) {
              return "what the check printed is in " + (ctx.dir + ("/receipts/" + (s.request + ".log")));
            }
            if (v.value0.kind instanceof Model) {
              return "the private files of the job are under " + attemptDir(stageDir(ctx.agents)(ctx.workspace)(ctx.run)(s.name))(1);
            }
            if (v.value0.kind instanceof Loop2) {
              return "";
            }
            if (v.value0.kind instanceof DocsStep) {
              return "";
            }
            throw new Error("Failed pattern match at ADW.Flow.CLI (line 1088, column 11 - line 1092, column 27): " + [v.value0.kind.constructor.name]);
          }();
          var refused = s.state === "denied";
          var what = function() {
            if (refused) {
              return "was DENIED by the task controls";
            }
            return "failed (exit code " + (show24(s.exitCode) + ")");
          }();
          var canRetry = !refused && s.attempts < attemptCap;
          var advice = function() {
            if (canRetry) {
              return "fix the cause, then `flow resume --id " + (ctx.workspace + (" --run " + (ctx.run + (" --retry` tries the step once more (attempt " + (show24(s.attempts + 1 | 0) + (" of " + (show24(attemptCap) + ")")))))));
            }
            if (refused) {
              return "`task status --id " + (ctx.workspace + (" --run " + (ctx.run + "` says by which rule; what ends it is on record (an extension, an approval)")));
            }
            return "it was tried " + (show24(s.attempts) + (" times in this run: another try is a new run (`flow start --id " + (ctx.workspace + " \u2026`), and that is a decision")));
          }();
          return stop(function() {
            if (refused) {
              return 4;
            }
            return 1;
          }())(["the flow `" + (r.name + ("` in run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" is BLOCKED at step " + (show24(positionOf(r)(s.name)) + (" of " + (show24(length(r.steps)) + (": `" + (s.name + ("` " + (what + (" (" + (s.request + (", attempt " + (show24(s.attempts) + (" of " + (show24(attemptCap) + ")"))))))))))))))))))), whereToLook, advice]);
        }
        throw new Error("Failed pattern match at ADW.Flow.CLI (line 1044, column 23 - line 1119, column 10): " + [v.constructor.name]);
      };
    };
  };
};
var beforeOf = function(ctx) {
  return function(r) {
    return function(t) {
      var one = function(s) {
        var v = latestOf(t)(s.name);
        if (v instanceof Nothing) {
          return pure22({
            step: s.name,
            attempt: 0,
            answer: "(no attempt of this step is recorded)"
          });
        }
        if (v instanceof Just) {
          var file = privateOf(ctx)(s.name)(v.value0.attempt) + "/answer.md";
          return function __do() {
            var there = pathExists(file)();
            var text = function() {
              if (there) {
                return readText(file)();
              }
              return "";
            }();
            return {
              step: s.name,
              attempt: v.value0.attempt,
              answer: function() {
                if (there) {
                  return text;
                }
                return "(the answer of this step was not kept: nothing of it is passed on)";
              }()
            };
          };
        }
        throw new Error("Failed pattern match at ADW.Flow.CLI (line 955, column 11 - line 966, column 10): " + [v.constructor.name]);
      };
      var endedWell = function(s) {
        var v = find2(function(x) {
          return x.name === s.name;
        })(plan(r)(t)({
          loop: "",
          docs: ""
        }).steps);
        if (s.kind instanceof Model && v instanceof Just) {
          return v.value0.state === "ok";
        }
        return false;
      };
      return sequence6(map35(one)(filter(endedWell)(r.steps)));
    };
  };
};
var docsPrompt = function(ctx) {
  return function(r) {
    return function(fl) {
      return function(wt) {
        return function(stage) {
          return function(role) {
            return function(instruction) {
              return function(more) {
                return function __do() {
                  var tE = readLedger(ctx)();
                  if (tE instanceof Left) {
                    return new Left(tE.value0);
                  }
                  if (tE instanceof Right) {
                    var before = beforeOf(ctx)(r)(tE.value0)();
                    var step = {
                      name: stage,
                      title: instruction,
                      kind: new Model(role, instruction)
                    };
                    var framing = {
                      workspace: ctx.workspace,
                      run: ctx.run,
                      worktree: wt.path,
                      branch: wt.branch
                    };
                    return new Right(promptText(framing)(fl)(r)(step)("after the steps of the run")(before) + (`

` + more));
                  }
                  throw new Error("Failed pattern match at ADW.Flow.CLI (line 1654, column 3 - line 1663, column 104): " + [tE.constructor.name]);
                };
              };
            };
          };
        };
      };
    };
  };
};
var loopPrompt = function(ctx) {
  return function(r) {
    return function(fl) {
      return function(wt) {
        return function(l) {
          return function(stage) {
            return function(role) {
              return function(instruction) {
                return function(more) {
                  return function __do() {
                    var tE = readLedger(ctx)();
                    if (tE instanceof Left) {
                      return new Left(tE.value0);
                    }
                    if (tE instanceof Right) {
                      var before = beforeOf(ctx)(r)(tE.value0)();
                      var checks = checksOfRound(ctx)(fl)(l.round)();
                      var step = {
                        name: stage,
                        title: instruction,
                        kind: new Model(role, instruction)
                      };
                      var framing = {
                        workspace: ctx.workspace,
                        run: ctx.run,
                        worktree: wt.path,
                        branch: wt.branch
                      };
                      return new Right(promptText(framing)(fl)(r)(step)("round " + show24(l.round))(before) + (`

` + (checks + more)));
                    }
                    throw new Error("Failed pattern match at ADW.Flow.CLI (line 2083, column 3 - line 2093, column 112): " + [tE.constructor.name]);
                  };
                };
              };
            };
          };
        };
      };
    };
  };
};
var basename = function(path) {
  return fromMaybe(path)(last(split("/")(path)));
};
var baselineGiven = function(flags) {
  var v = givenOrNothing(f2("baseline")("")(flags));
  if (v instanceof Nothing) {
    return pure22(new Right(Nothing.value));
  }
  if (v instanceof Just) {
    return function __do() {
      var there = pathExists(v.value0)();
      var $445 = !there;
      if ($445) {
        return new Left("the baseline of main is not there: " + v.value0);
      }
      return map114(function(text) {
        return new Right(new Just(text));
      })(readText(v.value0))();
    };
  }
  throw new Error("Failed pattern match at ADW.Flow.CLI (line 522, column 23 - line 529, column 55): " + [v.constructor.name]);
};
var baselineFile = function(ctx) {
  return runDir(ctx.agents)(ctx.workspace)(ctx.run) + "/baseline.txt";
};
var statusOf = function(flags) {
  return function(ctx) {
    return orStopM(readFlow(ctx))(function(kept) {
      return orStopM(readLedger(ctx))(function(t) {
        return orStopM(readLoop(ctx))(function(l) {
          return orStopM(readDocs(ctx))(function(dd) {
            var loopState = loopStateOf(l);
            var loopLines = function() {
              if (!kept.flow.graded) {
                return [];
              }
              if (loopState === "") {
                return ["the loop: not begun"];
              }
              return append114(["the loop: " + loopSaid(l)])(["rounds reviewed: " + (show24(length(l.scores)) + ("; scores: " + (scoresText(l) + ("; the candidate last pinned: " + take3(12)(l.candidate)))))]);
            }();
            var docsState = docsStateOf(dd);
            var p = plan(kept.recipe)(t)({
              loop: loopState,
              docs: docsState
            });
            var state = function() {
              if (isJust(t.held)) {
                return "held";
              }
              if (otherwise) {
                if (p.current instanceof Nothing) {
                  return "done";
                }
                if (p.current instanceof Just) {
                  if (p.current.value0.state === "pending" || p.current.value0.state === "open") {
                    return "in-progress";
                  }
                  if (otherwise) {
                    return "blocked";
                  }
                }
                throw new Error("Failed pattern match at ADW.Flow.CLI (line 1185, column 27 - line 1189, column 43): " + [p.current.constructor.name]);
              }
              throw new Error("Failed pattern match at ADW.Flow.CLI (line 1183, column 11 - line 1189, column 43): " + []);
            }();
            var said = function() {
              if (state === "done") {
                return "DONE";
              }
              if (state === "blocked") {
                return "BLOCKED";
              }
              if (state === "held") {
                return "HELD";
              }
              return "IN PROGRESS";
            }();
            var docsLines = function() {
              if (!kept.flow.docs) {
                return [];
              }
              if (docsState === "") {
                return ["the documentation: not begun"];
              }
              return ["the documentation: " + docsSaid(dd), "documents named: " + (function() {
                var $454 = length(dd.documents) === 0;
                if ($454) {
                  return "none";
                }
                return joinWith(", ")(dd.documents);
              }() + ("; an ADR " + function() {
                if (dd.adr) {
                  return "proposed";
                }
                return "not proposed";
              }()))];
            }();
            var current = function() {
              if (p.current instanceof Nothing) {
                return "";
              }
              if (p.current instanceof Just) {
                return " (at step " + (show24(positionOf(kept.recipe)(p.current.value0.name)) + (" of " + (show24(length(kept.recipe.steps)) + (": `" + (p.current.value0.name + ("` " + (p.current.value0.state + ")")))))));
              }
              throw new Error("Failed pattern match at ADW.Flow.CLI (line 1191, column 21 - line 1193, column 165): " + [p.current.constructor.name]);
            }();
            return function __do() {
              var baseM = readIfThere(baselineFile(ctx))();
              var baselineLines = function() {
                if (baseM instanceof Nothing) {
                  return [];
                }
                if (baseM instanceof Just && isNoneGiven(baseM.value0)) {
                  return [];
                }
                if (baseM instanceof Just) {
                  return ["the baseline of main: " + (show24(length(namesOf(baseM.value0))) + " failing name(s) in `baseline.txt`: a check that failed and whose failures are all in it is verified, by name")];
                }
                throw new Error("Failed pattern match at ADW.Flow.CLI (line 1223, column 27 - line 1230, column 16): " + [baseM.constructor.name]);
              }();
              var live = liveOf(ctx)(kept.recipe)(p.current)(t)();
              (function() {
                var $461 = on2("--json")(flags);
                if ($461) {
                  return log6(jsonOf2(ctx)(kept)(state)(t)(p)(l)(dd)(live.json))();
                }
                return log6(joinWith(`
`)(append114(["the flow `" + (kept.recipe.name + ("` in run " + (ctx.run + (" of the workspace " + (ctx.workspace + (": " + (said + current))))))), "the recipe ends at: " + function() {
                  if (kept.flow.graded) {
                    return "GRADED (the loop below); not landed";
                  }
                  return kept.recipe.said;
                }(), "base " + (take3(12)(kept.flow.base) + ("; the worktree " + (kept.worktree.path + (" (branch " + (kept.worktree.branch + "), as it was recorded: this command does not read it")))))])(append114(mapWithIndex2(function(i) {
                  return function(s) {
                    return statusLine(kept.recipe)(t)(i + 1 | 0)(s);
                  };
                })(p.steps))(append114(budgetLines(t))(append114(baselineLines)(append114(live.lines)(append114(loopLines)(docsLines))))))))();
              })();
              return setExitCode(0)();
            };
          });
        });
      });
    });
  };
};
var asksOf = function(v) {
  if (v instanceof Model) {
    return v.value1;
  }
  if (v instanceof Check) {
    return "";
  }
  if (v instanceof Loop2) {
    return "";
  }
  if (v instanceof DocsStep) {
    return "";
  }
  throw new Error("Failed pattern match at ADW.Flow.CLI (line 402, column 1 - line 402, column 29): " + [v.constructor.name]);
};
var previewOf = function(flags) {
  return function(graded) {
    return function(docs) {
      var previewOfFlags = function(fs) {
        return function(isGraded) {
          return function(hasDocs) {
            return bind115(scopeFrom("0000000000000000000000000000000000000000")(fs)(isGraded)(hasDocs))(function(bare) {
              return bind115(recipeOf(bare.recipe))(function(plain) {
                return bind115(pure111(recipeFor(isGraded)(hasDocs)(plain)))(function(r) {
                  return bind115(traverse15(function(name) {
                    return new Right({
                      name,
                      argv: wordsOf(f2("check-" + name)("")(fs))
                    });
                  })(append114(checkNames(r))(extraChecks(isGraded)(hasDocs))))(function(checks) {
                    return bind115(traverse15(function(name) {
                      return new Right({
                        name,
                        argv: wordsOf(f2("check-" + name)("")(fs))
                      });
                    })(append114(nub12(concatMap(checkNames)(recipes)))(["final"])))(function(given) {
                      return bind115(knownChecks(extraChecks(bare.graded)(bare.docs))(bare.recipe)(filter(function(c) {
                        return length(c.argv) > 0;
                      })(given)))(function() {
                        return pure111({
                          recipe: r,
                          flow: {
                            base: bare.base,
                            by: bare.by,
                            codex: bare.codex,
                            criteria: bare.criteria,
                            docs: bare.docs,
                            glm: bare.glm,
                            graded: bare.graded,
                            issues: bare.issues,
                            recipe: bare.recipe,
                            request: bare.request,
                            route: bare.route,
                            spec: bare.spec,
                            checks
                          }
                        });
                      });
                    });
                  });
                });
              });
            });
          };
        };
      };
      return orStop(previewOfFlags(flags)(graded)(docs))(function(v) {
        var commandGiven = function(n) {
          return fromMaybe([])(map211(function(v1) {
            return v1.argv;
          })(find2(function(c) {
            return c.name === n;
          })(v.flow.checks)));
        };
        var lineOf = function(i) {
          return function(s) {
            if (s.kind instanceof Model) {
              return show24(i) + (". " + (s.name + (": " + (kindName(s.kind) + (". " + asksOf(s.kind))))));
            }
            if (s.kind instanceof Check) {
              return show24(i) + (". " + (s.name + (": " + (kindName(s.kind) + function() {
                var v1 = commandGiven(s.kind.value0);
                if (v1.length === 0) {
                  return "  NO COMMAND GIVEN: --check-" + (s.kind.value0 + ' "<command>"');
                }
                return "  `" + (joinWith(" ")(v1) + "`");
              }()))));
            }
            if (s.kind instanceof DocsStep) {
              return show24(i) + (". " + (s.name + (": " + (kindName(s.kind) + function() {
                var v1 = commandGiven("docs");
                if (v1.length === 0) {
                  return '  NO COMMAND GIVEN: --check-docs "<command>"';
                }
                return "  validation: `" + (joinWith(" ")(v1) + "`");
              }()))));
            }
            if (s.kind instanceof Loop2) {
              return show24(i) + (". " + (s.name + (": " + (kindName(s.kind) + (", on the check `" + (s.kind.value0 + ("`" + function() {
                var v1 = commandGiven(s.kind.value0);
                if (v1.length === 0) {
                  return "  NO COMMAND GIVEN: --check-" + (s.kind.value0 + ' "<command>"');
                }
                return "  `" + (joinWith(" ")(v1) + "`");
              }())))))));
            }
            throw new Error("Failed pattern match at ADW.Flow.CLI (line 433, column 18 - line 449, column 57): " + [s.kind.constructor.name]);
          };
        };
        var missing = append114(filter(function(n) {
          return length(commandGiven(n)) === 0;
        })(checkNames(v.recipe)))(append114(function() {
          var $477 = graded && length(valuesOf("--criterion")(flags)) === 0;
          if ($477) {
            return ['--criterion (a graded run is held to at least one: --criterion "<id>: <the criterion>")'];
          }
          return [];
        }())(append114(function() {
          var $478 = graded && length(commandGiven("final")) === 0;
          if ($478) {
            return ['--check-final (the final checks of a graded run: --check-final "<command>")'];
          }
          return [];
        }())(function() {
          var $479 = docs && length(commandGiven("docs")) === 0;
          if ($479) {
            return ['--check-docs (the validation of the documentation: --check-docs "<command>")'];
          }
          return [];
        }())));
        var lines = append114(["recipe `" + (v.recipe.name + ("`: " + function() {
          if (graded) {
            return "GRADED: each round checks, reviews and corrects the candidate; a verdict at 9 or 10 accepts it, and the final checks run once on what was accepted. Nothing is landed.";
          }
          return v.recipe.said;
        }()))])(append114(mapWithIndex2(function(i) {
          return function(s) {
            return lineOf(i + 1 | 0)(s);
          };
        })(v.recipe.steps))(append114([show24(length(v.recipe.steps)) + (" steps: each try of a step is one call of the task of the run (a step is tried at most " + (show24(attemptCap) + " times in a run)"))])(append114(function() {
          var $481 = length(missing) === 0;
          if ($481) {
            return [];
          }
          return ["not given: " + joinWith(", ")(map35(function(n) {
            var $482 = startsWith("--")(n);
            if ($482) {
              return n;
            }
            return "--check-" + n;
          })(missing))];
        }())(append114(function() {
          var $483 = graded && length(commandGiven("build")) > 0;
          if ($483) {
            return ["a build before each round, after the fix and after each correction, before the candidate is pinned: `" + (joinWith(" ")(commandGiven("build")) + "`")];
          }
          return [];
        }())(append114(function() {
          var $484 = graded && length(commandGiven("final")) > 0;
          if ($484) {
            return ["the final checks, once, on the candidate that was accepted: `" + (joinWith(" ")(commandGiven("final")) + "`")];
          }
          return [];
        }())(function() {
          var $485 = graded && length(valuesOf("--criterion")(flags)) > 0;
          if ($485) {
            return ["held to: " + joinWith("; ")(valuesOf("--criterion")(flags))];
          }
          return [];
        }()))))));
        return function __do() {
          log6(joinWith(`
`)(lines))();
          return setExitCode(function() {
            var $486 = length(missing) === 0;
            if ($486) {
              return 0;
            }
            return 1;
          }())();
        };
      });
    };
  };
};
var argsOf = function(flags) {
  return function(fl) {
    return function(wt) {
      return function(role) {
        return function(prompt) {
          return {
            route: fl.route,
            role: roleName2(role),
            prompt,
            out: "",
            cwd: wt.path,
            deadlineMs: fi2("deadline-ms")(1200000)(flags),
            quotaDeadlineMs: fi2("quota-deadline-ms")(20000)(flags),
            maxTokens: function() {
              var $489 = on2("--no-token-limit")(flags);
              if ($489) {
                return -1 | 0;
              }
              return fi2("max-tokens")(0)(flags);
            }(),
            quotaUrl: f2("quota-url")("")(flags),
            quotaSettings: f2("quota-settings")("")(flags),
            quotaLimit: fi2("quota-limit")(90)(flags),
            noQuota: on2("--no-quota")(flags),
            nowMs: fromMaybe(-1)(fromString(f2("now-ms")("")(flags))),
            codex: function() {
              var $490 = f2("codex")("")(flags) === "";
              if ($490) {
                return fl.codex;
              }
              return f2("codex")("")(flags);
            }(),
            glm: function() {
              var $491 = f2("glm")("")(flags) === "";
              if ($491) {
                return fl.glm;
              }
              return f2("glm")("")(flags);
            }(),
            stamp: true
          };
        };
      };
    };
  };
};
var shadowRun = function(flags) {
  return function(ctx) {
    var blankState = {
      name: "",
      state: "pending",
      attempts: 0,
      exitCode: 0,
      request: ""
    };
    var go = function(r) {
      return function(fl) {
        return function(wt) {
          return function(t) {
            return function(steps) {
              var v = uncons(steps);
              if (v instanceof Nothing) {
                return pure22(unit);
              }
              if (v instanceof Just) {
                return orStopM(readLoop(ctx))(function(l) {
                  return orStopM(readDocs(ctx))(function(d) {
                    var v1 = find2(function(x) {
                      return x.name === v.value0.head.name;
                    })(plan(r)(t)({
                      loop: loopStateOf(l),
                      docs: docsStateOf(d)
                    }).steps);
                    if (v1 instanceof Just && v1.value0.state === "ok") {
                      return function __do() {
                        log6("`" + (v.value0.head.name + ("`: ended well already (" + (v1.value0.request + ")"))))();
                        return go(r)(fl)(wt)(t)(v.value0.tail)();
                      };
                    }
                    if (v.value0.head.kind instanceof Model) {
                      var n = function() {
                        var $496 = fromMaybe(0)(map211(function(v2) {
                          return v2.attempts;
                        })(v1)) > 0 && fromMaybe("")(map211(function(v2) {
                          return v2.state;
                        })(v1)) === "open";
                        if ($496) {
                          return 0;
                        }
                        return 1;
                      }() + fromMaybe(0)(map211(function(v2) {
                        return v2.attempts;
                      })(v1)) | 0;
                      return function __do() {
                        log6(stepLine(r)(fromMaybe(blankState)(v1))(n) + (": a job of a model, role " + (roleName2(v.value0.head.kind.value0) + " \u2014 the decision only")))();
                        return job(ctx)(requestOf3(flags)(r)(v.value0.head)(n))(argsOf(flags)(fl)(wt)(v.value0.head.kind.value0)(promptFile(ctx)(v.value0.head.name)(n)(1)))(true)(go(r)(fl)(wt)(t)(v.value0.tail))();
                      };
                    }
                    if (v.value0.head.kind instanceof DocsStep) {
                      return function __do() {
                        log6("`docs`: the documentation of the change \u2014 the impact is read; the decision only")();
                        return job(ctx)(loopRequest(flags)(fl)("impact")("impact.1")("delegate")("the impact of the change on the documentation")(Review.value))(argsOf(flags)(fl)(wt)(Review.value)(promptFile(ctx)("impact")(1)(1)))(true)(go(r)(fl)(wt)(t)(v.value0.tail))();
                      };
                    }
                    if (v.value0.head.kind instanceof Loop2) {
                      return function __do() {
                        log6("`loop`: the bounded loop, on the check of its first round \u2014 the decision only")();
                        var out = dispatch({
                          id: ctx.id,
                          dir: ctx.dir,
                          ledgerDir: ctx.ledgerDir,
                          statePath: ctx.statePath,
                          script: ctx.script,
                          exec: ctx.exec,
                          myPid: ctx.myPid,
                          agents: ctx.agents,
                          workspace: ctx.workspace,
                          run: ctx.run,
                          stages: ctx.stages,
                          childCwd: wt.path
                        })(loopRequest(flags)(fl)("verify")("verify.1")("check")("the check of the round")(Build.value))(true)([])();
                        log6(joinWith(`
`)(out.said))();
                        return go(r)(fl)(wt)(t)(v.value0.tail)();
                      };
                    }
                    if (v.value0.head.kind instanceof Check) {
                      var n = fromMaybe(0)(map211(function(v2) {
                        return v2.attempts;
                      })(v1)) + 1 | 0;
                      return function __do() {
                        var out = dispatch({
                          id: ctx.id,
                          dir: ctx.dir,
                          ledgerDir: ctx.ledgerDir,
                          statePath: ctx.statePath,
                          script: ctx.script,
                          exec: ctx.exec,
                          myPid: ctx.myPid,
                          agents: ctx.agents,
                          workspace: ctx.workspace,
                          run: ctx.run,
                          stages: ctx.stages,
                          childCwd: wt.path
                        })(requestOf3(flags)(r)(v.value0.head)(n))(true)([])();
                        log6(joinWith(`
`)(out.said))();
                        return go(r)(fl)(wt)(t)(v.value0.tail)();
                      };
                    }
                    throw new Error("Failed pattern match at ADW.Flow.CLI (line 1138, column 13 - line 1161, column 28): " + [v.value0.head.kind.constructor.name]);
                  });
                });
              }
              throw new Error("Failed pattern match at ADW.Flow.CLI (line 1131, column 24 - line 1161, column 28): " + [v.constructor.name]);
            };
          };
        };
      };
    };
    return orStopM(readFlow(ctx))(function(kept) {
      return orStopM(readLedger(ctx))(function(t) {
        return function __do() {
          log6("the shadow of the run: what would be decided for each step that did not end well. Nothing is written and nothing is started.")();
          go(kept.recipe)(kept.flow)(kept.worktree)(t)(kept.recipe.steps)();
          return setExitCode(0)();
        };
      });
    });
  };
};
var answerAt = function(ctx) {
  return function(stage) {
    return function(attempt) {
      var dir = privateOf(ctx)(stage)(attempt);
      return function __do() {
        keepAnswerIn(dir)();
        var file = dir + "/answer.md";
        var there = pathExists(file)();
        if (there) {
          return readText(file)();
        }
        return "";
      };
    };
  };
};
var runDocs = function(ctx) {
  return function(flags) {
    return function(r) {
      return function(fl) {
        return function(wt) {
          return function(go) {
            var verifiedOf = function __do() {
              var lE = readLoop(ctx)();
              if (lE instanceof Right && (lE.value0.seqOf >= 0 && eq32(lE.value0.phase)(new Over2("verified", "verified")))) {
                return new Just(lE.value0.candidate);
              }
              return Nothing.value;
            };
            var report = function(d) {
              return function(_state) {
                return function(_rule) {
                  return function(mwhy) {
                    return function __do() {
                      log6("the documentation of the run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" is " + (docsSaid(d) + (function() {
                        if (mwhy instanceof Just) {
                          return " \u2014 " + mwhy.value0;
                        }
                        if (mwhy instanceof Nothing) {
                          return "";
                        }
                        throw new Error("Failed pattern match at ADW.Flow.CLI (line 1900, column 15 - line 1902, column 28): " + [mwhy.constructor.name]);
                      }() + (`
` + ("documents named: " + (function() {
                        var $509 = length(d.documents) === 0;
                        if ($509) {
                          return "none";
                        }
                        return joinWith(", ")(d.documents);
                      }() + ("; an ADR " + (function() {
                        if (d.adr) {
                          return "proposed";
                        }
                        return "not proposed";
                      }() + (function() {
                        var $511 = d.before === "";
                        if ($511) {
                          return "";
                        }
                        return "; the candidate before the documentation " + take3(12)(d.before);
                      }() + function() {
                        var $512 = d.after === "";
                        if ($512) {
                          return "";
                        }
                        return ", with its documentation " + take3(12)(d.after);
                      }())))))))))))))();
                      return go();
                    };
                  };
                };
              };
            };
            var launchCheckDocs = function() {
              var v = commandOf2(fl)("docs");
              if (v.length === 0) {
                return function __do() {
                  stop(2)(["adw-flow: the validation of the documentation has no command in the flow of this run"])();
                  return false;
                };
              }
              return function __do() {
                log6("the documentation: the check `" + (joinWith(" ")(v) + "`"))();
                var out = dispatch({
                  id: ctx.id,
                  dir: ctx.dir,
                  ledgerDir: ctx.ledgerDir,
                  statePath: ctx.statePath,
                  script: ctx.script,
                  exec: ctx.exec,
                  myPid: ctx.myPid,
                  agents: ctx.agents,
                  workspace: ctx.workspace,
                  run: ctx.run,
                  stages: ctx.stages,
                  childCwd: wt.path
                })(loopRequest(flags)(fl)("docs")("docs.1")("check")("the validation of the documentation")(Build.value))(false)(v)();
                log6(joinWith(`
`)(out.said))();
                var $514 = out.kind === "settled" || out.kind === "settled-before";
                if ($514) {
                  return true;
                }
                mirror(ctx)(flags)();
                stop(function() {
                  var $515 = out.code === 0;
                  if ($515) {
                    return 3;
                  }
                  return out.code;
                }())([function() {
                  var $516 = out.kind === "held";
                  if ($516) {
                    return "the documentation in run " + (ctx.run + " is HELD: the request `");
                  }
                  return "the documentation stops here: the request `";
                }() + ("docs.1` was not launched (" + (out.kind + ").")), "what ends it is on record; then `flow resume` goes on from the journal."])();
                return false;
              };
            }();
            var impactOf = function __do() {
              var tE = readLedger(ctx)();
              if (tE instanceof Left) {
                return new Left(tE.value0);
              }
              if (tE instanceof Right) {
                var v = findAttempt(tE.value0)("impact.1");
                if (v instanceof Nothing) {
                  return new Left("no impact of this run is settled");
                }
                if (v instanceof Just) {
                  var text = answerAt(ctx)("impact")(v.value0.attempt)();
                  return parseImpact(text);
                }
                throw new Error("Failed pattern match at ADW.Flow.CLI (line 1891, column 18 - line 1895, column 36): " + [v.constructor.name]);
              }
              throw new Error("Failed pattern match at ADW.Flow.CLI (line 1889, column 5 - line 1895, column 36): " + [tE.constructor.name]);
            };
            var emitThen = function(d) {
              return function(kind) {
                return function(fill) {
                  return function(next) {
                    return function __do() {
                      var beforeIt = testStopBefore(kind)();
                      if (beforeIt) {
                        return stop(0)(["STOPPED BY THE TEST HOOK before `" + (kind + "` (its request settled; its event is not in the journal): `flow resume` goes on from the journal")])();
                      }
                      return orStopM(emitDocs(ctx)(d)(fill))(function(d$prime) {
                        return function __do() {
                          mirror(ctx)(flags)();
                          var stopIt = testStop(kind)();
                          if (stopIt) {
                            return stop(0)(["STOPPED BY THE TEST HOOK after `" + (kind + ("` (event " + (show24(d$prime.seqOf) + " of the journal of the documentation): `flow resume` goes on from the journal")))])();
                          }
                          return next(d$prime)();
                        };
                      })();
                    };
                  };
                };
              };
            };
            var end = function(d) {
              return function(rule) {
                return function(why) {
                  if (d.phase instanceof Over) {
                    return report(d)("blocked")(rule)(new Just(why));
                  }
                  return emitThen(d)("over")(function(e) {
                    return {
                      seq: e.seq,
                      at: e.at,
                      candidate: e.candidate,
                      documents: e.documents,
                      adr: e.adr,
                      exitCode: e.exitCode,
                      kind: "over",
                      state: "blocked",
                      rule,
                      why
                    };
                  })(function(d$prime) {
                    return report(d$prime)("blocked")(rule)(new Just(why));
                  });
                };
              };
            };
            var unchanged = function(d) {
              return function(when$prime) {
                return function __do() {
                  var treeE = candidateOf(wt.path)(loopIndex(ctx))();
                  var recorded = function() {
                    var $527 = d.after === "";
                    if ($527) {
                      return d.before;
                    }
                    return d.after;
                  }();
                  if (treeE instanceof Left) {
                    'end d "docs-failed" why';
                    end(d)("candidate-changed")("the worktree cannot be read " + (when$prime + (": " + treeE.value0)))();
                    return false;
                  }
                  if (treeE instanceof Right) {
                    if (treeE.value0 === recorded) {
                      return true;
                    }
                    if (otherwise) {
                      unit;
                      end(d)("candidate-changed")("the worktree changed " + (when$prime + (" (" + (take3(12)(recorded) + (" recorded, " + (take3(12)(treeE.value0) + " now): what was verified or written is not what is there"))))))();
                      return false;
                    }
                  }
                  throw new Error("Failed pattern match at ADW.Flow.CLI (line 1837, column 5 - line 1850, column 23): " + [treeE.constructor.name]);
                };
              };
            };
            var withReq = function(t) {
              return function(d) {
                return function(rule) {
                  return function(request) {
                    return function(launch) {
                      return function(settled) {
                        var v = findAttempt(t)(request);
                        if (v instanceof Just) {
                          if (v.value0.state === "open") {
                            return launch;
                          }
                          if (v.value0.state !== "settled") {
                            return end(d)(rule)("the task controls refused the request `" + (request + "`"));
                          }
                          if (otherwise) {
                            return settled(v.value0);
                          }
                        }
                        if (v instanceof Nothing) {
                          return launch;
                        }
                        throw new Error("Failed pattern match at ADW.Flow.CLI (line 1729, column 45 - line 1734, column 22): " + [v.constructor.name]);
                      };
                    };
                  };
                };
              };
            };
            var pass = function(d) {
              if (d.phase instanceof Over) {
                return report(d)(d.phase.value0)(d.phase.value1)(Nothing.value);
              }
              return orStopM(readLedger(ctx))(function(t) {
                var $536 = isJust(t.held);
                if ($536) {
                  return function __do() {
                    mirror(ctx)(flags)();
                    return stop(6)(["the documentation in run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" is HELD (" + (fromMaybe("")(map211(function(v) {
                      return v.rule;
                    })(t.held)) + ("): " + fromMaybe("")(map211(function(v) {
                      return v.reason;
                    })(t.held)))))))), "nothing is launched past a hold; what ends it is on record, then `flow resume` goes on from the journal."])();
                  };
                }
                return act(d)(t);
              });
            };
            var launchJob = function(d) {
              return function(stage) {
                return function(role) {
                  return function(title) {
                    return function(promptE) {
                      return orStopM(promptE)(function(prompt) {
                        return function __do() {
                          var fileE = writePrompt(ctx)(stage)(1)(prompt)();
                          if (fileE instanceof Nothing) {
                            return stop(2)(["adw-flow: no free name was found for the prompt of the " + (stage + " of the documentation: nothing was dispatched")])();
                          }
                          if (fileE instanceof Just) {
                            log6("the documentation: a job of a model, " + (stage + (", role " + roleName2(role))))();
                            return job(ctx)(loopRequest(flags)(fl)(stage)(stage + ".1")("delegate")(title)(role))(argsOf(flags)(fl)(wt)(role)(fileE.value0))(false)(pass(d))();
                          }
                          throw new Error("Failed pattern match at ADW.Flow.CLI (line 1739, column 5 - line 1743, column 133): " + [fileE.constructor.name]);
                        };
                      });
                    };
                  };
                };
              };
            };
            var begin = function(d) {
              return function __do() {
                var treeE = candidateOf(wt.path)(loopIndex(ctx))();
                if (treeE instanceof Left) {
                  return end(d)("impact-failed")(treeE.value0)();
                }
                if (treeE instanceof Right) {
                  var verifiedE = verifiedOf();
                  if (verifiedE instanceof Just && verifiedE.value0 !== treeE.value0) {
                    return end(d)("candidate-changed")("the worktree is not the candidate that was verified (" + (take3(12)(verifiedE.value0) + ("): it is " + (take3(12)(treeE.value0) + ". The documentation is written for what was verified, never for another tree."))))();
                  }
                  return emitThen(d)("begin")(function(e) {
                    return {
                      seq: e.seq,
                      at: e.at,
                      documents: e.documents,
                      adr: e.adr,
                      exitCode: e.exitCode,
                      state: e.state,
                      rule: e.rule,
                      why: e.why,
                      kind: "begin",
                      candidate: treeE.value0
                    };
                  })(pass)();
                }
                throw new Error("Failed pattern match at ADW.Flow.CLI (line 1817, column 5 - line 1828, column 86): " + [treeE.constructor.name]);
              };
            };
            var act = function(d) {
              return function(t) {
                if (d.phase instanceof ReadImpact) {
                  if (d.before === "") {
                    return begin(d);
                  }
                  if (otherwise) {
                    return withReq(t)(d)("impact-failed")("impact.1")(launchJob(d)("impact")(Review.value)("the impact of the change on the documentation")(docsPrompt(ctx)(r)(fl)(wt)("impact")(Review.value)(impactInstruction)(`

## The shape of your answer
` + impactFormat)))(function(a) {
                      var $545 = a.exitCode !== 0;
                      if ($545) {
                        return end(d)("impact-failed")("the job that reads the impact ended with exit code " + show24(a.exitCode));
                      }
                      return function __do() {
                        var text = answerAt(ctx)("impact")(a.attempt)();
                        var same = unchanged(d)("while the impact was read")();
                        var $546 = !same;
                        if ($546) {
                          return unit;
                        }
                        var v = parseImpact(text);
                        if (v instanceof Left) {
                          return end(d)("impact-invalid")("the answer is not an impact that stands: " + v.value0)();
                        }
                        if (v instanceof Right) {
                          return emitThen(d)("impact")(function(e) {
                            return {
                              seq: e.seq,
                              at: e.at,
                              exitCode: e.exitCode,
                              state: e.state,
                              rule: e.rule,
                              why: e.why,
                              kind: "impact",
                              candidate: d.before,
                              documents: map35(function(v2) {
                                return v2.path;
                              })(v.value0.documents),
                              adr: v.value0.adr.proposed
                            };
                          })(pass)();
                        }
                        throw new Error("Failed pattern match at ADW.Flow.CLI (line 1759, column 24 - line 1764, column 31): " + [v.constructor.name]);
                      };
                    });
                  }
                }
                if (d.phase instanceof Write) {
                  return withReq(t)(d)("docs-failed")("write.1")(function __do() {
                    var imE = impactOf();
                    if (imE instanceof Left) {
                      return end(d)("docs-failed")(imE.value0)();
                    }
                    if (imE instanceof Right) {
                      return launchJob(d)("write")(Build.value)("the documentation of the change")(docsPrompt(ctx)(r)(fl)(wt)("write")(Build.value)(writeInstruction)(`

` + impactText(imE.value0)))();
                    }
                    throw new Error("Failed pattern match at ADW.Flow.CLI (line 1769, column 11 - line 1771, column 166): " + [imE.constructor.name]);
                  })(function(a) {
                    var $553 = a.exitCode !== 0;
                    if ($553) {
                      return end(d)("docs-failed")("the job that writes the documentation ended with exit code " + show24(a.exitCode));
                    }
                    return function __do() {
                      var treeE = candidateOf(wt.path)(loopIndex(ctx))();
                      if (treeE instanceof Left) {
                        return end(d)("docs-failed")(treeE.value0)();
                      }
                      if (treeE instanceof Right) {
                        if (treeE.value0 === d.before) {
                          return end(d)("docs-missing")("nothing changed: the documents named did not change (" + (joinWith(", ")(d.documents) + ")"))();
                        }
                        if (otherwise) {
                          var diffE = gitIn(wt.path)(["diff", "--name-status", "--no-renames", d.before, treeE.value0])();
                          var $556 = diffE.code !== 0;
                          if ($556) {
                            return end(d)("docs-failed")("the tree before the documentation and the tree after it cannot be compared (git ended with " + (show24(diffE.code) + ")"))();
                          }
                          var v = judge2(d.documents)(d.adr)(changesOf(filter(function(x) {
                            return x !== "";
                          })(split(`
`)(diffE.out))));
                          if (length(v.overreach) > 0) {
                            return end(d)("docs-overreach")("what changed is not only the documents named and a new ADR: " + (joinWith(", ")(v.overreach) + ". The verified candidate is kept"))();
                          }
                          if (length(v.missing) > 0) {
                            return end(d)("docs-missing")("documents the impact named that did not change: " + joinWith(", ")(v.missing))();
                          }
                          if (otherwise) {
                            return emitThen(d)("docs")(function(e) {
                              return {
                                seq: e.seq,
                                at: e.at,
                                documents: e.documents,
                                adr: e.adr,
                                exitCode: e.exitCode,
                                state: e.state,
                                rule: e.rule,
                                why: e.why,
                                kind: "docs",
                                candidate: treeE.value0
                              };
                            })(pass)();
                          }
                          throw new Error("Failed pattern match at ADW.Flow.CLI (line 1786, column 30 - line 1798, column 39): " + [v.constructor.name]);
                        }
                      }
                      throw new Error("Failed pattern match at ADW.Flow.CLI (line 1779, column 15 - line 1798, column 39): " + [treeE.constructor.name]);
                    };
                  });
                }
                if (d.phase instanceof Check2) {
                  return withReq(t)(d)("docs-check-failed")("docs.1")(function __do() {
                    var ok = launchCheckDocs();
                    if (ok) {
                      return pass(d)();
                    }
                    return unit;
                  })(function(a) {
                    return function __do() {
                      var same = unchanged(d)("after the documentation was written")();
                      if (same) {
                        return emitThen(d)("checked")(function(e) {
                          return {
                            seq: e.seq,
                            at: e.at,
                            candidate: e.candidate,
                            documents: e.documents,
                            adr: e.adr,
                            state: e.state,
                            rule: e.rule,
                            why: e.why,
                            kind: "checked",
                            exitCode: a.exitCode
                          };
                        })(pass)();
                      }
                      return unit;
                    };
                  });
                }
                if (d.phase instanceof Over) {
                  return report(d)(d.phase.value0)(d.phase.value1)(Nothing.value);
                }
                throw new Error("Failed pattern match at ADW.Flow.CLI (line 1745, column 13 - line 1810, column 53): " + [d.phase.constructor.name]);
              };
            };
            return orStopM(readDocs(ctx))(function(d0) {
              return function __do() {
                log6("the documentation: " + phaseName(d0.phase))();
                return pass(d0)();
              };
            });
          };
        };
      };
    };
  };
};
var runLoop = function(ctx) {
  return function(flags) {
    return function(r) {
      return function(fl) {
        return function(wt) {
          return function(checkName) {
            return function(after) {
              var verdictOf = function(l) {
                return function __do() {
                  var tE = readLedger(ctx)();
                  if (tE instanceof Left) {
                    return new Left(tE.value0);
                  }
                  if (tE instanceof Right) {
                    var v = findAttempt(tE.value0)("review." + show24(l.round));
                    if (v instanceof Nothing) {
                      return new Left("no review of round " + (show24(l.round) + " is settled"));
                    }
                    if (v instanceof Just) {
                      var text = answerAt(ctx)("review")(v.value0.attempt)();
                      return parseVerdict(fl.criteria)(text);
                    }
                    throw new Error("Failed pattern match at ADW.Flow.CLI (line 2539, column 18 - line 2543, column 49): " + [v.constructor.name]);
                  }
                  throw new Error("Failed pattern match at ADW.Flow.CLI (line 2537, column 5 - line 2543, column 49): " + [tE.constructor.name]);
                };
              };
              var report = function(l) {
                return function(state) {
                  return function(rule) {
                    return function(mwhy) {
                      var said = function() {
                        if (state === "verified") {
                          return "VERIFIED";
                        }
                        if (state === "failed") {
                          return "FAILED";
                        }
                        return "BLOCKED";
                      }();
                      return function __do() {
                        log6("the loop in run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" is " + (said + (" (" + (rule + ("): " + (ruleSaid2(rule) + (function() {
                          if (mwhy instanceof Just) {
                            return " \u2014 " + mwhy.value0;
                          }
                          if (mwhy instanceof Nothing) {
                            return "";
                          }
                          throw new Error("Failed pattern match at ADW.Flow.CLI (line 2555, column 15 - line 2557, column 28): " + [mwhy.constructor.name]);
                        }() + (`
` + ("rounds: " + (show24(l.round) + ("; reviewed: " + (show24(length(l.scores)) + ("; scores: " + (scoresText(l) + ("; the candidate last pinned: " + take3(12)(l.candidate))))))))))))))))))))();
                        return after();
                      };
                    };
                  };
                };
              };
              var readCoach = function(l) {
                return function(a) {
                  return function __do() {
                    var planText = answerAt(ctx)("coach")(a.attempt)();
                    var reviewE = verdictOf(l)();
                    var $571 = planText === "";
                    if ($571) {
                      return new Left("the coach left no answer");
                    }
                    if (reviewE instanceof Left) {
                      return new Left(reviewE.value0);
                    }
                    if (reviewE instanceof Right) {
                      var v1 = parseCoach(reviewE.value0)(planText);
                      if (v1 instanceof Left) {
                        return new Left("the answer of the coach is not a plan that covers the findings: " + v1.value0);
                      }
                      if (v1 instanceof Right) {
                        return new Right({
                          at: blankEvent2.at,
                          blocking: blankEvent2.blocking,
                          candidate: blankEvent2.candidate,
                          exitCode: blankEvent2.exitCode,
                          findings: blankEvent2.findings,
                          major: blankEvent2.major,
                          minor: blankEvent2.minor,
                          rule: blankEvent2.rule,
                          score: blankEvent2.score,
                          seq: blankEvent2.seq,
                          state: blankEvent2.state,
                          unmet: blankEvent2.unmet,
                          why: blankEvent2.why,
                          kind: "coach",
                          round: l.round,
                          request: requestId(l)
                        });
                      }
                      throw new Error("Failed pattern match at ADW.Flow.CLI (line 2529, column 22 - line 2531, column 103): " + [v1.constructor.name]);
                    }
                    throw new Error("Failed pattern match at ADW.Flow.CLI (line 2527, column 14 - line 2531, column 103): " + [reviewE.constructor.name]);
                  };
                };
              };
              var judged = function(ev) {
                if (ev.exitCode === 0) {
                  return pure22(new Right(ev));
                }
                if (otherwise) {
                  return function __do() {
                    var baseM = readIfThere(baselineFile(ctx))();
                    if (baseM instanceof Nothing) {
                      log6("the baseline of main could not be read (" + (baselineFile(ctx) + " is not there): a failure is not allowed by name"))();
                      return new Right(ev);
                    }
                    if (baseM instanceof Just) {
                      if (isNoneGiven(baseM.value0)) {
                        return new Right(ev);
                      }
                      if (otherwise) {
                        var printed = readIfThere(ctx.dir + ("/receipts/" + (ev.request + ".log")))();
                        var recordFile = runDir(ctx.agents)(ctx.workspace)(ctx.run) + ("/baseline-" + (ev.request + ".json"));
                        var failures = failuresOf(fromMaybe("")(printed));
                        var $$new = fresh(failures)(namesOf(baseM.value0));
                        var allowed = length($$new) === 0 && length(failures) > 0;
                        var why = function() {
                          if (allowed) {
                            return show24(length(failures)) + (" failures, all in the baseline of main: the receipt says exit code " + show24(ev.exitCode));
                          }
                          if (length(failures) === 0) {
                            return "the check named no failing test (exit code " + (show24(ev.exitCode) + "): nothing allows it by name");
                          }
                          if (otherwise) {
                            return "a failure that main has not: " + joinWith(", ")($$new);
                          }
                          throw new Error("Failed pattern match at ADW.Flow.CLI (line 2332, column 15 - line 2335, column 83): " + []);
                        }();
                        writePrivateExclusive(recordFile)(stringify2(enc([{
                          k: "v",
                          v: jInt(1)
                        }, {
                          k: "request",
                          v: jStr(ev.request)
                        }, {
                          k: "exitCode",
                          v: jInt(ev.exitCode)
                        }, {
                          k: "failures",
                          v: jArr(map35(jStr)(failures))
                        }, {
                          k: "baseline",
                          v: jInt(length(namesOf(baseM.value0)))
                        }, {
                          k: "new",
                          v: jArr(map35(jStr)($$new))
                        }, {
                          k: "allowedByName",
                          v: jBool(allowed)
                        }])))();
                        log6(function() {
                          if (allowed) {
                            return "verified: " + why;
                          }
                          return "BLOCKED: " + why;
                        }())();
                        return new Right(function() {
                          if (allowed) {
                            return {
                              request: ev.request,
                              at: ev.at,
                              blocking: ev.blocking,
                              candidate: ev.candidate,
                              findings: ev.findings,
                              kind: ev.kind,
                              major: ev.major,
                              minor: ev.minor,
                              round: ev.round,
                              rule: ev.rule,
                              score: ev.score,
                              seq: ev.seq,
                              state: ev.state,
                              unmet: ev.unmet,
                              exitCode: 0,
                              why
                            };
                          }
                          return ev;
                        }());
                      }
                    }
                    throw new Error("Failed pattern match at ADW.Flow.CLI (line 2317, column 9 - line 2358, column 82): " + [baseM.constructor.name]);
                  };
                }
                throw new Error("Failed pattern match at ADW.Flow.CLI (line 2313, column 3 - line 2358, column 82): " + [ev.constructor.name]);
              };
              var emitThen = function(l) {
                return function(kind) {
                  return function(fill) {
                    return function(next) {
                      return orStopM(emit2(ctx)(l)(fill))(function(l$prime) {
                        return function __do() {
                          mirror(ctx)(flags)();
                          var stopIt = testStop(kind)();
                          if (stopIt) {
                            return stop(0)(["STOPPED BY THE TEST HOOK after `" + (kind + ("` (event " + (show24(l$prime.seqOf) + " of the journal): `flow resume` goes on from the journal")))])();
                          }
                          return next(l$prime)();
                        };
                      });
                    };
                  };
                };
              };
              var end = function(l) {
                return function(state) {
                  return function(rule) {
                    return function(why) {
                      if (l.phase instanceof Over2) {
                        return report(l)(state)(rule)(new Just(why));
                      }
                      return emitThen(l)("over")(function(v) {
                        return {
                          seq: v.seq,
                          at: v.at,
                          request: v.request,
                          exitCode: v.exitCode,
                          candidate: v.candidate,
                          score: v.score,
                          blocking: v.blocking,
                          major: v.major,
                          minor: v.minor,
                          unmet: v.unmet,
                          findings: v.findings,
                          kind: "over",
                          round: l.round,
                          state,
                          rule,
                          why
                        };
                      })(function(l$prime) {
                        return report(l$prime)(state)(rule)(new Just(why));
                      });
                    };
                  };
                };
              };
              var unchanged = function(l) {
                return function(next) {
                  return orStopM(candidateOf(wt.path)(loopIndex(ctx)))(function(now) {
                    var $587 = now === l.candidate;
                    if ($587) {
                      return next(l);
                    }
                    return end(l)("blocked")("candidate-changed")("the worktree changed since round " + (show24(l.round) + (" pinned " + (take3(12)(l.candidate) + (" (it is " + (take3(12)(now) + "): what was verified is not what is there"))))));
                  });
                };
              };
              var dispatchCheck = function(l) {
                return function(stage) {
                  return function(argv) {
                    return dispatch({
                      id: ctx.id,
                      dir: ctx.dir,
                      ledgerDir: ctx.ledgerDir,
                      statePath: ctx.statePath,
                      script: ctx.script,
                      exec: ctx.exec,
                      myPid: ctx.myPid,
                      agents: ctx.agents,
                      workspace: ctx.workspace,
                      run: ctx.run,
                      stages: ctx.stages,
                      childCwd: wt.path
                    })(loopRequest(flags)(fl)(stage)(requestId(l))("check")(function() {
                      var $588 = stage === "final";
                      if ($588) {
                        return "the final checks";
                      }
                      return "the check of the round";
                    }())(Build.value))(false)(argv);
                  };
                };
              };
              var countOf = function(severity) {
                return function(v) {
                  return length(filter(function(x) {
                    return x.severity === severity;
                  })(v.findings));
                };
              };
              var readVerdict = function(l) {
                return function(a) {
                  return function __do() {
                    var text = answerAt(ctx)("review")(a.attempt)();
                    var $589 = text === "";
                    if ($589) {
                      return new Left("the review left no answer");
                    }
                    var v = parseVerdict(fl.criteria)(text);
                    if (v instanceof Left) {
                      return new Left("the answer of the review is not a verdict that stands: " + v.value0);
                    }
                    if (v instanceof Right) {
                      return new Right({
                        at: blankEvent2.at,
                        candidate: blankEvent2.candidate,
                        exitCode: blankEvent2.exitCode,
                        rule: blankEvent2.rule,
                        seq: blankEvent2.seq,
                        state: blankEvent2.state,
                        why: blankEvent2.why,
                        kind: "verdict",
                        round: l.round,
                        request: requestId(l),
                        score: v.value0.score,
                        blocking: countOf("blocking")(v.value0),
                        major: countOf("major")(v.value0),
                        minor: countOf("minor")(v.value0),
                        unmet: length(filter(function($709) {
                          return !function(v3) {
                            return v3.met;
                          }($709);
                        })(v.value0.criteria)),
                        findings: map35(function(v3) {
                          return v3.id;
                        })(v.value0.findings)
                      });
                    }
                    throw new Error("Failed pattern match at ADW.Flow.CLI (line 2504, column 14 - line 2519, column 16): " + [v.constructor.name]);
                  };
                };
              };
              var coachAnswer = function(l) {
                return function __do() {
                  var tE = readLedger(ctx)();
                  var found = function() {
                    if (tE instanceof Right) {
                      return findAttempt(tE.value0)("coach." + show24(l.round));
                    }
                    if (tE instanceof Left) {
                      return Nothing.value;
                    }
                    throw new Error("Failed pattern match at ADW.Flow.CLI (line 2493, column 15 - line 2495, column 26): " + [tE.constructor.name]);
                  }();
                  if (found instanceof Just) {
                    return answerAt(ctx)("coach")(found.value0.attempt)();
                  }
                  if (found instanceof Nothing) {
                    return "(the plan of the coach of the round was not kept)";
                  }
                  throw new Error("Failed pattern match at ADW.Flow.CLI (line 2496, column 5 - line 2498, column 74): " + [found.constructor.name]);
                };
              };
              var buildOf = commandOf2(fl)("build");
              var toBuild = function(l) {
                return function(n) {
                  return length(buildOf) > 0 && l.built !== n;
                };
              };
              var withRequestOf = function(rid) {
                return function(l) {
                  return function(t) {
                    return function(rule) {
                      return function(launch) {
                        return function(read) {
                          return function(onBad) {
                            var v = findAttempt(t)(rid);
                            if (v instanceof Just) {
                              if (v.value0.state === "open") {
                                return function __do() {
                                  log6("the request `" + (rid + "` is reserved and not settled: it is looked up, never launched again"))();
                                  return launch();
                                };
                              }
                              if (v.value0.state !== "settled") {
                                return end(l)("blocked")(rule)("the request `" + (rid + "` was refused by the task controls"));
                              }
                              if (v.value0.exitCode !== 0 && v.value0.rkind !== "check") {
                                return end(l)("blocked")(rule)("the request `" + (rid + ("` ended with exit code " + show24(v.value0.exitCode))));
                              }
                              if (otherwise) {
                                return function __do() {
                                  var readE = read(v.value0)();
                                  if (readE instanceof Left) {
                                    return onBad(readE.value0)();
                                  }
                                  if (readE instanceof Right) {
                                    var stopIt = testStopBefore(readE.value0.kind)();
                                    if (stopIt) {
                                      return stop(0)(["STOPPED BY THE TEST HOOK before `" + (readE.value0.kind + ("` (the request `" + (rid + "` settled; its event is not in the journal): `flow resume` goes on from the journal")))])();
                                    }
                                    return emitThen(l)(readE.value0.kind)(function(v1) {
                                      return readE.value0;
                                    })(pass)();
                                  }
                                  throw new Error("Failed pattern match at ADW.Flow.CLI (line 2246, column 11 - line 2255, column 60): " + [readE.constructor.name]);
                                };
                              }
                            }
                            if (v instanceof Nothing) {
                              return launch;
                            }
                            throw new Error("Failed pattern match at ADW.Flow.CLI (line 2231, column 50 - line 2256, column 22): " + [v.constructor.name]);
                          };
                        };
                      };
                    };
                  };
                };
              };
              var withRequest = function(l) {
                return withRequestOf(requestId(l))(l);
              };
              var pass = function(l) {
                if (l.phase instanceof Over2) {
                  return report(l)(l.phase.value0)(l.phase.value1)(Nothing.value);
                }
                return orStopM(readLedger(ctx))(function(t) {
                  var $607 = isJust(t.held);
                  if ($607) {
                    return function __do() {
                      mirror(ctx)(flags)();
                      return stop(6)(["the loop in run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" is HELD (" + (fromMaybe("")(map211(function(v) {
                        return v.rule;
                      })(t.held)) + ("): " + fromMaybe("")(map211(function(v) {
                        return v.reason;
                      })(t.held)))))))), "nothing is launched past a hold. `task status --id " + (ctx.workspace + (" --run " + (ctx.run + ("` says what ends it (a recorded extension, an approval, a reconciliation); then `flow resume --id " + (ctx.workspace + (" --run " + (ctx.run + "` goes on from the journal of the loop.")))))))])();
                    };
                  }
                  return act(l)(t);
                });
              };
              var launchReview = function(l) {
                return launchJob(l)("review")(Review.value)("the verdict of the round")(loopPrompt(ctx)(r)(fl)(wt)(l)("review")(Review.value)(reviewInstruction)(criteriaText(fl) + (`

## The shape of your answer
` + verdictFormat(fl.criteria))));
              };
              var launchJob = function(l) {
                return function(stage) {
                  return function(role) {
                    return function(title) {
                      return function(promptE) {
                        return orStopM(promptE)(function(prompt) {
                          return function __do() {
                            var fileE = writePrompt(ctx)(stage)(l.round)(prompt)();
                            if (fileE instanceof Nothing) {
                              return stop(2)(["adw-flow: no free name was found for the prompt of the " + (stage + (" of round " + (show24(l.round) + ": nothing was dispatched")))])();
                            }
                            if (fileE instanceof Just) {
                              log6("round " + (show24(l.round) + (": a job of a model, " + (stage + (", role " + roleName2(role))))))();
                              return job(ctx)(loopRequest(flags)(fl)(stage)(requestId(l))("delegate")(title)(role))(argsOf(flags)(fl)(wt)(role)(fileE.value0))(false)(pass(l))();
                            }
                            throw new Error("Failed pattern match at ADW.Flow.CLI (line 2443, column 5 - line 2447, column 133): " + [fileE.constructor.name]);
                          };
                        });
                      };
                    };
                  };
                };
              };
              var launchCorrect = function(l) {
                return function(why) {
                  return function __do() {
                    var given = function() {
                      var $610 = why === "verify-failed";
                      if ($610) {
                        var tailPrinted = tailOf(ctx.dir + ("/receipts/verify." + (show24(l.round) + ".log")))();
                        var baseM = readIfThere(baselineFile(ctx))();
                        var printedM = readIfThere(ctx.dir + ("/receipts/verify." + (show24(l.round) + ".log")))();
                        var newNames = function() {
                          if (baseM instanceof Just && (printedM instanceof Just && !isNoneGiven(baseM.value0))) {
                            return fresh(failuresOf(printedM.value0))(namesOf(baseM.value0));
                          }
                          return [];
                        }();
                        var named = function() {
                          var $615 = length(newNames) === 0;
                          if ($615) {
                            return "";
                          }
                          return `## The failures that main has NOT (the others are in its baseline, allowed by name)

` + (joinWith(`
`)(map35(function(name) {
                            return "- " + name;
                          })(newNames)) + `

`);
                        }();
                        return named + tailPrinted;
                      }
                      var $616 = why === "build-failed";
                      if ($616) {
                        return tailOf(ctx.dir + ("/receipts/build." + (show24(l.round) + ".log")))();
                      }
                      return coachAnswer(l)();
                    }();
                    return launchJob(l)("correct")(Build.value)("the correction of the round")(loopPrompt(ctx)(r)(fl)(wt)(l)("correct")(Build.value)(correctInstruction)(`## What this correction answers

` + given))();
                  };
                };
              };
              var launchCoach = function(l) {
                return orStopM(verdictOf(l))(function(v) {
                  return launchJob(l)("coach")(Review.value)("the plan of the coach")(loopPrompt(ctx)(r)(fl)(wt)(l)("coach")(Review.value)(coachInstruction)("## The verdict of the review (round " + (show24(l.round) + (`)

` + (verdictText(v) + (`

## The shape of your answer
` + coachFormat(v)))))));
                });
              };
              var launchCheck = function(l) {
                return function(stage) {
                  return function(argv) {
                    if (argv.length === 0) {
                      return stop(2)(["adw-flow: the check `" + (stage + "` has no command in the flow of this run")]);
                    }
                    return function __do() {
                      log6("round " + (show24(l.round) + (": the check `" + (stage + ("`, `" + (joinWith(" ")(argv) + ("`" + function() {
                        var $618 = stage === "final";
                        if ($618) {
                          return " (once, on the candidate that was accepted)";
                        }
                        return "";
                      }())))))))();
                      var outE = function() {
                        var $619 = stage !== "final";
                        if ($619) {
                          var out = dispatchCheck(l)(stage)(argv)();
                          return new Right(out);
                        }
                        return underHeavyLock(ctx)(flags)("adw: the final checks of run " + (ctx.run + (", workspace " + (ctx.workspace + (", " + wt.path)))))(function __do() {
                          var out = dispatchCheck(l)(stage)(argv)();
                          return new Right(out);
                        })();
                      }();
                      if (outE instanceof Left) {
                        return stop(3)(["the loop in run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" is PAUSED before its final checks: the lock of the machine was not taken (" + (outE.value0 + "). Nothing was launched."))))), "`flow resume --id " + (ctx.workspace + (" --run " + (ctx.run + "` takes the lock when it can, and goes on from the journal of the loop.")))])();
                      }
                      if (outE instanceof Right) {
                        log6(joinWith(`
`)(outE.value0.said))();
                        var $622 = outE.value0.kind === "settled" || outE.value0.kind === "settled-before";
                        if ($622) {
                          return pass(l)();
                        }
                        mirror(ctx)(flags)();
                        return stop(function() {
                          var $623 = outE.value0.code === 0;
                          if ($623) {
                            return 3;
                          }
                          return outE.value0.code;
                        }())([function() {
                          var $624 = outE.value0.kind === "held";
                          if ($624) {
                            return "the loop in run " + (ctx.run + (" of the workspace " + (ctx.workspace + " is HELD: the request `")));
                          }
                          return "the loop stops here: the request `";
                        }() + (requestId(l) + ("` was not launched (" + (outE.value0.kind + ")."))), "what ends it is on record (an extension, an approval); then `flow resume --id " + (ctx.workspace + (" --run " + (ctx.run + "` goes on from the journal of the loop.")))])();
                      }
                      throw new Error("Failed pattern match at ADW.Flow.CLI (line 2377, column 7 - line 2402, column 18): " + [outE.constructor.name]);
                    };
                  };
                };
              };
              var launchBuild = function(l) {
                return function(n) {
                  if (buildOf.length === 0) {
                    return pure22(unit);
                  }
                  return function __do() {
                    log6("round " + (show24(n) + (": the build of the round, `" + (joinWith(" ")(buildOf) + "` (a command of the operator, before the candidate is pinned)"))))();
                    var out = dispatch({
                      id: ctx.id,
                      dir: ctx.dir,
                      ledgerDir: ctx.ledgerDir,
                      statePath: ctx.statePath,
                      script: ctx.script,
                      exec: ctx.exec,
                      myPid: ctx.myPid,
                      agents: ctx.agents,
                      workspace: ctx.workspace,
                      run: ctx.run,
                      stages: ctx.stages,
                      childCwd: wt.path
                    })(loopRequest(flags)(fl)("build")("build." + show24(n))("check")("the build of the round")(Build.value))(false)(buildOf)();
                    log6(joinWith(`
`)(out.said))();
                    var $627 = out.kind === "settled" || out.kind === "settled-before";
                    if ($627) {
                      return pass(l)();
                    }
                    mirror(ctx)(flags)();
                    return stop(function() {
                      var $628 = out.code === 0;
                      if ($628) {
                        return 3;
                      }
                      return out.code;
                    }())([function() {
                      var $629 = out.kind === "held";
                      if ($629) {
                        return "the loop in run " + (ctx.run + (" of the workspace " + (ctx.workspace + " is HELD: the request `")));
                      }
                      return "the loop stops here: the request `";
                    }() + ("build." + (show24(n) + ("` (" + (out.kind + ")")))), joinWith(`
`)(out.said)])();
                  };
                };
              };
              var act = function(l) {
                return function(t) {
                  if (l.phase instanceof OpenRound) {
                    if (toBuild(l)(l.phase.value0)) {
                      return withRequestOf("build." + show24(l.phase.value0))(l)(t)("build-failed")(launchBuild(l)(l.phase.value0))(function(a) {
                        return pure22(new Right({
                          at: blankEvent2.at,
                          blocking: blankEvent2.blocking,
                          candidate: blankEvent2.candidate,
                          findings: blankEvent2.findings,
                          major: blankEvent2.major,
                          minor: blankEvent2.minor,
                          rule: blankEvent2.rule,
                          score: blankEvent2.score,
                          seq: blankEvent2.seq,
                          state: blankEvent2.state,
                          unmet: blankEvent2.unmet,
                          why: blankEvent2.why,
                          kind: "build",
                          round: l.phase.value0,
                          request: "build." + show24(l.phase.value0),
                          exitCode: a.exitCode
                        }));
                      })(function(why) {
                        return end(l)("blocked")("build-failed")(why);
                      });
                    }
                    if (otherwise) {
                      return orStopM(candidateOf(wt.path)(loopIndex(ctx)))(function(cand) {
                        return emitThen(l)("round")(function(v) {
                          return {
                            seq: v.seq,
                            at: v.at,
                            request: v.request,
                            exitCode: v.exitCode,
                            score: v.score,
                            blocking: v.blocking,
                            major: v.major,
                            minor: v.minor,
                            unmet: v.unmet,
                            findings: v.findings,
                            state: v.state,
                            rule: v.rule,
                            why: v.why,
                            kind: "round",
                            round: l.phase.value0,
                            candidate: cand
                          };
                        })(pass);
                      });
                    }
                  }
                  if (l.phase instanceof VerifyRound) {
                    return withRequest(l)(t)("verify-failed")(launchCheck(l)("verify")(commandOf2(fl)(checkName)))(function(a) {
                      return judged({
                        why: blankEvent2.why,
                        at: blankEvent2.at,
                        blocking: blankEvent2.blocking,
                        candidate: blankEvent2.candidate,
                        findings: blankEvent2.findings,
                        major: blankEvent2.major,
                        minor: blankEvent2.minor,
                        rule: blankEvent2.rule,
                        score: blankEvent2.score,
                        seq: blankEvent2.seq,
                        state: blankEvent2.state,
                        unmet: blankEvent2.unmet,
                        kind: "verify",
                        round: l.round,
                        request: requestId(l),
                        exitCode: a.exitCode
                      });
                    })(function(why) {
                      return end(l)("blocked")("verify-failed")(why);
                    });
                  }
                  if (l.phase instanceof ReviewRound) {
                    return unchanged(l)(function(l$prime) {
                      return withRequest(l$prime)(t)("review-failed")(launchReview(l$prime))(readVerdict(l$prime))(end(l$prime)("blocked")("verdict-invalid"));
                    });
                  }
                  if (l.phase instanceof CoachRound) {
                    return withRequest(l)(t)("coach-failed")(launchCoach(l))(readCoach(l))(end(l)("blocked")("coach-invalid"));
                  }
                  if (l.phase instanceof CorrectRound) {
                    return withRequest(l)(t)("correct-failed")(launchCorrect(l)(l.phase.value0))(function(v) {
                      return pure22(new Right({
                        at: blankEvent2.at,
                        blocking: blankEvent2.blocking,
                        candidate: blankEvent2.candidate,
                        exitCode: blankEvent2.exitCode,
                        findings: blankEvent2.findings,
                        major: blankEvent2.major,
                        minor: blankEvent2.minor,
                        rule: blankEvent2.rule,
                        score: blankEvent2.score,
                        seq: blankEvent2.seq,
                        state: blankEvent2.state,
                        unmet: blankEvent2.unmet,
                        why: blankEvent2.why,
                        kind: "corrected",
                        round: l.round,
                        request: requestId(l)
                      }));
                    })(end(l)("blocked")("correct-failed"));
                  }
                  if (l.phase instanceof FinalChecks) {
                    return unchanged(l)(function(l$prime) {
                      return withRequest(l$prime)(t)("final-failed")(launchCheck(l$prime)("final")(commandOf2(fl)("final")))(function(a) {
                        return judged({
                          why: blankEvent2.why,
                          at: blankEvent2.at,
                          blocking: blankEvent2.blocking,
                          findings: blankEvent2.findings,
                          major: blankEvent2.major,
                          minor: blankEvent2.minor,
                          rule: blankEvent2.rule,
                          score: blankEvent2.score,
                          seq: blankEvent2.seq,
                          state: blankEvent2.state,
                          unmet: blankEvent2.unmet,
                          kind: "final",
                          round: l$prime.round,
                          request: requestId(l$prime),
                          exitCode: a.exitCode,
                          candidate: l$prime.candidate
                        });
                      })(end(l$prime)("blocked")("final-failed"));
                    });
                  }
                  if (l.phase instanceof Over2) {
                    return report(l)(l.phase.value0)(l.phase.value1)(Nothing.value);
                  }
                  throw new Error("Failed pattern match at ADW.Flow.CLI (line 2276, column 13 - line 2305, column 53): " + [l.phase.constructor.name]);
                };
              };
              return orStopM(readLoop(ctx))(function(l0) {
                return function __do() {
                  log6("the loop: round " + (show24(l0.round) + (", " + phaseName2(l0.phase))))();
                  return pass(l0)();
                };
              });
            };
          };
        };
      };
    };
  };
};
var drive2 = function(ctx) {
  return function(flags) {
    return function(r) {
      return function(fl) {
        return function(wt) {
          return function(retry) {
            var afterStep = function(step) {
              return orStopM(readLedger(ctx))(function(t2) {
                return function __do() {
                  keepAnswer(ctx)(step)(t2)();
                  mirror(ctx)(flags)();
                  return drive2(ctx)(flags)(r)(fl)(wt)(false)();
                };
              });
            };
            var runStep = function(t) {
              return function(s) {
                return function(n) {
                  var v = find2(function(x) {
                    return x.name === s.name;
                  })(r.steps);
                  if (v instanceof Nothing) {
                    return stop(3)(["adw-flow: the step `" + (s.name + ("` is not a step of the recipe `" + (r.name + "`")))]);
                  }
                  if (v instanceof Just) {
                    if (v.value0.kind instanceof Model) {
                      return function __do() {
                        log6(stepLine(r)(s)(n) + (": a job of a model, role " + roleName2(v.value0.kind.value0)))();
                        var before = beforeOf(ctx)(r)(t)();
                        var prompt = promptText({
                          workspace: ctx.workspace,
                          run: ctx.run,
                          worktree: wt.path,
                          branch: wt.branch
                        })(fl)(r)(v.value0)("attempt " + (show24(n) + (" of " + show24(attemptCap))))(before);
                        var fileE = writePrompt(ctx)(s.name)(n)(prompt)();
                        if (fileE instanceof Nothing) {
                          return stop(2)(["adw-flow: no free name was found for the prompt of " + (s.name + ("." + (show24(n) + ": nothing was dispatched")))])();
                        }
                        if (fileE instanceof Just) {
                          return job(ctx)(requestOf3(flags)(r)(v.value0)(n))(argsOf(flags)(fl)(wt)(v.value0.kind.value0)(fileE.value0))(false)(afterStep(v.value0))();
                        }
                        throw new Error("Failed pattern match at ADW.Flow.CLI (line 836, column 9 - line 838, column 116): " + [fileE.constructor.name]);
                      };
                    }
                    if (v.value0.kind instanceof Check) {
                      var v1 = find2(function(c) {
                        return c.name === v.value0.kind.value0 && length(c.argv) > 0;
                      })(fl.checks);
                      if (v1 instanceof Nothing) {
                        return stop(2)(["adw-flow: the check `" + (v.value0.kind.value0 + "` has no command in the flow of this run")]);
                      }
                      if (v1 instanceof Just) {
                        return function __do() {
                          log6(stepLine(r)(s)(n) + (": a check, `" + (joinWith(" ")(v1.value0.argv) + ("`, in " + wt.path))))();
                          var out = dispatch({
                            id: ctx.id,
                            dir: ctx.dir,
                            ledgerDir: ctx.ledgerDir,
                            statePath: ctx.statePath,
                            script: ctx.script,
                            exec: ctx.exec,
                            myPid: ctx.myPid,
                            agents: ctx.agents,
                            workspace: ctx.workspace,
                            run: ctx.run,
                            stages: ctx.stages,
                            childCwd: wt.path
                          })(requestOf3(flags)(r)(v.value0)(n))(false)(v1.value0.argv)();
                          log6(joinWith(`
`)(out.said))();
                          return afterStep(v.value0)();
                        };
                      }
                      throw new Error("Failed pattern match at ADW.Flow.CLI (line 839, column 21 - line 845, column 25): " + [v1.constructor.name]);
                    }
                    if (v.value0.kind instanceof Loop2) {
                      return runLoop(ctx)(flags)(r)(fl)(wt)(v.value0.kind.value0)(afterStep(v.value0));
                    }
                    if (v.value0.kind instanceof DocsStep) {
                      return runDocs(ctx)(flags)(r)(fl)(wt)(afterStep(v.value0));
                    }
                    throw new Error("Failed pattern match at ADW.Flow.CLI (line 826, column 18 - line 847, column 61): " + [v.value0.kind.constructor.name]);
                  }
                  throw new Error("Failed pattern match at ADW.Flow.CLI (line 824, column 19 - line 847, column 61): " + [v.constructor.name]);
                };
              };
            };
            return function __do() {
              var tE = readLedger(ctx)();
              if (tE instanceof Left) {
                return stop(2)(["adw-flow: the ledger of the run cannot be read: " + tE.value0])();
              }
              if (tE instanceof Right) {
                if (!tE.value0.opened) {
                  return stop(2)(["adw-flow: the task of the run is not opened"])();
                }
                if (otherwise) {
                  if (tE.value0.held instanceof Just && tE.value0.held.value0.rule === "quota-window") {
                    return withRoom(ctx)(argsOf(flags)(fl)(wt)(Review.value)(""))(function(said) {
                      return function(room) {
                        return function __do() {
                          log6(joinWith(`
`)(said))();
                          if (room) {
                            return drive2(ctx)(flags)(r)(fl)(wt)(retry)();
                          }
                          return stop(6)(["the flow `" + (r.name + ("` in run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" is HELD (" + (tE.value0.held.value0.rule + ("): " + fromMaybe(tE.value0.held.value0.reason)(head(said)))))))))), "the window of the plan was read again just now, and still has no room. A resume reads it again and goes on from where the run stands when it has room (`flow resume --id " + (ctx.workspace + (" --run " + (ctx.run + "`); --quota-limit says how much room a launch needs.")))])();
                        };
                      };
                    })();
                  }
                  if (tE.value0.held instanceof Just) {
                    return stop(6)(["the flow `" + (r.name + ("` in run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" is HELD (" + (tE.value0.held.value0.rule + ("): " + tE.value0.held.value0.reason)))))))), "the hold is a record of the ledger of the run. `task status --id " + (ctx.workspace + (" --run " + (ctx.run + ("` says what ends it (a recorded extension, an approval, a reconciliation); then `flow resume --id " + (ctx.workspace + (" --run " + (ctx.run + "`.")))))))])();
                  }
                  if (tE.value0.held instanceof Nothing) {
                    return orStopM(readLoop(ctx))(function(l) {
                      return orStopM(readDocs(ctx))(function(d) {
                        var v = plan(r)(tE.value0)({
                          loop: loopStateOf(l),
                          docs: docsStateOf(d)
                        }).current;
                        if (v instanceof Nothing) {
                          return doneOf(ctx)(flags)(r)(fl)(wt);
                        }
                        if (v instanceof Just) {
                          if (v.value0.state === "pending" || v.value0.state === "open") {
                            return runStep(tE.value0)(v.value0)(function() {
                              var $653 = v.value0.state === "open";
                              if ($653) {
                                return v.value0.attempts;
                              }
                              return v.value0.attempts + 1 | 0;
                            }());
                          }
                          if (retry && v.value0.attempts < attemptCap) {
                            return runStep(tE.value0)(v.value0)(v.value0.attempts + 1 | 0);
                          }
                          if (otherwise) {
                            return blockedOf(ctx)(r)(v.value0)(l);
                          }
                        }
                        throw new Error("Failed pattern match at ADW.Flow.CLI (line 817, column 80 - line 822, column 49): " + [v.constructor.name]);
                      });
                    })();
                  }
                  throw new Error("Failed pattern match at ADW.Flow.CLI (line 791, column 22 - line 822, column 49): " + [tE.value0.held.constructor.name]);
                }
              }
              throw new Error("Failed pattern match at ADW.Flow.CLI (line 787, column 3 - line 822, column 49): " + [tE.constructor.name]);
            };
          };
        };
      };
    };
  };
};
var resumeWith = function(flags) {
  return function(retry) {
    return function(ctx) {
      return function __do() {
        var endedE = runIsEnded(ctx)();
        var keptE = readFlow(ctx)();
        if (endedE instanceof Left) {
          return stop(2)(["adw-flow: " + endedE.value0])();
        }
        if (keptE instanceof Left) {
          return stop(2)(["adw-flow: " + keptE.value0])();
        }
        if (endedE instanceof Right && endedE.value0) {
          return stop(2)(["adw-flow: the run " + (ctx.run + (" was ended (a record of its ledger says so): nothing is dispatched in it. A new run starts with `flow start --id " + (ctx.workspace + " \u2026`")))])();
        }
        if (endedE instanceof Right && (!endedE.value0 && keptE instanceof Right)) {
          var standingE = verify(ctx.run)(keptE.value0.worktree)();
          if (standingE instanceof Left) {
            return stop(2)(["adw-flow: the worktree of the run does not stand as it was recorded: " + standingE.value0, "nothing was dispatched"])();
          }
          if (standingE instanceof Right) {
            (function() {
              if (retry) {
                return log6("--retry: a step that failed is tried once more (when it has tries left)")();
              }
              return unit;
            })();
            return underRunLock(ctx)(drive2(ctx)(flags)(keptE.value0.recipe)(keptE.value0.flow)(keptE.value0.worktree)(retry))();
          }
          throw new Error("Failed pattern match at ADW.Flow.CLI (line 773, column 7 - line 778, column 87): " + [standingE.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Flow.CLI (line 763, column 3 - line 778, column 87): " + [endedE.constructor.name, keptE.constructor.name]);
      };
    };
  };
};
var startRun = function(flags) {
  return function(agents) {
    return function(source) {
      return function(r) {
        return function(fl) {
          return function(w) {
            return function __do() {
              var baseE = baselineGiven(flags)();
              var runE = function() {
                if (baseE instanceof Left) {
                  return new Left(baseE.value0);
                }
                if (baseE instanceof Right) {
                  var v = givenOrNothing(f2("run")("")(flags));
                  if (v instanceof Just) {
                    return resolveRun(agents)(w.id)(new Just(v.value0))();
                  }
                  if (v instanceof Nothing) {
                    return createRun(agents)(w.id)("flow " + r.name)();
                  }
                  throw new Error("Failed pattern match at ADW.Flow.CLI (line 674, column 16 - line 676, column 59): " + [v.constructor.name]);
                }
                throw new Error("Failed pattern match at ADW.Flow.CLI (line 672, column 11 - line 676, column 59): " + [baseE.constructor.name]);
              }();
              return orStopM(pure22(runE))(function(run) {
                return orStopM(ctxOf2(agents)(w.id)(new Just(run.id)))(function(ctx) {
                  return function __do() {
                    var hasFlow = pathExists(flowFile(ctx))();
                    var hasWorktree = pathExists(worktreeFile(ctx))();
                    return orStopM(runIsEnded(ctx))(function(ended) {
                      var endedSaid = ["adw-flow: the run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" was ended (a record of its ledger says so): nothing is dispatched in it. A new run starts with `flow start --id " + (ctx.workspace + " \u2026`")))))];
                      var $672 = hasFlow || hasWorktree;
                      if ($672) {
                        return stop(2)(["adw-flow: the run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" was given a flow already: go on with `flow resume --id " + (ctx.workspace + (" --run " + (ctx.run + "`, or start a new run")))))))]);
                      }
                      if (ended) {
                        return stop(2)(endedSaid);
                      }
                      return orStopM(readLedger(ctx))(function(t) {
                        return orStop(function() {
                          if (t.opened) {
                            return new Right(unit);
                          }
                          return needAllowances(flags);
                        }())(function(v) {
                          var fresh = {
                            source,
                            base: fl.base,
                            path: destination(source)(run.id),
                            branch: branchName(w.id)(run.id)
                          };
                          return orStopM(pure22(baseE))(function(baseline) {
                            return orStopM(make(fresh))(function(wt) {
                              return function __do() {
                                var wroteWorktree = writePrivateExclusive(worktreeFile(ctx))(encodeWorktree(wt))();
                                var wroteFlow = function() {
                                  if (wroteWorktree) {
                                    return writePrivateExclusive(flowFile(ctx))(encodeFlow(fl))();
                                  }
                                  return false;
                                }();
                                var wroteBaseline = function() {
                                  var $676 = !(wroteWorktree && wroteFlow) || !fl.graded;
                                  if ($676) {
                                    return true;
                                  }
                                  return writePrivateExclusive(baselineFile(ctx))(fromMaybe(noneGiven)(baseline))();
                                }();
                                var $677 = !(wroteWorktree && (wroteFlow && wroteBaseline));
                                if ($677) {
                                  return stop(2)(["adw-flow: the flow of the run " + (ctx.run + (" could not be recorded (" + (flowFile(ctx) + (", " + (worktreeFile(ctx) + (", " + (baselineFile(ctx) + ("): the worktree " + (wt.path + " was made; nothing was dispatched")))))))))])();
                                }
                                (function() {
                                  if (t.opened) {
                                    return unit;
                                  }
                                  return opened(ctx)(flags)();
                                })();
                                return orStopM(readLedger(ctx))(function(t2) {
                                  var $679 = !t2.opened;
                                  if ($679) {
                                    return stop(2)(["adw-flow: the task of the run was not opened: nothing was dispatched. Give its allowances (--calls <n> --time-ms <n> [--tokens <n>])"]);
                                  }
                                  return function __do() {
                                    log6("the run " + (ctx.run + (" of the workspace " + (ctx.workspace + (" takes the flow `" + (r.name + ("`: " + (show24(length(r.steps)) + " steps"))))))))();
                                    log6("its worktree: " + (wt.path + (" (branch " + (wt.branch + (", from the commit " + (take3(12)(wt.base) + ")"))))))();
                                    (function() {
                                      if (baseline instanceof Just) {
                                        return log6("the baseline of main: " + (show24(length(namesOf(baseline.value0))) + " failing name(s) are allowed by name (--baseline): a check that failed and whose failures are all in it is verified"))();
                                      }
                                      if (baseline instanceof Nothing) {
                                        return unit;
                                      }
                                      throw new Error("Failed pattern match at ADW.Flow.CLI (line 735, column 19 - line 741, column 41): " + [baseline.constructor.name]);
                                    })();
                                    return underRunLock(ctx)(drive2(ctx)(flags)(r)(fl)(wt)(false))();
                                  };
                                })();
                              };
                            });
                          });
                        });
                      });
                    })();
                  };
                });
              })();
            };
          };
        };
      };
    };
  };
};
var agentsDir = function(given) {
  return function __do() {
    var there = pathExists(given)();
    if (there) {
      return realPath(given)();
    }
    makeDirs(given)();
    return realPath(given)();
  };
};
var startOf = function(flags) {
  return function(shadow) {
    return function(graded) {
      return function(docs) {
        if (shadow) {
          return previewOf(flags)(graded)(docs);
        }
        if (otherwise) {
          var repoGiven = f2("repo")(".")(flags);
          return function __do() {
            var repoThere = pathExists(repoGiven)();
            var $687 = !repoThere;
            if ($687) {
              return stop(2)(["adw-flow: --repo: the folder " + (repoGiven + " is not there")])();
            }
            var source = realPath(repoGiven)();
            return orStopM(resolveBase(source)(f2("base")("HEAD")(flags)))(function(base) {
              return orStop(flowFrom(base)(flags)(graded)(docs))(function(v) {
                var recipe = recipeFor(graded)(docs)(v.recipe);
                return orStop(function() {
                  var $689 = isJust(givenOrNothing(f2("run")("")(flags)));
                  if ($689) {
                    return new Right(unit);
                  }
                  return needAllowances(flags);
                }())(function(v1) {
                  return orStopM(baselineGiven(flags))(function(v2) {
                    return function __do() {
                      var agents = agentsDir(f2("agents-dir")("agents")(flags))();
                      var wE = function() {
                        var v3 = givenOrNothing(f2("id")("")(flags));
                        if (v3 instanceof Just) {
                          return readWorkspace(agents)(v3.value0)();
                        }
                        if (v3 instanceof Nothing) {
                          return createWorkspace(agents)({
                            description: "flow " + (recipe.name + (": " + take3(120)(v.flow.request))),
                            repository: basename(source),
                            issues: v.flow.issues,
                            parent: Nothing.value
                          })();
                        }
                        throw new Error("Failed pattern match at ADW.Flow.CLI (line 652, column 23 - line 660, column 24): " + [v3.constructor.name]);
                      }();
                      return orStopM(pure22(wE))(function(w) {
                        return startRun(flags)(agents)(source)(recipe)(v.flow)(w);
                      })();
                    };
                  });
                });
              });
            })();
          };
        }
        throw new Error("Failed pattern match at ADW.Flow.CLI (line 628, column 1 - line 628, column 65): " + [flags.constructor.name, shadow.constructor.name, graded.constructor.name, docs.constructor.name]);
      };
    };
  };
};
var withRun = function(flags) {
  return function(command) {
    var v = givenOrNothing(f2("id")("")(flags));
    if (v instanceof Nothing) {
      return refuseWith("adw-flow")("no --id <workspace>");
    }
    if (v instanceof Just) {
      return function __do() {
        var agents = agentsDir(f2("agents-dir")("agents")(flags))();
        return orStopM(ctxOf2(agents)(v.value0)(givenOrNothing(f2("run")("")(flags))))(function(ctx) {
          var $695 = ctx.run === "";
          if ($695) {
            return stop(2)(["adw-flow: `" + (v.value0 + "` is a workspace of the old layout: a flow works in a run of a workspace of the new layout")]);
          }
          return command(ctx);
        })();
      };
    }
    throw new Error("Failed pattern match at ADW.Flow.CLI (line 581, column 25 - line 588, column 23): " + [v.constructor.name]);
  };
};
var flow = function(words$prime) {
  var v = uncons(words$prime);
  if (v instanceof Nothing) {
    return refuseWith("adw-flow")("no flow command");
  }
  if (v instanceof Just) {
    var g = takeFlags(v.value0.tail);
    var v1 = parse2(valueFlags2)(g.words);
    if (v1 instanceof Left) {
      return function __do() {
        error10("adw-flow: " + v1.value0)();
        error10(usage2)();
        return setExitCode(2)();
      };
    }
    if (v1 instanceof Right) {
      var flags = append114(function() {
        if (g.noTokenLimit) {
          return append114(v1.value0)([{
            k: "--no-token-limit",
            v: ""
          }]);
        }
        return v1.value0;
      }())(function() {
        if (g.noQuota) {
          return [{
            k: "--no-quota",
            v: ""
          }];
        }
        return [];
      }());
      if (v.value0.head === "recipes") {
        return listRecipes;
      }
      if (v.value0.head === "preview") {
        var $703 = isJust(givenOrNothing(f2("id")("")(flags))) && isJust(givenOrNothing(f2("recipe")("")(flags)));
        if ($703) {
          return refuseWith("adw-flow")("preview takes `--recipe <name>` (a recipe as it would run: nothing is read of a run) or `--id <workspace> [--run <run>]` (the shadow of a run as its record stands), not both. " + "To preview another recipe for that workspace, leave `--id` out; to run it there, `flow start --id \u2026 --recipe \u2026`.");
        }
        var $704 = isJust(givenOrNothing(f2("id")("")(flags)));
        if ($704) {
          return withRun(flags)(shadowRun(flags));
        }
        return previewOf(flags)(g.graded)(g.docs);
      }
      if (v.value0.head === "start") {
        return startOf(flags)(g.shadow)(g.graded)(g.docs);
      }
      if (v.value0.head === "resume") {
        return withRun(flags)(resumeWith(flags)(g.retry));
      }
      if (v.value0.head === "status") {
        return withRun(flags)(statusOf(flags));
      }
      return refuseWith("adw-flow")("unknown flow command `" + (v.value0.head + "`"));
    }
    throw new Error("Failed pattern match at ADW.Flow.CLI (line 291, column 7 - line 319, column 84): " + [v1.constructor.name]);
  }
  throw new Error("Failed pattern match at ADW.Flow.CLI (line 285, column 15 - line 319, column 84): " + [v.constructor.name]);
};

// output/ADW.GLM/index.js
var pure23 = /* @__PURE__ */ pure(applicativeEffect);
var append8 = /* @__PURE__ */ append(semigroupArray);
var add4 = /* @__PURE__ */ add(semiringInt);
var show25 = /* @__PURE__ */ show(showInt);
var show112 = /* @__PURE__ */ show(showNumber);
var map36 = /* @__PURE__ */ map(functorEffect);
var bind116 = /* @__PURE__ */ bind(bindEither);
var max7 = /* @__PURE__ */ max(ordInt);
var eqArray3 = /* @__PURE__ */ eqArray(eqString);
var notEq12 = /* @__PURE__ */ notEq(eqArray3);
var map115 = /* @__PURE__ */ map(functorArray);
var pure112 = /* @__PURE__ */ pure(applicativeEither);
var sequence7 = /* @__PURE__ */ sequence(traversableArray);
var sequence12 = /* @__PURE__ */ sequence7(applicativeEither);
var map212 = /* @__PURE__ */ map(functorMaybe);
var sequence22 = /* @__PURE__ */ sequence7(applicativeMaybe);
var error11 = /* @__PURE__ */ error2(monadEffectEffect);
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
      return pure23(unit);
    }
    throw new Error("Failed pattern match at ADW.GLM (line 621, column 1 - line 621, column 67): " + [v.constructor.name, v1.constructor.name]);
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
      return compact(enc(append8([{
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
      }])(append8(function() {
        if (outcome.turns instanceof Just) {
          return [{
            k: "turns",
            v: jInt(outcome.turns.value0)
          }];
        }
        if (outcome.turns instanceof Nothing) {
          return [];
        }
        throw new Error("Failed pattern match at ADW.GLM (line 607, column 11 - line 609, column 24): " + [outcome.turns.constructor.name]);
      }())(function() {
        var $93 = outcome.status === "limit-tokens";
        if ($93) {
          return [{
            k: "partial",
            v: jBool(true)
          }, {
            k: "stopped",
            v: jStr("token-limit")
          }];
        }
        return [];
      }()))));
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
          return "the CLI estimated 0 USD for " + (show25(tokens) + " tokens: no price for this model in its table");
        }
        if (report.costUsd instanceof Just) {
          return "the CLI estimates " + (show112(report.costUsd.value0) + " USD by its price table");
        }
        throw new Error("Failed pattern match at ADW.GLM (line 331, column 17 - line 334, column 82): " + [report.costUsd.constructor.name]);
      }()
    });
  }
  throw new Error("Failed pattern match at ADW.GLM (line 316, column 22 - line 335, column 10): " + [report.usage.constructor.name]);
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
var sumOf = /* @__PURE__ */ foldl2(add4)(0);
var sumNum = /* @__PURE__ */ foldl2(/* @__PURE__ */ add(semiringNumber))(0);
var readIfExists3 = function(path) {
  return function __do() {
    var there = pathExists(path)();
    if (there) {
      return map36(Just.create)(readText(path))();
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
  throw new Error("Failed pattern match at ADW.GLM (line 126, column 1 - line 126, column 47): " + [job.constructor.name]);
};
var processWhy2 = function(code) {
  if (code === 124) {
    return "the deadline ended the command";
  }
  if (code === 125) {
    return "the limit of tokens in flight ended the command";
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
  return "the command ended with the exit code " + (show25(code) + " before an answer that stands");
};
var processStatus2 = function(code) {
  if (code === 124) {
    return "timed-out";
  }
  if (code === 125) {
    return "limit-tokens";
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
    return pure23(new Right(job.model.value0));
  }
  if (job.model instanceof Nothing) {
    return function __do() {
      var home = getEnv("HOME")();
      var file = function() {
        var $111 = job.settings !== "";
        if ($111) {
          return job.settings;
        }
        return fromMaybe("")(home) + "/.claude/settings.json";
      }();
      var there = pathExists(file)();
      var $112 = !there;
      if ($112) {
        return new Left("no model: give --model, or name a settings file that has one (" + (file + " is not there)"));
      }
      var text = readText(file)();
      var v = bind116(bind116(parse(text))(decObj("the settings file")))(decStr("model"));
      if (v instanceof Left) {
        return new Left("no model: " + (file + " names none (give --model)"));
      }
      if (v instanceof Right) {
        return new Right(v.value0);
      }
      throw new Error("Failed pattern match at ADW.GLM (line 148, column 11 - line 150, column 31): " + [v.constructor.name]);
    };
  }
  throw new Error("Failed pattern match at ADW.GLM (line 134, column 15 - line 151, column 10): " + [job.model.constructor.name]);
};
var maybeJson = function(v) {
  return function(v1) {
    if (v1 instanceof Nothing) {
      return jNull;
    }
    if (v1 instanceof Just) {
      return v(v1.value0);
    }
    throw new Error("Failed pattern match at ADW.GLM (line 641, column 1 - line 641, column 54): " + [v.constructor.name, v1.constructor.name]);
  };
};
var limitOutcome = function(_model) {
  return function(code) {
    return function(elapsed) {
      return function(seen) {
        return {
          exit: code,
          status: "limit-tokens",
          why: "the job passed its limit of tokens in flight: it was told to end",
          identity: "not confirmed: the job was stopped before its answer",
          result: "",
          usage: new Just({
            inputTokens: max7(0)(seen.tokens - seen.outputTokens | 0),
            outputTokens: seen.outputTokens,
            cachedTokens: seen.cacheRead,
            estimateMilli: Nothing.value,
            note: "AT LEAST " + (show25(seen.tokens) + (" tokens (" + (show25(seen.messages) + (" message(s) the CLI reported" + (function() {
              var $119 = seen.unmetered > 0;
              if ($119) {
                return "; " + (show25(seen.unmetered) + " whose usage could not be read");
              }
              return "";
            }() + "): the job was stopped at its limit, and the turn in flight is not counted")))))
          }),
          subtype: "",
          models: [],
          turns: new Just(seen.messages),
          providerMs: Nothing.value,
          elapsedMs: elapsed
        };
      };
    };
  };
};
var lastAnswer = function(text) {
  var isResult = function(line) {
    return contains('"type":"result"')(line);
  };
  var v = filter(isResult)(split(`
`)(text));
  if (v.length === 0) {
    return text;
  }
  return fromMaybe(text)(last(v));
};
var judge3 = function(model) {
  return function(report) {
    if (report.isError) {
      return new Failed2("the CLI reports an error (subtype `" + (report.subtype + "`)"));
    }
    var $122 = report.subtype !== "success";
    if ($122) {
      return new Failed2("the job ended as `" + (report.subtype + "`, not `success`"));
    }
    var $123 = notEq12(map115(function(v) {
      return v.model;
    })(report.models))([model]);
    if ($123) {
      return new OtherModel2(map115(function(v) {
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
          v: jArr(map115(jStr)(outcome.models))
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
          k: "maxTokens",
          v: jInt(job.maxTokens)
        }, {
          k: "stream",
          v: jBool(job.streamUsage || job.maxTokens > 0)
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
            throw new Error("Failed pattern match at ADW.GLM (line 577, column 23 - line 583, column 10): " + [outcome.usage.constructor.name]);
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
            throw new Error("Failed pattern match at ADW.GLM (line 587, column 50 - line 589, column 25): " + [outcome.usage.constructor.name]);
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
            throw new Error("Failed pattern match at ADW.GLM (line 590, column 35 - line 592, column 45): " + [outcome.usage.constructor.name]);
          }())
        }]));
      };
    };
  };
};
var eitherToMaybe3 = function(v) {
  if (v instanceof Left) {
    return Nothing.value;
  }
  if (v instanceof Right) {
    return new Just(v.value0);
  }
  throw new Error("Failed pattern match at ADW.GLM (line 637, column 1 - line 637, column 51): " + [v.constructor.name]);
};
var readModelUse = function(m) {
  return function(model) {
    var v = lookup(model)(m);
    if (v instanceof Just) {
      return bind116(bind116(parse(compact(v.value0)))(decObj("modelUsage." + model)))(function(o) {
        return bind116(decInt("inputTokens")(o))(function(inputTokens) {
          return bind116(decInt("outputTokens")(o))(function(outputTokens) {
            return bind116(decInt("cacheReadInputTokens")(o))(function(cacheRead) {
              return bind116(decInt("cacheCreationInputTokens")(o))(function(cacheCreation) {
                return pure112({
                  model,
                  inputTokens,
                  outputTokens,
                  cacheRead,
                  cacheCreation,
                  costUsd: eitherToMaybe3(decNum("costUSD")(o))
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
    throw new Error("Failed pattern match at ADW.GLM (line 269, column 24 - line 277, column 66): " + [v.constructor.name]);
  };
};
var readReport = function(text) {
  return bind116(bind116(parse(text))(decObj("the answer of the CLI")))(function(o) {
    return bind116(decStr("type")(o))(function(kind) {
      return bind116(function() {
        var $141 = kind === "result";
        if ($141) {
          return new Right(unit);
        }
        return new Left("the answer is of type `" + (kind + "`, not `result`"));
      }())(function() {
        return bind116(decStr("subtype")(o))(function(subtype) {
          return bind116(decBool("is_error")(o))(function(isError) {
            return bind116(decStr("result")(o))(function(result) {
              return bind116(function() {
                var v = lookup("modelUsage")(o);
                if (v instanceof Just) {
                  return bind116(bind116(parse(compact(v.value0)))(decObj("modelUsage")))(function(m) {
                    return sequence12(map115(readModelUse(m))(keys(m)));
                  });
                }
                if (v instanceof Nothing) {
                  return new Right([]);
                }
                throw new Error("Failed pattern match at ADW.GLM (line 232, column 13 - line 236, column 24): " + [v.constructor.name]);
              }())(function(models) {
                return bind116(function() {
                  var v = lookup("usage")(o);
                  if (v instanceof Just) {
                    return bind116(bind116(parse(compact(v.value0)))(decObj("usage")))(function(u) {
                      return bind116(decInt("input_tokens")(u))(function(input) {
                        return bind116(decInt("output_tokens")(u))(function(output) {
                          return bind116(decInt("cache_creation_input_tokens")(u))(function(cacheCreation) {
                            return bind116(decInt("cache_read_input_tokens")(u))(function(cacheRead) {
                              return pure112(new Just({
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
                  throw new Error("Failed pattern match at ADW.GLM (line 237, column 15 - line 245, column 29): " + [v.constructor.name]);
                }())(function(topUsage) {
                  return bind116(function() {
                    var v = lookup("total_cost_usd")(o);
                    if (v instanceof Just) {
                      return new Right(eitherToMaybe3(decNum("total_cost_usd")(o)));
                    }
                    if (v instanceof Nothing) {
                      return new Right(Nothing.value);
                    }
                    throw new Error("Failed pattern match at ADW.GLM (line 246, column 14 - line 248, column 29): " + [v.constructor.name]);
                  }())(function(topCost) {
                    return pure112({
                      subtype,
                      isError,
                      result,
                      durationMs: eitherToMaybe3(decNum("duration_ms")(o)),
                      numTurns: eitherToMaybe3(decInt("num_turns")(o)),
                      usage: function() {
                        var $148 = length(models) > 0;
                        if ($148) {
                          return new Just({
                            input: sumOf(map115(function(m) {
                              return (m.inputTokens + m.cacheCreation | 0) + m.cacheRead | 0;
                            })(models)),
                            output: sumOf(map115(function(v) {
                              return v.outputTokens;
                            })(models)),
                            cacheRead: sumOf(map115(function(v) {
                              return v.cacheRead;
                            })(models)),
                            cacheCreation: sumOf(map115(function(v) {
                              return v.cacheCreation;
                            })(models))
                          });
                        }
                        return topUsage;
                      }(),
                      models,
                      costUsd: function() {
                        var $149 = length(models) > 0;
                        if ($149) {
                          return map212(sumNum)(sequence22(map115(function(v) {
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
var outcomeOf3 = function(model) {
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
              models: map115(function(v1) {
                return v1.model;
              })(v.value0.models),
              turns: v.value0.numTurns,
              providerMs: v.value0.durationMs,
              elapsedMs: elapsed
            };
            var v1 = judge3(model)(v.value0);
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
            throw new Error("Failed pattern match at ADW.GLM (line 387, column 9 - line 395, column 16): " + [v1.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.GLM (line 376, column 21 - line 395, column 16): " + [v.constructor.name]);
        }();
        var processOutcome = function() {
          var report = eitherToMaybe3(readReport(text));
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
              throw new Error("Failed pattern match at ADW.GLM (line 366, column 16 - line 368, column 29): " + [report.constructor.name]);
            }(),
            subtype: "",
            models: [],
            turns: Nothing.value,
            providerMs: Nothing.value,
            elapsedMs: elapsed
          };
        }();
        var $158 = code !== 0;
        if ($158) {
          return processOutcome;
        }
        return responseOutcome;
      };
    };
  };
};
var outcomeWith = function(stream) {
  return function(model) {
    return function(code) {
      return function(text) {
        return function(elapsed) {
          return function(seen) {
            if (code === 125) {
              return limitOutcome(model)(code)(elapsed)(seen);
            }
            if (otherwise) {
              return outcomeOf3(model)(code)(function() {
                if (stream) {
                  return lastAnswer(text);
                }
                return text;
              }())(elapsed);
            }
            throw new Error("Failed pattern match at ADW.GLM (line 399, column 1 - line 399, column 86): " + [stream.constructor.name, model.constructor.name, code.constructor.name, text.constructor.name, elapsed.constructor.name, seen.constructor.name]);
          };
        };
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
    review: false,
    maxTokens: 0,
    streamUsage: false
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
      throw new Error("Failed pattern match at ADW.GLM (line 119, column 25 - line 121, column 24): " + [v.constructor.name]);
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
              streamUsage: job.streamUsage,
              settings: job.settings,
              provider: job.provider,
              cwd: job.cwd,
              promptFile: job.promptFile,
              out: job.out,
              model: job.model,
              deadlineMs: job.deadlineMs,
              budget: job.budget,
              maxTokens: job.maxTokens,
              review: true
            };
            $copy_rest = v.value0.tail;
            return;
          }
          if (v.value0.head === "--stream-usage") {
            $tco_var_job = {
              review: job.review,
              settings: job.settings,
              provider: job.provider,
              cwd: job.cwd,
              promptFile: job.promptFile,
              out: job.out,
              model: job.model,
              deadlineMs: job.deadlineMs,
              budget: job.budget,
              maxTokens: job.maxTokens,
              streamUsage: true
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
                streamUsage: job.streamUsage,
                provider: job.provider,
                cwd: job.cwd,
                promptFile: job.promptFile,
                out: job.out,
                model: job.model,
                deadlineMs: job.deadlineMs,
                budget: job.budget,
                maxTokens: job.maxTokens,
                settings: v1.value0.head
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--provider") {
              $tco_var_job = {
                review: job.review,
                streamUsage: job.streamUsage,
                settings: job.settings,
                cwd: job.cwd,
                promptFile: job.promptFile,
                out: job.out,
                model: job.model,
                deadlineMs: job.deadlineMs,
                budget: job.budget,
                maxTokens: job.maxTokens,
                provider: v1.value0.head
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--cwd") {
              $tco_var_job = {
                review: job.review,
                streamUsage: job.streamUsage,
                settings: job.settings,
                provider: job.provider,
                promptFile: job.promptFile,
                out: job.out,
                model: job.model,
                deadlineMs: job.deadlineMs,
                budget: job.budget,
                maxTokens: job.maxTokens,
                cwd: new Just(v1.value0.head)
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--prompt") {
              $tco_var_job = {
                review: job.review,
                streamUsage: job.streamUsage,
                settings: job.settings,
                provider: job.provider,
                cwd: job.cwd,
                out: job.out,
                model: job.model,
                deadlineMs: job.deadlineMs,
                budget: job.budget,
                maxTokens: job.maxTokens,
                promptFile: v1.value0.head
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--out") {
              $tco_var_job = {
                review: job.review,
                streamUsage: job.streamUsage,
                settings: job.settings,
                provider: job.provider,
                cwd: job.cwd,
                promptFile: job.promptFile,
                model: job.model,
                deadlineMs: job.deadlineMs,
                budget: job.budget,
                maxTokens: job.maxTokens,
                out: v1.value0.head
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--model") {
              $tco_var_job = {
                review: job.review,
                streamUsage: job.streamUsage,
                settings: job.settings,
                provider: job.provider,
                cwd: job.cwd,
                promptFile: job.promptFile,
                out: job.out,
                deadlineMs: job.deadlineMs,
                budget: job.budget,
                maxTokens: job.maxTokens,
                model: new Just(v1.value0.head)
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--deadline-ms") {
              $tco_var_job = {
                review: job.review,
                streamUsage: job.streamUsage,
                settings: job.settings,
                provider: job.provider,
                cwd: job.cwd,
                promptFile: job.promptFile,
                out: job.out,
                model: job.model,
                budget: job.budget,
                maxTokens: job.maxTokens,
                deadlineMs: whole(v1.value0.head)(job.deadlineMs)
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--max-budget-milli-usd") {
              $tco_var_job = {
                review: job.review,
                streamUsage: job.streamUsage,
                settings: job.settings,
                provider: job.provider,
                cwd: job.cwd,
                promptFile: job.promptFile,
                out: job.out,
                model: job.model,
                deadlineMs: job.deadlineMs,
                maxTokens: job.maxTokens,
                budget: new Just(whole(v1.value0.head)(0))
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            if (v.value0.head === "--max-tokens") {
              $tco_var_job = {
                review: job.review,
                streamUsage: job.streamUsage,
                settings: job.settings,
                provider: job.provider,
                cwd: job.cwd,
                promptFile: job.promptFile,
                out: job.out,
                model: job.model,
                deadlineMs: job.deadlineMs,
                budget: job.budget,
                maxTokens: whole(v1.value0.head)(0)
              };
              $copy_rest = v1.value0.tail;
              return;
            }
            $tco_done = true;
            return new Left("unknown argument `" + (v.value0.head + "`"));
          }
          throw new Error("Failed pattern match at ADW.GLM (line 105, column 12 - line 117, column 63): " + [v1.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.GLM (line 97, column 17 - line 117, column 63): " + [v.constructor.name]);
      }
      while (!$tco_done) {
        $tco_result = $tco_loop($tco_var_job, $copy_rest);
      }
      return $tco_result;
    };
  };
  return go(defaults2);
}();
var argsWith = function(stream) {
  return function(review) {
    return function(model) {
      return function(budget) {
        var t = toolsOf(review);
        return append8(["-p"])(append8(function() {
          if (stream) {
            return ["--output-format", "stream-json", "--verbose", "--include-partial-messages"];
          }
          return ["--output-format", "json"];
        }())(append8(["--model", model, "--no-session-persistence", "--disable-slash-commands", "--strict-mcp-config", "--tools", t.all, "--allowedTools"])(append8(t.allowed)(append8(["--disallowedTools", "Write", "Bash", "Task", "Agent", "Skill", "WebFetch", "WebSearch"])(append8(function() {
          if (review) {
            return ["Edit"];
          }
          return [];
        }())(function() {
          if (budget instanceof Just) {
            return ["--max-budget-usd", show112(toNumber2(budget.value0) / 1000)];
          }
          if (budget instanceof Nothing) {
            return [];
          }
          throw new Error("Failed pattern match at ADW.GLM (line 187, column 9 - line 189, column 22): " + [budget.constructor.name]);
        }()))))));
      };
    };
  };
};
var cliArgsFor = function(review) {
  return function(model) {
    return function(budget) {
      return argsWith(false)(review)(model)(budget);
    };
  };
};
var cliArgsStream = function(review) {
  return function(model) {
    return function(budget) {
      return argsWith(true)(review)(model)(budget);
    };
  };
};
var launch3 = function(job) {
  return function(k) {
    var v = providerCommand2(job);
    if (v instanceof Left) {
      return k(new Left(v.value0));
    }
    if (v instanceof Right) {
      return function __do() {
        var modelE = modelOf(job)();
        if (modelE instanceof Left) {
          return k(new Left(modelE.value0))();
        }
        if (modelE instanceof Right) {
          var there = pathExists(job.promptFile)();
          var taken = pathExists(job.out)();
          var $186 = !there;
          if ($186) {
            return k(new Left("the prompt file is not there: " + job.promptFile))();
          }
          if (taken) {
            return k(new Left("the folder of the job is there already: " + (job.out + " (give a folder that is not there yet: it is made for the owner alone, nothing of an old job is overwritten, and no permission of a folder is changed)")))();
          }
          var prompt = readText(job.promptFile)();
          var cwd = function() {
            if (job.cwd instanceof Just) {
              return job.cwd.value0;
            }
            if (job.cwd instanceof Nothing) {
              return thisCwd();
            }
            throw new Error("Failed pattern match at ADW.GLM (line 507, column 18 - line 509, column 31): " + [job.cwd.constructor.name]);
          }();
          var pid = thisPid();
          var started = nowMs();
          var stream = job.streamUsage || job.maxTokens > 0;
          var seenNothing = {
            at: started,
            pid: 0,
            running: false,
            exitCode: -1 | 0,
            signal: "",
            byDeadline: false,
            outBytes: 0,
            errBytes: 0,
            lines: [],
            tokens: 0,
            outputTokens: 0,
            cacheRead: 0,
            messages: 0,
            unmetered: 0,
            stoppedBy: ""
          };
          var args = function() {
            if (stream) {
              return cliArgsStream;
            }
            return cliArgsFor;
          }()(job.review)(modelE.value0)(job.budget);
          var lastLook = $$new(seenNothing)();
          var eyes = open(job.out)({
            stage: "glm",
            role: function() {
              if (job.review) {
                return "review";
              }
              return "build";
            }(),
            model: modelE.value0,
            worktree: cwd,
            stagePid: pid,
            startedAt: started,
            deadlineMs: job.deadlineMs,
            events: stream,
            limitTokens: function() {
              if (stream) {
                return job.maxTokens;
              }
              return -1 | 0;
            }()
          })();
          var look = function(o) {
            return function __do() {
              write(o)(lastLook)();
              return eyes.look(o)();
            };
          };
          return runObserved(job.out + "/stdout.json")(job.out + "/stderr.log")(prompt)(v.value0)(args)(cwd)(job.deadlineMs)(stream)(job.maxTokens)(reportEveryMs)(look)(function(code) {
            return function __do() {
              var ended = eyes.over(code)();
              var outText = readIfExists3(job.out + "/stdout.json")();
              var seen = read(lastLook)();
              var outcome = outcomeWith(stream)(modelE.value0)(code)(fromMaybe("")(outText))(ended - started)(seen);
              writeAtomic(job.out + "/job.json")(jobJson2(job)(modelE.value0)(prompt)(outcome))();
              whenJust2(outcome.usage)(function(u) {
                return whenJustM2(getEnv("ADW_TASK_USAGE"))(function(path) {
                  return writeAtomic(path)(usageJson2(modelE.value0)(outcome)(u));
                });
              })();
              makePrivate(job.out + "/job.json")();
              return k(new Right(outcome.exit))();
            };
          })();
        }
        throw new Error("Failed pattern match at ADW.GLM (line 492, column 5 - line 548, column 35): " + [modelE.constructor.name]);
      };
    }
    throw new Error("Failed pattern match at ADW.GLM (line 488, column 16 - line 548, column 35): " + [v.constructor.name]);
  };
};
var run4 = function(args) {
  var refused = function(why) {
    return function __do() {
      error11("adw-glm: " + why)();
      return setExitCode(2)();
    };
  };
  var v = parseJob2(args);
  if (v instanceof Left) {
    return refused(v.value0);
  }
  if (v instanceof Right) {
    if (v.value0.promptFile === "" || v.value0.out === "") {
      return refused("no --prompt <file> and --out <folder>");
    }
    if (otherwise) {
      return launch3(v.value0)(function(result) {
        if (result instanceof Left) {
          return refused(result.value0);
        }
        if (result instanceof Right) {
          return setExitCode(result.value0);
        }
        throw new Error("Failed pattern match at ADW.GLM (line 474, column 42 - line 476, column 39): " + [result.constructor.name]);
      });
    }
  }
  throw new Error("Failed pattern match at ADW.GLM (line 470, column 12 - line 476, column 39): " + [v.constructor.name]);
};

// output/ADW.Ledger.CLI/index.js
var error12 = /* @__PURE__ */ error2(monadEffectEffect);
var log7 = /* @__PURE__ */ log3(monadEffectEffect);
var pure24 = /* @__PURE__ */ pure(applicativeEffect);
var show26 = /* @__PURE__ */ show(showInt);
var compare5 = /* @__PURE__ */ compare(ordString);
var map37 = /* @__PURE__ */ map(functorArray);
var eq24 = /* @__PURE__ */ eq(/* @__PURE__ */ eqMaybe(eqString));
var elem23 = /* @__PURE__ */ elem2(eqString);
var withoutHash = function(text) {
  var $35 = take3(1)(text) === "#";
  if ($35) {
    return drop3(1)(text);
  }
  return text;
};
var withWorkspace = function(agents) {
  return function(flags) {
    return function(command) {
      var v = givenOrNothing(valueOf("--id")("")(flags));
      if (v instanceof Nothing) {
        return refuseWith("adw-ledger")("no --id <workspace>");
      }
      if (v instanceof Just) {
        return function __do() {
          var wE = readWorkspace(agents)(v.value0)();
          if (wE instanceof Left) {
            error12("adw-ledger: " + wE.value0)();
            return setExitCode(1)();
          }
          if (wE instanceof Right) {
            return command(wE.value0)();
          }
          throw new Error("Failed pattern match at ADW.Ledger.CLI (line 81, column 5 - line 85, column 27): " + [wE.constructor.name]);
        };
      }
      throw new Error("Failed pattern match at ADW.Ledger.CLI (line 77, column 38 - line 85, column 27): " + [v.constructor.name]);
    };
  };
};
var withRun2 = function(agents) {
  return function(flags) {
    return function(w) {
      return function(command) {
        return function __do() {
          var rE = resolveRun(agents)(w.id)(givenOrNothing(valueOf("--run")("")(flags)))();
          if (rE instanceof Left) {
            error12("adw-ledger: " + rE.value0)();
            return setExitCode(1)();
          }
          if (rE instanceof Right) {
            return command(rE.value0)();
          }
          throw new Error("Failed pattern match at ADW.Ledger.CLI (line 91, column 3 - line 95, column 25): " + [rE.constructor.name]);
        };
      };
    };
  };
};
var valueFlags3 = ["--agents-dir", "--ledger-dir", "--id", "--run", "--sha", "--repo", "--by", "--adw", "--issue", "--doc", "--commit", "--result"];
var syncOf = function(agents) {
  return function(dir) {
    return function(flags) {
      return function(w) {
        return function __do() {
          var out = syncRun({
            ledgerDir: dir,
            agentsDir: agents,
            workspace: w.id,
            run: givenOrNothing(valueOf("--run")("")(flags))
          })();
          if (out instanceof Left) {
            return refuseWith("adw-ledger")(out.value0)();
          }
          if (out instanceof Right) {
            (function() {
              var $46 = out.value0.appended === 0;
              if ($46) {
                return log7("nothing to append: the ledger of agents holds every record of the workspace")();
              }
              return unit;
            })();
            log7(joinWith(`
`)(out.value0.said))();
            log7(show26(out.value0.appended) + (" record(s) appended under " + dir))();
            return setExitCode(0)();
          }
          throw new Error("Failed pattern match at ADW.Ledger.CLI (line 102, column 3 - line 108, column 20): " + [out.constructor.name]);
        };
      };
    };
  };
};
var searchKeys = ["--adw", "--run", "--issue", "--doc", "--commit", "--result"];
var quoted = function(key) {
  return function(line) {
    var v = indexOf2('"' + (key + '":"'))(line);
    if (v instanceof Nothing) {
      return "";
    }
    if (v instanceof Just) {
      return takeWhile2(function(c) {
        return singleton5(c) !== '"';
      })(drop3((v.value0 + length3(key) | 0) + 4 | 0)(line));
    }
    throw new Error("Failed pattern match at ADW.Ledger.CLI (line 271, column 19 - line 273, column 99): " + [v.constructor.name]);
  };
};
var print = function(read) {
  return function(flags) {
    var human = function(r) {
      var rest = function() {
        var $52 = r.event === "commit-link";
        if ($52) {
          return "  " + r.sha;
        }
        var v = quoted("unit")(r.line);
        if (v === "") {
          return "";
        }
        return "  " + v;
      }();
      return quoted("ts")(r.line) + ("  " + (r.event + ("  adw=" + (r.workspace + (function() {
        var $54 = r.run === "";
        if ($54) {
          return "";
        }
        return " run=" + r.run;
      }() + ("  " + (r.result + rest)))))));
    };
    var found = sortBy(function(a) {
      return function(b) {
        return compare5(quoted("ts")(a.line))(quoted("ts")(b.line));
      };
    })(read);
    return function __do() {
      (function() {
        var $55 = on2("--json")(flags);
        if ($55) {
          return log7(`[
` + (joinWith(`,
`)(map37(function(v) {
            return v.line;
          })(found)) + `
]`))();
        }
        return log7(joinWith(`
`)(map37(human)(found)))();
      })();
      return setExitCode(0)();
    };
  };
};
var showOf = function(dir) {
  return function(flags) {
    var v = givenOrNothing(valueOf("--adw")("")(flags));
    if (v instanceof Nothing) {
      return refuseWith("adw-ledger")("no --adw <workspace>");
    }
    if (v instanceof Just) {
      return function __do() {
        var foundE = recordsOf(dir)();
        if (foundE instanceof Left) {
          return refuseWith("adw-ledger")("the ledgers cannot be read: " + foundE.value0)();
        }
        if (foundE instanceof Right) {
          var run = valueOf("--run")("")(flags);
          var found = filter(function(r) {
            return r.workspace === v.value0 && (run === "" || r.run === run);
          })(concat(map37(function(v1) {
            return v1.records;
          })(foundE.value0)));
          var $59 = length(found) === 0;
          if ($59) {
            (function() {
              var $60 = on2("--json")(flags);
              if ($60) {
                return log7("[]")();
              }
              return error12("adw-ledger: no record of the workspace " + (v.value0 + (" under " + dir)))();
            })();
            return setExitCode(1)();
          }
          return print(found)(flags)();
        }
        throw new Error("Failed pattern match at ADW.Ledger.CLI (line 190, column 5 - line 202, column 31): " + [foundE.constructor.name]);
      };
    }
    throw new Error("Failed pattern match at ADW.Ledger.CLI (line 186, column 20 - line 202, column 31): " + [v.constructor.name]);
  };
};
var noneGiven2 = function(flags) {
  return all2(function(key) {
    return eq24(givenOrNothing(valueOf(key)("")(flags)))(Nothing.value);
  })(searchKeys);
};
var linkOf = function(agents) {
  return function(dir) {
    return function(flags) {
      return function(w) {
        return withRun2(agents)(flags)(w)(function(run) {
          return function __do() {
            var rE = readRelationships(agents)(w.id)();
            if (rE instanceof Left) {
              return refuseWith("adw-ledger")(rE.value0)();
            }
            if (rE instanceof Right) {
              var sha = valueOf("--sha")("")(flags);
              var repo = valueOf("--repo")(".")(flags);
              var $65 = !isHexOf(40)(sha);
              if ($65) {
                return refuseWith("adw-ledger")("--sha is a full 40-character lowercase commit id, as `git rev-parse` gives it")();
              }
              var kind = gitIn(repo)(["cat-file", "-t", sha])();
              var $66 = kind.code !== 0 || trim(kind.out) !== "commit";
              if ($66) {
                return refuseWith("adw-ledger")("`" + (sha + ("` is not a commit in the repository " + (repo + ": nothing was linked"))))();
              }
              var now = nowMs();
              var out = withLock(agents + ("/" + (w.id + "/ledger.lock")))(appendIn(runFileOf(dir)(w.id)(run.id))(linkEntry(run)(linksOf(w)(rE.value0))(now)(sha)))();
              if (out instanceof Left) {
                return refuseWith("adw-ledger")(out.value0)();
              }
              if (out instanceof Right && out.value0) {
                log7("linked the commit " + (sha + (" to the run " + (run.id + (" of the workspace " + w.id)))))();
                log7("its record is in " + runFileOf(dir)(w.id)(run.id))();
                return setExitCode(0)();
              }
              if (out instanceof Right && !out.value0) {
                log7("the commit " + (sha + (" is linked to the run " + (run.id + " already: nothing was written"))))();
                return setExitCode(0)();
              }
              throw new Error("Failed pattern match at ADW.Ledger.CLI (line 133, column 11 - line 141, column 28): " + [out.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Ledger.CLI (line 117, column 3 - line 141, column 28): " + [rE.constructor.name]);
          };
        });
      };
    };
  };
};
var given = function(key) {
  return function(f) {
    return function(flags) {
      var v = givenOrNothing(valueOf(key)("")(flags));
      if (v instanceof Nothing) {
        return true;
      }
      if (v instanceof Just) {
        return f(v.value0);
      }
      throw new Error("Failed pattern match at ADW.Ledger.CLI (line 228, column 21 - line 230, column 16): " + [v.constructor.name]);
    };
  };
};
var matches = function(flags) {
  return function(r) {
    return given("--adw")(function(v) {
      return r.workspace === v;
    })(flags) && (given("--run")(function(v) {
      return r.run === v;
    })(flags) && (given("--issue")(function(v) {
      return elem23(withoutHash(v))(map37(withoutHash)(r.issues));
    })(flags) && (given("--doc")(function(v) {
      return elem23(v)(r.documents);
    })(flags) && (given("--commit")(function(v) {
      return length3(v) >= 7 && take3(length3(v))(r.sha) === v;
    })(flags) && given("--result")(function(v) {
      return r.result === v;
    })(flags)))));
  };
};
var searchOf = function(dir) {
  return function(flags) {
    return function __do() {
      var foundE = recordsOf(dir)();
      if (foundE instanceof Left) {
        return refuseWith("adw-ledger")("the ledgers cannot be read: " + foundE.value0)();
      }
      if (foundE instanceof Right) {
        var found = filter(matches(flags))(concat(map37(function(v) {
          return v.records;
        })(foundE.value0)));
        var $76 = noneGiven2(flags);
        if ($76) {
          return refuseWith("adw-ledger")("give at least one of --adw, --run, --issue, --doc, --commit, --result")();
        }
        var $77 = length(found) === 0;
        if ($77) {
          (function() {
            var $78 = on2("--json")(flags);
            if ($78) {
              return log7("[]")();
            }
            return log7("(no record matches)")();
          })();
          return setExitCode(1)();
        }
        return print(found)(flags)();
      }
      throw new Error("Failed pattern match at ADW.Ledger.CLI (line 207, column 3 - line 216, column 29): " + [foundE.constructor.name]);
    };
  };
};
var endOf3 = function(agents) {
  return function(dir) {
    return function(flags) {
      return function(w) {
        var endNow = function(ctx) {
          return function(run) {
            return function(by) {
              return function(records) {
                return function __do() {
                  var now = nowMs();
                  var v = endedRecord(run)(now)(by)(records);
                  if (v instanceof Left) {
                    return refuseWith("adw-ledger")(v.value0)();
                  }
                  if (v instanceof Right) {
                    var rE = record(ctx)(16)(function(v1) {
                      return pure24(new Right(v.value0));
                    })();
                    if (rE instanceof Left) {
                      return refuseWith("adw-ledger")("the end of the run was not recorded: " + rE.value0)();
                    }
                    if (rE instanceof Right) {
                      log7("the run " + (run.id + (" of the workspace " + (w.id + (" is ended (record " + (show26(rE.value0.line.seq) + " of its ledger): nothing more is dispatched in it"))))))();
                      return syncOf(agents)(dir)(flags)(w)();
                    }
                    throw new Error("Failed pattern match at ADW.Ledger.CLI (line 174, column 9 - line 181, column 38): " + [rE.constructor.name]);
                  }
                  throw new Error("Failed pattern match at ADW.Ledger.CLI (line 170, column 5 - line 181, column 38): " + [v.constructor.name]);
                };
              };
            };
          };
        };
        return withRun2(agents)(flags)(w)(function(run) {
          var by = valueOf("--by")("")(flags);
          return function __do() {
            (function() {
              var $87 = by === "";
              if ($87) {
                return refuseWith("adw-ledger")("no --by <who ended the run>")();
              }
              return unit;
            })();
            var ctxE = ctxOf2(agents)(w.id)(new Just(run.id))();
            if (ctxE instanceof Left) {
              return refuseWith("adw-ledger")(ctxE.value0)();
            }
            if (ctxE instanceof Right) {
              var recordsE = readLedgerLines(ctxE.value0)();
              if (recordsE instanceof Left) {
                return refuseWith("adw-ledger")(recordsE.value0)();
              }
              if (recordsE instanceof Right) {
                if (length(filter(function(l) {
                  return l.kind === "run-ended";
                })(recordsE.value0)) > 0) {
                  return refuseWith("adw-ledger")("the run " + (run.id + (" of the workspace " + (w.id + " was ended already: its record of the end stands, and nothing was written"))))();
                }
                if (otherwise) {
                  return endNow(ctxE.value0)(run)(by)(recordsE.value0)();
                }
              }
              throw new Error("Failed pattern match at ADW.Ledger.CLI (line 158, column 7 - line 166, column 51): " + [recordsE.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Ledger.CLI (line 154, column 3 - line 166, column 51): " + [ctxE.constructor.name]);
          };
        });
      };
    };
  };
};
var ledger = function(words$prime) {
  var v = uncons(words$prime);
  if (v instanceof Nothing) {
    return refuseWith("adw-ledger")("no ledger command");
  }
  if (v instanceof Just) {
    var v1 = parse2(valueFlags3)(v.value0.tail);
    if (v1 instanceof Left) {
      return refuseWith("adw-ledger")(v1.value0);
    }
    if (v1 instanceof Right) {
      var agents = valueOf("--agents-dir")("agents")(v1.value0);
      var dir = valueOf("--ledger-dir")(agents + "/ledger")(v1.value0);
      if (v.value0.head === "sync") {
        return withWorkspace(agents)(v1.value0)(syncOf(agents)(dir)(v1.value0));
      }
      if (v.value0.head === "link") {
        return withWorkspace(agents)(v1.value0)(linkOf(agents)(dir)(v1.value0));
      }
      if (v.value0.head === "end") {
        return withWorkspace(agents)(v1.value0)(endOf3(agents)(dir)(v1.value0));
      }
      if (v.value0.head === "show") {
        return showOf(dir)(v1.value0);
      }
      if (v.value0.head === "search") {
        return searchOf(dir)(v1.value0);
      }
      return refuseWith("adw-ledger")("unknown ledger command `" + (v.value0.head + "`"));
    }
    throw new Error("Failed pattern match at ADW.Ledger.CLI (line 60, column 26 - line 73, column 86): " + [v1.constructor.name]);
  }
  throw new Error("Failed pattern match at ADW.Ledger.CLI (line 58, column 17 - line 73, column 86): " + [v.constructor.name]);
};

// output/Data.Number.Format/foreign.js
function wrap(method) {
  return function(d) {
    return function(num) {
      return method.apply(num, [d]);
    };
  };
}
var toPrecisionNative = wrap(Number.prototype.toPrecision);
var toFixedNative = wrap(Number.prototype.toFixed);
var toExponentialNative = wrap(Number.prototype.toExponential);
function toString3(num) {
  return num.toString();
}
// output/ADW.Trigger/index.js
var elem24 = /* @__PURE__ */ elem2(eqString);
var bind21 = /* @__PURE__ */ bind(bindMaybe);
var show27 = /* @__PURE__ */ show(showInt);
var lmap5 = /* @__PURE__ */ lmap(bifunctorEither);
var append115 = /* @__PURE__ */ append(semigroupArray);
var map38 = /* @__PURE__ */ map(functorArray);
var bind117 = /* @__PURE__ */ bind(bindEither);
var pure25 = /* @__PURE__ */ pure(applicativeEither);
var traverse16 = /* @__PURE__ */ traverse(traversableArray)(applicativeEither);
var discard2 = /* @__PURE__ */ discard(discardUnit)(bindEither);
var nub13 = /* @__PURE__ */ nub(ordString);
var OfDelivery = /* @__PURE__ */ function() {
  function OfDelivery(value0) {
    this.value0 = value0;
  }
  OfDelivery.create = function(value0) {
    return new OfDelivery(value0);
  };
  return OfDelivery;
}();
var OfSchedule = /* @__PURE__ */ function() {
  function OfSchedule(value0) {
    this.value0 = value0;
  }
  OfSchedule.create = function(value0) {
    return new OfSchedule(value0);
  };
  return OfSchedule;
}();
var withDefault = function(key) {
  return function(fallback) {
    return function(read) {
      return function(o) {
        var v = lookup(key)(o);
        if (v instanceof Nothing) {
          return new Right(fallback);
        }
        if (v instanceof Just) {
          return read(key)(o);
        }
        throw new Error("Failed pattern match at ADW.Trigger (line 167, column 35 - line 169, column 23): " + [v.constructor.name]);
      };
    };
  };
};
var triggerLine = function(t) {
  if (t.on === "github") {
    return t.name + (": on github " + (t.event + (" " + (t.action + function() {
      var $45 = length(t.labels) === 0;
      if ($45) {
        return "";
      }
      return " with " + joinWith(", ")(t.labels);
    }()))));
  }
  return t.name + (": every " + (t.every + function() {
    var $46 = t.every === "day";
    if ($46) {
      return " at " + (t.at + " (Shanghai)");
    }
    return "";
  }()));
};
var quoted2 = function(w) {
  var $47 = w === "" || any2(function(c) {
    return elem24(c)([" ", "\t", `
`, "\r", '"', "'"]);
  })(split("")(w));
  if ($47) {
    return compact(jStr(w));
  }
  return w;
};
var plainName2 = function(top) {
  return function(text) {
    var plainChars = split("")("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-");
    return length3(text) > 0 && (length3(text) <= top && all2(function(c) {
      return elem24(c)(plainChars);
    })(split("")(text)));
  };
};
var oneLine = function(text) {
  return joinWith(" ")(filter(function(w) {
    return w !== "";
  })(split(" ")(replaceAll(`
`)(" ")(replaceAll("\r")(" ")(replaceAll("\t")(" ")(text))))));
};
var objIn2 = function(label) {
  return function(k) {
    return function(o) {
      return note("field `" + (label + "`: missing, or not an object"))(bind21(lookup(k)(o))(toObject));
    };
  };
};
var matches2 = function(t) {
  return function(d) {
    return t.on === "github" && (t.event === d.event && (t.action === d.action && all2(function(l) {
      return elem24(l)(d.labels);
    })(t.labels)));
  };
};
var isClock = function(text) {
  var range = function(n) {
    return function(top) {
      return n >= 0 && n <= top;
    };
  };
  return length3(text) === 5 && (take3(1)(text) !== "" && (take3(1)(drop3(1)(text)) !== "" && (take3(1)(drop3(2)(text)) === ":" && (take3(1)(drop3(3)(text)) !== "" && (take3(1)(drop3(4)(text)) !== "" && (range(fromMaybe(-1 | 0)(fromString2(take3(2)(text))))(23) && range(fromMaybe(-1 | 0)(fromString2(drop3(3)(text))))(59)))))));
};
var inputOf = function(v) {
  return function(v1) {
    if (v1 instanceof OfSchedule) {
      return {
        issue: Nothing.value,
        text: v1.value0
      };
    }
    if (v1 instanceof OfDelivery) {
      return {
        issue: v1.value0.number,
        text: function() {
          if (v1.value0.number instanceof Just) {
            return "#" + (show27(v1.value0.number.value0) + ": ");
          }
          if (v1.value0.number instanceof Nothing) {
            return "";
          }
          throw new Error("Failed pattern match at ADW.Trigger (line 321, column 8 - line 323, column 24): " + [v1.value0.number.constructor.name]);
        }() + (v1.value0.title + function() {
          var $53 = v1.value0.body === "";
          if ($53) {
            return "";
          }
          return `

` + v1.value0.body;
        }())
      };
    }
    throw new Error("Failed pattern match at ADW.Trigger (line 316, column 1 - line 316, column 70): " + [v.constructor.name, v1.constructor.name]);
  };
};
var inField = function(place) {
  return function(read) {
    return function(key) {
      return function(o) {
        return lmap5(function(why) {
          return replaceAll("`" + (key + "`"))("`" + (place + ("." + (key + "`"))))(why);
        })(read(key)(o));
      };
    };
  };
};
var hourStart = function(now) {
  return toNumber2(floor2(now / 3600000)) * 3600000;
};
var flowWords = function(t) {
  return function(input) {
    var given = inputOf(t)(input);
    return append115(["--recipe", t.workflow.recipe, "--input", given.text, "--route", t.workflow.route])(append115(function() {
      if (given.issue instanceof Just) {
        return ["--issue", show27(given.issue.value0)];
      }
      if (given.issue instanceof Nothing) {
        return [];
      }
      throw new Error("Failed pattern match at ADW.Trigger (line 380, column 11 - line 382, column 24): " + [given.issue.constructor.name]);
    }())(append115(function() {
      if (t.workflow.graded) {
        return ["--graded"];
      }
      return [];
    }())(append115(function() {
      if (t.workflow.docs) {
        return ["--docs"];
      }
      return [];
    }())(append115(concatMap(function(c) {
      return ["--criterion", c];
    })(t.workflow.criteria))(append115(concatMap(function(c) {
      return ["--check-" + c.name, joinWith(" ")(c.argv)];
    })(t.workflow.checks))(append115(["--calls", show27(t.workflow.calls), "--time-ms", show27(t.workflow.timeMs)])(append115(function() {
      var $59 = t.workflow.tokens >= 0;
      if ($59) {
        return ["--tokens", show27(t.workflow.tokens)];
      }
      return [];
    }())(["--glm", t.workflow.glm, "--codex", t.workflow.codex, "--quota-deadline-ms", show27(t.workflow.quotaDeadlineMs)]))))))));
  };
};
var flowLine = function(t) {
  return function(input) {
    return "flow start " + joinWith(" ")(map38(quoted2)(flowWords(t)(input)));
  };
};
var fileKey = function(key) {
  return replaceAll(":")("%3A")(replaceAll("%")("%25")(key));
};
var dayStart = function(at) {
  return function(now) {
    var shift = 8 * 3600000;
    var m = fromMaybe(0)(fromString2(drop3(3)(at)));
    var local = now + shift;
    var h = fromMaybe(0)(fromString2(take3(2)(at)));
    var day = toNumber2(floor2(local / 86400000)) * 86400000;
    return day + toNumber2((h * 3600000 | 0) + (m * 60000 | 0) | 0) - shift;
  };
};
var scheduleDue = function(t) {
  return function(now) {
    var due = function(start) {
      var $60 = now >= start && now - start < 3600000;
      if ($60) {
        return new Just({
          key: "schedule:" + (t.name + (":" + toString3(start))),
          startMs: start
        });
      }
      return Nothing.value;
    };
    if (t.every === "hour") {
      return due(hourStart(now));
    }
    if (t.every === "day") {
      return due(dayStart(t.at)(now));
    }
    return Nothing.value;
  };
};
var cutTo = function(n) {
  return function(text) {
    var $62 = length3(text) <= n;
    if ($62) {
      return text;
    }
    return take3(n)(text) + "\u2026";
  };
};
var validateDelivery = function(text) {
  return bind117(bind117(parse(text))(decObj("not an event")))(function(o) {
    return bind117(decStr("delivery")(o))(function(id) {
      return bind117(function() {
        var $63 = plainName2(150)(id) && (id !== "." && id !== "..");
        if ($63) {
          return new Right(unit);
        }
        return new Left("field `delivery`: the id of the delivery is a word of a file name (letters, digits, `.` `_` `-`; at most 150 characters)");
      }())(function() {
        return bind117(decStr("event")(o))(function(event) {
          return bind117(function() {
            var $64 = event !== "";
            if ($64) {
              return new Right(unit);
            }
            return new Left("field `event`: the name of the event is missing");
          }())(function() {
            return bind117(objIn2("payload")("payload")(o))(function(p) {
              return bind117(withDefault("action")("")(inField("payload")(decStr))(p))(function(action) {
                var subject = function() {
                  var v = lookup("issue")(p);
                  if (v instanceof Just) {
                    return "issue";
                  }
                  if (v instanceof Nothing) {
                    var v1 = lookup("pull_request")(p);
                    if (v1 instanceof Just) {
                      return "pull_request";
                    }
                    if (v1 instanceof Nothing) {
                      return "";
                    }
                    throw new Error("Failed pattern match at ADW.Trigger (line 281, column 18 - line 283, column 22): " + [v1.constructor.name]);
                  }
                  throw new Error("Failed pattern match at ADW.Trigger (line 279, column 15 - line 283, column 22): " + [v.constructor.name]);
                }();
                if (subject === "") {
                  return pure25({
                    id,
                    event,
                    action,
                    number: Nothing.value,
                    title: "",
                    body: "",
                    labels: []
                  });
                }
                return bind117(objIn2("payload." + subject)(subject)(p))(function(s) {
                  return bind117(inField("payload." + subject)(decInt)("number")(s))(function(n) {
                    return bind117(function() {
                      var $70 = n > 0;
                      if ($70) {
                        return new Right(unit);
                      }
                      return new Left("field `payload." + (subject + ".number`: not a number"));
                    }())(function() {
                      return bind117(withDefault("title")("")(inField("payload." + subject)(decStr))(s))(function(title) {
                        return bind117(function() {
                          var v = lookup("body")(s);
                          if (v instanceof Nothing) {
                            return new Right("");
                          }
                          if (v instanceof Just) {
                            return note("field `payload." + (subject + ".body`: not a string"))(toString(v.value0));
                          }
                          throw new Error("Failed pattern match at ADW.Trigger (line 291, column 15 - line 293, column 87): " + [v.constructor.name]);
                        }())(function(body) {
                          return bind117(function() {
                            var v = lookup("labels")(s);
                            if (v instanceof Nothing) {
                              return new Right([]);
                            }
                            if (v instanceof Just) {
                              return bind117(note("field `payload." + (subject + ".labels`: not an array"))(toArray(v.value0)))(function(ls) {
                                return traverse16(function(x) {
                                  return bind117(bind117(parse(compact(x)))(decObj("a label of `payload." + (subject + ".labels`: not an object"))))(function(l) {
                                    return inField("payload." + (subject + ".labels"))(decStr)("name")(l);
                                  });
                                })(ls);
                              });
                            }
                            throw new Error("Failed pattern match at ADW.Trigger (line 294, column 17 - line 303, column 15): " + [v.constructor.name]);
                          }())(function(labels) {
                            return pure25({
                              id,
                              event,
                              action,
                              number: new Just(n),
                              title: cutTo(300)(oneLine(title)),
                              body: cutTo(4000)(body),
                              labels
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
var checksIn = function(o) {
  var v = lookup("checks")(o);
  if (v instanceof Nothing) {
    return new Right([]);
  }
  if (v instanceof Just) {
    return bind117(bind117(parse(compact(v.value0)))(decObj("field `checks`: not an object")))(function(c) {
      return traverse16(function(n) {
        return bind117(decStr(n)(c))(function(text) {
          return pure25({
            name: n,
            argv: filter(function(w) {
              return w !== "";
            })(split(" ")(text))
          });
        });
      })(keys(c));
    });
  }
  throw new Error("Failed pattern match at ADW.Trigger (line 110, column 14 - line 119, column 15): " + [v.constructor.name]);
};
var workflowIn = function(o) {
  return bind117(decStr("recipe")(o))(function(recipe) {
    return bind117(decBool("graded")(o))(function(graded) {
      return bind117(decBool("docs")(o))(function(docs) {
        return bind117(decArrStr("criteria")(o))(function(criteria) {
          return bind117(decStr("route")(o))(function(route) {
            return bind117(checksIn(o))(function(checks) {
              return bind117(decInt("calls")(o))(function(calls) {
                return bind117(decInt("timeMs")(o))(function(timeMs) {
                  return bind117(decInt("tokens")(o))(function(tokens) {
                    return bind117(withDefault("glm")("claude")(decStr)(o))(function(glm) {
                      return bind117(withDefault("codex")("codex")(decStr)(o))(function(codex) {
                        return bind117(withDefault("quotaDeadlineMs")(20000)(decInt)(o))(function(quotaDeadlineMs) {
                          return bind117(function() {
                            var $77 = glm !== "" && (codex !== "" && quotaDeadlineMs > 0);
                            if ($77) {
                              return new Right(unit);
                            }
                            return new Left("a workflow names its executables, and a deadline of its quota above 0");
                          }())(function() {
                            return bind117(recipeOf(recipe))(function(r) {
                              return bind117(routeOf(route))(function() {
                                var extra = append115(function() {
                                  if (graded) {
                                    return ["final"];
                                  }
                                  return [];
                                }())(function() {
                                  if (docs) {
                                    return ["docs"];
                                  }
                                  return [];
                                }());
                                return bind117(function() {
                                  var $80 = all2(function(c) {
                                    return elem24(c.name)(append115(checkNames(r))(extra)) && length(c.argv) > 0;
                                  })(checks) && all2(function(n) {
                                    return elem24(n)(map38(function(v) {
                                      return v.name;
                                    })(checks));
                                  })(checkNames(r));
                                  if ($80) {
                                    return new Right(unit);
                                  }
                                  return new Left("the workflow of `" + (recipe + ("`: each check of the recipe (" + (joinWith(", ")(checkNames(r)) + ") has its command, and no other is given"))));
                                }())(function() {
                                  return bind117(function() {
                                    var $81 = !graded || length(criteria) > 0;
                                    if ($81) {
                                      return new Right(unit);
                                    }
                                    return new Left("a graded run is held to at least one criterion (`criteria`)");
                                  }())(function() {
                                    return bind117(function() {
                                      var $82 = calls > 0 && timeMs > 0;
                                      if ($82) {
                                        return new Right(unit);
                                      }
                                      return new Left("a workflow gives its allowances of calls and of time (both more than 0)");
                                    }())(function() {
                                      return pure25({
                                        recipe,
                                        graded,
                                        docs,
                                        criteria,
                                        route,
                                        checks,
                                        calls,
                                        timeMs,
                                        tokens,
                                        glm,
                                        codex,
                                        quotaDeadlineMs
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
var triggerIn = function(o) {
  return bind117(decStr("name")(o))(function(name) {
    return bind117(decStr("on")(o))(function(on) {
      return bind117(withDefault("event")("")(decStr)(o))(function(event) {
        return bind117(withDefault("action")("")(decStr)(o))(function(action) {
          return bind117(withDefault("labels")([])(decArrStr)(o))(function(labels) {
            return bind117(withDefault("every")("")(decStr)(o))(function(every) {
              return bind117(withDefault("at")("")(decStr)(o))(function(at) {
                return bind117(withDefault("input")("")(decStr)(o))(function(input) {
                  return bind117(objIn2("workflow")("workflow")(o))(function(w) {
                    return bind117(workflowIn(w))(function(workflow) {
                      return bind117(function() {
                        var $83 = plainName2(64)(name) && (name !== "." && name !== "..");
                        if ($83) {
                          return new Right(unit);
                        }
                        return new Left("the trigger `" + (name + "`: its name is a word of a file name (letters, digits, `.` `_` `-`; at most 64 characters)"));
                      }())(function() {
                        return discard2(function() {
                          if (on === "github") {
                            var $85 = event !== "" && action !== "";
                            if ($85) {
                              return new Right(unit);
                            }
                            return new Left("the trigger `" + (name + "` (on github): `event` and `action` are both named"));
                          }
                          if (on === "schedule") {
                            var $86 = every === "hour" || every === "day" && isClock(at);
                            if ($86) {
                              var $87 = input !== "";
                              if ($87) {
                                return new Right(unit);
                              }
                              return new Left("the trigger `" + (name + "` (a schedule): `input` is the request"));
                            }
                            return new Left("the trigger `" + (name + "` (a schedule): `every` is hour or day, and a day has `at` as HH:MM"));
                          }
                          return new Left("the trigger `" + (name + ("`: `on` is github or schedule (not `" + (on + "`)"))));
                        }())(function() {
                          return pure25({
                            name,
                            on,
                            event,
                            action,
                            labels,
                            every,
                            at,
                            input,
                            workflow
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
var decodeConfig = function(text) {
  return bind117(bind117(parse(text))(decObj("not the configuration of the triggers")))(function(o) {
    return bind117(decInt("v")(o))(function(v) {
      return bind117(function() {
        var $88 = v === 1;
        if ($88) {
          return new Right(unit);
        }
        return new Left("the configuration of the triggers is of version " + (show27(v) + ": this runner reads version 1"));
      }())(function() {
        return bind117(decBool("enabled")(o))(function(enabled) {
          return bind117(decStr("repo")(o))(function(repo) {
            return bind117(function() {
              var $89 = repo !== "";
              if ($89) {
                return new Right(unit);
              }
              return new Left("field `repo`: the source checkout the worktrees are made from");
            }())(function() {
              return bind117(note("field `triggers`: missing, or not an array")(bind21(lookup("triggers")(o))(toArray)))(function(js) {
                return bind117(traverse16(function(j) {
                  return bind117(bind117(parse(compact(j)))(decObj("a trigger")))(triggerIn);
                })(js))(function(triggers) {
                  return bind117(function() {
                    var $90 = length(nub13(map38(function(v1) {
                      return v1.name;
                    })(triggers))) === length(triggers);
                    if ($90) {
                      return new Right(unit);
                    }
                    return new Left("two triggers have one name");
                  }())(function() {
                    return pure25({
                      enabled,
                      repo,
                      triggers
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

// output/ADW.Trigger.CLI/index.js
var append116 = /* @__PURE__ */ append(semigroupArray);
var log8 = /* @__PURE__ */ log3(monadEffectEffect);
var show28 = /* @__PURE__ */ show(showInt);
var for_2 = /* @__PURE__ */ for_(applicativeEffect)(foldableArray);
var bind25 = /* @__PURE__ */ bind(bindEffect);
var error13 = /* @__PURE__ */ error2(monadEffectEffect);
var map39 = /* @__PURE__ */ map(functorArray);
var valueFlags4 = ["--config", "--event", "--now-ms", "--agents-dir"];
var usage3 = /* @__PURE__ */ function() {
  return `usage: bun adws/engine/bundle/adw-gate.js trigger <list|check|run|tick> [options]
` + (`  The local triggers of workflows, opt-in (RFC-056, checkpoint 9).
` + (`    list   --config <file>                        the triggers of the configuration
` + (`    check  --config <file> --event <file>        what a delivery would start; nothing is written
` + (`    run   --config <file> --event <file>         start what a delivery sets off, once by its id
` + (`    tick   --config <file> [--now-ms <n>]        start what is due, once by period
` + (`  --config <file>    the configuration of the triggers (default agents/triggers.json): the operator's, trusted
` + (`  --event <file>     a delivery of GitHub as a file: { "delivery", "event", "payload" }; not trusted
` + (`  --agents-dir <dir> (default agents)
` + "  exit: 0 done or nothing to start, 1 a started flow failed, 2 refused, 3 a started flow stopped, 4 denied by the task controls, 6 a started flow was held"))))))));
}();
var recordOf2 = function(at) {
  return function(key) {
    return function(t) {
      return function(state) {
        return function(ids) {
          return function(code) {
            return stringify2(enc(append116([{
              k: "v",
              v: jInt(1)
            }, {
              k: "key",
              v: jStr(key)
            }, {
              k: "trigger",
              v: jStr(t.name)
            }, {
              k: "at",
              v: jStr(utcStamp(at))
            }, {
              k: "state",
              v: jStr(state)
            }])(append116(function() {
              if (ids instanceof Just) {
                return [{
                  k: "workspace",
                  v: jStr(ids.value0.workspace)
                }, {
                  k: "run",
                  v: jStr(ids.value0.run)
                }];
              }
              if (ids instanceof Nothing) {
                return [];
              }
              throw new Error("Failed pattern match at ADW.Trigger.CLI (line 205, column 18 - line 207, column 30): " + [ids.constructor.name]);
            }())(function() {
              if (code instanceof Just) {
                return [{
                  k: "exit-code",
                  v: jInt(code.value0)
                }];
              }
              if (code instanceof Nothing) {
                return [];
              }
              throw new Error("Failed pattern match at ADW.Trigger.CLI (line 209, column 18 - line 211, column 30): " + [code.constructor.name]);
            }()))));
          };
        };
      };
    };
  };
};
var listOf = function(cfg) {
  return function __do() {
    log8(function() {
      if (cfg.enabled) {
        return "the triggers are enabled";
      }
      return "the triggers are NOT enabled (`enabled` is false)";
    }() + ("; the source of the worktrees: " + (cfg.repo + ("; " + (show28(length(cfg.triggers)) + " trigger(s)")))))();
    for_2(cfg.triggers)(function($73) {
      return log8(triggerLine($73));
    })();
    return setExitCode(0)();
  };
};
var f3 = function(key) {
  return function(fallback) {
    return function(flags) {
      return valueOf("--" + key)(fallback)(flags);
    };
  };
};
var withConfig = function(starts) {
  return function(flags) {
    return function(command) {
      return function __do() {
        var text = readText(f3("config")("agents/triggers.json")(flags))();
        var v = decodeConfig(text);
        if (v instanceof Left) {
          error13("adw-trigger: the configuration cannot be read: " + v.value0)();
          return setExitCode(2)();
        }
        if (v instanceof Right) {
          if (starts && !v.value0.enabled) {
            error13("adw-trigger: the triggers are not enabled in this configuration (`enabled` is false): nothing was started")();
            return setExitCode(2)();
          }
          if (otherwise) {
            return command(v.value0)();
          }
        }
        throw new Error("Failed pattern match at ADW.Trigger.CLI (line 81, column 3 - line 89, column 33): " + [v.constructor.name]);
      };
    };
  };
};
var withEvent = function(flags) {
  return function(command) {
    var v = f3("event")("")(flags);
    if (v === "") {
      return refuseWith("adw-trigger")("no --event <file>");
    }
    return function __do() {
      var text = readText(v)();
      var v1 = validateDelivery(text);
      if (v1 instanceof Left) {
        return refuseWith("adw-trigger")("the event " + (v + (" is refused: " + v1.value0)))();
      }
      if (v1 instanceof Right) {
        return command(v1.value0)();
      }
      throw new Error("Failed pattern match at ADW.Trigger.CLI (line 97, column 5 - line 99, column 27): " + [v1.constructor.name]);
    };
  };
};
var checkOf = function(cfg) {
  return function(d) {
    var hit = filter(function(t) {
      return matches2(t)(d);
    })(cfg.triggers);
    return function __do() {
      log8("the delivery " + (d.id + (" of " + (d.event + (" " + (d.action + (function() {
        if (d.number instanceof Just) {
          return " #" + show28(d.number.value0);
        }
        if (d.number instanceof Nothing) {
          return "";
        }
        throw new Error("Failed pattern match at ADW.Trigger.CLI (line 136, column 13 - line 138, column 26): " + [d.number.constructor.name]);
      }() + (": " + (function() {
        var $42 = length(hit) === 0;
        if ($42) {
          return "no trigger is set off by it";
        }
        return show28(length(hit)) + " trigger(s) are set off by it";
      }() + function() {
        if (cfg.enabled) {
          return "";
        }
        return " \u2014 but the triggers are NOT enabled";
      }())))))))))();
      for_2(hit)(function(t) {
        return log8("  the trigger `" + (t.name + ("` would start: " + flowLine(t)(new OfDelivery(d)))));
      })();
      log8("nothing was written and nothing was started")();
      return setExitCode(0)();
    };
  };
};
var agentsDir2 = function(given) {
  return function __do() {
    var there = pathExists(given)();
    if (there) {
      return realPath(given)();
    }
    makeDirs(given)();
    return realPath(given)();
  };
};
var startOnce = function(cfg) {
  return function(flags) {
    return function(t) {
      return function(key) {
        return function(input) {
          return function __do() {
            var agents = agentsDir2(f3("agents-dir")("agents")(flags))();
            var file = agents + ("/triggers/" + (fileKey(key) + ".json"));
            makeDirs(agents + "/triggers")();
            var at = nowMs();
            var made = createExclusive(file)(recordOf2(at)(key)(t)("taken")(Nothing.value)(Nothing.value))();
            var $45 = !made;
            if ($45) {
              var kept = readText(file)();
              log8("the key " + (key + (" was taken already: nothing was started again. Its record: " + kept)))();
              return 0;
            }
            var wsE = createWorkspace(agents)({
              description: "trigger " + t.name,
              repository: cfg.repo,
              issues: [],
              parent: Nothing.value
            })();
            if (wsE instanceof Left) {
              error13("adw-trigger: the trigger `" + (t.name + ("` could not make its workspace (" + (wsE.value0 + ("): nothing was started. Its record: " + file)))))();
              return 2;
            }
            if (wsE instanceof Right) {
              var runE = createRun(agents)(wsE.value0.id)("trigger " + t.name)();
              if (runE instanceof Left) {
                error13("adw-trigger: the trigger `" + (t.name + ("` could not make its run (" + (runE.value0 + ("): nothing was started. Its record: " + file)))))();
                return 2;
              }
              if (runE instanceof Right) {
                var ids = new Just({
                  workspace: wsE.value0.id,
                  run: runE.value0.id
                });
                writeAtomic(file)(recordOf2(at)(key)(t)("started")(ids)(Nothing.value))();
                log8("the trigger `" + (t.name + ("` starts run " + (runE.value0.id + (" of the workspace " + (wsE.value0.id + (" (" + (key + ")"))))))))();
                flow(append116(["start", "--id", wsE.value0.id, "--run", runE.value0.id, "--agents-dir", agents, "--repo", cfg.repo, "--by", "trigger:" + t.name])(flowWords(t)(input)))();
                var code = exitCodeIs();
                writeAtomic(file)(recordOf2(at)(key)(t)("over")(ids)(new Just(code)))();
                (function() {
                  var $50 = code === 2;
                  if ($50) {
                    return log8("the flow refused to start (exit 2). The key " + (key + (" is not released: to start this delivery again, remove its record " + file)))();
                  }
                  return unit;
                })();
                return code;
              }
              throw new Error("Failed pattern match at ADW.Trigger.CLI (line 240, column 9 - line 261, column 22): " + [runE.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Trigger.CLI (line 234, column 5 - line 261, column 22): " + [wsE.constructor.name]);
          };
        };
      };
    };
  };
};
var startEach = function(cfg) {
  return function(flags) {
    var go = function(worst) {
      return function(rest) {
        var v = uncons(rest);
        if (v instanceof Nothing) {
          return setExitCode(worst);
        }
        if (v instanceof Just) {
          return function __do() {
            var code = startOnce(cfg)(flags)(v.value0.head.t)(v.value0.head.key)(v.value0.head.input)();
            return go(function() {
              var $54 = code > worst;
              if ($54) {
                return code;
              }
              return worst;
            }())(v.value0.tail)();
          };
        }
        throw new Error("Failed pattern match at ADW.Trigger.CLI (line 187, column 19 - line 191, column 53): " + [v.constructor.name]);
      };
    };
    return go(0);
  };
};
var runOf = function(cfg) {
  return function(flags) {
    return function(d) {
      var hit = filter(function(t) {
        return matches2(t)(d);
      })(cfg.triggers);
      var $58 = length(hit) === 0;
      if ($58) {
        return function __do() {
          log8("no trigger is set off by the delivery " + (d.id + ": nothing was started"))();
          return setExitCode(0)();
        };
      }
      return startEach(cfg)(flags)(map39(function(t) {
        return {
          t,
          key: "github:" + (t.name + (":" + d.id)),
          input: new OfDelivery(d)
        };
      })(hit));
    };
  };
};
var tickAt = function(cfg) {
  return function(flags) {
    return function(clock) {
      var due = concatMap(function(t) {
        var v = scheduleDue(t)(clock);
        if (t.on === "schedule" && v instanceof Just) {
          return [{
            t,
            key: v.value0.key,
            input: new OfSchedule(t.input)
          }];
        }
        return [];
      })(cfg.triggers);
      return function __do() {
        log8(show28(length(due)) + (" schedule(s) due at " + utcStamp(clock)))();
        return startEach(cfg)(flags)(due)();
      };
    };
  };
};
var tickOf = function(cfg) {
  return function(flags) {
    var v = f3("now-ms")("")(flags);
    if (v === "") {
      return bind25(nowMs)(tickAt(cfg)(flags));
    }
    var v1 = fromString(v);
    if (v1 instanceof Just && v1.value0 >= 0) {
      return tickAt(cfg)(flags)(v1.value0);
    }
    return refuseWith("adw-trigger")("--now-ms is a number of milliseconds, not `" + (v + "`"));
  };
};
var trigger = function(words$prime) {
  var v = uncons(words$prime);
  if (v instanceof Nothing) {
    return refuseWith("adw-trigger")("no trigger command");
  }
  if (v instanceof Just) {
    var v1 = parse2(valueFlags4)(v.value0.tail);
    if (v1 instanceof Left) {
      return function __do() {
        error13("adw-trigger: " + v1.value0)();
        error13(usage3)();
        return setExitCode(2)();
      };
    }
    if (v1 instanceof Right) {
      if (v.value0.head === "list") {
        return withConfig(false)(v1.value0)(listOf);
      }
      if (v.value0.head === "check") {
        return withConfig(false)(v1.value0)(function(cfg) {
          return withEvent(v1.value0)(checkOf(cfg));
        });
      }
      if (v.value0.head === "run") {
        return withConfig(true)(v1.value0)(function(cfg) {
          return withEvent(v1.value0)(runOf(cfg)(v1.value0));
        });
      }
      if (v.value0.head === "tick") {
        return withConfig(true)(v1.value0)(function(cfg) {
          return tickOf(cfg)(v1.value0);
        });
      }
      return refuseWith("adw-trigger")("unknown trigger command `" + (v.value0.head + "`"));
    }
    throw new Error("Failed pattern match at ADW.Trigger.CLI (line 59, column 26 - line 69, column 86): " + [v1.constructor.name]);
  }
  throw new Error("Failed pattern match at ADW.Trigger.CLI (line 57, column 18 - line 69, column 86): " + [v.constructor.name]);
};

// output/ADW.Run/index.js
var map40 = /* @__PURE__ */ map(functorArray);
var compare6 = /* @__PURE__ */ compare(ordInt);
var append9 = /* @__PURE__ */ append(semigroupArray);
var elem25 = /* @__PURE__ */ elem2(eqInt);
var nub14 = /* @__PURE__ */ nub(ordString);
var traverse17 = /* @__PURE__ */ traverse(traversableArray)(applicativeEffect);
var map116 = /* @__PURE__ */ map(functorEffect);
var compare13 = /* @__PURE__ */ compare(ordString);
var show29 = /* @__PURE__ */ show(showInt);
var show113 = /* @__PURE__ */ show(showNumber);
var bind118 = /* @__PURE__ */ bind(bindEither);
var identity14 = /* @__PURE__ */ identity(categoryFn);
var sum3 = /* @__PURE__ */ sum(foldableArray);
var sum12 = /* @__PURE__ */ sum3(semiringNumber);
var sum23 = /* @__PURE__ */ sum3(semiringInt);
var notEq22 = /* @__PURE__ */ notEq(/* @__PURE__ */ eqMaybe(eqInt));
var log9 = /* @__PURE__ */ log3(monadEffectEffect);
var viewOf = function(a) {
  return {
    attempt: a.attempt,
    request: a.request,
    state: a.state,
    role: a.role,
    provider: a.provider,
    model: a.model,
    exitCode: a.exitCode,
    tokens: a.tokens
  };
};
var stageViews = function(stages) {
  return function(t) {
    var ofStage = function(stage) {
      return filter(function(a) {
        return a.stage === stage;
      })(t.attempts);
    };
    var view = function(folderNumbers) {
      return function(stage) {
        var taken = function() {
          var v = filter(function(f) {
            return f.stage === stage;
          })(folderNumbers);
          if (v.length === 1) {
            return v[0].numbers;
          }
          return [];
        }();
        var reserved = map40(function(v) {
          return v.attempt;
        })(ofStage(stage));
        return {
          stage,
          attempts: sortBy(function(a) {
            return function(b) {
              return compare6(a.attempt)(b.attempt);
            };
          })(append9(map40(viewOf)(ofStage(stage)))(map40(function(n) {
            return {
              attempt: n,
              request: "",
              state: "none",
              role: "",
              provider: "",
              model: "",
              exitCode: 0,
              tokens: unknownTokens
            };
          })(filter(function(n) {
            return !elem25(n)(reserved);
          })(taken))))
        };
      };
    };
    var ledgerStages = nub14(map40(function(v) {
      return v.stage;
    })(filter(function(a) {
      return a.stage !== "";
    })(t.attempts)));
    return function __do() {
      var names = listDir(stages)();
      var folderNumbers = traverse17(function(stage) {
        return map116(function(numbers) {
          return {
            stage,
            numbers
          };
        })(attemptsOf(stages + ("/" + stage)));
      })(names)();
      return sortBy(function(a) {
        return function(b) {
          return compare13(a.stage)(b.stage);
        };
      })(map40(view(folderNumbers))(nub14(append9(ledgerStages)(map40(function(v) {
        return v.stage;
      })(folderNumbers)))));
    };
  };
};
var resumedOf = function(records) {
  return length(filter(function(l) {
    return l.kind === "resumed";
  })(records));
};
var recordLines = function(l) {
  var whereIs = function() {
    var $50 = l.stage === "";
    if ($50) {
      return "";
    }
    return " [" + (l.stage + ("/" + (attemptName(l.attempt) + "]")));
  }();
  var tokensSaid = function() {
    var $51 = l.tokens === unknownTokens;
    if ($51) {
      return ", no token allowance";
    }
    return ", " + (show29(l.tokens) + " tokens");
  }();
  var req = function() {
    var $52 = l.request === "";
    if ($52) {
      return "";
    }
    return " " + l.request;
  }();
  var noteLines = function() {
    var $53 = l.kind !== "reserved" || (l.note === "" || l.note === "new-tool");
    if ($53) {
      return [];
    }
    return ["    why: " + l.note];
  }();
  var creditsSaid = function() {
    var $54 = l.credits === unknownCredits;
    if ($54) {
      return "";
    }
    return ", " + (show113(l.credits) + " USD");
  }();
  var bySaid = function() {
    var $55 = l.by === "";
    if ($55) {
      return "";
    }
    return " by " + l.by;
  }();
  var what = function() {
    if (l.kind === "task-opened") {
      return ": opened with " + (show29(l.calls) + (" calls, " + (show29(l.timeMs) + (" ms" + (tokensSaid + bySaid)))));
    }
    if (l.kind === "resumed") {
      return ": worked in again" + bySaid;
    }
    if (l.kind === "reserved") {
      return ": reserved for " + (l.role + (" " + (l.provider + ("/" + (l.model + (": " + (show29(l.calls) + (" call, " + (show29(l.timeMs) + (" ms" + tokensSaid))))))))));
    }
    if (l.kind === "settled") {
      return ": settled (exit " + (show29(l.exitCode) + ("): " + (show29(l.timeMs) + (" ms" + (function() {
        var $57 = l.tokens === unknownTokens;
        if ($57) {
          return "; tokens not reported (the reservation stays charged)";
        }
        return "; " + (show29(l.tokens) + " tokens");
      }() + (function() {
        var $58 = l.credits === unknownCredits;
        if ($58) {
          return "; credits unknown";
        }
        return "; " + (show113(l.credits) + (" USD, by " + function() {
          var $59 = l.costSource === "";
          if ($59) {
            return "the receipt";
          }
          return l.costSource;
        }()));
      }() + function() {
        var $60 = l.how === "abandoned";
        if ($60) {
          return "; as abandoned, by a reconciliation";
        }
        return "";
      }()))))));
    }
    if (l.kind === "denied") {
      return ": denied (" + (l.rule + ("): " + l.reason));
    }
    if (l.kind === "held") {
      return ": held (" + (l.rule + ("): " + l.reason));
    }
    if (l.kind === "extended") {
      return ": extended" + (bySaid + (": " + l.reason));
    }
    if (l.kind === "approved") {
      return ": a new tool approved" + (bySaid + (" for " + (l.request + (": " + l.note))));
    }
    if (l.kind === "delegation") {
      return ": the result was " + l.used;
    }
    if (l.kind === "reported") {
      return ": a usage reported by hand for " + (l.request + (": " + (show29(l.tokens) + (" tokens" + creditsSaid))));
    }
    if (l.kind === "warned") {
      return ": warned at 80 per cent of the " + (l.resource + " allowance");
    }
    return ": " + l.kind;
  }();
  return append9([utcStamp(l.at) + ("  " + (l.kind + (req + (whereIs + what))))])(noteLines);
};
var maybeJson2 = function(v) {
  return function(v1) {
    if (v1 instanceof Nothing) {
      return jNull;
    }
    if (v1 instanceof Just) {
      return v(v1.value0);
    }
    throw new Error("Failed pattern match at ADW.Run (line 404, column 1 - line 404, column 54): " + [v.constructor.name, v1.constructor.name]);
  };
};
var jsonOf3 = function(p) {
  var recordJson = function(l) {
    return enc([{
      k: "at",
      v: jStr(utcStamp(l.at))
    }, {
      k: "kind",
      v: jStr(l.kind)
    }, {
      k: "request",
      v: jStr(l.request)
    }, {
      k: "stage",
      v: jStr(l.stage)
    }, {
      k: "attempt",
      v: jInt(l.attempt)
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
      k: "tokens",
      v: function() {
        var $64 = l.tokens === unknownTokens;
        if ($64) {
          return jNull;
        }
        return jInt(l.tokens);
      }()
    }]);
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
        var $65 = g.creditsUnknown === g.attempts;
        if ($65) {
          return jNull;
        }
        return jNum(g.creditsKnown);
      }()
    }, {
      k: "creditsUnknown",
      v: jInt(g.creditsUnknown)
    }]);
  };
  var evidenceJson = function(e) {
    return enc([{
      k: "stage",
      v: jStr(e.stage)
    }, {
      k: "attempt",
      v: jInt(e.attempt)
    }, {
      k: "request",
      v: jStr(e.request)
    }, {
      k: "tool",
      v: jStr(e.tool)
    }, {
      k: "model",
      v: jStr(e.model)
    }, {
      k: "tokens",
      v: function() {
        var $66 = e.tokens === unknownTokens;
        if ($66) {
          return jNull;
        }
        return jInt(e.tokens);
      }()
    }, {
      k: "estimatedMilliUsd",
      v: maybeJson2(jInt)(e.estimatedMilliUsd)
    }, {
      k: "matchesLedger",
      v: jBool(e.matchesLedger)
    }]);
  };
  var costJson = function(c) {
    return enc([{
      k: "creditsKnown",
      v: maybeJson2(jNum)(c.creditsKnown)
    }, {
      k: "creditsUnknown",
      v: jInt(c.creditsUnknown)
    }, {
      k: "sources",
      v: jArr(map40(jStr)(c.sources))
    }, {
      k: "estimatesMilliUsd",
      v: maybeJson2(jInt)(c.estimatesMilliUsd)
    }, {
      k: "evidence",
      v: jArr(map40(evidenceJson)(c.evidence))
    }]);
  };
  var attemptJson = function(a) {
    return enc([{
      k: "attempt",
      v: jInt(a.attempt)
    }, {
      k: "request",
      v: jStr(a.request)
    }, {
      k: "state",
      v: jStr(a.state)
    }, {
      k: "role",
      v: jStr(a.role)
    }, {
      k: "provider",
      v: jStr(a.provider)
    }, {
      k: "model",
      v: jStr(a.model)
    }, {
      k: "exitCode",
      v: jInt(a.exitCode)
    }, {
      k: "tokens",
      v: function() {
        var $67 = a.tokens === unknownTokens;
        if ($67) {
          return jNull;
        }
        return jInt(a.tokens);
      }()
    }]);
  };
  var stageJson = function(v) {
    return enc([{
      k: "stage",
      v: jStr(v.stage)
    }, {
      k: "attempts",
      v: jArr(map40(attemptJson)(v.attempts))
    }]);
  };
  return enc([{
    k: "workspace",
    v: jStr(p.workspace.id)
  }, {
    k: "run",
    v: jStr(p.run.id)
  }, {
    k: "createdAt",
    v: jStr(p.run.createdAt)
  }, {
    k: "sequence",
    v: jInt(p.run.sequence)
  }, {
    k: "description",
    v: jStr(p.run.description)
  }, {
    k: "resumed",
    v: jInt(resumedOf(p.records))
  }, {
    k: "stages",
    v: jArr(map40(stageJson)(p.stages))
  }, {
    k: "journal",
    v: jArr(map40(recordJson)(p.records))
  }, {
    k: "usage",
    v: jArr(map40(groupJson)(usageOf(p.task)))
  }, {
    k: "cost",
    v: costJson(p.cost)
  }]);
};
var journalLines2 = function(records) {
  return append9(["journal (" + (show29(length(records)) + " record(s), in the order they were written):")])(concat(map40(recordLines)(records)));
};
var groupLines2 = function(g) {
  return ["  " + (g.role + (", " + (g.provider + (", " + (g.model + (": " + (show29(g.attempts) + (" attempt(s), " + (show29(g.calls) + (" call(s), " + (show29(g.timeMs) + (" ms" + ("; tokens charged " + (show29(g.tokensCharged) + (" (reported " + (show29(g.tokensReported) + (function() {
    var $68 = g.tokensUnknown > 0;
    if ($68) {
      return "; " + (show29(g.tokensUnknown) + " attempt(s) not reported, their reservation charged");
    }
    return "";
  }() + ")"))))))))))))))))), "    credits " + function() {
    var $69 = g.creditsUnknown === g.attempts;
    if ($69) {
      return "unknown";
    }
    return show113(g.creditsKnown) + (" USD known, " + (show29(g.creditsUnknown) + " unknown"));
  }()];
};
var evidenceOf = function(ctx) {
  return function(t) {
    var read = function(a) {
      var file = ctx.stages + ("/" + (a.stage + ("/" + (attemptName(a.attempt) + "/private/job.json"))));
      return function __do() {
        var there = pathExists(file)();
        var $70 = !there;
        if ($70) {
          return [];
        }
        var text = readText(file)();
        var v = bind118(parse(text))(decObj("job.json"));
        if (v instanceof Left) {
          return [{
            stage: a.stage,
            attempt: a.attempt,
            request: a.request,
            tool: "(not read: " + (v.value0 + ")"),
            model: "",
            tokens: unknownTokens,
            estimatedMilliUsd: Nothing.value,
            matchesLedger: false
          }];
        }
        if (v instanceof Right) {
          var said = function(key) {
            return either($$const(""))(identity14)(decStr(key)(v.value0));
          };
          var model = said("model");
          var estimate = either($$const(Nothing.value))(Just.create)(decInt("estimatedMilliUsd")(v.value0));
          var count = function(key) {
            return function(u) {
              return either($$const(unknownTokens))(identity14)(decInt(key)(u));
            };
          };
          var tokens = function() {
            var v1 = lookup("tokens")(v.value0);
            if (v1 instanceof Just) {
              var v2 = bind118(parse(compact(v1.value0)))(decObj("tokens"));
              if (v2 instanceof Right) {
                return count("inputTokens")(v2.value0) + count("outputTokens")(v2.value0) | 0;
              }
              if (v2 instanceof Left) {
                return unknownTokens;
              }
              throw new Error("Failed pattern match at ADW.Run (line 183, column 25 - line 185, column 40): " + [v2.constructor.name]);
            }
            if (v1 instanceof Nothing) {
              return unknownTokens;
            }
            throw new Error("Failed pattern match at ADW.Run (line 182, column 22 - line 186, column 39): " + [v1.constructor.name]);
          }();
          return [{
            stage: a.stage,
            attempt: a.attempt,
            request: a.request,
            tool: said("tool"),
            model,
            tokens,
            estimatedMilliUsd: estimate,
            matchesLedger: model === a.model && tokens === a.tokens
          }];
        }
        throw new Error("Failed pattern match at ADW.Run (line 170, column 12 - line 195, column 14): " + [v.constructor.name]);
      };
    };
    return map116(concat)(traverse17(read)(filter(function(a) {
      return a.stage !== "" && (a.provider !== "unknown" && a.state !== "denied");
    })(t.attempts)));
  };
};
var costOf = function(t) {
  return function(evidence) {
    var groups = usageOf(t);
    var withKnown = filter(function(g) {
      return g.creditsUnknown !== g.attempts;
    })(groups);
    var estimates = mapMaybe(function(v) {
      return v.estimatedMilliUsd;
    })(evidence);
    return {
      creditsKnown: function() {
        var $79 = $$null(withKnown);
        if ($79) {
          return Nothing.value;
        }
        return new Just(sum12(map40(function(v) {
          return v.creditsKnown;
        })(withKnown)));
      }(),
      creditsUnknown: sum23(map40(function(v) {
        return v.creditsUnknown;
      })(groups)),
      sources: nub14(map40(function(v) {
        return v.costSource;
      })(filter(function(a) {
        return a.costSource !== "";
      })(t.attempts))),
      estimatesMilliUsd: function() {
        var $80 = $$null(estimates);
        if ($80) {
          return Nothing.value;
        }
        return new Just(sum23(estimates));
      }(),
      evidence
    };
  };
};
var reportOf2 = function(ctx) {
  return function(w) {
    return function(r) {
      return function __do() {
        var recordsE = readLedgerLines(ctx)();
        if (recordsE instanceof Left) {
          return new Left(recordsE.value0);
        }
        if (recordsE instanceof Right) {
          var v = foldLines(recordsE.value0);
          if (v instanceof Left) {
            return new Left(v.value0);
          }
          if (v instanceof Right) {
            var stages = stageViews(ctx.stages)(v.value0)();
            var evidence = evidenceOf(ctx)(v.value0)();
            return new Right({
              agents: ctx.agents,
              workspace: w,
              run: r,
              task: v.value0,
              records: recordsE.value0,
              stages,
              cost: costOf(v.value0)(evidence)
            });
          }
          throw new Error("Failed pattern match at ADW.Run (line 243, column 22 - line 248, column 117): " + [v.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Run (line 241, column 3 - line 248, column 117): " + [recordsE.constructor.name]);
      };
    };
  };
};
var costLines = function(c) {
  var said = function(e) {
    return "  " + (e.stage + ("/" + (attemptName(e.attempt) + (" " + (e.request + (": " + (e.tool + (", the model " + (e.model + (", " + (function() {
      var $87 = e.tokens === unknownTokens;
      if ($87) {
        return "tokens unknown";
      }
      return show29(e.tokens) + " tokens";
    }() + (function() {
      if (e.matchesLedger) {
        return " (the same as in the ledger)";
      }
      return " (NOT the same as in the ledger)";
    }() + ("; the estimate of the CLI: " + function() {
      if (e.estimatedMilliUsd instanceof Just) {
        return show29(e.estimatedMilliUsd.value0) + " milli-USD";
      }
      if (e.estimatedMilliUsd instanceof Nothing) {
        return "none";
      }
      throw new Error("Failed pattern match at ADW.Run (line 324, column 44 - line 326, column 28): " + [e.estimatedMilliUsd.constructor.name]);
    }())))))))))))));
  };
  var evidenceLines = function() {
    var $91 = $$null(c.evidence);
    if ($91) {
      return [];
    }
    return append9(["the private record of each job of a model (job.json: counts only), read against the ledger:"])(map40(said)(c.evidence));
  }();
  return append9(["cost: " + (function() {
    if (c.creditsKnown instanceof Just) {
      return show113(c.creditsKnown.value0) + (" USD of credits reported, by " + joinWith(", ")(c.sources));
    }
    if (c.creditsKnown instanceof Nothing) {
      return "no credits were reported (" + (show29(c.creditsUnknown) + " attempt(s): unknown, never read as zero)");
    }
    throw new Error("Failed pattern match at ADW.Run (line 304, column 11 - line 306, column 122): " + [c.creditsKnown.constructor.name]);
  }() + ("; the estimates of the CLIs are kept apart: " + function() {
    if (c.estimatesMilliUsd instanceof Just) {
      return show29(c.estimatesMilliUsd.value0) + (" milli-USD over " + (show29(length(filter(function(e) {
        return notEq22(e.estimatedMilliUsd)(Nothing.value);
      })(c.evidence))) + " job(s) (an estimate by a price table: not credits, and no bill)"));
    }
    if (c.estimatesMilliUsd instanceof Nothing) {
      return "none";
    }
    throw new Error("Failed pattern match at ADW.Run (line 308, column 11 - line 310, column 28): " + [c.estimatesMilliUsd.constructor.name]);
  }()))])(evidenceLines);
};
var linesFor = function(p) {
  var u = used(p.task);
  var runDirOf = runDir(p.agents)(p.workspace.id)(p.run.id);
  var attemptLine = function(a) {
    if (a.state === "none") {
      return attemptName(a.attempt) + " (no reservation in the ledger: taken and given back, or never reserved)";
    }
    return attemptName(a.attempt) + (" " + (a.request + (" " + (a.state + (function() {
      var $97 = a.provider !== "" && a.provider !== "unknown";
      if ($97) {
        return " " + (a.provider + ("/" + a.model));
      }
      return "";
    }() + (function() {
      var $98 = a.state === "settled";
      if ($98) {
        return " (exit " + (show29(a.exitCode) + ")");
      }
      return "";
    }() + function() {
      var $99 = a.tokens === unknownTokens;
      if ($99) {
        return "";
      }
      return ", " + (show29(a.tokens) + " tokens");
    }()))))));
  };
  var stageLinesFor = function(v) {
    return ["  " + (v.stage + (": " + function() {
      var $100 = $$null(v.attempts);
      if ($100) {
        return "(no attempt)";
      }
      return joinWith("; ")(map40(attemptLine)(v.attempts));
    }()))];
  };
  var stageLines = append9(["attempts by stage (" + (show29(length(p.stages)) + " stage(s)):")])(concat(map40(stageLinesFor)(p.stages)));
  var allowanceTokens = function() {
    var $101 = p.task.tokens === unknownTokens;
    if ($101) {
      return ", no token allowance";
    }
    return ", " + (show29(p.task.tokens) + " tokens");
  }();
  return append9(["the run " + (p.run.id + (" of the workspace " + (p.workspace.id + (" (" + (p.run.createdAt + (", its run number " + (show29(p.run.sequence) + ("): " + (function() {
    var $102 = p.run.description === "";
    if ($102) {
      return "(no description)";
    }
    return p.run.description;
  }() + function() {
    var $103 = resumedOf(p.records) > 0;
    if ($103) {
      return "; worked in again " + (show29(resumedOf(p.records)) + " time(s)");
    }
    return "";
  }()))))))))), "its files: " + (runDirOf + "/ (run.json, p2-task/, stages/)"), "allowance: " + (show29(p.task.calls) + (" calls, " + (show29(p.task.timeMs) + (" ms" + (allowanceTokens + ("; used (settled and reserved): " + (show29(u.calls) + (" calls, " + (show29(u.timeMs) + (" ms" + (function() {
    var $104 = p.task.tokens === unknownTokens;
    if ($104) {
      return "";
    }
    return ", " + (show29(u.tokens) + " tokens");
  }() + ("; " + function() {
    var $105 = isJust(p.task.held);
    if ($105) {
      return "HELD";
    }
    return "not held";
  }()))))))))))))])(append9(stageLines)(append9(journalLines2(p.records))(append9(["usage by role, provider and model (each attempt once):"])(append9(concat(map40(groupLines2)(usageOf(p.task))))(costLines(p.cost))))));
};
var showRun = function(flags) {
  var id = valueOf("--id")("")(flags);
  var agents = valueOf("--agents-dir")("agents")(flags);
  return function __do() {
    (function() {
      var $106 = id === "";
      if ($106) {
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
        var ctxE = ctxOf2(agents)(id)(new Just(rE.value0.id))();
        if (ctxE instanceof Left) {
          refuseWith("adw-run")(ctxE.value0)();
          return setExitCode(1)();
        }
        if (ctxE instanceof Right) {
          var pE = reportOf2(ctxE.value0)(wE.value0)(rE.value0)();
          if (pE instanceof Left) {
            refuseWith("adw-run")("the run cannot be read: " + pE.value0)();
            return setExitCode(1)();
          }
          if (pE instanceof Right) {
            (function() {
              var $115 = on2("--json")(flags);
              if ($115) {
                return log9(stringify2(jsonOf3(pE.value0)))();
              }
              return log9(joinWith(`
`)(linesFor(pE.value0)))();
            })();
            return setExitCode(0)();
          }
          throw new Error("Failed pattern match at ADW.Run (line 436, column 15 - line 443, column 32): " + [pE.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Run (line 430, column 11 - line 443, column 32): " + [ctxE.constructor.name]);
      }
      throw new Error("Failed pattern match at ADW.Run (line 424, column 7 - line 443, column 32): " + [rE.constructor.name]);
    }
    throw new Error("Failed pattern match at ADW.Run (line 418, column 3 - line 443, column 32): " + [wE.constructor.name]);
  };
};

// output/ADW.Workspace.CLI/index.js
var error14 = /* @__PURE__ */ error2(monadEffectEffect);
var nub15 = /* @__PURE__ */ nub(ordString);
var append117 = /* @__PURE__ */ append(semigroupArray);
var log10 = /* @__PURE__ */ log3(monadEffectEffect);
var map41 = /* @__PURE__ */ map(functorArray);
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
            error14(tool + (": " + rE.value0))();
            setExitCode(1)();
            return new Left(rE.value0);
          }
          if (rE instanceof Right) {
            return new Right(rE.value0);
          }
          throw new Error("Failed pattern match at ADW.Workspace.CLI (line 56, column 7 - line 61, column 34): " + [rE.constructor.name]);
        };
      }
      throw new Error("Failed pattern match at ADW.Workspace.CLI (line 49, column 1 - line 49, column 77): " + [tool.constructor.name, agents.constructor.name, flags.constructor.name]);
    };
  };
};
var stampDocument = function(flags) {
  var agents = valueOf("--agents-dir")("agents")(flags);
  return function __do() {
    var wE = workspaceOf("adw-ws")(agents)(flags)();
    if (wE instanceof Left) {
      return unit;
    }
    if (wE instanceof Right) {
      var v = givenOrNothing(valueOf("--path")("")(flags));
      if (v instanceof Nothing) {
        return refuseWith("adw-ws")("no --path <document in the repository>")();
      }
      if (v instanceof Just) {
        var rE = readRelationships(agents)(wE.value0.id)();
        if (rE instanceof Left) {
          return refuseWith("adw-ws")(rE.value0)();
        }
        if (rE instanceof Right) {
          var sE = stampFile({
            repo: valueOf("--repo")(".")(flags),
            path: v.value0,
            id: wE.value0.id,
            related: rE.value0.parents
          })();
          if (sE instanceof Left) {
            return refuseWith("adw-ws")(sE.value0)();
          }
          if (sE instanceof Right) {
            var kept = recordArtifact(agents)(wE.value0.id)(v.value0)(sE.value0.kind)(sE.value0.origin)();
            if (kept instanceof Left) {
              return refuseWith("adw-ws")(kept.value0)();
            }
            if (kept instanceof Right) {
              (function() {
                var v1 = givenOrNothing(valueOf("--issue")("")(flags));
                if (v1 instanceof Just) {
                  var freshE = readWorkspace(agents)(wE.value0.id)();
                  (function() {
                    if (freshE instanceof Right) {
                      return writeAtomic(workspaceFile(agents)(wE.value0.id))(encodeWorkspace({
                        id: freshE.value0.id,
                        createdAt: freshE.value0.createdAt,
                        createdAtMs: freshE.value0.createdAtMs,
                        description: freshE.value0.description,
                        repository: freshE.value0.repository,
                        issues: nub15(append117(freshE.value0.issues)([v1.value0]))
                      }))();
                    }
                    if (freshE instanceof Left) {
                      return unit;
                    }
                    throw new Error("Failed pattern match at ADW.Workspace.CLI (line 235, column 30 - line 237, column 46): " + [freshE.constructor.name]);
                  })();
                  return unit;
                }
                if (v1 instanceof Nothing) {
                  return unit;
                }
                throw new Error("Failed pattern match at ADW.Workspace.CLI (line 232, column 21 - line 239, column 43): " + [v1.constructor.name]);
              })();
              log10(function() {
                if (sE.value0.changed) {
                  return "stamped ";
                }
                return "already marked, nothing to add: ";
              }() + (v.value0 + (" (" + (sE.value0.kind + ("): " + (function() {
                if (sE.value0.origin) {
                  return "this workspace is its origin (`adw_id: " + (wE.value0.id + "`)");
                }
                return "another workspace is its origin: this one is among its `related_adws`";
              }() + function() {
                var $44 = length(rE.value0.parents) > 0;
                if ($44) {
                  return "; among its related workspaces: " + joinWith(", ")(rE.value0.parents);
                }
                return "";
              }()))))))();
              log10("it is a document of the workspace " + (wE.value0.id + ("; the trailer of its commits: ADW-ID: " + wE.value0.id)))();
              return setExitCode(0)();
            }
            throw new Error("Failed pattern match at ADW.Workspace.CLI (line 229, column 17 - line 246, column 34): " + [kept.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Workspace.CLI (line 225, column 13 - line 246, column 34): " + [sE.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Workspace.CLI (line 221, column 9 - line 246, column 34): " + [rE.constructor.name]);
      }
      throw new Error("Failed pattern match at ADW.Workspace.CLI (line 217, column 16 - line 246, column 34): " + [v.constructor.name]);
    }
    throw new Error("Failed pattern match at ADW.Workspace.CLI (line 215, column 3 - line 246, column 34): " + [wE.constructor.name]);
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
    var $51 = $$null(xs);
    if ($51) {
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
          var $56 = on2("--json")(flags);
          if ($56) {
            return log10(stringify2(enc([{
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
              v: jArr(map41(jStr)(wE.value0.issues))
            }, {
              k: "parents",
              v: jArr(map41(jStr)(rE.value0.parents))
            }, {
              k: "children",
              v: jArr(map41(jStr)(rE.value0.children))
            }, {
              k: "related",
              v: jArr(map41(jStr)(rE.value0.related))
            }, {
              k: "artifacts",
              v: jArr(map41(encodeArtifact)(rE.value0.artifacts))
            }, {
              k: "runs",
              v: jArr(map41(function(x) {
                return jStr(x.id);
              })(runsE.value0))
            }])))();
          }
          log10("the workspace " + (wE.value0.id + (" (created " + (wE.value0.createdAt + ("): " + wE.value0.description)))))();
          log10("repository: " + function() {
            var $57 = wE.value0.repository === "";
            if ($57) {
              return "(not said)";
            }
            return wE.value0.repository;
          }())();
          log10("known issues: " + said(wE.value0.issues))();
          log10("parents: " + (said(rE.value0.parents) + ("; children: " + (said(rE.value0.children) + ("; related: " + said(rE.value0.related))))))();
          log10("documents: " + said(map41(saidArtifact)(rE.value0.artifacts)))();
          log10("runs, by the time they were made: " + said(map41(function(x) {
            return x.id + (" (" + (x.createdAt + ")"));
          })(runsE.value0)))();
          return log10("the trailer of its commits: ADW-ID: " + wE.value0.id)();
        })();
        return setExitCode(0)();
      }
      if (rE instanceof Left) {
        return refuseWith("adw-ws")(rE.value0)();
      }
      if (runsE instanceof Left) {
        return refuseWith("adw-ws")(runsE.value0)();
      }
      throw new Error("Failed pattern match at ADW.Workspace.CLI (line 110, column 7 - line 139, column 47): " + [rE.constructor.name, runsE.constructor.name]);
    }
    throw new Error("Failed pattern match at ADW.Workspace.CLI (line 105, column 3 - line 139, column 47): " + [wE.constructor.name]);
  };
};
var registerArtifact = function(agents) {
  return function(id) {
    return function(path) {
      return function(kindGiven) {
        return recordArtifact(agents)(id)(path)(kindGiven)(false);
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
            var $66 = artifact !== "";
            if ($66) {
              return registerArtifact(agents)(wE.value0.id)(artifact)(valueOf("--kind")("")(flags))();
            }
            var $67 = parent !== "";
            if ($67) {
              return linkParent(agents)(wE.value0.id)(parent)();
            }
            var $68 = child !== "";
            if ($68) {
              return linkParent(agents)(child)(wE.value0.id)();
            }
            return linkRelated(agents)(wE.value0.id)(related)();
          }();
          if (outE instanceof Left) {
            return refuseWith("adw-ws")(outE.value0)();
          }
          if (outE instanceof Right) {
            log10(function() {
              var $71 = artifact !== "";
              if ($71) {
                return "the document " + (artifact + (" is an artifact of the workspace " + (wE.value0.id + (" (" + (kindOfPath(artifact) + ")")))));
              }
              var $72 = parent !== "";
              if ($72) {
                return "the workspace " + (parent + (" drives the workspace " + wE.value0.id));
              }
              var $73 = child !== "";
              if ($73) {
                return "the workspace " + (wE.value0.id + (" drives the workspace " + child));
              }
              return "the workspaces " + (wE.value0.id + (" and " + (related + " are related")));
            }())();
            return setExitCode(0)();
          }
          throw new Error("Failed pattern match at ADW.Workspace.CLI (line 188, column 15 - line 197, column 32): " + [outE.constructor.name]);
        }
        throw new Error("Failed pattern match at ADW.Workspace.CLI (line 181, column 11 - line 197, column 32): " + [wE.constructor.name]);
      };
    }
  }
  throw new Error("Failed pattern match at ADW.Workspace.CLI (line 175, column 3 - line 197, column 32): " + [v.constructor.name]);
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
        log10("the workspace " + (rE.value0.id + (" is created (" + (rE.value0.createdAt + ("): " + rE.value0.description)))))();
        log10("its files: " + (agents + ("/" + (rE.value0.id + "/ (workspace.json, relationships.json, runs/)"))))();
        log10("to work in it: `run new --id " + (rE.value0.id + ("`, then `task \u2026 --id " + (rE.value0.id + ("`; the trailer of its commits: ADW-ID: " + rE.value0.id)))))();
        return setExitCode(0)();
      }
      throw new Error("Failed pattern match at ADW.Workspace.CLI (line 90, column 7 - line 96, column 24): " + [rE.constructor.name]);
    };
  }
  throw new Error("Failed pattern match at ADW.Workspace.CLI (line 78, column 1 - line 78, column 37): " + [flags.constructor.name]);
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
        log10("the run " + (rE.value0.id + (" of the workspace " + (wE.value0.id + (" is made (" + (rE.value0.createdAt + "): it starts fresh"))))))();
        log10("to work in it: `task \u2026 --id " + (wE.value0.id + (" --run " + (rE.value0.id + "` (or no --run: the latest run is taken)"))))();
        return setExitCode(0)();
      }
      throw new Error("Failed pattern match at ADW.Workspace.CLI (line 269, column 7 - line 274, column 24): " + [rE.constructor.name]);
    }
    throw new Error("Failed pattern match at ADW.Workspace.CLI (line 265, column 3 - line 274, column 24): " + [wE.constructor.name]);
  };
};
var runCommand = function(words$prime) {
  var v = uncons(words$prime);
  if (v instanceof Nothing) {
    return refuseWith("adw-run")("no run command");
  }
  if (v instanceof Just) {
    var v1 = parse2(["--agents-dir", "--id", "--run", "--description"])(v.value0.tail);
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
    throw new Error("Failed pattern match at ADW.Workspace.CLI (line 253, column 26 - line 258, column 78): " + [v1.constructor.name]);
  }
  throw new Error("Failed pattern match at ADW.Workspace.CLI (line 251, column 21 - line 258, column 78): " + [v.constructor.name]);
};
var addIssue = function(flags) {
  var issueText = valueOf("--issue")("")(flags);
  var agents = valueOf("--agents-dir")("agents")(flags);
  return function __do() {
    (function() {
      var $96 = issueText === "";
      if ($96) {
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
        issues: nub15(append117(wE.value0.issues)([issueText]))
      }))();
      log10("the workspace " + (wE.value0.id + (" knows the issue " + issueText)))();
      return setExitCode(0)();
    }
    throw new Error("Failed pattern match at ADW.Workspace.CLI (line 153, column 3 - line 159, column 20): " + [wE.constructor.name]);
  };
};
var ws = function(words$prime) {
  var v = uncons(words$prime);
  if (v instanceof Nothing) {
    return refuseWith("adw-ws")("no ws command");
  }
  if (v instanceof Just) {
    var v1 = parse2(["--agents-dir", "--id", "--description", "--repository", "--issue", "--parent", "--child", "--related", "--artifact", "--kind", "--path", "--repo"])(v.value0.tail);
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
      if (v.value0.head === "stamp") {
        return stampDocument(v1.value0);
      }
      return refuseWith("adw-ws")("unknown ws command `" + (v.value0.head + "`"));
    }
    throw new Error("Failed pattern match at ADW.Workspace.CLI (line 68, column 26 - line 76, column 76): " + [v1.constructor.name]);
  }
  throw new Error("Failed pattern match at ADW.Workspace.CLI (line 66, column 13 - line 76, column 76): " + [v.constructor.name]);
};

// output/ADW.Gate.CLI/index.js
var bind26 = /* @__PURE__ */ bind(bindEither);
var show30 = /* @__PURE__ */ show(showInt);
var pure26 = /* @__PURE__ */ pure(applicativeEffect);
var append118 = /* @__PURE__ */ append(semigroupArray);
var map42 = /* @__PURE__ */ map(functorArray);
var identity15 = /* @__PURE__ */ identity(categoryFn);
var eq6 = /* @__PURE__ */ eq(eqMode);
var elem26 = /* @__PURE__ */ elem2(eqString);
var error15 = /* @__PURE__ */ error2(monadEffectEffect);
var $$void3 = /* @__PURE__ */ $$void(functorEffect);
var log11 = /* @__PURE__ */ log3(monadEffectEffect);
var show114 = /* @__PURE__ */ show(showNumber);
var map117 = /* @__PURE__ */ map(functorEffect);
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
var LedgerOf = /* @__PURE__ */ function() {
  function LedgerOf(value0) {
    this.value0 = value0;
  }
  LedgerOf.create = function(value0) {
    return new LedgerOf(value0);
  };
  return LedgerOf;
}();
var FlowOf = /* @__PURE__ */ function() {
  function FlowOf(value0) {
    this.value0 = value0;
  }
  FlowOf.create = function(value0) {
    return new FlowOf(value0);
  };
  return FlowOf;
}();
var TriggerOf = /* @__PURE__ */ function() {
  function TriggerOf(value0) {
    this.value0 = value0;
  }
  TriggerOf.create = function(value0) {
    return new TriggerOf(value0);
  };
  return TriggerOf;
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
    var v = bind26(bind26(parse(text))(decObj("the usage file")))(decStr(key));
    if (v instanceof Right) {
      return v.value0;
    }
    if (v instanceof Left) {
      return "";
    }
    throw new Error("Failed pattern match at ADW.Gate.CLI (line 225, column 22 - line 227, column 15): " + [v.constructor.name]);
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
      throw new Error("Failed pattern match at ADW.Gate.CLI (line 245, column 19 - line 247, column 17): " + [result.constructor.name]);
    };
    var v = bind26(parse(text))(decObj("the usage file"));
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
    throw new Error("Failed pattern match at ADW.Gate.CLI (line 232, column 26 - line 243, column 26): " + [v.constructor.name]);
  };
};
var usageCredits = function(text) {
  var v = bind26(bind26(parse(text))(decObj("the usage file")))(decNum("credits"));
  if (v instanceof Right && v.value0 >= 0) {
    return v.value0;
  }
  return unknownCredits;
};
var usage4 = /* @__PURE__ */ function() {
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
                  throw new Error("Failed pattern match at ADW.Gate.CLI (line 163, column 25 - line 165, column 60): " + [v.constructor.name]);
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
              throw new Error("Failed pattern match at ADW.Gate.CLI (line 151, column 14 - line 154, column 48): " + [receipt.constructor.name, logFile.constructor.name]);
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
            throw new Error("Failed pattern match at ADW.Gate.CLI (line 150, column 63 - line 161, column 64): " + [v.constructor.name]);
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
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 373, column 1 - line 373, column 27): " + [v.constructor.name]);
};
var leaseLine = function(seen) {
  return "the lease: " + function() {
    if (seen.checked.lease instanceof Nothing) {
      return "no owner ever took it";
    }
    if (seen.checked.lease instanceof Just) {
      return "pid " + (show30(seen.checked.lease.value0.owner) + (", generation " + (show30(seen.checked.lease.value0.gen) + (" (" + (function() {
        if (seen.leaseOwnerAlive) {
          return "alive";
        }
        return "dead";
      }() + ")")))));
    }
    throw new Error("Failed pattern match at ADW.Gate.CLI (line 282, column 35 - line 284, column 137): " + [seen.checked.lease.constructor.name]);
  }();
};
var look = function(ctx) {
  return function(reconcile) {
    return function(kind) {
      return function(checked) {
        return function __do() {
          var seenE = observe2(ctx)(reconcile)(checked)();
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
                said: append118([leaseLine(seenE.value0)])(map42(function(s) {
                  return "next: " + s;
                })(sayPlan(checked.position)(seenE.value0.plan)))
              },
              position: new Just(checked.position)
            };
          }
          throw new Error("Failed pattern match at ADW.Gate.CLI (line 268, column 3 - line 279, column 8): " + [seenE.constructor.name]);
        };
      };
    };
  };
};
var jsonOf4 = function(args) {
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
          v: jArr(map42(jStr)(out.said))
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
            throw new Error("Failed pattern match at ADW.Gate.CLI (line 410, column 25 - line 412, column 35): " + [position.constructor.name]);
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
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 341, column 16 - line 343, column 19): " + [p.held.constructor.name]);
};
var ownStage = function(ctx) {
  return function(mode) {
    return function(reconcile) {
      return function(checked) {
        return function __do() {
          var facts = factsOf(ctx)(checked.position)();
          var v = plan2({
            reconcile
          })(checked.position)(facts);
          if (v instanceof Finished) {
            return {
              out: over2(v.value0)(0)([]),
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
                var v1 = plan2({
                  reconcile
                })(openedE.value0)(now);
                if (v1 instanceof Finished) {
                  var released = emit(ctx)(openedE.value0)("lease-released")(identity15)();
                  if (released instanceof Left) {
                    return {
                      out: internal(released.value0),
                      position: new Just(openedE.value0)
                    };
                  }
                  if (released instanceof Right) {
                    return {
                      out: over2(v1.value0)(0)(["the stage was finished by another owner while this one waited"]),
                      position: new Just(openedE.value0)
                    };
                  }
                  throw new Error("Failed pattern match at ADW.Gate.CLI (line 323, column 23 - line 329, column 30): " + [released.constructor.name]);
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
                    throw new Error("Failed pattern match at ADW.Gate.CLI (line 335, column 37 - line 337, column 45): " + [finalE.constructor.name]);
                  }()
                };
              }
              throw new Error("Failed pattern match at ADW.Gate.CLI (line 315, column 15 - line 338, column 26): " + [openedE.constructor.name]);
            }
            throw new Error("Failed pattern match at ADW.Gate.CLI (line 311, column 11 - line 338, column 26): " + [freshE.constructor.name]);
          }
          throw new Error("Failed pattern match at ADW.Gate.CLI (line 304, column 7 - line 338, column 26): " + [takenE.constructor.name]);
        };
      };
    };
  };
};
var own = function(ctx) {
  return function(mode) {
    return function(reconcile) {
      return function(checked) {
        var $104 = eq6(mode)(Start.value) && checked.position.run !== "";
        if ($104) {
          return pure26({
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
    throw new Error("Failed pattern match at ADW.Gate.CLI (line 257, column 3 - line 262, column 52): " + [checkedE.constructor.name]);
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
            if (v instanceof Just && !elem26(v.value0.head)(flags)) {
              return k(v.value0.head)(v.value0.tail);
            }
            return new Left(flag + " needs a value");
          };
        };
      };
      var v = uncons(words$prime);
      if (v instanceof Nothing) {
        var $114 = a.id === "";
        if ($114) {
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
      throw new Error("Failed pattern match at ADW.Gate.CLI (line 132, column 26 - line 143, column 57): " + [v.constructor.name]);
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
    if (v.value0.head === "ledger") {
      return new Right(new LedgerOf(v.value0.tail));
    }
    if (v.value0.head === "flow") {
      return new Right(new FlowOf(v.value0.tail));
    }
    if (v.value0.head === "trigger") {
      return new Right(new TriggerOf(v.value0.tail));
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
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 110, column 23 - line 126, column 56): " + [v.constructor.name]);
};
var child = function(c) {
  var v = uncons(c.command);
  if (v instanceof Nothing) {
    return function __do() {
      error15("adw-gate child: no command after `--`")();
      return setExitCode(2)();
    };
  }
  if (v instanceof Just) {
    return function __do() {
      var hooked = getEnv("ADW_TEST_HOOKS")();
      var delay = getEnv("ADW_TEST_CHILD_DELAY_MS")();
      (function() {
        var v1 = fromString2(fromMaybe("")(delay));
        if (hooked instanceof Just && (hooked.value0 === "1" && (v1 instanceof Just && v1.value0 > 0))) {
          return $$void3(sleepMs(v1.value0))();
        }
        return unit;
      })();
      var startedAt = nowMs();
      var pid = thisPid();
      (function() {
        if (c.pidFile instanceof Just) {
          return writeAtomic(c.pidFile.value0)(show30(pid))();
        }
        if (c.pidFile instanceof Nothing) {
          return unit;
        }
        throw new Error("Failed pattern match at ADW.Gate.CLI (line 187, column 5 - line 189, column 27): " + [c.pidFile.constructor.name]);
      })();
      (function() {
        if (c.usageFile instanceof Just) {
          return putEnv("ADW_TASK_USAGE")(c.usageFile.value0)();
        }
        if (c.usageFile instanceof Nothing) {
          return unit;
        }
        throw new Error("Failed pattern match at ADW.Gate.CLI (line 190, column 5 - line 192, column 27): " + [c.usageFile.constructor.name]);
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
            model: "",
            stopped: ""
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
            model: usageText("model")(text),
            stopped: usageText("stopped")(text)
          });
        }
        throw new Error("Failed pattern match at ADW.Gate.CLI (line 196, column 20 - line 211, column 12): " + [c.usageFile.constructor.name]);
      }();
      writeAtomic(c.receipt)(receiptText)();
      return setExitCode(function() {
        var $136 = code < 0;
        if ($136) {
          return 1;
        }
        return code;
      }())();
    };
  }
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 172, column 11 - line 213, column 47): " + [v.constructor.name]);
};
var attemptLine = function(n) {
  return "attempt " + show30(n);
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
        throw new Error("Failed pattern match at ADW.Gate.CLI (line 387, column 16 - line 389, column 30): " + [v.value0.lastOutcome.constructor.name]);
      }
      if (v.value0.pending instanceof Just) {
        if (v.value0.pending.value0.ended instanceof Just) {
          return v.value0.pending.value0.command + (" ended with exit code " + show30(v.value0.pending.value0.ended.value0.exitCode));
        }
        if (v.value0.pending.value0.ended instanceof Nothing) {
          return v.value0.pending.value0.command + (" open (" + (attemptLine(v.value0.pending.value0.attempt) + ")"));
        }
        throw new Error("Failed pattern match at ADW.Gate.CLI (line 390, column 18 - line 392, column 78): " + [v.value0.pending.value0.ended.constructor.name]);
      }
      throw new Error("Failed pattern match at ADW.Gate.CLI (line 386, column 14 - line 392, column 78): " + [v.value0.pending.constructor.name]);
    }();
    return ["the stage as the journal stands it: generation " + (show30(v.value0.gen) + (", journal seq " + (show30(v.value0.seq) + (", " + (show30(v.value0.attempts) + (" attempt(s): " + commands))))))];
  }
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 379, column 1 - line 379, column 48): " + [v.constructor.name]);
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
            return log11(stringify2(jsonOf4(args)(elapsed)(out)(position)))();
          }
          return log11(joinLines(append118(["adw-gate (RFC-056 phase 2, policy " + (policy.version + (') \u2014 the stage "gate" of run ' + (args.id + (", workspace " + p.dir)))), "mode: " + (modeName(args.mode) + "; owner of this invocation: the process that wrote the journal")])(append118(map42(function(s) {
            return "- " + s;
          })(out.said))(append118(positionLines(position))(["exit " + (show30(out.code) + (" (" + (out.kind + ("); launches by this invocation: " + (show30(out.launches) + ("; this invocation took " + (show114(elapsed) + " ms")))))))])))))();
        };
      };
    };
  };
};
var main = function __do() {
  var started = nowMs();
  var words$prime = map117(drop(2))(argv)();
  var v = parseCommand(words$prime);
  if (v instanceof Left) {
    error15("adw-gate: " + v.value0)();
    error15(usage4)();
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
  if (v instanceof Right && v.value0 instanceof LedgerOf) {
    return ledger(v.value0.value0)();
  }
  if (v instanceof Right && v.value0 instanceof FlowOf) {
    return flow(v.value0.value0)();
  }
  if (v instanceof Right && v.value0 instanceof TriggerOf) {
    return trigger(v.value0.value0)();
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
  if (v instanceof Right && (v.value0 instanceof Run && !safeName(v.value0.value0.id))) {
    error15("adw-gate: `" + (v.value0.value0.id + "` is not a name a workspace can have: no slash, no `..`, never empty"))();
    return setExitCode(2)();
  }
  if (v instanceof Right && v.value0 instanceof Run) {
    var r = run5(v.value0.value0)();
    tell(v.value0.value0)(started)(r.out)(r.position)();
    return setExitCode(r.out.code)();
  }
  throw new Error("Failed pattern match at ADW.Gate.CLI (line 80, column 3 - line 102, column 29): " + [v.constructor.name]);
};

// entry-stage.js
main();
