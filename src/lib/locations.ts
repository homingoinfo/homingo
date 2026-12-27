export const normalizeCityName = (city: string) => {
  const normalized = city.trim().toLocaleLowerCase('en-IN');
  return normalized === 'bangalore' || normalized === 'bengaluru' ? 'bengaluru' : normalized;
};

export const formatCityName = (city: string) =>
  normalizeCityName(city) === 'bengaluru' ? 'Bengaluru' : city;
