export type UserListItem = {
  id: string;
  username: string;
  name: string;
  email: string | null;
  isActive: boolean;
  role: { code: string | null; name: string };
};

export type UserDetail = {
  id: string;
  username: string;
  name: string;
  email: string | null;
  isActive: boolean;
  deletedAt: Date | null;
  role: { id: string; code: string | null; name: string; permissions: string[] };
  asesorProfile: { id: string; deletedAt: Date | null } | null;
};

export type UserListFilters = {
  search?: string;
  roleId?: string;
  isActive?: boolean;
};
