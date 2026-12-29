# What needs a back-end change

This UI works with a standard iDempiere and its REST plugin (`idempiere-rest`) as they are. This
page lists every ZK behaviour the UI can't match for that reason: what ZK does, what REST lacks,
what the UI does instead, and what kind of server change would close the gap. Until a change is
made the UI doesn't fake it: no client-side SQL, no extra parameters (decided 8 Dec 2026).

Counts are from one test database, 18 Dec 2026; yours will differ. The requests that show
each window and print gap are in `tickets/2026-12-08-rest-api-gaps.md`.

Almost every gap has the same cause: **ZK runs SQL from the dictionary on the server, and REST has
no call that runs it.** `$filter` supports only `eq neq gt ge lt le in`, `contains`, `startswith`,
`endswith`, `tolower`, `toupper` and `and or`, and `not` only in front of `contains`, `startswith` or
`endswith` (not a comparison or a bracketed group). It has no subqueries (`EXISTS`, `IN (SELECT …)`),
no column-to-column comparisons and no SQL functions. The only way to send SQL is `$valrule`, which
needs an AD_Val_Rule record already saved on the server.

## Windows

| ZK behaviour | What REST lacks | What the UI does | Used locally |
|---|---|---|---|
| Lookups whose table reference has a where clause (AD_Ref_Table.WhereClause) list only the records it allows | `/models` can't apply the clause | Simple clauses (comparisons, lists, null checks, the login client) are sent as a `$filter` (`src/rest/whereClause.ts`). With any other, such as a subquery, the field is read-only | 153 of 934 shown table and search fields in GardenWorld |
| `@SQL=` display, read-only and mandatory logic | Nothing evaluates it | Treated as having no logic. The server still checks on save | 7 fields, 3 columns |
| Find on a detail tab, and zoom to a detail record | `GET /windows/{w}/tabs/{tab}/{id}/{child}` ignores `$filter` | Find narrows nothing. Zoom pages through the tab until it finds the record | Every detail tab |
| Tabs three or more levels down (Calendar > Year > Period > Period Control) | The same call answers 404 unless the grandparent is the first row the server lands on | The tab shows the server's error | Every window with 3+ tab levels |
| Print on a tab with no print process (AD_Tab.AD_Process_ID empty) prints the table's default print format | No call prints a record with a print format and no process | Print is disabled | Every tab without a print process |
| The toolbar's Report runs a print format over the tab's current query (AReport) | No call runs a print format without a process, let alone over a query | Report is disabled | Every tab |
| Customize saves a user's grid columns on the server (AD_Tab_Customization), for every computer and for ZK | The table's access level is System only, so `/models` answers 403 to a user's role writing it. ZK saves it inside the server | The layout is saved in the browser. One the user made in ZK is used until then | — |
| Export offers a 2Pack file as well as CSV and Excel | The server builds a 2Pack, and no call returns one | Only CSV and Excel (.xlsx) | Every tab |
| Import File Loader imports a CSV file into any tab, with no template | The only call that runs the importer is the Import CSV Process, which takes an AD_ImportTemplate. The app could make one and delete it after, but that needs the right to make templates and shows them to others meanwhile, so it doesn't | Import File Loader is disabled. CSV Import File Loader works, with a template | Every tab |
| CSV Import File Loader needs only a template the role may use | The import runs as a process, so the role also needs access to Import CSV Process | The dialog shows the server's refusal | — |
| The attribute dialog's New buttons take the next lot or serial number from its control (M_LotCtl, M_SerNoCtl) | The server takes a number under a lock. Over `/models` it would be read and written back in two calls, so two users could get the same one | No New buttons: the lot or serial number is typed, or the lot chosen | No set with a control in use |
| A Resource Assignment field (Assignment, on order, invoice and expense lines) opens the resource's calendar to book time | The plugin has no converter for the type: the field is left out of every answer, and one sent is ignored without an error | Empty and read-only | 8 fields |
| The Payment Rule button takes a payment for the chosen rule | No call runs the payment form | Payment Rule is a list, with no button | 10 fields |
| With DOCACTIONBUTTON_SHOWACTIONNAME set to Y, the document action button shows the next action ("Complete") | A button column's value is left out of every answer | The button shows the field's name. Set to N, the default, it is "Document Action" as in ZK | — |
| Archive's "All Reports" opens every report archived for the table | The archive content call (`/models/{table}/{id}/archives/{archiveId}`) serves an archive only through its own record, and reports archived with no record (Record_ID 0) have none | Listed but can't be opened | 8 of 13 archived reports |
| Archive on a business partner also counts archives that name the partner (AD_Archive.C_BPartner_ID) | `/models/c_bpartner/{id}/archives` lists only the partner's own archives | Only the partner's own | — |
| A field's right-click menu has Field Suggestions, to propose another name or help text for it (AD_FieldSuggestion) | `/models/ad_fieldsuggestion` answers 403 to a user's role | Left out of the menu | Every field |
| A field's right-click menu has Drill Assistant, which runs reports and print formats on the field's value | No call runs a print format without a process | Left out of the menu | Every lookup field |
| A Value Preference fills the next new record at once | The server reads preferences only at login | Saved where ZK saves it; the message says it applies from the next login | — |
| Quick entry (New and Update on a lookup's menu) saves the record and its contact and address together, or none | Each record is saved by its own call | The main record is saved first. If a detail record is refused, the main one stays, and saving again carries on from there | Business Partner, Element and User Preference windows |
| An info window's All / Any checkbox: whether a result must match every criterion or any of them | `/infos/{slug}` always joins the criteria with AND (`InfoResourceImpl` passes `true` to `InfoWindow`) | No checkbox; every criterion must match | Every info window |
| An info window's criteria start with the opening record's lookups (Order Info's Business Partner, `@C_BPartner_ID@`) | Nothing evaluates a default; the columns endpoint returns its text | Yes/no, text and number defaults of one variable are worked out here (`@IsSOTrx:Y@`); lookups start empty | Order Info, Business Partner |
| A callout empties a field (the address, for a partner with none) | An unsaved answer leaves out empty fields and those hidden by display logic alike | A lookup with no display logic that is left out is emptied; other fields keep what they showed | — |
| Find on virtual (SQL) or encrypted columns | The server can't filter them | Left out of Find | Not counted |
| Find's Advanced tab joins a row with AND NOT or OR NOT, negating the row, or the group its brackets open (MQuery puts NOT before the brackets) | `$filter` takes `not` only before `contains`, `startswith` or `endswith`: `not (A eq 1 or B eq 2)` and `not A eq 1` are refused (checked on the local server, 18 Dec 2026) | Only AND and OR. It could be done without the server by sending the opposite condition (= as Not Equal, a group's AND and OR swapped), not done for now | — |
| Find's Advanced tab searches a child tab's columns (its Tab column) | That is an `EXISTS` subquery | Only the tab's own columns | — |
| Find's Like matches the whole text unless a % is typed | `$filter` has no plain LIKE; `startswith` always adds a % at the end | Like finds anything starting with the text | — |
| Find's saved queries (AD_UserQuery) that are SQL (`@SQL=`), use AND NOT or OR NOT, or search a child tab | Same as the rows above: the SQL, the NOT and the subquery can't be sent | Listed, but picking one says why it can't be opened | 1 SQL query of 169 active |
| The status bar's Quick Info (AD_StatusLine) shows figures for the record | The line is SQL | Left out | Not counted |
| `@SQL=` display logic of a process a tab adds to the toolbar (AD_ToolBarButton.DisplayLogic) | Nothing evaluates it | The process always shows in the Process menu | 1 (Sales Order's production) |
| Edit on a system help text offers a suggestion for it (AD_CtxHelpSuggestion) | `/models/ad_ctxhelpsuggestion` answers 403 to a user's role | The help panel edits only the client's own help texts | — |

## Search fields and info windows

| ZK behaviour | What REST lacks | What the UI does | Used locally |
|---|---|---|---|
| The field's validation rule narrows the info popup's results | `GET /infos/{slug}` takes no filter, validation rule or field context | The popup shows all results. A chosen record that breaks the rule is refused when it's set | Fields with a search info window |
| The general search of a table with no info window (`InfoGeneralPanel`) searches and sorts by virtual (SQL) columns | `/models` can't filter or sort by them | Shown in the results, but not searched or sorted by | — |
| Info window processes (AD_InfoProcess) run on the selected rows (T_Selection) | A process run takes one `record-id` | Not shown. The rows can still be selected, as in ZK | 37 active |
| Paging through info window results without missing any | `GET /infos/{slug}` pages by the info window's own order; rows that tie in it can change places between pages | On screen, a row at a page's end may show twice and another not at all. Export sorts by every shown column as well, so it has them all | Results over 100 rows |
| Price History's queries (InvoiceHistory) in one request | No endpoint for them | Read from the invoice, order and stock tables, 1000 lines at a time, so the role needs read access to those, which ZK doesn't check. A product with tens of thousands of invoice lines can take half a minute. An attribute set instance shows its description, not `productAttribute()`'s text | Business Partner and Product info |
| Range criteria (AD_InfoColumn.IsRange) search From and To | `$parameters` takes one value per column | One editor, searched by the column's operator | 1 |
| A range as two criteria on one column, `>=` and `<=` (Order Info's Date Ordered) | `$parameters` is by column name and takes the first column of that name, the result column: a date matches only that day, an amount gives a 500 | Both boxes shown, sharing one value; they don't work | 7, in Order, Invoice, Payment and Shipment Info |
| `@SQL=` criteria defaults | Nothing evaluates a default | Left empty | 8 |

## Processes

| ZK behaviour | What REST lacks | What the UI does | Used locally |
|---|---|---|---|
| `@SQL=` parameter defaults | Nothing evaluates a default | Left empty | Not counted |
| Run as Job starts the process in the background | The server marks the new job as running, then takes it for one already running and refuses it, and leaves it marked. A process that allows several runs at once gets past that | Offered only for processes that allow several runs at once | — |
| A report can be exported in another language (its Language choice) | `/processes` takes no report language | No Language choice; the login language is used | Every report |
| A report can be shown or exported as XLSX | `report-type` has no XLSX | PDF, HTML, XLS and CSV | Every report |

## Menu and global search

| ZK behaviour | What REST lacks | What the UI does | Used locally |
|---|---|---|---|
| Record search definitions of type Query, or a Table definition with a Query (AD_SearchDefinition) | The query is SQL | Left out | 1 (Business Partner Search, `/BP`) |

## Dashboard

| ZK behaviour | What REST lacks | What the UI does | Used locally |
|---|---|---|---|
| **Activities** (`/zul/docstatus.zul`) counts the records each PA_DocumentStatus line's SQL WhereClause matches | Can't run the clause. 8 of the 20 active lines use subqueries, column comparisons or `TRUNC(SysDate)`, including Request and Workflow Activities | Shows "no screen" | 20 active lines |
| An inactive PA_DashboardContent_Access row hides a gadget from a role | `/models` returns only active rows | The gadget shows anyway | Not counted |
| ZK adds gadgets created since to a user's saved dashboard preferences, unless an inactive preference holds them back | `/models` returns only active rows, so the UI can't see which preferences are inactive | A gadget added since shows only after ZK adds it | Not counted |
| Running Jobs refreshes when a job starts or ends | REST doesn't pass on server events | Refreshes only on its button | — |
| Recent Items refreshes when the user changes a record anywhere | REST doesn't pass on server events | Refreshes when a window here saves, or on its button | — |

## Login

| ZK behaviour | What REST lacks | What the UI does | Used locally |
|---|---|---|---|
| Language choice on the login screen (AD_Language.IsLoginLocale) | Before login the server answers only `/auth/*`, and none of those lists languages | The languages are read after a login and kept in the browser, so the Language line shows from the second login in that browser. The first one is in the user's language | — |
| Change Role shows the roles without asking for the password | The role list needs the login's own token, which a session can't get again | The login token is kept in memory only: after a page reload, or once it expires, Change Role asks for the password | — |
| Login heading, logos and Help link (message `LoginHeader`, `ZK_LOGO_LARGE`, `ZK_LOGO_SMALL`, `LOGIN_HELP_URL`) | Can't be read before login | Built-in iDempiere defaults | — |

## Feedback

| ZK behaviour | What REST lacks | What the UI does | Used locally |
|---|---|---|---|
| EMail to Support sends from the server, to the client's support address | No call sends an email that isn't about a record | Opens the user's own mail program, addressed to support | — |
| A new request and a support email carry the server's log for the session | No call returns it | Left out. The screenshot is the browser's own, which asks the user first | — |

## What would close most of these

Two server changes would cover most of the list:

1. **Evaluate dictionary SQL for the logged-in user:** count or list a table's records with a
   dictionary where clause (AD_Ref_Table, AD_Val_Rule, PA_DocumentStatus, AD_SearchDefinition),
   and evaluate `@SQL=` logic and defaults. The server would run only SQL that's stored in the
   dictionary, never SQL sent by the client, with the role's access rules applied.
2. **Fix detail tab queries** in `WindowResourceImpl`, so detail tabs take `$filter` and deep
   tabs load under any parent.

Whether these go upstream in `idempiere-rest` or in a plugin of their own is still open; see the ticket.
