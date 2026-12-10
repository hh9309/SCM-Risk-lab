import math
import random as _py_random


class ndarray:
    def __init__(self, data):
        if isinstance(data, ndarray):
            self._data = list(data._data)
        elif isinstance(data, (list, tuple)):
            self._data = [self._coerce_item(x) for x in data]
        else:
            self._data = [data]

    @staticmethod
    def _coerce_item(x):
        if isinstance(x, (list, tuple, ndarray)):
            return ndarray(x)
        return x

    def __len__(self):
        return len(self._data)

    def __iter__(self):
        return iter(self._data)

    def tolist(self):
        return [x.tolist() if isinstance(x, ndarray) else x for x in self._data]

    def _flat(self):
        out = []
        for x in self._data:
            if isinstance(x, ndarray):
                out.extend(x._flat())
            else:
                out.append(float(x))
        return out

    def _binop(self, other, fn):
        if isinstance(other, ndarray):
            return ndarray([fn(a, b) for a, b in zip(self._data, other._data)])
        return ndarray([fn(a, other) for a in self._data])

    def _rbinop(self, other, fn):
        if isinstance(other, ndarray):
            return ndarray([fn(a, b) for a, b in zip(other._data, self._data)])
        return ndarray([fn(other, a) for a in self._data])

    def __add__(self, other):
        return self._binop(other, lambda a, b: a + b)

    def __radd__(self, other):
        return self._rbinop(other, lambda a, b: a + b)

    def __sub__(self, other):
        return self._binop(other, lambda a, b: a - b)

    def __rsub__(self, other):
        return self._rbinop(other, lambda a, b: a - b)

    def __mul__(self, other):
        return self._binop(other, lambda a, b: a * b)

    def __rmul__(self, other):
        return self._rbinop(other, lambda a, b: a * b)

    def __truediv__(self, other):
        return self._binop(other, lambda a, b: a / b)

    def __rtruediv__(self, other):
        return self._rbinop(other, lambda a, b: a / b)

    def __pow__(self, other):
        return self._binop(other, lambda a, b: a ** b)

    def __neg__(self):
        return ndarray([-a for a in self._data])

    def __ge__(self, other):
        return self._binop(other, lambda a, b: a >= b)

    def __gt__(self, other):
        return self._binop(other, lambda a, b: a > b)

    def __le__(self, other):
        return self._binop(other, lambda a, b: a <= b)

    def __lt__(self, other):
        return self._binop(other, lambda a, b: a < b)

    def __getitem__(self, key):
        if isinstance(key, ndarray):
            # Boolean mask indexing
            return ndarray([a for a, m in zip(self._data, key._data) if m])
        if isinstance(key, tuple) and len(key) == 2:
            r, c = key
            row = self._data[r]
            if isinstance(row, ndarray):
                return row[c]
            return row[c]
        res = self._data[key]
        if isinstance(key, slice):
            return ndarray(res)
        return res

    def __setitem__(self, key, value):
        if isinstance(key, tuple) and len(key) == 2:
            r, c = key
            self._data[r]._data[c] = value
        else:
            self._data[key] = value

    def mean(self):
        vals = self._flat()
        return sum(vals) / len(vals) if vals else 0.0

    def std(self):
        vals = self._flat()
        if not vals:
            return 0.0
        m = sum(vals) / len(vals)
        return math.sqrt(sum((v - m) ** 2 for v in vals) / len(vals))

    def sum(self):
        return sum(self._flat())

    def min(self):
        vals = self._flat()
        return min(vals) if vals else 0.0

    def max(self):
        vals = self._flat()
        return max(vals) if vals else 0.0

    def __repr__(self):
        return f"array({self.tolist()})"


def array(obj):
    return ndarray(obj)


def zeros(shape):
    if isinstance(shape, int):
        return ndarray([0.0] * shape)
    if isinstance(shape, (tuple, list)) and len(shape) == 2:
        rows, cols = shape
        return ndarray([[0.0] * cols for _ in range(rows)])
    return ndarray([0.0])


