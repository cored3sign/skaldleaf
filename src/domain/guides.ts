// The eight-stage guides for each format (design.md §5): every task has a why, a how, and a definition of done.
// Written for this repository from standard industry practice; no example is drawn from any real story.
import type { Format } from "./pipeline";

export interface Task {
  id: string;
  title: string;
  why: string;
  how: string[];
  done: string;
}
export interface Stage {
  name: string;
  intro: string;
  tasks: Task[];
}
export interface FieldSection {
  heading: string;
  body: string[];
}
export interface Guide {
  stages: Stage[];
  field: FieldSection[];
  programs: [name: string, note: string][];
  glossary: [term: string, meaning: string][];
}

const t = (id: string, title: string, why: string, how: string[], done: string): Task => ({ id, title, why, how, done });
const stage = (name: string, intro: string, tasks: Task[]): Stage => ({ name, intro, tasks });
const FILM: Stage[] = [
  stage("Story foundation", "Know what your movie is before you write it. These short documents are also the first thing anyone reads when you pitch.", [
    t("logline", "Write the logline", "One sentence that sells the movie. Contests, managers, and producers decide whether to read on from this alone.", ["Describe the protagonist vividly instead of by name (\"a by-the-book harbor clerk\").","Include the inciting incident, what they want, what stands in the way, and what's at stake.","Aim for 25–40 words. Read it aloud and cut anything that isn't story."], "A stranger can retell your premise after reading it once."),
    t("title", "Lock a working title", "A title sets tone and makes the project easy to talk about. It can change later.", ["Pick something short and memorable that hints at genre or tone.","Search the title on a film database to avoid a famous duplicate."], "You can say the title without explaining it."),
    t("synopsis", "Write a one-to-two-page synopsis", "Labs, grants, and producers often ask for it, and writing it exposes story problems early.", ["Write in present tense, beginning to end.","Include the ending. A synopsis is not a teaser.","Stick to the main beats; skip minor scenes and dialogue."], "All three acts and the ending fit in under two pages."),
    t("genre", "Define genre, tone, and audience", "Readers judge a script against its genre. Knowing yours keeps every scene pointed the same way.", ["Name the genre (or blend) and describe the tone in a phrase.","Note how the tone shifts across the film, if it does.","Guess the rating and describe who would buy a ticket."], "You can answer \"what kind of movie is it?\" in one breath."),
    t("comps", "Pick two or three comparable films", "Comps tell a buyer what your movie feels like and whether it has a market.", ["Choose films with a similar tone, audience, and budget.","Favor films from roughly the last ten years that did reasonably well.","Avoid mega-blockbusters unless your script truly belongs with them.","Try the \"X meets Y\" shorthand and see if it sounds right."], "Your comps help someone picture the movie, not just the plot."),
  ]),
  stage("Characters & theme", "Strong characters are what actors, directors, and producers respond to. Know them before you outline.", [
    t("names", "Name every main character", "Names carry age, class, and personality, and you'll need them for the outline and draft.", ["Make names easy to tell apart: different first letters and lengths.","Check that each name fits the character's age and background."], "Every speaking role in the outline has a name."),
    t("bios", "Write a short bio for each main character", "A bio keeps characters consistent and gives you material for scenes.", ["Want: the external goal they chase.","Need: what they actually need, often the opposite.","Flaw or wound: what holds them back.","Change: how they're different by the end, or why they refuse to change.","Keep each bio to a paragraph or two, plus a note on how they talk."], "You could improvise as each character."),
    t("arc", "Map the protagonist's arc", "The arc is the emotional spine. Most story fixes come back to it.", ["Write where he starts, how the midpoint changes him, his lowest point, and his final image.","Check that each step is caused by the one before it."], "The final image mirrors or answers the opening image."),
    t("theme", "Write a one-sentence theme statement", "Theme is what the movie is really about. It decides which scenes stay and which go.", ["State it as an idea the story tests, not a slogan.","Find where a character states or argues against it in the story."], "Every major beat either supports or tests the theme."),
    t("world", "Define the world and its locations", "Setting shapes tone, and the location count is the biggest budget driver.", ["List every location the story needs.","Merge or cut locations where you can; fewer is cheaper to shoot.","Note anything unusual: night shoots, crowds, stunts, destruction."], "You have a location list a producer could price."),
  ]),
  stage("Structure & treatment", "Plan the scenes before writing pages. Fixing structure in an outline takes hours; fixing it in a draft takes weeks.", [
    t("beats", "Build a beat sheet", "A beat sheet checks that the story has the turns audiences expect, in roughly the right places.", ["Use a model as a checklist, not a cage: classic three-act structure, the 15 beats in Save the Cat, or eight sequences.","Place the key beats: opening image, inciting incident, end of act one, midpoint, all-is-lost, climax, final image.","Rough page targets for a 100-page script: inciting incident around p.10–12, act one ends around p.25, midpoint around p.50–55, act two ends around p.75–85."], "Every key beat has a scene attached to it."),
    t("setpieces", "List your set pieces", "Set pieces are the scenes people remember and the shots that go in the trailer. Comedies especially need them.", ["List the scenes that deliver the \"promise of the premise\": what an audience came to see.","Make sure they escalate in size or stakes as the film goes on."], "You have at least five set pieces, and the biggest one is near the end."),
    t("treatment", "Write a treatment (5–15 pages)", "Some producers, labs, and grants ask for one. It's also the last cheap place to fix the story.", ["Write in present-tense prose, scene by scene, with a sense of tone.","Include key moments of dialogue sparingly.","Write it for someone who has never heard the idea."], "A reader finishes it and can picture the movie."),
    t("outline", "Write a scene-by-scene step outline", "This is the blueprint for the draft. With it, writing pages becomes mostly execution.", ["Aim for 40–60 scenes for a feature.","For each scene, note where it happens, who's in it, and what changes.","Index cards on a wall or a list in Fountain both work."], "You could hand the outline to another writer."),
    t("stress", "Stress-test the outline", "It catches dead scenes and passive heroes before you've written them.", ["Every scene should change something. Cut or merge the ones that don't.","Scenes should connect with \"therefore\" or \"but\", not \"and then\".","Check that the protagonist drives most of the action."], "No scene could be removed without the story breaking."),
  ]),
  stage("First draft", "Get to \"the end\" without stopping to polish. A finished rough draft is worth more than a perfect first act.", [
    t("software", "Choose screenwriting software", "Proper formatting is required, and the right tool handles it for you.", ["Fountain is plain-text screenplay markup you can write in any text editor, including your notes app.","Highland, Fade In, and WriterDuet are affordable dedicated apps.","Final Draft is the industry standard once a script goes into production.","All of them export a properly formatted PDF."], "You can export a correctly formatted PDF."),
    t("format", "Learn screenplay format basics", "A badly formatted script reads as amateur before anyone reaches the story.", ["Learn the elements: scene headings (INT./EXT.), action, character names, dialogue, parentheticals, transitions.","At 12-point Courier, one page is roughly one minute of screen time.","Read 3–5 produced scripts in your genre. Studios often post them for awards season."], "You can format a scene without looking anything up."),
    t("schedule", "Set a writing schedule", "Momentum finishes drafts; inspiration rarely does.", ["Pick a pace you can keep. Three pages a day finishes a draft in about five weeks.","Track your page count somewhere you'll see it."], "Writing time is on your calendar."),
    t("write", "Write the first draft, start to finish", "You can't rewrite what doesn't exist.", ["Follow the outline, but let scenes surprise you.","Don't go back to fix things. Leave a note in the margin and keep moving.","Target 90–110 pages for a comedy or drama."], "You've typed \"FADE OUT.\""),
    t("titlepage", "Add a proper title page", "It's the first page anyone sees.", ["Title, \"Written by\" and your name, centered.","Contact email and phone in the lower corner.","Leave off dates, draft numbers, and registration numbers on scripts you send out."], "The title page is clean and readable."),
  ]),
  stage("Feedback & rewrites", "Most of the real writing happens here. Expect two or three serious drafts before a script is ready to send out.", [
    t("rest", "Let the draft rest", "Distance lets you read it like a stranger would.", ["Put it away for one to two weeks. Work on something else."], "You've forgotten some of the lines."),
    t("selfread", "Read it through and write a rewrite plan", "A plan stops you polishing scenes that are about to be cut.", ["Read it in one sitting, like watching the movie.","Note where you got bored, confused, or excited.","Fix big things (structure, character) before small ones (dialogue, typos)."], "You have a prioritized list of changes."),
    t("readers", "Get notes from three to five trusted readers", "You can't see your own blind spots.", ["Choose readers who read scripts or watch lots of films, not only people who love you.","Ask specific questions: Where did you lose interest? Did the ending land?","Look for patterns. One person's note is taste; the same note from three people is a problem."], "You know the script's top three problems."),
    t("tableread", "Hold a table read", "Hearing dialogue out loud exposes stiff lines and slow stretches instantly.", ["Gather friends or local actors and assign roles.","Have someone else read the action lines.","Record it and listen back."], "You've heard the whole script out loud."),
    t("coverage", "Optional: get professional coverage", "Paid readers give an industry-style report (pass, consider, or recommend) and an objective view.", ["Use it after you've fixed what your own readers found.","Compare services and check reviews; prices and quality vary a lot."], "You have one outside professional opinion."),
    t("passes", "Rewrite in focused passes", "Fixing one layer at a time is faster and less overwhelming.", ["Structure pass, then character pass, then dialogue pass.","Then a comedy or tension pass, then a trim pass to cut every unnecessary line."], "The issues from your notes are addressed."),
    t("polish", "Polish and proofread", "Typos and formatting errors make readers stop trusting the writer.", ["Proofread a printed copy or a PDF on a different device.","Check page count, scene headings, and character name consistency."], "You'd be proud for a stranger to read page one."),
  ]),
  stage("Protect your work", "Do this before the script leaves your hands. It's inexpensive and quick.", [
    t("copyright", "Register the copyright", "In the US, registration with the U.S. Copyright Office gives you the strongest legal standing if someone copies your work.", ["Register online through the Copyright Office's electronic system.","Register again when a draft changes substantially and you're sending it out."], "You have a registration confirmation for the draft you're sending."),
    t("wga", "Optional: register with the WGA Registry", "It's a dated record of authorship that the industry recognizes. It complements copyright but doesn't replace it.", ["Register online. Registration lasts a set number of years and can be renewed."], "You've decided whether you want it, and registered if so."),
    t("records", "Keep dated drafts and a submission log", "A clear timeline of who received what, and when, protects you and keeps you organized.", ["Save each draft with the date in the file name.","Log every submission in the Submissions tab."], "You could show exactly when each version was sent and to whom."),
    t("releases", "Understand submission release forms", "Many companies only read outside material if you sign one first. It limits your claims against them, and it's normal.", ["Read every release before signing.","Don't expect anyone to sign an NDA to read your script; the industry doesn't do that."], "You're comfortable with what you're signing."),
    t("lawyer", "Find an entertainment lawyer before any deal", "Option and purchase agreements are complex, and a bad one can cost you the script.", ["Get a name or two now, before you need one.","Many lawyers work for a percentage of the deal rather than an hourly fee."], "You know who you'd call if someone offered a deal."),
  ]),
  stage("Pitch package", "The materials that get someone to read the script. Keep them short, specific, and in your voice.", [
    t("onesheet", "Make a one-sheet", "A single page that sells the project at a glance.", ["Include the title, logline, a short synopsis (about 150–250 words), comps, a two-line bio, and contact details."], "Everything fits on one clean page."),
    t("deck", "Build a pitch deck or lookbook", "Producers and grant panels respond to a visual sense of the film.", ["Aim for 10–15 slides: title, logline, why this story and why you, tone and visual references, characters, story overview, comps, rough budget range, team.","Use reference stills and mood images; keep text light."], "Someone can flip through it in three minutes and feel the movie."),
    t("query", "Write a query letter", "It's how you ask managers and producers to read your script.", ["Keep it under 200 words.","Open with the logline, add one short paragraph on the story, one line about you, then ask if they'd like to read it.","Personalize it to each recipient: why them?"], "Your query works as a short email someone would answer."),
    t("bio", "Write a short writer bio", "People invest in writers, not just scripts.", ["Explain why you're the right person to tell this story.","Mention relevant life experience, other creative work, and any placements."], "Your bio is three to five sentences and specific."),
    t("budget", "Estimate the budget tier", "Budget decides who can make it. A contained, low-budget script is far easier to get made.", ["Count the locations, cast size, night shoots, stunts, and destruction.","Place it roughly: micro-budget (well under $1M), low budget (about $1–5M), or higher. These ranges are approximate.","Note anything that could be cut to bring the cost down."], "You can say \"it's a low-budget, contained dramedy\" with confidence."),
    t("poc", "Optional: make a proof-of-concept short", "A short film of one key scene shows tone and can screen at festivals. It's especially useful if you want to direct.", ["Pick one scene that captures the whole film.","Keep it under ten minutes and shoot it well rather than big."], "You have a short that makes people want the feature."),
  ]),
  stage("Send it out", "Studios don't read unsolicited scripts, so the work here is getting the script into rooms through the doors that are open to new writers.", [
    t("paths", "Choose your paths", "Each path needs different materials and takes different amounts of time. Most writers combine two or three.", ["Competitions and fellowships: the most open door for new writers.","Labs and grants: development support, usually by application.","Script hosting services: industry members browse and rate scripts.","Managers: query them; a manager can get you to agents and producers.","Producers: query smaller production companies that make films like yours.","The independent route: attach a director or producer and raise money yourself."], "You've picked your main paths and know what each one needs."),
    t("targets", "Build a target list of 15–30 opportunities", "A list turns \"send it out\" into concrete steps with deadlines.", ["Add each one in the Submissions tab.","For each, check eligibility, deadline (early deadlines are often cheaper), fee, and what they want: the script, a treatment, or a pitch deck."], "Your list is sorted by deadline."),
    t("feebudget", "Set a submission budget", "Entry fees add up fast.", ["Decide your total spend before submitting anything.","Focus on a few well-respected opportunities over many unknown ones."], "You have a number and a ranked shortlist."),
    t("waves", "Submit in waves", "Early feedback improves the draft before you send it to your best targets.", ["Send a first wave to a few contests or readers.","Revise based on what comes back, then send the stronger draft wider."], "Wave one is out."),
    t("follow", "Follow up and track responses", "Organized persistence gets results; silence is normal.", ["Log every response, including passes.","Send one polite follow-up after about four to six weeks for queries."], "Every submission has a current status."),
    t("network", "Build relationships", "Most breaks come from people, not cold submissions.", ["Attend a writer-focused festival or conference.","Join local film groups and online screenwriting communities.","Contact your state or local film office; they know the local scene and funding."], "You know a handful of people working in film."),
    t("next", "Start the next script", "Managers and producers want writers with more than one script. The next one will also be better.", ["Move another idea into stage one while this one is out."], "Your next project is in the workbench."),
  ]),
];

