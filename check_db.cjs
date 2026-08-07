const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  const { data, error } = await supabase.schema('Analytics').from('descriptive_live_event_feed').select('*').like('message', '%Boarding%');
  console.log("Feed Data:", JSON.stringify(data, null, 2));
}
run();
