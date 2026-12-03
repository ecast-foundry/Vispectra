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
from scipy.integrate import simpson, trapezoid
from scipy.signal import find_peaks, savgol_filter
from scipy.optimize import curve_fit
from scipy.special import voigt_profile
from scipy.stats import linregress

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
    out.update(s2_cases(x, y))
    return out


def s2_cases(x, y):
    """Phase S2 references: peaks, integration, straight-line fits."""
    out = {}
    span = float(np.ptp(y))
    for frac in (0.01, 0.05):
        prom = frac * span
        peaks, props = find_peaks(y, prominence=prom, width=0, rel_height=0.5)
        out[f"find_peaks_p{frac:g}"] = {
            "params": {"prominence": prom},
            "peaks": peaks.tolist(),
            "prominences": props["prominences"].tolist(),
            "left_bases": props["left_bases"].tolist(),
            "right_bases": props["right_bases"].tolist(),
            "widths": props["widths"].tolist(),
            "width_heights": props["width_heights"].tolist(),
            "left_ips": props["left_ips"].tolist(),
            "right_ips": props["right_ips"].tolist(),
        }
    out["trapezoid"] = {"params": {}, "value": float(trapezoid(y, x=x))}
    out["simpson"] = {"params": {}, "value": float(simpson(y, x=x))}
    out["simpson_odd"] = {"params": {"drop_last": True}, "value": float(simpson(y[:-1], x=x[:-1]))}
    i0, i1 = x.size // 4, x.size // 4 + 40
    r = linregress(x[i0:i1 + 1], y[i0:i1 + 1])
    out["linregress"] = {"params": {"i0": int(i0), "i1": int(i1)},
                         "slope": r.slope, "intercept": r.intercept, "rvalue": r.rvalue,
                         "stderr": r.stderr, "intercept_stderr": r.intercept_stderr}
    return out


FOUR_LN2 = 4 * np.log(2)
PROFILES = {
    "gaussian": (lambda u, w, h: h * np.exp(-FOUR_LN2 * (u / w) ** 2), ["fwhm", "height"]),
    "lorentzian": (lambda u, w, h: h / (1 + 4 * (u / w) ** 2), ["fwhm", "height"]),
    "pseudo_voigt": (lambda u, w, h, eta: h * (eta / (1 + 4 * (u / w) ** 2) + (1 - eta) * np.exp(-FOUR_LN2 * (u / w) ** 2)),
                     ["fwhm", "height", "eta"]),
    "voigt": (lambda u, s, g, h: h * voigt_profile(u, s, g) / voigt_profile(0, s, g), ["sigma", "gamma", "height"]),
}


def bands_ev():
    """Two overlapping bands in eV on a sloped baseline, N(0, 0.004), seed 7 (for curve_fit parity)."""
    rng = np.random.default_rng(7)
    x = np.linspace(1.8, 3.2, 281)
    y = (0.9 * np.exp(-FOUR_LN2 * ((x - 2.30) / 0.28) ** 2) + 0.45 * np.exp(-FOUR_LN2 * ((x - 2.62) / 0.30) ** 2)
         + 0.05 + 0.03 * (x - 2.5) + rng.normal(0, 0.004, x.size))
    return {"source": "synthetic bands in eV, seed 7", "x": x.tolist(), "y": y.tolist()}