const BOOK: Stage[] = [
  stage("Premise", "Know what your book is and who it's for before you spend a year writing it.", [
    t("premise", "Write a one-sentence premise", "Agents, editors and readers decide in one sentence whether to keep reading.", ["Name the protagonist by what makes them distinct, not by name.", "Say what they want, what stands in the way, and what's at stake.", "Keep it under 35 words."], "A friend can repeat the premise back after hearing it once."),
    t("category", "Pin down category and genre", "Publishing sorts every book by age group and genre; it decides word count, comps and which agents to query.", ["Choose the age group: adult, young adult, middle grade, or picture book.", "Name the genre, or the blend, and its subgenre.", "Check typical word counts for that category."], "You can say \"an adult literary mystery of about 90,000 words\" without hesitating."),
    t("bookcomps", "Find two or three comparable titles", "Comps show agents where the book sits on a shelf and that readers already want it.", ["Pick books published in the last five years.", "Avoid runaway bestsellers; choose solid midlist successes.", "Note what each shares with yours: voice, premise, or readership."], "You have two or three recent comps and a line on why each fits."),
    t("pitch", "Write a back-cover pitch", "A 150-word pitch tests whether the story has a hook, a turn, and stakes.", ["Open with the protagonist and their situation.", "Introduce the inciting change and the central conflict.", "End on the stakes or the choice, not the ending."], "The pitch makes someone ask what happens next."),
  ]),
  stage("Characters & world", "Readers follow people. Give them depth, and give the world rules you'll keep.", [
    t("cast", "Build the main cast", "A manuscript lives or dies on whether readers believe and care about its people.", ["For each main character, write what they want and what they need.", "Give each a flaw that drives choices, and a voice of their own.", "Keep the cast as small as the story allows."], "Each main character has a want, a need, a flaw, and a distinct voice."),
    t("bookarc", "Sketch each main arc", "Change is what readers remember. Know how your protagonist ends differently from how they began.", ["Write the protagonist's starting belief and ending belief.", "List the three or four turning points that move them.", "Do the same, shorter, for anyone else who changes."], "You can say who changes, how, and why."),
    t("worldrules", "Set the world's rules", "Consistency builds trust; broken rules break the spell, in fantasy and realism alike.", ["Write down how the world works where it differs from ours.", "Note costs and limits: what can't happen, and why.", "Keep a running list as details appear in the draft."], "You could answer a reader's \"but why didn't they just...?\""),
    t("booktheme", "Name the theme", "Theme guides which scenes stay and which go.", ["Write the question the book asks.", "Note how the ending answers it, or chooses not to."], "You can state the theme as a question in one line."),
  ]),
  stage("Outline", "Plan the shape before the long middle of the draft. Plotters and discovery writers both benefit from a map.", [
    t("structure", "Choose a structure", "A known shape helps you pace the middle and land the ending.", ["Pick a model: three acts, a seven-point structure, or a beat sheet adapted for novels.", "Mark the inciting incident, midpoint, crisis, climax, and resolution."], "Every major turn has a rough place in the book."),
    t("chapters", "Draft a chapter outline", "A chapter map exposes sagging stretches and missing setups early.", ["Give each chapter a line: whose point of view, what happens, what changes.", "Check that every chapter turns something."], "You have a line for every chapter through the ending."),
    t("pov", "Decide point of view and tense", "Changing POV or tense after drafting means rewriting everything.", ["Choose first or third person, and close or distant.", "Choose past or present tense.", "Decide how many POV characters you need, and why."], "POV and tense are settled and written at the top of your notes."),
    t("bookscenes", "Plan key scenes", "Big scenes are what readers talk about; knowing them early gives the draft something to aim at.", ["List the five to ten scenes the book can't do without.", "Note what each reveals or changes."], "Your key scenes are listed and placed in the outline."),
  ]),
  stage("Manuscript draft", "Get the whole story down. A finished rough draft beats a perfect first chapter.", [
    t("routine", "Set a writing routine", "Novels are finished by steady habit, not inspiration.", ["Pick days, times, and a daily word or time target.", "Track words so you can see progress."], "You've kept the routine for two weeks."),
    t("bookformat", "Use standard manuscript format", "Agents expect it, and it makes word counts and page estimates reliable.", ["12-point serif font, double-spaced, one-inch margins.", "Indent paragraphs; mark scene breaks with a centered #.", "Your name and contact on page one; a header with surname, title, and page number."], "The manuscript file matches standard format."),
    t("writedraft", "Write the complete draft", "Revision works on pages that exist.", ["Write forward; leave notes in brackets instead of stopping to fix.", "Keep a list of changes to make in revision."], "The draft is complete, beginning to end."),
    t("rest2", "Let it rest", "Distance lets you read what's on the page, not what you meant.", ["Put the draft away for at least two to four weeks.", "Start something else meanwhile."], "You've had real time away from it."),
  ]),
  stage("Revision & beta readers", "Revision is where a draft becomes a book. Start big, finish small.", [
    t("readthrough", "Read it through as a reader", "One straight read shows pacing and story problems that line edits hide.", ["Read in as few sittings as possible.", "Take notes only on big issues: confusion, boredom, disbelief."], "You have a list of the book's biggest problems."),
    t("structural", "Revise structure first", "Fixing sentences in scenes you'll cut wastes weeks.", ["Fix plot holes, arcs, pacing, and missing scenes first.", "Cut or merge scenes that don't turn anything."], "The story works at the level of chapters and scenes."),
    t("betas", "Get beta readers", "Fresh readers find what you can't see anymore.", ["Choose three to five readers who read your genre.", "Ask specific questions: where did you get bored or lost?", "Look for problems several readers share."], "You have feedback from at least three readers."),
    t("revise2", "Revise from feedback", "Patterns in feedback point to real problems, even when the suggested fixes don't.", ["Group notes by problem, not by reader.", "Fix the cause, not just the symptom."], "Every shared problem has been addressed or deliberately kept."),
  ]),
  stage("Edit & proofread", "Polish the prose so nothing on the page distracts from the story.", [
    t("lineedit", "Line edit", "Clean, rhythmic sentences keep readers in the story.", ["Cut filler words, repetition, and over-explaining.", "Read dialogue aloud.", "Vary sentence length for rhythm."], "Every chapter has had a line pass."),
    t("wordcount", "Check length against your category", "Manuscripts far outside the expected range are often declined unread.", ["Compare the word count with typical ranges for your category.", "Trim or expand deliberately if you're far outside."], "The manuscript sits inside, or near, the expected range."),
    t("proof", "Proofread", "Typos signal carelessness to agents.", ["Proofread on a different device, or printed.", "Use a text-to-speech read for a final pass."], "A full proofread pass is done."),
    t("rights2", "Know your rights", "Your copyright exists when you write it; understand what you'd be licensing later.", ["Keep dated drafts and backups.", "Learn the basics of book contracts before you sign anything."], "Dated backups exist and you know what a publishing contract licenses."),
  ]),
  stage("Query package", "The query package gets an agent to request pages. Each piece has a standard form.", [
    t("querylet", "Write the query letter", "Agents read queries first; most decide in under a minute.", ["One page: hook, a short pitch paragraph, then title, category, word count, and comps.", "A short bio with relevant credits or experience.", "Personalize the opening to each agent."], "The query fits on one page and reads well aloud."),
    t("synopsis2", "Write a one-to-two-page synopsis", "Many agents ask for it to check that the story holds together.", ["Present tense, start to finish.", "Include the ending.", "Focus on the main plot and the protagonist's arc."], "The synopsis covers the whole book in two pages or less."),
    t("samples", "Polish the opening pages", "Agents usually ask for the first 5 to 50 pages; those pages carry the whole book.", ["Make sure the first page has voice and a question.", "Cut any slow throat-clearing at the start."], "The first chapter is the strongest it can be."),
  ]),
  stage("Agent submissions", "Query in waves, track everything, and keep writing.", [
    t("agentlist", "Research agents", "Querying the right agents matters more than querying many.", ["Find agents who represent your category and genre.", "Check each agency's current guidelines.", "Confirm they're reputable: established agencies and real sales."], "You have a list of 30 or more suitable agents."),
    t("bookwaves", "Query in waves", "Waves let you improve the query if the first one gets no requests.", ["Send to 8 to 12 agents at a time.", "Wait for responses before the next wave.", "Revise the query if the first wave gets no requests."], "Your first wave is out and tracked."),
    t("booktrack", "Track every submission", "Agents' response times vary; tracking prevents double-querying and missed follow-ups.", ["Record agent, date sent, materials, and response.", "Follow each agency's stated response window."], "Every query is in the submissions tracker."),
    t("booknext", "Start the next book", "The best thing to do while querying is write the next one.", ["Pick your next project and begin.", "Treat responses as information, not verdicts."], "You're drafting something new."),
  ]),
];

