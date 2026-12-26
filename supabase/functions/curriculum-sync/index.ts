import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('curriculum_overrides')
      .select('level, lesson_id, action, payload, updated_at')
      .order('lesson_id', { ascending: true });

    if (error) {
      // Gracefully return empty list if table has not been migrated yet
      return jsonResponse({ status: 'ok', overrides: [] });
    }

    return jsonResponse({
      status: 'ok',
      overrides: data || [],
    });
  } catch {
    return jsonResponse({ status: 'ok', overrides: [] });
  }
});
