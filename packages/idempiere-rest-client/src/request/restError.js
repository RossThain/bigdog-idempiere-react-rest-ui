const htmlTitle = (body) => body.match(/<title>(.*?)<\/title>/i)?.[1];

/**
 * Shapes any failed request into { title, message } for display. The API
 * normally answers { title, status, detail }, but title can be null, doc
 * failures return plain text, and servlet-level errors return an HTML page.
 */
const failedBatchBody = (results) => results.find(r => r?.statusCode >= 300)?.body;

// Axios sets `request` once it has sent one, and `response` only when an answer came back.
const unanswered = (error) => Boolean(error?.request) && !error?.response;

const restError = (error) => {
    const response = error?.response?.data;
    const data = Array.isArray(response) ? failedBatchBody(response) : response;

    if (data?.detail) {
        return { title: data.title || "Error", message: data.detail };
    }

    if (typeof data === "string" && data.trim()) {
        const message = data.trimStart().startsWith("<") ? htmlTitle(data) : data.trim();
        if (message) return { title: "Error", message };
    }

    return {
        title: "Error",
        message: error?.message ?? "An error occurred.",
        ...(unanswered(error) ? { noConnection: true } : {}),
    };
}

export default restError;
