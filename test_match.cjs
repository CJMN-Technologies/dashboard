require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

const LRT2_STATIONS = [
  { id: 'recto', name: 'Recto' },
  { id: 'legarda', name: 'Legarda' },
  { id: 'pureza', name: 'Pureza' },
  { id: 'vmapa', name: 'V. Mapa' },
  { id: 'jruiz', name: 'J. Ruiz' },
  { id: 'gilmore', name: 'Gilmore' },
  { id: 'bettygobelmonte', name: 'Betty Go-Belmonte' },
  { id: 'cubao', name: 'Araneta Center-Cubao' },
  { id: 'anonas', name: 'Anonas' },
  { id: 'katipunan', name: 'Katipunan' },
  { id: 'santolan', name: 'Santolan' },
  { id: 'marikinapasig', name: 'Marikina-Pasig' },
  { id: 'antipolo', name: 'Antipolo' }
];

async function test() {
  const { data, error } = await supabase.schema('Analytics').from('predictive_topological_route_map').select('*');
  console.log('Error:', error);
  if (data) {
    const updated = LRT2_STATIONS.map(mockStation => {
      const liveData = data.find(d => d.station_name.toLowerCase() === mockStation.name.toLowerCase() || d.station_id === mockStation.id);
      return {
        id: mockStation.id,
        matched: !!liveData,
        capacityPercentage: liveData?.capacity_percentage
      };
    });
    console.log(updated);
  }
}
test();
