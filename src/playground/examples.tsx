import {useState, type ComponentType} from "react";
import IButton from "../components/button/IButton";
import ICheckBox from "../components/checkBox/ICheckBox";
import IContextMenu, {type IContextMenuPoint} from "../components/contextMenu/IContextMenu";
import IConfirmPanel from "../components/dialog/IConfirmPanel";
import IDialog from "../components/dialog/IDialog";
import IDialogContent from "../components/dialog/IDialogContent";
import IDialogFooter from "../components/dialog/IDialogFooter";
import IDialogHeading from "../components/dialog/IDialogHeading";
import IErrorMessage from "../components/errorMessage/IErrorMessage";
import IFormField from "../components/form/IFormField";
import IFormGrid from "../components/form/IFormGrid";
import IGroupBox from "../components/groupBox/IGroupBox";
import IIcon from "../components/icon/IIcon";
import {GLYPH} from "../components/icon/glyphs";
import IInput from "../components/input/IInput";
import INotification from "../components/notification/INotification";
import IOverlay from "../components/overlay/IOverlay";
import IPaging from "../components/paging/IPaging";
import IFoldPanel from "../components/panel/IFoldPanel";
import IPanel from "../components/panel/IPanel";
import IPanelHeading from "../components/panel/IPanelHeading";
import IRadio from "../components/radio/IRadio";
import ISelector from "../components/selector/ISelector";
import ITab from "../components/tab/ITab";
import ITabBox from "../components/tab/ITabBox";
import ITabList from "../components/tab/ITabList";
import ITabPanel from "../components/tab/ITabPanel";
import ITable from "../components/table/ITable";
import ITableCell from "../components/table/ITableCell";
import ITableHeaderCell from "../components/table/ITableHeaderCell";
import ITableRow from "../components/table/ITableRow";
import ITextArea from "../components/textArea/ITextArea";
import IToolbar from "../components/toolbar/IToolbar";
import IToolbarButton from "../components/toolbar/IToolbarButton";
import IToolbarMenu from "../components/toolbar/IToolbarMenu";
import ITree from "../components/tree/ITree";
import ITreeItem from "../components/tree/ITreeItem";
import type {ComponentKey} from "../registry/ComponentRegistry";

export interface PlaygroundExample {
    component: { key: ComponentKey; Default: unknown };
    Example: ComponentType;
}

const nothing = () => {};

