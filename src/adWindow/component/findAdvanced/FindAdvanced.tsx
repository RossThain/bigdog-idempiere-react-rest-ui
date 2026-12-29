import './findAdvanced.css'
import {useState} from "react";
import ISelector from "../../../components/selector/ISelector";
import ITable from "../../../components/table/ITable";
import ITableRow from "../../../components/table/ITableRow";
import ITableCell from "../../../components/table/ITableCell";
import ITableHeaderCell from "../../../components/table/ITableHeaderCell";
import IToolbar from "../../../components/toolbar/IToolbar";
import IToolbarButton from "../../../components/toolbar/IToolbarButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import type {FieldDefinition} from "../../../rest/types";
import type {VariableResolver} from "../../../windowKit/domain/logicEvaluator";
import {findKind} from "../../domain/findFilter";
import {newRow, operatorsFor, OPERATOR_NAMES, type AdvancedRow, type AndOr, type FindOperator} from "../../domain/findAdvanced";
import FindValueEditor from "../findValueEditor/FindValueEditor";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "findAdvanced" as const;

export interface FindAdvancedProps {
    // The fields offered, in the order shown.
    fields: FieldDefinition[];
    rows: AdvancedRow[];
    onChange: (rows: AdvancedRow[]) => void;
    // The window's context variables, for a lookup's validation rule.
    resolve?: VariableResolver;
}

interface Option<T> {
    value: T;
    name: string;
}

const AND_OR: Option<AndOr>[] = [{ value: "and", name: "AND" }, { value: "or", name: "OR" }];
const brackets = (bracket: string): Option<number>[] =>
    [0, 1, 2, 3].map((count) => ({ value: count, name: bracket.repeat(count) }));
const OPEN = brackets("(");
const CLOSE = brackets(")");

const select = <T,>(options: Option<T>[], value: T, label: string, onSelect: (value: T) => void) =>
    <ISelector aria-label={label} options={options} selectedIndex={options.findIndex((option) => option.value === value)}
               optionToString={(option) => (option as Option<T>).name}
               onSelect={(option) => onSelect((option as Option<T>).value)} />;

// The Advanced tab of ZK's Find window: a toolbar to add a row and delete the chosen one, then a row
// for each condition, joined by AND or OR and grouped by brackets. A field's operators are ZK's for
// its kind; Between takes a second value, Is Null and Not Null none.
const DefaultFindAdvanced = ({ fields, rows, onChange, resolve }: FindAdvancedProps) => {
    const [ chosen, setChosen ] = useState<number>();
    const columns: Option<string>[] = [{ value: "", name: "" },
        ...fields.map((field) => ({ value: field.columnName, name: field.name }))];

    const change = (row: AdvancedRow, changed: Partial<AdvancedRow>) =>
        onChange(rows.map((candidate) => candidate === row ? { ...row, ...changed } : candidate));
    const add = () => {
        const row = newRow();
        onChange([...rows, row]);
        setChosen(row.key);
    };
    const remove = () => {
        const left = rows.filter((row) => row.key !== chosen);
        onChange(left.length > 0 ? left : [newRow()]);
        setChosen(undefined);
    };

    return (
        <div className="findAdvanced">
            <IToolbar className="findAdvanced-toolbar">
                <IToolbarButton title={t("New")} onClick={add}><IIcon glyph={GLYPH.add} /></IToolbarButton>
                <IToolbarButton title={t("Delete")} disabled={chosen === undefined} onClick={remove}>
                    <IIcon glyph={GLYPH.minus} />
                </IToolbarButton>
            </IToolbar>
            <div className="findAdvanced-rows">
                <ITable className="findAdvanced-table">
                    <thead>
                        <tr>
                            <ITableHeaderCell className="findAdvanced-andOr">{t("And/Or")}</ITableHeaderCell>
                            <ITableHeaderCell className="findAdvanced-bracket">(</ITableHeaderCell>
                            <ITableHeaderCell className="findAdvanced-field">{t("Field")}</ITableHeaderCell>
                            <ITableHeaderCell className="findAdvanced-operator">{t("Operator")}</ITableHeaderCell>
                            <ITableHeaderCell className="findAdvanced-value">{t("Query Value")}</ITableHeaderCell>
                            <ITableHeaderCell className="findAdvanced-value">{t("To Query Value")}</ITableHeaderCell>
                            <ITableHeaderCell className="findAdvanced-bracket">)</ITableHeaderCell>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row, index) => {
                            const field = fields.find((candidate) => candidate.columnName === row.column);
                            const operators = field ? operatorsFor(field) : [];
                            const valued = field && row.operator !== "null" && row.operator !== "notNull";
                            const operatorOptions: Option<FindOperator>[] =
                                operators.map((operator) => ({ value: operator, name: t(OPERATOR_NAMES[operator]) }));
                            return (
                                <ITableRow key={row.key} selected={row.key === chosen}
                                    onFocusCapture={() => setChosen(row.key)} onClick={() => setChosen(row.key)}>
                                    <ITableCell>{index > 0 && select(AND_OR, row.andOr, "And/Or", (andOr) => change(row, { andOr }))}</ITableCell>
                                    <ITableCell>{select(OPEN, row.open, "Open brackets", (open) => change(row, { open }))}</ITableCell>
                                    <ITableCell>{select(columns, row.column, "Field", (column) => {
                                        const next = fields.find((candidate) => candidate.columnName === column);
                                        const operator = next && operatorsFor(next).includes(row.operator) ? row.operator : "eq";
                                        // Another field's value means nothing for this one.
                                        change(row, { column, operator, value: "", choice: undefined, to: "" });
                                    })}</ITableCell>
                                    <ITableCell>{field && select(operatorOptions, row.operator, "Operator",
                                        (operator) => change(row, { operator }))}</ITableCell>
                                    <ITableCell>{valued &&
                                        <FindValueEditor field={field} value={row.value} choice={row.choice} resolve={resolve}
                                                         aria-label={t("Query Value")}
                                                         onChange={(value, choice) => change(row, { value, choice })} />}</ITableCell>
                                    <ITableCell>{valued && row.operator === "between" && findKind(field) !== "lookup" &&
                                        <FindValueEditor field={field} value={row.to} aria-label={t("To Query Value")}
                                                         onChange={(to) => change(row, { to })} />}</ITableCell>
                                    <ITableCell>{select(CLOSE, row.close, "Close brackets", (close) => change(row, { close }))}</ITableCell>
                                </ITableRow>
                            );
                        })}
                    </tbody>
                </ITable>
            </div>
        </div>
    );
}

const FindAdvanced = (props: FindAdvancedProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFindAdvanced}
        props={props}
    />
}

FindAdvanced.key = KEY;
FindAdvanced.Default = DefaultFindAdvanced;

export default FindAdvanced;
