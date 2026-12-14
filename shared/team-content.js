export const TEAM_META = {
  title: 'AutoLander for Dealerships | Team Plans from $117/mo',
  description: 'Your salespeople won’t post? Now they don’t have to. AutoPilot posts, reprices and pulls sold cars for every rep, and you see it all. $39 per rep, team plans from $117/mo.',
  ogCardEyebrow: 'For dealership teams',
  ogCardTitle: 'Put your whole sales floor on Marketplace',
};

/**
 * Hero headline + sub, one per ad angle (message match: the ad's hook is the page's H1).
 *   a        the default page (hook No. 23, 'won't post / don't have to'); the build prerenders this one.
 *   b, c, d  the first owner/manager ad set (V3-10, V4 / Busy Floor / V3-12, V3-02 / V3-11 / Inventory Gap).
 *            Live ads link to these, so their headlines stay as they ran.
 *   numbers  the hook's number in the team-plan hook list: an ad built on hook No. 51 links to /team/?v=51.
 * Every sub is the site's own claim (pricing card, FAQ, feature copy) with that hook's pain in front of it.
 * A new key also goes in src/team/variant.js (the boot code reads that list; a test keeps the two in step).
 */
export const HEADLINE_SEGMENTS = {
  a: [
    { text: 'Your salespeople won’t post. Fine. ' },
    { text: 'Now they don’t have to.', accent: true },
  ],
  b: [
    { text: 'You stopped asking who posted. ' },
    { text: 'Put it on AutoPilot.', accent: true },
  ],
  c: [
    { text: 'Your people ', accent: false },
    { text: 'sell.', accent: true },
    { text: ' AutoPilot does ' },
    { text: 'the posting.', accent: true },
  ],
  d: [
    { text: 'How many of your cars can a buyer ' },
    { text: 'find tonight?', accent: true },
  ],
  1: [
    { text: 'That truck’s been on your lot seventy-four days. ' },
    { text: 'Nobody’s seen it.', accent: true },
  ],
  6: [
    { text: 'You dropped the price three times. ' },
    { text: 'Did anyone actually see it?', accent: true },
  ],
  8: [
    { text: 'Fresh trade hits your feed. ' },
    { text: 'It’s already in the posting queue.', accent: true },
  ],
  11: [
    { text: 'One deal. ' },
    { text: 'That’s all it takes to pay for your whole team for a year.', accent: true },
  ],
  13: [
    { text: 'Your whole team costs less per day than ' },
    { text: 'one car costs to sit on your lot.', accent: true },
  ],
  16: [
    { text: 'One rep sells one car, and the whole team plan is paid for. ' },
    { text: 'Then what?', accent: true },
  ],
  22: [
    { text: 'We made Marketplace so easy ' },
    { text: 'your laziest rep can’t mess it up.', accent: true },
  ],
  23: [
    { text: 'Your reps have one job now: ' },
    { text: 'don’t turn the computer off.', accent: true },
  ],
  31: [
    { text: 'Your best salesperson is paying for this ' },
    { text: 'out of their own pocket.', accent: true },
  ],
  41: [
    { text: 'Your reps are posting your cars on Facebook right now. ' },
    { text: 'Do you know what they’re saying?', accent: true },
  ],
  49: [
    { text: 'Your rep says he posted forty cars. ' },
    { text: 'Prove it.', accent: true },
  ],
  50: [
    { text: 'Who on your team actually posted today? ' },
    { text: 'Stop asking. Start seeing.', accent: true },
  ],
  51: [
    { text: 'Your best rep just quit. ' },
    { text: 'His Marketplace listings left with him.', accent: true },
  ],
  61: [
    { text: 'You’re paying for leads you share with ' },
    { text: 'the dealer across the street.', accent: true },
  ],
  63: [
    { text: 'The biggest car lot in your town isn’t a dealership. ' },
    { text: 'It’s Facebook.', accent: true },
  ],
  71: [
    { text: 'The store down the street posted eighty cars this week. ' },
    { text: 'You posted six.', accent: true },
  ],
  81: [
    { text: 'You sold that car Saturday. ' },
    { text: 'It’s still on Facebook Wednesday.', accent: true },
  ],
  87: [
    { text: 'That listing photo is ' },
    { text: 'a blurry car in the rain.', accent: true },
  ],
  92: [
    { text: 'Your dad built this lot on a handshake. ' },
    { text: 'You’ll keep it with a system.', accent: true },
  ],
};