const GAME: Stage[] = [
  stage("Concept", "A narrative game is a story the player helps tell. Define the experience before the plot.", [
    t("hook", "Write the high concept", "Publishers, funders and players need to grasp the game in one sentence.", ["Combine the player's role, the core activity, and the twist.", "Keep it under 30 words."], "A stranger understands what you play and why it's different."),
    t("pillars", "Set three experience pillars", "Pillars keep every later decision aligned with the feeling you want.", ["Write three short phrases describing how the game should feel.", "Use them to say no to features that don't serve them."], "Three pillars are written and agreed."),
    t("loop", "Describe the core loop", "Story in games rides on what players do minute to minute.", ["Write what the player does repeatedly, and what rewards it.", "Note where story beats fit in that loop."], "The loop fits in three steps and has a reward."),
    t("scope", "Decide platform and scope", "Scope drives budget, team size, and what a publisher will fund.", ["Pick target platforms.", "Estimate play length and number of scenes or levels.", "Be honest about what a small team can finish."], "Platform, length, and team size are written down."),
  ]),
  stage("World & characters", "Players explore worlds; give them one worth exploring and people worth meeting.", [
    t("gameworld", "Build the world bible", "A consistent world lets environment, dialogue and quests reinforce each other.", ["Write the setting's history, rules, and factions briefly.", "Mark what the player sees versus what's only background."], "The world bible covers history, rules, and places."),
    t("gamecast", "Write the main cast", "Characters carry the player's emotional connection.", ["Define each main character's goal, secret, and how they treat the player.", "Note how each reacts to the player's major choices."], "Each main character has a goal, a secret, and reactions to key choices."),
    t("playerrole", "Define the player character", "Players need to know who they are; a blank or a defined hero changes everything.", ["Decide how defined the player character is.", "Decide whose choices drive the story: the character's or the player's."], "The player character's role and voice are decided."),
    t("gametone", "Set tone and voice", "Writing, art and sound should all speak the same language.", ["Collect reference games, films, and books.", "Write sample barks and dialogue in the target voice."], "A short tone guide with samples exists."),
  ]),
  stage("Narrative design doc", "The narrative design document is how a team builds the story together.", [
    t("ndd", "Write the narrative design document", "It's the shared map of story, structure, and systems.", ["Cover premise, structure, characters, world, and how story is delivered.", "Keep it short and link to details."], "Someone new can read it and explain the game's story."),
    t("branchmap", "Map the branching structure", "Branches multiply content; mapping them early keeps scope under control.", ["Choose a structure: linear with flavor, branch and bottleneck, or open world.", "Draw the main branches and where they rejoin."], "The branch map fits on one page."),
    t("delivery", "Decide how story is delivered", "Cutscenes, dialogue, environment and items each cost differently and feel different.", ["List delivery methods you'll use and where.", "Prefer showing through play over cutscenes where you can."], "Each major beat has a delivery method."),
    t("variables", "List the story state", "Choices only matter if the game remembers them.", ["List the flags and variables the story tracks.", "Note where each is set and where it's read."], "Every choice that matters has a variable."),
  ]),
  stage("Branching script", "Write the playable script in a format your engine and team can use.", [
    t("tool", "Choose a script format", "The right tool keeps branching manageable and exports to your engine.", ["Compare Ink, Yarn Spinner, and Twine for your engine and team.", "Test exporting a small scene before committing."], "The tool is chosen and a test scene runs in the engine."),
    t("vertical", "Write a vertical slice", "One polished stretch proves the voice, systems, and branching work together.", ["Pick a section that shows the core loop and a meaningful choice.", "Write it completely, including all branches."], "The slice is playable start to finish."),
    t("fullscript", "Write the full script", "With the slice proven, the rest is execution.", ["Write main path first, then branches.", "Keep a line count; branching grows fast."], "Every scene and branch is written."),
    t("barks", "Write barks and system text", "Ambient lines and UI text are a large share of a game's words.", ["List every situation that needs a bark or message.", "Write several variants for frequently heard lines."], "Barks and system text are written for every situation."),
  ]),
  stage("Playtest & revise", "Players find the holes. Watch them play, then fix what confuses or bores them.", [
    t("playtest", "Run playtests", "What players actually do differs from what you planned.", ["Watch without helping.", "Note where players are confused, bored, or skip text."], "At least five people have played and you have notes."),
    t("choices", "Check that choices feel meaningful", "Choices that change nothing feel fake.", ["Ask testers which choices felt important.", "Add consequences or cut choices that don't matter."], "Major choices have visible consequences."),
    t("trim", "Trim and clarify", "Players skim long text; every line must earn its place.", ["Cut dialogue by a third where testers skimmed.", "Clarify objectives where testers got lost."], "Script length and clarity reflect test notes."),
  ]),
  stage("Polish", "Polish makes the story feel intentional.", [
    t("consistency", "Consistency pass", "Contradictions break immersion.", ["Check names, facts, and flags across all branches.", "Play every branch at least once."], "No contradictions remain on any path."),
    t("vo", "Prepare for voice and localization", "Clean scripts save money in recording and translation.", ["Add line IDs and context notes for actors and translators.", "Avoid text baked into images."], "The script is recording- and translation-ready."),
    t("accessibility", "Accessibility pass", "Subtitles, text speed, and readable fonts widen your audience.", ["Add subtitle options and adjustable text speed.", "Check contrast and font size."], "Accessibility options cover text and audio."),
  ]),
  stage("Pitch deck", "A pitch deck gets a publisher or funder to play your build.", [
    t("deck", "Build the deck", "Publishers expect a short, visual deck before they look at a build.", ["Ten to fifteen slides: hook, pillars, gameplay, story, art, team, scope, budget, timeline.", "Show the game; screenshots and GIFs beat words."], "The deck is under fifteen slides and stands alone."),
    t("trailer", "Cut a short trailer or gameplay video", "Seeing play is the fastest way to communicate the experience.", ["Keep it under 90 seconds.", "Lead with the most striking moment."], "A short video shows real gameplay."),
    t("budget2", "Prepare budget and milestones", "Publishers fund plans, not ideas.", ["Estimate team, months, and costs.", "Break development into milestones with deliverables."], "A realistic budget and milestone plan exist."),
  ]),
  stage("Publisher pitch", "Pitch to publishers and funds that already release games like yours.", [
    t("targets2", "Research publishers and funds", "Fit matters more than size.", ["List publishers who release games in your genre and scope.", "Check each one's submission process and current funds."], "You have a list of suitable publishers and funds."),
    t("showcase", "Plan showcases and festivals", "Festivals and online showcases put your game in front of publishers and players.", ["Look for indie showcases and festivals that fit your game.", "Prepare a demo build."], "You've chosen events and have a demo ready."),
    t("pitchsend", "Send pitches and track them", "Tracking keeps follow-ups timely and professional.", ["Send the deck and build according to each publisher's process.", "Record every pitch and follow up politely."], "Every pitch is in the submissions tracker."),
    t("community", "Build a community", "Wishlists and followers make publishers more interested.", ["Share development progress regularly.", "Collect wishlists or a mailing list."], "You have a channel where players can follow the game."),
  ]),
];

