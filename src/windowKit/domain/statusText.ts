// What a window's status line shows of a message, as ZK's StatusBar.buildLabelText: up to 80
// characters, or what comes before a Java exception's trace. Plain TypeScript.

const MAX_LENGTH = 80;
const EXCEPTION = " - java.lang.Exception";

// The message shortened, and whether it was: then the whole of it is shown on request.
export const statusText = (text: string): { shown: string; shortened: boolean } => {
    if(text.length <= MAX_LENGTH) return { shown: text, shortened: false };
    const index = text.indexOf(EXCEPTION);
    return { shown: text.substring(0, index > 0 ? index : MAX_LENGTH), shortened: true };
}

const NOTIFICATION_LENGTH = 140;

// What the notification of an error shows, as ZK's StatusBar.buildNotificationText: up to 140
// characters, what comes before a Java exception's trace, or the first 136 and " ...".
export const notificationText = (text: string): string => {
    if(text.length <= NOTIFICATION_LENGTH) return text;
    const index = text.indexOf(EXCEPTION);
    return index > 0 ? text.substring(0, index) : text.substring(0, NOTIFICATION_LENGTH - 4) + " ...";
}
