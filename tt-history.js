TopTen.addPack({ theme: { id: 'history', label: 'History', icon: '🏛️' }, questions: [
  { id: 'his-001', sub: 'US Presidents', diff: 'medium', q: 'Name the first ten Presidents of the United States, in order of taking office.',
    a: [['George Washington', 'Washington'], ['John Adams'], ['Thomas Jefferson', 'Jefferson'], ['James Madison', 'Madison'], ['James Monroe', 'Monroe'], ['John Quincy Adams'], ['Andrew Jackson', 'Jackson'], ['Martin Van Buren', 'Van Buren'], ['William Henry Harrison', 'William Harrison', 'Harrison'], ['John Tyler', 'Tyler']],
    src: 'White House / US National Archives list of presidents', date: 'Fixed list', note: 'Presidents 1 to 10 (1789 to 1845).' },
  { id: 'his-002', sub: 'British Monarchs', diff: 'hard', q: 'Name the first ten monarchs of England after the Norman Conquest of 1066, in order of reign (counting Stephen, not Matilda).',
    a: [['William I', 'William the Conqueror', 'William 1'], ['William II', 'William Rufus', 'William 2'], ['Henry I', 'Henry 1'], ['Stephen', 'King Stephen'], ['Henry II', 'Henry 2'], ['Richard I', 'Richard the Lionheart', 'Richard 1', 'Richard Lionheart'], ['John', 'King John'], ['Henry III', 'Henry 3'], ['Edward I', 'Edward 1', 'Edward Longshanks'], ['Edward II', 'Edward 2']],
    src: 'Royal.uk: the Norman and Plantagenet kings', date: 'Fixed list', note: 'Reigns from 1066 to 1327. Matilda was never crowned, so she is excluded.' },
  { id: 'his-003', sub: 'British Politics', diff: 'easy', q: 'Name the ten UK Prime Ministers from Margaret Thatcher (1979) to Sir Keir Starmer (appointed 2024), in order.',
    a: [['Margaret Thatcher', 'Thatcher'], ['John Major', 'Major'], ['Tony Blair', 'Blair'], ['Gordon Brown', 'Brown'], ['David Cameron', 'Cameron'], ['Theresa May', 'May'], ['Boris Johnson', 'Johnson'], ['Liz Truss', 'Truss'], ['Rishi Sunak', 'Sunak'], ['Keir Starmer', 'Starmer', 'Sir Keir Starmer']],
    src: 'GOV.UK: past Prime Ministers', date: 'Fixed list (1979 to 2024)', note: 'Exactly ten people held the office in that span.' },
  { id: 'his-004', sub: 'Ancient Rome', diff: 'hard', q: 'Name the first ten Roman emperors, in order, starting with Augustus (27 BC).',
    a: ['Augustus', 'Tiberius', ['Caligula', 'Gaius'], 'Claudius', 'Nero', 'Galba', 'Otho', 'Vitellius', 'Vespasian', 'Titus'],
    src: 'Britannica: list of Roman emperors', date: 'Fixed list', note: 'Includes the Year of the Four Emperors (Galba, Otho, Vitellius, Vespasian).' },

  { id: 'his-005', sub: 'US History', diff: 'hard', q: 'Name the first ten US states to ratify the Constitution, in order (1787 to 1788).',
    a: ['Delaware', 'Pennsylvania', 'New Jersey', 'Georgia', 'Connecticut', 'Massachusetts', 'Maryland', 'South Carolina', 'New Hampshire', 'Virginia'],
    src: 'US National Archives: Constitution ratification timeline', date: 'Fixed list', note: 'Delaware was first on 7 December 1787; Virginia was tenth on 25 June 1788.' }
] });
