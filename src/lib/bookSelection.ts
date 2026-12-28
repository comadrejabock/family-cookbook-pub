export function addShownRecipes(selected: string[], shown: string[]) {
  return [...selected, ...shown.filter(id => !selected.includes(id))];
}
export function canEditBook(profile: { id: string; role: string; active: boolean } | null, owner: string | null) {
  return !!profile?.active && (profile.role === 'ADMIN' || (profile.role === 'RECIPE_OWNER' && profile.id === owner));
}
