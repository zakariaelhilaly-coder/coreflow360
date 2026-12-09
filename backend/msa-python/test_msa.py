import unittest

import pandas as pd
from statsmodels.formula.api import ols
from statsmodels.stats.anova import anova_lm

from demo import measurements
from msa import InvalidDesign, _summary, anova_components, attributes, bias, d2, linearity, stability, variables


class StatisticalTests(unittest.TestCase):
    def test_minitab_published_pooled_mean_squares(self):
        components, _ = anova_components({"part": 9.81799, "operator": 1.58363, "error": .03997}, 10, 3, 3, True)
        result = _summary(components, 8)
        gage = result["components"]["gage"]
        self.assertAlmostEqual(gage["variance"], .09143, places=5)
        self.assertAlmostEqual(gage["contributionPct"], 7.76, places=2)
        self.assertAlmostEqual(gage["studyVariationPct"], 27.86, places=2)
        self.assertAlmostEqual(gage["tolerancePct"], 22.68, places=2)
        self.assertEqual(result["ndc"], 4)

    def test_raw_design_anova_against_independent_ols(self):
        rows = measurements()
        actual = variables(rows, "anova")["anova"]
        fit = anova_lm(ols("value ~ C(part) * C(operator)", pd.DataFrame(rows)).fit(), typ=2)
        for name, key in (("part", "C(part)"), ("operator", "C(operator)"),
                          ("interaction", "C(part):C(operator)"), ("error", "Residual")):
            self.assertAlmostEqual(fit.loc[key, "sum_sq"], actual[name]["ss"], places=11)
            self.assertEqual(fit.loc[key, "df"], actual[name]["df"])

    def test_known_normal_range_constants(self):
        for n, expected in [(2, 1.128379), (3, 1.692569), (4, 2.058751)]:
            self.assertAlmostEqual(d2(n), expected, places=5)
        result = variables(measurements(), "moyenne_etendue")
        self.assertIn("interaction_not_estimable_by_range", result["warnings"])

    def test_fleiss_published_example(self):
        counts = [[0,0,0,0,14],[0,2,6,4,2],[0,0,3,5,6],[0,3,9,2,0],[2,2,8,1,1],
                  [7,7,0,0,0],[3,2,6,3,0],[2,5,3,2,2],[6,5,2,1,0],[0,2,2,3,7]]
        rows = []
        for p, count in enumerate(counts):
            labels = [str(category) for category, num in enumerate(count) for _ in range(num)]
            rows.extend({"part": str(p), "operator": str(o), "trial": trial, "result": label}
                        for o, label in enumerate(labels) for trial in (1, 2))
        self.assertAlmostEqual(attributes(rows)["fleissKappa"], .210, places=2)

    def test_attributes_binary_errors_with_known_truth(self):
        rows = [{"part": p, "operator": o, "trial": t, "result": ("ok" if p == "reject" else "reject"), "reference": p}
                for p in ("ok", "reject") for o in ("a", "b") for t in (1, 2)]
        result = attributes(rows, "ok")["reference"]
        self.assertEqual((result["kappa"], result["falsePositives"], result["falseNegatives"]), (-1, 4, 4))

    def test_degenerate_and_invalid_design(self):
        rows = measurements()
        with self.assertRaisesRegex(InvalidDesign, "incomplete_or_unbalanced"):
            variables(rows[:-1], "anova")
        with self.assertRaisesRegex(InvalidDesign, "duplicate"):
            variables(rows + rows[:1], "anova")
        with self.assertRaisesRegex(InvalidDesign, "non_finite"):
            variables([{**rows[0], "value": float("inf")}] + rows[1:], "anova")
        result = variables([dict(row, value=2.0) for row in rows], "anova")
        self.assertIsNone(result["ndc"])
        self.assertIsNone(result["components"]["gage"]["studyVariationPct"])

    def test_complementary_methods(self):
        self.assertAlmostEqual(bias([9.9, 10.1, 10.3], 10)["bias"], .1)
        self.assertAlmostEqual(linearity([{"reference":x, "value":1.1*x+e}
            for x in (10,20,30) for e in (-.01,.01)])["slope"], .1)
        self.assertEqual(stability([4,4,4])["limits"], None)


if __name__ == "__main__":
    unittest.main()