export const HEADLINES = Object.fromEntries(
  Object.entries(HEADLINE_SEGMENTS).map(([key, parts]) => [key, parts.map((part) => part.text).join('')]),
);

export const SUBS = {
  a: 'AutoPilot posts your inventory to Marketplace through every rep’s own Facebook profile, day and night: new cars up, price drops pushed, sold units pulled down. You see every rep and every listing on one screen. So easy your laziest rep can’t mess it up. $39 per sales rep.',
  b: 'The Manager Dashboard shows every rep’s posts, live listings and sold cars, so you never have to ask. AutoPilot does the posting for your whole floor from one inventory feed. $39 per sales rep.',
  c: 'AutoPilot runs the whole listing cycle for every salesperson on your floor, day and night: new cars posted, prices updated, sold units pulled down. One Manager Dashboard shows you who’s posting. $39 per sales rep.',
  d: 'Your buyers scroll Marketplace every night. AutoPilot keeps your inventory in front of them through every salesperson on your floor: posted, priced right and cleaned up, day and night. $39 per sales rep.',
  1: 'Every night it sits, it costs you money, and the auction doesn’t care what you’ve got in it. AutoPilot works through your whole inventory feed and posts it to Marketplace through every rep on your floor, day and night, so local buyers can find that truck before you wholesale it. $39 per sales rep.',
  6: 'A price cut only works if the listing changes too. AutoPilot reads your feed and updates the price on Marketplace by itself, posts your new cars and pulls sold units down, for every rep on your floor. You see it all in one Manager Dashboard. $39 per sales rep.',
  8: 'Your freshest units are your fastest sales, while the gross is still in them. AutoPilot queues new arrivals from your inventory feed and posts them through your reps’ own Facebook profiles, day and night. Nobody has to remember. $39 per sales rep.',
  11: 'Three reps on Starter is $117 a month: $1,404 a year. If the gross on one car beats that, the first deal off Marketplace covers the year. Run your own floor in the calculator below. AutoPilot does the posting for every rep, month to month, no contract.',
  13: 'A Starter seat is $1.30 a day. Five reps is $6.50. You know what one unit costs you in floorplan and depreciation every night it sits. AutoPilot puts your inventory in front of Marketplace buyers through every rep, day and night. Team plans from $117 a month.',
  16: 'Team plans start at $117 a month: $39 per sales rep, managers free, month to month. Everything your floor sells off Marketplace after that first car is yours. AutoPilot does the posting for every rep, so the cars go up whether anyone remembers or not.',
  22: 'One login, one switch. AutoPilot posts from your inventory feed through each rep’s own Facebook profile, updates prices and pulls sold units down, day and night. Nothing to type, nothing to remember, and you see who’s posting in the Manager Dashboard. $39 per sales rep.',
  23: 'AutoLander runs on each salesperson’s computer. Leave it open, flip on AutoPilot, and it posts your inventory to Marketplace, updates prices and pulls sold units down, day and night, even after they leave the lot. You see every rep in one Manager Dashboard. $39 per sales rep.',
  31: 'Salespeople buy AutoLander for themselves, one seat at a time, because Marketplace sells cars. Put your whole floor on a Dealer Plan: every rep posts on AutoPilot, the seats belong to the store, and you see all of it in the Manager Dashboard. $39 per sales rep, managers free.',
  41: 'With AutoLander, every listing is built from your inventory feed: your photos, your price, your specs. AutoPilot keeps the price current and pulls sold units down, and the Manager Dashboard shows you every rep’s posts and what’s live. $39 per sales rep.',
  49: 'The Manager Dashboard counts every rep’s posts for today, this week and this month, next to what’s live and what sold. No more taking anyone’s word for it. AutoPilot does the posting, so the count stays up. $39 per sales rep.',
  50: 'The Manager Dashboard shows every rep’s posts, live listings and sold cars: today, this week and this month. You can’t manage what you can’t see, and you shouldn’t have to ask. AutoPilot does the posting for your whole floor from one inventory feed. $39 per sales rep.',
  51: 'Free Marketplace listings live on a salesperson’s personal profile, so when he walks, they walk. What stays with your store is the system: the inventory feed, the posting seat and AutoPilot. Your next hire logs in, flips the switch and posts from the same feed. $39 per sales rep.',
  61: 'A Marketplace buyer messages your salesperson directly, in Messenger. Nobody else gets that lead. AutoPilot keeps your inventory posted there through every rep on your floor, day and night, and you keep the listing sites you already use. $39 per sales rep.',
  63: 'Your local buyers scroll Marketplace every night. AutoPilot puts your inventory in front of them through every salesperson on your floor: posted, priced right and cleaned up, day and night. You see it all in one Manager Dashboard. $39 per sales rep.',
  71: 'They don’t have better salespeople. They have a system. AutoPilot posts your inventory through every rep on your floor, 5 to 15 cars a day each depending on plan, paced across the hours you choose. You see the count, rep by rep, in the Manager Dashboard. Team plans from $117 a month.',
  81: '“Is this still available?” “No.” Twenty times a day. AutoPilot pulls sold units down from your feed on its own, keeps prices current and posts what’s actually on the lot, for every rep. Sold units show up as alerts in your Manager Dashboard. $39 per sales rep.',
  87: 'AutoPilot builds every listing from your inventory feed photos, not a rep’s phone. AI Studio swaps the lot behind the car for a clean showroom backdrop and leaves the car exactly as it was shot. AI Studio welcome credits come with your team plan. $39 per sales rep.',
  92: 'The handshake still closes the deal. But tonight your buyers are scrolling Marketplace before they ever shake a hand. AutoPilot keeps your inventory posted there through every rep on your floor, and one Manager Dashboard shows you all of it. $39 per sales rep.',
};

