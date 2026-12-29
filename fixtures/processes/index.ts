// Process definitions built from saved REST responses (core dictionary only), for tests.
import {toProcessDefinition} from "../../src/rest/process";
import type {RawObject} from "../../src/rest/raw";
import generateInvoices from "./c_invoice_generate.json";
import productTransactionValue from "./rv_m_transaction.json";

export const invoiceGenerate = () => toProcessDefinition(generateInvoices as RawObject);

export const transactionValue = () => toProcessDefinition(productTransactionValue as RawObject);
