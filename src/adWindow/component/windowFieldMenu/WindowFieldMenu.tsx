import {useState} from "react";
import type {TabDefinition} from "../../../rest/types";
import RecordFieldMenu, {type RecordFieldMenuProps} from "../../../windowKit/component/recordFieldMenu/RecordFieldMenu";
import type {FieldRights} from "../../../windowKit/domain/fieldRights";
import FieldChangeLogDialog from "../fieldChangeLogDialog/FieldChangeLogDialog";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "windowFieldMenu" as const;

export interface WindowFieldMenuProps extends Omit<RecordFieldMenuProps, "processId" | "html" | "onChangeLog"> {
    windowId: number;
    tab: TabDefinition;
    // The saved record; none for a new one.
    record?: { id?: number; uid?: string };
}

// AD_Table_ID of R_MailText, whose IsHtml says its texts are HTML.
const MAIL_TEXT_TABLE = 416;

// The right-click menu of a window's field: what any record's field has, and its Change Log.
const DefaultWindowFieldMenu = ({ tab, record, ...menu }: WindowFieldMenuProps) => {
    const [ rights, setRights ] = useState<FieldRights>();
    const { field, value, resolve, locale, onClose } = menu;
    if(rights) return <FieldChangeLogDialog tab={tab} field={field} value={value} recordId={record?.id} uid={record?.uid}
                                            showChanges={rights.preferenceType === "C"} locale={locale} onClose={onClose} />;
    return <RecordFieldMenu {...menu} html={tab.tableId === MAIL_TEXT_TABLE && resolve("IsHtml") === "Y"} onChangeLog={setRights} />;
}

const WindowFieldMenu = (props: WindowFieldMenuProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultWindowFieldMenu}
        props={props}
    />
}

WindowFieldMenu.key = KEY;
WindowFieldMenu.Default = DefaultWindowFieldMenu;

export default WindowFieldMenu;
