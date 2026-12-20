import crypto from 'crypto';
import { db } from './db.js';
import { hashPassword } from './auth.js';

const IMG_AGRI = '/src/assets/images/agri_waste_coir_1796115336697.jpg';
const IMG_REUSE = '/src/assets/images/reuse_upcycling_1796115337814.jpg';
const IMG_SORT = '/src/assets/images/waste_sorting_clean_1796115338077.jpg';
const IMG_BIO = '/src/assets/images/biomedical_safety_1796115338866.jpg';
const IMG_COMMUNITY = '/src/assets/images/community_cleanup_1796115339412.jpg';

export function seedDatabaseIfEmpty(): void {
  const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  if (userCount > 0) return;
  seedDemoRecords();
}

export function resetDemoData(): void {
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM environmental_contributions WHERE is_demo = 1').run();
    db.prepare('DELETE FROM biomedical_collection_records WHERE waste_record_id IN (SELECT id FROM biomedical_waste_records WHERE is_demo = 1)').run();
    db.prepare('DELETE FROM treatment_records WHERE waste_record_id IN (SELECT id FROM biomedical_waste_records WHERE is_demo = 1)').run();
    db.prepare('DELETE FROM biomedical_waste_records WHERE is_demo = 1').run();
    db.prepare('DELETE FROM healthcare_facilities WHERE is_demo = 1').run();
    db.prepare('DELETE FROM collection_records WHERE booking_id IN (SELECT id FROM pickup_bookings WHERE is_demo = 1)').run();
    db.prepare('DELETE FROM pickup_bookings WHERE is_demo = 1').run();
    db.prepare('DELETE FROM agricultural_orders WHERE is_demo = 1').run();
    db.prepare('DELETE FROM agricultural_listings WHERE is_demo = 1').run();
    db.prepare('DELETE FROM marketplace_requests WHERE is_demo = 1').run();
    db.prepare('DELETE FROM marketplace_listings WHERE is_demo = 1').run();
    db.prepare('DELETE FROM transactions WHERE is_demo = 1').run();
    db.prepare('DELETE FROM recycling_centres WHERE is_demo = 1').run();
    db.prepare('DELETE FROM users WHERE is_demo = 1').run();
    seedDemoRecords();
  });
  tx();
}