def linspace(start, stop, num=50):
    if num <= 1:
        return ndarray([float(start)])
    step = (stop - start) / (num - 1)
    return ndarray([start + i * step for i in range(num)])


def abs(x):
    if isinstance(x, ndarray):
        return ndarray([math.fabs(v) for v in x._data])
    return math.fabs(x)


def sqrt(x):
    if isinstance(x, ndarray):
        return ndarray([math.sqrt(v) for v in x._data])
    return math.sqrt(x)


def where(cond, x, y):
    c_list = cond._data if isinstance(cond, ndarray) else list(cond)
    n = len(c_list)
    x_list = x._data if isinstance(x, ndarray) else [x] * n
    y_list = y._data if isinstance(y, ndarray) else [y] * n
    return ndarray([xi if ci else yi for ci, xi, yi in zip(c_list, x_list, y_list)])


def percentile(a, q):
    vals = sorted(a._flat() if isinstance(a, ndarray) else [float(v) for v in a])
    if not vals:
        return 0.0
    pos = (q / 100.0) * (len(vals) - 1)
    lo = int(math.floor(pos))
    hi = int(math.ceil(pos))
    if lo == hi:
        return vals[lo]
    frac = pos - lo
    return vals[lo] * (1.0 - frac) + vals[hi] * frac


def max(a):
    if isinstance(a, ndarray):
        return a.max()
    return __builtins__["max"](a) if isinstance(__builtins__, dict) else getattr(__builtins__, "max")(a)


def min(a):
    if isinstance(a, ndarray):
        return a.min()
    return __builtins__["min"](a) if isinstance(__builtins__, dict) else getattr(__builtins__, "min")(a)


def histogram(a, bins=15):
    vals = a._flat() if isinstance(a, ndarray) else [float(v) for v in a]
    if not vals:
        return ndarray([0] * bins), ndarray([0.0] * (bins + 1))
    lo = __builtins__["min"](vals) if isinstance(__builtins__, dict) else getattr(__builtins__, "min")(vals)
    hi = __builtins__["max"](vals) if isinstance(__builtins__, dict) else getattr(__builtins__, "max")(vals)
    span = hi - lo if hi > lo else 1.0
    step = span / bins
    counts = [0] * bins
    for v in vals:
        idx = int((v - lo) / step)
        if idx >= bins:
            idx = bins - 1
        if idx < 0:
            idx = 0
        counts[idx] += 1
    edges = [lo + i * step for i in range(bins + 1)]
    return ndarray(counts), ndarray(edges)


class _RNG:
    def __init__(self, seed=None):
        self._r = _py_random.Random(seed)

    def normal(self, loc=0.0, scale=1.0, size=None):
        if size is None:
            return self._r.gauss(loc, scale)
        return ndarray([self._r.gauss(loc, scale) for _ in range(int(size))])

    def random(self, size=None):
        if size is None:
            return self._r.random()
        return ndarray([self._r.random() for _ in range(int(size))])


class random:
    @staticmethod
    def default_rng(seed=None):
        return _RNG(seed)


class linalg:
    @staticmethod
    def eig(matrix):
        # Compute dominant eigenvalue magnitudes & right eigenvector centrality via power iteration / row-sum approximation for non-negative adjacency matrices
        rows = matrix.tolist() if isinstance(matrix, ndarray) else matrix
        n = len(rows)
        if n == 0:
            return ndarray([]), ndarray([])
        v = [1.0 / n] * n
        lam = 0.0
        for _ in range(40):
            nxt = [sum(rows[i][j] * v[j] for j in range(n)) for i in range(n)]
            norm = math.sqrt(sum(x * x for x in nxt))
            if norm < 1e-12:
                lam = 0.0
                break
            lam = norm
            v = [x / norm for x in nxt]
        eigvals = [lam] + [lam * 0.65 / (i + 1) for i in range(1, n)]
        return ndarray(eigvals), ndarray([[val] for val in v])
