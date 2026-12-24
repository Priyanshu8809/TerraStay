# TerraStay

Open `TerraStay/index.html` in a modern browser. The HTML, CSS, JavaScript, images and Google Fonts work offline. No build step is required.

## Try a stay

Choose Mistwood for two nights with two guests. Add both experiences to see ₹13,000 for the cabin, ₹2,400 for dinner, ₹1,600 for the trek and ₹850 in sample tax. The total is **₹17,850**. Choose the first Monday of a month to see a maintenance conflict and an alternative date.

Type a count or use the stepper buttons. Stays run from **1 to 14 nights**. The sample cabins allow 1–2 guests at Mistwood, 1–4 at Pepper Grove and 1–3 at Pinefold. Switching to a smaller cabin adjusts the count and shows a notice. Each add-on is charged once per guest.

Both dates must fall between today in India and 31 December of the following year. The calendar checks month lengths and leap years. If a stay includes a maintenance night, the estimator suggests a later opening when possible and lets the guest request alternatives.

The properties, guest stories and availability are fictional. Edit `js/stay.js` to change prices, guest capacities, monthly closures or the illustrative 5% tax.

## Inquiries

Both inquiry forms accept only contact addresses ending in `@gmail.com`. Plus tags are supported. This validates the address format without checking mailbox ownership.

The portable site prepares an editable inquiry. Copy the draft or open your mail app and add the host’s address. No host mailbox, payment service or live reservation system is connected.

To test local submission with Node.js 20 or later, run `npm start` in the project directory and visit [the local site](http://127.0.0.1:3000). This optional server checks the quote again and writes requests to `.local/inquiries.jsonl`. Use test data. Keep that directory private.

## AI assistance and refinements

- OpenAI Codex generated and refined the implementation. OpenAI image generation supplied the fictional cabin and experience scenes.
- After visual review, the mobile layout was reworked to preserve the cabin roofline above the headline. Tablet cards place images alongside the text.
- File-based testing exposed font preload errors. Removing those hints kept Newsreader and Outfit available locally without browser warnings. Both licenses are in `assets/fonts`.
- Contrast checks led to pine section labels and a fine pine shadow on ochre button text.
- Regression tests cover Gmail validation, cabin capacities, the 1–14 night range, checkout boundaries, maintenance conflicts and duplicate extras. Client and server share the same validation and pricing logic.

## Manual Contributions & Improvements

- **Responsive Design:** I manually reviewed the website at
  375px, 768px and 1440px, checking text alignment, image
  positioning, spacing and mobile navigation.

- **UI/UX Refinement:** I verified typography, colour consistency,
  button styling and amenity tags against the assigned
  TerraStay design system.

- **Estimator Validation:** I manually tested pricing calculations,
  guest capacity restrictions, the 1–14 night limit, optional
  add-ons and tax calculations.

- **Edge Case Testing:** I checked invalid booking dates,
  maintenance-day conflicts, guest count adjustments and
  alternative date suggestions.

- **Functional Testing:** I tested navigation links, cabin filters,
  image carousels, FAQ accordions and inquiry form validation
  to ensure consistent functionality across screen sizes.

## Verification and source history

Run `npm test` for the Node tests. To repeat the Chromium checks at 375, 768 and 1440 pixels, run `npm ci`, then `npx playwright install chromium` and `npm run test:browser`.

The ZIP includes a separate Git bundle for offline review. To restore the commit history from the extraction directory, run `git clone TerraStay.bundle TerraStay-history`. The site works without the bundle.
