// Icons from the Font Awesome font ZK draws its icons with (fonts in theme/fonts, set up in
// base.css). Each is a code point and its face: the outline one (400) where it has the glyph, as
// ZK draws it, else the solid one (900).
export interface Glyph {
    code: string;
    solid: boolean;
}

const glyph = (code: string, solid: boolean): Glyph => ({ code, solid });

export const GLYPH = {
    window: glyph("\uf022", false),
    process: glyph("\uf013", true),
    report: glyph("\uf1ea", false),
    form: glyph("\uf00b", true),
    info: glyph("\uf0eb", false),
    workflow: glyph("\uf126", true),
    preference: glyph("\uf085", true),
    caretRight: glyph("\uf0da", true),
    caretDown: glyph("\uf0d7", true),
    sitemap: glyph("\uf0e8", true),
    search: glyph("\uf002", true),
    // The buttons of ZK's address, locator and account fields.
    location: glyph("\uf036", true),
    locator: glyph("\uf233", true),
    account: glyph("\uf12e", true),
    // ZK's number field button.
    calculator: glyph("\uf1ec", true),
    // Its Payment Rule button.
    payment: glyph("\uf0d6", true),
    caretLeft: glyph("\uf0d9", true),
    caretUp: glyph("\uf0d8", true),
    first: glyph("\uf100", true),
    last: glyph("\uf101", true),
    table: glyph("\uf0ce", true),
    refresh: glyph("\uf021", true),
    edit: glyph("\uf044", false),
    add: glyph("\uf067", true),
    // ZK's NOT_ALLOWED icon: a label its category keeps off this table.
    notAllowed: glyph("\uf05e", true),
    // ZK's z-icon-Delete, as the Find window's Advanced tab deletes a row.
    minus: glyph("\uf068", true),
    check: glyph("\uf00c", true),
    save: glyph("\uf0c7", false),
    undo: glyph("\uf0e2", true),
    trash: glyph("\uf2ed", false),
    print: glyph("\uf02f", true),
    paperclip: glyph("\uf0c6", true),
    // ZK's window toolbar Copy, ZoomAcross and Label, as iceblue_c draws them.
    copy: glyph("\uf0c5", false),
    zoomIn: glyph("\uf00e", true),
    // ZK's Zoom button, as its forms and info windows have it.
    zoom: glyph("\uf14c", true),
    tag: glyph("\uf02b", true),
    // A favourite: filled when it is one, as ZK's z-icon-star and z-icon-star-o.
    star: glyph("\uf005", true),
    starOutline: glyph("\uf005", false),
    angleUp: glyph("\uf106", true),
    angleDown: glyph("\uf107", true),
    angleDoubleUp: glyph("\uf102", true),
    angleDoubleDown: glyph("\uf103", true),
    // ZK's z-icon-angle-double-left and -right, which the iceblue_c theme draws as these.
    angleDoubleLeft: glyph("\uf048", true),
    angleDoubleRight: glyph("\uf051", true),
    // ZK's PreviousRecord and NextRecord, as iceblue_c draws them.
    arrowLeft: glyph("\uf060", true),
    arrowRight: glyph("\uf061", true),
    ellipsisV: glyph("\uf142", true),
    ellipsisH: glyph("\uf141", true),
    expand: glyph("\uf424", true),
    compress: glyph("\uf422", true),
    // ZK's z-icon-times, a window's close button, and its Cancel.
    times: glyph("\uf00d", true),
    // ZK's error notification icon: a cross in a filled circle.
    timesCircle: glyph("\uf057", true),
    // ZK's info window footer: History, SelectAll and DeSelectAll (one icon for both), Export.
    history: glyph("\uf1da", true),
    selectAll: glyph("\uf248", true),
    export: glyph("\uf0ed", true),
    bars: glyph("\uf0c9", true),
    home: glyph("\uf015", true),
    help: glyph("\uf059", false),
    // ZK's business partner field button.
    user: glyph("\uf007", false),
    users: glyph("\uf0c0", true),
    cart: glyph("\uf07a", true),
    book: glyph("\uf02d", true),
    clock: glyph("\uf017", false),
    calendar: glyph("\uf133", false),
    // ZK's detail pane QuickForm and Customize, as iceblue_c draws them.
    unSort: glyph("\uf0dc", true),
    quickForm: glyph("\uf0ae", true),
    customize: glyph("\uf0db", true),
    // ZK's window toolbar buttons behind More, as iceblue_c draws them.
    chat: glyph("\uf0e6", false),
    saveCreate: glyph("\uf0fe", false),
    postIt: glyph("\uf24a", false),
    archive: glyph("\uf187", true),
    lock: glyph("\uf13e", true),
    // Its button while the record is locked.
    locked: glyph("\uf023", true),
    attributeForm: glyph("\uf29e", true),
    request: glyph("\uf046", false),
    // ZK's right-click menus: VPreference, ChangeLog and MailReply.
    valuePreference: glyph("\uf039", true),
    changeLog: glyph("\uf017", true),
    reset: glyph("\uf3e5", true),
    fileImport: glyph("\uf0ee", true),
    // The HTML editor's.
    bold: glyph("\uf032", true),
    italic: glyph("\uf033", true),
    underline: glyph("\uf0cd", true),
    bulletList: glyph("\uf0ca", true),
    numberedList: glyph("\uf0cb", true),
    link: glyph("\uf0c1", true),
    clearFormat: glyph("\uf12d", true),
    // ZK's Feedback menu.
    comment: glyph("\uf075", false),
    envelope: glyph("\uf0e0", false),
    // ZK's FieldSuggestion.
    suggestion: glyph("\uf0a1", true),
    csvImport: glyph("\uf0f6", false),
} as const;

// ZK's icon names (`Icon.java`, as an AD_InfoWindow.ImageURL such as "InfoBPartner16.png" gives
// them, size and extension dropped) for the glyphs its theme draws them with.
const ZK_ICONS: Record<string, Glyph> = {
    Info: GLYPH.info,
    InfoAccount: GLYPH.book,
    InfoBPartner: GLYPH.users,
    InfoProduct: GLYPH.cart,
    InfoSchedule: GLYPH.clock,
};

export const zkIconGlyph = (imageUrl: string | undefined, fallback: Glyph): Glyph => {
    const name = imageUrl?.replace(/(16|24)?\.png$/, "");
    return (name && ZK_ICONS[name]) || fallback;
}
