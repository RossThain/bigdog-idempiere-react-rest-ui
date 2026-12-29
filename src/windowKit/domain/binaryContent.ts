// A file's content held in a field, as base64. Plain TypeScript.

// The images a browser shows, by how their base64 starts.
const IMAGE_STARTS: [string, string][] = [["iVBOR", "png"], ["/9j/", "jpeg"], ["R0lGOD", "gif"], ["Qk", "bmp"], ["AAABAA", "x-icon"]];

// The content as an image's address; undefined when it isn't an image.
export const imageSource = (content: string | undefined): string | undefined => {
    const type = content && IMAGE_STARTS.find(([start]) => content.startsWith(start))?.[1];
    return type ? `data:image/${type};base64,${content}` : undefined;
}

export const byteCount = (content: string): number =>
    Math.floor(content.length * 3 / 4) - (content.endsWith("==") ? 2 : content.endsWith("=") ? 1 : 0);

export const toBlob = (content: string): Blob => new Blob([Uint8Array.from(atob(content), (char) => char.charCodeAt(0))]);
