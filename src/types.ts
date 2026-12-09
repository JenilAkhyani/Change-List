export type Membership = {
  team_id: number;
  team_name: string;
  business_unit_id: number;
  business_unit_name: string;
  role: string;
};

export type User = {
  id: number;
  name: string;
  email: string;
  memberships: Membership[];
};

export type Team = {
  id: number;
  name: string;
  business_unit_id: number;
  business_unit_name: string;
};

export type ChangeRequest = {
  id: number;
  title: string;
  description: string;
  status: string;
  priority: string;
  team_id: number;
  owner_id: number;
  created_by: number | null;
  created_at: string;
  updated_at: string;
  team_name: string;
  business_unit_id: number;
  business_unit_name: string;
  owner_name: string;
  comment_count: number;
  attachment_count: number;
  last_comment_at: string | null;
};

export type Comment = {
  id: number;
  request_id: number;
  author_id: number | null;
  author_name: string | null;
  body: string;
  created_at: string;
};

export type Attachment = {
  id: number;
  request_id: number;
  file_name: string;
  size_bytes: number;
  uploaded_by: number | null;
  uploaded_by_name: string | null;
  uploaded_at: string;
};

export const STATUSES = ['Draft', 'Submitted', 'In Review', 'Approved', 'Rejected', 'Done'];
export const PRIORITIES = ['Low', 'Medium', 'High'];