// Hooks that sell the manager view: their hero's second button plays the dashboard clip, not AutoPilot.
export const MANAGER_VIEW_VARIANTS = ['b', '41', '49', '50'];

export const EYEBROW = 'Facebook Marketplace on AutoPilot · for dealers, GMs and sales managers with 3+ salespeople';
export const DEMO_LINE = 'Free 15-minute demo: we post up to 5 of your own cars while you watch. If one of them sells, you’re already ahead.';
// Under the hero's main button: most ad clicks are on a phone, and the form works there; the demo itself needs a computer.
export const HERO_APPLY_NOTE = 'Apply from your phone in a minute. The 15-minute demo runs on a computer, on your own cars.';
export const CHIPS = [
  'More than 200 dealerships on AutoLander',
  '5 free posts in your demo',
  'No credit card',
  'Month to month',
  'Team plans from $117/mo',
];

export const TIERS = [
  { name: 'Starter', price: 39, posts: 5 },
  { name: 'Growth', price: 59, posts: 10 },
  { name: 'Pro', price: 79, posts: 15 },
];

export const PLAN_LINES = [
  'Each rep’s own plan, plus the team tools below',
  'Minimum 3 Seats, Any Tier Mix',
  'Starter $39 • Growth $59 • Pro $79 per seat',
  'Live Manager Dashboard',
  'Real-Time Team Presence',
  'Post Attribution + Analytics',
  'AI Studio welcome credits scale with team size',
  'Managers free: only salespeople who post take a seat',
  'Month to month, no contract',
];

export const PRICING = {
  eyebrow: 'Simple team pricing · $39 per sales rep',
  headingLead: 'One rep sells one car. The team plan is paid for.',
  headingAccent: 'Then what?',
  lead: '$39 per sales rep, team plans from $117 a month. Pay per posting seat and your managers watch the dashboard free. Mix plans however your floor works, add seats anytime, and put your own gross in the calculator to see what one extra car covers.',
  badge: 'For teams',
  planName: 'Dealer Plan',
  from: 'From',
  monthly: '$117',
  perMonth: '/ month',
  builder: 'Build Your Team: Any Mix of Seats',
  summary: 'Build a team that scales with you. Mix tiers, add seats anytime.',
};

