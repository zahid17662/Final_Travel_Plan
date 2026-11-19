import { useState } from "react";
import { Button, Modal, useToast } from "../ui";
import type { Place } from "../../pages/planner/seed";
import { uid } from "../../pages/planner/seed";
import { resolveLocation } from "../../data/geo";

export interface ExploreItem {
  name: string;
  category: string;
  rating: number;
  reviews: number;
  photo: string;
  description: string;
  price?: string;
}

// ----------------- 1. COX'S BAZAR -----------------
const COX_ATTRACTIONS: ExploreItem[] = [
  {
    name: "Kolatoli Beach",
    category: "Beach",
    rating: 4.8,
    reviews: 1420,
    photo: "photo-1507525428034-b723cf961d3e",
    description: "The vibrant heart of Cox's Bazar with ocean waves, beach quad biking, and golden sunset views.",
  },
  {
    name: "Himchori Waterfall & National Park",
    category: "Nature",
    rating: 4.6,
    reviews: 980,
    photo: "photo-1448375240586-882707db888b",
    description: "Lush tropical hill climb offering panoramic vistas over the Bay of Bengal coastline.",
  },
  {
    name: "Inani Beach",
    category: "Beach",
    rating: 4.9,
    reviews: 1850,
    photo: "photo-1510414842594-a61c69b5ae57",
    description: "Famous for its unique green and black coral boulders and crystal-clear calm water.",
  },
  {
    name: "Marine Drive Road",
    category: "Scenic drive",
    rating: 4.8,
    reviews: 1200,
    photo: "photo-1469854523086-cc02fe5d8800",
    description: "An 80-km scenic seaside coastal drive linking Cox's Bazar to Teknaf.",
  },
  {
    name: "Radiant Fish World",
    category: "Aquarium",
    rating: 4.4,
    reviews: 640,
    photo: "photo-1524704654690-b56c05c78a00",
    description: "Bangladesh's first international standard marine aquarium with hundreds of sea species.",
  },
  {
    name: "Laboni Beach Night Market",
    category: "Market",
    rating: 4.5,
    reviews: 820,
    photo: "photo-1555396273-367ea4eb4db5",
    description: "Vibrant beachside bazaar for Burmese pickles, handmade conch jewellery, and souvenirs.",
  },
];

const COX_RESTAURANTS: ExploreItem[] = [
  {
    name: "Jhau Bon Restaurant",
    category: "Bengali Seafood",
    rating: 4.7,
    reviews: 890,
    photo: "photo-1544025162-d76694265947",
    description: "Renowned for crispy fried rupchanda (pomfret), prawn malai curry, and shutki bhorta.",
    price: "$$",
  },
  {
    name: "Poushee Restaurant",
    category: "Local Cuisine",
    rating: 4.6,
    reviews: 1120,
    photo: "photo-1555396273-367ea4eb4db5",
    description: "Iconic traditional dining serving over 20 types of fresh Bengali bhortas and local delicacies.",
    price: "$",
  },
  {
    name: "Mermaid Café & Beach Shack",
    category: "Café & Grill",
    rating: 4.8,
    reviews: 950,
    photo: "photo-1517248135467-4c7edcad34c4",
    description: "Bohemian beachfront atmosphere with wood-fired pizzas, fresh juice, and grilled king prawns.",
    price: "$$$",
  },
  {
    name: "Salt Bistro & Café",
    category: "Multi-cuisine",
    rating: 4.5,
    reviews: 430,
    photo: "photo-1550966871-3ed3cdb5ed0c",
    description: "Relaxed ocean-view spot serving fresh pasta, burgers, and seafood platters.",
    price: "$$",
  },
  {
    name: "Niribili Restaurant",
    category: "Traditional Fish",
    rating: 4.4,
    reviews: 310,
    photo: "photo-1504674900247-0877df9cc836",
    description: "Long-standing favorite for authentic Cox's Bazar home-style seafood cooking.",
    price: "$",
  },
];

