// Curated map for "Millat-e-Islamiyah" (Millat_e_Islamiyah_Malayalam.docx): which section of the site each part of the file
// belongs to. All Malayalam text comes from the file itself; the English names here are only labels for the CMS and for URLs.
// Paragraph numbers (`at`) are positions in the Word file; the importer checks that the quoted words really stand there.

export type YearsTuple = [number | null, number | null, number | null, number | null]; // start/end Hijri, start/end Gregorian

export const ERAS = [
  { slug: "pre-islamic-arabia", en: "Before Islam", mlChapter: 2, chapters: [1, 2], years: null },
  { slug: "prophetic-era", en: "The Final Prophet", ml: "അന്ത്യപ്രവാചകൻ", chapters: [3, 4, 5], years: [null, 11, 571, 632] },
  { slug: "rashidun", en: "The Rashidun Caliphate", ml: "ഖിലാഫത്തെ റാശിദ", chapters: [6, 7], years: [11, 40, 632, 660] },
  { slug: "umayyad", en: "The Umayyad Caliphate", ml: "ഖിലാഫത്തെ ബനീ ഉമയ്യ", chapters: [8, 9], years: [41, 132, 661, 750] },
  { slug: "abbasid", en: "The Abbasid Caliphate", ml: "ഖിലാഫത്തെ അബ്ബാസിയ്യ", chapters: [10, 11, 12, 13, 14, 15, 16, 17, 22, 23], years: [132, 656, 750, 1258] },
  { slug: "andalus", en: "Andalus", ml: "അന്തലുസ്", chapters: [18, 19, 20, 21], years: [92, 898, 711, 1492] },
] as { slug: string; en: string; ml?: string; mlChapter?: number; chapters: number[]; years: YearsTuple | null }[];

/** Chapter → English name, years as stated in the file, and the paragraphs that state them. */
export const CHAPTERS: { en: string; years: YearsTuple | null; from: string }[] = [
  { en: "The Message of God", years: null, from: "no year in the file" },
  { en: "Before the Coming of Islam", years: null, from: "no year in the file" },
  { en: "The Final Prophet: Life in Makkah", years: [null, 1, 571, 622], from: "235, 246" },
  { en: "The Final Prophet: Life in Madinah", years: [1, 11, 622, 632], from: "246, 258" },
  { en: "Madinah: State and Society", years: [1, 11, 622, 632], from: "246, 258" },
  { en: "The End of the Empires of Caesar and Khosrow", years: [11, 40, 632, 660], from: "465-468" },
  { en: "The Rashidun Caliphate: A Welfare State", years: [11, 40, 632, 660], from: "465-468" },
  { en: "Conquests in East and West", years: [41, 132, 661, 750], from: "765" },
  { en: "Under Monarchy", years: [41, 132, 661, 750], from: "765" },
  { en: "The Rise of Baghdad 1", years: [132, 333, 750, 944], from: "905-926" },
  { en: "The Rise of Baghdad 2", years: [132, 656, 750, 1258], from: "903" },
  { en: "The World of Knowledge and Literature", years: [132, 656, 750, 1258], from: "903" },
  { en: "The Beads of the Rosary Scatter", years: [261, 567, 874, 1171], from: "1148, 1171" },
  { en: "The Empire of Ghazni", years: [366, 582, 976, 1186], from: "1223" },
  { en: "The Seljuk Turks", years: [429, 552, 1037, 1157], from: "1331" },
  { en: "The Pathans in Action", years: [552, 602, 1157, 1206], from: "1381-1383" },
  { en: "The Struggle Between Crescent and Cross", years: [492, 648, 1097, 1250], from: "1400, 1402, 1483" },
  { en: "Bride of Cities: Cordoba", years: [138, 422, 756, 1030], from: "1570" },
  { en: "The Berbers Become the Shield of Islam", years: [453, 667, 1061, 1269], from: "1648, 1652" },
  { en: "The Tragedy of Andalus", years: [636, 898, 1238, 1492], from: "1665" },
  { en: "The Teachers of Europe", years: [92, 898, 711, 1492], from: "779, 1677" },
  { en: "The Flood of Fire and Blood", years: [551, 656, 1156, 1258], from: "1785, 1791" },
  { en: "The End of the First Phase of Muslim Ascendancy", years: [1, 656, 622, 1258], from: "1810" },
];

