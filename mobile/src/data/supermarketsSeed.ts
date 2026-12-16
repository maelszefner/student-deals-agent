export interface SeedSupermarket {
  id: string;
  name: string;
  lat: number;
  lon: number;
  address?: string;
}

/**
 * Instant local database of major supermarket branches across Barcelona / Baix Llobregat
 * (Pallejà, Sant Andreu de la Barca, Molins de Rei, Sant Vicenç dels Horts) and Madrid
 * so nearby pins appear in <50ms while live Overpass data refreshes in the background.
 */
export const SUPERMARKETS_SEED: SeedSupermarket[] = [
  // Baix Llobregat / Pallejà & nearby towns
  { id: 'seed-palleja-condis', name: 'Condis', lat: 41.4226, lon: 1.9978, address: 'Av. Prat de la Riba, Pallejà' },
  { id: 'seed-palleja-consum', name: 'Consum', lat: 41.4214, lon: 1.9996, address: 'Carrer Jacint Verdaguer, Pallejà' },
  { id: 'seed-palleja-dia', name: 'Dia', lat: 41.4239, lon: 1.9963, address: 'Carrer Joan Maragall, Pallejà' },
  { id: 'seed-sab-mercadona', name: 'Mercadona', lat: 41.4468, lon: 1.9744, address: 'Ctra. Barcelona, Sant Andreu de la Barca' },
  { id: 'seed-sab-lidl', name: 'Lidl', lat: 41.4485, lon: 1.9762, address: 'Av. Constitució, Sant Andreu de la Barca' },
  { id: 'seed-sab-aldi', name: 'Aldi', lat: 41.4432, lon: 1.9791, address: 'Sant Andreu de la Barca' },
  { id: 'seed-sab-caprabo', name: 'Caprabo', lat: 41.4472, lon: 1.9718, address: 'Sant Andreu de la Barca' },
  { id: 'seed-molins-mercadona', name: 'Mercadona', lat: 41.4139, lon: 2.0169, address: 'Molins de Rei' },
  { id: 'seed-molins-bonpreu', name: 'Bonpreu', lat: 41.4126, lon: 2.0145, address: 'Molins de Rei' },
  { id: 'seed-molins-condis', name: 'Condis', lat: 41.4152, lon: 2.0184, address: 'Molins de Rei' },
  { id: 'seed-molins-lidl', name: 'Lidl', lat: 41.4095, lon: 2.0238, address: 'Pol. El Pla, Molins de Rei' },
  { id: 'seed-svh-mercadona', name: 'Mercadona', lat: 41.3919, lon: 2.0086, address: 'Sant Vicenç dels Horts' },
  { id: 'seed-svh-aldi', name: 'Aldi', lat: 41.3961, lon: 2.0054, address: 'Sant Vicenç dels Horts' },
  { id: 'seed-svh-carrefour', name: 'Carrefour', lat: 41.3627, lon: 2.0548, address: 'El Prat / Sant Boi' },
  { id: 'seed-santboi-alcampo', name: 'Alcampo', lat: 41.3519, lon: 2.0439, address: 'Sant Boi de Llobregat' },

  // Barcelona center
  { id: 'seed-bcn-mercadona', name: 'Mercadona', lat: 41.3879, lon: 2.1699, address: 'Eixample, Barcelona' },
  { id: 'seed-bcn-lidl', name: 'Lidl', lat: 41.3921, lon: 2.1645, address: 'Barcelona' },
  { id: 'seed-bcn-aldi', name: 'Aldi', lat: 41.3842, lon: 2.1563, address: 'Barcelona' },
  { id: 'seed-bcn-bonpreu', name: 'Bonpreu', lat: 41.3964, lon: 2.1721, address: 'Barcelona' },
  { id: 'seed-bcn-carrefour', name: 'Carrefour', lat: 41.3837, lon: 2.1712, address: 'La Rambla, Barcelona' },

  // Madrid center
  { id: 'seed-mad-mercadona', name: 'Mercadona', lat: 40.4292, lon: -3.7082, address: 'C/ Alberto Aguilera, Madrid' },
  { id: 'seed-mad-lidl', name: 'Lidl', lat: 40.4274, lon: -3.7131, address: 'Argüelles, Madrid' },
  { id: 'seed-mad-aldi', name: 'Aldi', lat: 40.4316, lon: -3.7024, address: 'Chamberí, Madrid' },
  { id: 'seed-mad-carrefour', name: 'Carrefour', lat: 40.4241, lon: -3.7064, address: 'Gran Vía, Madrid' },
  { id: 'seed-mad-dia', name: 'Dia', lat: 40.4268, lon: -3.7042, address: 'Malasaña, Madrid' },
];
