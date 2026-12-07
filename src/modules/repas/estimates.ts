import type { PriceInfo, StoreId } from '../../core/types';
import { matchKey } from './logic';

/**
 * Prix estimés intégrés à l'app, pour avoir un total dès le départ.
 * Ordres de grandeur pour Lidl Suisse (CHF) et Leclerc France (EUR), prix habituels hors promo.
 * Dès qu'un vrai prix est connu (ticket, fin des courses ou saisie), c'est lui qui compte.
 */
export interface PriceEstimate {
  name: string;
  rayon: string;
  prices: Record<StoreId, number>;
  per: PriceInfo['per'];
  /** Contenu d'un paquet (prix « pièce ») ou poids d'une pièce (prix au kilo / au litre). */
  packQty?: number;
  packUnit?: string;
  aliases: string[];
  /** Prix au kilo / au litre : quantité achetée d'habitude quand la liste n'en précise pas (en g ou ml). */
  buy?: number;
}

const R: Record<string, string> = {
  F: 'Fruits & légumes', V: 'Viande & poisson', C: 'Frais & crèmerie', B: 'Boulangerie', S: 'Épicerie salée', E: 'Épicerie sucrée',
  G: 'Surgelés', D: 'Boissons', H: 'Hygiène & beauté', N: 'Entretien',
};

type Row = [name: string, rayon: string, lidl: number, leclerc: number, per: 'u' | 'kg' | 'l', packQty?: number | null, packUnit?: string | null, aliases?: string];