export const FAQ = [
  {
    q: 'Will my salespeople actually use it?',
    a: 'They barely have to touch it. Their one job is to leave the computer on. One switch turns on AutoPilot, and it posts through their own Facebook profile, updates prices and marks sold units by itself. You’ll see who’s posting in the Manager Dashboard.',
  },
  {
    q: 'How long does it take to get a new salesperson posting?',
    a: 'There is no training course. Give them a seat, they sign in to AutoLander on their own computer and flip on AutoPilot. The listings come from your inventory feed, so there is nothing to teach them to type.',
  },
  {
    q: 'Can I control what my salespeople post?',
    a: 'You control the source. Every listing is built from your inventory feed: your photos, price, mileage and specs, not what a rep remembers. When the feed changes, AutoPilot updates the price and pulls sold units down, and the Manager Dashboard shows you every rep’s posts and what’s live.',
  },
  {
    q: 'How fast can we be live?',
    a: 'If your cars are on CarGurus or Cars.com, we can set you up right on the demo call. Other feeds connect through your vendor’s export, and we set it up with you.',
  },
  {
    q: 'My salespeople already post on Marketplace. What changes?',
    a: 'They stop typing listings. AutoPilot works through your whole inventory from your feed, keeps prices current and marks sold units, day and night, and you see who is posting and what is live, rep by rep.',
  },
  { q: 'Do I pay for my managers?', a: 'No. Only salespeople who post take a paid seat. Managers see the dashboard free.' },
  {
    q: 'Does one car really pay for it?',
    a: 'Run your own numbers in the calculator above. A 5-rep floor on Starter is $195 a month. Put in your average gross and it shows how many months one extra car covers. Those are your numbers, not a promise of results.',
  },
  {
    q: 'Only 1 or 2 salespeople?',
    a: 'The individual plans ($39, $59 or $79 each) are simpler. The Dealer Plan starts at 3 seats and adds the Manager Dashboard, because that’s where it pays off.',
  },
  {
    q: 'What happens when a salesperson leaves?',
    a: 'Remove them under Configuration → Team (the trash icon on their row), and their posting seat opens up for your next hire the same day. Free Marketplace vehicle listings are posted from personal profiles, so their existing listings stay on their own profile. We can’t move them.',
  },
  {
    q: 'Does it work with our feed or DMS?',
    a: 'CarGurus and Cars.com connect directly, and many dealer websites load directly too. Other systems (vAuto, DealerCenter, DealerTrack, VINCue, Tekion, CDK) connect through a dealer-authorized export in a supported format. We confirm yours before you buy.',
  },
  {
    q: 'Where does AutoPilot run?',
    a: 'In the AutoLander desktop app on each salesperson’s computer, Windows or Mac. Leave AutoLander open and flip on AutoPilot: it keeps the computer awake and keeps working day and night, even after they leave the lot. Laptops stay open and plugged in.',
  },
  { q: 'How many cars a day?', a: 'Per salesperson: Starter 5, Growth 10, Pro 15 posts a day. AutoPilot spreads them across the hours you choose.' },
  {
    q: 'Will prices and sold cars stay right?',
    a: 'Yes. AutoPilot updates prices and pulls sold units down from your feed on its own, AutoLander renews eligible listings, and sold units show up as alerts in your dashboard.',
  },
  {
    q: 'Who talks to the buyers?',
    a: 'Your salespeople, in Messenger. That’s the part that sells cars. AutoPilot does the posting so they spend their time closing deals.',
  },
  {
    q: 'Do I drop CarGurus or Cars.com?',
    a: 'No. AutoLander uses the inventory you already list. Marketplace is one more place your local buyers find it.',
  },
  { q: 'Can I cancel?', a: 'Yes. Month to month, no contract. Your demo includes 5 free posts, no card.' },
];

export const FINAL_CTA = {
  headingLead: 'Your salespeople won’t post tonight.',
  headingAccent: 'AutoPilot will.',
  body: '15 minutes on your own inventory: we post up to 5 of your cars while you watch, walk you through AutoPilot and the Manager Dashboard, and price your team. Five free posts. If one of them sells, you’re already ahead.',
  button: 'Book your free demo',
  formNote: '6 quick questions. Then pick your time from the link we send you.',
  chips: '5 free posts in your demo · No credit card · Month to month',
};
