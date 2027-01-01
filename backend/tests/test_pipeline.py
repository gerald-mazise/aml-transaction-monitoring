"""Unit tests for the AML pipeline's deterministic building blocks.

These tests do not train the ensemble; they validate feature engineering,
the rule engine, severity mapping, detection-source labelling and the
ML-vs-rules comparison arithmetic. Run with:

    python -m unittest discover -s backend/tests -v
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import pandas as pd  # noqa: E402

import pipeline  # noqa: E402


def make_transactions():
    """Three-row dataset spanning weekend/off-hours, cross-bank and FX."""
    return pd.DataFrame(
        {
            # Sat 02:30 (off-hours + weekend), structuring amount
            "Timestamp": ["2024-01-06 02:30", "2024-01-03 12:00", "2024-01-03 21:15"],
            "From Bank": [10, 10, 20],
            "Account": ["A1", "A1", "A2"],
            "To Bank": [10, 11, 20],
            "Account_1": ["B1", "B2", "B3"],
            "Amount Received": [9500.0, 5000.0, 250.0],
            "Receiving Currency": ["US Dollar", "US Dollar", "Euro"],
            "Payment Currency": ["US Dollar", "UK Pound", "Euro"],
            "Payment Format": ["ACH", "Wire", "Cash"],
            "Is Laundering": [1, 0, 0],
        }
    )


def prepared():
    return pipeline.engineer_features(pipeline.clean_and_sort(make_transactions()))


class FeatureEngineeringTests(unittest.TestCase):
    def test_clean_and_sort_orders_by_time_and_resolves_amount(self):
        df = pipeline.clean_and_sort(make_transactions())
        self.assertTrue(df["Timestamp"].is_monotonic_increasing)
        self.assertEqual(len(df), 3)
        self.assertAlmostEqual(float(df.loc[df["amount"] == 9500.0, "amount"].iloc[0]), 9500.0)

    def test_engineer_features_flags(self):
        df = prepared()
        # Row with 9500: Sat 02:30
        structuring = df[df["amount"] == 9500.0].iloc[0]
        self.assertEqual(structuring["structuring_flag"], 1)
        self.assertEqual(structuring["is_weekend"], 1)
        self.assertEqual(structuring["is_offhours"], 1)
        self.assertEqual(structuring["cross_bank"], 0)  # bank 10 -> 10
        self.assertEqual(structuring["cross_currency"], 0)

        # Row with 5000: Wed 12:00, bank 10 -> 11, USD vs GBP
        cross = df[df["amount"] == 5000.0].iloc[0]
        self.assertEqual(cross["structuring_flag"], 0)
        self.assertEqual(cross["is_weekend"], 0)
        self.assertEqual(cross["is_offhours"], 0)
        self.assertEqual(cross["cross_bank"], 1)
        self.assertEqual(cross["cross_currency"], 1)

        # Every model feature must be numeric and free of NaN.
        X = df[pipeline.FEATURE_COLS]
        self.assertTrue(all(str(t).startswith(("int", "float")) for t in X.dtypes))
        self.assertFalse(X.isna().any().any())


class RuleEngineTests(unittest.TestCase):
    def test_rule_score_is_weighted_sum_clipped_to_100(self):
        df = pipeline.apply_rules(prepared())
        expected = (
            25 * df["rule_structuring"]
            + 10 * df["rule_offhours"]
            + 8 * df["rule_weekend"]
            + 12 * df["rule_cross_bank"]
            + 15 * df["rule_cross_currency"]
            + 20 * df["rule_velocity"]
            + 18 * df["rule_unusual_amount"]
        ).clip(0, 100)
        self.assertTrue((df["rule_score"] == expected).all())
        self.assertTrue((df["rule_score"] >= 0).all())
        self.assertTrue((df["rule_score"] <= 100).all())

        row = df[df["amount"] == 9500.0].iloc[0]
        # structuring 25 + off-hours 10 + weekend 8
        self.assertEqual(row["rule_score"], 43)

    def test_severity_thresholds(self):
        cases = {95: "Critical", 80: "Critical", 79.9: "High", 60: "High",
                 59.9: "Medium", 40: "Medium", 39.9: "Low", 0: "Low"}
        for score, expected in cases.items():
            self.assertEqual(pipeline.severity_from_score(score), expected)


class DetectionTests(unittest.TestCase):
    def test_detection_source_labels(self):
        cases = [
            (0.90, 30, "Both"),
            (0.90, 0, "ML only"),
            (0.10, 30, "Rules only"),
            (0.10, 0, "Neither"),
        ]
        for ml_prob, rule_score, expected in cases:
            row = pd.Series({"ml_prob": ml_prob, "rule_score": rule_score})
            self.assertEqual(pipeline.detection_source_for_row(row), expected)

    def test_comparison_arithmetic_reconciles(self):
        df = pd.DataFrame(
            {
                "ml_prob": [0.9, 0.9, 0.1, 0.1],
                "rule_score": [30.0, 0.0, 30.0, 0.0],
            }
        )
        for col in pipeline.RULE_LABELS:
            df[col] = [1, 0, 0, 0]
        comp = pipeline.get_comparison({"df": df})
        self.assertEqual(comp["total"], 4)
        self.assertEqual(comp["both"], 1)
        self.assertEqual(comp["ml_only"], 1)
        self.assertEqual(comp["rules_only"], 1)
        self.assertEqual(comp["neither"], 1)
        self.assertEqual(
            comp["both"] + comp["ml_only"] + comp["rules_only"] + comp["neither"],
            comp["total"],
        )
        self.assertEqual(comp["ml_flagged"], 2)
        self.assertEqual(comp["rule_flagged"], 2)
        self.assertAlmostEqual(comp["agreement"], 0.5)

    def test_default_dataset_exists(self):
        self.assertTrue(os.path.exists(pipeline.DEFAULT_CSV), pipeline.DEFAULT_CSV)


if __name__ == "__main__":
    unittest.main()
