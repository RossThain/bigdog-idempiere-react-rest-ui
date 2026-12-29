// A name as the server writes it in an address (`TypeConverterUtils.slugify`). It gives a tab's own from the
// English name, but in another language finds the tab by the one of its translated name.
const slugify = (name: string): string => name
    .replace(/[\s!-,./:-@[-^`{-~]/g, "-")
    .normalize("NFD")
    .replace(/[^A-Za-z0-9_-]/g, "")
    .toLowerCase()
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "");

export default slugify;
