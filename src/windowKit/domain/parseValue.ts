// Text typed into an editor, read back as a value. Plain TypeScript.

export const decimalSeparator = (locale?: string): string =>
    new Intl.NumberFormat(locale).formatToParts(1.5).find((part) => part.type === "decimal")?.value ?? ".";

// A number as it is typed: the login language's decimal separator, and nothing between thousands.
export const plainNumber = (value: number, locale?: string): string =>
    new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 12 }).format(value);

// A number typed in the login language's way ("1,234.5" in en-GB, "1.234,5" in de-DE): null when
// emptied, undefined when it isn't a number.
export const parseNumber = (text: string, locale?: string): number | null | undefined => {
    const trimmed = text.trim();
    if(trimmed === "") return null;
    const group = new Intl.NumberFormat(locale).formatToParts(12345.6).find((part) => part.type === "group")?.value ?? ",";
    const decimal = decimalSeparator(locale);
    const plain = trimmed.split(group).join("").replace(decimal, ".");
    if(!/^-?\d*\.?\d*$/.test(plain) || plain === "-" || plain === ".") return undefined;
    return Number(plain);
}

// A date typed as ZK's date box reads one, in the login language's day, month and year order: "12/12",
// "1212" and "12/12/2026" are all 12 December (in en-GB). A part left out is today's: the year, or the
// month and year. A two-digit year is in this century. Null when emptied, undefined when it isn't a day.
// The result is the server's date form, "2026-12-12".
export const parseDate = (text: string, locale?: string, today: Date = new Date()): string | null | undefined => {
    const trimmed = text.trim();
    if(trimmed === "") return null;
    const order = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeZone: "UTC" })
        .formatToParts(new Date(Date.UTC(2026, 11, 31)))
        .map((part) => part.type)
        .filter((type) => type === "day" || type === "month" || type === "year");
    let parts: string[];
    if(/^\d+$/.test(trimmed)) {
        // Digits only: two for a day or month, the rest for the year.
        parts = [];
        let rest = trimmed;
        for(const type of order) {
            if(rest === "") break;
            const size = type === "year" ? 4 : 2;
            parts.push(rest.slice(0, size));
            rest = rest.slice(size);
        }
        if(rest !== "") return undefined;
    } else {
        parts = trimmed.split(/\D+/).filter((part) => part !== "");
        if(parts.length === 0 || parts.length > 3 || parts.some((part) => !/^\d+$/.test(part))) return undefined;
    }
    const found: Record<string, number> = {
        day: today.getDate(),
        month: today.getMonth() + 1,
        year: today.getFullYear(),
    };
    order.forEach((type, index) => { if(parts[index] !== undefined) found[type] = Number(parts[index]); });
    const yearText = parts[order.indexOf("year")];
    if(yearText !== undefined && yearText.length <= 2) found.year = Math.floor(today.getFullYear() / 100) * 100 + Number(yearText);
    const date = new Date(Date.UTC(found.year, found.month - 1, found.day));
    if(date.getUTCFullYear() !== found.year || date.getUTCMonth() !== found.month - 1 || date.getUTCDate() !== found.day) {
        return undefined;
    }
    const pad = (n: number, size = 2) => String(n).padStart(size, "0");
    return `${pad(found.year, 4)}-${pad(found.month)}-${pad(found.day)}`;
}

// A date-time from the server ("2026-12-07T10:30:00Z" or with an offset) as a datetime-local
// input's value, in the browser's time zone.
export const toLocalDateTime = (value: string): string => {
    const date = new Date(value);
    if(Number.isNaN(date.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// A datetime-local input's value as the server reads one: an instant.
export const fromLocalDateTime = (value: string): string | null => {
    if(value === "") return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString().replace(/\.\d{3}Z$/, "Z");
}