// One line per sub-heading, in the order of the file:
//   A = article · P = person · E = event · L = place · D = dynasty / ruler list · C = chronology list · R = reading list
// After A, "@slug,…" names people the article is about.
export const SUBHEADINGS: string[] = [
`A The Creator of the Universe
A Tawhid the First Belief of Mankind
A The Messengers and Their Teachings
A The Quran Confirms the Other Messengers`,
`A The Religions of the World
A Waiting for the Final Prophet
A Arabia Centre of Ancient Civilisations
A The Age of Jahiliyya
A Some Virtues of the Arabs`,
`E The Beginning of Prophethood
A The Opposition of the Quraysh @muhammad
A Umar Accepts Islam @umar
E The Boycott of Banu Hashim
E The Journey to Taif
A The Spread of Islam in Madinah
E The Hijra to Madinah`,
`A The Building of the Prophets Mosque
A The Bond of Brotherhood
A The Quraysh Attacks on Madinah
A Khalid Accepts Islam
A The Conspiracies Against Madinah
E The Conquest of Makkah
E The Farewell Hajj
E The Passing of the Prophet
A The Conduct of the Prophet @muhammad
A The Family of the Prophet @muhammad
A The Holy Quran
A The Sunnah of the Prophet @muhammad
C Main Events in the Life of the Prophet`,
`A The Islamic View of the Universe
A The Pillars of Islam
A The Sovereignty of Allah
A Human Brotherhood
A The Supremacy of Law
A Fundamental Rights
A Jihad in the Path of God
A Economic and Social Responsibility
A Moral Supervision
A The Reform of Slavery
A The Rights of Women
A Polygamy
A Revolutionary Changes in Arab Life
R Reading List Chapter 5`,
`P abu-bakr
A The Beginning of War with Iran and Rome @abu-bakr
A The Life of Siddiq @abu-bakr
A The Compilation of the Quran @abu-bakr
P umar
A The Conquest of Iraq and Iran @umar
A The Conquest of Syria and Egypt @umar
A Bayt al-Maqdis @umar
A The Reforms of Umar @umar
A The Welfare State @umar
A The Life and Justice of Umar @umar
P uthman
A The Navy @uthman
A The Standardisation of the Quran @uthman
A The Character of Uthman @uthman
E The Martyrdom of Uthman
P ali
E The Battle of the Camel
E The Battle of Siffin
A The Khawarij @ali
A The Rule and Justice of Ali @ali
P hasan-ibn-ali
C The Rashidun Caliphs`,
`A Caliphate Not Monarchy
A The Sovereignty of Allah in the Caliphate
A The System of Consultation
A The Supremacy of Law in the Caliphate
A Economic Justice
A The Spirit of Jihad in the Conquests
A Morality and Education
A Slaves and Dhimmis
A The Spread of Islam
A The Arab Revolution Becomes International
R Reading List Chapter 7`,
`P muawiya
A The Conquests of Uqba ibn Nafi
E The Founding of Kairouan
A The Civil War and the Tragedy of Karbala
P abdullah-ibn-zubayr
P abd-al-malik-ibn-marwan
L The Dome of the Rock
A The Mint and Arabic as Official Language @abd-al-malik-ibn-marwan
P al-walid-i
A The Buildings of Walids Time @al-walid-i
P hajjaj-ibn-yusuf
P sulayman-ibn-abd-al-malik
P umar-ibn-abd-al-aziz
A The Attempt to Restore the Caliphate @umar-ibn-abd-al-aziz
A The Reforms of Umar ibn Abd al-Aziz @umar-ibn-abd-al-aziz
P hisham-ibn-abd-al-malik
E The Battle of Tours
A The Fall of Banu Umayya
A The Shia of Ali
A The Abbasid Movement
E The Killing of Marwan`,
`A Features of the Umayyad Period
A The End of the Caliphate System
A Why Monarchy Took Root
A The Role of the Scholars
A Administration under the Umayyads
A Defence under the Umayyads
A Civil Progress under the Umayyads
A Social Life under the Umayyads
A Knowledge and Literature under the Umayyads
R Reading List Chapter 9
D The Umayyad Caliphate`,
`P as-saffah
E The Battle of Talas
P al-mansur
L Baghdad
A The Beginning of Translation @al-mansur
P al-mahdi
P harun-al-rashid
A The War with the Romans @harun-al-rashid
A The Barmakids @harun-al-rashid
A The Aghlabids
P al-mamun
A The Khalq al-Quran Controversy @al-mamun
P al-mutasim
P al-mutawakkil
A The Decline of Banu Abbas
P al-mutadid
D The Abbasid Caliphate`,
`A Features of the Abbasid Period
A The Shuubiyya Movement and Racial Prejudice
A Society under the Abbasids
A Famous Women
A State Administration under the Abbasids
A The Military System of the Abbasids
A Agriculture under the Abbasids
A Baghdad and the Main Cities
A Trade under the Abbasids
A Knowledge and Arts under the Abbasids
R Reading List Chapter 11`,
`A The Age of Intellectual Conquests
A The Religious Sciences
P abu-hanifa
P malik-ibn-anas
P al-shafii
P ahmad-ibn-hanbal
P al-bukhari
A The Six Authentic Collections
A History and Geography
P al-masudi
P abu-al-hasan-al-ashari
A The Philosophical Sciences
A Literature and Poetry under the Abbasids`,
`A The Samanids
A The Buwayhids
A The Hospital of Adud al-Dawla @adud-al-dawla-buwayhid
A Knowledge and Literature under the Buwayhids
A The Fatimid Empire
P nasir-khusraw
D The Samanid State
D Banu Buwayh
D The Fatimid Caliphate
R Reading List Chapter 13`,
`P sabuktigin-ghaznavid
A Muslims Enter Through the Khyber Pass @sabuktigin-ghaznavid
P mahmud-ghaznavid
A Justice and Fairness of Mahmud @mahmud-ghaznavid
A Knowledge and Literature under the Ghaznavids
D The Ghaznavid Empire
R Reading List Chapter 14`,
`P alp-arslan-seljuk
P malik-shah-seljuk
P nizam-al-mulk
A The Batini Movement
A The Seljuk Civil War
P sanjar-seljuk
A The Ghuzz Attack
A The Fall of the Seljuks
A The Seljuks of Rum
A Achievements of the Seljuks
P al-ghazali
P abd-al-qadir-al-jilani
A Omar Khayyam and Rumi
A Society under the Seljuks
D The Seljuk Empire
D Abbasid Caliphs under the Buwayhids and Seljuks
R Reading List Chapter 15`,
`A The Battles of Tarain @shihab-al-din-ghurid
D The Ghurid Empire
R Reading List Chapter 16`,
`P nur-al-din-zengi
P salah-al-din-ayyubid
A The Character of Salah al-Din @salah-al-din-ayyubid
A Public Welfare Works
P ibn-jubayr
D The Ayyubid Sultans
R Reading List Chapter 17`,
`P abd-al-rahman-al-dakhil
P hisham-i-of-andalus
P abd-al-rahman-ii-of-andalus
P abd-al-rahman-al-nasir
P al-hakam-ii-of-andalus
P al-mansur-of-andalus
A Civil Progress in Andalus
L Cordoba
D The Umayyads of Andalus`,
`P yusuf-ibn-tashufin
A The Almohad Caliphate
P abd-al-mumin
P yaqub-al-mansur
A The Life of Yaqub al-Mansur @yaqub-al-mansur
A Welfare Works of the Almohads
A The Fall of the Almohads
A Knowledge and Literature under the Almohads
L Marrakesh
L Fez
D The Almoravid Dynasty
D The Almohad Dynasty`,
`L The Alhambra Palace
E The Fall of Granada
P lisan-al-din-ibn-al-khatib
E The Expulsion of Muslims from Andalus
R Reading List Chapter 20`,
`A The Decline of Europe
A The City of Cordoba
A Libraries
A Paper Making
A Translation of Arabic Books into European Languages
A Industry and Handicrafts`,
`A The Khwarazm Shahi Empire
A The Clash with Genghis Khan @genghis-khan
A The Destruction of the Cities
A The Last Days of the Abbasid Caliphate
P al-mustansir
L The Mustansiriyya Madrasa
A The Last Days of Baghdad
A The Beginning of the Fall of the Islamic World
P ibn-al-jawzi
A Ibn al-Athir and Yaqut al-Hamawi
D The Khwarazm Shahs
D The Last Caliphs of Baghdad
R Reading List Chapter 22`,
`A Differences Between the Islamic World and Europe
R Reading List Chapter 23`,
];

