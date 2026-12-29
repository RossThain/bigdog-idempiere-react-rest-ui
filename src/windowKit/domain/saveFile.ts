// Hands the user a file as a browser download, as ZK's Filedownload.
const saveFile = (name: string, content: Blob) => {
    const url = URL.createObjectURL(content);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export default saveFile;
