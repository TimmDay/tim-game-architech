import { deck } from "./build"

/**
 * Decks for the interview practice shelf: one problem as a company might set
 * it, with the points their interviewers listen for. Quiz questions cite
 * cards by position: 0-4 clarify, 5-6 product, 7-10 decision, 11-13
 * trade-off, 14-15 alternative, 16-17 scale, 18-19 edge case, 20-21 failure
 * and recovery, 22 security, 23-24 observability. Later cards are added at
 * the end, so those positions hold: 25-28 alternative, 29-30 edge case, 31
 * decision, 32 failure and recovery, 33 scale. Interview decks may run past
 * the usual 25 cards.
 */

export const METER_TO_BILL = deck("meter-to-bill", [
  [
    "clarify",
    "Before drawing anything: how big is this?",
    [
      "How many customers? Assume about 4.6 million services, about what one of the largest Australian retailers reports.",
      "Is every meter a smart meter reading every half hour, or are some read by hand once a quarter? The two need different handling.",
      "Are intervals 30 minutes or 5? Five-minute data is six times the volume: about 1.3 billion reads a day instead of 220 million.",
      "How fast are we growing, and is this one market or several?",
    ],
    "If they say 'every meter moves to 5-minute data next year', which part of your design changes?",
  ],
  [
    "clarify",
    "What does the traffic look like, and when does it peak?",
    [
      "Meter data doesn't arrive evenly: metering providers send files in batches, mostly overnight. 220 million reads landing between 1am and 6am is about 12,000 a second.",
      "Customer traffic peaks at different times: evenings, the day after bills go out, and hot days when everyone checks what the air conditioning cost.",
      "The bill run is its own peak: one cycle's worth of bills rated in a nightly window.",
      "Bursts to plan for: a provider resending weeks of corrected files, a price change letter to every customer, the end of a quarter when quarterly cycles land together.",
    ],
    "Which of those bursts can wait, and which can't?",
  ],
  [
    "clarify",
    "What's the read/write mix? Can customers change anything?",
    [
      "Almost all writes are meter data from the providers. Customers mostly read: usage graphs, bills, payment history.",
      "Customers do write, rarely: switch plan, move house, update contact or payment details, set up a payment plan, apply for a concession or hardship support.",
      "Each of those is a dated change the next bill must respect. A plan switch on the 14th means two plans on one bill, each for its own days.",
      "So two very different write paths: a flood of machine-made appends, and a trickle of human changes that must be exactly right.",
    ],
    "A customer switches plan halfway through a cycle. What does the bill show?",
  ],
  [
    "clarify",
    "Which tariffs, and which states?",
    [
      "Flat rate, time of use (peak, shoulder, off-peak bands), demand charges on the highest half hour in a month, free midday windows, and solar feed-in credits.",
      "Every plan also has a daily supply charge, and network charges passed through from the distributor.",
      "Victoria regulates retailers differently from New South Wales, Queensland and South Australia: rules, concessions and bill content vary by state.",
      "Tariffs change on fixed dates, often 1 July. Plans need versions with effective dates.",
    ],
    "Who in the business adds a new tariff, and does it need a deploy?",
  ],
  [
    "clarify",
    "How often are bills produced, and what already exists?",
    [
      "Usually monthly or quarterly, in staggered bill cycles: a slice of customers is billed each business day, so no one night carries everyone.",
      "Meter data comes from accredited metering providers as NEM12 files and market messages. We don't read meters ourselves.",
      "Network tariffs come from the distributors. Payments go through a payment provider.",
      "What's in scope today: ingest, rating, bill run, sending, payments? Or just some of it?",
    ],
  ],
  [
    "product",
    "What does a customer need from a bill?",
    [
      "To trust it: usage by time band, the plan and rates applied, and whether each read was actual or estimated.",
      "To understand a change: a bill three times last quarter's needs a reason on it, or it becomes a complaint.",
      "The layout and content are regulated, so the renderer follows rules, not just a design.",
      "Many customers never open the bill: email, app and paper all have to say the same thing.",
    ],
  ],
  [
    "product",
    "What are the core entities?",
    [
      "Customer, account, and site, identified by its NMI (the meter point's ID). A customer can have several sites; a site outlives its customers.",
      "Meter, and its interval reads: by NMI, interval and version.",
      "Plan (versioned, with effective dates) and contract: which plan applies to which site, from when.",
      "Bill and bill lines, payment, and concession and hardship flags.",
    ],
    "Someone moves house. Which of these change, and which stay?",
  ],
  [
    "decision",
    "Where do the meter reads live?",
    [
      "In a {time-series-db}: an append-only series per NMI, keyed by interval and version. It appends 12,000 reads a second at about 24%.",
      "A corrected read is a new version, never an overwrite: the bill already issued must still be explainable from what was known then.",
      "Written one row at a time, a {sql-primary} takes about 3,000 a second, so 12,000 is 400%. {nosql} needs 24 blocks to ride out a resend: over $24,000 a month.",
      "Save each raw file, unchanged, to an {object-store} before parsing it, then acknowledge it to the provider. A parsing bug is fixed by replaying the saved files, not by asking providers to resend, and the files are the audit trail if anyone disputes a read.",
      "Be ready for 'why not Postgres?': bulk-loaded and partitioned, SQL can hold this too. A time-series or columnar store wins on compression and on reading a site's month quickly. See the alternatives.",
    ],
    "How long do you keep interval reads, and in how much detail?",
  ],
  [
    "decision",
    "How does the bill run start, and how do you make sure it runs once?",
    [
      "One timer starts it: a managed {scheduler} kicks off tonight's cycle, and the {worker} instances share the work.",
      "A timer inside every worker means each instance runs the whole cycle: three workers, three bills per customer.",
      "Each bill gets a key, such as account plus cycle. Writing the bill checks the key, so a retry or a rerun finds it done and moves on.",
      "A rerun of a bill run must never double charge: that's the property to say out loud.",
    ],
    "The run dies halfway. How do you finish it without starting again?",
  ],
  [
    "decision",
    "How is a bill rated?",
    [
      "For each interval, find the plan in force at that time and apply its energy rate for the time band, then add the daily supply charge, network charges and solar credits.",
      "The output is priced line items, each recording its inputs and the rule versions used.",
      "The bill run then gathers the cycle's lines, applies concessions, discounts and GST, and produces the bill.",
      "Tariffs are data with effective dates, not code: a rebill for March uses March's rules.",
    ],
    "A demand charge depends on the busiest half hour of the month. When can you work it out?",
  ],
  [
    "decision",
    "How would you organise teams around this?",
    [
      "One team for meter data (ingest, validation, the read store), one for rating and billing, one for payments and credit (collections, hardship, payment plans).",
      "Name the contracts between them: meter data publishes reads ready for billing; billing publishes bill issued; payments publishes payment received and failed.",
      "Decide who's on call for the bill run: the billing team owns it, and meter data is paged if reads are late.",
      "Phase delivery: ingest and a read-only usage view first, then rating for one simple plan, then bill runs for one state, then the rest.",
    ],
    "Two teams disagree about the shape of an event. Who decides?",
  ],
  [
    "tradeoff",
    "What does keeping reads and bills in separate stores cost you?",
    [
      "Two stores to run, back up and secure, and two ways of querying.",
      "The ingest path must never write into the billing database. Here, the line from the app tier to the {sql-primary} carries reads only; left to carry everything, the meter flood lands on it at 400%.",
      "It buys each store doing what it's good at: fast appends for reads, transactions and joins for bills, plans and payments.",
    ],
  ],
  [
    "tradeoff",
    "A nightly bill run, or rating reads as they land?",
    [
      "Rating as reads land gives customers a live bill-to-date in the app, and spreads the work over the day.",
      "But reads keep changing: every correction re-rates what was already priced, and the work is harder to audit.",
      "A batch per bill cycle is simpler to reason about, rerun and explain to a regulator.",
      "Many retailers do both: an estimate for the app, and the real rating at the bill run.",
    ],
  ],
  [
    "tradeoff",
    "How do you handle money?",
    [
      "Integer cents, or exact decimals: never floating point. 0.1 + 0.2 isn't 0.3 in floating point, and bills add thousands of small amounts.",
      "Rates often have more decimal places than cents: 28.6 cents a kilowatt hour. Keep that precision until a line is final.",
      "Define rounding once: per line or per bill, and which way. Rounding per interval and adding up drifts from rounding the total.",
      "Store GST as its own line, worked out the same way every time.",
    ],
    "Per line or per bill: which rounding would you choose, and why?",
  ],
  [
    "alternative",
    "Why not put an {event-stream} in front of the read store?",
    [
      "It lets you replay reads after a store outage or a bug, and feed other teams (customer apps, reporting, flexibility products) from the same events.",
      "It's the usual choice once several teams want meter data.",
      "Here it costs more: about one shard per 1,000 reads a second, so 25 shards to take a resend at 24,000, plus consumers to write into the store.",
      "Start without it if only billing reads the data; add it when the second consumer arrives.",
    ],
  ],
  [
    "alternative",
    "What else could start and spread the bill run?",
    [
      "A {queue} between the {scheduler} and the workers: the scheduler drops tonight's accounts in, and any worker takes the next. About $29 more, and it holds the work if every worker dies.",
      "Workers electing a leader through a {coordination} cluster: the leader runs the cycle. It works, but it's a cluster to run, and here it breaks the budget.",
      "A {worker} per state or per cycle: simpler to reason about, but one big cycle then runs on one machine.",
    ],
  ],
  [
    "scale",
    "Work out the meter data.",
    [
      "4.6 million sites × 48 half hours = about 220 million reads a day; at 5-minute intervals, about 1.3 billion.",
      "Most arrive overnight: 220 million over five hours is about 12,000 a second.",
      "Each row of a NEM12 file carries a site's day of reads, so the ingest tier handles one row for 48 reads: about 250 requests' work a second, not 12,000. A file usually holds many sites.",
      "Partition by NMI: every query for a bill names one site, so no read has to ask every partition.",
    ],
  ],
  [
    "scale",
    "Work out the bill run.",
    [
      "4.6 million bills a month over about 21 business days is about 220,000 a night.",
      "In a two-hour window that's about 30 bills a second.",
      "Rating a site's month (1,440 reads) against its plan takes about a fifth of a second of CPU, so a 4-core {worker} does about 20 a second.",
      "Three workers run at 50%, and at 75% if one dies. Bill cycles run in parallel batches by NMI.",
    ],
  ],
  [
    "edge-case",
    "What goes wrong with time?",
    [
      "The national market runs on Australian Eastern Standard Time (AEST) all year, with no daylight saving.",
      "Time of use bands usually follow local time, but check how each network defines its windows. Where they're local, the 4pm peak starts at a different market interval in summer.",
      "Get it wrong and bills are mispriced twice a year, for every customer on a time of use plan.",
      "Store intervals in market time, convert once at the rating step, and test the changeover days.",
    ],
    "Queensland doesn't use daylight saving, and New South Wales does. Does that change your tests?",
  ],
  [
    "edge-case",
    "A read arrives late, or gets corrected after the bill went out.",
    [
      "Never change an issued bill. Reverse its lines, issue new ones from the corrected reads, and explain the change on the next bill.",
      "Estimated reads get replaced by actuals the same way: a new version, a rebill, a line explaining it.",
      "The rebill uses the rules in force at the time: March's tariff for March's usage.",
      "Limit how far back you rebill; the rules on back-billing set how much you may recover.",
    ],
    "A correction lowers last quarter's bill by $3. Do you rebill?",
  ],
  [
    "resilience",
    "A worker dies in the middle of the bill run.",
    [
      "The others carry on: three workers at 50% become two at 75%, and the run still finishes in its window.",
      "The dead worker's accounts are picked up again. Because each bill is keyed by account and cycle, any that were already written are skipped.",
      "Nothing about the customer's bill depends on which worker did it, or how many tries it took.",
    ],
  ],
  [
    "resilience",
    "A metering provider resends a fortnight of corrected reads at once.",
    [
      "Deduplicate on NMI, interval and version: the same read twice is one read; a new version is a correction.",
      "The ingest tier and the read store need room for the burst: the store at about 48% on writes, and the app tier at about 83%.",
      "Corrections that touch billed periods queue rebills rather than changing anything already sent.",
      "Keep the raw files: if the resend itself was wrong, you can see exactly what arrived.",
    ],
  ],
  [
    "security",
    "What's sensitive, and who may see it?",
    [
      "Interval data reveals when people are home, asleep or away: it's personal data, not just numbers.",
      "Payment details, concessions and hardship flags are more sensitive still: limit them to the people who need them.",
      "The regulator and the ombudsman can ask why a customer was charged something. Keep every line's inputs, rule versions and calculation, and log who changed a plan or a bill.",
      "Encrypt at rest and in transit, and sign customers in before they see a site's usage.",
    ],
  ],
  [
    "observability",
    "What would you watch?",
    [
      "Bill run completion: how many bills tonight's cycle expects, and how many are done, failed or held.",
      "Estimated versus actual reads, by metering provider: a rise means files are late or missing.",
      "Anomalies: a bill three times last quarter's, or a negative bill, is held for review before it's sent.",
      "Ingest lag: how old is the newest read for each provider?",
    ],
    "The bill run finished, but 2% of bills are held. Who looks at them, and by when?",
  ],
  [
    "observability",
    "How would you test it and roll it out?",
    [
      "Unit tests on the rating engine with fixed example bills, one per tariff and state.",
      "Property-based tests: a bill's total equals the sum of its lines; a bill never goes negative unless a credit explains it.",
      "A shadow run: bill the same customers on the old and new systems, and compare every line.",
      "Roll out by bill cycle behind a flag: one cycle, then a state, then everyone.",
    ],
  ],
  [
    "alternative",
    "What about a data lake: files in object storage, billing as a batch job?",
    [
      "Raw NEM12 files land in an {object-store}. A job parses them into a columnar format, partitioned by date and NMI, and the bill run is a batch query over that data in a {data-warehouse} or a batch engine.",
      "It's probably the most common real design for meter data: storage is cheap, the raw files are the audit trail for free, and reporting and forecasting read the same data.",
      "The cost is freshness: customers' usage graphs need a faster store beside it, or they lag by hours.",
      "Corrections are new files and new versions, so rebilling is rerunning the query for that period with the latest version of each read.",
    ],
    "Where would you keep the latest version of each read so the bill run doesn't have to work it out every night?",
  ],
  [
    "alternative",
    "Why not partitioned SQL with bulk loads?",
    [
      "Load each file in one bulk operation into tables partitioned by date (and perhaps hashed by NMI): one statement for thousands of rows, far faster than one insert per read.",
      "It keeps reads next to plans, contracts and bills, so rating can be a join, and the team runs one kind of database.",
      "Partitions by date make it cheap to drop or archive old months, and keep each day's index small.",
      "It gets harder at 5-minute data (about 480 billion rows a year) and for range scans across many sites, which is where columnar and time-series stores pull ahead.",
    ],
    "At what volume would you move off it, and how would you migrate without stopping billing?",
  ],
  [
    "alternative",
    "Could ingest be event-driven, with no servers of your own?",
    [
      "Each file landing in the {object-store} triggers a {serverless} function that validates it, drops duplicates and writes the reads.",
      "No ingest tier to size or run, and it scales with the overnight burst by itself.",
      "Watch the limits: function run time on a big file, how many run at once against the store, and retries that write the same file twice. Deduplication by NMI, interval and version makes a retry harmless.",
      "A file that fails every time needs a dead-letter queue and an alert, or it's retried forever.",
    ],
  ],
  [
    "alternative",
    "Build the billing engine, or buy one?",
    [
      "Many retailers run a commercial billing platform: they get market rules and regulatory changes kept up to date for them.",
      "Building makes sense when billing is the product, or when new tariffs (free midday windows, flexibility rewards, batteries) are how you compete and a vendor's release cycle is too slow.",
      "Either way, the hard parts stay yours: data quality, rebilling policy, customer communication and the migration.",
      "Migrating customers between engines is the riskiest part: shadow-bill both and compare every line before switching a cycle.",
    ],
    "What would make you change your answer in two years?",
  ],
  [
    "edge-case",
    "A site's reads are missing at bill time.",
    [
      "Usually the metering provider sends substituted reads, estimated under the market's rules, and flags them. If nothing arrives at all, estimate them yourself the same way, mark them as estimates, and bill.",
      "Show the customer which reads were estimated. When actuals arrive, they're a new version and the difference is rebilled.",
      "Or hold the bill a few days for actuals: fewer corrections, but later cash and a cycle that never quite closes.",
      "Track the share of estimates by metering provider: a rise is an early sign of a missing feed.",
    ],
  ],
  [
    "edge-case",
    "A customer moves out on the 9th and a new one moves in on the 10th.",
    [
      "The site (NMI) stays; the contract changes. The leaving customer gets a final bill up to the 9th, the new one's account starts on the 10th.",
      "The read on the move date splits the usage. If it isn't in yet, estimate and correct later, the same way as any missing read.",
      "The new customer must never see the old one's usage history, even though it's the same site.",
      "Move-out often triggers a final bill outside the normal cycle: the bill run needs a way to bill one account on demand.",
    ],
  ],
  [
    "decision",
    "How do demand charges change the bill run?",
    [
      "A demand charge is priced on the highest half hour (or a set peak window) in the month, so you can't rate it until the month's reads are in.",
      "A late read can change the peak and with it the whole charge: rebill the month, not just the interval.",
      "Keep the peak's interval on the bill line, so the customer can see which half hour set it.",
    ],
  ],
  [
    "resilience",
    "A payment fails.",
    [
      "Retry on a schedule the payment provider supports, with an idempotency key so a retry never takes the money twice.",
      "After that, a reminder, then a payment plan offer. Customers in hardship have protections: the process is regulated, not just a dunning email.",
      "Publish 'payment failed' as an event: collections, the customer app and reporting each react in their own way.",
      "Disconnection is a last resort with strict rules: never automate it without the required notices and checks.",
    ],
  ],
  [
    "scale",
    "What changes if every meter moves to 5-minute data?",
    [
      "Six times the reads: about 1.3 billion a day, around 70,000 a second if they still land overnight.",
      "Storage grows the same way: compression and dropping detail after a period (keep 5-minute data for a while, then half-hourly) matter more.",
      "Rating a site's month is 8,640 intervals instead of 1,440: the bill run needs about six times the workers, or a longer window.",
      "Time of use bands still align with half hours, so you can roll up before rating, as long as you keep the detail for disputes.",
    ],
  ],
])

