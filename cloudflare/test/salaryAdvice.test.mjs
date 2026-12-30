import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { build } from "esbuild";

const sourceDirectory = fileURLToPath(new URL("../src/", import.meta.url));
const bundle = await build({
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  write: false,
  stdin: {
    contents: [
      'export { calculateAdminSalaryAdvice, calculateMonthlyWorkerSocialSecurity, calculateWorkerSocialSecurity, firstStartPaidWithin, parseSalaryAdvicePeriod } from "./salaryAdvice.ts";',
      'export { encryptPayrollValue } from "./payrollCrypto.ts";',
    ].join("\n"),
    loader: "ts",
    resolveDir: sourceDirectory,
  },
});
const bundledSource = bundle.outputFiles[0]?.text;
if (!bundledSource) throw new Error("The Salary Advice test bundle could not be built.");
const {
  calculateAdminSalaryAdvice,
  calculateMonthlyWorkerSocialSecurity,
  calculateWorkerSocialSecurity,
  encryptPayrollValue,
  firstStartPaidWithin,
  parseSalaryAdvicePeriod,
} = await import(`data:text/javascript;base64,${Buffer.from(bundledSource).toString("base64")}`);

const adminAuth = {
  sessionHash: "session",
  csrfHash: "csrf",
  user: {
    id: "admin-1",
    email: "admin@field-hours.test",
    displayName: "Admin Test",
    role: "admin",
    organizationId: "org-1",
    organizationName: "Field Hours Test",
    timezone: "Europe/Jersey",
    mustChangePassword: false,
  },
};

test("periods are derived by the server as Monday-Sunday or a calendar month", () => {
  assert.deepEqual(parseSalaryAdvicePeriod("weekly", "2026-08-24", "2026-08-30"), {
    type: "weekly",
    start: "2026-08-24",
    end: "2026-08-30",
    payDate: "2026-08-30",
  });
  assert.deepEqual(parseSalaryAdvicePeriod("monthly", "2026-02-01", "2026-02-28"), {
    type: "monthly",
    start: "2026-02-01",
    end: "2026-02-28",
    payDate: "2026-02-28",
  });
  assert.throws(() => parseSalaryAdvicePeriod("weekly", "2026-08-25", "2026-08-30"), { code: "INVALID_PERIOD" });
  assert.throws(() => parseSalaryAdvicePeriod("monthly", "2026-08-02", "2026-08-31"), { code: "INVALID_PERIOD" });
  assert.throws(() => parseSalaryAdvicePeriod("monthly", "2025-08-01", "2025-08-31"), { code: "RULES_NOT_AVAILABLE" });
});

test("the pay date decides the rules year, and years without official rules stay closed", () => {
  // Order 1975, Schedule 1 paragraph 13: earnings paid in any month are earnings of that month.
  assert.equal(parseSalaryAdvicePeriod("weekly", "2026-12-28", "2027-01-03").end, "2027-01-03");
  assert.equal(parseSalaryAdvicePeriod("weekly", "2026-12-28", "2026-12-31").end, "2027-01-03");
  assert.equal(parseSalaryAdvicePeriod("monthly", "2026-12-01", "2027-01-05").end, "2026-12-31");
  assert.equal(parseSalaryAdvicePeriod("monthly", "2027-02-01", "2027-02-28").end, "2027-02-28");
  assert.equal(parseSalaryAdvicePeriod("weekly", "2027-12-27", "2027-12-31").end, "2028-01-02");
  assert.throws(() => parseSalaryAdvicePeriod("weekly", "2025-12-29", "2026-01-04"), { code: "RULES_NOT_AVAILABLE" });
  assert.throws(() => parseSalaryAdvicePeriod("weekly", "2027-12-27", "2028-01-02"), { code: "RULES_NOT_AVAILABLE" });
  assert.throws(() => parseSalaryAdvicePeriod("monthly", "2028-01-01", "2028-01-31"), { code: "RULES_NOT_AVAILABLE" });
  assert.throws(() => parseSalaryAdvicePeriod("weekly", "2027-01-04", "2027-01-03"), { code: "INVALID_PERIOD" });
});

