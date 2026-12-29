// A dictionary SQL where clause (AD_Ref_Table.WhereClause) as a `$filter`, which is all `/models`
// takes. Plain TypeScript.

const CLIENT = "@#AD_Client_ID@";

const TOKEN = /\s*(?:('(?:[^'])*')|(@#AD_Client_ID@)|(-?\d+(?![\w.]))|([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?)|(<>|!=|<=|>=|=|<|>|\(|\)|,))/y;

const OPERATORS: Record<string, string> = { "=": "eq", "<>": "neq", "!=": "neq", "<": "lt", "<=": "le", ">": "gt", ">=": "ge" };

const tokens = (clause: string): string[] | undefined => {
    const found: string[] = [];
    const text = clause.trim();
    TOKEN.lastIndex = 0;
    while(TOKEN.lastIndex < text.length) {
        const match = TOKEN.exec(text);
        if(!match) return undefined;
        found.push(match[0].trim());
    }
    return found;
}

// The clause as a `$filter`: columns of the table itself compared with text, whole numbers or the
// login client, `IN` a list and `IS [NOT] NULL`, joined with AND, OR and brackets. Undefined for
// anything else (a subquery, a function, another variable), as part of a clause would let through
// records it leaves out. "" for no clause. `clientFilter` puts the client in.
// `yesNoColumns`: the table's Yes-No columns, whose 'Y' and 'N' go as true and false. The server
// reads a quoted 'Y' as false.
export const whereClauseFilter = (clause: string, tableName: string, yesNoColumns: string[] = []): string | undefined => {
    const list = tokens(clause);
    const yesNo = new Set(yesNoColumns.map((name) => name.toLowerCase()));
    if(!list) return undefined;
    if(list.length === 0) return "";
    let at = 0;
    const is = (word: string) => list[at]?.toUpperCase() === word;
    const take = (word: string) => is(word) && ++at > 0;
    const fail = (): never => { throw new SyntaxError(clause); };
    const value = (name: string) => {
        const token = list[at++];
        if(yesNo.has(name.toLowerCase())) return token === "'Y'" ? "true" : token === "'N'" ? "false" : fail();
        return token && (token.startsWith("'") || token === CLIENT || /^-?\d+$/.test(token)) ? token : fail();
    };
    const column = () => {
        const parts = (list[at++] ?? "").split(".");
        const name = parts.pop()!;
        if(!/^[A-Za-z_]\w*$/.test(name) || /^(AND|OR|NOT|EXISTS|SELECT)$/i.test(name)) return fail();
        return parts.length === 0 || parts[0].toLowerCase() === tableName.toLowerCase() ? name : fail();
    };
    const comparison = (): string => {
        if(take("(")) {
            const inner = either();
            return take(")") ? `(${inner})` : fail();
        }
        const name = column();
        if(take("IS")) {
            const operator = take("NOT") ? "neq" : "eq";
            return take("NULL") ? `${name} ${operator} null` : fail();
        }
        if(take("IN")) {
            if(!take("(")) return fail();
            const values = [value(name)];
            while(take(",")) values.push(value(name));
            return take(")") ? `${name} in (${values.join(",")})` : fail();
        }
        const operator = OPERATORS[list[at++] ?? ""];
        return operator ? `${name} ${operator} ${value(name)}` : fail();
    };
    const joined = (word: string, part: () => string) => {
        const parts = [part()];
        while(take(word)) parts.push(part());
        return parts.join(` ${word.toLowerCase()} `);
    };
    const both = () => joined("AND", comparison);
    const either = (): string => joined("OR", both);
    try {
        const filter = either();
        return at === list.length ? filter : undefined;
    } catch {
        return undefined;
    }
}

export const clientFilter = (filter: string, clientId: number): string => filter.replaceAll(CLIENT, String(clientId));
