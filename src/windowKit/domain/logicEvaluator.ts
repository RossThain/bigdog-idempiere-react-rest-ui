// Display, read-only and mandatory logic, such as `@IsSOTrx@='Y' & @DocStatus@=DR,IP`: a port of
// iDempiere's `LogicEvaluator` (the `SimpleBoolean.g4` grammar and `EvaluationVisitor`), so the
// dictionary's logic means here what it means in ZK, odd cases included. Plain TypeScript.
//
// Not covered: `@SQL=` logic runs a query on the server (`isSqlLogic` tells the caller), and
// variables are resolved by the caller (`windowContext.ts`).

// Gives a variable's value, the name without its @s. Undefined counts as "".
export type VariableResolver = (name: string) => string | undefined;

export const isSqlLogic = (logic: string) => logic.startsWith("@SQL=");

// False when the logic is malformed, as in iDempiere.
export const evaluateLogic = (logic: string, resolve: VariableResolver): boolean => {
    try {
        const result = evaluate(parse(tokenize(logic)), resolve);
        return typeof result === "boolean" ? result : false;
    } catch(error) {
        if(error instanceof LogicError) return false;
        throw error;
    }
}

// Lexer

type TokenType =
    | "AND" | "OR" | "NOT" | "TRUE" | "FALSE" | "GT" | "GE" | "LT" | "LE" | "EQ" | "NE" | "RE"
    | "LPAREN" | "RPAREN" | "DECIMAL" | "VARIABLE" | "COMMA" | "QCOMMA" | "QTEXT" | "QCSVTEXT"
    | "DQCOMMA" | "DQTEXT" | "DQCSVTEXT" | "TEXT" | "WS";

interface Token {
    type: TokenType;
    text: string;
}