function seedDemoRecords(): void {
  const now = new Date().toISOString();
  const demoPassHash = hashPassword('Demo@2026');

  const demoUsers = [
    { id: 'demo-farmer-1', email: 'farmer.demo@wastetoworth.in', role: 'farmer', name: 'Ramesh Gowda (Demo Farmer)', phone: '+91 98450 11223', state: 'Karnataka', district: 'Mandya', taluk: 'Maddur', village: 'Koppa', pincode: '571425', org: 'Koppa Krishi Collective', lang: 'kn', mode: 'simple' },
    { id: 'demo-buyer-1', email: 'buyer.demo@wastetoworth.in', role: 'buyer', name: 'Ananya Deshmukh (Demo Buyer)', phone: '+91 98220 33445', state: 'Maharashtra', district: 'Pune', taluk: 'Haveli', village: 'Kothrud', pincode: '411038', org: 'Sahyadri Bio-Packaging Pvt Ltd', lang: 'en', mode: 'advanced' },
    { id: 'demo-citizen-1', email: 'citizen.demo@wastetoworth.in', role: 'citizen', name: 'Priya Nair (Demo Citizen)', phone: '+91 99001 55667', state: 'Karnataka', district: 'Bengaluru Urban', taluk: 'Bengaluru South', village: 'Jayanagar', pincode: '560041', org: 'Jayanagar Green Block', lang: 'en', mode: 'advanced' },
    { id: 'demo-agri-col-1', email: 'collector.demo@wastetoworth.in', role: 'agricultural_collector', name: 'Suresh Patil (Demo Agri Collector)', phone: '+91 97400 77889', state: 'Karnataka', district: 'Mysuru', taluk: 'Nanjangud', village: 'Hullahalli', pincode: '571314', org: 'Cauvery Agri Logistics', lang: 'kn', mode: 'advanced' },
    { id: 'demo-waste-col-1', email: 'waste.collector@wastetoworth.in', role: 'waste_collector', name: 'Karthik Rao (Demo Waste Collector)', phone: '+91 98860 99001', state: 'Karnataka', district: 'Bengaluru Urban', taluk: 'Bengaluru East', village: 'Indiranagar', pincode: '560038', org: 'Hasiru Mitra Dry Waste Hub', lang: 'en', mode: 'advanced' },
    { id: 'demo-hospital-1', email: 'hospital.demo@wastetoworth.in', role: 'healthcare_facility', name: 'Dr. Kavitha Rao (Demo Hospital)', phone: '+91 80 2233 4455', state: 'Karnataka', district: 'Bengaluru Urban', taluk: 'Bengaluru North', village: 'Malleshwaram', pincode: '560003', org: 'Kaveri Community Hospital (DEMO)', lang: 'en', mode: 'advanced' },
    { id: 'demo-bio-col-1', email: 'biocollector.demo@wastetoworth.in', role: 'biomedical_collector', name: 'Vikram Singh (Demo Bio Collector)', phone: '+91 98451 66778', state: 'Karnataka', district: 'Bengaluru Urban', taluk: 'Yelahanka', village: 'Peenya', pincode: '560058', org: 'SafeMed Bio-Transport (DEMO)', lang: 'hi', mode: 'advanced' },
    { id: 'demo-treatment-1', email: 'treatment.demo@wastetoworth.in', role: 'treatment_facility', name: 'CleanMed CBMWTF (Demo Treatment)', phone: '+91 80 2839 1122', state: 'Karnataka', district: 'Bengaluru Rural', taluk: 'Dobbaspet', village: 'KIADB Phase 2', pincode: '562111', org: 'CleanMed Treatment Facility (DEMO)', lang: 'en', mode: 'advanced' },
    { id: 'demo-admin-1', email: 'admin.demo@wastetoworth.in', role: 'admin', name: 'Meenakshi Iyer (Demo Admin)', phone: '+91 98452 00112', state: 'Karnataka', district: 'Bengaluru Urban', taluk: 'Bengaluru Central', village: 'Shivajinagar', pincode: '560001', org: 'Waste to Worth Governance', lang: 'en', mode: 'advanced' },
  ];

  const insertUser = db.prepare(
    `INSERT OR IGNORE INTO users (id, email, password_hash, role, name, phone, verified, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`
  );
  const insertProfile = db.prepare(
    `INSERT OR IGNORE INTO user_profiles (user_id, state, district, taluk, village, pincode, address, organization_name, bio, license_number, authorization_status, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertPref = db.prepare(
    `INSERT OR IGNORE INTO user_preferences (user_id, language, interface_mode, high_contrast, low_bandwidth_mode, updated_at)
     VALUES (?, ?, ?, 0, 0, ?)`
  );

  for (const u of demoUsers) {
    insertUser.run(u.id, u.email, demoPassHash, u.role, u.name, u.phone, now, now);
    insertProfile.run(
      u.id,
      u.state,
      u.district,
      u.taluk,
      u.village,
      u.pincode,
      `${u.village}, ${u.taluk}, ${u.district}, ${u.state}`,
      u.org,
      `Demonstration ${u.role} profile`,
      u.role.includes('bio') || u.role === 'healthcare_facility' || u.role === 'treatment_facility' ? `DEMO-AUTH-${u.id.toUpperCase()}` : '',
      u.role.includes('bio') || u.role === 'healthcare_facility' || u.role === 'treatment_facility' ? 'Demo Authorized' : 'Verified Demo',
      now
    );
    insertPref.run(u.id, u.lang, u.mode, now);
  }

  db.prepare(
    `INSERT OR IGNORE INTO collector_profiles (user_id, collector_type, vehicle_type, vehicle_number, service_districts, license_id, is_authorized, rating_avg, completed_count)
     VALUES (?, 'agricultural', 'Tractor Trolley', 'KA-11-AB-4421', 'Mandya, Mysuru, Ramanagara', 'DEMO-AGRI-COL-01', 1, 4.9, 14)`
  ).run('demo-agri-col-1');

  db.prepare(
    `INSERT OR IGNORE INTO collector_profiles (user_id, collector_type, vehicle_type, vehicle_number, service_districts, license_id, is_authorized, rating_avg, completed_count)
     VALUES (?, 'household', 'Electric Cargo Auto', 'KA-01-EV-8812', 'Bengaluru Urban', 'DEMO-HH-COL-01', 1, 4.8, 29)`
  ).run('demo-waste-col-1');

  db.prepare(
    `INSERT OR IGNORE INTO collector_profiles (user_id, collector_type, vehicle_type, vehicle_number, service_districts, license_id, is_authorized, rating_avg, completed_count)
     VALUES (?, 'biomedical', 'GPS Sealed Bio-Van', 'KA-04-BM-9002', 'Bengaluru Urban, Bengaluru Rural', 'DEMO-BMW-2016-09', 1, 5.0, 42)`
  ).run('demo-bio-col-1');

  // 12 Household Marketplace Demo Listings
  const householdItems = [
    ['hh-demo-1', 'demo-citizen-1', 'NCERT Class 10 & 12 Science Textbooks (Set of 14)', 'Old books', 'Clean textbooks with minimal pencil notes, ideal for rural school library or students.', 14, 'items', 'Good', 0, 1, 'Karnataka', 'Bengaluru Urban', 'Jayanagar', '560041', IMG_REUSE],
    ['hh-demo-2', 'demo-citizen-1', 'Clean Cotton Sarees & Kurta Bundle (12 Pieces)', 'Clothes', 'Washed and neatly folded cotton garments suitable for upcycling into tote bags or donation.', 12, 'items', 'Good', 0, 1, 'Karnataka', 'Bengaluru Urban', 'JP Nagar', '560078', IMG_REUSE],
    ['hh-demo-3', 'demo-buyer-1', 'Solid Teak Study Chair (Minor Polish Needed)', 'Furniture', 'Sturdy wooden chair with intact frame; needs light sanding and natural oil polish.', 1, 'items', 'Fair', 450, 0, 'Maharashtra', 'Pune', 'Kothrud', '411038', IMG_REUSE],
    ['hh-demo-4', 'demo-citizen-1', 'Sorted Clear PET Water Bottles (Cleaned & Crushed)', 'Plastic materials', 'Rinsed, label-removed PET bottles ready for local plastic recycling processor.', 18, 'kg', 'Clean', 270, 0, 'Karnataka', 'Bengaluru Urban', 'Indiranagar', '560038', IMG_SORT],
    ['hh-demo-5', 'demo-citizen-1', 'Bundled Old English & Kannada Newspapers', 'Paper', 'Dry, neatly tied stacks of 6 months of daily newspapers for paper bag making or pulping.', 25, 'kg', 'Clean', 350, 0, 'Karnataka', 'Bengaluru Urban', 'Basavanagudi', '560004', IMG_SORT],
    ['hh-demo-6', 'demo-buyer-1', 'Flattened Corrugated Moving Cartons (20 Boxes)', 'Cardboard', 'Double-wall clean cardboard boxes ideal for shifting or community organizers.', 20, 'items', 'Good', 300, 0, 'Maharashtra', 'Pune', 'Shivajinagar', '411005', IMG_SORT],
    ['hh-demo-7', 'demo-citizen-1', 'Wide-Mouth Glass Pickle & Jam Jars (Set of 16)', 'Glass', 'Sterilized glass jars with metal lids, ready for kitchen pantry or zero-waste refill.', 16, 'items', 'Like New', 0, 1, 'Karnataka', 'Bengaluru Urban', 'Malleshwaram', '560003', IMG_REUSE],
    ['hh-demo-8', 'demo-citizen-1', 'Clean Aluminum Beverage Cans & Scrap Utensils', 'Metal', 'Sorted aluminum cans and old pressure cooker lids for metal foundry recycling.', 9, 'kg', 'Clean', 810, 0, 'Karnataka', 'Bengaluru Urban', 'Koramangala', '560034', IMG_SORT],
    ['hh-demo-9', 'demo-buyer-1', 'Refurbished Bajaj Table Fan (Working)', 'Reusable electronic products', 'Tested 3-speed table fan with intact cord; donating to student hostel.', 1, 'items', 'Working', 0, 1, 'Maharashtra', 'Pune', 'Aundh', '411007', IMG_SORT],
    ['hh-demo-10', 'demo-citizen-1', 'Stainless Steel Tiffin Boxes & Plates (8 Pieces)', 'Household items', 'Clean surplus kitchen steelware for community kitchen or students.', 8, 'items', 'Good', 0, 1, 'Karnataka', 'Bengaluru Urban', 'HSR Layout', '560102', IMG_REUSE],
    ['hh-demo-11', 'demo-buyer-1', 'Engineering Reference Books (Civil & Mechanical)', 'Old books', '8 hardcover textbooks in clean condition for polytechnic students.', 8, 'items', 'Like New', 400, 0, 'Maharashtra', 'Pune', 'Deccan', '411004', IMG_REUSE],
    ['hh-demo-12', 'demo-citizen-1', 'HDPE Detergent & Milk Jugs (Washed, 12 kg)', 'Plastic materials', 'High-density polyethylene bottles sorted by color for pelletizing.', 12, 'kg', 'Clean', 240, 0, 'Karnataka', 'Bengaluru Urban', 'Whitefield', '560066', IMG_SORT],
  ];

  const insertHH = db.prepare(
    `INSERT OR IGNORE INTO marketplace_listings
     (id, user_id, title, category, description, quantity, unit, condition, price_inr, is_free, state, district, village, pincode, image_url, status, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Available', 1, ?, ?)`
  );
  for (const h of householdItems) {
    insertHH.run(...h, now, now);
  }

  // 12 Agricultural Waste Demo Listings
  const agriItems = [
    ['agri-demo-1', 'demo-farmer-1', 'Rice straw', 'Sun-Dried Paddy Straw Bales (Mandya)', 'Clean, golden rice straw baled after harvest. Ideal for mushroom cultivation, cattle fodder, or packaging pulp.', 15, 'Quintals', 280, 'Dry & Baled', 10, 'Karnataka', 'Mandya', 'Maddur', 'Koppa', '571425', 12.584, 77.043, IMG_AGRI],
    ['agri-demo-2', 'demo-farmer-1', 'Rice husk', 'Fine Rice Husk Bulk Lot', 'Sieved rice husk from huller mill, suitable for biomass boilers, brick kilns, and silica extraction.', 4, 'Tonnes', 3600, 'Dry', 9, 'Karnataka', 'Mandya', 'Pandavapura', 'Chinkurali', '571434', 12.495, 76.671, IMG_AGRI],
    ['agri-demo-3', 'demo-farmer-1', 'Coconut husk', 'Mature Coconut Husks for Coir Processing', 'Unretted brown coconut husks from organic farm, ready for coir fiber extraction or cocopeat units.', 2000, 'Bags', 18, 'Fresh Dry', 14, 'Tamil Nadu', 'Coimbatore', 'Pollachi', 'Zamin Uthukuli', '642004', 10.658, 77.008, IMG_AGRI],
    ['agri-demo-4', 'demo-farmer-1', 'Coconut shells', 'Clean Dried Coconut Shells (Charcoal Grade)', 'Split dried coconut shells free of husk fiber, high calorific value for activated carbon makers.', 800, 'Kilograms', 14, 'Sun-Dried', 8, 'Kerala', 'Kozhikode', 'Vadakara', 'Onchiyam', '673308', 11.608, 75.591, IMG_AGRI],
    ['agri-demo-5', 'demo-farmer-1', 'Sugarcane bagasse', 'Crushed Sugarcane Bagasse Fibre', 'Freshly pressed dry bagasse fiber suitable for biodegradable tableware, paper pulp, and cogeneration.', 6, 'Tonnes', 2900, 'Pressed Dry', 18, 'Maharashtra', 'Kolhapur', 'Karveer', 'Shiroli', '416122', 16.743, 74.281, IMG_AGRI],
    ['agri-demo-6', 'demo-farmer-1', 'Wheat straw', 'Golden Wheat Bhusa / Straw', 'Clean chaffed wheat straw packed in jumbo bags for dairy farms and bio-briquette plants.', 25, 'Quintals', 420, 'Clean Dry', 9, 'Haryana', 'Karnal', 'Nilokheri', 'Taraori', '132116', 29.791, 76.935, IMG_AGRI],
    ['agri-demo-7', 'demo-farmer-1', 'Banana stems', 'Fresh Harvested Banana Pseudostems', 'Cut banana stems from Nendran & Yelakki plantation, ideal for natural banana fiber extraction.', 1200, 'Kilograms', 5, 'Fresh Cut', 65, 'Tamil Nadu', 'Tiruchirappalli', 'Lalgudi', 'Poovalur', '621712', 10.873, 78.821, IMG_AGRI],
    ['agri-demo-8', 'demo-farmer-1', 'Banana leaves', 'Dried & Trimmed Banana Leaf Bundles', 'Clean trimmed leaves suitable for eco-plates, cattle feed, or composting.', 350, 'Kilograms', 12, 'Semi-Dry', 22, 'Kerala', 'Thrissur', 'Chalakudy', 'Koratty', '680308', 10.268, 76.345, IMG_AGRI],
    ['agri-demo-9', 'demo-farmer-1', 'Corn cobs', 'Shelled Dry Maize / Corn Cobs', 'Whole dry corn cobs after grain shelling; suitable for biochar kilns and industrial abrasives.', 12, 'Quintals', 350, 'Dry', 11, 'Karnataka', 'Davanagere', 'Harihar', 'Malebennur', '577530', 14.349, 75.736, IMG_AGRI],
    ['agri-demo-10', 'demo-farmer-1', 'Groundnut shells', 'Clean Groundnut Hulls / Shells', 'Decorticated peanut shells ready for biomass briquetting and mushroom compost.', 18, 'Quintals', 390, 'Dry', 10, 'Gujarat', 'Rajkot', 'Gondal', 'Ribda', '360311', 22.138, 70.791, IMG_AGRI],
    ['agri-demo-11', 'demo-farmer-1', 'Dry leaves', 'Mango & Sapota Orchard Dry Leaf Mulch', 'Mixed dry orchard leaves free of plastic, ready for vermicomposting or moisture mulching.', 50, 'Bags', 45, 'Dry', 12, 'Maharashtra', 'Nashik', 'Niphad', 'Ozar', '422206', 20.098, 73.927, IMG_AGRI],
    ['agri-demo-12', 'demo-farmer-1', 'Animal manure', 'Composted Dairy Cow Dung (30-Day Cured)', 'Rich cured cow manure ready for biogas digesters, vermicompost beds, or organic farming.', 3, 'Tonnes', 2200, 'Cured', 28, 'Gujarat', 'Anand', 'Petlad', 'Boriavi', '388310', 22.587, 72.927, IMG_AGRI],
  ];

  const insertAgri = db.prepare(
    `INSERT OR IGNORE INTO agricultural_listings
     (id, farmer_id, material_type, title, description, quantity, unit, price_per_unit_inr, condition, moisture_percent, state, district, taluk, village, pincode, lat, lng, image_url, status, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Available', 1, ?, ?)`
  );
  for (const a of agriItems) {
    insertAgri.run(...a, now, now);
  }

  // 20 Reuse Tutorials (12 Agricultural + 8 Household)
  const existingTutorials = (db.prepare('SELECT COUNT(*) as c FROM reuse_tutorials').get() as { c: number }).c;
  if (existingTutorials === 0) {
    const tutorials = [
      // 12 Agricultural Reuse Tutorials
      {
        id: 'tut-agri-1', domain: 'agricultural', waste_material: 'Rice straw', title: 'Rice Straw into Oyster Mushroom Cultivation Substrate',
        difficulty: 'Beginner', estimated_time: '3–4 Weeks Cycle', approx_cost_inr: '₹350 per 10 beds',
        tools: ['Chaff cutter / sickle', 'Clean soaking drum', 'Polythene grow bags', 'Mushroom spawn', 'Clean water'],
        steps: ['Chop dry golden rice straw into 4–5 cm pieces.', 'Soak straw in clean water for 12 hours, then pasteurize in hot water (70–80°C) for 45 minutes.', 'Drain excess water on a clean mesh until moisture is ~65% (no drops when squeezed).', 'Layer cooled straw with oyster mushroom spawn inside perforated grow bags.', 'Hang bags in a shaded, humid room for 18–25 days and harvest fresh mushrooms.'],
        safety: 'Use clean, mold-free straw. Never burn leftover straw; compost spent substrate into rich garden manure.',
        env_benefits: 'Prevents stubble burning, reduces PM2.5 air pollution, and generates ₹1,500–₹2,500 extra income per 100 kg straw.',
        possible_uses: 'Fresh oyster mushrooms for sale, spent mushroom compost for crops.', image_url: IMG_AGRI
      },
      {
        id: 'tut-agri-2', domain: 'agricultural', waste_material: 'Coconut husk', title: 'Coconut Husk into Coir Fiber & Cocopeat Blocks',
        difficulty: 'Intermediate', estimated_time: '5–7 Days', approx_cost_inr: '₹500 (small batch)',
        tools: ['Wooden mallet / decorticator', 'Water tub', 'Coarse sieve', 'Sun-drying mat'],
        steps: ['Soak brown coconut husks in clean water for 4–5 days to soften pith.', 'Beat soaked husks with a wooden mallet or pass through a coir defibring drum.', 'Separate long golden coir fibers from fine cocopeat pith using a coarse sieve.', 'Wash cocopeat thoroughly to reduce natural salts and sun-dry both fiber and pith.', 'Twist coir into garden twine/mats and press cocopeat into nursery seedling media.'],
        safety: 'Wear gloves while beating husks and keep retting water clean to prevent mosquito breeding.',
        env_benefits: 'Replaces synthetic peat moss and plastic garden twine with 100% biodegradable natural fiber.',
        possible_uses: 'Rope, doormats, nursery potting mix, erosion-control mats.', image_url: IMG_AGRI
      },
      {
        id: 'tut-agri-3', domain: 'agricultural', waste_material: 'Banana stems', title: 'Banana Pseudostems into Natural Textile & Craft Fiber',
        difficulty: 'Intermediate', estimated_time: '3 Days', approx_cost_inr: '₹200',
        tools: ['Sharp machete', 'Blunt scraper / fiber extractor', 'Bamboo drying rack'],
        steps: ['Split fresh harvested banana pseudostem into outer leaf sheaths.', 'Scrape away soft pulpy tissue using a blunt wooden or metal scraper on a flat board.', 'Wash extracted long white ribbons in clean water.', 'Hang fibers in shade for 24–36 hours to preserve tensile strength and natural sheen.', 'Bundle graded fibers for woven mats, handicrafts, or eco-paper mills.'],
        safety: 'Handle cutting blades carefully; use leftover wet pith for liquid organic bio-fertilizer.',
        env_benefits: 'Turns post-harvest stem waste (which otherwise rots in fields) into high-value natural textile fiber.',
        possible_uses: 'Handwoven baskets, biodegradable cordage, handmade paper.', image_url: IMG_AGRI
      },
      {
        id: 'tut-agri-4', domain: 'agricultural', waste_material: 'Sugarcane bagasse', title: 'Sugarcane Bagasse into Handmade Eco-Paper Pulp',
        difficulty: 'Intermediate', estimated_time: '2 Days', approx_cost_inr: '₹300',
        tools: ['Large boiling pot', 'Blender / beater', 'Wooden deckle & screen frame', 'Cotton cloth sheets'],
        steps: ['Chop dry depithed sugarcane bagasse into 2 cm lengths and soak overnight.', 'Simmer fibers in water with mild washing soda for 2 hours until soft.', 'Rinse fibers thoroughly with clean water and blend into smooth pulp.', 'Dip screen deckle into pulp vat to form thin uniform sheets.', 'Press between cotton cloths to remove water and air-dry flat.'],
        safety: 'Wear heat-resistant gloves during boiling and neutralize wash water before garden disposal.',
        env_benefits: 'Saves trees by replacing wood pulp with abundant sugar-mill residue.',
        possible_uses: 'Greeting cards, biodegradable seed paper, packaging sleeves.', image_url: IMG_AGRI
      },
      {
        id: 'tut-agri-5', domain: 'agricultural', waste_material: 'Dry leaves', title: 'Dry Orchard Leaves into Nutrient-Rich Leaf Compost',
        difficulty: 'Beginner', estimated_time: '6–8 Weeks', approx_cost_inr: '₹0–₹100',
        tools: ['Bamboo / wire compost bin', 'Shredder or garden fork', 'Watering can'],
        steps: ['Collect dry leaves free of plastic or stones and crush/shred them.', 'Layer 3 parts dry brown leaves with 1 part green kitchen/farm greens and a handful of cow dung slurry.', 'Moisten each layer lightly so it feels like a damp sponge.', 'Turn the heap every 10–14 days for aeration.', 'Sieve dark, earthy leaf mold after 6–8 weeks.'],
        safety: 'Never burn dry leaf heaps; keep compost moist (not waterlogged) to prevent odors.',
        env_benefits: 'Locks carbon into soil, improves water retention by 30%, and replaces chemical fertilizers.',
        possible_uses: 'Nursery potting soil, orchard root-zone top dressing.', image_url: IMG_AGRI
      },
      {
        id: 'tut-agri-6', domain: 'agricultural', waste_material: 'Animal manure', title: 'Cow & Farm Manure into Vermicompost Organic Fertilizer',
        difficulty: 'Beginner', estimated_time: '45–60 Days', approx_cost_inr: '₹400 (earthworms)',
        tools: ['Shaded brick/HDPE bed', 'Eisenia fetida composting worms', 'Gunny sacks', 'Sieve'],
        steps: ['Pre-compost fresh manure for 15 days with turning so initial heat dissipates.', 'Spread a 15 cm layer of dry crop straw at the base of a shaded bed.', 'Add cooled manure and release red wiggler earthworms on top.', 'Cover with damp gunny bags and sprinkle water twice a week.', 'Harvest dark granular vermicompost castings from the top layer after 45 days.'],
        safety: 'Wash hands thoroughly after handling manure; never use fresh hot manure directly with worms.',
        env_benefits: 'Eliminates methane from open manure heaps and restores beneficial soil microbes.',
        possible_uses: 'High-value organic fertilizer for vegetables, paddy, and fruit orchards.', image_url: IMG_AGRI
      },
      {
        id: 'tut-agri-7', domain: 'agricultural', waste_material: 'Groundnut shells', title: 'Groundnut Shells into Compressed Biomass Garden Blocks',
        difficulty: 'Intermediate', estimated_time: '2 Days', approx_cost_inr: '₹250',
        tools: ['Crusher / mortar', 'Starch binder (rice gruel)', 'Manual mold press'],
        steps: ['Clean and coarsely crush dry groundnut shells.', 'Mix crushed shells with natural rice-starch binder (10:1 ratio) and minimal water.', 'Pack mixture tightly into cylindrical or brick molds.', 'Release molded blocks and sun-dry thoroughly for 48 hours.', 'Supply to clean-burning gasifier cookstoves or rural bakeries.'],
        safety: 'Dry completely before storage to prevent fungal growth; store away from open flames.',
        env_benefits: 'Replaces firewood deforestation with clean-burning agricultural hull energy.',
        possible_uses: 'Clean cookstove fuel, poultry bedding mulch.', image_url: IMG_AGRI
      },
      {
        id: 'tut-agri-8', domain: 'agricultural', waste_material: 'Corn cobs', title: 'Dry Corn Cobs into Soil-Enhancing Biochar (TLUD Method)',
        difficulty: 'Advanced', estimated_time: '3–4 Hours', approx_cost_inr: '₹600 (drum kiln)',
        tools: ['Ventilated steel drum kiln (TLUD)', 'Water spray hose', 'Shovel'],
        steps: ['Load bone-dry corn cobs vertically inside a Top-Lit Updraft (TLUD) pyrolysis drum.', 'Ignite only the top layer so pyrolysis moves downward with controlled air.', 'Once smoke clears and embers glow, seal air inlets and quench carefully with water.', 'Crush cooled porous biochar into 2–5 mm granules.', 'Charge biochar by soaking in compost tea or cow urine slurry for 7 days before adding to soil.'],
        safety: 'ONLY use enclosed, controlled kilns with water nearby—NEVER open-burn crop fields.',
        env_benefits: 'Sequesters stable carbon in agricultural soil for centuries and boosts fertilizer efficiency.',
        possible_uses: 'Soil carbon amendment, water filtration media.', image_url: IMG_AGRI
      },
      {
        id: 'tut-agri-9', domain: 'agricultural', waste_material: 'Crop residues', title: 'Crop Residues into Protective Farm Surface Mulch',
        difficulty: 'Beginner', estimated_time: '2–3 Hours', approx_cost_inr: '₹0',
        tools: ['Sickle / shredder', 'Rake'],
        steps: ['Chop dry crop stalks (maize, sorghum, pulses) into 10–15 cm pieces.', 'Spread an even 5–8 cm mulch blanket between crop rows around root zones.', 'Leave a 5 cm gap around plant stems to prevent collar rot.', 'Irrigate lightly so mulch settles against wind.', 'Allow earthworms to pull decomposed mulch naturally into topsoil.'],
        safety: 'Avoid mulching diseased crop leaves; use only healthy residue.',
        env_benefits: 'Reduces farm irrigation water need by 25–35%, suppresses weeds, and prevents soil erosion.',
        possible_uses: 'Orchard soil cover, vegetable bed moisture retention.', image_url: IMG_AGRI
      },
      {
        id: 'tut-agri-10', domain: 'agricultural', waste_material: 'Agricultural residues', title: 'Mixed Agro-Residues into Binderless Biomass Briquettes',
        difficulty: 'Advanced', estimated_time: '1 Day (Community Unit)', approx_cost_inr: '₹1,200 (community press rent)',
        tools: ['Hammer mill', 'Moisture meter', 'Mechanical briquette press'],
        steps: ['Collect dry sawdust, rice husk, and groundnut shells (moisture below 12%).', 'Grind coarse stalks into uniform 4–6 mm particle size.', 'Feed dry mix into a high-pressure piston or screw briquette press.', 'Cool extruded cylindrical briquettes on slotted racks.', 'Pack in waterproof sacks for industrial boiler buyers.'],
        safety: 'Wear dust mask and ear protection when operating grinders and presses.',
        env_benefits: 'Replaces coal in local rural industries while giving farmers steady residue income.',
        possible_uses: 'Industrial thermal fuel, brick kilns, tea drying.', image_url: IMG_AGRI
      },
      {
        id: 'tut-agri-11', domain: 'agricultural', waste_material: 'Coconut shells', title: 'Coconut Shells into Handcrafted Eco-Bowls & Planters',
        difficulty: 'Beginner', estimated_time: '2–3 Hours', approx_cost_inr: '₹80 (sandpaper & oil)',
        tools: ['Hacksaw', 'Coarse & fine sandpaper', 'Coconut oil', 'Drill (for planter drainage)'],
        steps: ['Saw mature dried coconut shell cleanly along the equator or top third.', 'Scrape interior kernel residue and smooth outer fibers with a file.', 'Sand inside and outside using 80, 150, then 320 grit sandpaper until glossy.', 'Drill a 6 mm bottom hole if making a succulent planter, or leave intact for bowls.', 'Rub cold-pressed coconut oil over the shell to bring out rich natural grain.'],
        safety: 'Clamp shell securely in a vice or holder while sawing and wear safety goggles.',
        env_benefits: 'Replaces single-use plastic bowls and planters with durable artisan crafts.',
        possible_uses: 'Serving bowls, desk organizers, hanging planters, eco-gifts.', image_url: IMG_AGRI
      },
      {
        id: 'tut-agri-12', domain: 'agricultural', waste_material: 'Crop residues', title: 'Zero-Burn In-Situ Decomposer Soil Improvement Method',
        difficulty: 'Beginner', estimated_time: '15–20 Days', approx_cost_inr: '₹150 per acre',
        tools: ['Bio-decomposer capsules / slurry', 'Knapsack sprayer', 'Rotavator / harrow'],
        steps: ['Prepare microbial decomposer solution (jaggery + chickpea flour + approved decomposer culture) in 200L water for 5 days.', 'Chop standing paddy/wheat stubble close to the soil.', 'Spray decomposer solution evenly across moist stubble.', 'Lightly mix residue into the top 5 cm of soil.', 'Wait 15–20 days as microbes turn tough cellulose into soft humus before next sowing.'],
        safety: 'Use only government/agricultural-university approved microbial cultures.',
        env_benefits: 'Directly replaces stubble burning, keeping nitrogen and organic matter inside the farmer’s field.',
        possible_uses: 'Pre-sowing soil enrichment for wheat, pulses, and vegetables.', image_url: IMG_AGRI
      },
      // 8 Household Reuse Tutorials
      {
        id: 'tut-hh-1', domain: 'household', waste_material: 'Plastic bottles', title: 'PET Plastic Bottles into Self-Watering Herb Planters',
        difficulty: 'Beginner', estimated_time: '30 Minutes', approx_cost_inr: '₹0',
        tools: ['Scissors / craft cutter', 'Cotton wick strip', 'Potting soil'],
        steps: ['Wash and dry a 1L or 2L PET bottle and remove the plastic label.', 'Cut the bottle cleanly around the middle.', 'Poke a hole in the bottle cap and thread a 15 cm cotton cloth wick through it.', 'Fill the bottom half with water and invert the top half (cap down) into it.', 'Add potting mix and plant mint, coriander, or tulsi saplings.'],
        safety: 'Keep sharp cutter blades away from children; smooth cut plastic edges with tape.',
        env_benefits: 'Diverts single-use PET bottles from drains and grows fresh kitchen herbs.',
        possible_uses: 'Balcony herb garden, school science kits.', image_url: IMG_REUSE
      },
      {
        id: 'tut-hh-2', domain: 'household', waste_material: 'Old clothes', title: 'Old Cotton T-Shirts & Sarees into Reusable Shopping Bags',
        difficulty: 'Beginner', estimated_time: '45 Minutes', approx_cost_inr: '₹0',
        tools: ['Fabric scissors', 'Needle & strong thread (or sewing machine)'],
        steps: ['Lay clean worn cotton T-shirt or saree panel flat.', 'For a T-shirt bag, cut off sleeves and widen the neckline for handles.', 'Turn inside out and sew or double-knot the bottom hem securely.', 'For saree fabric, fold a 40x45 cm rectangle, stitch side seams, and attach braided cloth handles.', 'Fold compactly to keep in your pocket or scooter storage.'],
        safety: 'Ensure fabric is freshly washed and free of sharp pins before sewing.',
        env_benefits: 'Each cloth tote eliminates 100+ single-use plastic carry bags per year.',
        possible_uses: 'Grocery shopping, vegetable market trips, book totes.', image_url: IMG_REUSE
      },
      {
        id: 'tut-hh-3', domain: 'household', waste_material: 'Cardboard', title: 'Delivery Cardboard Boxes into Modular Desk Organizers',
        difficulty: 'Beginner', estimated_time: '1 Hour', approx_cost_inr: '₹30 (natural glue)',
        tools: ['Scale & pencil', 'Craft knife', 'Rice/wheat flour paste or PVA glue', 'Old newspaper/fabric'],
        steps: ['Flatten and measure cardboard panels to fit your desk or drawer.', 'Cut angled front walls and internal compartment dividers.', 'Join edges firmly using paper tape and natural glue.', 'Wrap outer surface with colorful old calendar paper or waste cotton fabric.', 'Allow to dry for 2 hours before storing stationery or cables.'],
        safety: 'Cut cardboard on a thick backing mat using slow, controlled strokes.',
        env_benefits: 'Extends cardboard lifespan and eliminates buying plastic desk trays.',
        possible_uses: 'Study table organizer, spice rack divider, toy bin.', image_url: IMG_REUSE
      },
      {
        id: 'tut-hh-4', domain: 'household', waste_material: 'Glass jars', title: 'Glass Pickle & Sauce Jars into Airtight Pantry Containers',
        difficulty: 'Beginner', estimated_time: '20 Minutes', approx_cost_inr: '₹0',
        tools: ['Warm soapy water', 'Baking soda & cooking oil (for glue removal)', 'Chalkboard labels'],
        steps: ['Soak glass jars in warm soapy water for 20 minutes to peel off labels.', 'Rub stubborn adhesive with a 1:1 paste of baking soda and cooking oil, then wash.', 'Air-dry jars completely to ensure zero moisture inside.', 'Label lids with paper tags for dals, spices, oats, or homemade pickles.', 'Store neatly on kitchen shelves or carry to zero-waste kirana refill stores.'],
        safety: 'Inspect jar rims for tiny chips or cracks before food storage.',
        env_benefits: 'Glass can be reused indefinitely without leaching microplastics into food.',
        possible_uses: 'Dry spice storage, overnight oats, bulk grain refills.', image_url: IMG_REUSE
      },
      {
        id: 'tut-hh-5', domain: 'household', waste_material: 'Newspaper', title: 'Old Newspapers into Sturdy Folded Paper Carry Bags',
        difficulty: 'Beginner', estimated_time: '15 Minutes', approx_cost_inr: '₹0',
        tools: ['Cooked maida/wheat starch glue', 'Cardboard base insert', 'Jute twine'],
        steps: ['Stack 2 sheets of newspaper for double strength and fold lengthwise with a 2 cm overlap.', 'Glue the overlap seam flat and fold up 6 cm from the bottom edge.', 'Open the bottom fold into diamond corners, fold flaps inward, and glue shut.', 'Insert a scrap cardboard rectangle at the inside base for strength.', 'Punch two top holes and tie cotton/jute twine handles.'],
        safety: 'Use non-toxic flour paste; avoid carrying wet or heavy sharp items in paper bags.',
        env_benefits: 'Replaces thin plastic bags at local pharmacies, bakeries, and vegetable stalls.',
        possible_uses: 'Dry grocery bags, gift wrapping, community shop bags.', image_url: IMG_REUSE
      },
      {
        id: 'tut-hh-6', domain: 'household', waste_material: 'Kitchen waste', title: 'Home Kitchen Scraps into Odour-Free Terracotta Bin Compost',
        difficulty: 'Beginner', estimated_time: '45 Days', approx_cost_inr: '₹200 (clay pot / cocopeat)',
        tools: ['2 ventilated terracotta pots (or bucket with holes)', 'Cocopeat / dry leaves', 'Buttermilk'],
        steps: ['Line the bottom of a ventilated pot with 5 cm of dry leaves or cocopeat.', 'Add daily fruit/vegetable peels, coffee grounds, and crushed eggshells (avoid meat/dairy at first).', 'Cover every layer of wet kitchen scraps with an equal handful of dry leaves/cocopeat.', 'Sprinkle 2 tablespoons of sour buttermilk weekly as a natural microbial starter.', 'Harvest dark, sweet-smelling compost after 45 days.'],
        safety: 'Keep bin covered with a breathable cloth/lid to prevent fruit flies; never add sanitary or medical waste.',
        env_benefits: 'Cuts household landfill waste by 50% and prevents methane emissions.',
        possible_uses: 'Potted balcony plants, terrace vegetable gardens.', image_url: IMG_REUSE
      },
      {
        id: 'tut-hh-7', domain: 'household', waste_material: 'Old furniture', title: 'Old Wooden Furniture Restoration with Natural Sanding & Oil',
        difficulty: 'Intermediate', estimated_time: '1 Weekend', approx_cost_inr: '₹250',
        tools: ['Medium & fine sandpaper', 'Wood glue & clamps', 'Linseed or beeswax polish', 'Clean cotton cloth'],
        steps: ['Tighten loose screws and reglue wobbly joints using wood glue and clamps.', 'Sand off flaking old varnish evenly along the wood grain.', 'Wipe dust completely with a damp cloth and let dry.', 'Apply a thin coat of natural linseed oil or water-based low-VOC finish.', 'Buff with a dry cotton cloth after 12 hours for a warm satin finish.'],
        safety: 'Work in a well-ventilated space and wear a dust mask while sanding.',
        env_benefits: 'Extends hardwood furniture life by decades and saves bulky waste from dumping.',
        possible_uses: 'Study tables, bookshelves, dining chairs.', image_url: IMG_REUSE
      },
      {
        id: 'tut-hh-8', domain: 'household', waste_material: 'Waste paper', title: 'Shredded Office & Notebook Paper into Handmade Seed Paper',
        difficulty: 'Beginner', estimated_time: '1 Day', approx_cost_inr: '₹50',
        tools: ['Mixer grinder', 'Mesh strainer frame', 'Native flower/tulsi seeds', 'Towel'],
        steps: ['Tear clean used notebook/office paper into small bits and soak in warm water for 4 hours.', 'Blend soaked paper with water into a smooth, watery pulp.', 'Pour pulp into a tub and gently stir in tiny marigold or basil seeds (do not blend seeds!).', 'Scoop an even layer onto a fine mesh frame and press moisture out with a sponge.', 'Dry completely in shade—plant the paper in soil later to grow flowers!'],
        safety: 'Use clean non-glossy paper; avoid thermal receipts containing BPA.',
        env_benefits: 'Turns office scrap paper into living plantable stationery.',
        possible_uses: 'Eco-invitations, school craft projects, festival greeting cards.', image_url: IMG_REUSE
      },
    ];

    const insertTut = db.prepare(
      `INSERT INTO reuse_tutorials
       (id, domain, waste_material, title, difficulty, estimated_time, approx_cost_inr, tools_json, steps_json, safety_instructions, env_benefits, possible_uses, image_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const t of tutorials) {
      insertTut.run(
        t.id, t.domain, t.waste_material, t.title, t.difficulty, t.estimated_time, t.approx_cost_inr,
        JSON.stringify(t.tools), JSON.stringify(t.steps), t.safety, t.env_benefits, t.possible_uses, t.image_url, now
      );
    }
  }

  // 10 Community Challenges
  const existingChallenges = (db.prepare('SELECT COUNT(*) as c FROM challenges').get() as { c: number }).c;
  if (existingChallenges === 0) {
    const challengeList = [
      ['chal-1', 'Plastic-Free Week', 'Avoid single-use plastic bags, bottles, and cutlery for 7 consecutive days and log reusable swaps.', 'Plastic Reduction', '7 days plastic-free', 7, 150, 'All (Schools, Apartments, Villages)', IMG_COMMUNITY],
      ['chal-2', 'Recycle 5 kg of Waste', 'Segregate, clean, and hand over at least 5 kg of dry recyclables (PET, paper, glass, metal).', 'Recycling', '5 kg recycled', 5, 120, 'Individuals & Households', IMG_SORT],
      ['chal-3', 'Donate 10 Books', 'List and donate 10 clean school, college, or story books via the Waste to Worth Marketplace.', 'Reuse & Donation', '10 books donated', 10, 180, 'Schools & Colleges', IMG_REUSE],
      ['chal-4', 'One Household, One Compost Bin', 'Set up an active kitchen or garden compost bin and share weekly progress photos.', 'Composting', '1 active compost bin', 1, 200, 'Apartments & Households', IMG_REUSE],
      ['chal-5', 'Clean Your Neighbourhood', 'Organize or join a local street, park, or lakefront cleanup drive with segregated collection.', 'Community Cleanup', '1 cleanup drive', 1, 250, 'NGOs & Neighbourhoods', IMG_COMMUNITY],
      ['chal-6', 'E-waste Awareness Week', 'Collect unused chargers, batteries, and broken electronics and drop them at an authorised e-waste centre.', 'E-Waste Safety', '3 e-waste items', 3, 160, 'Colleges & Offices', IMG_SORT],
      ['chal-7', 'Old Clothes Donation Drive', 'Gather clean wearable clothes or cotton textiles for donation or tote-bag upcycling.', 'Textile Reuse', '10 garments', 10, 140, 'Schools, Apartments, NGOs', IMG_REUSE],
      ['chal-8', 'Save Paper Challenge', 'Switch to double-sided notebooks and collect 5 kg of scrap paper for handmade paper or recycling.', 'Paper Conservation', '5 kg paper saved', 5, 110, 'Schools & Offices', IMG_SORT],
      ['chal-9', 'Agricultural Waste Reuse Challenge', 'Convert rice straw, coconut husk, or dry leaves into compost, mulch, or mushroom beds without burning.', 'Agricultural Reuse', '50 kg agro-residue', 50, 300, 'Villages & Farmer Collectives', IMG_AGRI],
      ['chal-10', 'Village Cleanliness Campaign', 'Establish village-level dry/wet waste segregation points and educate 20 households.', 'Village Action', '20 households', 20, 350, 'Villages & Gram Panchayats', IMG_COMMUNITY],
    ];
    const insertChal = db.prepare(
      `INSERT INTO challenges (id, title, description, category, target_label, target_value, points_reward, competition_scope, image_url, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );
    for (const c of challengeList) {
      insertChal.run(...c, now);
    }
  }

  // 10 Recycling Centres (Clearly labelled DEMO)
  const centres = [
    ['rc-demo-1', 'Hasiru Mitra Dry Waste Collection Centre (Demo)', 'Plastic recycling', '12th Main, Indiranagar, Bengaluru', 'Karnataka', 'Bengaluru Urban', 'Bengaluru', '560038', 12.9784, 77.6408, ['Plastic', 'Paper', 'Cardboard', 'Metal'], '+91 80 4110 2201', '09:00 AM - 06:00 PM (Mon-Sat)', 0],
    ['rc-demo-2', 'Mandya Agro-Biomass & Coir Processing Hub (Demo)', 'Agricultural processing facilities', 'MC Road, Maddur Industrial Estate, Mandya', 'Karnataka', 'Mandya', 'Maddur', '571428', 12.5841, 77.0439, ['Rice straw', 'Rice husk', 'Coconut husk', 'Corn cobs'], '+91 8232 234 510', '08:00 AM - 05:30 PM (Mon-Sat)', 0],
    ['rc-demo-3', 'GreenBin E-Waste & Battery Drop Point (Demo)', 'E-waste collection', 'Peenya Industrial Area Phase 2, Bengaluru', 'Karnataka', 'Bengaluru Urban', 'Bengaluru', '560058', 13.0285, 77.5197, ['E-waste', 'Batteries', 'Cables', 'Metal'], '+91 80 2839 4412', '09:30 AM - 05:30 PM (Mon-Fri)', 0],
    ['rc-demo-4', 'Pune Sahyadri Paper & Glass Recovery Yard (Demo)', 'Paper recycling', 'Paud Road, Kothrud, Pune', 'Maharashtra', 'Pune', 'Pune', '411038', 18.5074, 73.8077, ['Paper', 'Cardboard', 'Glass', 'Books'], '+91 20 2543 8810', '09:00 AM - 06:30 PM (Mon-Sat)', 0],
    ['rc-demo-5', 'Chennai Marina Plastics & Metal Exchange (Demo)', 'Metal recycling', 'Guindy Industrial Estate, Chennai', 'Tamil Nadu', 'Chennai', 'Chennai', '600032', 13.0067, 80.2206, ['Plastic', 'Metal', 'Glass'], '+91 44 2250 1190', '08:30 AM - 06:00 PM (Mon-Sat)', 0],
    ['rc-demo-6', 'Kochi Haritha Compost & Organic Bio-Park (Demo)', 'Composting', 'Kalamassery Eco Zone, Kochi', 'Kerala', 'Ernakulam', 'Kochi', '683104', 10.0558, 76.3219, ['Organic waste', 'Dry leaves', 'Coconut husk'], '+91 484 254 9001', '08:00 AM - 05:00 PM (Daily)', 0],
    ['rc-demo-7', 'Hyderabad Deccan Reuse & Book Bank (Demo)', 'Donation centres', 'Banjara Hills Road No 12, Hyderabad', 'Telangana', 'Hyderabad', 'Hyderabad', '500034', 17.4126, 78.4398, ['Old books', 'Clothes', 'Furniture', 'Household items'], '+91 40 2335 7711', '10:00 AM - 07:00 PM (Tue-Sun)', 0],
    ['rc-demo-8', 'CleanMed Authorised Biomedical CBMWTF (Demo)', 'Authorised biomedical waste treatment facilities', 'KIADB Phase 2, Dobbaspet, Bengaluru Rural', 'Karnataka', 'Bengaluru Rural', 'Dobbaspet', '562111', 13.2371, 77.2412, ['Biomedical Yellow', 'Biomedical Red', 'Biomedical White Sharps', 'Biomedical Blue'], '+91 80 2839 1122', '24/7 Authorised Medical Transfer Only', 0],
    ['rc-demo-9', 'Ahmedabad Sabarmati Glass & Textile Upcycle Hub (Demo)', 'Glass recycling', 'Naroda Industrial Estate, Ahmedabad', 'Gujarat', 'Ahmedabad', 'Ahmedabad', '382330', 23.0726, 72.6517, ['Glass', 'Textile waste', 'Cardboard'], '+91 79 2281 3344', '09:00 AM - 06:00 PM (Mon-Sat)', 0],
    ['rc-demo-10', 'Ludhiana Punjab Straw Pellet & Biomass Mill (Demo)', 'Agricultural processing facilities', 'Focal Point Phase 5, Ludhiana', 'Punjab', 'Ludhiana', 'Ludhiana', '141010', 30.8805, 75.9182, ['Rice straw', 'Wheat straw', 'Corn cobs'], '+91 161 267 9900', '08:00 AM - 06:00 PM (Mon-Sat)', 0],
    ['rc-demo-11', 'Mysuru Cauvery Agro & Coir Processing Park (Demo)', 'Agricultural processing facilities', 'Hebbal Industrial Area, Mysuru', 'Karnataka', 'Mysuru', 'Mysuru', '570016', 12.3569, 76.6122, ['Rice straw', 'Sugarcane bagasse', 'Banana stems', 'Coconut husk'], '+91 821 240 2211', '08:30 AM - 06:00 PM (Mon-Sat)', 0],
    ['rc-demo-12', 'Mangaluru Coastal Plastics & Marine Fibre Recovery (Demo)', 'Plastic recycling', 'Baikampady Industrial Area, Mangaluru', 'Karnataka', 'Dakshina Kannada', 'Mangaluru', '575011', 12.9502, 74.8211, ['Plastic', 'Coconut shells', 'Glass', 'Metal'], '+91 824 240 8899', '09:00 AM - 06:00 PM (Mon-Sat)', 0],
    ['rc-demo-13', 'Belagavi Kunda Sugar Bagasse & Dry Waste Yard (Demo)', 'Composting', 'Udyambag Industrial Estate, Belagavi', 'Karnataka', 'Belagavi', 'Belagavi', '590008', 15.8256, 74.4982, ['Sugarcane bagasse', 'Groundnut shells', 'Organic waste', 'Paper'], '+91 831 244 7711', '08:30 AM - 05:30 PM (Mon-Sat)', 0],
    ['rc-demo-14', 'Hubballi-Dharwad North Karnataka E-Waste & Agri Hub (Demo)', 'E-waste collection', 'Gokul Road Industrial Estate, Hubballi', 'Karnataka', 'Dharwad', 'Hubballi', '580030', 15.3647, 75.0854, ['E-waste', 'Plastic', 'Corn cobs', 'Dry leaves'], '+91 836 222 5544', '09:00 AM - 06:00 PM (Mon-Sat)', 0],
  ];

  const insertRC = db.prepare(
    `INSERT OR IGNORE INTO recycling_centres
     (id, name, category, address, state, district, city, pincode, lat, lng, accepted_waste_json, phone, opening_hours, is_verified, is_demo, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
  );
  for (const r of centres) {
    insertRC.run(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], JSON.stringify(r[10]), r[11], r[12], r[13], now);
  }

  // 6 Pickup Demo Requests
  const pickups = [
    ['pk-demo-1', 'demo-farmer-1', 'agricultural', 'Coconut husk', 250, 'Kilograms', IMG_AGRI, 'Koppa Farm Gate, Near Canal Road', 'Karnataka', 'Mandya', 'Maddur', 'Koppa', '571425', 12.584, 77.043, '2026-12-03', '08:00 - 11:00', '+91 98450 11223', null, '', null, '', 'Pending'],
    ['pk-demo-2', 'demo-farmer-1', 'agricultural', 'Rice straw', 600, 'Kilograms', IMG_AGRI, 'Survey 42, Koppa Village', 'Karnataka', 'Mandya', 'Maddur', 'Koppa', '571425', 12.585, 77.045, '2026-12-02', '09:00 - 12:00', '+91 98450 11223', 'demo-agri-col-1', 'KA-11-AB-4421', null, '', 'Vehicle Assigned'],
    ['pk-demo-3', 'demo-farmer-1', 'agricultural', 'Sugarcane bagasse', 400, 'Kilograms', IMG_AGRI, 'Maddur Sugar Mill Road', 'Karnataka', 'Mandya', 'Maddur', 'Chamanahalli', '571428', 12.581, 77.048, '2026-11-28', '10:00 - 13:00', '+91 98450 11223', 'demo-agri-col-1', 'KA-11-AB-4421', 410, IMG_AGRI, 'Completed'],
    ['pk-demo-4', 'demo-citizen-1', 'household', 'Plastic', 12, 'Kilograms', IMG_SORT, '45, 4th T Block, Jayanagar', 'Karnataka', 'Bengaluru Urban', 'Bengaluru South', 'Jayanagar', '560041', 12.925, 77.593, '2026-12-03', '10:00 - 13:00', '+91 99001 55667', null, '', null, '', 'Pending'],
    ['pk-demo-5', 'demo-citizen-1', 'household', 'Paper', 18, 'Kilograms', IMG_SORT, '45, 4th T Block, Jayanagar', 'Karnataka', 'Bengaluru Urban', 'Bengaluru South', 'Jayanagar', '560041', 12.925, 77.593, '2026-12-02', '14:00 - 17:00', '+91 99001 55667', 'demo-waste-col-1', 'KA-01-EV-8812', null, '', 'Accepted'],
    ['pk-demo-6', 'demo-citizen-1', 'household', 'Glass', 8, 'Kilograms', IMG_SORT, '18, 12th Main, Indiranagar', 'Karnataka', 'Bengaluru Urban', 'Bengaluru East', 'Indiranagar', '560038', 12.978, 77.640, '2026-11-27', '09:00 - 12:00', '+91 99001 55667', 'demo-waste-col-1', 'KA-01-EV-8812', 8.5, IMG_SORT, 'Completed'],
  ];

  const insertPk = db.prepare(
    `INSERT OR IGNORE INTO pickup_bookings
     (id, user_id, booking_type, waste_category, quantity, unit, photo_url, address, state, district, taluk, village, pincode, lat, lng, preferred_date, preferred_time, contact_phone, collector_id, vehicle_number, actual_quantity, proof_url, status, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
  );
  for (const p of pickups) {
    insertPk.run(...p, now, now);
  }

  // Healthcare facility & Biomedical demo records
  db.prepare(
    `INSERT OR IGNORE INTO healthcare_facilities
     (id, user_id, facility_name, facility_type, registration_number, state, district, address, responsible_officer, contact_phone, authorization_status, is_demo, created_at)
     VALUES ('hf-demo-1', 'demo-hospital-1', 'Kaveri Community Hospital (DEMO)', '100-Bed Multi-Specialty Hospital', 'DEMO-KSPCB-BMW-2016-412', 'Karnataka', 'Bengaluru Urban', '8th Cross, Malleshwaram, Bengaluru 560003', 'Dr. Kavitha Rao', '+91 80 2233 4455', 'Demo Authorized (Simulated)', 1, ?)`
  ).run(now);

  const bioRecords = [
    ['bmw-demo-1', 'hf-demo-1', 'demo-hospital-1', 'Yellow', 'Soiled cotton dressings & infectious ward swabs (Demo)', 14.5, '2026-12-01', 'Surgical Ward A', 'YLW-2026-081', 'Dr. Kavitha Rao', 'Pickup Requested'],
    ['bmw-demo-2', 'hf-demo-1', 'demo-hospital-1', 'Red', 'Contaminated IV tubing & disposable plastic catheters (Demo)', 9.2, '2026-12-01', 'ICU Unit 2', 'RED-2026-082', 'Dr. Kavitha Rao', 'Collected'],
    ['bmw-demo-3', 'hf-demo-1', 'demo-hospital-1', 'White', 'Puncture-proof translucent box: used needles & scalpels (Demo)', 3.8, '2026-11-30', 'Emergency & OPD', 'WHT-2026-079', 'Dr. Kavitha Rao', 'Treated'],
    ['bmw-demo-4', 'hf-demo-1', 'demo-hospital-1', 'Blue', 'Broken glass medicine vials & metallic ampoule waste (Demo)', 6.0, '2026-11-30', 'Pathology Lab', 'BLU-2026-078', 'Dr. Kavitha Rao', 'Recorded'],
  ];

  const insertBMW = db.prepare(
    `INSERT OR IGNORE INTO biomedical_waste_records
     (id, facility_id, user_id, color_category, waste_description, quantity_kg, generation_date, department, container_id, responsible_officer, status, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
  );
  for (const b of bioRecords) {
    insertBMW.run(...b, now, now);
  }

  db.prepare(
    `INSERT OR IGNORE INTO biomedical_collection_records
     (id, waste_record_id, collector_id, acknowledgement_no, collected_quantity_kg, container_ids, transfer_vehicle, transfer_details, status, collected_at)
     VALUES ('bmwc-demo-1', 'bmw-demo-2', 'demo-bio-col-1', 'ACK-DEMO-9021', 9.2, 'RED-2026-082', 'KA-04-BM-9002', 'Barcoded manifest sealed & en route to CleanMed CBMWTF', 'Collected', ?)`
  ).run(now);

  db.prepare(
    `INSERT OR IGNORE INTO treatment_records
     (id, waste_record_id, treatment_facility_id, received_at, treatment_method, autoclaving_temp_c, completion_notes, completed_at, status)
     VALUES ('tr-demo-1', 'bmw-demo-3', 'demo-treatment-1', ?, 'Autoclaving + Shredding & Encapsulation (BMWM 2016)', 134, 'Spore strip test passed; sharps encapsulated safely (Demo Record).', ?, 'Treated')`
  ).run(now, now);

  // Demo Environmental Contributions (marked is_demo = 1)
  const demoContribs = [
    ['ec-demo-1', 'demo-citizen-1', 'Plastic', 18, 0, 'pickup', 'pk-demo-6', 1, 1],
    ['ec-demo-2', 'demo-citizen-1', 'Paper', 25, 14, 'marketplace', 'hh-demo-1', 1, 1],
    ['ec-demo-3', 'demo-farmer-1', 'Agricultural', 410, 0, 'pickup', 'pk-demo-3', 1, 1],
    ['ec-demo-4', 'demo-citizen-1', 'Organic', 12, 1, 'reuse', 'tut-hh-6', 1, 1],
  ];
  const insertEC = db.prepare(
    `INSERT OR IGNORE INTO environmental_contributions
     (id, user_id, category, weight_kg, items_count, source_type, source_id, verified, is_demo, recorded_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const ec of demoContribs) {
    insertEC.run(...ec, now);
  }

  // Unused import guard for IMG_BIO / crypto
  void IMG_BIO;
  void crypto;
}
