export interface FishSpeciesInfo {
  name: string;
  category: string;
  difficulty: 'easy' | 'moderate' | 'difficult' | 'expert';
  notes?: string;
}

export const FISH_SPECIES: FishSpeciesInfo[] = [
  // Tangs & Surgeonfish
  { name: 'Yellow Tang', category: 'Tangs', difficulty: 'moderate' },
  { name: 'Blue Tang (Hippo Tang)', category: 'Tangs', difficulty: 'moderate', notes: 'Prone to ich' },
  { name: 'Achilles Tang', category: 'Tangs', difficulty: 'expert', notes: 'Very sensitive, needs pristine water' },
  { name: 'Powder Blue Tang', category: 'Tangs', difficulty: 'difficult', notes: 'Prone to ich and infections' },
  { name: 'Powder Brown Tang', category: 'Tangs', difficulty: 'moderate' },
  { name: 'Purple Tang', category: 'Tangs', difficulty: 'moderate' },
  { name: 'Scopas Tang', category: 'Tangs', difficulty: 'easy' },
  { name: 'Tomini Tang', category: 'Tangs', difficulty: 'easy' },
  { name: 'Kole Tang', category: 'Tangs', difficulty: 'moderate' },
  { name: 'Convict Tang', category: 'Tangs', difficulty: 'easy' },
  { name: 'Naso Tang', category: 'Tangs', difficulty: 'moderate' },
  { name: 'Sailfin Tang', category: 'Tangs', difficulty: 'moderate' },
  { name: 'Gem Tang', category: 'Tangs', difficulty: 'difficult', notes: 'Rare and expensive' },
  { name: 'White Tail Bristletooth', category: 'Tangs', difficulty: 'easy' },
  { name: 'Yellow Mimic Tang', category: 'Tangs', difficulty: 'moderate' },
  { name: 'Chevron Tang', category: 'Tangs', difficulty: 'moderate' },
  { name: 'Clown Tang', category: 'Tangs', difficulty: 'difficult' },
  { name: 'Baby Blue Tang', category: 'Tangs', difficulty: 'moderate' },

  // Angelfish
  { name: 'Flame Angel', category: 'Angelfish', difficulty: 'moderate' },
  { name: 'Coral Beauty Angel', category: 'Angelfish', difficulty: 'easy' },
  { name: 'Lemonpeel Angel', category: 'Angelfish', difficulty: 'moderate' },
  { name: 'Potter\'s Angel', category: 'Angelfish', difficulty: 'difficult' },
  { name: 'Emperor Angel', category: 'Angelfish', difficulty: 'moderate' },
  { name: 'Queen Angel', category: 'Angelfish', difficulty: 'moderate' },
  { name: 'French Angel', category: 'Angelfish', difficulty: 'moderate' },
  { name: 'Blue Face Angel', category: 'Angelfish', difficulty: 'moderate' },
  { name: 'Majestic Angel', category: 'Angelfish', difficulty: 'difficult' },
  { name: 'Regal Angel', category: 'Angelfish', difficulty: 'expert', notes: 'Difficult to feed' },
  { name: 'Koran Angel', category: 'Angelfish', difficulty: 'easy' },
  { name: 'Bicolor Angel', category: 'Angelfish', difficulty: 'moderate' },
  { name: 'Multicolor Angel', category: 'Angelfish', difficulty: 'moderate' },
  { name: 'Watanabei Angel', category: 'Angelfish', difficulty: 'moderate' },

  // Clownfish
  { name: 'Ocellaris Clownfish', category: 'Clownfish', difficulty: 'easy' },
  { name: 'Percula Clownfish', category: 'Clownfish', difficulty: 'easy' },
  { name: 'Maroon Clownfish', category: 'Clownfish', difficulty: 'easy' },
  { name: 'Tomato Clownfish', category: 'Clownfish', difficulty: 'easy' },
  { name: 'Clarkii Clownfish', category: 'Clownfish', difficulty: 'easy' },
  { name: 'Clownfish Pair', category: 'Clownfish', difficulty: 'easy' },
  { name: 'Black Ocellaris', category: 'Clownfish', difficulty: 'easy' },
  { name: 'Wyoming White Clownfish', category: 'Clownfish', difficulty: 'easy' },
  { name: 'Snowflake Clownfish', category: 'Clownfish', difficulty: 'easy' },

  // Wrasses
  { name: 'Six Line Wrasse', category: 'Wrasses', difficulty: 'easy' },
  { name: 'Fairy Wrasse', category: 'Wrasses', difficulty: 'moderate' },
  { name: 'Flasher Wrasse', category: 'Wrasses', difficulty: 'moderate' },
  { name: 'Leopard Wrasse', category: 'Wrasses', difficulty: 'difficult', notes: 'Needs sand bed, difficult to feed' },
  { name: 'Melanurus Wrasse', category: 'Wrasses', difficulty: 'easy' },
  { name: 'Yellow Coris Wrasse', category: 'Wrasses', difficulty: 'moderate' },
  { name: 'Cleaner Wrasse', category: 'Wrasses', difficulty: 'expert', notes: 'Often refuses to eat' },
  { name: 'Mystery Wrasse', category: 'Wrasses', difficulty: 'moderate' },
  { name: 'Exquisite Fairy Wrasse', category: 'Wrasses', difficulty: 'moderate' },
  { name: 'McCosker\'s Flasher Wrasse', category: 'Wrasses', difficulty: 'moderate' },

  // Gobies
  { name: 'Fire Goby', category: 'Gobies', difficulty: 'easy' },
  { name: 'Purple Firefish', category: 'Gobies', difficulty: 'easy' },
  { name: 'Diamond Goby', category: 'Gobies', difficulty: 'easy' },
  { name: 'Yellow Watchman Goby', category: 'Gobies', difficulty: 'easy' },
  { name: 'Randall\'s Goby', category: 'Gobies', difficulty: 'easy' },
  { name: 'Court Jester Goby', category: 'Gobies', difficulty: 'moderate' },
  { name: 'Clown Goby', category: 'Gobies', difficulty: 'easy' },
  { name: 'Engineer Goby', category: 'Gobies', difficulty: 'easy' },
  { name: 'Mandarin Goby', category: 'Gobies', difficulty: 'difficult', notes: 'Needs pods to eat' },
  { name: 'Yasha Goby', category: 'Gobies', difficulty: 'moderate' },

  // Blennies
  { name: 'Tailspot Blenny', category: 'Blennies', difficulty: 'easy' },
  { name: 'Midas Blenny', category: 'Blennies', difficulty: 'easy' },
  { name: 'Starry Blenny', category: 'Blennies', difficulty: 'easy' },
  { name: 'Bicolor Blenny', category: 'Blennies', difficulty: 'easy' },
  { name: 'Lawnmower Blenny', category: 'Blennies', difficulty: 'easy' },

  // Anthias
  { name: 'Lyretail Anthias', category: 'Anthias', difficulty: 'moderate', notes: 'Needs frequent feeding' },
  { name: 'Sunburst Anthias', category: 'Anthias', difficulty: 'moderate' },
  { name: 'Bartlett\'s Anthias', category: 'Anthias', difficulty: 'moderate' },
  { name: 'Squamipinnis Anthias', category: 'Anthias', difficulty: 'moderate' },
  { name: 'Dispar Anthias', category: 'Anthias', difficulty: 'moderate' },
  { name: 'Cooperi Anthias', category: 'Anthias', difficulty: 'moderate' },
  { name: 'Randall\'s Anthias', category: 'Anthias', difficulty: 'moderate' },

  // Damselfish
  { name: 'Blue Chromis', category: 'Damselfish', difficulty: 'easy' },
  { name: 'Green Chromis', category: 'Damselfish', difficulty: 'easy' },
  { name: 'Yellowtail Damsel', category: 'Damselfish', difficulty: 'easy' },
  { name: 'Azure Damsel', category: 'Damselfish', difficulty: 'easy' },
  { name: 'Starki Damsel', category: 'Damselfish', difficulty: 'easy' },
  { name: 'Talbot\'s Damsel', category: 'Damselfish', difficulty: 'easy' },
  { name: 'Springeri Damsel', category: 'Damselfish', difficulty: 'easy' },

  // Butterflyfish
  { name: 'Copperband Butterfly', category: 'Butterflyfish', difficulty: 'difficult', notes: 'Often refuses to eat' },
  { name: 'Raccoon Butterfly', category: 'Butterflyfish', difficulty: 'easy' },
  { name: 'Auriga Butterfly', category: 'Butterflyfish', difficulty: 'easy' },
  { name: 'Longnose Butterfly', category: 'Butterflyfish', difficulty: 'moderate' },
  { name: 'Pakistan Butterfly', category: 'Butterflyfish', difficulty: 'moderate' },

  // Dottybacks & Basslets
  { name: 'Royal Gramma', category: 'Basslets', difficulty: 'easy' },
  { name: 'Orchid Dottyback', category: 'Basslets', difficulty: 'easy' },
  { name: 'Neon Dottyback', category: 'Basslets', difficulty: 'easy' },
  { name: 'Fridmani Dottyback', category: 'Basslets', difficulty: 'easy' },
  { name: 'Blackcap Basslet', category: 'Basslets', difficulty: 'moderate' },

  // Hawkfish
  { name: 'Flame Hawkfish', category: 'Hawkfish', difficulty: 'easy' },
  { name: 'Longnose Hawkfish', category: 'Hawkfish', difficulty: 'easy' },
  { name: 'Arc Eye Hawkfish', category: 'Hawkfish', difficulty: 'easy' },

  // Cardinalfish
  { name: 'Bangaii Cardinal', category: 'Cardinalfish', difficulty: 'easy' },
  { name: 'Pajama Cardinal', category: 'Cardinalfish', difficulty: 'easy' },

  // Filefish & Puffers
  { name: 'Aiptasia Eating Filefish', category: 'Filefish', difficulty: 'moderate' },
  { name: 'Porcupine Puffer', category: 'Puffers', difficulty: 'easy' },
  { name: 'Valentini Puffer', category: 'Puffers', difficulty: 'easy' },
  { name: 'Dog Face Puffer', category: 'Puffers', difficulty: 'easy' },

  // Triggers
  { name: 'Blue Throat Trigger', category: 'Triggers', difficulty: 'easy' },
  { name: 'Crosshatch Trigger', category: 'Triggers', difficulty: 'moderate' },
  { name: 'Niger Trigger', category: 'Triggers', difficulty: 'easy' },

  // Foxface & Rabbitfish
  { name: 'Foxface', category: 'Rabbitfish', difficulty: 'easy' },
  { name: 'One Spot Foxface', category: 'Rabbitfish', difficulty: 'easy' },
  { name: 'Magnificent Foxface', category: 'Rabbitfish', difficulty: 'easy' },

  // Misc
  { name: 'Dragonet', category: 'Dragonets', difficulty: 'difficult', notes: 'Needs pods' },
  { name: 'Scooter Blenny', category: 'Dragonets', difficulty: 'moderate' },
  { name: 'Marine Betta', category: 'Other', difficulty: 'moderate' },
  { name: 'Coral Catfish', category: 'Other', difficulty: 'easy' },
];

export const FISH_CATEGORIES = [
  'Tangs',
  'Angelfish',
  'Clownfish',
  'Wrasses',
  'Gobies',
  'Blennies',
  'Anthias',
  'Damselfish',
  'Butterflyfish',
  'Basslets',
  'Hawkfish',
  'Cardinalfish',
  'Filefish',
  'Puffers',
  'Triggers',
  'Rabbitfish',
  'Dragonets',
  'Other',
];

export function searchFishSpecies(query: string): FishSpeciesInfo[] {
  const lowerQuery = query.toLowerCase();
  return FISH_SPECIES.filter(
    (fish) =>
      fish.name.toLowerCase().includes(lowerQuery) ||
      fish.category.toLowerCase().includes(lowerQuery)
  );
}

export function getFishByCategory(category: string): FishSpeciesInfo[] {
  return FISH_SPECIES.filter((fish) => fish.category === category);
}
