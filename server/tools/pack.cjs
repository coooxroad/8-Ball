/* Makes src/gen/engine.js from the game's own files, so the server plays shots on exactly the code the app plays them on.
   The files are plain scripts (their node-export lines are dropped, as web/build.sh does); this wraps them in a module. */
const fs = require('fs'), path = require('path');
const W = path.join(__dirname, '..', '..', 'web'), OUT = path.join(__dirname, '..', 'src', 'gen');
const files = [...fs.readdirSync(path.join(W, 'content')).sort().map(f => 'content/' + f), 'tables.js', 'economy.js', 'physics.js', 'game.js', 'puzzles.js', 'highlights.js', 'drills.js'];
let src = '/* Made by server/tools/pack.js from web/ - do not edit. */\n';
for (const f of files) src += `// ---- web/${f}\n` + fs.readFileSync(path.join(W, f), 'utf8').split('\n').filter(l => !l.startsWith('if (typeof module')).join('\n') + '\n';
// the puzzles' answers (web/tools/puzzles/answers.json): only here and in the node tools, never in the app (web/puzzles.js)
src += '// ---- web/tools/puzzles/answers.json\nconst PUZZLE_ANSWERS = ' + JSON.stringify(JSON.parse(fs.readFileSync(path.join(W, 'tools/puzzles/answers.json'), 'utf8'))) + ';\n';
// the computer player (web/ai/, the body of one function as web/build.sh makes it): for the tests' recorded matches, and
// later for checking a person-like opponent's shots
src += '// ---- web/ai/\nfunction createAI(g) {\n' + fs.readdirSync(path.join(W, 'ai')).sort().map(f => fs.readFileSync(path.join(W, 'ai', f), 'utf8')).join('\n') + '}\n';
src += 'export { RARITY, STAT_MAX, STAT_SUM, POWER_MAX, CLOTHS, CUES, TRAITS, spinMaxOf, BALLSKINS, TRAILS, CARD_BGS, TITLES, TABLES, CAROM, physicsFor, TABLE_SHAPES, ECONOMY, caseRoll, breakCost, breakAdd, SOON_MODES, soonFor, RANKED_RULES, RANKED_TIERS, FAMILIES, familyOf, rankedRules, tierOf, inviteRules, matchCoins, rankedCoins, shareOf, streakBonus, jackpotOf, divisionOf, DIV_NAMES, upCost, upStat, upRoom, UP_STATS, upOrder, upAt, upNext, shotKinds, BONUS_NAMES, storyNew, storyShot, bonusOf, ACH_PAY, ACHIEVEMENTS, QUESTS, QUEST_ALL, questDay, questWeek, questNext, questsFor, questById, tourPayout, priceOf, damaAfter, rdNow, createPhysics, PHYS_V, createGame, seededRandom, ARCADE, createAI, createPuzzles, createHighlights, createDrills };\n';
fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'engine.js'), src);
console.log('engine packed:', files.length, 'files,', src.length, 'bytes');
