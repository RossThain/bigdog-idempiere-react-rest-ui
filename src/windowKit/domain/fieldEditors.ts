// The window's own choice of editor for a field, by the kind of value its display type holds.
// Registered resolvers choose first, through the field editor resolvers in `registry/fieldEditors.ts`.

import type {FieldEditor} from "../../registry/fieldEditors";
import type {FieldDefinition} from "../../rest/types";
import {valueKind} from "./fieldValue";
import TextEditor from "../component/textEditor/TextEditor";
import NumberEditor from "../component/numberEditor/NumberEditor";
import DateEditor from "../component/dateEditor/DateEditor";
import YesNoEditor from "../component/yesNoEditor/YesNoEditor";
import AttributeEditor from "../component/attributeEditor/AttributeEditor";
import LookupEditor from "../component/lookupEditor/LookupEditor";
import ButtonEditor from "../component/buttonEditor/ButtonEditor";
import BinaryEditor from "../component/binaryEditor/BinaryEditor";
import ListEditor from "../component/listEditor/ListEditor";
import TableLookupEditor from "../component/tableLookupEditor/TableLookupEditor";
import SearchLookupEditor from "../component/searchLookupEditor/SearchLookupEditor";
import LocationEditor from "../component/locationEditor/LocationEditor";
import LocatorEditor from "../component/locatorEditor/LocatorEditor";
import AccountEditor from "../component/accountEditor/AccountEditor";
import PaymentEditor from "../component/paymentEditor/PaymentEditor";
import ImageEditor from "../component/imageEditor/ImageEditor";
import MultipleEditor from "../component/multipleEditor/MultipleEditor";
import {DISPLAY_TYPE} from "../../rest/types";

// Lists, tables and table directs are dropdowns, a search a box to type in, as in ZK. Other
// lookups (resource assignment, record id...) only show their value.
export const defaultFieldEditor = (field: FieldDefinition): FieldEditor => {
    switch(field.displayType) {
        case DISPLAY_TYPE.list:
        case DISPLAY_TYPE.radioGroupList: return ListEditor;
        case DISPLAY_TYPE.table:
        case DISPLAY_TYPE.tableDir: return TableLookupEditor;
        case DISPLAY_TYPE.search: return SearchLookupEditor;
        case DISPLAY_TYPE.productAttribute: return AttributeEditor;
        case DISPLAY_TYPE.location: return LocationEditor;
        case DISPLAY_TYPE.locator: return LocatorEditor;
        case DISPLAY_TYPE.account: return AccountEditor;
        case DISPLAY_TYPE.payment: return PaymentEditor;
        case DISPLAY_TYPE.image: return ImageEditor;
        case DISPLAY_TYPE.chosenMultipleSelectionList:
        case DISPLAY_TYPE.chosenMultipleSelectionTable:
        case DISPLAY_TYPE.chosenMultipleSelectionSearch: return MultipleEditor;
    }
    switch(valueKind(field.displayType)) {
        case "number": return NumberEditor;
        case "date":
        case "dateTime":
        case "time": return DateEditor;
        case "yesNo": return YesNoEditor;
        case "lookup": return LookupEditor;
        case "button": return ButtonEditor;
        case "binary": return BinaryEditor;
        default: return TextEditor;
    }
}