// prettier-ignore
const ROWS: Row[] = [
  // Fruits & légumes (prix au kilo : packQty = poids moyen d'une pièce)
  ['Pommes', 'F', 3.49, 2.49, 'kg', 180, 'g', 'Pomme'],
  ['Poires', 'F', 3.99, 2.99, 'kg', 180, 'g'],
  ['Bananes', 'F', 2.49, 1.79, 'kg', 150, 'g'],
  ['Oranges', 'F', 2.99, 2.29, 'kg', 200, 'g'],
  ['Clémentines', 'F', 3.49, 2.99, 'kg', 80, 'g', 'Mandarines'],
  ['Citrons', 'F', 3.99, 3.49, 'kg', 120, 'g'],
  ['Citron vert', 'F', 0.45, 0.39, 'u', null, null, 'Citrons verts'],
  ['Kiwis', 'F', 4.99, 3.99, 'kg', 90, 'g'],
  ['Raisin', 'F', 5.99, 3.99, 'kg'],
  ['Fraises', 'F', 3.99, 2.99, 'u', 500, 'g'],
  ['Myrtilles', 'F', 2.49, 1.99, 'u', 125, 'g'],
  ['Framboises', 'F', 2.79, 2.29, 'u', 125, 'g'],
  ['Avocat', 'F', 1.29, 0.99, 'u', null, null, 'Avocats'],
  ['Mangue', 'F', 1.99, 1.49, 'u'],
  ['Ananas', 'F', 2.49, 1.99, 'u'],
  ['Melon', 'F', 2.99, 1.99, 'u'],
  ['Pastèque', 'F', 1.99, 1.29, 'kg', 3000, 'g'],
  ['Tomates', 'F', 3.99, 2.99, 'kg', 120, 'g'],
  ['Tomates cerises', 'F', 1.99, 1.49, 'u', 250, 'g'],
  ['Carottes', 'F', 1.79, 1.29, 'kg', 100, 'g'],
  ['Courgettes', 'F', 3.49, 2.49, 'kg', 250, 'g'],
  ['Aubergines', 'F', 3.99, 2.99, 'kg', 300, 'g'],
  ['Poireaux', 'F', 3.99, 2.49, 'kg', 250, 'g'],
  ['Oignons', 'F', 1.99, 1.49, 'kg', 120, 'g'],
  ['Oignons rouges', 'F', 2.99, 2.49, 'kg', 120, 'g'],
  ['Échalotes', 'F', 4.99, 3.99, 'kg', 30, 'g'],
  ['Ail', 'F', 0.6, 0.45, 'u', 10, 'gousse', 'Tête d’ail'],
  ['Gingembre', 'F', 7.99, 5.99, 'kg', 50, 'g'],
  ['Salade', 'F', 1.29, 0.99, 'u', null, null, 'Laitue, Batavia, Salade verte'],
  ['Roquette', 'F', 1.79, 1.49, 'u', 125, 'g'],
  ['Pousses d’épinards', 'F', 1.99, 1.69, 'u', 200, 'g', 'Épinards frais'],
  ['Champignons', 'F', 1.99, 1.49, 'u', 250, 'g', 'Champignons de Paris'],
  ['Poivrons', 'F', 4.99, 3.49, 'kg', 180, 'g'],
  ['Concombre', 'F', 0.99, 0.79, 'u'],
  ['Brocoli', 'F', 1.99, 1.49, 'u'],
  ['Chou-fleur', 'F', 2.49, 1.99, 'u'],
  ['Pommes de terre', 'F', 1.79, 1.19, 'kg', 150, 'g', 'Patates'],
  ['Patates douces', 'F', 3.99, 2.99, 'kg', 300, 'g', 'Patate douce'],
  ['Courge butternut', 'F', 2.99, 1.99, 'kg', 1000, 'g', 'Butternut, Courge'],
  ['Persil', 'F', 1.29, 0.99, 'u'],
  ['Basilic', 'F', 2.49, 1.99, 'u'],
  ['Coriandre', 'F', 1.29, 0.99, 'u'],
  ['Ciboulette', 'F', 1.29, 0.99, 'u'],

  // Viande & poisson
  ['Blanc de poulet', 'V', 19.9, 11.9, 'kg', 150, 'g', 'Poulet, Filet de poulet, Escalope de poulet, Émincé de poulet'],
  ['Cuisses de poulet', 'V', 9.9, 5.49, 'kg', 250, 'g'],
  ['Poulet entier', 'V', 9.9, 4.99, 'kg', 1400, 'g'],
  ['Escalopes de dinde', 'V', 18.9, 11.9, 'kg', 120, 'g', 'Dinde'],
  ['Viande hachée', 'V', 17.9, 9.9, 'kg', 125, 'g', 'Bœuf haché, Steak haché, Steaks hachés, Haché'],
  ['Bœuf', 'V', 29.9, 17.9, 'kg', 150, 'g', 'Émincé de bœuf, Steak, Rôti de bœuf'],
  ['Porc', 'V', 17.9, 8.9, 'kg', 150, 'g', 'Côtelettes de porc, Côtes de porc, Émincé de porc'],
  ['Saucisses', 'V', 14.9, 8.9, 'kg', 100, 'g', 'Saucisse, Chipolatas, Cipollata, Cervelas'],
  ['Jambon', 'V', 2.95, 2.2, 'u', 4, 'tranche', 'Jambon cuit, Tranches de jambon'],
  ['Lardons', 'V', 2.49, 1.79, 'u', 200, 'g'],
  ['Chorizo', 'V', 3.49, 2.49, 'u', 200, 'g'],
  ['Saumon', 'V', 32.9, 22.9, 'kg', 125, 'g', 'Pavé de saumon, Pavés de saumon, Filet de saumon'],
  ['Saumon fumé', 'V', 3.99, 2.99, 'u', 100, 'g'],
  ['Cabillaud', 'V', 5.49, 4.49, 'u', 400, 'g', 'Filets de cabillaud, Poisson blanc'],
  ['Crevettes', 'V', 4.49, 3.49, 'u', 200, 'g'],
  ['Surimi', 'V', 2.49, 1.79, 'u', 250, 'g'],

  // Frais & crèmerie
  ['Lait', 'C', 1.35, 0.95, 'l', null, null, 'Lait demi-écrémé, Lait entier'],
  ['Crème', 'C', 1.79, 1.29, 'u', 25, 'cl', 'Crème entière, Crème liquide, Crème à cuisiner'],
  ['Crème fraîche', 'C', 1.49, 1.19, 'u', 20, 'cl', 'Crème épaisse'],
  ['Beurre', 'C', 3.49, 2.69, 'u', 250, 'g'],
  ['Œufs', 'C', 3.29, 1.99, 'u', 6, 'pièce', 'Oeufs, Œuf, Oeuf'],
  ['Yaourts', 'C', 1.29, 0.99, 'u', 4, 'pièce', 'Yaourt, Yogourt, Yogourts, Yaourt nature'],
  ['Skyr', 'C', 2.49, 1.99, 'u', 450, 'g'],
  ['Fromage râpé', 'C', 2.99, 1.89, 'u', 200, 'g', 'Gruyère râpé, Emmental râpé'],
  ['Gruyère', 'C', 18.9, 13.9, 'kg', null, null, 'Comté, Emmental'],
  ['Mozzarella', 'C', 0.99, 0.79, 'u', 125, 'g'],
  ['Parmesan', 'C', 2.49, 1.99, 'u', 100, 'g', 'Grana Padano'],
  ['Feta', 'C', 2.49, 1.79, 'u', 200, 'g'],
  ['Fromage de chèvre', 'C', 2.99, 1.89, 'u', 180, 'g', 'Chèvre, Bûche de chèvre'],
  ['Fromage à raclette', 'C', 15.9, 11.9, 'kg', null, null, 'Raclette'],
  ['Mascarpone', 'C', 2.29, 1.79, 'u', 250, 'g'],
  ['Ricotta', 'C', 1.99, 1.49, 'u', 250, 'g'],
  ['Pâte feuilletée', 'C', 1.49, 0.99, 'u'],
  ['Pâte brisée', 'C', 1.49, 0.99, 'u'],
  ['Pâte à pizza', 'C', 1.79, 1.29, 'u'],
  ['Tortellini', 'C', 2.49, 1.79, 'u', 250, 'g', 'Ravioli, Raviolis'],
  ['Gnocchi', 'C', 1.99, 1.29, 'u', 500, 'g'],
  ['Tofu', 'C', 2.49, 1.69, 'u', 200, 'g'],
  ['Houmous', 'C', 2.29, 1.69, 'u', 200, 'g'],

  // Boulangerie
  ['Pain', 'B', 2.29, 1.2, 'u'],
  ['Baguette', 'B', 1.2, 0.65, 'u'],
  ['Pain de mie', 'B', 1.99, 1.29, 'u'],
  ['Croissants', 'B', 0.65, 0.45, 'u', null, null, 'Croissant'],
  ['Tortillas', 'B', 1.99, 1.49, 'u', 6, 'pièce', 'Wraps, Wrap'],
  ['Brioche', 'B', 2.49, 1.69, 'u'],

  // Épicerie salée
  ['Pâtes', 'S', 0.99, 0.89, 'u', 500, 'g', 'Spaghetti, Penne, Coquillettes, Fusilli, Tagliatelles, Macaronis, Farfalle'],
  ['Lasagnes', 'S', 1.49, 1.19, 'u', 500, 'g', 'Feuilles de lasagne'],
  ['Riz', 'S', 2.29, 1.49, 'u', 1, 'kg'],
  ['Riz basmati', 'S', 2.99, 2.19, 'u', 1, 'kg'],
  ['Riz à risotto', 'S', 2.79, 2.29, 'u', 1, 'kg', 'Riz arborio'],
  ['Semoule', 'S', 1.69, 1.19, 'u', 1, 'kg', 'Couscous'],
  ['Quinoa', 'S', 2.99, 2.49, 'u', 500, 'g'],
  ['Lentilles', 'S', 1.79, 1.29, 'u', 500, 'g', 'Lentilles corail'],
  ['Pois chiches', 'S', 0.99, 0.79, 'u', 400, 'g'],
  ['Haricots rouges', 'S', 0.99, 0.79, 'u', 400, 'g'],
  ['Maïs', 'S', 1.19, 0.89, 'u', 285, 'g'],
  ['Tomates pelées', 'S', 0.89, 0.69, 'u', 400, 'g', 'Tomates concassées, Tomates en boîte'],
  ['Coulis de tomate', 'S', 1.29, 0.89, 'u', 500, 'g', 'Passata, Purée de tomates'],
  ['Sauce tomate', 'S', 1.49, 0.99, 'u', 400, 'g'],
  ['Concentré de tomate', 'S', 0.69, 0.59, 'u', 140, 'g'],
  ['Lait de coco', 'S', 1.29, 1.19, 'u', 400, 'ml'],
  ['Thon', 'S', 1.49, 1.29, 'u', 1, 'boîte', 'Thon en boîte'],
  ['Sardines', 'S', 1.29, 0.99, 'u', 1, 'boîte'],
  ['Huile d’olive', 'S', 8.99, 7.49, 'u', 75, 'cl'],
  ['Huile', 'S', 2.99, 1.99, 'u', 1, 'l', 'Huile de tournesol, Huile de colza'],
  ['Vinaigre', 'S', 1.29, 0.89, 'u', 1, 'l'],
  ['Vinaigre balsamique', 'S', 2.49, 1.99, 'u', 50, 'cl'],
  ['Moutarde', 'S', 1.29, 0.79, 'u', 200, 'g'],
  ['Ketchup', 'S', 1.99, 1.49, 'u', 500, 'g'],
  ['Mayonnaise', 'S', 1.99, 1.39, 'u', 400, 'g'],
  ['Sauce soja', 'S', 1.99, 1.79, 'u', 250, 'ml'],
  ['Pesto', 'S', 2.29, 1.69, 'u', 190, 'g'],
  ['Bouillon', 'S', 1.99, 1.29, 'u', null, null, 'Bouillon cube, Cubes de bouillon'],
  ['Sel', 'S', 0.69, 0.45, 'u', 1, 'kg'],
  ['Poivre', 'S', 1.99, 1.49, 'u', 50, 'g'],
  ['Épices', 'S', 1.49, 1.19, 'u', null, null, 'Curry, Paprika, Cumin, Herbes de Provence, Cannelle'],
  ['Chips', 'S', 1.99, 1.29, 'u', 175, 'g'],
  ['Olives', 'S', 1.49, 1.29, 'u'],

  // Épicerie sucrée
  ['Sucre', 'E', 1.39, 1.09, 'u', 1, 'kg'],
  ['Farine', 'E', 1.19, 0.79, 'u', 1, 'kg'],
  ['Levure', 'E', 0.99, 0.89, 'u', null, null, 'Levure chimique, Levure boulangère'],
  ['Sucre vanillé', 'E', 0.99, 0.89, 'u'],
  ['Chocolat', 'E', 0.99, 1.09, 'u', 100, 'g', 'Chocolat noir, Chocolat au lait, Tablette de chocolat, Chocolat pâtissier'],
  ['Pâte à tartiner', 'E', 2.49, 2.29, 'u', 400, 'g', 'Nutella'],
  ['Confiture', 'E', 2.29, 1.69, 'u', 450, 'g'],
  ['Miel', 'E', 4.99, 3.99, 'u', 500, 'g'],
  ['Céréales', 'E', 2.49, 1.99, 'u', 375, 'g'],
  ['Muesli', 'E', 2.99, 2.29, 'u', 750, 'g', 'Granola'],
  ['Flocons d’avoine', 'E', 1.29, 0.95, 'u', 500, 'g', 'Avoine'],
  ['Biscuits', 'E', 1.49, 1.29, 'u', null, null, 'Gâteaux secs, Petits beurre'],
  ['Compote', 'E', 1.49, 1.29, 'u', 4, 'pièce', 'Compotes'],
  ['Café', 'E', 4.99, 3.99, 'u', 500, 'g', 'Café moulu, Café en grains'],
  ['Capsules de café', 'E', 2.49, 2.29, 'u', 10, 'pièce', 'Capsules'],
  ['Thé', 'E', 1.49, 1.29, 'u', null, null, 'Tisane, Infusion'],
  ['Chocolat en poudre', 'E', 3.99, 2.99, 'u', 800, 'g', 'Cacao, Poulain, Nesquik'],

  // Surgelés
  ['Frites', 'G', 2.49, 1.79, 'u', 1, 'kg'],
  ['Pizza', 'G', 2.99, 2.29, 'u', null, null, 'Pizza surgelée'],
  ['Légumes surgelés', 'G', 2.49, 1.89, 'u', 1, 'kg', 'Poêlée de légumes, Wok de légumes'],
  ['Épinards', 'G', 1.99, 1.49, 'u', 750, 'g', 'Épinards surgelés'],
  ['Haricots verts', 'G', 2.79, 2.29, 'u', 1, 'kg'],
  ['Petits pois', 'G', 2.49, 1.69, 'u', 1, 'kg'],
  ['Poisson pané', 'G', 2.99, 2.29, 'u', null, null, 'Bâtonnets de poisson, Fish sticks'],
  ['Glace', 'G', 2.99, 2.49, 'u', 1, 'l', 'Crème glacée'],

  // Boissons
  ['Eau', 'D', 0.3, 0.25, 'l', 1.5, 'l', 'Eau minérale, Eau plate, Eau gazeuse, Bouteilles d’eau'],
  ['Jus d’orange', 'D', 1.79, 1.39, 'l', 1, 'l'],
  ['Jus de pomme', 'D', 1.49, 1.19, 'l', 1, 'l'],
  ['Coca-Cola', 'D', 2.2, 1.89, 'u', 1.5, 'l', 'Coca'],
  ['Sirop', 'D', 2.49, 1.99, 'u', 1, 'l'],
  ['Vin', 'D', 5.99, 4.49, 'u', 75, 'cl', 'Vin rouge, Vin blanc, Rosé'],
  ['Bière', 'D', 4.99, 3.99, 'u', null, null, 'Bières, Pack de bière'],

  // Hygiène & beauté
  ['Dentifrice', 'H', 1.49, 1.29, 'u'],
  ['Shampoing', 'H', 2.49, 1.99, 'u', null, null, 'Shampooing, Après-shampoing'],
  ['Gel douche', 'H', 1.69, 1.29, 'u'],
  ['Déodorant', 'H', 1.99, 1.79, 'u', null, null, 'Déo'],
  ['Savon', 'H', 1.49, 1.19, 'u', null, null, 'Savon liquide'],
  ['Coton-tiges', 'H', 0.99, 0.79, 'u'],
  ['Mouchoirs', 'H', 1.99, 1.49, 'u'],
  ['Serviettes hygiéniques', 'H', 1.99, 1.79, 'u'],
  ['Tampons', 'H', 2.49, 2.29, 'u'],

  // Entretien
  ['Papier toilette', 'N', 3.49, 2.99, 'u', null, null, 'PQ'],
  ['Essuie-tout', 'N', 2.49, 1.99, 'u', null, null, 'Sopalin'],
  ['Lessive', 'N', 6.99, 5.99, 'u'],
  ['Adoucissant', 'N', 2.99, 2.49, 'u'],
  ['Liquide vaisselle', 'N', 1.49, 1.19, 'u', null, null, 'Produit vaisselle'],
  ['Tablettes lave-vaisselle', 'N', 4.99, 3.99, 'u', null, null, 'Pastilles lave-vaisselle'],
  ['Éponges', 'N', 1.29, 0.99, 'u', null, null, 'Éponge'],
  ['Sacs poubelle', 'N', 2.49, 1.99, 'u', null, null, 'Sac poubelle'],
  ['Nettoyant', 'N', 2.49, 1.99, 'u', null, null, 'Nettoyant multi-usage, Produit ménager'],
  ['Javel', 'N', 1.49, 0.99, 'u', null, null, 'Eau de Javel'],
];