// One for each basic component, shown the way the UI uses it. Add yours when you make one.
const examples: PlaygroundExample[] = [
    { component: IButton, Example: () => <>
        <IButton>Default</IButton> <IButton buttonType={IButton.type.Muted}>Muted</IButton>{" "}
        <IButton buttonType={IButton.type.Link}>Link</IButton> <IButton disabled>Disabled</IButton>
    </> },
    { component: IIcon, Example: () => <>{Object.entries(GLYPH).map(([ name, glyph ]) => <span key={name} title={name}><IIcon glyph={glyph} /> </span>)}</> },
    { component: IInput, Example: () => <><IInput placeholder="Type here" /> <IInput disabled value="Disabled" onInputChange={nothing} /></> },
    { component: ITextArea, Example: () => <ITextArea rows={3} defaultValue="Several lines" /> },
    { component: ICheckBox, Example: () => {
        const [ checked, setChecked ] = useState(true);
        return <label><ICheckBox isChecked={checked} onCheckChanged={setChecked} /> Active</label>;
    } },
    { component: IRadio, Example: () => {
        const [ chosen, setChosen ] = useState(0);
        return <>{[0, 1].map((index) => <IRadio key={index} aria-label={`Choice ${index + 1}`} isSelected={chosen === index} onSelect={() => setChosen(index)} />)}</>;
    } },
    { component: ISelector, Example: () => <ISelector options={["Oak", "Elm", "Azalea Bush"]} aria-label="Product" /> },
    { component: IFormGrid, Example: () => <IFormGrid><IFormField label="Name"><IInput /></IFormField><IFormField label="Key"><IInput /></IFormField></IFormGrid> },
    { component: IErrorMessage, Example: () => <IErrorMessage>Something went wrong</IErrorMessage> },
    { component: INotification, Example: () => <INotification notificationType={INotification.type.Info} onClose={nothing}>Record saved</INotification> },
    { component: IPanel, Example: () => <IPanel><IPanelHeading>Heading</IPanelHeading>What the panel holds</IPanel> },
    { component: IFoldPanel, Example: () => <IFoldPanel title="Favourites" foldable>What it holds</IFoldPanel> },
    { component: IGroupBox, Example: () => <IGroupBox title="Delivery" collapsible>Its fields</IGroupBox> },
    { component: IToolbar, Example: () => <IToolbar>
        <IToolbarButton title="New"><IIcon glyph={GLYPH.add} /></IToolbarButton>
        <IToolbarButton title="Save" disabled><IIcon glyph={GLYPH.save} /></IToolbarButton>
        <IToolbarMenu title="More" icon={<IIcon glyph={GLYPH.ellipsisV} />} items={[{ key: "help", label: "Help", onClick: nothing }, { key: "none", label: "Disabled" }]} />
    </IToolbar> },
    { component: ITabBox, Example: () => {
        const [ shown, setShown ] = useState("One");
        return <ITabBox>
            <ITabList>{["One", "Two"].map((name) => <ITab key={name} selected={shown === name} onTabSelect={() => setShown(name)}>{name}</ITab>)}</ITabList>
            {["One", "Two"].map((name) => <ITabPanel key={name} hidden={shown !== name}>Tab {name}</ITabPanel>)}
        </ITabBox>;
    } },
    { component: ITable, Example: () => <ITable>
        <thead><ITableRow><ITableHeaderCell>Name</ITableHeaderCell><ITableHeaderCell>City</ITableHeaderCell></ITableRow></thead>
        <tbody>
            <ITableRow><ITableCell>Joe Block</ITableCell><ITableCell>Hartford</ITableCell></ITableRow>
            <ITableRow><ITableCell>Seed Farm</ITableCell><ITableCell>Monroe</ITableCell></ITableRow>
        </tbody>
    </ITable> },
    { component: IPaging, Example: () => {
        const [ pageNo, setPageNo ] = useState(0);
        return <IPaging pageNo={pageNo} pageCount={5} hasNextPage={pageNo < 4} pageSize={100} rowCount={100} total={480} onPageChange={setPageNo} />;
    } },
    { component: ITree, Example: () => {
        const [ open, setOpen ] = useState(true);
        return <ITree><ITreeItem label="Sales" expanded={open} onExpandChange={setOpen}><ITreeItem label="Sales Order" onActivate={nothing} /></ITreeItem></ITree>;
    } },
    { component: IContextMenu, Example: () => {
        const [ at, setAt ] = useState<IContextMenuPoint>();
        return <>
            <IButton onClick={(event) => setAt({ x: event.clientX, y: event.clientY })}>Open the menu</IButton>
            {at && <IContextMenu at={at} onClose={() => setAt(undefined)} items={[{ key: "zoom", label: "Zoom", onClick: nothing }, { key: "none", label: "Disabled" }]} />}
        </>;
    } },
    { component: IDialog, Example: () => {
        const [ open, setOpen ] = useState(false);
        return <>
            <IButton onClick={() => setOpen(true)}>Open the dialog</IButton>
            {open && <IOverlay><IDialog role="dialog" aria-label="Question">
                <IDialogHeading>Question</IDialogHeading>
                <IDialogContent>Do you want to save changes?</IDialogContent>
                <IDialogFooter><IConfirmPanel onOk={() => setOpen(false)} onCancel={() => setOpen(false)} /></IDialogFooter>
            </IDialog></IOverlay>}
        </>;
    } },
];

export default examples;
