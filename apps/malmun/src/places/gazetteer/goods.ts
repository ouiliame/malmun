import type { Concept, ConceptId, ItemType, LocalText, Needs } from '../../core';
/** Everything eaten, drunk, cooked or bought. One line each:
 *  id | concept | name | English | price in won or cents | unit | tags | fed,mood,warmth,rested,health | days it keeps | where it is sold
 *  A place kind sells it ('bakery'), or one sort of restaurant does ('restaurant.gukbap'). Dishes tagged 'sea' stay on the coast, apart from the market. Concepts follow the two dictionaries in src/lang. */
const KO = `
kimbap|food.gimbap|김밥|gimbap, a rice and seaweed roll|4000|piece|meal,cold|.34,.03,0,0,0|1|restaurant.bunsik,convenience
tteokbokki|food.spicy_rice_cakes|떡볶이|spicy rice cakes|5000|portion|meal,spicy,hot|.32,.07,.08,0,0|1|restaurant.bunsik
sundae|food.blood_sausage|순대|blood sausage|5000|portion|meal,meat,hot|.32,.03,.04,0,0|1|restaurant.bunsik,market
twigim|food.fritters|튀김|mixed fritters|4500|portion|snack,hot|.24,.05,.03,0,-.01|1|restaurant.bunsik
eomuk|food.fish_cake|어묵|fishcake on a stick, with broth|1500|piece|snack,fish,hot|.12,.03,.12,0,0|1|restaurant.bunsik,market
ramyeon|food.ramyeon|라면|instant noodle soup|4500|portion|meal,spicy,hot|.36,.05,.14,0,-.01|1|restaurant.bunsik
gukbap|food.pork_soup|돼지국밥|pork and rice soup|10000|portion|meal,meat,hot|.6,.06,.2,.03,.01|1|restaurant.gukbap
haejangguk|food.hangover_soup|콩나물해장국|bean-sprout soup, for the morning after|8000|portion|meal,hot|.5,.04,.2,.05,.03|1|restaurant.gukbap
kalguksu|food.knife_noodles|바지락칼국수|knife-cut noodles with clams|10000|portion|meal,noodle,shellfish,hot|.58,.06,.18,0,.01|1|restaurant.noodle
naengmyeon|food.cold_noodles|물냉면|cold buckwheat noodles|11000|portion|meal,noodle,cold|.48,.07,-.08,0,0|1|restaurant.noodle
mandu|food.dumplings|만두|dumplings|6000|portion|meal,meat,hot|.36,.05,.06,0,0|1|restaurant.noodle,restaurant.bunsik
kimchijjigae|food.kimchi_stew|김치찌개|kimchi stew|9000|portion|meal,spicy,hot|.55,.06,.18,0,.01|1|restaurant.baekban
doenjangjjigae|food.soybean_stew|된장찌개|soybean-paste stew|9000|portion|meal,hot|.52,.06,.16,0,.03|1|restaurant.baekban
bibimbap|food.bibimbap|비빔밥|rice with vegetables and chilli paste|9500|portion|meal,vegetable|.55,.05,.02,0,.03|1|restaurant.baekban
baekban|food.set_menu|백반|the day’s home-style set meal|9000|portion|meal,hot|.62,.06,.08,0,.03|1|restaurant.baekban
godeungeo|food.grilled_fish|고등어구이|grilled mackerel|12000|portion|meal,fish,hot|.56,.05,.05,0,.03|1|restaurant.baekban,restaurant.fish
hoe|food.raw_fish|모둠회|assorted raw fish|45000|portion|meal,fish,share|.6,.14,0,0,.03|1|restaurant.fish
hoedeopbap|food.raw_fish_rice|회덮밥|rice with raw fish|14000|portion|meal,fish|.56,.07,0,0,.03|1|restaurant.fish
maeuntang|food.fish_stew|매운탕|spicy fish stew|15000|portion|meal,fish,spicy,hot|.55,.07,.2,0,.02|1|restaurant.fish
samgyeopsal|food.pork_belly|삼겹살|grilled pork belly|15000|portion|meal,meat,hot,share|.6,.12,.06,0,0|1|restaurant.gogi
bulgogi|food.bulgogi|불고기|marinated grilled beef|18000|portion|meal,meat,hot|.6,.1,.06,0,.01|1|restaurant.gogi
jjajangmyeon|food.black_bean_noodles|짜장면|noodles in black bean sauce|7500|portion|meal,noodle,meat,hot|.56,.08,.05,0,0|1|restaurant.chinese
jjamppong|food.spicy_seafood_noodles|짬뽕|spicy seafood noodle soup|9500|portion|meal,noodle,spicy,shellfish,hot|.56,.06,.2,0,0|1|restaurant.chinese
tangsuyuk|food.sweet_sour_pork|탕수육|sweet and sour pork|19000|portion|meal,meat,share,hot|.5,.1,.04,0,-.01|1|restaurant.chinese
chicken|food.fried_chicken|치킨|fried chicken|20000|portion|meal,meat,share,hot|.6,.14,.04,0,-.02|1|bar
golbaengi|food.sea_snails|골뱅이무침|spicy sea-snail salad|20000|portion|meal,spicy,share|.35,.08,.02,0,0|1|bar
nogari|food.dried_pollack|노가리|grilled dried pollack|9000|portion|snack,fish,share|.15,.05,.02,0,0|3|bar
gonggibap|food.cooked_rice|공깃밥|a bowl of rice|1000|portion|side,hot|.2,0,.02,0,0|1|restaurant.baekban,restaurant.gukbap,restaurant.gogi,restaurant.fish
kimchi|food.kimchi|김치|kimchi|9000|kg|side,spicy,vegetable|.05,.02,0,0,.02|60|market,grocer
hotteok|food.sweet_pancake|호떡|sweet filled pancake|2000|piece|snack,sweet,hot|.14,.07,.08,0,0|1|market
bungeoppang|food.fish_bun|붕어빵|fish-shaped pastry with red beans|1000|piece|snack,sweet,hot,winter|.08,.06,.07,0,0|1|market
hodugwaja|food.walnut_cake|호두과자|little walnut cakes|5000|portion|snack,sweet|.14,.06,.03,0,0|3|market,station
tteok|food.rice_cake|떡|rice cakes|4000|portion|snack,sweet,gift|.2,.05,0,0,0|2|market
songpyeon|food.songpyeon|송편|half-moon rice cakes for Chuseok|7000|portion|snack,sweet,gift,festival|.22,.08,0,0,0|2|festival
tteokguk|food.rice_cake_soup|떡국|rice-cake soup for the New Year|9000|portion|meal,hot,festival|.52,.1,.18,0,.01|1|festival
bread_ko|food.white_bread|식빵|a loaf of soft white bread|4200|piece|staple|.3,.01,0,0,0|4|bakery,grocer,convenience
soboro|food.streusel_bun|소보로빵|streusel bun|2200|piece|snack,sweet|.18,.05,0,0,0|2|bakery
danpat|food.red_bean_bun|단팥빵|red-bean bun|2200|piece|snack,sweet|.18,.05,0,0,0|2|bakery
cake|food.cake|케이크|a whole cake|32000|piece|sweet,share,gift|.4,.15,0,0,-.01|3|bakery
americano|drink.americano|아메리카노|black coffee|4000|piece|coffee,hot|0,.03,.05,.09,0|1|cafe
iced_americano|drink.iced_americano|아이스 아메리카노|iced black coffee|4000|piece|coffee,cold|0,.04,-.05,.09,0|1|cafe
latte|drink.latte|카페라떼|coffee with milk|4800|piece|coffee,hot|.05,.04,.06,.08,0|1|cafe
yujacha|drink.citron_tea|유자차|citron tea|5500|piece|tea,sweet,hot|.02,.05,.12,.02,.02|1|cafe
sikhye|drink.rice_punch|식혜|sweet rice drink|3500|piece|sweet,cold|.05,.05,-.02,.01,0|3|cafe,bath
banana_milk|drink.banana_milk|바나나우유|banana milk|1800|bottle|sweet,cold|.07,.05,0,.01,0|7|convenience,bath
boiled_eggs|food.boiled_egg|삶은 달걀|boiled eggs, two|2000|portion|snack|.16,.03,.01,0,.01|3|bath,convenience
water|drink.water|생수|bottled water|1100|bottle|drink|0,0,0,.01,.01|365|convenience,grocer,station
soju|drink.soju|소주|soju|1900|bottle|alcohol|0,.09,.06,-.05,-.02|900|convenience,grocer,bar,restaurant.gogi,restaurant.fish,restaurant.gukbap
makgeolli|drink.rice_wine|막걸리|cloudy rice wine|2200|bottle|alcohol|.05,.09,.03,-.04,-.01|10|convenience,grocer,bar
beer_ko|drink.beer|맥주|beer|2500|bottle|alcohol,cold|.03,.07,-.03,-.03,-.01|300|convenience,grocer,bar,restaurant.gogi
samgak|food.triangle_gimbap|삼각김밥|triangle rice ball|1500|piece|snack,cold|.15,.02,0,0,0|1|convenience
cup_ramyeon|food.cup_ramyeon|컵라면|cup noodles|1500|piece|meal,spicy,hot|.26,.03,.12,0,-.01|180|convenience,grocer
rice|food.rice|쌀|a kilo of rice|3800|kg|ingredient,staple|0,0,0,0,0|365|grocer,market
eggs|food.egg|달걀|eggs|350|piece|ingredient|0,0,0,0,0|21|grocer,market,convenience
tofu|food.tofu|두부|a block of tofu|1800|piece|ingredient|.12,0,0,0,.01|5|grocer,market
scallion|food.green_onion|대파|a big green onion|1000|piece|ingredient,vegetable|0,0,0,0,0|8|grocer,market
onion|food.onion|양파|onion|700|piece|ingredient,vegetable|0,0,0,0,0|30|grocer,market
garlic|food.garlic|마늘|a head of garlic|600|piece|ingredient,vegetable|0,0,0,0,0|40|grocer,market
zucchini|food.zucchini|애호박|Korean courgette|1800|piece|ingredient,vegetable|0,0,0,0,0|7|grocer,market
cabbage|food.cabbage|배추|napa cabbage|3500|piece|ingredient,vegetable|0,0,0,0,0|14|grocer,market
radish|food.radish|무|white radish|2000|piece|ingredient,vegetable|0,0,0,0,0|20|grocer,market
potato|food.potato|감자|potato|500|piece|ingredient,vegetable|0,0,0,0,0|40|grocer,market
seaweed|food.seaweed|김|dried seaweed sheets|2500|piece|ingredient|.03,.01,0,0,0|120|grocer,market,convenience
miyeok|food.sea_mustard|마른미역|dried sea mustard|3500|piece|ingredient|0,0,0,0,0|365|grocer,market
pork|food.pork|돼지고기|half a kilo of pork|9500|portion|ingredient,meat|0,0,0,0,0|3|grocer,market
beef|food.beef|소고기|beef for soup|16000|portion|ingredient,meat|0,0,0,0,0|3|grocer,market
mackerel|food.mackerel|고등어|a mackerel|4500|piece|ingredient,fish|0,0,0,0,0|2|market
clams|food.clam|바지락|a net of clams|6000|portion|ingredient,shellfish|0,0,0,0,0|2|market
squid|food.squid|오징어|a squid|5000|piece|ingredient,fish|0,0,0,0,0|2|market
anchovy|food.anchovy|마른 멸치|dried anchovies|7000|portion|ingredient,fish|0,0,0,0,0|200|grocer,market
gochujang|food.chilli_paste|고추장|chilli paste|6500|piece|ingredient,seasoning|0,0,0,0,0|365|grocer,market
doenjang|food.soybean_paste|된장|soybean paste|6000|piece|ingredient,seasoning|0,0,0,0,0|365|grocer,market
soy_sauce|food.soy_sauce|간장|soy sauce|4500|bottle|ingredient,seasoning|0,0,0,0,0|365|grocer,market
sesame_oil|food.sesame_oil|참기름|sesame oil|7500|bottle|ingredient,seasoning|0,0,0,0,0|300|grocer,market
rice_cakes|food.sliced_rice_cakes|떡국떡|sliced rice cakes|4500|portion|ingredient|0,0,0,0,0|20|grocer,market
persimmon|food.persimmon|감|persimmon|1500|piece|fruit,autumn|.08,.03,0,0,.02|8|grocer,market
tangerine|food.tangerine|귤|a bag of tangerines|6000|kg|fruit,winter,gift|.12,.04,0,0,.04|14|grocer,market
melon|food.korean_melon|참외|Korean yellow melon|2500|piece|fruit,summer|.1,.04,-.02,0,.03|7|grocer,market
apple|food.apple|사과|apple|2000|piece|fruit,gift|.08,.02,0,0,.03|21|grocer,market,convenience
fruit_box|food.fruit_box|과일 상자|a gift box of fruit|38000|piece|gift,fruit|.5,.05,0,0,.05|10|grocer,market
house_gift|item.toilet_paper|두루마리 휴지|a big pack of toilet paper, the housewarming gift|15000|piece|gift,home|0,0,0,0,0|0|grocer,convenience
pot|item.pot|냄비|cooking pot|18000|piece|home,kitchen|0,0,0,0,0|0|market,hardware
blanket|item.blanket|이불|quilt|35000|piece|home,warm|0,0,0,0,0|0|market,clothes
lamp|item.light_bulb|전구|light bulb|3000|piece|home|0,0,0,0,0|0|hardware,convenience
umbrella|item.umbrella|우산|umbrella|7000|piece|rain|0,0,0,0,0|0|convenience,hardware,station
coat|item.padded_coat|패딩|padded winter coat|89000|piece|clothes,warm|0,0,0,0,0|0|clothes
tshirt|item.shirt|티셔츠|T-shirt|15000|piece|clothes|0,0,0,0,0|0|clothes,market
socks|item.socks|양말|socks|1500|piece|clothes,gift|0,0,0,0,0|0|clothes,market
gloves|item.gloves|장갑|gloves|6000|piece|clothes,warm|0,0,0,0,0|0|clothes,market,convenience
flowers|item.bouquet|꽃다발|a bunch of flowers|25000|piece|gift,love|0,.03,0,0,0|5|florist
carnation|item.carnation|카네이션|carnation|4000|piece|gift,festival|0,.02,0,0,0|5|florist
ring|item.ring|반지|a plain gold ring|480000|piece|gift,love|0,0,0,0,0|0|clothes
medicine|item.cold_medicine|감기약|cold medicine|5000|piece|medicine|0,0,0,-.02,.18|700|pharmacy
painkiller|item.painkiller|진통제|painkillers|3500|piece|medicine|0,.02,0,0,.08|700|pharmacy
plaster|item.plaster|반창고|sticking plasters|2500|piece|medicine|0,0,0,0,.04|700|pharmacy,convenience
bath_ticket|item.bath_ticket|목욕탕 표|bathhouse ticket|9000|ticket|ticket|0,0,0,0,0|1|bath
metro_ticket|item.metro_ticket|지하철 표|metro ticket|1500|ticket|ticket|0,0,0,0,0|30|metro,station
train_ticket|item.train_ticket|기차표|train ticket|18800|ticket|ticket|0,0,0,0,0|7|station
haircut|topic.haircut|커트|haircut|18000|ticket|service|0,.06,0,0,0|1|hairdresser
wash|act.laundry|세탁|a load of laundry|6000|ticket|service|0,.01,0,0,0|1|laundry
hammer|item.hammer|망치|hammer|9000|piece|tool|0,0,0,0,0|0|hardware
paint|item.paint|페인트|a tin of paint|22000|piece|home,tool|0,0,0,0,0|0|hardware
bike_repair|act.repair|수리|a repair|25000|ticket|service|0,0,0,0,0|1|workshop
notebook|item.notebook|공책|notebook|2000|piece|paper,school|0,0,0,0,0|0|convenience,books`;
const FR = `
baguette|food.baguette|baguette|a baguette|110|piece|staple|.25,.02,0,0,0|1|bakery
tradition|food.baguette_tradition|baguette tradition|a traditional baguette, slower risen|130|piece|staple|.25,.03,0,0,0|1|bakery
pain|food.country_loaf|pain de campagne|country loaf|420|piece|staple|.4,.03,0,0,.01|5|bakery
croissant|food.croissant|croissant|croissant|130|piece|snack,sweet|.14,.05,0,0,0|1|bakery,cafe
painchoc|food.chocolate_pastry|pain au chocolat|chocolate pastry; ‘chocolatine’ further south-west|150|piece|snack,sweet|.16,.06,0,0,0|1|bakery
chausson|food.apple_turnover|chausson aux pommes|apple turnover|190|piece|snack,sweet|.17,.05,0,0,0|1|bakery
tartelette|food.lemon_tart|tarte au citron|lemon tart|390|piece|sweet|.18,.08,0,0,0|2|bakery
gateau|food.cake|gâteau|a whole cake|2600|piece|sweet,share,gift|.4,.15,0,0,-.01|3|bakery
galette|food.kings_cake|galette des Rois|almond cake for Epiphany, with a charm inside|2200|piece|sweet,share,festival|.5,.14,0,0,0|3|festival
sandwich|food.ham_and_butter_baguette|jambon-beurre|ham and butter baguette|480|piece|meal,meat,cold|.38,.04,0,0,0|1|bakery,cafe,station
quiche|food.quiche|part de quiche|a slice of quiche|420|piece|meal,hot|.34,.04,.03,0,0|1|bakery
expresso|drink.coffee|café|a small black coffee|170|piece|coffee,hot|0,.03,.03,.09,0|1|cafe,bar,restaurant.bistrot,restaurant.brasserie,station
noisette|drink.espresso_milk|noisette|espresso with a drop of milk|190|piece|coffee,hot|0,.03,.03,.09,0|1|cafe,bar
creme|drink.coffee_with_milk|café crème|coffee with milk|340|piece|coffee,hot|.04,.04,.06,.08,0|1|cafe,bar
the|drink.tea|thé|tea|330|piece|tea,hot|0,.04,.09,.03,0|1|cafe
chocolat|drink.hot_chocolate|chocolat chaud|hot chocolate|390|piece|sweet,hot|.08,.07,.14,.02,0|1|cafe
menthe|drink.mint_syrup|menthe à l’eau|mint syrup and water|260|piece|sweet,cold|.01,.04,-.04,.01,0|1|cafe,bar
croque|food.croque_monsieur|croque-monsieur|toasted ham and cheese|920|piece|meal,meat,hot|.45,.06,.06,0,0|1|cafe,restaurant.brasserie
omelette|food.omelette|omelette au fromage|cheese omelette|980|portion|meal,hot|.44,.04,.05,0,0|1|cafe,restaurant.bistrot
menu|food.set_lunch|menu du jour|the day’s set lunch|1650|portion|meal,hot|.66,.09,.08,.02,.01|1|restaurant.bistrot,restaurant.brasserie
steakfrites|food.steak_and_chips|steak-frites|steak and chips|1750|portion|meal,meat,hot|.62,.09,.06,0,0|1|restaurant.brasserie,restaurant.bistrot
bourguignon|food.beef_bourguignon|bœuf bourguignon|beef stewed in red wine|1790|portion|meal,meat,hot|.65,.1,.14,0,0|1|restaurant.bistrot
soupe_oignon|food.onion_soup|soupe à l’oignon|onion soup with toasted cheese|890|portion|meal,hot|.42,.08,.2,0,0|1|restaurant.brasserie
choucroute|food.choucroute|choucroute|sauerkraut with sausages|1950|portion|meal,meat,hot|.68,.08,.12,0,0|1|restaurant.brasserie
couscous|food.couscous|couscous royal|couscous with lamb, chicken and merguez|1850|portion|meal,meat,hot,share|.7,.12,.12,0,.01|1|restaurant.couscous
tajine|food.tagine|tajine de poulet au citron|chicken tagine with lemon|1650|portion|meal,meat,hot|.62,.09,.12,0,.01|1|restaurant.couscous
thementhe|drink.mint_tea|thé à la menthe|mint tea|280|piece|tea,sweet,hot|.02,.06,.1,.03,0|1|restaurant.couscous
galettebs|food.buckwheat_pancake|galette complète|buckwheat pancake with ham, egg and cheese|1050|piece|meal,meat,hot|.5,.07,.05,0,0|1|restaurant.creperie
crepe|food.crepe|crêpe au sucre|sugar pancake|380|piece|sweet,hot|.18,.07,.03,0,0|1|restaurant.creperie,market
cidre|drink.cider|bolée de cidre|a bowl of cider|390|piece|alcohol,cold|.03,.07,0,-.02,0|1|restaurant.creperie
pho|food.pho|phở|beef noodle soup|1290|portion|meal,noodle,meat,hot|.56,.08,.2,0,.02|1|restaurant.vietnamese
bobun|food.bo_bun|bò bún|cold noodles with beef and herbs|1250|portion|meal,noodle,meat|.55,.07,0,0,.02|1|restaurant.vietnamese
pizza|food.pizza|pizza reine|ham and mushroom pizza|1190|piece|meal,meat,hot|.6,.09,.05,0,0|1|restaurant.pizzeria
moules|food.mussels_and_chips|moules-frites|mussels and chips|1490|portion|meal,shellfish,hot|.58,.1,.08,0,.01|1|restaurant.fish,restaurant.brasserie
sardines|food.grilled_sardines|sardines grillées|grilled sardines|1290|portion|meal,fish,hot,sea|.52,.1,.03,0,.03|1|restaurant.fish
soupe_poisson|food.fish_soup|soupe de poisson|fish soup with rouille and croutons|1150|portion|meal,fish,hot,sea|.45,.08,.18,0,.03|1|restaurant.fish
tielle|food.octopus_pie|tielle|spicy little octopus pie|450|piece|snack,fish,sea|.24,.07,.02,0,.01|2|market,restaurant.fish
huitres|food.oyster|douzaine d’huîtres|a dozen oysters|1200|portion|shellfish,cold,sea|.3,.1,0,0,.03|1|market,restaurant.fish
glace|food.ice_cream|boule de glace|a scoop of ice cream|300|piece|sweet,cold,summer|.07,.09,-.05,0,0|1|cafe
vin|drink.wine|côtes-de-clervanne|a bottle of the local red|780|bottle|alcohol,gift|0,.08,.03,-.04,-.01|2000|grocer,market
verre|drink.red_wine|verre de rouge|a glass of red|420|piece|alcohol|0,.06,.02,-.02,0|1|bar,restaurant.bistrot,restaurant.brasserie
demi|drink.beer|demi|a small draught beer|380|piece|alcohol,cold|.03,.06,-.02,-.02,0|1|bar,cafe,restaurant.brasserie
pastis|drink.pastis|pastis|aniseed drink with water|350|piece|alcohol,cold|0,.07,-.02,-.03,0|1|bar
sirop|drink.lemonade|limonade|lemonade|320|piece|sweet,cold|.02,.04,-.03,.01,0|1|bar,cafe
eau|drink.water|bouteille d’eau|a bottle of water|90|bottle|drink|0,0,0,.01,.01|365|grocer,station
comte|food.comte|comté|a wedge of comté|620|portion|cheese|.22,.05,0,0,0|21|grocer,market
chevre|food.goat_cheese|fromage de chèvre|goat’s cheese|380|piece|cheese|.16,.05,0,0,0|10|grocer,market
clervan|food.local_cheese|cendré de Clervanne|ash-coated local cheese|450|piece|cheese,gift|.18,.07,0,0,0|14|market
beurre|food.butter|beurre|butter|290|piece|ingredient|0,0,0,0,0|40|grocer,market
lait|drink.milk|lait|a litre of milk|125|bottle|ingredient|.08,0,0,0,.01|7|grocer
oeufs|food.egg|œuf|egg|35|piece|ingredient|0,0,0,0,0|21|grocer,market
farine|food.flour|farine|a kilo of flour|140|kg|ingredient|0,0,0,0,0|300|grocer
sucre|food.sugar|sucre|a kilo of sugar|180|kg|ingredient|0,0,0,0,0|900|grocer
pates|food.pasta|pâtes|a packet of pasta|130|portion|ingredient|0,0,0,0,0|700|grocer
riz|food.rice|riz|a kilo of rice|240|kg|ingredient|0,0,0,0,0|700|grocer
semoule|food.semolina|semoule|semolina for couscous|210|kg|ingredient|0,0,0,0,0|700|grocer
tomate|food.tomato|tomate|tomato|55|piece|ingredient,vegetable,summer|.03,0,0,0,.01|7|grocer,market
courgette|food.zucchini|courgette|courgette|70|piece|ingredient,vegetable,summer|0,0,0,0,0|8|grocer,market
aubergine|food.eggplant|aubergine|aubergine|120|piece|ingredient,vegetable,summer|0,0,0,0,0|8|grocer,market
oignon|food.onion|oignon|onion|35|piece|ingredient,vegetable|0,0,0,0,0|40|grocer,market
ail|food.garlic|tête d’ail|a head of garlic|80|piece|ingredient,vegetable|0,0,0,0,0|40|grocer,market
carotte|food.carrot|carotte|carrot|30|piece|ingredient,vegetable|.03,0,0,0,.01|20|grocer,market
poireau|food.leek|poireau|leek|70|piece|ingredient,vegetable|0,0,0,0,0|12|grocer,market
pommeterre|food.potato|pomme de terre|potato|30|piece|ingredient,vegetable|0,0,0,0,0|50|grocer,market
herbes|food.parsley|bouquet de persil|a bunch of parsley|90|piece|ingredient|0,0,0,0,0|5|grocer,market
lardons|food.bacon|lardons|diced bacon|230|portion|ingredient,meat|0,0,0,0,0|10|grocer,market
boeuf|food.beef|bœuf à braiser|stewing beef|1150|portion|ingredient,meat|0,0,0,0,0|3|market,grocer
poulet|food.chicken|poulet fermier|free-range chicken|1290|piece|ingredient,meat|0,0,0,0,0|3|market,grocer
poisson|food.fish|poisson du jour|the day’s fish|890|portion|ingredient,fish|0,0,0,0,0|2|market
huile|food.olive_oil|huile d’olive|olive oil|890|bottle|ingredient,seasoning,gift|0,0,0,0,0|500|grocer,market
moutarde|food.mustard|moutarde|mustard|240|piece|ingredient,seasoning|0,0,0,0,0|300|grocer
pomme|food.apple|pomme|apple|45|piece|fruit|.08,.02,0,0,.03|21|grocer,market
cerises|food.cherry|cerises|a bag of cherries|450|portion|fruit,summer|.12,.06,0,0,.03|4|market
raisin|food.grape|raisin|a bunch of grapes|320|portion|fruit,autumn|.12,.04,0,0,.03|6|market,grocer
marrons|food.roast_chestnuts|marrons chauds|hot chestnuts in a paper cone|450|portion|snack,hot,winter|.18,.08,.12,0,0|1|festival
vinchaud|drink.mulled_wine|vin chaud|mulled wine|400|piece|alcohol,hot,festival|.02,.08,.16,-.02,0|1|festival
muguet|item.lily_of_the_valley|brin de muguet|a sprig of lily of the valley|300|piece|gift,festival|0,.05,0,0,0|3|festival
chocolats|food.chocolates|boîte de chocolats|a box of chocolates|1450|piece|gift,sweet|.25,.1,0,0,0|60|bakery,grocer
fleurs|item.flowers|bouquet de fleurs|a bunch of flowers|1800|piece|gift,love|0,.03,0,0,0|5|florist,market
chrysantheme|item.chrysanthemum|pot de chrysanthèmes|chrysanthemums, for graves only|1400|piece|festival|0,0,0,0,0|20|florist
marmite|item.pot|casserole|saucepan|1900|piece|home,kitchen|0,0,0,0,0|0|hardware
couette|item.blanket|couette|duvet|3900|piece|home,warm|0,0,0,0,0|0|clothes
ampoule|item.light_bulb|ampoule|light bulb|390|piece|home|0,0,0,0,0|0|hardware
parapluie|item.umbrella|parapluie|umbrella|1200|piece|rain|0,0,0,0,0|0|clothes,station
manteau|item.coat|manteau|winter coat|8900|piece|clothes,warm|0,0,0,0,0|0|clothes
tshirt|item.t_shirt|tee-shirt|T-shirt|1400|piece|clothes|0,0,0,0,0|0|clothes
chaussettes|item.sock|chaussettes|socks|500|piece|clothes|0,0,0,0,0|0|clothes
gants|item.glove|gants|gloves|1500|piece|clothes,warm|0,0,0,0,0|0|clothes
echarpe|item.scarf|écharpe|scarf|1700|piece|clothes,warm,gift|0,0,0,0,0|0|clothes
bague|item.ring|bague|a plain gold ring|32000|piece|gift,love|0,0,0,0,0|0|clothes
livre|item.novel|roman de poche|paperback novel|850|piece|gift,paper|0,.03,0,0,0|0|books
cahier|item.notebook|cahier|exercise book|260|piece|paper,school|0,0,0,0,0|0|books,grocer
sirop_toux|item.cold_medicine|sirop pour la toux|cough syrup|680|piece|medicine|0,0,0,-.02,.18|700|pharmacy
antidouleur|item.painkiller|antidouleur|painkillers|290|piece|medicine|0,.02,0,0,.08|700|pharmacy
pansements|item.bandage|pansements|sticking plasters|350|piece|medicine|0,0,0,0,.04|700|pharmacy
timbre|item.stamp|timbre|stamp|150|piece|paper|0,0,0,0,0|0|post,bar
journal|item.newspaper|journal|the local paper|160|piece|paper|0,.01,0,0,0|2|bar,station
billet_metro|item.metro_ticket|ticket de métro|metro ticket|170|ticket|ticket|0,0,0,0,0|30|metro,station
billet_train|item.train_ticket|billet de train|train ticket|2850|ticket|ticket|0,0,0,0,0|7|station
coupe|act.haircut|coupe|haircut|2300|ticket|service|0,.06,0,0,0|1|hairdresser
lessive|act.laundry|machine à laver|one wash|550|ticket|service|0,.01,0,0,0|1|laundry
marteau|item.hammer|marteau|hammer|1100|piece|tool|0,0,0,0,0|0|hardware
peinture|item.paint|pot de peinture|a tin of paint|2400|piece|home,tool|0,0,0,0,0|0|hardware
reparation|act.repair|réparation|a repair|2900|ticket|service|0,0,0,0,0|1|workshop`;