def fit_cases(x, y):
    """curve_fit (MINPACK lm) for each profile: 2 components + linear baseline about the mid x."""
    out = {}
    umid = (x.min() + x.max()) / 2
    for name, (f, extra) in PROFILES.items():
        k = 1 + len(extra)

        def model(u, *p):
            v = p[-2] + p[-1] * (u - umid)
            for i in range(2):
                q = p[i * k:(i + 1) * k]
                v = v + f(u - q[0], *q[1:])
            return v

        guess = {"fwhm": 0.25, "height": 0.5, "eta": 0.5, "sigma": 0.1, "gamma": 0.05}
        p0 = []
        for c in (2.25, 2.65):
            p0 += [c] + [guess[e] for e in extra]
        p0 += [0.0, 0.0]
        if name in ("gaussian", "lorentzian"):
            popt, pcov = curve_fit(model, x, y, p0=p0, method="lm", maxfev=20000, xtol=1e-14, ftol=1e-14)
            method = "lm"
        else:
            # Same box as Vispectra: 0 ≤ η ≤ 1, γ ≥ 0 (negative values are unphysical).
            lo = [-np.inf] * len(p0)
            hi = [np.inf] * len(p0)
            for i in range(2):
                for j, e in enumerate(extra):
                    if e == "eta":
                        lo[i * k + 1 + j], hi[i * k + 1 + j] = 0.0, 1.0
                    if e == "gamma":
                        lo[i * k + 1 + j] = 0.0
            popt, pcov = curve_fit(model, x, y, p0=p0, bounds=(lo, hi), method="trf",
                                   max_nfev=20000, xtol=1e-15, ftol=1e-15, gtol=1e-15)
            method = "trf (bounded)"
        r = y - model(x, *popt)
        out[f"curve_fit_{name}"] = {"params": {"profile": name, "names": ["center"] + extra, "method": method},
                                    "popt": popt.tolist(), "perr": np.sqrt(np.diag(pcov)).tolist(),
                                    "chi2": float(r @ r)}
    pts = [(0.0, 1.0, 1.0), (0.5, 0.3, 0.7), (3.0, 1.0, 0.01), (10.0, 0.5, 2.0), (-2.0, 0.2, 0.05)]
    out["special_voigt"] = {"params": {"points": pts}, "values": [float(voigt_profile(*q)) for q in pts]}
    return out


def kinetics_doc():
    """Kinetic models (curve_fit, lm), linear form (linregress) and SVD (numpy) for phase S3."""
    rng = np.random.default_rng(11)
    t = np.array([0, 10, 20, 30, 45, 60, 90, 120], dtype=float)
    c = 0.8 * np.exp(-0.018 * t) + rng.normal(0, 0.005, t.size)
    models = {
        "zero_order": lambda tt, c0, k: c0 - k * tt,
        "first_order": lambda tt, c0, k: c0 * np.exp(-k * tt),
        "second_order": lambda tt, c0, k: 1 / (1 / c0 + k * tt),
    }
    fits = {}
    for name, f in models.items():
        popt, pcov = curve_fit(f, t, c, p0=[c[0], 0.01], method="lm", maxfev=20000, xtol=1e-14, ftol=1e-14)
        r = c - f(t, *popt)
        fits[name] = {"popt": popt.tolist(), "perr": np.sqrt(np.diag(pcov)).tolist(), "rss": float(r @ r)}
    lin = linregress(t, np.log(c[0] / c))
    rng2 = np.random.default_rng(12)
    x = np.linspace(0, 1, 60)
    a_ = np.exp(-((x - 0.3) / 0.1) ** 2)
    b_ = np.exp(-((x - 0.7) / 0.15) ** 2)
    D = np.array([np.exp(-0.05 * tt) * a_ + (1 - np.exp(-0.05 * tt)) * b_ for tt in t]) + rng2.normal(0, 0.003, (t.size, x.size))
    return {
        "source": "synthetic first-order decay, seed 11; A -> B matrix, seed 12",
        "versions": {"numpy": np.__version__, "scipy": scipy.__version__},
        "t": t.tolist(), "c": c.tolist(), "fits": fits,
        "linear_first_order": {"slope": float(lin.slope), "intercept": float(lin.intercept),
                               "slope_se": float(lin.stderr), "r2": float(lin.rvalue ** 2)},
        "svd": {"D": D.tolist(), "singular_values": np.linalg.svd(D, compute_uv=False).tolist()},
    }