const COX_HOTELS: ExploreItem[] = [
  {
    name: "Sayeman Beach Resort",
    category: "Luxury Resort",
    rating: 4.8,
    reviews: 1450,
    photo: "photo-1566073771259-6a8506099945",
    description: "Direct beachfront resort with an infinity pool overlooking Kolatoli waves and luxury ocean suites.",
    price: "$145 / night",
  },
  {
    name: "Ocean Paradise Hotel & Resort",
    category: "5-Star Hotel",
    rating: 4.6,
    reviews: 1100,
    photo: "photo-1582719508461-905c673771fd",
    description: "Grand hotel with rooftop dining, pool, wellness spa, and quick beach access.",
    price: "$120 / night",
  },
  {
    name: "Seagull Hotel",
    category: "Beachfront Hotel",
    rating: 4.5,
    reviews: 890,
    photo: "photo-1551882547-ff40c63fe5fa",
    description: "Surrounded by swaying coconut palms with classic ocean view rooms and lush gardens.",
    price: "$95 / night",
  },
  {
    name: "Mermaid Beach Resort",
    category: "Eco Resort",
    rating: 4.9,
    reviews: 780,
    photo: "photo-1520250497591-112f2f40a3f4",
    description: "Eco-luxury thatched cottages right on a quiet private stretch of sandy beach.",
    price: "$180 / night",
  },
];

// ----------------- 2. LONDON -----------------
const LONDON_ATTRACTIONS: ExploreItem[] = [
  {
    name: "Tower Bridge",
    category: "Landmark",
    rating: 4.8,
    reviews: 2840,
    photo: "photo-1513635269975-59663e0ac1ad",
    description: "Iconic Victorian twin-tower suspension bridge with high-level glass walkways and engine rooms.",
  },
  {
    name: "British Museum",
    category: "Museum",
    rating: 4.8,
    reviews: 3200,
    photo: "photo-1565008447742-97f6f38c985c",
    description: "World-renowned museum dedicated to human history, art, and culture featuring the Rosetta Stone.",
  },
  {
    name: "Big Ben & Westminster",
    category: "Monument",
    rating: 4.7,
    reviews: 2450,
    photo: "photo-1529655683826-aba9b3e77383",
    description: "The Great Bell of the clock tower at the northern end of the Houses of Parliament.",
  },
  {
    name: "Borough Market",
    category: "Food Market",
    rating: 4.7,
    reviews: 1980,
    photo: "photo-1534438327276-14e5300c3a48",
    description: "Historic gourmet food market under railway arches brimming with street food and artisan goods.",
  },
  {
    name: "Sky Garden London",
    category: "Viewpoint",
    rating: 4.6,
    reviews: 1620,
    photo: "photo-1549483249-f0b359d1e289",
    description: "3-story glass dome offering 360-degree panoramic city views and lush landscaped gardens.",
  },
  {
    name: "London Eye",
    category: "Observation Wheel",
    rating: 4.5,
    reviews: 2100,
    photo: "photo-1505761671935-60b3a7427bad",
    description: "Cantilevered observation wheel on the South Bank of the River Thames.",
  },
];

