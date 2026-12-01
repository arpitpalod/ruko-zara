import { REASONS, type VoteReason } from './reasons';
import type { Api, Comment, FeedItem, Verdict } from './types';

/** In-memory backend so the app runs with zero setup (demo / web preview). */

// Dev site: open it with ?admin=1 to see the app as an admin (demo data only, nothing real).
const asAdmin = typeof window !== 'undefined' && /[?&]admin=1\b/.test(window.location?.search ?? '');
/** A drawn stand-in product photo for the demo's link preview. */
const DEMO_PRODUCT =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAIAAABt+uBvAAABZklEQVR42u3cUU7DMAwA0NXaSRGcahP34oszcAMuwAorsZ1Uz99VYr/NSdZW274+Py7icQQCQIAAAQIECBAgAQgQIECAAAECJAABGhXX9gxeXt/2L3i/3xrT27pu2v/qMolUNdABl16pOqAhNPVMsahO0pg9QHmVFBjlttgfC9hplv+PMC/Q2P276zSQBbRfz+FikoatBtopY0gN2eO3/dQYlf3a56AfP96kkgrminV1Ho08du+P5U5uxZnEKutO1/ixaHOVNZobZn1AlZtx3lxxsuV5eFZxgq9P6ozWoHygOftrVG5xjv7Km1eLAQJ0mfN2x2xPRJPyibzdoXJ3y8snUvfOGqPUfCL7ZJFtlJ2PRRoQIECAAAECBEgAAgQIECBAgAAJQIAAAQJ0UqBnn0/O9pbrs9dHak6Nb7mOyifycprtJc5j+Wz+qtQiDQgQIECAAAESgAABAgQIECBAAhAgQIDmiG9H45v708IR2wAAAABJRU5ErkJggg==';

/** Drawn stand-ins for shop photos in the demo (no brands): a phone and a coffee machine. */
const PHONE_PIC = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMDAgMjAwIj48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxMDAiIHI9IjkyIiBmaWxsPSIjRjRFRUVBIi8+PHJlY3QgeD0iNjIiIHk9IjIyIiB3aWR0aD0iNzYiIGhlaWdodD0iMTU2IiByeD0iMTYiIGZpbGw9IiMyQjJCMzMiLz48cmVjdCB4PSI2OCIgeT0iMzAiIHdpZHRoPSI2NCIgaGVpZ2h0PSIxNDAiIHJ4PSIxMSIgZmlsbD0iIzVCN0ZENiIvPjxyZWN0IHg9IjY4IiB5PSIzMCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjcwIiByeD0iMTEiIGZpbGw9IiM3QzlCRTYiLz48cmVjdCB4PSI4OCIgeT0iMzQiIHdpZHRoPSIyNCIgaGVpZ2h0PSI3IiByeD0iMy41IiBmaWxsPSIjMkIyQjMzIi8+PGNpcmNsZSBjeD0iMTAwIiBjeT0iMTU2IiByPSI1IiBmaWxsPSIjQzlENkY3Ii8+PC9zdmc+';
const COFFEE_PIC = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMDAgMjAwIj48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxMDAiIHI9IjkyIiBmaWxsPSIjRjRFRUVBIi8+PHJlY3QgeD0iNDQiIHk9IjI4IiB3aWR0aD0iMTEyIiBoZWlnaHQ9IjMwIiByeD0iOCIgZmlsbD0iIzNBM0E0NCIvPjxyZWN0IHg9IjUyIiB5PSI1OCIgd2lkdGg9Ijk2IiBoZWlnaHQ9IjExMiIgcng9IjgiIGZpbGw9IiM1NTU1NUYiLz48cmVjdCB4PSI4NCIgeT0iNjIiIHdpZHRoPSIzMiIgaGVpZ2h0PSIxOCIgcng9IjQiIGZpbGw9IiMyNjI2MkUiLz48cmVjdCB4PSI5NiIgeT0iODAiIHdpZHRoPSI4IiBoZWlnaHQ9IjEyIiBmaWxsPSIjMjYyNjJFIi8+PHBhdGggZD0iTTgwIDEyMCBoNDAgdjI2IGExMiAxMiAwIDAgMSAtMTIgMTIgaC0xNiBhMTIgMTIgMCAwIDEgLTEyIC0xMnoiIGZpbGw9IiNGNEVFRUEiLz48cGF0aCBkPSJNMTIwIDEyOCBoNiBhOCA4IDAgMCAxIDAgMTYgaC02IiBmaWxsPSJub25lIiBzdHJva2U9IiNGNEVFRUEiIHN0cm9rZS13aWR0aD0iNCIvPjxyZWN0IHg9IjYwIiB5PSIxNjIiIHdpZHRoPSI4MCIgaGVpZ2h0PSI4IiByeD0iMyIgZmlsbD0iIzI2MjYyRSIvPjwvc3ZnPg==';

const ME: { id: string; handle: string; email: string | null; isAdmin: boolean } = { id: 'me', handle: 'Kanjoos Kabootar 42', email: null, isAdmin: asAdmin };
const H = 3.6e6;
const at = (hoursFromNow: number) => new Date(Date.now() + hoursFromNow * H).toISOString();

type Row = Omit<FeedItem, 'my_vote' | 'approve_count' | 'reject_count' | 'comment_count' | 'handle'>;
const handles: Record<string, string> = {
  me: ME.handle, u1: 'Sabar Panda 17', u2: 'Hisaabi Chacha 88', u3: 'Thrifty Tota 205',
  u4: 'Bachat Baba 9', u5: 'Samajhdar Mausi 61', u6: 'Chillar Tiger 340',
  u7: 'Jugaadu Bhalu 12', u8: 'Spammy Sher 99',
};

