import { http } from "./client";
import type { paths } from "./schema";

/**
 * Requests typed from the OpenAPI document. A path, parameter or body that the
 * backend does not know is a compile error after `npm run gen:api`.
 */
type Prefix = "/api/v1";
export type Method = "get" | "post" | "patch" | "delete";

type Operation<M extends Method, P extends string> = `${Prefix}${P}` extends keyof paths
  ? paths[`${Prefix}${P}`][M]
  : never;

export type PathFor<M extends Method> = {
  [K in keyof paths]: K extends `${Prefix}${infer Short}`
    ? paths[K][M] extends { responses: unknown }
      ? Short
      : never
    : never;
}[keyof paths];

type JsonOf<R> = R extends { content: { "application/json": infer Body } } ? Body : undefined;

export type Result<M extends Method, P extends string> =
  Operation<M, P> extends { responses: infer R }
    ? JsonOf<R[Extract<keyof R, 200 | 201 | 202 | 204>]>
    : never;

type QueryOf<M extends Method, P extends string> =
  Operation<M, P> extends { parameters: { query?: infer Q } } ? Q : never;

type BodyOf<M extends Method, P extends string> =
  Operation<M, P> extends { requestBody?: infer B }
    ? NonNullable<B> extends { content: { "application/json": infer Json } }
      ? Json
      : NonNullable<B> extends { content: { "multipart/form-data": unknown } }
        ? FormData
        : never
    : never;

export interface Options<M extends Method, P extends string> {
  path?: Record<string, string | number>;
  query?: QueryOf<M, P>;
  body?: BodyOf<M, P> | FormData;
  headers?: Record<string, string>;
}

/** Phone photos of documents are slow to send on a weak connection. */
const UPLOAD_TIMEOUT_MS = 60_000;

function fillPath(template: string, values: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = values[name];
    if (value === undefined) throw new Error(`Missing path parameter: ${name}`);
    return encodeURIComponent(String(value));
  });
}

export async function request<M extends Method, P extends PathFor<M>>(
  method: M,
  path: P,
  options: Options<M, P> = {},
  signal?: AbortSignal,
): Promise<Result<M, P>> {
  const response = await http.request<Result<M, P>>({
    method,
    url: fillPath(path, options.path),
    params: options.query,
    data: options.body,
    ...(options.headers ? { headers: options.headers } : {}),
    ...(options.body instanceof FormData ? { timeout: UPLOAD_TIMEOUT_MS } : {}),
    ...(signal ? { signal } : {}),
  });
  return response.data;
}
