"""Independent, stdlib-based oracle for the recorded SPC reference cases."""
from math import gamma, pi, sqrt
from statistics import mean, stdev

baseline = [(8, 10, 12), (10, 12, 14), (12, 14, 16)]
center = mean(map(mean, baseline))
n = 3
c4 = sqrt(2 / (n - 1)) * gamma(n / 2) / gamma((n - 1) / 2)
sigma_s = mean(map(stdev, baseline)) / c4
sigma_r = mean(max(group) - min(group) for group in baseline) / 1.693
assert abs(sigma_s - 2.256758334191025) < 1e-10
assert abs(center - 3 * sigma_s / sqrt(n) - 8.09117990477664) < 1e-10
print('Xbar-R:', center, sigma_r, center + 3 * sigma_r / sqrt(n))
print('Xbar-S:', center, sigma_s, center - 3 * sigma_s / sqrt(n))
print('I-MR:', mean([8, 10, 12]), mean([2, 2]) / 1.128)
print('p:', .1 + 3 * sqrt(.1 * .9 / 40))
print('np:', 5 + 3 * sqrt(5 * .5))
print('c:', 5 + 3 * sqrt(5))
print('u:', .1 + 3 * sqrt(.1 / 40))
print('Cpk / Ppk:', (16 - center) / (3 * sigma_s), (16 - center) / (3 * stdev(value for group in baseline for value in group)))
