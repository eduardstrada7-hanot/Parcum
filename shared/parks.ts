import { hashString } from './hash.ts';
import type { Park, ParkLayout } from './types.ts';

interface ParkSeed {
  slug: string;
  name: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
  dLat: number;
  dLng: number;
  acreage: number;
  blurb: string;
  biome: Park['biome'];
  layout: ParkLayout;
  landmarks: string[];
}

function makePark(seed: ParkSeed): Park {
  return {
    id: seed.slug,
    slug: seed.slug,
    name: seed.name,
    city: seed.city,
    state: seed.state,
    lat: seed.lat,
    lng: seed.lng,
    bounds: {
      north: seed.lat + seed.dLat,
      south: seed.lat - seed.dLat,
      east: seed.lng + seed.dLng,
      west: seed.lng - seed.dLng,
    },
    blurb: seed.blurb,
    acreage: seed.acreage,
    biome: seed.biome,
    layout: seed.layout,
    seed: hashString(seed.slug),
    landmarks: seed.landmarks,
    source: 'curated',
  };
}

const SEEDS: ParkSeed[] = [
  { slug: 'central-park', name: 'Central Park', city: 'New York', state: 'NY', lat: 40.7829, lng: -73.9654, dLat: 0.018, dLng: 0.016, acreage: 843, blurb: 'The green heart of Manhattan — meadows, Bethesda Terrace, and dusk concerts.', biome: 'urban', layout: 'meadow', landmarks: ['Bethesda Terrace', 'Sheep Meadow', 'The Mall'] },
  { slug: 'washington-square-park', name: 'Washington Square Park', city: 'New York', state: 'NY', lat: 40.7308, lng: -73.9973, dLat: 0.0022, dLng: 0.0026, acreage: 9.75, blurb: 'The marble arch, fountain plaza, and chess tables of Greenwich Village.', biome: 'urban', layout: 'plaza-square', landmarks: ['Washington Arch', 'Central Fountain', 'Chess Corner'] },
  { slug: 'prospect-park', name: 'Prospect Park', city: 'New York', state: 'NY', lat: 40.6602, lng: -73.969, dLat: 0.014, dLng: 0.016, acreage: 526, blurb: 'Olmsted meadows, the Long Meadow, and Brooklyn lake loops.', biome: 'meadow', layout: 'lakefront', landmarks: ['Long Meadow', 'Prospect Park Lake', 'Grand Army Plaza'] },
  { slug: 'bryant-park', name: 'Bryant Park', city: 'New York', state: 'NY', lat: 40.7536, lng: -73.9832, dLat: 0.0016, dLng: 0.0024, acreage: 9.6, blurb: 'A midtown lawn behind the library — chess, cinema, and winter rink.', biome: 'urban', layout: 'plaza-square', landmarks: ['Library Lawn', 'Fountain Terrace', 'Reading Room'] },
  { slug: 'madison-square-park', name: 'Madison Square Park', city: 'New York', state: 'NY', lat: 40.742, lng: -73.9877, dLat: 0.0018, dLng: 0.0022, acreage: 6.2, blurb: 'Flatiron shade, Shake Shack lawn, and public art under the clock tower.', biome: 'urban', layout: 'plaza-square', landmarks: ['Oval Lawn', 'Reflecting Pool', 'Flatiron Overlook'] },
  { slug: 'high-line', name: 'High Line', city: 'New York', state: 'NY', lat: 40.748, lng: -74.0048, dLat: 0.012, dLng: 0.004, acreage: 6.7, blurb: 'An elevated rail garden running the West Side from Gansevoort to Hudson Yards.', biome: 'urban', layout: 'linear', landmarks: ['Gansevoort Overlook', 'Chelsea Thicket', 'Hudson Yards Spur'] },
  { slug: 'boston-common', name: 'Boston Common', city: 'Boston', state: 'MA', lat: 42.3551, lng: -71.0657, dLat: 0.003, dLng: 0.0042, acreage: 50, blurb: 'America’s oldest public park — frog pond winters and summer brass.', biome: 'urban', layout: 'meadow', landmarks: ['Frog Pond', 'Parkman Bandstand', 'Brewer Fountain'] },
  { slug: 'public-garden', name: 'Public Garden', city: 'Boston', state: 'MA', lat: 42.3541, lng: -71.07, dLat: 0.0024, dLng: 0.0032, acreage: 24, blurb: 'Swan boats, lagoon paths, and Victorian flower beds beside the Common.', biome: 'urban', layout: 'garden', landmarks: ['Lagoon Bridge', 'Swan Boat Dock', 'Ether Monument'] },
  { slug: 'charles-river-esplanade', name: 'Charles River Esplanade', city: 'Boston', state: 'MA', lat: 42.3555, lng: -71.0745, dLat: 0.006, dLng: 0.012, acreage: 17, blurb: 'A river promenade of sailboats, Hatch Shell concerts, and sunset runs.', biome: 'coastal', layout: 'linear', landmarks: ['Hatch Shell', 'Community Boating', 'Arthur Fiedler Footbridge'] },
  { slug: 'national-mall', name: 'National Mall', city: 'Washington', state: 'DC', lat: 38.8895, lng: -77.023, dLat: 0.004, dLng: 0.016, acreage: 309, blurb: 'Monument lawns, kite festivals, and civic gatherings under open sky.', biome: 'urban', layout: 'linear', landmarks: ['Washington Monument', 'Reflecting Pool', 'Capitol Grounds'] },
  { slug: 'dupont-circle', name: 'Dupont Circle', city: 'Washington', state: 'DC', lat: 38.9096, lng: -77.0434, dLat: 0.0014, dLng: 0.0018, acreage: 2, blurb: 'A fountain roundabout of chess, protests, and embassy-row shade.', biome: 'urban', layout: 'plaza-square', landmarks: ['Dupont Fountain', 'Chess Tables', 'Connecticut Overlook'] },
  { slug: 'meridian-hill-park', name: 'Meridian Hill Park', city: 'Washington', state: 'DC', lat: 38.9214, lng: -77.0358, dLat: 0.0024, dLng: 0.0022, acreage: 12, blurb: 'Cascading fountain stairs, drum circles, and Italianate terraces.', biome: 'urban', layout: 'garden', landmarks: ['Cascading Fountain', 'Joan of Arc', 'Lower Plaza'] },
  { slug: 'rock-creek-park', name: 'Rock Creek Park', city: 'Washington', state: 'DC', lat: 38.96, lng: -77.05, dLat: 0.03, dLng: 0.018, acreage: 1754, blurb: 'A forested creek valley cutting through the capital — trails, mills, and quiet.', biome: 'forest', layout: 'forest', landmarks: ['Peirce Mill', 'Creek Trail', 'Nature Center'] },
  { slug: 'millennium-park', name: 'Millennium Park', city: 'Chicago', state: 'IL', lat: 41.8826, lng: -87.6226, dLat: 0.003, dLng: 0.0038, acreage: 24.5, blurb: 'Cloud Gate, the Bean lawn, and lakefront festivals under the skyline.', biome: 'urban', layout: 'plaza-square', landmarks: ['Cloud Gate', 'Crown Fountain', 'Pritzker Pavilion'] },
  { slug: 'lincoln-park', name: 'Lincoln Park', city: 'Chicago', state: 'IL', lat: 41.9214, lng: -87.6337, dLat: 0.02, dLng: 0.012, acreage: 1200, blurb: 'Lakefront trails, zoo lawns, and North Side harbors.', biome: 'coastal', layout: 'lakefront', landmarks: ['Lincoln Park Zoo', 'North Pond', 'Theater on the Lake'] },
  { slug: 'grant-park', name: 'Grant Park', city: 'Chicago', state: 'IL', lat: 41.876, lng: -87.619, dLat: 0.01, dLng: 0.006, acreage: 319, blurb: 'Buckingham Fountain, festival grounds, and the front yard of Chicago.', biome: 'urban', layout: 'meadow', landmarks: ['Buckingham Fountain', 'Maggie Daley Edge', 'Congress Plaza'] },
  { slug: 'golden-gate-park', name: 'Golden Gate Park', city: 'San Francisco', state: 'CA', lat: 37.7694, lng: -122.4862, dLat: 0.0042, dLng: 0.028, acreage: 1017, blurb: 'Fog-cooled lawns, music concourse, and redwood groves by the Pacific.', biome: 'coastal', layout: 'meadow', landmarks: ['Music Concourse', 'Stow Lake', 'Bison Paddock'] },
  { slug: 'mission-dolores-park', name: 'Mission Dolores Park', city: 'San Francisco', state: 'CA', lat: 37.7596, lng: -122.4269, dLat: 0.0024, dLng: 0.0028, acreage: 16, blurb: 'A sunny Mission slope of picnics, tennis, and downtown views.', biome: 'urban', layout: 'meadow', landmarks: ['Dolores Slope', 'Tennis Courts', 'Palm Terrace'] },
  { slug: 'alamo-square-park', name: 'Alamo Square Park', city: 'San Francisco', state: 'CA', lat: 37.7763, lng: -122.4347, dLat: 0.0016, dLng: 0.0018, acreage: 12.7, blurb: 'Painted Ladies overlook, kite wind, and a classic hilltop lawn.', biome: 'urban', layout: 'meadow', landmarks: ['Painted Ladies View', 'Summit Lawn', 'Steiner Steps'] },
  { slug: 'griffith-park', name: 'Griffith Park', city: 'Los Angeles', state: 'CA', lat: 34.1366, lng: -118.2942, dLat: 0.015, dLng: 0.025, acreage: 4310, blurb: 'Hillside trails, observatory glow, and canyon yoga at golden hour.', biome: 'mountain', layout: 'forest', landmarks: ['Griffith Observatory', 'Greek Theatre', 'Fern Dell'] },
  { slug: 'echo-park-lake', name: 'Echo Park Lake', city: 'Los Angeles', state: 'CA', lat: 34.0728, lng: -118.2606, dLat: 0.003, dLng: 0.0034, acreage: 29, blurb: 'Lotus beds, swan boats, and a downtown-view lake loop.', biome: 'urban', layout: 'lakefront', landmarks: ['Lotus Bed', 'Lady of the Lake', 'Boathouse'] },
  { slug: 'grand-park', name: 'Grand Park', city: 'Los Angeles', state: 'CA', lat: 34.056, lng: -118.246, dLat: 0.0022, dLng: 0.003, acreage: 12, blurb: 'A civic terrace of splash fountains between City Hall and the Music Center.', biome: 'urban', layout: 'plaza-square', landmarks: ['Arthur J. Will Fountain', 'Performance Lawn', 'Olive Court'] },
  { slug: 'palisades-park', name: 'Palisades Park', city: 'Los Angeles', state: 'CA', lat: 34.0195, lng: -118.508, dLat: 0.008, dLng: 0.003, acreage: 26, blurb: 'A bluff-top promenade over Santa Monica Beach and the Pacific.', biome: 'coastal', layout: 'linear', landmarks: ['Camera Obscura Overlook', 'Palisades Promenade', 'Pergola'] },
  { slug: 'balboa-park', name: 'Balboa Park', city: 'San Diego', state: 'CA', lat: 32.7341, lng: -117.1446, dLat: 0.008, dLng: 0.01, acreage: 1200, blurb: 'Spanish gardens, canyon trails, and plaza music between museums.', biome: 'coastal', layout: 'garden', landmarks: ['Botanical Building', 'El Prado', 'Palm Canyon'] },
  { slug: 'waterfront-park-sd', name: 'Waterfront Park', city: 'San Diego', state: 'CA', lat: 32.721, lng: -117.171, dLat: 0.0024, dLng: 0.003, acreage: 12, blurb: 'County-center lawns, splash fountains, and bayfront picnics.', biome: 'coastal', layout: 'waterfront', landmarks: ['County Fountain', 'Bay Lawn', 'Harbor Steps'] },
  { slug: 'gas-works-park', name: 'Gas Works Park', city: 'Seattle', state: 'WA', lat: 47.6456, lng: -122.3344, dLat: 0.0026, dLng: 0.0032, acreage: 19, blurb: 'Kite hill, rusted towers, and Lake Union skyline picnics.', biome: 'coastal', layout: 'lakefront', landmarks: ['Kite Hill', 'Cracking Towers', 'Sundial'] },
  { slug: 'cal-anderson-park', name: 'Cal Anderson Park', city: 'Seattle', state: 'WA', lat: 47.617, lng: -122.319, dLat: 0.0022, dLng: 0.002, acreage: 7.5, blurb: 'Capitol Hill’s reflecting pool, skate plaza, and evening lawns.', biome: 'urban', layout: 'plaza-square', landmarks: ['Reflecting Pool', 'Bobby Morris Playfield', 'Lincoln Reservoir Lid'] },
  { slug: 'volunteer-park', name: 'Volunteer Park', city: 'Seattle', state: 'WA', lat: 47.63, lng: -122.315, dLat: 0.003, dLng: 0.003, acreage: 48, blurb: 'Water tower views, conservatory glass, and Capitol Hill canopy.', biome: 'urban', layout: 'garden', landmarks: ['Water Tower', 'Conservatory', 'Asian Art Museum Lawn'] },
  { slug: 'discovery-park', name: 'Discovery Park', city: 'Seattle', state: 'WA', lat: 47.6603, lng: -122.4057, dLat: 0.0085, dLng: 0.017, acreage: 534, blurb: 'Bluff trails, lighthouse views, and cedar quiet above Puget Sound.', biome: 'coastal', layout: 'forest', landmarks: ['West Point Light', 'Loop Trail', 'Daybreak Star'] },
  { slug: 'washington-park-portland', name: 'Washington Park', city: 'Portland', state: 'OR', lat: 45.5118, lng: -122.716, dLat: 0.0075, dLng: 0.015, acreage: 410, blurb: 'Forest trails, rose gardens, and misty overlooks above the city.', biome: 'mountain', layout: 'forest', landmarks: ['International Rose Test Garden', 'Hoyt Arboretum', 'Washington Park MAX'] },
  { slug: 'laurelhurst-park', name: 'Laurelhurst Park', city: 'Portland', state: 'OR', lat: 45.521, lng: -122.625, dLat: 0.0026, dLng: 0.003, acreage: 27, blurb: 'A duck pond, fir canopy, and neighborhood picnic bowl.', biome: 'meadow', layout: 'lakefront', landmarks: ['Duck Pond', 'Fir Grove', 'Fire Circle'] },
  { slug: 'zilker-park', name: 'Zilker Park', city: 'Austin', state: 'TX', lat: 30.2669, lng: -97.7729, dLat: 0.006, dLng: 0.008, acreage: 351, blurb: 'Barton Springs cool-down, kite fields, and ACL-country evenings.', biome: 'meadow', layout: 'meadow', landmarks: ['Barton Springs', 'Great Lawn', 'Zilker Botanical'] },
  { slug: 'pease-park', name: 'Pease Park', city: 'Austin', state: 'TX', lat: 30.283, lng: -97.753, dLat: 0.008, dLng: 0.004, acreage: 84, blurb: 'Shoal Creek trails, pecan shade, and a long green seam through Austin.', biome: 'meadow', layout: 'linear', landmarks: ['Shoal Creek', 'Kingsbury Commons', 'Split Rock'] },
  { slug: 'discovery-green', name: 'Discovery Green', city: 'Houston', state: 'TX', lat: 29.753, lng: -95.359, dLat: 0.0022, dLng: 0.0028, acreage: 12, blurb: 'Downtown Houston’s lawn, lake, and concert porch.', biome: 'urban', layout: 'lakefront', landmarks: ['Kinder Lake', 'Anheuser-Busch Stage', 'Gateway Fountain'] },
  { slug: 'hermann-park', name: 'Hermann Park', city: 'Houston', state: 'TX', lat: 29.721, lng: -95.3903, dLat: 0.007, dLng: 0.0065, acreage: 445, blurb: 'McGovern Lake, garden rooms, and gulf-evening concerts.', biome: 'bayou', layout: 'lakefront', landmarks: ['McGovern Lake', 'Japanese Garden', 'Miller Outdoor Theatre'] },
  { slug: 'buffalo-bayou-park', name: 'Buffalo Bayou Park', city: 'Houston', state: 'TX', lat: 29.762, lng: -95.38, dLat: 0.006, dLng: 0.02, acreage: 160, blurb: 'A bayou greenway of trails, bat colony dusk, and skyline bridges.', biome: 'bayou', layout: 'linear', landmarks: ['Waugh Bridge Bats', 'Lost Lake', 'Tolerance Overlook'] },
  { slug: 'klyde-warren-park', name: 'Klyde Warren Park', city: 'Dallas', state: 'TX', lat: 32.7894, lng: -96.8017, dLat: 0.0014, dLng: 0.0032, acreage: 5.2, blurb: 'A deck park over Woodall Rodgers — food trucks, lawn games, and reading rooms.', biome: 'urban', layout: 'plaza-square', landmarks: ['Great Lawn', 'Children’s Park', 'Performance Pavilion'] },
  { slug: 'white-rock-lake-park', name: 'White Rock Lake Park', city: 'Dallas', state: 'TX', lat: 32.83, lng: -96.72, dLat: 0.016, dLng: 0.018, acreage: 1015, blurb: 'A lake loop of sailboats, trail miles, and East Dallas sunsets.', biome: 'meadow', layout: 'lakefront', landmarks: ['White Rock Lake', 'Spillway', 'Sunset Bay'] },
  { slug: 'brackenridge-park', name: 'Brackenridge Park', city: 'San Antonio', state: 'TX', lat: 29.46, lng: -98.473, dLat: 0.01, dLng: 0.01, acreage: 343, blurb: 'San Antonio River shade, Japanese tea garden, and stone bridges.', biome: 'meadow', layout: 'lakefront', landmarks: ['Japanese Tea Garden', 'Lambert Beach', 'Witte Museum Lawn'] },
  { slug: 'cheesman-park', name: 'Cheesman Park', city: 'Denver', state: 'CO', lat: 39.731, lng: -104.966, dLat: 0.003, dLng: 0.0034, acreage: 80, blurb: 'A neoclassical pavilion, mountain views, and Capitol Hill lawns.', biome: 'mountain', layout: 'meadow', landmarks: ['Cheesman Pavilion', 'Congress Park Edge', 'Great Lawn'] },
  { slug: 'washington-park-denver', name: 'Washington Park', city: 'Denver', state: 'CO', lat: 39.7, lng: -104.97, dLat: 0.005, dLng: 0.006, acreage: 165, blurb: 'Two lakes, flower beds, and Denver’s favorite loop.', biome: 'mountain', layout: 'lakefront', landmarks: ['Smith Lake', 'Grasmere Lake', 'Flower Trail'] },
  { slug: 'city-park-denver', name: 'City Park', city: 'Denver', state: 'CO', lat: 39.7472, lng: -104.9503, dLat: 0.007, dLng: 0.01, acreage: 330, blurb: 'Mountain-view lawns, lake loops, and high-altitude morning miles.', biome: 'mountain', layout: 'lakefront', landmarks: ['Ferril Lake', 'City Park Pavilion', 'Museum Lawn'] },
  { slug: 'piedmont-park', name: 'Piedmont Park', city: 'Atlanta', state: 'GA', lat: 33.785, lng: -84.3733, dLat: 0.007, dLng: 0.0075, acreage: 189, blurb: 'Midtown meadow, dogwood paths, and skyline picnics.', biome: 'meadow', layout: 'meadow', landmarks: ['Lake Clara Meer', 'Active Oval', '12th Street Gate'] },
  { slug: 'historic-fourth-ward-park', name: 'Historic Fourth Ward Park', city: 'Atlanta', state: 'GA', lat: 33.768, lng: -84.365, dLat: 0.003, dLng: 0.0034, acreage: 17, blurb: 'A stormwater lake park stitched into the BeltLine.', biome: 'urban', layout: 'lakefront', landmarks: ['Detention Pond', 'BeltLine Spur', 'Splash Pad'] },
  { slug: 'bayfront-park', name: 'Bayfront Park', city: 'Miami', state: 'FL', lat: 25.7753, lng: -80.186, dLat: 0.004, dLng: 0.003, acreage: 32, blurb: 'Biscayne breeze, amphitheater nights, and palm-lined bay walks.', biome: 'coastal', layout: 'waterfront', landmarks: ['Bayfront Amphitheater', 'Tina Hills Pavilion', 'Biscayne Overlook'] },
  { slug: 'south-pointe-park', name: 'South Pointe Park', city: 'Miami', state: 'FL', lat: 25.765, lng: -80.134, dLat: 0.003, dLng: 0.003, acreage: 17, blurb: 'South Beach’s tip — pier views, dunes, and cruise-ship horizons.', biome: 'coastal', layout: 'waterfront', landmarks: ['South Pointe Pier', 'Dune Walk', 'Government Cut View'] },
  { slug: 'city-park-nola', name: 'City Park', city: 'New Orleans', state: 'LA', lat: 29.986, lng: -90.096, dLat: 0.014, dLng: 0.016, acreage: 1300, blurb: 'Live-oak cathedrals, bayou loops, and brass drifting over the lagoon.', biome: 'bayou', layout: 'lakefront', landmarks: ['Dueling Oaks', 'Big Lake', 'Besthoff Sculpture Garden'] },
  { slug: 'audubon-park', name: 'Audubon Park', city: 'New Orleans', state: 'LA', lat: 29.926, lng: -90.126, dLat: 0.006, dLng: 0.008, acreage: 350, blurb: 'Uptown lagoons, oak alleys, and river-breeze loops.', biome: 'bayou', layout: 'lakefront', landmarks: ['Audubon Lagoon', 'Ochsner Island', 'Walnut Street Gate'] },
  { slug: 'loring-park', name: 'Loring Park', city: 'Minneapolis', state: 'MN', lat: 44.969, lng: -93.284, dLat: 0.0026, dLng: 0.003, acreage: 35, blurb: 'A downtown Minneapolis pond, sculpture garden edge, and winter lights.', biome: 'urban', layout: 'lakefront', landmarks: ['Loring Pond', 'Berger Fountain', 'Walker Edge'] },
  { slug: 'minnehaha-park', name: 'Minnehaha Park', city: 'Minneapolis', state: 'MN', lat: 44.915, lng: -93.211, dLat: 0.006, dLng: 0.006, acreage: 193, blurb: 'Minnehaha Falls, creek gorge, and a Mississippi overlook.', biome: 'forest', layout: 'forest', landmarks: ['Minnehaha Falls', 'Longfellow House', 'Sea Salt Lawn'] },
  { slug: 'forest-park', name: 'Forest Park', city: 'St. Louis', state: 'MO', lat: 38.638, lng: -90.285, dLat: 0.012, dLng: 0.02, acreage: 1371, blurb: 'World’s Fair grounds, lakes, and a museum-lined urban forest.', biome: 'meadow', layout: 'lakefront', landmarks: ['Grand Basin', 'Art Museum Hill', 'Jewel Box'] },
  { slug: 'tower-grove-park', name: 'Tower Grove Park', city: 'St. Louis', state: 'MO', lat: 38.607, lng: -90.256, dLat: 0.004, dLng: 0.006, acreage: 289, blurb: 'Victorian pavilions, lily ponds, and a botanical-garden neighbor.', biome: 'garden', layout: 'garden', landmarks: ['Palladian Pond', 'Music Stand', 'Turkish Pavilion'] },
  { slug: 'schenley-park', name: 'Schenley Park', city: 'Pittsburgh', state: 'PA', lat: 40.436, lng: -79.943, dLat: 0.008, dLng: 0.01, acreage: 456, blurb: 'Oakland’s ravine park — trails, oval, and Phipps glasshouse edge.', biome: 'forest', layout: 'forest', landmarks: ['Schenley Oval', 'Panther Hollow', 'Flagstaff Hill'] },
  { slug: 'point-state-park', name: 'Point State Park', city: 'Pittsburgh', state: 'PA', lat: 40.4417, lng: -80.009, dLat: 0.0024, dLng: 0.003, acreage: 36, blurb: 'Where the rivers meet — fountain plume and Fort Pitt lawns.', biome: 'urban', layout: 'waterfront', landmarks: ['Point Fountain', 'Fort Pitt Museum', 'Riverwalk'] },
  { slug: 'campus-martius-park', name: 'Campus Martius Park', city: 'Detroit', state: 'MI', lat: 42.3317, lng: -83.0466, dLat: 0.0014, dLng: 0.0018, acreage: 2.5, blurb: 'Detroit’s gathering square — fountain, beach, and Woodward lights.', biome: 'urban', layout: 'plaza-square', landmarks: ['Campus Martius Fountain', 'Beach Deck', 'Woodward Gate'] },
  { slug: 'belle-isle-park', name: 'Belle Isle Park', city: 'Detroit', state: 'MI', lat: 42.343, lng: -82.978, dLat: 0.008, dLng: 0.016, acreage: 982, blurb: 'An island park of canals, aquarium lawns, and Detroit River light.', biome: 'coastal', layout: 'lakefront', landmarks: ['Scott Fountain', 'Conservatory', 'Sunset Point'] },
  { slug: 'centennial-park', name: 'Centennial Park', city: 'Nashville', state: 'TN', lat: 36.149, lng: -86.813, dLat: 0.004, dLng: 0.005, acreage: 132, blurb: 'The Parthenon lawn, lake loop, and Nashville’s civic meadow.', biome: 'meadow', layout: 'lakefront', landmarks: ['Parthenon', 'Lake Watauga', 'Cockayne House'] },
  { slug: 'freedom-park', name: 'Freedom Park', city: 'Charlotte', state: 'NC', lat: 35.19, lng: -80.84, dLat: 0.006, dLng: 0.007, acreage: 98, blurb: 'Little Sugar Creek greenway, lake, and Myers Park shade.', biome: 'meadow', layout: 'lakefront', landmarks: ['Freedom Lake', 'Greenway', 'Bandstand'] },
  { slug: 'romare-bearden-park', name: 'Romare Bearden Park', city: 'Charlotte', state: 'NC', lat: 35.226, lng: -80.849, dLat: 0.0014, dLng: 0.0018, acreage: 5.4, blurb: 'Uptown Charlotte’s terraced lawn facing the stadium lights.', biome: 'urban', layout: 'plaza-square', landmarks: ['Upper Lawn', 'Wall of Water', 'Stadium Overlook'] },
  { slug: 'dorothea-dix-park', name: 'Dorothea Dix Park', city: 'Raleigh', state: 'NC', lat: 35.77, lng: -78.66, dLat: 0.008, dLng: 0.01, acreage: 308, blurb: 'A hilltop meadow with downtown views and festival grounds.', biome: 'meadow', layout: 'meadow', landmarks: ['Dix Hill', 'Stone Houses', 'Big Field'] },
  { slug: 'encanto-park', name: 'Encanto Park', city: 'Phoenix', state: 'AZ', lat: 33.474, lng: -112.089, dLat: 0.005, dLng: 0.006, acreage: 222, blurb: 'A desert oasis of lagoon boats, palms, and evening lights.', biome: 'meadow', layout: 'lakefront', landmarks: ['Encanto Lagoon', 'Clubhouse Lawn', 'Rose Garden'] },
  { slug: 'liberty-park', name: 'Liberty Park', city: 'Salt Lake City', state: 'UT', lat: 40.746, lng: -111.874, dLat: 0.004, dLng: 0.005, acreage: 80, blurb: 'Wasatch-view lawns, pond, and Tracy Aviary edge.', biome: 'mountain', layout: 'lakefront', landmarks: ['Liberty Pond', 'Seven Canyons Fountain', 'Chase Home'] },
  { slug: 'loose-park', name: 'Loose Park', city: 'Kansas City', state: 'MO', lat: 39.035, lng: -94.59, dLat: 0.004, dLng: 0.0045, acreage: 75, blurb: 'Rose garden walks, lagoon, and Country Club Plaza shade.', biome: 'garden', layout: 'garden', landmarks: ['Loose Park Rose Garden', 'Lagoon', 'Shelter House'] },
  { slug: 'washington-park-cincinnati', name: 'Washington Park', city: 'Cincinnati', state: 'OH', lat: 39.108, lng: -84.518, dLat: 0.0018, dLng: 0.002, acreage: 6, blurb: 'Over-the-Rhine’s civic lawn — porch, dog park, and Music Hall edge.', biome: 'urban', layout: 'plaza-square', landmarks: ['Civic Lawn', 'Porch Stage', 'Music Hall Edge'] },
  { slug: 'scioto-mile', name: 'Scioto Mile', city: 'Columbus', state: 'OH', lat: 39.96, lng: -83.003, dLat: 0.006, dLng: 0.004, acreage: 175, blurb: 'A riverfront mile of fountains, swings, and downtown Columbus light.', biome: 'urban', layout: 'waterfront', landmarks: ['Scioto Fountain', 'Milestone 229', 'Riverfront Swings'] },
  { slug: 'edgewater-park', name: 'Edgewater Park', city: 'Cleveland', state: 'OH', lat: 41.49, lng: -81.74, dLat: 0.004, dLng: 0.008, acreage: 147, blurb: 'Lake Erie beach, cliffs, and a west-side sunset lawn.', biome: 'coastal', layout: 'waterfront', landmarks: ['Edgewater Beach', 'Upper Picnic Area', 'Memorial Shoreway Overlook'] },
  { slug: 'forsyth-park', name: 'Forsyth Park', city: 'Savannah', state: 'GA', lat: 32.068, lng: -81.096, dLat: 0.004, dLng: 0.003, acreage: 30, blurb: 'The white fountain, oak alleys, and Savannah’s civic lawn.', biome: 'meadow', layout: 'garden', landmarks: ['Forsyth Fountain', 'Fragrant Garden', 'Parade Lawn'] },
  { slug: 'white-point-garden', name: 'White Point Garden', city: 'Charleston', state: 'SC', lat: 32.769, lng: -79.93, dLat: 0.0016, dLng: 0.002, acreage: 5.7, blurb: 'Battery oaks, harbor guns, and Charleston’s southern tip.', biome: 'coastal', layout: 'garden', landmarks: ['Battery Overlook', 'Oak Alleé', 'Harbor Lawn'] },
  { slug: 'ala-moana-regional-park', name: 'Ala Moana Regional Park', city: 'Honolulu', state: 'HI', lat: 21.29, lng: -157.85, dLat: 0.004, dLng: 0.008, acreage: 119, blurb: 'A beach park of canoe launches, lawns, and Magic Island.', biome: 'coastal', layout: 'waterfront', landmarks: ['Magic Island', 'Ala Moana Beach', 'McCoy Pavilion'] },
  { slug: 'kapiolani-park', name: 'Kapiolani Park', city: 'Honolulu', state: 'HI', lat: 21.268, lng: -157.82, dLat: 0.005, dLng: 0.007, acreage: 300, blurb: 'Waikiki’s great lawn under Diamond Head.', biome: 'coastal', layout: 'meadow', landmarks: ['Queen Kapiolani Rose Garden', 'Bandstand', 'Diamond Head Lawn'] },
  { slug: 'rittenhouse-square', name: 'Rittenhouse Square', city: 'Philadelphia', state: 'PA', lat: 39.9496, lng: -75.1718, dLat: 0.0013, dLng: 0.0017, acreage: 6.2, blurb: 'A Center City square of diagonal walkways, a central fountain plaza, benches, and a tree-lined promenade.', biome: 'urban', layout: 'plaza-square', landmarks: ['Central Fountain', 'Diagonal Walks', 'Perimeter Promenade', 'Goat Sculpture'] },
  { slug: 'fairmount-park', name: 'Fairmount Park', city: 'Philadelphia', state: 'PA', lat: 39.9807, lng: -75.195, dLat: 0.025, dLng: 0.025, acreage: 2000, blurb: 'Schuylkill banks, historic houses, and long river-road runs.', biome: 'meadow', layout: 'forest', landmarks: ['Boathouse Row', 'Lemon Hill', 'Belmont Plateau'] },
  { slug: 'clark-park', name: 'Clark Park', city: 'Philadelphia', state: 'PA', lat: 39.9464, lng: -75.2103, dLat: 0.002, dLng: 0.0024, acreage: 9.1, blurb: 'West Philadelphia’s neighborhood square — farmers market, ballfield, and Baltimore Avenue shade.', biome: 'urban', layout: 'plaza-square', landmarks: ['Market Lawn', 'Ballfield', 'Charles Dickens Statue'] },
  { slug: 'washington-square-philly', name: 'Washington Square', city: 'Philadelphia', state: 'PA', lat: 39.9475, lng: -75.1527, dLat: 0.0016, dLng: 0.0018, acreage: 6.4, blurb: 'A historic square of the Unknown Soldier tomb and Independence Mall shade.', biome: 'urban', layout: 'plaza-square', landmarks: ['Tomb of the Unknown Soldier', 'Washington Memorial', 'Walnut Street Gate'] },
];

export const PARKS: Park[] = SEEDS.map(makePark);

const extraParks: Park[] = [];

export function catalogParks(): Park[] {
  return [...PARKS, ...extraParks];
}

export function registerPark(park: Park): Park {
  const existing = catalogParks().find((item) => item.slug === park.slug || item.id === park.id);
  if (existing) return existing;
  extraParks.push(park);
  return park;
}

export function registerParks(parks: Park[]): void {
  for (const park of parks) registerPark(park);
}

export function parkBySlug(slug: string): Park | undefined {
  return catalogParks().find((park) => park.slug === slug);
}

export function parkById(id: string): Park | undefined {
  return catalogParks().find((park) => park.id === id);
}
