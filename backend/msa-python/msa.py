"""Deterministic, balanced crossed measurement system analyses."""
from functools import lru_cache
from itertools import combinations, product
from math import floor, isfinite, sqrt
from numbers import Real

import numpy as np
from scipy import integrate, stats
from statsmodels.stats.inter_rater import fleiss_kappa


class InvalidDesign(ValueError):
    pass


def _finite(value):
    if isinstance(value, bool) or not isinstance(value, Real) or not isfinite(value):
        raise InvalidDesign("non_finite_measurement")
    if abs(value) > 1e120:
        raise InvalidDesign("measurement_magnitude_outside_numeric_domain")
    return float(value)


def _crossed(rows, field):
    """Return complete, ordered (parts, operators, replicates) design."""
    if not isinstance(rows, list) or not 1 <= len(rows) <= 30000:
        raise InvalidDesign("invalid_measurement_count")
    cells = {}
    for row in rows:
        if not isinstance(row, dict):
            raise InvalidDesign("invalid_measurement_row")
        part, operator, trial = (row.get(k) for k in ("part", "operator", "trial"))
        if not all(isinstance(x, str) and x.strip() and len(x) <= 120 for x in (part, operator)):
            raise InvalidDesign("missing_part_or_operator")
        if type(trial) is not int or not 1 <= trial <= 50:
            raise InvalidDesign("invalid_trial")
        key = part, operator, trial
        if key in cells:
            raise InvalidDesign("duplicate_measurement")
        cells[key] = row
    axes = tuple(sorted({key[i] for key in cells}) for i in range(3))
    if min(map(len, axes)) < 2:
        raise InvalidDesign("insufficient_parts_operators_or_trials")
    if len(cells) != np.prod(tuple(map(len, axes))):
        raise InvalidDesign("incomplete_or_unbalanced_design")
    if any(field not in row for row in cells.values()):
        raise InvalidDesign("missing_measurement")
    return axes, cells


def _summary(components, tolerance):
    total = sum(components.values())
    repeatability = components["repeatability"]
    reproducibility = components["operator"] + components["interaction"]
    gage = repeatability + reproducibility
    part = components["part"]
    if tolerance is not None and _finite(tolerance) < 1e-120:
        raise InvalidDesign("invalid_tolerance")

    def item(value):
        return {
            "variance": value, "stddev": sqrt(value),
            "contributionPct": (100 * value / total) if total else None,
            "studyVariationPct": (100 * sqrt(value / total)) if total else None,
            "tolerancePct": (600 * sqrt(value) / tolerance) if tolerance else None,
        }

    return {
        "components": {key: item(value) for key, value in {
            **components, "reproducibility": reproducibility, "gage": gage, "total": total
        }.items()},
        "ndc": max(1, floor(1.41 * sqrt(part / gage))) if gage and part else (1 if gage else None),
        "studyMultiplier": 6,
        "warnings": ([] if total else ["zero_total_variance"]) + ([] if gage else ["zero_gage_variance"]),
    }


def anova_components(ms, parts, operators, trials, pooled=False):
    """Expected mean squares of a balanced random-effects model."""
    error = ms["error"]
    interaction = 0 if pooled else (ms["interaction"] - error) / trials
    denominator = error if pooled else ms["interaction"]
    raw = {"repeatability": error, "interaction": interaction,
           "operator": (ms["operator"] - denominator) / (parts * trials),
           "part": (ms["part"] - denominator) / (operators * trials)}
    return {key: max(0.0, float(value)) for key, value in raw.items()}, [
        key for key, value in raw.items() if value < 0
    ]


@lru_cache(maxsize=50)
def d2(count):
    # Expected range of count independent standard normal observations.
    if not 2 <= count <= 50:
        raise InvalidDesign("range_constant_outside_supported_domain")
    expectation = integrate.quad(
        lambda x: 2 * count * x * stats.norm.pdf(x) * stats.norm.cdf(x) ** (count - 1),
        -12, 12, epsabs=1e-11,
    )[0]
    return expectation