const LONDON_RESTAURANTS: ExploreItem[] = [
  {
    name: "Dishoom Covent Garden",
    category: "Bombay Café",
    rating: 4.8,
    reviews: 2150,
    photo: "photo-1517248135467-4c7edcad34c4",
    description: "Beloved vintage Irani cafe famous for its 24-hour slow-cooked house black daal and warm naan.",
    price: "$$",
  },
  {
    name: "Padella Borough Market",
    category: "Handmade Pasta",
    rating: 4.7,
    reviews: 1420,
    photo: "photo-1555396273-367ea4eb4db5",
    description: "Acclaimed fresh pasta bar serving pici cacio e pepe and slow-cooked beef shin ragu.",
    price: "$",
  },
  {
    name: "Duck & Waffle",
    category: "Modern British",
    rating: 4.6,
    reviews: 1250,
    photo: "photo-1544025162-d76694265947",
    description: "40th-floor skyline dining serving crispy confit duck leg with fried duck egg and maple syrup.",
    price: "$$$",
  },
  {
    name: "Flat Iron Soho",
    category: "Steakhouse",
    rating: 4.6,
    reviews: 980,
    photo: "photo-1550966871-3ed3cdb5ed0c",
    description: "Tender signature featherblade steaks served with beef dripping chips and salted caramel ice cream.",
    price: "$$",
  },
  {
    name: "The Golden Hind",
    category: "Fish & Chips",
    rating: 4.5,
    reviews: 620,
    photo: "photo-1504674900247-0877df9cc836",
    description: "Historic Marylebone fish and chip institution serving crispy battered haddock since 1914.",
    price: "$",
  },
];

const LONDON_HOTELS: ExploreItem[] = [
  {
    name: "The Larkspur Hotel",
    category: "Boutique Hotel",
    rating: 4.6,
    reviews: 940,
    photo: "photo-1551882547-ff40c63fe5fa",
    description: "Refined Central London boutique stay minutes from Covent Garden and Soho.",
    price: "$226 / night",
  },
  {
    name: "The Savoy London",
    category: "5-Star Luxury",
    rating: 4.9,
    reviews: 1850,
    photo: "photo-1566073771259-6a8506099945",
    description: "Iconic British luxury hotel overlooking the Thames with legendary art deco suites.",
    price: "$480 / night",
  },
  {
    name: "CitizenM Tower of London",
    category: "Design Hotel",
    rating: 4.5,
    reviews: 1200,
    photo: "photo-1582719508461-905c673771fd",
    description: "Stylish modern rooms directly above Tower Hill station with panoramic skyline rooftop bar.",
    price: "$175 / night",
  },
  {
    name: "Park Plaza Westminster Bridge",
    category: "Riverfront Hotel",
    rating: 4.4,
    reviews: 1410,
    photo: "photo-1520250497591-112f2f40a3f4",
    description: "Spectacular views across the river to Big Ben and the Houses of Parliament.",
    price: "$195 / night",
  },
];

// ----------------- 3. PARIS -----------------
const PARIS_ATTRACTIONS: ExploreItem[] = [
  {
    name: "Eiffel Tower",
    category: "Landmark",
    rating: 4.8,
    reviews: 3500,
    photo: "photo-1511739001486-6bfe10ce785f",
    description: "World-famous wrought-iron lattice tower on the Champ de Mars with panoramic summit views.",
  },
  {
    name: "Louvre Museum",
    category: "Museum",
    rating: 4.8,
    reviews: 3800,
    photo: "photo-1499856871958-5b9627545d1a",
    description: "World's largest museum and historic palace housing the Mona Lisa and Winged Victory.",
  },
  {
    name: "Montmartre & Sacré-Cœur",
    category: "Historic Quarter",
    rating: 4.7,
    reviews: 2100,
    photo: "photo-1502602898657-3e91760cbb34",
    description: "Bohemian hilltop quarter known for its artists' square, winding cobblestone streets, and basilica.",
  },
  {
    name: "Seine River Cruise",
    category: "Activity",
    rating: 4.6,
    reviews: 1450,
    photo: "photo-1509356843151-3e7d96241e11",
    description: "Golden hour boat tour gliding past Notre-Dame, the Grand Palais, and scenic stone bridges.",
  },
  {
    name: "Musée d'Orsay",
    category: "Art Museum",
    rating: 4.8,
    reviews: 1980,
    photo: "photo-1520939817895-060bdef4dc1b",
    description: "Former grand railway station holding the world's finest collection of Impressionist masterpieces.",
  },
];

