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
      "Keep the raw files, unchanged, in an {object-store}: that's the audit trail if anyone disputes a read.",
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
