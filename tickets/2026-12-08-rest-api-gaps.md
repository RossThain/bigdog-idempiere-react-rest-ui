---
type: task
status: blocked
opened: 2026-12-08
---
# What the REST API can't do yet that ZK does

## Goal
Each ZK behaviour below works in this UI. Today the REST API (`idempiere-rest`) has no call for
it, so the UI leaves it out. Each needs a server endpoint, in `idempiere-rest` or as our own
plugin. Strike an item off here when its endpoint exists and the UI uses it.

| What ZK does | What REST lacks | How much it is used (local database) | What the UI does now |
|---|---|---|---|
| Print on a tab with no print process (AD_Tab.AD_Process_ID empty): prints the table's default print format for the record (`ReportCtl.startStandardReport`) | A print format can be chosen only while running a process (`print-format-id`); there is no call that prints a record with a print format and no process | Every tab without a print process | Print is disabled |
| Info window processes (AD_InfoProcess): run a process on the rows selected in the results, which ZK writes to T_Selection | No way to send a selection with a process run (`record-id` is one record) | 37 active | Not shown |
| Range criteria (AD_InfoColumn.IsRange): a From and a To editor, searched as `>= from AND <= to` | `$parameters` takes one value per column, compared by its one query operator | 1 (Sales Price Variance, DateOrdered) | Shown as one editor, searched by its operator |
| Two criteria on one column, `>=` and `<=` | `$parameters` is by column name and `InfoWindow.getSQLFilter` takes the first column of that name, the result column | 7: Order Info and Invoice Info (date, Grand Total), Payment Info (date, amount), Shipment Info (date) | Open issue: both boxes shown with one label, sharing one value; a date matches only that day, an amount fails with a 500 |
| Criteria defaults that are SQL (`@SQL=...`), evaluated on the server when the info window opens | No call evaluates a default; the columns endpoint returns the text | 8 (e.g. Business Partner Info's Customer and Vendor) | Left empty |
| Process parameter defaults that are SQL (`@SQL=...`) | Same: nothing evaluates a default | Not counted | Left empty |
| Find on a detail tab, and zoom to a detail record: the tab narrowed to the records asked for | `GET /windows/{w}/tabs/{tab}/{id}/{child}` ignores `$filter`: every record under the parent comes back (checked: `C_Year_ID eq 1000002` and `FiscalYear eq '2013-2014'` on Calendar Year and Period's Year tab both return all 18 years). Cause not found yet: `GridTab.query` drops a detail tab's query when the parent's link value changed (`setQuery(null)`), but sending the same request twice still ignores it | Every detail tab | Zoom reads the detail tab's pages until the record turns up and selects it; Find on a detail tab narrows nothing |
| Opening a tab two or more levels down (Calendar > Year > Period > Period Control) under any parent | The same call answers 404 "No record found" for a parent whose own parent isn't the first row the server lands on: `.../tabs/period/1000000/period-control` (Jan-14, in year 2013-2014) fails, `.../tabs/period/1000249/...` (a period of the first year) works. `WindowResourceImpl.load` restricts each parent tab by key; the cause is likely the same as the row above, not confirmed | Every window with three or more tab levels | The tab shows the server's error |
| Lookups whose table reference has a where clause (AD_Ref_Table.WhereClause) list only the records it allows | `/models` can't apply the clause | 975 active columns | The field is read-only |
| `@SQL=` display, read-only and mandatory logic | Nothing evaluates it | 7 fields, 3 columns | Treated as having no logic; the server still checks on save |
| Find on virtual (SQL) or encrypted columns | The server can't filter them | Not counted | Left out of Find |
| A search field's validation rule narrows its info popup's results | `GET /infos/{slug}` takes no filter, validation rule or field context | Fields with a search info window | The popup shows all results; a chosen record that breaks the rule is refused when it's set |
| Record search definitions of type Query, or a Table one with a Query (AD_SearchDefinition) | The query is SQL; REST can't run it | 1 (Business Partner Search, `/BP`) | Left out |
| Activities gadget (`/zul/docstatus.zul`): counts the records each PA_DocumentStatus line's SQL WhereClause matches | `$filter` has no subqueries, column comparisons or SQL functions; `$valrule` needs a saved AD_Val_Rule. 8 of the 20 lines can't be written as a `$filter`, including Request and Workflow Activities | 20 active lines | Shows "no screen" |
| An inactive PA_DashboardContent_Access row hides a gadget from a role; ZK adds new gadgets to saved preferences unless an inactive preference holds them back | `/models` returns only active rows | Not counted | The gadget shows anyway; a new gadget shows only after ZK adds it |
| Running Jobs refreshes when a job starts or ends | REST doesn't pass on server events | — | Refreshes only on its button |
| Language choice on the login screen (AD_Language.IsLoginLocale) | Before login the server answers only `/auth/*`, and none of those lists languages | — | The Language line shows from the second login in a browser, with the languages read after the first |
| Change Role without the password | The role list needs the login's own token | — | Kept in memory; after a reload it asks for the password |
| Run as Job for a process that may not run twice at once | The server takes the new job for one already running, refuses it and leaves it marked as running | — | Not offered for those |
| Login heading, logos and Help link (`LoginHeader`, `ZK_LOGO_LARGE`, `ZK_LOGO_SMALL`, `LOGIN_HELP_URL`) | Can't be read before login | — | Built-in iDempiere defaults |

Not REST gaps, noted so they aren't mistaken for one:
- Processes that open a form (AD_Process.AD_Form_ID) are left out of `/processes`, but
  `/models/ad_process` gives AD_Form_ID, and the UI opens the registered form opener.
- Related info windows (AD_InfoRelated) have `/infos/{slug}/relateds`; none are set up locally,
  so the UI doesn't show them yet.

## Decisions
- 2026-12-08: the UI doesn't fake these (no extra parameters, no client-side SQL). They wait for a
  server endpoint.

## Findings
- 2026-12-08: found while building phase 8 (`2026-12-08-phase-8-processes-reports-info.md`).
  Checked against `idempiere-rest`'s `ProcessResourceImpl`, `json/Process.java`,
  `WindowResourceImpl.printTabRecord` and `info/InfoWindow.java`.
- 2026-12-08: the detail tab `$filter` and deep tab rows found while building zoom; requests sent
  on the local server.
- 2026-12-18: added the table rows from "Lookups whose table reference has a where clause" down, collected from code comments,
  `docs/react-ui-and-callouts.md` and the Activities gadget check (`$filter` operators read in
  `ODataUtils`; PA_DocumentStatus where clauses read on the local database). The same list,
  grouped by area, with the two server changes that would close most of it, is
  `docs/backend-limitations.md`.

## Next step
Decide whether these endpoints go in a plugin of their own or upstream in `idempiere-rest`.