const FILM_FIELD: FieldSection[] = [
  { heading: "How a script reaches the screen", body: [
    "Studios and big agencies don't read unsolicited scripts, meaning scripts from writers they don't already know. New writers get read through a few open doors:",
    "Contests, fellowships, and labs. A win or a high placement gets you read by managers and producers.",
    "Script hosting services. You pay to post the script and get rated; industry members browse the highest-rated scripts.",
    "Query letters to managers and smaller production companies. Most go unanswered, but a good logline gets requests.",
    "Relationships built at festivals, conferences, and local film communities.",
    "Making it yourself, or making a short first, then raising money with a producer.",
    "When someone wants your script, the usual first deal is an option: they pay a modest fee for the exclusive right to try to get it made for a set period. If it goes ahead, they buy it at a price agreed in the option.",
  ] },
  { heading: "A note on grants", body: [
    "Grants purely for writing a screenplay are rare. Most film grants fund production or finishing, and they usually expect a director and producer attached. Some only accept applications through a fiscal sponsor, a nonprofit that receives the money on your behalf. For a writer at the script stage, fellowships and labs are the realistic grant path. Your state film office and arts council are worth contacting about regional funds.",
  ] },
];
const FILM_PROGRAMS: [string, string][] = [
  ["Academy Nicholl Fellowships in Screenwriting", "Run by the Academy of Motion Picture Arts and Sciences for writers early in their careers. One of the most respected contests."],
  ["Austin Film Festival Screenplay Competition", "Known as a writers' festival. Valuable for networking as much as for the contest."],
  ["Sundance Institute Feature Film Program", "Highly selective labs and grants for independent filmmakers, including screenwriters."],
  ["Film Independent labs and fiscal sponsorship", "Development labs for independent features, plus fiscal sponsorship for grant applications."],
  ["The Black List", "A paid hosting and evaluation service that industry members browse. Also runs partner fellowships."],
  ["ScreenCraft, PAGE Awards, Final Draft Big Break", "Established contests, some with genre categories such as comedy and drama."],
  ["Your state film office and arts council", "Local incentives, regional funds, crew contacts, and community."],
];
const FILM_GLOSSARY: [string, string][] = [
  ["Logline", "A one-sentence summary that sells the premise."],
  ["Synopsis", "A one-to-two-page prose summary of the whole story, ending included."],
  ["Treatment", "A longer present-tense prose version of the film, usually 5–15 pages."],
  ["Beat sheet", "A list of the story's key turning points."],
  ["Step outline", "A scene-by-scene plan of the script."],
  ["Spec script", "A script written without being hired, on speculation."],
  ["Scene heading (slug line)", "The line that starts a scene: INT. or EXT., the location, and DAY or NIGHT."],
  ["Set piece", "A big, memorable sequence; the scenes that end up in the trailer."],
  ["Comps", "Comparable films that signal tone and market."],
  ["Coverage", "A reader's report on a script, ending in pass, consider, or recommend."],
  ["Query letter", "A short email asking a manager or producer to read your script."],
  ["Manager vs. agent", "Managers develop writers' careers and often take on new writers. Agents negotiate deals and usually sign writers who already have momentum."],
  ["Option", "A paid, time-limited exclusive right to develop and try to make your script."],
  ["Fountain", "A plain-text screenplay format. Skaldleaf drafts in it; Final Draft, Highland, Fade In and WriterDuet can open it."],
];