const PARIS_RESTAURANTS: ExploreItem[] = [
  {
    name: "Café de Flore",
    category: "Historic Café",
    rating: 4.5,
    reviews: 1850,
    photo: "photo-1555396273-367ea4eb4db5",
    description: "Legendary café in Saint-Germain-des-Prés, famous for hot chocolate and croissants.",
    price: "$$",
  },
  {
    name: "Le Relais de l'Entrecôte",
    category: "Steak Frites",
    rating: 4.6,
    reviews: 1600,
    photo: "photo-1544025162-d76694265947",
    description: "Iconic Parisian bistro famous for its secret green herb sauce, tender steak, and unlimited frites.",
    price: "$$",
  },
  {
    name: "Pink Mamma Pigalle",
    category: "Italian Trattoria",
    rating: 4.7,
    reviews: 1420,
    photo: "photo-1517248135467-4c7edcad34c4",
    description: "Stunning 4-floor glass roof trattoria serving fresh burrata, wood-grilled cuts, and homemade pasta.",
    price: "$$",
  },
  {
    name: "Bouillon Chartier",
    category: "Traditional Bistro",
    rating: 4.4,
    reviews: 2100,
    photo: "photo-1550966871-3ed3cdb5ed0c",
    description: "Historic 1896 Belle Époque dining hall offering hearty French classics at authentic prices.",
    price: "$",
  },
];

const PARIS_HOTELS: ExploreItem[] = [
  {
    name: "Maison Seine Boutique Hotel",
    category: "Boutique Hotel",
    rating: 4.7,
    reviews: 780,
    photo: "photo-1566073771259-6a8506099945",
    description: "Charming Left Bank boutique hotel steps from the Seine and Louvre Museum.",
    price: "$189 / night",
  },
  {
    name: "Hôtel Plaza Athénée",
    category: "Palace Hotel",
    rating: 4.9,
    reviews: 950,
    photo: "photo-1582719508461-905c673771fd",
    description: "Haute couture luxury hotel on Avenue Montaigne featuring signature red awnings and Dior spa.",
    price: "$590 / night",
  },
  {
    name: "Hotel Le Marais",
    category: "Historic Boutique",
    rating: 4.5,
    reviews: 620,
    photo: "photo-1551882547-ff40c63fe5fa",
    description: "Intimate and stylish accommodation surrounded by Marais galleries and fashion boutiques.",
    price: "$165 / night",
  },
];

// ----------------- 4. KYOTO -----------------
const KYOTO_ATTRACTIONS: ExploreItem[] = [
  {
    name: "Fushimi Inari Shrine",
    category: "Shrine",
    rating: 4.9,
    reviews: 3200,
    photo: "photo-1493976040374-85c8e12f0c0e",
    description: "Ancient Shinto shrine famous for thousands of vermilion torii gates winding up the sacred mountain.",
  },
  {
    name: "Kinkaku-ji (Golden Pavilion)",
    category: "Zen Temple",
    rating: 4.7,
    reviews: 2400,
    photo: "photo-1503899036084-c55cdd92da26",
    description: "Striking Zen Buddhist temple with its top two floors completely covered in brilliant gold leaf.",
  },
  {
    name: "Arashiyama Bamboo Grove",
    category: "Nature",
    rating: 4.6,
    reviews: 1950,
    photo: "photo-1528164344705-475426879c0d",
    description: "Towering green bamboo stalks creating an ethereal natural soundscape and walkway.",
  },
  {
    name: "Gion District",
    category: "Historic Quarter",
    rating: 4.7,
    reviews: 1800,
    photo: "photo-1545569341-9eb8b30979d9",
    description: "Kyoto's premier geisha quarter with traditional wooden machiya townhouses and teahouses.",
  },
];

