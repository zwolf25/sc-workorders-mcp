# Work order status lifecycle

Source: shared Second Brain wiki `work-order-creation-and-lifecycle.md`, section 1 (from ServiceChannel University).

Each work order has a main status (Open, In Progress, Completed) plus an optional extended status, shown as Main/Extended. Void is separate: a subscriber cancellation not available to providers.

| Status | Extended status | Meaning |
|---|---|---|
| Open | none | Generated, not yet accepted by a provider |
| Open | Declined | Provider turned down the job. Must be reassigned |
| In Progress | Dispatch Confirmed | Provider accepted the work order |
| In Progress | On Site | Provider arrived at the location |
| In Progress | Parts on Order | Provider needs additional parts |
| In Progress | Incomplete | Provider says a follow-up visit is needed |
| In Progress | Unsatisfactory | Location user or FM judged the completed work unacceptable |
| In Progress | Waiting for Quote | Provider submitted a price quote for extra resources |
| In Progress | Waiting for Approval | A proposal exists and is not yet approved (automatic) |
| In Progress | Proposal Approved | The proposal was approved (automatic) |
| Completed | none | Work done, no feedback required (billable) |
| Completed | Pending Confirmation | Awaiting location user or FM feedback before becoming billable (automatic) |
| Completed | Confirmed (green) | Feedback given or feedback window expired. Billable, invoice-ready |
| Completed | Confirmed (blue) | Provider has submitted the invoice for payment |
| Completed | Cancelled | Withdrawn, no service needed (NTE typically $0) |
| Completed | No Charge | Completed with no service fee (NTE typically $0) |
| Void | none | Subscriber-side cancellation. Admins can void by default. Non-admins need the Power User secondary role |

Rules:
- Only Completed and Completed/Confirmed are billable. Other Completed extended statuses are non-billable.
- Waiting for Approval, Proposal Approved and Pending Confirmation are set automatically and should not be edited by hand.
- Extended statuses are subscriber-configurable. The list above is the typical set, so a given subscriber may have more.
- Recall: same problem within 30 days of resolution. Marking a WO as a recall zeroes the NTE and links it to the original tracking number.
- Excessive Calls: several repair requests for the same trade at one location within 30 days are flagged.

Observation, not a definition: in the sandbox2 data, only OPEN, IN PROGRESS and COMPLETED have been seen as the primary status, and INVOICED has not appeared.
