// Run with: npm test
// Rules that need no model: proactive outreach, repeat contacts, the handover packet and the metrics.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assessAlert, fleetPattern } from "../src/outreach.js";
import { createTools } from "../src/tools.js";
import { computeMetrics } from "../src/metrics.js";

const load = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const fleet = load("../data/fleet.json");
const bike = (vin) => fleet.find((b) => b.vin === vin);
const alertOf = (vin, code) => bike(vin).telemetry_alerts.find((a) => a.code === code);
const setup = (date = "2026-11-12") => createTools({ kb: load("../data/kb.json"), fleet, parts: load("../data/parts.json"), asOf: () => new Date(date + "T00:00:00Z") });
const tool = (tools, name) => tools.find((t) => t.name === name);

test("Rising battery imbalance (B12): high severity, high confidence, contact now with a person approving", () => {
  const r = assessAlert({ alert: alertOf("ARCE1ES25A0001842", "B12"), vehicle: bike("ARCE1ES25A0001842"), fleet });
  assert.equal(r.severity, "high");
  assert.equal(r.confidence, "high");
  assert.equal(r.action, "contact_now");
  assert.equal(r.human_approval, true);
});

test("Motor over-temperature (M04) rising on road rides: low severity, automated notice", () => {
  const r = assessAlert({ alert: alertOf("ARCE1ES24E0001203", "M04"), vehicle: bike("ARCE1ES24E0001203"), fleet });
  assert.equal(r.severity, "low");
  assert.equal(r.action, "automated_notice");
});

test("Fleet pattern groups the same code by firmware", () => {
  const p = fleetPattern(fleet, "M04");
  assert.equal(p.bikes_affected, 2);
  assert.equal(p.by_firmware["2.4.0"], 2);
});

test("A single, stable low-severity alert is only monitored", () => {
  const r = assessAlert({ alert: { code: "C07", occurrences_last_30_days: 1, trend: "stable" }, vehicle: bike("ARCE1ES24B0000925"), fleet });
  assert.equal(r.action, "monitor");
});

test("A safety-critical code never waits for more data", () => {
  const r = assessAlert({ alert: { code: "B30", occurrences_last_30_days: 1, trend: "stable" }, vehicle: bike("ARCE1ES24B0000925"), fleet });
  assert.equal(r.action, "escalate_safety");
});

test("The same issue coming back is not closed twice: it goes to a person", () => {
  const { tools, cases } = setup();
  const vin = "ARCE1ES24B0000925";
  tool(tools, "log_case").execute({ vin, category: "service", summary: "Charging stops at 80%", resolution: "Charge limit reset in the app" });
  assert.throws(() => tool(tools, "log_case").execute({ vin, category: "service", summary: "Charging stops at 80% again", resolution: "Reset again" }), /Repeat contact/);
  tool(tools, "escalate_to_human").execute({ vin, category: "service", priority: "P2", summary: "Charging stops at 80% again", reason: "Repeat contact",
    what_rider_tried: "Reset the charge limit twice", diagnosis: "Possible charger or BMS fault", confidence: "medium", safety_advice_given: "none needed" });
  const m = computeMetrics(cases);
  assert.equal(m.repeat_contacts, 1);
  assert.equal(m.ai_resolution_with_quality_floor_pct, 0);
  assert.equal(m.autonomy_rate_pct, 50);
});

test("The handover packet carries the bike data, the warranty status and what the rider tried", () => {
  const { tools } = setup();
  const vin = "ARCE1ES25A0001842";
  tool(tools, "check_warranty").execute({ vin, component: "battery", cause: "unknown", safety_symptom: true });
  const r = tool(tools, "escalate_to_human").execute({ vin, category: "safety", priority: "P1", summary: "Smoke after charging", reason: "Safety",
    what_rider_tried: "Unplugged the charger", diagnosis: "Battery thermal event", confidence: "medium", safety_advice_given: "Stop riding and keep away from the bike" });
  assert.equal(r.handover.vehicle.firmware, "2.4.0");
  assert.equal(r.handover.vehicle.telemetry_alerts[0].code, "B12");
  assert.equal(r.handover.warranty.decision, "escalate_safety");
  assert.equal(r.handover.what_rider_tried, "Unplugged the charger");
  assert.equal(r.handover.agent_diagnosis.confidence, "medium");
});