/** Achat habituel (g ou ml) pour les articles au kilo / au litre ; 1 kg ou 1 l sinon. */
const BUY: Record<string, number> = {
  'Citrons': 500, 'Kiwis': 500, 'Raisin': 500, 'Tomates': 500, 'Courgettes': 500, 'Aubergines': 500, 'Poireaux': 500, 'Échalotes': 250,
  'Gingembre': 100, 'Poivrons': 500, 'Pommes de terre': 2500, 'Patates douces': 1000, 'Pastèque': 3000, 'Courge butternut': 1000,
  'Blanc de poulet': 500, 'Escalopes de dinde': 500, 'Viande hachée': 500, 'Bœuf': 400, 'Porc': 500, 'Saucisses': 400, 'Saumon': 250,
  'Poulet entier': 1400, 'Gruyère': 250, 'Fromage à raclette': 400, 'Eau': 9000,
};

export const ESTIMATES: PriceEstimate[] = ROWS.map(([name, r, lidl, leclerc, per, packQty, packUnit, aliases]) => ({
  name, rayon: R[r], prices: { lidl, leclerc }, per: per === 'u' ? 'unite' : per, buy: per === 'u' ? undefined : BUY[name] ?? 1000,
  packQty: packQty ?? undefined, packUnit: packUnit ?? undefined,
  aliases: aliases ? aliases.split(',').map((a) => a.trim()) : [],
}));

// Calculé au premier usage (évite une dépendance circulaire au chargement).
let keyed: { e: PriceEstimate; keys: string[] }[] | null = null;
const cache = new Map<string, PriceEstimate | null>();

/** Le prix estimé qui correspond à un nom d'article (« Tomates cerises bio » → « Tomates cerises »). */
export function estimateFor(name: string | undefined | null): PriceEstimate | undefined {
  const k = matchKey(name ?? '');
  if (!k) return undefined;
  if (cache.has(k)) return cache.get(k) ?? undefined;
  keyed ??= ESTIMATES.map((e) => ({ e, keys: [e.name, ...e.aliases].map(matchKey) }));
  let best: PriceEstimate | undefined;
  let len = 0;
  for (const { e, keys } of keyed) {
    for (const key of keys) {
      if (key === k) {
        cache.set(k, e);
        return e;
      }
      // Le nom de l'estimation doit être contenu, mot pour mot, dans celui de l'article : on garde le plus précis.
      if (key.length > len && ` ${k} `.includes(` ${key} `)) {
        best = e;
        len = key.length;
      }
    }
  }
  cache.set(k, best ?? null);
  return best;
}
