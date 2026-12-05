
import { supabase } from "./supabase-client.js";

const ADMIN_ID = "ecfd6fcd-85f3-4f58-913e-b891c8b14e77";

async function verifierAcces() {

    const { data: { session }, error } =
        await supabase.auth.getSession();

    if (error || !session || session.user.id !== ADMIN_ID) {
        window.location.replace("index.html");
    }
}

verifierAcces();
