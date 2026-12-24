// src/catalog/synonyms.ts

// Lo que la gente escribe → cómo puede figurar en el nombre del producto.
// Todo en minúsculas y sin acentos, como search_text() en la base. Los nombres
// van recortados para que sirvan también las abreviaturas del SEPA: "desod"
// encuentra "Desodorante" y "DESOD REXONA".
export const SYNONYMS: [typed: RegExp, names: string[]][] = [
  // Perfumería
  [/desodorantes?|antitranspirantes?/, ['desod', 'antitransp', 'antitrasp']],
  [/s?ch?amp(oo?|u)s?|shamp(oo?|u)s?/, ['shamp', 'champu', 'shmp']],
  [
    /(crema|pasta)s? (dental(es)?|de dientes|dentifrica)|dentifricos?/,
    ['crema dental', 'pasta dental', 'dentifric', 'cr dental', 'crema dent'],
  ],
  [
    /maquinas? de afeitar|maquinitas?( de afeitar)?|rasuradoras?|prestobarbas?/,
    ['afeitar', 'maquinita', 'afeitadora', 'prestobarba'],
  ],
  [
    /toall(it)?as? (femeninas?|higienicas?)/,
    [
      'toallas femenina',
      'toallitas femenina',
      'toalla femenina',
      'toallas hig',
    ],
  ],
  [/preservativos?|profilacticos?|condon(es)?/, ['preserv', 'profilactic']],
  [
    /(protector|pantalla|bloqueador|crema) solar(es)?/,
    ['protector solar', 'pantalla solar', 'bloqueador solar', 'prot solar'],
  ],
  [/curitas?|banditas?|apositos?/, ['curita', 'aposito', 'bandita']],
  [/hisopos?|cotonetes?/, ['hisopo', 'cotonete']],
  [/pa(n|ni)al(es)?/, ['panal']],
  // Almacén y bebidas
  [/galletas?|galletitas?/, ['gallet', 'gall ']],
  [/coca ?colas?/, ['coca cola', 'coca-cola', 'cocacola']],
  [/seven ?up|7 ?up/, ['7up', '7 up', 'seven up']],
  [/yogh?urt?s?/, ['yog']],
  [
    /pan (lactante|lactal|de molde|blanco)/,
    ['lactal', 'pan de molde', 'pan blanco'],
  ],
  [/quesos? (untables?|crema)/, ['queso untable', 'queso crema', 'untable']],
  [/pochoclos?|pop ?corn|palomitas?/, ['pochoclo', 'popcorn', 'pop corn']],
  [/chocolatada|chocolatadas|cacao en polvo/, ['chocolatada', 'cacao']],
  [/sopas? instantaneas?/, ['sopa inst', 'quick', 'cup a soup']],
  // Limpieza y mascotas
  [/lavandinas?|lejias?|cloros?/, ['lavandina', 'lav ']],
  [
    /jabon para (la )?ropa/,
    ['jabon liquido', 'jabon en polvo', 'para la ropa', 'para ropa'],
  ],
  [/trapos? de piso/, ['trapo de piso', 'trapo piso', 'trapo']],
  [
    /(comida|alimento)s? (de |para )?(perros?|canes)/,
    ['para perro', 'perros', 'perro', 'dog'],
  ],
  [
    /(comida|alimento)s? (de |para )?gatos?/,
    ['para gato', 'gatos', 'gato', 'cat '],
  ],
  // Tecnología y hogar
  [
    /smart ?tvs?|tvs?|televis(or(es)?|ion(es)?)|teles?/,
    ['televisor', 'smart tv', ' tv ', 'led tv', 'tv led'],
  ],
  [
    /compus?|computadoras?|notebooks?|laptops?|portatiles?/,
    ['notebook', 'computadora', 'laptop', 'macbook'],
  ],
  [
    /celu(s|lar(es)?)?|smartphones?|telefonos? celular(es)?/,
    ['celular', 'smartphone', 'iphone', 'galaxy'],
  ],
  [
    /heladeras?|refrigerador(es)?|neveras?/,
    ['heladera', 'refrigerador', 'hel '],
  ],
  [/lavarr?opas?|lavadoras?/, ['lavarrop', 'lavasecarrop', 'lavarop']],
  [
    /aires? acondicionados?|splits?|aire split/,
    ['aire acond', 'aire split', 'split'],
  ],
  [
    /lamparitas?|bombitas?|bombillas? de luz|focos? led/,
    ['lampara', 'lamparita', 'lamp '],
  ],
  [/auris|auriculares?/, ['auricular', 'auri ']],
  [
    /airfryers?|air fryers?|freidoras? de aire/,
    ['air fryer', 'airfryer', 'freidora'],
  ],
];
