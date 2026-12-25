/* Why the numbers in the app are what they are, in plain words. Compiled 2026-09-25, progression, time off, easy weeks, weekly sets and day choice rewritten 2026-12-24, all claims checked against the abstracts the same day.
   say = what research found; app = what the app does with it, a text or (D, p) => text, with D = Engine.DEFAULTS and p = the owner's own values, so a changed default can never leave an old number here.
   how: strong = several reviews or guidelines agree; fair = the direction is clear, the exact number is not; weak = few or small studies, or expert opinion; design = our own choice, placed between the sources named.
   of = the engine defaults an entry explains (every default belongs to one entry); from = keys of SOURCES. */
(function () {
  const doi = (x) => 'https://doi.org/' + x;
  const SOURCES = {
    // sets, frequency, choice of day
    pelland25: ['Pelland 2025, 67 studies', doi('10.1007/s40279-025-02344-w')],
    acsm26: ['ACSM 2026 (Currier)', doi('10.1249/MSS.0000000000003897')],
    schoenfeld17v: ['Schoenfeld 2017, weekly sets', doi('10.1080/02640414.2016.1210197')],
    bazvalle22: ['Baz-Valle 2022', doi('10.2478/hukin-2022-0017')],
    aube22: ['Aube 2022', doi('10.1519/JSC.0000000000003524')],
    remmert25: ['Remmert 2025, preprint', 'https://sportrxiv.org/index.php/server/preprint/view/537'],
    barsuhn25: ['Barsuhn 2025', doi('10.1152/japplphysiol.00476.2024')],
    enes24: ['Enes 2024', doi('10.1249/MSS.0000000000003317')],
    scarpelli22: ['Scarpelli 2022', doi('10.1519/JSC.0000000000003558')],
    schoenfeld16f: ['Schoenfeld 2016, days a week', doi('10.1007/s40279-016-0543-8')],
    schoenfeld19f: ['Schoenfeld 2019, days a week', doi('10.1080/02640414.2018.1555906')],
    grgic18f: ['Grgic 2018, days a week', doi('10.1007/s40279-018-0872-x')],
    refalo23r: ['Refalo 2023, recovery', doi('10.1186/s40798-023-00554-y')],
    moran17: ['Morán-Navarro 2017', doi('10.1007/s00421-017-3725-7')],
    yang18: ['Yang 2018', doi('10.3389/fphys.2018.00725')],
    kassiano22: ['Kassiano 2022, 8 studies', doi('10.1519/JSC.0000000000004258')],
    bazvalle19: ['Baz-Valle 2019', doi('10.1371/journal.pone.0226989')],
    fonseca14: ['Fonseca 2014', doi('10.1519/JSC.0000000000000539')],
    rauch20: ['Rauch 2020', doi('10.1519/JSC.0000000000002272')],
    ramoscampo24: ['Ramos-Campo 2024', doi('10.1519/JSC.0000000000004774')],
    // weight, reps, effort
    schoenfeld17l: ['Schoenfeld 2017, light or heavy', doi('10.1519/JSC.0000000000002200')],
    lopez21: ['Lopez 2021', doi('10.1249/MSS.0000000000002585')],
    currier23: ['Currier 2023', doi('10.1136/bjsports-2023-106807')],
    haugen23: ['Haugen 2023', doi('10.1186/s13102-023-00713-4')],
    heidel22: ['Heidel 2022', doi('10.23736/S0022-4707.21.12929-9')],
    kotarsky18: ['Kotarsky 2018, push-ups', doi('10.1519/JSC.0000000000002345')],
    kikuchi17: ['Kikuchi 2017, push-ups', doi('10.1016/j.jesf.2017.06.003')],
    refalo23: ['Refalo 2023, review', doi('10.1007/s40279-022-01784-y')],
    robinson24: ['Robinson 2024', doi('10.1007/s40279-024-02069-2')],
    refalo24: ['Refalo 2024', doi('10.1080/02640414.2024.2321021')],
    grgic22: ['Grgic 2022', doi('10.1016/j.jshs.2021.01.007')],
    halperin22: ['Halperin 2022', doi('10.1007/s40279-021-01559-x')],
    zourdos21: ['Zourdos 2021', doi('10.1519/JSC.0000000000002995')],
    steele17: ['Steele 2017', doi('10.7717/peerj.4105')],
    helms16: ['Helms 2016', doi('10.1519/SSC.0000000000000218')],
    zourdos16: ['Zourdos 2016', doi('10.1519/JSC.0000000000001049')],
    // progression
    reynolds06: ['Reynolds 2006', doi('10.1519/R-15304.1')],
    nuzzo24: ['Nuzzo 2024, 269 studies', doi('10.1007/s40279-023-01937-7')],
    brzycki93: ['Brzycki 1993', doi('10.1080/07303084.1993.10606684')],
    helms18: ['Helms 2018', doi('10.3389/fphys.2018.00247')],
    senna09: ['Senna 2009', 'https://www.jssm.org/volume08/iss2/cap/jssm-08-197.pdf'],
    senna11: ['Senna 2011', doi('10.1519/JSC.0b013e318212e23b')],
    grgic20: ['Grgic 2020, 32 studies', doi('10.1186/s40798-020-00260-z')],
    zourdosSbs: ['Zourdos, Stronger by Science', 'https://www.strongerbyscience.com/weekly-load-progression/'],
    acsm09: ['ACSM 2009', doi('10.1249/MSS.0b013e3181915670')],
    plotkin22: ['Plotkin 2022', doi('10.7717/peerj.14142')],
    chaves24: ['Chaves 2024', doi('10.1055/a-2256-5857')],
    hostler01: ['Hostler 2001', 'https://paulogentil.com/pdf/H8.pdf'],
    mann10: ['Mann 2010', doi('10.1519/JSC.0b013e3181def4a6')],
    willardson12: ['Willardson 2012', doi('10.1519/JSC.0b013e3182430170')],
    hickmott22: ['Hickmott 2022, 15 studies', doi('10.1186/s40798-021-00404-9')],
    graham21: ['Graham 2021', doi('10.1519/JSC.0000000000003164')],
    // time off, easy weeks
    mcmaster13: ['McMaster 2013', doi('10.1007/s40279-013-0031-3')],
    ogasawara11: ['Ogasawara 2011', doi('10.1111/j.1475-097X.2011.01031.x')],
    hwang17: ['Hwang 2017', doi('10.1519/JSC.0000000000001807')],
    nuckols22: ['Nuckols 2022, Stronger by Science', 'https://www.strongerbyscience.com/detraining/'],
    rantila25: ['Räntilä 2025', doi('10.1002/ejsc.70095')],
    halonen24: ['Halonen 2024', doi('10.1111/sms.14739')],
    bosquet13: ['Bosquet 2013, 103 studies', doi('10.1111/sms.12047')],
    bell23: ['Bell 2023, experts', doi('10.1186/s40798-023-00633-0')],
    rogerson24: ['Rogerson 2024, survey', doi('10.1186/s40798-024-00691-y')],
    coleman24: ['Coleman 2024', doi('10.7717/peerj.16777')],
    pancar26: ['Pancar 2026', doi('10.1038/s41598-026-40612-5')],
    // rest, warm-up, sleep, order
    schoenfeld16r: ['Schoenfeld 2016, 1 or 3 minutes', doi('10.1519/JSC.0000000000001272')],
    grgic18r: ['Grgic 2018, rest', doi('10.1007/s40279-017-0788-x')],
    singer24: ['Singer 2024', doi('10.3389/fspor.2024.1429789')],
    fradkin10: ['Fradkin 2010', doi('10.1519/JSC.0b013e3181c643a0')],
    abad11: ['Abad 2011', doi('10.1519/JSC.0b013e3181e8611b')],
    simic13: ['Simic 2013', doi('10.1111/j.1600-0838.2012.01444.x')],
    behm16: ['Behm 2016', doi('10.1139/apnm-2015-0235')],
    craven22: ['Craven 2022, 69 papers', doi('10.1007/s40279-022-01706-y')],
    knowles18: ['Knowles 2018', doi('10.1016/j.jsams.2018.01.012')],
    cheung03: ['Cheung 2003', doi('10.2165/00007256-200333020-00005')],
    bartolomei24: ['Bartolomei 2024', doi('10.1519/JSC.0000000000004836')],
    larsen21: ['Larsen 2021', doi('10.7717/peerj.10663')],
    greig20: ['Greig 2020', doi('10.1007/s40279-020-01330-8')],
    nunes21: ['Nunes 2021', doi('10.1080/17461391.2020.1733672')],
    iversen21: ['Iversen 2021', doi('10.1007/s40279-021-01490-1')],
    androulakis20: ['Androulakis-Korakakis 2020', doi('10.1007/s40279-019-01236-0')],
    // cardio, sport, food
    who20: ['WHO 2020', doi('10.1136/bjsports-2020-102955')],
    usguide: ['US guidelines', 'https://odphp.health.gov/sites/default/files/2019-09/Physical_Activity_Guidelines_2nd_edition.pdf'],
    bishop25: ['ACSM and ESSA 2025', doi('10.1249/MSS.0000000000003795')],
    tanaka01: ['Tanaka 2001', doi('10.1016/S0735-1097(00)01054-8')],
    swain97: ['Swain 1997', doi('10.1097/00005768-199703000-00018')],
    reed14: ['Reed 2014, talk test', doi('10.1097/HCO.0000000000000097')],
    acsmbook: ['ACSM guidelines book', 'https://acsm.org/education-resources/books/guidelines-exercise-testing-prescription/'],
    herrmann24: ['Herrmann 2024', doi('10.1016/j.jshs.2023.10.010')],
    compendium: ['Compendium, sports', 'https://pacompendium.com/adult-compendium/sports/'],
    wong25: ['Wong 2025, 14 people', doi('10.70252/UBIX5911')],
    nilsson89: ['Nilsson 1989', doi('10.1111/j.1748-1716.1989.tb08655.x')],
    helgerud07: ['Helgerud 2007', doi('10.1249/mss.0b013e3180304570')],
    little10: ['Little 2010', doi('10.1113/jphysiol.2009.181743')],
    wen19: ['Wen 2019, 53 trials', doi('10.1016/j.jsams.2019.01.013')],
    buist08: ['Buist 2008', doi('10.1177/0363546507307505')],
    nielsen14: ['Nielsen 2014', doi('10.2519/jospt.2014.5164')],
    schumann22: ['Schumann 2022, 43 studies', doi('10.1007/s40279-021-01587-7')],
    eddens18: ['Eddens 2018', doi('10.1007/s40279-017-0784-1')],
    garber11: ['ACSM 2011 (Garber)', doi('10.1249/MSS.0b013e318213fefb')],
    vanhooren18: ['Van Hooren 2018', doi('10.1007/s40279-018-0916-2')],
    silva18: ['Silva 2018, 77 studies', doi('10.1007/s40279-017-0798-8')],
    nedelec12: ['Nédélec 2012', doi('10.2165/11635270-000000000-00000')],
    lin23: ['Lin 2023', doi('10.1007/s00421-023-05148-w')],
    gallo17: ['Gallo-Salazar 2017', doi('10.1139/apnm-2016-0540')],
    tendero24: ['Tendero-Ortiz 2024', doi('10.1519/JSC.0000000000004876')],
    phomsoupha15: ['Phomsoupha 2015', doi('10.1007/s40279-014-0287-2')],
    fernandez06: ['Fernandez 2006', doi('10.1136/bjsm.2005.023168')],
    morton18: ['Morton 2018, 49 studies', doi('10.1136/bjsports-2017-097608')],
    nunes22: ['Nunes 2022, 74 studies', doi('10.1002/jcsm.12922')],
    schoenfeld13: ['Schoenfeld 2013, timing', doi('10.1186/1550-2783-10-53')],
    wirth20: ['Wirth 2020, 65 studies', doi('10.1093/jn/nxaa049')],
    // myths and safety
    fry03: ['Fry 2003', 'https://europepmc.org/abstract/MED/14636100'],
    hartmann13: ['Hartmann 2013', doi('10.1007/s40279-013-0073-6')],
    refalo22: ['Refalo 2022', doi('10.1080/02640414.2022.2080165')],
    ramirez13: ['Ramírez-Campillo 2013', doi('10.1519/JSC.0b013e31827e8681')],
    schoenfeld15: ['Schoenfeld 2015, rep speed', doi('10.1007/s40279-015-0304-0')],
    flann11: ['Flann 2011', doi('10.1242/jeb.050112')],
    keogh17: ['Keogh 2017', doi('10.1007/s40279-016-0575-0')],
    hackett13: ['Hackett 2013', doi('10.1519/JSC.0b013e31827de07d')],
    riebe15: ['ACSM 2015 (Riebe)', doi('10.1249/MSS.0000000000000664')],
  };

  const pc = (x) => Math.round(x * 100), less = (x) => `${pc(1 - x)}%`, to = ([a, b]) => `${a} to ${b}`;
  const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const range = (D, goal) => D.goals[goal] || D.goals.general;

  const sections = [
    { title: 'How your next weight is picked', group: 'Your workouts', sum: 'From what your sets showed, not from the calendar', items: [
      { how: 'fair', say: 'Weight, reps and reps left together show how strong you were. The estimate is best up to about 10 reps.', app: 'Every set becomes an estimated max, the average of two well known formulas (Epley and Brzycki). From it the app knows what you can do with another weight.', from: ['reynolds06', 'nuzzo24', 'brzycki93'] },
      { how: 'fair', say: 'One rep is worth about 4% of the weight, and you lose about one rep from one set to the next.', app: (D) => `Each set counts as ${pc(D.model.setFatigue)}% tiredness, so later sets may ask for a rep less.`, of: 'model.setFatigue', from: ['helms18', 'senna09', 'senna11', 'refalo23r'] },
      { how: 'design', say: 'Your max moves by about 4% from one day to the next, so one set or one bad day should not decide.', app: (D) => `The two best sets of a workout count. A weaker day is mixed with the one before it, ${pc(D.model.poorDayWeight)} to ${pc(1 - D.model.poorDayWeight)}, when that was at most ${D.model.poorDayDays / 7} weeks earlier.`, of: 'model.poorDayWeight model.poorDayDays', from: ['grgic20', 'zourdosSbs'] },
      { how: 'design', say: 'When should the weight go up? Guidelines wait for a rep or two extra in two workouts. Reps left tell it sooner.', app: 'If the app decides: as soon as the next weight still lands in your rep range. New lifters first reach the top of the range on every set. The other levels do that twice in a row, or find every set easy.', from: ['acsm09', 'helms16'] },
      { how: 'fair', say: 'Go up in small steps, 2 to 10% at a time, and less for small muscles.', app: (D, p) => { const f = p.level === 'adaptive' ? 1 : 0.5; return `Usually up to ${pc(D.maxUp.lower * f)}% on leg lifts and ${+(D.maxUp.upper * f * 100).toFixed(1)}% on everything else, twice that when every set left ${D.maxUp.easyRir} reps more than asked, and at least ${pc(D.maxUp.aboveRange)}% when you are past the top of your range. One real step is always allowed.`; }, of: 'maxUp.lower maxUp.upper maxUp.isolation maxUp.easyRir maxUp.aboveRange', from: ['acsm09'] },
      { how: 'fair', say: 'More reps with the same weight work as well as more weight.', app: (D) => `When the next weight is a big jump, over ${pc(D.model.bigStep)}%, you do more reps first, up to ${D.model.maxRepsOverRange} past the range.`, of: 'model.bigStep model.maxRepsOverRange', from: ['plotkin22', 'chaves24', 'hostler01'] },
      { how: 'design', say: 'A set that goes very differently than planned should change the next ones.', app: (D) => `Within ${pc(D.model.planTolerance)}% of the plan nothing changes. The weight drops only when you would miss the range by more than ${Math.floor(D.model.underRange)} rep even with nothing left. It never drops by more than ${pc(D.model.maxDrop)}% at once, and goes up one step or by up to ${pc(D.maxUp.withinSession)}%, on a new exercise by up to ${pc(D.maxUp.newExercise)}%.`, of: 'model.planTolerance model.underRange model.maxDrop maxUp.withinSession maxUp.newExercise', from: ['helms18', 'grgic20', 'mann10', 'willardson12'] },
      { how: 'design', say: 'The first weight of a new exercise is always a guess.', app: (D) => `The app takes your closest similar lift and goes ${less(D.firstTime.factor)} lighter, much lighter still for lifts that never get as heavy, such as a hack squat next to a leg press. It asks for ${D.firstTime.repsUp} reps more than the bottom of your range. Set 1 and your reps left correct it right away.`, of: 'firstTime.factor firstTime.repsUp', from: ['helms16', 'helms18'] },
      { how: 'design', say: 'Holds like planks grow by time instead of weight. How fast is our pick.', app: (D) => `About ${D.hold.step} seconds more for every set that went the distance, until you are at ${D.hold.most} times the top of your range. After that a harder version does more. A new one starts at ${pc(D.hold.first)}% of your longest hold for the same muscles.`, of: 'hold', from: ['acsm09'] },
      { how: 'design', say: 'The smallest step depends on the gym, not on science. Tiny steps work as well as normal ones.', app: (D, p) => `Usual steps: ${D.increments.barbell[p.units]} ${p.units} on a barbell, ${D.increments.dumbbell[p.units]} on dumbbells, ${D.increments.cable[p.units]} on cables, ${D.increments.machine[p.units]} on machines. Without small plates a bar goes up by two of the smallest you have. If you log finer weights the app learns them, and Settings has your own.`, of: 'increments bar plates units', from: ['hostler01'] },
      { how: 'fair', say: 'Does this beat a fixed plan? Not clearly: six studies together found no sure difference in strength.', app: 'The point is fewer sets that are too heavy or too light. It is not magic.', from: ['hickmott22', 'graham21', 'larsen21'] },
    ] },
    { title: 'Sets a week', group: 'Your workouts', sum: (D, p) => `Goal: ${to(p.goal)} hard sets for each muscle`, items: [
      { how: 'strong', say: 'More sets build more muscle, but every extra set adds less. About 4 a week already work, 5 to 10 give the most for each set, and 10 or more is the current advice for size.', app: (D, p) => `Your goal is ${to(p.goal)} sets for each muscle in 7 days. The bodies on Progress and in your plan are coloured by it.`, from: ['pelland25', 'acsm26', 'schoenfeld17v'] },
      { how: 'design', say: 'The exact goal for each level is our pick inside what the studies cover.', app: (D) => `New lifters ${to(D.weeklySetsTarget.beginner)}, the app decides ${to(D.weeklySetsTarget.adaptive)}, up to 2 years ${to(D.weeklySetsTarget.intermediate)}, over 2 years ${to(D.weeklySetsTarget.advanced)}.`, of: 'weeklySetsTarget', from: ['pelland25', 'bazvalle22', 'acsm26'] },
      { how: 'fair', say: 'Above 20 to 25 sets there are few studies, and they disagree.', app: (D) => `Your plan tells you when a muscle gets more than ${D.weeklySetsCeiling}.`, of: 'weeklySetsCeiling', from: ['bazvalle22', 'aube22'] },
      { how: 'weak', say: 'Piling on sets is not clearly better. Adding 30 or 60% built no extra muscle in one study. Adding a few at a time gave a little more strength or size in two others.', app: 'After the first two weeks of a new lifter, the app never adds sets on its own. You change them in your plan.', from: ['barsuhn25', 'enes24', 'scarpelli22'] },
      { how: 'fair', say: 'A muscle that only helps gets less out of a set.', app: 'It counts half. Three sets of lat pulldown are 3 for the back and 1.5 for the biceps. A muscle that does much of the work, like the triceps in a bench press, counts in full.', from: ['pelland25'] },
      { how: 'weak', say: 'In one workout, more than about 11 sets for the same muscle seem to add nothing.', app: (D) => `A new plan stops adding exercises for a muscle at ${D.sessionSetsCeiling - 1} sets a workout.`, of: 'sessionSetsCeiling', from: ['remmert25'] },
      { how: 'design', say: 'Two or three hard sets of an exercise do most of the work.', app: (D) => `${D.sets.adaptive.normal} sets for each exercise. New lifters start with ${D.sets.beginner.start} for two weeks. Over 2 years of lifting: ${D.sets.advanced.normal}.`, of: 'sets', from: ['acsm26', 'iversen21'] },
    ] },
    { title: 'What to train next', group: 'Your workouts', sum: 'The day that fills your biggest gaps', items: [
      { how: 'strong', say: 'Train each muscle about twice a week. If the weekly sets are the same, more days change little.', app: 'Every plan here reaches the big muscles about twice a week when you do all its days.', from: ['schoenfeld16f', 'schoenfeld19f', 'grgic18f'] },
      { how: 'fair', say: 'After hard sets a muscle is back to normal in about 48 hours. Going until nothing is left makes it take longer.', app: (D) => `Muscles trained less than ${D.need.restDays} days ago count as recovering.`, of: 'need.restDays', from: ['refalo23r', 'moran17'] },
      { how: 'fair', say: 'Two days in a row are not harmful though: after 12 weeks the results were the same.', app: 'So this is advice. You can always pick another day on Today.', from: ['yang18'] },
      { how: 'design', say: 'Nobody has tested which order is best, so the app looks at what your body missed.', app: (D) => `A muscle scores more the fewer sets it had in 7 days and the longer it waited: full after ${D.need.fullDays} days, up to ${D.need.max} times that if it waits longer. From ${pc(D.need.due)}% on Today calls it due. The plan day with the highest score comes first, and workouts you put together yourself count too.`, of: 'need.fullDays need.max need.due', from: ['pelland25', 'schoenfeld16f'] },
      { how: 'fair', say: 'Taking turns between a few exercises for a muscle works as well as always doing the same one, and may reach more parts of it. A new random mix every time may hold you back.', app: 'When it is too early for an exercise, another one takes its place, one you know if there is one.', from: ['kassiano22', 'fonseca14', 'bazvalle19'] },
      { how: 'design', say: 'No study says how many days to wait before you repeat an exercise.', app: (D) => `One from the last ${D.habits.soon} days waits until its turn in the plan. When its muscle gets enough without it, it is left out; otherwise another one comes in, at most ${D.habits.fresh} big and ${D.habits.fresh} small ones you have never done, and when there is none it stays. A day keeps at least ${D.habits.least} exercises, abs only rest for a day, and you can put everything back on Today.`, of: 'habits.soon habits.gap habits.least habits.fresh', from: ['pelland25', 'refalo23r'] },
      { how: 'design', say: 'A plan only works if you do all its days. Full body and split plans give the same result at equal sets.', app: (D) => `When you train ${D.misfit.days} days a week less than planned, the app offers a smaller plan, but not right after ${D.misfit.breakDays / 7} weeks off. Your weekly goal follows your last 4 weeks, and 2 workouts keep a streak going.`, of: 'misfit', from: ['ramoscampo24', 'acsm26'] },
    ] },
    { title: 'Weight and reps', group: 'Your workouts', sum: (D, p) => `${to(p.big)} reps on big lifts, ${to(p.small)} on small ones`, items: [
      { how: 'strong', say: 'Light and heavy weights build about the same muscle when the set ends close to your limit. For pure strength, heavy wins.', app: (D, p) => `Your goal: ${to(p.big)} reps on big lifts, ${to(p.small)} on small ones.`, from: ['schoenfeld17l', 'lopez21', 'currier23'] },
      { how: 'design', say: 'The exact ranges are practical: heavy enough to be quick, light enough to stay clean.', app: (D) => `Muscle ${to(D.goals.hypertrophy.compound)} and ${to(D.goals.hypertrophy.isolation)}, strength ${to(D.goals.strength.compound)} and ${to(D.goals.strength.isolation)}, fitness and fat loss ${to(D.goals.general.compound)} and ${to(D.goals.general.isolation)}. Some exercises have their own, and you can change it on the exercise.`, of: 'goals', from: ['currier23', 'acsm26'] },
      { how: 'strong', say: 'Machines and free weights build muscle equally well. In two small studies push-ups kept up with the bench press.', app: 'Swap any exercise for one you like.', from: ['haugen23', 'heidel22', 'kotarsky18', 'kikuchi17'] },
    ] },
    { title: 'How hard a set should be', group: 'Your workouts', sum: (D, p) => `Stop with ${p.leftBig} left on big lifts, ${p.leftSmall} on small ones`, items: [
      { how: 'fair', say: 'Stopping 1 to 3 reps early builds nearly as much muscle as going until nothing is left, and you recover faster.', app: (D) => `Big lifts stop with ${range(D, 'hypertrophy').rirCompound} left and small ones with ${range(D, 'hypertrophy').rirIsolation}. With the strength goal it is ${D.goals.strength.rirCompound} and ${D.goals.strength.rirIsolation}.`, from: ['refalo23', 'robinson24', 'refalo24', 'grgic22'] },
      { how: 'strong', say: 'Most people have about one rep more than they think. The guess gets worse the more reps are left.', app: (D) => `"5+" counts as 7, and new lifters keep ${D.beginnerRirBonus} more in reserve.`, of: 'beginnerRirBonus', from: ['halperin22', 'zourdos21', 'steele17', 'helms16', 'zourdos16'] },
      { how: 'design', say: 'What if you do not say how many were left?', app: (D) => `Then the app assumes ${D.model.unknownRir}. Workouts logged from memory work the same way.`, of: 'model.unknownRir', from: ['halperin22'] },
    ] },
    { title: 'After a break', group: 'Rest and recovery', sum: (D) => `Nothing changes for ${D.layoff.hold / 7} weeks`, items: [
      { how: 'fair', say: 'Up to 3 weeks off cost little or no strength.', app: (D) => `Nothing changes for ${D.layoff.hold} days. In week ${D.layoff.steps[0][0] / 7} you repeat your last workout before anything goes up.`, of: 'layoff.hold', from: ['mcmaster13', 'ogasawara11', 'hwang17', 'nuckols22'] },
      { how: 'fair', say: 'After that it fades slowly and comes back fast. Young adults lost about 5% on the leg press in 10 weeks, rugby and football players 14.5% in about 7.', app: 'It counts from the last time you trained the muscle, not the exercise.', from: ['rantila25', 'mcmaster13', 'halonen24', 'bosquet13'] },
      { how: 'design', say: 'How much lighter to start is our pick between those results.', app: (D) => { const s = D.layoff.steps; return `After ${s[0][0] / 7} weeks ${less(s[1][1])} lighter, after ${s[1][0] / 7} weeks ${less(s[2][1])}, after ${s[2][0] / 7} weeks ${less(s[3][1])}, each with one set fewer. Set 1 then shows where you really are.`; }, of: 'layoff.steps', from: ['mcmaster13', 'rantila25', 'nuckols22'] },
    ] },
    { title: 'Easy weeks', group: 'Rest and recovery', sum: (D, p) => (p.level === 'adaptive' ? `Only when ${D.adaptive.stallExercisesForDeload} exercises are stuck` : `Every ${D.deloadEveryWeeks} weeks`), items: [
      { how: 'weak', say: 'Most lifters take an easier week every 4 to 8 weeks. It is meant to clear tiredness, but in two trials it built no extra muscle.', app: (D) => `Half the sets, ${less(D.deloadLoadFactor)} lighter, ${D.deloadRir} reps left, same exercises, for ${D.deloadDays} days. You start and stop it in your plan.`, of: 'deloadSetFactor deloadLoadFactor deloadRir deloadDays', from: ['bell23', 'rogerson24', 'coleman24', 'pancar26'] },
      { how: 'design', say: 'There is no proven moment for it.', app: (D) => `If the app decides: when ${D.adaptive.stallExercisesForDeload} exercises got stuck within ${D.adaptive.lookbackDays} days. The other levels: every ${D.deloadEveryWeeks} weeks, but not in the first ${D.beginnerNoDeloadWeeks} weeks of a new lifter.`, of: 'adaptive deloadEveryWeeks beginnerNoDeloadWeeks', from: ['bell23', 'rogerson24'] },
      { how: 'design', say: 'Your max moves by about 4% from day to day, so one flat workout means nothing.', app: (D) => `"Stuck" means ${D.stallSessions} workouts in a row without more weight, reps or strength, over at least ${D.stallDays[0]} days.`, of: 'stallSessions stallDays', from: ['grgic20'] },
      { how: 'weak', say: 'A whole week without training is no better. It cost some leg strength.', app: 'So an easy week keeps you lifting.', from: ['coleman24'] },
    ] },
    { title: 'Rest between sets', group: 'Rest and recovery', sum: (D) => `${clock(D.rest.compound)} on big lifts, ${clock(D.rest.isolation)} on small ones`, items: [
      { how: 'strong', say: 'Two to three minutes keep your strength up on big lifts. For small ones, more than about 90 seconds adds little.', app: (D) => `${clock(D.rest.compoundHeavy)} after heavy sets of 6 or fewer, ${clock(D.rest.compound)} after other big lifts, ${clock(D.rest.isolation)} after small ones. Settings has your own times.`, of: 'rest', from: ['schoenfeld16r', 'grgic18r', 'singer24', 'senna09'] },
    ] },
    { title: 'Warming up', group: 'Rest and recovery', sum: 'A few lighter sets before the first big lift', items: [
      { how: 'fair', say: 'Warming up helped in about 8 of 10 tests.', app: (D) => { const m = D.warmupModerate; return `With warm-up sets on: ${m[0][1]} reps at ${pc(m[0][0])}% of your weight, then ${m[1][1]} at ${pc(m[1][0])}%, before the first big lift. Very heavy sets get one more step, later lifts a single one.`; }, of: 'warmupHeavy warmupModerate warmupLight', from: ['fradkin10', 'abad11'] },
      { how: 'strong', say: 'Holding a stretch for more than a minute before lifting costs about 5% of your strength.', app: 'Move instead, or do lighter sets.', from: ['simic13', 'behm16'] },
    ] },
    { title: 'Bad sleep and sore muscles', group: 'Rest and recovery', sum: (D) => `Run down: ${less(D.sleepLoadFactor)} lighter`, items: [
      { how: 'fair', say: 'Too little sleep costs about 8% performance on average. In lifting it shows mostly after several short nights, and on big lifts.', app: (D) => `"Run down" on Today takes ${less(D.sleepLoadFactor)} off, or a rep when the weights cannot go down that little.`, of: 'sleepLoadFactor', from: ['craven22', 'knowles18'] },
      { how: 'fair', say: 'Very sore muscles are weaker and move less. Go easier for a day or two, or train something else.', app: (D) => `On a very sore day do one set fewer and go ${less(D.soreLoadFactor)} lighter, or pick another workout on Today. Sleep, soreness and sport together never take off more than 15%.`, of: 'soreLoadFactor', from: ['cheung03'] },
      { how: 'weak', say: 'Changing the number of sets by how fresh you feel built no extra muscle in a 10-week study.', app: 'Feeling lazy changes nothing. Warm up first, then decide.', from: ['bartolomei24', 'greig20'] },
    ] },
    { title: 'How a plan is built', group: 'Plan, cardio and food', sum: 'By the days and the time you have', items: [
      { how: 'strong', say: 'Full body or split makes no difference when the weekly sets are equal.', app: 'Up to 3 days: full body. 4 days: upper and lower. 5 days: upper, lower, push, pull, legs. 6 days: push, pull, legs, twice.', from: ['ramoscampo24', 'schoenfeld19f'] },
      { how: 'weak', say: 'Lifters who picked their own exercises gained at least as much as those with a fixed list, and changing them kept motivation up. Both studies were small.', app: (D) => `The plan follows you. An exercise you take out more often than you do it is dropped. One you did in ${D.habits.usual} workouts within ${D.habits.days / 7} weeks takes the place of a new one for the same muscle. After ${D.habits.shy} big barbell lifts you did not want, the app brings no other one by itself.`, of: 'habits.usual habits.days habits.shy', from: ['rauch20', 'bazvalle19'] },
      { how: 'strong', say: 'You get strongest in what you do first.', app: 'Big lifts come first, small ones after them.', from: ['nunes21', 'acsm26'] },
      { how: 'strong', say: 'Short on time? One or two hard sets of a squat, a push and a pull still keep and even build strength.', app: 'Pick fewer minutes on Today and the big lifts stay.', from: ['iversen21', 'androulakis20'] },
    ] },
    { title: 'Cardio', group: 'Plan, cardio and food', sum: (D) => `${D.cardioWeeklyMinutes} minutes a week, hard ones count double`, items: [
      { how: 'strong', say: 'Aim for 150 to 300 moderate minutes a week, or half that if it is hard. Every bit counts, however short.', app: (D) => `The bar on Today fills up at ${D.cardioWeeklyMinutes}.`, of: 'cardioWeeklyMinutes', from: ['who20', 'usguide'] },
      { how: 'strong', say: 'Moderate means you can talk but not sing. Hard means only a few words at a time.', app: 'Your heart rate zones come from 208 minus 0.7 times your age, give or take 10 beats, and your resting heart rate if you add it.', from: ['bishop25', 'tanaka01', 'swain97', 'reed14'] },
      { how: 'strong', say: 'Normal amounts of cardio do not cost muscle or strength.', app: 'Lift first when both are on the same day.', from: ['schumann22', 'eddens18'] },
      { how: 'weak', say: 'Walking up a 12% slope at about 5 km/h burned 10 kcal a minute in a small study. Running burned 13, but you land with about twice the force.', app: 'So a plan to lean up ends with an incline walk: it burns a lot with little impact.', from: ['wong25', 'nilsson89'] },
      { how: 'fair', say: 'Calories are estimates, 10 to 15% off either way.', app: 'They come from your speed and slope, or a measured average for the machine, and your body weight.', from: ['acsmbook', 'herrmann24'] },
      { how: 'fair', say: 'Four times 4 minutes hard with 3 minutes easy between raised fitness by 7% in 8 weeks. Short intervals of a minute work too.', from: ['helgerud07', 'little10', 'wen19'] },
      { how: 'weak', say: 'The famous 10% rule did not prevent injuries in a trial. New runners who added more than 30% in two weeks seemed to get more knee and shin trouble.', app: 'Change one thing a week: first time, then slope, then speed.', from: ['buist08', 'nielsen14'] },
      { how: 'fair', say: 'Five easy minutes before you run help. Cooling down feels nice but does little for recovery.', from: ['garber11', 'vanhooren18'] },
    ] },
    { title: 'Sport', group: 'Plan, cardio and food', sum: 'Counts as cardio and eases the next workout', items: [
      { how: 'strong', say: 'A game counts toward your weekly cardio like a run does.', app: 'Hard sports such as soccer count double.', from: ['who20', 'bishop25'] },
      { how: 'fair', say: 'Calories come from a measured average for the sport. Real games differ a lot.', app: 'Take the number as 10 to 15% off either way, or more.', from: ['compendium', 'herrmann24'] },
      { how: 'fair', say: 'A full soccer match leaves the hamstrings weaker and sore for about 72 hours.', app: 'The app expects tired legs for 72 hours after a match and 48 after a casual game.', from: ['silva18', 'nedelec12'] },
      { how: 'weak', say: 'Badminton and tennis wear off sooner, mostly within a day or two.', app: 'The app expects 12 to 48 hours, depending on the kind of game.', from: ['lin23', 'gallo17', 'tendero24'] },
      { how: 'design', say: 'Which muscles a sport tires, and how much, is an estimate from how it is played.', app: (D) => `A long or hard game takes ${less(D.sleepLoadFactor)} off the tired muscles next time, or a rep when the weights cannot go down that little. Leg exercises then rest on other days, and Today picks another day before a leg day. A light one is only a note.`, of: 'sportFatigue', from: ['phomsoupha15', 'fernandez06', 'silva18'] },
    ] },
    { title: 'Food', group: 'Plan, cardio and food', sum: 'Protein every day matters more than the timing', items: [
      { how: 'strong', say: 'About 1.6 g of protein for each kg of body weight a day is enough for most people. Above 2.2 g nothing more has been shown.', app: (D, p) => (p.kg ? `At your weight that is about ${Math.round(p.kg * 1.6)} to ${Math.round(p.kg * 2.2)} g a day.` : ''), from: ['morton18', 'nunes22'] },
      { how: 'strong', say: 'When you eat it matters far less than how much you eat in a day.', from: ['schoenfeld13', 'wirth20'] },
    ] },
  ];

  const myths = [
    ['Knees must never pass the toes', 'They may. Holding them back took a little load off the knees and put about ten times more on the hips and lower back.', ['fry03']],
    ['Deep squats ruin your knees', 'With clean form they do not raise the risk for the knee.', ['hartmann13']],
    ['You have to confuse the muscle', 'Changing exercises at random built the same muscle as keeping them. It was only more fun.', ['bazvalle19']],
    ['Every set must go until nothing is left', 'It builds hardly any more muscle and makes you more tired and sore.', ['refalo23', 'refalo22']],
    ['Light weights tone, heavy weights bulk', 'From light to heavy the muscle grows about the same if you work equally hard.', ['schoenfeld17l', 'lopez21']],
    ['Stretch before lifting to stay safe', 'Long stretches cost about 5% strength and do not clearly prevent injuries.', ['simic13', 'behm16']],
    ['Crunches burn belly fat', 'Twelve weeks of training one leg burned fat on the belly and arms, not on that leg. You cannot pick the place.', ['ramirez13']],
    ['Slow reps build more', 'Anything from half a second to 8 seconds a rep works the same. Very slow is worse.', ['schoenfeld15']],
    ['Eat protein within 30 minutes', 'The whole day counts. The half hour after training does not.', ['schoenfeld13', 'wirth20']],
    ['No soreness, no growth', 'Muscles grew just as much without it.', ['flann11']],
    ['Cardio kills your gains', 'It does not. Only jumping and sprinting power suffers a little when both are in one session.', ['schumann22']],
    ['Machines are useless', 'They build the same muscle. You only get strongest in the movement you train.', ['haugen23']],
    ['Easy weeks make you grow', 'Two trials found no extra growth. Lifters use them to feel fresher.', ['coleman24', 'pancar26']],
    ['Lifting is dangerous', 'Bodybuilding-style training causes about 0.2 to 1 injuries in 1000 hours, fewer than team sports. Strongman events cause more.', ['keogh17']],
  ].map(([myth, truth, from]) => ({ myth, truth, from }));

  const link = (key) => `<a href="${SOURCES[key][1]}" target="_blank" rel="noopener">${SOURCES[key][0]}</a>`;
  const safety = `<h3>Stop and get medical help</h3><p>if you feel pain or pressure in the chest, neck, jaw or arm, cannot catch your breath at rest or with light effort, get dizzy or faint, feel your heart race or skip, or are unusually tired from everyday things. ${link('riebe15')}</p>
    <h3>Breathing</h3><p>Breathe out on the hard part and in on the way back. A short hold on very heavy reps is normal, but do not hold it for whole sets. Stay lighter if you have high blood pressure, heart disease, a hernia or an eye condition. ${link('hackett13')}</p>
    <h3>Before you start or train much harder</h3><p>Answer these seven questions (PAR-Q+ 2024). If any answer is yes, or you are over 45 and not used to hard exercise, talk to a doctor first.</p>
    <ol>
      <li>Has your doctor ever said that you have a heart condition OR high blood pressure?</li>
      <li>Do you feel pain in your chest at rest, during your daily activities of living, OR when you do physical activity?</li>
      <li>Do you lose balance because of dizziness OR have you lost consciousness in the last 12 months? Please answer NO if your dizziness was associated with over-breathing (including during vigorous exercise).</li>
      <li>Have you ever been diagnosed with another chronic medical condition (other than heart disease or high blood pressure)?</li>
      <li>Are you currently taking prescribed medications for a chronic medical condition?</li>
      <li>Do you currently have (or have had within the past 12 months) a bone, joint, or soft tissue (muscle, ligament, or tendon) problem that could be made worse by becoming more physically active? Please answer NO if you had a problem in the past, but it does not limit your current ability to be physically active.</li>
      <li>Has your doctor ever said that you should only do medically supervised physical activity?</li>
    </ol>
    <p>PAR-Q+ questions reproduced unaltered, for personal non-commercial use, with credit to the PAR-Q+ Collaboration (Warburton, Jamnik, Bredin and Gledhill). Full form: <a href="https://eparmedx.com" target="_blank" rel="noopener">eparmedx.com</a></p>`;
  const disclaimer = 'This app gives general fitness information. Heart rate zones, calories and estimated maxes can be off by 10% or more for one person. It is not medical advice and does not replace a doctor or trainer. You use it at your own risk.';

  const tips = (does, donts) => `<h3>Do</h3><ul class="cues">${does.map((t) => `<li>${t}</li>`).join('')}</ul><h3>Avoid</h3><ul class="mistakes">${donts.map((t) => `<li>${t}</li>`).join('')}</ul>`;
  const guides = [
    { title: 'Barbell', html: `<p>The tool you can load the most. The bar alone weighs 45 lb (20 kg), and the same plates go on both sides. The app shows which plates under the weight.</p>${tips(['Set the hooks so you lift the bar off by standing up, and the safety bars just below your lowest point on squats and bench.', 'Use collars. A sliding plate throws you off balance.', 'Breathe into your belly and tighten your middle before every rep.', 'Do a few lighter sets before the first heavy one.'], ['Heavy bench press without safety bars or a spotter.', 'Letting the bar drift forward of the middle of your foot on squats and deadlifts.', 'Rounding your lower back to lift more. Take weight off instead.', 'Rushing the walk out of the rack. Two small steps, stand still, then lift.'])}` },
    { title: 'Dumbbells', html: `<p>Each side works alone and your joints pick their own path. They build muscle as well as a barbell.</p>${tips(['Kick them up with your knees to start a press, and let them down to the sides at the end, never onto your chest.', 'Log the weight of one dumbbell.', 'Take 2 to 3 seconds on the way down.', 'If the next pair is a big jump, the app asks for more reps first.'], ['Swinging raises or curls with your body. Lighter and clean beats heavy and messy.', 'Bending your wrists under the weight. Keep them straight over your forearm.', 'Taking a heavier pair because someone next to you did.'])}` },
    { title: 'Machines and cables', html: `<p>The path is fixed, so you can work close to your limit safely. They build as much muscle as free weights.</p>${tips(['Set the seat so the turning point of the machine lines up with your joint. Write the setting in the note of the exercise.', 'Use the full way and stop briefly where the muscle is stretched.', 'Small moves can go closer to your limit: stop with about 1 rep left.', 'Move the pin one step when the app says so.'], ['Letting the stack slam. Slow it down.', 'Rocking your upper body on rows and pulldowns.', 'Lifting your hips off the leg press seat at the bottom.'])}` },
    { title: 'Body weight', html: `<p>Push-ups, pull-ups, dips and rows build muscle like weights when they are hard enough. First pick a harder version, then add weight.</p><h3>Push-ups, easy to hard</h3><p>Wall, hands on a bench, knees, full, feet on a bench, hands on blocks, with weight. Move on when every set reaches the top of the rep range.</p><h3>Pull-ups, easy to hard</h3><p>Hang for 20 to 30 seconds, pull only your shoulders down, rows under a bar, with help, slow 3 to 5 seconds down, full, with weight.</p>${tips(['Keep a straight line from head to heels.', 'Go all the way: chest to the floor, chin over the bar.', 'Log added weight from a belt or vest. Leave it at 0 without.'], ['Pointing your elbows straight out on push-ups. About 45 degrees is kinder to the shoulders.', 'Swinging on pull-ups.'])}` },
    { title: 'Treadmill and cardio', html: `<p>Aim for 150 to 300 moderate minutes a week, or half that if it is hard. The app sorts every session by speed and slope and counts hard minutes double.</p><h3>How hard is it?</h3><ul class="cues"><li><b>Moderate:</b> you can talk but not sing, 64 to 76% of your highest heart rate.</li><li><b>Hard:</b> a few words at a time, 77 to 95%.</li></ul><h3>Sessions that work</h3><ul class="cues"><li><b>Incline walk:</b> 4.5 to 5.5 km/h at 8 to 12%. Do not hold the rails, it takes most of the work away.</li><li><b>Easy run:</b> 20 to 40 minutes while you can still talk.</li><li><b>Short intervals:</b> walk 5 minutes, then 6 to 10 times 1 minute hard and 75 to 90 seconds easy, once or twice a week.</li><li><b>Long intervals:</b> warm up 10 minutes, then 4 times 4 minutes hard with 3 minutes easy between.</li></ul>${tips(['Lift first when both are on the same day, or keep 3 hours between.', 'Change one thing a week: first time, then slope, then speed.', 'Warm up 5 minutes before running.'], ['Adding more than 20 to 30% in a week.', 'Intervals without asking a doctor if one of the safety questions is a yes.'])}` },
    { title: 'When to stop', html: '<p>Stop and get medical help for pain or pressure in the chest, neck, jaw or arm, breath you cannot catch, dizziness or fainting, a racing or skipping heart, or unusual tiredness from everyday things.</p><p>If something hurts, sharp, in a joint, or worse with every set, stop that exercise and swap it. See a professional if it stays. Being sore a day or two later is normal. Pain while you lift is not.</p><p>All questions to ask before you start are under More, Why these numbers, Safety.</p>' },
  ];

  window.EVIDENCE = { how: { strong: 'Strong', fair: 'Fair', weak: 'Weak', design: 'Design choice' }, sources: SOURCES, sections, myths, safety, disclaimer, guides };
})();
