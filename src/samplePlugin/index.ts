import {lazy} from "react";
import type {Plugin} from "../registry/plugin";
import type {FieldEditorResolver} from "../registry/fieldEditors";

// An example of a plugin, for anyone writing one: it imports only what the UI exports
// (registry, components, windowKit, rest, env), never a feature. Its pieces are lazy, so they
// load only when first shown. This repo's dev entry adds it when VITE_SAMPLE_PLUGIN is set.

// AD_Window_ID of Business Partner, a core window: the same on every iDempiere.
const BUSINESS_PARTNER_WINDOW = 123;

const EmailEditor = lazy(() => import("./emailEditor/EmailEditor"));

// The contact's EMail on Business Partner gets an editor with a button that writes an email.
const emailOnBusinessPartner: FieldEditorResolver = (field, windowId) =>
    windowId === BUSINESS_PARTNER_WINDOW && field.columnName === "EMail" ? EmailEditor : undefined;

const samplePlugin: Plugin = {
    name: "sample",
    fieldEditors: [emailOnBusinessPartner],
    // Material Transactions, a core form, by the class name its AD_Form row gives.
    forms: {
        "org.compiere.apps.form.VTrxMaterial": lazy(() => import("./materialTransactions/MaterialTransactions")),
    },
};

export default samplePlugin;
