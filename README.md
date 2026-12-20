# MomPay with Mom AI

MomPay is a mobile-style spending companion app prototype built around a simple idea: before you make a quick payment, a friendly assistant called Mom AI helps you pause for a few seconds and check whether the purchase actually fits your budget, habits, and savings goal.

It is designed to feel helpful rather than controlling. It never blocks a payment and never judges you for spending on things that matter to you.

## What this app does

1. **Familiar mobile payment flow**
   Opens directly into a clean mobile interface with Home, People, Businesses and Bills, Recharge and Bill Payment, Transfer Money, Trending cards, and a Profile screen.

2. **Live QR scanner**
   Includes a camera-based QR scanning screen that lets you capture a merchant checkout or pick from quick QR merchants to run a spending check.

3. **Mom AI pre-purchase check**
   Before a simulated payment completes, Mom AI gives an explainable score from 0 to 100 along with one of three states:
   - **Looks okay:** No strong warning signs in the information entered.
   - **Pause and think:** A few signals suggest checking your priorities first.
   - **Impulse risk:** Multiple signals suggest waiting or reconsidering.

   You can tap live context options such as "Friends coming over", "Skipped lunch", "Emergency / urgent", or "Just craving / bored" to see the score adjust immediately based on your real reason.

4. **Customizable personality and caution**
   - **Tone (Gentle, Balanced, Strict):** Changes how Mom AI phrases advice without changing the numeric score.
   - **Caution level (1 to 5):** Adjusts how sensitive the scoring thresholds are for discretionary spending.

5. **History, insights, and control**
   - View recorded transactions with filters for Mom result, category, and date range.
   - Expand any transaction to inspect the exact reasons behind its score.
   - See simple 7-day insights based only on saved records.
   - Export filtered transactions to CSV, delete individual items, reset to sample data, or clear all data at any time.

6. **Privacy and safety first**
   - Opt-in Mom AI toggle that you can pause or enable anytime.
   - Works completely offline using local browser storage (`localStorage`).
   - Does not connect to banks, UPI networks, SMS, email, or external AI servers.
   - Never requests, stores, or processes UPI PINs, OTPs, CVVs, passwords, or card numbers.
   - All payment actions in this app are local simulations only. No real money is ever moved.
   - Active input validation warns and blocks credential-like text if accidentally pasted.

## Project structure

- `src/components/DemoPayView.tsx`: Main mobile app experience (Home, Profile, People and Bills, Businesses, QR scanner, Amount entry, Mom AI pause sheet, and receipt/saved screens).
- `src/components/PurchaseCheckView.tsx`: Standalone manual purchase check and post-purchase reflection form.
- `src/components/HistoryView.tsx`: Recorded transaction history, filters, audit view, delete confirmation, and CSV export.
- `src/components/SettingsView.tsx`: Personality, caution slider, budget and savings goal settings, consent switch, and data controls.
- `src/lib/scoring.ts`: Local rule-based 0 to 100 purchase assessment engine.
- `src/lib/personality.ts`: Tone-based message generator behind a replaceable provider interface.
- `src/lib/insights.ts`: Monthly budget summary, savings goal projection, and weekly insight calculations.
- `src/lib/validation.ts`: Form validation and sensitive-input guard.
- `src/lib/storage.ts`: Safe local browser storage persistence and recovery.
- `src/lib/csv.ts`: CSV export with formula-injection protection.
- `public/`: Web app manifest, icon, and offline service worker.

## Limitations

This project is a standalone frontend prototype. It uses sample data and manually entered records stored in the browser. It is not connected to any real payment service, and its rule-based score is meant for personal reflection rather than financial advice.