const BOOK_FIELD: FieldSection[] = [
  { heading: "How a book reaches readers", body: [
    "Most large publishers only accept manuscripts through literary agents. An agent takes a commission, usually 15 percent, and sells your book to editors.",
    "To find an agent, you send a query: a one-page letter, often with sample pages and a synopsis. For fiction, agents expect the manuscript to be finished before you query.",
    "Smaller and independent presses often accept submissions directly. Check each press's guidelines and reputation.",
    "Self-publishing is a real path too: you pay for editing, cover and formatting, keep control and a larger share, and do your own marketing.",
    "Be wary of anyone who asks you to pay to be represented or published traditionally. Legitimate agents and traditional publishers pay you.",
  ] },
  { heading: "A note on grants", body: [
    "Writing grants exist for books more than for scripts: national and state arts councils, foundations, and residencies sometimes fund works in progress. Most expect a writing sample and a project description. Check eligibility carefully; many require prior publication.",
  ] },
];
const BOOK_PROGRAMS: [string, string][] = [
  ["QueryTracker", "A database of agents with what they represent and response statistics."],
  ["Manuscript Wish List", "Agents and editors post what they're looking for."],
  ["Industry deal reports", "Published deal announcements show which agents sell books like yours."],
  ["SCBWI", "The Society of Children's Book Writers and Illustrators, for picture books through young adult."],
  ["Writers' conferences", "Pitch sessions and agent panels; good for learning the market."],
  ["Your state arts council", "Individual artist grants and fellowships, sometimes for works in progress."],
];
const BOOK_GLOSSARY: [string, string][] = [
  ["Query letter", "A one-page letter pitching your book to an agent."],
  ["Comps", "Comparable recent titles that show where your book fits."],
  ["Synopsis", "A one-to-two-page summary of the whole book, ending included."],
  ["Partial / full request", "An agent asking for some or all of the manuscript after a query."],
  ["Beta reader", "A reader who gives feedback on a draft before submission."],
  ["Developmental edit", "Editing focused on structure, plot and character."],
  ["Line edit", "Editing focused on sentences, voice and flow."],
  ["Copyedit", "Editing for grammar, consistency and correctness."],
  ["Standard manuscript format", "The expected layout: 12-point serif, double-spaced, one-inch margins, page headers."],
  ["Advance", "Money a publisher pays up front against future royalties."],
  ["Category", "The age group and genre a book is sold under."],
];