const rows: Row[] = [
  { id: 'r1', user_id: 'u1', item: 'iPhone 17 Pro (256GB)', price_inr: 134900, category: 'Gadgets',
    reason: 'Mera iPhone 13 theek chal raha hai, bas camera upgrade chahiye aur sab office mein naya le aaye hain.',
    alternative: 'Battery change ₹6,500 mein', closes_at: at(18), outcome: null, created_at: at(-6), link: 'https://www.apple.com/in/iphone/', photo: PHONE_PIC },
  { id: 'r2', user_id: 'u2', item: 'Raat 1 baje Biryani order', price_inr: 480, category: 'Khana',
    reason: 'Ghar pe dal chawal pada hai par mann nahi kar raha. Aaj ka din bahut lamba tha.',
    alternative: 'Maggi bana lo', closes_at: at(0.5), outcome: null, created_at: at(-23.5), link: null },
  { id: 'r3', user_id: 'u3', item: 'Air fryer (sale price)', price_inr: 6499, category: 'Ghar',
    reason: 'Sale mein 40% off hai. Healthy khana banaunga, pakka. Last time wala sandwich maker bhi use karta hoon kabhi kabhi.',
    alternative: null, closes_at: at(9), outcome: null, created_at: at(-15), link: null },
  { id: 'r4', user_id: 'u4', item: 'Goa trip with college friends', price_inr: 18000, category: 'Travel',
    reason: '5 saal se plan ban raha hai, is baar sab ready hain. Savings se jayega, EMI nahi.',
    alternative: 'Gokarna — sasta aur kam crowd', closes_at: at(20), outcome: null, created_at: at(-4), link: null },
  { id: 'r5', user_id: 'u5', item: 'Skincare haul (7 products)', price_inr: 3200, category: 'Beauty',
    reason: 'Reel mein dekha 10-step routine. Abhi mere paas sirf facewash aur moisturiser hai.',
    alternative: 'Sirf sunscreen le lo pehle', closes_at: at(-2), outcome: null, created_at: at(-26), link: null },
  { id: 'r6', user_id: 'u6', item: 'Mechanical keyboard', price_inr: 7800, category: 'Gadgets',
    reason: 'Din bhar coding karta hoon, wrist dard karti hai. Office wala keyboard bahut kharab hai.',
    alternative: 'Office se maang lo', closes_at: at(12), outcome: null, created_at: at(-12), link: null },
  { id: 'r7', user_id: 'me', item: 'Sneakers (limited drop)', price_inr: 16995, category: 'Fashion',
    reason: 'Pichle 2 saal se ek hi joota pehen raha hoon. Par yeh wala thoda zyada mehenga hai.',
    alternative: 'Regular running shoes ₹4,000', closes_at: at(-30), outcome: 'skipped', created_at: at(-54), link: null },
  { id: 'r11', user_id: 'u3', item: 'Cult.fit Pro pass (10 months left)', price_inr: 10000, category: 'Health',
    reason: 'Dost ki job doosre sheher mein lag gayi. ₹15,000 wala pass ₹10,000 mein de raha hai, centre ghar ke paas hai.',
    alternative: 'Pehle 1 mahine ka pass', closes_at: at(30), outcome: null, created_at: at(-2), link: null },
  { id: 'r12', user_id: 'u5', item: 'Coffee machine (espresso + frother)', price_inr: 10000, category: 'Khana',
    reason: 'Café pe roz ₹220 ka cup jaata hai. Machine 3 mahine mein paisa wasool kar degi.',
    alternative: 'French press ₹1,000', closes_at: at(40), outcome: null, created_at: at(-1), link: 'https://www.amazon.in/dp/B0DEMO1234', photo: COFFEE_PIC },
  // Closed and not marked yet: the feed asks "Did you buy it?" about this one.
  { id: 'r10', user_id: 'me', item: 'Bluetooth party speaker', price_inr: 3499, category: 'Gadgets',
    reason: 'Ghar pe dosto ke saath music ke liye. Purana speaker kharab ho gaya.',
    alternative: 'Purana speaker repair karwa lo', closes_at: at(-2), outcome: null, created_at: at(-26), link: null },
  // Only admins see these two (demo of the "Hidden and banned" page).
  { id: 'r8', user_id: 'u7', item: 'Something reported three times', price_inr: 999, category: 'Other',
    reason: 'Demo: an arzi hidden after reports.', alternative: null, closes_at: at(10), outcome: null, created_at: at(-3), link: null, hidden: true },
  { id: 'r9', user_id: 'u8', item: 'Spam from a banned account', price_inr: 1, category: 'Other',
    reason: 'Demo: an arzi from a banned account. Nobody else sees it.', alternative: null, closes_at: at(16), outcome: null, created_at: at(-2), link: null },
];

const banned = new Set<string>(['u8']);
// Dev site: ?new=1 shows the app as a brand-new person (no arzi of your own yet).
if (typeof window !== 'undefined' && /[?&]new=1\b/.test(window.location?.search ?? '')) {
  for (let i = rows.length - 1; i >= 0; i--) if (rows[i].user_id === ME.id) rows.splice(i, 1);
}
const votes = new Map<string, Map<string, Verdict>>(); // requestId → (userId → verdict)
const verifiedVoters = new Set<string>(); // demo: about a third of voters verified their email
const reasons = new Map<string, Map<string, VoteReason>>(); // requestId → (userId → reason)
// Demo spread of reasons: mostly "need it" / "don't need it", the rest mixed.
const YES_MIX: VoteReason[] = ['need_it', 'worth_price', 'need_it', 'treat_yourself', 'worth_price'];
const NO_MIX: VoteReason[] = ['dont_need', 'wait_sale', 'dont_need', 'cheaper_option', 'too_much', 'dont_need', 'wait_sale'];
const setReason = (id: string, who: string, code: VoteReason) =>
  (reasons.get(id) ?? reasons.set(id, new Map()).get(id)!).set(who, code);
