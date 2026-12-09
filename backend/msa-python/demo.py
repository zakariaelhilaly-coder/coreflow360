"""Generate the precomputed crossed design shown by the isolated preview."""
import json
from pathlib import Path

from msa import variables


def measurements():
    offsets = (-0.0035, 0.0, 0.0035)
    return [
        {"part": f"P{part:02}", "operator": chr(65 + operator), "trial": trial + 1,
         "value": round(19.91 + 0.018 * part + offsets[operator]
                        + 0.0004 * ((part * operator) % 3 - 1)
                        + (trial - 1) * (0.003 + 0.0003 * (part % 4)), 6)}
        for part in range(10) for operator in range(3) for trial in range(3)
    ]


if __name__ == "__main__":
    result = variables(measurements(), "anova", tolerance=0.2, alpha=0.05)
    target = Path(__file__).resolve().parents[2] / "preview" / "msa" / "analysis.json"
    target.write_text(json.dumps(result, indent=2, allow_nan=False) + "\n", encoding="utf-8")
