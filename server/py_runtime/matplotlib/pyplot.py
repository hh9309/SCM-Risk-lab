import json
import sys
import numpy as _np

_FIGURES = []
_CURRENT_FIG = None


class _Axis:
    def __init__(self):
        self.title_text = ""
        self.xlabel_text = ""
        self.ylabel_text = ""
        self.series = []
        self.vlines = []
        self.has_legend = False

    def set_title(self, text, **_kwargs):
        self.title_text = str(text)

    def set_xlabel(self, text, **_kwargs):
        self.xlabel_text = str(text)

    def set_ylabel(self, text, **_kwargs):
        self.ylabel_text = str(text)

    def grid(self, *_args, **_kwargs):
        pass

    def legend(self, *_args, **_kwargs):
        self.has_legend = True

    def plot(self, x, y=None, label=None, color=None, linestyle=None, **_kwargs):
        if y is None:
            y_list = _to_list(x)
            x_list = list(range(len(y_list)))
        else:
            x_list = _to_list(x)
            y_list = _to_list(y)
        self.series.append({
            "type": "line",
            "x": x_list,
            "y": y_list,
            "label": str(label) if label is not None else f"Series {len(self.series) + 1}",
            "color": color or "#1E3A5F",
            "dashed": linestyle in ("--", ":", "-."),
        })

    def bar(self, x, height, label=None, color=None, **_kwargs):
        x_raw = x.tolist() if hasattr(x, "tolist") else list(x)
        h_list = _to_list(height)
        self.series.append({
            "type": "bar",
            "labels": [str(v) for v in x_raw],
            "values": h_list,
            "label": str(label) if label is not None else "Value",
            "color": color or "#1E3A5F",
        })

    def hist(self, data, bins=16, label=None, color=None, **_kwargs):
        counts, edges = _np.histogram(data, bins=int(bins))
        self.series.append({
            "type": "hist",
            "counts": _to_list(counts),
            "edges": _to_list(edges),
            "label": str(label) if label is not None else "Frequency",
            "color": color or "#1E3A5F",
        })

    def axvline(self, x, label=None, color=None, linestyle="--", **_kwargs):
        self.vlines.append({
            "x": float(x),
            "label": str(label) if label is not None else "",
            "color": color or "#B45309",
            "dashed": linestyle in ("--", ":", "-."),
        })


class _Figure:
    def __init__(self):
        self.ax = _Axis()

    def to_dict(self):
        return {
            "title": self.ax.title_text,
            "xlabel": self.ax.xlabel_text,
            "ylabel": self.ax.ylabel_text,
            "series": self.ax.series,
            "vlines": self.ax.vlines,
            "hasLegend": self.ax.has_legend,
        }


def _to_list(obj):
    if hasattr(obj, "tolist"):
        return [float(v) for v in obj.tolist()]
    return [float(v) for v in obj]


def _ensure_fig():
    global _CURRENT_FIG
    if _CURRENT_FIG is None:
        _CURRENT_FIG = _Figure()
        _FIGURES.append(_CURRENT_FIG)
    return _CURRENT_FIG


def figure(*_args, **_kwargs):
    global _CURRENT_FIG
    _CURRENT_FIG = _Figure()
    _FIGURES.append(_CURRENT_FIG)
    return _CURRENT_FIG


def subplots(*_args, **_kwargs):
    fig = figure()
    return fig, fig.ax


def plot(*args, **kwargs):
    return _ensure_fig().ax.plot(*args, **kwargs)


def bar(*args, **kwargs):
    return _ensure_fig().ax.bar(*args, **kwargs)


def hist(*args, **kwargs):
    return _ensure_fig().ax.hist(*args, **kwargs)


def axvline(*args, **kwargs):
    return _ensure_fig().ax.axvline(*args, **kwargs)


def title(text, **kwargs):
    return _ensure_fig().ax.set_title(text, **kwargs)


def xlabel(text, **kwargs):
    return _ensure_fig().ax.set_xlabel(text, **kwargs)


def ylabel(text, **kwargs):
    return _ensure_fig().ax.set_ylabel(text, **kwargs)


def legend(*args, **kwargs):
    return _ensure_fig().ax.legend(*args, **kwargs)


def grid(*args, **kwargs):
    return _ensure_fig().ax.grid(*args, **kwargs)


def tight_layout(*_args, **_kwargs):
    pass


def savefig(*_args, **_kwargs):
    pass


def show(*_args, **_kwargs):
    pass


def _flush_figures():
    if _FIGURES:
        payload = [f.to_dict() for f in _FIGURES if f.ax.series or f.ax.vlines]
        if payload:
            sys.stdout.write("\n__MPL_FIGURES_JSON__:" + json.dumps(payload, ensure_ascii=False) + "\n")
