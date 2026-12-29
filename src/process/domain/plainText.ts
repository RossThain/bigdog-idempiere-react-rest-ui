const ENTITIES: Record<string, string> = { nbsp: " ", lt: "<", gt: ">", quot: '"', amp: "&" };

// Text iDempiere writes as HTML (a process's help, a run's summary), which ZK shows as HTML, as plain
// text: its line breaks, paragraphs and list items kept, its other tags left out. Never put in the page
// as HTML, since a user can write it.
export const plainText = (html = "") => {
    if(!/<\/?[a-z][^>]*>|&[a-z]+;/i.test(html)) return html.trim();
    return html
        // HTML shows its own line ends as spaces.
        .replace(/\s*\n\s*/g, " ")
        .replace(/<br\s*\/?>\s*|<\/(p|div|ul|ol|tr)>\s*|<p(\s[^>]*)?>\s*/gi, "\n")
        .replace(/<li(\s[^>]*)?>\s*/gi, "\n• ")
        .replace(/<\/?[a-z][^>]*>/gi, "")
        .replace(/&(nbsp|lt|gt|quot|amp);/g, (_, name: string) => ENTITIES[name])
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}