test("worker Social Security always uses the fixed 6 percent rate", () => {
  assert.equal(calculateMonthlyWorkerSocialSecurity(61_799), 3_708);
  assert.equal(calculateMonthlyWorkerSocialSecurity(61_899), 3_714);
  assert.equal(calculateMonthlyWorkerSocialSecurity(700_000), 42_000);
  assert.equal(calculateMonthlyWorkerSocialSecurity(0), 0);
});

test("2027 worker Social Security applies the official minimum, limit and rounding", () => {
  const weekly = (gross, paidEarlierInMonth) => calculateWorkerSocialSecurity("2027", "weekly", gross, paidEarlierInMonth);
  const monthly = (gross) => calculateWorkerSocialSecurity("2027", "monthly", gross);
  // Below the threshold nothing is paid; from it on, 6% of the whole earnings.
  assert.equal(weekly(149_99), 0);
  assert.equal(weekly(150_00), 9_00);
  assert.equal(monthly(646_99), 0);
  assert.equal(monthly(647_00), 38_82);
  // Weekly wages are rounded down to 25p (gov.je example: 567.49 -> 567.25) and monthly ones to the pound.
  assert.equal(weekly(567_49), Math.round(567_25 * 0.06));
  assert.equal(monthly(2_100_89), 126_00);
  // Standard Earnings Limit: gov.je example, 7,900 in a month -> 378.72.
  assert.equal(monthly(7_900_00), 378_72);
  // gov.je running total example: five weeks of 1,300; the last one contributes on 1,112 only.
  assert.equal(weekly(1_300_00, 0), 78_00);
  assert.equal(weekly(1_300_00, 5_200_00), 66_72);
  assert.equal(weekly(1_300_00, 6_312_00), 0);
});

test("2026 keeps its fixed 6 percent without minimum or limit", () => {
  assert.equal(calculateWorkerSocialSecurity("2026", "weekly", 100_00), 6_00);
  assert.equal(calculateWorkerSocialSecurity("2026", "monthly", 7_000_00), 420_00);
  assert.equal(calculateWorkerSocialSecurity("2026", "weekly", 1_300_00, 6_312_00), 78_00);
});

test("earlier periods paid in the same month or year are found from the usual pay day", () => {
  const first = (type, start, payDate, span) => firstStartPaidWithin(parseSalaryAdvicePeriod(type, start, payDate), span);
  // Paid on Sunday: the week that crosses the new year is the first one of 2027.
  assert.equal(first("weekly", "2026-12-28", "2027-01-03", "2027"), "2026-12-28");
  assert.equal(first("weekly", "2027-01-25", "2027-01-31", "2027"), "2026-12-28");
  assert.equal(first("weekly", "2027-02-08", "2027-02-14", "2027-02"), "2027-02-01");
  // Paid on Thursday of the same week: that week was already paid in 2026.
  assert.equal(first("weekly", "2027-01-11", "2027-01-14", "2027"), "2027-01-04");
  // A week in hand (paid the next Friday): the week before it is also paid in 2027.
  assert.equal(first("weekly", "2027-01-04", "2027-01-15", "2027"), "2026-12-21");
  // A one-off payment a week late or more does not move the earlier ones.
  assert.equal(first("weekly", "2027-01-04", "2027-01-20", "2027"), "2026-12-28");
  assert.equal(first("weekly", "2026-12-14", "2027-01-20", "2027"), "2026-12-14");
  // Monthly: paid within the month, or at the start of the next one.
  assert.equal(first("monthly", "2027-03-01", "2027-03-31", "2027"), "2027-01-01");
  assert.equal(first("monthly", "2027-03-01", "2027-04-05", "2027"), "2026-12-01");
  assert.equal(first("monthly", "2026-12-01", "2027-01-05", "2027"), "2026-12-01");
});