def calibration_doc():
    """Calibration (phase S3c): t/F distributions, weighted line, Mandel, CLS."""
    from scipy import stats
    rng = np.random.default_rng(21)
    c = np.repeat([1.0, 2.0, 4.0, 8.0, 16.0], 3)
    y = 0.05 * c + 0.01 + rng.normal(0, 1, c.size) * (0.002 + 0.01 * 0.05 * c)
    sd = {v: np.std(y[c == v], ddof=1) for v in np.unique(c)}
    sig = np.array([sd[v] for v in c])
    popt, pcov = curve_fit(lambda x, m, b: m * x + b, c, y, sigma=sig, absolute_sigma=False, xtol=1e-14, ftol=1e-14)
    pw, pcovw = curve_fit(lambda x, m, b: m * x + b, c, y, sigma=c, absolute_sigma=False, xtol=1e-14, ftol=1e-14)   # 1/x2 weights
    # Parameters from the exact weighted least squares (curve_fit stops
    # at ~1e-9 on this badly scaled problem); SEs from curve_fit.
    def wls(w):
        A = np.column_stack([c, np.ones_like(c)]) * np.sqrt(w)[:, None]
        return np.linalg.lstsq(A, y * np.sqrt(w), rcond=None)[0]
    popt, pw = wls(1 / sig ** 2), wls(1 / c ** 2)
    lin = np.polyfit(c, y, 1, full=True)[1][0]
    quad = np.polyfit(c, y, 2, full=True)[1][0]
    F = (lin - quad) / (quad / (c.size - 3))
    cq = np.array([0.0, 1, 2, 3, 4, 6, 8, 10, 12])
    yq = 0.002 + 0.2 * cq - 0.006 * cq ** 2 + rng.normal(0, 0.003, cq.size)
    pq, pcq = curve_fit(lambda x, a0, b1, c2: a0 + b1 * x + c2 * x ** 2, cq, yq, xtol=1e-14, ftol=1e-14)
    x = np.linspace(400, 600, 201)
    a = np.exp(-4 * np.log(2) * ((x - 470) / 50) ** 2)
    b = 0.8 * np.exp(-4 * np.log(2) * ((x - 560) / 60) ** 2)
    mix = 0.3 * a + 0.5 * b + 0.01 + rng.normal(0, 0.002, x.size)
    K = np.column_stack([a, b, np.ones_like(x)])
    coef, res, *_ = np.linalg.lstsq(K, mix, rcond=None)
    cov = res[0] / (x.size - 3) * np.linalg.inv(K.T @ K)
    return {
        "source": "synthetic standards (seed 21) and a two-dye mixture",
        "versions": {"numpy": np.__version__, "scipy": scipy.__version__},
        "t_ppf": [[p_, df, float(stats.t.ppf(p_, df))] for p_, df in [(0.975, 1), (0.975, 3), (0.975, 13), (0.995, 7), (0.9, 40)]],
        "f_sf": [[f, d1, d2, float(stats.f.sf(f, d1, d2))] for f, d1, d2 in [(0.5, 1, 4), (4.2, 1, 12), (30.0, 1, 7), (2.0, 3, 9)]],
        "c": c.tolist(), "y": y.tolist(),
        "replicates": {"popt": popt.tolist(), "perr": np.sqrt(np.diag(pcov)).tolist()},
        "inv_x2": {"popt": pw.tolist(), "perr": np.sqrt(np.diag(pcovw)).tolist()},
        "mandel": {"F": float(F), "p": float(stats.f.sf(F, 1, c.size - 3))},
        "quadratic": {"c": cq.tolist(), "y": yq.tolist(), "popt": pq.tolist(), "perr": np.sqrt(np.diag(pcq)).tolist()},
        "cls": {"x": x.tolist(), "a": a.tolist(), "b": b.tolist(), "mix": mix.tolist(),
                "coef": coef.tolist(), "se": np.sqrt(np.diag(cov)).tolist()},
    }


def main():
    versions = {"numpy": np.__version__, "scipy": scipy.__version__, "pybaselines": pybaselines.__version__}
    inputs = {"synthetic": synthetic(), "bands_ev": bands_ev()}
    for path in sorted(INPUTS.glob("*.json")):
        inputs[path.stem] = json.loads(path.read_text())
    for name, doc in inputs.items():
        x = np.asarray(doc["x"], dtype=float)
        y = np.asarray(doc["y"], dtype=float)
        doc = {**doc, "versions": versions, "cases": fit_cases(x, y) if name == "bands_ev" else cases(x, y)}
        (OUT / f"{name}.json").write_text(json.dumps(doc))
        print(f"{name}: {len(doc['cases'])} cases")
    (OUT / "kinetics.json").write_text(json.dumps(kinetics_doc()))
    print("kinetics: 3 models + linear + svd")
    (OUT / "calibration.json").write_text(json.dumps(calibration_doc()))
    print("calibration: distributions, weighted lines, Mandel, CLS")


if __name__ == "__main__":
    main()