const KYOTO_RESTAURANTS: ExploreItem[] = [
  {
    name: "Nishiki Market Food Walk",
    category: "Street Food",
    rating: 4.6,
    reviews: 1890,
    photo: "photo-1555396273-367ea4eb4db5",
    description: "The 400-year-old culinary heart of Kyoto with skewers, dashi tamago, and matcha sweets.",
    price: "$",
  },
  {
    name: "Gion Karyo",
    category: "Kaiseki Dining",
    rating: 4.8,
    reviews: 640,
    photo: "photo-1544025162-d76694265947",
    description: "Exquisite multi-course traditional kaiseki dinner celebrating seasonal Japanese flavours.",
    price: "$$$",
  },
  {
    name: "Menbaka Fire Ramen",
    category: "Ramen",
    rating: 4.6,
    reviews: 1120,
    photo: "photo-1517248135467-4c7edcad34c4",
    description: "Famous flaming green onion broth ramen served fresh off the open grill counter.",
    price: "$$",
  },
];

const KYOTO_HOTELS: ExploreItem[] = [
  {
    name: "Kamo River Inn",
    category: "Traditional Ryokan",
    rating: 4.8,
    reviews: 820,
    photo: "photo-1582719508461-905c673771fd",
    description: "Authentic tatami mat rooms overlooking the peaceful Kamo River and Higashiyama hills.",
    price: "$142 / night",
  },
  {
    name: "The Thousand Kyoto",
    category: "Eco-Luxury",
    rating: 4.7,
    reviews: 650,
    photo: "photo-1566073771259-6a8506099945",
    description: "Minimalist contemporary luxury hotel located steps from Kyoto Shinkansen station.",
    price: "$260 / night",
  },
];

// Helper to get destination specific recommendations
export function getDestinationData(destination: string) {
  const norm = (destination || "").toLowerCase();
  if (norm.includes("london") || norm.includes("uk") || norm.includes("united kingdom")) {
    return {
      cityName: "London",
      attractions: LONDON_ATTRACTIONS,
      restaurants: LONDON_RESTAURANTS,
      hotels: LONDON_HOTELS,
      subtitles: {
        attractions: "Curated top-rated highlights and must-visit sightseeing spots in London.",
        restaurants: "The highest-rated dining spots, British gastropubs, and international cuisine in London.",
        hotels: "Top verified hotels with transparent pricing in London.",
      },
    };
  }
  if (norm.includes("paris") || norm.includes("france")) {
    return {
      cityName: "Paris",
      attractions: PARIS_ATTRACTIONS,
      restaurants: PARIS_RESTAURANTS,
      hotels: PARIS_HOTELS,
      subtitles: {
        attractions: "Curated world-class monuments, museums, and scenic walks in Paris.",
        restaurants: "The highest-rated bistros, Parisian bakeries, and authentic French dining in Paris.",
        hotels: "Top boutique stays and classic hotels in Paris.",
      },
    };
  }
  if (norm.includes("kyoto") || norm.includes("japan") || norm.includes("tokyo")) {
    return {
      cityName: "Kyoto",
      attractions: KYOTO_ATTRACTIONS,
      restaurants: KYOTO_RESTAURANTS,
      hotels: KYOTO_HOTELS,
      subtitles: {
        attractions: "Curated historic temples, bamboo groves, and shrines in Kyoto.",
        restaurants: "The highest-rated ramen shops, traditional kaiseki, and tea houses in Kyoto.",
        hotels: "Top ryokans and modern hotels with transparent pricing in Kyoto.",
      },
    };
  }

  // Default to Cox's Bazar / Beach destination
  return {
    cityName: "Cox's Bazar",
    attractions: COX_ATTRACTIONS,
    restaurants: COX_RESTAURANTS,
    hotels: COX_HOTELS,
    subtitles: {
      attractions: "Curated top-rated coastal spots, waterfalls, and beach highlights in Cox's Bazar.",
      restaurants: "The highest-rated dining spots, fresh seafood kitchens, and authentic Bengali cuisine in Cox's Bazar.",
      hotels: "Top beachfront resorts and hotels with transparent pricing in Cox's Bazar.",
    },
  };
}

