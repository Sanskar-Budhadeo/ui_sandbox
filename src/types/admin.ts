export interface AdminUser {
  id: string;
  user_id: string;
  role: 'super_admin' | 'admin' | 'analyst' | 'deployment_officer';
  created_at: string;
  updated_at: string;
  created_by: string | null;
  profiles: {
    email: string | null;
    full_name: string | null;
  };
  creator?: {
    email: string | null;
    full_name: string | null;
  };
}

export interface UserProfile {
  id: string;
  email: string | null;
  full_name: string | null;
}
