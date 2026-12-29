// Values read once per key and kept while the app runs.
export const cached = <V>() => {
    const values = new Map<string, Promise<V>>();
    return (key: string, read: () => Promise<V>): Promise<V> => {
        let value = values.get(key);
        if(!value) {
            value = read();
            // A failed read is tried again next time.
            value.catch(() => values.delete(key));
            values.set(key, value);
        }
        return value;
    };
}
