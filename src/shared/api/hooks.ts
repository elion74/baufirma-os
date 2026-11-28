"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
  type UseQueryOptions,
} from "@tanstack/react-query";
import type { MutationPath, ProcInput, ProcOutput, QueryPath } from "@/shared/view-models";
import { ApiError, callProcedure } from "./transport";

/** Stabiler Query-Key: [pfad, input]. Invalidierung per Pfad-Präfix: queryKey(["acquisition.list"]) */
export const apiKey = <P extends QueryPath>(path: P, input?: ProcInput<P>) =>
  input === undefined ? ([path] as const) : ([path, input] as const);

type QueryOpts<P extends QueryPath> = Omit<
  UseQueryOptions<ProcOutput<P>, ApiError, ProcOutput<P>, readonly unknown[]>,
  "queryKey" | "queryFn"
>;

/**
 * Typisierte Query gegen den gemeinsamen Vertrag.
 * @example const { data } = useApiQuery("opportunities.listMatches", { sort: "score" })
 */
export function useApiQuery<P extends QueryPath>(path: P, input: ProcInput<P>, opts?: QueryOpts<P>) {
  return useQuery<ProcOutput<P>, ApiError, ProcOutput<P>, readonly unknown[]>({
    queryKey: apiKey(path, input),
    queryFn: () => callProcedure(path, input),
    ...opts,
  });
}

type MutOpts<P extends MutationPath, Ctx> = Omit<
  UseMutationOptions<ProcOutput<P>, ApiError, ProcInput<P>, Ctx>,
  "mutationFn"
>;

/**
 * Typisierte Mutation. `invalidate`: Pfade, deren Queries danach neu geladen werden.
 * @example const move = useApiMutation("acquisition.move", { invalidate: ["acquisition.list"] })
 */
export function useApiMutation<P extends MutationPath, Ctx = unknown>(
  path: P,
  opts?: MutOpts<P, Ctx> & { invalidate?: QueryPath[] },
) {
  const qc = useQueryClient();
  const { invalidate, onSettled, ...rest } = opts ?? {};
  return useMutation<ProcOutput<P>, ApiError, ProcInput<P>, Ctx>({
    mutationFn: (input) => callProcedure(path, input),
    ...rest,
    onSettled: async (...args) => {
      if (invalidate?.length) {
        await Promise.all(invalidate.map((p) => qc.invalidateQueries({ queryKey: [p] })));
      }
      await onSettled?.(...args);
    },
  });
}

export { ApiError };