const seedVotes = (id: string, yes: number, no: number) => {
  const m = new Map<string, Verdict>();
  // Every 4th seeded vote has no reason, like the live votes cast before reasons existed.
  for (let i = 0; i < yes; i++) m.set(`s${id}y${i}`, 'approve'), i % 4 !== 3 && setReason(id, `s${id}y${i}`, YES_MIX[i % YES_MIX.length]);
  for (let i = 0; i < no; i++) m.set(`s${id}n${i}`, 'reject'), i % 4 !== 3 && setReason(id, `s${id}n${i}`, NO_MIX[i % NO_MIX.length]);
  [...m.keys()].forEach((k, i) => (i % 3 === 0 ? verifiedVoters.add(k) : null));
  votes.set(id, m);
};
seedVotes('r1', 9, 41); seedVotes('r2', 23, 19); seedVotes('r3', 6, 14); seedVotes('r4', 37, 5);
seedVotes('r5', 3, 22); seedVotes('r6', 28, 4); seedVotes('r7', 7, 31); seedVotes('r10', 12, 21);

const comments: Comment[] = [
  { id: 'c1', request_id: 'r1', user_id: 'u2', handle: handles.u2, body: 'Office walon ki EMI tum bharoge? Battery badlo, 2 saal aur chalega.', created_at: at(-5) },
  { id: 'c2', request_id: 'r1', user_id: 'u4', handle: handles.u4, body: 'Camera ke liye ₹1.3 lakh? Insta pe sab filter hi lagate hain 😅', created_at: at(-4) },
  { id: 'c3', request_id: 'r2', user_id: 'u5', handle: handles.u5, body: 'Lamba din tha toh kha lo beta. Kal se dal chawal.', created_at: at(-20) },
  { id: 'c4', request_id: 'r3', user_id: 'u6', handle: handles.u6, body: '"Kabhi kabhi" = kabhi nahi. Rehne do.', created_at: at(-10) },
  { id: 'c5', request_id: 'r6', user_id: 'u1', handle: handles.u1, body: 'Health ka kharcha hai, le lo. Wrist pehle.', created_at: at(-8) },
];

