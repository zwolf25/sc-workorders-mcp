# Invoice and proposal statuses

Sources: shared Second Brain wikis `invoice-lifecycle-and-creation.md` (Invoice Statuses), `proposals-workflow-and-rfps.md` (Proposal statuses, Available Actions), `work-order-proposal-invoice-api-sb2-verified.md` (API behavior on SB2 only).

## Invoice
| Status | Meaning |
|---|---|
| Open | Submitted by the provider, awaiting review |
| Reviewed | Multi-level approval: approved at a lower level, awaiting the next approver |
| Approved | Reviewed and accepted, moves toward payment |
| Rejected | Costs or details not agreed. The provider must submit a new invoice. Rejected invoices are not edited and resubmitted |
| On Hold / Disputed | Needs further review. Disputed means the entered tax failed system tax validation (needs the Tax Validation module) |
| Paid | Paid through EasyPay or marked paid manually |

Two invoices can exist for one work order only if the first was rejected or voided by the provider.

## Proposal
| Status | Meaning |
|---|---|
| Open | Submitted, no action taken |
| On Hold | Needs further review before approve or reject. Cannot be set when the linked WO is Completed under multi-level approval |
| Reviewed | Multi-level proposals only: approved at a lower level, final action pending |
| Approved | Accepted. The provider is notified. The WO moves to In Progress / Proposal Approved |
| Rejected | Declined |

A proposal can be standalone (not tied to a work order) or created from a work order. When several proposals exist on one WO, approving one allows the rest to be batch-rejected. Approved and rejected proposals leave the "act on" list and show only in Proposal History.

## RFP (not exposed by the sc-workorders MCP yet)
Open (no proposals), Some PRPs (at least one submitted), All PRPs (every invited provider submitted), Closed (a submitted proposal was approved).

## API behavior verified on SB2 (not tested on Production)
- A hold does not block approval. An On Hold proposal or invoice can still be approved through the API, so an integration must check for On Hold itself.
- Work order link, unlink, follow-up and recall are separate mechanisms. Whether a recall is stored is unconfirmed.

## MCP data shape (observed in sc-workorders-mcp)
- Invoice status is an upper-case string. Proposal status is Title Case.
- Invoice to work order: `WoTrackingNumber`. Proposal to work order: `WorkOrder/Id`, null until linked.
- Proposals expose category totals only, no itemized lines on any route.