def variables(rows, method, tolerance=None, alpha=None):
    axes, cells = _crossed(rows, "value")
    p, o, r = map(len, axes)
    cube = np.array([_finite(cells[key]["value"]) for key in product(*axes)]).reshape(p, o, r)
    # Center first for numerical stability when nominal values obscure small differences.
    y = cube - cube.flat[0]
    grand = y.mean()
    cell_mean = y.mean(axis=2)
    part_mean = y.mean(axis=(1, 2))
    operator_mean = y.mean(axis=(0, 2))
    stats_info = {}
    warnings = []
    if method == "anova":
        interaction = cell_mean - part_mean[:, None] - operator_mean[None, :] + grand
        sums = {"part": o*r*np.sum((part_mean-grand)**2), "operator": p*r*np.sum((operator_mean-grand)**2),
                "interaction": r*np.sum(interaction**2), "error": np.sum((y-cell_mean[:, :, None])**2)}
        df = {"part": p-1, "operator": o-1, "interaction": (p-1)*(o-1), "error": p*o*(r-1)}
        ms = {key: float(sums[key] / df[key]) for key in sums}
        interaction_p = (float(stats.f.sf(ms["interaction"]/ms["error"], df["interaction"], df["error"]))
                         if ms["error"] else (0.0 if ms["interaction"] else None))
        if alpha is not None and not 0 < _finite(alpha) < 1:
            raise InvalidDesign("invalid_interaction_alpha")
        pooled = alpha is not None and interaction_p is not None and interaction_p >= alpha
        final_ms = dict(ms)
        if pooled:
            final_ms["error"] = float((sums["error"]+sums["interaction"])/(df["error"]+df["interaction"]))
        components, truncated = anova_components(final_ms, p, o, r, pooled)
        warnings.extend("truncated_negative_" + key for key in truncated)
        stats_info = {"anova": {key: {"df": df[key], "ss": float(sums[key]), "ms": ms[key]} for key in sums},
                      "interactionP": interaction_p, "pooled": pooled, "alpha": alpha}
    elif method == "moyenne_etendue":
        if alpha is not None:
            raise InvalidDesign("interaction_test_not_supported_for_range")
        repeat = (np.ptp(y, axis=2).mean()/d2(r))**2
        reproducibility = (np.ptp(operator_mean)/d2(o))**2 - repeat/(p*r)
        components = {"repeatability": float(repeat), "operator": max(0.0, float(reproducibility)),
                      "interaction": 0.0, "part": float((np.ptp(part_mean)/d2(p))**2)}
        stats_info = {"rangeConstants": {"parts": d2(p), "operators": d2(o), "trials": d2(r)}}
        warnings.append("interaction_not_estimable_by_range")
        if reproducibility < 0:
            warnings.append("truncated_negative_operator")
    else:
        raise InvalidDesign("unsupported_variable_method")
    summary = _summary(components, tolerance)
    points = [{"part": part, "operator": operator, "mean": float(cube[i, j].mean()),
               "range": float(np.ptp(cube[i, j]))}
              for i, part in enumerate(axes[0]) for j, operator in enumerate(axes[1])]
    return {"method": method, **summary, **stats_info, "design": list(map(len, axes)),
            "points": points, "warnings": summary["warnings"] + warnings}


def _nominal(value):
    if not isinstance(value, str) or not value.strip() or len(value) > 100:
        raise InvalidDesign("invalid_nominal_category")
    return value


def nominal_agreement(first, second):
    if len(first) != len(second) or not first:
        raise InvalidDesign("unmatched_ratings")
    categories = sorted(set(first + second))
    index = {category: idx for idx, category in enumerate(categories)}
    matrix = np.zeros((len(categories), len(categories)), dtype=int)
    for left, right in zip(first, second):
        matrix[index[left], index[right]] += 1
    observed = float(np.trace(matrix) / len(first))
    expected = float((matrix.sum(axis=0)/len(first)) @ (matrix.sum(axis=1)/len(first)))
    return {"count": len(first), "agreement": observed, "kappa": ((observed-expected)/(1-expected)) if expected < 1 else None,
            "labels": categories, "confusion": matrix.tolist()}