/**
 * Moving a client's customers off a legacy billing system. Quiz questions
 * cite cards by position: 0-4 clarify, 5-6 product, 7-11 decision, 12-14
 * trade-off, 15-18 alternative, 19-20 scale, 21-24 edge case, 25-28 failure
 * and recovery, 29 security, 30-31 observability, 32-33 decision (running
 * the program).
 */
export const COHORT_CUTOVER = deck("cohort-cutover", [
  [
    "clarify",
    "Before planning anything: what exactly is moving?",
    [
      "How many customers, and which kinds? 4 million is the headline, but residential, small business and large multi-site customers are very different migrations.",
      "Electricity only, or gas too? Solar? Which states? Each adds rules and data.",
      "What's the deadline, and what's driving it: a licence for the legacy system running out, a contract, a regulator?",
      "Who else touches the data: the client's own technology team, a systems integrator, payment providers, the market systems, collections agencies, the call centre's tools?",
    ],
    "If the deadline is fixed and the scope keeps growing, what gives?",
  ],
  [
    "clarify",
    "What does the traffic look like around a cutover?",
    [
      "Overnight is the quiet window for moving a cohort. Ask how long it is and what else runs in it: the legacy system's own batch jobs, the platform's bill run.",
      "Moved customers come in waves: the welcome email, their first sign-in and password reset, and above all their first bill.",
      "The call centre is the real peak. Each cohort's first bills go out together, and every surprise on them becomes a call.",
      "Bursts to plan for: a welcome email to 100,000 people at once, a direct debit run the morning after a cutover, a price change letter landing in the same week.",
    ],
    "How would you spread out the first-bill wave for a 100,000-customer cohort?",
  ],
  [
    "clarify",
    "Can customers change anything while they're being moved?",
    [
      "Yes, all the time: payment details, plans, moving house, setting up a payment plan, applying for a concession or hardship support.",
      "So for each cohort, freeze changes on the legacy system for the hours it moves. Changes that arrive in that window are held and applied on the new platform after the move.",
      "Money doesn't freeze: payments, refunds and direct debits keep landing. Decide which system owns each one in flight, and reconcile it.",
      "After the cutover, the legacy system must refuse writes for moved customers, or someone will update the wrong copy.",
    ],
    "A customer calls during the freeze to change their bank account. What happens?",
  ],
  [
    "clarify",
    "What can we get out of the legacy system, and how?",
    [
      "Full extracts only, or a change feed (change data capture, CDC) as well? The answer decides whether a long-running sync is even possible.",
      "How fast can it be read without hurting the customers still on it? Legacy systems often allow extraction only overnight, at a limited rate.",
      "Who knows the data? Field meanings drift over 20 years: find the people who know what a status of 7 means.",
      "How clean is it? Duplicate customers, sites with no meter, plans that no longer exist. Profile it before you promise dates.",
    ],
    "The legacy team says extraction can only run 4 hours a night. What does that do to the plan?",
  ],
  [
    "clarify",
    "What does done look like, and what's out of scope?",
    [
      "Agree it in numbers with the client: every customer moved, reconciliation clean, first bills accurate, contact and complaint rates back to normal.",
      "How much history moves? Usually open balances, active contracts and plans, and a period of bills and payments; older history is archived and kept searchable.",
      "When can the legacy system be switched off, and who signs that off?",
      "What's explicitly not changing: tariffs, account numbers, bill dates. Changing them in the same move doubles the risk.",
    ],
  ],
  [
    "product",
    "What should a moved customer notice?",
    [
      "Nothing, except a better app. Same balance to the cent, same plan and price, same bill date, same payment method.",
      "Their old account number still works, or maps cleanly to the new one, on the phone and on payments.",
      "They sign in once, easily: a password reset for 4 million people is a call-centre event of its own.",
      "Tell them ahead, in plain words: what changes, what doesn't, and that their first bill on the new system is coming.",
    ],
    "What's the one thing that, if it changes, guarantees a call?",
  ],
  [
    "product",
    "What has to be mapped from the old model to the new one?",
    [
      "Accounts, sites (one per meter point), contracts, plans and their prices, balances, payment methods, payment plans, concessions and life support flags.",
      "Plus open items: bills not yet paid, disputes, credits, scheduled direct debits, pending moves.",
      "Each mapping has rules and exceptions. Write them down as code and test data, not as a spreadsheet nobody runs.",
      "Find the messy cases early: closed accounts with debt, customers mid move, multi-site businesses with one bill for twenty sites.",
    ],
    "A legacy account has two customers on it and three sites. How does that map?",
  ],
  [
    "decision",
    "Big bang or cohorts?",
    [
      "Cohorts, never one big bang. A bad night with 1,000 customers is a lesson; with 4 million it's on the news.",
      "Prove every cohort by reconciliation before moving the next.",
      "Start small and simple: 1,000 residential, electricity only, no hardship, no solar. Then 10,000, then 100,000, adding gas, solar and payment plans as confidence grows.",
      "The cost is time: two systems run side by side for months, and every team has to know which one a customer is on.",
    ],
    "How do you pick the first 1,000?",
  ],
  [
    "decision",
    "How is the migration itself built?",
    [
      "As code: extract, map, load and check, versioned and reviewed like the product.",
      "Rerunnable and idempotent: each customer is keyed by their legacy account, so running a cohort twice moves nobody twice.",
      "Run it many times before it counts: dress rehearsals on copies of production data, timed end to end, until a rehearsal is boring.",
      "Each rehearsal finds mapping bugs. Fix them in the code, never by hand in the target.",
    ],
    "How many dress rehearsals before the first real cohort?",
  ],
  [
    "decision",
    "When exactly does a customer move?",
    [
      "Between bill cycles, so no bill straddles both systems. Move a customer just after their bill is issued, and the new system issues the next.",
      "Freeze changes for that cohort on the legacy system, extract, load, reconcile, then switch where their traffic and payments go.",
      "Keep a rollback path, and test it in the rehearsals: it isn't real until you've used it.",
      "Rollback gets harder once the new system has sent a bill or taken a payment. Set the point of no return deliberately, and make it a gate.",
    ],
    "A cohort fails reconciliation at 4am. What do you do before the customers wake up?",
  ],
  [
    "decision",
    "How do you know the new system bills correctly before anyone moves?",
    [
      "Shadow billing: bill a sample of customers on both systems in parallel, and compare every bill line.",
      "Expect differences. Each one is either a bug in the new system, a bug in the old one, or a rule nobody wrote down. Explain every one.",
      "Pick the sample for coverage, not convenience: every tariff, every state, solar, concessions, payment plans.",
      "Keep shadow billing running for later cohorts too, at least for the kinds of customer new to that wave.",
    ],
    "The shadow bill differs from the legacy bill by 3 cents. Do you care?",
  ],
  [
    "decision",
    "What gates each wave?",
    [
      "Agree measurable gates with the client before each wave, not on the night.",
      "Reconciliation clean: zero unexplained differences.",
      "Call-centre contact rate normal for the last cohort, complaints and ombudsman cases flat, first-bill accuracy above target.",
      "A gate that fails stops the next wave. Decide in advance who can override it, and how that's recorded.",
    ],
    "The client wants to skip a gate to make the deadline. What do you say?",
  ],
  [
    "tradeoff",
    "Small cohorts or big ones?",
    [
      "Small cohorts are safe and slow: 4 million at 10,000 a night is 400 nights.",
      "Big ones are fast, and each mistake reaches more people before you see it in the call data.",
      "The usual answer is to grow: small while the rules are being learned, then large waves of the simple cases, with the hard cases in their own smaller cohorts.",
      "What sets the ceiling is often not the systems but the call centre: how many first bills it can field in a week.",
    ],
  ],
  [
    "tradeoff",
    "Move all the history, or only what's open?",
    [
      "Moving every bill and read since 2005 makes the new system complete, and makes the migration far bigger and slower to reconcile.",
      "Moving only open balances, active contracts and recent bills is faster, but agents need the old history for disputes.",
      "Common middle ground: move a period (often two years), archive the rest read-only where agents can search it, and keep what the regulator requires for as long as it requires.",
    ],
    "A customer disputes a bill from four years ago. Where does the agent look?",
  ],
  [
    "tradeoff",
    "Run two systems side by side, or switch fast?",
    [
      "Side by side is what cohorts mean: months where every team, report and integration has to know which system a customer is on.",
      "That costs: two sets of licences, two support teams, reports that join both.",
      "Switching fast saves that, and puts every customer at risk at once.",
      "Shorten the overlap with good tooling, not by skipping gates: a single lookup that says where each customer lives, used by every system.",
    ],
  ],
  [
    "alternative",
    "Why not one big bang over a long weekend?",
    [
      "It's simpler to explain, and there's no long overlap of two systems.",
      "But every customer is exposed to every mapping bug at once, and rollback means rolling back everyone.",
      "It can make sense for small, uniform data sets. 4 million customers with hardship, life support and twenty years of history is neither.",
    ],
  ],
  [
    "alternative",
    "Snapshot extracts, or a change feed that keeps the new system in sync?",
    [
      "Snapshots per cohort are simple: freeze, extract, load, reconcile. Changes during the window are held.",
      "A change feed (CDC) streams every legacy change into the new platform, so a cohort can be loaded early, kept in sync, and cut over in minutes.",
      "The feed is more to build and run, and depends on what the legacy system can expose. It pays off when freezes would be too long or too frequent.",
      "Either way, reconcile at the moment of cutover: a feed that drifted quietly is worse than a snapshot.",
    ],
  ],
  [
    "alternative",
    "Why not write to both systems during the move?",
    [
      "Dual writes look safe: both copies stay current, so you can switch either way.",
      "In practice one write succeeds and the other fails, and now the copies disagree in a way nobody notices until a bill is wrong.",
      "Prefer one system of record per customer at any moment, with a one-way feed to the other if it needs the data.",
      "If you need a way back after cutover, feed the new system's changes back to the legacy one, one way, and reconcile that too.",
    ],
  ],
  [
    "alternative",
    "Move by capability instead of by customer?",
    [
      "The strangler approach: move one function at a time for everyone, say payments first, then bill printing, then rating, with the legacy system shrinking around them.",
      "It suits systems whose parts are cleanly separable, and lets each function go live without moving any customer.",
      "Billing rarely separates cleanly: rating, balances and payments are tightly coupled, and splitting them means two systems sharing every customer.",
      "A common mix: move edge functions (notifications, the customer app) by capability, and the billing core by customer cohort.",
    ],
  ],
  [
    "scale",
    "How long will 4 million take?",
    [
      "Say 1,000, then 10,000, then a few waves of 100,000 while confidence builds, then 200,000 a week for the simple cases.",
      "100,000 customers in a 3-hour window is about 10 a second. At half a second of work each, a 4-core worker does 8 a second, so three workers leave room for one to die.",
      "At about 200,000 a week, the bulk takes around 20 weeks, plus soak time between waves to watch first bills land.",
      "The machines are rarely the limit. Freeze windows, reconciliation time and call-centre capacity are.",
    ],
    "Which of those would you change to finish two months sooner?",
  ],
  [
    "scale",
    "The legacy system can only be read so fast.",
    [
      "Every extraction read is load on a system that is still serving the customers who haven't moved. Agree a rate with its owners, and throttle to it.",
      "Give every call a timeout and a limited retry with backoff, so a slow night stretches the cohort instead of hanging the workers.",
      "Extract to files in object storage first: the load step can then be rerun as often as needed without touching the legacy system again.",
    ],
    "The legacy system slows to five seconds a call mid-cohort. What happens to the night?",
  ],
  [
    "edge-case",
    "What are the messy cases?",
    [
      "Closed accounts that still owe money: they need to move for collections even though nobody uses them.",
      "Customers mid move: moving out of one site and into another in the cutover week. Keep both sides of the move on one system.",
      "Multi-site businesses: one account, one bill, twenty sites. Move all the sites together.",
      "Duplicates: the same person as two customers. Merge before migrating, or move them as they are and merge later, but decide which.",
    ],
  ],
  [
    "edge-case",
    "What's in flight at the moment of cutover?",
    [
      "A payment taken by the legacy system that hasn't settled yet. A direct debit scheduled for tomorrow. A bill half way through printing.",
      "A meter read sent to the old system just before the switch.",
      "List every kind of in-flight item during discovery, decide which system finishes each one, and reconcile them after the cutover.",
      "Moving between bill cycles removes the hardest one: a bill that would straddle both systems.",
    ],
  ],
  [
    "edge-case",
    "A moved customer's first bill is much bigger than usual.",
    [
      "Bill shock, often from estimated reads: the legacy system estimated, the new one used actuals (or the reverse), and the catch-up lands on one bill.",
      "Check first bills against the customer's history before they're sent, and hold or review any that jump.",
      "Send them with an explanation, and give the call centre the same explanation before the calls start.",
    ],
    "What threshold would you hold a bill at?",
  ],
  [
    "edge-case",
    "A payment method fails after the move.",
    [
      "Card numbers can't just be copied: they're held by the payment provider as tokens. Move the tokens through the provider, or the customer has to re-enter their card.",
      "Direct debit authorities have to carry over under the right name, or the bank rejects them.",
      "Test a real payment for each method in a rehearsal, and watch failed-payment rates for every cohort.",
      "A failed payment must never become a late fee or a debt notice caused by the migration.",
    ],
  ],
  [
    "resilience",
    "A cohort load writes wrong balances.",
    [
      "Stop the next step, and don't let the new system bill, notify or collect from that cohort.",
      "Undo it: point-in-time restore of the new system's database to just before the load, or a reverse script for the cohort if others moved the same night.",
      "Those customers are still on the legacy system as long as you haven't switched them yet, which is why the switch comes after reconciliation.",
      "Fix the mapping in code, rerun the rehearsal, then rerun the cohort.",
    ],
    "Why aren't replicas or a standby enough to undo it?",
  ],
  [
    "resilience",
    "A migration worker dies halfway through a cohort.",
    [
      "Each customer moves in one transaction, keyed by their legacy account, so a half-moved customer can't exist.",
      "The other workers carry on; the run resumes from the customers not yet marked done.",
      "Plan for it: enough workers that the window still fits with one gone.",
      "One scheduler starts the run, so a restart never starts a second copy of it.",
    ],
  ],
  [
    "resilience",
    "Protecting vulnerable customers.",
    [
      "Life support customers have regulated protections: the retailer must not disconnect them, and the distributor must know about them.",
      "Hardship customers have payment arrangements and protections too. A lost flag can send a debt notice to someone the law protects.",
      "Migrate them later, in their own cohorts, with extra checks: flags reconciled one by one, not just counted.",
      "Never let a migration trigger a disconnection, a debt notice or a late fee. Block those actions for newly moved customers until their first bill is checked.",
    ],
    "How do you prove every life support flag came across?",
  ],
  [
    "resilience",
    "The call centre is overwhelmed after a cohort.",
    [
      "It's the leading signal: contact rate climbs before complaints do.",
      "Find what's driving calls in the first hours (sign-in, a bill line, a payment) and fix or explain it before the next wave.",
      "Pause the next wave. A gate on contact rate exists for this.",
      "Give agents a view of both systems and a clear script; an agent who can't see the old balance can't answer the question.",
    ],
  ],
  [
    "security",
    "Rehearsing on copies of production data.",
    [
      "Copies of 4 million customers' personal and payment data are a breach waiting to happen: restrict access, log it, and delete copies after each rehearsal.",
      "Mask what the rehearsal doesn't need, like names and contact details, but keep the shape of the data the mapping does need.",
      "Payment card numbers never leave the payment provider: move tokens, not cards.",
      "Agree with the client who may see what, in writing, before the first extract.",
    ],
  ],
  [
    "observability",
    "How do you prove a cohort moved correctly?",
    [
      "Reconciliation after every rehearsal and every real cohort: customer, site and contract counts; balances to the cent; active plans; next bill dates; flags.",
      "Compare totals and customer by customer: totals can balance while two customers swapped balances.",
      "Zero unexplained differences is the go criterion. An explained difference is written down and signed off.",
      "Run reconciliation as code, from the same pipeline, so it can't be skipped on a late night.",
    ],
  ],
  [
    "observability",
    "What's on the dashboard for each cohort?",
    [
      "Migrated count, and customers still in progress or failed.",
      "Reconciliation differences, unexplained and explained.",
      "First-bill accuracy, held bills, failed payments.",
      "Contact rate, complaints and ombudsman cases, against the same customers' rate before the move.",
    ],
    "Which number would make you stop the next wave?",
  ],
  [
    "decision",
    "Who owns what, and how does the program run?",
    [
      "Three parties at least: the platform team, the client's own technology team, and their systems integrator. Write down who owns each step: extraction, mapping, load, reconciliation, the customer comms.",
      "One shared plan and one RAID log (risks, assumptions, issues, dependencies), not one per party.",
      "A daily stand-up across all three during cutovers, and clear incident roles for each wave: who runs it, who decides go or no go, who talks to the client.",
      "Decisions about scope and gates go to one forum with the client, recorded, so nobody relitigates them at 3am.",
    ],
    "The integrator's extraction is late and blocks your rehearsal. What do you do?",
  ],
  [
    "decision",
    "The program has been re-baselined. What do you ask?",
    [
      "Say that you've read it was re-baselined, and ask what they learned from it.",
      "Listen for where the time went: discovery and data quality, the legacy system's limits, gates that failed, or scope that grew.",
      "Ask what changed in how the program runs now, and what they'd want from the next person in this role.",
    ],
    "What would you do in your first 30 days on this program?",
  ],
])