// Dev site only (1 Dec, Arpit: "at least 40 arzi to play with"): 42 more open arzi, with votes and a few
// opinions. The tests' demo keeps the small set above, so its order stays known; the live build drops this
// block entirely (the condition is fixed at build time).
if (process.env.EXPO_PUBLIC_APP_ENV === 'dev') {
  Object.assign(handles, {
    u9: 'Kanjoos Kachua 31', u10: 'Sasta Sher 76', u11: 'Bachat Billi 58', u12: 'Hisaabi Hiran 14', u13: 'Chillar Chuha 202',
    u14: 'Samajhdar Saand 47', u15: 'Sabar Siyaar 83', u16: 'Kanjoos Kauwa 19', u17: 'Sasta Sarus 66', u18: 'Bachat Bandar 25',
  });
  const more: [string, number, string, string, string | null, number, number][] = [
    ["Sony WH-1000XM6 headphones", 29990, 'Gadgets', "Metro mein roz 2 ghante, shor se sir dard hota hai. Purane earphones ka ek side band ho gaya.", "Sony WH-CH720N ₹8,990", 30, 3],
    ["Zara winter jacket", 7990, 'Fashion', "Delhi ki sardi aa rahi hai aur pichle saal wali jacket chhoti ho gayi.", "Decathlon jacket ₹2,999", 22, 5],
    ["Weekend Instamart party order", 2400, 'Khana', "Saturday ko dost aa rahe hain. Ghar pe banane ka time nahi hai.", "Potluck kar lo", 6, 2],
    ["Dyson Airwrap", 45900, 'Beauty', "Har din blow dry mein 30 minute jaate hain. Reels mein sab bol rahe hain life changing hai.", "Philips hair dryer ₹2,500", 44, 8],
    ["Robot vacuum cleaner", 18999, 'Ghar', "Kaamwali hafte mein 3 din nahi aati aur dog ke baal har jagah hain.", "Normal vacuum ₹5,000", 36, 10],
    ["Manali trip in December", 22000, 'Travel', "Kabhi snow nahi dekhi. Office se 5 din ki chhutti mil gayi hai.", "Mussoorie, paas aur sasta", 50, 4],
    ["PS5 Slim", 44990, 'Fun', "Office ke baad relax karne ko kuch chahiye. Dost bhi online khelte hain.", "Second-hand PS4 ₹15,000", 28, 7],
    ["Apple Watch SE", 24900, 'Health', "Running shuru ki hai, steps aur heart rate track karna hai.", "Fitness band ₹3,500", 18, 9],
    ["Kindle Paperwhite", 16999, 'Gadgets', "Phone pe padhne se aankhein dukhti hain. Saal mein 20 kitabein padhta hoon.", "Library card ₹500", 26, 6],
    ["Gold earrings for Maa (Diwali)", 32000, 'Fashion', "Maa ne kabhi apne liye kuch nahi liya. Pehli baar main dila sakta hoon.", null, 40, 12],
    ["Ergonomic office chair", 14500, 'Ghar', "Work from home 3 din, kamar dard roz ka ho gaya hai.", "Cushion + footrest ₹1,800", 32, 3],
    ["Concert tickets (2, gold section)", 9500, 'Fun', "Girlfriend ka birthday hai aur uska favourite singer aa raha hai.", "Silver section ₹4,000", 10, 2],
    ["Protein powder (2 kg)", 5600, 'Health', "Gym trainer bol raha hai protein kam hai. Diet mein dal paneer kam hai.", "Ghar ka sattu", 14, 11],
    ["Second-hand Activa", 42000, 'Other', "Office 9 km door hai, auto mein roz ₹300 jaate hain.", "Metro + cycle", 60, 20],
    ["iPad Air for notes", 59900, 'Gadgets', "MBA shuru hua hai, case studies padhni hain. Sab iPad pe notes lete hain.", "Second-hand iPad ₹18,000", 34, 5],
    ["Designer lehenga for cousin's wedding", 38000, 'Fashion', "Shaadi mein sab dekhte hain. Shayad ek hi baar pehnungi.", "Rent kar lo ₹6,000 mein", 48, 14],
    ["Biryani subscription (12 meals)", 3600, 'Khana', "Akela rehta hoon, khana banana nahi aata. Roz order karne se sasta hai.", "Cooking class + tiffin", 20, 1],
    ["Laser hair removal (6 sessions)", 24000, 'Beauty', "Har mahine waxing ka dard aur ₹1,500. Do saal mein paisa wasool.", "Trimmer ₹2,000", 52, 16],
    ["Smart TV 55 inch", 42990, 'Ghar', "Purana 32 inch wala hai. IPL aur movies ke liye bada chahiye.", "43 inch ₹26,000", 38, 6],
    ["Bali honeymoon package", 115000, 'Travel', "Shaadi February mein hai. Dono ki pehli international trip hogi.", "Andaman ₹70,000", 70, 18],
    ["Seiko 5 watch", 21500, 'Fashion', "Pehli salary ka gift khud ko. Bachpan se chahiye thi.", "Casio ₹4,000", 24, 4],
    ["Air purifier", 12999, 'Health', "AQI 400 hai, bachche ko raat mein khansi ho rahi hai.", null, 16, 3],
    ["Guitar + online classes", 11000, 'Fun', "10 saal se seekhna hai. Is baar 6 mahine ka plan banaya hai.", "OLX guitar ₹3,000", 42, 9],
    ["Coffee pods (100)", 4500, 'Khana', "Machine le li thi, ab pods khatam. Har cup ₹45 ka padta hai.", "Normal coffee powder", 8, 22],
    ["Sunscreen + vitamin C serum", 1899, 'Beauty', "Dermatologist ne tan ke liye bola. Combo pe 30% off hai.", "Sirf sunscreen", 12, 2],
    ["Standing desk", 19500, 'Ghar', "Din mein 10 ghante baithta hoon. Doctor ne khade hokar kaam karne ko bola.", "Laptop stand ₹1,500", 46, 13],
    ["Thailand trip with friends", 55000, 'Travel', "Boys trip, 4 log. Flight deal abhi mil rahi hai.", "Vietnam sasta hai", 30, 5],
    ["English willow cricket bat", 15500, 'Fun', "Weekend league mein khelta hoon. Kashmir willow toot gaya.", "Kashmir willow ₹4,000", 22, 8],
    ["Gym membership (1 year)", 18000, 'Health', "Saal ka plan sasta pad raha hai. Par pichli baar 2 mahine hi gaya tha.", "Monthly ₹2,000", 26, 4],
    ["Used Royal Enfield Classic 350", 120000, 'Other', "Ladakh trip ka sapna hai. Dost bech raha hai, 2 saal purani.", "Trip ke liye bike rent", 66, 19],
    ["New phone for Papa", 74999, 'Gadgets', "Unka phone 6 saal purana hai, WhatsApp hang hota hai.", "Mid-range phone ₹38,000", 28, 6],
    ["Jeans (buy 2 get 1)", 8997, 'Fashion', "Offer chal raha hai aur saari jeans phat gayi hain.", "Ek abhi, baaki sale mein", 6, 1],
    ["Dining membership (1 year)", 4000, 'Khana', "Hafte mein ek baar bahar khana banta hai. Membership se sasta padega.", null, 18, 7],
    ["Hair spa + keratin", 6500, 'Beauty', "Baal bahut frizzy hain aur shaadi ka season hai.", "Ghar pe hair mask", 30, 10],
    ["Front-load washing machine", 34000, 'Ghar', "Purani machine 9 saal ki hai, ab har mahine repair.", "Top load ₹18,000", 54, 15],
    ["Kedarnath trip with parents", 14000, 'Travel', "Mummy papa ki bahut ichha hai. Is saal nahi gaye toh phir mushkil.", null, 40, 6],
    ["Board games bundle", 5200, 'Fun', "Ghar pe dost aate hain toh sab phone hi dekhte rehte hain.", "Ek game abhi, ek baad mein", 14, 3],
    ["Electric toothbrush", 3999, 'Health', "Dentist ne bola gums kharab ho rahe hain brushing se.", "Soft manual brush ₹150", 10, 2],
    ["Data science course", 35000, 'Other', "Career switch karna hai. 6 mahine ki EMI ka option hai.", "Free YouTube + Kaggle", 58, 12],
    ["Smart ring", 28999, 'Gadgets', "Sleep track karni hai, neend theek nahi aati.", "Phone ka sleep app", 36, 7],
    ["Kanjeevaram silk saree", 12500, 'Fashion', "Har Pongal pe naya leti hoon, is baar asli Kanjeevaram chahiye.", "Cotton silk ₹4,000", 26, 9],
    ["Mixer grinder (750W)", 4999, 'Ghar', "Purana wala dosa batter nahi pees pata.", null, 12, 4],
  ];
  // Drawn stand-ins for shop photos on a dozen of them (1 Dec, Arpit: "show me some with photos").
  const pics: Record<string, string> = {
    d1: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMDAgMjAwIj48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxMDAiIHI9IjkyIiBmaWxsPSIjRjRFRUVBIi8+PHBhdGggZD0iTTQ4IDExMiBWOTYgYTUyIDUyIDAgMCAxIDEwNCAwIFYxMTIiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzNBM0E0NCIgc3Ryb2tlLXdpZHRoPSIxMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+PHJlY3QgeD0iMzQiIHk9IjEwNCIgd2lkdGg9IjMwIiBoZWlnaHQ9IjUyIiByeD0iMTIiIGZpbGw9IiMzQTNBNDQiLz48cmVjdCB4PSIxMzYiIHk9IjEwNCIgd2lkdGg9IjMwIiBoZWlnaHQ9IjUyIiByeD0iMTIiIGZpbGw9IiMzQTNBNDQiLz48cmVjdCB4PSI0MCIgeT0iMTEyIiB3aWR0aD0iMTgiIGhlaWdodD0iMzYiIHJ4PSI4IiBmaWxsPSIjNkM2Qzc4Ii8+PHJlY3QgeD0iMTQyIiB5PSIxMTIiIHdpZHRoPSIxOCIgaGVpZ2h0PSIzNiIgcng9IjgiIGZpbGw9IiM2QzZDNzgiLz48L3N2Zz4=',
    d2: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMDAgMjAwIj48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxMDAiIHI9IjkyIiBmaWxsPSIjRjRFRUVBIi8+PHBhdGggZD0iTTcwIDQwIEwxMDAgNTIgTDEzMCA0MCBMMTYwIDYwIEwxNjggMTUwIEwxNDggMTU0IEwxNDYgMTAwIEwxNDQgMTY2IEg1NiBMNTQgMTAwIEw1MiAxNTQgTDMyIDE1MCBMNDAgNjAgWiIgZmlsbD0iIzJGNUQ1MCIvPjxwYXRoIGQ9Ik0xMDAgNTIgVjE2NiIgc3Ryb2tlPSIjMUUzRDM0IiBzdHJva2Utd2lkdGg9IjQiLz48cGF0aCBkPSJNNTYgODggSDE0NCBNNTYgMTE2IEgxNDQgTTU2IDE0MiBIMTQ0IiBzdHJva2U9IiMyNDQ4M0UiIHN0cm9rZS13aWR0aD0iMyIvPjxwYXRoIGQ9Ik04NCA0MCBRMTAwIDMwIDExNiA0MCBMMTAwIDUyIFoiIGZpbGw9IiMxRTNEMzQiLz48L3N2Zz4=',
    d7: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMDAgMjAwIj48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxMDAiIHI9IjkyIiBmaWxsPSIjRjRFRUVBIi8+PHJlY3QgeD0iNzAiIHk9IjI4IiB3aWR0aD0iMzQiIGhlaWdodD0iMTM2IiByeD0iMTAiIGZpbGw9IiNGN0Y3RkEiIHN0cm9rZT0iI0Q1RDVERSIgc3Ryb2tlLXdpZHRoPSIyIi8+PHJlY3QgeD0iMTA0IiB5PSI0MCIgd2lkdGg9IjEwIiBoZWlnaHQ9IjExMiIgcng9IjQiIGZpbGw9IiMyNjI2MkUiLz48cmVjdCB4PSIxMTQiIHk9IjI4IiB3aWR0aD0iMjIiIGhlaWdodD0iMTM2IiByeD0iOSIgZmlsbD0iI0Y3RjdGQSIgc3Ryb2tlPSIjRDVENURFIiBzdHJva2Utd2lkdGg9IjIiLz48cGF0aCBkPSJNNDAgMTUwIHExMCAtMjYgMzQgLTIwIGgyMCBxMjQgLTYgMzQgMjAgcTQgMTQgLTEwIDE2IHEtMTAgMCAtMTYgLTEwIGgtMzYgcS02IDEwIC0xNiAxMCBxLTE0IC0yIC0xMCAtMTZ6IiBmaWxsPSIjRThFOEVFIiBzdHJva2U9IiNDOUM5RDQiIHN0cm9rZS13aWR0aD0iMiIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMTYgLTYpIHNjYWxlKDAuOSkiLz48L3N2Zz4=',
    d8: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMDAgMjAwIj48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxMDAiIHI9IjkyIiBmaWxsPSIjRjRFRUVBIi8+PHJlY3QgeD0iODAiIHk9IjIwIiB3aWR0aD0iNDAiIGhlaWdodD0iNDQiIHJ4PSI4IiBmaWxsPSIjM0U0QzVFIi8+PHJlY3QgeD0iODAiIHk9IjEzNiIgd2lkdGg9IjQwIiBoZWlnaHQ9IjQ0IiByeD0iOCIgZmlsbD0iIzNFNEM1RSIvPjxyZWN0IHg9IjYyIiB5PSI1NiIgd2lkdGg9Ijc2IiBoZWlnaHQ9Ijg4IiByeD0iMjIiIGZpbGw9IiMyNjI2MkUiLz48cmVjdCB4PSI3MCIgeT0iNjQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI3MiIgcng9IjE2IiBmaWxsPSIjMEUxNTIwIi8+PGNpcmNsZSBjeD0iMTAwIiBjeT0iMTAwIiByPSIyMiIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjM0REQzk3IiBzdHJva2Utd2lkdGg9IjYiIHN0cm9rZS1kYXNoYXJyYXk9IjEwMCA0MCIvPjxyZWN0IHg9IjEzOCIgeT0iODgiIHdpZHRoPSI2IiBoZWlnaHQ9IjE4IiByeD0iMyIgZmlsbD0iIzNFNEM1RSIvPjwvc3ZnPg==',
    d9: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMDAgMjAwIj48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxMDAiIHI9IjkyIiBmaWxsPSIjRjRFRUVBIi8+PHJlY3QgeD0iNTYiIHk9IjI2IiB3aWR0aD0iODgiIGhlaWdodD0iMTQ4IiByeD0iMTIiIGZpbGw9IiMyQjJCMzMiLz48cmVjdCB4PSI2NCIgeT0iMzYiIHdpZHRoPSI3MiIgaGVpZ2h0PSIxMjAiIHJ4PSI0IiBmaWxsPSIjRjFFRUU2Ii8+PHBhdGggZD0iTTc0IDU0IEgxMjYgTTc0IDY2IEgxMjIgTTc0IDc4IEgxMjYgTTc0IDkwIEgxMTYgTTc0IDEwMiBIMTI2IE03NCAxMTQgSDEyMCBNNzQgMTI2IEgxMTAiIHN0cm9rZT0iIzlBOTY4QyIgc3Ryb2tlLXdpZHRoPSI0IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48L3N2Zz4=',
    d11: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMDAgMjAwIj48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxMDAiIHI9IjkyIiBmaWxsPSIjRjRFRUVBIi8+PHJlY3QgeD0iNjYiIHk9IjIyIiB3aWR0aD0iNjgiIGhlaWdodD0iNzgiIHJ4PSIxOCIgZmlsbD0iIzJGM0I1MiIvPjxyZWN0IHg9IjU4IiB5PSI5OCIgd2lkdGg9Ijg0IiBoZWlnaHQ9IjIyIiByeD0iMTAiIGZpbGw9IiMzQjRBNjYiLz48cmVjdCB4PSI5NiIgeT0iMTIwIiB3aWR0aD0iOCIgaGVpZ2h0PSIzMCIgZmlsbD0iIzU1NjA2RiIvPjxwYXRoIGQ9Ik0xMDAgMTUwIEw2MiAxNjYgTTEwMCAxNTAgTDEzOCAxNjYgTTEwMCAxNTAgTDEwMCAxNzIgTTEwMCAxNTAgTDc2IDE3NCBNMTAwIDE1MCBMMTI0IDE3NCIgc3Ryb2tlPSIjNTU2MDZGIiBzdHJva2Utd2lkdGg9IjYiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjxyZWN0IHg9IjQ4IiB5PSI4NCIgd2lkdGg9IjEwIiBoZWlnaHQ9IjI2IiByeD0iNSIgZmlsbD0iIzU1NjA2RiIvPjxyZWN0IHg9IjE0MiIgeT0iODQiIHdpZHRoPSIxMCIgaGVpZ2h0PSIyNiIgcng9IjUiIGZpbGw9IiM1NTYwNkYiLz48L3N2Zz4=',
    d19: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMDAgMjAwIj48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxMDAiIHI9IjkyIiBmaWxsPSIjRjRFRUVBIi8+PHJlY3QgeD0iMTgiIHk9IjQ0IiB3aWR0aD0iMTY0IiBoZWlnaHQ9Ijk4IiByeD0iNiIgZmlsbD0iIzFGMUYyNiIvPjxyZWN0IHg9IjI0IiB5PSI1MCIgd2lkdGg9IjE1MiIgaGVpZ2h0PSI4NiIgcng9IjMiIGZpbGw9IiMzQzVBOEEiLz48cGF0aCBkPSJNMjQgMTIwIEw3MCA4NCBMMTAwIDEwNiBMMTMyIDc0IEwxNzYgMTEyIFYxMzYgSDI0WiIgZmlsbD0iIzRFNzRCMCIvPjxjaXJjbGUgY3g9IjE1MCIgY3k9IjcwIiByPSI5IiBmaWxsPSIjRjNDOTY5Ii8+PHBhdGggZD0iTTg0IDE0MiBMNzYgMTYyIEgxMjQgTDExNiAxNDIiIGZpbGw9IiMzQTNBNDQiLz48L3N2Zz4=',
    d23: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMDAgMjAwIj48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxMDAiIHI9IjkyIiBmaWxsPSIjRjRFRUVBIi8+PHJlY3QgeD0iMTA0IiB5PSIxOCIgd2lkdGg9IjEyIiBoZWlnaHQ9Ijk2IiByeD0iNCIgZmlsbD0iIzZCNEEyRSIgdHJhbnNmb3JtPSJyb3RhdGUoMzAgMTEwIDY2KSIvPjxjaXJjbGUgY3g9Ijg0IiBjeT0iMTIwIiByPSIzMiIgZmlsbD0iI0M0ODEzQiIvPjxjaXJjbGUgY3g9IjcwIiBjeT0iMTQyIiByPSIzNiIgZmlsbD0iI0M0ODEzQiIvPjxjaXJjbGUgY3g9Ijc4IiBjeT0iMTI4IiByPSIxMCIgZmlsbD0iIzRBMkYxQSIvPjxyZWN0IHg9IjEyOCIgeT0iMTQiIHdpZHRoPSIyMiIgaGVpZ2h0PSIxNiIgcng9IjQiIGZpbGw9IiM0QTJGMUEiIHRyYW5zZm9ybT0icm90YXRlKDMwIDEzOSAyMikiLz48L3N2Zz4=',
    d28: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMDAgMjAwIj48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxMDAiIHI9IjkyIiBmaWxsPSIjRjRFRUVBIi8+PHJlY3QgeD0iOTQiIHk9IjE2IiB3aWR0aD0iMTIiIGhlaWdodD0iNTAiIHJ4PSI1IiBmaWxsPSIjMkIyQjMzIiB0cmFuc2Zvcm09InJvdGF0ZSgyMCAxMDAgMTAwKSIvPjxyZWN0IHg9IjgyIiB5PSI2MiIgd2lkdGg9IjM2IiBoZWlnaHQ9IjExOCIgcng9IjEwIiBmaWxsPSIjRTZDNDhDIiB0cmFuc2Zvcm09InJvdGF0ZSgyMCAxMDAgMTAwKSIvPjxyZWN0IHg9IjkwIiB5PSI3MiIgd2lkdGg9IjIwIiBoZWlnaHQ9Ijk4IiByeD0iOCIgZmlsbD0iI0YwRDdBOCIgdHJhbnNmb3JtPSJyb3RhdGUoMjAgMTAwIDEwMCkiLz48L3N2Zz4=',
    d31: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMDAgMjAwIj48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxMDAiIHI9IjkyIiBmaWxsPSIjRjRFRUVBIi8+PHJlY3QgeD0iNjIiIHk9IjIyIiB3aWR0aD0iNzYiIGhlaWdodD0iMTU2IiByeD0iMTYiIGZpbGw9IiMyQjJCMzMiLz48cmVjdCB4PSI2OCIgeT0iMzAiIHdpZHRoPSI2NCIgaGVpZ2h0PSIxNDAiIHJ4PSIxMSIgZmlsbD0iIzVCN0ZENiIvPjxyZWN0IHg9IjY4IiB5PSIzMCIgd2lkdGg9IjY0IiBoZWlnaHQ9IjcwIiByeD0iMTEiIGZpbGw9IiM3QzlCRTYiLz48cmVjdCB4PSI4OCIgeT0iMzQiIHdpZHRoPSIyNCIgaGVpZ2h0PSI3IiByeD0iMy41IiBmaWxsPSIjMkIyQjMzIi8+PGNpcmNsZSBjeD0iMTAwIiBjeT0iMTU2IiByPSI1IiBmaWxsPSIjQzlENkY3Ii8+PC9zdmc+',
    d35: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMDAgMjAwIj48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxMDAiIHI9IjkyIiBmaWxsPSIjRjRFRUVBIi8+PHJlY3QgeD0iNDYiIHk9IjI4IiB3aWR0aD0iMTA4IiBoZWlnaHQ9IjE0NiIgcng9IjEwIiBmaWxsPSIjRjVGNkY4IiBzdHJva2U9IiNDREQxRDgiIHN0cm9rZS13aWR0aD0iMyIvPjxyZWN0IHg9IjQ2IiB5PSIyOCIgd2lkdGg9IjEwOCIgaGVpZ2h0PSIyNiIgcng9IjEwIiBmaWxsPSIjRTNFNkVCIi8+PGNpcmNsZSBjeD0iMTIwIiBjeT0iNDEiIHI9IjYiIGZpbGw9IiM5QUEzQUYiLz48cmVjdCB4PSI1OCIgeT0iMzYiIHdpZHRoPSIzNCIgaGVpZ2h0PSIxMCIgcng9IjMiIGZpbGw9IiM5QUEzQUYiLz48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxMTIiIHI9IjQwIiBmaWxsPSIjQ0REMUQ4Ii8+PGNpcmNsZSBjeD0iMTAwIiBjeT0iMTEyIiByPSIzMCIgZmlsbD0iIzdGQThENiIvPjxwYXRoIGQ9Ik03NiAxMTggcTEyIC0xMiAyNCAwIHQyNCAwIiBmaWxsPSJub25lIiBzdHJva2U9IiNCOUQyRUUiIHN0cm9rZS13aWR0aD0iNSIvPjwvc3ZnPg==',
    d42: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMDAgMjAwIj48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxMDAiIHI9IjkyIiBmaWxsPSIjRjRFRUVBIi8+PHBhdGggZD0iTTcwIDQwIEgxMzAgTDEyNCAxMTYgSDc2IFoiIGZpbGw9IiNEREU4RUYiIHN0cm9rZT0iI0E5QkJDNyIgc3Ryb2tlLXdpZHRoPSIzIi8+PHJlY3QgeD0iNjYiIHk9IjMwIiB3aWR0aD0iNjgiIGhlaWdodD0iMTIiIHJ4PSI1IiBmaWxsPSIjM0EzQTQ0Ii8+PHJlY3QgeD0iNjAiIHk9IjExNiIgd2lkdGg9IjgwIiBoZWlnaHQ9IjU0IiByeD0iMTIiIGZpbGw9IiNDMDM5MkIiLz48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxNDMiIHI9IjEwIiBmaWxsPSIjRjJGMkYyIi8+PHBhdGggZD0iTTg4IDk2IEwxMTIgODQgTTg4IDg0IEwxMTIgOTYiIHN0cm9rZT0iIzdFOTVBNSIgc3Ryb2tlLXdpZHRoPSI0IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48L3N2Zz4=',
  };
  more.forEach(([item, price_inr, category, reason, alternative, left, ago], i) => {
    const id = `d${i + 1}`;
    rows.push({ id, user_id: `u${9 + (i % 10)}`, item, price_inr, category, reason, alternative, closes_at: at(left), outcome: null, created_at: at(-ago), link: pics[id] ? 'https://www.amazon.in/dp/B0DEMO0000' : null, photo: pics[id] });
    seedVotes(id, ((i * 7) % 33) + 2, ((i * 11) % 29) + 2);
  });
  const said = ['Pehle ek mahine ruk ke dekho.', 'Le lo, kaam ki cheez hai.', 'Sale mein aadhe daam mein milega.', 'Zaroorat hai toh soch mat.', 'Purana wala theek karwa lo pehle.'];
  ['d1', 'd4', 'd7', 'd15', 'd20', 'd30'].forEach((rid, i) =>
    [0, 1].forEach((k) => {
      const uid = `u${1 + ((i + k * 3) % 6)}`;
      comments.push({ id: `dc${i}${k}`, request_id: rid, user_id: uid, handle: handles[uid], body: said[(i + k) % said.length], created_at: at(-1 - k) });
    }),
  );
}

