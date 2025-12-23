# Risk-Aware Decision System MVP

## Objective and Scope
- Deliver a minimal, production-aligned slice that surfaces a handful of high-signal key risk indicators (KRIs) for one pilot project.
- Prioritize real-time-ish visibility (≤15 minute latency) for schedule variance, cost variance, equipment downtime, and procurement lead-time risk.
- Keep the design cloud/vendor-neutral; all components can run in containers or managed equivalents.

## Target Users
- Project managers: need early warnings and suggested mitigations.
- Procurement and site supervisors: receive targeted actions (expedite requests, resequencing prompts).

## Thin-Slice Architecture
1) **Data capture**
   - CSV/API micro-batches for schedule (planned vs. earned), timesheets/productivity, procurement updates.
   - Optional MQTT/webhooks for equipment runtime/downtime events.
2) **Streaming & storage**
   - Lightweight broker (Kafka/Pulsar/Redis Streams) for change events.
   - Operational datastore: PostgreSQL (partitioned by project/date); Timescale/Influx if telemetry volume is high.
   - Object storage for raw drops and replay.
3) **Risk engine (rules-first)**
   - Deterministic rules for KRIs with freshness checks and debouncing to avoid alert storms.
   - Optional Monte Carlo simulation for schedule with triangular/beta-PERT task durations once data quality is stable.
4) **Decision layer**
   - Single dashboard (Grafana/Metabase/Looker Studio) with traffic-light KRIs and drill-down by work package/location.
   - Notifications via email/Slack/Teams containing driver, timestamp, confidence, and suggested action.
5) **Audit & feedback**
   - Alert/action log with user acknowledgements; capture false positives to tune thresholds.

## Canonical Data Model (MVP subset)
- **Work package**: `work_package(id, project_id, location, description, baseline_hours, baseline_cost)`.
- **Progress event**: `progress_event(id, work_package_id, ts, earned_hours, earned_cost, planned_hours, planned_cost, source)`.
- **Timesheet/productivity**: `timesheet(id, work_package_id, ts, actual_hours, crew, source)`.
- **Procurement status**: `proc_event(id, item, work_package_id, required_date, promised_date, status, source)`.
- **Equipment telemetry (optional)**: `equipment_event(id, asset_id, work_package_id, ts, state, meter, source)`.

## Example Event Payloads
```json
{
  "type": "progress_event",
  "work_package_id": "WP-102",
  "ts": "2025-02-18T10:05:00Z",
  "earned_hours": 120,
  "planned_hours": 140,
  "earned_cost": 180000,
  "planned_cost": 190000,
  "source": "primavera-export"
}
```

```json
{
  "type": "proc_event",
  "item": "Steel beams",
  "work_package_id": "WP-205",
  "required_date": "2025-03-01",
  "promised_date": "2025-03-10",
  "status": "delayed",
  "source": "erp-api"
}
```

## KRI Logic (rules-first)
- **Schedule variance**: alert if `earned_hours / planned_hours < 0.9` for 3 consecutive days.
- **Cost variance**: alert if `earned_cost / planned_cost < 0.9` or burn rate exceeds baseline by 15% week-over-week.
- **Procurement risk**: alert if `promised_date > required_date` and the work package is on/near critical path.
- **Equipment downtime**: alert if `state = "down"` for more than 60 minutes during scheduled hours.
- **Data freshness guard**: suppress alerts if source data is older than 24 hours.

### Sample SQL for schedule variance (PostgreSQL)
```sql
INSERT INTO alerts (project_id, work_package_id, kpi, ts, severity, details)
SELECT
  wp.project_id,
  pe.work_package_id,
  'schedule_variance' AS kpi,
  NOW() AS ts,
  'high' AS severity,
  jsonb_build_object(
    'earned_hours', pe.earned_hours,
    'planned_hours', pe.planned_hours,
    'ratio', pe.earned_hours / NULLIF(pe.planned_hours, 0)
  ) AS details
FROM progress_event pe
JOIN work_package wp ON wp.id = pe.work_package_id
WHERE pe.ts::date >= CURRENT_DATE - INTERVAL '3 days'
GROUP BY wp.project_id, pe.work_package_id
HAVING AVG(pe.earned_hours / NULLIF(pe.planned_hours, 0)) < 0.9;
```

## Dashboard MVP
- Project overview: traffic-light cards for each KRI with last update time.
- Drill-down: table by work package/location with variance, driver, and recommended action.
- Action log: list of alerts, acknowledgements, and resolutions.

## Delivery Sprints
1) **Sprint 1–2**
   - Stand up Postgres schema and object storage; ingest schedule/progress and timesheets via CSV/API drops.
   - Implement rule evaluation as a cron job or lightweight worker; deliver initial dashboard and email/Slack alerts.
2) **Sprint 3–4**
   - Add procurement feed and equipment downtime events; refine thresholds based on pilot feedback.
   - Add freshness checks and alert debouncing; enable one closed-loop action (procurement expedite ticket).
3) **Sprint 5+**
   - Introduce Monte Carlo schedule simulation and variance trend extrapolation.
   - Expand to IoT/vision sources once data reliability is proven; add RBAC and hardening for production.

## Success Metrics (MVP)
- Reduction in time-to-detect and time-to-mitigate leading risks on pilot projects.
- Decrease in schedule and cost variance compared to baseline.
- Alert precision (actionable vs. noise) and user adoption (acknowledged/acted alerts).
- Data freshness: percentage of KRIs computed with data newer than 24 hours.
