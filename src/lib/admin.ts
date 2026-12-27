export const ADMIN_EMAIL = 'matakechannappa9611@gmail.com';

export const isAdminEmail = (email?: string | null) =>
  email?.trim().toLowerCase() === ADMIN_EMAIL;