def attributes(rows, positive=None):
    (parts, operators, trials), cells = _crossed(rows, "result")
    if len(operators) > 16 or len(trials) > 10:
        raise InvalidDesign("attribute_design_exceeds_supported_dimensions")
    rated = {key: _nominal(row["result"]) for key, row in cells.items()}
    labels = sorted(set(rated.values()))
    if len(labels) > 20:
        raise InvalidDesign("too_many_nominal_categories")
    references = {}
    for key, row in cells.items():
        part = key[0]
        reference = row.get("reference")
        if reference is None:
            continue
        reference = _nominal(reference)
        if part in references and references[part] != reference:
            raise InvalidDesign("conflicting_part_reference")
        references[part] = reference
    if references and len(references) != len(parts):
        raise InvalidDesign("incomplete_part_reference")
    within = []
    for operator in operators:
        reports = [nominal_agreement([rated[p, operator, a] for p in parts], [rated[p, operator, b] for p in parts])
                   for a,b in combinations(trials,2)]
        within.append({"operator":operator,"pairs":reports})
    between = []
    for a,b in combinations(operators,2):
        between.append({"operators":[a,b], **nominal_agreement(
            [rated[p,a,t] for p,t in product(parts,trials)], [rated[p,b,t] for p,t in product(parts,trials)])})
    table = [[sum(rated[p,o,t] == label for o in operators) for label in labels] for p,t in product(parts,trials)]
    aggregate = float(fleiss_kappa(np.asarray(table))) if len(labels)>1 else None
    result = {"method":"kappa","within":within,"between":between,"fleissKappa":aggregate,"reference":None,
              "warnings":(["degenerate_single_category"] if len(labels)==1 else [])}
    if references:
        keys = list(product(parts,operators,trials))
        truth = [references[key[0]] for key in keys]
        observed = [rated[key] for key in keys]
        result["reference"] = nominal_agreement(truth,observed)
        if positive is not None:
            if positive not in set(truth):
                raise InvalidDesign("positive_class_missing_from_reference")
            result["reference"]["falsePositives"] = sum(a!=positive and b==positive for a,b in zip(truth,observed))
            result["reference"]["falseNegatives"] = sum(a==positive and b!=positive for a,b in zip(truth,observed))
    elif positive is not None:
        raise InvalidDesign("positive_class_requires_reference")
    return result


def bias(values, reference):
    if not isinstance(values,list) or not 2 <= len(values) <= 30000:
        raise InvalidDesign("insufficient_bias_measurements")
    differences = np.asarray([_finite(v)-_finite(reference) for v in values])
    avg, sem = float(differences.mean()), float(stats.sem(differences))
    ci = stats.t.interval(.95, len(values)-1, loc=avg, scale=sem) if sem else None
    return {"method":"biais","bias":avg,"confidence95":list(ci) if ci is not None else None,
            "warnings":[] if sem else ["zero_variance_interval_undefined"]}


def linearity(rows):
    if not isinstance(rows,list) or not 6 <= len(rows) <= 30000 or any(not isinstance(row, dict) for row in rows):
        raise InvalidDesign("insufficient_linearity_measurements")
    x=np.array([_finite(row.get("reference")) for row in rows])
    y=np.array([_finite(row.get("value")) for row in rows])-x
    if len(set(x))<3:
        raise InvalidDesign("insufficient_reference_levels")
    fit=stats.linregress(x,y)
    delta=stats.t.ppf(.975,len(x)-2)*fit.stderr
    return {"method":"linearite","slope":float(fit.slope),"intercept":float(fit.intercept),
            "slopeConfidence95":[float(fit.slope-delta),float(fit.slope+delta)]}


def stability(values):
    if not isinstance(values,list) or not 3 <= len(values) <= 30000:
        raise InvalidDesign("insufficient_ordered_measurements")
    y=np.asarray([_finite(v) for v in values])
    center=float(y.mean())
    moving=np.abs(np.diff(y))
    sigma=float(moving.mean()/d2(2))
    return {"method":"stabilite","center":center,"limits":[center-3*sigma,center+3*sigma] if sigma else None,
            "warnings": [] if sigma else ["zero_moving_range"]}
