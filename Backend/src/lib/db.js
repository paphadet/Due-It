/** Returns `data` from a Supabase response, or throws its error. */
export function must({ data, error }) {
  if (error) throw error;
  return data;
}

export const unique = (values) => [...new Set(values.filter((v) => v !== null && v !== undefined))];
