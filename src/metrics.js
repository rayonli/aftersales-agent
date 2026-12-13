// The numbers the desk is run on. AI resolution only counts with a quality floor:
// a case the agent closed that came back (a repeat contact) is not a resolution.

export function computeMetrics(cases) {
  const total = cases.length;
  const byAgent = cases.filter((c) => c.status === "Resolved by agent");
  const escalated = cases.filter((c) => c.status === "Escalated to human");
  const reopened = byAgent.filter((c) => c.reopened);
  const stayedResolved = byAgent.length - reopened.length;
  const pct = (n) => (total ? Math.round((n / total) * 100) : null);
  const count = (list, key) => list.reduce((acc, c) => ((acc[c[key]] = (acc[c[key]] || 0) + 1), acc), {});

  return {
    total_cases: total,
    resolved_by_agent: byAgent.length,
    escalated: escalated.length,
    autonomy_rate_pct: pct(byAgent.length),
    // The KPI that matters: closed by the agent AND did not come back.
    ai_resolution_with_quality_floor_pct: pct(stayedResolved),
    repeat_contacts: cases.filter((c) => c.repeat_of).length,
    escalations_by_priority: count(escalated, "priority"),
    escalations_by_category: count(escalated, "category"),
  };
}
