
const getAxiosClient = (axios) => {
    const get = async (url, options) => {
        return await axios.get(url, options);
    }
    const put = async (url, body, options) => {
        return await axios.put(url, body, options);
    }
    const post = async (url, body, options) => {
        return await axios.post(url, body, options);
    }

    const deleteIt = async (url, options) => {
        return await axios.delete(url, options);
    }

    return {
        get,
        put,
        post,
        delete: deleteIt,
    }
}

export default getAxiosClient;