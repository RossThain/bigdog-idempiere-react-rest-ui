import './userLabel.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "userLabel" as const;

export interface UserLabelProps extends ComponentProps<"span"> {}

// Who is logged in, as ZK's header shows it: `user@client.organization/role`.
const DefaultUserLabel = ({ className, ...rest }: UserLabelProps) =>
    <span {...rest} className={"userLabel" + (className ? " " + className : "")} />;

const UserLabel = (props: UserLabelProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultUserLabel}
        props={props}
    />
}

UserLabel.key = KEY;
UserLabel.Default = DefaultUserLabel;

export default UserLabel;
