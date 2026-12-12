/**
 * Client-side SEO redirect lookup fallback for static hosting where server
 * function RPCs may not be available.
 */
import { supabase } from "@/integrations/supabase/client";

export async function fetchRedirectTarget(fromPath: string): Promise<string | null> {
  try {
    const normalized = fromPath.replace(/\/+$/, "") || "/";
    const { data } = await supabase
      .from("seo_redirects")
      .select("to_path")
      .eq("from_path", normalized)
      .maybeSingle();
    const to = data?.to_path?.trim() ?? null;
    return to && to.startsWith("/") && !to.startsWith("//") ? to : null;
  } catch {
    return null;
  }
}

