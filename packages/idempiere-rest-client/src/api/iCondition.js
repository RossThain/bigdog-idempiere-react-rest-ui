const op = (x,y,op) => x + " " + op + " " + y;
const func = (x,y, name) => name+"("+x+","+y+")";

// Leaves room for the host, path and the rest of the query under the server's URL limit
const DEFAULT_MAX_LENGTH = 4000;

const bracketsBalance = (text) => {
    let depth = 0;
    for(const c of text) {
        if(c === "(") depth++;
        else if(c === ")" && --depth < 0) return false;
    }
    return depth === 0;
}

/**
 * Quotes a data-derived value for a $filter. The server splits the filter on spaces outside
 * quotes and brackets, counts brackets even inside quotes, and passes a doubled '' through
 * unchanged, so a value holding a quote or an unbalanced bracket cannot be expressed: it is
 * refused rather than altered, because an altered value matches the wrong record.
 */
const literal = (value) => {
    if(value === null || value === undefined) {
        throw new Error("literal() needs a value; use eq(column, null) for IS NULL");
    }
    const text = String(value);
    if(text.includes("'")) {
        throw new Error(`Cannot filter on a value containing a quote: ${text}`);
    }
    if(!bracketsBalance(text)) {
        throw new Error(`Cannot filter on a value with unbalanced brackets: ${text}`);
    }
    return "'" + text + "'";
}

const inCondition = (x, i) => "(" + i.map(v => op(x, v, "eq")).join(" OR ") + ")";

/**
 * Splits a long in() into several conditions, each short enough to send once encoded in a URL.
 * Values are used as given, so quote strings with literal() first. Run one request per condition.
 */
const inChunks = (x, values, { maxLength = DEFAULT_MAX_LENGTH } = {}) => {
    const chunks = [];
    let current = [];
    let length = 2;
    for(const value of values) {
        const added = encodeURIComponent(op(x, value, "eq") + " OR ").length;
        if(current.length > 0 && length + added > maxLength) {
            chunks.push(inCondition(x, current));
            current = [];
            length = 2;
        }
        if(length + added > maxLength) {
            throw new Error(`One value is too long to filter on: ${value}`);
        }
        current.push(value);
        length += added;
    }
    if(current.length > 0) chunks.push(inCondition(x, current));
    return chunks;
}

const iCondition = {

    eq: (x,y) => op(x,y,"eq"),
    neq: (x,y) => op(x,y,"neq"),
    in: inCondition,
    inChunks,
    literal,
    gt: (x,y) => op(x,y,"gt"),
    ge: (x,y) => op(x,y,"ge"),
    lt: (x,y) => op(x,y,"lt"),
    le: (x,y) => op(x,y,"le"),
    // The server's filter parser knows the words and, or and not; not only goes before a function
    and: (x,y) => op(x,y,"and"),
    or: (x,y) => op(x,y,"or"),
    not: (x) => "not " + x,

    encapsulate: (x) => "(" + x + ")",

    contains: (x,y) => func(x,y, "contains"),
    startsWith: (x,y) => func(x,y, "startswith"),
    endsWith: (x,y) => func(x,y, "endswith"),
    toLower: (x,y) => func(x,y, "tolower"),
    toUpper: (x,y) => func(x,y, "toupper"),

}

export default iCondition;
