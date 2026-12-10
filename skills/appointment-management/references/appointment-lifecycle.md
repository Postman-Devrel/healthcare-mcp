# Appointment lifecycle

| Status | How it gets set |
|--------|-----------------|
| `active` | Default when the appointment is booked |
| `checked_in` | The check-in action |
| `cancelled` | The cancel action |
| `inactive` | A delete (soft delete: the record stays) |

## Cancel, delete or update?
- **Cancel** sets the status to `cancelled` and returns the full record. Use it when a visit won't happen.
- **Delete** is a soft delete: the status becomes `inactive`. It still announces a cancellation, so the slot reopens. Use it only to remove a record created by mistake.
- **Update** with a new status also announces a cancellation. Don't use it to change the status.

## What happens after
- A cancellation reopens the slot in the slots service and sends a notification to the patient.
- Cancelling an already cancelled or checked-in visit succeeds and sends the announcement again. Check the status first.
- Every booking, cancellation and check-in is written to the audit log.

## Services involved
Appointments (port 8600) works with patients, providers, appointment slots (8601), room booking, notifications and the audit log.
