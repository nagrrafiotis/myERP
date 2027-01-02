import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isDemo = import.meta.env.VITE_DEMO === "true";
export const supabase = isDemo ? null : createClient(url, key);
