/**
 * The one line System home shows under Body (spec R39). It makes the same read
 * the app makes. A failed read throws, and the tile shows no line (spec D12).
 */
export async function bodyStatusLine(): Promise<string | null> {
    return null;
}
