import type { GearCategory, GearPriceBand } from '@erc/domain'

type Source = { url: string; covers: string }

/**
 * A gear item as `publish-gear.ts` writes it. Every buy link and source was opened on 2026-12-07 and showed the product
 * on sale in India; label figures (carbohydrate, caffeine, sodium) come from the label or the brand page named in
 * `sources`. Descriptions are the club's own words. `sources` stays here as the record of where each fact came from
 * and is not stored. `related` names posts by slug; the script links only those that are published when it runs.
 */
export type GearFixture = {
  slug: string
  name: string
  brand: string
  category: GearCategory
  description: string
  whyItHelps: string
  caution: string | null
  priceBandInr: GearPriceBand | null
  buyLinks: readonly { retailer: string; url: string }[]
  related: readonly string[]
  sources: readonly Source[]
}

const HEAT = 'running-in-indian-heat-and-humidity'
const RITUALS = 'pre-and-post-run-rituals'
const GELS = 'caffeinated-or-caffeine-free-gels'
const ELECTROLYTES = 'electrolytes-when-you-need-them'
const INJURIES = 'common-running-injuries-and-when-to-see-a-physio'
const SHOE_CARE = 'when-to-replace-running-shoes'

export const GEAR: readonly GearFixture[] = [
  {
    slug: 'kiprun-basique-2-phone-belt',
    name: 'Smartphone Running Belt Basique 2',
    brand: 'Kiprun',
    category: 'waist-belts',
    description:
      'A slim stretch belt of about 75 g with a zipped main pocket sized for a large phone, a smaller pocket inside it for keys, and an opening for an earphone cable. One size adjusts to most waists. It is not waterproof, so use a zip bag for your phone in the monsoon.',
    whyItHelps:
      'Carrying a phone in your hand tires your grip and upsets your arm swing. A belt holds your phone, keys, and a card close to your body where they barely bounce, which matters on long runs and when you run alone and want your phone with you.',
    caution: null,
    priceBandInr: 'under-500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8913258/unisex-smartphone-running-belt-kiprun-basique-2-grey' }],
    related: [RITUALS],
    sources: [{ url: 'https://www.decathlon.in/p/8913258/unisex-smartphone-running-belt-kiprun-basique-2-grey', covers: 'pocket size, key pocket, weight, fit, not waterproof, price' }],
  },
  {
    slug: 'kiprun-flask-belt-2x250',
    name: 'Running Belt for Two 250 ml Flasks',
    brand: 'Kiprun',
    category: 'waist-belts',
    description:
      'A hip belt with two openings at the front for soft flasks of up to 250 ml, room for about six gels around the hips, and a rear pocket for a phone or keys. It is sold by hip size and tightens with a drawstring, with a silicone strip to stop it riding up. Flasks are not listed as included.',
    whyItHelps:
      'Once runs go past an hour in the heat you need water and fuel with you. Two small flasks at the front are easy to reach without stopping, and spreading the load around your hips bounces less than one big bottle. The Kiprun 250 ml soft flask fits.',
    caution: null,
    priceBandInr: '500-1500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8645720/running-belt-for-carrying-hydration-flask-2-x-250-ml-energy-gels-keys-phone' }],
    related: [HEAT],
    sources: [{ url: 'https://www.decathlon.in/p/8645720/running-belt-for-carrying-hydration-flask-2-x-250-ml-energy-gels-keys-phone', covers: 'two 250 ml flasks, six gels, rear pocket, hip sizes, drawstring, silicone strip, price' }],
  },
  {
    slug: 'kiprun-500-trail-vest-5l',
    name: 'Trail Running Bag 500 Essential 5 L with 1 L Bladder',
    brand: 'Kiprun',
    category: 'hydration-vests',
    description:
      'A 5 litre vest-style pack that comes with a 1 litre water bladder and drinking tube. It has two front pockets, three at the back, a place for a jacket, two chest straps, and a whistle, weighs about 140 g without the bladder, and fits chests of about 81 to 113 cm.',
    whyItHelps:
      'For long runs with nowhere to refill, such as trails, highways out of town, or a long run before a race, a vest carries a litre of water with your phone, gels, and a light layer without bouncing. Sipping from the tube means you drink a little and often instead of stopping.',
    caution: null,
    priceBandInr: '1500-3000',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8771848/unisex-hydration-bag-1l-water-pouch-included-kiprun-500-5l-essential-black' }],
    related: [HEAT],
    sources: [{ url: 'https://www.decathlon.in/p/8771848/unisex-hydration-bag-1l-water-pouch-included-kiprun-500-5l-essential-black', covers: 'volume, bladder and tube, pockets, straps, whistle, weight, chest sizes, price' }],
  },
  {
    slug: 'kiprun-900-race-vest-3l',
    name: 'Race Hydration Vest 900 3 L',
    brand: 'Kiprun',
    category: 'hydration-vests',
    description:
      'A light 3 litre race vest of about 90 g with front pockets for two 250 ml soft flasks, a zipped pocket, two pockets for food, quick-lace tightening, and a whistle. Flasks are not included.',
    whyItHelps:
      'For races and long efforts where you want water at your chest, easy to reach mid-stride, and very little else. Soft flasks shrink as you drink, so nothing sloshes.',
    caution: null,
    priceBandInr: '3000-6000',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8862851/kiprun-900-race-unisex-3-l-competition-running-hydration-vest-black' }],
    related: [HEAT],
    sources: [{ url: 'https://www.decathlon.in/p/8862851/kiprun-900-race-unisex-3-l-competition-running-hydration-vest-black', covers: 'volume, weight, pockets, flasks not included, whistle, price' }],
  },
  {
    slug: 'kiprun-hand-flask-350',
    name: 'Hand Flask with Adjustable Strap, 350 ml',
    brand: 'Kiprun',
    category: 'bottles',
    description: 'A 350 ml polypropylene bottle held in an adjustable hand strap, with a quick-opening cap and valve. It is not insulated.',
    whyItHelps:
      'The simplest way to carry water on a run of 45 to 90 minutes, or to top up between taps on a loop. The strap holds the bottle for you, so your hand and forearm stay relaxed.',
    caution: null,
    priceBandInr: '500-1500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8561285/running-hand-flask-with-adjustable-strap-350-ml' }],
    related: [HEAT],
    sources: [{ url: 'https://www.decathlon.in/p/8561285/running-hand-flask-with-adjustable-strap-350-ml', covers: 'capacity, material, strap, cap and valve, not insulated, price' }],
  },
  {
    slug: 'kiprun-soft-flask-250',
    name: 'Soft Flask 250 ml with Finger Loop',
    brand: 'Kiprun',
    category: 'bottles',
    description:
      'A 250 ml soft flask of thermoplastic polyurethane with a bite valve, a twist cap, and a finger loop. It folds small when empty and fits most belt and vest flask pockets.',
    whyItHelps:
      'Soft flasks collapse as you drink, so they do not slosh, and they pack away once empty. Carry one in your hand on shorter runs or two in a belt or vest on longer ones. Rinse it and let it air dry after every run so it stays clean.',
    caution: null,
    priceBandInr: '500-1500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8588853/250-ml-soft-flask-flexible-running-bottle-with-finger-loop-odourless' }],
    related: [HEAT],
    sources: [{ url: 'https://www.decathlon.in/p/8588853/250-ml-soft-flask-flexible-running-bottle-with-finger-loop-odourless', covers: 'capacity, material, valve, cap, finger loop, fits pockets, rinsing, price' }],
  },
  {
    slug: 'decathlon-energy-gel-espresso',
    name: 'Energy Gel, Espresso, 35 g',
    brand: 'Decathlon',
    category: 'energy-gels',
    description:
      'A 35 g gel made in India with about 28 g of carbohydrate and 40 mg of caffeine per sachet according to its label, plus a little sodium and potassium.',
    whyItHelps:
      'On runs and races longer than about 75 to 90 minutes your stored carbohydrate runs low. A gel about every 30 to 45 minutes, with water, keeps energy steady, and a caffeinated one in the second half of a race can make the effort feel easier. At this price you can afford to practise with them in training.',
    caution:
      'Contains caffeine, about 40 mg per sachet. The label says it is not recommended for children or for pregnant or breastfeeding women, and to take no more than five sachets a day. Count it with your tea and coffee, and skip it if caffeine upsets your stomach, sleep, or heart rate. Try gels in training before race day, and take them with water. If you have diabetes, a heart condition, or high blood pressure, or take regular medicines, check with your coach or doctor first.',
    priceBandInr: 'under-500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8958758/energy-gel-for-sports-with-27g-carbohydrates-espresso-flavored' }],
    related: [GELS],
    sources: [{ url: 'https://www.decathlon.in/p/8958758/energy-gel-for-sports-with-27g-carbohydrates-espresso-flavored', covers: 'label photo: 27.6 g carbohydrate, 40 mg caffeine, 40 mg sodium, warnings, five a day; price; made in India' }],
  },
  {
    slug: 'decathlon-energy-gel-watermelon',
    name: 'Energy Gel, Watermelon, 35 g',
    brand: 'Decathlon',
    category: 'energy-gels',
    description: 'The caffeine-free version of Decathlon’s gel: a 35 g sachet with about 27 g of carbohydrate according to its label, plus a little sodium and potassium.',
    whyItHelps:
      'A cheap caffeine-free gel for early-morning long runs, for runners who avoid caffeine, and for the first half of a race before you switch to a caffeinated one.',
    caution:
      'Gels are concentrated sugar. Take each one with water, and practise with them in training first, because some stomachs take time to adjust. The label says it is made where soy, wheat, nuts, and dairy are handled. If you have diabetes or another medical condition, or are pregnant, check with your coach or doctor before using gels.',
    priceBandInr: 'under-500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8889446/energy-gel-for-sports-with-27g-carbohydrates-watermelon-flavored' }],
    related: [GELS],
    sources: [{ url: 'https://www.decathlon.in/p/8889446/energy-gel-for-sports-with-27g-carbohydrates-watermelon-flavored', covers: 'label photo: 27.1 g carbohydrate, no caffeine, sodium and potassium, allergen note; price' }],
  },
  {
    slug: 'fast-and-up-energy-gel-caffeinated',
    name: 'Energy Gel Caffeinated, Mixed Berry',
    brand: 'Fast&Up',
    category: 'energy-gels',
    description:
      'A 39 g gel with about 25 g of carbohydrate and 30 mg of caffeine per sachet according to its label, plus sodium, potassium, and chloride. It is low in sugar and partly sweetened with sucralose. Sold in packs of 12, 18, or 30.',
    whyItHelps: 'A milder caffeine dose than many gels, for a lift late in a long run or race without a big hit of caffeine.',
    caution:
      'Contains caffeine, about 30 mg per gel. The label says it is for adults, and to take no more than 10 gels or 300 mg of caffeine in a day. Count it with your tea and coffee, and skip it if caffeine upsets your stomach, sleep, or heart rate. Try it in training first and take it with water. If you are pregnant or breastfeeding, have a heart condition, high blood pressure, or diabetes, or take regular medicines, check with your coach or doctor first.',
    priceBandInr: '500-1500',
    buyLinks: [{ retailer: 'Fast&Up', url: 'https://in.fastandup.com/products/energy-gel-caffeinated-mixed-berry' }],
    related: [GELS],
    sources: [
      { url: 'https://in.fastandup.com/products/energy-gel-caffeinated-mixed-berry', covers: 'label image: 25.18 g carbohydrate, 3.73 g sugar, 30 mg caffeine, sodium, potassium, chloride, sucralose, adults, 10 gels or 300 mg a day; pack sizes and prices' },
    ],
  },
  {
    slug: 'unived-gel-100',
    name: 'Gel 100',
    brand: 'Unived',
    category: 'energy-gels',
    description:
      'An Indian-made gel with 25 g of carbohydrate per 41 g sachet, plus sodium, potassium, magnesium, and chloride. Some flavours are caffeine-free and others carry 20 mg to 100 mg of caffeine per gel, with the dose in the flavour’s name. Sold in boxes of six.',
    whyItHelps:
      'One brand covers both needs: caffeine-free flavours for most of a long run and a caffeinated one for the later stages. The salted flavours carry a little more sodium for very sweaty days.',
    caution:
      'Check the flavour before you buy: some have no caffeine and Espresso Cappuccino has 100 mg per gel, about as much as a cup of brewed coffee. Unived says the caffeinated flavours are not for children, for people sensitive to caffeine, or for anyone pregnant or breastfeeding. Count every caffeinated gel with your tea and coffee. Try gels in training first and take them with water. If you have a medical condition or take regular medicines, check with your coach or doctor first.',
    priceBandInr: '500-1500',
    buyLinks: [{ retailer: 'Unived', url: 'https://unived.com/products/gel-100' }],
    related: [GELS],
    sources: [
      { url: 'https://unived.com/products/gel-100', covers: 'nutrition panel: 25 g carbohydrate, 80 mg sodium (111 mg salted), potassium, magnesium, chloride; flavours with caffeine doses; box of six prices; caffeine warning' },
    ],
  },
  {
    slug: 'electral-ors-powder',
    name: 'Electral ORS Powder, 21.8 g Sachet',
    brand: 'FDC',
    category: 'electrolytes',
    description:
      'The oral rehydration salts sold in almost every Indian pharmacy. Each sachet holds sodium chloride, potassium chloride, sodium citrate, and dextrose, and is made up with exactly one litre of water.',
    whyItHelps:
      'The cheapest way to replace salt and water after a long, very sweaty run, or during one if you carry it made up in a bottle. It is a rehydration formula, so it tastes salty and only lightly sweet, and it gives much less energy than a sports drink.',
    caution:
      'Mix one sachet with exactly one litre of water, do not add sugar or salt, and use it within 24 hours. It is for replacing what you lose, not a daily drink when you are well, and drinking to thirst still applies. Check with your doctor before using ORS if you have kidney, heart, or liver disease, diabetes, or high blood pressure, or are pregnant, and with your coach or doctor if you are unsure whether you need it.',
    priceBandInr: 'under-500',
    buyLinks: [
      { retailer: 'Tata 1mg', url: 'https://www.1mg.com/otc/electral-powder-otc135154' },
      { retailer: 'PharmEasy', url: 'https://pharmeasy.in/health-care/products/electral-powder-21-80gm-45104' },
    ],
    related: [ELECTROLYTES, HEAT],
    sources: [
      { url: 'https://www.1mg.com/otc/electral-powder-otc135154', covers: 'composition per sachet, one litre dilution, 24 hours, kidney caution, price' },
      { url: 'https://pharmeasy.in/health-care/products/electral-powder-21-80gm-45104', covers: 'composition, medical cautions, price' },
    ],
  },
  {
    slug: 'fast-and-up-reload',
    name: 'Reload Electrolyte Tablets, Lime and Lemon',
    brand: 'Fast&Up',
    category: 'electrolytes',
    description:
      'Fizzy tablets that dissolve in 250 ml of water. Each has about 180 mg of sodium, plus potassium, magnesium, calcium, and vitamin C, with under 1 g of sugar. Caffeine-free. Twenty tablets to a tube.',
    whyItHelps:
      'Easy to carry and drop into a bottle on runs over an hour, on very hot days, or if you are a salty sweater who finishes with white marks on your cap. With almost no sugar it replaces salt without adding energy, so pair it with a gel or food on long runs.',
    caution:
      'Use one tablet per 250 ml of water, never swallow one whole, and stay within the daily amount on the label. Each tablet contains a little fructose and a sweetener, and the listing says to keep them out of reach of children. If you have high blood pressure, kidney or heart disease, or diabetes, or have been told to limit salt, check with your doctor first. Drink to thirst: more fluid than you need does not help, even with electrolytes in it. Ask your coach or doctor if you are unsure whether you need electrolytes at all.',
    priceBandInr: 'under-500',
    buyLinks: [
      { retailer: 'Tata 1mg', url: 'https://1mg.com/otc/fast-up-reload-lime-lemon-effervescent-tablet-otc506244' },
      { retailer: 'Apollo Pharmacy', url: 'https://www.apollopharmacy.in/otc/fast-up-reload-fizzy-lemon-blast-effervescent-tablets-20-s' },
    ],
    related: [ELECTROLYTES, HEAT],
    sources: [
      { url: 'https://1mg.com/otc/fast-up-reload-lime-lemon-effervescent-tablet-otc506244', covers: 'per tablet: 180 mg sodium, potassium, magnesium, calcium, vitamin C, 640 mg fructose, sweetener INS 955; 250 ml; do not take the tablet directly; daily limit; keep from children; price' },
      { url: 'https://www.apollopharmacy.in/otc/fast-up-reload-fizzy-lemon-blast-effervescent-tablets-20-s', covers: 'caffeine-free, price' },
    ],
  },
  {
    slug: 'decathlon-hydration-powder-lemon',
    name: 'Hydration Powder, Lemon, Pack of 5',
    brand: 'Decathlon',
    category: 'electrolytes',
    description:
      'Sachets of drink powder, each mixed into 300 ml of water, with about 32 g of carbohydrate, most of it sugar, and about 250 mg of sodium according to the label. Caffeine-free.',
    whyItHelps:
      'This is closer to a sports drink than a salt replacement: it gives you energy as well as some sodium, so it suits long runs where you want carbohydrate and fluid together, or a cheap stand-in for a gel and water.',
    caution:
      'Each sachet carries about 29 g of sugar, so it is not a drink for short runs or for sipping through the day. If you have diabetes or another medical condition, check with your doctor first, and ask your coach how it fits your long-run fuelling. Drink to thirst rather than forcing fluid down.',
    priceBandInr: 'under-500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8605102/hydration-powder-pack-of-5-lemon' }],
    related: [ELECTROLYTES, HEAT],
    sources: [{ url: 'https://www.decathlon.in/p/8605102/hydration-powder-pack-of-5-lemon', covers: 'label photos: 32.4 g carbohydrate, 28.6 g sugar, 251 mg sodium per sachet, 300 ml; no caffeine; price' }],
  },
  {
    slug: 'unived-salt-capsules',
    name: 'Salt Capsules',
    brand: 'Unived',
    category: 'electrolytes',
    description:
      'Capsules you swallow with water, each with about 214 mg of sodium plus potassium, magnesium, chloride, and vitamin D3. Bottles of 30 or 100. These are caffeine-free; Unived also sells a caffeinated version, so check which you are buying.',
    whyItHelps:
      'For heavy, salty sweaters on very long runs and races, capsules add sodium without changing what is in your bottle. Most runners never need them: food and an electrolyte drink are enough.',
    caution:
      'For long efforts only, not daily use. Unived suggests about one capsule every 45 to 60 minutes with water, and its label says to check with a doctor first if you are pregnant, have a medical condition, or take medication. Too much salt can upset your stomach and raise blood pressure, so if you have high blood pressure or heart or kidney disease, or have been told to limit salt, do not use them without your doctor’s advice. Check with your coach or doctor before adding them to your race plan.',
    priceBandInr: 'under-500',
    buyLinks: [{ retailer: 'Unived', url: 'https://unived.com/products/salt-capsules' }],
    related: [ELECTROLYTES, HEAT],
    sources: [{ url: 'https://unived.com/products/salt-capsules', covers: 'label: 214 mg sodium per capsule, other electrolytes, vitamin D3, doctor caution; page: dosing, not for daily use; bottle sizes and prices' }],
  },
  {
    slug: 'kiprun-run-100-dry-tee',
    name: 'Run 100 Dry Men’s Running T-Shirt',
    brand: 'Kiprun',
    category: 'tees',
    description: 'A basic running tee in 100% polyester, cut for men, in sizes S to 2XL.',
    whyItHelps:
      'Polyester does not soak up sweat the way cotton does, so it stays lighter, dries faster, and rubs less on long runs. Two or three cheap technical tees are one of the best first buys for a new runner in Indian humidity.',
    caution: null,
    priceBandInr: 'under-500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8488034/kiprun-100-dry-men-s-breathable-running-t-shirt-black' }],
    related: [HEAT],
    sources: [{ url: 'https://www.decathlon.in/p/8488034/kiprun-100-dry-men-s-breathable-running-t-shirt-black', covers: 'fabric, sizes, price' }],
  },
  {
    slug: 'kiprun-run-500-dry-tee',
    name: 'Run 500 Dry Men’s Running T-Shirt',
    brand: 'Kiprun',
    category: 'tees',
    description:
      'A lighter, stretchier tee of 82% polyester and 18% elastane, about 130 g in size M, with micro-perforated mesh panels to let heat out. Cut for men, in many colours.',
    whyItHelps: 'Worth it if you run most days: the mesh and thin fabric help in humid heat, and a bright colour makes you easier to see on dark mornings.',
    caution: null,
    priceBandInr: '500-1500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8969986/men-s-breathable-running-t-shirt-kiprun-run-500-dry-blue' }],
    related: [HEAT],
    sources: [{ url: 'https://www.decathlon.in/p/8969986/men-s-breathable-running-t-shirt-kiprun-run-500-dry-blue', covers: 'fabric, weight, mesh, colours, sizes, price' }],
  },
  {
    slug: 'puma-run-club-quick-dry-tee',
    name: 'Run Club Men’s Quick-Dry Graphic Tee',
    brand: 'Puma',
    category: 'tees',
    description: 'A regular-fit crew-neck tee in recycled polyester with Puma’s dryCELL finish, which moves sweat to the outside of the fabric.',
    whyItHelps: 'A quick-drying tee from Puma’s own Indian store, for runners who prefer a big-brand fit or want a tee that works off the run too.',
    caution: null,
    priceBandInr: '500-1500',
    buyLinks: [{ retailer: 'Puma', url: 'https://in.puma.com/in/en/pd/run-club-mens-quick-dry-graphic-tee/528447' }],
    related: [HEAT],
    sources: [{ url: 'https://in.puma.com/in/en/pd/run-club-mens-quick-dry-graphic-tee/528447', covers: 'fabric, recycled material, dryCELL, fit, price' }],
  },
  {
    slug: 'kiprun-run-100-shorts',
    name: 'Run 100 Men’s Running Shorts',
    brand: 'Kiprun',
    category: 'shorts',
    description:
      'Light polyester shorts of about 108 g with a 16.5 cm inside leg in size L, a phone pocket at the back, and a small key pocket at the front. The listing does not mention a liner.',
    whyItHelps: 'Light, quick-drying shorts with somewhere for a key and a phone, for a fraction of the price of brand-name pairs. Wear them over your own briefs or short tights.',
    caution: null,
    priceBandInr: 'under-500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8817443/run-100-men-running-shorts-lightweight-quick-dry-2-pockets-black' }],
    related: [HEAT],
    sources: [{ url: 'https://www.decathlon.in/p/8817443/run-100-men-running-shorts-lightweight-quick-dry-2-pockets-black', covers: 'fabric, weight, inside leg, pockets, price' }],
  },
  {
    slug: 'kiprun-run-500-comfort-2-in-1-shorts',
    name: 'Run 500 Comfort 2-in-1 Men’s Running Shorts',
    brand: 'Kiprun',
    category: 'shorts',
    description:
      'Loose outer shorts over built-in inner tights, with a silicone grip at the hem, a secure phone pocket at the back, a pocket on the thigh, and a key pocket with a clip. About 148 g in size M.',
    whyItHelps:
      'The inner tights stop your thighs rubbing together, the most common chafe on long, sweaty runs, and the thigh pocket keeps a gel where you can reach it.',
    caution: null,
    priceBandInr: '1500-3000',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8960456/men-s-2-in-1-running-shorts-kiprun-run-500-comfort-dark-grey' }],
    related: [RITUALS],
    sources: [{ url: 'https://www.decathlon.in/p/8960456/men-s-2-in-1-running-shorts-kiprun-run-500-comfort-dark-grey', covers: 'inner tights, silicone hem, pockets, weight, sizes, price' }],
  },
  {
    slug: 'kiprun-run-500-fine-crew-socks',
    name: 'Run 500 Fine Crew Running Socks, Pack of 2',
    brand: 'Kiprun',
    category: 'socks',
    description:
      'Thin socks of 94% polyamide and 6% elastane with a ventilated panel over the instep and the toe seam moved under the toes, so it does not press on them. They come up just above the ankle and have little cushioning.',
    whyItHelps:
      'Cotton socks hold sweat, and wet skin blisters. Thin synthetic socks dry faster, and the crew length keeps grit out and stops the shoe’s collar rubbing your ankle.',
    caution: null,
    priceBandInr: 'under-500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8810970/running-socks-run500-fine-crew-length-pack-of-2-black' }],
    related: [RITUALS],
    sources: [{ url: 'https://www.decathlon.in/p/8810970/running-socks-run500-fine-crew-length-pack-of-2-black', covers: 'fabric, ventilation, toe seam, height, sizes, price' }],
  },
  {
    slug: 'kiprun-run-500-invisible-socks',
    name: 'Run 500 Thin Invisible Running Socks, Pack of 2',
    brand: 'Kiprun',
    category: 'socks',
    description: 'Thin low-cut socks of 96% polyamide and 4% elastane with a ventilated panel over the instep, two pairs to a pack.',
    whyItHelps:
      'For runners who like a barely-there sock on hot days. Check that your shoe’s heel collar does not rub bare skin; if it does, a crew sock is the better choice.',
    caution: null,
    priceBandInr: 'under-500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8810965/pack-of-2-running-socks-thin-invisible-run-500-smoked-black' }],
    related: [RITUALS],
    sources: [{ url: 'https://www.decathlon.in/p/8810965/pack-of-2-running-socks-thin-invisible-run-500-smoked-black', covers: 'fabric, ventilation, sizes, price' }],
  },
  {
    slug: 'kiprun-adjustable-running-cap',
    name: 'Adjustable Running Cap V2',
    brand: 'Kiprun',
    category: 'caps-visors',
    description:
      'A light cap of about 48 g with a 7 cm curved peak, wicking mesh inside, mesh side panels, and a rip-tab strap for heads of about 56 to 62 cm.',
    whyItHelps:
      'A cap keeps the sun off your face and eyes once it climbs after sunrise, and keeps rain out of your eyes in the monsoon. The mesh panels let heat out, which a cotton cap does not.',
    caution: null,
    priceBandInr: 'under-500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8871357/unisex-adjustable-running-cap-smoked-black' }],
    related: [HEAT],
    sources: [{ url: 'https://www.decathlon.in/p/8871357/unisex-adjustable-running-cap-smoked-black', covers: 'weight, peak, mesh, strap and head sizes, price' }],
  },
  {
    slug: 'kiprun-running-visor-v2',
    name: 'Running Visor V2',
    brand: 'Kiprun',
    category: 'caps-visors',
    description: 'A visor of about 55 g in a quick-drying fabric, with a 7 cm peak and an adjustable elastic band for heads of about 50 to 62 cm.',
    whyItHelps:
      'Shades your eyes like a cap but leaves the top of your head open, so heat escapes. A good choice on humid mornings when a full cap feels hot; put sunscreen on your parting if the sun is up.',
    caution: null,
    priceBandInr: 'under-500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8841153/adult-running-visor-kiprun-v2-light-blue' }],
    related: [HEAT],
    sources: [{ url: 'https://www.decathlon.in/p/8841153/adult-running-visor-kiprun-v2-light-blue', covers: 'weight, peak, band and head sizes, fabric, price' }],
  },
  {
    slug: 'kiprun-running-headband-v2',
    name: 'Running Headband V2',
    brand: 'Kiprun',
    category: 'headbands',
    description: 'A 7 cm wide stretch band of polyester and elastane with bonded edges, about 20 g, in one size for heads of about 54 to 59 cm. Hand wash only.',
    whyItHelps:
      'On humid mornings sweat runs into your eyes long before your legs tire. A headband catches it, keeps hair off your face, and fits under a cap. Rinse it after every run, because salt builds up quickly.',
    caution: null,
    priceBandInr: 'under-500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8871353/unisex-sweat-proof-running-headband-black' }],
    related: [HEAT],
    sources: [
      { url: 'https://www.decathlon.in/p/8871353/unisex-sweat-proof-running-headband-black', covers: 'fabric, width, weight, head sizes, care, price' },
      { url: 'https://www.decathlon.in/p/8945465/men-s-and-women-s-running-headband-v2-kiprun-yellow', covers: 'same product in yellow; confirms V2 name and specs' },
    ],
  },
  {
    slug: 'puma-training-essentials-headband',
    name: 'Training Essentials Sweat-Absorbent Headband',
    brand: 'Puma',
    category: 'headbands',
    description: 'A one-size terry towelling headband with an embroidered logo, made in India.',
    whyItHelps:
      'Towelling soaks up more sweat than a thin band, which helps heavy sweaters on short, hot runs and track sessions. It gets heavy once soaked, so a thin band suits long runs better.',
    caution: null,
    priceBandInr: '500-1500',
    buyLinks: [{ retailer: 'Puma', url: 'https://in.puma.com/in/en/pd/training-essentials-sweat-absorbent-headband/027216' }],
    related: [HEAT],
    sources: [{ url: 'https://in.puma.com/in/en/pd/training-essentials-sweat-absorbent-headband/027216', covers: 'terry material, one size, made in India, price' }],
  },
  {
    slug: 'neutrogena-ultra-sheer-spf-50',
    name: 'Ultra Sheer Dry-Touch Sunscreen SPF 50+ PA++++',
    brand: 'Neutrogena',
    category: 'sunscreen',
    description:
      'A light, non-greasy lotion with SPF 50+ and PA++++ protection against UVB and UVA, which Neutrogena describes as water and sweat resistant. Sold in 30 g and 80 g tubes.',
    whyItHelps:
      'Runs that start before sunrise often finish in full sun, and sweat washes ordinary sunscreen off. A sweat-resistant SPF 50 on your face, neck, ears, arms, and the backs of your legs protects the skin you expose for hours every week.',
    caution: null,
    priceBandInr: '500-1500',
    buyLinks: [{ retailer: 'Nykaa', url: 'https://www.nykaa.com/neutrogena-ultrasheer-dry-touch-sunblock-spf-50/p/5997' }],
    related: [HEAT, RITUALS],
    sources: [
      { url: 'https://www.neutrogena.in/sun/ultra-sheer-sunscreen', covers: 'water and sweat resistant, SPF 50+ PA++++, sizes' },
      { url: 'https://www.nykaa.com/neutrogena-ultrasheer-dry-touch-sunblock-spf-50/p/5997', covers: 'sizes, SPF and PA, seller, price for 80 g' },
    ],
  },
  {
    slug: 'elemnt-zinc-sunscreen',
    name: 'Zinc Sunscreen, White, 50 g',
    brand: 'Elemnt Sports Science',
    category: 'sunscreen',
    description:
      'A zinc-based mineral sunscreen made in India, SPF 50, sold for cricketers and described as water and sweat resistant. It leaves a visible white layer.',
    whyItHelps:
      'Thick mineral sunscreen stays put on the places that burn first on long runs: your nose, cheekbones, ears, and the back of your neck. Use it there and a lighter sunscreen everywhere else.',
    caution: null,
    priceBandInr: '500-1500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/1000002900/elemnt-white-zinc-sunscreen-50gm' }],
    related: [HEAT, RITUALS],
    sources: [{ url: 'https://www.decathlon.in/p/1000002900/elemnt-white-zinc-sunscreen-50gm', covers: 'SPF 50, zinc, water and sweat resistant, white layer, made in India, sold by Elemnt on Decathlon, price' }],
  },
  {
    slug: 'pee-safe-anti-chafing',
    name: 'Anti Chafing Stick, 75 g',
    brand: 'Pee Safe',
    category: 'anti-chafing',
    description: 'An anti-chafing balm made in India, 75 g, meant for the inner thighs, underarms, and other places that rub.',
    whyItHelps:
      'Sweat, salt, and fabric rubbing for an hour or more cause chafing on the inner thighs, underarms, chest, and under straps and waistbands. A thin layer before the run on the places that have chafed before prevents most of it; plain petroleum jelly does the same job for less. Wash it off after the run.',
    caution: 'Do not put it on broken or raw skin; let chafed skin heal first, and stop using it if it stings or a rash appears.',
    priceBandInr: 'under-500',
    buyLinks: [
      { retailer: 'Nykaa', url: 'https://www.nykaa.com/pee-safe-anti-chafing-cream-for-blisters-rashes-and-odour/p/1285483' },
      { retailer: 'Flipkart', url: 'https://www.flipkart.com/pee-safe-anti-chafing-cream-for-blisters-rashes-odour/p/itmd796a39b8c3ec' },
    ],
    related: [RITUALS],
    sources: [
      { url: 'https://www.nykaa.com/pee-safe-anti-chafing-cream-for-blisters-rashes-and-odour/p/1285483', covers: 'stick, 75 g, where to apply, seller, price' },
      { url: 'https://www.flipkart.com/pee-safe-anti-chafing-cream-for-blisters-rashes-odour/p/itmd796a39b8c3ec', covers: 'made in India, where to apply, price' },
    ],
  },
  {
    slug: 'decathlon-ankle-support-100',
    name: 'Ankle Support 100',
    brand: 'Decathlon',
    category: 'ankle-supports',
    description:
      'A compressive knitted sleeve that fits either ankle and goes under a sock and shoe. Four sizes, chosen by measuring around the leg 5 cm above the ankle bone.',
    whyItHelps:
      'Some runners like the snug feel and the sense of where their ankle is that a light sleeve gives, especially on uneven paths once an old roll has fully settled. It is light support for easy running, not a brace.',
    caution:
      'A sleeve does not treat an injury or prevent a serious sprain. If your ankle is swollen, bruised, painful to walk on, or keeps giving way, stop running and see a physiotherapist or doctor before you use any support. If you are coming back from an ankle injury, check with your coach or physio whether a support suits you and for how long, alongside strength and balance work.',
    priceBandInr: 'under-500',
    buyLinks: [{ retailer: 'Decathlon', url: 'https://www.decathlon.in/p/8938989/right-or-left-ankle-support-100-black' }],
    related: [INJURIES],
    sources: [{ url: 'https://www.decathlon.in/p/8938989/right-or-left-ankle-support-100-black', covers: 'knitted sleeve, either foot, fabric, sizes and how to measure, low-intensity use, price' }],
  },
  {
    slug: 'tynor-ankle-support-neo',
    name: 'Ankle Support (Neo)',
    brand: 'Tynor',
    category: 'ankle-supports',
    description:
      'A neoprene ankle support that wraps around rather than pulling over the foot, with an open heel and toe, and a perforated section for air. One universal size for ankles of about 18 to 30 cm; hand wash only. Listings differ on whether you get one or a pair, so check before you order.',
    whyItHelps:
      'Firmer and warmer than a knitted sleeve, and easy to put on and take off. Useful for comfort during a gradual return to running when your physio has suggested a support.',
    caution:
      'A support does not treat an injury. If your ankle is swollen, bruised, painful to walk on, or keeps giving way, stop running and see a physiotherapist or doctor first, and check with your coach or physio how long to wear it. Neoprene holds heat and sweat, so take it off if your skin gets sore or itchy.',
    priceBandInr: 'under-500',
    buyLinks: [
      { retailer: 'PharmEasy', url: 'https://pharmeasy.in/health-care/products/tynor-ankle-support-neo-black-green-universal-1-unit-4123322' },
      { retailer: 'Apollo Pharmacy', url: 'https://www.apollopharmacy.in/otc/ankle-support-neo-uni-tynor' },
    ],
    related: [INJURIES],
    sources: [
      { url: 'https://pharmeasy.in/health-care/products/tynor-ankle-support-neo-black-green-universal-1-unit-4123322', covers: 'neoprene, wrap-around, open heel and toe, perforations, universal 18 to 30 cm, one unit, price' },
      { url: 'https://www.apollopharmacy.in/otc/ankle-support-neo-uni-tynor', covers: 'neoprene fabric, hand wash below 30 °C, listed as one pair, price' },
    ],
  },
  {
    slug: 'shoegr-sports-shoe-cleaning-kit',
    name: 'Instant Pro Sports Shoe Cleaning Kit',
    brand: 'SHOEGR',
    category: 'shoe-care',
    description: 'A kit of 150 ml cleaning foam, a brush, and a microfibre towel, made for mesh, knit, canvas, and nubuck uppers.',
    whyItHelps:
      'Monsoon mud and red dust work into mesh uppers and wear them out faster. Brushing off dried mud and cleaning by hand is kinder to the foam and glue than a washing machine. Let shoes dry in the shade for a few hours, never in direct sun or on a heater.',
    caution: null,
    priceBandInr: 'under-500',
    buyLinks: [{ retailer: 'Flipkart', url: 'https://www.flipkart.com/shoegr-instant-pro-sports-shoe-cleaning-kit-ideal-nubuck-canvas-knit-mesh-care/p/itmdc2d4ecd93b49' }],
    related: [SHOE_CARE, RITUALS],
    sources: [{ url: 'https://www.flipkart.com/shoegr-instant-pro-sports-shoe-cleaning-kit-ideal-nubuck-canvas-knit-mesh-care/p/itmdc2d4ecd93b49', covers: 'kit contents, materials, seller SHOEGR, price' }],
  },
  {
    slug: 'shoegr-charcoal-shoe-freshener',
    name: 'Charcoal Shoe Freshener',
    brand: 'SHOEGR',
    category: 'shoe-care',
    description: 'Bamboo charcoal pouches that sit in your shoes between runs to take up moisture and smell. SHOEGR says they last about a year if you put them in the sun once a month.',
    whyItHelps:
      'Shoes that stay damp between runs start to smell, and in humid weather they stay damp longer. After a wet run, take the insoles out and stuff the shoes with newspaper, then leave a pouch in each once the worst of the water is gone.',
    caution: null,
    priceBandInr: 'under-500',
    buyLinks: [{ retailer: 'Flipkart', url: 'https://www.flipkart.com/shoegr-charcoal-freshener-shoes-sneakers-shoe-deodoriser-device/p/itm0d9d5306e2138' }],
    related: [SHOE_CARE, RITUALS],
    sources: [{ url: 'https://www.flipkart.com/shoegr-charcoal-freshener-shoes-sneakers-shoe-deodoriser-device/p/itm0d9d5306e2138', covers: 'bamboo charcoal, reusable 12 months, monthly sun recharge, seller SHOEGR, price' }],
  },
]
