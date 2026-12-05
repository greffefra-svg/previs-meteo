
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://qtufnxygchfsszvinquk.supabase.co";
const SUPABASE_KEY = "sb_publishable_m-sMftCLAnUaoMv7s7DgJA_XMhBSUSI";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
