import IDialogHeadingButton, {type IDialogHeadingButtonProps} from "./IDialogHeadingButton";
import IIcon from "../icon/IIcon";
import {GLYPH} from "../icon/glyphs";
import ComponentRenderer from "../../registry/ComponentRenderer";
import {t} from "../../registry/translate";

const KEY = "iDialogMaximizeButton" as const;

export interface IDialogMaximizeButtonProps extends Omit<IDialogHeadingButtonProps, "children" | "title"> {
    maximized: boolean;
    onMaximizedChange: (maximized: boolean) => void;
}

// The title bar's button that makes a dialog fill the browser (`maximized` on its IDialog), or puts it
// back, as ZK's.
const DefaultIDialogMaximizeButton = ({ maximized, onMaximizedChange, ...rest }: IDialogMaximizeButtonProps) =>
    <IDialogHeadingButton {...rest} title={maximized ? t("Restore") : t("Maximise")} onClick={() => onMaximizedChange(!maximized)}>
        <IIcon glyph={maximized ? GLYPH.compress : GLYPH.expand} />
    </IDialogHeadingButton>;

const IDialogMaximizeButton = (props: IDialogMaximizeButtonProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIDialogMaximizeButton}
        props={props}
    />
}

IDialogMaximizeButton.key = KEY;
IDialogMaximizeButton.Default = DefaultIDialogMaximizeButton;

export default IDialogMaximizeButton;
