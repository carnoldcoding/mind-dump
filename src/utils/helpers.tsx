function camelToSnake(key: string): string {
  return key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
}

/** A copy with every object key turned from camelCase to snake_case, at every depth. */
function transformKeysToSnakeCase<T>(obj: T): Record<string, unknown> {
  return convert(obj) as Record<string, unknown>;
}

function convert(obj: unknown): unknown {
  if (Array.isArray(obj)) {
    return obj.map(convert);
  }

  if (obj !== null && typeof obj === 'object') {
    return Object.entries(obj).reduce((acc, [key, value]) => {
      acc[camelToSnake(key)] = convert(value);
      return acc;
    }, {} as Record<string, unknown>);
  }

  return obj;
}

export { gameGenres, movieGenres, bookGenres } from "./genres";
export {transformKeysToSnakeCase}