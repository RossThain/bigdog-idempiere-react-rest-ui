// The calculator's sums, as ZK's calc.js works them out: + - * / and brackets, and % for hundredths
// ("50 * 10%" is 5). Undefined for one that doesn't work out. Plain TypeScript.
export const calculate = (text: string, decimal = "."): number | undefined => {
    const tokens = (decimal === "." ? text : text.replaceAll(decimal, ".")).match(/\d+\.?\d*|\.\d+|[-+*/%()]|\S/g) ?? [];
    let at = 0;
    const failed = Symbol();
    const factor = (): number => {
        const token = tokens[at++];
        if(token === "-") return -factor();
        if(token === "+") return factor();
        let value: number;
        if(token === "(") {
            value = sum();
            if(tokens[at++] !== ")") throw failed;
        } else {
            value = Number(token);
            if(token === undefined || Number.isNaN(value)) throw failed;
        }
        for(; tokens[at] === "%"; at++) value /= 100;
        return value;
    };
    const product = (): number => {
        let value = factor();
        while(tokens[at] === "*" || tokens[at] === "/") value = tokens[at++] === "*" ? value * factor() : value / factor();
        return value;
    };
    const sum = (): number => {
        let value = product();
        while(tokens[at] === "+" || tokens[at] === "-") value = tokens[at++] === "+" ? value + product() : value - product();
        return value;
    };
    try {
        const value = sum();
        if(at < tokens.length || !Number.isFinite(value)) return undefined;
        // 0.1 + 0.2 is 0.3 here: a field keeps twelve decimals at most.
        return Number(value.toFixed(12));
    } catch(error) {
        if(error === failed) return undefined;
        throw error;
    }
}
