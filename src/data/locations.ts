export interface TalukEntry {
  name: string;
  towns: string[];
  samplePincode?: string;
}

export interface DistrictEntry {
  name: string;
  taluks: TalukEntry[];
}

export interface StateEntry {
  name: string;
  districts: DistrictEntry[];
}

export const COUNTRY_NAME = 'India';

// Complete 31 Districts of Karnataka with official Taluks & Towns/Villages
export const KARNATAKA_DISTRICTS: DistrictEntry[] = [
  {
    name: 'Bagalkot',
    taluks: [
      { name: 'Bagalkot', towns: ['Bagalkot City', 'Navanagar', 'Vidyagiri', 'Gaddankeri'], samplePincode: '587101' },
      { name: 'Badami', towns: ['Badami', 'Kerur', 'Kamatagi', 'Pattadakal'], samplePincode: '587201' },
      { name: 'Bilagi', towns: ['Bilagi', 'Kundargi', 'Galagali'], samplePincode: '587116' },
      { name: 'Hungund', towns: ['Hungund', 'Ilkal', 'Amingad', 'Kudalasangama'], samplePincode: '587118' },
      { name: 'Jamkhandi', towns: ['Jamkhandi', 'Terdal', 'Banhatti', 'Rabkavi'], samplePincode: '587301' },
      { name: 'Mudhol', towns: ['Mudhol', 'Mahalingpur', 'Lokapur'], samplePincode: '587313' },
      { name: 'Guledgudda', towns: ['Guledgudda', 'Kotikal'], samplePincode: '587203' },
      { name: 'Ilkal', towns: ['Ilkal', 'Balkundi'], samplePincode: '587125' },
      { name: 'Rabkavi Banhatti', towns: ['Banhatti', 'Rabkavi', 'Rampur'], samplePincode: '587311' },
    ],
  },
  {
    name: 'Ballari',
    taluks: [
      { name: 'Ballari', towns: ['Ballari City', 'Cowl Bazaar', 'Kudatini', 'Moka'], samplePincode: '583101' },
      { name: 'Kampli', towns: ['Kampli', 'Emmiganur', 'Devasamudra'], samplePincode: '583132' },
      { name: 'Kurugodu', towns: ['Kurugodu', 'Kolagallu', 'Yellubenchi'], samplePincode: '583116' },
      { name: 'Sandur', towns: ['Sandur', 'Toranagallu', 'Choranur'], samplePincode: '583119' },
      { name: 'Siruguppa', towns: ['Siruguppa', 'Tekkalakote', 'Karur'], samplePincode: '583121' },
    ],
  },
  {
    name: 'Belagavi',
    taluks: [
      { name: 'Belagavi', towns: ['Belagavi City', 'Hindalga', 'Sambra', 'Yellur'], samplePincode: '590001' },
      { name: 'Athani', towns: ['Athani', 'Satti', 'Aigali'], samplePincode: '591304' },
      { name: 'Bailhongal', towns: ['Bailhongal', 'Nesargi', 'Neginahal'], samplePincode: '591102' },
      { name: 'Chikkodi', towns: ['Chikkodi', 'Sadalga', 'Examba'], samplePincode: '591201' },
      { name: 'Gokak', towns: ['Gokak', 'Gokak Falls', 'Konnur', 'Arabhavi'], samplePincode: '591307' },
      { name: 'Hukkeri', towns: ['Hukkeri', 'Sankeshwar', 'Yamakanmardi'], samplePincode: '591309' },
      { name: 'Khanapur', towns: ['Khanapur', 'Londa', 'Nandgad'], samplePincode: '591302' },
      { name: 'Kagwad', towns: ['Kagwad', 'Ugar Khurd'], samplePincode: '591223' },
      { name: 'Kittur', towns: ['Kittur', 'Bidi'], samplePincode: '591115' },
      { name: 'Mudalagi', towns: ['Mudalagi', 'Kalloli'], samplePincode: '591312' },
      { name: 'Nippani', towns: ['Nippani', 'Akkol'], samplePincode: '591237' },
      { name: 'Raibag', towns: ['Raibag', 'Kudachi', 'Harugeri'], samplePincode: '591317' },
      { name: 'Ramdurg', towns: ['Ramdurg', 'Katkol', 'Sureban'], samplePincode: '591123' },
      { name: 'Saundatti', towns: ['Saundatti', 'Murgod', 'Yellamma Temple'], samplePincode: '591126' },
      { name: 'Yargatti', towns: ['Yargatti', 'Sattigeri'], samplePincode: '591129' },
    ],
  },
  {
    name: 'Bengaluru Rural',
    taluks: [
      { name: 'Devanahalli', towns: ['Devanahalli', 'Vijayapura', 'Bidalur', 'Avathi'], samplePincode: '562110' },
      { name: 'Doddaballapura', towns: ['Doddaballapura', 'Dobbaspet', 'Doddabelavangala', 'Sasalu'], samplePincode: '561203' },
      { name: 'Hosakote', towns: ['Hosakote', 'Nandagudi', 'Sulibele', 'Jadigenahalli'], samplePincode: '562114' },
      { name: 'Nelamangala', towns: ['Nelamangala', 'Thyamagondlu', 'Sompura', 'Dobbaspet KIADB'], samplePincode: '562123' },
    ],
  },
  {
    name: 'Bengaluru Urban',
    taluks: [
      { name: 'Bengaluru North', towns: ['Malleshwaram', 'Hebbal', 'Peenya', 'Yeshwanthpur'], samplePincode: '560003' },
      { name: 'Bengaluru South', towns: ['Jayanagar', 'JP Nagar', 'Banashankari', 'Kengeri'], samplePincode: '560041' },
      { name: 'Bengaluru East', towns: ['Indiranagar', 'Whitefield', 'KR Puram', 'Mahadevapura'], samplePincode: '560038' },
      { name: 'Bengaluru Central', towns: ['Shivajinagar', 'MG Road', 'Basavanagudi', 'HSR Layout'], samplePincode: '560001' },
      { name: 'Yelahanka', towns: ['Yelahanka', 'Jakkur', 'Hesaraghatta', 'Vidyaranyapura'], samplePincode: '560064' },
      { name: 'Anekal', towns: ['Anekal', 'Attibele', 'Jigani', 'Sarjapura'], samplePincode: '562106' },
    ],
  },
  {
    name: 'Bidar',
    taluks: [
      { name: 'Bidar', towns: ['Bidar City', 'Naubad', 'Janwada'], samplePincode: '585401' },
      { name: 'Aurad', towns: ['Aurad', 'Santpur', 'Chintaki'], samplePincode: '585326' },
      { name: 'Basavakalyan', towns: ['Basavakalyan', 'Matala', 'Rajeshwar'], samplePincode: '585327' },
      { name: 'Bhalki', towns: ['Bhalki', 'Khatak Chincholi', 'Mehkar'], samplePincode: '585328' },
      { name: 'Chitaguppa', towns: ['Chitaguppa', 'Mannaekhelli'], samplePincode: '585412' },
      { name: 'Humnabad', towns: ['Humnabad', 'Hallikhed', 'Dubalgundi'], samplePincode: '585330' },
      { name: 'Hulsoor', towns: ['Hulsoor'], samplePincode: '585416' },
      { name: 'Kamalnagar', towns: ['Kamalnagar'], samplePincode: '585417' },
    ],
  },
  {
    name: 'Chamarajanagar',
    taluks: [
      { name: 'Chamarajanagar', towns: ['Chamarajanagar', 'Santhemarahalli', 'Harave'], samplePincode: '571313' },
      { name: 'Gundlupet', towns: ['Gundlupet', 'Begur', 'Terakanambi'], samplePincode: '571111' },
      { name: 'Hanur', towns: ['Hanur', 'Ramapura', 'Male Mahadeshwara Hills'], samplePincode: '571439' },
      { name: 'Kollegal', towns: ['Kollegal', 'Satyagala', 'Kunthur'], samplePincode: '571440' },
      { name: 'Yelandur', towns: ['Yelandur', 'Agara', 'Mamballi'], samplePincode: '571441' },
    ],
  },
  {
    name: 'Chikkaballapur',
    taluks: [
      { name: 'Chikkaballapur', towns: ['Chikkaballapur', 'Nandi', 'Peresandra'], samplePincode: '562101' },
      { name: 'Bagepalli', towns: ['Bagepalli', 'Pathapalya', 'Gummalapura'], samplePincode: '561207' },
      { name: 'Chelur', towns: ['Chelur', 'Chakavelu'], samplePincode: '561201' },
      { name: 'Chintamani', towns: ['Chintamani', 'Kaiwara', 'Murugamalla'], samplePincode: '563125' },
      { name: 'Gauribidanur', towns: ['Gauribidanur', 'Tondebhavi', 'Hossur'], samplePincode: '561208' },
      { name: 'Gudibanda', towns: ['Gudibanda', 'Somenahalli'], samplePincode: '561209' },
      { name: 'Manchenahalli', towns: ['Manchenahalli'], samplePincode: '561211' },
      { name: 'Sidlaghatta', towns: ['Sidlaghatta', 'Jangamakote'], samplePincode: '562105' },
    ],
  },
  {
    name: 'Chikkamagaluru',
    taluks: [
      { name: 'Chikkamagaluru', towns: ['Chikkamagaluru', 'Aldur', 'Vastare'], samplePincode: '577101' },
      { name: 'Ajjampura', towns: ['Ajjampura', 'Shivani'], samplePincode: '577547' },
      { name: 'Kadur', towns: ['Kadur', 'Birur', 'Sakharayapatna'], samplePincode: '577548' },
      { name: 'Kalasa', towns: ['Kalasa', 'Samse'], samplePincode: '577124' },
      { name: 'Koppa', towns: ['Koppa', 'Hariharapura', 'Jayapura'], samplePincode: '577126' },
      { name: 'Mudigere', towns: ['Mudigere', 'Gonibeedu', 'Kottigehara'], samplePincode: '577132' },
      { name: 'Narasimharajapura', towns: ['Narasimharajapura', 'Balehonnur'], samplePincode: '577134' },
      { name: 'Sringeri', towns: ['Sringeri', 'Kigga'], samplePincode: '577139' },
      { name: 'Tarikere', towns: ['Tarikere', 'Lakkavalli', 'Lingadahalli'], samplePincode: '577228' },
    ],
  },
  {
    name: 'Chitradurga',
    taluks: [
      { name: 'Chitradurga', towns: ['Chitradurga City', 'Bharamasagara', 'Turuvanur'], samplePincode: '577501' },
      { name: 'Challakere', towns: ['Challakere', 'Nayakanahatti', 'Parasuramapura'], samplePincode: '577522' },
      { name: 'Hiriyur', towns: ['Hiriyur', 'Aimangala', 'Dharmapura'], samplePincode: '577598' },
      { name: 'Holalkere', towns: ['Holalkere', 'Chikkajajur', 'Ramagiri'], samplePincode: '577526' },
      { name: 'Hosadurga', towns: ['Hosadurga', 'Srirampura', 'Mathodu'], samplePincode: '577527' },
      { name: 'Molakalmuru', towns: ['Molakalmuru', 'Rampura'], samplePincode: '577535' },
    ],
  },
  {
    name: 'Dakshina Kannada',
    taluks: [
      { name: 'Mangaluru', towns: ['Mangaluru City', 'Surathkal', 'Bajpe', 'Kavoor'], samplePincode: '575001' },
      { name: 'Bantwal', towns: ['Bantwal', 'BC Road', 'Vittla', 'Kalladka'], samplePincode: '574211' },
      { name: 'Belthangady', towns: ['Belthangady', 'Ujire', 'Dharmasthala', 'Guruvayanakere'], samplePincode: '574214' },
      { name: 'Kadaba', towns: ['Kadaba', 'Subrahmanya', 'Nelyadi'], samplePincode: '574221' },
      { name: 'Moodabidri', towns: ['Moodabidri', 'Belvai'], samplePincode: '574227' },
      { name: 'Mulki', towns: ['Mulki', 'Kinnigoli'], samplePincode: '574154' },
      { name: 'Puttur', towns: ['Puttur', 'Uppinangady', 'Kabaka'], samplePincode: '574201' },
      { name: 'Sullia', towns: ['Sullia', 'Bellare', 'Panja'], samplePincode: '574239' },
      { name: 'Ullal', towns: ['Ullal', 'Thokkottu', 'Konaje'], samplePincode: '575020' },
    ],
  },
  {
    name: 'Davanagere',
    taluks: [
      { name: 'Davanagere', towns: ['Davanagere City', 'Mayakonda', 'Anagodu'], samplePincode: '577001' },
      { name: 'Channagiri', towns: ['Channagiri', 'Santhebennur', 'Basavapatna'], samplePincode: '577213' },
      { name: 'Harihar', towns: ['Harihar', 'Malebennur', 'Belludi'], samplePincode: '577601' },
      { name: 'Honnali', towns: ['Honnali', 'Sasvehalli'], samplePincode: '577217' },
      { name: 'Jagalur', towns: ['Jagalur', 'Bilichodu'], samplePincode: '577528' },
      { name: 'Nyamathi', towns: ['Nyamathi', 'Belaguthi'], samplePincode: '577223' },
    ],
  },
  {
    name: 'Dharwad',
    taluks: [
      { name: 'Dharwad', towns: ['Dharwad City', 'Garag', 'Amminbhavi'], samplePincode: '580001' },
      { name: 'Hubballi', towns: ['Hubballi City', 'Keshwapur', 'Gokul', 'Unkal'], samplePincode: '580020' },
      { name: 'Hubballi Rural', towns: ['Kusugal', 'Hebsur', 'Byahatti'], samplePincode: '580023' },
      { name: 'Alnavar', towns: ['Alnavar'], samplePincode: '581103' },
      { name: 'Annigeri', towns: ['Annigeri', 'Bhadravati'], samplePincode: '582201' },
      { name: 'Kalghatgi', towns: ['Kalghatgi', 'Tadas'], samplePincode: '581204' },
      { name: 'Kundgol', towns: ['Kundgol', 'Saunshi'], samplePincode: '581113' },
      { name: 'Navalgund', towns: ['Navalgund', 'Morab', 'Shelvadi'], samplePincode: '582208' },
    ],
  },
  {
    name: 'Gadag',
    taluks: [
      { name: 'Gadag', towns: ['Gadag-Betageri', 'Mulagund', 'Lakkundi'], samplePincode: '582101' },
      { name: 'Gajendragad', towns: ['Gajendragad', 'Sudi'], samplePincode: '582114' },
      { name: 'Lakshmeshwar', towns: ['Lakshmeshwar', 'Shigali'], samplePincode: '582116' },
      { name: 'Mundargi', towns: ['Mundargi', 'Dambal'], samplePincode: '582118' },
      { name: 'Nargund', towns: ['Nargund', 'Konanur'], samplePincode: '582207' },
      { name: 'Ron', towns: ['Ron', 'Hole Alur', 'Naregal'], samplePincode: '582209' },
      { name: 'Shirahatti', towns: ['Shirahatti', 'Bellatti'], samplePincode: '582120' },
    ],
  },
  {
    name: 'Hassan',
    taluks: [
      { name: 'Hassan', towns: ['Hassan City', 'Shantigrama', 'Salagame'], samplePincode: '573201' },
      { name: 'Alur', towns: ['Alur', 'Palya'], samplePincode: '573213' },
      { name: 'Arkalgud', towns: ['Arkalgud', 'Konanur', 'Ramanathapura'], samplePincode: '573102' },
      { name: 'Arsikere', towns: ['Arsikere', 'Banavara', 'Javagal'], samplePincode: '573103' },
      { name: 'Belur', towns: ['Belur', 'Halebidu', 'Biccodu'], samplePincode: '573115' },
      { name: 'Channarayapatna', towns: ['Channarayapatna', 'Shravanabelagola', 'Nuggehalli'], samplePincode: '573116' },
      { name: 'Holenarasipura', towns: ['Holenarasipura', 'Halli Mysore'], samplePincode: '573211' },
      { name: 'Sakleshpur', towns: ['Sakleshpur', 'Hanbal', 'Yeslur'], samplePincode: '573134' },
    ],
  },
  {
    name: 'Haveri',
    taluks: [
      { name: 'Haveri', towns: ['Haveri City', 'Guttal', 'Devagiri'], samplePincode: '581110' },
      { name: 'Byadagi', towns: ['Byadagi', 'Kaginele'], samplePincode: '581106' },
      { name: 'Hangal', towns: ['Hangal', 'Adur', 'Akki Alur'], samplePincode: '581104' },
      { name: 'Hirekerur', towns: ['Hirekerur', 'Chikkerur', 'Hamsabhavi'], samplePincode: '581111' },
      { name: 'Ranebennur', towns: ['Ranebennur', 'Halageri', 'Medleri'], samplePincode: '581115' },
      { name: 'Rattihalli', towns: ['Rattihalli', 'Masur'], samplePincode: '581116' },
      { name: 'Savanur', towns: ['Savanur', 'Hattimattur'], samplePincode: '581118' },
      { name: 'Shiggaon', towns: ['Shiggaon', 'Bankapura', 'Tadas'], samplePincode: '581205' },
    ],
  },
  {
    name: 'Kalaburagi',
    taluks: [
      { name: 'Kalaburagi', towns: ['Kalaburagi City', 'Farhatabad', 'Kamlapur'], samplePincode: '585101' },
      { name: 'Afzalpur', towns: ['Afzalpur', 'Karjagi'], samplePincode: '585301' },
      { name: 'Aland', towns: ['Aland', 'Khajuri', 'Nimbarga'], samplePincode: '585302' },
      { name: 'Chincholi', towns: ['Chincholi', 'Sulepeth', 'Ratkal'], samplePincode: '585307' },
      { name: 'Chittapur', towns: ['Chittapur', 'Wadi', 'Kalagi'], samplePincode: '585211' },
      { name: 'Jewargi', towns: ['Jewargi', 'Nelogi', 'Andola'], samplePincode: '585310' },
      { name: 'Kalagi', towns: ['Kalagi', 'Tengli'], samplePincode: '585312' },
      { name: 'Kamalapur', towns: ['Kamalapur', 'Mahagaon'], samplePincode: '585313' },
      { name: 'Sedam', towns: ['Sedam', 'Malkhed', 'Kurkunta'], samplePincode: '585222' },
      { name: 'Shahabad', towns: ['Shahabad'], samplePincode: '585228' },
      { name: 'Yedrami', towns: ['Yedrami', 'Ijeri'], samplePincode: '585325' },
    ],
  },
  {
    name: 'Kodagu',
    taluks: [
      { name: 'Madikeri', towns: ['Madikeri', 'Bhagamandala', 'Napoklu', 'Murnad'], samplePincode: '571201' },
      { name: 'Kushalnagar', towns: ['Kushalnagar', 'Suntikoppa', 'Kudige'], samplePincode: '571234' },
      { name: 'Ponnampet', towns: ['Ponnampet', 'Gonikoppal', 'Hudikeri'], samplePincode: '571216' },
      { name: 'Somwarpet', towns: ['Somwarpet', 'Shanivarsanthe', 'Kodlipet'], samplePincode: '571236' },
      { name: 'Virajpet', towns: ['Virajpet', 'Ammathi', 'Siddapura'], samplePincode: '571218' },
    ],
  },
  {
    name: 'Kolar',
    taluks: [
      { name: 'Kolar', towns: ['Kolar City', 'Vemagal', 'Narasapura'], samplePincode: '563101' },
      { name: 'Bangarapet', towns: ['Bangarapet', 'Budikote', 'Kammasandra'], samplePincode: '563114' },
      { name: 'Kolar Gold Fields', towns: ['Robertsonpet', 'Andersonpet', 'Bethamangala'], samplePincode: '563122' },
      { name: 'Malur', towns: ['Malur', 'Masthi', 'Tekal'], samplePincode: '563130' },
      { name: 'Mulbagal', towns: ['Mulbagal', 'Nangali', 'Avani'], samplePincode: '563131' },
      { name: 'Srinivaspur', towns: ['Srinivaspur', 'Rayalpad'], samplePincode: '563135' },
    ],
  },
  {
    name: 'Koppal',
    taluks: [
      { name: 'Koppal', towns: ['Koppal City', 'Munirabad', 'Kinhal'], samplePincode: '583231' },
      { name: 'Gangavati', towns: ['Gangavati', 'Anegundi', 'Kanakagiri'], samplePincode: '583227' },
      { name: 'Kanakagiri', towns: ['Kanakagiri', 'Navali'], samplePincode: '583283' },
      { name: 'Karatagi', towns: ['Karatagi', 'Siddapur'], samplePincode: '583229' },
      { name: 'Kukanoor', towns: ['Kukanoor', 'Itagi'], samplePincode: '583232' },
      { name: 'Kushtagi', towns: ['Kushtagi', 'Tavaragera', 'Hanumasagar'], samplePincode: '583277' },
      { name: 'Yelburga', towns: ['Yelburga', 'Bevoor'], samplePincode: '583236' },
    ],
  },
  {
    name: 'Mandya',
    taluks: [
      { name: 'Mandya', towns: ['Mandya City', 'Keragodu', 'Basaralu', 'Dudda'], samplePincode: '571401' },
      { name: 'Maddur', towns: ['Maddur', 'Koppa', 'Chamanahalli', 'Besagarahalli'], samplePincode: '571428' },
      { name: 'Malavalli', towns: ['Malavalli', 'Halaguru', 'Kirugavalu', 'Belakavadi'], samplePincode: '571430' },
      { name: 'Pandavapura', towns: ['Pandavapura', 'Chinkurali', 'Melukote'], samplePincode: '571434' },
      { name: 'Srirangapatna', towns: ['Srirangapatna', 'Arakere', 'KRS'], samplePincode: '571438' },
      { name: 'Nagamangala', towns: ['Nagamangala', 'Bellur', 'Bindiganavile'], samplePincode: '571432' },
      { name: 'Krishnarajapet', towns: ['KR Pet', 'Kikkeri', 'Bookanakere'], samplePincode: '571426' },
    ],
  },
  {
    name: 'Mysuru',
    taluks: [
      { name: 'Mysuru', towns: ['Mysuru City', 'Vijayanagar', 'Yelwal', 'Jayapura'], samplePincode: '570001' },
      { name: 'Nanjangud', towns: ['Nanjangud', 'Hullahalli', 'Biligere'], samplePincode: '571301' },
      { name: 'Hunsur', towns: ['Hunsur', 'Bilikere', 'Gavadagere'], samplePincode: '571105' },
      { name: 'Heggadadevanakote', towns: ['HD Kote', 'Antharasante', 'Hampapura'], samplePincode: '571114' },
      { name: 'Krishnarajanagara', towns: ['KR Nagar', 'Mirle', 'Chunchanakatte'], samplePincode: '571602' },
      { name: 'Periyapatna', towns: ['Periyapatna', 'Bettadapura', 'Bylakuppe'], samplePincode: '571107' },
      { name: 'Saligrama', towns: ['Saligrama', 'Hebbal'], samplePincode: '571604' },
      { name: 'Saragur', towns: ['Saragur', 'Mullur'], samplePincode: '571121' },
      { name: 'Tirumakudalu Narasipura', towns: ['T. Narasipura', 'Bannur', 'Talakadu', 'Sosale'], samplePincode: '571124' },
    ],
  },
  {
    name: 'Raichur',
    taluks: [
      { name: 'Raichur', towns: ['Raichur City', 'Yergera', 'Gillesugur'], samplePincode: '584101' },
      { name: 'Devadurga', towns: ['Devadurga', 'Gabbur', 'Jalahalli'], samplePincode: '584111' },
      { name: 'Lingsugur', towns: ['Lingsugur', 'Mudgal', 'Hutti'], samplePincode: '584122' },
      { name: 'Manvi', towns: ['Manvi', 'Kallur', 'Kurdi'], samplePincode: '584123' },
      { name: 'Maski', towns: ['Maski', 'Turvihal'], samplePincode: '584124' },
      { name: 'Sindhanur', towns: ['Sindhanur', 'Balganur', 'Jawalgera'], samplePincode: '584128' },
      { name: 'Sirwar', towns: ['Sirwar', 'Kavital'], samplePincode: '584129' },
    ],
  },
  {
    name: 'Ramanagara',
    taluks: [
      { name: 'Ramanagara', towns: ['Ramanagara Town', 'Bidadi', 'Kailancha'], samplePincode: '562159' },
      { name: 'Channapatna', towns: ['Channapatna', 'Honganaur', 'Virupakshipura'], samplePincode: '562160' },
      { name: 'Harohalli', towns: ['Harohalli', 'Maralawadi'], samplePincode: '562112' },
      { name: 'Kanakapura', towns: ['Kanakapura', 'Sathanur', 'Kodihalli'], samplePincode: '562117' },
      { name: 'Magadi', towns: ['Magadi', 'Kudur', 'Solur'], samplePincode: '562120' },
    ],
  },
  {
    name: 'Shivamogga',
    taluks: [
      { name: 'Shivamogga', towns: ['Shivamogga City', 'Kumsi', 'Gajanur'], samplePincode: '577201' },
      { name: 'Bhadravati', towns: ['Bhadravati', 'Holehonnur', 'Paper Town'], samplePincode: '577301' },
      { name: 'Hosanagara', towns: ['Hosanagara', 'Ripponpet', 'Nagara'], samplePincode: '577418' },
      { name: 'Sagar', towns: ['Sagar', 'Anandapuram', 'Talaguppa', 'Jog'], samplePincode: '577401' },
      { name: 'Shikaripura', towns: ['Shikaripura', 'Shiralakoppa'], samplePincode: '577427' },
      { name: 'Sorab', towns: ['Sorab', 'Anavatti', 'Jade'], samplePincode: '577429' },
      { name: 'Thirthahalli', towns: ['Thirthahalli', 'Agumbe', 'Konandur'], samplePincode: '577432' },
    ],
  },
  {
    name: 'Tumakuru',
    taluks: [
      { name: 'Tumakuru', towns: ['Tumakuru City', 'Kyathsandra', 'Hebbur', 'Urdigere'], samplePincode: '572101' },
      { name: 'Chikkanayakanahalli', towns: ['CN Halli', 'Huliyar', 'Kandikere'], samplePincode: '572214' },
      { name: 'Gubbi', towns: ['Gubbi', 'Chelur', 'Nittur', 'CS Pura'], samplePincode: '572216' },
      { name: 'Koratagere', towns: ['Koratagere', 'Holavanahalli'], samplePincode: '572129' },
      { name: 'Kunigal', towns: ['Kunigal', 'Huliyurdurga', 'Amruthur'], samplePincode: '572130' },
      { name: 'Madhugiri', towns: ['Madhugiri', 'Badavanahalli', 'Midigeshi'], samplePincode: '572132' },
      { name: 'Pavagada', towns: ['Pavagada', 'YN Hosakote', 'Arasikere'], samplePincode: '561202' },
      { name: 'Sira', towns: ['Sira', 'Kallambella', 'Bukkapatna'], samplePincode: '572137' },
      { name: 'Tiptur', towns: ['Tiptur', 'Nonavinakere', 'Kibbanahalli'], samplePincode: '572201' },
      { name: 'Turuvekere', towns: ['Turuvekere', 'Mayasandra', 'Dabbeghatta'], samplePincode: '572227' },
    ],
  },
  {
    name: 'Udupi',
    taluks: [
      { name: 'Udupi', towns: ['Udupi City', 'Manipal', 'Malpe', 'Hiriadka'], samplePincode: '576101' },
      { name: 'Brahmavar', towns: ['Brahmavar', 'Kota', 'Barkur', 'Saligrama'], samplePincode: '576213' },
      { name: 'Byndoor', towns: ['Byndoor', 'Kollur', 'Shiroor'], samplePincode: '576214' },
      { name: 'Hebri', towns: ['Hebri', 'Chara', 'Muniyalu'], samplePincode: '576112' },
      { name: 'Kapu', towns: ['Kapu', 'Padubidri', 'Shirva'], samplePincode: '574106' },
      { name: 'Karkala', towns: ['Karkala', 'Bailur', 'Nitte', 'Moodubelle'], samplePincode: '574104' },
      { name: 'Kundapura', towns: ['Kundapura', 'Koteshwara', 'Vandse', 'Siddapura'], samplePincode: '576201' },
    ],
  },
  {
    name: 'Uttara Kannada',
    taluks: [
      { name: 'Karwar', towns: ['Karwar', 'Sadashivgad', 'Kadra'], samplePincode: '581301' },
      { name: 'Ankola', towns: ['Ankola', 'Hattikeri', 'Gokarna Road'], samplePincode: '581314' },
      { name: 'Bhatkal', towns: ['Bhatkal', 'Murdeshwar', 'Shirali'], samplePincode: '581320' },
      { name: 'Dandeli', towns: ['Dandeli', 'Ambewadi'], samplePincode: '581325' },
      { name: 'Haliyal', towns: ['Haliyal', 'Sambrani'], samplePincode: '581329' },
      { name: 'Honnavar', towns: ['Honnavar', 'Manki', 'Karki'], samplePincode: '581334' },
      { name: 'Joida', towns: ['Joida', 'Ramnagar'], samplePincode: '581186' },
      { name: 'Kumta', towns: ['Kumta', 'Gokarna', 'Mirjan'], samplePincode: '581343' },
      { name: 'Mundgod', towns: ['Mundgod', 'Pala'], samplePincode: '581349' },
      { name: 'Siddapur', towns: ['Siddapur', 'Kansur'], samplePincode: '581355' },
      { name: 'Sirsi', towns: ['Sirsi', 'Banavasi', 'Yekkambi'], samplePincode: '581401' },
      { name: 'Yellapur', towns: ['Yellapur', 'Kirwatti'], samplePincode: '581359' },
    ],
  },
  {
    name: 'Vijayapura',
    taluks: [
      { name: 'Vijayapura', towns: ['Vijayapura City', 'Hitnalli', 'Nagthan'], samplePincode: '586101' },
      { name: 'Almel', towns: ['Almel', 'Kadani'], samplePincode: '586202' },
      { name: 'Babaleshwar', towns: ['Babaleshwar', 'Sarawad'], samplePincode: '586113' },
      { name: 'Basavana Bagewadi', towns: ['Basavana Bagewadi', 'Managuli', 'Kudagi'], samplePincode: '586203' },
      { name: 'Chadchan', towns: ['Chadchan', 'Hattalli'], samplePincode: '586205' },
      { name: 'Devara Hippargi', towns: ['Devara Hippargi', 'Kalkeri'], samplePincode: '586115' },
      { name: 'Indi', towns: ['Indi', 'Horti', 'Lachyan'], samplePincode: '586209' },
      { name: 'Kolhar', towns: ['Kolhar', 'Korti'], samplePincode: '586210' },
      { name: 'Muddebihal', towns: ['Muddebihal', 'Nalatwad'], samplePincode: '586212' },
      { name: 'Nidagundi', towns: ['Nidagundi', 'Almatti'], samplePincode: '586213' },
      { name: 'Sindagi', towns: ['Sindagi', 'Moratagi'], samplePincode: '586128' },
      { name: 'Talikoti', towns: ['Talikoti', 'Minajagi'], samplePincode: '586214' },
      { name: 'Tikota', towns: ['Tikota', 'Kanamadi'], samplePincode: '586130' },
    ],
  },
  {
    name: 'Vijayanagara',
    taluks: [
      { name: 'Hosapete', towns: ['Hosapete City', 'Kamalapura', 'Hampi', 'Mariyammanahalli'], samplePincode: '583201' },
      { name: 'Hagaribommanahalli', towns: ['Hagaribommanahalli', 'Kogali'], samplePincode: '583212' },
      { name: 'Harapanahalli', towns: ['Harapanahalli', 'Telagi', 'Arasikere'], samplePincode: '583131' },
      { name: 'Hoovina Hadagali', towns: ['Hoovina Hadagali', 'Ittagi', 'Hirehadagali'], samplePincode: '583219' },
      { name: 'Kotturu', towns: ['Kotturu', 'Ujjini'], samplePincode: '583134' },
      { name: 'Kudligi', towns: ['Kudligi', 'Gudekote'], samplePincode: '583135' },
    ],
  },
  {
    name: 'Yadgir',
    taluks: [
      { name: 'Yadgir', towns: ['Yadgir City', 'Saidapur', 'Hattikuni'], samplePincode: '585201' },
      { name: 'Gurmitkal', towns: ['Gurmitkal', 'Konkal'], samplePincode: '585214' },
      { name: 'Hunasagi', towns: ['Hunasagi', 'Kakkera'], samplePincode: '585215' },
      { name: 'Shahapur', towns: ['Shahapur', 'Gogi', 'Bheemarayanagudi'], samplePincode: '585223' },
      { name: 'Shorapur', towns: ['Shorapur', 'Kembhavi', 'Kodekal'], samplePincode: '585224' },
      { name: 'Wadagera', towns: ['Wadagera', 'Hayyal'], samplePincode: '585355' },
    ],
  },
];

