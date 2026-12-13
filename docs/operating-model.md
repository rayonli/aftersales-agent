# Operating model: aftersales as a product

The agent is one part of an aftersales organisation. This page sets out the model it was built for, in four parts (people, product, processes and communication) and the numbers it is run on. Next to each idea is the part of this repository that puts it into practice, where there is one.

These are hypotheses built from public information about the role. They are meant to be tested against a real company's data.

## Vision

- Aftersales is a product, not a department.
- The best ticket is the one that never arrives.
- Today's service stays excellent while tomorrow's is built.

## Product: what riders and dealers get

| Idea | In this repository |
|---|---|
| The AI agent resolves routine rider and dealer requests end to end | The agent loop and its tools ([`src/tools.js`](../src/tools.js)) |
| Telemetry flags faults before the rider notices | `get_vehicle` returns telemetry alerts; `plan_outreach` decides what to do with them |
| Warranty decided by fixed rules, checked automatically | [`src/warranty.js`](../src/warranty.js): the model never decides coverage |
| Self-service for parts, repair orders and dealers | `check_parts` by region |
| A support kit ready for every new model launch | Knowledge base ([`data/kb.json`](../data/kb.json)), test fleet and evals per model |

## Processes: how it runs, safely

| Rule | In this repository |
|---|---|
| **Safety is never autonomous.** Battery, brake or structural risk goes to a person at P1. | `escalate_safety` in the warranty and outreach rules |
| **Contact riders by severity and confidence.** A false alarm costs trust and dealer time; a missed safety fault costs far more. | [`src/outreach.js`](../src/outreach.js): the matrix below |
| **Automate only what stays resolved.** If the same issue comes back within 30 days, the agent cannot close it again. | `log_case` refuses a repeat contact and asks for an escalation |
| **Full handover.** The person who takes over gets the bike data, the warranty status, what the rider tried, the agent's diagnosis and confidence, and the safety advice given. | The handover packet in `escalate_to_human` |
| **Evals before every change.** | `npm test` (rules) and `npm run eval` (full agent) |
| **Every decision is traceable.** | Each case records who closed it, why, and the reasons from the rules |
| **Patterns go to Engineering.** Join VIN, error code, part, firmware and conditions to tell a real fault from noise. | `fleetPattern` groups alerts by firmware |

Proactive outreach matrix:

|  | Low confidence | High confidence |
|---|---|---|
| **High severity** | A person reviews the data; inspect sample bikes | Contact the rider now, with a message a person approves |
| **Low severity** | Monitor and gather data | Automated notice; fix at the next service |

Roll-out in phases: days 1 to 30, measure the current baseline; days 31 to 60, shadow mode in low-risk categories (the agent proposes, a person approves); days 61 to 90, autonomy category by category when evals and satisfaction hold; then warranty, dealers and predictive outreach.

## People

- Service, Parts and Technical work to one global service standard, with local know-how in each region.
- The people closest to the work help design each change.
- As the agent takes the repetitive requests, people move to higher-value work: escalations, dealer training and root causes with Engineering.
- Coaching for AI-first ways of working.

## Communication: everyone involved

| Who | How they hear about changes |
|---|---|
| The team | A short weekly meeting per region and a change log of what the agent handles now |
| Dealers | A bulletin and training before each change |
| Riders | Proactive safety notices and updates on their open case. The agent tells them who takes over, by when, and what to do meanwhile |
| Engineering and Product | A weekly report of the most frequent faults |
| Leadership | A monthly review of the KPIs and a log of decisions |

Every change goes out with the same four answers: who it affects, what changes, when, and how to give feedback.

## Measured by

| KPI | Direction | In this repository |
|---|---|---|
| Time back on the bike | ↓ | Not measured by the prototype |
| First-time fix rate | ↑ | Not measured by the prototype |
| AI resolution with a quality floor: closed by the agent and did not come back | ↑ | `ai_resolution_with_quality_floor_pct` in [`src/metrics.js`](../src/metrics.js) |
| North star: tickets per 100 bikes, while NPS goes up | ↓ | Not measured by the prototype |
