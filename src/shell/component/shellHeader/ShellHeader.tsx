import './shellHeader.css'
import type {ComponentProps, ReactNode} from "react";
import HeaderLogo from "../headerLogo/HeaderLogo";
import IToolbarButton from "../../../components/toolbar/IToolbarButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import UserPanel from "../userPanel/UserPanel";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "shellHeader" as const;

export interface ShellHeaderProps extends ComponentProps<"header"> {
    tools?: ReactNode;
    // The user panel's, and whether some tab has edits.
    userLinks?: ReactNode;
    unsaved?: boolean;
    // Opens the drawer, on a narrow screen: a menu button shows for it, and the tools and who is
    // logged in are in the drawer instead of here.
    onDrawerOpen?: () => void;
}

// The bar across the top, laid out like ZK's desktop header: the logo and the tools (ZK's search
// box and menu button) on the left, the user panel on the right.
const DefaultShellHeader = ({ className, tools, userLinks, unsaved, onDrawerOpen, ...rest }: ShellHeaderProps) => {
    return (
        <header {...rest} className={"shellHeader" + (className ? " " + className : "")}>
            <div className="shellHeader-left">
                {onDrawerOpen &&
                    <IToolbarButton title={t("Menu")} className="shellHeader-menu" onClick={onDrawerOpen}><IIcon glyph={GLYPH.bars} /></IToolbarButton>}
                <HeaderLogo />
                {tools && !onDrawerOpen && <div className="shellHeader-tools">{tools}</div>}
            </div>
            {!onDrawerOpen && <UserPanel links={userLinks} unsaved={unsaved} />}
        </header>
    )
}

const ShellHeader = (props: ShellHeaderProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultShellHeader}
        props={props}
    />
}

ShellHeader.key = KEY;
ShellHeader.Default = DefaultShellHeader;

export default ShellHeader;
