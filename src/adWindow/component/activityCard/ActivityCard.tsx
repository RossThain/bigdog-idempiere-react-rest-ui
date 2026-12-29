import './activityCard.css'
import {Fragment, type ComponentProps} from "react";
import type {Activity} from "../../domain/recordInfo";
import {formatDateTime} from "../../../windowKit/domain/fieldValue";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "activityCard" as const;

export interface ActivityCardProps extends ComponentProps<"div"> {
    activity: Activity;
    locale?: string;
}

// One card of ZK's record timeline (activity-card): who did what, and when under it.
const DefaultActivityCard = ({ className, activity, locale, ...rest }: ActivityCardProps) => {
    const { user, date, docAction, subject, changes } = activity;
    return (
        <div {...rest} className={KEY + (className ? " " + className : "")}>
            <strong>{user}</strong>{" "}
            {changes
                ? <>{t("Updated")} {changes.map(({ field, oldValue, newValue }, index) =>
                    <Fragment key={index}>
                        {index === 0 ? "" : index === changes.length - 1 ? " and " : ", "}
                        <i>{field} ({oldValue} &gt; {newValue})</i>
                    </Fragment>)}</>
                : docAction ? <><i>{docAction}</i> {subject}</> : <>{t("Created")} {subject}</>}
            <div className={KEY + "-date"}>{formatDateTime(date, locale)}</div>
        </div>
    );
}

const ActivityCard = (props: ActivityCardProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultActivityCard}
        props={props}
    />
}

ActivityCard.key = KEY;
ActivityCard.Default = DefaultActivityCard;

export default ActivityCard;