// Reusable Explore Card List
function ExploreItemList({
  items,
  destination,
  onAdd,
  existingNames,
}: {
  items: ExploreItem[];
  destination: string;
  onAdd: (item: ExploreItem) => void;
  existingNames: Set<string>;
}) {
  return (
    <div className="max-h-[480px] overflow-y-auto space-y-3 pr-1">
      {items.map((item) => {
        const alreadyAdded = existingNames.has(item.name.toLowerCase());
        return (
          <div
            key={item.name}
            className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 p-3.5 rounded-2xl border border-navy/10 bg-white hover:border-navy/20 transition shadow-xs"
          >
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              <img
                src={`https://images.unsplash.com/${item.photo}?w=200&q=80&fit=crop`}
                alt={item.name}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h5 className="font-bold text-sm text-navy">{item.name}</h5>
                  <span className="text-[10px] font-semibold text-ocean-700 bg-ocean-50 px-2 py-0.5 rounded-full">
                    {item.category}
                  </span>
                  {item.price && (
                    <span className="text-[11px] font-bold text-emerald-700">{item.price}</span>
                  )}
                </div>
                <p className="text-xs text-navy/60 line-clamp-2 mt-1">{item.description}</p>
                <div className="mt-1 flex items-center gap-2 text-[11px] text-navy/50">
                  <span className="text-amber-500 font-semibold">★ {item.rating}</span>
                  <span>({item.reviews} reviews)</span>
                  <span>·</span>
                  <span className="text-navy/40">Most often-seen on web</span>
                </div>
              </div>
            </div>

            <Button
              size="sm"
              variant={alreadyAdded ? "secondary" : "primary"}
              disabled={alreadyAdded}
              onClick={() => onAdd(item)}
              className="shrink-0 w-full sm:w-auto"
            >
              {alreadyAdded ? "✓ Added" : "+ Add to trip"}
            </Button>
          </div>
        );
      })}
    </div>
  );
}

// 1. ATTRACTIONS MODAL
export function AttractionsModal({
  open,
  onClose,
  destination,
  existingPlaces,
  onAddPlace,
}: {
  open: boolean;
  onClose: () => void;
  destination: string;
  existingPlaces: Place[];
  onAddPlace: (p: Place) => void;
}) {
  const toast = useToast();
  const existingNames = new Set(existingPlaces.map((p) => p.name.toLowerCase()));
  const data = getDestinationData(destination);

  const handleAdd = (item: ExploreItem) => {
    const [lat, lng] = resolveLocation(item.name, destination);
    onAddPlace({
      id: uid(),
      name: item.name,
      category: item.category,
      rating: item.rating,
      note: item.description,
      x: 50,
      y: 50,
      lat,
      lng,
    });
    toast.show({ title: "Place Added", description: `Added ${item.name} to your trip!`, tone: "success" });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Best attractions in ${data.cityName}`}
      size="lg"
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <div className="space-y-3">
        <p className="text-xs text-navy/60">{data.subtitles.attractions}</p>
        <ExploreItemList
          items={data.attractions}
          destination={destination}
          onAdd={handleAdd}
          existingNames={existingNames}
        />
      </div>
    </Modal>
  );
}

// 2. RESTAURANTS MODAL
export function RestaurantsModal({
  open,
  onClose,
  destination,
  existingPlaces,
  onAddPlace,
}: {
  open: boolean;
  onClose: () => void;
  destination: string;
  existingPlaces: Place[];
  onAddPlace: (p: Place) => void;
}) {
  const toast = useToast();
  const existingNames = new Set(existingPlaces.map((p) => p.name.toLowerCase()));
  const data = getDestinationData(destination);

  const handleAdd = (item: ExploreItem) => {
    const [lat, lng] = resolveLocation(item.name, destination);
    onAddPlace({
      id: uid(),
      name: item.name,
      category: "Food",
      rating: item.rating,
      note: item.description,
      x: 50,
      y: 50,
      lat,
      lng,
    });
    toast.show({ title: "Restaurant Added", description: `Added ${item.name} to your trip!`, tone: "success" });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Best restaurants in ${data.cityName}`}
      size="lg"
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <div className="space-y-3">
        <p className="text-xs text-navy/60">{data.subtitles.restaurants}</p>
        <ExploreItemList
          items={data.restaurants}
          destination={destination}
          onAdd={handleAdd}
          existingNames={existingNames}
        />
      </div>
    </Modal>
  );
}