// In the grammar's order: like ANTLR, the lexer takes the longest match, and the first rule on a tie.
const RULES: [TokenType, RegExp][] = [
    ["AND", /&/y],
    ["OR", /\|/y],
    ["NOT", /\$!/y],
    ["TRUE", /true/y],
    ["FALSE", /false/y],
    ["GT", />/y],
    ["GE", />=/y],
    ["LT", /</y],
    ["LE", /<=/y],
    ["EQ", /=/y],
    ["NE", /[!^]/y],
    ["RE", /~/y],
    ["LPAREN", /\(/y],
    ["RPAREN", /\)/y],
    ["DECIMAL", /-?[0-9]+(?:\.[0-9]+)?/y],
    ["VARIABLE", /@[^@]*@/y],
    ["COMMA", /,/y],
    ["QCOMMA", /',/y],
    ["QTEXT", /'[^']*'/y],
    ["QCSVTEXT", /'[^']*','[^']*'(?:,'[^']*')*/y],
    ["DQCOMMA", /",/y],
    ["DQTEXT", /"[^"]*"/y],
    ["DQCSVTEXT", /"[^"]*","[^"]*"(?:,"[^"]*")*/y],
    ["TEXT", /[a-zA-Z_0-9,.@]+/y],
    ["WS", /[ \r\t\f\n]+/y],
];

const tokenize = (logic: string): Token[] => {
    const tokens: Token[] = [];
    let position = 0;
    while(position < logic.length) {
        let best: Token | undefined;
        for(const [type, pattern] of RULES) {
            pattern.lastIndex = position;
            const match = pattern.exec(logic);
            if(match && match[0].length > (best?.text.length ?? 0)) best = { type, text: match[0] };
        }
        if(!best) {
            // ANTLR's lexer reports a character it can't match and skips it.
            position++;
            continue;
        }
        if(best.type !== "WS") tokens.push(best);
        position += best.text.length;
    }
    return tokens;
}

// Parser: the grammar's `expression` rule. Its alternatives are listed from tightest to loosest:
// `$!` takes only what follows it directly, comparisons come next, then `&` and `|` with the same
// precedence, left to right.

type Node =
    | { kind: "not"; operand: Node; start: Token }
    | { kind: "compare"; op: TokenType; left: Node; right: Node; start: Token }
    | { kind: "binary"; op: "AND" | "OR"; left: Node; right: Node; start: Token }
    | { kind: "leaf"; token: Token; start: Token };

class LogicError extends Error {}

const COMPARATORS = new Set<TokenType>(["GT", "GE", "LT", "LE", "EQ", "NE", "RE"]);
const LEAVES = new Set<TokenType>(["TRUE", "FALSE", "VARIABLE", "QCSVTEXT", "QTEXT", "DQCSVTEXT", "DQTEXT", "TEXT", "DECIMAL"]);
const COMPARE_LEVEL = 2;
const BINARY_LEVEL = 1;

const parse = (tokens: Token[]): Node => {
    let index = 0;
    const next = () => tokens[index];

    const primary = (): Node => {
        const token = tokens[index++];
        if(!token) throw new LogicError("Unexpected end");
        if(token.type === "LPAREN") {
            const inner = expression(0);
            if(next()?.type !== "RPAREN") throw new LogicError("Missing )");
            index++;
            // The node keeps its first token, the (, as ANTLR's `ctx.start` does.
            return { ...inner, start: token };
        }
        if(token.type === "NOT") return { kind: "not", operand: primary(), start: token };
        if(LEAVES.has(token.type)) return { kind: "leaf", token, start: token };
        throw new LogicError("Unexpected " + token.text);
    }

    const expression = (minLevel: number): Node => {
        let left = primary();
        for(;;) {
            const token = next();
            if(token && COMPARATORS.has(token.type) && COMPARE_LEVEL >= minLevel) {
                index++;
                left = { kind: "compare", op: token.type, left, right: expression(COMPARE_LEVEL + 1), start: left.start };
            } else if(token && (token.type === "AND" || token.type === "OR") && BINARY_LEVEL >= minLevel) {
                index++;
                left = { kind: "binary", op: token.type, left, right: expression(BINARY_LEVEL + 1), start: left.start };
            } else {
                return left;
            }
        }
    }

    const root = expression(0);
    if(index < tokens.length) throw new LogicError("Unexpected " + tokens[index].text);
    return root;
}

// Evaluation

// A BigDecimal keeps its written form: `toPlainString()` of 1.50 is "1.50".
interface Decimal {
    kind: "decimal";
    value: number;
    plain: string;
}

interface Timestamp {
    kind: "timestamp";
    value: number;
    text: string;
}

type Value = string | boolean | Decimal;
type Comparable = string | boolean | Decimal | Timestamp;

const evaluate = (node: Node, resolve: VariableResolver): Value => {
    switch(node.kind) {
        case "not":
            return !asBoolean(node.operand, resolve);
        case "binary":
            // Java's && and || stop at the left side when it decides.
            return node.op === "AND"
                ? asBoolean(node.left, resolve) && asBoolean(node.right, resolve)
                : asBoolean(node.left, resolve) || asBoolean(node.right, resolve);
        case "compare":
            return compare(node.op, node.left, node.right, resolve);
        case "leaf":
            return leafValue(node.token, resolve);
    }
}

const leafValue = (token: Token, resolve: VariableResolver): Value => {
    switch(token.type) {
        case "TRUE": return true;
        case "FALSE": return false;
        case "DECIMAL": return decimal(token.text);
        case "QTEXT": return token.text.replace(/'/g, "");
        case "DQTEXT": return token.text.replace(/"/g, "");
        case "VARIABLE": {
            const name = token.text.slice(1, -1);
            const value = resolve(name) ?? "";
            return value.trim() === "" && name.endsWith("_ID") ? "0" : value;
        }
        // CSV lists and plain text stay as written.
        default: return token.text;
    }
}

const asBoolean = (node: Node, resolve: VariableResolver): boolean => {
    const value = evaluate(node, resolve);
    if(typeof value !== "boolean") throw new LogicError("Not a condition");
    return value;
}

const compare = (op: TokenType, left: Node, right: Node, resolve: VariableResolver): boolean => {
    if(op === "EQ") return isEqual(left, right, resolve);
    if(op === "NE") return !isEqual(left, right, resolve);
    if(op === "RE") {
        const input = valueText(evaluate(left, resolve));
        try {
            return new RegExp(`^(?:${valueText(evaluate(right, resolve))})$`).test(input);
        } catch {
            throw new LogicError("Bad regular expression");
        }
    }
    const a = asComparable(left, resolve);
    const b = asComparable(right, resolve);
    if(a === null || b === null) return false;
    const order = compareTo(a, b);
    if(order === undefined) throw new LogicError("Can't compare");
    switch(op) {
        case "LE": return order <= 0;
        case "GE": return order >= 0;
        case "LT": return order < 0;
        default: return order > 0;
    }
}

const isEqual = (left: Node, right: Node, resolve: VariableResolver): boolean => {
    const a = asComparable(left, resolve);
    const b = asComparable(right, resolve);
    if(a === null && b === null) return true;
    if(a === null || b === null) return false;
    if(typeof a === "string" && typeof b === "string") {
        const type = right.start.type;
        if(type === "QCSVTEXT" || type === "DQCSVTEXT" || (type === "TEXT" && b.indexOf(",") > 0)) {
            return isIn(a, b);
        }
    }
    // A text against a number or a date compares as text. A number in a variable was already
    // turned into a number, so `@C_DocType_ID@=1,2` compares 1 with "1,2", as in iDempiere.
    if(typeof a === "string" && typeof b !== "string") return a === comparableText(b);
    if(typeof b === "string" && typeof a !== "string") return comparableText(a) === b;
    // Where Java's compareTo would throw, it falls back to comparing the texts.
    const order = compareTo(a, b);
    return order !== undefined ? order === 0 : comparableText(a) === comparableText(b);
}

// `'A','B'` or `A,B` into its values.
const isIn = (value: string, list: string): boolean => {
    const values: string[] = [];
    let quote: string | null = null;
    let current = "";
    for(const char of list) {
        if(quote !== null && quote === char) {
            quote = null;
        }
        if(char === '"' || char === "'") {
            if(quote === null) quote = char;
            else current += char;
        } else if(/\s/.test(char)) {
            if(quote !== null) current += char;
        } else if(char === ",") {
            if(current.length > 0) values.push(current);
            current = "";
        } else {
            current += char;
        }
    }
    if(current.length > 0) values.push(current);
    return values.includes(value);
}

const JDBC_TIMESTAMP = /^.*-.*-.*:.*:.*$/s;
const BIG_DECIMAL = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

// Text becomes a timestamp or a number when it reads as one; blank text is null.
const asComparable = (node: Node, resolve: VariableResolver): Comparable | null => {
    const value = evaluate(node, resolve);
    if(typeof value !== "string") return value;
    if(value.trim() === "") return null;
    if(JDBC_TIMESTAMP.test(value)) {
        const time = parseTimestamp(value);
        if(time !== undefined) return { kind: "timestamp", value: time, text: value };
    }
    if(BIG_DECIMAL.test(value)) return decimal(value);
    return value;
}

// `Timestamp.valueOf` takes "yyyy-[m]m-[d]d hh:mm:ss[.f...]". The REST API writes ISO dates
// ("2026-12-07T10:00:00Z"), which read here too.
const parseTimestamp = (text: string): number | undefined => {
    const jdbc = /^(\d{4})-(\d{1,2})-(\d{1,2}) (\d{1,2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?$/.exec(text);
    if(jdbc) {
        const [, year, month, day, hour, minute, second, fraction] = jdbc;
        return new Date(+year, +month - 1, +day, +hour, +minute, +second, Number((fraction ?? "0").padEnd(3, "0").slice(0, 3))).getTime();
    }
    const time = /^\d{4}-\d{2}-\d{2}T/.test(text) ? Date.parse(text) : NaN;
    return Number.isNaN(time) ? undefined : time;
}

const decimal = (text: string): Decimal => {
    const value = Number(text);
    const plain = /[eE]/.test(text) ? String(value) : text.replace(/^\+/, "");
    return { kind: "decimal", value, plain };
}

// Java's compareTo: undefined where it would throw, for values of different types.
const compareTo = (a: Comparable, b: Comparable): number | undefined => {
    if(typeof a === "string" && typeof b === "string") return a < b ? -1 : a > b ? 1 : 0;
    if(typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
    if(typeof a === "object" && typeof b === "object" && a.kind === b.kind) return Math.sign(a.value - b.value);
    return undefined;
}

const comparableText = (value: Comparable): string => {
    if(typeof value !== "object") return String(value);
    return value.kind === "decimal" ? value.plain : value.text;
}

const valueText = (value: Value): string =>
    typeof value === "object" ? value.plain : String(value);
