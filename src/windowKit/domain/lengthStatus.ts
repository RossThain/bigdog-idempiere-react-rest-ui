// How long a text is against how long it may be, as ZK's text editor says it: "12 < 255".
export const lengthStatus = (length: number, maxLength: number): string =>
    `${length} ${length === maxLength ? "=" : length < maxLength ? "<" : ">"} ${maxLength}`;