function simpleDistricts(items: Array<[string, string[], string]>): DistrictEntry[] {
  return items.map(([name, talukNames, pin]) => ({
    name,
    taluks: talukNames.map((t) => ({ name: t, towns: [t], samplePincode: pin })),
  }));
}

export const INDIA_LOCATIONS: StateEntry[] = [
  { name: 'Karnataka', districts: KARNATAKA_DISTRICTS },
  {
    name: 'Maharashtra',
    districts: simpleDistricts([
      ['Pune', ['Haveli', 'Kothrud', 'Baramati', 'Mulshi', 'Maval'], '411038'],
      ['Mumbai', ['Andheri', 'Borivali', 'Kurla', 'Dadar'], '400001'],
      ['Kolhapur', ['Karveer', 'Ichalkaranji', 'Kagal', 'Shiroli'], '416122'],
      ['Nashik', ['Nashik', 'Niphad', 'Ozar', 'Sinnar'], '422206'],
      ['Nagpur', ['Nagpur Urban', 'Kamptee', 'Hingna'], '440001'],
      ['Satara', ['Satara', 'Karad', 'Wai', 'Phaltan'], '415001'],
      ['Sangli', ['Miraj', 'Walwa', 'Tasgaon'], '416416'],
    ]),
  },
  {
    name: 'Tamil Nadu',
    districts: simpleDistricts([
      ['Chennai', ['Guindy', 'Adyar', 'Ambattur', 'Mylapore'], '600032'],
      ['Coimbatore', ['Pollachi', 'Mettupalayam', 'Sulur', 'Coimbatore South'], '642004'],
      ['Tiruchirappalli', ['Lalgudi', 'Srirangam', 'Manapparai'], '621712'],
      ['Madurai', ['Madurai South', 'Melur', 'Thirumangalam'], '625001'],
      ['Salem', ['Salem', 'Attur', 'Mettur'], '636001'],
      ['Erode', ['Erode', 'Gobichettipalayam', 'Bhavani'], '638001'],
    ]),
  },
  {
    name: 'Telangana',
    districts: simpleDistricts([
      ['Hyderabad', ['Banjara Hills', 'Secunderabad', 'Charminar', 'Serilingampally'], '500034'],
      ['Warangal', ['Hanamkonda', 'Kazipet', 'Narsampet'], '506001'],
      ['Nizamabad', ['Nizamabad', 'Bodhan', 'Armoor'], '503001'],
      ['Khammam', ['Khammam', 'Kalluru', 'Madhira'], '507001'],
      ['Karimnagar', ['Karimnagar', 'Huzurabad', 'Jammikunta'], '505001'],
    ]),
  },
  {
    name: 'Andhra Pradesh',
    districts: simpleDistricts([
      ['Visakhapatnam', ['Visakhapatnam', 'Anakapalli', 'Bheemunipatnam'], '530001'],
      ['Vijayawada', ['Vijayawada Central', 'Gannavaram', 'Mylavaram'], '520001'],
      ['Guntur', ['Guntur', 'Tenali', 'Mangalagiri'], '522001'],
      ['Tirupati', ['Tirupati Urban', 'Chandragiri', 'Srikalahasti'], '517501'],
      ['Kurnool', ['Kurnool', 'Adoni', 'Nandyal'], '518001'],
    ]),
  },
  {
    name: 'Kerala',
    districts: simpleDistricts([
      ['Ernakulam', ['Kalamassery', 'Aluva', 'Kochi', 'Muvattupuzha'], '683104'],
      ['Kozhikode', ['Vadakara', 'Koyilandy', 'Kozhikode'], '673308'],
      ['Thrissur', ['Chalakudy', 'Irinjalakuda', 'Thrissur'], '680308'],
      ['Thiruvananthapuram', ['Neyyattinkara', 'Nedumangad', 'Thiruvananthapuram'], '695001'],
      ['Palakkad', ['Palakkad', 'Ottapalam', 'Chittur'], '678001'],
    ]),
  },
  {
    name: 'Gujarat',
    districts: simpleDistricts([
      ['Ahmedabad', ['Naroda', 'Daskroi', 'Sanand', 'Bavla'], '382330'],
      ['Rajkot', ['Gondal', 'Rajkot', 'Jetpur'], '360311'],
      ['Anand', ['Petlad', 'Borsad', 'Anand'], '388310'],
      ['Surat', ['Surat City', 'Bardoli', 'Kamrej'], '395001'],
      ['Vadodara', ['Vadodara', 'Padra', 'Dabhoi'], '390001'],
    ]),
  },
  {
    name: 'Punjab',
    districts: simpleDistricts([
      ['Ludhiana', ['Ludhiana East', 'Jagraon', 'Khanna', 'Samrala'], '141010'],
      ['Amritsar', ['Amritsar', 'Ajnala', 'Baba Bakala'], '143001'],
      ['Jalandhar', ['Jalandhar', 'Nakodar', 'Phillaur'], '144001'],
      ['Patiala', ['Patiala', 'Nabha', 'Rajpura'], '147001'],
    ]),
  },
  {
    name: 'Haryana',
    districts: simpleDistricts([
      ['Karnal', ['Nilokheri', 'Karnal', 'Gharaunda', 'Assandh'], '132116'],
      ['Gurugram', ['Gurugram', 'Sohna', 'Pataudi'], '122001'],
      ['Hisar', ['Hisar', 'Hansi', 'Barwala'], '125001'],
      ['Ambala', ['Ambala', 'Naraingarh', 'Barara'], '134003'],
    ]),
  },
  {
    name: 'Uttar Pradesh',
    districts: simpleDistricts([
      ['Lucknow', ['Lucknow', 'Malihabad', 'Mohanlalganj'], '226001'],
      ['Varanasi', ['Varanasi', 'Pindra', 'Raja Talab'], '221001'],
      ['Kanpur', ['Kanpur Nagar', 'Bilhaur', 'Ghatampur'], '208001'],
      ['Meerut', ['Meerut', 'Mawana', 'Sardhana'], '250001'],
      ['Agra', ['Agra', 'Fatehabad', 'Kiraoli'], '282001'],
    ]),
  },
  {
    name: 'West Bengal',
    districts: simpleDistricts([
      ['Kolkata', ['Kolkata Central', 'Alipore', 'Salt Lake'], '700001'],
      ['Howrah', ['Howrah', 'Uluberia', 'Bally'], '711101'],
      ['Siliguri', ['Matigara', 'Naxalbari', 'Siliguri'], '734001'],
      ['Bardhaman', ['Bardhaman', 'Kalna', 'Katwa'], '713101'],
    ]),
  },
  {
    name: 'Odisha',
    districts: simpleDistricts([
      ['Bhubaneswar', ['Bhubaneswar', 'Jatni', 'Khordha'], '751001'],
      ['Cuttack', ['Cuttack', 'Athagarh', 'Banki'], '753001'],
      ['Puri', ['Puri', 'Konark', 'Pipili'], '752001'],
      ['Sambalpur', ['Sambalpur', 'Rairakhol', 'Kuchinda'], '768001'],
    ]),
  },
  {
    name: 'Assam',
    districts: simpleDistricts([
      ['Guwahati', ['Dispur', 'Guwahati', 'Sonapur'], '781001'],
      ['Jorhat', ['Jorhat', 'Titabor', 'Teok'], '785001'],
      ['Dibrugarh', ['Dibrugarh', 'Naharkatiya', 'Chabua'], '786001'],
      ['Silchar', ['Silchar', 'Lakhipur', 'Sonai'], '788001'],
    ]),
  },
  {
    name: 'Rajasthan',
    districts: simpleDistricts([
      ['Jaipur', ['Jaipur', 'Amber', 'Sanganer'], '302001'],
      ['Udaipur', ['Girwa', 'Mavli', 'Vallabhnagar'], '313001'],
      ['Jodhpur', ['Jodhpur', 'Osian', 'Bilara'], '342001'],
      ['Kota', ['Ladpura', 'Ramganj Mandi', 'Sangod'], '324001'],
    ]),
  },
  {
    name: 'Madhya Pradesh',
    districts: simpleDistricts([
      ['Indore', ['Indore', 'Mhow', 'Depalpur'], '452001'],
      ['Bhopal', ['Huzur', 'Berasia'], '462001'],
      ['Jabalpur', ['Jabalpur', 'Patan', 'Sihora'], '482001'],
      ['Ujjain', ['Ujjain', 'Nagda', 'Barnagar'], '456001'],
    ]),
  },
  {
    name: 'Bihar',
    districts: simpleDistricts([
      ['Patna', ['Patna Sadar', 'Danapur', 'Barh'], '800001'],
      ['Gaya', ['Gaya Town', 'Bodh Gaya', 'Sherghati'], '823001'],
      ['Muzaffarpur', ['Muzaffarpur', 'Kanti', 'Motipur'], '842001'],
    ]),
  },
  {
    name: 'Delhi',
    districts: simpleDistricts([
      ['New Delhi', ['Chanakyapuri', 'Connaught Place', 'Vasant Vihar'], '110001'],
      ['South Delhi', ['Hauz Khas', 'Saket', 'Mehrauli'], '110017'],
      ['North Delhi', ['Civil Lines', 'Model Town', 'Narela'], '110054'],
    ]),
  },
];

