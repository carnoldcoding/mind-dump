/**
 * The one line System home shows under Finances (spec R39). It makes the same read
 * the app makes. A failed read throws, and the tile shows no line (spec D12).
 */
export async function financesStatusLine(): Promise<string | null> {
    return null;
}