let seq = 100;
const blocked = new Set<string>();
const visible = (userId: string) => !blocked.has(userId);
// Hidden arzi and banned people's arzi reach only admins and the author (silent ban).
const shown = (r: Row) => visible(r.user_id) && (ME.isAdmin || r.user_id === ME.id || (!r.hidden && !banned.has(r.user_id)));
const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 150));

function view(r: Row): FeedItem {
  const m = votes.get(r.id) ?? new Map<string, Verdict>();
  let a = 0, rej = 0, va = 0, vr = 0;
  m.forEach((v, who) => {
    if (v === 'approve') a++;
    else rej++;
    if (verifiedVoters.has(who)) v === 'approve' ? va++ : vr++;
  });
  return {
    ...r,
    handle: handles[r.user_id] ?? '—',
    approve_count: a,
    reject_count: rej,
    verified_approve: va,
    verified_reject: vr,
    comment_count: comments.filter((c) => c.request_id === r.id).length,
    my_vote: m.get(ME.id) ?? null,
  };
}
const sorted = () => [...rows].sort((x, y) => y.created_at.localeCompare(x.created_at));

/** Makes the demo feel alive: strangers trickle in on your new arzi. */
function simulateCrowd(id: string) {
  const lines = ['Pehle 1 hafta ruko, phir bhi chahiye toh le lena.', 'Zaroorat hai ya shauk? Sach bolo 😄', 'Sale khatam nahi hogi, tension mat lo.'];
  [3000, 7000, 12000].forEach((ms, i) =>
    setTimeout(() => {
      const m = votes.get(id) ?? new Map<string, Verdict>();
      for (let k = 0; k < 2 + i; k++) {
        const v: Verdict = Math.random() < 0.4 ? 'approve' : 'reject';
        const pool = v === 'approve' ? YES_MIX : NO_MIX;
        m.set(`sim${id}${i}${k}`, v);
        setReason(id, `sim${id}${i}${k}`, pool[Math.floor(Math.random() * pool.length)]);
      }
      votes.set(id, m);
      const uid = `u${1 + i}`;
      comments.push({ id: `c${++seq}`, request_id: id, user_id: uid, handle: handles[uid], body: lines[i], created_at: new Date().toISOString() });
    }, ms),
  );
}

