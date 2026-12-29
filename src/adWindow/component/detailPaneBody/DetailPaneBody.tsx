import './detailPaneBody.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "detailPaneBody" as const;

export interface DetailPaneBodyProps extends ComponentProps<"div"> {}

// The detail pane under its tabs: the toolbar and the selected tab's grid, together.
const DefaultDetailPaneBody = ({ className, ...rest }: DetailPaneBodyProps) =>
    <div {...rest} className={KEY + (className ? " " + className : "")} />;

const DetailPaneBody = (props: DetailPaneBodyProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultDetailPaneBody}
        props={props}
    />
}

DetailPaneBody.key = KEY;
DetailPaneBody.Default = DefaultDetailPaneBody;

export default DetailPaneBody;
