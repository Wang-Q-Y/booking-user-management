export function getUserInfo<T>(payload: Buffer): T | null {
    try {
        return JSON.parse(payload.toString()) as T;
    } catch (error) {
        return null;
    }
}
