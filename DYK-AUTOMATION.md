# Did You Know? - overnight research rules (read fully before doing anything)

Project: Team Leyla Quiz Hub, "Did You Know?" section. Target: 1,000 fully verified stories in total
(manual file dyk-data-001.js + every dyk-data-auto-NNN.js). Work ONLY on branch `dyk-auto`. NEVER push to `main`,
never touch the live site, never change any file except the ones named below. No paid services of any kind.

## Start of every run
1. `git checkout dyk-auto && git pull origin dyk-auto`, then `git fetch origin dyk-research && git merge origin/dyk-research -m "merge manual work"`
   (this brings in stories the user's main session added, so topics are not duplicated). If the merge conflicts, stop and write the problem in DYK-AUTO-PROGRESS.md.
2. Read DYK-AUTO-PROGRESS.md. OVERLAP GUARD: if it shows a run marked RUNNING that started less than 100 minutes ago, STOP at once (do nothing else).
   Otherwise write "RUNNING since <UTC time>" at the top, commit and push to origin dyk-auto before researching.
3. Run `node dyk-validate.js | head -1` to get the total. If total >= 1000, write "TARGET REACHED" in the progress file and STOP.

## What to write
- Stories for a "Did You Know?" section: conversational British English, read-aloud friendly, surprising and entertaining, honest. Variety across the 28 categories:
  history, words, inventions, coincidences, butterfly, mysteries, war, rulers, psychology, cultures, animals, space, food, deaths, screen, music, sport, ancient, body, business, survival, crime, legends, everyday, british, science, love, ridiculous.
  Look at the per-category counts printed by `node dyk-validate.js` and favour the emptiest categories. ("football" is NOT a category; use "sport".)
- Find subjects via established sites (Atlas Obscura, Mental Floss, Smithsonian, History.com, Britannica, Etymonline, Guinness, IWM, NASA, Natural History Museum, HistoryExtra, Live Science, BBC, National Geographic, university/museum/government pages).
  Write completely ORIGINAL wording; never copy sentences.
- Each story needs TWO sources from two DIFFERENT organisations which you actually OPENED with WebFetch and read (a search snippet is not enough). No Wikipedia, Reddit, social media, random "fun fact" sites, AI-generated pages, or content farms.
  Only use facts that BOTH opened sources support (or hedge: "accounts say", "is said to"). Where sources disagree on a number or date, leave that detail out or give a range.
  No invented quotes or thoughts, no myths presented as truth (or present the myth clearly as a myth), no unsupported "first/biggest/oldest" claims, no disputed origin stated as fact.
  If a subject cannot be verified quickly, drop it and move on. Never fabricate. Quality beats speed.
- Lengths: len 'quick' = about 26-52 words, 'short' = about 78-156 words, 'deep' = about 156-468 words (text + extra). The validator enforces this.
- Check the topic is not already used: grep -il "<keyword>" dyk-data-*.js, and the validator rejects duplicate topics/titles.

## Story format (a python batch file, e.g. /tmp/batch.py)
S=[{ 'topic':'kebab-case-unique','title':'...','cats':['history','british'],'len':'short','location':'...','date':'...',
     'hook':'first sentence (the text MUST start with exactly this)','text':'hook + rest. Use \\n\\n between paragraphs.',
     'question':'friendly closing question','sources':[{'title':'...','publisher':'...','url':'https://...'},{...}],
     'notes':'what both sources agree on, what was left out because it conflicted or was single-sourced' }]
Then: `python3 dyk-auto-add.py /tmp/batch.py dyk-data-auto-NNN.js` (NNN = this run's number from the progress file; one new file per run)
and `node dyk-validate.js | grep -i "error\|stories in"` - there must be NO error lines. Fix anything it flags.

## How much to do
Aim for 20-25 new verified stories per run (stop earlier if you hit 1,000 total or run low on time/context). Add them in small batches of 3-5 so progress is never lost.
After each batch: `git add dyk-data-auto-*.js DYK-AUTO-PROGRESS.md && git commit -m "DYK auto: <total> stories" && git push origin dyk-auto`.
(The proxy allows only 2 concurrent git operations. If a push is rejected as too large or the clone is shallow, run `git fetch --unshallow origin dyk-auto` and retry.)

## End of every run
Update DYK-AUTO-PROGRESS.md: replace RUNNING with "IDLE, finished <UTC time>", the new total, run number, ids added, topics held back, any REVIEW worries. Commit and push to origin dyk-auto.
Do not send files, do not edit index.html, sw.js, dyk-data-001.js, or any other site file. The user's main session merges your branch later.