/** Ruler lists by the paragraph of their heading. Names stand in the order of the list. Lists with the same `slug` are one dynasty. */
export const RULERS: { at: number; dynasty: string | null; en?: string; names: string }[] = [
  { at: 464, dynasty: null, names: "Abu Bakr|Umar|Uthman|Ali" },
  { at: 765, dynasty: "umayyad-caliphate", en: "Umayyad Caliphate", names: "Muawiya|Yazid I|Marwan I|Abd al-Malik ibn Marwan|Al-Walid I|Sulayman ibn Abd al-Malik|Umar ibn Abd al-Aziz|Yazid II|Hisham ibn Abd al-Malik|Al-Walid II|Ibrahim Umayyad|Marwan II" },
  { at: 903, dynasty: "abbasid-caliphate", en: "Abbasid Caliphate", names: "As-Saffah|Al-Mansur|Al-Mahdi|Al-Hadi|Harun al-Rashid|Al-Amin|Al-Mamun|Al-Mutasim|Al-Wathiq|Al-Mutawakkil|Al-Muntasir|Al-Mustain|Al-Mutazz|Al-Muhtadi|Al-Mutamid|Al-Mutadid|Al-Muktafi|Al-Muqtadir|Al-Qahir|Ar-Radi|Al-Muttaqi" },
  { at: 1340, dynasty: "abbasid-caliphate", names: "Al-Mustakfi|Al-Muti|At-Tai|Al-Qadir|Al-Qaim|Al-Muqtadi|Al-Mustazhir|Al-Mustarshid|Ar-Rashid Billah|Al-Muqtafi" },
  { at: 1791, dynasty: "abbasid-caliphate", names: "Al-Muqtafi|Al-Mustanjid|Al-Mustadi|An-Nasir|Az-Zahir|Al-Mustansir|Al-Mustasim" },
  { at: 1148, dynasty: "samanids", en: "Samanids", names: "Nasr I Samanid|Ismail Samanid|Ahmad Samanid|Nasr II Samanid|Nuh I Samanid|Abd al-Malik I Samanid|Mansur I Samanid|Nuh II Samanid|Mansur II Samanid|Abd al-Malik II Samanid" },
  { at: 1159, dynasty: "buwayhids", en: "Buwayhids", names: "Imad al-Dawla Buwayhid|Rukn al-Dawla Buwayhid|Adud al-Dawla Buwayhid|Samsam al-Dawla Buwayhid|Sharaf al-Dawla Buwayhid|Baha al-Dawla Buwayhid|Sultan al-Dawla Buwayhid|Sharaf al-Dawla II Buwayhid|Jalal al-Dawla Buwayhid|Abu Kalijar Buwayhid|Malik al-Rahim Buwayhid" },
  { at: 1171, dynasty: "fatimids", en: "Fatimids", names: "Al-Mahdi Fatimid|Al-Qaim Fatimid|Al-Mansur Fatimid|Al-Muizz Fatimid|Al-Aziz Fatimid|Al-Hakim Fatimid|Az-Zahir Fatimid|Al-Mustansir Fatimid|Al-Mustali Fatimid|Al-Amir Fatimid|Al-Hafiz Fatimid|Az-Zafir Fatimid|Al-Faiz Fatimid|Al-Adid Fatimid" },
  { at: 1223, dynasty: "ghaznavids", en: "Ghaznavids", names: "Sabuktigin Ghaznavid|Mahmud Ghaznavid|Masud I Ghaznavid|Mawdud Ghaznavid|Abd al-Rashid Ghaznavid|Farrukhzad Ghaznavid|Ibrahim Ghaznavid|Masud II Ghaznavid|Shahzad Ghaznavid|Arslan Shah Ghaznavid|Bahram Shah Ghaznavid|Khusraw Shah Ghaznavid|Khusraw Malik Ghaznavid" },
  { at: 1331, dynasty: "seljuks", en: "Seljuks", names: "Tughril Seljuk|Alp Arslan Seljuk|Malik Shah Seljuk|Mahmud Seljuk|Barkiyaruq Seljuk|Muhammad Seljuk|Sanjar Seljuk" },
  { at: 1381, dynasty: "ghurids", en: "Ghurids", names: "Ghiyath al-Din Ghurid|Shihab al-Din Ghurid" },
  { at: 1483, dynasty: "ayyubids", en: "Ayyubids", names: "Salah al-Din Ayyubid|Al-Malik al-Aziz Ayyubid|Al-Malik al-Adil Ayyubid|Al-Malik al-Kamil Ayyubid|Al-Malik al-Adil II Ayyubid|Al-Malik as-Salih Ayyubid|Turan Shah Ayyubid" },
  { at: 1570, dynasty: "umayyads-of-andalus", en: "Umayyads of Andalus", names: "Abd al-Rahman al-Dakhil|Hisham I of Andalus|Al-Hakam I of Andalus|Abd al-Rahman II of Andalus|Muhammad I of Andalus|Al-Mundhir of Andalus|Abdullah of Andalus|Abd al-Rahman al-Nasir|Al-Hakam II of Andalus|Hisham II of Andalus" },
  { at: 1648, dynasty: "almoravids", en: "Almoravids", names: "Yusuf ibn Tashufin|Ali ibn Yusuf|Tashufin ibn Ali" },
  { at: 1652, dynasty: "almohads", en: "Almohads", names: "Abd al-Mumin|Yusuf Almohad|Yaqub al-Mansur|Muhammad al-Nasir Almohad|Yusuf al-Mustansir Almohad" },
  { at: 1785, dynasty: "khwarazm-shahs", en: "Khwarazm Shahs", names: "Il Arslan|Sultan Shah|Ala al-Din Tekish|Ala al-Din Muhammad|Jalal al-Din Khwarazm Shah" },
];

