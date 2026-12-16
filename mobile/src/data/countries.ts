export interface CountryOption {
  code: string;
  name: string;
  aliases?: string[];
  flag: string;
  currency: string;
  defaultCity: string;
  defaultLat: number;
  defaultLon: number;
}

export const POPULAR_COUNTRY_CODES = ['ES', 'FR', 'CH', 'GB', 'US', 'AU'];

type CountryTuple = [
  code: string,
  name: string,
  flag: string,
  currency: string,
  defaultCity: string,
  defaultLat: number,
  defaultLon: number,
  aliases?: string[],
];

const RAW_COUNTRIES: CountryTuple[] = [
  ['AF', 'Afghanistan', '🇦🇫', 'AFN', 'Kabul', 34.5553, 69.2075],
  ['AL', 'Albania', '🇦🇱', 'ALL', 'Tirana', 41.3275, 19.8187, ['Shqiperia']],
  ['DZ', 'Algeria', '🇩🇿', 'DZD', 'Algiers', 36.7538, 3.0588, ['Algerie']],
  ['AD', 'Andorra', '🇦🇩', 'EUR', 'Andorra la Vella', 42.5063, 1.5218],
  ['AO', 'Angola', '🇦🇴', 'AOA', 'Luanda', -8.839, 13.2894],
  ['AG', 'Antigua and Barbuda', '🇦🇬', 'XCD', "Saint John's", 17.1274, -61.8468],
  ['AR', 'Argentina', '🇦🇷', 'ARS', 'Buenos Aires', -34.6037, -58.3816],
  ['AM', 'Armenia', '🇦🇲', 'AMD', 'Yerevan', 40.1872, 44.5152],
  ['AU', 'Australia', '🇦🇺', 'AUD', 'Sydney', -33.8688, 151.2093, ['Aussie']],
  ['AT', 'Austria', '🇦🇹', 'EUR', 'Vienna', 48.2082, 16.3738, ['Österreich', 'Osterreich']],
  ['AZ', 'Azerbaijan', '🇦🇿', 'AZN', 'Baku', 40.4093, 49.8671],
  ['BS', 'Bahamas', '🇧🇸', 'BSD', 'Nassau', 25.048, -77.3554, ['The Bahamas']],
  ['BH', 'Bahrain', '🇧🇭', 'BHD', 'Manama', 26.2285, 50.586],
  ['BD', 'Bangladesh', '🇧🇩', 'BDT', 'Dhaka', 23.8103, 90.4125],
  ['BB', 'Barbados', '🇧🇧', 'BBD', 'Bridgetown', 13.0975, -59.6167],
  ['BY', 'Belarus', '🇧🇾', 'BYN', 'Minsk', 53.9006, 27.559],
  ['BE', 'Belgium', '🇧🇪', 'EUR', 'Brussels', 50.8503, 4.3517, ['Belgique', 'België', 'Belgie']],
  ['BZ', 'Belize', '🇧🇿', 'BZD', 'Belize City', 17.5046, -88.1962],
  ['BJ', 'Benin', '🇧🇯', 'XOF', 'Cotonou', 6.3703, 2.3912],
  ['BT', 'Bhutan', '🇧🇹', 'BTN', 'Thimphu', 27.4728, 89.639],
  ['BO', 'Bolivia', '🇧🇴', 'BOB', 'La Paz', -16.4897, -68.1193],
  ['BA', 'Bosnia and Herzegovina', '🇧🇦', 'BAM', 'Sarajevo', 43.8563, 18.4131, ['Bosnia']],
  ['BW', 'Botswana', '🇧🇼', 'BWP', 'Gaborone', -24.6282, 25.9231],
  ['BR', 'Brazil', '🇧🇷', 'BRL', 'São Paulo', -23.5505, -46.6333, ['Brasil']],
  ['BN', 'Brunei', '🇧🇳', 'BND', 'Bandar Seri Begawan', 4.9031, 114.9398],
  ['BG', 'Bulgaria', '🇧🇬', 'EUR', 'Sofia', 42.6977, 23.3219],
  ['BF', 'Burkina Faso', '🇧🇫', 'XOF', 'Ouagadougou', 12.3714, -1.5197],
  ['BI', 'Burundi', '🇧🇮', 'BIF', 'Bujumbura', -3.3614, 29.3599],
  ['CV', 'Cabo Verde', '🇨🇻', 'CVE', 'Praia', 14.933, -23.5133, ['Cape Verde']],
  ['KH', 'Cambodia', '🇰🇭', 'KHR', 'Phnom Penh', 11.5564, 104.9282],
  ['CM', 'Cameroon', '🇨🇲', 'XAF', 'Douala', 4.0511, 9.7679, ['Cameroun']],
  ['CA', 'Canada', '🇨🇦', 'CAD', 'Toronto', 43.6532, -79.3832],
  ['CF', 'Central African Republic', '🇨🇫', 'XAF', 'Bangui', 4.3947, 18.5582],
  ['TD', 'Chad', '🇹🇩', 'XAF', "N'Djamena", 12.1348, 15.0557],
  ['CL', 'Chile', '🇨🇱', 'CLP', 'Santiago', -33.4489, -70.6693],
  ['CN', 'China', '🇨🇳', 'CNY', 'Shanghai', 31.2304, 121.4737],
  ['CO', 'Colombia', '🇨🇴', 'COP', 'Bogotá', 4.711, -74.0721],
  ['KM', 'Comoros', '🇰🇲', 'KMF', 'Moroni', -11.7172, 43.2473],
  ['CG', 'Congo', '🇨🇬', 'XAF', 'Brazzaville', -4.2634, 15.2429, ['Republic of the Congo']],
  ['CD', 'DR Congo', '🇨🇩', 'CDF', 'Kinshasa', -4.4419, 15.2663, ['Democratic Republic of the Congo', 'DRC']],
  ['CR', 'Costa Rica', '🇨🇷', 'CRC', 'San José', 9.9281, -84.0907],
  ['CI', 'Côte d’Ivoire', '🇨🇮', 'XOF', 'Abidjan', 5.36, -4.0083, ['Ivory Coast', "Cote d'Ivoire"]],
  ['HR', 'Croatia', '🇭🇷', 'EUR', 'Zagreb', 45.815, 15.9819, ['Hrvatska']],
  ['CU', 'Cuba', '🇨🇺', 'CUP', 'Havana', 23.1136, -82.3666],
  ['CY', 'Cyprus', '🇨🇾', 'EUR', 'Nicosia', 35.1856, 33.3823],
  ['CZ', 'Czechia', '🇨🇿', 'CZK', 'Prague', 50.0755, 14.4378, ['Czech Republic', 'Česko']],
  ['DK', 'Denmark', '🇩🇰', 'DKK', 'Copenhagen', 55.6761, 12.5683, ['Danmark']],
  ['DJ', 'Djibouti', '🇩🇯', 'DJF', 'Djibouti', 11.5721, 43.1456],
  ['DM', 'Dominica', '🇩🇲', 'XCD', 'Roseau', 15.3092, -61.3794],
  ['DO', 'Dominican Republic', '🇩🇴', 'DOP', 'Santo Domingo', 18.4861, -69.9312],
  ['EC', 'Ecuador', '🇪🇨', 'USD', 'Quito', -0.1807, -78.4678],
  ['EG', 'Egypt', '🇪🇬', 'EGP', 'Cairo', 30.0444, 31.2357, ['Misr']],
  ['SV', 'El Salvador', '🇸🇻', 'USD', 'San Salvador', 13.6929, -89.2182],
  ['GQ', 'Equatorial Guinea', '🇬🇶', 'XAF', 'Malabo', 3.7504, 8.7371],
  ['ER', 'Eritrea', '🇪🇷', 'ERN', 'Asmara', 15.3229, 38.9251],
  ['EE', 'Estonia', '🇪🇪', 'EUR', 'Tallinn', 59.437, 24.7536, ['Eesti']],
  ['SZ', 'Eswatini', '🇸🇿', 'SZL', 'Mbabane', -26.3054, 31.1367, ['Swaziland']],
  ['ET', 'Ethiopia', '🇪🇹', 'ETB', 'Addis Ababa', 9.032, 38.7469],
  ['FJ', 'Fiji', '🇫🇯', 'FJD', 'Suva', -18.1248, 178.4501],
  ['FI', 'Finland', '🇫🇮', 'EUR', 'Helsinki', 60.1699, 24.9384, ['Suomi']],
  ['FR', 'France', '🇫🇷', 'EUR', 'Paris', 48.8566, 2.3522, ['République française']],
  ['GA', 'Gabon', '🇬🇦', 'XAF', 'Libreville', 0.4162, 9.4673],
  ['GM', 'Gambia', '🇬🇲', 'GMD', 'Banjul', 13.4549, -16.579, ['The Gambia']],
  ['GE', 'Georgia', '🇬🇪', 'GEL', 'Tbilisi', 41.7151, 44.8271],
  ['DE', 'Germany', '🇩🇪', 'EUR', 'Berlin', 52.52, 13.405, ['Deutschland']],
  ['GH', 'Ghana', '🇬🇭', 'GHS', 'Accra', 5.6037, -0.187],
  ['GR', 'Greece', '🇬🇷', 'EUR', 'Athens', 37.9838, 23.7275, ['Hellas']],
  ['GD', 'Grenada', '🇬🇩', 'XCD', "Saint George's", 12.0561, -61.7488],
  ['GT', 'Guatemala', '🇬🇹', 'GTQ', 'Guatemala City', 14.6349, -90.5069],
  ['GN', 'Guinea', '🇬🇳', 'GNF', 'Conakry', 9.6412, -13.5784],
  ['GW', 'Guinea-Bissau', '🇬🇼', 'XOF', 'Bissau', 11.8817, -15.6178],
  ['GY', 'Guyana', '🇬🇾', 'GYD', 'Georgetown', 6.8013, -58.1551],
  ['HT', 'Haiti', '🇭🇹', 'HTG', 'Port-au-Prince', 18.5944, -72.3074],
  ['HN', 'Honduras', '🇭🇳', 'HNL', 'Tegucigalpa', 14.0723, -87.1921],
  ['HK', 'Hong Kong', '🇭🇰', 'HKD', 'Hong Kong', 22.3193, 114.1694],
  ['HU', 'Hungary', '🇭🇺', 'HUF', 'Budapest', 47.4979, 19.0402, ['Magyarország']],
  ['IS', 'Iceland', '🇮🇸', 'ISK', 'Reykjavik', 64.1466, -21.9426, ['Ísland']],
  ['IN', 'India', '🇮🇳', 'INR', 'Mumbai', 19.076, 72.8777, ['Bharat']],
  ['ID', 'Indonesia', '🇮🇩', 'IDR', 'Jakarta', -6.2088, 106.8456],
  ['IR', 'Iran', '🇮🇷', 'IRR', 'Tehran', 35.6892, 51.389],
  ['IQ', 'Iraq', '🇮🇶', 'IQD', 'Baghdad', 33.3152, 44.3661],
  ['IE', 'Ireland', '🇮🇪', 'EUR', 'Dublin', 53.3498, -6.2603, ['Éire', 'Eire']],
  ['IL', 'Israel', '🇮🇱', 'ILS', 'Tel Aviv', 32.0853, 34.7818],
  ['IT', 'Italy', '🇮🇹', 'EUR', 'Milan', 45.4642, 9.19, ['Italia']],
  ['JM', 'Jamaica', '🇯🇲', 'JMD', 'Kingston', 17.9714, -76.7936],
  ['JP', 'Japan', '🇯🇵', 'JPY', 'Tokyo', 35.6762, 139.6503, ['Nihon', 'Nippon']],
  ['JO', 'Jordan', '🇯🇴', 'JOD', 'Amman', 31.9454, 35.9284],
  ['KZ', 'Kazakhstan', '🇰🇿', 'KZT', 'Almaty', 43.222, 76.8512],
  ['KE', 'Kenya', '🇰🇪', 'KES', 'Nairobi', -1.2921, 36.8219],
  ['KI', 'Kiribati', '🇰🇮', 'AUD', 'Tarawa', 1.3291, 172.979],
  ['XK', 'Kosovo', '🇽🇰', 'EUR', 'Pristina', 42.6629, 21.1655],
  ['KW', 'Kuwait', '🇰🇼', 'KWD', 'Kuwait City', 29.3759, 47.9774],
  ['KG', 'Kyrgyzstan', '🇰🇬', 'KGS', 'Bishkek', 42.8746, 74.5698],
  ['LA', 'Laos', '🇱🇦', 'LAK', 'Vientiane', 17.9757, 102.6331],
  ['LV', 'Latvia', '🇱🇻', 'EUR', 'Riga', 56.9496, 24.1052, ['Latvija']],
  ['LB', 'Lebanon', '🇱🇧', 'LBP', 'Beirut', 33.8938, 35.5018, ['Liban']],
  ['LS', 'Lesotho', '🇱🇸', 'LSL', 'Maseru', -29.3167, 27.4833],
  ['LR', 'Liberia', '🇱🇷', 'LRD', 'Monrovia', 6.3156, -10.8074],
  ['LY', 'Libya', '🇱🇾', 'LYD', 'Tripoli', 32.8872, 13.1913],
  ['LI', 'Liechtenstein', '🇱🇮', 'CHF', 'Vaduz', 47.141, 9.5209],
  ['LT', 'Lithuania', '🇱🇹', 'EUR', 'Vilnius', 54.6872, 25.2797, ['Lietuva']],
  ['LU', 'Luxembourg', '🇱🇺', 'EUR', 'Luxembourg City', 49.6116, 6.1319],
  ['MG', 'Madagascar', '🇲🇬', 'MGA', 'Antananarivo', -18.8792, 47.5079],
  ['MW', 'Malawi', '🇲🇼', 'MWK', 'Lilongwe', -13.9626, 33.7741],
  ['MY', 'Malaysia', '🇲🇾', 'MYR', 'Kuala Lumpur', 3.139, 101.6869],
  ['MV', 'Maldives', '🇲🇻', 'MVR', 'Malé', 4.1755, 73.5093],
  ['ML', 'Mali', '🇲🇱', 'XOF', 'Bamako', 12.6392, -8.0029],
  ['MT', 'Malta', '🇲🇹', 'EUR', 'Valletta', 35.8989, 14.5146],
  ['MH', 'Marshall Islands', '🇲🇭', 'USD', 'Majuro', 7.1164, 171.1858],
  ['MR', 'Mauritania', '🇲🇷', 'MRU', 'Nouakchott', 18.0735, -15.9582],
  ['MU', 'Mauritius', '🇲🇺', 'MUR', 'Port Louis', -20.1609, 57.5012],
  ['MX', 'Mexico', '🇲🇽', 'MXN', 'Mexico City', 19.4326, -99.1332, ['México']],
  ['FM', 'Micronesia', '🇫🇲', 'USD', 'Palikir', 6.9248, 158.161],
  ['MD', 'Moldova', '🇲🇩', 'MDL', 'Chișinău', 47.0105, 28.8638],
  ['MC', 'Monaco', '🇲🇨', 'EUR', 'Monaco', 43.7384, 7.4246],
  ['MN', 'Mongolia', '🇲🇳', 'MNT', 'Ulaanbaatar', 47.8864, 106.9057],
  ['ME', 'Montenegro', '🇲🇪', 'EUR', 'Podgorica', 42.4304, 19.2594],
  ['MA', 'Morocco', '🇲🇦', 'MAD', 'Casablanca', 33.5731, -7.5898, ['Maroc', 'Marruecos']],
  ['MZ', 'Mozambique', '🇲🇿', 'MZN', 'Maputo', -25.9692, 32.5732],
  ['MM', 'Myanmar', '🇲🇲', 'MMK', 'Yangon', 16.8661, 96.1951, ['Burma']],
  ['NA', 'Namibia', '🇳🇦', 'NAD', 'Windhoek', -22.5609, 17.0658],
  ['NR', 'Nauru', '🇳🇷', 'AUD', 'Yaren', -0.5477, 166.9209],
  ['NP', 'Nepal', '🇳🇵', 'NPR', 'Kathmandu', 27.7172, 85.324],
  ['NL', 'Netherlands', '🇳🇱', 'EUR', 'Amsterdam', 52.3676, 4.9041, ['Holland', 'Nederland', 'The Netherlands']],
  ['NZ', 'New Zealand', '🇳🇿', 'NZD', 'Auckland', -36.8485, 174.7633, ['NZ', 'Aotearoa']],
  ['NI', 'Nicaragua', '🇳🇮', 'NIO', 'Managua', 12.1149, -86.2362],
  ['NE', 'Niger', '🇳🇪', 'XOF', 'Niamey', 13.5116, 2.1254],
  ['NG', 'Nigeria', '🇳🇬', 'NGN', 'Lagos', 6.5244, 3.3792],
  ['KP', 'North Korea', '🇰🇵', 'KPW', 'Pyongyang', 39.0392, 125.7625],
  ['MK', 'North Macedonia', '🇲🇰', 'MKD', 'Skopje', 41.9973, 21.428],
  ['NO', 'Norway', '🇳🇴', 'NOK', 'Oslo', 59.9139, 10.7522, ['Norge']],
  ['OM', 'Oman', '🇴🇲', 'OMR', 'Muscat', 23.588, 58.3829],
  ['PK', 'Pakistan', '🇵🇰', 'PKR', 'Lahore', 31.5204, 74.3587],
  ['PW', 'Palau', '🇵🇼', 'USD', 'Ngerulmud', 7.5006, 134.6242],
  ['PS', 'Palestine', '🇵🇸', 'ILS', 'Ramallah', 31.9038, 35.2034],
  ['PA', 'Panama', '🇵🇦', 'PAB', 'Panama City', 8.9824, -79.5199],
  ['PG', 'Papua New Guinea', '🇵🇬', 'PGK', 'Port Moresby', -9.4438, 147.1803],
  ['PY', 'Paraguay', '🇵🇾', 'PYG', 'Asunción', -25.2637, -57.5759],
  ['PE', 'Peru', '🇵🇪', 'PEN', 'Lima', -12.0464, -77.0428, ['Perú']],
  ['PH', 'Philippines', '🇵🇭', 'PHP', 'Manila', 14.5995, 120.9842],
  ['PL', 'Poland', '🇵🇱', 'PLN', 'Warsaw', 52.2297, 21.0122, ['Polska']],
  ['PT', 'Portugal', '🇵🇹', 'EUR', 'Lisbon', 38.7223, -9.1393],
  ['PR', 'Puerto Rico', '🇵🇷', 'USD', 'San Juan', 18.4655, -66.1057],
  ['QA', 'Qatar', '🇶🇦', 'QAR', 'Doha', 25.2854, 51.531],
  ['RO', 'Romania', '🇷🇴', 'RON', 'Bucharest', 44.4268, 26.1025, ['România']],
  ['RU', 'Russia', '🇷🇺', 'RUB', 'Moscow', 55.7558, 37.6173, ['Russian Federation', 'Россия']],
  ['RW', 'Rwanda', '🇷🇼', 'RWF', 'Kigali', -1.9441, 30.0619],
  ['KN', 'Saint Kitts and Nevis', '🇰🇳', 'XCD', 'Basseterre', 17.3026, -62.7177],
  ['LC', 'Saint Lucia', '🇱🇨', 'XCD', 'Castries', 14.0101, -60.9875],
  ['VC', 'Saint Vincent', '🇻🇨', 'XCD', 'Kingstown', 13.1579, -61.2248, ['Saint Vincent and the Grenadines']],
  ['WS', 'Samoa', '🇼🇸', 'WST', 'Apia', -13.8507, -171.7514],
  ['SM', 'San Marino', '🇸🇲', 'EUR', 'San Marino', 43.9424, 12.4578],
  ['ST', 'São Tomé and Príncipe', '🇸🇹', 'STN', 'São Tomé', 0.3365, 6.7273],
  ['SA', 'Saudi Arabia', '🇸🇦', 'SAR', 'Riyadh', 24.7136, 46.6753, ['KSA']],
  ['SN', 'Senegal', '🇸🇳', 'XOF', 'Dakar', 14.7167, -17.4677],
  ['RS', 'Serbia', '🇷🇸', 'RSD', 'Belgrade', 44.7866, 20.4489, ['Srbija']],
  ['SC', 'Seychelles', '🇸🇨', 'SCR', 'Victoria', -4.6191, 55.4513],
  ['SL', 'Sierra Leone', '🇸🇱', 'SLE', 'Freetown', 8.4657, -13.2317],
  ['SG', 'Singapore', '🇸🇬', 'SGD', 'Singapore', 1.3521, 103.8198],
  ['SK', 'Slovakia', '🇸🇰', 'EUR', 'Bratislava', 48.1486, 17.1077, ['Slovensko']],
  ['SI', 'Slovenia', '🇸🇮', 'EUR', 'Ljubljana', 46.0569, 14.5058, ['Slovenija']],
  ['SB', 'Solomon Islands', '🇸🇧', 'SBD', 'Honiara', -9.4456, 159.9729],
  ['SO', 'Somalia', '🇸🇴', 'SOS', 'Mogadishu', 2.0469, 45.3182],
  ['ZA', 'South Africa', '🇿🇦', 'ZAR', 'Cape Town', -33.9249, 18.4241],
  ['KR', 'South Korea', '🇰🇷', 'KRW', 'Seoul', 37.5665, 126.978, ['Korea', 'Republic of Korea']],
  ['SS', 'South Sudan', '🇸🇸', 'SSP', 'Juba', 4.8594, 31.5713],
  ['ES', 'Spain', '🇪🇸', 'EUR', 'Madrid', 40.4168, -3.7038, ['España', 'Espana']],
  ['LK', 'Sri Lanka', '🇱🇰', 'LKR', 'Colombo', 6.9271, 79.8612],
  ['SD', 'Sudan', '🇸🇩', 'SDG', 'Khartoum', 15.5007, 32.5599],
  ['SR', 'Suriname', '🇸🇷', 'SRD', 'Paramaribo', 5.852, -55.2038],
  ['SE', 'Sweden', '🇸🇪', 'SEK', 'Stockholm', 59.3293, 18.0686, ['Sverige']],
  ['CH', 'Switzerland', '🇨🇭', 'CHF', 'Zurich', 47.3769, 8.5417, ['Suisse', 'Schweiz', 'Svizzera']],
  ['SY', 'Syria', '🇸🇾', 'SYP', 'Damascus', 33.5138, 36.2765],
  ['TW', 'Taiwan', '🇹🇼', 'TWD', 'Taipei', 25.033, 121.5654],
  ['TJ', 'Tajikistan', '🇹🇯', 'TJS', 'Dushanbe', 38.5598, 68.787],
  ['TZ', 'Tanzania', '🇹🇿', 'TZS', 'Dar es Salaam', -6.7924, 39.2083],
  ['TH', 'Thailand', '🇹🇭', 'THB', 'Bangkok', 13.7563, 100.5018],
  ['TL', 'Timor-Leste', '🇹🇱', 'USD', 'Dili', -8.5569, 125.5603, ['East Timor']],
  ['TG', 'Togo', '🇹🇬', 'XOF', 'Lomé', 6.1375, 1.2123],
  ['TO', 'Tonga', '🇹🇴', 'TOP', 'Nukuʻalofa', -21.1393, -175.2049],
  ['TT', 'Trinidad and Tobago', '🇹🇹', 'TTD', 'Port of Spain', 10.6549, -61.5019],
  ['TN', 'Tunisia', '🇹🇳', 'TND', 'Tunis', 36.8065, 10.1815, ['Tunisie']],
  ['TR', 'Turkey', '🇹🇷', 'TRY', 'Istanbul', 41.0082, 28.9784, ['Türkiye', 'Turkiye']],
  ['TM', 'Turkmenistan', '🇹🇲', 'TMT', 'Ashgabat', 37.9601, 58.3261],
  ['TV', 'Tuvalu', '🇹🇻', 'AUD', 'Funafuti', -8.5211, 179.1962],
  ['UG', 'Uganda', '🇺🇬', 'UGX', 'Kampala', 0.3476, 32.5825],
  ['UA', 'Ukraine', '🇺🇦', 'UAH', 'Kyiv', 50.4501, 30.5234, ['Ukrayina']],
  ['AE', 'United Arab Emirates', '🇦🇪', 'AED', 'Dubai', 25.2048, 55.2708, ['UAE', 'Dubai', 'Abu Dhabi']],
  ['GB', 'United Kingdom', '🇬🇧', 'GBP', 'London', 51.5074, -0.1278, ['UK', 'Britain', 'Great Britain', 'England', 'Scotland', 'Wales']],
  ['US', 'United States', '🇺🇸', 'USD', 'New York', 40.7128, -74.006, ['USA', 'America', 'United States of America']],
  ['UY', 'Uruguay', '🇺🇾', 'UYU', 'Montevideo', -34.9011, -56.1645],
  ['UZ', 'Uzbekistan', '🇺🇿', 'UZS', 'Tashkent', 41.2995, 69.2401],
  ['VU', 'Vanuatu', '🇻🇺', 'VUV', 'Port Vila', -17.7333, 168.3273],
  ['VA', 'Vatican City', '🇻🇦', 'EUR', 'Vatican City', 41.9029, 12.4534],
  ['VE', 'Venezuela', '🇻🇪', 'VES', 'Caracas', 10.4806, -66.9036],
  ['VN', 'Vietnam', '🇻🇳', 'VND', 'Ho Chi Minh City', 10.8231, 106.6297, ['Việt Nam']],
  ['YE', 'Yemen', '🇾🇪', 'YER', "Sana'a", 15.3694, 44.191],
  ['ZM', 'Zambia', '🇿🇲', 'ZMW', 'Lusaka', -15.3875, 28.3228],
  ['ZW', 'Zimbabwe', '🇿🇼', 'USD', 'Harare', -17.8252, 31.0335],
];

