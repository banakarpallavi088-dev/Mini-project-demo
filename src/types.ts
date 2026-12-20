export type LanguageCode =
  | 'en'
  | 'kn'
  | 'hi'
  | 'te'
  | 'ta'
  | 'ml'
  | 'mr'
  | 'bn'
  | 'gu'
  | 'pa'
  | 'or'
  | 'as';

export type InterfaceMode = 'simple' | 'advanced';

export type UserRole =
  | 'citizen'
  | 'farmer'
  | 'buyer'
  | 'waste_collector'
  | 'agricultural_collector'
  | 'recycling_business'
  | 'ngo'
  | 'healthcare_facility'
  | 'biomedical_collector'
  | 'treatment_facility'
  | 'admin';

export type PageRoute =
  | 'home'
  | 'marketplace'
  | 'agri-marketplace'
  | 'reuse'
  | 'pickups'
  | 'ai-identify'
  | 'centres'
  | 'challenges'
  | 'biomedical'
  | 'dashboard'
  | 'admin';

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  name: string;
  phone: string;
  verified: boolean;
  is_demo: boolean;
  state: string;
  district: string;
  taluk: string;
  village: string;
  pincode: string;
  address: string;
  organization_name: string;
  bio: string;
  license_number: string;
  authorization_status: string;
  language: LanguageCode;
  interface_mode: InterfaceMode;
  high_contrast: boolean;
  low_bandwidth_mode: boolean;
}

export interface MarketplaceListing {
  id: string;
  user_id: string;
  seller_name: string;
  seller_phone?: string;
  seller_is_demo?: number;
  title: string;
  category: string;
  description: string;
  quantity: number;
  unit: string;
  condition: string;
  price_inr: number;
  is_free: number;
  state: string;
  district: string;
  village: string;
  pincode: string;
  image_url: string;
  status: string;
  is_demo: number;
  created_at: string;
}

export interface AgriListing {
  id: string;
  farmer_id: string;
  farmer_name: string;
  farmer_phone?: string;
  farmer_is_demo?: number;
  material_type: string;
  title: string;
  description: string;
  quantity: number;
  unit: string;
  price_per_unit_inr: number;
  condition: string;
  moisture_percent: number;
  state: string;
  district: string;
  taluk: string;
  village: string;
  pincode: string;
  image_url: string;
  status: string;
  is_demo: number;
  created_at: string;
}

export interface ReuseTutorial {
  id: string;
  domain: 'agricultural' | 'household';
  waste_material: string;
  title: string;
  difficulty: string;
  estimated_time: string;
  approx_cost_inr: string;
  tools: string[];
  steps: string[];
  safety_instructions: string;
  env_benefits: string;
  possible_uses: string;
  image_url: string;
  avg_rating?: number;
  rating_count?: number;
  user_rating?: number;
}

export interface PickupBooking {
  id: string;
  user_id: string;
  requester_name?: string;
  collector_name?: string;
  booking_type: 'household' | 'agricultural';
  waste_category: string;
  quantity: number;
  unit: string;
  photo_url: string;
  proof_url?: string;
  address: string;
  state: string;
  district: string;
  taluk: string;
  village: string;
  pincode: string;
  lat: number | null;
  lng: number | null;
  preferred_date: string;
  preferred_time: string;
  contact_phone: string;
  instructions?: string;
  collector_id: string | null;
  vehicle_number: string;
  actual_quantity: number | null;
  status: string;
  service_rating?: number | null;
  service_rating_comment?: string | null;
  is_demo: number;
  created_at: string;
}

export interface RecyclingCentre {
  id: string;
  name: string;
  category: string;
  address: string;
  state: string;
  district: string;
  city: string;
  pincode: string;
  lat: number;
  lng: number;
  acceptedWaste: string[];
  phone: string;
  opening_hours: string;
  is_verified: number;
  is_demo: number;
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  category: string;
  target_label: string;
  target_value: number;
  points_reward: number;
  competition_scope: string;
  image_url: string;
}

export interface HealthcareFacility {
  id: string;
  user_id: string;
  facility_name: string;
  facility_type: string;
  registration_number: string;
  state: string;
  district: string;
  taluk?: string;
  pincode?: string;
  address: string;
  responsible_officer: string;
  contact_phone: string;
  email?: string;
  authorization_details?: string;
  authorization_status: string;
  is_demo: number;
  created_at: string;
}

export interface BiomedicalRecord {
  id: string;
  facility_id: string;
  facility_name: string;
  facility_type?: string;
  state?: string;
  district?: string;
  taluk?: string;
  pincode?: string;
  address?: string;
  registration_number: string;
  authorization_status: string;
  color_category: 'Yellow' | 'Red' | 'White' | 'Blue';
  waste_description: string;
  quantity_kg: number;
  unit?: string;
  generation_date: string;
  collection_date?: string;
  pickup_location?: string;
  special_instructions?: string;
  department: string;
  container_id: string;
  responsible_officer: string;
  status: string;
  collector_id?: string | null;
  vehicle_number?: string;
  acknowledgement_no?: string;
  transfer_vehicle?: string;
  treatment_method?: string;
  autoclaving_temp_c?: number;
  treated_at?: string;
  is_demo: number;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  title_key: string;
  message: string;
  link_module: string;
  is_read: number;
  created_at: string;
}

export interface TransactionItem {
  id: string;
  source_type: 'household' | 'agricultural';
  source_id: string;
  seller_id: string;
  buyer_id: string;
  seller_name: string;
  buyer_name: string;
  item_title: string;
  amount_inr: number;
  quantity: number;
  unit: string;
  status: string;
  is_demo: number;
  created_at: string;
}

export interface CollectorProfile {
  user_id: string;
  collector_type: string;
  vehicle_type: string;
  vehicle_number: string;
  service_districts: string;
  license_id: string;
  is_authorized: number;
  rating_avg: number;
  completed_count: number;
}

export interface RoleWorkspaceData {
  role: UserRole;
  metrics: {
    myAgriListings: number;
    pendingAgriSales: number;
    myPurchases: number;
    myHhListings: number;
    myRequests: number;
    myPickupsOpen: number;
    myTransactionsCount: number;
    totalSalesInr: number;
    collectorQueueCount: number;
    totalChallenges: number;
  };
  collectorProfile: CollectorProfile | null;
  biomedicalSummary: {
    openContainers: number;
    treatedContainers: number;
  } | null;
}