const GAME_FIELD: FieldSection[] = [
  { heading: "How narrative games get made", body: [
    "Most narrative games are made by small teams. Writers join as narrative designers, or start their own projects with collaborators.",
    "Publishers fund development, marketing, or both, in exchange for a share of revenue. They expect a pitch deck and a playable build.",
    "Many teams self-fund a vertical slice first, then pitch. Crowdfunding and platform programs are other routes.",
    "Interactive fiction can ship as a text game with tools like Ink or Twine, which is a realistic way for a writer to finish a game alone.",
  ] },
  { heading: "A note on funding", body: [
    "Game funds, grants, and arts council programs exist in many countries and regions. Read each one's terms carefully: some take equity or revenue share, others are true grants.",
  ] },
];
const GAME_PROGRAMS: [string, string][] = [
  ["Independent Games Festival", "Awards and exposure for independent games, held alongside a major industry conference."],
  ["Epic MegaGrants", "Grants for projects built with Epic's tools."],
  ["itch.io", "An open storefront for indie and narrative games, including interactive fiction."],
  ["Steam Next Fest", "A recurring online showcase where players try demos."],
  ["Kickstarter", "Crowdfunding for games with a strong pitch and community."],
  ["Your regional arts or media fund", "Many regions fund games as creative media."],
];
const GAME_GLOSSARY: [string, string][] = [
  ["Narrative design", "Designing how story is told through play, systems, and dialogue."],
  ["Branch and bottleneck", "A structure where choices branch, then rejoin at key story points."],
  ["Bark", "A short ambient line a character says in response to the game state."],
  ["Vertical slice", "A short, polished section that represents the final game."],
  ["Pitch deck", "A short visual presentation for publishers and funders."],
  ["Ink / Yarn Spinner / Twine", "Common tools for writing branching game scripts."],
  ["Flag", "A variable that records a player's choice or progress."],
  ["Localization", "Translating and adapting a game for other languages and regions."],
];

export const GUIDES: Record<Format, Guide> = {
  film: { stages: FILM, field: FILM_FIELD, programs: FILM_PROGRAMS, glossary: FILM_GLOSSARY },
  book: { stages: BOOK, field: BOOK_FIELD, programs: BOOK_PROGRAMS, glossary: BOOK_GLOSSARY },
  game: { stages: GAME, field: GAME_FIELD, programs: GAME_PROGRAMS, glossary: GAME_GLOSSARY },
};

/** All task ids of a format, in stage order. */
export const taskIds = (format: Format): string[] => GUIDES[format].stages.flatMap((s) => s.tasks.map((x) => x.id));

/** Share of a format's tasks that are done, 0–1. */
export function progress(format: Format, tasks: Record<string, string>): number {
  const ids = taskIds(format);
  return ids.filter((id) => tasks[id] === "done").length / ids.length;
}

/** The first task that isn't done, with its stage index. */
export function nextTask(format: Format, tasks: Record<string, string>): { stage: number; task: Task } | null {
  for (const [i, s] of GUIDES[format].stages.entries()) for (const task of s.tasks) if (tasks[task.id] !== "done") return { stage: i, task };
  return null;
}

