// A field's or screen's name, description and help one under the other, as ZK's help panel sets them. The
// dictionary's words may hold HTML, so they are only ever shown in a frame without scripts (`HtmlText`).
export const helpHtml = ({ name, description, help }: { name: string; description?: string; help?: string }): string =>
    [`<strong>${name}</strong>`, description && `<em>${description}</em>`, help].filter(Boolean).map((text) => `<p>${text}</p>`).join("");
