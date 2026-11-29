import { useState } from "react";
import { Button, Modal, useToast } from "../ui";
import type { Place } from "../../pages/planner/seed";
import { uid } from "../../pages/planner/seed";
import { resolveLocation } from "../../data/geo";
import { useExploreSearch, type ExploreCategory } from "../../hooks/useExploreSearch";

function ExploreLoading() {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-navy/50">
      <span className="w-4 h-4 rounded-full border-2 border-navy/20 border-t-navy/60 animate-spin" />
      Finding real places…
    </div>
  );
}

function ExploreEmpty() {
  return (
    <div className="py-10 text-center text-sm text-navy/50">
      Couldn't find places for this destination right now. Try again in a moment.
    </div>
  );
}

export interface ExploreItem {
  name: string;
  category: string;
  description: string;
  rating?: number;
  reviews?: number;
  photo?: string;
  price?: string;
  lat?: number;
  lng?: number;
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

// ----------------- 5. ROME -----------------
const ROME_ATTRACTIONS: ExploreItem[] = [
  {
    name: "Colosseum",
    category: "Ancient Landmark",
    rating: 4.8,
    reviews: 3840,
    photo: "photo-1552832230-c0197dd311b5",
    description: "Iconic ancient Roman amphitheatre, marvel of imperial Roman architecture and gladiatorial combat.",
  },
  {
    name: "Trevi Fountain",
    category: "Historic Fountain",
    rating: 4.8,
    reviews: 3200,
    photo: "photo-1525874684015-58379d421a52",
    description: "World-famous Baroque fountain where visitors toss a coin into the azure waters to ensure their return to Rome.",
  },
  {
    name: "Pantheon",
    category: "Ancient Temple",
    rating: 4.8,
    reviews: 2950,
    photo: "photo-1568605117036-5fe5e7bab0b7",
    description: "Ancient Roman temple with its colossal unreinforced concrete dome and open oculus, remarkably intact after 2,000 years.",
  },
  {
    name: "Vatican Museums & Sistine Chapel",
    category: "Art & Museum",
    rating: 4.9,
    reviews: 3650,
    photo: "photo-1543429776-2782fc8e1acd",
    description: "Masterpieces of classical sculpture, Renaissance frescos, and Michelangelo's awe-inspiring Sistine Chapel ceiling.",
  },
  {
    name: "Roman Forum & Palatine Hill",
    category: "Archaeological Site",
    rating: 4.7,
    reviews: 2180,
    photo: "photo-1515542622106-78bda8ba0e5b",
    description: "The beating civic, legal, and political heart of ancient Rome situated among majestic ruins and umbrella pines.",
  },
  {
    name: "Piazza Navona",
    category: "Public Square",
    rating: 4.7,
    reviews: 1940,
    photo: "photo-1531572753322-ad063cecc140",
    description: "Lively Baroque piazza featuring Bernini's Fountain of the Four Rivers, street artists, and outdoor café terraces.",
  },
  {
    name: "Galleria Borghese",
    category: "Art Museum",
    rating: 4.8,
    reviews: 1460,
    photo: "photo-1576013551627-0cc20b96c2a7",
    description: "Extraordinary villa collection of Bernini marble sculptures, Caravaggio, and Raphael masterpieces.",
  },
  {
    name: "Spanish Steps",
    category: "Historic Landmark",
    rating: 4.6,
    reviews: 2120,
    photo: "photo-1588614959060-4d144f28b207",
    description: "Monumental 135-step staircase connecting the Piazza di Spagna with the Trinità dei Monti church.",
  },
];

const ROME_RESTAURANTS: ExploreItem[] = [
  {
    name: "Roscioli Salumeria con Cucina",
    category: "Roman Trattoria",
    rating: 4.8,
    reviews: 1840,
    photo: "photo-1555396273-367ea4eb4db5",
    description: "Renowned Roman culinary institution celebrated for rich spaghetti alla carbonara, artisan burrata, and wines.",
    price: "$$$",
  },
  {
    name: "Da Enzo al 29",
    category: "Traditional Trattoria",
    rating: 4.7,
    reviews: 1520,
    photo: "photo-1551183053-bf91a1d81141",
    description: "Beloved rustic Trastevere gem famous for authentic cacio e pepe, fried Jewish-style artichokes, and mascarpone cream.",
    price: "$$",
  },
  {
    name: "Tonnarello",
    category: "Pasta & Pizza",
    rating: 4.6,
    reviews: 2890,
    photo: "photo-1563245372-f21724e3856d",
    description: "Vibrant Roman dining serving handmade tonnarelli pasta in piping hot skillets in the heart of Trastevere.",
    price: "$$",
  },
  {
    name: "Armando al Pantheon",
    category: "Classic Roman",
    rating: 4.7,
    reviews: 1310,
    photo: "photo-1517248135467-4c7edcad34c4",
    description: "Intimate historic restaurant steps from the Pantheon serving refined Roman classics since 1961.",
    price: "$$$",
  },
  {
    name: "Trattoria Da Cesare al Casaletto",
    category: "Local Trattoria",
    rating: 4.7,
    reviews: 990,
    photo: "photo-1544025162-d76694265947",
    description: "Revered by culinary critics and locals for textbook gricia, polpette di bollito, and gnocchi.",
    price: "$$",
  },
  {
    name: "Pasticceria Regoli",
    category: "Historic Bakery",
    rating: 4.8,
    reviews: 1140,
    photo: "photo-1509440159596-0249088772ff",
    description: "Historic pastry shop established in 1916, famous for traditional Roman maritozzi overflowing with fresh whipped cream.",
    price: "$",
  },
];

const ROME_HOTELS: ExploreItem[] = [
  {
    name: "Hotel Eden Rome",
    category: "5-Star Luxury",
    rating: 4.9,
    reviews: 860,
    photo: "photo-1566073771259-6a8506099945",
    description: "Prestige Dorchester Collection property near Villa Borghese with panoramic rooftop vistas across Rome's domes.",
    price: "$420 / night",
  },
  {
    name: "Portrait Roma",
    category: "Boutique Luxury",
    rating: 4.8,
    reviews: 640,
    photo: "photo-1582719508461-905c673771fd",
    description: "Ultra-chic Ferragamo-owned boutique residence located on prestigious Via Condotti with private rooftop terrace.",
    price: "$385 / night",
  },
  {
    name: "Singer Palace Hotel",
    category: "Art Deco Boutique",
    rating: 4.7,
    reviews: 530,
    photo: "photo-1551882547-ff40c63fe5fa",
    description: "Early 20th-century art deco palazzo steps from the Pantheon offering boutique suites and intimate dining.",
    price: "$295 / night",
  },
  {
    name: "The St. Regis Rome",
    category: "Palace Hotel",
    rating: 4.8,
    reviews: 940,
    photo: "photo-1520250497591-112f2f40a3f4",
    description: "Majestic Belle Époque landmark hotel blending historic Roman grandeur with world-class butler service.",
    price: "$490 / night",
  },
];

// ----------------- 6. TOKYO -----------------
const TOKYO_ATTRACTIONS: ExploreItem[] = [
  {
    name: "Senso-ji Temple",
    category: "Ancient Temple",
    rating: 4.8,
    reviews: 3200,
    photo: "photo-1503899036084-c55cdd92da26",
    description: "Tokyo's oldest and most significant ancient Buddhist temple located in Asakusa.",
  },
  {
    name: "Shibuya Crossing",
    category: "Landmark",
    rating: 4.7,
    reviews: 2900,
    photo: "photo-1542051841857-5f90071e7989",
    description: "The world's busiest pedestrian scramble intersection surrounded by giant video screens and neon lights.",
  },
  {
    name: "Tokyo Skytree",
    category: "Observation Tower",
    rating: 4.6,
    reviews: 2100,
    photo: "photo-1536098561742-ca998e48cbcc",
    description: "Towering 634-meter broadcasting and observation tower offering sweeping views to Mount Fuji.",
  },
  {
    name: "Meiji Jingu Shrine",
    category: "Shinto Shrine",
    rating: 4.8,
    reviews: 2500,
    photo: "photo-1493976040374-85c8e12f0c0e",
    description: "Serene forested Shinto shrine dedicated to Emperor Meiji, located adjacent to Harajuku.",
  },
];

const TOKYO_RESTAURANTS: ExploreItem[] = [
  {
    name: "Fuunji Ramen",
    category: "Tsukemen & Ramen",
    rating: 4.8,
    reviews: 1450,
    photo: "photo-1569718212165-3a8278d5f624",
    description: "Legendary counter-serve tsukemen spot in Shinjuku famed for rich chicken and fish dipping broth.",
    price: "$$",
  },
  {
    name: "Gonpachi Nishiazabu",
    category: "Izakaya & Soba",
    rating: 4.6,
    reviews: 1800,
    photo: "photo-1555396273-367ea4eb4db5",
    description: "Spectacular multi-level traditional tavern famous for inspiring Tarantino's Kill Bill set.",
    price: "$$$",
  },
  {
    name: "Ichiran Shibuya",
    category: "Tonkotsu Ramen",
    rating: 4.7,
    reviews: 2400,
    photo: "photo-1504674900247-0877df9cc836",
    description: "World-famous single-diner ramen booths serving custom tonkotsu bowls.",
    price: "$",
  },
];

const TOKYO_HOTELS: ExploreItem[] = [
  {
    name: "Aman Tokyo",
    category: "Ultra-Luxury",
    rating: 4.9,
    reviews: 580,
    photo: "photo-1566073771259-6a8506099945",
    description: "Urban sanctuary hovering above the Otemachi financial district with soaring washi-paper ceilings.",
    price: "$680 / night",
  },
  {
    name: "Hoshinoya Tokyo",
    category: "Modern Ryokan",
    rating: 4.8,
    reviews: 420,
    photo: "photo-1582719508461-905c673771fd",
    description: "High-rise luxury ryokan with natural hot spring onsens and traditional tatami floors.",
    price: "$550 / night",
  },
];

// ----------------- 7. NEW YORK -----------------
const NEWYORK_ATTRACTIONS: ExploreItem[] = [
  {
    name: "Central Park",
    category: "Urban Park",
    rating: 4.9,
    reviews: 4500,
    photo: "photo-1534430480872-3498386e7856",
    description: "Expansive 843-acre green haven with lakes, Bethesda Terrace, and Bow Bridge in Manhattan.",
  },
  {
    name: "The Metropolitan Museum of Art",
    category: "Art Museum",
    rating: 4.9,
    reviews: 3800,
    photo: "photo-1518998053901-5348d3961a04",
    description: "One of the greatest museums in the world spanning 5,000 years of global art and civilization.",
  },
  {
    name: "Brooklyn Bridge",
    category: "Landmark Bridge",
    rating: 4.8,
    reviews: 3100,
    photo: "photo-1496442226666-8d4d0e62e6e9",
    description: "Historic neo-Gothic suspension bridge offering iconic skyline views walking toward Manhattan.",
  },
  {
    name: "The High Line",
    category: "Elevated Park",
    rating: 4.7,
    reviews: 2400,
    photo: "photo-1522083165195-3424ed129620",
    description: "Lush 1.45-mile elevated park built on a former freight rail line through Chelsea and the Meatpacking District.",
  },
];

const NEWYORK_RESTAURANTS: ExploreItem[] = [
  {
    name: "Joe's Pizza",
    category: "NYC Slice",
    rating: 4.7,
    reviews: 3100,
    photo: "photo-1513104890138-7c749659a591",
    description: "Greenwich Village institution dishing up textbook New York-style thin-crust cheese slices.",
    price: "$",
  },
  {
    name: "Katz's Delicatessen",
    category: "Historic Jewish Deli",
    rating: 4.6,
    reviews: 3900,
    photo: "photo-1555396273-367ea4eb4db5",
    description: "Legendary Lower East Side deli curing legendary pastrami on rye sandwiches since 1888.",
    price: "$$",
  },
  {
    name: "Via Carota",
    category: "West Village Trattoria",
    rating: 4.8,
    reviews: 1650,
    photo: "photo-1517248135467-4c7edcad34c4",
    description: "Celebrated Italian spot renowned for pristine insalata verde, cacio e pepe, and negronis.",
    price: "$$$",
  },
];

const NEWYORK_HOTELS: ExploreItem[] = [
  {
    name: "The Plaza Hotel",
    category: "5-Star Historic",
    rating: 4.8,
    reviews: 1400,
    photo: "photo-1566073771259-6a8506099945",
    description: "Legendary Fifth Avenue luxury hotel on Central Park South, an enduring American icon.",
    price: "$450 / night",
  },
  {
    name: "1 Hotel Brooklyn Bridge",
    category: "Eco-Luxury",
    rating: 4.7,
    reviews: 920,
    photo: "photo-1582719508461-905c673771fd",
    description: "Sustainable waterfront retreat with plunge pool and panoramic views of Lower Manhattan.",
    price: "$340 / night",
  },
];

// ----------------- 8. BARCELONA -----------------
const BARCELONA_ATTRACTIONS: ExploreItem[] = [
  {
    name: "Basílica de la Sagrada Família",
    category: "Gaudí Masterpiece",
    rating: 4.9,
    reviews: 4200,
    photo: "photo-1583422409516-2895a77efded",
    description: "Antoni Gaudí's monumental unfinished basilica featuring tree-like interior columns and stained glass.",
  },
  {
    name: "Park Güell",
    category: "Mosaic Park",
    rating: 4.7,
    reviews: 3100,
    photo: "photo-1564221710304-0b37c8b9d729",
    description: "Whimsical hilltop public park adorned with colorful mosaic benches and architectural fantasies.",
  },
  {
    name: "Gothic Quarter (Barri Gòtic)",
    category: "Historic Quarter",
    rating: 4.7,
    reviews: 2600,
    photo: "photo-1539037116277-4db20889f2d4",
    description: "Charming medieval labyrinth of stone alleys, hidden tapas plazas, and Roman ruins.",
  },
];

const BARCELONA_RESTAURANTS: ExploreItem[] = [
  {
    name: "Cervecería Catalana",
    category: "Tapas Bar",
    rating: 4.7,
    reviews: 2800,
    photo: "photo-1555396273-367ea4eb4db5",
    description: "Revered Eixample tapas destination famed for razor clams, montaditos, and Iberian ham.",
    price: "$$",
  },
  {
    name: "El Xampanyet",
    category: "Classic Bodega",
    rating: 4.8,
    reviews: 1950,
    photo: "photo-1517248135467-4c7edcad34c4",
    description: "Historic tiled bar in El Born serving sparkling house wine and fresh anchovies.",
    price: "$$",
  },
];

const BARCELONA_HOTELS: ExploreItem[] = [
  {
    name: "Hotel Arts Barcelona",
    category: "5-Star Waterfront",
    rating: 4.8,
    reviews: 980,
    photo: "photo-1566073771259-6a8506099945",
    description: "Coastal skyscraper on Port Olímpic with duplex penthouses and Michelin-starred Enoteca.",
    price: "$360 / night",
  },
  {
    name: "Cotton House Hotel",
    category: "Autograph Collection",
    rating: 4.8,
    reviews: 740,
    photo: "photo-1582719508461-905c673771fd",
    description: "19th-century neoclassical headquarters of the cotton textile guild transformed into a stylish stay.",
    price: "$290 / night",
  },
];

// Helper to extract clean city name from destination or title
function extractCityName(destination?: string, title?: string): string {
  if (destination && destination.trim() && !destination.toLowerCase().includes("custom destination")) {
    const firstPart = destination.split(",")[0].trim();
    if (firstPart) return firstPart;
  }
  if (title && title.trim()) {
    const cleaned = title
      .replace(/^trip\s+(to|for|in)\s+/i, "")
      .replace(/\s+\+\s+\d+\s+more/i, "")
      .trim();
    if (cleaned) return cleaned;
  }
  return "Rome";
}

// Dynamic fallback generator for any arbitrary destination in the world
function createDynamicCityData(cityName: string) {
  const cleanCity = cityName.trim() || "Destination";
  const attractions: ExploreItem[] = [
    {
      name: `${cleanCity} Historic Center & Old Town`,
      category: "Historic District",
      rating: 4.8,
      reviews: 2150,
      photo: "photo-1469854523086-cc02fe5d8800",
      description: `Scenic pedestrian quarter featuring historic architecture, bustling squares, and cultural sights in ${cleanCity}.`,
    },
    {
      name: `${cleanCity} Grand Cathedral & Piazza`,
      category: "Landmark & Heritage",
      rating: 4.7,
      reviews: 1840,
      photo: "photo-1513635269975-59663e0ac1ad",
      description: `Iconic central square and historic architectural landmark in the heart of ${cleanCity}.`,
    },
    {
      name: `${cleanCity} Museum of Art & History`,
      category: "Art & Culture",
      rating: 4.8,
      reviews: 1620,
      photo: "photo-1565008447742-97f6f38c985c",
      description: `World-class exhibits, classical galleries, and cultural heritage celebrating the story of ${cleanCity}.`,
    },
    {
      name: `${cleanCity} Panoramic Lookout & Park`,
      category: "Viewpoint & Nature",
      rating: 4.6,
      reviews: 1240,
      photo: "photo-1506744038136-46273834b3fb",
      description: `Stunning elevated viewpoint offering 360-degree vistas across the ${cleanCity} cityscape and surrounding hills.`,
    },
    {
      name: `${cleanCity} Waterfront Promenade`,
      category: "Scenic Walk",
      rating: 4.7,
      reviews: 1490,
      photo: "photo-1507525428034-b723cf961d3e",
      description: `Vibrant riverside and waterfront promenade lined with shaded benches, street performers, and sunset views.`,
    },
    {
      name: `${cleanCity} Central Artisan Market`,
      category: "Local Market",
      rating: 4.7,
      reviews: 1350,
      photo: "photo-1534438327276-14e5300c3a48",
      description: `Buzzing marketplace filled with fresh local specialties, handcrafted goods, and street delicacies.`,
    },
  ];

  const restaurants: ExploreItem[] = [
    {
      name: `The Grand Table ${cleanCity}`,
      category: "Local Cuisine",
      rating: 4.8,
      reviews: 1320,
      photo: "photo-1555396273-367ea4eb4db5",
      description: `Celebrated culinary favorite offering authentic seasonal dishes, artisanal tasting menus, and curated wines in ${cleanCity}.`,
      price: "$$$",
    },
    {
      name: `${cleanCity} Heritage Bistro`,
      category: "Bistro & Grill",
      rating: 4.7,
      reviews: 1150,
      photo: "photo-1517248135467-4c7edcad34c4",
      description: `Charming traditional bistro known for warm hospitality, wood-fired specialties, and handmade classics.`,
      price: "$$",
    },
    {
      name: `Café ${cleanCity} Roastery`,
      category: "Café & Bakery",
      rating: 4.7,
      reviews: 890,
      photo: "photo-1550966871-3ed3cdb5ed0c",
      description: `Artisanal specialty coffee roastery with freshly baked pastries and relaxed terrace seating.`,
      price: "$",
    },
    {
      name: `Trattoria & Osteria ${cleanCity}`,
      category: "Classic Dining",
      rating: 4.6,
      reviews: 970,
      photo: "photo-1544025162-d76694265947",
      description: `Hearty home-style cooking and regional favorites served in a cozy, welcoming atmosphere.`,
      price: "$$",
    },
    {
      name: `${cleanCity} Gourmet Street Kitchen`,
      category: "Street Food",
      rating: 4.8,
      reviews: 1420,
      photo: "photo-1504674900247-0877df9cc836",
      description: `Popular dining hall dishing up fresh gourmet quick bites and regional comfort foods.`,
      price: "$",
    },
  ];

  const hotels: ExploreItem[] = [
    {
      name: `The Grand ${cleanCity} Hotel`,
      category: "5-Star Luxury",
      rating: 4.8,
      reviews: 890,
      photo: "photo-1566073771259-6a8506099945",
      description: `Refined luxury property in the heart of ${cleanCity} with premium wellness spa, rooftop lounge, and butler service.`,
      price: "$280 / night",
    },
    {
      name: `${cleanCity} Boutique Residence & Suites`,
      category: "Boutique Hotel",
      rating: 4.7,
      reviews: 640,
      photo: "photo-1582719508461-905c673771fd",
      description: `Stylish contemporary design hotel within walking distance of key sightseeing landmarks and top dining.`,
      price: "$195 / night",
    },
    {
      name: `The Heritage View Hotel ${cleanCity}`,
      category: "Historic Stay",
      rating: 4.6,
      reviews: 730,
      photo: "photo-1551882547-ff40c63fe5fa",
      description: `Charming restored historic hotel offering peaceful garden courtyards and panoramic skyline rooms.`,
      price: "$160 / night",
    },
    {
      name: `${cleanCity} Central Eco Retreat`,
      category: "Eco-Design Hotel",
      rating: 4.7,
      reviews: 580,
      photo: "photo-1520250497591-112f2f40a3f4",
      description: `Modern sustainable retreat featuring minimalist decor, locally sourced breakfasts, and rooftop views.`,
      price: "$145 / night",
    },
  ];

  return {
    cityName: cleanCity,
    attractions,
    restaurants,
    hotels,
    subtitles: {
      attractions: `Curated top-rated highlights and must-visit sightseeing spots in ${cleanCity}.`,
      restaurants: `The highest-rated dining spots, artisan kitchens, and local cuisine in ${cleanCity}.`,
      hotels: `Top verified hotels and boutique stays with transparent pricing in ${cleanCity}.`,
    },
  };
}

// Helper to get destination specific recommendations
export function getDestinationData(destination?: string, title?: string) {
  const norm = `${destination || ""} ${title || ""}`.toLowerCase();

  // 1. Rome / Roma / Italy / Vatican
  if (
    norm.includes("rome") ||
    norm.includes("roma") ||
    norm.includes("vatican") ||
    (norm.includes("ital") && !norm.includes("amalfi") && !norm.includes("florence") && !norm.includes("venice"))
  ) {
    return {
      cityName: "Rome",
      attractions: ROME_ATTRACTIONS,
      restaurants: ROME_RESTAURANTS,
      hotels: ROME_HOTELS,
      subtitles: {
        attractions: "Curated world-famous monuments, ancient ruins, and historic piazzas in Rome.",
        restaurants: "The highest-rated trattorias, handmade pasta kitchens, and authentic Italian dining in Rome.",
        hotels: "Top verified boutique stays and historic hotels with transparent pricing in Rome.",
      },
    };
  }

  // 2. London / United Kingdom / UK
  if (norm.includes("london") || norm.includes("united kingdom") || norm.includes("uk")) {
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

  // 3. Paris / France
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

  // 4. Tokyo
  if (norm.includes("tokyo")) {
    return {
      cityName: "Tokyo",
      attractions: TOKYO_ATTRACTIONS,
      restaurants: TOKYO_RESTAURANTS,
      hotels: TOKYO_HOTELS,
      subtitles: {
        attractions: "Curated neon-lit crossings, ancient shrines, and observation towers in Tokyo.",
        restaurants: "The highest-rated ramen shops, sushi bars, and Michelin dining in Tokyo.",
        hotels: "Top luxury towers and stylish boutique stays with transparent pricing in Tokyo.",
      },
    };
  }

  // 5. Kyoto / Japan
  if (norm.includes("kyoto") || norm.includes("japan")) {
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

  // 6. New York / NYC / Manhattan
  if (norm.includes("new york") || norm.includes("new-york") || norm.includes("nyc") || norm.includes("manhattan")) {
    return {
      cityName: "New York",
      attractions: NEWYORK_ATTRACTIONS,
      restaurants: NEWYORK_RESTAURANTS,
      hotels: NEWYORK_HOTELS,
      subtitles: {
        attractions: "Curated world-renowned museums, iconic skylines, and Central Park sights in New York.",
        restaurants: "The highest-rated delis, artisan pizza spots, and celebrated dining in New York.",
        hotels: "Top verified boutique hotels and luxury stays with transparent pricing in New York.",
      },
    };
  }

  // 7. Barcelona / Spain
  if (norm.includes("barcelona") || norm.includes("catalonia") || norm.includes("spain")) {
    return {
      cityName: "Barcelona",
      attractions: BARCELONA_ATTRACTIONS,
      restaurants: BARCELONA_RESTAURANTS,
      hotels: BARCELONA_HOTELS,
      subtitles: {
        attractions: "Curated Gaudí masterworks, Gothic Quarter lanes, and Mediterranean vistas in Barcelona.",
        restaurants: "The highest-rated tapas bars, seafood paella kitchens, and Catalan dining in Barcelona.",
        hotels: "Top boutique stays and beachfront luxury hotels with transparent pricing in Barcelona.",
      },
    };
  }

  // 8. Cox's Bazar / Bangladesh (Only if explicit match)
  if (norm.includes("cox") || norm.includes("bazar") || norm.includes("bangladesh")) {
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

  // 9. Generic Dynamic Fallback for ANY OTHER CITY
  const detectedCity = extractCityName(destination, title);
  return createDynamicCityData(detectedCity);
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
              {item.photo ? (
                <img
                  src={`https://images.unsplash.com/${item.photo}?w=200&q=80&fit=crop`}
                  alt={item.name}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shrink-0"
                />
              ) : (
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-ocean-50 text-ocean-700 flex items-center justify-center text-2xl shrink-0">
                  📍
                </div>
              )}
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
                {item.rating !== undefined && (
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-navy/50">
                    <span className="text-amber-500 font-semibold">★ {item.rating}</span>
                    <span>({item.reviews} reviews)</span>
                    <span>·</span>
                    <span className="text-navy/40">Most often-seen on web</span>
                  </div>
                )}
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
  title,
  existingPlaces,
  onAddPlace,
}: {
  open: boolean;
  onClose: () => void;
  destination: string;
  title?: string;
  existingPlaces: Place[];
  onAddPlace: (p: Place) => void;
}) {
  const toast = useToast();
  const existingNames = new Set(existingPlaces.map((p) => p.name.toLowerCase()));
  const cityName = extractCityName(destination, title) || destination || title || "your destination";
  const { items, loading, error } = useExploreSearch(destination, "attractions", open);

  const handleAdd = (item: ExploreItem) => {
    const [fallbackLat, fallbackLng] = resolveLocation(item.name, destination);
    onAddPlace({
      id: uid(),
      name: item.name,
      category: item.category,
      rating: item.rating,
      note: item.description,
      x: 50,
      y: 50,
      lat: item.lat ?? fallbackLat,
      lng: item.lng ?? fallbackLng,
    });
    toast.show({ title: "Place Added", description: `Added ${item.name} to your trip!`, tone: "success" });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Best attractions in ${cityName}`}
      size="lg"
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <div className="space-y-3">
        <p className="text-xs text-navy/60">Real, tagged attractions near {cityName} from OpenStreetMap.</p>
        {loading ? (
          <ExploreLoading />
        ) : error || items.length === 0 ? (
          <ExploreEmpty />
        ) : (
          <ExploreItemList items={items} destination={destination} onAdd={handleAdd} existingNames={existingNames} />
        )}
      </div>
    </Modal>
  );
}

// 2. RESTAURANTS MODAL
export function RestaurantsModal({
  open,
  onClose,
  destination,
  title,
  existingPlaces,
  onAddPlace,
}: {
  open: boolean;
  onClose: () => void;
  destination: string;
  title?: string;
  existingPlaces: Place[];
  onAddPlace: (p: Place) => void;
}) {
  const toast = useToast();
  const existingNames = new Set(existingPlaces.map((p) => p.name.toLowerCase()));
  const cityName = extractCityName(destination, title) || destination || title || "your destination";
  const { items, loading, error } = useExploreSearch(destination, "restaurants", open);

  const handleAdd = (item: ExploreItem) => {
    const [fallbackLat, fallbackLng] = resolveLocation(item.name, destination);
    onAddPlace({
      id: uid(),
      name: item.name,
      category: "Food",
      rating: item.rating,
      note: item.description,
      x: 50,
      y: 50,
      lat: item.lat ?? fallbackLat,
      lng: item.lng ?? fallbackLng,
    });
    toast.show({ title: "Restaurant Added", description: `Added ${item.name} to your trip!`, tone: "success" });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Best restaurants in ${cityName}`}
      size="lg"
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <div className="space-y-3">
        <p className="text-xs text-navy/60">Real, tagged restaurants and cafes near {cityName} from OpenStreetMap.</p>
        {loading ? (
          <ExploreLoading />
        ) : error || items.length === 0 ? (
          <ExploreEmpty />
        ) : (
          <ExploreItemList items={items} destination={destination} onAdd={handleAdd} existingNames={existingNames} />
        )}
      </div>
    </Modal>
  );
}

// 3. HOTELS SEARCH MODAL
export function HotelsSearchModal({
  open,
  onClose,
  destination,
  title,
  existingPlaces,
  onAddPlace,
}: {
  open: boolean;
  onClose: () => void;
  destination: string;
  title?: string;
  existingPlaces: Place[];
  onAddPlace: (p: Place) => void;
}) {
  const toast = useToast();
  const existingNames = new Set(existingPlaces.map((p) => p.name.toLowerCase()));
  const cityName = extractCityName(destination, title) || destination || title || "your destination";
  const { items, loading, error } = useExploreSearch(destination, "hotels", open);

  const handleAdd = (item: ExploreItem) => {
    const [fallbackLat, fallbackLng] = resolveLocation(item.name, destination);
    onAddPlace({
      id: uid(),
      name: item.name,
      category: "Lodging",
      rating: item.rating,
      note: item.price ? `${item.description} (${item.price})` : item.description,
      x: 50,
      y: 50,
      lat: item.lat ?? fallbackLat,
      lng: item.lng ?? fallbackLng,
    });
    toast.show({ title: "Hotel Added", description: `Added ${item.name} to your trip places!`, tone: "success" });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Search hotels in ${cityName}`}
      size="lg"
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <div className="space-y-3">
        <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl text-xs font-medium flex items-center gap-2">
          <span>🛡️</span>
          <span>Transparent pricing: Unlike most sites, we don't sort based on commissions.</span>
        </div>
        {loading ? (
          <ExploreLoading />
        ) : error || items.length === 0 ? (
          <ExploreEmpty />
        ) : (
          <ExploreItemList items={items} destination={destination} onAdd={handleAdd} existingNames={existingNames} />
        )}
      </div>
    </Modal>
  );
}

// 4. BROWSE ALL MODAL
export function BrowseAllModal({
  open,
  onClose,
  destination,
  title,
  existingPlaces,
  onAddPlace,
}: {
  open: boolean;
  onClose: () => void;
  destination: string;
  title?: string;
  existingPlaces: Place[];
  onAddPlace: (p: Place) => void;
}) {
  const [tab, setTab] = useState<"all" | "attractions" | "food" | "hotels">("all");
  const toast = useToast();
  const existingNames = new Set(existingPlaces.map((p) => p.name.toLowerCase()));
  const cityName = extractCityName(destination, title) || destination || title || "your destination";
  const category: ExploreCategory = tab === "food" ? "restaurants" : tab === "attractions" ? "attractions" : tab === "hotels" ? "hotels" : "all";
  const { items, loading, error } = useExploreSearch(destination, category, open);

  const handleAdd = (item: ExploreItem) => {
    const [fallbackLat, fallbackLng] = resolveLocation(item.name, destination);
    onAddPlace({
      id: uid(),
      name: item.name,
      category: item.category,
      rating: item.rating,
      note: item.description,
      x: 50,
      y: 50,
      lat: item.lat ?? fallbackLat,
      lng: item.lng ?? fallbackLng,
    });
    toast.show({ title: "Added to Trip", description: `Added ${item.name}!`, tone: "success" });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Explore ${cityName}`}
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

        {loading ? (
          <ExploreLoading />
        ) : error || items.length === 0 ? (
          <ExploreEmpty />
        ) : (
          <ExploreItemList items={items} destination={destination} onAdd={handleAdd} existingNames={existingNames} />
        )}
      </div>
    </Modal>
  );
}
