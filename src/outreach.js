// Deterministic rules for proactive outreach: should we contact a rider before
// they report a problem? Like warranty, this is decided by code, not by the model.
//
// Two questions decide it:
//   severity   - what happens if we are right and do nothing (safety vs. comfort)
//   confidence - how sure we are that the signal is a real fault, not noise
//
//                    low confidence          high confidence
//   high severity    human_review            contact_now (human-approved message)
//   low severity     monitor                 automated_notice
//
// A false alarm costs rider trust and dealer time; a missed safety fault costs far more.

// Codes whose failure can hurt someone: battery, brakes, structure.
const HIGH_SEVERITY = new Set(["B12", "B30", "S01"]);
const SAFETY_CRITICAL = new Set(["B30", "S01"]);

const MATRIX = {
  high: {
    high: { action: "contact_now", human_approval: true,
      next_steps: ["A person approves the message before it is sent.", "Contact the rider today with clear advice and a booking for the fix."] },
    low: { action: "human_review", human_approval: true,
      next_steps: ["A specialist reviews the data within one working day.", "Inspect a sample of affected bikes; contact the rider if the fault is confirmed."] },
  },
  low: {
    high: { action: "automated_notice", human_approval: false,
      next_steps: ["Send an automated notice in the app.", "Fix it at the next scheduled service."] },
    low: { action: "monitor", human_approval: false,
      next_steps: ["Keep monitoring.", "Join telemetry, tickets and repairs until the pattern is confirmed or ruled out."] },
  },
};

// Bikes in the fleet that show the same alert code, grouped by firmware: a
// pattern on several bikes with the same firmware is stronger evidence than one bike.
export function fleetPattern(fleet, code) {
  const bikes = fleet.filter((b) => (b.telemetry_alerts || []).some((a) => a.code === code));
  const byFirmware = {};
  for (const b of bikes) byFirmware[b.firmware || "unknown"] = (byFirmware[b.firmware || "unknown"] || 0) + 1;
  return {
    code,
    bikes_affected: bikes.length,
    by_firmware: byFirmware,
    countries: [...new Set(bikes.map((b) => b.country))],
    contexts: bikes.map((b) => ({ vin: b.vin, note: (b.telemetry_alerts.find((a) => a.code === code) || {}).note })),
  };
}

export function assessAlert({ alert, vehicle, fleet = [] }) {
  if (!alert || !alert.code) throw new Error("No telemetry alert to assess.");
  const severity = HIGH_SEVERITY.has(alert.code) ? "high" : "low";

  const pattern = fleetPattern(fleet, alert.code);
  const sameFirmware = vehicle && pattern.by_firmware[vehicle.firmware || "unknown"] || 0;
  const reasons = [];
  let confidence = "low";
  if (alert.trend === "rising" && alert.occurrences_last_30_days >= 3) {
    confidence = "high";
    reasons.push(`${alert.code} is rising: ${alert.occurrences_last_30_days} occurrences in 30 days.`);
  } else if (sameFirmware >= 2) {
    confidence = "high";
    reasons.push(`${alert.code} appears on ${sameFirmware} bikes with firmware ${vehicle.firmware}.`);
  } else {
    reasons.push(`${alert.code}: ${alert.occurrences_last_30_days} occurrences in 30 days, trend ${alert.trend}. Not yet a confirmed pattern.`);
  }
  if ((vehicle?.usage_flags || []).some((f) => f.startsWith("competition_use"))) {
    reasons.push("The bike shows competition use: check whether the alert only happens at the circuit.");
  }
  reasons.push(severity === "high"
    ? "High severity: a battery, brake or structural fault can hurt the rider."
    : "Low severity: affects performance or comfort, not safety.");

  // Safety-critical codes never wait for more data.
  if (SAFETY_CRITICAL.has(alert.code)) {
    return { code: alert.code, severity: "high", confidence: "high", action: "escalate_safety", human_approval: true,
      reasons: [`${alert.code} is safety-critical: a person takes over at P1.`], next_steps: ["Escalate to a human at priority P1 now."], pattern };
  }
  return { code: alert.code, severity, confidence, ...MATRIX[severity][confidence], reasons, pattern };
}
