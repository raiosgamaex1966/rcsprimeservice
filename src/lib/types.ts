export type UserKind = "admin" | "professional" | "client";

export type Category = {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  sort_order: number;
};

export type Professional = {
  id: string;
  user_id: string;
  display_name: string;
  headline: string | null;
  bio: string | null;
  city: string | null;
  state: string | null;
  whatsapp: string | null;
  avatar_url: string | null;
  years_experience: number | null;
  is_featured: boolean;
  is_online: boolean;
  accepting_clients: boolean;
  rating_avg: number;
  rating_count: number;
  category_id: string | null;
  map_embed_url?: string | null;
  categories?: { id?: string; name: string; slug: string; icon: string | null } | null;
  created_at?: string;
};

export type ServiceQuote = {
  id: string;
  professional_id: string;
  client_user_id: string | null;
  client_name: string;
  client_email: string | null;
  client_phone: string | null;
  message: string;
  status: string;
  created_at: string;
  professionals?: { display_name: string; city: string | null; state: string | null; avatar_url: string | null } | null;
};

export type ProfessionalReview = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  author_name: string;
  author_avatar: string | null;
};

export type Job = {
  id: string;
  title: string;
  description: string;
  city: string | null;
  state: string | null;
  job_type: "service" | "freelance" | "employment";
  contact_whatsapp: string | null;
  contact_email: string | null;
  created_at: string;
  category_id: string | null;
  categories?: { name: string; slug: string; icon: string | null } | null;
};

export type DashboardStats = {
  total: number;
  active: number;
  archived: number;
  last7Days: number;
};

export type AdminStats = {
  totalTenants: number;
  totalUsersActive: number;
  totalUsersDeactivated: number;
  totalItems: number;
  itemsActive: number;
  itemsArchived: number;
  globalAdmins: number;
};