// 3. HOTELS SEARCH MODAL
export function HotelsSearchModal({
  open,
  onClose,
  destination,
  existingPlaces,
  onAddPlace,
}: {
  open: boolean;
  onClose: () => void;
  destination: string;
  existingPlaces: Place[];
  onAddPlace: (p: Place) => void;
}) {
  const toast = useToast();
  const existingNames = new Set(existingPlaces.map((p) => p.name.toLowerCase()));
  const data = getDestinationData(destination);

  const handleAdd = (item: ExploreItem) => {
    const [lat, lng] = resolveLocation(item.name, destination);
    onAddPlace({
      id: uid(),
      name: item.name,
      category: "Lodging",
      rating: item.rating,
      note: `${item.description} (${item.price})`,
      x: 50,
      y: 50,
      lat,
      lng,
    });
    toast.show({ title: "Hotel Added", description: `Added ${item.name} to your trip places!`, tone: "success" });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Search hotels in ${data.cityName}`}
      size="lg"
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <div className="space-y-3">
        <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl text-xs font-medium flex items-center gap-2">
          <span>🛡️</span>
          <span>Transparent pricing: Unlike most sites, we don't sort based on commissions.</span>
        </div>
        <ExploreItemList
          items={data.hotels}
          destination={destination}
          onAdd={handleAdd}
          existingNames={existingNames}
        />
      </div>
    </Modal>
  );
}

// 4. BROWSE ALL MODAL
export function BrowseAllModal({
  open,
  onClose,
  destination,
  existingPlaces,
  onAddPlace,
}: {
  open: boolean;
  onClose: () => void;
  destination: string;
  existingPlaces: Place[];
  onAddPlace: (p: Place) => void;
}) {
  const [tab, setTab] = useState<"all" | "attractions" | "food" | "hotels">("all");
  const toast = useToast();
  const existingNames = new Set(existingPlaces.map((p) => p.name.toLowerCase()));
  const data = getDestinationData(destination);

  const allItems = [...data.attractions, ...data.restaurants, ...data.hotels];
  const items =
    tab === "attractions"
      ? data.attractions
      : tab === "food"
      ? data.restaurants
      : tab === "hotels"
      ? data.hotels
      : allItems;

  const handleAdd = (item: ExploreItem) => {
    const [lat, lng] = resolveLocation(item.name, destination);
    onAddPlace({
      id: uid(),
      name: item.name,
      category: item.category,
      rating: item.rating,
      note: item.description,
      x: 50,
      y: 50,
      lat,
      lng,
    });
    toast.show({ title: "Added to Trip", description: `Added ${item.name}!`, tone: "success" });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Explore ${data.cityName}`}
      size="lg"
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <div className="space-y-4">
        {/* Category Tabs */}
        <div className="flex gap-2 border-b border-navy/10 pb-2">
          {(
            [
              { id: "all", label: "All Picks" },
              { id: "attractions", label: "Attractions" },
              { id: "food", label: "Restaurants & Food" },
              { id: "hotels", label: "Hotels" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                tab === t.id
                  ? "bg-[#ff5a5f] text-white shadow-xs"
                  : "bg-navy/5 text-navy/70 hover:bg-navy/10"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <ExploreItemList
          items={items}
          destination={destination}
          onAdd={handleAdd}
          existingNames={existingNames}
        />
      </div>
    </Modal>
  );
}