export function getStates(): string[] {
  return INDIA_LOCATIONS.map((s) => s.name);
}

export function getDistrictsForState(stateName: string): DistrictEntry[] {
  return INDIA_LOCATIONS.find((s) => s.name === stateName)?.districts || [];
}

export function getDistrictNamesForState(stateName: string): string[] {
  return getDistrictsForState(stateName).map((d) => d.name);
}

export function getTaluksForDistrict(stateName: string, districtName: string): TalukEntry[] {
  const dist = getDistrictsForState(stateName).find(
    (d) => d.name.toLowerCase() === districtName.trim().toLowerCase()
  );
  return dist?.taluks || [];
}

export function getTownsForTaluk(stateName: string, districtName: string, talukName: string): string[] {
  const taluk = getTaluksForDistrict(stateName, districtName).find(
    (t) => t.name.toLowerCase() === talukName.trim().toLowerCase()
  );
  return taluk?.towns || [];
}

export function getSamplePincodeForTaluk(stateName: string, districtName: string, talukName: string): string {
  const taluk = getTaluksForDistrict(stateName, districtName).find(
    (t) => t.name.toLowerCase() === talukName.trim().toLowerCase()
  );
  return taluk?.samplePincode || '';
}

export const STATE_DISTRICT_MAP: Record<string, string[]> = Object.fromEntries(
  INDIA_LOCATIONS.map((s) => [s.name, s.districts.map((d) => d.name)])
);
