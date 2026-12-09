// The menu: the five drinks Ella makes and showcases. Each drink names its glass, its layers
// (bottom → top, as fractions of the glass's volume), the art on top, the brewing process, the facts
// shown on the showcase card and the lines Ella says while she presents it.
//
// Layers stack in list order whatever order they are poured in, so pouring milk first and the shot
// second (latte) leaves the espresso as a band between milk and foam, as it does in a real glass.

export const DRINKS = {
  espresso: {
    name: 'Double Espresso',
    short: 'Espresso',
    vessel: 'demi',
    layers: [
      { id: 'esp', name: 'Espresso', frac: 0.62, color: '#2a1307' },
      { id: 'crema', name: 'Crema', frac: 0.14, color: '#b9783f' },
    ],
    top: 'crema',
    process: ['cup', 'grind', 'shot', 'serve'],
    shot: [['esp', 1], ['crema', 1]],
    facts: { size: '60 ml', ratio: '18 g in → 36 g out (1 : 2)', caffeine: '≈ 125 mg', milk: 'None', brew: '9 bar · 93 °C · 27 s', glass: 'Glass demitasse' },
    blurb: 'Two shots, nothing else: the base of every drink on the menu.',
    lines: [
      'This is a double espresso. Eighteen grams of coffee, nine bars of pressure, about twenty-seven seconds.',
      'See that golden layer on top? That is the crema: oils and tiny bubbles. Sip it while it is fresh!',
    ],
    tip: 'Stir the crema in before your first sip for a rounder taste.',
  },
  americano: {
    name: 'Americano',
    short: 'Americano',
    vessel: 'mug',
    layers: [
      { id: 'body', name: 'Espresso + hot water', frac: 0.8, color: '#3a1a0a' },
      { id: 'crema', name: 'Light crema', frac: 0.035, color: '#9a5f30' },
    ],
    top: 'crema-light',
    process: ['cup', 'grind', 'shot', 'water', 'serve'],
    shot: [['body', 0.3], ['crema', 1]],
    pour: [['body', 1]],
    tool: 'kettle',
    facts: { size: '240 ml', ratio: '2 shots + 180 ml water', caffeine: '≈ 125 mg', milk: 'None', brew: 'Water at 90 °C', glass: 'Glass mug' },
    blurb: 'A double shot stretched with hot water: long, clean and smooth.',
    lines: [
      'An Americano: the same double shot, opened up with hot water.',
      'Same caffeine as the espresso, just a longer, gentler cup. Perfect for slow mornings.',
    ],
    tip: 'Ask for it "long black" style and I pour the shot over the water to keep more crema.',
  },
  cappuccino: {
    name: 'Cappuccino',
    short: 'Cappuccino',
    vessel: 'cappa',
    layers: [
      { id: 'esp', name: 'Espresso', frac: 0.26, color: '#2a1307' },
      { id: 'milk', name: 'Steamed milk', frac: 0.3, color: '#b78a60' },
      { id: 'foam', name: 'Thick milk foam', frac: 0.36, color: '#f2ebe1' },
    ],
    top: 'heart',
    process: ['cup', 'grind', 'shot', 'steam', 'pour', 'serve'],
    shot: [['esp', 1]],
    pour: [['milk', 1], ['foam', 1]],
    tool: 'pitcher',
    foamy: 1,
    facts: { size: '180 ml', ratio: '⅓ espresso · ⅓ milk · ⅓ foam', caffeine: '≈ 125 mg', milk: 'Airy foam, 65 °C', brew: 'Double shot', glass: 'Tulip cup' },
    blurb: 'Equal thirds of espresso, steamed milk and a tall cap of foam.',
    lines: [
      'Here is a cappuccino: one third espresso, one third steamed milk, one third velvety foam.',
      'I stretch the milk longer to get that thick, airy cap, and finish with a heart. Just for you.',
    ],
    tip: 'Best in the morning, and best drunk within five minutes while the foam is tall.',
  },
  latte: {
    name: 'Latte',
    short: 'Latte',
    vessel: 'tall',
    layers: [
      { id: 'milk', name: 'Steamed milk', frac: 0.58, color: '#eee2cf' },
      { id: 'esp', name: 'Espresso', frac: 0.17, color: '#6a3a1c' },
      { id: 'foam', name: 'Microfoam', frac: 0.13, color: '#f6f1e8' },
    ],
    top: 'dot',
    process: ['cup', 'steam', 'pour', 'grind', 'shot', 'serve'],
    shot: [['esp', 1]],
    pour: [['milk', 1], ['foam', 1]],
    tool: 'pitcher',
    foamy: 0.45,
    facts: { size: '300 ml', ratio: '1 part espresso · 4 parts milk', caffeine: '≈ 125 mg', milk: 'Silky, 60 °C', brew: 'Shot poured last', glass: 'Tall glass' },
    blurb: 'Lots of silky milk with the shot poured through it, so it layers in the glass.',
    lines: [
      'And this is a latte, poured layered. Milk first, then I pull the shot right through it.',
      'Espresso is lighter than the hot milk, so it floats as that caramel band in the middle. Pretty, right?',
    ],
    tip: 'Give it a stir to blend the layers, or sip through them for three different tastes.',
  },
  flatwhite: {
    name: 'Flat White',
    short: 'Flat White',
    vessel: 'tumbler',
    layers: [
      { id: 'esp', name: 'Ristretto × 2', frac: 0.22, color: '#2a1307' },
      { id: 'milk', name: 'Silky microfoam milk', frac: 0.62, color: '#c39568' },
      { id: 'foam', name: 'Thin microfoam', frac: 0.05, color: '#efe3d0' },
    ],
    top: 'rosetta',
    process: ['cup', 'grind', 'shot', 'steam', 'pour', 'serve'],
    shot: [['esp', 1]],
    pour: [['milk', 1], ['foam', 1]],
    tool: 'pitcher',
    foamy: 0.2,
    facts: { size: '160 ml', ratio: '2 ristretto + 110 ml milk', caffeine: '≈ 130 mg', milk: 'Velvet microfoam, 60 °C', brew: 'Short, sweet shots', glass: 'Glass tumbler' },
    blurb: 'Two short ristretto shots and velvety microfoam: strong, smooth, small.',
    lines: [
      'Finally, the flat white. Two ristretto shots, shorter and sweeter, with velvety microfoam.',
      'Less foam than a cappuccino, more coffee taste than a latte. My personal favourite. Shh!',
    ],
    tip: 'The thin foam lets the rosetta stay sharp: that is how you know the milk was textured right.',
  },
};

export const DRINK_IDS = Object.keys(DRINKS);
