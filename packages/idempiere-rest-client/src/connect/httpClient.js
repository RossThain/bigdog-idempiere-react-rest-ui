const defaultClient = {
    get: function() { throw new Error("Http Client Not Set"); },
    put: function() { throw new Error("Http Client Not Set"); },
    post: function() { throw new Error("Http Client Not Set"); },
    delete: function() { throw new Error("Http Client Not Set"); },
}

const HttpClient = {
    ...defaultClient,
}

HttpClient.setClient = (client) => {
    for(const k of Object.keys(client)) {
        HttpClient[k] = client[k];
    }
}

export default HttpClient;