async function salaryAdviceEnvironment({ savedAt = "2026-01-01T00:00:00.000Z" } = {}) {
  const env = {
    PAYROLL_ENCRYPTION_KEY: "11".repeat(32),
    DB: null,
  };
  const taxReferenceCiphertext = await encryptPayrollValue(env, "NX17903");
  const socialReferenceCiphertext = await encryptPayrollValue(env, "JY438805C");
  const queries = [];
  env.DB = {
    prepare(query) {
      queries.push(query);
      return {
        bind() { return this; },
        async first() {
          if (query.includes("FROM workforce_salary_advice_settings")) {
            return {
              businessName: "Libertys - Quayside Kitchen",
              businessAddress: "Libertys, Jersey",
              itisRateBps: 2200,
              updatedAt: "2026-08-01T00:00:00.000Z",
            };
          }
          if (query.includes("FROM workforce_memberships")) {
            return {
              userId: "worker-1",
              organizationId: "org-1",
              displayName: "Federico De Freitas",
              email: "worker@field-hours.test",
              legalName: "Mr Federico De Freitas",
              address: "St Helier, Jersey",
              employeeNumber: "D013",
              hourlyRatePence: 1100,
              itisRateBps: 1500,
              taxReferenceCiphertext,
              socialReferenceCiphertext,
              savedAt,
            };
          }
          throw new Error(`Unexpected first query: ${query}`);
        },
        async all() {
          if (query.includes("FROM workforce_shifts")) {
            return { results: [{
              id: "shift-1",
              userId: "worker-1",
              clockInAt: "2026-08-01T00:00:00.000Z",
              clockOutAt: "2026-08-04T01:30:00.000Z",
              breakStartedAt: null,
              breakEndedAt: null,
            }] };
          }
          if (query.includes("FROM workforce_shift_events")) return { results: [] };
          throw new Error(`Unexpected all query: ${query}`);
        },
        async run() { return { success: true }; },
      };
    },
  };
  return { env, queries };
}

test("automatic Salary Advice uses the selected employee ITIS rate, fixed 6% and all saved hours", async () => {
  const { env, queries } = await salaryAdviceEnvironment();
  const advice = await calculateAdminSalaryAdvice(env, adminAuth, {
    userId: "worker-1",
    periodType: "monthly",
    periodStart: "2026-08-01",
    payDate: "2026-08-31",
  });

  assert.equal(advice.allowance.hourlyRate, 11);
  assert.equal(advice.grossTaxablePay, 808.5);
  assert.equal(advice.deductions.itisRate, 15);
  assert.equal(advice.deductions.incomeTax, 121.28);
  assert.equal(advice.deductions.workerSocialSecurityRate, 6);
  assert.equal(advice.deductions.workerSocialSecurity, 48.51);
  assert.equal(advice.deductions.workerSocialSecuritySource, "calculated_from_saved_hours");
  assert.equal(advice.totalsToDate.grossTaxablePay, 808.5);
  assert.equal(advice.totalsToDate.taxPaid, 121.28);
  assert.equal(advice.totalsToDate.source, "calculated_from_saved_hours");
  assert.equal(advice.netPay, 638.71);
  assert.ok(queries.filter((query) => query.includes("FROM workforce_shifts")).length >= 2);
});

test("a monthly Salary Advice calculates one selected worker and excludes invented employer fields", async () => {
  const { env, queries } = await salaryAdviceEnvironment();
  const advice = await calculateAdminSalaryAdvice(env, adminAuth, {
    userId: "worker-1",
    periodType: "monthly",
    periodStart: "2026-08-01",
    payDate: "2026-08-31",
  });

  assert.equal(advice.worker.userId, "worker-1");
  assert.equal(advice.allowance.hours, 73.5);
  assert.equal(advice.allowance.amount, 808.5);
  assert.equal(advice.deductions.incomeTax, 121.28);
  assert.equal(advice.deductions.workerSocialSecurity, 48.51);
  assert.equal(advice.deductions.workerSocialSecuritySource, "calculated_from_saved_hours");
  assert.equal(advice.deductions.total, 169.79);
  assert.equal(advice.netPay, 638.71);
  assert.deepEqual(advice.totalsToDate, {
    grossTaxablePay: 808.5,
    taxPaid: 121.28,
    source: "calculated_from_saved_hours",
  });
  assert.deepEqual(advice.warnings, []);
  const serialized = JSON.stringify(advice);
  assert.doesNotMatch(serialized, /employerSocialSecurity|employerCost|businessTaxReference|businessSocialReference|approved|review/i);
  assert.ok(queries.some((query) => query.includes("s.user_id = ?2")));
  assert.ok(queries.some((query) => query.includes("salary_advice.calculated")));
});

