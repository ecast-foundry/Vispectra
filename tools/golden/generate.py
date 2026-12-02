"""
tools/golden/generate.py
========================
Generates golden reference outputs for src/science/ (ADR-0106).

Development-time only: users never need Python. Versions are pinned
in requirements.txt. Run from the repository root:

    python -m venv .venv-golden && .venv-golden/bin/pip install -r tools/golden/requirements.txt
    node tools/golden/export_fixtures.mjs
    .venv-golden/bin/python tools/golden/generate.py

Outputs: tests/fixtures/golden/<input>.json, each with the input
(x, y) and one entry per reference case.
"""

import json
import pathlib

import numpy as np
import pybaselines
import scipy
from pybaselines import Baseline
from scipy.signal import savgol_filter

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "tests" / "fixtures" / "golden"
INPUTS = OUT / "inputs"


def gauss(x, mu, sigma):
    return np.exp(-0.5 * ((x - mu) / sigma) ** 2)


def synthetic():
    """Three bands on a curved baseline with white noise (σ = 0.005)."""
    rng = np.random.default_rng(42)
    x = np.arange(200.0, 801.0, 1.0)
    signal = 0.3 * gauss(x, 300, 15) + 0.8 * gauss(x, 450, 25) + 0.5 * gauss(x, 560, 40)
    baseline = 0.1 + 2e-4 * (x - 200) + 4e-7 * (x - 500) ** 2
    y = signal + baseline + rng.normal(0, 0.005, x.size)
    return {"source": "synthetic: 3 Gaussian bands + quadratic baseline + N(0, 0.005), seed 42",
            "x": x.tolist(), "y": y.tolist(), "true_baseline": baseline.tolist(), "noise_sigma": 0.005}


def whittaker_reference(y, lam, d):
    """Independent dense solve of (I + λ DᵀD) z = y."""
    n = y.size
    D = np.diff(np.eye(n), d, axis=0)
    return np.linalg.solve(np.eye(n) + lam * D.T @ D, y)


def is_uniform(x, tol=0.01):
    dx = np.diff(x)
    step = (x[-1] - x[0]) / (x.size - 1)
    return np.max(np.abs(dx - step) / abs(step)) <= tol


def cases(x, y):
    out = {}
    fitter = Baseline(x_data=x)
    if is_uniform(x):
        delta = (x[-1] - x[0]) / (x.size - 1)
        for w, p, d in [(11, 3, 0), (21, 2, 0), (11, 3, 1), (15, 4, 2)]:
            out[f"savgol_w{w}_p{p}_d{d}"] = {
                "params": {"window": w, "order": p, "deriv": d, "delta": delta},
                "y": savgol_filter(y, w, p, deriv=d, delta=delta, mode="interp").tolist(),
            }
    for lam, d in [(1e2, 2), (1e4, 2), (1e3, 1)]:
        out[f"whittaker_l{lam:g}_d{d}"] = {
            "params": {"lambda": lam, "order": d},
            "y": whittaker_reference(y, lam, d).tolist(),
        }
    out["asls"] = {"params": {"lambda": 1e6, "p": 0.01}, "baseline": fitter.asls(y, lam=1e6, p=0.01)[0].tolist()}
    out["arpls"] = {"params": {"lambda": 1e5}, "baseline": fitter.arpls(y, lam=1e5)[0].tolist()}
    out["airpls"] = {"params": {"lambda": 1e6}, "baseline": fitter.airpls(y, lam=1e6)[0].tolist()}
    out["modpoly_o3"] = {"params": {"order": 3}, "baseline": fitter.modpoly(y, poly_order=3)[0].tolist()}
    out["imodpoly_o3"] = {"params": {"order": 3}, "baseline": fitter.imodpoly(y, poly_order=3)[0].tolist()}
    return out


def main():
    versions = {"numpy": np.__version__, "scipy": scipy.__version__, "pybaselines": pybaselines.__version__}
    inputs = {"synthetic": synthetic()}
    for path in sorted(INPUTS.glob("*.json")):
        inputs[path.stem] = json.loads(path.read_text())
    for name, doc in inputs.items():
        x = np.asarray(doc["x"], dtype=float)
        y = np.asarray(doc["y"], dtype=float)
        doc = {**doc, "versions": versions, "cases": cases(x, y)}
        (OUT / f"{name}.json").write_text(json.dumps(doc))
        print(f"{name}: {len(doc['cases'])} cases")


if __name__ == "__main__":
    main()
