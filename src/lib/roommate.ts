export const getRoommateNeedLabel = (lookingFor?: string | null) => {
  const preference = lookingFor?.trim().toLowerCase();
  if (preference === 'female') return 'Female roommate needed';
  if (preference === 'male') return 'Male roommate needed';
  return 'Roommate needed';
};
