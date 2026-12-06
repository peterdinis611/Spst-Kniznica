export const AppRoles = {
  reader: "Reader",
  librarian: "Librarian",
  admin: "Admin",
  /** Class filtering only — not staff. */
  teacher: "Teacher",
} as const;

export type AppRole = (typeof AppRoles)[keyof typeof AppRoles];
