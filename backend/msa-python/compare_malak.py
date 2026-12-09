"""Compare the official Python service to the independent Malak fixtures and TS conventions."""
from itertools import product
from json import loads
from math import pi, sqrt
from pathlib import Path
from msa import attributes, variables

ROOT = Path(__file__).resolve().parents[2]
def fixture(name):
    return loads((ROOT / "tests/reference-data" / name).read_text(encoding="utf-8-sig"))

def close(actual, expected, tolerance=1e-9):
    assert abs(actual - expected) <= tolerance, (actual, expected)

crossed = fixture("msa-crossed.json")
rows = [
    dict(part=part, operator=operator, trial=trial, value=value)
    for (part, operator), cell in zip(product(crossed["parts"], crossed["operators"]), crossed["cells"])
    for trial, value in enumerate(cell, 1)
]
for method, key in [("anova", "anova"), ("moyenne_etendue", "averageRange")]:
    result = variables(rows, method, crossed["tolerance"])
    expected = crossed[key]
    gage = result["components"]["gage"]
    close(gage["studyVariationPct"], expected["percentRR"])
    # Python integrates the expected range. All three dimensions in this fixture have n=2.
    scale = 1.128 / (2 / sqrt(pi)) if method == "moyenne_etendue" else 1
    close(gage["tolerancePct"], expected["percentTolerance"] * scale)
    assert result["ndc"] == expected["ndc"]
    print(method, gage["studyVariationPct"], gage["tolerancePct"], result["ndc"])

attr = fixture("msa-attribute.json")
references = dict(zip(attr["parts"], attr["references"]))
rows = [
    dict(part=part, operator=operator, trial=trial, result=value, reference=references[part])
    for (part, operator), cell in zip(product(attr["parts"], attr["operators"]), attr["cells"])
    for trial, value in enumerate(cell, 1)
]
result = attributes(rows)
for report, name in [(result["between"][0], "between"), (result["reference"], "reference")]:
    close(report["agreement"] * 100, attr["expected"][name]["percent"])
close(result["fleissKappa"], attr["expected"]["between"]["kappa"])
close(result["reference"]["kappa"], attr["expected"]["reference"]["kappa"])
print("reference", result["reference"]["agreement"], result["reference"]["kappa"])
print("between", result["between"][0]["agreement"], result["between"][0]["kappa"], result["fleissKappa"])
print("within", [(group["operator"], group["pairs"][0]["agreement"], group["pairs"][0]["kappa"]) for group in result["within"]])
