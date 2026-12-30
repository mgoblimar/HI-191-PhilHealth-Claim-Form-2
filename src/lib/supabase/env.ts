export function getSupabaseEnv() {
  // NEXT_PUBLIC_ variables must be referenced by full name to be inlined.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase environment variables are not set. See .env.example.");
  }
  return { url, key };
}