export const COUNTRIES: CountryOption[] = RAW_COUNTRIES.map(
  ([code, name, flag, currency, defaultCity, defaultLat, defaultLon, aliases]) => ({
    code,
    name,
    flag,
    currency,
    defaultCity,
    defaultLat,
    defaultLon,
    aliases,
  })
);

export function searchCountries(query: string): CountryOption[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return POPULAR_COUNTRY_CODES.map((code) => COUNTRIES.find((c) => c.code === code)).filter(
      (c): c is CountryOption => Boolean(c)
    );
  }

  const prefixMatches: CountryOption[] = [];
  const substringMatches: CountryOption[] = [];

  for (const country of COUNTRIES) {
    const nameLower = country.name.toLowerCase();
    const codeLower = country.code.toLowerCase();
    const aliasesLower = (country.aliases ?? []).map((a) => a.toLowerCase());

    const isPrefix =
      nameLower.startsWith(q) ||
      codeLower === q ||
      aliasesLower.some((a) => a.startsWith(q));

    if (isPrefix) {
      prefixMatches.push(country);
      continue;
    }

    const isSubstring =
      nameLower.includes(q) || aliasesLower.some((a) => a.includes(q));
    if (isSubstring) {
      substringMatches.push(country);
    }
  }

  return [...prefixMatches, ...substringMatches].slice(0, 25);
}

export function findExactCountry(input: string): CountryOption | undefined {
  const q = input.trim().toLowerCase();
  if (!q) return undefined;
  return COUNTRIES.find(
    (c) =>
      c.name.toLowerCase() === q ||
      c.code.toLowerCase() === q ||
      (c.aliases ?? []).some((a) => a.toLowerCase() === q)
  );
}
