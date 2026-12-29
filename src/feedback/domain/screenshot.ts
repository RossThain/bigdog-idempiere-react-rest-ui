// A picture of this browser tab as a PNG in base64, as ZK's Feedback attaches one: the browser asks the user
// first. None when refused, or where the browser can't, as on a phone.
const takeScreenshot = async (): Promise<string | undefined> => {
    if(!("mediaDevices" in navigator) || !("getDisplayMedia" in navigator.mediaDevices)) return undefined;
    let stream: MediaStream | undefined;
    try {
        stream = await navigator.mediaDevices.getDisplayMedia({ preferCurrentTab: true } as DisplayMediaStreamOptions);
        const video = document.createElement("video");
        video.srcObject = stream;
        await video.play();
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext("2d")?.drawImage(video, 0, 0);
        return canvas.toDataURL("image/png").replace(/^data:[^,]*,/, "");
    } catch {
        return undefined;
    } finally {
        stream?.getTracks().forEach((track) => track.stop());
    }
}

export default takeScreenshot;
