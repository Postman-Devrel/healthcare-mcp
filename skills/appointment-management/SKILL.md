---
name: appointment-management
description: Find a free slot, book, check in or cancel a patient's appointment through the clinic's appointments service. Use when the user asks to schedule, move, cancel or check in a visit.
---

# Appointment management

All data in this service is fictional. Follow `patient-privacy` before you touch a patient record.

1. Identify the patient by ID and ask for the visit type, the provider (or "any") and the acceptable dates.
2. Look for free slots in the appointment-slots service and offer at most three options.
3. Book the slot the patient picks, with their explicit yes. Never book on a guess.
4. To cancel, use the cancel action, not a delete. Read `references/appointment-lifecycle.md` first: a delete looks like a cancellation downstream but leaves a different status behind.
5. On the day of the visit, check the patient in. Don't check in a cancelled visit.
6. Give the confirmation back with `templates/appointment-confirmation.md`: patient ID, date, time, provider and location.

If a booking fails because the slot was taken, fetch fresh slots and offer new ones. Don't retry the same slot.