/** People who are not in a ruler list: "at|name as written there|English name|category". "heading" = the name is that sub-heading. */
export const PEOPLE = `
135|മുഹമ്മദ്|Muhammad|PROPHET|മുഹമ്മദ് (സ)
462|heading|Hasan ibn Ali|AHL_BAYT
567|heading|Abdullah ibn Zubayr|SAHABA
601|heading|Hajjaj ibn Yusuf|OTHER
653|മുഹമ്മദ് ബിൻ ഹനഫിയ്യ|Muhammad ibn al-Hanafiyya|AHL_BAYT
738|സഈദ് ബിൻ മുസയ്യബ്|Said ibn al-Musayyib|SCHOLAR
739|ഉർവ ബിൻ സുബൈർ|Urwa ibn al-Zubayr|SCHOLAR
740|ഹസൻ ബസ്വരി|Hasan al-Basri|SCHOLAR
741|മുജാഹിദ് ബിൻ ജുബൈർ|Mujahid ibn Jabr|SCHOLAR
742|ശഅ്ബി|Al-Shabi|SCHOLAR
743|ഇമാം സുഹ്‌രി|Imam al-Zuhri|SCHOLAR
744|ഖതാദ|Qatada|SCHOLAR
745|മക്ഹൂൽ|Makhul|SCHOLAR
746|യസീദ് ബിൻ ഹബീബ്|Yazid ibn Habib|SCHOLAR
747|ഹമ്മാദുർറാവിയ|Hammad al-Rawiya|SCHOLAR
748|ഈസാ ബിൻ ഉമർ നഹ്‌വി|Isa ibn Umar al-Nahwi|SCHOLAR
752|ഹമ്മാം ബിൻ മുനബ്ബിഹ്|Hammam ibn Munabbih|SCHOLAR
753|വഹബ് ബിൻ മുനബ്ബിഹ്|Wahb ibn Munabbih|SCHOLAR
753|അബൂ അംറ് ബിൻ അൽഅലാഅ്|Abu Amr ibn al-Ala|SCHOLAR
956|ഇബ്റാഹീം മൗസ്വിലി|Ibrahim al-Mawsili|OTHER
956|ഇസ്ഹാഖ് മൗസ്വിലി|Ishaq al-Mawsili|OTHER
958|സയ്യിദ നഫീസ|Sayyida Nafisa|SCHOLAR
958|സുബൈദ രാജ്ഞി|Queen Zubayda|OTHER
1021|heading|Abu Hanifa|SCHOLAR
1024|ഖാദി അബൂ യൂസുഫ്|Qadi Abu Yusuf|SCHOLAR
1024|ഇമാം മുഹമ്മദ് ബിൻ ഹസൻ ശൈബാനി|Muhammad ibn al-Hasan al-Shaybani|SCHOLAR
1028|heading|Malik ibn Anas|SCHOLAR
1034|അസദ് ബിൻ ഫുറാത്ത|Asad ibn al-Furat|SCHOLAR|അസദ് ബിൻ ഫുറാത്ത്
1034|ഇമാം സഹ്നൂന|Imam Sahnun|SCHOLAR|ഇമാം സഹ്നൂൻ
1035|heading|Al-Shafii|SCHOLAR
1039|heading|Ahmad ibn Hanbal|SCHOLAR
1043|ഇമാം ജഅ്ഫർ സ്വാദിഖ്|Imam Jafar al-Sadiq|SCHOLAR
1044|heading|Al-Bukhari|SCHOLAR
1048|ഇമാം മുസ്‌ലിം|Imam Muslim|SCHOLAR
1049|ഇമാം തിർമിദി|Imam al-Tirmidhi|SCHOLAR
1050|അബൂ ദാവൂദ്|Abu Dawud|SCHOLAR
1050|ഇബ്നു മാജ|Ibn Majah|SCHOLAR
1050|നസാഈ|Al-Nasai|SCHOLAR
1053|ഇബ്നു ഹിശാം|Ibn Hisham|SCHOLAR
1053|ഇബ്നു സഅ്ദ്|Ibn Sad|SCHOLAR
1054|ബലാദുരി|Al-Baladhuri|SCHOLAR
1055|ഇബ്നു ജരീർ ത്വബരി|Ibn Jarir al-Tabari|SCHOLAR
1056|heading|Al-Masudi|SCHOLAR|=1057
1064|heading|Abu al-Hasan al-Ashari|SCHOLAR|=1065
1072|ജാബിർ ബിൻ ഹയ്യാൻ|Jabir ibn Hayyan|SCIENTIST
1073|മുഹമ്മദ് ബിൻ സകരിയ്യാ റാസി|Muhammad ibn Zakariya al-Razi|SCIENTIST
1074|ഫാറാബി|Al-Farabi|SCHOLAR
1076|ഖലീൽ നഹ്‌വി|Khalil al-Nahwi|SCHOLAR
1076|സീബവൈഹി|Sibawayh|SCHOLAR
1076|അസ്മഈ|Al-Asmai|SCHOLAR
1077|ജാഹിള്|Al-Jahiz|SCHOLAR
1078|ഇബ്നു ഖുതൈബ|Ibn Qutayba|SCHOLAR
1078|മുബർറദ|Al-Mubarrad|SCHOLAR|മുബർറദ്
1081|അബൂ തമ്മാം|Abu Tammam|OTHER
1081|അബുൽ അതാഹിയ|Abu al-Atahiya|OTHER
1081|അബൂ നുവാസ്|Abu Nuwas|OTHER
1081|ബുഹ്തുരി|Al-Buhturi|OTHER
1081|ഇബ്നുൽ മുഅ്തസ്സ്|Ibn al-Mutazz|OTHER
1091|ഇമാം അബൂ മൻസ്വൂർ മാതുരീദി|Imam Abu Mansur al-Maturidi|SCHOLAR
1091|അബൂ നസ്വ്ർ സർറാജ്|Abu Nasr al-Sarraj|SCHOLAR
1107|സ്വാഹിബ്|Sahib ibn Abbad|SCHOLAR|സ്വാഹിബ് ഇബ്നു അബ്ബാദ്
1110|മുതനബ്ബി|Al-Mutanabbi|OTHER
1111|ബൂ അലി സീന|Bu Ali Sina|SCIENTIST
1112|ഇബ്നുൽ ഹൈസം|Ibn al-Haytham|SCIENTIST
1140|heading|Nasir Khusraw|SCHOLAR|=1141
1211|അൽബീറൂനി|Al-Biruni|SCIENTIST
1218|അലി ബിൻ ഉസ്മാൻ ഹുജ്‌വേരി|Ali ibn Uthman al-Hujwiri|SCHOLAR
1220|അബൂ സഈദ് അബുൽ ഖൈർ|Abu Said Abu al-Khayr|SCHOLAR
1221|സനാഈ|Sanai|OTHER
1222|ബദീഉസ്സമാൻ ഹമദാനി|Badi al-Zaman al-Hamadani|OTHER
1268|heading|Nizam al-Mulk|OTHER|=1269
1288|അമീർ മുഇസ്സി|Amir Muizzi|OTHER
1288|അൻവരി|Anvari|OTHER
1306|നിസാമി|Nizami|OTHER
1306|ഖാഖാനി|Khaqani|OTHER
1307|heading|Al-Ghazali|SCHOLAR|=1308
1311|heading|Abd al-Qadir al-Jilani|SCHOLAR|=1312
1319|ഉമർ ഖയ്യാ|Omar Khayyam|SCIENTIST|ഉമർ ഖയ്യാം
1320|ജലാലുദ്ദീൻ റൂമി|Jalal al-Din Rumi|OTHER
1321|ജാറുല്ലാഹ് സമഖ്ശരി|Jarullah al-Zamakhshari|SCHOLAR
1322|മുഹമ്മദ് ബിൻ അബ്ദിൽ കരീം ശഹ്റസ്താനി|Al-Shahrastani|SCHOLAR
1324|ഹരീരി|Al-Hariri|OTHER
1325|അബ്ദുല്ലാഹ് അൻസ്വാരി|Abdullah al-Ansari|SCHOLAR
1379|ഇമാം ഫഖ്‌റുദ്ദീൻ റാസി|Imam Fakhr al-Din al-Razi|SCHOLAR
1380|ഖ്വാജാ മുഈനുദ്ദീൻ ചിശ്തി|Khwaja Muin al-Din Chishti|SCHOLAR
1408|ഇമാദുദ്ദീൻ സൻകി|Imad al-Din Zengi|RULER
1412|heading|Nur al-Din Zengi|RULER
1458|ഇബ്നു അറബി|Ibn Arabi|SCHOLAR
1458|ഇബ്നുൽ ബൈത്വാർ|Ibn al-Baytar|SCIENTIST
1459|heading|Ibn Jubayr|SCHOLAR
1531|heading|Al-Mansur of Andalus|RULER
1559|യഹ്‌യ ബിൻ യഹ്‌യ|Yahya ibn Yahya|SCHOLAR
1603|ഇബ്നു ത്വുഫൈല|Ibn Tufayl|SCHOLAR|ഇബ്നു ത്വുഫൈൽ
1631|ഇബ്നു ഹസ്മ്|Ibn Hazm|SCHOLAR
1633|അബ്ദുൽ മലിക് ബിൻ സുഹ്റ്|Abd al-Malik ibn Zuhr|SCIENTIST
1635|ഇബ്നു റുശ്ദ്|Ibn Rushd|SCHOLAR
1637|ഇദ്‌രീസി|Al-Idrisi|SCHOLAR
1678|heading|Lisan al-Din ibn al-Khatib|SCHOLAR|=1679
1727|ജെറാർഡ് ഓഫ് ക്രെമോണ|Gerard of Cremona|SCHOLAR
1729|മൈക്കൽ സ്കോട്ട്|Michael Scot|SCHOLAR
1731|റോജർ ബേക്കണി|Roger Bacon|SCHOLAR|റോജർ ബേക്കൺ
1746|ചെങ്കിസ് ഖാൻ|Genghis Khan|RULER
1777|heading|Ibn al-Jawzi|SCHOLAR|=1778
1783|ഇബ്നുൽ അഥീർ|Ibn al-Athir|SCHOLAR
1784|യാഖൂത്ത് ഹമവി|Yaqut al-Hamawi|SCHOLAR
`;