export const mockApi: Api = {
  init: () => delay({ ...ME }),
  onSignedIn: () => () => {},
  feed: (kind) =>
    delay(
      sorted()
        .filter((r) => shown(r) && (kind === 'open') === new Date(r.closes_at).getTime() > Date.now())
        .map(view),
    ),
  mine: () => delay(sorted().filter((r) => r.user_id === ME.id).map(view)),
  get(id) {
    const r = rows.find((x) => x.id === id && shown(x));
    return delay(r ? view(r) : null);
  },
  comments: (id) => delay(comments.filter((c) => c.request_id === id && visible(c.user_id))),
  async create(r) {
    const id = `r${++seq}`;
    const { duration_hours, ...fields } = r;
    // Like the live server: an Amazon link gets its product photo (the poster can't set one).
    const photo = fields.link && /amazon|amzn/.test(fields.link) ? DEMO_PRODUCT : null;
    rows.push({ ...fields, id, user_id: ME.id, closes_at: at(Math.min(duration_hours, 168)), outcome: null, created_at: new Date().toISOString(), photo });
    votes.set(id, new Map());
    simulateCrowd(id);
    return delay(id);
  },
  guestVotesLeft() {
    if (ME.email) return delay(null);
    let n = 0;
    votes.forEach((m) => m.has(ME.id) && n++);
    return delay(Math.max(0, 20 - n));
  },

  async vote(id, v, reason) {
    const r = rows.find((x) => x.id === id);
    if (!r || r.user_id === ME.id) throw new Error('Apni arzi pe vote nahi kar sakte');
    if (new Date(r.closes_at).getTime() < Date.now()) throw new Error('Voting band ho gayi');
    if (!ME.email && !votes.get(id)?.has(ME.id) && (await this.guestVotesLeft()) === 0) throw new Error('GUEST_VOTE_LIMIT');
    if (reason && !REASONS[v].includes(reason)) throw new Error('Wrong reason for this vote');
    (votes.get(id) ?? votes.set(id, new Map()).get(id)!).set(ME.id, v);
    if (reason) setReason(id, ME.id, reason);
    else reasons.get(id)?.delete(ME.id);
    await delay(null);
  },
  voteReasons(id) {
    const r = rows.find((x) => x.id === id && visible(x.user_id));
    const m = votes.get(id);
    // Same rule as the database: only once you've voted, it's yours, or voting has closed.
    const canSee = !!r && (r.user_id === ME.id || !!m?.has(ME.id) || new Date(r.closes_at).getTime() <= Date.now());
    if (!canSee) return delay([]);
    const n = new Map<VoteReason, number>();
    reasons.get(id)?.forEach((code) => n.set(code, (n.get(code) ?? 0) + 1));
    return delay([...n].map(([reason, count]) => ({ reason, n: count })));
  },
  async comment(id, body) {
    comments.push({ id: `c${++seq}`, request_id: id, user_id: ME.id, handle: ME.handle, body, created_at: new Date().toISOString() });
    await delay(null);
  },
  async setOutcome(id, o) {
    const r = rows.find((x) => x.id === id);
    if (r) r.outcome = o;
    await delay(null);
  },
  async setFeatureOk(id, ok) {
    const r = rows.find((x) => x.id === id && x.user_id === ME.id);
    if (r) r.feature_ok = ok;
    await delay(null);
  },
  setSource: () => delay(undefined),
  report: () => delay(undefined),
  adminSetHidden(type, id, hide) {
    if (!ME.isAdmin) throw new Error('NOT_ADMIN');
    const r = type === 'request' ? rows.find((x) => x.id === id) : undefined;
    if (r) r.hidden = hide;
    return delay(undefined);
  },
  async adminSetBanned(userId, ban) {
    if (!ME.isAdmin) throw new Error('NOT_ADMIN');
    if (ban) banned.add(userId);
    else banned.delete(userId);
    await delay(null);
  },
  adminBannedIds: () => delay(ME.isAdmin ? [...banned] : []),
  async block(userId) {
    blocked.add(userId);
    await delay(null);
  },
  // Demo: any email works, the code is always 123456.
  sendEmailCode: () => delay('link' as const),
  async verifyEmailCode(email, code) {
    if (code !== '123456') throw new Error('Galat code (demo mein 123456 daalo)');
    ME.email = email;
    ME.id = 'me'; // back to the same account (after a log out too)
    return delay({ ...ME });
  },
  async linkPreview(url: string) {
    const site = (url.match(/^https?:\/\/([^/:?#]+)/i)?.[1] ?? '').replace(/^www\./i, '').toLowerCase();
    if (/notallowed|example\./.test(site)) return delay({ allowed: false, site });
    if (/amazon|amzn/.test(site)) return delay({ allowed: true, site, title: 'Sony WH-1000XM5 Wireless Noise Cancelling Headphones', image: DEMO_PRODUCT });
    return delay({ allowed: true, site, title: null, image: null });
  },
  async track(visitor: string, session: string, events: import('./track').TrackEvent[]) {
    // Demo: kept on the page so the browser tests can check which events were sent.
    const g = globalThis as unknown as { __rzEvents?: { visitor: string; session: string; n: string; p: object }[] };
    g.__rzEvents = [...(g.__rzEvents ?? []), ...events.map((e) => ({ visitor, session, ...e }))];
  },
  async signInWithGoogleToken() {
    ME.email = 'demo.google@gmail.com';
    ME.id = 'me';
    return delay({ ...ME });
  },
  async signInWithGoogle() {
    ME.email = 'demo.google@gmail.com';
    ME.id = 'me';
    return delay({ ...ME });
  },
  async signOut() {
    ME.email = null;
    ME.id = `guest-${Date.now()}`;
    return delay({ ...ME });
  },
  async deleteAccount() {
    for (let i = rows.length - 1; i >= 0; i--) if (rows[i].user_id === ME.id) rows.splice(i, 1);
    ME.email = null;
    return delay({ ...ME });
  },
};