export interface Good extends ItemType { /** Place kinds, restaurant sorts, or 'festival'. */ where: string[] }
const SIZE: [string, [number, number, number]][] = [['clothes', [0.4, 0.06, 0.3]], ['home', [0.32, 0.24, 0.32]], ['ticket', [0.08, 0.01, 0.05]], ['share', [0.34, 0.07, 0.34]], ['meal', [0.24, 0.1, 0.24]], ['coffee', [0.08, 0.1, 0.08]], ['alcohol', [0.07, 0.24, 0.07]]];
const read = (sheet: string): Good[] => sheet.trim().split('\n').map(l => {
  const [id, concept, text, en, price, unit, tag, g, keep, where] = l.split('|'), tags = tag.split(','), [fed, mood, warmth, rested, health] = g.split(',').map(Number), gives: Partial<Needs> = {};
  for (const [k, v] of Object.entries({ fed, mood, warmth, rested, health })) if (v) gives[k as keyof Needs] = v;
  return { id, concept: concept as ConceptId, name: { text, en }, price: +price, unit: unit as ItemType['unit'], size: SIZE.find(s => tags.includes(s[0]))?.[1] ?? [0.14, 0.1, 0.14], tags, ...(Object.keys(gives).length ? { gives } : {}), ...(+keep ? { keeps: +keep } : {}), where: where.split(',') };
});
export const GOODS = { ko: read(KO), fr: read(FR) };
const PARENT: [string, ConceptId][] = [['meal', 'food.meal'], ['alcohol', 'drink.alcohol'], ['coffee', 'drink.coffee'], ['tea', 'drink.tea'], ['fruit', 'food.fruit'], ['cheese', 'food.cheese'], ['vegetable', 'food.vegetable'], ['sweet', 'food.sweet'], ['medicine', 'item.medicine'], ['clothes', 'item.clothes'], ['ticket', 'item.ticket'], ['meat', 'food.meat'], ['fish', 'food.fish']];
export const conceptsOf = (list: Good[]): Concept[] => [...new Set(PARENT.map(p => p[1]))].map((id): Concept => ({ id, en: id.split('.')[1] })).concat(list.map(g => { const up = PARENT.find(p => g.tags.includes(p[0]))?.[1]; return { id: g.concept, en: g.name.en, ...(up && up !== g.concept ? { isA: up } : {}), tags: g.tags.filter(t => ['spicy', 'hot', 'cold', 'sweet', 'meat', 'fish', 'shellfish', 'vegetable', 'alcohol'].includes(t)) }; }));

