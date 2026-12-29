// Window definitions built from saved REST responses (core dictionary only), for tests.
import {toModelPage, type RawModelPage} from "../../src/rest/models";
import {toWindowDefinition, type RawWindows} from "../../src/rest/window";
import type {WindowDefinition} from "../../src/rest/types";
import businessPartnerWindow from "./business-partner/window.json";
import businessPartnerFields from "./business-partner/fields.json";
import businessPartnerColumns from "./business-partner/columns.json";
import businessPartnerFieldGroups from "./business-partner/fieldgroups.json";
import businessPartnerTables from "./business-partner/tables.json";
import salesOrderWindow from "./sales-order/window.json";
import salesOrderFields from "./sales-order/fields.json";
import salesOrderColumns from "./sales-order/columns.json";
import salesOrderFieldGroups from "./sales-order/fieldgroups.json";
import salesOrderTables from "./sales-order/tables.json";

const build = (window: RawWindows, fields: RawModelPage, columns: RawModelPage, groups: RawModelPage,
               tables: RawModelPage): WindowDefinition =>
    toWindowDefinition(window.windows![0], toModelPage(fields).records, toModelPage(columns).records,
        toModelPage(groups).records, toModelPage(tables).records);

export const businessPartner = () =>
    build(businessPartnerWindow, businessPartnerFields, businessPartnerColumns, businessPartnerFieldGroups,
        businessPartnerTables);

export const salesOrder = () =>
    build(salesOrderWindow, salesOrderFields, salesOrderColumns, salesOrderFieldGroups, salesOrderTables);