/** Years in brackets after these names are years of rule, not of birth and death. */
export const REIGN_ONLY = ["Imad al-Din Zengi", "Nur al-Din Zengi", "Al-Mansur of Andalus", "Genghis Khan"];

/** Cities described in a paragraph of their own: "at|English name". The name is the label before "::". */
export const CITIES = `1564|Seville
1565|Toledo
1566|Valencia
1567|Murcia
1568|Almeria
1569|Malaga`;

/** Events: "at|words|English name|type|AH year/month/day|CE year/month/day|people". "heading" = that sub-heading; "line" = the name before
 *  the dates of that line. A name after "=" is used where the words in the file need their subject to stand alone. */
export const EVENTS = `
235|ജനനം=തിരുമേനി(സ)യുടെ ജനനം|The Birth of the Prophet|OTHER|/3/9|571/4/20|muhammad
236|ഖദീജ(റ)യുമായുള്ള വിവാഹം|The Marriage to Khadija|OTHER|||muhammad
140|heading|The Beginning of Prophethood|RELIGIOUS|/3/9|610/2/12|muhammad
238|ഖുർആൻ അവതരണത്തിന്റെ ആരംഭം|The First Revelation of the Quran|RELIGIOUS|/9/18|610/8/7|muhammad
239|അബിസീനിയയിലേക്കുള്ള ഹിജ്റ|The Hijra to Abyssinia|MIGRATION|/7||
240|ഹംസ(റ)യും ഉമർ(റ)ഉം ഇസ്‌ലാം സ്വീകരിക്കുന്നു|Hamza and Umar Accept Islam|RELIGIOUS|||umar
155|heading|The Boycott of Banu Hashim|OTHER|/1/1||
159|heading|The Journey to Taif|OTHER|||muhammad
242|അബൂത്വാലിബിന്റെയും ഖദീജ(റ)യുടെയും വിയോഗം|The Passing of Abu Talib and Khadija|OTHER|||
242|മിഅ്റാജ്|The Miraj|RELIGIOUS|/7/27||muhammad
243|ഒന്നാം അഖബ ഉടമ്പടി|The First Pledge of Aqaba|TREATY|/12||
244|രണ്ടാം അഖബ ഉടമ്പടി|The Second Pledge of Aqaba|TREATY|/12||
167|heading|The Hijra to Madinah|MIGRATION|1|622|muhammad
248|മസ്ജിദുന്നബവിയുടെ അടിത്തറയിടുന്നു|The Foundation of the Prophets Mosque|FOUNDING|1/3|622|
248|ഭരണഘടനാ ഉടമ്പടി|The Constitution Agreement|TREATY|1|622|
249|ബാങ്കിന്റെ തുടക്കം|The Beginning of the Adhan|RELIGIOUS|2||
249|സകാത്ത് നിർബന്ധമാകുന്നു|Zakat Becomes Obligatory|RELIGIOUS|2||
249|കഅ്ബയിലേക്ക് തിരിഞ്ഞ് നമസ്കരിക്കാനുള്ള കൽപന|The Change of Qibla|RELIGIOUS|2/8/15||
249|നോമ്പ് നിർബന്ധമാകുന്നു|Fasting Becomes Obligatory|RELIGIOUS|2/9/1||
249|ബദ്ർ യുദ്ധം|The Battle of Badr|BATTLE|2/9/18||
250|ഉഹുദ് യുദ്ധം|The Battle of Uhud|BATTLE|3/10/6|624|
250|അനന്തരാവകാശ നിയമം നടപ്പിലാകുന്നു|The Law of Inheritance|RELIGIOUS|3|624|
251|ബനൂ നദീർ യുദ്ധം|The Battle of Banu Nadir|BATTLE|4/3|625|
251|പർദയുടെ കൽപന|The Command of Purdah|RELIGIOUS|4/11|625|
251|മദ്യനിരോധനം|The Prohibition of Wine|RELIGIOUS|4|625|
252|അഹ്സാബ് യുദ്ധം|The Battle of Ahzab|BATTLE|5|626|
252|ബനൂ ഖുറൈളയെ അമർച്ച ചെയ്യുന്നു|Banu Qurayza|BATTLE|5/12|626|
253|ഹുദൈബിയ സന്ധി|The Treaty of Hudaybiyya|TREATY|6/11|628|
253|ഖാലിദ്(റ)ഉം അംറ് ബിൻ ആസ്വ്(റ)ഉം ഇസ്‌ലാം സ്വീകരിക്കുന്നു|Khalid and Amr ibn al-As Accept Islam|RELIGIOUS|6|628|
254|ഭരണാധികാരികൾക്കുള്ള കത്തുകൾ|The Letters to Rulers|OTHER|7/1/1|628|
254|ഖൈബർ യുദ്ധം|The Battle of Khaybar|BATTLE|7/1|628|
254|മുഅ്ത യുദ്ധം|The Battle of Muta|BATTLE|7|628|
192|heading|The Conquest of Makkah|CONQUEST|8/9/20|629|muhammad
255|പലിശ നിരോധനം|The Prohibition of Interest|RELIGIOUS|8|629|
255|ഹുനൈൻ, ത്വാഇഫ് യുദ്ധങ്ങൾ|The Battles of Hunayn and Taif|BATTLE|8/10|629|
256|തബൂക്ക് യുദ്ധം|The Battle of Tabuk|BATTLE|9/7|630|
256|ഹജ്ജ് നിർബന്ധമാകുന്നു|Hajj Becomes Obligatory|RELIGIOUS|9|630|
198|heading|The Farewell Hajj|RELIGIOUS|10/12/9|631|muhammad
212|heading=തിരുമേനി(സ)യുടെ വിയോഗം|The Passing of the Prophet|OTHER|11/3/12|632|muhammad
469|line|The Battle of Yarmuk|BATTLE|13|634|
470|line|The Battle of Qadisiyya|BATTLE|15|636|
471|line|The Conquest of Egypt|CONQUEST|21|641|
472|line|The Battle of Nahavand|BATTLE|21|642|
442|heading|The Martyrdom of Uthman|OTHER|35|655|uthman
448|heading|The Battle of the Camel|BATTLE|36|656|ali
452|heading|The Battle of Siffin|BATTLE|36|657|ali,muawiya
778|line|The Conquest of Transoxiana|CONQUEST|86|705|
779|line|The Conquest of Andalus|CONQUEST|92|711|
780|line|The Tragedy of Karbala|OTHER|61|680|
781|line|The First Attack on Constantinople|BATTLE|48|668|
782|line|The Conquest of Sindh|CONQUEST|92|711|
543|heading|The Founding of Kairouan|FOUNDING|50|670|
784|റാവർ യുദ്ധം|The Battle of Rawar|BATTLE|93/9/10|712/7/20|
785|വാദീ ലക്ക യുദ്ധം|The Battle of Wadi Lakka|BATTLE|92|711/7/19|
643|heading|The Battle of Tours|BATTLE|||
656|heading|The Killing of Marwan|OTHER|132|750|marwan-ii
792|heading|The Battle of Talas|BATTLE||751|
1237|line|The Conquest of Multan|CONQUEST|396|1005|mahmud-ghaznavid
1238|line|The Battle of Peshawar|BATTLE|399|1008|mahmud-ghaznavid
1239|line|The Surrender of the Raja of Kannauj|CONQUEST|408|1018|mahmud-ghaznavid
1240|line|The Surrender of the Raja of Kalinjar|CONQUEST|413|1022|mahmud-ghaznavid
1241|line|The Attack on Somnath|BATTLE|415|1025|mahmud-ghaznavid
1339|line|The Battle of Malazgirt|BATTLE|463|1071|alp-arslan-seljuk
1384|line|The First Battle of Tarain|BATTLE|587|1191|shihab-al-din-ghurid
1385|line|The Second Battle of Tarain|BATTLE|588|1192|shihab-al-din-ghurid
1386|line|The Conquest of Delhi|CONQUEST|588|1192|
1387|line|The Conquest of East Pakistan|CONQUEST|595|1198|
1388|line|The Conquest of Malwa|CONQUEST|596|1199|
1389|line|The Conquest of Gwalior|CONQUEST|597|1200|
1390|line|The Conquest of Kalpi and Kalinjar|CONQUEST|598|1202|
1491|line|The Battle of Hittin and the Conquest of Jerusalem|BATTLE|583|1187|salah-al-din-ayyubid
1492|line|The Third Crusade|BATTLE|585|1189|salah-al-din-ayyubid
1659|line|The Battle of Zallaqa|BATTLE|479|1086|yusuf-ibn-tashufin
1660|line|The Battle of Alarcos|BATTLE|591|1195|yaqub-al-mansur
1661|line|The Battle of Al-Uqab|BATTLE|609|1212|
1799|after|The Beginning of the Mongol Invasion|BATTLE|615|1218|genghis-khan
1800|after|The Capture of Bukhara Samarkand and Khwarazm|CONQUEST|617|1220|genghis-khan
1801|after|The Destruction of Nishapur Rayy and Hamadan|CONQUEST|618|1221|genghis-khan
1802|after|The Return of Genghis Khan to Mongolia|OTHER|619|1222|genghis-khan
1810|ബഗ്ദാദിന്റെ നാശ=ബഗ്ദാദിന്റെ നാശം|The Destruction of Baghdad|CONQUEST|656|1258|
1670|heading|The Fall of Granada|CONQUEST|898|1492|
1680|heading|The Expulsion of Muslims from Andalus|MIGRATION||1610|
`;

/** Articles whose events are dated in another part of the file: article slug → event slugs. */
export const ARTICLE_EVENTS: Record<string, string[]> = {
  "umar-accepts-islam": ["hamza-and-umar-accept-islam"],
  "khalid-accepts-islam": ["khalid-and-amr-ibn-al-as-accept-islam"],
  "the-building-of-the-prophets-mosque": ["the-foundation-of-the-prophets-mosque"],
  "the-conquest-of-iraq-and-iran": ["the-battle-of-qadisiyya", "the-battle-of-nahavand"],
  "the-conquest-of-syria-and-egypt": ["the-battle-of-yarmuk", "the-conquest-of-egypt"],
  "the-civil-war-and-the-tragedy-of-karbala": ["the-tragedy-of-karbala"],
  "the-battles-of-tarain": ["the-first-battle-of-tarain", "the-second-battle-of-tarain"],
  "the-clash-with-genghis-khan": ["the-beginning-of-the-mongol-invasion"],
  "the-destruction-of-the-cities": ["the-capture-of-bukhara-samarkand-and-khwarazm", "the-destruction-of-nishapur-rayy-and-hamadan"],
  "the-last-days-of-baghdad": ["the-destruction-of-baghdad"],
};