test("a weekly advice also calculates Social Security from saved hours", async () => {
  const { env } = await salaryAdviceEnvironment();
  const advice = await calculateAdminSalaryAdvice(env, adminAuth, {
    userId: "worker-1",
    periodType: "weekly",
    periodStart: "2026-08-24",
    payDate: "2026-08-30",
  });
  assert.equal(advice.period.end, "2026-08-30");
  assert.equal(advice.deductions.workerSocialSecurity, 48.51);
  assert.equal(advice.deductions.workerSocialSecurityRate, 6);
  assert.equal(advice.deductions.workerSocialSecuritySource, "calculated_from_saved_hours");
  assert.deepEqual(advice.warnings, []);
});

test("a 2027 payment warns while the ITIS rate was saved before 2027, because rates expire on 31 December", async () => {
  const request = { userId: "worker-1", periodType: "monthly", periodStart: "2027-01-01", payDate: "2027-01-31" };
  const { env } = await salaryAdviceEnvironment({ savedAt: "2026-12-31T23:59:59.000Z" });
  assert.deepEqual((await calculateAdminSalaryAdvice(env, adminAuth, request)).warnings, ["ITIS_RATE_SAVED_BEFORE_PAY_YEAR"]);
  const { env: renewed } = await salaryAdviceEnvironment({ savedAt: "2027-01-02T09:00:00.000Z" });
  assert.deepEqual((await calculateAdminSalaryAdvice(renewed, adminAuth, request)).warnings, []);
});

test("manual payroll amounts are rejected so the server remains the source of calculation", async () => {
  const common = {
    userId: "worker-1",
    periodType: "weekly",
    periodStart: "2026-08-24",
    payDate: "2026-08-30",
    hourlyRate: 11,
  };
  const noDb = { DB: { prepare() { throw new Error("D1 must not be accessed"); } } };
  await assert.rejects(calculateAdminSalaryAdvice(noDb, adminAuth, common), { code: "INVALID_INPUT" });
  await assert.rejects(calculateAdminSalaryAdvice(noDb, adminAuth, { ...common, itisRate: 15 }), { code: "INVALID_INPUT" });
  await assert.rejects(calculateAdminSalaryAdvice(noDb, adminAuth, { ...common, yearToDateTaxPaid: 1 }), { code: "INVALID_INPUT" });
});

test("automatic calculation rejects every retired manual input", async () => {
  const noDb = { DB: { prepare() { throw new Error("D1 must not be accessed"); } } };
  const common = {
    userId: "worker-1",
    periodType: "monthly",
    periodStart: "2026-08-01",
    payDate: "2026-08-31",
    itisRate: 15,
  };
  await assert.rejects(calculateAdminSalaryAdvice(noDb, adminAuth, common), { code: "INVALID_INPUT" });
  await assert.rejects(calculateAdminSalaryAdvice(noDb, adminAuth, { ...common, workerSocialSecurityRate: 6 }), { code: "INVALID_INPUT" });
  await assert.rejects(calculateAdminSalaryAdvice(noDb, adminAuth, { ...common, weeklyWorkerSocialSecurity: 1 }), { code: "INVALID_INPUT" });
  await assert.rejects(calculateAdminSalaryAdvice(noDb, adminAuth, { ...common, yearToDateGrossTaxablePay: 1 }), { code: "INVALID_INPUT" });
});

test("worker role and obsolete request fields are rejected before calculation", async () => {
  const env = { DB: { prepare() { throw new Error("D1 must not be accessed"); } } };
  await assert.rejects(
    calculateAdminSalaryAdvice(env, { ...adminAuth, user: { ...adminAuth.user, role: "worker" } }, {
      userId: "worker-1", periodType: "weekly", periodStart: "2026-08-24", payDate: "2026-08-30", hourlyRate: 11,
    }),
    { code: "FORBIDDEN", status: 403 },
  );
  await assert.rejects(
    calculateAdminSalaryAdvice(env, adminAuth, {
      userId: "worker-1", periodType: "weekly", periodStart: "2026-08-24", payDate: "2026-08-30", hourlyRate: 11, decision: "approved",
    }),
    { code: "INVALID_INPUT", status: 400 },
  );
});
