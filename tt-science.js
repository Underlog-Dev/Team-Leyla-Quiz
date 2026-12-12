TopTen.addPack({ theme: { id: 'science', label: 'Science', icon: '🔬' }, questions: [
  { id: 'sci-001', sub: 'Chemistry', diff: 'easy', q: 'Name the first ten elements of the periodic table, in order of atomic number.',
    a: ['Hydrogen', 'Helium', 'Lithium', 'Beryllium', 'Boron', 'Carbon', 'Nitrogen', 'Oxygen', 'Fluorine', 'Neon'],
    src: 'IUPAC periodic table', date: 'Fixed list', note: 'Atomic numbers 1 to 10.' },
  { id: 'sci-002', sub: 'Chemistry', diff: 'medium', q: 'Name the elements with atomic numbers 11 to 20, in order.',
    a: ['Sodium', 'Magnesium', ['Aluminium', 'Aluminum'], 'Silicon', 'Phosphorus', ['Sulfur', 'Sulphur'], 'Chlorine', 'Argon', 'Potassium', 'Calcium'],
    src: 'IUPAC periodic table', date: 'Fixed list', note: 'Atomic numbers 11 to 20.' },
  { id: 'sci-003', sub: 'Geology', diff: 'medium', q: 'Name the ten minerals of the Mohs hardness scale, from softest (1) to hardest (10).',
    a: ['Talc', ['Gypsum'], 'Calcite', 'Fluorite', 'Apatite', ['Orthoclase', 'Orthoclase feldspar', 'Feldspar'], 'Quartz', 'Topaz', 'Corundum', 'Diamond'],
    src: 'Britannica: Mohs hardness scale', date: 'Fixed list', note: 'The standard reference minerals, hardness 1 to 10.' },
  { id: 'sci-004', sub: 'Units', diff: 'hard', q: 'Name the ten SI prefixes for powers of 1,000 above one, from kilo (10^3) up to the largest (10^30).',
    a: ['Kilo', 'Mega', 'Giga', 'Tera', 'Peta', 'Exa', 'Zetta', 'Yotta', 'Ronna', 'Quetta'],
    src: 'BIPM SI Brochure (2022 additions: ronna and quetta)', date: 'As adopted November 2022', note: 'Hecto and deca are not powers of 1,000 so are not included.' },

  { id: 'sci-005', sub: 'Maths', diff: 'easy', q: 'Name the first ten prime numbers, in order.',
    a: [['2', 'two'], ['3', 'three'], ['5', 'five'], ['7', 'seven'], ['11', 'eleven'], ['13', 'thirteen'], ['17', 'seventeen'], ['19', 'nineteen'], ['23', 'twenty three', 'twenty-three'], ['29', 'twenty nine', 'twenty-nine']],
    src: 'Standard mathematics: prime numbers (OEIS A000040)', date: 'Fixed list', note: 'Numbers may be typed as digits or words.' }
] });