export interface Recipe {
  id: string; /** Item type made, and how many portions. */ makes: string; portions: number; name: LocalText;
  /** Used up. */ needs: Record<string, number>; /** Must be in the kitchen; nothing is used. */ has?: string[];
  minutes: number; /** 1 anyone .. 3 patient cooks. */ level: 1 | 2 | 3; steps: LocalText[]; /** When and why people here make it. */ about: LocalText;
}
const t = (text: string, en: string, check?: string): LocalText => ({ text, en, ...(check ? { check } : {}) });
/** Dishes that exist only because someone cooked them at home. */
export const HOMEMADE: Record<'ko' | 'fr', string> = {
  ko: `home_miyeokguk|food.seaweed_soup|미역국|seaweed soup, for birthdays|0|portion|meal,hot,home_cooked|.5,.12,.18,.03,.04|2|home
home_egg_rice|food.egg_rice|간장계란밥|rice with egg and soy sauce|0|portion|meal,hot,home_cooked|.4,.05,.05,0,0|1|home
home_kimchi_fried_rice|food.kimchi_fried_rice|김치볶음밥|kimchi fried rice|0|portion|meal,spicy,hot,home_cooked|.5,.07,.07,0,.01|1|home`,
  fr: `home_ratatouille|food.ratatouille|ratatouille|summer vegetables stewed in olive oil|0|portion|meal,vegetable,hot,home_cooked|.48,.08,.06,0,.04|4|home
home_gratin|food.potato_gratin|gratin de pommes de terre|potato gratin|0|portion|meal,hot,home_cooked|.55,.09,.12,0,0|3|home
home_pates|food.tomato_pasta|pâtes à la tomate|pasta with tomato|0|portion|meal,hot,home_cooked|.44,.05,.1,0,.01|2|home
home_soupe|food.leek_soup|soupe de poireaux|leek and potato soup|0|portion|meal,hot,home_cooked|.4,.06,.2,.02,.04|3|home
home_poulet|food.roast_chicken|poulet rôti|roast chicken|0|portion|meal,meat,hot,share,home_cooked|.62,.12,.08,0,.01|2|home` };
for (const l of ['ko', 'fr'] as const) GOODS[l].push(...read(HOMEMADE[l]));
export const RECIPES: Record<'ko' | 'fr', Recipe[]> = {
  ko: [
    { id: 'egg_rice', makes: 'home_egg_rice', portions: 1, name: t('간장계란밥', 'Rice with egg and soy sauce'), needs: { eggs: 1, rice: 1 }, has: ['soy_sauce', 'sesame_oil'], minutes: 25, level: 1, about: t('돈도 없고 힘도 없는 날 먹는 밥이에요.', 'What you eat on a day with no money and no strength.'),
      steps: [t('밥을 하세요.', 'Cook the rice.'), t('달걀을 반숙으로 부치세요.', 'Fry the egg, leaving the yolk soft.'), t('밥 위에 달걀을 올리고 간장과 참기름을 한 숟갈씩 넣으세요.', 'Put the egg on the rice and add a spoonful each of soy sauce and sesame oil.'), t('잘 비벼서 드세요.', 'Mix well and eat.')] },
    { id: 'kimchi_stew', makes: 'kimchijjigae', portions: 2, name: t('김치찌개', 'Kimchi stew'), needs: { kimchi: 1, pork: 1, tofu: 1, scallion: 1 }, minutes: 40, level: 1, about: t('김치가 너무 시었을 때가 제일 맛있어요.', 'It is best when the kimchi has gone very sour.'),
      steps: [t('돼지고기와 김치를 냄비에 넣고 볶으세요.', 'Fry the pork and kimchi in the pot.'), t('물을 붓고 이십 분쯤 끓이세요.', 'Add water and boil for about twenty minutes.'), t('두부와 대파를 썰어 넣으세요.', 'Slice in the tofu and green onion.'), t('오 분 더 끓이고 불을 끄세요.', 'Boil five more minutes and turn off the heat.')] },
    { id: 'doenjang_stew', makes: 'doenjangjjigae', portions: 2, name: t('된장찌개', 'Soybean-paste stew'), needs: { tofu: 1, zucchini: 1, onion: 1, anchovy: 1 }, has: ['doenjang'], minutes: 35, level: 1, about: t('집집마다 맛이 달라요. 된장이 다르니까요.', 'Every house’s tastes different, because the paste is different.'),
      steps: [t('멸치로 국물을 내세요.', 'Make a broth with the anchovies.'), t('된장을 두 숟갈 푸세요.', 'Stir in two spoonfuls of soybean paste.'), t('양파와 애호박을 넣고 끓이세요.', 'Add the onion and courgette and boil.'), t('마지막에 두부를 넣으세요.', 'Add the tofu last.')] },
    { id: 'fried_rice', makes: 'home_kimchi_fried_rice', portions: 1, name: t('김치볶음밥', 'Kimchi fried rice'), needs: { rice: 1, kimchi: 1, eggs: 1 }, has: ['sesame_oil'], minutes: 30, level: 1, about: t('찬밥이 남으면 만들어요.', 'You make it when there is cold rice left.'),
      steps: [t('김치를 잘게 써세요.', 'Chop the kimchi small.'), t('기름에 김치를 먼저 볶으세요.', 'Fry the kimchi in oil first.'), t('밥을 넣고 센 불에 볶으세요.', 'Add the rice and fry over high heat.'), t('달걀 프라이를 올리세요.', 'Put a fried egg on top.')] },
    { id: 'seaweed_soup', makes: 'home_miyeokguk', portions: 3, name: t('미역국', 'Seaweed soup'), needs: { miyeok: 1, beef: 1, garlic: 1 }, has: ['soy_sauce', 'sesame_oil'], minutes: 60, level: 2, about: t('생일날 아침에 먹어요. 아기를 낳은 엄마도 먹고요. 시험 보는 날에는 안 먹어요.', 'It is eaten on birthday mornings, and by mothers who have just had a baby. Not on the day of an exam: you might slip.'),
      steps: [t('미역을 물에 불리세요.', 'Soak the seaweed in water.'), t('소고기와 미역을 참기름에 볶으세요.', 'Fry the beef and seaweed in sesame oil.'), t('물을 넉넉히 붓고 오래 끓이세요.', 'Add plenty of water and boil for a long time.'), t('마늘과 간장으로 간을 맞추세요.', 'Season with garlic and soy sauce.')] },
    { id: 'clam_noodles', makes: 'kalguksu', portions: 2, name: t('바지락칼국수', 'Clam noodle soup'), needs: { clams: 1, zucchini: 1, potato: 1, garlic: 1 }, minutes: 50, level: 2, about: t('비 오는 날 윤포 사람들은 칼국수를 먹어요.', 'On rainy days people in Yunpo eat this.'),
      steps: [t('바지락을 소금물에 담가 해감하세요.', 'Leave the clams in salt water to clean them.'), t('물이 끓으면 바지락과 감자를 넣으세요.', 'When the water boils, add the clams and potato.'), t('반죽을 얇게 밀어 칼로 써세요.', 'Roll the dough thin and cut it with a knife.'), t('국수와 애호박을 넣고 칠 분 끓이세요.', 'Add the noodles and courgette and boil for seven minutes.')] },
    { id: 'mackerel', makes: 'godeungeo', portions: 1, name: t('고등어구이', 'Grilled mackerel'), needs: { mackerel: 1 }, minutes: 20, level: 1, about: t('굽는 냄새가 나면 옆집에서 다 알아요.', 'The whole building knows when you are grilling one.'),
      steps: [t('고등어에 소금을 뿌리세요.', 'Salt the mackerel.'), t('껍질 쪽부터 구우세요.', 'Grill it skin side first.'), t('한 번만 뒤집으세요.', 'Turn it only once.')] },
    { id: 'new_year_soup', makes: 'tteokguk', portions: 3, name: t('떡국', 'New Year rice-cake soup'), needs: { rice_cakes: 1, beef: 1, eggs: 2, seaweed: 1 }, has: ['soy_sauce'], minutes: 50, level: 2, about: t('설날에 떡국을 먹어야 한 살 더 먹는다고 해요.', 'They say you turn a year older only once you have eaten this at the New Year.'),
      steps: [t('소고기로 국물을 내세요.', 'Make a broth with the beef.'), t('떡을 넣고 떠오를 때까지 끓이세요.', 'Add the rice cakes and boil until they float.'), t('달걀을 풀어 넣으세요.', 'Beat the eggs and pour them in.'), t('김을 부숴서 올리세요.', 'Crumble the seaweed on top.')] },
    { id: 'kimchi_making', makes: 'kimchi', portions: 6, name: t('김장 김치', 'Winter kimchi'), needs: { cabbage: 4, radish: 2, garlic: 3, scallion: 3, anchovy: 1 }, minutes: 300, level: 3, about: t('십일월이면 온 동네가 같이 담가요. 도와준 집에는 한 포기씩 보내요.', 'In November the whole street makes it together, and every house that helped gets a head of it.'),
      steps: [t('배추를 반으로 갈라 소금에 절이세요. 하룻밤 두세요.', 'Halve the cabbages, salt them and leave them overnight.'), t('무를 채 썰어 양념을 만드세요.', 'Shred the radish and make the seasoning.'), t('배춧잎 사이사이에 양념을 넣으세요.', 'Put seasoning between all the leaves.'), t('김치통에 꼭꼭 눌러 담으세요.', 'Press it firmly into the container.')] },
  ],
  fr: [
    { id: 'omelette', makes: 'omelette', portions: 1, name: t('Omelette au fromage', 'Cheese omelette'), needs: { oeufs: 3, beurre: 1, comte: 1 }, minutes: 12, level: 1, about: t('Le dîner de ceux qui rentrent tard.', 'Supper for people who come home late.'),
      steps: [t('Battre les œufs avec une pincée de sel.', 'Beat the eggs with a pinch of salt.'), t('Faire fondre le beurre dans la poêle.', 'Melt the butter in the pan.'), t('Verser les œufs et ajouter le fromage râpé.', 'Pour in the eggs and add the grated cheese.'), t('Plier l’omelette quand le centre est encore tendre.', 'Fold it while the middle is still soft.')] },
    { id: 'pates', makes: 'home_pates', portions: 2, name: t('Pâtes à la tomate', 'Pasta with tomato'), needs: { pates: 1, tomate: 3, ail: 1 }, minutes: 20, level: 1, about: t('Tout le monde a commencé par là.', 'Everybody started with this.'),
      steps: [t('Faire bouillir de l’eau salée.', 'Boil salted water.'), t('Couper les tomates et l’ail.', 'Cut up the tomatoes and garlic.'), t('Les faire revenir à feu doux.', 'Soften them over a low heat.'), t('Égoutter les pâtes et tout mélanger.', 'Drain the pasta and mix everything.')] },
    { id: 'soupe', makes: 'home_soupe', portions: 3, name: t('Soupe de poireaux', 'Leek and potato soup'), needs: { poireau: 3, pommeterre: 4, beurre: 1 }, minutes: 45, level: 1, about: t('Toutes les mères de Clervanne disent que la leur est la bonne.', 'Every mother in Clervanne says hers is the right one.'),
      steps: [t('Laver les poireaux et les couper en rondelles.', 'Wash the leeks and cut them in rounds.'), t('Les faire revenir dans le beurre.', 'Soften them in the butter.'), t('Ajouter les pommes de terre et couvrir d’eau.', 'Add the potatoes and cover with water.'), t('Laisser cuire trente minutes, puis mixer.', 'Cook for thirty minutes, then blend.')] },
    { id: 'gratin', makes: 'home_gratin', portions: 4, name: t('Gratin de pommes de terre', 'Potato gratin'), needs: { pommeterre: 8, lait: 1, ail: 1, beurre: 1 }, minutes: 95, level: 2, about: t('Un plat de dimanche. On racle les bords.', 'A Sunday dish. People scrape the edges.'),
      steps: [t('Frotter le plat avec l’ail.', 'Rub the dish with the garlic.'), t('Couper les pommes de terre en tranches fines.', 'Cut the potatoes in thin slices.'), t('Verser le lait et parsemer de beurre.', 'Pour over the milk and dot with butter.'), t('Mettre au four une heure et quart.', 'Bake for an hour and a quarter.')] },
    { id: 'crepes', makes: 'crepe', portions: 8, name: t('Crêpes', 'Pancakes'), needs: { farine: 1, oeufs: 3, lait: 1, sucre: 1 }, minutes: 75, level: 1, about: t('À la Chandeleur, on fait sauter la première avec une pièce dans la main.', 'At Candlemas you toss the first one while holding a coin.'),
      steps: [t('Mélanger la farine et les œufs, puis ajouter le lait peu à peu.', 'Mix the flour and eggs, then add the milk little by little.'), t('Laisser reposer la pâte.', 'Let the batter rest.'), t('Verser une petite louche dans la poêle bien chaude.', 'Pour a small ladle into a very hot pan.'), t('Retourner la crêpe quand les bords se décollent.', 'Turn it when the edges come away.')] },
    { id: 'ratatouille', makes: 'home_ratatouille', portions: 4, name: t('Ratatouille', 'Ratatouille'), needs: { aubergine: 1, courgette: 2, tomate: 4, oignon: 2, ail: 1 }, has: ['huile'], minutes: 90, level: 2, about: t('Elle est meilleure le lendemain.', 'It is better the next day.'),
      steps: [t('Couper tous les légumes en dés.', 'Dice all the vegetables.'), t('Faire revenir chaque légume séparément dans l’huile d’olive.', 'Fry each vegetable separately in olive oil.'), t('Tout réunir avec l’ail et les tomates.', 'Put everything together with the garlic and tomatoes.'), t('Laisser mijoter à feu doux.', 'Simmer over a low heat.')] },
    { id: 'quiche', makes: 'quiche', portions: 6, name: t('Quiche', 'Quiche'), needs: { farine: 1, beurre: 1, oeufs: 3, lardons: 1, lait: 1 }, minutes: 70, level: 2, about: t('Pour les voisins, les pique-niques et les fins de mois.', 'For neighbours, picnics and the end of the month.'),
      steps: [t('Préparer une pâte avec la farine, le beurre et un peu d’eau.', 'Make a pastry with the flour, butter and a little water.'), t('Faire dorer les lardons.', 'Brown the bacon.'), t('Battre les œufs avec le lait.', 'Beat the eggs with the milk.'), t('Garnir la pâte et cuire quarante minutes au four.', 'Fill the pastry and bake for forty minutes.')] },
    { id: 'bourguignon', makes: 'bourguignon', portions: 5, name: t('Bœuf bourguignon', 'Beef in red wine'), needs: { boeuf: 1, vin: 1, carotte: 3, oignon: 2, lardons: 1 }, minutes: 210, level: 3, about: t('On le commence le matin pour des invités qui arrivent le soir.', 'You start in the morning for guests who come in the evening.'),
      steps: [t('Faire dorer la viande et les lardons.', 'Brown the meat and bacon.'), t('Ajouter les oignons et les carottes en rondelles.', 'Add the onions and sliced carrots.'), t('Verser le vin et couvrir.', 'Pour in the wine and cover.'), t('Laisser mijoter trois heures.', 'Simmer for three hours.')] },
    { id: 'poulet', makes: 'home_poulet', portions: 4, name: t('Poulet rôti', 'Roast chicken'), needs: { poulet: 1, beurre: 1, ail: 1, pommeterre: 6 }, minutes: 100, level: 1, about: t('Le dimanche, toute la rue sent le poulet rôti.', 'On Sundays the whole street smells of roast chicken.'),
      steps: [t('Préchauffer le four.', 'Heat the oven.'), t('Frotter le poulet avec le beurre et le sel.', 'Rub the chicken with the butter and salt.'), t('Mettre les pommes de terre et l’ail autour.', 'Put the potatoes and garlic around it.'), t('Cuire une heure et demie et arroser souvent.', 'Cook for an hour and a half, basting often.')] },
  ],
};
