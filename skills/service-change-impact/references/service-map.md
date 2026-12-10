# Service map (excerpt)

All services are Python and Flask. Each `service.yaml` is the source of truth.

| Service | Port | Calls over HTTP | Publishes | Subscribes to |
|---------|------|-----------------|-----------|---------------|
| `patients-service` | 8100 | identity, auth, audit-log, notifications, demographics, appointments, ehr, eligibility | `patient.created`, `patient.updated`, `audit.event` | `identity.user.created` |
| `providers-service` | 8200 | identity, audit-log, erp-hr, demographics | `audit.event` | `identity.user.created` |
| `appointments-service` | 8600 | patients, providers, appointment-slots, room-booking, notifications, audit-log | `appointment.booked`, `appointment.cancelled`, `audit.event` | none |
| `appointment-slots-service` | 8601 | provider-schedule, audit-log | `audit.event` | `appointment.booked`, `appointment.cancelled` |
| `notifications-service` | 9000 | patient-communications, patients, audit-log | `notification.requested`, `audit.event` | `appointment.booked`, `appointment.cancelled`, `lab.result.available`, `invoice.issued`, and others |

## Reading the table
- A change to `appointment.booked` reaches `appointment-slots-service` and `notifications-service`.
- A change to a `patients-service` path reaches every service with `patients` in its HTTP calls, such as `appointments-service` and `notifications-service`.
- Every service publishes `audit.event`. Treat its payload as shared by all of them.
