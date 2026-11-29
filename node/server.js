var Place = "server";
var is_pvp = false;
var server = {
	started: false,
	live: false,
	shutdown: false, // shutdown start
	stopped: false, // shutdown end
	s: {},
};
var keys = require("./../secretsandconfig/keys");
var options = require("./../secretsandconfig/options");
var localization = require("../languages"),
	phrase = localization.phrase,
	phrase_html = localization.phrase_html;
var server_key = process.argv[process.argv.length - 1];
var server_def = options.servers[server_key];
if (!server_def) throw new Error("Unknown server: " + server_key);
if (server_def.inactive) throw new Error("Inactive server: " + server_key);
var region = server_def.region;
var server_name = server_def.name;
var Dev = options.Dev;
var Local = options.Local;
var Prod = options.Prod;
var Staging = options.Staging;
const express = require("express");
var fs = require("fs");
var app = express(),
	http_server = require("http").createServer(app);
app.set("trust proxy", true);
app.use(express.urlencoded({ extended: true }));
app.get("/", (req, res) => {
	res.send("Hello World!");
});
//var io=require('socket.io')(app,{pingInterval:2400,pingTimeout:6000});
const SocketIOServer = require("socket.io").Server;
const msgpack_parser = require("./msgpack_parser");
const json_parser = require("./json_parser");
const { RawFrame } = json_parser;
const { DueQueue } = require("./logic/due_queue");
const discord_relay = require("./logic/discord")({
	token: keys.discord_token,
	chatChannel: options.discord_chat_channel === undefined ? "1546291317196324965" : options.discord_chat_channel,
	realm: region + " " + server_name,
	enabled: !Dev,
});
const anniversary_rules = require("./logic/anniversary_event");
const event_schedule_rules = require("./logic/event_schedule");
const market_patron_rules = require("./logic/market_patron")((a, b) => simple_distance(a, b));
const monster_hunt_rules = require("./logic/monster_hunts");
const server_information = require("./logic/server_information")("SR_" + region + server_name);
var socket_cors = {
	origin: "*",
	methods: "GET,HEAD,PUT,PATCH,POST,DELETE",
	// credentials: true,
};
var json_socket_parser = json_parser.createParser();
// #performance spree [01/10/26]: no permessage-deflate - it halved egress but cost ~20% of the game server's CPU (zlib per socket)
// and turned off socket.io's broadcast fast path (one pre-encoded frame for every recipient) - bandwidth is free, the shared host's CPU isn't
// each engine.io socket also flushes once per tick: the packets it gets in one synchronous run leave as one write instead of one write each
// fewer syscalls and TCP packets for nginx to proxy - both together: CPU -18..22%, instance loop -7..14% on a replay of EU I's population
function coalesce_socket_writes(socket_server) {
	socket_server.engine.on("connection", function (conn) {
		var flush = conn.flush,
			queued = false;
		function run() {
			queued = false;
			var raw = conn.transport && conn.transport.socket && conn.transport.socket._socket; // ws keeps its net.Socket here, polling has none
			if (raw) raw.cork();
			try {
				flush.call(conn);
			} finally {
				if (raw) raw.uncork();
			}
		}
		conn.flush = function () {
			if (queued) return;
			queued = true;
			process.nextTick(run);
		};
	});
}
var io = new SocketIOServer(http_server, {
	path: server_def.path,
	pingInterval: 4000,
	pingTimeout: 12000,
	cors: socket_cors,
	parser: json_socket_parser, // node/json_parser.js - pre-built entity frames skip socket.io's per-recipient JSON.stringify
}); // default is 25000 to 60000
var msgpack_path = server_def.msgpack_path;
if (!msgpack_path) throw new Error("Missing msgpack_path for server " + server_key);
var msgpack_io = new SocketIOServer(http_server, {
	path: msgpack_path,
	transports: ["websocket"],
	maxHttpBufferSize: 64 * 1024,
	pingInterval: 4000,
	pingTimeout: 12000,
	cors: socket_cors,
	parser: msgpack_parser.createParser({ maxPacketBytes: 64 * 1024 }),
});
var game_ios = [io, msgpack_io];
game_ios.forEach(coalesce_socket_writes);
var url = require("url");
const path = require("node:path");
var { Worker, SHARE_ENV } = require("worker_threads");
var workers = [];
var wlast = 0;
// MongoDB connection
MongoClient = require("mongodb").MongoClient;
client = new MongoClient(keys.mongodb_uri, keys.mongodb_config);
client.connect();
db = client.db(keys.mongodb_name);
eval("" + fs.readFileSync(path.resolve(__dirname, "../common/mongodb_functions.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "../common/js/common_functions.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "../js/old_common_functions.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "../docs/directory.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "../adventure_functions.js")));
// server_eval_direct: alias for server_eval (used by inline replacements of appengine_call)
var server_eval_direct = server_eval;
eval("" + fs.readFileSync(path.resolve(__dirname, "../models.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "server_functions.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/market_patron_runtime.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/encouragement.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/cavalry.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/character_sessions.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/mail.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/observer_broadcast.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/chat.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/generated_maps.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/instance_pause.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/cave_of_many_dreams.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/witch_cipher.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/halloween_events.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/season_end.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/tavern.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/tavern_wheel.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/tavern_slots.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/tavern_poker.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "logic/tavern_dealer.js")));
eval("" + fs.readFileSync(path.resolve(__dirname, "../version.js")));
var precomputed_bfs_path = path.resolve(__dirname, "precomputed_map_data.js");
if (fs.existsSync(precomputed_bfs_path)) eval("" + fs.readFileSync(precomputed_bfs_path));
var base_url = options.base_url;
var Server; // global Server MongoDB document
var server_id = "1";
var server_auth = require("crypto").randomBytes(32).toString("hex");
var players = {};
var dc_players = {};
var sockets = {};
var observers = {};
var total_monsters = 0;
var max_players = 200;
var chests = {};
var projectiles = {};
// #performance spree [26/09/26]: projectiles in due order (node/logic/due_queue.js) - projectiles_loop used to walk every projectile in flight 143x/s
// every push also wakes an idling projectiles_tick, so no creation path can forget to
var projectiles_due = new DueQueue(function () {
	arm_projectiles_tick(PROJECTILE_TICK_MS);
});
// loop cadences - not balance, just how often the server wakes up, so they live here rather than in B [26/09/26]
var PROJECTILE_TICK_MS = 7; // projectiles + respawns while anything is in flight (the original cadence)
var PROJECTILE_IDLE_MS = 50; // the same tick with nothing in flight - respawns are seconds long, 50ms is invisible
var IDLE_LOOP_MS = 250; // game_loop while server.s is empty
var NPC_SEEK_MS = 200; // how often a seeking NPC re-picks who to follow
var name_to_id = {};
var id_to_id = {};
var invitations = {};
var challenges = {};
var magiportations = {};
var requests = {};
var parties = {};
var frequests = {};
var trequests = {};
var total_moves = 1;
var total_players = 0;
var unique_players = 0;
var observer_map = "winterland";
var observer_x = 0;
var observer_y = 0;
var merchant_map = "main";
var merchant_y = -50;
var merchant_x = 0;
var total_merchants = 0;
var csold = [];
var cfound = []; // cache of S.sold + S.found
var monster_c = {}; // monster counts
var monster_respawns = []; // [target,remaining_ms,last_tick] so they can be hastened [20/12/25]
var pwns = [];
var pend = 0;
var tavern = {};
var dbase = { h: 8, v: 7, vn: 2 }; // default-base
var G = {};
const monster_abilities = require("./logic/monster_abilities")({
	get_game: () => G,
	get_player,
	distance,
	is_disabled,
	is_invis,
	is_invinc,
	add_condition,
	calculate_monster_stats,
	commence_attack,
	now: () => new Date(),
});
// The frozen Reindeer at Santa's camp during Holiday Season (node/logic/reindeer_rescue.js)
const reindeer_rescue = require("./logic/reindeer_rescue")({
	get_game: () => G,
	get_npc: (id) => npcs[id],
	broadcast,
	broadcast_e,
	xy_emit,
	disappearing_text,
	localization,
	issue_monster_award,
	remove_monster,
	respawn_at: (monster) => {
		var respawn = monster_respawns.find((r) => r[0] === monster);
		return respawn ? respawn[2] + respawn[1] : null;
	},
	get_server: () => server,
	get_E: () => E,
	now: () => new Date(),
});
var D = {};
var P = {}; // the game
var S = {}; // server data
var T = {}; // cosmetics
var E = {
	schedule: {
		time_offset: 0,
		dailies: [13, 20],
		nightlies: [23],
		night: false,
	},
}; // server event data
var season_controls = null; // ends a season at its end time on the running server, see node/logic/season_end.js
var TX = [];
var TXX = {}; // all inter account transactions [07/02/22]
var B = {
	ext_vision: 120, // extends the vision by 120 each at all 4 directions -- obsolete now
	u_boundary: 70, // when an entity moves 70px in x or y, triggers .u || xy_u_logic, last_u
	u_vision: 65, // when an entity moves 65px in x or y, new entities in the new area are sent || xy_upush_logic, last_upush
	vision: [700, 500],
	max_vision: 1000, // used at the 'attack'/'heal'-'nothtere' logic
	dist: 400,
	sell_dist: 400,
	door_dist: 112,
	// game dynamics
	transporter_dist: 160,
	rip_time: 12000,
	hlevel_loss: 3,
	heal_multiplier: 1,
	arena_limit: 1,
	use_pack_golds: true,
	v: true,
	dps_heal_mult: 1.8, // originally 1.6
	dps_tank_mult: 0.25, // originally 0.25
	game_loop_log_edge: 60,
	instance_loop_log_edge: 120,
	m_outgoing_gmult: 0.12,
	start_map: "main",
	free_last_hits: false,
	pause_instances: true,
	xy_backlog_limit: 262144, // 256KB queued on a socket: skip its entity updates until it drains, then resync - the queue used to grow unbounded [26/09/26]
	global_drops: true,
	drop_table_multiplier: 1, // 2 means drop tables extended by their original selves, not %'s multiplied
};
var CC = {
	auth: 2,
	move: 1.5,
	players: 12,
	secondhands: 16,
	friend: 24,
	send_updates: 12,
	cruise: 10,
	random_look: 10,
	equip: 3,
	unequip: 6,
	tracker: 50,
	ccreport: 3,
};
var limits = {
	calls: 200, // 4 seconds
	party: 9,
	party_max: 10,
};
var W = {
	// warning flags
	chest: {},
};
var mode = {
	range_test: 0,
	path_checks: 1, // when pursuing a player, monsters check each x/y-line, stop pursuit on collision [14/08/16]
	//#IDEA: Disable when low performance is detected [14/08/16]
	upush_test: 0, // stops monsters to test the "push" logic
	random_attacks: 0, // a test mode that makes monsters attack nearby players randomly [11/09/16]
	aggro: 1,
	dpvpblock: 1, // double-sided pvp blocks
	novi: 1, // no vision improvement - added as a patch [12/01/17]
	xyinf: 0, //sends xy data for corrections
	log_pvp: 1, //sends pvp data to appengine, mainly to see whether people leech xp from sub-characters [03/02/17]
	drop_all: 0,
	red_zone: 1,
	lcorrection: 1,
	enforce_smap: 1,
	rbugs: 0,
	noxy: 0,
	nopush: 0,
	freeze_latest: 0, // to test latest_calls numbers
	log_all: 0, // logs all incoming websocket calls
	log_skills: 0, // logs every skill/attack call - one line per swing, 231k lines/10MB per 25s benchmark in Dev [26/09/26]
	friendly_fire: 1,
	fast_mlevels: 0,
	map_respawns: 0, // respawn at maps or where they define [05/12/18]
	low49_20xglobal: 1, // 20x global drops for <=49 level players [03/02/19]
	low49_200xgoo: 1,
	pve_safe_magiports: 1,
	instant_monster_attacks: 1, // #TODO: Consider dynamically sending target data instantly too
	drm_check: 1,
	legacy_steam_auth: 0,
	all_roam: 0,
	all_smart: 1,
	prevent_external: 0, // for "test" / "hardcore"
	pvp_level_gap: 0, // have to be within 10 level to attack
	fear_affects_heal: 0, // when feared heal output is lowered
	implicit_targets: 0, // Do skills that don't have an explicit target, such as self-buffing skills, trigger mana restoring effects with increased chances?
};
eval("" + fs.readFileSync(path.resolve(__dirname, "../design/event_flags.js")));
var events = Object.assign(
	{
		// SEASONS
		pinkgoo: 0, // every N minutes - 60
		snowman: 20 * 60, // 1200 normally - 60 - at sprocess_game_data
		// RANDOM
		goblin: false,
		goldenbat: 160000,
		cutebee: 960000,
		goldenbot: 200000,
		manyeye: 30000,
		mimic: 24000,
		paledino: 60000,
		hide_and_seek: 0,
		// DAILIES
		goobrawl: false,
		crabxx: false,
		abtesting: false,
		// NIGHTLIES
		icegolem: false,
		franky: false,
		// SCHEDULED: the Witch's Cipher daily, the Headless Horseman and Graveyard Rising in Halloween
		witchcipher: false,
		horseman: false,
		graveyard: false,
	},
	get_event_flags(),
);
// The Witch's Cipher has its own two daily rounds during Halloween (node/logic/event_schedule.js)
var dailies = ["crabxx", "goobrawl", "abtesting", "witchcipher"];
shuffle(dailies);
var nightlies = ["icegolem", "franky"];
shuffle(nightlies);
if (events.valentines) {
	events.pinkgoo = 60;
}
TIMEO = {
	EU: 1,
	US: -5,
	ASIA: 7,
};
var perfc = {
	game_loop: {},
	instance_loop: {},
	instance_delay: {},
	cps: 0,
	sxyu: 0,
	game_loops: 0,
	instance_loops: 0,
	roams: 0,
	roam_ops: 0,
	xy_skipped: 0, // ticks where a backed-up socket skipped its entity updates [26/09/26]
};
var instances = {};
// at first there were no instances, monsters were global
// instances improve performance and allow things like dynamic events, dungeons

var luckm = 1;
var xpm = 1;
var goldm = 1;
var buym = 1;

E.schedule.time_offset = TIMEO[region];

if (server_name == "HARDCORE") {
	gameplay = "hardcore";
	xpm = 2188;
	// luckm=500;
	goldm = 12000;
	is_pvp = true;
	options.ip_limit = 1;
	options.character_limit = 1;
	B.rip_time = -1;
	B.heal_multiplier = 0.6;
	B.sell_dist = 9999999 + 1000;
	events.golden_bat = 8000;
	B.arena_limit = 1;
	B.v = false;
	B.free_last_hits = true;
	mode.prevent_external = 1;
	mode.pvp_level_gap = 1;
} else if (server_name == "TEST") {
	gameplay = "test";
	is_pvp = true;
	options.ip_limit = 5;
	options.character_limit = 5;
	B.rip_time = -1;
	B.sell_dist = 9999999 + 1000;
	B.arena_limit = 1;
	B.rbugs = 1;
	mode.prevent_external = 1;
} else if (server_name == "DUNGEON") {
	gameplay = "dungeon";
	is_pvp = true;
	options.ip_limit = 1;
	options.character_limit = 1;
	B.start_map = observer_map = "d_e";
	B.free_last_hits = true;
	B.pause_instances = false;
	for (var name in events) {
		if (is_number(events[name])) {
			events[name] = (events[name] !== 0 && 9999999999) || 0;
		} else {
			events[name] = false;
		}
	}
} else {
	gameplay = "normal";
}

// B.u_boundary=12; B.u_vision=12; B["vision"]=[320,270]
// B.vision[0]*=100; B.vision[1]*=100;

if (server_name.startsWith("PVP") || server_name.startsWith("HARDCORE")) {
	is_pvp = true;
	// options.ip_limit=2+1;
	// options.character_limit=1+1;
	luckm *= 1.15;
	xpm *= 1.2;
	goldm *= 1.25;
}

async function init_game() {
	try {
		// Check if server already exists in MongoDB (following qwazy pattern)
		Server = await get("SR_" + region + server_name);
		if (Server && Server.online && msince(Server.updated) < 12) {
			return [console.log("Server Exists: " + "SR_" + region + server_name), process.exit()];
		}
		var data = {};
		if (Server) {
			data = Server.info.data || {};
		}
		if (!Server) {
			Server = {
				_id: "SR_" + region + server_name,
				created: new Date(),
				updated: new Date(),
				online: true,
				gameplay: gameplay,
				realm: "main",
				name: server_name,
				region: region,
				info: { players: 0, observers: 0, total_players: 0, pvp: is_pvp || "", data: data },
				blobs: ["info"],
			};
		}
		Server.version = "" + Version;
		Server.info.cave_boot = crypto.randomBytes(12).toString("hex");
		Server.key = server_key;
		Server.address = server_def.address;
		Server.path = server_def.path;
		Server.msgpack_path = msgpack_path;
		Server.local_ip = server_def.local_ip;
		Server.local_port = server_def.local_port;
		Server.machine = server_def.machine;
		if (server_def.max_players) max_players = server_def.max_players;
		server_information.restore(Server.info.recent_characters);

		server_id = "SR_" + region + server_name;
		server_auth = keys.SERVER_MASTER;
		server_log("Server Live: " + server_name + " " + server_id, 1);
		server_log("Node Version: " + process.version, 1);
		S = Server.info.data || {};
		Server.info.data = S;

		// Load all design files (local to init_game to avoid name collisions with server.js/server_functions.js globals like events, npcs)
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/event_flags.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/projectiles.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/animations.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/achievements.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/game_design.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/games.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/conditions.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/sprites.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/dimensions.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/monsters.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/maps.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/npcs.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/multipliers.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/items.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/classes.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/levels.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/upgrades.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/drops.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/skills.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/events.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/recipes.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/titles.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/tokens.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/cosmetics.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/precomputed_images.js")));

		// Load geometry from MongoDB (parallel fetch, following qwazy pattern)
		var active_event_flags = get_event_flags(gameplay);
		var season_data = { maps: maps, items: items, monsters: monsters, drops: drops };
		apply_event_flags(season_data, active_event_flags);
		season_controls = { restore: season_data.event_restore || {}, end: end_event_flag, rules: event_rules };
		var geometry = {};
		var rpc = {};
		for (var id in maps) {
			if (maps[id].ignore) continue;
			var key = maps[id].key;
			rpc[id] = get("MP_" + key);
		}
		for (var id in maps) {
			if (maps[id].ignore) continue;
			var map = await rpc[id];
			if (map) geometry[id] = map.info.data;
		}

		// Build G (game data) from design globals (matches create_server_api output)
		G = {
			version: Version,
			achievements: achievements,
			animations: animations,
			monsters: monsters,
			sprites: sprites,
			maps: maps,
			geometry: geometry,
			npcs: npcs,
			tilesets: tilesets,
			imagesets: imagesets,
			items: items,
			sets: sets,
			craft: craft,
			titles: titles,
			tokens: tokens,
			dismantle: dismantle,
			conditions: conditions,
			cosmetics: cosmetics,
			projectiles: projectiles,
			classes: classes,
			dimensions: dimensions,
			levels: levels,
			positions: positions,
			skills: skills,
			games: games,
			events: events,
			event_flags: active_event_flags,
			images: precomputed.images,
			multipliers: multipliers,
		};
		server_log("Game Version: " + G.version, 1);

		// Build D (dynamics data) from design globals
		D = {
			upgrades: upgrades,
			drops: drops,
			compounds: compounds,
			monster_gold: monster_gold,
			odds: typeof odds !== "undefined" && odds,
		};

		if (S) {
			init_server_data(S);
		}
		if (G) {
			restore_generated_maps();
			sprocess_game_data(apply_event_flags);
			witch_cipher_restore();
		}
		try {
			http_server.listen(server_def.local_port, server_def.local_ip);
			init_io();
			// app2.listen(parseInt(port)+40);
		} catch (e) {
			server.exists = true;
			server.started = true;
			log_trace("port", e);
			return shutdown_routine();
		}
		//create_instance("main2","main2");
		var start = new Date();
		if (gameplay == "normal" || gameplay == "hardcore" || gameplay == "test") {
			create_instance("main");
			create_instance("tunnel");
			create_instance("cave");
			create_instance("tavern");
			create_instance("resort_e");
			create_instance("resort");
			create_instance("mansion");
			create_instance("woffice");
			create_instance("halloween");
			create_instance("spookytown");
			if (gameplay == "normal") {
				create_instance("test");
			}
			create_instance("arena", "arena", { pvp: 1 });
			create_instance("bank");
			create_instance("bank_b");
			create_instance("bank_u");
			//create_instance("batcave","batcave");
			create_instance("winterland");
			create_instance("winter_inn");
			create_instance("winter_inn_rooms");
			create_instance("winter_cave");
			create_instance("winter_cove");
			create_instance("desertland");
			create_instance("level1");
			create_instance("level2");
			create_instance("level2n");
			create_instance("level2e");
			create_instance("level2s");
			create_instance("level2w");
			create_instance("level3");
			create_instance("level4");
			create_instance("cyberland");
			create_instance("hut");
			create_instance("mtunnel");
			create_instance("ship0");
			create_instance("goobrawl");
			create_instance("gateway");
			create_instance("ucliffs");
			create_instance("uhills");
			create_instance("mforest");
			server_bfs("crypt");
			server_bfs("winter_instance");
			server_bfs("spider_instance");
			server_bfs("tomb");
			server_bfs("dungeon0");
			server_bfs("cgallery");
		} else if (gameplay == "dungeon") {
			for (var name in G.maps) {
				if (G.maps[name].world == "dungeon") {
					create_instance(name);
				}
			}
		}
		create_instance("jail");
		console.log("Calculations took: " + mssince(start) + "ms");
		shuffle(hiding_places);
		init_tavern();
		init_server();
		await pull_server_information();
		server.started = true;
		server.live = true;

		// Save Server entity to MongoDB (following qwazy pattern)
		Server.info.players = Object.keys(players).length;
		Server.info.observers = Object.keys(observers).length;
		Server.info.merchants = total_merchants;
		Server.info.total_players = total_players;
		Server.info.recent_characters = server_information.snapshot(players);
		Server.online = true;
		Server.info.secret = random_string(32);
		Server.updated = new Date();
		await save(Server);
	} catch (e) {
		log_trace("init", e);
	}
}

init_game();

async function reload_server(to_broadcast, change) {
	try {
		// Re-eval all design files (same scope trick as init_game)
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/event_flags.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/projectiles.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/animations.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/achievements.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/game_design.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/games.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/conditions.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/sprites.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/dimensions.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/monsters.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/maps.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/npcs.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/multipliers.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/items.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/classes.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/levels.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/upgrades.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/drops.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/skills.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/events.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/recipes.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/titles.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/tokens.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/cosmetics.js")));
		eval("" + fs.readFileSync(path.resolve(__dirname, "../design/precomputed_images.js")));

		// Reload geometry from MongoDB
		var active_event_flags = get_event_flags(gameplay);
		if (JSON.stringify(active_event_flags) !== JSON.stringify(G.event_flags))
			throw new Error("Event flags changed: restart the game server to replace seasonal maps and NPCs together.");
		var season_data = { maps: maps, items: items, monsters: monsters, drops: drops };
		apply_event_flags(season_data, active_event_flags);
		season_controls = { restore: season_data.event_restore || {}, end: end_event_flag, rules: event_rules };
		var geometry = {};
		var rpc = {};
		for (var id in maps) {
			if (maps[id].ignore) continue;
			rpc[id] = get("MP_" + maps[id].key);
		}
		for (var id in maps) {
			if (maps[id].ignore) continue;
			var map = await rpc[id];
			if (map) geometry[id] = map.info.data;
		}

		G = {
			version: Version,
			achievements: achievements,
			animations: animations,
			monsters: monsters,
			sprites: sprites,
			maps: maps,
			geometry: geometry,
			npcs: npcs,
			tilesets: tilesets,
			imagesets: imagesets,
			items: items,
			sets: sets,
			craft: craft,
			titles: titles,
			tokens: tokens,
			dismantle: dismantle,
			conditions: conditions,
			cosmetics: cosmetics,
			projectiles: projectiles,
			classes: classes,
			dimensions: dimensions,
			levels: levels,
			positions: positions,
			skills: skills,
			games: games,
			events: events,
			event_flags: active_event_flags,
			images: precomputed.images,
			multipliers: multipliers,
		};
		D = {
			upgrades: upgrades,
			drops: drops,
			compounds: compounds,
			monster_gold: monster_gold,
			odds: typeof odds !== "undefined" && odds,
		};
		restore_generated_maps();
		sprocess_game_data(apply_event_flags);
		prop_cache = {};
		if (to_broadcast) {
			broadcast("reloaded", { change: change || "" });
		}
	} catch (e) {
		broadcast("notice", localization.message("server.notice.server_live_reload_failed", {}));
		log_trace("#X live_reload", e);
	}
}

var server_api = express.Router();

server_api.post("/shutdown", (req, res) => {
	if (req.body.spass !== keys.ACCESS_MASTER) return res.status(403).send("");
	shutdown_routine();
	res.send("ok");
});

server_api.post("/cupdate", (req, res) => {
	if (req.body.spass !== keys.ACCESS_MASTER) return res.status(403).send("");
	var id = id_to_id[req.body.id];
	if (players[id]) {
		var player = players[id];
		player.cash = req.body.cash;
		if (req.body.ncash && req.body.ncash != "0") {
			player.socket.emit(
				"game_log",
				localization.message(
					"server.game_log.received_shells",
					{ amount: String(req.body.ncash) },
					{ color: colors.cash },
				),
			);
		}
		resend(player, "reopen+nc");
	}
	res.send("yes");
});

server_api.post("/new_friend", (req, res) => {
	if (req.body.spass !== keys.ACCESS_MASTER) return res.status(403).send("");
	var id = id_to_id[req.body.id];
	server_log("new_friend for " + req.body.id + " socket.id: " + id, 1);
	if (players[id]) {
		var player = players[id];
		player.friends = JSON.parse(req.body.friends);
		player.socket.emit("friend", {
			event: "new",
			name: req.body.name,
			friends: player.friends,
		});
		resend(player, "redata");
	}
	res.send("yes");
});

server_api.post("/lost_friend", (req, res) => {
	if (req.body.spass !== keys.ACCESS_MASTER) return res.status(403).send("");
	var id = id_to_id[req.body.id];
	server_log("lost_friend for " + req.body.id + " socket.id: " + id, 1);
	if (players[id]) {
		var player = players[id];
		player.friends = JSON.parse(req.body.friends);
		player.socket.emit("friend", {
			event: "lost",
			friends: player.friends,
		});
		resend(player, "redata");
	}
	res.send("yes");
});

server_api.post("/eval", async (req, res) => {
	if (req.body.spass !== keys.ACCESS_MASTER) return res.status(403).send("");
	var output = "";
	var data = JSON.parse(req.body.data || "{}");
	try {
		eval(req.body.code);
		output = await output;
	} catch (e) {
		console.log("\n" + req.body.code);
		log_trace("chttp_eval", e);
	}
	res.send(JSON.stringify(output));
});

app.use(server_def.api_path, server_api);

function player_to_server(player, place) {
	var char = {};
	for (prop in player) {
		if (
			!in_arr(prop, [
				"auth",
				"last_sync",
				"socket",
				"character",
				"last_upush",
				"push",
				"last",
				"last_u",
				"seen", // this and the next three are per-session state, not character data [26/09/26]
				"xy_resync",
				"monster_stats_cache",
				"monster_stats_dirty",
				"wire_fields", // entity_wire's record of the last update sent [02/10/26]
				"wire_revision",
				"width",
				"height",
				"u",
				"user",
				"unlocked", // account-level bank/map unlocks — never store on the character entity
			])
		) {
			char[prop] = player[prop];
		}
	}
	// Poker gold and its escrow must travel in the same snapshot, even when the large p object is omitted.
	char.poker = (player.p && player.p.poker && Object.assign({}, player.p.poker)) || null;
	if (place == "sync" && !Object.keys(player.q).length && player.type != "merchant") {
		char.max_xp_multiplier = player.p.max_xp_multiplier || 1;
		char.encouragement_reached80 = !!player.p.encouragement_reached80;
		delete char.p;
	} // ~20KB - too much [19/11/18]
	return char;
}

function player_to_client(player, stranger) {
	var data = {};
	if (player.motion)
		data.motion = Object.assign({}, player.motion, { age: Date.now() - player.motion.started, started: undefined });
	[
		"hp",
		"max_hp",
		"mp",
		"max_mp",
		"xp",
		"attack",
		"heal",
		"frequency",
		"speed",
		"range",
		"armor",
		"resistance",
		"level",
		"party",
		"rip",
		"npc",
		"allow",
		"code",
		"afk",
		"target",
		"focus",
		"role",
		"s",
		"c",
		"q",
		"b",
		"age",
		"pdps",
		"id",
		"x",
		"y",
		"moving",
		"going_x",
		"going_y",
		"abs",
		"move_num",
		"position_id",
		"angle",
		"cid",
		"guild",
		"team",
	].forEach(function (p) {
		// removed "vx","vy"
		if (player[p] !== undefined) {
			data[p] = player[p];
		}
	});
	["stand"].forEach(function (p) {
		if (player.p && player.p[p] !== undefined) {
			data[p] = player.p[p];
		}
	});
	if (player.afk == "code") {
		data.controller = player.controller;
	}
	if (player.rip && ((player.tcx && player.tcx.gravestone) || player.cx.gravestone)) {
		player.rip = (player.tcx && player.tcx.gravestone) || player.cx.gravestone;
	}
	data.skin = player.tskin || player.skin;
	data.cx = player.tcx || player.cx;
	data.slots = player.cslots;
	if (player.tp) {
		data.tp = true;
	}
	data.ctype = player.type;
	data.owner = (!player.private && player.owner) || "";

	if (player.is_npc) {
		if (is_cavalry(player)) for (var stat of ["str", "int", "dex", "vit", "for"]) data[stat] = player[stat];
		// data.id="$"+data.id;
		data.name = player.name;
		if (player.direction !== undefined) {
			data.direction = player.direction;
			data.npc = player.npc;
		}
	}

	if (!stranger) {
		[
			"int",
			"str",
			"dex",
			"vit",
			"for",
			"mp_cost",
			"mp_reduction",
			"max_xp",
			"goldm",
			"xpm",
			"luckm",
			"encouragement",
			"anniversary",
			"witchcipher",
			"trickortreat",
			"map",
			"in",
			"isize",
			"esize",
			"gold",
			"cash",
			"targets",
			"m",
			"evasion",
			"miss",
			"reflection",
			"lifesteal",
			"manasteal",
			"rpiercing",
			"apiercing",
			"crit",
			"critdamage",
			"dreturn",
			"tax",
			"xrange",
			"pnresistance",
			"firesistance",
			"fzresistance",
			"phresistance",
			"stresistance",
			"incdmgamp",
			"stun",
			"blast",
			"explosion",
			"courage",
			"mcourage",
			"pcourage",
			"fear",
		].forEach(function (p) {
			//"vision",
			data[p] = player[p];
		});
		data.items = player.citems;
		// Account unlocks (e.g. bank_b / bank_u via bkey / ukey). Available to CODE always,
		// including outside the bank, so bots can plan routes before entering a locked floor.
		data.unlocked = player.unlocked || {};
		if (player.user !== undefined) {
			data.user = player.cuser;
			if (player.user) {
				data.user.gold = player.user.gold;
				if (player.user.unlocked) data.user.unlocked = player.user.unlocked;
			}
		}
		if (player.socket) {
			data.cc = get_call_cost(player);
		}
	}
	return data;
}

function monster_to_client(monster, events) {
	var data = {};
	var def = G.monsters[monster.type];
	[
		"speed",
		"hp",
		"mp",
		"max_mp",
		"attack",
		"xp",
		"frequency",
		"armor",
		"resistance",
		"1hp",
		"skin",
		"cooperative",
		"drops",
	].forEach(function (p) {
		//same array as game.js adopt_soft_properties
		if (p in monster && monster[p] != def[p]) {
			data[p] = monster[p];
		}
	});
	if (monster.max_hp != def.hp) {
		data.max_hp = monster.max_hp;
	}
	[
		"id",
		"x",
		"y",
		"moving",
		"going_x",
		"going_y",
		"abs",
		"move_num",
		"angle",
		"type",
		"cid",
		"target",
		"focus",
		"s",
	].forEach(function (p) {
		// removed "vx","vy" from both datasets [16/04/18]
		if (monster[p] !== undefined) {
			data[p] = monster[p];
		}
	});
	if (monster.level > 1) {
		data.level = monster.level;
	}
	if (monster.zone_actor) {
		data.cx = monster.cx;
		data.slots = monster.slots;
		data.name = monster.name;
		data.cave = { room: monster.zone_actor.room, side: monster.zone_actor.side, citizen: !!monster.zone_actor.citizen };
	}
	if (monster.pet) {
		data.pet = true;
		data.owner = monster.owner;
		data.name = monster.name;
	}
	if (monster.trap) {
		data.trap = true;
		data.owner = monster.owner;
	}

	if (events && events.length) {
		data.events = events;
	}
	return data;
}

function player_to_summary(player) {
	var summary = {
		skin: player.tskin || player.skin,
		level: player.level,
		type: player.type,
		x: player.x,
		y: player.y,
		in: player.in,
		map: player.map,
		name: player.name,
		hp: player.hp,
		max_hp: player.max_hp,
	};
	if (player.rip) {
		summary.rip = (player.tcx && player.tcx.gravestone) || player.cx.gravestone || true;
	}
	summary.cx = player.tcx || player.cx || {};
	return summary;
}

function save_state(player) {
	player.state = {
		map: player.map,
		in: player.in,
		hp: player.hp,
		mp: player.mp,
		s: player.s,
		x: player.x,
		y: player.y,
		restored: false,
	};
}

function clean_slate(player) {
	restore_state(player);
	save_state(player);
	player.hp = player.max_hp;
	player.mp = player.max_mp;
	player.s = {};
	player.c = {};
}

function restore_state(player, dc) {
	if (player.state && !player.state.restored) {
		player.hp = player.state.hp;
		player.mp = player.state.mp;
		player.s = player.state.s;
		player.rip = false;
		if (player.state.rip) {
			player.rip = true;
		}
		if (dc) {
			player.map = player.state.map;
			player.in = player.state.in;
			player.x = player.state.x;
			player.y = player.state.y;
		}
		player.state.restored = true;
	}
	delete player.team;
	delete player.duel;
}

function party_to_client(oname) {
	var list = parties[oname];
	var party = {};
	var output = 0;
	var length = 0;
	var newbies = 0;
	var odps = {};
	var c = {};
	var add = 36000;
	calculate_party(oname);
	list.forEach(function (name) {
		var player = players[name_to_id[name]];
		var dps_multiplier = 1;
		if (!player) {
			return;
		}
		if (player.type == "merchant") {
			return;
		}
		if (player.type == "priest") {
			dps_multiplier = 1.36;
		}
		length += 1;
		if (player.level < 60) {
			newbies += 1;
		}
		output += player.pdps * dps_multiplier + add;
		odps[player.owner] = (odps[player.owner] || 0) + player.pdps * dps_multiplier + add;
		c[player.owner] = (c[player.owner] || 0) + 1;
	});
	list.forEach(function (name) {
		var player = players[name_to_id[name]];
		var dps_multiplier = 1;
		if (!player) {
			return;
		}
		if (player.type == "priest") {
			dps_multiplier = 1.36;
		}
		player.share = 0;
		if (!output) {
			// to handle an all merchant party
			player.share = 1.0 / (max(1, list.length) + EPS);
		} else if (player.type != "merchant") {
			player.share = odps[player.owner] / (c[player.owner] + EPS) / (output + EPS);
			player.share = min(1, player.share);
		}
		player.party_length = length;
		player.party_gold = 5;
		player.party_luck = newbies * 10;
		player.party_xp = [0, 0, 10, 16, 20, 24, 25, 30, 36, 40, 40, 40, 40][length] || 0;
		party[name] = {
			skin: player.tskin || player.skin,
			level: player.level,
			type: player.type,
			x: player.x,
			y: player.y,
			in: player.in,
			map: player.map,
			share: player.share,
			pdps: player.pdps,
			l: length,
			xp: player.party_xp,
			luck: player.party_luck,
			gold: player.party_gold,
		};
		if (player.rip) {
			party[name].rip = (player.tcx && player.tcx.gravestone) || player.cx.gravestone || true;
		}
		if (Object.keys(player.tcx || player.cx).length) {
			party[name].cx = player.tcx || player.cx;
		}
	});
	// git test
	return party;
}

function send_party_update(oname) {
	var party = party_to_client(oname);
	parties[oname].forEach(function (name) {
		var player = players[name_to_id[name]];
		if (!player) {
			console.log("#X party player not found: " + oname);
			leave_party(oname, { name: name });
			return;
		}
		players[name_to_id[name]].socket.emit("party_update", { list: parties[oname], party: party });
	});
}

function calculate_party(oname) {
	var list = parties[oname];
	list.forEach(function (name) {
		var player = players[name_to_id[name]];
		if (!player) {
			return;
		}
		if (player.type == "merchant") {
			player.party_weight = 0;
		}
		player.party_weight = 20;
	});
}

var stat_to_attr = {
	str: "str",
	int: "int",
	dex: "dex",
	vit: "vit",
	for: "for",
	armor: "armor",
	resistance: "resistance",
	pnresistance: "pnresistance",
	firesistance: "firesistance",
	fzresistance: "fzresistance",
	phresistance: "phresistance",
	stresistance: "stresistance",
	incdmgamp: "incdmgamp",
	stun: "stun",
	blast: "blast",
	explosion: "explosion",
	evasion: "evasion",
	cuteness: "cuteness",
	bling: "bling",
	dreturn: "dreturn",
	reflection: "reflection",
	crit: "crit",
	critdamage: "critdamage",
	miss: "miss",
	avoidance: "avoidance",
	hp: "max_hp",
	mp: "max_mp",
	speed: "speed",
	lifesteal: "lifesteal",
	manasteal: "manasteal",
	apiercing: "apiercing",
	rpiercing: "rpiercing",
	output: "output",
	attack: "a_attack",
	damage: "a_attack",
	mp_cost: "a_mp_cost",
	mp_reduction: "mp_reduction",
	xp: "xxp",
	luck: "xluck",
	gold: "xgold",
	range: "range",
	courage: "courage",
	mcourage: "mcourage",
	pcourage: "pcourage",
};

function apply_stats(player, prop, args) {
	for (var stat in prop) {
		if (args && args.no_range && stat == "range") {
			continue;
		}
		if (stat_to_attr[stat]) {
			player[stat_to_attr[stat]] = player[stat_to_attr[stat]] + prop[stat];
		} else if (stat == "frequency") {
			player.frequency += prop[stat] / 100.0;
		}
	}
}

function calculate_player_stats(player) {
	if (player.is_npc) {
		return;
	}
	player.max_xp = G.levels[player.level + ""];
	var level_up = false;
	while (player.xp >= player.max_xp) {
		level_up = true;
		player.xp -= player.max_xp;
		player.level++;
		player.p.max_xp_multiplier = 1;
		if (player.level >= 80) player.p.encouragement_reached80 = true;
		player.max_xp = G.levels[player.level + ""];
		player.hp = 0;
		achievement_logic_level(player);
	}
	if (level_up) {
		if (player.encouragement) encouragement_update(player, true);
		if (player.xp > 0)
			player.p.max_xp_multiplier = max(
				1,
				(player.level >= 80 ? player.encouragement_xp_carry80 : player.encouragement_xp_carry) || 1,
			);
		if (player.level >= 80) {
			realm_broadcast(
				"server_message",
				localization.message(
					"server.server_message.is_now_level",
					{ player: String(player.name), level: String(player.level) },
					{ color: "#968CFA" },
				),
			);
		} else if (player.level >= 70) {
			broadcast(
				"server_message",
				localization.message(
					"server.server_message.is_now_level_2",
					{ player: String(player.name), level: String(player.level) },
					{ color: "#968CFA" },
				),
			);
		}
		xy_emit(player, "ui", { type: "level_up", name: player.name });
	}
	delete player.encouragement_xp_carry;
	delete player.encouragement_xp_carry80;
	//	disappearing_text(player.socket,player,"LEVEL UP!",{xy:1,size:"huge",color:"#724A8F"});
	if (player.xp < 0) {
		player.xp = 0;
		player.warnings = (player.warnings || 0) + 1;
		if (player.warnings == 2) {
			console.log("'Your monster!' logged out ->");
			player.socket.emit("game_log", localization.message("server.game_log.you_monster"));
			player.socket.disconnect();
			return;
		}
	}
	var class_def = G.classes[player.type];
	var item_attack = 0;
	var the_date = new Date();
	if (!class_def) {
		class_def = G.classes.merchant;
	} // when npc's get resend't
	player.range = class_def.range;
	player.max_hp = class_def.hp;
	player.max_mp = class_def.mp;
	["stealth"].forEach(function (prop) {
		player[prop] = false;
	});
	[
		"a_mp_cost",
		"a_attack",
		"stones",
		"lifesteal",
		"manasteal",
		"incdmgamp",
		"mp_reduction",
		"stun",
		"blast",
		"explosion",
		"cuteness",
		"bling",
	].forEach(function (prop) {
		player[prop] = 0;
	});
	[
		"speed",
		"attack",
		"frequency",
		"mp_cost",
		"armor",
		"resistance",
		"apiercing",
		"rpiercing",
		"a",
		"aura",
		"evasion",
		"miss",
		"reflection",
		"crit",
		"critdamage",
		"dreturn",
		"computer",
		"xxp",
		"xluck",
		"xgold",
		"output",
		"courage",
		"mcourage",
		"pcourage",
		"pnresistance",
		"firesistance",
		"fzresistance",
		"phresistance",
		"stresistance",
	].forEach(function (prop) {
		player[prop] = class_def[prop] || 0;
	});
	if (!player.a) {
		player.a = {};
	} //abilities
	if (!player.aura) {
		player.aura = {};
	}
	if (player.paura) {
		for (var id in player.paura) {
			player.aura[id] = player.paura[id];
		}
	}
	for (stat in class_def.stats) {
		player[stat] = class_def.stats[stat] + player.level * class_def.lstats[stat];
		if (player.level > 40) {
			player[stat] += (player.level - 40) * class_def.lstats[stat];
		}
		if (player.level > 55) {
			player[stat] += (player.level - 55) * class_def.lstats[stat];
		}
		if (player.level > 65) {
			player[stat] += (player.level - 65) * class_def.lstats[stat];
		}
		if (player.level > 80) {
			player[stat] -= (player.level - 80) * class_def.lstats[stat];
		}
		player[stat] = floor(player[stat]);
	}
	if (!player.slots) {
		player.slots = {};
	}
	// players.citems[27]=null; //- to reproduce the bug
	while (player.items.length > 42 && !player.items[player.items.length - 1]) {
		player.items.splice(player.items.length - 1);
	}
	while (player.citems.length > 42 && !player.citems[player.citems.length - 1]) {
		player.citems.splice(player.citems.length - 1);
	}
	player.isize = 42;
	player.sets = {};
	player.esize = player.isize - player.items.length;
	player.xpm = player.goldm = player.luckm = 1;
	for (var i = 0; i < player.items.length; i++) {
		var current = player.items[i];
		if (!current) {
			player.esize++;
		} else if (current.name == "supercomputer") {
			player.tracker = player.computer = player.supercomputer = true;
		} else if (current.name == "computer") {
			player.computer = true;
		} else if (current.name == "tracker") {
			player.tracker = true;
		} else if (current.expires) {
			// &&!current.ex = ex=elixier
			if (the_date > current.expires) {
				player.items[i] = null;
				player.citems[i] = null;
			} else if (G.items[current.name].gain) {
				var prop = calculate_item_properties(current);
				player.stones++;
				player["x" + G.items[current.name].gain] = prop[G.items[current.name].gain];
			}
		}
	}
	// #performance spree [26/09/26]: this walked every monster's achievements on every stat calculation (~every hit)
	// cached now - monster_stats_dirty is raised by the kill-credit paths, the account max refresh on connect and hardcore resets
	if (!player.tracker) {
		player.monster_stats = {};
	} else if (player.monster_stats_dirty || !player.monster_stats_cache) {
		var monster_stats = {};
		for (var name in G.monsters) {
			var mx = max(
				(player.p.stats.monsters[name] || 0) + (player.p.stats.monsters_diff[name] || 0),
				(player.max_stats.monsters[name] || [0, 0])[0],
			);
			if (!mx || !G.monsters[name].achievements) {
				continue;
			}
			G.monsters[name].achievements.forEach(function (def) {
				if (mx < def[0]) {
					return;
				}
				if (def[1] == "stat") {
					monster_stats[def[2]] = (monster_stats[def[2]] || 0) + def[3];
				}
			});
		}
		player.monster_stats_cache = monster_stats;
		player.monster_stats_dirty = false;
		player.monster_stats = monster_stats;
	} else {
		player.monster_stats = player.monster_stats_cache;
	}
	character_slots.forEach(function (slot) {
		var current = player.slots[slot];
		if (!current) {
			return;
		}
		var def = G.items[current.name];
		if (!def) {
			console.log("#X Undefined item: " + current.name + " (" + slot + ")");
			return;
		}
		var prop = calculate_item_properties(current, { class: player.type, map: player.map });
		if (prop.class && !prop.class.includes(player.type)) {
			return;
		}

		apply_stats(player, prop, { no_range: slot == "offhand" && def.type == "weapon" });
		if (prop.attack) {
			if (slot == "offhand") {
				item_attack += prop.attack * 0.7;
			} else {
				item_attack += prop.attack;
			}
		}
		if (def.ability) {
			player.a[def.ability] = {
				attr0: ((player.a[def.ability] && player.a[def.ability].attr0) || 0) + prop.attr0,
				attr1: ((player.a[def.ability] && player.a[def.ability].attr1) || 0) + prop.attr1,
			};
		}
		if (def.aura) {
			player.aura[def.aura] = { attr0: prop.attr0 || 0, attr1: prop.attr1 || 0 };
		}
		if (slot == "mainhand") {
			apply_stats(player, class_def.doublehand[def.wtype] || class_def.mainhand[def.wtype] || {});
		}
		if (slot == "offhand") {
			apply_stats(
				player,
				class_def.offhand[def.wtype] ||
					class_def.offhand[def.type] || {
						no_range: !player.slots.mainhand,
					},
			);
		}
		if (prop.set) {
			player.sets[def.set] = (player.sets[def.set] || 0) + 1;
		}
	});
	for (var set in player.sets) {
		var prop = G.sets[set] && G.sets[set][player.sets[set]];
		if (!prop) {
			continue;
		}
		apply_stats(player, prop);
	}
	for (var condition in player.s) {
		var prop = G.conditions[condition];
		if (condition === "frozen" && Number.isFinite(player.s[condition].frequencym)) {
			apply_stats(player, Object.assign({}, prop, player.s[condition]));
			continue;
		}
		apply_stats(player, player.s[condition]);
		if (!prop) {
			continue;
		}
		apply_stats(player, prop);
	}
	apply_stats(player, player.monster_stats);
	if (
		player.slots.mainhand &&
		player.slots.offhand &&
		G.items[player.slots.mainhand.name].wtype == "stars" &&
		G.items[player.slots.offhand.name].wtype != "stars"
	) {
		item_attack /= 3.0;
	}
	if (player.slots.cape && player.slots.cape.name == "stealthcape") {
		player.stealth = true;
	}
	item_attack = max(item_attack, 5);
	player.attack += weapon_stat_attack(player.type, player, item_attack);
	player.attack += player.a_attack;
	if (player.type == "priest") {
		player.attack *= 1.6;
	}
	if (player.type == "warrior") {
		player.courage += round(player.str / 30);
	}
	if (player.type == "priest") {
		player.mcourage += round(player.int / 30);
	}
	if (player.type == "paladin") {
		player.pcourage += round(player.str / 30 + player.int / 30);
	}
	//console.log(player.speed)
	//player.speed+=player.dex/20.0+player.str/40.0+min(player.level,40)/4.0+max(0,min(player.level-40,20))/5.0+max(0,player.level-60)/7.0
	player.speed +=
		min(player.dex, 256) / 32.0 +
		min(player.str, 256) / 64.0 +
		min(player.level, 40) / 10.0 +
		max(0, min(player.level - 40, 20)) / 15.0 +
		max(0, min(86, player.level) - 60) / 16.0;

	player.aggro_diff = player.bling / 100 - player.cuteness / 100;

	//console.log(player.speed)
	//player.max_hp+=player.str*5+player.vit*player.level/2; //player.str*10.0+player.level*10+player.vit*25
	player.max_hp += player.str * 21 + player.vit * (48 + player.level / 3.0);
	player.max_hp = max(1, player.max_hp);
	player.max_mp = max(1, player.max_mp);
	player.max_mp += player.int * 15.0 + player.level * 5;
	//player.armor+=player.str/2.0;
	player.armor += min(player.str, 160) + max(0, player.str - 160) * 0.25;
	player.resistance += min(player.int, 180) + max(0, player.int - 180) * 0.25;
	player.frequency +=
		min(player.level, 80) / 164.0 +
		min(160, player.dex) / 640.0 +
		max(player.dex - 160, 0) / 925.0 +
		player.int / 1575.0; // 120 635 1275 is the original mix
	// player.frequency=9000;
	player.mp_cost +=
		min(player.level, 80) * (player.mp_cost / 10.0) +
		player.a_mp_cost +
		player.crit * 1.25 +
		player.lifesteal * 1.5 +
		player.manasteal / 5.0;
	if (player.damage_type == "physical") {
		player.mp_cost += player.apiercing / 15.0;
	} else {
		player.mp_cost += player.rpiercing / 15.0;
	}
	player.mp_cost = max(1, player.mp_cost);
	if (!player.hp && !player.rip) {
		player.hp = player.max_hp;
		player.mp = player.max_mp;
	} // used for level-ups
	if ((player.gold || 0) <= 0) {
		player.gold = 0;
	}
	player.heal = 0;
	if (player.type == "priest") {
		player.heal = player.attack;
	}
	player.output = max(5, player.output);
	if (player.output) {
		player.attack = (player.attack * player.output) / 100.0;
	}
	if (player.s.damage_received) {
		player.attack += (player.s.damage_received.amount * 4) / 100;
	}
	["attack", "heal", "hp", "mp", "max_hp", "max_mp", "range", "mp_cost", "resistance", "armor"].forEach(
		function (prop) {
			player[prop] = round(player[prop]);
		},
	);
	player.hp = max(0, min(player.hp, player.max_hp));
	player.mp = max(0, min(player.mp, player.max_mp));

	if (player.party && parties[player.party]) {
		if (player.party_xp) {
			player.xxp += player.party_xp;
		}
		if (player.party_luck) {
			player.xluck += player.party_luck;
		}
		if (player.party_gold) {
			player.xgold += player.party_gold;
		}
	}

	if (goldm != 1) {
		player.xgold += (goldm - 1) * 100.0;
		player.xluck += (luckm - 1) * 100.0;
		player.xxp += (xpm - 1) * 100.0;
	}
	player.luckm = 1 + player.xluck / 100.0;
	player.xpm = 1 + player.xxp / 100.0;
	player.goldm = 1 + player.xgold / 100.0;
	["luckm", "xpm", "goldm"].forEach(function (p) {
		player[p] = max(0.01, player[p]);
	});

	if (player.tskin == "konami") {
		player.range = 120;
		player.frequency += 0.25;
		player.goldm *= 0.25;
		player.luckm += 0.25;
	}

	if (player.s.invis) {
		player.speed = max(player.speed * 0.6, player.speed - 25);
		player.attack = round(player.attack * 1.25);
	}
	if (player.s.invincible) {
		player.attack = round(player.attack * 0.45);
	}
	if (player.s.dash) {
		player.speed = 500;
	}

	calculate_common_stats(player);

	player.attack_ms = round(1000.0 / player.frequency);
	if (player.last_attack_ms && player.attack_ms != player.last_attack_ms) {
		// server_log("skill_timeout_correction: "+player.last_attack_ms+" to "+player.attack_ms+" timeout: "+(player.attack_ms-mssince(player.last.attack)))
		player.socket.emit("skill_timeout", {
			name: "attack",
			ms: player.attack_ms - mssince(player.last.attack),
			reason: "attack_ms",
		});
	}

	player.last_attack_ms = player.attack_ms;

	player.tax =
		(player.level > 80 && 0.01) ||
		(player.level > 80 && 0.012) ||
		(player.level > 70 && 0.02) ||
		(player.level > 60 && 0.025) ||
		(player.level > 50 && 0.03) ||
		(player.level > 20 && 0.04) ||
		0.05;

	player.fear = Math.max(
		0,
		player.targets_p - player.courage,
		player.targets_m - player.mcourage,
		player.targets_u - player.pcourage,
	);
	const sredux = [0, 20, 40, 70, 80, 90, 100];
	player.speed -= sredux[Math.min(sredux.length - 1, player.fear)];
	if (player.fear > 2) {
		player.attack = Math.round(player.attack * 0.2);
		if (mode.fear_affects_heal) {
			player.heal = Math.round(player.heal * 0.2);
		}
	} else if (player.fear > 1) {
		player.attack = Math.round(player.attack * 0.4);
		if (mode.fear_affects_heal) {
			player.heal = Math.round(player.heal * 0.4);
		}
	} else if (player.fear) {
		player.attack = Math.round(player.attack * 0.6);
		if (mode.fear_affects_heal) {
			player.heal = Math.round(player.heal * 0.6);
		}
	}

	if (player.map == "winterland") {
		player.speed *= 0.95;
	}

	if (player.p.stand || player.s.hardshell) {
		player.speed = 10;
	}
	player.evasion = min(50, player.evasion);
	player.reflection = min((player.s.reflection && 50) || 30, player.reflection);
	// Attacks and skills never become free: Mana Cost Reduction stops at 80%
	player.mp_reduction = min(80, player.mp_reduction);
	player.speed = min(player.speed, player.cruise || 200000);
	player.speed = round(max(5, player.speed));
	if (!player.gold && player.gold !== 0) {
		player.gold = 0;
		server_log("#X - GOLD BUG calculate", 1);
	}
	recalculate_vxy(player);
	perfc.cps += 1;
}

function calculate_common_stats(entity) {
	if (entity.s.poisoned) {
		entity.frequency *= 0.9;
	}
	if (entity.s.frozen) {
		entity.frequency *=
			entity.is_player && Number.isFinite(entity.s.frozen.frequencym)
				? max(G.conditions.frozen.frequencym, min(1, entity.s.frozen.frequencym))
				: G.conditions.frozen.frequencym;
	}
	if (entity.speed < 1) {
		entity.speed = 1;
	}
	if (entity.s.tangled) {
		entity.speed = min(entity.speed, 24);
	}
}

function calculate_monster_stats(monster) {
	var def = monster.zone_stats || G.monsters[monster.type];
	["attack", "speed", "frequency", "armor", "resistance", "output", "incdmgamp", "avoidance"].forEach(function (p) {
		monster[p] = def[p] || 0;
	});
	monster.output = 100;
	if (monster.target || monster.focus) {
		monster.speed = G.monsters[monster.type].charge;
	}
	for (var name in monster.s) {
		// if(G.conditions[name])
		// {
		// 	for(var p in G.conditions[name])
		// 		if(p in monster)
		// 			monster[p]+=G.conditions[name][p];
		// }

		var prop = G.conditions[name];
		apply_stats(monster, monster.s[name]);
		if (!prop) {
			continue;
		}
		apply_stats(monster, prop);
	}
	monster.attack = round((monster.attack * monster.output) / 100.0);
	if (monster.focus && instances[monster.in].monsters[monster.focus]) {
		monster.speed = min(monster.speed, instances[monster.in].monsters[monster.focus].speed + 4);
	}
	if (monster.level > 1 && !monster.zone_actor) {
		var att_mult = 0.125;
		var freq_mult = 0.034;
		var speed_mult = 0.24; // speed originally 0.34
		var mlevel = min(monster.level, 12);
		if (monster.map_def.grow) {
			att_mult = 0.05;
			freq_mult = 0.008;
			speed_mult = 0.16;
		}
		monster.attack = parseInt(monster.attack * (1 + mlevel * att_mult));
		monster.speed += mlevel * speed_mult;
		monster.frequency += mlevel * freq_mult;
	}
	if (E.schedule.night) {
		monster.speed = ceil(monster.speed * 0.7);
	}
	calculate_common_stats(monster);
	recalculate_vxy(monster);
}

function ccms(monster) {
	if (Object.keys(monster.s).length) {
		calculate_monster_stats(monster);
	}
}

function can_equip_item(player, item, slot) {
	var class_def = G.classes[player.type];
	if (!slot) {
		slot = item.type;
	}
	if (slot == "offhand" && item.type != "weapon") {
		slot = item.type;
	} //Easiest solution to the slot:"offhand" challenge [15/11/16]
	if (item.type == "tool") {
		slot = "mainhand";
	}
	if (item.type == "test" && slot != "test") {
		return slot;
	}
	if (
		!in_arr(item.type, [
			"helmet",
			"pants",
			"chest",
			"weapon",
			"amulet",
			"earring",
			"shoes",
			"gloves",
			"ring",
			"shield",
			"belt",
			"source",
			"orb",
			"quiver",
			"cape",
			"misc_offhand",
			"tool",
		])
	) {
		return "no";
	}
	if (slot != item.type && in_arr(item.type, ["shield", "source", "quiver", "misc_offhand"]) && slot != "offhand") {
		return "no";
	}
	if (in_arr(slot, ["weapon", "mainhand", "offhand", "tool"])) {
		if (
			slot == "weapon" &&
			player.slots.mainhand &&
			class_def.mainhand[G.items[player.slots.mainhand.name].wtype] &&
			!player.slots.offhand &&
			class_def.offhand[item.wtype]
		) {
			slot = "offhand";
		} else if (
			slot == "offhand" &&
			(!player.slots.mainhand ||
				(player.slots.mainhand && class_def.mainhand[G.items[player.slots.mainhand.name].wtype])) &&
			class_def.offhand[item.wtype]
		) {
			slot = "offhand";
		} else if (slot == "weapon" || slot == "mainhand") {
			if (class_def.doublehand[item.wtype] && !player.slots.offhand) {
			} else if (!class_def.mainhand[item.wtype]) {
				return "no";
			}
			slot = "mainhand";
		} else {
			return "no";
		}
	} else if (item.type == "shield" || item.type == "misc_offhand") {
		if (
			class_def.offhand[item.type] &&
			!(player.slots.mainhand && class_def.doublehand[G.items[player.slots.mainhand.name].wtype])
		) {
			slot = "offhand";
		} else {
			return "no";
		}
	} else if (item.type == "quiver") {
		if (
			class_def.offhand.quiver &&
			!(player.slots.mainhand && class_def.doublehand[G.items[player.slots.mainhand.name].wtype])
		) {
			slot = "offhand";
		} else {
			return "no";
		}
	} else if (item.type == "source") {
		if (
			class_def.offhand.source &&
			!(player.slots.mainhand && class_def.doublehand[G.items[player.slots.mainhand.name].wtype])
		) {
			slot = "offhand";
		} else {
			return "no";
		}
	} else if (item.type == "ring") {
		if (slot == "ring1" || slot == "ring2") {
		} else if (!player.slots["ring1"]) {
			slot = "ring1";
		} else {
			slot = "ring2";
		}
	} else if (item.type == "earring") {
		if (slot == "earring1" || slot == "earring2") {
		} else if (!player.slots["earring1"]) {
			slot = "earring1";
		} else {
			slot = "earring2";
		}
	} else if (slot != item.type) {
		return "no";
	}
	return slot;
}

function consume(player, num, quantity) {
	var available = player.items[num].q || 1;
	if (quantity > available) {
		exception = not_enough_items;
	}
	if (available == quantity) {
		player.items[num] = null;
		player.esize++;
	} else {
		player.items[num].q -= quantity;
	}
	player.citems[num] = cache_item(player.items[num]);
}

function consume_one(player, num) {
	consume(player, num, 1);
}

function consume_one_by_id(player, id) {
	for (var i = 0; i < player.items.length; i++) {
		if (player.items[i] && player.items[i].name == id) {
			consume_one(player, i);
			return true;
		}
	}
	return false;
}

function create_new_item(name, quantity) {
	var new_item = { name: name };
	if (G.items[name].s) {
		new_item.q = quantity || 1;
	}
	if (G.items[name].upgrade || G.items[name].compound) {
		new_item.level = 0;
	}
	return new_item;
}

function create_new_sitem(item, quantity) {
	let s_item = create_new_item(item.name, quantity);
	if (item.v) {
		s_item.v = item.v;
	}
	if (item.data) {
		s_item.data = item.data;
	}
	if (item.p) {
		s_item.p = item.p;
	}
	if (Array.isArray(item.ps)) {
		s_item.ps = item.ps.slice();
	}
	// Part of an account-locked stack stays locked
	if (item.acl) {
		s_item.acl = item.acl;
	}
	return s_item;
}

function aadd_item(player, new_item) {
	// admin [24/06/23]
	add_item(player, new_item, { announce: false });
	reopen(player, "u+cid+reopen");
}

function add_item(player, new_item, args) {
	// # IMPORTANT: ALWAYS KEEP CAN_ADD_ITEM IN SYNC!
	var done = false;
	var num = 0;
	var a = false;
	if (!args) {
		args = {};
	}
	if (!new_item.name) {
		new_item = create_new_item(new_item, args.q || 1);
	}
	if (args.p) {
		add_item_property(new_item, args.p);
	}
	if (
		(args.m || args.r) &&
		((G.items[new_item.name].upgrade && Math.random() < 1.0 / 500) ||
			(G.items[new_item.name].compound && Math.random() < 1.0 / 20000))
	) {
		add_item_property(new_item, "shiny");
		a = true;
	}
	if (G.items[new_item.name].s) {
		for (var i = 0; i < player.items.length; i++) {
			var item = player.items[i];
			if (can_stack(item, new_item)) {
				if ((args.v && is_in_pvp(player, 1)) || new_item.v) {
					item.v = new Date();
				}
				if (new_item.m) {
					item.m = new_item.m;
				}
				item.q = parseInt((new_item.q || 1) + (item.q || 1)); // to fix the side-effects of not including parseInt on 'sell'/'buy' [22/02/18]
				player.citems[i] = cache_item(player.items[i]);
				done = true;
				num = i;
				break;
			}
		}
	}
	if (!new_item.oo) {
		new_item.oo = player.name;
	}
	if (!done) {
		for (var i = 0; i < player.items.length; i++) {
			var item = player.items[i];
			if (!item) {
				if (args.v && is_in_pvp(player, 1)) {
					new_item.v = new Date();
				}
				player.items[i] = new_item;
				player.citems[i] = cache_item(player.items[i]);
				player.esize--; // esize-- needed for concurrent party chest operations [18/10/18]
				done = true;
				num = i;
				break;
			}
		}
	}
	if (!done) {
		player.items.push(new_item);
		player.citems[player.items.length - 1] = cache_item(player.items[player.items.length - 1]);
		num = player.items.length - 1;
		player.esize--;
	}
	if (
		args.m &&
		player.s.mluck &&
		get_player(player.s.mluck.f) &&
		Math.random() <= 0.02 &&
		can_add_item(get_player(player.s.mluck.f), new_item.name)
	) {
		var mr = get_player(player.s.mluck.f);
		var item = create_new_item(new_item.name);
		item.m = player.name;
		if (new_item.data) {
			item.data = new_item.data;
		} // "cxjar"
		var merchant_num = add_item(mr, item, { m: 1 });
		mr.socket.emit("game_log", item_message("server.item.found", item, {}, { color: "#64B867" }));
		xy_emit(mr, "ui", {
			type: "+M",
			name: mr.name,
			item: cache_item(item),
			num: merchant_num,
			cevent: "mluck",
			event: "mluck",
		});
		resend(mr, "reopen+nc+inv");
	}
	if (args.announce !== false && (a || (a_score[new_item.name] || 0) < G.items[new_item.name].a) && !player.stealth) {
		var event = G.items[new_item.name].event;
		var e_type = "server_found";
		var e_phrase = " found ";
		var item_action = "found";
		if (!args.found) {
			e_type = "server_received";
			e_phrase = " received ";
			item_action = "received";
		}
		if (args.phrase) {
			e_type = "server_received";
			e_phrase = " " + args.phrase.toLowerCase() + " ";
			item_action = { Fished: "fished", Mined: "mined", Glitched: "glitched" }[args.phrase];
		}
		var item_notice = {
			message: player.name + e_phrase + item_to_phrase(new_item),
			color: "#85C76B",
			type: e_type,
			item: cache_item(new_item),
			name: player.name,
			event: event,
		};
		broadcast(
			"server_message",
			item_action
				? item_message("server.item.named_" + item_action, new_item, { player: player.name }, item_notice)
				: item_notice,
		);
		a_score[new_item.name] = (a_score[new_item.name] || 0) + 1.05;
	}
	if (args.log) {
		player.socket.emit("game_response", { response: "add_item", item: new_item });
	}
	return num;
}

function list_to_pseudo_items(list, type, add) {
	var items = [];
	var ex = {};
	if (!type || type == "multi") {
		list.forEach(function (el) {
			if (G.items[el[1]].s) {
				if (ex[el[1]]) {
					ex[el[1]].q += max(1, el[0]);
				} else {
					ex[el[1]] = { name: el[1], q: max(1, el[0]) };
					items.push(ex[el[1]]);
				}
			} else {
				items.push({ name: el[1], q: max(1, el[0]) });
			}
		});
	} else if (type == "chest") {
		list.forEach(function (name) {
			if (G.items[name].s) {
				if (ex[name]) {
					ex[name].q += 1;
				} else {
					ex[name] = create_new_item(name);
					items.push(ex[name]);
				}
			} else {
				items.push(create_new_item(name));
			}
		});
		(add || []).forEach(function (item) {
			items.push(item);
		});
	}
	return items;
}

function bank_add_item(player, slot, new_item) {
	if (!new_item.name) {
		new_item = create_new_item(new_item);
	}
	if (new_item.q) {
		for (var i = 0; i < player.user[slot].length; i++) {
			var item = player.user[slot][i];
			if (can_stack(item, new_item)) {
				item.q = (item.q || 1) + (new_item.q || 1);
				player.cuser[slot][i] = cache_item(player.user[slot][i]);
				return i;
			}
		}
	}
	for (var i = 0; i < player.user[slot].length; i++) {
		var item = player.user[slot][i];
		if (!item) {
			player.user[slot][i] = new_item;
			player.cuser[slot][i] = cache_item(player.user[slot][i]);
			return i;
		}
	}
	player.user[slot].push(new_item);
	const num = player.user[slot].length - 1;
	player.cuser[slot][num] = cache_item(player.user[slot][num]);
	return num;
}

function drop_item_logic(drop, def, pvp) {
	var added = false;
	if (def[1] == "shells") {
		drop.cash += def[2];
	} else if (def[1] == "cxjar") {
		var item = { name: def[1], q: def[2], data: def[3] };
		if (pvp) {
			item.v = new Date();
		}
		for (var i = 0; i < drop.items.length; i++) {
			if (can_stack(drop.items[i], item)) {
				drop.items[i].q += def[2];
				added = true;
				break;
			}
		}
		if (!added) {
			drop.items.push(item);
		}
	} else if (def[1] == "open") {
		chest_exchange(drop, def[2]);
	} else {
		var item = create_new_item(def[1], def[2]);
		if (pvp) {
			item.v = new Date();
		}
		for (var i = 0; i < drop.items.length; i++) {
			if (can_stack(drop.items[i], item)) {
				drop.items[i].q += def[2] ?? 1;
				added = true;
				break;
			}
		}
		if (!added) {
			drop.items.push(item);
		}
	}
}

function drop_one_thing(player, items, args) {
	if (!args) {
		args = {};
	}
	var drop_id = randomStr(30);
	var chest = args.chest || "chest1";
	if (!is_array(items)) {
		items = [items];
	}
	var drop = (chests[drop_id] = args.reserved || { items: [], cash: 0 });
	if (args.character) {
		drop.character = args.character;
		drop.owner = player.owner;
		drop.group = args.group;
	}
	for (var i = 0; i < items.length; i++) {
		if (is_string(items[i])) {
			drop_item_logic(drop, [1, items[i]], is_in_pvp(player, 1));
		}
	}
	drop.gold = args.gold || 0;
	drop.x = args.x !== undefined ? args.x : player.x;
	drop.y = args.y !== undefined ? args.y : player.y;
	drop.map = args.map || player.map;
	drop.in = args.in || player.in;
	drop.chest = chest;
	drop.date = new Date();
	player.socket.emit("drop", {
		x: drop.x,
		y: drop.y,
		items: drop.items.length,
		chest: chest,
		id: drop_id,
		map: drop.map,
		owners: [player.owner],
	});
	return drop_id;
}

function roll_monster_drops(player, monster, drop, share, encouragement, rules) {
	rules = rules || {};
	var is_pvp = encouragement ? encouragement.pvp : is_in_pvp(player, 1);
	var hp_mult = monster.max_hp / 1000;
	var global_mult = monster.mult,
		monster_mult = monster.mult;
	// if(player.level<50 && mode.low49_20xglobal) global_mult=20; - Commented out after SpadarFaar discovered/used it [16/04/19]
	// console.log(global_mult);
	if (monster["1hp"]) {
		global_mult *= 1000;
	}
	if (!rules.table_only && D.drops.maps.global_static && player.tskin != "konami" && B.global_drops) {
		D.drops.maps.global_static.forEach(function (item) {
			if (Math.random() / share / player.luckm / monster.luckx / global_mult < item[0] || mode.drop_all) {
				drop_item_logic(drop, item, is_pvp);
			}
		});
	}
	if (!rules.table_only && D.drops.maps.global && player.tskin != "konami" && B.global_drops) {
		const slice = anniversary_rules.sliceForAccount(player.owner);
		D.drops.maps.global.forEach(function (item) {
			const isSlice = anniversary_rules.SLICES.includes(item[1]);
			if (item[1] === "anniversarygift" || isSlice) {
				if (!anniversary_is_active() || (isSlice && item[1] !== slice)) return;
			}
			if (Math.random() / share / player.luckm / hp_mult / monster.luckx / global_mult < item[0] || mode.drop_all) {
				drop_item_logic(drop, item, is_pvp);
			}
		});
	}
	if (D.drops.maps[monster.map] && player.tskin != "konami") {
		D.drops.maps[monster.map].forEach(function (item) {
			if (Math.random() / share / player.luckm / hp_mult / monster.luckx < item[0] || mode.drop_all) {
				drop_item_logic(drop, item, is_pvp);
			}
		});
	}

	/**
	 * Determines whether an item should drop for a player based
	 * on the drop rate and luck modifiers.
	 * @param {Array} item - An array representing the item to be
	 *                       dropped, where item[0] is the drop rate.
	 * @returns {boolean}  - true if the item should drop,
	 *                       false if the item should NOT drop.
	 * Change Note:
	 * - [7/17/24] - ATLUS - 'temp' monsters should also roll for drops
	 */
	const shouldItemDrop = (item) => {
		// 1) calculate the drop rate
		// 2) calculate & use roll modifier on a random roll (0 <= N < 1)
		// 3) item drops if the calculated falls below the drop rate threshold

		let dropRate = item[0];
		let rollModifier = share * player.luckm * monster.level * monster_mult;
		let playerRoll = Math.random() / rollModifier;

		return playerRoll < dropRate;
	};

	// if(player.level<50 && monster.type=="goo" && mode.low49_200xgoo) monster_mult=200;
	if (D.drops.monsters[monster.type] && player.tskin != "konami") {
		D.drops.monsters[monster.type].forEach(function (item) {
			for (let d = 0; d < (encouragement ? 1 : B.drop_table_multiplier); d++) {
				let itemShouldDrop = shouldItemDrop(item);
				if (itemShouldDrop || mode.drop_all) {
					// /hp_mult - removed [13/07/18]
					drop_item_logic(drop, item, is_pvp);
				}
			}
		});
	}
	if (monster.drops) {
		monster.drops.forEach(function (item) {
			let itemShouldDrop = shouldItemDrop(item);
			if (itemShouldDrop || mode.drop_all) {
				// /hp_mult - removed [13/07/18]
				drop_item_logic(drop, item, is_pvp);
			}
		});
	}
	// Home-server monster-specific drops
	if (
		!rules.table_only &&
		(encouragement ? encouragement.home : has_home_server_bonus(player)) &&
		D.drops.monsters_home_server[monster.type] &&
		player.tskin != "konami"
	) {
		D.drops.monsters_home_server[monster.type].forEach(function (item) {
			let itemShouldDrop = shouldItemDrop(item);
			if (itemShouldDrop || mode.drop_all) {
				drop_item_logic(drop, item, is_pvp);
			}
		});
	}
	if (!rules.table_only && player.tskin == "konami") {
		D.drops.konami.forEach(function (item) {
			if (Math.random() / share / player.luckm / monster.level < item[0] || mode.drop_all) {
				drop_item_logic(drop, item, is_pvp);
			}
		});
	}
}

function drop_something(player, monster, share) {
	if (monster.pet || monster.trap) {
		return;
	}
	achievement_logic_monster_kill(player, monster);
	share = (share === undefined && 1) || share || 0;
	// console.log("share: "+share);
	var drop_id = randomStr(30);
	var drop;
	var chest = "chest3";
	var GOLD = D.monster_gold[monster.type];
	if (B.use_pack_golds && monster.gold) {
		GOLD = monster.gold;
	}

	drop = chests[drop_id] = { items: [], cash: 0 };
	drop.gold =
		round(1 + GOLD * D.drops.gold.base * share + Math.random() * GOLD * D.drops.gold.random * share) *
			monster.level *
			monster.mult || 0; // previously 0.75
	if (monster.extra_gold) {
		drop.egold = (drop.egold || 0) + max(0, monster.extra_gold);
	}
	if (monster.outgoing) {
		drop.egold =
			(drop.egold || 0) +
			min(
				monster.outgoing * B.m_outgoing_gmult,
				G.monsters[monster.type].hp * 0.048 * (gameplay == "hardcore" ? 50 : 1),
			);
	}
	if (drop.egold) {
		drop.egold *= share;
	}
	if (monster.difficulty === 0) {
		drop.gold = drop.egold = 0;
	}
	drop.x = monster.x;
	drop.y = monster.y;
	drop.map = monster.map;
	if (monster["global"]) {
		drop.x = player.x;
		drop.y = player.y;
		drop.map = player.map;
	}
	roll_monster_drops(player, monster, drop, share);
	drop.encouragement_gold = drop.gold;
	if (player.p.first && !player.p.first_drop) {
		player.p.first_drop = true;
		drop.gold += 100000;
		drop.items.push(create_new_item("ringsj"));
		drop.items.push(create_new_item("ringsj"));
		drop.items.push(create_new_item("ringsj"));
		drop.items.push(create_new_item("hpbelt"));
		drop.items.push(create_new_item("gem0"));
	}
	if (Math.random() < D.drops.gold.x10) {
		drop.gold *= 10;
		drop.encouragement_gold *= 10;
		chest = "chest4";
	} // previously 12
	if (Math.random() < D.drops.gold.x50) {
		drop.gold *= 50;
		drop.encouragement_gold *= 50;
		chest = "chest5";
	} // previously 200
	if (drop.items.length || drop.cash) {
		chest = "chest6";
	}
	encouragement_chest(player, monster, drop, share);
	drop.date = new Date();
	if (player.party) {
		var owners = [];
		parties[player.party].forEach(function (name) {
			var current = players[name_to_id[name]];
			if (current && !owners.includes(current.owner)) {
				owners.push(current.owner);
			}
		});
		party_emit(
			player.party,
			"drop",
			{
				x: drop.x,
				y: drop.y,
				items: drop.items.length,
				chest: chest,
				id: drop_id,
				party: player.party,
				map: drop.map,
				owners: owners,
			},
			{ instance: player.in },
		);
	} else {
		player.socket.emit("drop", {
			x: drop.x,
			y: drop.y,
			items: drop.items.length,
			chest: chest,
			id: drop_id,
			map: drop.map,
			owners: [player.owner],
		});
	}
}

function drop_something_hardcore(player, target) {
	var drop_id = randomStr(30);
	var drop;
	drop = chests[drop_id] = { items: [], pvp_items: [], cash: 0 };
	drop.gold = 99;
	drop.x = target.x;
	drop.y = target.y + 10;
	drop.map = target.map;

	target.slots.elixir = target.cslots.elixir = null;

	for (var name in target.slots) {
		if (target.slots[name] && !target.slots[name].b) {
			var prob = 0.1;
			if (name == "mainhand" || name == "offhand") {
				prob = 0.05;
			}
			if (Math.random() < prob) {
				drop.pvp_items.push(target.slots[name]);
				target.slots[name] = target.cslots[name] = null;
			}
		}
	}

	for (var i = 0; i < 42; i++) {
		if (target.items[i]) {
			if (Math.random() < 0.2) {
				drop.pvp_items.push(target.items[i]);
				target.items[i] = target.citems[i] = null;
			} else if (Math.random() < 0.05) {
				target.items[i] = target.citems[i] = null;
			}
		}
	}

	drop.date = new Date();

	if (!drop.pvp_items.length) {
		delete chests[drop_id];
		return;
	}

	if (player.party) {
		var owners = [];
		parties[player.party].forEach(function (name) {
			var current = players[name_to_id[name]];
			if (current && !owners.includes(current.owner)) {
				owners.push(current.owner);
			}
		});
		party_emit(
			player.party,
			"drop",
			{
				x: drop.x,
				y: drop.y,
				items: drop.pvp_items.length,
				chest: "chest8",
				id: drop_id,
				party: player.party,
				map: target.map,
				owners: owners,
			},
			{ instance: player.in },
		);
	} else {
		player.socket.emit("drop", {
			x: drop.x,
			y: drop.y,
			items: drop.pvp_items.length,
			chest: "chest8",
			id: drop_id,
			map: target.map,
			owners: [player.owner],
		});
	}
}

function drop_something_pvp(player, target) {
	var drop_id = randomStr(30);
	var drop;
	drop = chests[drop_id] = { items: [], pvp_items: [], cash: 0, pvp: true };
	drop.gold = 0;
	drop.x = target.x;
	drop.y = target.y + 10;
	drop.map = target.map;

	for (var name in target.slots) {
		if (target.slots[name] && target.slots[name].v && !target.slots[name].b) {
			var prob = 0.5;
			if (name == "mainhand" || name == "offhand") {
				prob = 0.3;
			}
			if (Math.random() < prob) {
				drop.pvp_items.push(target.slots[name]);
				target.slots[name] = target.cslots[name] = null;
			}
		}
	}

	for (var i = 0; i < 42; i++) {
		if (target.items[i] && target.items[i].v) {
			var prob = (target.items[i].q && 0.5) || 0.8;
			if (Math.random() < prob) {
				drop.pvp_items.push(target.items[i]);
				target.items[i] = target.citems[i] = null;
			}
			// else if(Math.random()<0.05) target.items[i]=target.citems[i]=null;
		}
	}

	drop.date = new Date();

	if (!drop.pvp_items.length) {
		delete chests[drop_id];
		return;
	}

	if (player.party) {
		var owners = [];
		parties[player.party].forEach(function (name) {
			var current = players[name_to_id[name]];
			if (current && !owners.includes(current.owner)) {
				owners.push(current.owner);
			}
		});
		party_emit(
			player.party,
			"drop",
			{
				x: drop.x,
				y: drop.y,
				items: drop.pvp_items.length,
				chest: "chest8",
				id: drop_id,
				party: player.party,
				map: target.map,
				owners: owners,
			},
			{ instance: player.in },
		);
	} else {
		player.socket.emit("drop", {
			x: drop.x,
			y: drop.y,
			items: drop.pvp_items.length,
			chest: "chest8",
			id: drop_id,
			map: target.map,
			owners: [player.owner],
		});
	}
}

function monster_hunt_logic(player, monster) {
	var target = monster;
	if (!player.s.monsterhunt || player.s.monsterhunt.sn != region + " " + server_name) {
		return;
	}
	if (player.s.monsterhunt.id == monster.type && player.s.monsterhunt.c) {
		player.s.monsterhunt.c--;
	}
	if (target.level == 1 && player.s.monsterhunt.id == target.type && player.s.monsterhunt.dl) {
		player.s.monsterhunt.dl = false;
		get_monsters(player.s.monsterhunt.id).forEach(function (m) {
			if (!player.s.monsterhunt.dl && m.level > 1) {
				// && !m.target - it was possible to keep a high level monsters aggroed and abuse the system [21/07/23]
				player.s.monsterhunt.dl = true;
				level_monster(m, { delevel: true });
			}
		});
	}
}

function calculate_monster_score(player, monster, share) {
	var score = min(1, monster.mult * 2.2);
	var divider = 1;
	if (!share) {
		share = 0;
	}
	if (monster.cooperative) {
		divider = 2;
	}
	for (var id in players) {
		var current = players[id];
		if (current.id == player.id) {
			continue;
		}
		if (current.owner == player.owner && current.type == "merchant" && simple_distance(current, player) < 600) {
			score -= 0.2 / divider;
		}
		if (
			current.party &&
			current.party == player.party &&
			current.type == "merchant" &&
			simple_distance(current, player) < 600
		) {
			score -= 0.1 / divider;
		} else if (
			current.owner == player.owner &&
			current.party == player.party &&
			simple_distance(current, player) < 600 &&
			current.type != "merchant"
		) {
			score += 0.3 / divider;
		} else if (
			current.owner == player.owner &&
			current.party &&
			current.party == player.party &&
			current.type != "merchant"
		) {
			score += 0.3 / divider;
		} // originally 0.25
	}
	if (simple_distance(player, monster) > 600 && share < 0.01) {
		score -= 0.3 / divider;
	}
	if (player.type == "merchant" && player.party) {
		score /= 2;
	}
	if (score < 0) {
		score = 0;
	}
	if (gameplay == "hardcore") {
		score *= 10000;
	}
	return score;
}

function issue_monster_awards(monster) {
	var total = 0.1;
	var total_characters = 0;
	for (var name in monster.points) {
		var current = players[name_to_id[name]];
		if (current) {
			//  && current.map==monster.map
			total += Math.pow(max(0, monster.points[name]), 0.65); // An attempt to soften the gap between strong and weak players [12/02/26]
		}
	}
	for (var name in monster.points) {
		if (!players[name_to_id[name]]) continue;
		var share = Math.pow(max(0, monster.points[name]), 0.65) / total;
		if (share > 0.0008) {
			total_characters += 1;
		}
	}
	B.drop_table_multiplier = parseInt(1 + Math.floor(total_characters / 10));
	for (var name in monster.points) {
		var current = players[name_to_id[name]];
		var share = Math.pow(max(0, monster.points[name]), 0.65) / total;
		if (current && share > 0.0025) {
			current.socket.emit("kill_credit", {
				mtype: monster.type,
			});
			//  && current.map==monster.map
			if (monster.rbuff && G.conditions[monster.rbuff]) {
				current.s[monster.rbuff] = { ms: G.conditions[monster.rbuff].duration };
			}
			if (monster.cbuff) {
				for (var i = 0; i < monster.cbuff.length; i++) {
					if (current.level <= monster.cbuff[i][0] && G.conditions[monster.cbuff[i][1]]) {
						current.s[monster.cbuff[i][1]] = { ms: G.conditions[monster.cbuff[i][1]].duration };
						break;
					}
				}
			}
			if (G.monsters[monster.type]["1hp"]) {
				drop_something(current, monster);
			} else {
				drop_something(current, monster, share);
			}
			var score = calculate_monster_score(current, monster, share);
			current.p.stats.monsters[monster.type] = (current.p.stats.monsters[monster.type] || 0) + 1;
			current.p.stats.monsters_diff[monster.type] = (current.p.stats.monsters_diff[monster.type] || 0) + (score - 1);
			current.monster_stats_dirty = true;
			monster_hunt_logic(current, monster, share);
			if (current.type == "merchant") {
				continue;
			}
			var cxp = encouragement_xp(current, monster, round(monster.xp * share * current.xpm), share);
			current.xp += cxp;
			if (current.t) {
				current.t.xp += cxp;
			}
			delete current.s.coop;
			resend(current, "u+cid");
		}
	}
	B.drop_table_multiplier = 1;
}

function issue_monster_award(monster, award) {
	graveyard_fallen(monster);
	if (monster.cooperative) {
		return issue_monster_awards(monster);
	}
	var player = (award && award.player) || players[name_to_id[monster.target]];
	if (!player) {
		return;
	}
	// if(gameplay=="test" && player.level<80) player.level+=1;
	stats.kills[monster.type]++;
	if (!award || award.drop !== false) drop_something(player, monster);
	if (!player.party && !award?.members) {
		player.socket.emit("kill_credit", {
			mtype: monster.type,
		});

		if (monster.rbuff && G.conditions[monster.rbuff]) {
			player.s[monster.rbuff] = { ms: G.conditions[monster.rbuff].duration };
		}
		if (monster.cbuff) {
			for (var i = 0; i < monster.cbuff.length; i++) {
				if (player.level <= monster.cbuff[i][0] && G.conditions[monster.cbuff[i][1]]) {
					player.s[monster.cbuff[i][1]] = { ms: G.conditions[monster.cbuff[i][1]].duration };
					break;
				}
			}
		}
		var score = calculate_monster_score(player, monster);
		player.p.stats.monsters[monster.type] = (player.p.stats.monsters[monster.type] || 0) + 1;
		player.p.stats.monsters_diff[monster.type] = (player.p.stats.monsters_diff[monster.type] || 0) + (score - 1);
		player.monster_stats_dirty = true;
		monster_hunt_logic(player, monster);
		if (player.type == "merchant") {
			return;
		}
		var cxp = encouragement_xp(player, monster, monster.xp * player.xpm * monster.mult, 1);
		player.xp += cxp;
		if (player.t) {
			player.t.xp += cxp;
		}
		player.cid++;
		player.u = true;
		calculate_player_stats(player);
	} else {
		var xp = monster.xp;
		// xp*=[1,1,0.70,0.5,0.4,0.32,0.26,0.24,0.24,0.24,0.24,0.24][parties[player.party].length];
		// original: [1,1,0.8,0.7,0.65,0.5,0.4,0.3,0.3,0.3,0.3,0.3]
		// xp=round(xp);
		(award?.members || parties[player.party]).forEach(function (name) {
			var current = players[name_to_id[name]];
			if (!current) {
				return;
			}
			current.socket.emit("kill_credit", {
				mtype: monster.type,
			});
			var share = award?.share ?? current.share;
			var cxp = round(xp * current.xpm * share);
			if (monster.rbuff && G.conditions[monster.rbuff]) {
				current.s[monster.rbuff] = { ms: G.conditions[monster.rbuff].duration };
			}
			var score = calculate_monster_score(current, monster);
			current.p.stats.monsters[monster.type] = (current.p.stats.monsters[monster.type] || 0) + 1;
			current.p.stats.monsters_diff[monster.type] = (current.p.stats.monsters_diff[monster.type] || 0) + (score - 1);
			current.monster_stats_dirty = true;
			monster_hunt_logic(current, monster);
			if (current.type == "merchant") {
				return;
			}
			cxp = encouragement_xp(current, monster, cxp * monster.mult, share);
			current.xp += cxp;
			if (current.t) {
				current.t.xp += cxp;
			}
			current.cid++;
			current.u = true;
			calculate_player_stats(current);
			if (current != player) {
				current.socket.emit("player", player_to_client(current));
			}
			// current.socket.emit("game_log",{message:xp+" XP",color:"#416F3A"});
			disappearing_text(current.socket, current, "+" + cxp, {
				map: current.map,
				color: "#753D8C",
				size: "large",
				nv: 1,
			}); //party:player.party, - better send it to individuals and multiply on client with a setting [19/08/16]
		});
	}
}

function kill_monster(attacker, target) {
	if (is_cavalry(attacker)) attacker = cavalry_reward_player(attacker, target);
	if (cave_death(attacker, target)) return;
	if (target.dead) {
		return;
	} // [04/02/23]
	var no_decrease = false;
	if (attacker) {
		if (!attacker.party) {
			attacker.socket.emit("game_log", kill_message(attacker.name, target.type, true));
		} // tut("killagoo") on game.js
		else {
			party_emit(attacker.party, "game_log", kill_message(attacker.name, target.type, false));
		}
		if (B.free_last_hits && target.target && target.target != attacker.name) {
			stop_pursuit(target, { force: true, cause: "kill_monster call" });
		}
		if (!target.target) {
			target_player(target, attacker, 1);
			no_decrease = true;
		}
	}
	issue_monster_award(target);
	if (cavalry_cleared_spawn(target)) target.cavalry_cleared = true;
	remove_monster(target, { no_decrease: no_decrease });
}

function player_rip_logic(player) {
	if (!player.rip && player.hp <= 0) {
		defeat_player(player);
		rip(player);
	}
}

function pwn_routine(victor, target) {
	if (generated_entry(target) || victor.name == target.name) {
		rip(target);
		resend(target, "u+cid");
		return;
	}
	issue_player_award(victor, target);
	rip(target);
	instance_emit(
		target.in,
		"server_message",
		localization.message(
			"server.server_message.pwned",
			{ victor: String(victor.name), target: String(target.name) },
			{ color: (victor.team && colors[victor.team]) || "gray" },
		),
	);
	if (target.map == "arena") {
		xy_emit(
			npcs.pvp,
			"chat_log",
			localization.message(
				"server.chat_log.pwned",
				{ victor: String(victor.name), target: String(target.name) },
				{ owner: npcs.pvp.name, id: "pvp" },
			),
		);
	}
}

function issue_player_award(attacker, target) {
	if (attacker.map == "duelland") {
		if (target.duel) {
			duel_defeat(target);
		}
		return;
	}
	if (attacker.map == "abtesting" && attacker.team != target.team) {
		if (E.abtesting) {
			E.abtesting[attacker.team]++;
			item_achievement_increment(attacker, attacker.slots.orb, "abtesting");
			// instance_emit(attacker.map,"game_event",{name:"ab_score",A:E.abtesting.A,B:E.abtesting.B,win:attacker.name,lose:target.name,color:attacker.team});
			broadcast_e();
		}
		return;
	}
	var lost_xp = floor(min(max((target.max_xp * 0.01) / 10, (target.xp * 0.02) / 10), target.xp));

	var lost_gold = 100;
	var gain_gold = 100;
	if (target.level >= 10) {
		lost_gold = 1000;
	}
	if (target.level >= 20) {
		lost_gold = 5000;
	}
	if (target.level >= 30) {
		lost_gold = 12500;
	}
	if (target.level >= 40) {
		lost_gold = 25000;
	}
	if (target.level >= 50) {
		lost_gold = 50000;
	}
	if (target.level >= 55) {
		lost_gold = 75000;
	}
	if (target.level >= 60) {
		lost_gold = 125000;
	}
	if (target.level >= 65) {
		lost_gold = 250000;
	}
	if (target.level >= 70) {
		lost_gold = 500000;
	}
	if (target.level >= 75) {
		lost_gold = 1000000;
	}

	lost_gold = min(lost_gold, max(attacker.gold, 10000) * 4) || 0;
	lost_xp = round(min(lost_xp, max(attacker.xp / 15.0, 50000))) || 0;

	if (G.maps[attacker.map].safe_pvp && !is_pvp) {
		lost_gold = 0;
		lost_xp = 0;
	}

	if (gameplay == "hardcore") {
		lost_gold = round(target.gold * 0.8);
		lost_xp = target.xp;
		for (var i = 1; i <= B.hlevel_loss; i++) {
			if (target.level - i > 0) {
				lost_xp += G.levels[target.level - i + ""];
			}
		}
		target.level = max(1, target.level - B.hlevel_loss);
	}

	lost_gold = min(target.gold, lost_gold);
	gain_gold = round(lost_gold * 0.9);

	if (target.type == "merchant") {
		lost_xp = 0;
	}
	if (gameplay != "hardcore" && gameplay != "test" && is_same(attacker, target, 1)) {
		lost_gold = gain_gold = 0;
		lost_xp = 0;
	}

	if (!is_same(attacker, target, 1)) {
		attacker.kills++;
	}

	if (mode.log_pvp) {
		appengine_log("pvp", attacker.name + " pwned " + target.name + " For " + lost_gold + " Gold " + lost_xp + " XP");
	}
	pwns[pend++ % 200] = [attacker.name, target.name];

	target.socket.emit(
		"game_log",
		localization.message("server.game_log.slain_by", { attacker: String(attacker.name) }, { color: "#F12F02" }),
	);
	var tome_gold = 0;
	var psize = 1;
	if (lost_xp) {
		for (var i = 0; i < target.isize; i++) {
			if (target.items[i] && target.items[i].name == "xptome") {
				lost_xp = floor(lost_xp / 50);
				consume_one(target, i);
				if (gameplay != "hardcore" && gameplay != "test") tome_gold = G.items.xptome.gold_reward;
				target.to_reopen = true;
				target.socket.emit(
					"game_log",
					localization.message("server.game_log.a_tome_fades_away", {}, { color: "#B5C09C" }),
				);
				break;
			}
		}
	}

	target.gold -= lost_gold;
	lost_xp = floor(lost_xp / max(1, (target.p && target.p.max_xp_multiplier) || 1));
	target.xp -= lost_xp;
	if (target.xp < 0) {
		target.xp = 0;
	}
	target.socket.emit(
		"game_log",
		localization.message("server.game_log.lost_gold", { amount: String(to_pretty_num(lost_gold)) }),
	);
	target.socket.emit(
		"game_log",
		localization.message("server.game_log.lost_experience", { amount: String(to_pretty_num(lost_xp)) }),
	);
	target.socket.emit("disappearing_text", {
		message: "-" + lost_xp,
		x: target.x,
		y: target.y - 30,
		args: { color: colors.party_xp },
	});

	if (gameplay == "hardcore") {
		drop_something_hardcore(attacker, target);
	}
	if (is_in_pvp(target)) {
		drop_something_pvp(attacker, target);
	}

	// A consumed tome pays its bounty once to the victor, before ordinary party loot is divided.
	if (tome_gold) {
		attacker.gold += tome_gold;
		attacker.socket.emit(
			"game_log",
			localization.message("server.game_log.received_gold_from_the_tome", { amount: String(to_pretty_num(tome_gold)) }),
		);
	}

	if (!attacker.party) {
		if (attacker.type == "merchant") {
			lost_xp = 0;
		}
		attacker.gold += gain_gold;
		attacker.xp += round(lost_xp * 0.95);
		attacker.socket.emit(
			"game_log",
			localization.message("server.game_log.pwned", { target: String(target.name) }, { color: "#67C051" }),
		);
		attacker.socket.emit(
			"game_log",
			localization.message("server.game_log.looted_gold", { amount: String(to_pretty_num(gain_gold)) }),
		);
		attacker.socket.emit("disappearing_text", {
			message: "+" + gain_gold,
			x: target.x,
			y: target.y - 40,
			args: { color: "+gold", size: "large" },
		});
		attacker.socket.emit(
			"game_log",
			localization.message("server.game_log.gained_experience", {
				amount: String(to_pretty_num(round(lost_xp * 0.95))),
			}),
		);
		attacker.socket.emit("disappearing_text", {
			message: "+" + lost_xp,
			x: target.x,
			y: target.y - 30,
			args: { color: colors.party_xp },
		});
	} else {
		var name = attacker.name;
		lost_xp = floor((lost_xp * 0.92) / parties[attacker.party].length);
		gain_gold = floor(gain_gold / parties[attacker.party].length);
		parties[attacker.party].forEach(function (a_name) {
			var attacker = players[name_to_id[a_name]];
			if (!attacker) return; // party member already disconnected
			attacker.gold += gain_gold;
			if (attacker.type != "merchant") {
				attacker.xp += lost_xp;
			}
			attacker.socket.emit(
				"game_log",
				localization.message(
					"server.game_log.pwned_2",
					{ name: String(name), target: String(target.name) },
					{ color: "#67C051" },
				),
			);
			attacker.socket.emit(
				"game_log",
				localization.message("server.game_log.looted_gold", { amount: String(to_pretty_num(gain_gold)) }),
			);
			attacker.socket.emit("disappearing_text", {
				message: "+" + gain_gold,
				x: target.x,
				y: target.y - 40,
				args: { color: "+gold", size: "large" },
			});
			if (attacker.type != "merchant") {
				attacker.socket.emit(
					"game_log",
					localization.message("server.game_log.gained_experience", { amount: String(to_pretty_num(lost_xp)) }),
				);
				attacker.socket.emit("disappearing_text", {
					message: "+" + lost_xp,
					x: target.x,
					y: target.y - 30,
					args: { color: colors.party_xp },
				});
			}
		});
	}
}

function commence_attack(attacker, target, atype) {
	if (instance_is_frozen(attacker) || instance_is_frozen(target))
		return { failed: true, reason: "cave_paused", place: atype };
	if (!cavalry_attack_valid(attacker, target)) return { failed: true, reason: "target_gone" };
	if ((attacker.zone_actor || target.zone_actor) && G.skills[atype].hostile && !cave_hostile(attacker, target))
		return { failed: true, reason: "friendly_target", place: atype, id: target.id };
	if (
		atype === "rimeshell" ||
		(atype === "rimeshatter" &&
			(!attacker.is_monster ||
				attacker.type !== "rimedjinn" ||
				!target.is_player ||
				target.npc ||
				target.rip ||
				target.map !== attacker.map ||
				target.in !== attacker.in ||
				is_invis(target) ||
				is_invinc(target) ||
				distance(attacker, target) >= G.skills.rimeshatter.range))
	) {
		return { failed: true, reason: "skill_cant_use", place: atype, id: target.id };
	}
	// Direct attack callers must also have the required offhand equipped.
	if (G.skills[atype].offhand_type && !skill_offhand_matches(attacker, G.skills[atype])) {
		return { failed: true, reason: "skill_cant_slot", place: atype, id: target.id };
	}
	var attack = attacker.attack;
	var mp_cost = 0;
	var info = {
		apiercing: 0,
		rpiercing: 0,
		damage_type: attacker.damage_type,
		heal: false,
		lines: true,
		positive: false,
		first_attack: 0,
		procs: false,
		conditions: [],
	}; // server projectile

	if (!G.skills[atype].hostile) {
		info.positive = true;
	}

	// TARGET CHANGE
	if (attacker.is_player) {
		attacker.target = target.id;
	}

	// FAILURE SCENARIOS
	if (
		attacker.type == "merchant" &&
		!G.skills[atype].merchant_use &&
		!(atype == "attack" && attacker.slots.mainhand && G.items[attacker.slots.mainhand.name].wtype == "dartgun")
	) {
		attacker.socket.emit("game_response", { response: "attack_failed", id: target.id });
		return { failed: true, reason: "merchant", place: atype, id: target.id };
	}
	if (
		mode.pvp_level_gap &&
		attacker.is_player &&
		target.is_player &&
		!info.positive &&
		abs(attacker.level - target.level) > 10
	) {
		attacker.socket.emit("game_response", { response: "attack_failed", id: target.id, reason: "level" });
		return { failed: true, reason: "level_gap", place: atype, id: target.id };
	}

	var dist = distance(attacker, target);
	var def = { hid: attacker.id, source: atype, projectile: null };

	// PROJECTILE LOGIC
	if (attacker.is_monster) {
		def.projectile = G.monsters[attacker.type].projectile || "stone";
	}
	if (attacker.is_player && G.classes[attacker.type].projectile) {
		def.projectile = G.classes[attacker.type].projectile;
	}
	if (attacker.projectile) {
		def.projectile = attacker.projectile;
	}
	if (attacker.slots && attacker.slots.mainhand && G.items[attacker.slots.mainhand.name].projectile) {
		def.projectile = G.items[attacker.slots.mainhand.name].projectile;
	}
	if (attacker.tskin == "konami") {
		def.projectile = "stone_k";
	}
	if ((atype != "attack" || !def.projectile || atype == "heal") && G.skills[atype].projectile) {
		def.projectile = G.skills[atype].projectile;
	}

	// DAMAGE TYPE LOGIC
	if (attacker.is_monster && G.monsters[attacker.type].damage_type) {
		info.damage_type = G.monsters[attacker.type].damage_type;
	}
	if (attacker.is_player && G.classes[attacker.type].damage_type) {
		info.damage_type = G.classes[attacker.type].damage_type;
	}
	if (attacker.is_player && attacker.slots.mainhand && G.items[attacker.slots.mainhand.name].damage_type) {
		info.damage_type = G.items[attacker.slots.mainhand.name].damage_type;
	}
	if (atype != "attack" && G.skills[atype].damage_type) {
		info.damage_type = G.skills[atype].damage_type;
	}

	// PROCS
	if (atype !== "rimeshatter" && (!attacker.is_player || G.skills[atype].procs)) {
		info.procs = true;
	}

	// HEAL / POSITIVE
	if (
		G.skills[atype].heal ||
		(attacker.is_player && attacker.slots.mainhand && attacker.slots.mainhand.name == "cupid")
	) {
		info.heal = true;
		info.positive = true;
	}
	// Every hit on the frozen Reindeer warms it up instead, with the healing light
	if (reindeer_rescue.heals(attacker, target)) {
		info.heal = true;
		info.positive = true;
		info.procs = false;
		def.projectile = "plight";
	}

	if ((attacker.is_player && target.is_player && !is_in_pvp(target, true) && !info.positive) || target.npc) {
		attacker.socket.emit("game_response", { response: "attack_failed", id: target.id });
		return { failed: true, reason: "no_pvp", place: atype, id: target.id };
	}
	// A healing weapon must not bypass Purify's PvE target restriction.
	if (
		atype === "purify" &&
		attacker.is_player &&
		target.is_player &&
		!is_in_pvp(target, true) &&
		attacker !== target &&
		!(attacker.owner && attacker.owner === target.owner) &&
		!(attacker.party && attacker.party === target.party) &&
		!(attacker.team && attacker.team === target.team) &&
		!(attacker.guild && attacker.guild === target.guild)
	) {
		attacker.socket.emit("game_response", { response: "attack_failed", id: target.id });
		return { failed: true, reason: "no_pvp", place: atype, id: target.id };
	}

	// DAMAGE
	if (G.skills[atype].damage) {
		attack = G.skills[atype].damage;
	}

	// SKILL MP
	if (G.skills[atype].mp) {
		mp_cost = G.skills[atype].mp;
	}

	if (info.procs && attacker.s.poisonous) {
		info.conditions.push("poisoned");
	}

	if (atype == "heal") {
		attack = attacker.heal || attacker.attack;
		mp_cost = attacker.mp_cost;
	} else if (
		attacker.is_player &&
		(atype == "attack" ||
			atype == "3shot" ||
			atype == "5shot" ||
			atype == "fanofknives" ||
			atype == "cleave" ||
			atype == "shadowstrike")
	) {
		var mp_mult = 1;
		var att_mult = 1;
		if (atype == "3shot") {
			mp_mult = 0;
			att_mult = 0.7;
		}
		if (atype == "5shot") {
			mp_mult = 0;
			att_mult = 0.5;
		}
		if (atype == "fanofknives") {
			mp_mult = 0;
			att_mult = G.skills[atype].damage_multiplier;
		}
		if (atype == "cleave") {
			mp_mult = 0.02;
			info.lines = false;
			att_mult = 0.1 + Math.random() * 0.8;
			def.aoe = true;
			attacker.first = true;
		}
		if (atype == "shadowstrike") {
			mp_mult = 0;
			info.lines = false;
			att_mult = (0.2 + Math.random() * 1.2) * ((Math.random() < 0.05 && 12) || 1);
			def.aoe = true;
		}
		if (attacker.mp < attacker.mp_cost * mp_mult) {
			attacker.socket.emit("game_response", { response: "no_mp" });
			return { failed: true, reason: "no_mp", place: atype, id: target.id };
		}
		mp_cost = parseInt(attacker.mp_cost * mp_mult);
		attack = attacker.attack * att_mult;
	} else if (atype == "piercingshot") {
		info.apiercing = 500;
		attack = attacker.attack * 0.75;
	} else if (atype == "arcane_needle") {
		info.rpiercing = G.skills.arcane_needle.rpiercing;
		info.no_reflection = true;
		attack = attacker.attack * G.skills.arcane_needle.damage_multiplier;
	} else if (atype == "partyheal") {
		if (attacker.level >= 80) {
			attack = 800;
		} else if (attacker.level >= 72) {
			attack = 720;
		} else if (attacker.level >= 60) {
			attack = 600;
		} else {
			attack = 400;
		}
	} else if (atype == "selfheal") {
		if (attacker.level >= 80) {
			attack = 800;
		} else if (attacker.level >= 72) {
			attack = 720;
		} else if (attacker.level >= 60) {
			attack = 600;
		} else {
			attack = 400;
		}
	} else if (atype == "taunt") {
		if (
			target.is_monster &&
			target.target &&
			get_player(target.target) &&
			is_same(attacker, get_player(target.target), 1)
		) {
			stop_pursuit(target, { redirect: true, cause: "taunt redirect" });
			target_player(target, attacker);
		}
	} else if (atype == "curse") {
		attack = 0;
		info.conditions.push("cursed");
	} else if (atype == "burst") {
		if (attacker.mp < 1) {
			attacker.socket.emit("game_response", { response: "no_mp" });
			return { failed: true, reason: "no_mp", place: atype, id: target.id };
		}
		attack = attacker.mp * G.skills.burst.ratio;
		mp_cost = attacker.mp;
	} else if (atype == "cburst") {
		var mp_cutoff = attacker.next_mp;
		var mp = attacker.next_mp;
		if (attacker.mp < mp_cutoff) {
			attacker.socket.emit("game_response", { response: "no_mp" });
			return { failed: true, reason: "no_mp", place: atype, id: target.id };
		}
		attack = mp * G.skills.cburst.ratio;
		mp_cost = mp;
		attacker.first = true;
	} else if (atype == "purify") {
		def.purify = true;
	} else if (atype == "frostball") {
		info.conditions.push("frozen");
	} else if (atype == "fireball") {
		info.conditions.push("burned");
	} else if (atype == "supershot") {
		attack = attacker.attack * 1.5;
		// if(attacker.slots.mainhand && attacker.slots.mainhand.name=="cupid") info.heal=info.positive=true,def.projectile=G.items.cupid.projectile;
	} else if (atype == "snowball") {
		if (target.is_monster && attacker.a.freeze && attacker.a.freeze.attr0) {
			attack += 10 * attacker.a.freeze.attr0 * attacker.a.freeze.attr0;
		}
		if (target.is_monster || is_in_pvp(attacker, true)) {
			info.conditions.push("frozen");
		}
	} else if (atype == "shield_slam") {
		var shield_skill = G.skills[atype];
		attack =
			attacker.attack * shield_skill.damage_multiplier +
			Math.min(Math.max(attacker.armor || 0, 0), shield_skill.armor_cap) * shield_skill.armor_multiplier;
	} else if (atype == "quickpunch" || atype == "quickstab" || atype == "smash") {
		attack = attacker.attack * G.skills[atype].damage_multiplier;
	} else if (atype == "mentalburst") {
		attack = attacker.attack * G.skills[atype].damage_multiplier;
	} else if (atype == "poisonarrow") {
		if (!in_arr("poisoned", info.conditions)) info.conditions.push("poisoned");
	} else if (attacker.is_monster && atype !== "rimeshatter") {
		var rng = parseInt(Math.random() * 100 - 50);
		attacker.last.attack = future_ms(rng);
	}

	if (atype != "attack" && target.immune && (!G.skills[atype] || !G.skills[atype].pierces_immunity)) {
		disappearing_text(target.socket, target, localization.message("server.floating.immune", {}), {
			xy: 1,
			color: "evade",
			nv: 1,
			from: attacker.id,
		});
		return { failed: true, reason: "skill_immune", place: atype, id: target.id };
	}

	if (
		(!info.positive &&
			((attacker.is_player && G.maps[attacker.map].safe) ||
				(!mode.friendly_fire &&
					(!attacker.team || attacker.team != target.team) &&
					((attacker.party && attacker.party == target.party) ||
						(attacker.guild && attacker.guild == target.guild))))) ||
		(attacker.map == "duelland" && (!attacker.duel || !target.duel))
	) {
		attacker.socket.emit("game_response", { response: "friendly", id: target.id });
		return { failed: true, reason: "friendly", place: atype, id: target.id };
	}

	direction_logic(attacker, target);

	if (mp_cost && attacker.first && !attacker.is_npc) {
		consume_mp(attacker, mp_cost, atype != "attack" && atype != "heal" && target);
	}
	attacker.first = false;

	if (attacker.is_player) {
		attacker.c = {};
		attacker.to_resend = "u+cid";
		if (attacker.p && attacker.p.stand) {
			attacker.p.stand = false;
		}
		step_out_of_invis(attacker);
		if (attacker.type == "merchant") {
			var gold = parseInt(attack * 2);
			attack = parseInt(min(attack, attacker.gold / 2));
			attacker.gold = max(0, attacker.gold - gold);
			attacker.to_resend += "+reopen";
		}
	}

	if (info.procs) {
		["crit", "critdamage", "explosion", "blast", "lifesteal", "manasteal"].forEach(function (p) {
			if (attacker[p]) {
				info[p] = attacker[p];
			}
		});
	}
	["apiercing", "rpiercing", "miss"].forEach(function (p) {
		if (attacker[p]) {
			info[p] = (info[p] || 0) + attacker[p];
		}
	});
	if (
		info.procs &&
		attacker.a.freeze &&
		Math.random() < (attacker.a.freeze.attr0 * (G.maps[attacker.map].freeze_multiplier || 1)) / 100.0
	) {
		info.conditions.push("frozen");
	}
	if (
		info.procs &&
		attacker.a.poison &&
		Math.random() < (attacker.a.poison.attr0 * (G.maps[attacker.map].poison_multiplier || 1)) / 100.0
	) {
		info.conditions.push("poisoned");
	}
	if (
		info.procs &&
		attacker.a.burn &&
		info.procs &&
		Math.random() < (attacker.a.burn.attr0 * (G.maps[attacker.map].burn_multiplier || 1)) / 100.0
	) {
		info.conditions.push("burned");
	}
	if (info.procs && attacker.a.weave && info.procs) {
		info.conditions.push("woven");
	}
	if (info.procs && attacker.stun && Math.random() < attacker.stun / 100.0 && info.damage_type == "physical") {
		info.conditions.push("stunned");
	}
	// Rare accessory passives: attr0 is the chance per hit. Heals and other positive actions never roll them.
	if (info.procs && !info.heal && !info.positive) {
		if (attacker.a.petrify && Math.random() < attacker.a.petrify.attr0 / 100.0) {
			info.conditions.push("stoned");
		}
		if (attacker.a.hex && Math.random() < attacker.a.hex.attr0 / 100.0) {
			info.conditions.push("cursed");
		}
		if (attacker.a.shatter && info.damage_type == "magical" && Math.random() < attacker.a.shatter.attr0 / 100.0) {
			info.conditions.push("exposed");
		}
		if (attacker.a.sunder && info.damage_type == "physical" && Math.random() < attacker.a.sunder.attr0 / 100.0) {
			info.conditions.push("sundered");
		}
	}

	var pid = randomStr(6);
	info.first_attack = info.attack = attack;
	info.def = def;
	def.damage_type = info.damage_type;
	def.pid = pid;
	info.attacker = attacker;
	info.target = target;
	info.atype = atype;
	if (is_cavalry(attacker)) info.cavalry_call = attacker.cavalry_call;
	projectiles[pid] = info;

	var action = {
		attacker: attacker.id,
		target: target.id,
		type: atype,
		source: atype,
		x: target.x,
		y: target.y,
		eta: 0,
		m: target.m,
		pid: pid,
	};
	if (atype == "shield_slam") {
		// Capture the equipped item at cast time; do not expose other item data.
		action.shield = { name: attacker.slots.offhand.name, level: attacker.slots.offhand.level || 0 };
	}
	if (attacker.volley_offset) action.origin_offset = attacker.volley_offset;

	if (def.projectile) {
		action.projectile = def.projectile;
		if (target.is_monster && G.monsters[target.type].escapist) {
			var dampened = false;
			for (var id in instances[target.in].monsters) {
				var m = instances[target.in].monsters[id];
				if (m.type == "fieldgen0" && point_distance(target.x, target.y, m.x, m.y) < 300) {
					target.s.dampened = { ms: 2000 };
					add_condition(target, "dampened", { ms: 2000 });
					dampened = true;
				}
			}
			if (!dampened) {
				port_monster(target, random_place(target.map));
			}
		}
	}

	if (!(G.projectiles[def.projectile] && G.projectiles[def.projectile].instant)) {
		action.eta = Math.floor((1000 * dist) / G.projectiles[def.projectile].speed);
	} else {
		action.instant = true;
	}

	info.eta = future_ms(action.eta);
	projectiles_due.push(+info.eta, pid);

	if (info.heal) {
		action.heal = attack;
	} else if (attack) {
		action.damage = attack;
	}
	if (info.positive) {
		action.positive = true;
	}
	if (info.conditions.length) {
		action.conditions = info.conditions;
	}
	info.action = action;
	xy_emit(attacker, "action", action, target.id);

	if (!action.eta) {
		projectiles_loop();
	}

	action.response = "data";
	action.place = atype;

	return action;
}

function skill_offhand_matches(player, skill) {
	var offhand = player.slots && player.slots.offhand;
	return !!(offhand && G.items[offhand.name] && G.items[offhand.name].type === skill.offhand_type);
}

// Intervene, Command and Pull: the player a monster is attacking. Cave creatures hunt their prey instead of a target name.
function paladin_victim(monster) {
	if (monster.zone_actor) {
		var prey = monster.zone_actor.prey;
		return prey && prey.is_player ? prey : null;
	}
	return monster.target ? get_player(monster.target) : null;
}

// A Paladin may take a monster that is idle, already on them, or attacking a friendly player, never another party's
// fight (the rule Taunt and Agitate follow). In the cave, only a creature that would hunt the Paladin.
function paladin_can_take(player, monster) {
	if (!monster || monster.dead || monster.pet || monster.trap || monster.peaceful || monster.s.charmed) return false;
	var victim = paladin_victim(monster);
	if (victim && !is_same(player, victim, 1)) return false;
	if (monster.zone_actor) return cave_hostile(monster, player);
	return !monster.target || !!victim;
}

// Turns the monster on the Paladin. Command and Pull also make it Compelled: +40 Speed while it rushes in.
function paladin_take(player, monster, skill) {
	if (monster.zone_actor || monster.target != player.name) {
		if (monster.target) stop_pursuit(monster, { redirect: true, cause: skill + " redirect" });
		target_player(monster, player);
	}
	if (G.skills[skill].condition == "compelled") add_condition(monster, "compelled");
	calculate_monster_stats(monster);
}

function paladin_damage_mp(player, hp_loss, skill_name) {
	if (!player || player.type != "paladin" || player.rip || player.hp <= 0 || !Number.isFinite(hp_loss) || hp_loss <= 0)
		return 0;
	var levels = G.skills[skill_name].mp_return_levels;
	var ratio = 0;
	for (var i = 0; i < levels.length; i++) {
		if (player.level >= levels[i][0]) ratio = levels[i][1];
	}
	var restored = Math.max(0, Math.min(Math.floor(hp_loss * ratio), Math.floor(player.max_mp - player.mp)));
	if (!Number.isFinite(restored) || !restored) return 0;
	player.mp += restored;
	return restored;
}

function toggle_paladin_shield(player, skill_name) {
	var skill = G.skills[skill_name];
	var active = !!player.s[skill.condition];
	delete player.s[skill.exclusive_condition];
	if (active) delete player.s[skill.condition];
	else player.s[skill.condition] = { ms: skill.duration };
}

function guardians_oath_source(target) {
	var oath = target && target.s && target.s.guardians_oath;
	if (!oath || oath.ms <= 0 || !oath.f) return null;
	var guardian = get_player(oath.f);
	if (
		!guardian ||
		guardian == target ||
		guardian.type != "paladin" ||
		guardian.rip ||
		guardian.hp <= 1 ||
		guardian.in != target.in ||
		!is_same(guardian, target, 3) ||
		distance(guardian, target) > G.skills.guardians_oath.link_range
	)
		return null;
	return guardian;
}

function end_guardians_oath(target) {
	if (!target || !target.s || !target.s.guardians_oath) return;
	delete target.s.guardians_oath;
	target.cid++;
	target.u = true;
}

function active_guardians_oath_target(guardian) {
	for (var id in players) {
		var target = players[id];
		if (!target || !target.s || !target.s.guardians_oath || target.s.guardians_oath.f != guardian.name) continue;
		if (guardians_oath_source(target) == guardian) return target;
		end_guardians_oath(target);
		resend(target, "u+cid");
	}
	return null;
}

function redirect_guardians_oath_damage(target, attack, mp_eligible) {
	var result = { attack: attack, redirected: 0, guardian: null, broken: false };
	if (!target || !target.is_player || attack <= 0 || !target.s || !target.s.guardians_oath) return result;
	var guardian = guardians_oath_source(target);
	if (!guardian) {
		end_guardians_oath(target);
		resend(target, "u+cid");
		result.broken = true;
		return result;
	}
	var requested = floor(attack * G.skills.guardians_oath.ratio);
	var redirected = min(requested, guardian.hp - 1);
	if (redirected > 0) {
		guardian.hp -= redirected;
		result.attack -= redirected;
		result.redirected = redirected;
		result.guardian = guardian;
		result.mp_restored = mp_eligible === false ? 0 : paladin_damage_mp(guardian, redirected, "guardians_oath");
		disappearing_text(guardian.socket, guardian, "-" + redirected, { color: "#D8A234", xy: 1 });
		resend(guardian, "u+cid");
	}
	if (redirected < requested || guardian.hp <= 1) {
		end_guardians_oath(target);
		resend(target, "u+cid");
		result.broken = true;
	}
	return result;
}

function complete_attack(attacker, target, info) {
	if (
		is_cavalry(target) ||
		!cavalry_attack_valid(attacker, target, info) ||
		(info.cavalry_call && info.cavalry_call !== attacker.cavalry_call)
	)
		return;
	if (!cave_accept_attack(target, info)) return;
	var defense = "armor";
	var pierce = "apiercing";
	var combo = 1;
	var combo_m = 1;
	var atype = info.atype;
	var evade = false;
	var first = true;
	var attack = info.attack;
	var o_attack;
	var i_attack = info.attack;
	var def = info.def;
	if (G.monsters[attacker.type] && G.monsters[attacker.type].good) {
		info.heal = info.positive = true;
	}
	var change = false;
	var targets = [[target, "normal"]];
	var otarget = target;
	var events = [];
	info.action.map = attacker.map;
	info.action.in = attacker.in;

	if (info.damage_type == "pure" || target === attacker) {
		defense = "none_existent";
		pierce = "non_existent";
		info.apiercing = 0;
		info.rpiercing = 0;
	} else if (info.damage_type == "magical") {
		defense = "resistance";
		pierce = "rpiercing";
		info.apiercing = 0;
	} else if (info.damage_type == "physical") {
		defense = "armor";
		pierce = "apiercing";
		info.rpiercing = 0;
	} else {
		info.damage_type = "physical";
	}

	if (target.is_player && attack > 0 && !info.heal) {
		add_pdps(target, attacker, attack * B.dps_tank_mult); // "tank"
		if (attacker.cooperative) {
			add_coop_points(attacker, target, attack * B.dps_tank_mult, 0);
		}
	}
	if (attacker.is_monster && attack > 0 && !info.heal) {
		attacker.outgoing += min(target.hp, attack);
	}

	if (
		target.reflection &&
		defense == "resistance" &&
		Math.random() * 100 < target.reflection &&
		!info.no_reflection &&
		!info.heal &&
		attacker != target
	) {
		var pid = randomStr(6);
		var eta = 0;
		var opid = info.action.pid;
		// info.attack=ceil(attack*damage_multiplier(attacker.resistance||0))||1;
		info.attack = ceil(attack * (0.9 + ((attack && Math.random() * 0.2) || 0))); // A pure reflection was requested [29/03/22]
		if (!info.action.instant) {
			eta = (1000 * distance(target, attacker, true)) / G.projectiles[info.action.projectile].speed;
		}
		info.reflected_from = info.reflected_from || attacker.id;
		info.target = attacker;
		info.attacker = target;
		info.eta = future_ms(eta);
		projectiles_due.push(+info.eta, pid);
		projectiles[pid] = info;
		info.action.pid = pid;
		info.action.target = attacker.id;
		info.action.attacker = target.id;
		info.action.x = attacker.x;
		info.action.y = attacker.y;
		info.action.reflect = info.attack;
		info.action.m = attacker.m;

		if ((attacker.is_player && target.is_monster) || info.reflections) {
			info.reflections = (info.reflections || 0) + 1;
		}
		if (info.reflections >= 4 && attacker.is_player) {
			item_achievement_increment(attacker, attacker.slots.chest, "reflector");
		}
		if (info.reflections >= 4 && target.is_player) {
			item_achievement_increment(target, target.slots.chest, "reflector");
		}

		xy_emit(
			target,
			"hit",
			{ pid: def.pid, hid: attacker.id, id: target.id, damage: 0, reflect: info.attack },
			attacker.id,
		);
		return xy_emit(target, "action", info.action, attacker.id);
	}

	if (attacker == target && !target.dead) {
	} // reflect after dead fix [04/02/23]
	else if (target.evasion && defense == "armor" && Math.random() * 100 < target.evasion) {
		return xy_emit(
			info.action,
			"hit",
			{ pid: def.pid, hid: attacker.id, id: target.id, damage: 0, evade: true, source: def.source },
			attacker.id,
		);
	} else if (
		target.dc ||
		target.dead ||
		(info.miss && Math.random() * 100 < info.miss) ||
		(target.avoidance && Math.random() * 100 < target.avoidance)
	) {
		return xy_emit(
			info.action,
			"hit",
			{ pid: def.pid, hid: attacker.id, id: target.id, damage: 0, miss: true, source: def.source },
			attacker.id,
		);
	} else if (
		target.m != info.action.m ||
		point_distance(target.x, target.y, info.action.x, info.action.y) > 72 * ((info.heal && 1.5) || 1)
	) {
		return xy_emit(
			info.action,
			"hit",
			{
				pid: def.pid,
				hid: attacker.id,
				id: target.id,
				damage: 0,
				avoid: true,
				source: def.source,
				x: info.action.x,
				y: info.action.y,
				map: info.attacker.map,
				in: info.attacker.in,
			},
			attacker.id,
		);
	}

	if (info.positive || !info.procs) {
		combo = 0;
	}
	if (combo && target.targets > 3) {
		if (!target.last_combo || ssince(target.last_combo) > 5) {
			target.combo = 1;
		}
		combo += target.combo;
		target.last_combo = new Date();
		target.combo += 1;
		def.mobbing = target.combo;
	}
	if (
		combo &&
		target.is_player &&
		instances[target.in].pmap[target.last_hash] &&
		Object.keys(instances[target.in].pmap[target.last_hash]).length > 1
	) {
		var combo_check = false;
		for (var id in instances[target.in].pmap[target.last_hash]) {
			var ntarget = instances[target.in].pmap[target.last_hash][id];
			if (
				target.id == ntarget.id ||
				is_invinc(ntarget) ||
				(!is_same(target, ntarget, 2) && !is_in_pvp(target)) ||
				attacker.id == ntarget.id
			) {
				continue;
			} //is_same(attacker,ntarget,1)
			//!is_same(target,ntarget,1) && !is_in_pvp(target) to prevent people killing other people in non-pvp servers
			//!is_same(target,ntarget,2) makes people kill others in coop fights
			combo_check = true;
			break;
		}
		if (combo_check) {
			targets = [];
			combo = 0;
			for (var id in instances[target.in].pmap[target.last_hash]) {
				var ntarget = instances[target.in].pmap[target.last_hash][id];
				if (is_invinc(ntarget) || attacker.id == ntarget.id || !is_same(target, ntarget, 2)) {
					continue;
				} //is_same(attacker,ntarget,1)
				targets.push([ntarget, "stack"]);
				if (!ntarget.last_combo || ssince(ntarget.last_combo) > 5) {
					ntarget.combo = 1;
				}
				combo += ntarget.combo;
				ntarget.last_combo = new Date();
				ntarget.combo += 1;
			}
			if (targets.length > 1) {
				def.stacked = [];
				targets.forEach(function (t) {
					def.stacked.push(t[0].id);
				});
			}
		}
	}

	if (combo > 10) {
		combo_m = combo / 4.0;
	} else if (combo > 1) {
		combo_m = [1, 1.6, 1.62, 1.64, 1.7, 1.72, 1.75, 1.8, 1.9, 2, 2, 2, 2][combo];
	}
	combo_m = min(combo_m, max(300 / attack, 1.2)); // previously 2.4

	if (
		!info.positive &&
		((info.explosion && info.damage_type == "physical") || (info.blast && info.damage_type == "magical"))
	) {
		var intensity = info.blast;
		var defense = "resistance";
		if (info.damage_type == "physical") {
			intensity = info.explosion;
			defense = "armor";
		}
		var radius = intensity / 3.6;
		if (is_in_pvp(attacker) || attacker.is_monster) {
			for (var id in instances[target.in].players) {
				var target = instances[target.in].players[id];
				if (target.npc) {
					continue;
				}
				if (target.id != otarget.id && distance(target, otarget) < radius) {
					targets.push([target, "splash", (damage_multiplier(target[defense] || 0) * intensity) / 100.0]);
				}
			}
		}
		if (attacker.is_player) {
			for (var id in instances[target.in].monsters) {
				var target = instances[target.in].monsters[id];
				if (target.id != otarget.id && distance(target, otarget) < radius) {
					if (target.avoidance && Math.random() * 100 < target.avoidance) {
						xy_emit(
							info.action,
							"hit",
							{ pid: def.pid, hid: attacker.id, id: target.id, damage: 0, miss: true, source: def.source },
							attacker.id,
						);
						continue;
					}
					targets.push([target, "splash", (damage_multiplier(target[defense] || 0) * intensity) / 100.0]);
				}
			}
		}
	}

	targets.forEach(function (target_def) {
		delete def.splash;
		delete def.dreturn;
		delete def.kill;
		delete def.unintentional;
		delete def.mp_damage;
		delete def.mp_restored;
		delete def.shield_reaction;
		delete def.redirected;
		delete def.guardian;
		delete def.guardian_mp;

		var target = target_def[0];
		if (reindeer_rescue.shielded(target, info)) return;
		if (target_def[1] != "normal") {
			def.unintentional = true;
		}
		if (target_def[1] == "splash") {
			def.splash = true;
		}

		def.id = target.id;

		if (info.heal) {
			if (first) {
				o_attack = attack = -ceil(
					B.heal_multiplier *
						attack *
						(0.9 + Math.random() * 0.2) *
						damage_multiplier(((target[defense] || 0) - (attacker[pierce] || 0)) / 2.0),
				);
				if (target.s.poisoned) {
					attack = round(attack * 0.25);
				}
			} else {
				attack = o_attack;
			}
			def.heal = -attack;
			if (attacker.is_player && target.type == "ghost" && !target.s.healed) {
				target.s.healed = { ms: 960 * 60 * 60 * 1000 };
				drop_one_thing(attacker, "essenceoflife", { x: target.x, y: target.y, chest: "chestp" });
			}
			if (G.monsters[attacker.type] && G.monsters[attacker.type].goldsteal && target.is_player) {
				var gold = -88;
				target.gold -= gold;
				def.goldsteal = gold;
			}
		} else {
			if (evade) {
				return;
			}
			target.hits++;
			if (first) {
				if (info.crit && Math.random() * 100 < info.crit) {
					var cmult = 2 + (info.critdamage || 0) / 100.0;
					def.crit = cmult;
					attack *= cmult;
				}
				if (attacker.type == "rogue") {
					var maxd = G.skills.stack.max;
					// if(G.monsters[target.type] && G.monsters[target.type].stationary) maxd=9999999999;
					target.s.stack = { ms: 10000, s: min(maxd, (target.s.stack && target.s.stack.s + 1) || 1) };
					attack += target.s.stack.s;
				}
				if (def.purify) {
					for (var name in target.s) {
						if (name == "poisonous" && target.is_monster && (target.zone_stats || G.monsters[target.type]).poisonous)
							continue;
						if (
							(G.conditions[name] &&
								(G.conditions[name].buff || G.conditions[name].debuff) &&
								!G.conditions[name].persistent) ||
							target.s[name].citizens
						) {
							var bonus = G.skills.purify.condition_damage;
							if (name === "stack") {
								var stacks = target.s[name].s;
								stacks = Number.isFinite(stacks) ? max(0, min(G.skills.stack.max, floor(stacks))) : 0;
								bonus = stacks
									? bonus + min(stacks * G.skills.purify.stack_damage, G.skills.purify.stack_bonus_cap)
									: 0;
							}
							attack += bonus;
							info.first_attack += bonus;
							// Rogue progress and burning monsters still contribute without being erased.
							if (name !== "stack" && !(name === "burned" && target.is_monster)) {
								delete target.s[name];
								target.cid++;
								target.u = true;
							}
						}
					}
				}
				var dmg_mult = 1;
				if (attacker.is_player && target["for"]) {
					dmg_mult = damage_multiplier(target["for"] * 5);
				}
				i_attack = attack = ceil(combo_m * attack * (0.9 + ((attack && Math.random() * 0.2) || 0)));
				attack =
					ceil(
						attack * dmg_mult * damage_multiplier((target[defense] || 0) - (attacker[pierce] || 0) - info[pierce]),
					) || 0;

				if (target.incdmgamp) {
					attack = round((attack * (100 + target.incdmgamp)) / 100.0);
				}

				if (target["1hp"]) {
					attack = (def.crit && 2) || 1;
				}
				if (attack > 0 && target.s.invincible) {
					attack = 0;
				}
				if (attacker.tskin == "konami" && target.type != attacker.p.target_lock) {
					attack = 0;
				}

				o_attack = attack = ceil(attack);

				if (info.conditions.includes("frozen") && !target.immune && target.hp > attack) {
					add_condition(target, "frozen", { monster: !!(attacker.is_monster && !attacker.owner) });
				}

				if (info.conditions.includes("burned") && !target.immune && target.hp > attack) {
					add_condition(target, "burned", {
						divider: attacker.a && attacker.a.burn && attacker.a.burn.unlimited && 1.5,
						fid: attacker.id,
						f: attacker.name || G.monsters[attacker.type].name,
						attack: attack,
					});
				}

				if (info.conditions.includes("woven") && !target.immune) {
					add_condition(target, "woven");
				}

				if (info.conditions.includes("stunned") && target.hp > attack) {
					add_condition(target, "stunned", { duration: 2000 });
				}

				// Petrify (Stonegaze Ring): any opponent that is not already stone and not still crumbling.
				// Crumbling lasts 10 seconds past the 4-second stone, so no target is stone more than 4 of every 14 seconds.
				if (
					info.conditions.includes("stoned") &&
					!target.immune &&
					target.hp > attack &&
					!target.s.stoned &&
					!target.s.stonebreak &&
					add_condition(target, "stoned") === true
				) {
					add_condition(target, "stonebreak");
					disappearing_text(target.socket, target, localization.message("server.floating.stone", {}), {
						xy: 1,
						size: "huge",
						color: "#A7A7AD",
						nv: 1,
					});
				}

				if (info.procs && target.a.putrid) {
					add_condition(attacker, "poisoned");
					add_condition(attacker, "cursed");
					change = true;
				}
				info.conditions.forEach(function (c) {
					if (["frozen", "burned", "woven", "stunned", "stoned"].includes(c)) {
						return;
					}
					if (target.hp > attack && !target.immune) {
						add_condition(target, c);
					}
				});
				if (info.procs && attacker.a.sugarrush && Math.random() < attacker.a.sugarrush.attr0 / 100) {
					def.trigger = "sugarrush";
					add_condition(attacker, "sugarrush");
					disappearing_text(attacker.socket, attacker, localization.message("server.floating.sugar_rush", {}), {
						xy: 1,
						size: "huge",
						color: "sugar",
						nv: 1,
					}); //target.is_player&&"huge"||undefined
				}
				if (info.procs && attacker.a.frenzy && Math.random() < attacker.a.frenzy.attr0 / 100) {
					add_condition(attacker, "frenzied");
					disappearing_text(attacker.socket, attacker, localization.message("server.floating.frenzy", {}), {
						xy: 1,
						size: "huge",
						color: "#E0302F",
						nv: 1,
					});
					change = true;
				}
				if (attacker.s.invis) {
					// && target.is_player
					def.sneak = true;
					disappearing_text(target.socket, target, localization.message("server.floating.sneak", {}), {
						xy: 1,
						size: "huge",
						color: "sneak",
						nv: 1,
					});
				}
				if (info.damage_type == "pure") {
					attack = ceil(info.first_attack);
				}
				if (target["1hp"]) {
					attack = (def.crit && 2) || 1;
				}
			} else {
				attack = o_attack;
				if (target_def[1] == "splash") {
					attack = ceil(attack * target_def[2]);
				}
				if (target["1hp"]) {
					def.damage = o_attack = attack = 1;
				}
			}
			if (attack >= 1) {
				target.last.attacked = new Date();
				if (target.is_monster && is_cavalry(attacker)) cavalry_assisted.set(target, attacker.cavalry_call);
				if (target.is_monster && attacker.is_player && !is_cavalry(attacker)) {
					target.points[attacker.name] = (target.points[attacker.name] || 0) + 1;
				}
			}
			if (atype == "deepfreeze" && add_condition(target, "deepfreezed")) {
				def.deepfreeze = true;
			}

			def.damage = attack;
			if (info.lifesteal) {
				var hp = ceil((min(attack, target.hp) * info.lifesteal) / 100.0);
				attacker.hp = min(attacker.max_hp, attacker.hp + hp);
				change = true;
				if (hp) {
					def.lifesteal = hp;
				}
			}
			if (info.manasteal) {
				var mp = ceil((min(attack, target.hp) * info.manasteal) / 100.0);
				if (target.mp !== undefined) {
					mp = min(target.mp, mp);
					target.mp = max(0, target.mp - mp);
				} else {
					mp = 0;
				}
				if (attacker.mp !== undefined) {
					attacker.mp = min(attacker.max_mp || 0, attacker.mp + mp);
					change = true;
				}
				if (mp) {
					def.manasteal = mp;
				}
			}
			if (G.monsters[attacker.type] && G.monsters[attacker.type].goldsteal && target.gold) {
				//var gold=min(target.gold,parseInt(ceil(target.level*target.level/10)));
				var gold = parseInt(Math.random() * 12) + 1;
				target.gold = max(0, target.gold - gold);
				attacker.extra_gold = (attacker.extra_gold || 0) + gold;
				def.goldsteal = gold;
			}
		}

		var original = target.hp;
		if (target.s.mshield && target.mp > 200 && attack > 0) {
			// console.log("HERE MPSHIELD!")
			var max_mp = target.mp - 200;
			var damage_per_mp = 1.5;
			if (target.level > 99) {
				damage_per_mp = 3;
			} else if (target.level > 89) {
				damage_per_mp = 2.4;
			} else if (target.level > 79) {
				damage_per_mp = 2;
			} else if (target.level > 69) {
				damage_per_mp = 1.75;
			}
			var max_hp = ceil(max_mp * damage_per_mp);
			if (max_hp < attack) {
				def.mp_damage = max_mp;
				attack -= max_hp;
				target.mp = 200;
			} else {
				def.mp_damage = min(max_mp, ceil(attack / damage_per_mp));
				attack = 0;
				target.mp -= def.mp_damage;
			}
			change = true;
			def.shield_reaction = "mshield";
		}
		var oath_transfer = redirect_guardians_oath_damage(
			target,
			attack,
			!info.heal && !info.positive && attacker != target,
		);
		attack = oath_transfer.attack;
		if (oath_transfer.redirected) {
			def.damage = attack;
			def.redirected = oath_transfer.redirected;
			def.guardian = oath_transfer.guardian.name;
			def.guardian_mp = oath_transfer.mp_restored;
		}
		attack = cave_damage(attacker, target, info, attack);
		target.hp = min(target.hp - attack, target.max_hp); // both for damage and heal
		var net = original - max(0, target.hp);
		if (
			target.type === "rimedjinn" &&
			attacker.is_player &&
			!info.heal &&
			!info.positive &&
			!info.reflections &&
			!info.action.reflect
		) {
			monster_abilities.damage(target, attacker, net);
		}
		if (target.is_player && net > 0) {
			if (attacker.is_monster) {
				encouragement_points(attacker, target, net * B.dps_tank_mult);
				encouragement_wound(target, attacker, net);
			} else delete target.encouragement_wound;
		} else if (target.is_player && net < 0) {
			encouragement_heal(cavalry_reward_player(attacker, target), target, -net, target.max_hp - original);
		}
		if (!info.heal) def.damage = attack;
		if (
			!info.heal &&
			!info.positive &&
			attacker != target &&
			net > 0 &&
			target.s.aether_shield &&
			!target.s.mshield &&
			info.damage_type == "magical"
		) {
			def.mp_restored = paladin_damage_mp(target, net, "aether_shield");
			def.shield_reaction = "aether_shield";
			if (def.mp_restored) change = true;
		}
		if (target.hp <= 0) {
			def.kill = true;
			if (G.skills[atype].kill_buff) {
				add_condition(attacker, G.skills[atype].kill_buff);
			}
		}

		if (
			target.dreturn &&
			!is_cavalry(attacker) &&
			i_attack > 0 &&
			first &&
			attacker.range < 75 &&
			info.damage_type == "physical" &&
			!attacker["1hp"]
		) {
			// dreturn happens at every hit
			def.dreturn = ceil((i_attack * target.dreturn) / 100.0);
			if (attacker.is_monster) {
				attacker.u = true;
				attacker.cid++;
			}
			if (attacker.is_monster) encouragement_points(attacker, target, min(def.dreturn, attacker.hp));
			attacker.hp = max(attacker.hp - def.dreturn, 0);
		}

		// if(target.is_player && net>0) target.s.damage_received={amount:target.s.damage_received&&(target.s.damage_received.amount+net)||net,ms:10000};

		if (attacker.is_player) {
			if (net > 0) {
				// "attack"
				if (attacker.t) {
					attacker.t.mdamage += net;
				}
				add_pdps(attacker, target, net);
			} // "heal"
			else {
				add_pdps(attacker, target, -net * B.dps_heal_mult);
			}
			var m = target;
			var mnet = net;
			if (net < 0 && target.s && target.s.coop) {
				m = instances[attacker.in].monsters[target.s.coop.id];
				mnet = -net * B.dps_heal_mult;
				if (m && m.attack < 120) {
					mnet /= 100;
				} // dirty fix
				// console.log("coop heal: "+m)
			}
			if (target.master) {
				if (target.cooperative) add_coop_points(target, attacker, mnet, net > 0 ? net : 0);
				m = instances[attacker.in].monsters[target.master];
			}
			mnet = reindeer_rescue.points(m, net, mnet);
			if (m && m.is_monster) {
				add_coop_points(m, attacker, mnet, net > 0 ? net : 0);
			}
		}

		if (mode.instant_monster_attacks || attacker.is_player) {
			xy_emit(target, "hit", def, attacker.id);
		} // always sends the event to attacker.id
		else {
			events.push(["hit", def]);
		}

		if (attacker.is_monster && !target.is_monster) {
			//monster attacks player
			achievement_logic_monster_hit(attacker, target, attack);
			if (target.hp <= 0 && !target.rip) {
				if (target.a && target.a.secondchance && Math.random() * 100 < target.a.secondchance.attr0) {
					target.hp = target.max_hp;
					disappearing_text(target.socket, target, localization.message("server.floating.second_chance", {}), {
						xy: 1,
						size: "huge",
						color: "green",
						nv: 1,
					});
				} else {
					if (target.s.block && target.s.block.f != target.name && get_player(target.s.block.f)) {
						pwn_routine(get_player(target.s.block.f), target);
					} else {
						defeated_by_a_monster(attacker, target);
					}
				}
			}
			target.c = {};
		} else if (target.is_monster) {
			//player attacks monster
			if (attacker.is_player) achievement_logic_monster_damage(attacker, target, net);
			target.u = true;
			target.cid++;
			ccms(target);
			if (info.heal && reindeer_rescue.active(target)) {
				reindeer_rescue.healed(target);
			} else if (target.hp <= 0) {
				if (atype == "mentalburst") {
					attacker.mp += net;
				}
				if (attacker.is_player) achievement_logic_monster_last_hit(attacker, target);
				kill_monster(attacker, target);
			} else {
				if (target.a.warp_on_hit && Math.random() < target.a.warp_on_hit.attr0 && !is_disabled(target)) {
					var point = random_place(target.map);
					transport_monster_to(target, target.in, target.map, point.x, point.y);
				}
				if (target.drop_on_hit) {
					drop_something(cavalry_reward_player(attacker, target), target, 1);
				}
				if (
					!attacker.is_npc &&
					!target.target &&
					!evade &&
					atype != "shadowstrike" &&
					!G.monsters[target.type].passive
				) {
					target_player(target, attacker);
				}
			}
		} else if (target.is_player) {
			//player attacks player
			if (!info.positive && !target.s.invincible) {
				// Splash can hit its caster, but cannot create or extend PvP credit against them.
				if (attacker.name != target.name) {
					if (mode.dpvpblock) {
						attacker.socket.emit("eval", { code: "pvp_timeout(3600,1)" });
						attacker.s.block = {
							ms: 3600,
							f: (attacker.s.block && attacker.s.block.f != attacker.name && attacker.s.block.f) || target.name,
						};
						change = true;
					}
					target.socket.emit("eval", { code: "pvp_timeout(3600)" });
					target.s.block = {
						ms: 3600,
						f: (target.s.block && target.s.block.f != target.name && target.s.block.f) || attacker.name,
					};
					if (!is_same(target, attacker, 1)) {
						target.s.block.f = attacker.name;
					}
				}
				target.c = {};
			}

			if (target.hp <= 0 && !target.rip) {
				if (atype == "mentalburst") {
					attacker.mp += net;
					change = true;
				}
				if (target.a && target.a.secondchance && Math.random() * 100 < target.a.secondchance.attr0) {
					target.hp = target.max_hp;
					disappearing_text(target.socket, target, localization.message("server.floating.second_chance", {}), {
						xy: 1,
						size: "huge",
						color: "green",
						nv: 1,
					});
				} else {
					var victor = attacker;
					if (target.s.block && target.s.block.f != target.name && get_player(target.s.block.f)) {
						victor = get_player(target.s.block.f);
					}
					pwn_routine(victor, target);
				}
			}
		}

		first = false;

		if (target.is_player) {
			resend(target, "u+cid");
		}
	});

	if (attacker.hp <= 0 && !attacker.dead && !attacker.rip) {
		// dreturn
		if (attacker.is_monster) {
			kill_monster((attacker.target && get_player(attacker.target)) || target, attacker);
		} // monster to player
		else if (target.is_monster) {
			defeated_by_a_monster(target, attacker);
			change = true;
		} // player to monster
		else {
			pwn_routine(target, attacker);
		} // player to player
	}

	if ((change || attacker.to_resend) && attacker.is_player) {
		resend(attacker, "u+cid");
	}
	if (change && attacker.is_monster && !attacker.dead) {
		attacker.u = true;
		attacker.cid++;
		ccms(attacker);
	}
}

function target_player(monster, player, no_increase) {
	if (is_cavalry(player)) return;
	if (monster.zone_actor) {
		if (player && cave_hostile(monster, player)) {
			monster.zone_actor.prey = player;
			if (monster.s.sleeping) {
				delete monster.s.sleeping;
				monster.u = true;
				monster.cid++;
			}
		}
		return;
	}
	// if(Dev) console.log("target_player: "+player.name+" "+(!no_increase));
	if (!no_increase && (monster.s.charmed || monster.peaceful)) {
		return;
	}
	if (monster.dead || monster.pet || monster.trap) {
		return;
	}
	monster.target = player.name;
	if (!no_increase) {
		increase_targets(player, monster);
	}
	delete monster.s.sleeping;
	monster.last.attacked = new Date();
	monster.last_level = future_s(Math.random() * 100 - 50);
	monster.ex = monster.x;
	monster.ey = monster.y;
	monster.moving = false;
	monster.abs = true;
	monster.u = true;
	monster.cid++;
	calculate_monster_stats(monster);
}

function defeat_player(player) {
	if (generated_entry(player)) {
		rip(player);
		return;
	}
	player.violations = (player.violations || 0) + 1;
	if (player.s.block && player.s.block.f && !player.rip) {
		var attacker = players[name_to_id[player.s.block.f]];
		if (attacker && attacker.name != player.name) {
			issue_player_award(attacker, player);
			instance_emit(
				attacker.in,
				"server_message",
				localization.message(
					"server.server_message.defeated",
					{ attacker: String(attacker.name), player: String(player.name) },
					{ color: "gray" },
				),
			);
			if (player.map == "arena") {
				xy_emit(
					npcs.pvp,
					"chat_log",
					localization.message(
						"server.chat_log.defeated",
						{ attacker: String(attacker.name), player: String(player.name) },
						{ owner: npcs.pvp.name, id: "pvp" },
					),
				);
			}
			rip(player);
		}
	}
}

function duel_defeat(player) {
	var info = instances[player.duel.id].info;
	info.A.forEach(function (p) {
		if (p.name == player.name) {
			p.active = false;
		}
	});
	info.B.forEach(function (p) {
		if (p.name == player.name) {
			p.active = false;
		}
	});
	delete player.duel;
	delete player.team;
}

function resend(player, events) {
	market_patron_observe(player);
	if (player.halt || player.is_npc) {
		return;
	}
	if (!player.gold && player.gold !== 0) {
		player.gold = 0;
		server_log("#X - GOLD BUG resend", 1);
	}
	events = (events && events.split && events.split("+")) || [];
	delete player.to_resend;
	if (in_arr("u", events)) {
		add_call_cost(call_modifier);
		player.u = true;
	}
	if (in_arr("cid", events)) {
		player.cid++;
	}
	// if(in_arr("inv",events)) no longer needed as both add_item and consume has .esize updates [18/10/18]
	// {
	// 	player.esize=0;
	// 	for(var i=0;i<player.items.length;i++) if(!player.items[i]) player.esize++;
	// 	player.esize+=player.isize-player.items.length;
	// }
	if (!in_arr("nc", events)) {
		add_call_cost(call_modifier);
		calculate_player_stats(player);
	}
	var data = player_to_client(player);
	if (player.hitchhikers && player.hitchhikers.length) {
		data.hitchhikers = player.hitchhikers;
		player.hitchhikers = [];
	}
	if (in_arr("reopen", events) || player.to_reopen) {
		if (current_socket != player.socket) {
			add_call_cost(call_modifier * 4);
		}
		data.reopen = true;
		player.socket.emit("player", data);
		delete player.to_reopen;
	} else {
		player.socket.emit("player", data);
	}
	delete player.to_resend;
}

function transport_monster_to(monster, to_in, to_map, x, y) {
	remove_entity_emit(monster, "disappear", {
		id: monster.id,
		effect: "magiport",
		to: to_map,
		s: 0,
		reason: "magiport",
	});
	delete instances[monster.in].monsters[monster.id];
	instances[to_in].monsters[monster.id] = monster;
	monster.x = x;
	monster.y = y;
	monster.in = to_in;
	monster.map = to_map;
	monster.abs = true;
	monster.moving = false;
}

function transport_observer_to(observer, to_in, map, x, y) {
	var instance = instances[to_in];
	if (!instance) return;
	if (generated_maps[instance.map] && observer.socket.generated_protocol !== 1) return;
	send_generated_maps(observer.socket, instance.map);
	if (instances[observer.in]) delete instances[observer.in].observers[observer.id];
	instance.observers[observer.id] = observer;
	resume_instance(instance);
	observer.in = to_in;
	observer.map = map;
	observer.x = x;
	observer.y = y;
	// observer.socket.latest_calls+=8;
	observer.socket.emit("new_map", {
		name: instance.map,
		in: to_in,
		x: observer.x,
		y: observer.y,
		direction: 0,
		effect: 0,
		info: instance.info,
		m: 0,
		entities: send_all_xy(observer, { raw: true }),
	});
}

function transport_player_to(player, name, point, effect) {
	market_patron_reset(player);
	// if((player.duel || player.team) && player.in!=name) restore_state(player); // PROBLEMATIC [29/07/22]
	if (!instances[name]) {
		name = "main";
	}
	var instance = instances[name];
	if (!generated_can_enter(player, instance)) return false;
	send_generated_maps(player.socket, instance.map);
	var new_map = G.maps[instance.map];
	var direction = 0;
	var scatter = 0;
	var data = { id: player.id, reason: "transport" };
	if (!is_invis(player) && !player.stealth && G.maps[name]) {
		data.to = name;
		data.s = point;
	}
	if (effect) {
		data.effect = effect;
	}
	remove_entity_emit(player, "disappear", data);

	player.map = instance.map;
	if (player.in != name) {
		delete instances[player.in].players[player.id];
		if (instances[player.in].solo == player.id) {
			destroy_instance(player.in);
		}
	}
	pmap_remove(player);
	player.in = name;
	resume_instance(instances[player.in]);
	instances[player.in].players[player.id] = player;
	if (!instances[player.in].mount && player.user && !player.mounting && !player.unmounting) {
		player.unmounting = new Date();
		sync_loop();
	} // patches the exit by jail loophole [20/08/18]
	if (Object.keys(player.bets).length && name != "tavern") {
		for (var bid in player.bets) {
			player.gold += player.bets[bid].gold;
		}
		player.bets = {};
		resend(player, "reopen+nc");
	}

	player.m++;
	if (is_array(point)) {
		player.x = point[0];
		player.y = point[1];
		direction = point[2] || 0;
		scatter = point[3] || 0;
	} else {
		if (!new_map.spawns[point || 0]) {
			point = 0;
		}
		player.x = new_map.spawns[point || 0][0];
		player.y = new_map.spawns[point || 0][1];
		direction = new_map.spawns[point || 0][2];
		scatter = new_map.spawns[point || 0][3] || 0;
	}

	if (scatter) {
		player.x += Math.random() * scatter - scatter / 2;
		player.y += Math.random() * scatter - scatter / 2;
	}
	// server_log(effect);
	if (effect) {
		// server_log("here");
		player.tp = effect; //appear
		setTimeout(function () {
			try {
				if (!check_player(player)) {
					return;
				}
				player.tp = false;
			} catch (e) {
				log_trace("#X Critical-tp", e);
			}
		}, 500);
	}
	player.moving = false;
	player.vx = player.vy = 0;
	player.u = true;
	player.cid++;
	calculate_player_stats(player);
	pmap_add(player);
	add_call_cost(player, 8, "transport"); // New - to offset send_all_xy [26/01/20]
	if (0 && !effect && mssince(player.last.transport) > 6000) {
		var ms = max(0, -mssince(player.last.attack)) + 3200;
		var EV = "";
		EV = "skill_timeout('attack'," + ms + "); ";
		player.last.attack = future_ms(ms);
		for (var i in player.last) {
			if (G.skills[i] && player.last[i] > future_ms(-3000)) {
				player.last[i] = future_ms(3200);
				EV += "skill_timeout('" + i + "'," + (3200 + (G.skills[i].cooldown || 0)) + "); ";
			}
		}
	}
	if (effect) {
		player.s.penalty_cd = { ms: min(((player.s.penalty_cd && player.s.penalty_cd.ms) || 0) + 812, 120000) };
	} else {
		player.s.penalty_cd = { ms: min(((player.s.penalty_cd && player.s.penalty_cd.ms) || 0) + 3200, 120000) };
	}
	player.socket.emit("new_map", {
		name: instance.map,
		in: name,
		x: player.x,
		y: player.y,
		direction: direction,
		effect: effect || 0,
		info: instance.info,
		m: player.m,
		entities: send_all_xy(player, { raw: true }),
		eval: EV,
	});
	player.last.transport = new Date();
	resend(player, "u+cid");
}

function add_shells(player, amount, reason, announce, override) {
	if (gameplay == "hardcore" || gameplay == "test") {
		return;
	}
	var shells_message = reason == "xptome" ? "server.shells.earned" : "server.shells.received";
	player.cash += amount;
	player.socket.emit(
		"game_log",
		localization.message(shells_message, { amount: to_pretty_num(amount) }, { color: "green" }),
	);
	disappearing_text(player.socket, player, "+" + to_pretty_num(amount), {
		color: colors.cash,
		xy: 1,
		s: "cash",
		size: "huge",
	});
	(async function () {
		try {
			var user = await get(player.owner);
			if (!user) return;
			var bill_amount = -parseInt(amount);
			var R = await tx(
				async () => {
					R.element = await tx_get(A.user);
					if (A.amount > 0 && R.element.cash < A.amount) ex("not_enough");
					R.element.cash -= A.amount;
					await tx_save(R.element);
				},
				{ user: user, amount: bill_amount },
			);
			if (R.failed) return;
			if (bill_amount > 0) {
				add_event(R.element, "bill", ["cashflow"], {
					info: {
						message: player.name + " [" + get_id(user) + "] spent " + bill_amount + " shells for: " + reason + "_drop",
						amount: bill_amount,
						reason: reason + "_drop",
					},
				});
			} else {
				add_event(R.element, "ishells", ["cashflow"], {
					info: {
						message:
							player.name + " [" + get_id(user) + "] received " + -bill_amount + " shells from: " + reason + "_drop",
						amount: -bill_amount,
						reason: reason + "_drop",
					},
				});
			}
			update_characters(R.element, null, null, 0).catch(console.error);
			if (players[player.id]) {
				player.cash = R.element.cash;
				resend(player, "reopen");
			}
		} catch (e) {
			console.error("bill_user shell_drop error", e);
		}
	})();
	if (announce) {
		broadcast(
			"server_message",
			localization.message(
				"server.server_message.found_shells",
				{ player: String(player.name), amount: String(to_pretty_num(amount)) },
				{ color: "#85C76B", type: "server_found", shells: amount, name: player.name },
			),
		);
	}
}

function is_socket_allowed(socket) {
	var loose = 0;
	for (var id in sockets) {
		if (!players[id] && get_ip_server(sockets[id]) == get_ip_server(socket)) {
			loose++;
		}
	}
	if (loose > 5) {
		return false;
	}
	return true;
}

function disconnect_old_sockets(socket) {
	for (var id in sockets) {
		// Keep the remaining connections so their pending logins can finish.
		if (is_socket_allowed(socket)) break;
		if (id != socket.id && !players[id] && get_ip_server(sockets[id]) == get_ip_server(socket)) {
			sockets[id].emit("disconnect_reason", "Too many loose connections from your network. Simply reload to play.");
			if (sockets[id]) {
				sockets[id].disconnect();
			} // emit can trigger a disconnect too, so this would throw an exception, bring down the server
		}
	}
}

function init_io() {
	for (var i = 0; i < game_ios.length; i++) init_socket_io(game_ios[i], i);
}

function init_socket_io(socket_server, server_index) {
	socket_server.on("connection", function (socket) {
		socket.al_server_index = server_index; // which of game_ios owns this socket's encoder, for collect_fanout [26/09/26]
		if (socket.handshake.query.server_method) {
			if (0 && socket.handshake.query.server_master == keys.SERVER_MASTER) {
				// this was to make servers communicate with each other and disconnect overflows immediately [28/10/23]
				if (socket.handshake.query.server_method == "players") {
					socket.emit("players"); // decided to make the existing cron more aggressive [26/09/21]
				}
			}
			socket.disconnect();
			return;
		}
		sockets[socket.id] = socket;
		socket.total_calls = 0;
		socket.calls = [];
		socket.fs = {}; // function list
		socket.generated_protocol = Number(socket.handshake.query.map_protocol) || 0;
		socket.generated_headless = socket.handshake.query.no_graphics === "1";
		socket.entity_delta = socket.handshake.query.entity_delta === "1"; // the client rebuilds full entity packets from deltas [02/10/26]

		if (!is_socket_allowed(socket)) {
			disconnect_old_sockets(socket);
		}

		var original_on = socket.on;
		socket.on = function (method, f) {
			// takes the "f" function, the function thats sent to socket.on, wraps it into a "g" function
			var g = function (data) {
				ls_method = method;
				if (mode.log_all) {
					console.log("'" + method + "': " + JSON.stringify(data));
				}
				try {
					var climit = limits.calls;
					var name = "_observer";
					if (data === undefined) {
						data = {};
					} // data normalisation [28/08/18]
					socket.total_calls++;
					add_call_cost(-1);
					current_socket = socket;
					call_modifier = { open_chest: 0.1, skill: 0.05, target: 0.5 }[method] || 1;
					if (players[socket.id]) {
						name = players[socket.id].name;
						// if(players[socket.id].type=="merchant") climit=round(climit/3);
						// Merchants are first class citizens now! [14/01/18]
					} else {
						climit = round(climit / 4);
					}
					if (method == "equip_batch") {
						var cost = 0.5;
						if (Array.isArray(data)) {
							cost += data.length / 2;
						}
						add_call_cost(CC.equip * cost);
					} else if (method == "cm") {
						var add = 1;
						var len = JSON.stringify(data.message).length;
						var mult = 1;
						if (len > 50000) {
							add = 20;
						} else if (len > 10000) {
							add = 10;
						} else if (len > 1000) {
							add = 3;
						} else if (len > 100) {
							add = 2;
						}
						if (!Array.isArray(data.to)) {
							data.to = [data.to];
						}
						// console.log("add: "+add+"len: "+len);
						if (data.to.length > 1) {
							mult = 0.8;
						}
						add_call_cost(add * data.to.length * mult, undefined, "cm_data");
					} else {
						if (CC[method]) {
							add_call_cost(CC[method] || 0);
						}
					}
					if (get_call_cost() > climit && method != "disconnect") {
						server_log(">>> LIMITDC " + name, 1);
						socket.emit("limitdcreport", { calls: socket.calls, climit: climit, total: socket.total_calls });
						socket.emit("disconnect_reason", "limitdc");
						socket.disconnect();
					} else if (!instance_block_action(players[socket.id], method, data)) {
						f(data);
					}
				} catch (e) {
					try {
						var climit = limits.calls;
						add_call_cost(16);
						log_trace("socket.on: " + method.substr(0, 200), e);
						if (get_call_cost() > climit) {
							server_log(">>> LIMITDC2 " + name, 1);
							socket.emit("limitdcreport", {
								calls: socket.calls,
								climit: climit,
								total: socket.total_calls,
								method: method.substr(0, 200),
							});
							socket.emit("disconnect_reason", "limitdc");
							socket.disconnect();
						} else {
							try {
								socket.emit("game_error", "ERROR!");
							} catch (e) {}
						}
					} catch (e) {
						log_trace("limit_calls", e);
					}
				}
				current_socket = false_socket;
			};
			socket.fs[method] = f;
			original_on.apply(socket, [method, g]);
		};

		var data = {
			region: region,
			name: server_name,
			pvp: is_pvp,
			gameplay: gameplay,
			info: (instances[socket.first_map] && instances[socket.first_map].info) || {},
			version: G.version,
		};
		socket.first_map = socket.first_in = observer_map;
		socket.first_x = observer_x;
		socket.first_y = observer_y + 120;
		socket.desktop = true;
		if (socket.handshake.query && socket.handshake.query.secret) {
			for (var id in players) {
				var player = players[id];
				if (
					player.secret == socket.handshake.query.secret &&
					(!generated_maps[player.map] || socket.generated_protocol === 1)
				) {
					socket.player = player;
					data.character = player_to_client(player);
					data.character.id = data.character.name = player.name;
					socket.first_map = player.map;
					socket.first_in = player.in;
					socket.first_x = player.x;
					socket.first_y = player.y;
					if (socket.handshake.query.desktop) {
						socket.desktop = true;
						socket.first_y += 120;
					} else {
						socket.desktop = false;
					}
				}
			}
		}
		data.x = socket.first_x;
		data.y = socket.first_y;
		data.map = socket.first_map;
		data.in = socket.first_in;
		broadcast_e(true);
		data.S = E;
		send_generated_maps(socket, data.map);
		socket.emit("welcome", data);
		socket.on("send_updates", function () {
			if (observers[socket.id]) {
				send_all_xy(observers[socket.id]);
			}
			if (players[socket.id]) {
				send_all_xy(players[socket.id]);
			}
		});
		socket.on("loaded", function (data) {
			if (!socket.connected || players[socket.id] || observers[socket.id] || socket.login_attempt) return;
			var observer = (observers[socket.id] = {
				socket: socket,
				x: socket.first_x,
				y: socket.first_y,
				// vision:[round((data.width/2)/data.scale)+B.ext_vision,round((data.height/2)/data.scale)+B.ext_vision],
				map: socket.first_map,
				in: socket.first_in,
				observer: 1,
				id: "o" + socket.id,
				s: {},
			});
			if (socket.player) {
				observer.player = socket.player;
			}
			// observer.vision[0]=min(1000,observer.vision[0]); observer.vision[1]=min(700,observer.vision[1]);
			observer.vision = B.vision;
			// socket.emit("observing",{map:observer.map,x:observer.x,y:observer.y});
			resume_instance(instances[observer.in]);
			instances[observer.in].observers[observer.id] = observer;
			send_all_xy(observer);
			if (broadcast_observer_enabled(socket)) {
				observer.broadcast = {};
				update_broadcast_observer(observer, performance.now());
			}
		});
		socket.on("o:home", function (data) {
			var observer = observers[socket.id];
			if (!observer) {
				return;
			}
			var player = observer.player;
			if (!player || player.dc) {
				return;
			}
			transport_observer_to(observer, player.in, player.map, player.x, player.y + ((socket.desktop && 120) || 0));
		});
		socket.on("o:command", function (data) {
			var observer = observers[socket.id];
			if (!observer) {
				return;
			}
			var player = observer.player;
			if (!player || player.dc) {
				return;
			}
			player.socket.emit("code_eval", data);
		});
		socket.on("cm", function (data) {
			var player = players[socket.id];
			var receivers = [];
			if (!player || player.s.mute) {
				return fail_response("muted");
			}
			data.to.forEach(function (name) {
				var p = players[name_to_id[name]];
				if (p) {
					p.socket.emit("cm", { name: player.name, message: data.message || "" });
					receivers.push(name);
				}
			});
			success_response("data", { locals: [], receivers: receivers });
		});
		socket.on("say", function (data) {
			var player = players[socket.id];
			if (!player || player.s.mute) {
				return fail_response("muted");
			}
			if (!data || typeof data.message !== "string") return fail_response("invalid");
			var message = strip_string(data.message).substr(0, 1200);
			if (data.code && player.last_say && ssince(player.last_say) < 15) {
				return fail_response("chat_slowdown");
			}
			if (player.last_say && mssince(player.last_say) < 400) {
				return fail_response("chat_slowdown");
			}
			if (!message || !message.length) {
				return fail_response("invalid");
			}
			player.last_say = new Date();
			if (data.party) {
				if (!player.party) {
					return fail_response("not_in_a_party");
				}
				party_emit(player.party, "partym", { owner: player.name, message: message, id: player.id, p: true });
			} else {
				if (data.name && get_player(data.name) === player) return fail_response("invalid");
				deliver_chat_message(player, message, data.name).catch(function (error) {
					console.error("log_chat error", error);
				});
			}
			if (player.s.typing) {
				delete player.s.typing;
				resend(player, "u+cid+nc");
			}
			success_response();
		});
		socket.on("ping_trig", function (data) {
			socket.emit("ping_ack", data);
		});
		socket.on("target", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			reduce_call_cost();
			player.target = data.id;
			player.focus = data.xid;
			var target = instances[player.in].monsters[data.id];
			if (!target) {
				target = instances[player.in].players[data.id];
			}
			if (!target) {
				target = instances[player.in].players[NPC_prefix + data.id];
			}
			if (!target) {
				player.target = null;
			}
			var focus = instances[player.in].monsters[data.xid];
			if (!focus) {
				focus = instances[player.in].players[data.xid];
			}
			if (!focus) {
				focus = instances[player.in].players[NPC_prefix + data.xid];
			}
			if (!focus) {
				player.focus = null;
			}
			if (focus && focus.screenshot) {
				target.going_x = player.x;
				target.going_y = player.y;
				target.u = true;
				start_moving_element(focus);
			}
			if (focus && player.map == "cgallery" && focus.npc) {
				// target.going_x=player.x;
				// target.going_y=player.y;
				// target.u=true;
				// start_moving_element(target);
				if (!player.tcx) {
					player.tcx = {};
				}
				if (focus.ctype == "body") {
					player.tskin = focus.skin;
				} else if (player.cx.length > 5) {
					return fail_response("invalid");
				}
				player.tcx[focus.ctype] = focus.cx[focus.ctype];
				// player.tcx=target.cx;
				resend(player, "u+cid");
			}
			// server_log(player.name+" target: "+player.target+" focus: "+player.focus);
			resend(player, "u+nc");
			success_response({});
		});
		socket.on("ureward", function (data) {
			var player = players[socket.id];
			if (!player || player.user || !data || !data.name || !docs.rewards[data.name]) {
				return;
			}
			if (!player.verified || !player.auth_id) {
				return socket.emit("game_response", "reward_notverified");
			}
			if (data.name != "c0" || player.receiving_tutorial_reward) return;
			player.receiving_tutorial_reward = true;
			(async function () {
				try {
					var owner_id = player.owner;
					var R = await tx(
						async () => {
							R.owner = await tx_get(A.owner);
							R.tutorial = await tx_get("IE_userdata-" + A.owner);
							if (!R.owner || !R.tutorial) ex("tutorial_incomplete");
							process_user_data(A.owner, R.tutorial);
							if (!tutorial_onboarding_complete(R.tutorial)) ex("tutorial_incomplete");
							R.owner.info.rewards = R.owner.info.rewards || [];
							if (R.owner.info.rewards.includes(A.name)) ex("already");
							R.owner.info.rewards.push(A.name);
							await tx_save(R.tutorial);
							await tx_save(R.owner);
						},
						{ owner: owner_id, name: data.name },
					);
					var current = players[socket.id];
					if (R.reason == "already") return socket.emit("game_response", "reward_already");
					if (R.failed || !current || current.owner != owner_id) {
						return socket.emit("game_response", {
							response: "reward_unavailable",
							reason: R.reason || "character_gone",
						});
					}
					exchange(current, docs.rewards[data.name], { name: "reward_" + data.name });
					resend(current, "u+cid");
					socket.emit("game_response", { response: "reward_received", rewards: R.owner.info.rewards });
				} catch (e) {
					console.error("tutorial reward error", e);
					socket.emit("game_response", { response: "reward_unavailable", reason: "server_error" });
				} finally {
					if (players[socket.id]) delete players[socket.id].receiving_tutorial_reward;
				}
			})();
		});
		socket.on("creward", function (data) {
			if (!player || !data.name || !G.classes[player.type].rewards[data.name]) {
				return;
			}
			if (!player.verified || !player.auth_id) {
				return socket.emit("game_response", "reward_notverified");
			}
			if (!player.p.rewards) {
				player.p.rewards = [];
			}
			if (player.p.rewards.includes(data.name)) {
				return socket.emit("game_response", "reward_already");
			}
			player.p.rewards.push(data.name);
			exchange(player, G.classes[player.type].rewards[data.name].reward, { name: "reward_" + data.name });
			socket.emit("game_response", { response: "reward_received", rewards: player.p.rewards });
		});
		socket.on("cx", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			// if(player.role!="gm") return socket.emit('game_log',"Cosmetics system is out of the test phase for now");
			// console.log(data);
			var cx = player.cx;
			var cxl = all_cx(player);
			// if(!player.tcx) player.tcx=clone(player.cx);
			if (data.slot && !data.name) {
				if (data.slot == "back") {
					delete cx.tail;
				} // synced with render_cgallery
				if (data.slot == "face") {
					delete cx.makeup;
				}
				delete cx[data.slot];
			} else {
				if (!T[data.name] || (!cxl[data.name] && player.role != "cx")) {
					return fail_response("cx_not_found");
				}
				if ((T[data.name] == "body" || T[data.name] == "armor" || T[data.name] == "character") && data.slot == "skin") {
					player.skin = data.name;
				} else if ((T[data.name] == "body" || T[data.name] == "armor") && data.slot == "upper") {
					cx.upper = data.name;
				} else if (cxtype_to_slot[T[data.name]] && cxtype_to_slot[T[data.name]] != "skin") {
					cx[cxtype_to_slot[T[data.name]]] = data.name;
				}
			}
			prune_cx(player.cx, player.skin);
			resend(player, "u+cid");
			success_response();
		});
		socket.on("gm", function (data) {
			var player = players[socket.id];
			if (!player || player.role != "gm") {
				return;
			}
			var target = players[id_to_id[data.id]];
			var action = data.action;
			if (action == "mute") {
				if (!target) {
					return socket.emit(
						"game_log",
						localization.message("server.game_log.player_not_found", { id: String(data.id) }),
					);
				}
				if (!target.s.mute) {
					target.s.mute = { ms: 48 * 60 * 60 * 1000 };
					return socket.emit(
						"game_chat",
						localization.message("server.game_chat.muted", { target: String(target.name) }),
					);
				} else {
					target.s.mute = { ms: 0 };
					return socket.emit(
						"game_chat",
						localization.message("server.game_chat.unmuted", { target: String(target.name) }),
					);
				}
			} else if (action == "jail") {
				if (!target) {
					return socket.emit(
						"game_log",
						localization.message("server.game_log.player_not_found", { id: String(data.id) }),
					);
				}
				transport_player_to(target, "jail");
			} else if (action == "ban") {
				(async function () {
					try {
						var result = await block_account(data.id, 21, "GM Ban", true);
						socket.emit(
							"game_log",
							result
								? localization.message("server.admin.ban_result", { result: result })
								: localization.message("server.admin.ban_no_result"),
						);
					} catch (e) {
						socket.emit("game_log", localization.message("server.game_log.ban_error", { e: String(e) }));
					}
				})();
			} else if (action == "invincible") {
				player.s.invincible = { ms: 24 * 60 * 60 * 1000 };
				resend(player, "u+cid");
			} else if (action == "jump") {
				if (!target) {
					return socket.emit(
						"game_log",
						localization.message("server.game_log.player_not_found", { id: String(data.id) }),
					);
				}
				var spot = safe_xy_nearby(target.map, target.x - 8, target.y - 6);
				if (spot) {
					pulled = player;
					pulled.s.magiport = { ms: 400 };
					pulled.s.magiport.x = spot.x;
					pulled.s.magiport.y = spot.y;
					pulled.s.magiport.f = target.name;
					pulled.s.magiport.in = target.in;
					pulled.s.magiport.map = target.map;
					resend(pulled, "u+cid");
				} else {
					return socket.emit(
						"game_log",
						localization.message("server.game_log.no_safe_spot_near", { id: String(data.id) }),
					);
				}
			} else if (action == "mjump") {
				target = get_monsters(data.monster)[0];
				if (!target) {
					return socket.emit(
						"game_log",
						localization.message("server.game_log.monster_not_found", { monster: String(data.monster) }),
					);
				}
				var spot = safe_xy_nearby(target.map, target.x - 8, target.y - 6);
				if (spot) {
					pulled = player;
					pulled.s.magiport = { ms: 400 };
					pulled.s.magiport.x = spot.x;
					pulled.s.magiport.y = spot.y;
					pulled.s.magiport.f = target.name;
					pulled.s.magiport.in = target.in;
					pulled.s.magiport.map = target.map;
					resend(pulled, "u+cid");
				} else {
					return socket.emit(
						"game_log",
						localization.message("server.game_log.no_safe_spot_near_2", { monster: String(data.monster) }),
					);
				}
			} else if (action == "jump_list") {
				var ids = [];
				for (var id in players) {
					ids.push(players[id].name);
				}
				socket.emit("gm", { action: "jump_list", ids: ids });
			} else if (action == "server_info") {
				var info = [];
				for (var id in players) {
					info.push({ name: players[id].name, owner: players[id].owner, ip: get_ip_server(players[id]) });
				}
				//socket.emit("gm",{action:"server_info",info:info});
			}
		});
		socket.on("monsterhunt", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (simple_distance(G.maps.main.ref.monsterhunter, player, true) > B.sell_dist) {
				return fail_response("distance");
			}
			var hunted = [];
			for (var id in server.s) {
				if (server.s[id].type == "monsterhunt") {
					hunted.push(server.s[id].id);
				}
			}
			if (player.s.monsterhunt && player.s.monsterhunt.c) {
				return fail_response("monsterhunt_already");
			} else if (player.s.monsterhunt) {
				var marker = "monsterhunt_" + player.s.monsterhunt.id;
				if (server.s[marker] && server.s[marker].name === player.name) delete server.s[marker];
				delete player.s.monsterhunt;
				add_item(player, "monstertoken", { log: true, q: (gameplay == "hardcore" && 100) || 1 });
				resend(player, "u+cid+reopen");
				return success_response({ completed: true });
			}
			if (player.type == "merchant") {
				return socket.emit("game_response", "monsterhunt_merchant");
			}
			var group = encouragement_groups.get(encouragement_identity(player).key);
			var level = monster_hunt_rules.account_level(player, players, group && group.characters);
			var hunt = monster_hunt_rules.assign(G, instances, hunted, level);
			var name = hunt.name,
				count = hunt.count;
			if (gameplay == "hardcore") {
				count = max(1, parseInt(count / 10));
			}
			player.s.monsterhunt = { sn: region + " " + server_name, id: name, c: count, ms: 30 * 60 * 1000, dl: true };
			if (level >= 60)
				server.s["monsterhunt_" + name] = { name: player.name, id: name, ms: 20 * 60 * 1000, type: "monsterhunt" };
			player.hitchhikers.push(["game_response", "monsterhunt_started"]);
			resend(player, "u+cid");
			success_response({ started: true });
		});
		socket.on("ccreport", function () {
			socket.emit("ccreport", { calls: socket.calls, climit: limits.calls, total: socket.total_calls });
		});
		socket.on("tracker", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (!player.tracker) {
				return;
			}
			var data = {
				monsters: player.p.stats.monsters,
				monsters_diff: player.p.stats.monsters_diff,
				exchanges: player.p.stats.exchanges,
				maps: D.drops.maps,
				tables: {},
				max: player.max_stats,
				monsters_home_server: D.drops.monsters_home_server || {}, //add this
			}; // ,computer:false
			function register_table(table) {
				if (table) {
					table.forEach(function (drop) {
						if (drop[1] == "open" && !data.tables[drop[2]]) {
							data.tables[drop[2]] = D.drops[drop[2]];
							register_table(D.drops[drop[2]]);
						}
					});
				}
			}
			if (player.computer || 1) {
				// data.computer=true;
				data.drops = D.drops.monsters;
				data.drops_home = D.drops.monsters_home_server || {}; //mirror monsters_home
			} else {
				data.drops = {};
				data.drops_home = {};
				for (var name in data.monsters) {
					if (data.monsters[name] >= 100 && D.drops.monsters[name]) {
						data.drops[name] = D.drops.monsters[name];
					}
					if (data.monsters[name] >= 100 && D.drops.monsters_home_server[name]) {
						data.drops_home[name] = D.drops.monsters_home_server[name];
					}
				}
			}
			if (D.drops.maps.global) {
				data.global = D.drops.maps.global;
				register_table(data.global);
			}
			if (D.drops.maps.global_static) {
				data.global_static = D.drops.maps.global_static;
				register_table(data.global_static);
			}
			for (var name in data.drops) {
				register_table(data.drops[name]);
			}
			for (var name in data.drops_home) {
				//include home tables
				register_table(data.drops_home[name]);
			}
			for (var name in data.maps) {
				register_table(data.maps[name]);
			}
			for (var name in G.items) {
				if (
					G.items[name].e &&
					(player.computer ||
						1 ||
						(player.p.stats.exchanges && player.p.stats.exchanges[name] && player.p.stats.exchanges[name] >= 100))
				) {
					if (G.items[name].upgrade || G.items[name].compound) {
						for (var i = 0; i < 13; i++) {
							if (D.drops[name + i]) {
								data.tables[name + i] = D.drops[name + i];
								register_table(data.tables[name + i]);
							}
						}
					} else if (D.drops[name]) {
						data.tables[name] = D.drops[name];
						register_table(data.tables[name]);
					}
				}
			}
			socket.emit("tracker", data);
		});
		socket.on("set_home", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (player.p.dt.last_homeset && hsince(player.p.dt.last_homeset) < 36) {
				return fail_response("sh_time", { hours: 36 - hsince(player.p.dt.last_homeset) });
			}
			player.p.dt.last_homeset = new Date();
			player.p.home = region + server_name;
			delete player.s.hopsickness;
			success_response("home_set", { home: player.p.home });
		});
		socket.on("code", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (data.run) {
				players[socket.id].code = true;
			} else {
				players[socket.id].code = false;
			}
			resend(players[socket.id], "u+cid");
		});
		socket.on("property", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (data.typing) {
				if (!player.s.typing || player.s.typing.ms < 3000) {
					reduce_call_cost();
				}
				player.s.typing = { ms: 4000 };
				resend(player, "u+cid+nc");
			} else {
				var original = player.afk;
				if (player.afk == "bot" || player.afk == "code") {
				} else if (data.afk === true) {
					player.afk = true;
				} else if (data.afk === false) {
					if (player.afk !== undefined) {
						player.afk = false;
					}
				}
				if (original !== player.afk) {
					reduce_call_cost();
					resend(player, "u+cid+nc");
				}
			}
		});
		socket.on("cruise", function (speed) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			player.cruise = parseInt(speed);
			resend(player, "u+cid");
			success_response("cruise", { speed: player.cruise });
		});
		socket.on("test", function (data) {
			if (Dev) {
				console.log(data.test);
			}
			socket.emit("test", { date: new Date() });
		});
		socket.on("blocker", function (data) {
			if (data.type == "pvp") {
				if (instances["arena"].allow) {
					socket.emit("blocker", { type: "pvp", allow: 1 });
				} else {
					socket.emit("blocker", { type: "pvp" });
				}
			}
		});
		socket.on("mail_take_item", function (data) {
			var player = players[socket.id];
			var request_id = data.request_id;
			function finish_mail_item(response, extra) {
				if (!players[socket.id]) return;
				var result = Object.assign(
					{
						response: response,
						id: data.id,
						request_id: request_id,
					},
					extra || {},
				);
				if (in_arr(response, ["mail_item_taken", "mail_take_item_failed"])) result.cevent = response;
				socket.emit("game_response", result);
			}
			async function set_mail_claim(mail, claim, value) {
				return tx(
					async () => {
						var m = await tx_get(A.mail);
						if (!m || m.taken !== A.claim) ex("claim_changed");
						m.taken = A.value;
						await tx_save(m);
					},
					{ mail: mail, claim: claim, value: value },
					3,
				);
			}
			if (!player) {
				return;
			}
			if (mode.prevent_external) {
				return finish_mail_item("not_in_this_server", { failed: true, reason: "not_in_this_server" });
			}
			if (typeof data.id !== "string" || !data.id.startsWith("ML_"))
				return finish_mail_item("mail_item_already_taken", { failed: true, reason: "invalid_mail" });
			var player_owner = player.owner;
			(async function () {
				var claim = "mailclaim_" + randomStr(40);
				var delivered = false;
				var delivered_item;
				var mail;
				try {
					mail = await get(data.id);
					if (!mail) return finish_mail_item("mail_item_already_taken", { failed: true, reason: "invalid_mail" });
					var R = await tx(
						async () => {
							var m = await tx_get(A.mail);
							if (!m || !m.owner || !in_arr(A.owner, m.owner) || mail_receiver(m) !== A.owner) ex("not_owner");
							if (!m.item) ex("no_item");
							if (m.character && m.character !== A.character) ex("wrong_character");
							if (m.taken && m.taken !== A.claim) ex("already_taken");
							m.taken = A.claim;
							await tx_save(m);
							R.item = m.info.item;
							R.cave_award = m.cave_award === true;
						},
						{ mail: mail, owner: player_owner, character: player.real_id, claim: claim },
						3,
					).catch(function (error) {
						log_trace("mail claim transaction", error);
						return { failed: true, reason: "exception" };
					});
					if (R.failed && R.reason == "exception") {
						var latest_mail = await get(data.id);
						if (latest_mail && latest_mail.taken === claim)
							R = { success: true, item: latest_mail.info.item, cave_award: latest_mail.cave_award === true };
						else if (latest_mail && latest_mail.taken) R.reason = "already_taken";
					}
					if (R.failed) {
						if (in_arr(R.reason, ["already_taken", "no_item"])) {
							return finish_mail_item("mail_item_already_taken", { failed: true, reason: R.reason });
						}
						return finish_mail_item("mail_take_item_failed", { failed: true, reason: R.reason || "claim_failed" });
					}
					var live_player = players[socket.id];
					var item = JSON.parse(R.item);
					var gold_attachment =
						R.cave_award &&
						Number.isSafeInteger(item?.gold) &&
						item.gold > 0 &&
						item.gold <= G.events.dreams.gold_limit;
					if (!gold_attachment && (!item || !item.name || !G.items[item.name])) ex("invalid_item");
					if (!live_player || (!gold_attachment && !can_add_item(live_player, item))) {
						var released = await set_mail_claim(mail, claim, false);
						if (released.failed) console.error("mail claim release failed: " + released.reason);
						if (live_player) finish_mail_item("inv_size", { failed: true, reason: "inv_size" });
						return;
					}
					if (gold_attachment) live_player.gold += item.gold;
					else add_item(live_player, item, { announce: false });
					delivered = true;
					delivered_item = item;
					var completed = await set_mail_claim(mail, claim, true);
					if (completed.failed) console.error("mail claim completion failed: " + completed.reason);
					resend(live_player, "reopen");
					finish_mail_item(
						"mail_item_taken",
						gold_attachment ? { success: true, gold: item.gold } : { success: true, item: cache_item(item) },
					);
				} catch (e) {
					console.error("take_item_from_mail error", e);
					if (mail) {
						var settled = await set_mail_claim(mail, claim, delivered);
						if (settled.failed && settled.reason != "claim_changed")
							console.error("mail claim recovery failed: " + settled.reason);
					}
					if (delivered)
						finish_mail_item(
							"mail_item_taken",
							delivered_item.gold
								? { success: true, gold: delivered_item.gold }
								: { success: true, item: cache_item(delivered_item) },
						);
					else finish_mail_item("mail_take_item_failed", { failed: true, reason: "coms_failure" });
				}
			})();
		});
		socket.on("mail", function (data) {
			var player = players[socket.id];
			if (!player) return;
			if (mode.prevent_external) return fail_response("not_in_this_server");
			if (!data || typeof data.to !== "string" || !data.to.trim() || data.to.length > 100)
				return fail_response("invalid");
			if (mail_send_busy(player)) return fail_response("in_progress");
			void send_player_mail(player, data);
			success_response("mail_sending", { success: false, in_progress: true, received: "unknown" });
		});

		socket.on("leave", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (generated_entry(player)) {
				cave_settle_purse(generated_entry(player).record);
				generated_exit(player, "exit");
				return success_response();
			}
			if (!can_walk(player)) {
				return fail_response("transport_failed");
			}
			if (
				(0 && player.s.block) ||
				player.targets > 5 ||
				!(player.map == "jail" || player.map == "cyberland" || instances[player.in].solo)
			) {
				return fail_response("cant_escape");
			}
			transport_player_to(player, B.start_map);
			success_response();
		});
		socket.on("transport", function (data) {
			var player = players[socket.id];
			var can_reach = false;
			if (!player) {
				return;
			} // this was missing, probably caused a production exception - should be added everywhere [04/09/16]
			if (!can_walk(player) || player.map == "jail") {
				return fail_response("transport_failed");
			}
			if (generated_entry(player)) {
				void generated_use_door(player, data)
					.then((result) =>
						socket.emit(
							"game_response",
							Object.assign({ response: "data", place: "transport", success: true }, result),
						),
					)
					.catch((error) =>
						socket.emit("game_response", { response: "data", place: "transport", failed: true, reason: error.message }),
					);
				return;
			}
			var new_map = G.maps[data.to];
			var s = data.s || 0;
			var the_door = null;
			if (
				!new_map ||
				!instances[data.to] ||
				!instances[data.to].allow ||
				!generated_can_enter(player, instances[data.to])
			) {
				return fail_response("cant_enter");
			}
			if ((0 && player.s.block) || player.targets > 5) {
				return fail_response("cant_escape");
			}

			(G.maps[player.map].doors || []).forEach(function (door) {
				if (
					!can_reach &&
					door[4] == data.to &&
					s == (door[5] || 0) &&
					distance(
						{
							map: player.map,
							x: G.maps[player.map].spawns[door[6]][0],
							y: G.maps[player.map].spawns[door[6]][1],
							width: door[2],
							height: door[3],
						},
						player,
					) < B.door_dist
				) {
					can_reach = "door";
					the_door = door;
				}
			});
			if ((player.map == "woffice" && gameplay == "hardcore") || player.role == "gm") {
				can_reach = "transport";
			}
			if (
				!can_reach &&
				G.maps[player.map].ref.transporter &&
				simple_distance(G.maps[player.map].ref.transporter, player) < B.transporter_dist &&
				G.npcs.transporter.places[data.to] === s
			) {
				can_reach = "transport";
			}
			if (can_reach == "transport" && player.s.dampened) {
				return fail_response("transport_cant_dampened");
			}
			if (!can_reach) {
				return fail_response("transport_cant_reach");
			}
			if (the_door && the_door[7] == "protected") {
				var protected = false;
				for (var x in instances[player.in].monsters || {}) {
					if (instances[player.in].monsters[x].map_def.gatekeeper) {
						protected = true;
					}
				}
				if (protected) {
					return fail_response("transport_cant_protection");
				}
			}
			if (
				the_door &&
				the_door[7] == "ulocked" &&
				G.maps[data.to].mount &&
				player.user &&
				!(player.user.unlocked && player.user.unlocked[data.to])
			) {
				return fail_response("transport_cant_locked");
			}

			if (instances[data.to].mount && !player.user) {
				if (player.mounting || player.unmounting) {
					return fail_response("bank_opi");
				}
				// SECURITY GATE: a "ulocked" bank level (e.g. bank_u) can be entered from a
				// non-bank map (level2 -> bank_u) where player.user isn't loaded yet, so the
				// synchronous ulocked check above is skipped. Verify the unlock flag with a
				// cheap projected read before committing to the mount. Read-only, no tx.
				// player.unlock_checking is set SYNCHRONOUSLY so spammed transport calls are
				// rejected here (bank_opi) instead of each launching a concurrent DB read.
				if (the_door && the_door[7] == "ulocked") {
					if (player.unlock_checking) {
						return fail_response("bank_opi");
					}
					player.unlock_checking = true;
					var the_to = data.to,
						the_s = s;
					(async function () {
						try {
							var proj = {};
							proj["info.unlocked." + the_to] = 1;
							var doc = await db
								.collection(get_kind_from_id(player.owner))
								.findOne({ _id: player.owner }, { projection: proj });
							if (!(doc && doc.info && doc.info.unlocked && doc.info.unlocked[the_to])) {
								return socket.emit("game_response", {
									response: "transport_cant_locked",
									failed: true,
									place: "transport",
								});
							}
							// Re-validate after the async gap, then mount as usual.
							if (!players[socket.id] || player.user || player.mounting || player.unmounting) {
								return;
							}
							add_call_cost(32, undefined, "bank");
							player.mounting = new Date();
							player.mount_to = the_to;
							player.mount_s = the_s;
							sync_loop();
							socket.emit("game_response", { response: "data", success: false, in_progress: true, place: "transport" });
						} catch (e) {
							console.error("ulocked mount gate error", e);
						} finally {
							player.unlock_checking = false;
						}
					})();
					return;
				}
				add_call_cost(32, undefined, "bank");
				player.mounting = new Date();
				player.mount_to = data.to;
				player.mount_s = s;
				sync_loop();
				return success_response({ success: false, in_progress: true });
			} else if (!instances[data.to].mount && player.user) {
				// previously handled at transport_player_to
				if (player.mounting || player.unmounting) {
					return fail_response("bank_opi");
				}
				add_call_cost(16, undefined, "bank");
				player.unmounting = new Date();
				player.unmount_to = data.to;
				player.unmount_s = s;
				sync_loop();
				return success_response({ success: false, in_progress: true });
			} else if (0 && instances[data.to].mount && player.user && data.to != player.map) {
				// an easy prevention for the bank re-entry nuisance, bank can be re-entered physically but not digitally [03/11/16]
				// commented out for bank_u / bank_b [06/05/20]
				return fail_response("transport_failed");
			} else {
				decay_s(player, 5200);
				transport_player_to(player, data.to, s);
				return success_response();
			}
		});
		socket.on("enter", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (gameplay != "normal") {
				return fail_response("transport_failed");
			}
			if (!can_walk(player) || player.map == "jail") {
				return fail_response("transport_failed");
			}
			if (player.s.block || player.targets > 5) {
				return fail_response("cant_escape");
			}
			// if(player.role!="gm" && !(data.place==player.map && player.map=="cgallery"))
			// {
			// 	if(data.place!="resort" && !G.maps[player.map].ref.transporter || simple_distance(G.maps[player.map].ref.transporter,player)>80) return socket.emit("game_response","transport_cant_reach");
			// 	if(data.place=="resort" && player.map!="resort") return socket.emit("game_response","transport_cant_reach");
			// }
			if (data.place === "dreams") {
				void enter_dreams(player, data);
				return;
			}
			server_log(data);
			var name = randomStr(24);
			if (data.place == "resort" && 0) {
				var name = "resort_" + data.name;
				instance = instances[name] || create_instance(name, "resort_map");
				transport_player_to(player, name);
			} else if (data.place == "duelland") {
				if (instances[data.name] && instances[data.name].map == "duelland") {
					transport_player_to(player, data.name);
					instance_emit(
						data.name,
						"game_log",
						localization.message(
							"server.game_log.is_spectating_the_duel",
							{ player: String(player.name) },
							{ color: "gray" },
						),
					);
				} else {
					return fail_response("cant_enter");
				}
			} else if (
				data.place == "crypt" ||
				data.place == "winter_instance" ||
				data.place == "spider_instance" ||
				data.place == "tomb"
			) {
				var f = "cave";
				var ref = G.maps.cave.spawns[2];
				var item = "cryptkey";
				if (data.place == "winter_instance") {
					f = "winterland";
					ref = G.maps.winterland.spawns[5];
					item = "frozenkey";
				}
				if (data.place == "spider_instance") {
					f = "gateway";
					ref = G.maps.gateway.spawns[3];
					item = "spiderkey";
				}
				if (data.place == "tomb") {
					f = "mansion";
					ref = G.maps.mansion.spawns[1];
					item = "tombkey";
				}
				if (simple_distance(player, { in: f, map: f, x: ref[0], y: ref[1] }) > 120) {
					return fail_response("transport_cant_reach");
				}
				if (data.name) {
					// Player requested to enter an existing instance
					if (instances[data.name] && instances[data.name].map == data.place) {
						// The instance exists
						transport_player_to(player, data.name);
					} else {
						// The instance doesn't exist
						return fail_response("transport_cant_invalid");
					}
				} else {
					if (!consume_one_by_id(player, item)) {
						return fail_response("transport_cant_item", { items: { [item]: 1 } });
					}
					instance = create_instance(name, data.place);
					transport_player_to(player, name);
				}
				resend(player, "u+cid+reopen");
			} else if (data.place == "dungeon0" && player.role == "gm") {
				instance = create_instance(name, "dungeon0", { solo: player.id });
				transport_player_to(player, name);
			} else if (data.place == "cgallery" && player.role == "gm") {
				var point = null;
				if (player.map == "cgallery") {
					point = [player.x, player.y];
				}
				instance = create_instance(name, "cgallery", { solo: player.id });
				transport_player_to(player, name, point);
				var bodies = [];
				var heads = [];
				var hairs = [];
				var wings = [];
				var hats = [];
				for (var s in G.sprites) {
					var current = G.sprites[s];
					var matrix = current.matrix;
					if (current.skip || current.rskip) {
						continue;
					}
					if (!in_arr(current.type, ["body", "head", "hair", "s_wings", "hat"])) {
						continue;
					}
					for (var i = 0; i < matrix.length; i++) {
						for (var j = 0; j < matrix[i].length; j++) {
							if (!matrix[i][j]) {
								continue;
							}
							if (current.type == "body") {
								bodies.push(matrix[i][j]);
							}
							if (current.type == "head") {
								heads.push(matrix[i][j]);
							}
							if (current.type == "hair") {
								hairs.push(matrix[i][j]);
							}
							if (current.type == "hat") {
								hats.push(matrix[i][j]);
							}
							if (current.type == "s_wings") {
								wings.push(matrix[i][j]);
							}
							T[matrix[i][j]] = current.type;
						}
					}
				}
				var xs = [-80, -40, 0, 40, 80];
				for (var n = 0; n < bodies.length; n++) {
					var npc = create_npc(
						{
							name: bodies[n],
							level: 1,
							speed: 12,
							hp: 1000,
							skin: bodies[n],
							cx: {},
						},
						{
							position: [xs[n % xs.length], -parseInt(n / xs.length) * 40],
							id: bodies[n],
						},
						instance,
					);
					npc.ctype = "body";
					npc.cx = { head: heads[n] };
					npc.id = "body: " + bodies[n];
					instance.players[NPC_prefix + npc.id] = npc;
				}
				for (var n = 0; n < heads.length; n++) {
					var npc = create_npc(
						{ name: heads[n], level: 1, speed: 12, hp: 1000, skin: bodies[0], cx: {} },
						{ position: [xs[n % xs.length] + 240, -parseInt(n / xs.length) * 40], id: heads[n] },
						instance,
					);
					npc.ctype = "head";
					npc.cx = { head: heads[n] };
					npc.id = "head: " + heads[n];
					instance.players[NPC_prefix + npc.id] = npc;
				}
				for (var n = 0; n < hairs.length; n++) {
					var npc = create_npc(
						{ name: hairs[n], level: 1, speed: 12, hp: 1000, skin: bodies[1], cx: {} },
						{ position: [xs[n % xs.length] + 480, -parseInt(n / xs.length) * 40], id: hairs[n] },
						instance,
					);
					npc.ctype = "hair";
					npc.cx = { head: heads[0], hair: hairs[n] };
					npc.id = "hair: " + hairs[n];
					instance.players[NPC_prefix + npc.id] = npc;
				}
				for (var n = 0; n < hats.length; n++) {
					var npc = create_npc(
						{ name: hats[n], level: 1, speed: 12, hp: 1000, skin: bodies[2], cx: {} },
						{ position: [xs[n % xs.length] + 720, -parseInt(n / xs.length) * 40], id: hats[n] },
						instance,
					);
					npc.ctype = "hat";
					npc.cx = { head: heads[0], hat: hats[n] };
					npc.id = "hair: " + hats[n];
					instance.players[NPC_prefix + npc.id] = npc;
				}
			} else {
				return fail_response("transport_cant_reach");
			}
			success_response();
		});
		socket.on("town", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (generated_entry(player)) return fail_response("cant_escape");
			// if(player.last.town && mssince(player.last.town)<1200) return; // bad ui experience [Unknown] - got reported and disabled [25/03/22]
			if (!can_walk(player) || player.map == "jail") {
				return fail_response("transport_failed");
			}
			if ((0 && player.s.block) || player.targets > 5) {
				return fail_response("cant_escape");
			}
			player.c.town = { ms: min((player.c.town && player.c.town.ms) || 5000, 3000) };
			resend(player, "u+nc");
			success_response({ success: false, in_progress: true });
		});
		socket.on("respawn", function (data) {
			const player = players[socket.id];
			if (!player || !player.rip) {
				return fail_response("invalid");
			}

			if (generated_entry(player)) {
				cave_fallen(player);
				return fail_response("cave_rescuer");
			}

			if (player.rip_time) {
				const msRemaining = B.rip_time - mssince(player.rip_time);
				if (msRemaining > 0) {
					return fail_response("cant_respawn", { ms: msRemaining });
				}
			}

			delete player.s.block;
			player.hp = player.max_hp;
			player.mp = round(player.max_mp / 2);
			player.rip = false;
			if (gameplay == "hardcore") {
				reset_player(player, 1);
			}

			if (data && data.safe) {
				// gameplay=="hardcore" &&
				transport_player_to(player, "woffice", 0, 1);
			} else {
				var place = G.maps[player.map].on_death || G.maps[B.start_map].on_death || ["main", 0];
				transport_player_to(player, place[0], place[1], 1);
			}
			if (player.party) {
				send_party_update(player.party);
			}
			invincible_logic(player);
			resend(player, "u+cid");
			success_response("data", { place: "respawn", cevent: "respawn" });
		});
		socket.on("random_look", function (data) {
			return socket.emit("game_log", "socket.emit('enter',{place:'cgallery'})");
			var player = players[socket.id];
			if (!player) {
				return;
			}
			var bodies = [];
			var heads = [];
			var hairs = [];
			var wings = [];
			var hats = [];
			if (player.rlooks == 25 && !Dev && player.role != "gm") {
				return;
			}
			if (player.role == "gm") {
				reduce_call_cost(40);
			}
			player.rlooks = (player.rlooks || 0) + 1;
			for (var s in G.sprites) {
				var current = G.sprites[s];
				var matrix = current.matrix;
				if (current.skip || current.rskip) {
					continue;
				}
				if (!in_arr(current.type, ["body", "head", "hair", "s_wings", "hat"])) {
					continue;
				}
				for (var i = 0; i < matrix.length; i++) {
					for (var j = 0; j < matrix[i].length; j++) {
						if (!matrix[i][j]) {
							continue;
						}
						if (current.type == "body") {
							bodies.push(matrix[i][j]);
						}
						if (current.type == "head") {
							heads.push(matrix[i][j]);
						}
						if (current.type == "hair") {
							hairs.push(matrix[i][j]);
						}
						if (current.type == "hat") {
							hats.push(matrix[i][j]);
						}
						if (current.type == "s_wings") {
							wings.push(matrix[i][j]);
						}
					}
				}
			}
			var head = "head";
			if (Math.random() < 0.1) {
				head = random_one(heads);
			}
			player.tskin = random_one(bodies);
			player.tcx = [head, random_one(hairs)];
			if (Math.random() < 0.08) {
				player.tcx.push(random_one(wings));
			}
			if (Math.random() < 0.4) {
				player.tcx.push(random_one(hats));
			}
			resend(player, "u+cid");
		});
		socket.on("unlock", function (data) {
			return; // [27/06/18]
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (gameplay == "normal") {
				return;
			} // ? [27/06/18]
			if (data.name == "code") {
				var item = player.items[data.num || 0];
				if (!item || item.name != "computer" || item.charges === 0 || item.charges < 0 || player.unlocking_code) {
					return;
				}
				if (!item.charges) {
					item.charges = 2;
				}
				item.charges--;
				player.citems[data.num || 0] = player.items[data.num || 0]; // explicitly linked to the actual item
				player.unlocking_code = true;
				(async function () {
					try {
						var user = await get(player.owner);
						if (!user) {
							socket.emit("game_log", localization.message("server.game_log.unlock_failed", {}));
							player.unlocking_code = false;
							return;
						}
						if (gf(user, "code_unlocked")) {
							socket.emit(
								"game_log",
								localization.message(
									"server.game_log.your_code_slots_are_already_unlocked_you_can_lend_your_ancient_computer",
									{},
								),
							);
							item.charges++;
							player.unlocking_code = false;
							return;
						}
						var R = await tx(
							async () => {
								R.element = await tx_get(A.user);
								R.element.info.code_unlocked = new Date();
								await tx_save(R.element);
							},
							{ user: user },
						);
						player.unlocking_code = false;
						if (R.failed) {
							socket.emit(
								"game_log",
								localization.message("server.game_log.unlock_failed_email_hello_adventure_land_with_a_screenshot", {}),
							);
							return;
						}
						server_log("user_operation_code: done", 1);
						socket.emit("game_log", localization.message("server.game_log.code_slots_increased_to_100", {}));
						resend(player, "reopen");
					} catch (e) {
						console.error("user_operation code_unlock error", e);
						player.unlocking_code = false;
					}
				})();
			}
		});
		socket.on("dismantle", function (data) {
			var player = players[socket.id];
			var check = true;
			var items = [];
			if (!player || player.user) {
				return fail_response("cant_in_bank");
			}
			if (!player.computer && simple_distance(G.maps.main.ref.craftsman, player) > B.sell_dist) {
				return fail_response("distance");
			}
			// if(player.esize<=0) return socket.emit("game_response","inventory_full");
			var item = player.items[data.num];
			if (item && item.l) return fail_response("item_locked");
			if (item && item.b) return fail_response("item_blocked");
			if (item && item.level && G.items[item.name].compound) {
				var cost = min(50000000, calculate_item_value(item) * 10);
				if (player.gold < cost) {
					return fail_response("gold_not_enough");
				}
				if (player.esize < 2) {
					return fail_response("inv_size");
				}
				if (G.items[item.name].type == "booster") {
					return fail_response("dismantle_cant");
				}
				player.gold -= cost;
				consume_one(player, data.num);
				add_item(
					player,
					{ name: item.name, level: item.level - 1, grace: parseInt((item.grace || 0) / 3) },
					{ announce: false },
				);
				add_item(
					player,
					{ name: item.name, level: item.level - 1, grace: parseInt((item.grace || 0) / 3) },
					{ announce: false },
				);
				add_item(
					player,
					{ name: item.name, level: item.level - 1, grace: parseInt((item.grace || 0) / 3) },
					{ announce: false },
				);
				resend(player, "reopen+nc+inv");
				return success_response("dismantle", { name: item.name, level: item.level, cost: cost, cevent: true });
			}
			if (!item || !G.dismantle[item.name]) {
				return fail_response("dismantle_cant");
			}
			if (player.gold < G.dismantle[item.name].cost) {
				return fail_response("gold_not_enough");
			}
			if (
				!can_add_items(player, list_to_pseudo_items(G.dismantle[item.name].items), {
					space: ((item.q || 1) == 1 && 1) || 0,
				})
			) {
				return fail_response("inv_size");
			}
			player.gold -= G.dismantle[item.name].cost;
			consume_one(player, data.num);
			G.dismantle[item.name].items.forEach(function (e) {
				if (e[0] < 1 && Math.random() > e[0]) {
					return;
				}
				add_item(player, e[1], { q: max(1, e[0]), p: item.p && !G.titles[item.p].misc && item.p });
			});
			resend(player, "reopen+nc+inv");
			success_response("dismantle", { name: item.name, cevent: true });
		});
		socket.on("craft", function (data) {
			var player = players[socket.id];
			var check = true;
			var items = [];
			var quantity = {};
			var place = {};
			var space = false;
			var p = {};
			var locked = false;
			if (!player || player.user) {
				return fail_response("cant_in_bank");
			}
			if (player.rip || player.dead) return fail_response("disabled");
			if (
				!data ||
				!Array.isArray(data.items) ||
				!data.items.length ||
				data.items.length > 9 ||
				data.items.some(
					(x) => !Array.isArray(x) || !Number.isInteger(x[1]) || x[1] < 0 || x[1] >= player.items.length,
				) ||
				new Set(data.items.map((x) => x[1])).size !== data.items.length
			)
				return fail_response("invalid");
			data.items.forEach(function (x) {
				if (!player.items[x[1]]) {
					check = false;
				} else if (player.items[x[1]].l || player.items[x[1]].b || player.items[x[1]].giveaway) {
					check = false;
					locked = true;
				} else {
					var name = player.items[x[1]].name;
					if (player.items[x[1]].level) {
						name += "+" + player.items[x[1]].level;
					}
					items.push(name);
					quantity[player.items[x[1]].name] = player.items[x[1]].q || 1; // (quantity[player.items[x[1]].name]||0)+ removed this part, seems like a bad initial addition [17/06/18]
					place[player.items[x[1]].name] = x[1];
					if (player.items[x[1]].p && !G.titles[player.items[x[1]].p].misc) {
						p[player.items[x[1]].p] = player.items[x[1]].p;
					}
				}
			});
			if (locked) {
				return fail_response("item_locked");
			}
			if (!check) {
				return fail_response("no_item");
			}
			//if(items.length<2) return socket.emit("game_response","craft_atleast2");
			items.sort();
			var key = items.join(",");
			// console.log(key);
			if (!D.craftmap[key]) {
				return fail_response("craft_cant");
			}
			var name = D.craftmap[key];
			var crafter = crafting_npc(G.craft[name], events);
			if (crafter === "anniversary_baker" && !npcs[crafter]) return fail_response("craft_cant");
			var enough = true;
			if (
				!player.computer &&
				crafter === "craftsman" &&
				simple_distance(get_npc_coords("craftsman"), player) > B.sell_dist
			) {
				return fail_response("distance");
			}
			if (
				!player.computer &&
				crafter !== "craftsman" &&
				distance(npcs[crafter] || get_npc_coords(crafter), player) > B.sell_dist
			) {
				return fail_response("distance");
			}
			if (player.gold < G.craft[name].cost) {
				return fail_response("gold_not_enough");
			}
			G.craft[name].items.forEach(function (i) {
				if (quantity[i[1]] < i[0]) {
					enough = false;
				}
				if (quantity[i[1]] == i[0]) {
					space = true;
				}
			});
			var output = G.craft[name].output;
			var crafted = create_new_item(output ? output.name : name);
			if (output && output.data) crafted.data = output.data;
			if (!space && !can_add_item(player, crafted)) {
				return fail_response("inventory_full");
			}
			if (!enough) {
				return fail_response("craft_cant_quantity");
			}
			player.gold -= G.craft[name].cost;
			G.craft[name].items.forEach(function (x) {
				consume(player, place[x[1]], x[0]);
			});
			var i = add_item(player, crafted, { r: 1, p: Object.keys(p).length && random_one(p) });
			resend(player, "reopen+nc+inv");
			success_response("craft", { num: i, name: crafted.name, cevent: true });
		});
		socket.on("exchange", function (data) {
			data = data || {};
			const fail = (reason) => fail_response(reason, { request_id: data.request_id });
			const player = players[socket.id];
			if (!player) {
				return fail("invalid");
			}
			if (data.request_id !== undefined && (typeof data.request_id !== "string" || data.request_id.length > 128))
				return fail("invalid");
			if (player.q.exchange) {
				return fail("exchange_existing");
			}
			if (player.user) {
				return fail("cant_in_bank");
			}

			const item = player.items[data.item_num];
			if (!item) {
				return fail("invalid");
			}
			if (item.l) {
				return fail("item_locked");
			}
			const def = G.items[item.name];
			const suffix = def && (def.compound || def.upgrade) ? item.level || 0 : "";
			const dropId = item.name + suffix;
			if (!def || !def.e || !D.drops[dropId]) {
				return fail("invalid");
			}
			if (player.esize <= 0 && (item.q || 1) != def.e) {
				return fail("inventory_full");
			}
			if (!player.computer) {
				const dist = distance(player, def.quest ? G.quests[def.quest] : G.maps.main.exchange);
				if (dist > B.sell_dist) {
					return fail("distance");
				}
			}
			if (def.e > 1 && item.q < def.e) {
				return fail("exchange_notenough");
			}
			player.p.stats.exchanges[dropId] = (player.p.stats.exchanges[dropId] || 0) + 1;
			consume(player, data.item_num, def.e);
			const num = add_item(player, "placeholder");
			let ms = gameplay === "hardcore" ? 400 : 3000 + Math.floor(Math.random() * 3000);
			if (player.s.massexchange) {
				ms /= 2;
				delete player.s.massexchange;
			}
			if (player.s.massexchangepp) {
				ms /= 10;
				delete player.s.massexchangepp;
			}
			player.q.exchange = { ms: ms, len: ms, name: item.name, id: dropId, q: def.e, num: num };
			if (data.request_id) player.q.exchange.request_id = data.request_id;
			if (suffix) {
				player.q.exchange.s = suffix;
			}
			if (item.v) {
				player.q.exchange.v = item.v;
			}
			if (def.quest) {
				player.q.exchange.qs = def.quest;
			}
			resend(player, "reopen+nc+inv");
			success_response({ success: false, in_progress: true, num: num, request_id: data.request_id });
		});
		socket.on("exchange_buy", function (data) {
			//console.log(JSON.stringify(data));
			var player = players[socket.id];
			var item = player.items[data.num];
			var def = G.items[item && item.name];
			if (!player || player.user) {
				return fail_response("cant_in_bank");
			}
			if (!def || def.type != "token") {
				return fail_response("invalid");
			}
			var npc = G.maps.main.ref[G.items[item.name].npc || item.name + "s"];
			var num = -1;
			if (!G.tokens[item.name][data.name]) {
				return fail_response("invalid");
			}
			if (item.l) {
				return fail_response("item_locked");
			}
			npc.name = player.name;
			if (item.q != data.q) {
				return fail_response("safety_check");
			}
			if (!player.computer && simple_distance(npc, player) > B.sell_dist) {
				return fail_response("distance");
			}
			if (item.q < G.tokens[item.name][data.name]) {
				return fail_response("exchange_notenough");
			}

			if (G.tokens[item.name][data.name] < 1) {
				var q = parseInt(1 / G.tokens[item.name][data.name]);
				if (item.q != 1 && !can_add_item(player, { name: data.name, q: q })) {
					return fail_response("inventory_full");
				}
				consume(player, data.num, 1);
				num = add_item(player, data.name, { q: q, announce: false, r: true });
			} else {
				var name = data.name;
				var idata = undefined;
				if (name.search("-") != -1) {
					idata = name.split("-")[1];
					name = name.split("-")[0];
				}
				var new_item = create_new_item(name);
				if (idata) {
					new_item.data = idata;
				}
				if (item.q != G.tokens[item.name][data.name] && !can_add_item(player, new_item)) {
					return fail_response("inventory_full");
				}
				consume(player, data.num, G.tokens[item.name][data.name]);
				num = add_item(player, new_item, { announce: false, r: true });
			}

			xy_emit(npc, "upgrade", { type: item.name + "s", success: 1 });
			resend(player, "reopen+nc+inv");
			success_response({ num: num, cevent: true });
		});

		socket.on("destat", function (data) {
			var player = players[socket.id];
			if (!player || player.user) {
				return fail_response("cant_in_bank", data.request_id && { request_id: data.request_id });
			}
			if (!player.computer && simple_distance(G.maps.desertland.ref.scrollsmith, player) > B.sell_dist) {
				return fail_response("distance", data.request_id && { request_id: data.request_id });
			}
			var item = player.items[data.num];
			if (!item) {
				return fail_response("no_item", data.request_id && { request_id: data.request_id });
			}
			var def = G.items[item.name];
			if (item.stat_type == null) {
				return fail_response("scrollsmith_cant", data.request_id && { request_id: data.request_id });
			}
			var scrolltype = item.stat_type + "scroll";
			if (scrolltype == "mp_costscroll") {
				scrolltype = "mpcostscroll";
			}
			var scrolldef = G.items[scrolltype];
			if (!scrolldef) {
				return fail_response("scrollsmith_cant", data.request_id && { request_id: data.request_id }); // Just in case there isn't actually an item associated with the scroll... should never happen, though.
			}
			var needed = [1, 10, 100, 1000, 9999, 9999, 9999];
			var ograde = calculate_item_grade(def, { name: item.name, level: 0 });
			var cost = needed[ograde] * scrolldef.g * 10;
			if (player.gold < cost) {
				return fail_response("gold_not_enough", data.request_id && { request_id: data.request_id });
			}
			if (!can_add_items(player, list_to_pseudo_items([[needed[ograde], scrolltype]]))) {
				return fail_response("inv_size", data.request_id && { request_id: data.request_id });
			}
			player.gold -= cost;
			add_item(player, scrolltype, { q: needed[ograde] });
			delete item.stat_type;
			socket.emit("game_response", { response: "scrollsmith_success", gold: cost });
			player.citems[data.num] = cache_item(player.items[data.num]);
			resend(player, "reopen+nc");
			success_response(
				data.request_id && {
					request_id: data.request_id,
					num: data.num,
					cost: cost,
					scroll: scrolltype,
					quantity: needed[ograde],
				},
			);
		});
		socket.on("item_title", function (data) {
			const fail = (reason) => fail_response("data", "item_title", { reason });
			const player = players[socket.id];
			if (!player || !data || typeof data != "object" || Array.isArray(data)) return fail("invalid");
			if (player.user) return fail("cant_in_bank");
			if (!player.computer && simple_distance(G.maps.desertland.ref.titlekeeper, player) > B.sell_dist)
				return fail("distance");
			if (!Number.isInteger(data.num) || data.num < 0 || data.num >= player.items.length) return fail("invalid");
			const item = player.items[data.num];
			if (!item || !G.items[item.name]) return fail("no_item");
			if (item.b || item.giveaway || item.r) return fail("item_blocked");
			if (!seen_item_matches(item, data.item) || item.q !== data.item.q) return fail("item_changed");
			const titles = item_title_choices(item);
			if (typeof data.title != "string" || !titles.includes(data.title)) return fail("title_not_unlocked");
			const changed = item.p !== data.title;
			const cost = changed ? G.npcs.titlekeeper.cost : 0;
			if (player.gold < cost) return fail("gold_not_enough");
			if (changed) {
				// Switching selects an earned title; it does not unlock or discard any title.
				if (!Array.isArray(item.ps)) item.ps = [];
				if (item.p && !item.ps.includes(item.p)) item.ps.push(item.p);
				item.p = data.title;
				player.gold -= cost;
				player.citems[data.num] = cache_item(item);
				resend(player, "reopen+nc");
			}
			success_response("data", "item_title", { num: data.num, title: item.p, cost, changed });
		});
		socket.on("locksmith", function (data) {
			var player = players[socket.id];
			var item = player.items[data.item_num];
			var def = G.items[item && item.name];
			if (!player || player.user) {
				return fail_response("cant_in_bank");
			}
			if (!player.computer && simple_distance(G.maps.desertland.ref.locksmith, player) > B.sell_dist) {
				return fail_response("distance");
			}
			var item = player.items[data.num];
			if (!item) {
				return fail_response("no_item");
			}
			var def = G.items[item.name];
			if (in_arr(def.type, ["uscroll", "cscroll", "pscroll", "offering", "tome"])) {
				return fail_response("locksmith_cant");
			}
			if (data.operation == "unlock") {
				if (!item.l) {
					resend(player, "reopen+nc");
					return fail_response("locksmith_aunlocked", "locksmith", "already_unlocked");
				}
				if (item.l == "s") {
					if (player.gold < 250000) {
						return fail_response("gold_not_enough");
					}
					player.gold -= 250000;
					item.ld = JSON.stringify(future_s(2 * 24 * 60 * 60));
					item.l = "u";
					socket.emit("game_response", "locksmith_unsealed");
				} else if (item.l == "u") {
					var date = new Date(JSON.parse(item.ld));
					if (date < new Date()) {
						delete item.l;
						socket.emit("game_response", "locksmith_unseal_complete");
					} else {
						resend(player, "reopen+nc");
						return success_response("locksmith_unsealing", { hours: -hsince(date), success: false, in_progress: true });
					}
				} else {
					if (player.gold < 250000) {
						return fail_response("gold_not_enough");
					}
					player.gold -= 250000;
					delete item.l;
					socket.emit("game_response", "locksmith_unlocked");
				}
			} else if (data.operation == "lock") {
				if (item.l) {
					resend(player, "reopen+nc");
					return fail_response("locksmith_alocked", "locksmith", "already_locked");
				}
				if (player.gold < 250000) {
					return fail_response("gold_not_enough");
				}
				player.gold -= 250000;
				item.l = "l";
				socket.emit("game_response", "locksmith_locked");
			} else if (data.operation == "seal") {
				if (player.gold < 250000) {
					return fail_response("gold_not_enough");
				}
				player.gold -= 250000;
				item.l = "s";
				socket.emit("game_response", "locksmith_sealed");
			}
			player.citems[data.num] = cache_item(player.items[data.num]);
			resend(player, "reopen+nc");
			success_response();
		});
		socket.on("compound", function (data) {
			try {
				var player = players[socket.id];
				if (!Array.isArray(data.items) || data.items.length != 3) {
					return fail_response("no_item");
				}
				if (!Number.isInteger(data.items[0]) || !Number.isInteger(data.items[1]) || !Number.isInteger(data.items[2])) {
					return fail_response("no_item");
				}
				var item0 = player.items[data.items[0]];
				var item1 = player.items[data.items[1]];
				var item2 = player.items[data.items[2]];
				var scroll = player.items[data.scroll_num];
				var result;
				var ex = "";
				if (!player || player.user) {
					return fail_response("cant_in_bank");
				}
				G.maps.main.compound.name = player.name;
				if (player.q.compound) {
					return fail_response("compound_in_progress", "compound", "in_progress");
				}
				var offering = player.items[data.offering_num];
				if (offering && G.items[offering.name].type != "offering") {
					return socket.emit("game_response", "compound_invalid_offering");
				}
				if (!scroll) {
					return socket.emit("game_response", "compound_no_scroll");
				}
				if (!item0 || !item1 || !item2) {
					return fail_response("no_item");
				}
				if (!player.computer && simple_distance(G.maps.main.compound, player) > B.sell_dist) {
					return socket.emit("game_response", { response: "distance", place: "compound", failed: true });
				}
				var def = G.items[item0.name];
				var scroll_def = G.items[scroll.name];
				var offering_def = offering && G.items[offering.name];
				var grade = calculate_item_grade(def, item0);
				if (grade == 4) {
					return socket.emit("game_response", {
						response: "max_level",
						level: item0.level || 0,
						place: "compound",
						failed: true,
					});
				}
				if (!(
					item0.name == item1.name &&
					item1.name == item2.name &&
					(item0.level || 0) == (item1.level || 0) &&
					(item1.level || 0) == (item2.level || 0)
				)) {
					return socket.emit("game_response", "compound_mismatch");
				}
				if ((item0.level || 0) != data.clevel) {
					return fail_response("no_item");
				}
				if (!def.compound) {
					return socket.emit("game_response", "compound_cant");
				}
				if (scroll_def.type != "cscroll" || grade > scroll_def.grade) {
					return socket.emit("game_response", "compound_incompatible_scroll");
				}
				if (item0 == item1 || item1 == item2 || item0 == item2) {
					return socket.emit("game_response", { response: "misc_fail", place: "compound", failed: true });
				}
				if (item0.l || item1.l || item2.l) {
					return socket.emit("game_response", { response: "item_locked", place: "compound", failed: true });
				}

				var new_level = (item0.level || 0) + 1;
				var igrade = def.igrade;
				if ((item0.level || 0) >= 3) {
					igrade = calculate_item_grade(def, { name: item0.name, level: (item0.level || 0) - 2 });
				}
				if (!Number.isFinite(D.compounds[igrade] && D.compounds[igrade][new_level])) {
					return socket.emit("game_response", "compound_cant");
				}
				if (!data.calculate) {
					consume_one(player, data.scroll_num);
				}

				var probability = 1;
				var oprobability = 1;
				var result = 0;
				var proc = 0;
				var grace = 0;
				var high = false;
				var grace_bonus = 0;

				delete player.p.c_item;
				delete player.p.c_itemx;
				delete player.p.c_roll;

				oprobability = probability = D.compounds[igrade][new_level];
				result = Math.random();
				server_log(result + " < " + probability);

				if (scroll_def.grade > grade) {
					probability = probability * 1.1 + 0.001;
					server_log("higher grade scroll " + result + " < " + probability);
					if (!data.calculate) {
						grace_bonus += 0.4;
					}
					high = scroll_def.grade - grade;
				}

				if (offering) {
					var increase = 0.5;
					if (!data.calculate) {
						consume_one(player, data.offering_num);
					}
					grace = 0.027 * ((item0.grace || 0) + (item1.grace || 0) + (item2.grace || 0) + 0.5 + player.p.ograce);

					if (offering_def.grade > grade + 1) {
						probability = probability * 1.64 + grace * 2;
						high = true;
						increase = 3;
					} else if (offering_def.grade > grade) {
						probability = probability * 1.48 + grace;
						high = true;
						increase = 1;
					} else if (offering_def.grade == grade) {
						probability = probability * 1.36 + min(30 * 0.027, grace);
					} else if (offering_def.grade == grade - 1) {
						probability = probability * 1.15 + min(25 * 0.019, grace) / max((item0.level || 0) - 2, 1);
						increase = 0.2;
					} else {
						probability = probability * 1.08 + min(15 * 0.015, grace) / max((item0.level || 0) - 1, 1);
						increase = 0.1;
					}

					if (!data.calculate) {
						item0.grace = (item0.grace || 0) + (item1.grace || 0) + (item2.grace || 0);
						grace_bonus += increase;
					}
					server_log("offering " + result + " < " + probability);
				} else {
					grace = 0.007 * ((item0.grace || 0) + (item1.grace || 0) + (item2.grace || 0) + player.p.ograce);
					probability = probability + min(25 * 0.007, grace) / max((item0.level || 0) - 1, 1);
					if (!data.calculate) {
						item0.grace = max(max(item0.grace || 0, item1.grace || 0), item2.grace || 0);
					}
				}

				if (!data.calculate) {
					item0.grace = item0.grace / 6.4 + grace_bonus;
				}

				if (def.type == "booster") {
					probability = 0.9999999999999;
					proc = offering && 0.12;
				} else {
					probability = min(
						probability,
						min(oprobability * (3 + ((high && high * 0.6) || 0)), oprobability + 0.2 + ((high && high * 0.05) || 0)),
					);
				}

				if (gameplay == "test") {
					result = 0;
				}

				server_log(result + " < " + probability + " grace: " + grace);

				if (data.calculate) {
					return success_response("compound_chance", {
						calculate: true,
						chance: probability,
						item: cache_item(item0),
						scroll: scroll.name,
						offering: (offering && offering.name) || undefined,
						grace: (item0.grace || 0) + (item1.grace || 0) + (item2.grace || 0),
					});
				}

				player.p.c_roll = result;
				var len = 10000;
				if (gameplay == "hardcore") {
					len = 1200;
				}
				if (player.s.massproduction) {
					len /= 2;
					delete player.s.massproduction;
					ex = "+u+cid";
				}
				if (player.s.massproductionpp) {
					len /= 10;
					delete player.s.massproductionpp;
					ex = "+u+cid";
				}
				player.q.compound = { ms: len, len: len, num: data.items[0], nums: [] };
				player.items[data.items[0]] = {
					name: "placeholder",
					p: {
						chance: probability,
						name: item0.name,
						level: item0.level || 0,
						scroll: scroll.name,
						offering: offering && offering.name,
						nums: [],
					},
				};
				player.items[data.items[1]] = null;
				player.items[data.items[2]] = null;

				if (result <= probability) {
					if (offering) {
						player.p.ograce = 0;
					} else {
						player.p.ograce *= 1 - new_level * 0.02;
					}
					item0.level = new_level;
					if ((item0.p || item1.p || item2.p) != "legacy") {
						item0.p = item0.p || item1.p || item2.p;
					} else {
						delete item0.p;
					}
					player.p.c_item = item0;
					if (item0.oo != player.name) {
						item0.o = player.name;
					}
					player.esize += 2;
					if (parseInt(result * 10000) == parseInt(probability * 10000)) {
						// && grade>=1
						add_achievement(player, "lucky");
						add_item_property(item0, "lucky");
					}
					if (item1.v || item2.v) {
						item0.v = item1.v || item2.v;
					}
					if (item0.name == "ctristone" && (item0.level || 0) == 1 && Math.random() < 0.012) {
						item0.name = "cdarktristone";
					}
					if (def.type == "booster") {
						var activate = false;
						item0.extra = 0;
						while (offering && proc && Math.random() < proc) {
							item0.extra++;
							item0.level += 1;
							proc /= 2.0;
						}
						var seconds = 6 * 24 * 60 * 60;
						[item0, item1, item2].forEach(function (i) {
							if (i.expires) {
								seconds -= ssince(i.expires);
								activate = true;
							} else {
								seconds += def.days * 24 * 60 * 60;
							}
						});
						if (activate) {
							item0.expires = future_s(seconds / 3);
						}
					}
				} else {
					if (offering) {
						player.p.ograce += 0.4;
					}
					player.esize += 2;
					player.p.c_item = null;
					player.p.c_itemx = item0;
				}

				player.citems[data.items[0]] = cache_item(player.items[data.items[0]]);
				player.citems[data.items[1]] = cache_item(player.items[data.items[1]]);
				player.citems[data.items[2]] = cache_item(player.items[data.items[2]]);

				resend(player, "reopen+nc+inv" + ex);
			} catch (e) {
				server_log("compound_e " + e);
				return socket.emit("game_response", { response: "exception", place: "compound", failed: true });
			}
		});
		socket.on("upgrade", function (data) {
			try {
				var player = players[socket.id];
				var item = player.items[data.item_num];
				var scroll = player.items[data.scroll_num];
				var offering = player.items[data.offering_num];
				var result;
				var ex = "";
				if (!player || player.user) {
					return fail_response("cant_in_bank");
				}
				if (player.q.upgrade) {
					return socket.emit("game_response", "upgrade_in_progress");
				}
				G.maps.main.upgrade.name = player.name;
				if (!player.computer && simple_distance(G.maps.main.upgrade, player) > B.sell_dist) {
					return socket.emit("game_response", { response: "distance", place: "upgrade", failed: true });
				}
				if (!item) {
					return socket.emit("game_response", "upgrade_no_item");
				}
				if (
					offering &&
					!(
						(G.items[offering.name] && G.items[offering.name].type == "offering") ||
						(G.items[offering.name] && G.items[offering.name].offering !== undefined && !(item.level > 0))
					)
				) {
					return socket.emit("game_response", "upgrade_invalid_offering");
				}
				if (!scroll && !offering) {
					return socket.emit("game_response", "upgrade_no_scroll");
				}
				if ((item.level || 0) != data.clevel) {
					return socket.emit("game_response", "upgrade_mismatch");
				}
				var item_def = G.items[item.name];
				var scroll_def = scroll && G.items[scroll.name];
				var offering_def = offering && G.items[offering.name];
				var grade = calculate_item_grade(item_def, item);
				if (!item_def.upgrade) {
					return socket.emit("game_response", "upgrade_cant");
				}
				if (
					scroll &&
					(!in_arr(scroll_def.type, ["uscroll", "pscroll"]) ||
						(scroll_def.type == "uscroll" && !item_def.upgrade) ||
						(scroll_def.type == "pscroll" && !item_def.stat) ||
						grade > scroll_def.grade)
				) {
					if (grade == 4 && scroll_def.type == "uscroll") {
						return socket.emit("game_response", {
							response: "max_level",
							level: item.level,
							place: "upgrade",
							failed: true,
						});
					}
					return socket.emit("game_response", "upgrade_incompatible_scroll");
				}

				var new_level = (item.level || 0) + 1;
				if (
					scroll &&
					scroll_def.type == "uscroll" &&
					!Number.isFinite(D.upgrades[item_def.igrade] && D.upgrades[item_def.igrade][new_level])
				) {
					return socket.emit("game_response", "upgrade_cant");
				}
				var probability = 1;
				var oprobability = 1;
				var grace = 0;
				var high = false;
				var ograde = calculate_item_grade(item_def, { name: item.name, level: 0 });
				var tmult = 1;
				if (ograde == 1) {
					tmult = 1.5;
				} else if (ograde == 2) {
					tmult = 2;
				}

				delete player.p.u_item;
				delete player.p.u_type;
				delete player.p.u_itemx;
				delete player.p.u_roll;
				delete player.p.u_fail;
				delete player.p.u_level;

				player.p.u_level = item.level || 0;

				if (!scroll) {
					if (G.items[offering.name] && G.items[offering.name].offering !== undefined) {
						var chance = 0.16;
						var ms = 2000;
						if (
							G.items[offering.name].offering > ograde ||
							(G.items[offering.name].offering == 2 && calculate_item_value(item) <= 20000000)
						) {
							chance = 0.32;
						}
						chance *= [2.8, 1.6, 1][ograde];
						if (G.items[offering.name].offering < ograde) {
							return socket.emit("game_response", "upgrade_invalid_offering");
						}
						if (data.calculate) {
							return success_response("upgrade_chance", {
								calculate: true,
								chance: chance,
								offering: offering.name,
								item: cache_item(item),
								grace: item.grace || 0,
							});
						}
						var result = Math.random();

						consume_one(player, data.offering_num);
						player.p.u_type = "normal";
						player.p.u_roll = result;
						if (player.s.massproduction) {
							ms /= 2;
							delete player.s.massproduction;
							ex = "+u+cid";
						}
						if (player.s.massproductionpp) {
							ms /= 10;
							delete player.s.massproductionpp;
							ex = "+u+cid";
						}
						player.q.upgrade = { ms: ms, len: ms, num: data.item_num, silent: true };
						player.items[data.item_num] = {
							name: "placeholder",
							p: {
								chance: chance,
								name: item.name,
								level: item.level,
								scroll: null,
								offering: offering.name,
								nums: [],
							},
						};

						if (result <= chance) {
							add_item_property(item, "shiny");
							player.p.u_item = item;
						} else {
							player.p.u_item = item;
							player.p.u_fail = true;
						}
					} else {
						var ms = 1000;
						if (data.calculate) {
							return success_response("upgrade_chance", {
								calculate: true,
								chance: 1,
								grace_added: 0.5,
								offering: offering.name,
								item: cache_item(item),
								grace: item.grace || 0,
							});
						}
						consume_one(player, data.offering_num);
						item.grace = (item.grace || 0) + 0.5;
						server_log("item.grace: " + item.grace);
						player.p.u_type = "offering";
						player.p.u_item = item;
						player.p.u_roll = 0.999999999999999;
						if (player.s.massproduction) {
							ms /= 2;
							delete player.s.massproduction;
							ex = "+u+cid";
						}
						if (player.s.massproductionpp) {
							ms /= 10;
							delete player.s.massproductionpp;
							ex = "+u+cid";
						}
						player.q.upgrade = { ms: ms, len: ms, num: data.item_num };
						player.items[data.item_num] = {
							name: "placeholder",
							p: {
								chance: 1,
								grace_added: 0.5,
								name: item.name,
								level: item.level,
								scroll: null,
								offering: offering.name,
								nums: [],
							},
						};
					}
				} else if (scroll_def.type == "uscroll") {
					if (item.l) {
						return socket.emit("game_response", { response: "item_locked", place: "upgrade", failed: true });
					}
					if (grade == 4) {
						return socket.emit("game_response", {
							response: "max_level",
							level: item.level,
							place: "upgrade",
							failed: true,
						});
					}
					if (!data.calculate) {
						consume_one(player, data.scroll_num);
					}
					oprobability = probability = D.upgrades[item_def.igrade][new_level];
					// grace=max(0,min(new_level+1, (item.grace||0) + min(3,player.p.ugrace[new_level]/3.0) +min(2,ugrace[new_level]/4.0) +item_def.igrace + player.p.ograce/2.0 )); - original [16/07/18]
					grace = max(
						0,
						min(new_level + 1, (item.grace || 0) + min(3, player.p.ugrace[new_level] / 4.5) + item_def.igrace) +
							min(6, S.ugrace[new_level] / 3.0) +
							player.p.ograce / 3.2,
					);
					server_log(
						"Grace num: " +
							grace +
							"\nItem: " +
							(item.grace || 0) +
							"\nPlayer: " +
							min(3, player.p.ugrace[new_level] / 4.5) +
							"\nDef: " +
							item_def.igrace +
							"\nOgrace:" +
							player.p.ograce / 3.2 +
							"\nS.ugrace: " +
							min(6, S.ugrace[new_level] / 3.0),
					);
					grace = (probability * grace) / new_level + grace / 1000.0;
					server_log("Grace-prob: " + grace);
					result = Math.random();
					server_log(result + " < " + probability);

					// if(!data.calculate && item.name=="throwingstars" && scroll_def.grade==2 && item.level==4) item.p="superfast";

					if (scroll_def.grade > grade && new_level <= 10) {
						probability = probability * 1.2 + 0.01;
						high = true;
						if (!data.calculate) {
							item.grace = (item.grace || 0) + 0.4;
						}
					}

					if (offering) {
						var increase = 0.4;
						if (!data.calculate) {
							consume_one(player, data.offering_num);
						}

						if (offering_def.grade > grade + 1) {
							probability = probability * 1.7 + grace * 4;
							high = true;
							increase = 3;
						} else if (offering_def.grade > grade) {
							probability = probability * 1.5 + grace * 1.2;
							high = true;
							increase = 1;
						} else if (offering_def.grade == grade) {
							probability = probability * 1.4 + grace;
						} else if (offering_def.grade == grade - 1) {
							probability = probability * 1.15 + grace / 3.2;
							increase = 0.2;
						} else {
							probability = probability * 1.08 + grace / 4;
							increase = 0.1;
						}

						if (!data.calculate) {
							item.grace = (item.grace || 0) + increase;
						} // previously +1 [16/07/18]
					} else {
						grace = max(0, grace / 4.8 - 0.4 / ((new_level - 0.999) * (new_level - 0.999)));
						probability += grace; // previously 12.0 // previously 9.0 [16/07/18]
					}

					if (!data.calculate && Math.random() < 0.025) {
						// Bonus grace
						item.grace = (item.grace || 0) + 1;
					}

					if (data.item_num == player.p.item_num && Math.random() < 0.6) {
						// Added [29/10/17]
						server_log("16 cheat");
						result = max(Math.random() / 10000.0, result * 0.975 - 0.012);
					}

					if (high) {
						probability = min(probability, min(oprobability + 0.36, oprobability * 3));
					} else {
						probability = min(probability, min(oprobability + 0.24, oprobability * 2));
					}
					server_log(result + " < " + probability + " grace: " + grace);

					if (data.calculate) {
						return success_response("upgrade_chance", {
							calculate: true,
							chance: probability,
							offering: (offering && offering.name) || undefined,
							item: cache_item(item),
							grace: item.grace || 0,
							scroll: scroll.name,
						});
					}

					if (gameplay == "test") {
						result = 0;
					}
					// result=probability;
					player.p.u_type = "normal";
					player.p.u_roll = result;
					var ms = 500 * new_level * Math.sqrt(new_level) * tmult;
					if (player.s.massproduction) {
						ms /= 2;
						delete player.s.massproduction;
						ex = "+u+cid";
					}
					if (player.s.massproductionpp) {
						ms /= 10;
						delete player.s.massproductionpp;
						ex = "+u+cid";
					}
					player.q.upgrade = { ms: ms, len: ms, num: data.item_num };
					if (gameplay == "hardcore") {
						player.q.upgrade.ms = player.q.upgrade.len = 500;
					}
					player.items[data.item_num] = {
						name: "placeholder",
						p: {
							chance: probability,
							name: item.name,
							level: item.level,
							scroll: scroll.name,
							offering: offering && offering.name,
							nums: [],
						},
					};

					//result=probability+EPS;

					if (result <= probability) {
						// console.log("here");
						player.p.ugrace[new_level] = S.ugrace[new_level] = 0;
						if (offering) {
							player.p.ograce *= 0.25;
						} else {
							player.p.ograce *= 1 - new_level * 0.005;
						}
						item.level = new_level;
						if (item.oo != player.name) {
							item.o = player.name;
						}
						player.p.u_item = item;
						if (parseInt(result * 10000) == parseInt(probability * 10000) && grade >= 1) {
							add_item_property(item, "lucky");
							add_achievement(player, "lucky");
						}
					} else {
						player.p.ugrace[new_level - 1] += 1;
						S.ugrace[new_level - 1] += 1;
						player.p.ugrace[new_level] += 1;
						S.ugrace[new_level] += 1;
						if (new_level >= 8 && new_level <= 15) {
							player.p.ugrace[new_level - 1] += 1;
							S.ugrace[new_level - 1] += 1;
							player.p.ugrace[new_level - 2] += 2 + ((offering && 1) || 0);
							S.ugrace[new_level - 2] += 2;
							player.p.ugrace[new_level - 3] += 2 + ((offering && 2) || 0);
							S.ugrace[new_level - 3] += 3 + ((offering && 1) || 0);
						}
						if (offering) {
							player.p.ograce += 0.6;
						} // previously 1 [16/07/18]
						if (scroll_def.grade != 3.6) {
							player.p.u_itemx = item;
						} else {
							player.p.u_item = item;
							player.p.u_fail = true;
						}
						if (parseInt(result * 10000) == parseInt(probability * 10000)) {
							if (player.esize && grade >= 1) {
								add_item(player, "essenceofgreed");
							}
							add_achievement(player, "unlucky");
						}
					}
				} else if (scroll_def.type == "pscroll") {
					var needed = [1, 10, 100, 1000, 9999, 9999, 9999];
					if (scroll.q < needed[grade]) {
						return socket.emit("game_response", { response: "upgrade_scroll_q", q: needed[grade], h: scroll.q });
					}
					if (!data.calculate) {
						consume(player, data.scroll_num, needed[grade]);
					}

					if (data.calculate) {
						return success_response("upgrade_chance", {
							calculate: true,
							chance: 0.99999,
							scroll: scroll.name,
							item: cache_item(item),
							grace: item.grace || 0,
						});
					}

					if (offering) {
						consume_one(player, data.offering_num);
						item.grace = (item.grace || 0) + 1;
						server_log("Graced up to " + item.grace);
					}

					item.stat_type = scroll_def.stat;
					player.p.u_roll = Math.random();

					player.p.u_type = "stat";
					if (player.p.u_roll <= 0.99999 || offering) {
						player.p.u_item = item;
					} else {
						player.p.u_itemx = item;
					}
					var ms = 2000 * tmult * tmult;
					if (player.s.massproduction) {
						ms /= 2;
						delete player.s.massproduction;
						ex = "+u+cid";
					}
					if (player.s.massproductionpp) {
						ms /= 10;
						delete player.s.massproductionpp;
						ex = "+u+cid";
					}
					player.q.upgrade = { ms: ms, len: ms, num: data.item_num };
					player.items[data.item_num] = {
						name: "placeholder",
						p: {
							chance: 0.99999,
							name: item.name,
							level: item.level,
							scroll: scroll.name,
							offering: offering && offering.name,
							nums: [],
						},
					};
				}

				player.citems[data.item_num] = cache_item(player.items[data.item_num]);

				resend(player, "reopen+nc+inv" + ex);
			} catch (e) {
				server_log("upgrade_e " + e);
				return socket.emit("game_response", { response: "exception", place: "upgrade", failed: true });
			}
		});
		socket.on("equip_batch", function (data) {
			let player = players[socket.id];
			if (!player) {
				return;
			}
			player.c = {};
			if (Array.isArray(data)) {
				data.length = min(data.length, 15);
				let resolve = [];
				let penalty = 0;
				for (let i = 0; i < data.length; i++) {
					let equip_def = data[i];
					equip_def.num = to_number(equip_def.num);
					if (equip_def.num >= player.items.length) {
						resolve.push("invalid");
						break;
					}
					var item = player.items[equip_def.num];
					if (!item) {
						resolve.push("no_item");
						break;
					}
					if (item.b) {
						resolve.push("item_blocked");
						break;
					}
					if (item.name == "placeholder") {
						resolve.push("item_placeholder");
						break;
					}
					var def = G.items[item.name];
					def.iname = item.name; //just for orb name checks [08/10/16]
					if (!def) {
						resolve.push("no_item");
						break;
					}
					var slot = equip_def.slot || def.type;
					var comp = can_equip_item(player, def, slot);
					if (comp == "no") {
						if (
							in_arr(slot, ["weapon", "mainhand", "tool"]) &&
							player.slots.offhand &&
							G.classes[player.type].doublehand[def.wtype]
						)
							socket.emit(
								"game_log",
								localization.message("server.game_log.unequip_your_offhand_item_to_use_this_two_handed_weapon", {}),
							);
						resolve.push("cant_equip");
						break;
					}
					slot = comp;
					var existing = player.slots[slot];
					player.slots[slot] = player.items[equip_def.num];
					player.cslots[slot] = cache_item(player.slots[slot]);
					if (existing && existing.b) {
						existing = null;
					}
					player.items[equip_def.num] = existing;
					player.citems[equip_def.num] = cache_item(existing);
					penalty += 120;
					resolve.push({ num: equip_def.num, slot });
				}
				if ("penalty_cd" in player.s) {
					player.s.penalty_cd.ms = min(player.s.penalty_cd.ms + penalty, 120000);
				} else {
					player.s.penalty_cd = { ms: penalty };
				}
				resend(player, "reopen+u+cid");
				success_response("data", { slots: resolve });
			} else {
				return fail_response("invalid");
			}
		});
		socket.on("equip", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			data.num = to_number(data.num);
			if (data.num >= player.items.length) {
				return fail_response("invalid");
			}
			var item = player.items[data.num];
			if (!item) {
				return fail_response("no_item");
			}
			if (item.b) {
				return fail_response("item_blocked");
			}
			if (item.name == "placeholder") {
				return fail_response("item_placeholder");
			}
			var def = G.items[item.name];
			var to_update = "reopen+u+cid";
			var resolve = { num: data.num };
			var resolve_type = "data";
			def.iname = item.name; //just for orb name checks [08/10/16]
			if (!def) {
				return fail_response("no_item");
			}
			// if(Dev) server_log("Trying to equip "+JSON.stringify(data));

			// A listing for a slot that isn't open must not equip or use the item instead.
			if (
				(data.want !== undefined || (typeof data.slot === "string" && data.slot.startsWith("trade"))) &&
				(data.consume || !get_trade_slots(player).includes(data.slot))
			) {
				return fail_response("invalid");
			}
			var trading = data.slot && get_trade_slots(player).includes(data.slot) && !data.consume;
			// Reverse dragging may only replace the occupied source slot, never use an item or choose another slot.
			if (
				data.swap &&
				(data.consume || trading || !player.slots[data.slot] || can_equip_item(player, def, data.slot) !== data.slot)
			) {
				return fail_response("cant_equip");
			}
			if (
				player.s.stunned &&
				!trading &&
				(data.consume || def.gives || ["elixir", "licence", "spawner"].includes(def.type) || item.name == "cxjar")
			) {
				return fail_response("disabled");
			}
			player.c = {};
			if (trading) {
				if (item.acl || item.v) {
					return fail_response("item_locked");
				}
				var slot = data.slot;
				var price = data.giveaway || data.want !== undefined ? 1 : trade_price(data.price);
				if (price === null) return fail_response("invalid");
				var minutes = 1;
				var want = null;
				data.q = max(1, parseInt(data.q) || 1);
				if ((item.q || 1) < data.q) {
					return fail_response("not_enough");
				}
				if (data.giveaway) {
					minutes = max(5, min(600, parseInt(data.minutes) || 5));
				} else if (data.want !== undefined) {
					want = trade_want_normalize(data.want);
					if (!want) {
						return fail_response("trade_offer_invalid");
					}
				}
				if (!price || data.giveaway) {
					price = 1;
				}
				if (player.slots[slot]) {
					return fail_response("slot_occuppied");
				}
				if (def.s) {
					player.slots[slot] = create_new_sitem(item, data.q);
					if (want) {
						player.slots[slot].want = want;
					} else {
						player.slots[slot].price = price;
					}
					player.slots[slot].rid = randomStr(4);
					if (data.giveaway) {
						player.slots[slot].giveaway = minutes;
						player.slots[slot].list = [];
						player.giveaway = true;
					}
					player.cslots[slot] = cache_item(player.slots[slot], true);
					consume(player, data.num, data.q);
					if (data.giveaway) {
						socket.emit(
							"game_log",
							localization.message("server.game_log.listed_to_giveaway", {
								q: String(data.q),
								item: String(item_name(player.slots[slot])),
							}),
						);
					} else if (want) {
						socket.emit(
							"game_log",
							localization.message(
								want.level ? "server.game_log.offered_for_or_higher" : "server.game_log.offered_for",
								{ item: trade_lot_name(player.slots[slot]), want: trade_lot_name(want) },
							),
						);
					} else {
						socket.emit(
							"game_log",
							localization.message("server.game_log.listed_at_gold_each", {
								q: String(data.q),
								item: String(item_name(player.slots[slot])),
								amount: String(to_pretty_num(price)),
							}),
						);
					}
				} else {
					// A withdrawn listing keeps its hidden trade fields, so each listing sets exactly one kind
					if (want) {
						player.items[data.num].want = want;
						delete player.items[data.num].price;
					} else {
						player.items[data.num].price = price;
						delete player.items[data.num].want;
					}
					player.items[data.num].rid = randomStr(4);
					player.slots[slot] = player.items[data.num];
					if (data.giveaway) {
						player.slots[slot].giveaway = minutes;
						player.slots[slot].list = [];
						player.giveaway = true;
					}
					player.cslots[slot] = cache_item(player.slots[slot], true);
					player.items[data.num] = null;
					player.citems[data.num] = null;
					if (data.giveaway) {
						socket.emit(
							"game_log",
							localization.message("server.game_log.listed_to_giveaway_2", {
								item: String(item_name(player.slots[slot])),
							}),
						);
					} else if (want) {
						socket.emit(
							"game_log",
							localization.message(
								want.level ? "server.game_log.offered_for_or_higher" : "server.game_log.offered_for",
								{ item: trade_lot_name(player.slots[slot]), want: trade_lot_name(want) },
							),
						);
					} else {
						socket.emit(
							"game_log",
							localization.message("server.game_log.listed_at_gold", {
								item: String(item_name(player.slots[slot])),
								amount: String(to_pretty_num(price)),
							}),
						);
					}
				}
				resolve.slot = slot;
			} else if (def.type == "elixir") {
				if (item.l) {
					return fail_response("item_locked");
				}
				if (player.slots.elixir && G.items[player.slots.elixir.name].withdrawal) {
					add_condition(player, G.items[player.slots.elixir.name].withdrawal);
				}
				if (player.slots.elixir && player.slots.elixir.name == item.name) {
					player.slots.elixir.expires = future_s(def.duration * 60 * 60 - ssince(player.slots.elixir.expires) * 0.975);
				} else {
					player.slots.elixir = { name: item.name, expires: future_s(def.duration * 60 * 60), ex: true };
				}
				if (G.items[item.name] && G.items[item.name].withdrawal && player.s.withdrawal) {
					delete player.s.withdrawal;
				}
				player.cslots.elixir = cache_item(player.slots.elixir);
				consume_one(player, data.num);
				resolve_type = "elixir";
			} else if (item.name == "cxjar") {
				if (!item.data || item.l) {
					return fail_response("item_locked");
				}
				player.p.acx[item.data] = (player.p.acx[item.data] || 0) + 1;
				socket.emit("game_response", { response: "cx_new", acx: player.p.acx, name: item.data, from: "cxjar" });
				consume_one(player, data.num);
			} else if (def.type == "licence") {
				if (item.l) {
					return fail_response("item_locked");
				}
				player.s.licenced = { ms: ((player.s.licenced && player.s.licenced.ms) || 0) + 7 * 60 * 1000 };
				consume_one(player, data.num);
			} else if (def.type == "spawner") {
				new_monster(player.in, { type: def.spawn, stype: "trap", x: player.x, y: player.y, owner: player.name });
				consume_one(player, data.num);
			} else if (def.gives) {
				resolve.used = item.name;
				if (player.last.potion) {
					const ms = -mssince(player.last.potion);
					if (ms > 0) {
						return fail_response("not_ready", { ms: ms });
					}
				}
				if (item.l) {
					return fail_response("item_locked");
				}
				var timeout = 2000;
				var timeout_ui = null;
				var xp = false;
				consume_one(player, data.num);
				(def.gives || []).forEach(function (p) {
					var amount = p[1];
					if (player.s.poisoned) {
						amount = round(amount / 2);
					}
					player[p[0]] = (player[p[0]] || 0) + amount;
					player[p[0]] = max(1, player[p[0]]);
					if (p[0] == "hp") {
						if (amount > 0) {
							disappearing_text(socket, player, "+" + amount, { color: "hp", xy: 1, s: "hp" });
						} else {
							disappearing_text(socket, player, amount, { color: "hp", xy: 1, s: "hp" });
						}
					}
					if (p[0] == "mp") {
						disappearing_text(socket, player, "+" + amount, { color: "mp", xy: 1, s: "mp" });
					}
					if (p[0] == "xp") {
						disappearing_text(socket, player, "+1M", { color: "1mxp", xy: 1, s: "xp", size: "large" });
						xp = true;
						timeout_ui = 120;
						timeout = 0.1;
					}
				});
				if (def.debuff) {
					for (var c in player.s) {
						if (G.conditions[c] && G.conditions[c].debuff && (!G.conditions[c].persistent || c == "hopsickness")) {
							delete player.s[c];
						}
					}
				}
				player.hp = min(player.hp, player.max_hp);
				player.mp = min(player.mp, player.max_mp);
				if (def.cooldown) {
					timeout = def.cooldown;
				}
				player.last.potion = future_ms(timeout);
				if (!xp) {
					to_update = "u+cid+reopen+nc";
				}
				socket.emit("eval", { code: "pot_timeout(" + (timeout_ui || timeout) + ")" });
			} else if (!data.consume) {
				// console.log(data);
				var slot = data.slot || def.type;
				var existing;
				var comp = can_equip_item(player, def, slot);
				if (comp == "no") {
					if (
						in_arr(slot, ["weapon", "mainhand", "tool"]) &&
						player.slots.offhand &&
						G.classes[player.type].doublehand[def.wtype]
					)
						socket.emit(
							"game_log",
							localization.message("server.game_log.unequip_your_offhand_item_to_use_this_two_handed_weapon", {}),
						);
					resend(player, "u+cid+reopen"); // if you drop something on an invalid slot, it stays there for a bit otherwise [29/08/22]
					return fail_response("cant_equip");
				}
				slot = comp;
				existing = player.slots[slot];
				player.slots[slot] = player.items[data.num];
				player.cslots[slot] = cache_item(player.slots[slot]);
				if (existing && existing.b) {
					existing = null;
				}
				player.items[data.num] = existing;
				player.citems[data.num] = cache_item(existing);
				player.s.penalty_cd = { ms: min(((player.s.penalty_cd && player.s.penalty_cd.ms) || 0) + 120, 120000) };
				resolve.slot = slot;
			} else {
				return fail_response("cant_consume");
			}

			if (to_update) {
				resend(player, to_update);
			}
			success_response(resolve_type, resolve);
		});
		socket.on("misc_npc", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			var npc = players[data.npc];
			if (!npc || !npc.npc) {
				return;
			}
			if (simple_distance(player, npc) > 1000) {
				return socket.emit("game_response", "distance");
			}
			if (data.npc == NPC_prefix + "Marven" && npc.misc == true) {
				server_log("Here!");
			}
		});
		socket.on("unequip", function (data) {
			var player = players[socket.id];
			if (!player || !data.slot || !player.slots[data.slot]) {
				return fail_response("invalid");
			}
			if (data.slot == "elixir") {
				return fail_response("cant");
			}
			var item = player.slots[data.slot];
			var done = false;
			if (in_arr(data.slot, trade_slots) && item.giveaway !== undefined) {
				return fail_response("giveaway");
			}
			// an oversight allowed .giveaway items to be equipped, so now they can be unequipped from regular slots [04/11/21]
			if (player.esize <= 0 && !item.b) {
				return fail_response("no_space");
			}
			player.slots[data.slot] = null;
			player.cslots[data.slot] = null;
			player.c = {};
			if (!item.b) {
				add_item(player, item, { announce: false });
			}
			resend(player, "reopen+u+cid");
			success_response("data");
		});
		socket.on("secondhands", function (data) {
			var player = players[socket.id];
			var request_id = data && data.request_id;
			if (!player) {
				if (request_id) fail_response("invalid", { request_id: request_id });
				return;
			}
			if (simple_distance(G.maps.main.ref.secondhands, player) > 500) {
				if (request_id) return fail_response("distance", { request_id: request_id });
				return socket.emit("game_response", "distance");
			}
			if (request_id)
				success_response("data", "secondhands", { request_id: request_id, items: csold.slice().reverse() });
			else socket.emit("secondhands", csold);
		});
		socket.on("lostandfound", function (data) {
			var player = players[socket.id];
			var request_id = data && data.request_id;
			if (!player) {
				if (request_id) fail_response("invalid", { request_id: request_id });
				return;
			}
			if (data == "info") {
				return socket.emit("game_response", { response: "lostandfound_info", gold: S.gold });
			}
			if (!player.donation) {
				if (request_id)
					return fail_response("lostandfound_donate", { request_id: request_id, reason: "donation_required" });
				return socket.emit("game_response", "lostandfound_donate");
			}
			if (simple_distance(G.maps.woffice.ref.lostandfound, player) > 500) {
				if (request_id) return fail_response("distance", { request_id: request_id });
				return socket.emit("game_response", "distance");
			}
			if (request_id)
				success_response("data", "lostandfound", { request_id: request_id, items: cfound.slice().reverse() });
			else socket.emit("lostandfound", cfound);
		});
		socket.on("split", function (data) {
			const player = players[socket.id];
			if (!player) return;
			const item = player.items[data.num];
			if (!item) {
				return fail_response("no_item");
			}
			if (!G.items[item.name].s) {
				return fail_response("invalid");
			}
			let num = 0;
			while (num < player.isize && player.items[num]) num++;
			if (num >= player.isize) {
				return fail_response("cant_space");
			}
			if (item.name == "placeholder") {
				return fail_response("item_placeholder");
			}
			if (item.l) {
				return fail_response("item_locked");
			}
			if (item.b) {
				return fail_response("item_blocked");
			}

			let quantity = min(max(parseInt(data.quantity) || 0, 1), (item && item.q) || 1);
			quantity = min(quantity, G.items[item.name].s);
			if (quantity >= item.q) {
				// They requested to split the whole stack...
				return success_response({ from: data.num, to: data.num, q: quantity });
			}

			consume(player, data.num, quantity);

			const new_item = cache_item(item);
			if (item.q) {
				new_item.q = quantity;
			}

			player.items[num] = new_item;
			player.citems[num] = cache_item(new_item);
			resend(player, "reopen");
			success_response({ from: data.num, to: num, q: quantity });
		});
		socket.on("sell", function (data) {
			var player = players[socket.id];
			if (!player || player.user) {
				return fail_response("cant_in_bank");
			}
			var num = data.num;
			var item = player.items[data.num];
			var quantity = min(max(parseInt(data.quantity) || 0, 1), (item && item.q) || 1);
			var can_reach = false;
			if (!item) {
				return fail_response("no_item");
			}
			if (data.item !== undefined && !seen_item_matches(item, data.item)) {
				return fail_response("item_changed");
			}
			if (item.name == "placeholder") {
				return fail_response("item_placeholder");
			}
			if (item.l) {
				return fail_response("item_locked");
			}
			if (item.b) {
				return fail_response("item_blocked");
			}
			(G.maps[player.map].merchants || []).forEach(function (m) {
				if (simple_distance(player, m) < B.sell_dist) {
					can_reach = m;
				}
			});
			if (player.computer && !can_reach) {
				can_reach = G.maps.main.merchants[0];
			}
			if (!can_reach) {
				return fail_response("distance");
			}
			can_reach.name = player.name;
			var value = calculate_item_value(item);
			consume(player, data.num, quantity);
			player.gold += value * quantity;
			var new_item = cache_item(item);
			if (item.q) {
				new_item.q = quantity;
			}
			xy_emit(can_reach, "ui", {
				type: "-$",
				id: can_reach.id,
				name: player.name,
				item: new_item,
				num: num,
				event: "sell",
			});
			resend(player, "reopen+nc+inv");
			success_response("gold_received", { gold: value * quantity, item: new_item, cevent: "sell" });
			secondhands_logic(item, quantity); // In the end, so if this fails, the "sell" still succeeds - otherwise it could cause a infinite gold loophole [10/07/18]
		});
		socket.on("buy_shells", function (data) {
			return socket.emit("game_log", localization.message("server.game_log.no_longer_possible", {}));
			var player = players[socket.id];
			if (!player || player.user || gameplay == "hardcore" || gameplay == "test") {
				return game_response("cant_in_bank");
			}
			var gold = parseInt(data.gold) || 0;
			if (gold < 1000000 || gold > player.gold) {
				return socket.emit("game_response", "not_enough_gold");
			}
			var shells = Math.floor(gold / G.multipliers.shells_to_gold);
			player.gold -= gold;
			socket.emit(
				"game_log",
				localization.message("server.game_log.gave_gold", { amount: String(to_pretty_num(gold)) }),
			);
			// Dead code: buy_shells returns early above
			(async function () {
				try {
					var user = await get(player.owner);
					if (!user) return;
					var R = await tx(
						async () => {
							R.element = await tx_get(A.user);
							if (A.amount > 0 && R.element.cash < A.amount) ex("not_enough");
							R.element.cash -= A.amount;
							await tx_save(R.element);
						},
						{ user: user, amount: -shells },
					);
					if (R.failed) {
						socket.emit("game_log", localization.message("server.game_log.purchase_failed", {}));
						return;
					}
					player.cash = R.element.cash;
					socket.emit(
						"game_log",
						localization.message("server.game_log.received_shells", { amount: String(to_pretty_num(shells)) }),
					);
					resend(player, "reopen+nc");
				} catch (e) {
					console.error("buy_shells error", e);
				}
			})();
			resend(player, "reopen+nc");
		});
		socket.on("buy_with_cash", function (data) {
			var player = players[socket.id];
			var name = data.name;
			var def = G.items[data.name];
			var quantity = min(max(parseInt(data.quantity) || 0, 1), (def && def.s) || 9999);
			function finish_shell_purchase(response, extra) {
				if (!players[socket.id]) return;
				socket.emit(
					"game_response",
					Object.assign(
						{
							response: response,
							name: name,
							quantity: quantity,
							request_id: data.request_id,
							cevent: response,
						},
						extra || {},
					),
				);
			}
			if (!player || player.user || gameplay == "hardcore" || gameplay == "test") {
				return fail_response("cant_in_bank");
			}
			if (!def || !def.cash || def.ignore) {
				return fail_response("invalid");
			}
			if (def.p2w) {
				return fail_response("invalid");
			}
			if (!def.s) {
				quantity = 1;
			}
			var cost = def.cash * quantity;
			if (!can_add_item(player, create_new_item(name, quantity))) {
				return fail_response("no_space");
			}
			(async function () {
				try {
					var user = await get(player.owner);
					if (!user) {
						socket.emit("game_log", localization.message("server.game_log.purchase_failed", {}));
						finish_shell_purchase("shell_purchase_failed", { failed: true, reason: "nouser" });
						return;
					}
					var R = await tx(
						async () => {
							R.element = await tx_get(A.user);
							if (A.amount > 0 && R.element.cash < A.amount) {
								R.reason = "not_enough";
								ex("not_enough");
							}
							R.element.cash -= A.amount;
							await tx_save(R.element);
						},
						{ user: user, amount: cost },
					);
					if (R.failed) {
						socket.emit("game_log", localization.message("server.game_log.purchase_failed", {}));
						finish_shell_purchase("shell_purchase_failed", { failed: true, reason: R.reason || "purchase_failed" });
						return;
					}
					server_log("buy_with_cash: done, cash=" + R.element.cash);
					player.cash = R.element.cash;
					var new_item = create_new_item(name, quantity);
					add_item(player, new_item, { announce: false });
					socket.emit(
						"game_log",
						localization.message("server.game_log.spent_shells", { amount: String(to_pretty_num(cost)) }),
					);
					add_event(R.element, "bill", ["cashflow"], {
						info: {
							message: player.name + " [" + get_id(user) + "] spent " + cost + " shells for: " + data.name,
							amount: cost,
							reason: data.name,
						},
					});
					update_characters(R.element, null, null, 0).catch(console.error);
					resend(player, "reopen+nc+inv");
					finish_shell_purchase("shell_purchase_complete", { success: true, cost: cost });
				} catch (e) {
					console.error("buy_with_cash error", e);
					finish_shell_purchase("shell_purchase_failed", { failed: true, reason: "coms_failure" });
				}
			})();
			success_response({ success: false, in_progress: true });
		});
		socket.on("bless_server", function (data) {
			var player = players[socket.id];
			function finish_bless(response, extra) {
				if (!players[socket.id]) return;
				socket.emit("game_response", response);
				if (!data.request_id) return;
				socket.emit(
					"game_response",
					Object.assign(
						{
							response: "bless_result",
							result: response,
							request_id: data.request_id,
							cevent: response,
						},
						extra || {},
					),
				);
			}
			if (!player || player.user || gameplay == "hardcore" || gameplay == "test") {
				return fail_response("cant_in_bank");
			}
			var cost = 1200;
			if (player.blessing) {
				return fail_response("in_progress");
			}
			player.blessing = true;
			(async function () {
				try {
					var user = await get(player.owner);
					if (!user) {
						player.blessing = false;
						socket.emit("game_log", localization.message("server.game_log.purchase_failed", {}));
						finish_bless("blessed_fail", { failed: true, reason: "nouser", cost: cost });
						return;
					}
					var R = await tx(
						async () => {
							R.element = await tx_get(A.user);
							if (A.amount > 0 && R.element.cash < A.amount) {
								R.reason = "not_enough";
								ex("not_enough");
							}
							R.element.cash -= A.amount;
							await tx_save(R.element);
						},
						{ user: user, amount: cost },
					);
					player.blessing = false;
					if (R.failed) {
						socket.emit("game_log", localization.message("server.game_log.purchase_failed", {}));
						finish_bless("blessed_fail", { failed: true, reason: R.reason || "purchase_failed", cost: cost });
						return;
					}
					server_log("bless_server: done, cash=" + R.element.cash);
					player.cash = R.element.cash;

					S.blessed_minutes = 60 * 24 * 3;
					S.blessed_by = player.name;

					socket.emit(
						"game_log",
						localization.message("server.game_log.spent_shells", { amount: String(to_pretty_num(cost)) }),
					);
					finish_bless("blessed", { success: true, cost: cost, blessed_by: player.name, minutes: S.blessed_minutes });

					resend(player, "reopen+nc+inv");
					bless_loop();

					discord_call(player.name + " blessed " + region + " " + server_name);

					realm_broadcast(
						"server_message",
						localization.message(
							"server.server_message.blessed",
							{ player: String(player.name), region: String(region), server_name: String(server_name) },
							{ color: "#8F70D8" },
						),
					);
					add_event(R.element, "bill", ["cashflow"], {
						info: {
							message: player.name + " [" + get_id(user) + "] spent " + cost + " shells for: blessing",
							amount: cost,
							reason: "blessing",
						},
					});
					update_characters(R.element, null, null, 0).catch(console.error);
				} catch (e) {
					console.error("bless_server error", e);
					player.blessing = false;
					finish_bless("blessed_fail", { failed: true, reason: "coms_failure", cost: cost });
				}
			})();
			success_response({ success: false, in_progress: true });
		});
		socket.on("sbuy", function (data) {
			var player = players[socket.id];
			var done = false;
			var npc = G.maps.main.ref.secondhands;
			var c = S.sold;
			var cc = csold;
			var e = "+$p";
			var ev = "secondhands";
			var mult = 2;
			var src = "scnd";
			if (data.f) {
				npc = G.maps.woffice.ref.lostandfound;
				c = S.found;
				cc = cfound;
				e = "+$f";
				ev = "lostandfound";
				mult = 4;
				src = "lost";
			}
			if (!player || player.user) {
				if (data.request_id) return fail_response("cant_in_bank", ev, { request_id: data.request_id, rid: data.rid });
				return game_response("cant_in_bank");
			}
			if (data.request_id && data.f && !player.donation) {
				return fail_response("lostandfound_donate", ev, {
					request_id: data.request_id,
					rid: data.rid,
					reason: "donation_required",
				});
			}
			if (player.s.hopsickness && ev == "lostandfound") {
				if (data.request_id)
					return fail_response("cant_when_sick", ev, { goblin: true, request_id: data.request_id, rid: data.rid });
				return fail_response("cant_when_sick", { goblin: true });
			}
			if (simple_distance(npc, player) > 500) {
				if (data.request_id) return fail_response("distance", ev, { request_id: data.request_id, rid: data.rid });
				return socket.emit("game_response", "distance");
			}
			for (var i = 0; i < c.length; i++) {
				if (c[i].rid == data.rid) {
					if (mult == 2 && G.items[c[i].name].cash) {
						mult = 3;
					}
					var gold = calculate_item_value(c[i]) * mult * (c[i].q || 1);
					var item = c[i];
					if (!can_add_item(player, c[i])) {
						if (data.request_id) return fail_response("no_space", ev, { request_id: data.request_id, rid: data.rid });
						return disappearing_text(socket, player, localization.message("server.floating.no_space", {}));
					}
					if (gold > player.gold) {
						if (data.request_id)
							return fail_response("buy_cost", ev, { request_id: data.request_id, rid: data.rid, cost: gold });
						return socket.emit("game_response", "buy_cost");
					}
					player.gold -= gold;
					item.src = src;
					add_item(player, c[i], { announce: false });
					c.splice(i, 1);
					cc.splice(i, 1);
					socket.emit(
						"game_log",
						localization.message("server.game_log.spent_gold", { amount: String(to_pretty_num(gold)) }),
					);
					resend(player, "reopen+nc+inv");
					socket.emit(ev, cc);
					done = true;
					xy_emit(npc, "ui", { type: e, id: npc.id, name: player.name, item: cache_item(item, 1) });
					if (data.request_id)
						success_response("data", ev, {
							request_id: data.request_id,
							rid: data.rid,
							item: cache_item(item, 1),
							cost: gold,
						});
					break;
				}
			}
			if (!done) {
				if (data.request_id) return fail_response("item_gone", ev, { request_id: data.request_id, rid: data.rid });
				return socket.emit("game_log", localization.message("server.game_log.item_gone", {}));
			}
		});
		socket.on("buy", function (data) {
			var player = players[socket.id];
			var can_reach = false;
			if (!player || player.user) {
				return fail_response("cant_in_bank");
			}
			var name = data.name;
			var quantity = min(max(parseInt(data.quantity) || 0, 1), (G.items[name] && G.items[name].s) || 9999);
			var cost = 0;
			var added = false;
			var done = false;
			if (!can_buy[name] && gameplay != "test") {
				return fail_response("buy_cant_npc");
			}
			if (!can_add_item(player, create_new_item(name, quantity))) {
				return fail_response("buy_cant_space");
			}
			(G.maps[player.map].items[name] || []).forEach(function (l) {
				if (simple_distance(player, l) < B.sell_dist) {
					can_reach = l;
				}
			});
			if (player.computer && !can_reach) {
				can_reach = G.maps.main.merchants[0];
			}
			if (!can_reach) {
				return fail_response("distance");
			}
			can_reach.name = player.name;
			var def = G.items[name];
			if (!def.s) {
				quantity = 1;
			}
			cost = quantity * G.items[name].g;
			if (G.items[name].p2w) {
				cost *= G.inflation;
			}
			if (player.gold < cost) {
				return fail_response("buy_cost");
			}
			var new_item = create_new_item(name, quantity);
			player.gold -= cost;
			var num = add_item(player, new_item, { announce: false });
			xy_emit(can_reach, "ui", {
				type: "+$",
				id: can_reach.id,
				name: player.name,
				item: cache_item(new_item),
				event: "buy",
			});

			resend(player, "reopen+nc+inv");
			success_response("buy_success", { cost: cost, num: num, name: name, q: quantity, cevent: "buy" });
		});
		socket.on("send", function (data) {
			var player = players[socket.id];
			var receiver = players[name_to_id[data.name || ""]];
			var num;
			var s_item;
			if (!player || player.user) {
				return fail_response("cant_in_bank");
			}
			if (!receiver || receiver.user) {
				return fail_response("receiver_unavailable");
			}
			if (distance(receiver, player, true) > B.dist || receiver.map != player.map) {
				return fail_response("distance");
			}
			if (data.num !== undefined) {
				if (
					!["number", "string"].includes(typeof data.num) ||
					!/^[0-9]+$/.test(data.num) ||
					!Number.isSafeInteger(+data.num)
				)
					return fail_response("invalid");
				data.num = Number(data.num);
				var item = player.items[data.num];
				if (!item) {
					return fail_response("send_no_item");
				}
				if (item.name == "placeholder") {
					return fail_response("item_placeholder");
				}
				if (item.l || (item.acl && receiver.owner != player.owner)) {
					return fail_response("item_locked");
				}
				if (item.b) {
					return fail_response("item_blocked");
				}
				data.q = min(item.q || 1, max(1, parseInt(data.q || 1) || 1));
				if (!data.q) {
					return fail_response("no_item");
				}
				s_item = item.q ? create_new_sitem(item, data.q) : item;
				if (!can_add_item(receiver, s_item)) {
					return fail_response("send_no_space");
				}
				if ((item.q || 1) == data.q) {
					player.items[data.num] = player.citems[data.num] = null;
					player.esize++;
				} else {
					player.items[data.num].q -= data.q;
					player.citems[data.num] = cache_item(player.items[data.num]);
				}

				num = add_item(receiver, s_item, { announce: false });

				if (receiver.owner != player.owner) {
					item.src = "snd";
				}

				add_to_history(player, { name: "item", to: receiver.name, item: item.name, q: data.q, level: item.level });
				add_to_history(receiver, { name: "item", from: player.name, item: item.name, q: data.q, level: item.level });

				xy_emit(player, "ui", {
					type: "item_sent",
					receiver: receiver.name,
					sender: player.name,
					item: cache_item(s_item, null, { q: data.q }),
					num: num,
					fnum: data.num,
					event: true,
				});

				resend(player, "reopen+nc+inv");
				resend(receiver, "reopen+nc+inv");
				receiver.socket.emit("game_response", {
					response: "item_received",
					name: player.name,
					item: item.name,
					q: data.q,
					num: num,
					cevent: true,
				});
				player.socket.emit("game_response", {
					response: "item_sent",
					name: receiver.name,
					item: item.name,
					q: data.q,
					num: data.num,
					cevent: true,
					place: "send",
				});
			} else if (data.gold !== undefined) {
				data.gold = min(player.gold, max(1, parseInt(data.gold || 1) || 1)) || player.gold;
				if (!data.gold) {
					return fail_response("invalid");
				}
				player.gold -= data.gold;
				if (!is_same(player, receiver) && data.gold != 1) {
					data.gold = parseInt(data.gold * 0.975);
				}
				receiver.gold += data.gold;

				add_to_history(player, { name: "gold", to: receiver.name, amount: data.gold });
				add_to_history(receiver, { name: "gold", from: player.name, amount: data.gold });

				xy_emit(player, "ui", {
					type: "gold_sent",
					receiver: receiver.name,
					sender: player.name,
					gold: data.gold,
					event: true,
				});

				resend(player, "reopen+nc+inv");
				resend(receiver, "reopen+nc+inv");
				receiver.socket.emit("game_response", {
					response: "gold_received",
					name: player.name,
					gold: data.gold,
					cevent: true,
				});
				player.socket.emit("game_response", {
					response: "gold_sent",
					name: receiver.name,
					gold: data.gold,
					cevent: true,
					place: "send",
				});
			} else if (data.cx !== undefined) {
				var cxl = map_cx(player);
				var count = all_cx(player, 1);
				if (!(cxl[data.cx] && player.p.acx[cxl[data.cx]] && count[data.cx] > 0)) {
					return fail_response("send_no_cx");
				}
				// count[cxl[data.cx]] before [28/01/22]
				if (receiver.owner != player.owner) {
					return fail_response("send_diff_owner");
				}
				player.p.acx[cxl[data.cx]] -= 1;
				if (!player.p.acx[cxl[data.cx]]) {
					delete player.p.acx[cxl[data.cx]];
				}
				receiver.p.acx[cxl[data.cx]] = (receiver.p.acx[cxl[data.cx]] || 0) + 1;

				xy_emit(player, "ui", {
					type: "cx_sent",
					receiver: receiver.name,
					sender: player.name,
					cx: data.cx,
					event: true,
				});

				receiver.socket.emit("game_response", {
					response: "cx_received",
					name: player.name,
					cx: data.cx,
					acx: receiver.p.acx,
					cevent: true,
				});
				player.socket.emit("game_response", {
					response: "cx_sent",
					name: receiver.name,
					cx: data.cx,
					acx: player.p.acx,
					cevent: true,
					place: "send",
				});
			}
		});
		socket.on("donate", function (data) {
			var player = players[socket.id];
			var XPX = 3.2;
			var response;
			if (!player || player.user) {
				if (data.request_id) return fail_response("cant_in_bank", "donate", { request_id: data.request_id });
				return game_response("cant_in_bank");
			}
			if (data.request_id && simple_distance(G.maps.woffice.ref.lostandfound, player) > 500) {
				return fail_response("distance", "donate", { request_id: data.request_id });
			}
			var gold = max(1, min(parseInt(data.gold) || 0, 1000000000));
			if (gold > player.gold) {
				if (data.request_id)
					return fail_response("gold_not_enough", "donate", { request_id: data.request_id, gold: gold });
				return socket.emit("game_response", "gold_not_enough");
			}
			if (gold >= 1000000) {
				response = "thx";
				player.donation = true;
			} else if (gold < 100000) {
				response = "low";
			} else {
				add_item(player, "gum");
				response = "gum";
			}
			if (S.gold < 500000000) {
				XPX = 4.8;
			} else if (S.gold <= 1000000000) {
				XPX = 4;
			}
			player.gold -= gold;
			S.gold += gold;
			if (gold >= 5000000) {
				lstack(S.logs.donate, { name: player.name, gold: gold, xp: XPX });
			}
			if (player.type == "merchant") {
				player.xp += parseInt(gold * XPX);
			}
			resend(player, "reopen");
			if (data.request_id)
				socket.emit("game_response", {
					response: "donate_" + response,
					gold: gold,
					xprate: XPX,
					success: true,
					place: "donate",
					request_id: data.request_id,
				});
			else socket.emit("game_response", { response: "donate_" + response, gold: gold, xprate: XPX });
		});
		socket.on("destroy", function (data) {
			var player = players[socket.id];
			if (!player) return;
			var add = "+nc+inv";
			if (
				!["number", "string"].includes(typeof data.num) ||
				!/^[0-9]+$/.test(data.num) ||
				!Number.isSafeInteger(+data.num)
			)
				return fail_response("invalid");
			data.num = Number(data.num);
			if (!player.items[data.num]) {
				return fail_response("no_item", { num: data.num });
			}
			var item = player.items[data.num];
			var name = player.items[data.num].name;
			if (data.item !== undefined && !seen_item_matches(item, data.item)) {
				return fail_response("item_changed", { num: data.num });
			}
			data.q = min(max(parseInt(data.q) || 0, 1), (item && item.q) || 1);
			if (item.name == "placeholder") {
				return fail_response("item_placeholder", { num: data.num });
			}
			if (item.l) {
				return fail_response("item_locked", { num: data.num });
			}
			if (item.b) {
				return fail_response("item_blocked", { num: data.num });
			}
			if (item.level != 13) {
				consume(player, data.num, data.q);
				//player.items[data.num]=player.citems[data.num]=null;
			}
			if (data.statue && distance(player, G.maps.spookytown.ref.poof) < B.sell_dist) {
				var grade = (calculate_item_grade(G.items[name]) || 0) + 1;
				if (item.name == "shadowstone") {
					add = "+u+cid";
					player.s.invis = { ms: 99999 };
				}
				if (
					G.items[item.name].upgrade &&
					Math.random() < 1.0 / ((gameplay == "hardcore" && 10000) || 3000013 * grade * grade)
				) {
					add = "+u+cid";
					item.level = 13;
					player.items[data.num] = item;
					player.citems[data.num] = cache_item(player.items[data.num]);

					const announce = !item.silent;

					if (announce && !player.stealth) {
						broadcast(
							"server_message",
							item_message(
								"server.item.named_received",
								item,
								{ player: String(player.name) },
								{ color: colors.server_success, item: cache_item(item), type: "server_usuccess", name: player.name },
							),
						);
					}
				}
				xy_emit(G.maps.spookytown.ref.poof, "upgrade", { type: "poof", success: 1 });
			}
			resend(player, "reopen" + add);
			success_response("destroyed", { name: name, num: data.num, cevent: "destroy" });
		});
		socket.on("join_giveaway", function (data) {
			var player = players[socket.id];
			var seller = players[id_to_id[data.id]];
			var num;
			if (!player || player.user) {
				return fail_response("cant_in_bank");
			}
			if (!in_arr(data.slot, trade_slots)) {
				return fail_response("invalid");
			}
			if (!seller || seller.npc || is_invis(seller)) {
				return fail_response("seller_gone");
			}
			if (seller.user) {
				return fail_response("cant_in_bank");
			}
			if (distance(seller, player, true) > B.dist || seller.map != player.map) {
				return fail_response("distance");
			}
			if (seller.id == player.id) {
				return fail_response("hmm");
			}
			var item = seller.slots[data.slot];
			if (!item || (data.rid && item.rid != data.rid) || !get_trade_slots(seller).includes(data.slot)) {
				return fail_response("item_gone");
			}
			if (!item.giveaway) {
				return fail_response("sneaky");
			}
			if (!player.auth_id) {
				return fail_response("need_auth");
			}
			//if(item.list.includes(player.name)) return socket.emit("game_log","Already joined!");
			//if(player.type!="merchant") return socket.emit("game_log","Only merchants can join giveaways!");

			//item.list.push(player.name);

			item.registry = item.registry || {};
			item.registry[player.auth_id] = player.name;
			item.list = Object.values(item.registry);

			socket.emit("game_log", localization.message("server.game_log.joined_the_giveaway", {}));
			seller.socket.emit("game_response", {
				response: "giveaway_join",
				name: player.name,
				slot: data.slot,
				cevent: true,
			});

			resend(player, "reopen");
			resend(seller, "reopen+u+cid");
			success_response({});
		});
		socket.on("trade_wishlist", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			var price = trade_price(data.price);
			if (price === null) return fail_response("invalid");
			data.q = min(9999, max(1, parseInt(data.q || 1) || 1));
			if (!in_arr(data.slot, trade_slots) || !G.items[data.name] || data.name == "placeholder") {
				return fail_response("invalid");
			}
			if (player.slots[data.slot] && !player.slots[data.slot].b) {
				return fail_response("slot_occuppied");
			}
			if (!get_trade_slots(player).includes(data.slot)) {
				return fail_response("invalid");
			}
			var item = {
				name: data.name,
				rid: randomStr(4),
				price: price,
				b: true,
			};
			if (G.items[data.name].upgrade || G.items[data.name].compound) {
				item.q = min(99, data.q);
				item.level = round(min(12, max(parseInt(data.level) || 0, 0)));
			} else {
				item.q = data.q;
			}
			player.slots[data.slot] = item;
			player.cslots[data.slot] = cache_item(player.slots[data.slot], true);
			resend(player, "reopen+u+cid+nc");
			success_response({});
		});
		socket.on("trade_sell", function (data) {
			// if(!Dev) return;
			var player = players[socket.id];
			var buyer = players[id_to_id[data.id]];
			var num;
			var actual = null;
			var num = null;
			data.q = max(1, parseInt(data.q || 1) || 1);
			if (!player || player.user) {
				return fail_response("cant_in_bank");
			}
			if (!in_arr(data.slot, trade_slots)) {
				return fail_response("invalid");
			}
			if (!buyer || buyer.npc || is_invis(buyer)) {
				return fail_response("buyer_gone");
			}
			if (buyer.user) {
				return fail_response("cant_in_bank");
			}
			if (distance(buyer, player, true) > B.dist) {
				return fail_response("distance");
			}
			if (buyer.id == player.id) {
				return fail_response("hmm");
			}
			var item = buyer.slots[data.slot];
			if (!item || (data.rid && item.rid != data.rid) || !get_trade_slots(buyer).includes(data.slot)) {
				return fail_response("item_gone");
			}
			if (item.name == "placeholder") {
				return fail_response("item_placeholder");
			}
			if ((!item.b && !B.rbugs) || item.want) {
				return fail_response("sneaky");
			}
			if ((item.q || 1) < data.q) {
				return fail_response("dont_have_enough");
			}
			if (item.price * data.q > buyer.gold) {
				return fail_response("buyer_gold");
			}
			for (var i = 0; i < player.isize; i++) {
				if (
					player.items[i] &&
					player.items[i].name == item.name &&
					(player.items[i].q || 1) >= data.q &&
					player.items[i].level == item.level &&
					!player.items[i].l
				) {
					actual = player.items[i];
					num = i;
					break;
				}
			}
			if (!actual) {
				return fail_response("no_item");
			}
			if (actual.acl && buyer.owner != player.owner) {
				return fail_response("item_locked");
			}
			if (actual.b || actual.v) {
				return fail_response("item_blocked");
			}
			var trade_item = G.items[actual.name].s ? create_new_sitem(actual, data.q) : actual;
			if (!can_add_item(buyer, trade_item)) {
				return fail_response("trade_bspace");
			}
			var price = item.price * data.q;
			player.gold += round(price * (1 - player.tax));
			add_to_trade_history(player, "sell", buyer.name, cache_item(actual, true, { q: data.q }), price);
			buyer.gold -= price;
			add_to_trade_history(buyer, "buy", player.name, cache_item(actual, true, { q: data.q }), price);
			S.gold += price - round(price * (1 - player.tax));

			if ((item.q || 1) == data.q) {
				buyer.slots[data.slot] = buyer.cslots[data.slot] = null;
			} else {
				buyer.slots[data.slot].q -= data.q;
				buyer.cslots[data.slot] = cache_item(buyer.slots[data.slot], true);
			}

			// up to here

			if ((player.items[i].q || 1) == data.q) {
				player.items[num] = player.citems[num] = null;
			} else {
				player.items[num].q -= data.q;
				player.citems[num] = cache_item(player.items[num]);
			}

			bnum = add_item(buyer, trade_item, { announce: false });

			if (player.type == "merchant") {
				merchant_xp_logic(player, buyer, price, price - round(price * (1 - player.tax)));
			}
			if (buyer.type == "merchant") {
				merchant_xp_logic(buyer, player, price, price - round(price * (1 - buyer.tax)));
			}

			socket.emit(
				"game_log",
				localization.message("server.game_log.sales_tax_gold", {
					amount: String(to_pretty_num(price - round(price * (1 - player.tax)))),
					value: String(player.tax * 100),
				}),
			);
			socket.emit(
				"game_log",
				localization.message("server.game_log.received_gold", {
					amount: String(to_pretty_num(round(price * (1 - player.tax)))),
				}),
			);
			buyer.socket.emit(
				"game_log",
				localization.message("server.game_log.spent_gold", { amount: String(to_pretty_num(price)) }),
			);

			xy_emit(buyer, "ui", {
				type: "+$$",
				seller: player.name,
				buyer: buyer.name,
				item: cache_item(actual, true, { q: data.q, price: item.price }),
				slot: data.slot,
				num: bnum,
				snum: num,
			});

			resend(player, "reopen");
			resend(buyer, "reopen+u+cid");
			success_response({});
		});
		socket.on("trade_buy", function (data) {
			var player = players[socket.id];
			var seller = players[id_to_id[data.id]];
			var num;
			data.q = max(1, parseInt(data.q || 1) || 1);
			if (!player || player.user) {
				return fail_response("cant_in_bank");
			}
			if (!in_arr(data.slot, trade_slots)) {
				return fail_response("invalid");
			}
			if (!seller || seller.npc || is_invis(seller)) {
				return fail_response("seller_gone");
			}
			if (seller.user) {
				return fail_response("cant_in_bank");
			}
			if (distance(seller, player, true) > B.dist || seller.map != player.map) {
				return fail_response("distance");
			}
			if (seller.id == player.id) {
				return fail_response("hmm");
			}
			var item = seller.slots[data.slot];
			if (!item || (data.rid && item.rid != data.rid) || !get_trade_slots(seller).includes(data.slot)) {
				return fail_response("item_gone");
			}
			if (item.name == "placeholder") {
				return fail_response("item_placeholder");
			}
			if (item.b || item.giveaway || item.want) {
				return fail_response("sneaky");
			}
			if (item.price * data.q > player.gold) {
				return fail_response("gold_not_enough");
			}
			if ((item.q || 1) < data.q) {
				return fail_response("insufficient_q");
			}
			var trade_item = item.q ? create_new_sitem(item, data.q) : item;
			if (!can_add_item(player, trade_item)) {
				return fail_response("no_space");
			}
			var price = item.price * data.q;
			player.gold -= price;
			add_to_trade_history(player, "buy", seller.name, cache_item(seller.slots[data.slot], true, { q: data.q }), price);
			seller.gold += round(price * (1 - seller.tax));
			add_to_trade_history(
				seller,
				"sell",
				player.name,
				cache_item(seller.slots[data.slot], true, { q: data.q }),
				price,
			);
			S.gold += price - round(price * (1 - seller.tax));

			if ((item.q || 1) == data.q) {
				seller.slots[data.slot] = seller.cslots[data.slot] = null;
			} else {
				seller.slots[data.slot].q -= data.q;
				seller.cslots[data.slot] = cache_item(seller.slots[data.slot], true);
			}

			num = add_item(player, trade_item, { announce: false });

			if (seller.owner != player.owner) {
				item.src = "tb";
			}

			if (player.type == "merchant") {
				merchant_xp_logic(player, seller, price, price - round(price * (1 - player.tax)));
			}
			if (seller.type == "merchant") {
				merchant_xp_logic(seller, player, price, price - round(price * (1 - seller.tax)));
			}

			socket.emit(
				"game_log",
				localization.message("server.game_log.spent_gold", { amount: String(to_pretty_num(price)) }),
			);
			seller.socket.emit(
				"game_log",
				localization.message("server.game_log.sales_tax_gold", {
					amount: String(to_pretty_num(price - round(price * (1 - seller.tax)))),
					value: String(seller.tax * 100),
				}),
			);
			seller.socket.emit(
				"game_log",
				localization.message("server.game_log.received_gold", {
					amount: String(to_pretty_num(round(price * (1 - seller.tax)))),
				}),
			);

			xy_emit(seller, "ui", {
				type: "+$$",
				seller: seller.name,
				buyer: player.name,
				item: cache_item(item, true, { q: data.q }),
				slot: data.slot,
				num: data.num,
			});

			resend(player, "reopen");
			resend(seller, "reopen+u+cid");
			success_response({});
		});
		socket.on("trade_swap", function (data) {
			var player = players[socket.id];
			var seller = players[id_to_id[data.id]];
			if (!player || player.user) {
				return fail_response("cant_in_bank");
			}
			if (!in_arr(data.slot, trade_slots)) {
				return fail_response("invalid");
			}
			if (!seller || seller.npc || is_invis(seller)) {
				return fail_response("seller_gone");
			}
			if (seller.user) {
				return fail_response("cant_in_bank");
			}
			if (distance(seller, player, true) > B.dist || seller.map != player.map) {
				return fail_response("distance");
			}
			if (seller.id == player.id) {
				return fail_response("hmm");
			}
			var listing = seller.slots[data.slot];
			// The buyer gives an item away, so the rid is required: a replaced listing never matches,
			// and a closed stand's listings are out of reach
			if (!listing || !data.rid || listing.rid != data.rid || !get_trade_slots(seller).includes(data.slot)) {
				return fail_response("item_gone");
			}
			if (listing.name == "placeholder") {
				return fail_response("item_placeholder");
			}
			if (!listing.want || listing.b || listing.giveaway) {
				return fail_response("sneaky");
			}
			var num = parseInt(data.num);
			var actual = player.items[num];
			if (!actual) {
				return fail_response("no_item");
			}
			if (actual.name == "placeholder") {
				return fail_response("item_placeholder");
			}
			// Account-bound items can't pay: they can't leave the account, and a same-account swap earns nothing
			if (actual.l || actual.acl) {
				return fail_response("item_locked");
			}
			if (actual.b || actual.v) {
				return fail_response("item_blocked");
			}
			// Like upgrade's clevel, for the whole item: the request carries the item as the player saw it when choosing,
			// so a reordered or changed inventory can't give another one
			if (!seen_item_matches(actual, data.item) || !trade_want_matches(listing.want, actual)) {
				return fail_response("trade_swap_match");
			}
			var q = listing.want.q || 1;
			var given = G.items[actual.name].s ? create_new_sitem(actual, q) : actual;
			if (!can_add_item(seller, given)) {
				return fail_response("trade_swap_space");
			}
			// Handing over a whole item or stack frees the slot the offered item arrives in.
			// Otherwise the rest of the stack stays, measured after the payment leaves it
			if ((actual.q || 1) > q) {
				actual.q -= q;
				var fits = can_add_item(player, listing);
				actual.q += q;
				if (!fits) {
					return fail_response("no_space");
				}
			}
			var value = min(calculate_item_value(listing) * (listing.q || 1), calculate_item_value(given) * (given.q || 1));
			consume(player, num, q);
			seller.slots[data.slot] = seller.cslots[data.slot] = null;
			delete listing.want;
			delete listing.rid;
			if (seller.owner != player.owner) {
				listing.src = given.src = "ts";
			}
			var received = add_item(player, listing, { announce: false });
			var snum = add_item(seller, given, { announce: false });
			add_to_trade_history(player, "swap", seller.name, cache_item(given, true), 0, cache_item(listing, true));
			add_to_trade_history(seller, "swap", player.name, cache_item(listing, true), 0, cache_item(given, true));
			trade_swap_xp(player, seller, value);
			trade_swap_xp(seller, player, value);

			socket.emit(
				"game_log",
				localization.message("server.game_log.traded_for", {
					item: trade_lot_name(given),
					player: seller.name,
					received: trade_lot_name(listing),
				}),
			);
			seller.socket.emit(
				"game_log",
				localization.message("server.game_log.traded_for", {
					item: trade_lot_name(listing),
					player: player.name,
					received: trade_lot_name(given),
				}),
			);

			xy_emit(seller, "ui", {
				type: "swap",
				event: true,
				seller: seller.name,
				buyer: player.name,
				item: cache_item(listing, true),
				received: cache_item(given, true),
				slot: data.slot,
				num: received,
				snum: snum,
			});

			resend(player, "reopen");
			resend(seller, "reopen+u+cid");
			success_response({ num: received });
		});
		socket.on("trade_history", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			server_log("trade_history: " + player.name);
			socket.emit("trade_history", player.p.trade_history || []);
		});
		socket.on("merchant", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			var item = data.num !== undefined && player.items[data.num],
				definition = item && G.items[item.name];
			if (data.num !== undefined && !(definition && definition.stand)) return fail_response("invalid");
			if (!data.close && item && item.b === "stand" && player.p.stand === definition.stand) return success_response({});
			market_patron_reset(player);
			var initial = player.p.stand;
			server_log("merchant: " + player.name);
			if (data.close || player.p.stand) {
				player.p.stand = false;
				for (var i = 0; i < player.items.length; i++) {
					if (player.items[i] && player.items[i].b == "stand") {
						delete player.items[i].b;
					}
				}
			}
			if (data.num !== undefined) {
				player.p.stand = definition.stand;
				item.b = "stand";
			}
			if (initial != player.p.stand || item) {
				// All unneccessary causes of resend's should be patched [03/08/18]
				reslot_player(player);
				resend(player, "u+cid");
				player.socket.emit(
					"merrit_status",
					market_patron_public_status(player, Date.now(), { stand_opened: !!player.p.stand }),
				);
			}
			success_response({});
		});
		socket.on("imove", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			for (var key of ["a", "b"]) {
				if (
					!["number", "string"].includes(typeof data[key]) ||
					!/^[0-9]+$/.test(data[key]) ||
					!Number.isSafeInteger(+data[key])
				)
					return fail_response("invalid");
				data[key] = Number(data[key]);
			}
			if (data.a == data.b) {
				return fail_response("invalid");
			}
			var a = min(data.a, data.b);
			var b = max(data.a, data.b);
			var a_item;
			if (!(b < player.isize || b < player.items.length)) {
				return fail_response("invalid");
			}
			// while(b>=player.items.length) player.items.push(null); [22/11/16]
			if (player.items[a] && player.items[a].name == "placeholder") {
				return fail_response("item_placeholder");
			}
			if (player.items[b] && player.items[b].name == "placeholder") {
				return fail_response("item_placeholder");
			}
			if (can_stack(player.items[a], player.items[b])) {
				player.items[data.a].q = (player.items[a].q || 1) + (player.items[b].q || 1);
				player.items[data.b] = null;
				player.esize++;
			} else {
				a_item = player.items[a];
				player.items[a] = player.items[b];
				player.items[b] = a_item;
			}
			player.citems[data.a] = cache_item(player.items[data.a]);
			player.citems[data.b] = cache_item(player.items[data.b]);
			resend(player, "reopen+nc+inv");
			return success_response("data");
		});
		socket.on("bank", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (!player.user || player.mounting || player.unmounting) {
				return fail_response("bank_unavailable");
			}
			var success = {};
			if (data.operation == "withdraw") {
				var amount = max(0, min(parseInt(data.amount) || 0, player.user.gold));
				player.user.gold -= amount;
				player.gold += amount;
				success = { response: "bank_withdraw", operation: "withdraw", gold: amount, cevent: true };
			}
			if (data.operation == "deposit") {
				var amount = max(0, min(parseInt(data.amount) || 0, player.gold));
				player.user.gold += amount;
				player.gold -= amount;
				success = { response: "bank_store", operation: "deposit", gold: amount, cevent: true };
			}
			if (data.operation == "unlock") {
				if (!bank_packs[data.pack]) {
					return fail_response("invalid");
				}
				var gold = bank_packs[data.pack][1];
				var shells = bank_packs[data.pack][2];
				if (player.user[data.pack]) {
					return fail_response("invalid");
				}
				if (data.gold) {
					if (player.gold < gold) {
						return fail_response("gold_not_enough");
					}
					player.gold -= gold;
					player.user[data.pack] = [];
					player.cuser[data.pack] = [];
					success = {
						response: "bank_new_pack",
						pack: data.pack,
						gold: gold,
						request_id: data.request_id,
						cevent: true,
					};
				} else if (data.shells) {
					function finish_bank_pack(response, extra) {
						if (!players[socket.id]) return;
						socket.emit(
							"game_response",
							Object.assign(
								{
									response: response,
									pack: data.pack,
									shells: shells,
									request_id: data.request_id,
									cevent: response,
								},
								extra || {},
							),
						);
					}
					if (player["unlocking_" + data.pack]) {
						return fail_response("bank_opi");
					}
					player["unlocking_" + data.pack] = true;
					(async function () {
						try {
							var user = await get(player.owner);
							if (!user) {
								player["unlocking_" + data.pack] = false;
								socket.emit("game_log", localization.message("server.game_log.purchase_failed", {}));
								finish_bank_pack("bank_new_pack_failed", { failed: true, reason: "nouser" });
								return;
							}
							var R = await tx(
								async () => {
									R.element = await tx_get(A.user);
									if (R.element.info[A.pack]) ex("already_unlocked");
									if (A.amount > 0 && R.element.cash < A.amount) ex("not_enough");
									R.element.cash -= A.amount;
									R.element.info[A.pack] = [];
									await tx_save(R.element);
								},
								{ user: user, amount: shells, pack: data.pack },
							);
							player["unlocking_" + data.pack] = false;
							if (R.failed) {
								socket.emit("game_log", localization.message("server.game_log.purchase_failed", {}));
								finish_bank_pack("bank_new_pack_failed", { failed: true, reason: R.reason || "purchase_failed" });
								return;
							}
							server_log("bank_pack: done, cash=" + R.element.cash);
							player.cash = R.element.cash;
							player.user[data.pack] = [];
							player.cuser[data.pack] = [];
							resend(player, "reopen");
							finish_bank_pack("bank_new_pack", { success: true });
							add_event(R.element, "bill", ["cashflow"], {
								info: {
									message: player.name + " [" + get_id(user) + "] spent " + shells + " shells for: " + data.pack,
									amount: shells,
									reason: data.pack,
								},
							});
							update_characters(R.element, null, null, 0).catch(console.error);
						} catch (e) {
							console.error("bank_pack error", e);
							player["unlocking_" + data.pack] = false;
							finish_bank_pack("bank_new_pack_failed", { failed: true, reason: "coms_failure" });
						}
					})();
					success = { success: false, in_progress: true };
				}
			}
			if (data.operation == "move") {
				//within a .itemsN
				if (!player.user[data.pack] || bank_packs[data.pack][0] != player.map) {
					return fail_response("invalid");
				}
				server_log("storage move " + JSON.stringify(data));
				data.a = max(0, min(41, parseInt(data.a) || 0));
				data.b = max(0, min(41, parseInt(data.b) || 0));
				if (data.a == data.b) {
					return fail_response("invalid");
				}
				if (player.user[data.pack][data.a] && player.user[data.pack][data.a].name == "placeholder") {
					return fail_response("item_placeholder");
				}
				if (player.user[data.pack][data.b] && player.user[data.pack][data.b].name == "placeholder") {
					return fail_response("item_placeholder");
				}
				if (can_stack(player.user[data.pack][data.a], player.user[data.pack][data.b])) {
					player.user[data.pack][data.b].q =
						(player.user[data.pack][data.a].q || 1) + (player.user[data.pack][data.b].q || 1);
					player.user[data.pack][data.a] = null;
				} else {
					var temp = player.user[data.pack][data.a];
					player.user[data.pack][data.a] = player.user[data.pack][data.b];
					player.user[data.pack][data.b] = temp;
				}
				player.cuser[data.pack][data.a] = cache_item(player.user[data.pack][data.a]);
				player.cuser[data.pack][data.b] = cache_item(player.user[data.pack][data.b]);
			}
			if (data.operation == "swap") {
				//between .items and a .itemsN
				if (!bank_packs[data.pack] || !player.user[data.pack] || bank_packs[data.pack][0] != player.map) {
					return fail_response("invalid");
				}
				for (var field of ["str", "inv"]) {
					if (data[field] === undefined) data[field] = -1;
					if (typeof data[field] !== "number" && !(typeof data[field] === "string" && /^-?\d+$/.test(data[field]))) {
						return fail_response("invalid");
					}
					data[field] = Number(data[field]);
					if (!Number.isSafeInteger(data[field]) || data[field] < -1) return fail_response("invalid");
				}
				// Existing overflow items are real items; never clamp their index to another slot.
				if (
					data.str >= 42 ||
					data.inv >= max(player.isize, player.items.length) ||
					(data.str == -1 && data.inv == -1)
				) {
					return fail_response("invalid");
				}
				var operation = data.inv == -1 ? "pull" : data.str == -1 ? "store" : "swap";
				server_log("storage swap " + JSON.stringify(data));
				var bank_item = player.user[data.pack][data.str];
				var inv_item = player.items[data.inv];
				if (
					(operation == "store" && !inv_item) ||
					(operation == "pull" && !bank_item) ||
					(data.inv >= player.isize && !inv_item)
				) {
					return fail_response("invalid");
				}
				if (inv_item && inv_item.name == "placeholder") {
					return fail_response("item_placeholder");
				}
				if (inv_item && inv_item.b) {
					return fail_response("item_blocked");
				}
				var stored_item = inv_item && Object.assign({}, inv_item);
				if (stored_item) {
					delete stored_item.m;
					delete stored_item.v;
				}
				if (operation == "swap") {
					if (bank_item && !inv_item && player.esize <= 0) return fail_response("inventory_full");
					player.user[data.pack][data.str] = stored_item;
					player.items[data.inv] = bank_item;
					player.cuser[data.pack][data.str] = cache_item(player.user[data.pack][data.str]);
					player.citems[data.inv] = cache_item(player.items[data.inv]);
					success = {
						operation: "swap",
						bank_action: "swap",
						stored: !!inv_item,
						pack: data.pack,
						inv: data.inv,
						str: data.str,
					};
				} else if (operation == "store" && inv_item) {
					if (!can_add_item(player.user[data.pack], stored_item)) {
						return fail_response("storage_full");
					}
					player.items[data.inv] = player.citems[data.inv] = null;
					const num = bank_add_item(player, data.pack, stored_item);
					success = { operation: "swap", bank_action: "store", pack: data.pack, inv: data.inv, str: num };
				} else if (operation == "pull" && bank_item) {
					if (!can_add_item(player, bank_item)) {
						return fail_response("inventory_full");
					}
					player.user[data.pack][data.str] = player.cuser[data.pack][data.str] = null;
					const num = add_item(player, bank_item, { announce: false });
					success = { operation: "swap", bank_action: "retrieve", pack: data.pack, inv: num, str: data.str };
				}
			}
			if (!player.user.gold && player.user.gold !== 0) {
				player.user.gold = 0;
				server_log("#X - GOLD BUG bank", 1);
			}
			var response_event = success.response && Object.assign({}, success);
			resend(player, "reopen");
			success_response(success);
			if (response_event) socket.emit("game_response", response_event);
		});
		socket.on("throw", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (player.s.stunned) return fail_response("disabled");
			var item = player.items[data.num];
			if (item) {
				if (item.name == "placeholder") {
					return fail_response("item_placeholder");
				}
				if (item.l) {
					return fail_response("item_locked");
				}
				if (item.b) {
					return fail_response("item_blocked");
				}
				var def = G.items[item.name];
				if (!def.throw) {
					return fail_response("invalid");
				}
				var x = parseFloat(data.x);
				var y = parseFloat(data.y);
				if (!Number.isFinite(x) || !Number.isFinite(y)) return fail_response("invalid");
				if (distance(player, { map: player.map, in: player.in, x: x, y: y }) > player.str * 3) {
					return fail_response("too_far");
				}
				consume_one(player, data.num);
				if (item.name == "confetti") {
					player.thrilling = future_s(20);
					xy_emit(
						{ map: player.map, in: player.in, x: x, y: y },
						"eval",
						"confetti_shower({in:'" + player.in + "',map:'" + player.map + "',real_x:" + x + ",real_y:" + y + "})",
					);
				}
				if (item.name == "firecrackers") {
					player.thrilling = future_s(200);
					xy_emit(
						{ map: player.map, in: player.in, x: x, y: y },
						"eval",
						"firecrackers({in:'" + player.in + "',map:'" + player.map + "',real_x:" + x + ",real_y:" + y + "})",
					);
					for (var id in instances[player.in].monsters) {
						var monster = instances[player.in].monsters[id];
						if (
							monster.target &&
							is_same(player, get_player(monster.target), 1) &&
							distance({ map: player.map, in: player.in, x: x, y: y }, monster) < 64
						) {
							stop_pursuit(monster, { force: true, cause: "firecrackers" });
						}
					}
				}
				if (item.name == "whiteegg") {
					xy_emit({ map: player.map, in: player.in, x: x, y: y }, "eval", "egg_splash(" + x + "," + y + ")");
					for (var id in instances[player.in].monsters) {
						var monster = instances[player.in].monsters[id];
						if (!monster.target && distance({ map: player.map, in: player.in, x: x, y: y }, monster) < 32) {
							target_player(monster, player);
						}
					}
				}
				if (item.name == "smoke") {
					xy_emit({ map: player.map, in: player.in, x: x, y: y }, "eval", "assassin_smoke(" + x + "," + y + ");");
				}
				resend(player, "reopen+nc+inv");
				success_response({});
			} else {
				fail_response("no_item");
			}
		});
		socket.on("poke", function (data) {
			var player = players[socket.id];
			var level = 1;
			if (!player || !player.slots.gloves || player.slots.gloves.name != "poker") {
				return;
			}
			if (player.s.stunned) return fail_response("disabled");
			if (player.pokes >= 50) {
				return socket.emit("game_log", localization.message("server.game_log.you_are_out_of_pokes", {}));
			}
			player.pokes = (player.pokes || 0) + 1;
			if (player.slots.gloves.level >= 10) {
				level = 4;
			} else if (player.slots.gloves.level == 9) {
				level = 3;
			} else if (player.slots.gloves.level == 8) {
				level = 2;
			}
			xy_emit(player, "poke", { name: data.name, level: level, who: player.name });
		});
		socket.on("merge", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			var container = player.slots[data.container];
			var pet = player.slots[data.pet];
			if (!container || container.type != "container" || !pet || pet.type != "container") {
				return socket.emit("game_response", "merge_mismatch");
			}
			if (G.items[container.name].grade < G.items[pet.name].grade || container.data) {
				return socket.emit("game_response", "merge_mismatch");
			}
			container.data = G.items[pet.name].pet;
			player.slots[data.pet] = null;
			socket.emit("game_response", "merge_complete");
			resend(player, "reopen");
		});
		socket.on("activate", function (data) {
			var player = players[socket.id];
			// console.log(JSON.stringify(data));
			if (!player) {
				return;
			}
			if (player.s.stunned) return fail_response("disabled");
			if (data.slot) {
				var item = player.slots[data.slot];
				if (!item || in_arr(data.slot, trade_slots)) {
					return;
				}
				if (item.name == "etherealamulet") {
					if (player.last_ethereal && mssince(player.last_ethereal) < 120) {
						return socket.emit("game_response", "not_ready");
					}
					player.last_ethereal = new Date();
					player.s.ethereal = { ms: 5000 };
					socket.emit("eval", { code: "skill_timeout('ethereal',120)" });
					return resend(player, "u+cid");
				} else if (item.name == "angelwings") {
					if (player.tskin == "snow_angel") {
						player.tskin = "";
					} else if (item.level >= 8 && (player.type == "mage" || player.type == "priest")) {
						player.tskin = "snow_angel";
					} else {
						return socket.emit("game_response", "nothing");
					}
				} else if (item.name == "tristone") {
					var on = true;
					if (player.tskin || player.tactivations == 100) {
						player.tskin = "";
						on = false;
					} else if (item.level <= 1 && deduct_gender(player) == "female") {
						player.tskin = random_one(["tf_green", "tf_pink"]);
					} else if (item.level == 2 && deduct_gender(player) == "female") {
						player.tskin = random_one(["tf_blue", "tf_purple"]);
					} else if (deduct_gender(player) == "female") {
						player.tskin = "tf_orange";
					} else if (item.level <= 1) {
						player.tskin = random_one(["tm_gray", "tm_brown", "tm_white"]);
					} else if (item.level == 2) {
						player.tskin = random_one(["tm_green", "tm_yellow", "tm_purple"]);
					} else {
						player.tskin = random_one(["tm_blue", "tm_red"]);
					}
					player.tactivations = (player.tactivations || 0) + 1;
				} else if (item.name == "darktristone") {
					var on = true;
					if (player.tskin || player.tactivations == 100) {
						player.tskin = "";
						on = false;
					} else if (item.level == 4 && deduct_gender(player) == "female") {
						player.tskin = "mf_blue";
					} else if (deduct_gender(player) == "female") {
						player.tskin = "mf_yellow";
					} else if (item.level == 4) {
						player.tskin = "mm_blue";
					} else {
						player.tskin = "mm_yellow";
					}
					player.tactivations = (player.tactivations || 0) + 1;
				} else {
					return;
				}
				resend(player, "reopen+nc+inv+u+cid");
			} else {
				var item = player.items[data.num];
				if (item) {
					if (item.name == "frozenstone") {
						consume_one(player, data.num);
					}
					if (item.name == "bkey") {
						if (!player.user) {
							return socket.emit("game_response", "only_in_bank");
						}
						if (player.user.unlocked && player.user.unlocked.bank_b) {
							return socket.emit("game_response", "already_unlocked");
						}
						consume_one(player, data.num);
						player.user.unlocked = player.user.unlocked || {};
						player.user.unlocked.bank_b = new Date();
						player.unlocked = player.user.unlocked;
						player.user.items8 = player.user.items8 || [];
						player.cuser.items8 = player.user.items8.map((item) => cache_item(item));
						socket.emit("game_response", "door_unlocked");
					}
					if (item.name == "ukey") {
						if (!player.user) {
							return socket.emit("game_response", "only_in_bank");
						}
						if (player.user.unlocked && player.user.unlocked.bank_u) {
							return socket.emit("game_response", "already_unlocked");
						}
						consume_one(player, data.num);
						player.user.unlocked = player.user.unlocked || {};
						player.user.unlocked.bank_u = new Date();
						player.unlocked = player.user.unlocked;
						player.user.items24 = player.user.items24 || [];
						player.cuser.items24 = player.user.items24.map((item) => cache_item(item));
						socket.emit("game_response", "door_unlocked");
					}
					if (item.name == "dkey") {
						if (!player.user) {
							return socket.emit("game_response", "only_in_bank");
						}
						var found = false;
						for (var i = 0; i < 48; i++) {
							var pack = "items" + i;
							if (!bank_packs[pack] || player.user[pack]) {
								continue;
							}
							found = true;
							player.user[pack] = [];
							player.cuser[pack] = [];
							break;
						}
						if (!found) {
							return;
						}
						consume_one(player, data.num);
						socket.emit("game_response", "bank_pack_unlocked");
					}
				}
				resend(player, "reopen+nc+inv");
			}
		});
		socket.on("booster", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (!data) return fail_response("invalid");
			if (player.s.stunned && data.action == "activate") return fail_response("disabled");
			var item = player.items[data.num];
			server_log("booster " + data.num + " " + data.action);
			if (!item || !booster_items.includes(item.name)) {
				return fail_response("invalid");
			}
			if (data.action == "activate" && !item.expires) {
				item.expires = new Date();
				item.expires.setDate(item.expires.getDate() + 30 + (item.level || 0) * 2);
				//item.expires.setMinutes(item.expires.getMinutes()+2);
			} else if (data.action == "shift") {
				if (!booster_items.includes(data.to)) {
					return fail_response("invalid");
				}
				player.xpm = player.goldm = player.luckm = 1;
				item.name = data.to;
				player.s.penalty_cd = { ms: min(((player.s.penalty_cd && player.s.penalty_cd.ms) || 0) + 240, 120000) };
			}
			// if(item.expires) item.p="legacy";
			player.citems[data.num] = cache_item(player.items[data.num]);
			resend(player, "reopen");
			success_response({ name: player.items[data.num].name });
		});
		socket.on("convert", function (data) {
			// There are a lot of routines that could give birth to an endgame bug
			// This routine ended up being the one
			// "stone" boosters were originally 1200 shells
			// when they were discontinued, I let players exchange them for 3600 shells instead
			// turns out 'buy_with_cash' didn't check whether an item has "ignore" or not
			// so one could buy the stones for 1200 shells and sell them for 3600
			// unlocking infinite gold and shells [17/01/18]
			var player = players[socket.id];
			var item = player.items[data.num];
			var amount = 3600;
			server_log("stone " + data.num + " " + data.action);
			if (!item || !["stoneofxp", "stoneofgold", "stoneofluck"].includes(item.name)) {
				return;
			}
			if (item.expires) {
				amount = round(600 - (hsince(item.expires) * 100) / 24.0);
			}
			add_shells(player, amount, "convert");
			player.items[data.num] = null;
			player.citems[data.num] = cache_item(player.items[data.num]);
			resend(player, "reopen+cid");
		});
		socket.on("skill", function (data) {
			const player = players[socket.id];
			if (!player) {
				return;
			}
			// #performance spree [26/09/26]: behind a flag like mode.log_all - a synchronous write per swing in Dev, and outside Dev the string was still built every time
			if (mode.log_skills) {
				server_log("skill " + JSON.stringify(data));
			}

			var cool = true;
			var resolve = { response: "data", place: data.name, success: true };
			var reject = null;
			player.first = true;
			G.skills.attack.cooldown = player.attack_ms;

			if (is_disabled(player)) {
				return fail_response("disabled", data.name);
			}

			if ((player.tskin == "konami" || is_silenced(player)) && data.name != "attack") {
				return fail_response("skill_cant_incapacitated", data.name);
			}

			const gSkill = G.skills[data.name];
			if (!gSkill) {
				return fail_response("no_skill", data.name);
			}
			if (data.name === "rimeshell" || data.name === "rimeshatter") {
				return fail_response("skill_cant_use", data.name);
			}
			// Validate the whole bounded list before any charge, projectile, or cooldown changes.
			const validTargetId = (id) => typeof id === "string" || (Number.isSafeInteger(id) && id >= 0);
			if (data.name === "3shot" || data.name === "5shot" || data.name === "fanofknives") {
				if (!Array.isArray(data.ids)) return fail_response("invalid", data.name);
				data.ids = data.ids.slice(0, gSkill.max_targets || (data.name === "5shot" ? 5 : 3));
				if (data.ids.some((id) => !validTargetId(id))) return fail_response("invalid", data.name);
			} else if (data.name === "cburst") {
				if (!Array.isArray(data.targets)) return fail_response("invalid", data.name);
				data.targets = data.targets.slice(0, 16);
				if (
					data.targets.some(
						(entry) =>
							!Array.isArray(entry) ||
							entry.length !== 2 ||
							!validTargetId(entry[0]) ||
							(typeof entry[1] !== "number" && typeof entry[1] !== "string") ||
							!Number.isFinite(Number(entry[1])),
					)
				)
					return fail_response("invalid", data.name);
			}
			const anniversary = gSkill.emote === "ikissyou" && anniversary_state();
			const anniversary_target = anniversary && players[id_to_id[data.id]];
			const anniversary_status = anniversary && anniversary.visitStatus(player);
			const anniversary_guest_access =
				anniversary_target && anniversary.isTarget(anniversary_target) && anniversary.canVisit(player);
			let anniversary_reason = (anniversary_status && anniversary_status.reason) || "no_round";
			if (anniversary_reason === "ready") {
				if (anniversary_guest_access) anniversary_reason = null;
				else if (anniversary_status.target === data.id) anniversary_reason = "target_unavailable";
				else anniversary_reason = "wrong_target";
			}
			if (gSkill.emote && (!player.p.acx || !player.p.acx[gSkill.emote]) && !anniversary_guest_access) {
				if (anniversary)
					return fail_response(
						"skill_cant_use",
						data.name,
						localization.message(
							"interface.anniversary_status." + anniversary_reason,
							{},
							{ reason: anniversary_reason, rewarded: false },
						),
					);
				return fail_response("skill_cant_use", data.name);
			}

			if (
				gSkill.mp &&
				player.mp < (gSkill.mp * (100 - (player.mp_reduction || 0))) / 100.0 &&
				!(player.role == "gm" && data.name == "blink")
			) {
				return fail_response("no_mp", data.name);
			}

			if (gSkill.level && player.level < gSkill.level) {
				return fail_response("no_level", data.name);
			}

			let cooldown;
			let lastUse;
			if (gSkill.share) {
				// This skill shares a cooldown with another skill, use that skill's cooldown
				cooldown = G.skills[gSkill.share].cooldown * (gSkill.cooldown_multiplier || 1);
				lastUse = player.last[gSkill.share];
			} else {
				cooldown = gSkill.cooldown || gSkill.reuse_cooldown;
				lastUse = player.last[data.name];
			}
			if (cooldown && lastUse && mssince(lastUse) < cooldown) {
				return fail_response("cooldown", data.name, {
					skill: data.name,
					id: data.id,
					ms: cooldown - mssince(lastUse),
				});
			}

			if (gSkill.class && !in_arr(player.type, gSkill.class) && player.role != "gm") {
				return fail_response("skill_cant_use", data.name);
			}

			if (gSkill.wtype) {
				let canUse;
				if (!player.slots.mainhand) {
					canUse = false;
				} else if (is_array(gSkill.wtype)) {
					canUse = in_arr(G.items[player.slots.mainhand.name].wtype, gSkill.wtype);
				} else {
					canUse = G.items[player.slots.mainhand.name].wtype == gSkill.wtype;
				}
				if (!canUse) {
					return fail_response("skill_cant_wtype", data.name);
				}
			}

			if (gSkill.offhand_type && !skill_offhand_matches(player, gSkill)) {
				return fail_response("skill_cant_slot", data.name);
			}

			const gMap = G.maps[player.map];
			if (gSkill.hostile && gMap.safe) {
				return fail_response("skill_cant_safe", data.name);
			}

			var target;
			if (gSkill.target) {
				if (data.id === undefined || data.id === null) {
					return fail_response("no_target", data.name);
				}
				const isMonster =
					!((gSkill.target == "player" || gSkill.target === true) && players[id_to_id[data.id]]) &&
					"" + parseInt(data.id) === "" + data.id;
				const isPlayer = !isMonster;
				const canTargetMonster = gSkill.target == "monster" || gSkill.target === true;
				const canTargetPlayer = gSkill.target == "player" || gSkill.target === true;
				if ((isMonster && !canTargetMonster) || (isPlayer && !canTargetPlayer)) {
					return fail_response("invalid_target", data.name, { id: data.id });
				}
				if (isPlayer && players[id_to_id[data.id]]) {
					target = players[id_to_id[data.id]];
					if (gSkill.hostile && target.name == player.name) {
						// Prevent casting the skill on oneself
						return fail_response("no_target", data.name);
					}
				} else if (isMonster && instances[player.in].monsters[data.id]) {
					target = instances[player.in].monsters[data.id];
				} else {
					// TODO: Consider adding game_response, too
					if (player.seen) delete player.seen[data.id]; // the client forgets it, so the next update must be complete [02/10/26]
					return socket.emit("disappear", { id: data.id, place: data.name, reason: "not_there" });
				}
				if (is_invis(target) || (!gSkill.global && distance(target, player) > B.max_vision)) {
					// TODO: Consider adding game_response, too
					if (player.seen) delete player.seen[data.id];
					return socket.emit("disappear", { id: data.id, place: data.name, reason: "not_there" });
				}
			}
			if (gSkill.emote && target) {
				if (gSkill.no_self && target.name == player.name) {
					return fail_response("no_target", data.name);
				}
				const sameParty = player.party && target.party == player.party;
				const sameAccount = target.owner == player.owner;
				const isFriend = in_arr(target.owner, player.friends || []);
				if (target.in != player.in || (gSkill.emote !== "ikissyou" && !sameParty && !sameAccount && !isFriend)) {
					return fail_response("non_friendly_target", data.name);
				}
				if (
					gSkill.emote === "ikissyou" &&
					(target.npc ||
						target.dc ||
						target.rip ||
						target.dead ||
						!(target.hp > 0) ||
						player.rip ||
						player.dead ||
						!(player.hp > 0) ||
						target.map !== player.map ||
						distance(target, player) > gSkill.range)
				) {
					return fail_response("invalid_target", data.name);
				}
			}

			if (gSkill.requirements) {
				for (const requirement in gSkill.requirements) {
					if (!player[requirement] || player[requirement] < gSkill.requirements[requirement]) {
						return fail_response("skill_cant_requirements", data.name);
					}
				}
			}

			if (gSkill.slot) {
				let found = false;
				let noCharge = false;
				for (const [slotName, itemName] of gSkill.slot) {
					const slotItem = player.slots[slotName];
					if (!slotItem || slotItem.name !== itemName) {
						continue;
					}
					found = true;

					const gItem = G.items[itemName];
					if (!gItem.charge) {
						continue;
					}
					// This skill requires a charge, check the charge level
					if ((slotItem.charges || 0) < gItem.charge) {
						noCharge = true;
						continue;
					}
					// Charge is sufficient, use this item for the skill
					slotItem.charges -= gItem.charge;
					player.cslots[slotName] = cache_item(slotItem);
					noCharge = false;
					break;
				}
				if (!found) {
					return fail_response("skill_cant_slot", data.name);
				}
				if (noCharge) {
					return fail_response("skill_cant_charges", data.name);
				}
			}

			if (player.s.invincible) {
				delete player.s.invincible;
				player.to_resend = "u+cid";
			}

			// Range check
			const isTargetTooFar = (target) => {
				// Use the range of the skill, falling back to the player range if it isn't set
				let range = gSkill.range || player.range;
				if (gSkill.global) {
					return false;
				}
				if (gSkill.range_multiplier) {
					range *= gSkill.range_multiplier;
				}
				if (gSkill.range_bonus) {
					range += gSkill.range_bonus;
				}

				if (data.name == "throw") {
					range += player.level;
				}

				const dist = distance(player, target);
				var extra_range = gSkill.fixed_range ? 0 : player.xrange;
				if (dist > range + extra_range) {
					return true;
				}
				if (!gSkill.fixed_range && dist > range) {
					// xrange was used, reduce it by however much we used
					player.xrange -= dist - range;
				}
				return false;
			};
			if (target && isTargetTooFar(target)) {
				return fail_response("too_far", data.name, { dist: distance(player, target), id: target.id });
			}

			// Consume item check
			if (gSkill.consume) {
				let item;
				if (data.num === undefined || data.num === null) {
					// No item was provided, search for one
					for (let i = player.isize - 1; i >= 0; i--) {
						const potentialItem = player.items[i];
						if (!potentialItem) {
							continue;
						}
						if (potentialItem.name !== gSkill.consume) {
							continue;
						}

						// We found the item
						data.num = i;
						item = potentialItem;
						break;
					}
				} else {
					item = player.items[data.num];
				}
				if (!item || item.name != gSkill.consume) {
					return fail_response("skill_cant_item", data.name);
				}

				// Consume the item
				consume_one(player, data.num);
				player.to_resend = "u+cid+reopen";
			}

			if (gSkill.emote) {
				if (anniversary) {
					resolve.rewarded = anniversary.claim(player, target, anniversary_deliver);
					resolve.reason = resolve.rewarded ? null : anniversary_reason || "no_visit";
					// Ordinary unlocked kisses still work. Explain missing rewards only for a visit to this round's host.
					if (!resolve.rewarded && anniversary_status && target.id === anniversary_status.target)
						Object.assign(resolve, localization.message("interface.anniversary_status." + resolve.reason, {}));
				}
				if (gSkill.mp) {
					consume_mp(player, gSkill.mp);
					player.to_resend = "u+cid";
				}
				xy_emit(player, "emote", {
					name: gSkill.emote,
					player: player.name,
					target: target && target.name,
					variation: random_one([0, 1, 2]),
				});
			} else if (
				[
					"arcane_needle",
					"attack",
					"burst",
					"heal",
					"mentalburst",
					"piercingshot",
					"poisonarrow",
					"purify",
					"quickpunch",
					"quickstab",
					"shield_slam",
					"smash",
					"snowball",
					"supershot",
					"taunt",
					"zapperzap",
				].includes(data.name)
			) {
				const attack = commence_attack(player, target, data.name);
				if (!attack.failed) {
					resolve = attack;
				} else {
					reject = attack;
					cool = false;
				}
			} else if (data.name == "selfheal") {
				const attack = commence_attack(player, player, data.name);
				if (!attack.failed) {
					resolve = attack;
				} else {
					reject = attack;
					cool = false;
				}
			} else if (data.name == "invis" && !player.s.invis) {
				if (player.s.marked) {
					return fail_response("skill_cant_use", data.name);
				}
				player.s.invis = { ms: 999999999999999 };
				remove_entity_emit(player, "disappear", { id: player.id, invis: true, reason: "invis" });
				player.to_resend = " ";
			} else if (data.name == "pickpocket") {
				consume_mp(player, gSkill.mp, target);
				player.c[data.name] = {
					ms: gSkill.duration_min + Math.random() * (gSkill.duration_max - gSkill.duration_min),
					target: target.name,
					request_id: data.request_id,
				};
				player.to_resend = "u+cid";
				resolve = { response: "data", place: data.name, success: false, in_progress: true };
			} else if (data.name == "fishing" || data.name == "mining") {
				var direction = 0;
				var the_zone = null;
				consume_mp(player, gSkill.mp);
				(G.maps[player.map].zones || []).forEach(function (zone) {
					if (zone.type != data.name || the_zone) {
						return;
					}
					[
						[0, -24, 3],
						[-24, 0, 1],
						[24, 0, 2],
						[0, 24, 0],
					].forEach(function (m) {
						if (is_point_inside([player.x + m[0], player.y + m[1]], zone.polygon)) {
							the_zone = zone;
							direction = m[2];
						}
					});
				});
				if (!the_zone || player.moving) {
					xy_emit(player, "ui", {
						type: data.name + "_fail",
						name: player.name,
						cevent: true,
						request_id: data.request_id,
						reason: (!the_zone && "location") || "moving",
					});
					reject = { response: "data", place: data.name };
				} else {
					xy_emit(player, "ui", { type: data.name + "_start", name: player.name, direction: direction });
					player.c[data.name] = {
						ms: gSkill.duration_min + Math.random() * (gSkill.duration_max - gSkill.duration_min),
						drop: the_zone.drop,
						request_id: data.request_id,
					};
				}
				resolve = { response: "data", place: data.name, success: false, in_progress: true };
				player.to_resend = "u+cid";
			} else if (data.name == "light") {
				consume_mp(player, gSkill.mp);
				xy_emit(player, "light", { name: player.name });
				player.to_resend = "u+cid";
			} else if (data.name == "charge") {
				player.s.charging = { ms: gSkill.duration };
				player.to_resend = "u+cid";
			} else if (data.name == "dash") {
				consume_mp(player, gSkill.mp);
				var x = parseFloat(data.x) || 0;
				var y = parseFloat(data.y) || 0;
				var point = true;
				if (point_distance(player.x, player.y, x, y) > 50) {
					point = false;
					player.socket.emit("game_response", "dash_failed");
					reject = { response: "data", place: data.name };
				}
				if (point) {
					var spot = safe_xy_nearby(player.map, x, y);
					if (!spot) {
						spot = safe_xy_nearby(player.map, player.x + (x - player.x) * 0.8, player.y + (y - player.y) * 0.8);
					}
					if (!spot) {
						spot = safe_xy_nearby(player.map, player.x + (x - player.x) * 0.6, player.y + (y - player.y) * 0.6);
					}
					if (!spot || point_distance(player.x, player.y, spot.x, spot.y) < 10) {
						point = false;
						player.socket.emit("game_response", "dash_failed");
						reject = { response: "data", place: data.name };
					}
					if (point) {
						//console.log([player.x,player.y,spot.x,spot.y]);
						player.s.dash = { ms: 1000 };
						player.speed = 500;
						player.going_x = spot.x;
						player.going_y = spot.y;
						start_moving_element(player);
						player.to_resend = "u+cid";
						player.socket.emit("eval", { code: "ui_move(" + spot.x + "," + spot.y + ")" });
					}
				}
			} else if (data.name == "cleansing_light") {
				if (
					!target ||
					target == player ||
					target.npc ||
					target.rip ||
					target.in != player.in ||
					!is_same(player, target, 3)
				)
					return fail_response("non_friendly_target", data.name);
				var cleansed = [];
				for (var condition in target.s) {
					if (G.conditions[condition] && G.conditions[condition].cleansable) cleansed.push(condition);
				}
				cleansed.forEach(function (condition) {
					delete target.s[condition];
				});
				consume_mp(player, gSkill.mp, target);
				resend(target, "u+cid");
				resend(player, "u+cid");
				xy_emit(player, "ui", { type: data.name, from: player.name, targets: [target.name] });
				add_pdps(player, target, cleansed.length * 500);
				resolve.cleansed = cleansed;
			} else if (data.name == "guardians_oath") {
				if (
					!target ||
					target == player ||
					target.npc ||
					target.rip ||
					target.in != player.in ||
					!is_same(player, target, 3)
				)
					return fail_response("non_friendly_target", data.name);
				if (active_guardians_oath_target(player))
					return fail_response("skill_cant_use", data.name, { reason: "outgoing_oath" });
				if (guardians_oath_source(target))
					return fail_response("skill_cant_use", data.name, { reason: "incoming_oath" });
				consume_mp(player, gSkill.mp, target);
				add_condition(target, gSkill.condition, { duration: gSkill.duration, from: player });
				resend(target, "u+cid");
				resend(player, "u+cid");
				xy_emit(player, "ui", { type: data.name, from: player.name, targets: [target.name] });
				add_pdps(player, target, 2000);
				resolve.target = target.name;
			} else if (data.name == "beacon_of_resolve") {
				var affected = [];
				consume_mp(player, gSkill.mp);
				for (var id in instances[player.in].players) {
					var beacon_target = instances[player.in].players[id];
					if (
						!beacon_target ||
						beacon_target.npc ||
						beacon_target.rip ||
						!is_same(player, beacon_target, 3) ||
						distance(player, beacon_target) > gSkill.range
					)
						continue;
					add_condition(beacon_target, gSkill.condition, { duration: gSkill.duration, from: player });
					resend(beacon_target, "u+cid");
					if (beacon_target != player) add_pdps(player, beacon_target, 1000);
					affected.push(beacon_target.name);
				}
				xy_emit(player, "ui", { type: data.name, from: player.name, targets: affected });
				resolve.affected = affected;
			} else if (data.name == "paladin_aura") {
				var requested_aura = select_paladin_aura_state(player, data.id || data.state);
				player.to_resend = "u+cid";
				resolve.aura = requested_aura;
			} else if (data.name == "hardshell" || data.name == "power" || data.name == "xpower" || data.name == "shelter") {
				consume_mp(player, gSkill.mp, mode.implicit_targets && player);
				player.s[gSkill.condition] = {
					ms: gSkill.duration || G.conditions[gSkill.condition].duration,
				};
				player.to_resend = "u+cid";
			} else if (data.name == "mshield" || data.name == "aether_shield") {
				toggle_paladin_shield(player, data.name);
				player.to_resend = "u+cid";
			} else if (
				data.name == "mcourage" ||
				data.name == "mfrenzy" ||
				data.name == "massproduction" ||
				data.name == "massproductionpp" ||
				data.name == "massexchange" ||
				data.name == "massexchangepp"
			) {
				consume_mp(player, gSkill.mp, mode.implicit_targets && player);
				player.s[gSkill.condition] = { ms: G.conditions[gSkill.condition].duration };
				xy_emit(player, "ui", { type: data.name, name: player.name });
				player.to_resend = "u+cid";
			} else if (data.name == "throw") {
				if (target.s.invincible) {
					return fail_response("target_invincible", data.name);
				}
				var item = player.items[data.num];
				if (!item) {
					return fail_response("skill_no_item", data.name);
				} else if (item.name == "placeholder") {
					return fail_response("item_placeholder", data.name);
				} else if (item.l) {
					return fail_response("item_locked", data.name);
				} else if (item.b) {
					return fail_response("item_blocked", data.name);
				}
				var prop = calculate_item_properties(item);
				var negative = in_arr(item.name, G.skills.throw.negative);
				for (const p of G.skills.throw.nprop) {
					if (prop[p]) {
						negative = true;
						break;
					}
				}
				if (negative && target.is_player && !is_in_pvp(player)) {
					return fail_response("not_in_pvp", data.name);
				}
				consume_one(player, data.num);
				var damage = 0;
				if (item.name == "essenceoffire") {
					add_condition(target, "eburn", { from: player });
				} else if (item.name == "essenceoflife") {
					add_condition(target, "eheal", { from: player });
				} else if (prop.attack) {
					damage = round(Math.random() * prop.attack * 15);
				} else if (prop.armor) {
					damage = round(Math.random() * prop.armor * 24);
				}
				if (damage) {
					if (target["1hp"]) {
						damage = 1;
					}
					target.hp = max(1, target.hp - damage);
					disappearing_text({}, target, "-" + damage, { color: "red", xy: 1 });
				}
				consume_mp(player, gSkill.mp, target);
				xy_emit(player, "ui", { type: "throw", from: player.name, to: target.id, item: item.name });
				player.to_resend = "u+cid+reopen";
				if (target.is_player) {
					resend(target, "u+cid");
				} else {
					target.u = true;
					target.cid++;
				}
			} else if (data.name == "phaseout") {
				consume_mp(player, gSkill.mp, mode.implicit_targets && player);
				player.s.phasedout = { ms: G.conditions.phasedout.duration };
			} else if (data.name == "pcoat") {
				consume_mp(player, gSkill.mp, mode.implicit_targets && player);
				player.s.poisonous = { ms: G.conditions.poisonous.duration };
			} else if (data.name == "curse") {
				//#TODO: last_curse variable + check for multiple curses
				var attack = commence_attack(player, target, "curse");
				if (!attack.failed) {
					resolve = attack;
					add_pdps(player, null, player.attack / 2);
				} else {
					reject = attack;
					cool = false;
				}
			} else if (data.name == "entangle" || data.name == "tangle") {
				if (target.s.invincible) {
					return fail_response("target_invincible", data.name);
				}
				add_condition(target, "tangled", { ms: G.skills.entangle.duration });
				target.abs = true;
				target.moving = false;
				xy_emit(player, "ui", { type: "entangle", from: player.name, to: target.id });
				consume_mp(player, gSkill.mp, target);
				add_pdps(player, target, 4000);
				if (target.is_monster) {
					target.u = true;
					target.cid++;
					ccms(target);
				} else {
					resend(target, "u+cid");
				}
			} else if (data.name == "4fingers") {
				if (target.s.invincible) {
					return fail_response("target_invincible", data.name);
				}
				if (!is_in_pvp(player) && !is_same(player, target, 1)) {
					return fail_response("non_friendly_target", data.name);
				}
				add_condition(target, "fingered", { ms: gSkill.duration });
				add_condition(target, "stunned", { duration: gSkill.duration - 2000 });
				xy_emit(player, "ui", { type: "4fingers", from: player.name, to: target.name });
				consume_mp(player, gSkill.mp, target);
				add_pdps(player, target, 1000);
				resend(target, "u+cid");
				player.to_resend = "u+cid";
			} else if (data.name == "revive") {
				if (!target.rip) {
					return fail_response("target_alive", data.name);
				}

				consume_mp(player, gSkill.mp, target);
				if (target.hp != target.max_hp) {
					reject = { response: "data", place: data.name, reason: "hp" };
					player.socket.emit("game_response", { response: "revive_failed", id: data.id });
				} else {
					if (target.party == player.party) {
						add_pdps(player, target, target.pdps / 5);
					}
					target.c.revival = { ms: 8000, f: player.name };
					resend(target, "u+cid");
				}
			} else if (data.name == "cburst") {
				var targeted = {};
				var attack = null;
				var c_resolve = null;
				consume_mp(player, gSkill.mp);
				player.first_burst = true;
				player.halt = true;
				if (is_array(data.targets)) {
					// Only look at the first 16 targets in the array if more are provided
					for (const t of data.targets.slice(0, 16)) {
						const id = t[0];

						// Prevent attacking the same entity twice
						if (targeted[id]) {
							continue;
						}
						targeted[id] = true;

						const mp = max(0, parseInt(t[1]) || 0);
						if (mp <= 0) {
							continue;
						}
						let target = instances[player.in].monsters[id];
						if (!target) {
							target = instances[player.in].players[id];
						}
						if (!target || is_invinc(target) || target.name == player.name) {
							continue;
						}
						if (isTargetTooFar(target)) {
							continue;
						}
						player.next_mp = mp;
						attack = commence_attack(player, target, "cburst");
						if (!attack || !attack.projectile) {
							continue;
						}
						if (!c_resolve) {
							c_resolve = attack;
							attack.pids = [attack.pid];
							attack.targets = [attack.target];
						} else {
							c_resolve.pids.push(attack.pid);
							c_resolve.targets.push(attack.target);
						}
					}
				}
				player.halt = false;
				player.to_resend = "u+cid";
				if (!c_resolve) {
					reject = { failed: true, place: data.name, reason: "no_target" };
					disappearing_text(player.socket, player, localization.message("server.floating.no_hits", {}));
				} else {
					resolve = c_resolve;
				}
			} else if (data.name == "partyheal") {
				var targets = [player];
				var attack = null;
				var hits = 0;
				if (parties[player.party]) {
					targets = [];
					parties[player.party].forEach(function (name) {
						var current = players[name_to_id[name]];
						targets.push(current);
					});
				}
				targets.forEach(function (target) {
					attack = commence_attack(player, target, "partyheal");
					if (!attack.failed) {
						hits = true;
					}
				});
				if (!hits) {
					reject = attack;
				}
			} else if (data.name == "darkblessing" || data.name == "warcry") {
				consume_mp(player, gSkill.mp);
				for (var id in instances[player.in].players) {
					var target = instances[player.in].players[id];
					if (
						!target.npc &&
						distance(player, target, true) < gSkill.range &&
						(!(G.maps[player.map].pvp || is_pvp) || is_same(player, target, 1))
					) {
						target.s[gSkill.condition] = { ms: gSkill.duration, f: player.name };
						resend(target, "u+cid");
						add_pdps(player, target, 500);
					}
				}
				xy_emit(player, "ui", { type: data.name });
			} else if (data.name == "3shot" || data.name == "5shot" || data.name == "fanofknives") {
				player.halt = true;
				const targeted = new Set();
				let c_resolve = null;
				let costTarget = null;
				const targetCap = gSkill.max_targets || (data.name === "5shot" ? 5 : 3);
				try {
					if (is_array(data.ids)) {
						// Cap hostile input before resolving any submitted entity ids.
						for (const submittedId of data.ids.slice(0, targetCap)) {
							const id = String(submittedId);
							if (targeted.has(id)) {
								continue;
							}
							targeted.add(id);

							target = instances[player.in].monsters[id];
							if (!target) {
								target = instances[player.in].players[id];
							}

							if (
								!target ||
								target.dead ||
								target.rip ||
								is_invinc(target) ||
								is_invis(target) ||
								target.name == player.name
							) {
								continue;
							}
							if (isTargetTooFar(target)) {
								continue;
							}
							const attack = commence_attack(player, target, data.name);
							if (!attack || !attack.projectile) {
								continue;
							}
							if (!costTarget) {
								costTarget = target;
							}
							if (!c_resolve) {
								c_resolve = attack;
								attack.pids = [attack.pid];
								attack.targets = [attack.target];
							} else {
								c_resolve.pids.push(attack.pid);
								c_resolve.targets.push(attack.target);
							}
						}
					}
				} finally {
					player.halt = false;
				}
				player.to_resend = "u+cid";
				consume_mp(player, gSkill.mp, costTarget);
				if (data.name == "fanofknives") {
					xy_emit(player, "ui", {
						type: "fanofknives",
						name: player.name,
						ids: (c_resolve && c_resolve.targets) || [],
					});
				}
				if (!c_resolve) {
					reject = { failed: true, place: data.name, reason: "no_target" };
					disappearing_text(player.socket, player, localization.message("server.floating.no_hits", {}));
				} else {
					resolve = c_resolve;
				}
			} else if (data.name == "track") {
				var list = [];
				for (var id in instances[player.in].players) {
					if (id == player.name) {
						continue;
					}
					var target = instances[player.in].players[id];
					var current = { sound: "wmp" };
					if (target.npc) {
						continue;
					}
					if (is_invis(target)) {
						current.invis = true;
					}
					if (target.type == "rogue" || target.type == "ranger") {
						current.sound = "rr";
					} else if (target.type == "priest" || target.type == "mage") {
						current.sound = "pm";
					}
					current.dist = distance(player, target);
					if (current.dist < G.skills.track.range) {
						list.push(current);
					}
				}
				list.sort(function (a, b) {
					return a.dist - b.dist;
				});
				consume_mp(player, gSkill.mp);
				xy_emit(player, "ui", { type: "track", name: player.name });
				socket.emit("track", list);
				player.to_resend = "u+cid";
			} else if (data.name == "agitate") {
				var ids = [];
				for (var id in instances[player.in].monsters) {
					var target = instances[player.in].monsters[id];
					if (target.target == player.name) {
						ids.push(id);
						continue;
					} // why did the missing continue cause a disengage I have no idea [25/03/23]
					if (target.target && !(get_player(target.target) && is_same(player, get_player(target.target), 1))) {
						continue;
					}
					var dist = distance(player, target);
					if (dist < G.skills.agitate.range) {
						if (target.target) {
							stop_pursuit(target, { redirect: true, cause: "agitate redirect" });
						}
						target.cid += 1;
						target.u = true;
						target.last.attacked = new Date();
						target_player(target, player);
						ids.push(id);
					}
				}
				consume_mp(player, gSkill.mp, target);
				xy_emit(player, "ui", { type: "agitate", name: player.name, ids: ids });
				player.to_resend = "u+cid";
				add_pdps(player, null, 1000);
			} else if (data.name == "absorb") {
				var ids = [];
				if (is_same(player, target, 1)) {
					consume_mp(player, gSkill.mp, target);
				} else {
					if (player.mp < gSkill.mp * 6 || player.level < 75) {
						return socket.emit("game_response", { response: "non_friendly_target", place: data.name, failed: true });
					}
					consume_mp(player, gSkill.mp * 6, target);
					if (Math.random() < 0.95) {
						consume_skill(player, data.name);
						resend(player, "u+cid");
						return socket.emit("game_response", { response: "non_friendly_target", place: data.name, failed: true });
					}
				}
				for (var id in instances[player.in].monsters) {
					var monster = instances[player.in].monsters[id];
					if (monster.target == target.name) {
						stop_pursuit(monster, { redirect: true, cause: "absorb redirect" });
						monster.cid += 1;
						monster.u = true;
						target_player(monster, player);
						ids.push(id);
					}
				}
				xy_emit(player, "ui", { type: "absorb", name: player.name, from: data.id, ids: ids });
				player.to_resend = "u+cid";
				add_pdps(player, target, 1000);
			} else if (data.name == "intervene") {
				// Up to 3 monsters attacking a friendly player turn on the Paladin, the highest Attack first, and the friend is Warded.
				if (target.name == player.name) return fail_response("no_target", data.name);
				if (target.npc || target.rip || !is_same(player, target, 1))
					return fail_response("non_friendly_target", data.name, { id: target.id });
				var attackers = [];
				for (var id in instances[player.in].monsters) {
					var monster = instances[player.in].monsters[id];
					var victim = paladin_victim(monster);
					if (victim && victim.name == target.name && paladin_can_take(player, monster)) attackers.push(monster);
				}
				attackers.sort(function (a, b) {
					return (b.attack || 0) - (a.attack || 0);
				});
				var ids = [];
				attackers.slice(0, gSkill.targets).forEach(function (monster) {
					paladin_take(player, monster, data.name);
					ids.push(monster.id);
				});
				consume_mp(player, gSkill.mp, target);
				add_condition(target, gSkill.condition, { duration: gSkill.duration, from: player });
				resend(target, "u+cid");
				xy_emit(player, "ui", { type: "intervene", name: player.name, to: target.name, ids: ids });
				player.to_resend = "u+cid";
				add_pdps(player, target, 1000);
				resolve = { response: "data", place: data.name, success: true, target: target.name, ids: ids };
			} else if (data.name == "command") {
				// One monster that is idle, already on the Paladin, or attacking a friendly player turns and rushes in.
				if (!paladin_can_take(player, target)) return fail_response("invalid_target", data.name, { id: target.id });
				paladin_take(player, target, data.name);
				consume_mp(player, gSkill.mp, target);
				xy_emit(player, "ui", { type: "command", name: player.name, ids: [target.id] });
				player.to_resend = "u+cid";
				add_pdps(player, target, 1000);
				resolve = { response: "data", place: data.name, success: true, ids: [target.id] };
			} else if (data.name == "pull") {
				// Every monster nearby that is attacking a friendly player turns and rushes in; idle ones stay where they are.
				var ids = [];
				for (var id in instances[player.in].monsters) {
					var monster = instances[player.in].monsters[id];
					var victim = paladin_victim(monster);
					if (!victim || victim.name == player.name || distance(player, monster) >= gSkill.range) continue;
					if (!paladin_can_take(player, monster)) continue;
					paladin_take(player, monster, data.name);
					ids.push(monster.id);
				}
				consume_mp(player, gSkill.mp);
				xy_emit(player, "ui", { type: "pull", name: player.name, ids: ids });
				player.to_resend = "u+cid";
				add_pdps(player, null, 1000);
				resolve = { response: "data", place: data.name, success: true, ids: ids };
			} else if (data.name == "stomp") {
				var ids = [];
				var reftarget = null;
				for (var id in instances[player.in].monsters) {
					var target = instances[player.in].monsters[id];
					var dist = distance(player, target);
					if (dist < G.skills.stomp.range) {
						if (target.immune) {
							player.hitchhikers.push(["game_response", { response: "skill_immune", skill: data.name }]);
							player.to_resend = "nc";
							disappearing_text(target.socket, target, localization.message("server.floating.immune", {}), {
								xy: 1,
								color: "evade",
								nv: 1,
								from: player.id,
							});
						} else if (add_condition(target, "stunned", { duration: G.skills.stomp.duration })) {
							ids.push(id);
							add_pdps(player, target, 500);
						}
					}
				}
				if (is_in_pvp(player, 1)) {
					for (var id in instances[player.in].players) {
						var target = instances[player.in].players[id];
						var dist = distance(player, target);
						if (dist < G.skills.stomp.range && !target.npc && !is_same(player, target, 1) && !target.s.invincible) {
							if (add_condition(target, "stunned", { duration: G.skills.stomp.duration })) {
								reftarget = target;
								resend(target, "u+cid");
								ids.push(id);
								add_pdps(player, target, 5000);
							}
						}
					}
				}
				consume_mp(player, gSkill.mp, reftarget);
				xy_emit(player, "ui", { type: "stomp", name: player.name, ids: ids });
				player.to_resend = "u+cid";
				resolve = { response: "data", place: data.name, success: true, ids: ids };
			} else if (data.name == "scare") {
				var ids = [];
				consume_mp(player, gSkill.mp);
				for (var id in instances[player.in].monsters) {
					var target = instances[player.in].monsters[id];
					if (target.target == player.name) {
						if (target.immune) {
							player.hitchhikers.push(["game_response", { response: "skill_immune", skill: "scare" }]);
							player.to_resend = "nc";
							disappearing_text(target.socket, target, localization.message("server.floating.immune", {}), {
								xy: 1,
								color: "evade",
								nv: 1,
								from: player.id,
							});
						} else {
							stop_pursuit(target, { force: true, cause: "scare" });
							target.abs = true;
							target.moving = false;
							ids.push(id);
						}
					}
				}
				xy_emit(player, "ui", { type: "scare", name: player.name, ids: ids });
				player.to_resend = "u+cid";
			} else if (data.name == "huntersmark") {
				if (target.is_player && !is_in_pvp(player) && !is_same(player, target, 1)) {
					return fail_response("skill_cant_pve", data.name);
				}
				consume_mp(player, gSkill.mp, target);
				add_condition(target, "marked");
				if (target.is_player) {
					resend(target, "u+cid");
				} else {
					target.cid++;
					target.u = true;
				}
				xy_emit(player, "ui", { type: "huntersmark", name: player.name, id: target.id });
				player.to_resend = "u+cid";
			} else if (data.name == "charm") {
				consume_mp(player, gSkill.mp, target);
				if (Math.random() > player.a.charm.attr0 / 100) {
					socket.emit("game_response", "charm_failed");
					xy_emit(player, "ui", { type: "charm", name: player.name, id: target.id, fail: true });
				} else {
					target.cid++;
					target.u = true;
					target.s.charmed = { ms: G.conditions.charmed.duration };
					xy_emit(player, "ui", { type: "charm", name: player.name, id: target.id });
				}
				player.to_resend = "u+cid";
			} else if (data.name == "cleave" || data.name == "shadowstrike") {
				player.to_resend = "u+cid";
				player.halt = true;
				var ids = [];
				var reftarget = null;
				var c_resolve = null;
				for (var id in instances[player.in].monsters) {
					var target = instances[player.in].monsters[id];
					var dist = distance(player, target);
					if (dist < gSkill.range) {
						attack = commence_attack(player, target, data.name);
						if (!attack || !attack.projectile) {
							continue;
						}
						ids.push(id);
						if (!c_resolve) {
							c_resolve = attack;
							attack.pids = [attack.pid];
							attack.targets = [attack.target];
						} else {
							c_resolve.pids.push(attack.pid);
							c_resolve.targets.push(attack.target);
						}
					}
				}
				if (is_in_pvp(player, 1)) {
					for (var id in instances[player.in].players) {
						var target = instances[player.in].players[id];
						var dist = distance(player, target);
						if (dist < gSkill.range && !target.npc && !is_same(player, target, 1)) {
							attack = commence_attack(player, target, data.name);
							if (!attack || !attack.projectile) {
								continue;
							}
							ids.push(id);
							if (!c_resolve) {
								reftarget = target;
								c_resolve = attack;
								attack.pids = [attack.pid];
								attack.targets = [attack.target];
							} else {
								c_resolve.pids.push(attack.pid);
								c_resolve.targets.push(attack.target);
							}
						}
					}
				}
				consume_mp(player, gSkill.mp, reftarget);
				xy_emit(player, "ui", { type: data.name, name: player.name, ids: ids });
				player.halt = false;
				if (c_resolve) {
					resolve = c_resolve;
				}
			} else if (data.name == "magiport") {
				if (!generated_magiport_allowed(player, target)) return fail_response("cant_enter");
				consume_mp(player, gSkill.mp, target);
				if (!is_pvp && mode.pve_safe_magiports) {
					if (!magiportations[player.name]) {
						magiportations[player.name] = {};
					}
					magiportations[player.name][target.name] = true;
					target.socket.emit("magiport", { name: player.name });
					player.socket.emit("game_response", { response: "magiport_sent", id: data.id });
					xy_emit(player, "ui", { type: "magiport", name: player.name });
				} else {
					if (is_same(player, target, 1) || !target.slots.helmet) {
						ported = magiport_someone(target, player);
					}
					if (!ported) {
						player.socket.emit("game_response", { response: "magiport_failed", id: data.id });
					}
				}
				player.to_resend = "u+cid";
			} else if (data.name == "blink") {
				var x = parseFloat(data.x) || 0;
				var y = parseFloat(data.y) || 0;
				var spot = safe_xy_nearby(player.map, x, y);
				if (!spot) {
					return fail_response("blink_failed", data.name);
				}
				player.s.blink = { ms: 200 };
				player.s.blink.in = player.in;
				player.s.blink.map = player.map;
				player.s.blink.x = spot.x;
				player.s.blink.y = spot.y;
				player.s.blink.d = 0;
				if (in_arr(data.direction, [1, 2, 3])) {
					player.s.blink.d = data.direction;
				}
				if (player.role != "gm") {
					consume_mp(player, gSkill.mp, mode.implicit_targets && player);
				}
				// xy_emit(player,"ui",{type:"blinking",name:player.name});
				resend(player, "u+cid");
				// #TODO: Appear animation for non-self's [21/05/18]
			} else if (data.name == "warp") {
				var x = parseFloat(data.x) || 0;
				var y = parseFloat(data.y) || 0;
				var ins = data.in || "main";
				var instance = instances[ins];
				if (!instance) {
					return fail_response("blink_failed", data.name);
				}
				if (instance.mount != instances[player.in].mount) {
					return fail_response("cant_in_bank", data.name);
				}
				var spot = safe_xy_nearby(instance.name, x, y);
				if (!spot) {
					return fail_response("blink_failed", data.name);
				}
				player.s.blink = { ms: 200 };
				player.s.blink.in = ins;
				player.s.blink.map = instance.name;
				player.s.blink.x = spot.x;
				player.s.blink.y = spot.y;
				player.s.blink.d = 0;
				if (in_arr(data.direction, [1, 2, 3])) {
					player.s.blink.d = data.direction;
				}
				if (player.role != "gm") {
					consume_mp(player, gSkill.mp, mode.implicit_targets && player);
				}
				// xy_emit(player,"ui",{type:"blinking",name:player.name});
				player.to_resend = "u+cid";
				// #TODO: Appear animation for non-self's [21/05/18]
			} else if (data.name == "mluck") {
				consume_mp(player, gSkill.mp, target);
				if (
					!target.s[gSkill.condition] ||
					!target.s[gSkill.condition].strong ||
					target.s[gSkill.condition].f == player.name
				) {
					target.s[gSkill.condition] = { ms: G.conditions.mluck.duration, f: player.name };
				}
				if (target.owner == player.owner) {
					target.s[gSkill.condition].strong = true;
				}
				xy_emit(player, "ui", { type: "mluck", from: player.name, to: target.name });
				resend(target, "u+cid");
				resend(player, "u+cid");
			} else if (data.name == "rspeed") {
				consume_mp(player, gSkill.mp, target);
				target.s[gSkill.condition] = { ms: G.conditions.rspeed.duration, f: player.name };
				xy_emit(player, "ui", { type: "rspeed", from: player.name, to: target.name });
				resend(target, "u+cid");
				resend(player, "u+cid");
				if (player.party == target.party && player != target) {
					add_pdps(player, target, 2000);
				}
			} else if (data.name == "reflection") {
				consume_mp(player, gSkill.mp, target);
				target.s[gSkill.condition] = { ms: G.conditions.reflection.duration, f: player.name };
				xy_emit(player, "ui", { type: "reflection", from: player.name, to: target.name });
				resend(target, "u+cid");
				resend(player, "u+cid");
				if (player.party == target.party && player != target) {
					add_pdps(player, target, 4000);
				}
			} else if (data.name == "energize") {
				if (!player.mp) {
					return socket.emit("game_response", { response: "no_mp", place: data.name, failed: true });
				}
				var mp = parseInt(data.mp) || 10000;
				mp = max(1, min(player.mp, mp));
				if (mp > target.max_mp - target.mp) {
					mp = target.max_mp - target.mp;
				}
				target.mp += mp;
				player.mp -= mp;
				if (player.party == target.party && player != target) {
					add_pdps(player, target, mp * 2);
				}
				disappearing_text(player.socket, player, "-" + mp, { color: "mana", xy: 1 });
				disappearing_text(target.socket, target, "+" + mp, { color: "mana", xy: 1 });
				target.s[gSkill.condition] = { ms: G.conditions[gSkill.condition].duration };
				xy_emit(player, "ui", { type: "energize", from: player.name, to: target.name });
				resend(target, "u+cid");
				resend(player, "u+cid");
			} else if (data.name == "alchemy") {
				var rate = 0.8;
				if (player.level >= 100) {
					rate = 1.12;
				} else if (player.level >= 90) {
					rate = 1.1;
				} else if (player.level >= 80) {
					rate = 1.06;
				} else if (player.level >= 70) {
					rate = 1;
				} else if (player.level >= 60) {
					rate = 0.92;
				} else if (player.level >= 50) {
					rate = 0.86;
				}
				consume_mp(player, gSkill.mp);
				xy_emit(player, "ui", { type: "alchemy", name: player.name });
				var gold = 0;
				for (var i = 0; i < player.isize; i++) {
					if (!player.items[i] || player.items[i].l) {
						continue;
					}
					gold = calculate_item_value(player.items[i]);
					consume_one(player, i);
					break;
				}
				player.gold += gold * rate;
				resend(player, "reopen");
				socket.emit("game_response", { response: "gold_received", gold: gold * rate });
			} else if (data.name == "temporalsurge") {
				consume_mp(player, gSkill.mp);
				var count = 0;
				var times = [];
				for (var i = 0; i < monster_respawns.length; i++) {
					if (distance(monster_respawns[i][0], player) < 160) {
						monster_respawns[i][1] *= 0.85;
						monster_respawns[i][1] -= 1000;
						times.push(monster_respawns[i][1]);
						xy_emit(
							{ map: player.map, in: player.in, x: monster_respawns[i][0].x, y: monster_respawns[i][0].y },
							"eval",
							"assassin_smoke(" + monster_respawns[i][0].x + "," + monster_respawns[i][0].y + ",'icecrack');",
						);
						count++;
					}
				}
				if (!count) {
					socket.emit("game_response", "temporalsurge_none");
				} else {
					socket.emit("game_response", { response: "temporalsurge", count: count, times: times });
				}
			}

			if (cool) {
				consume_skill(player, data.name);
			}
			if (player.to_resend) {
				resend(player, player.to_resend);
			}
			if (reject) {
				if (!reject.response) {
					reject.response = "data";
				}
				socket.emit("game_response", reject);
			} else if (resolve) {
				socket.emit("game_response", resolve);
			}
		});
		socket.on("click", function (data) {
			// You'll be missed 'click' method, the 'click' method was the first method on this server, it was used as an attack method up until [17/06/18] - at this date, there were 3 simple conditions left which checked for data.button=="right" - the game matured so that all interactions were handled client-side rather than processed server-side
			socket.emit("game_log", localization.message("server.game_log.click_method_is_deprecated", {}));
		});
		socket.on("attack", function (data) {
			return socket.fs.skill({ name: "attack", id: data.id });
		});
		socket.on("heal", function (data) {
			return socket.fs.skill({ name: "heal", id: data.id });
		});
		socket.on("interaction", function (data) {
			var player = players[socket.id];
			var request_id = data && data.request_id;
			function interaction_failure(reason) {
				if (request_id) return fail_response(reason, "interaction", { request_id: request_id, interaction: data.type });
				return socket.emit("game_response", reason);
			}
			function interaction_completion(name, extra) {
				if (request_id)
					success_response(
						"data",
						"interaction",
						Object.assign({ request_id: request_id, interaction: name }, extra || {}),
					);
			}
			if (!player) {
				if (request_id) interaction_failure("invalid");
				return;
			}
			if (data.type === "cave") {
				void cave_interaction(player, data)
					.then((result) =>
						socket.emit(
							"game_response",
							Object.assign(
								{ response: "data", place: "interaction", interaction: "cave", request_id, success: true },
								result,
							),
						),
					)
					.catch((error) =>
						socket.emit("game_response", {
							response: "data",
							place: "interaction",
							interaction: "cave",
							request_id,
							failed: true,
							reason: error.message,
						}),
					);
				return;
			}
			if (data.type === "cavalry") return cavalry_interaction(player, data, socket);
			if (data.type === "witchcipher" || data.type === "knock") {
				var interaction = data.type;
				Promise.resolve()
					.then(() =>
						interaction === "knock" ? trick_or_treat_knock(player, data) : witch_cipher_interaction(player, data),
					)
					.then((result) =>
						socket.emit(
							"game_response",
							Object.assign({ response: "data", place: "interaction", interaction, request_id }, result),
						),
					)
					.catch((error) => {
						log_trace(interaction, error);
						socket.emit("game_response", {
							response: "data",
							place: "interaction",
							interaction,
							request_id,
							failed: true,
							reason: "invalid",
						});
					});
				return;
			}
			if (data.type == "merrit_info") {
				market_patron_info(player);
				return;
			}
			if (data.type == "citizen_route") {
				var destinations = ["transporter", "locksmith", "scrollsmith"];
				var rook = citizen_npc_in_instance(player.in, "citizen17");
				var destination = citizen_map_position("desertland", data.destination);
				if (
					player.map != "desertland" ||
					!rook ||
					rook.in != player.in ||
					distance(player, rook) > 160 ||
					!destinations.includes(data.destination) ||
					!destination
				) {
					return socket.emit("game_response", "distance");
				}
				if (player.last.citizen_route && mssince(player.last.citizen_route) < 10000) {
					return socket.emit("game_log", localization.message("server.game_log.rook_is_still_reading_the_sands", {}));
				}
				player.last.citizen_route = new Date();
				player.socket.emit("citizen", {
					type: "route_marks",
					destination: data.destination,
					from: [rook.x, rook.y],
					to: [destination.x, destination.y],
				});
				player.socket.emit(
					"game_log",
					localization.message("server.game_log.rook_marks_the_first_steps_toward", {
						G: String(G.npcs[data.destination].name),
					}),
				);
				if (!rook.citizen_wayfinder && !rook.moving) {
					var dx = destination.x - rook.x;
					var dy = destination.y - rook.y;
					var length = Math.sqrt(dx * dx + dy * dy) || 1;
					rook.citizen_wayfinder = { home: [rook.x, rook.y], phase: "out" };
					if (!citizen_move_to(rook, rook.x + (dx / length) * 24, rook.y + (dy / length) * 24)) {
						delete rook.citizen_wayfinder;
					}
				}
				interaction_completion("citizen_route", { destination: data.destination });
			} else if (data.type == "newyear_tree") {
				var x = "";
				if (
					!G.maps[player.map].ref ||
					!G.maps[player.map].ref[data.type] ||
					distance(G.maps[player.map].ref[data.type], player, true) > 300
				) {
					if (request_id) return interaction_failure("distance");
					return socket.emit("game_response", "distance");
				}
				var received_token = false;
				if (!player.s.holidayspirit && player.esize) {
					add_item(player, "funtoken");
					received_token = true;
					x = "+reopen";
				}
				add_condition(player, "holidayspirit");
				resend(player, "u+cid" + x);
				interaction_completion("newyear_tree", { received_token: received_token });
			} else if (["redorb", "blueorb", "greenorb", "yelloworb"].includes(data.type)) {
				if (
					!G.maps[player.map].ref ||
					!G.maps[player.map].ref[data.type] ||
					distance(G.maps[player.map].ref[data.type], player, true) > 40
				) {
					return socket.emit("game_response", "distance");
				}
				["redorb", "blueorb", "greenorb", "yelloworb"].forEach(function (s) {
					delete player.s[s];
				});
				add_condition(player, data.type);
				resend(player, "u+cid");
			} else if (data == "the_lever" || data.type == "the_lever") {
				if (player.map != "resort_e") {
					if (request_id) return interaction_failure("distance");
					return socket.emit("game_response", "distance");
				}
				player.s.magiport = { ms: 300 };
				player.s.magiport.x = player.x;
				player.s.magiport.y = player.y;
				player.s.magiport.f = player.name;
				player.s.magiport.in = "resort";
				player.s.magiport.map = "resort";
				resend(player, "u+cid");
				interaction_completion("the_lever", { in_progress: true, destination: "resort" });
			} else if (data.type == "dailytask") {
				if (!G.maps.main.ref.dailytask || distance(G.maps.main.ref.dailytask, player, true) > 150) {
					return socket.emit("game_response", "distance");
				}
				player.p.monsterhunt = { ms: 60 * 60 * 1000, m: "goo" };
				socket.emit("game_response", { response: "monsterhunt", monster: "goo" });
			} else if (data.key && player.konami) {
				if (data.key == "B" && player.konami.length < 20) {
					player.konami.push(data.key[0]);
				} else if (data.key == "A") {
					if (player.konami.join("") == "uuddlrlrB") {
						player.tskin = "konami";
						resend(player, "u+cid");
						if (!player.p.target_lock || !G.monsters[player.p.target_lock] || hsince(player.p.dt.last_tl) > 15 * 24) {
							var monsters = [];
							for (var name in G.monsters) {
								if (!G.monsters[name].special && !G.monsters[name].stationary && G.monsters[name].c) {
									monsters.push(name);
								}
							}
							player.p.target_lock = random_one(monsters);
							player.p.dt.last_tl = new Date();
						}
						socket.emit("game_response", { response: "target_lock", monster: player.p.target_lock });
					} else {
						player.konami = [];
					}
				}
			}
		});
		socket.on("mreport", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			var a = 0;
			var b = 0;
			a = parseFloat(data.x) || 0;
			b = parseFloat(data.y) || 0;
			// console.log(JSON.stringify(data));
			socket.emit("game_log", "" + simple_distance({ x: player.x, y: player.y }, { x: a, y: b }));
		});
		socket.on("move", function (data) {
			// if(observers[socket.id]) observers[socket.id].x=data.x,observers[socket.id].y=data.y; Old observer code [17/02/17]
			var player = players[socket.id];
			var current = -1;
			var going = -1;
			var actual = true;
			var x = parseFloat(data.going_x) || 0;
			var y = parseFloat(data.going_y) || 0;
			if (data.pet) {
				player = player.monster;
				actual = false;
			}
			if (data.key && (!player.konami || player.konami.length < 20)) {
				// console.log(data.key);
				if (!player.konami) {
					player.konami = [];
				}
				player.konami.push(data.key[0]);
			}
			if (player && player.m == data.m && can_walk(player) && (x != player.x || y != player.y)) {
				market_patron_reset(player);
				// if(Dev) server_log("Player moving to: "+data.going_x+","+data.going_y);

				// player.x=data.x; player.y=data.y; [03/08/16] Seems like a really bad idea to update x/y based on what players provide
				data.x = parseFloat(data.x) || 0;
				data.y = parseFloat(data.y) || 0;
				player.going_x = x;
				player.going_y = y;
				if (smap_data[player.map] != -1 && mode.enforce_smap) {
					current = smap_data[player.map][rphash(data.x, data.y)];
					going = smap_data[player.map][rphash(player.going_x, player.going_y)];
					// server_log("current:"+current+" going:"+going+" real:"+smap_data[player.map][phash(player.x,player.y)]);
					if (current === undefined || current >= 2 || going === undefined || going >= 2) {
						server_log(
							"#C cheater: " +
								player.name +
								" current: " +
								current +
								"[" +
								data.x +
								"," +
								data.x +
								"] going: " +
								going +
								"[" +
								player.going_x +
								"," +
								player.going_y +
								"] at " +
								player.map,
							1,
						);
						appengine_log("violation", "move_line: " + player.name + " afk: " + player.afk + " code: " + player.code);
						player.socket.emit("game_log", localization.message("server.game_log.line_violation_detected", {}));
						player.socket.emit(
							"game_log",
							localization.message("server.game_log.make_sure_you_only_move_with_the_built_in_move_function", {}),
						);
						defeat_player(player);
						transport_player_to(player, "jail");
						return;
					}
				}
				// player.check_x=player.going_x; player.check_y=player.going_y; player.checked_xy=false;
				start_moving_element(player);
				if (
					!player.pet &&
					simple_distance(player, { x: data.x, y: data.y }) > 132 &&
					current == 0 &&
					mode.lcorrection
				) {
					// server_log("Correction sent");
					socket.emit("correction", { x: player.x, y: player.y });
				}
				if (actual) {
					var change = false;
					for (var id in player.c) {
						if (G.conditions[id] && !G.conditions[id].can_move) {
							change = true;
							delete player.c[id];
						}
					}
					if (change) {
						resend(player, "u+cid");
					}
				}
				//if(smap_data[player.map][rphash(player.x,player.y)]===0) push_xyh(player,player.x,player.y);
				//else push_xyh(player,data.x,data.y);
			}
		});
		socket.on("open_chest", function (data) {
			var chest = chests[data.id];
			var player = players[socket.id];
			var reopen = false;
			if (!player) {
				return;
			}
			var r = { id: data.id, goldm: player.goldm, opener: player.name, items: [] };
			if (chest?.cave) {
				var result = cave_open_chest(player, chest, data.id);
				if (result.failed) return fail_response(result.reason);
				return;
			}
			if (chest && chest.character) {
				if (
					chest.character !== player.real_id ||
					chest.owner !== player.owner ||
					chest.group !== encouragement_identity(player).key
				)
					return fail_response("loot_failed");
				r.goldm = 1;
			}
			if (chest && simple_distance(chest, player) > 400) {
				r.goldm = 1;
				r.dry = true;
			}
			if (chest && msince(chest.date) > 8) {
				r.goldm = 1;
				r.stale = true;
			}
			if (player.map == "woffice" || G.maps[player.map].mount || is_invis(player)) {
				return fail_response("loot_failed");
			}
			try {
				if (chest && player.owner && chest.owners && !in_arr(player.owner, chest.owners) && !W.chest[player.owner]) {
					W.chest[player.owner] = new Date();
					server_log("SEVERE - Cross Loot from " + player.name + " not from " + chest.owners.toString());
				}
				if (chest && (!player.party || chest.character)) {
					var all_items = chest.items.slice(0);
					all_items.concat(chest.pvp_items);
					if (!can_add_items(player, all_items)) {
						return fail_response("loot_no_space");
					}
					if (chest && !chest.pvp && chest.gold > 100000000 && !player.stealth) {
						broadcast(
							"server_message",
							localization.message(
								"server.server_message.looted_gold",
								{
									player: String(player.name),
									amount: String(to_pretty_num(server_tax(round(chest.gold * r.goldm), true))),
								},
								{ color: "gold", type: "server_gold", name: player.name },
							),
						);
					}
					delete chests[data.id]; // The add_shells routine was at the top, so when inventory was full, attempting to open the chest gave shells infinitely, repeated lesson, always remove before adding, or exceptions [11/07/18]
					if (chest && chest.cash) {
						add_shells(player, chest.cash, "chest", true, "override");
					}
					chest.items.forEach(function (item) {
						item.src = "pvp";
						add_item(player, item, { found: 1, m: 1, v: B.v });
						reopen = true;
						var ritem = cache_item(item);
						ritem.looter = player.name;
						r.items.push(ritem);
						socket.emit("game_log", item_message("server.item.found", item, {}, { color: "#4BAEAA" }));
						if (player.t) {
							player.t.dgold += round(G.items[item.name].g * 0.6);
						}
					});
					(chest.pvp_items || []).forEach(function (item) {
						item.v = new Date();
						if (can_add_item(player, item)) {
							add_item(player, item, { found: 1, v: B.v });
							reopen = true;
							var ritem = cache_item(item);
							ritem.looter = player.name;
							ritem.pvp_loot = true;
							r.items.push(ritem);
							socket.emit("game_log", item_message("server.item.looted", item, {}, { color: "#4BAEAA" }));
						} else {
							lostandfound_logic(item);
							var ritem = cache_item(item);
							ritem.looter = null;
							ritem.lostandfound = true;
							r.items.push(ritem);
							socket.emit("game_log", item_message("server.item.lost", item, {}, { color: "#AB4E4F" }));
						}
					});
					r.gold = round(chest.gold * r.goldm) + round(chest.egold || 0);
					r.gold = server_tax(r.gold);
					player.gold += r.gold;
					if (player.t) {
						player.t.cgold += r.gold;
					}
					r.gold += encouragement_loot(chest, r, [player.name])[player.id] || 0;
					if (r.gold) {
						socket.emit(
							"game_log",
							localization.message(
								"server.game_log.gold",
								{ amount: String(to_pretty_num(r.gold)) },
								{ color: "gold" },
							),
						);
					}
					socket.emit("disappearing_text", {
						message: "+" + r.gold,
						x: chest.x,
						y: chest.y - 10,
						args: { color: "+gold", size: "large" },
					});
					if (!r.items.length) {
						delete r.items;
					}
					resend(player, (reopen && "reopen+nc+inv") || "");
					socket.emit("chest_opened", r);
				} else if (chest) {
					// var gold=round(chest.gold/parties[player.party].length);
					r.party = true;
					var chest = chests[data.id];
					var reopen = {};
					if (chest && !chest.pvp && chest.gold > 100000000 && !player.stealth) {
						broadcast(
							"server_message",
							localization.message(
								"server.server_message.looted_gold",
								{
									player: String(player.name),
									amount: String(to_pretty_num(server_tax(round(chest.gold * r.goldm), true))),
								},
								{ color: "gold", type: "server_gold", name: player.name },
							),
						);
					}
					delete chests[data.id];
					if (chest && chest.cash) {
						add_shells(player, chest.cash, "chest", true, "override");
					}
					chest.items.forEach(function (item) {
						// console.log(item);
						var pool = 0;
						var can = {};
						parties[player.party].forEach(function (name) {
							var current = players[name_to_id[name]];
							if (current && can_add_item(current, item)) {
								pool += current.share;
								can[name] = true;
							}
						});
						var pool_winner = Math.random() * pool;
						var pool_current = 0;
						var awarded = false;
						parties[player.party].forEach(function (name) {
							if (awarded) {
								return;
							}
							var current = players[name_to_id[name]];
							if (current && can[name]) {
								if (pool_winner <= pool_current + current.share) {
									awarded = true;
									add_item(current, item, { found: 1, m: 1, v: B.v });
									reopen[current.id] = true;
									var ritem = cache_item(item);
									ritem.looter = current.name;
									r.items.push(ritem);
									party_emit(
										player.party,
										"game_log",
										item_message(
											"server.item.named_found",
											item,
											{ player: String(current.name) },
											{ color: "#4BAEAA" },
										),
									);
									if (current.t) {
										current.t.dgold += round(G.items[item.name].g * 0.6);
									}
								} else {
									pool_current += current.share;
								}
							}
						});
						if (!awarded) {
							lostandfound_logic(item);
							var ritem = cache_item(item);
							ritem.looter = null;
							ritem.lostandfound = true;
							r.items.push(ritem);
							party_emit(player.party, "game_log", item_message("server.item.lost", item, {}, { color: "#AB4E4F" }));
						}
					});
					(chest.pvp_items || []).forEach(function (item) {
						item.v = new Date();
						var pool = 0;
						var can = {};
						parties[player.party].forEach(function (name) {
							var current = players[name_to_id[name]];
							if (current && current.share && can_add_item(current, item)) {
								pool += current.share;
								can[name] = true;
							}
						});
						var pool_winner = Math.random() * pool;
						var pool_current = 0;
						var awarded = false;
						parties[player.party].forEach(function (name) {
							if (awarded) {
								return;
							}
							var current = players[name_to_id[name]];
							if (current && can[name]) {
								if (pool_winner <= pool_current + current.share) {
									awarded = true;
									add_item(current, item, { found: 1, v: B.v });
									reopen[current.id] = true;
									var ritem = cache_item(item);
									ritem.looter = current.name;
									ritem.pvp_loot = true;
									r.items.push(ritem);
									party_emit(
										player.party,
										"game_log",
										item_message(
											"server.item.named_looted",
											item,
											{ player: String(current.name) },
											{ color: "#4BAEAA" },
										),
									);
								} else {
									pool_current += current.share;
								}
							}
						});
						if (!awarded) {
							lostandfound_logic(item);
							var ritem = cache_item(item);
							ritem.looter = null;
							ritem.pvp_loot = true;
							ritem.lostandfound = true;
							r.items.push(ritem);
							party_emit(player.party, "game_log", item_message("server.item.lost", item, {}, { color: "#AB4E4F" }));
						}
					});
					var encouragement_gold = encouragement_loot(chest, r, parties[player.party]);
					parties[player.party].forEach(function (name) {
						var current = players[name_to_id[name]];
						var cgold =
							round(chest.gold * (current.share || 0) * r.goldm) + round((chest.egold || 0) * (current.share || 0));
						cgold = server_tax(cgold);
						current.gold += cgold;
						if (current.t) {
							current.t.cgold += cgold;
						}
						r.gold = cgold += encouragement_gold[current.id] || 0;
						if (cgold) {
							current.socket.emit(
								"game_log",
								localization.message(
									"server.game_log.gold",
									{ amount: String(to_pretty_num(cgold)) },
									{ color: "gold" },
								),
							);
						}
						if (current.in == player.in) {
							current.socket.emit("disappearing_text", {
								message: "+" + cgold,
								x: chest.x,
								y: chest.y - 10,
								args: { color: "gold", size: "large" },
							});
						}
						resend(current, (reopen[current.id] && "reopen+nc+inv") || "");
						current.socket.emit("chest_opened", r);
					});
				} else {
					socket.emit("chest_opened", { id: data.id, gone: true });
				}
			} catch (e) {
				delete chests[data.id]; // If this didn't exist, any exception would end up being a source for infinite gold and items
				log_trace("#X chest_error", e);
				return fail_response("error");
			}
		});
		socket.on("auth", async function authenticate(data) {
			if (
				!data ||
				typeof data !== "object" ||
				typeof data.user !== "string" ||
				typeof data.character !== "string" ||
				typeof data.auth !== "string"
			)
				return;
			if (data.user) data.user = normalize_user_id(data.user);
			if (data.character && !data.character.startsWith("CH_")) data.character = "CH_" + data.character;
			if (gameplay == "test" && data.passphrase != "potato salad") {
				return socket.emit("game_log", localization.message("server.game_log.wrong_passphrase", {}));
			}
			if (socket.login_waiting) return;
			if (socket.login_attempt) {
				return socket.emit("game_log", localization.message("server.game_log.authorization_in_progress", {}));
			}
			if (!server.live || !socket.connected || !observers[socket.id] || players[socket.id]) {
				return;
			}
			var previous = pending_logins.get(data.character);
			if (previous || dc_players[data.character]) {
				// Finish the old attempt or final save before checking this login again.
				return wait_for_character_session(socket, previous || dc_players[data.character], () => authenticate(data));
			}
			if (Object.values(players).some((p) => p.real_id === data.character)) {
				return socket.emit(
					"game_error",
					localization.message("server.game_error.authentication_failed", { reason: "ingame" }, { reason: "ingame" }),
				);
			}
			if (Object.keys(players).length >= max_players) {
				socket.emit("game_error", localization.message("server.game_error.capacity", { count: max_players }));
				return;
			}
			var attempt = {
				id: data.character,
				socket: socket,
				secret: randomStr(24),
				deadline: Date.now() + character_login_timeout,
				claiming: true,
				stage: "claim",
			};
			socket.observer_secret = attempt.secret;
			socket.login_attempt = attempt;
			pending_logins.set(attempt.id, attempt);
			attempt.timer = setTimeout(function () {
				server_log("#X Login timed out: " + attempt.id + " at " + attempt.stage, 1);
				cancel_character_login(attempt);
				if (socket.connected) socket.disconnect();
			}, character_login_timeout);
			try {
				// tx() to validate auth and mark character online (following qwazy pattern)
				var R = await tx(async () => {
					R.owner = await tx_get(A[0].user);
					R.entity = await tx_get(A[0].character);
					if (!R.entity) ex("no_character");
					if (!R.owner || !R.owner.info.auths.includes(A[0].auth)) ex("password_issue");
					if (is_account_blocked(R.owner)) ex("banned");
					if (R.entity.owner !== get_id(R.owner)) ex("no_character");
					if (!is_safe_character_name(R.entity.name) || !is_safe_character_name(R.entity.info && R.entity.info.name))
						ex("invalid_name");
					if (A[0].mainframe_session !== undefined) {
						var assignment = await tx_get("MK_mainframe_assignment-" + get_id(R.entity));
						if (!is_valid_mainframe_session(assignment, A[0].mainframe_session)) ex("mainframe_issue");
						R.mainframe = true;
					}
					if (R.entity.server) ex("ingame");
					if (!(await tavern_poker_recover(R.entity, tx_get))) ex("poker_hand_active");
					if (A[3].cancelled || Date.now() >= A[3].deadline) ex("cancelled");
					A[3].claim_written = true;
					R.previous_online = R.entity.last_online;
					R.entity.pid = R.entity.pid || R.owner.pid || "";
					R.entity.server = A[1];
					R.entity.online = true;
					R.entity.last_sync = new Date();
					R.entity.last_online = new Date();
					R.entity.info.secret = A[2];
					R.entity.info.afk = true;
					R.entity.info.last_start = new Date();
					R.entity.friends = R.owner.friends;
					R.entity.guild = R.owner.guild;
					await tx_save(R.entity);
				}, [data, server_id, attempt.secret, attempt]);

				attempt.claiming = false;
				check_character_login(attempt, "claim complete");
				if (R.failed) {
					socket.emit(
						"game_error",
						localization.message(
							R.reason == "poker_hand_active"
								? "server.game_error.poker_hand_active"
								: "server.game_error.authentication_failed",
							{ reason: R.reason },
							{ reason: R.reason },
						),
					);
					cancel_character_login(attempt);
					return;
				}

				var entity = R.entity;
				var owner = R.owner;

				// Load additional data outside tx (guild, code, characters for stats, IP)
				var guild = null;
				if (owner.guild) guild = await get(owner.guild.startsWith("GU_") ? owner.guild : "GU_" + owner.guild);
				check_character_login(attempt, "characters");
				var characters = await get_characters(owner);
				check_character_login(attempt, "character stats");
				var stats = { monsters: {}, level: entity.level || 1 };
				for (var i = 0; i < characters.length; i++) {
					var c = characters[i];
					stats.level = max(stats.level, c.level || 1);
					var c_monsters = (c.info && c.info.p && c.info.p.stats && c.info.p.stats.monsters) || {};
					var c_monsters_diff = (c.info && c.info.p && c.info.p.stats && c.info.p.stats.monsters_diff) || {};
					for (var mid in c_monsters) {
						var total = (c_monsters[mid] || 0) + (c_monsters_diff[mid] || 0);
						if (total > (stats.monsters[mid] || [0, 0])[0]) {
							stats.monsters[mid] = [total, c.info.name || c.name];
						}
					}
				}
				check_character_login(attempt, "user data");
				var user_data = await get_user_data(owner);
				check_character_login(attempt, "IP data");
				var ip_a = get_ip_server(socket);
				try {
					ip_a = ip_a.replace("::ffff:", "");
				} catch (e) {}
				var ip_info = await get_ip_info(ip_a);
				check_character_login(attempt, "CODE");

				// Load user code
				var code = null,
					code_slot = data.code_slot,
					code_version = 0;
				if (code_slot) {
					var code_list = gf(user_data, "code_list", {}) || {};
					code_slot = "" + code_slot;
					if (!code_list[code_slot]) {
						var filename = code_slot;
						code_slot = find_code_slot(code_list, filename);
					}
					if (code_slot) {
						code_version = code_list[code_slot] ? code_list[code_slot][1] : 0;
						var code_entity = await get("IE_USERCODE-" + get_id(owner) + "-" + code_slot);
						check_character_login(attempt, "CODE loaded");
						if (code_entity) code = code_entity.info.code;
					}
				}

				// DRM check
				var drm = false,
					drm_fail = false;
				if (owner.created > new Date(2019, 1, 1) && !gf(owner, "legacy_override")) drm = true;
				if (gf(owner, "drm_fail_pid", "not") === entity.pid) drm_fail = true;

				// Build player from entity (following qwazy pattern)
				server_log("start_character: " + JSON.stringify(entity.name), 1);
				var player = { u: true, is_player: true, humanoid: true, secret: attempt.secret };
				for (var prop in entity) {
					player[prop] = entity[prop];
				}
				for (var prop in entity.info) {
					player[prop] = entity.info[prop];
				}
				player.id = player.name;
				player.pid = entity.pid || owner.pid;
				player.drm = drm;
				player.drm_fail = drm_fail;
				player.created = entity.created ? entity.created.getTime() : 0;
				if (!player.slots) player.slots = {};
				if (!player.cx) player.cx = {};
				if (!player.s) player.s = {};
				if (!player.c) player.c = {};
				if (!player.q) player.q = {};
				if (!player.p) player.p = { dt: {} };
				if (!player.p.dt) player.p.dt = {};
				if (guild) player.guild = guild_to_info(guild);
				if (ip_info && ip_info.exception) player.ipx = ip_info.info.limit;
				player.cash = owner.cash;
				player.verified = gf(owner, "verified", 0);
				// Account map unlocks (ulocked doors / bank keys). Kept off the character entity.
				player.unlocked = Object.assign({}, (owner.info && owner.info.unlocked) || {});
				var recovered_generated_map = generated_recover_login(player);

				if (
					generated_maps[player.map] ||
					!instances[player.map] ||
					!instances[player.map].allow ||
					instances[player.map].mount
				) {
					var place = (G.maps[player.map] && G.maps[player.map].on_exit) ||
						(G.maps[B.start_map] && G.maps[B.start_map].on_exit) || ["main", 0];
					player.map = player.in = place[0];
					player.x = G.maps[player.map].spawns[place[1]][0];
					player.y = G.maps[player.map].spawns[place[1]][1];
				} else {
					player.in = player.map;
				}
				player.owner = data.user;
				player.auth = data.user + "-" + data.auth;
				player.mainframe = R.mainframe === true;
				player.last_sync = new Date();
				player.socket = socket;
				player.max_stats = stats;
				player.monster_stats_dirty = true; // account maxima feed the tracker bonuses

				if (data.bot == keys.BOT_MASTER) {
					player.bot = true;
					player.afk = "bot";
				}
				if (data.no_html) {
					player.afk = "code";
					try {
						player.controller = (name_to_id[data.no_html] && data.no_html) || "";
					} catch (e) {
						player.controller = "";
					}
				}
				if (!player.afk) {
					player.afk = true;
				}
				if (gameplay == "test") {
					player.name += parseInt(Math.random() * 10000);
				}
				player.real_id = data.character;
				player.id = player.name;

				player.total_ips = 1;
				player.width = 26;
				player.height = 36;
				player.damage_type = G.classes[player.type].damage_type;
				player.xrange = 25;
				player.red_zone = 0;
				player.targets = player.targets_p = player.targets_m = player.targets_u = 0;
				player.cid = 1;
				player.hits = 0;
				player.kills = 0;
				player.m = 0; // map number
				/* party variables*/
				player.pdps = 0;
				player.party_length = 1;
				player.party_luck = 0;
				player.party_xp = 0;
				player.party_gold = 0;
				player.share = 0.1;
				player.cx = player.cx || {};
				if (!player.s) {
					player.s = {};
				}
				player.t = { mdamage: 0, cgold: 0, dgold: 0, xp: 0, start: new Date() };
				player.hitchhikers = []; // socket events to be registered after a resend
				player.last = { attack: future_ms(-1200), attacked: really_old };
				player.bets = {};
				player.base = dbase;
				player.age = parseInt(ceil(hsince(new Date(player.created)) / 24.0));
				// player.vision=[round((data.width/2)/data.scale)+B.ext_vision,round((data.height/2)/data.scale)+B.ext_vision];
				// player.vision[0]=min(1000,player.vision[0]);
				// player.vision[1]=min(700,player.vision[1]);
				player.vision = B.vision;

				if (!player.verified) {
					player.s.notverified = { ms: 30 * 60 * 1000 };
				} else if (player.s.notverified) {
					player.s.notverified = { ms: 100 };
				}

				if (player.guild) {
					console.log(player.guild);
					player.guild = player.guild.short;
				}

				if (gameplay == "hardcore") {
					reset_player(player);
				} //  || gameplay=="test"

				check_character_login(attempt, "initialize");
				init_player(player);
				check_character_login(attempt, "platform");
				if (data.epl == "mas" && data.receipt) {
					player.platform = "mas";
					verify_mas_receipt(player, data.receipt);
				} else if (data.epl == "steam" && data.ticket) {
					player.platform = "steam";
					if (verify_steam_ticket(player, data.ticket)) {
						if (await persist_tauri_steam_install(owner, entity, data.auth, player.p.steam_id))
							player.pid = player.p.steam_id;
						else player.s.authfail = { ms: 900000 };
					} else {
						player.platform = "web";
					}
				} else if (data.epl == "tauri_steam") {
					try {
						await verify_tauri_steam_auth(player, owner, entity, data, socket);
					} catch (e) {
						player.platform = "web";
						console.error("#A Tauri Steam authentication unavailable: " + player.name);
						socket.emit("tauri_auth_error", {
							reason: "steam_auth_failed",
							stage: "verify_ticket",
							ticket_received: !!data.ticket,
						});
					}
				} else {
					player.platform = "web";
					if (player.pid) {
						player.auth_id = player.pid;
					} // part of the new restriction system [02/05/19]
				}

				check_character_login(attempt, "platform complete");
				if (mode.drm_check) {
					if (player.drm && !player.auth_id) {
						player.s.authfail = { ms: 900000 * 1000 };
					} else if (player.s.authfail) {
						player.s.authfail = { ms: 100 };
					}
				}

				check_character_login(attempt, "encouragement");
				if (!(await encouragement_login(player, R.previous_online))) {
					socket.emit("game_error", localization.message("server.game_error.characters_unconfirmed"));
					cancel_character_login(attempt);
					return;
				}
				check_character_login(attempt, "register");
				if (Object.keys(players).length >= max_players) {
					socket.emit("game_error", localization.message("server.game_error.capacity", { count: max_players }));
					return;
				}

				try {
					delete_observer(socket);
				} catch (e) {}

				attempt.registered = true;
				attempt.player = player;
				players[socket.id] = player;
				resume_instance(instances[player.in]);
				instances[player.in].players[player.id] = player;
				pmap_add(player);

				name_to_id[player.name] = socket.id;
				id_to_id[player.id] = socket.id;
				for (var current of Object.values(players)) {
					if (encouragement_identity(current).key === encouragement_identity(player).key)
						encouragement_update(current, true);
				}

				cache_player_items(player);
				invincible_logic(player);
				serverhop_logic(player);
				realmfatigue_logic(player, characters);
				calculate_player_stats(player);
				if (recovered_generated_map) generated_restore_health(player);
				try {
					tavern_poker_login(player);
				} catch (e) {
					log_trace("#X poker login", e);
				}

				if (!is_player_allowed(player)) {
					socket.emit("disconnect_reason", "limits");
					socket.disconnect();
				} else {
					server_information.remember(player);
					event_player_status(player);
					var cdata = player_to_client(player);
					player.ipass = cdata.ipass = randomStr(12);
					player.last_ipass = new Date();
					player.last.attack = future_ms(-10000);
					player.last.transport = future_ms(-10000);
					cdata.home = player.p.home;
					cdata.friends = player.friends;
					cdata.acx = player.p.acx;
					cdata.xcx = player.p.xcx;
					cdata.info = instances[player.in].info;
					cdata.base_gold = D.base_gold;
					broadcast_e(true);
					cdata.s_info = E;
					if (S.blessed_minutes) {
						cdata.blessed_by = S.blessed_by;
						cdata.blessed_minutes = S.blessed_minutes;
						player.s.patronsgrace = { ms: G.conditions.patronsgrace.duration, f: S.blessed_by };
					}
					if (code) {
						cdata.code = code;
						cdata.code_slot = code_slot;
						cdata.code_version = code_version;
					}
					cdata.entities = send_all_xy(player, { raw: true });
					if (players[socket.id] !== player || player.dc || !socket.connected) return;
					socket.emit("start", cdata);
					if (!player.mainframe && !data.no_html) {
						get(player.owner)
							.then(function (current_owner) {
								if (current_owner && current_owner.platform === "steam") return reward_referrer_logic(current_owner);
							})
							.catch(function (error) {
								console.error("reward_referrer entry error", error);
							});
					}
					if (!gf(owner, "tracktrix_mail_sent", false))
						send_tracktrix_mail(owner, player.name)
							.then(function (count) {
								if (count === undefined) return;
								for (var recipient of Object.values(players))
									if (recipient.owner === player.owner && !recipient.dc && !recipient.socket.disconnected)
										recipient.socket.emit("game_response", { response: "mail_received", count: count });
							})
							.catch(function (e) {
								log_trace("Tracktrix mail", e);
							});
					if (entity.friends && !entity.private) {
						setTimeout(function () {
							notify_friends(entity, server_regions[region] + " " + server_name).catch(console.error);
						}, 0);
					}
					add_event(entity, "start", ["activity"], {
						info: {
							message: (entity.info.name || entity.name) + " [LV." + entity.level + "] logged in",
							server: server_id,
						},
					});
					total_players++;
				}
			} catch (e) {
				// Keep call sites, without logging auth payloads or error messages containing credentials.
				var trace = e && typeof e.stack === "string" ? "\n" + e.stack.split("\n").slice(1, 7).join("\n") : "";
				server_log("#X Login failed: " + attempt.id + " at " + attempt.stage + trace, 1);
				if (socket.connected) {
					try {
						socket.emit("game_error", "ERROR!");
					} catch (emit_error) {}
				}
				cancel_character_login(attempt);
			} finally {
				attempt.claiming = false;
				if (attempt.registered) finish_character_login(attempt);
				else {
					cancel_character_login(attempt);
					await release_character_login(attempt);
				}
			}
		});
		socket.on("use", function (data) {
			const player = players[socket.id];
			if (!player) {
				return;
			}
			if (player.s.stunned) return fail_response("disabled");
			if (data.item == "hp" || data.item == "mp") {
				if (player.last.potion) {
					const ms = -mssince(player.last.potion);
					if (ms > 0) {
						return fail_response("not_ready", { ms: ms });
					}
				}
				player.last.potion = future_ms(4000);
				if (data.item == "hp") {
					player.hp = Math.min(player.hp + G.skills.regen_hp.output, player.max_hp);
					disappearing_text(socket, player, "+" + G.skills.regen_hp.output, {
						color: "green",
						xy: 1,
						s: "hp",
						nohp: 1,
					});
				}
				if (data.item == "mp") {
					player.mp = Math.min(player.mp + G.skills.regen_mp.output, player.max_mp);
					disappearing_text(socket, player, "+" + G.skills.regen_mp.output, {
						color: "#006AA9",
						xy: 1,
						s: "mp",
						nomp: 1,
					});
				}
				// calculate_player_stats(player); [22/11/16]
				player.cid++;
				player.u = true;
				socket.emit("player", player_to_client(player));
				socket.emit("eval", { code: "pot_timeout(4000)" });
			}
			success_response({ used: data.item });
		});
		socket.on("friend", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			server_log("friend: " + JSON.stringify(data));
			if (data.event == "request") {
				var friend = players[name_to_id[data.name || ""]];
				if (!friend) {
					return fail_response("friend_rleft");
				}
				if (in_arr(friend.owner, player.friends) || friend.owner == player.owner) {
					return success_response("friend_already");
				}
				requests[player.name + "-" + friend.name] = { a: player.owner, b: friend.owner };
				friend.socket.emit("friend", { event: "request", name: player.name });
				return success_response("friend_rsent");
			}
			if (data.event == "accept") {
				function finish_friend(response, extra) {
					if (!players[socket.id]) return;
					var result = Object.assign({ response: response }, extra || {});
					if (data.request_id) {
						result.name = data.name;
						result.request_id = data.request_id;
						result.cevent = response;
					}
					socket.emit("game_response", result);
				}
				if (!requests[data.name + "-" + player.name]) {
					return fail_response("friend_expired");
				}
				(async function () {
					try {
						var req = requests[data.name + "-" + player.name];
						var user1 = await get(req.a);
						var user2 = await get(req.b);
						if (!user1 || !user2) {
							var p = players[socket.id];
							if (p) finish_friend("friend_failed", { reason: "nouser" });
							return;
						}
						if (user1.server || user2.server) {
							var p = players[socket.id];
							if (p) finish_friend("friend_failed", { reason: "bank" });
							return;
						}
						if (user1.friends.length >= 100 || user2.friends.length >= 100) {
							var p = players[socket.id];
							if (p) finish_friend("friend_failed", { reason: "100limit" });
							return;
						}
						var R = await tx(
							async () => {
								var e1 = await tx_get(A.user1);
								var e2 = await tx_get(A.user2);
								if (e1.friends.indexOf(get_id(A.user2)) === -1) {
									e1.friends.push(get_id(A.user2));
									await tx_save(e1);
								}
								if (e2.friends.indexOf(get_id(A.user1)) === -1) {
									e2.friends.push(get_id(A.user1));
									await tx_save(e2);
								}
								R.e1 = e1;
								R.e2 = e2;
							},
							{ user1: user1, user2: user2 },
						);
						if (R.failed) {
							var p = players[socket.id];
							if (p) finish_friend("friend_failed", { reason: "unknown" });
							return;
						}
						var p = players[socket.id];
						if (p && data.request_id) {
							var current_user = get_id(R.e1) == p.owner ? R.e1 : R.e2;
							p.friends = current_user.friends;
							resend(p, "redata");
							finish_friend("friend_complete", { success: true, friends: current_user.friends });
						}
						update_characters(R.e1, "friends", R.e2.name).catch(console.error);
						update_characters(R.e2, "friends", R.e1.name).catch(console.error);
					} catch (e) {
						console.error("set_friends error", e);
						var p = players[socket.id];
						if (p) finish_friend("friend_failed", { reason: "coms failure" });
					}
				})();
				requests[data.name + "-" + player.name] = false;
			}
			if (data.event == "unfriend") {
				function finish_unfriend(response, extra) {
					if (!players[socket.id]) return;
					socket.emit(
						"game_response",
						Object.assign(
							{
								response: response,
								name: data.name,
								request_id: data.request_id,
								cevent: response,
							},
							extra || {},
						),
					);
				}
				(async function () {
					try {
						var user1 = await get(player.owner);
						var u2_id = "" + (data.name || "");
						var char = await db.collection("character").findOne({ name: u2_id.toLowerCase().replace(/\s+/g, "") });
						var user2 = (char && (await get(char.owner))) || (await db.collection("user").findOne({ _id: u2_id }));
						if (!user1 || !user2) {
							var p = players[socket.id];
							if (p) finish_unfriend("unfriend_failed", { failed: true, reason: "nouser" });
							return;
						}
						if (user1.server || user2.server) {
							var p = players[socket.id];
							if (p) finish_unfriend("unfriend_failed", { failed: true, reason: "bank" });
							return;
						}
						var R = await tx(
							async () => {
								var e1 = await tx_get(A.user1);
								var e2 = await tx_get(A.user2);
								var idx1 = e1.friends.indexOf(get_id(A.user2));
								if (idx1 !== -1) {
									e1.friends.splice(idx1, 1);
									await tx_save(e1);
								}
								var idx2 = e2.friends.indexOf(get_id(A.user1));
								if (idx2 !== -1) {
									e2.friends.splice(idx2, 1);
									await tx_save(e2);
								}
								R.e1 = e1;
								R.e2 = e2;
							},
							{ user1: user1, user2: user2 },
						);
						if (R.failed) {
							var p = players[socket.id];
							if (p) finish_unfriend("unfriend_failed", { failed: true, reason: "unknown" });
							return;
						}
						var p = players[socket.id];
						if (p) {
							p.friends = R.e1.friends;
							resend(p, "redata");
							finish_unfriend("unfriend_complete", { success: true, friends: R.e1.friends });
						}
						update_characters(R.e1, "not_friends", R.e2.name).catch(console.error);
						update_characters(R.e2, "not_friends", R.e1.name).catch(console.error);
					} catch (e) {
						console.error("not_friends error", e);
						var p = players[socket.id];
						if (p) finish_unfriend("unfriend_failed", { failed: true, reason: "coms_failure" });
					}
				})();
			}
			success_response({ success: false, in_progress: true });
		});
		socket.on("duel", function (data) {
			var player = players[socket.id];
			function duel_failure(reason, message) {
				if (data.request_id) return fail_response("data", "duel", { request_id: data.request_id, reason: reason });
				return socket.emit("game_log", message);
			}
			function duel_completion(action, extra) {
				if (data.request_id)
					success_response("data", "duel", Object.assign({ request_id: data.request_id, action: action }, extra || {}));
			}
			if (!player) {
				return;
			}
			if (data.event == "challenge") {
				var invited = players[name_to_id[data.id || data.name]];
				if (!invited || invited.id == player.id) {
					return duel_failure("invalid", localization.message("server.game_log.invalid", {}));
				}
				if (invited.duel || player.duel) {
					return duel_failure("already_dueling", localization.message("server.game_log.already_dueling", {}));
				}
				invited.socket.emit("duel", { event: "chellenge", name: player.name });
				if (data.request_id)
					success_response("challenge_sent", "duel", { request_id: data.request_id, name: invited.name });
				else socket.emit("game_response", { response: "challenge_sent", name: invited.name });
				invited.socket.emit("game_response", { response: "challenge_received", name: player.name });
				challenges[player.name] = invited.name;
			} else if (data.event == "accept") {
				var challenger = players[name_to_id[data.id || data.name]];
				if (!challenger || challenges[challenger.name] != player.name) {
					return duel_failure("challenge_expired", localization.message("server.game_log.challenge_expired", {}));
				}
				if (challenger.duel || player.duel) {
					return duel_failure("already_dueling", localization.message("server.game_log.already_dueling", {}));
				}
				if (is_in_pvp(challenger) || is_in_pvp(player)) {
					return duel_failure(
						"pvp_zone",
						localization.message("server.game_log.can_t_start_a_duel_if_any_of_the_parties_are_already", {}),
					);
				}
				delete challenges[challenger.name];
				challenger.socket.emit("game_response", { response: "challenge_accepted", name: player.name });
				var name = randomStr(20);
				var a = [];
				var b = [];
				instance = create_instance(name, "duelland");
				instance.info = {
					seconds: (Dev && 20) || 60,
					active: false,
					A: [player_to_summary(challenger)],
					B: [player_to_summary(player)],
					id: name,
				};
				instance.info.A[0].active = true;
				instance.info.B[0].active = true;
				clean_slate(challenger);
				transport_player_to(challenger, name, 1);
				if (challenger.party) {
					parties[challenger.party].forEach(function (p) {
						a.push(p);
					});
				} else {
					a = [challenger.name];
				}
				clean_slate(player);
				transport_player_to(player, name, 2);
				if (player.party) {
					parties[player.party].forEach(function (p) {
						b.push(p);
					});
				} else {
					b = [player.name];
				}
				if (!E.duels) {
					E.duels = {};
				}
				var duel = {
					challenger: challenger.name,
					a: a,
					vs: player.name,
					b: b,
					instance: name,
					seconds: (Dev && 20) || 60,
					active: false,
					id: name,
				};
				challenger.team = "A";
				challenger.duel = duel;
				challenger.s.stunned = { ms: 120000 };
				resend(challenger, "u+cid");
				player.team = "B";
				player.duel = duel;
				player.s.stunned = { ms: 120000 };
				resend(player, "u+cid");
				E.duels[name] = duel;
				broadcast_e();
				a.forEach(function (p) {
					if (p != challenger.name && get_player(p)) {
						get_player(p).socket.emit("game_response", {
							response: "duel_started",
							challenger: challenger.name,
							vs: player.name,
							id: name,
						});
					}
				});
				b.forEach(function (p) {
					if (p != player.name && get_player(p)) {
						get_player(p).socket.emit("game_response", {
							response: "duel_started",
							challenger: challenger.name,
							vs: player.name,
							id: name,
						});
					}
				});
				duel_completion("accepted", { id: name, challenger: challenger.name, vs: player.name });
			} else if (data.event == "enter") {
				if (is_in_pvp(player)) {
					return duel_failure(
						"pvp_zone",
						localization.message("server.game_log.can_t_join_the_duel_from_a_pvp_zone", {}),
					);
				}
				if (player.duel) {
					return duel_failure("already_dueling", localization.message("server.game_log.already_in_a_duel", {}));
				}
				if (!E.duels || !E.duels[data.id] || !instances[data.id]) {
					return duel_failure("duel_expired", localization.message("server.game_log.duel_expired", {}));
				}
				if (E.duels[data.id].active) {
					return duel_failure("duel_started", localization.message("server.game_log.duel_already_started", {}));
				}
				if (!(E.duels[data.id].a.includes(player.name) || E.duels[data.id].b.includes(player.name))) {
					return duel_failure("not_your_duel", localization.message("server.game_log.not_your_duel", {}));
				}
				clean_slate(player);

				if (E.duels[data.id].a.includes(player.name)) {
					transport_player_to(player, data.id, 1);
					player.team = "A";
				} else {
					transport_player_to(player, data.id, 2);
					player.team = "B";
				}

				player.duel = E.duels[data.id];
				if (player.duel.a.includes(player.name)) {
					instances[data.id].info.A.push(player_to_summary(player));
					instances[data.id].info.A[instances[data.id].info.A.length - 1].active = true;
				} else {
					instances[data.id].info.B.push(player_to_summary(player));
					instances[data.id].info.B[instances[data.id].info.B.length - 1].active = true;
				}
				player.s.stunned = { ms: 120000 };

				resend(player, "u+cid");
				instance_emit(
					data.id,
					"game_chat",
					localization.message("server.game_chat.joined_the_duel", { player: String(player.name) }),
				);
				duel_completion("entered", { id: data.id, team: player.team });
			}
		});
		socket.on("party", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (data.event == "invite") {
				// if(player.party && player.party!=player.name) { socket.emit("game_log","Only the party leader can send invites"); return; }
				if (player.party && (parties[player.party].length >= limits.party_max || player.party_length >= limits.party)) {
					return fail_response("party_full");
				}
				var invited = players[name_to_id[data.id || data.name]];
				if (!invited || invited.id == player.id) {
					return fail_response("invalid");
				}
				if (player.party && player.party == invited.party) {
					return success_response("already_in_party");
				}
				// if(invited.party) { socket.emit("game_log",invited.name+" is already partying"); return; }
				invited.socket.emit("invite", { name: player.name });
				socket.emit(
					"game_log",
					localization.message("server.game_log.invited_to_party", { invited: String(invited.name) }),
				);
				if (!invitations[player.name]) {
					invitations[player.name] = {};
				}
				invitations[player.name][invited.id] = 1;
			}
			if (data.event == "request") {
				// if(player.party) { return; }
				var invited = players[name_to_id[data.id || data.name]];
				if (!invited || invited.id == player.id) {
					return fail_response("invalid");
				}
				if (player.party && player.party == invited.party) {
					return success_response("already_in_party");
				}
				// if(!invited.party) { socket.emit("game_log",invited.name+" isn't partying"); return; }
				invited.socket.emit("request", { name: player.name });
				socket.emit(
					"game_log",
					localization.message("server.game_log.requested_to_join_s_party", { invited: String(invited.name) }),
				);
				if (!requests[player.name]) {
					requests[player.name] = {};
				}
				requests[player.name][invited.id] = 1;
			}
			if (data.event == "accept") {
				var inviter = players[name_to_id[data.name]];
				// if(player.party) { socket.emit("party_update",{list:parties[player.party],party:party_to_client(player.party)}); socket.emit("game_log","Already partying"); return; }
				// if(!inviter || (inviter.party && inviter.party!=inviter.name)) { socket.emit("game_log","Party was disbanded"); return; }
				if (!inviter) {
					return fail_response("player_gone", { name: data.name });
				}
				if (
					inviter.party &&
					(parties[inviter.party].length >= limits.party_max || inviter.party_length >= limits.party)
				) {
					return fail_response("party_full");
				}
				if (!invitations[inviter.name] || !invitations[inviter.name][player.id]) {
					return fail_response("invitation_expired");
				}
				if (player.party && player.party == inviter.party) {
					return success_response("already_in_party");
				}
				if (player.party) {
					leave_party(player.party, player);
					socket.emit("party_update", {});
					socket.emit("game_log", localization.message("server.game_log.left_your_current_party", {}));
				}
				invitations[inviter.name][player.id] = 0;
				if (!inviter.party) {
					inviter.party = inviter.name;
					parties[inviter.name] = [inviter.name];
					resend(inviter, "nc+u+cid");
					delete requests[inviter.name];
					if (!players[name_to_id[data.name]]) {
						return fail_response("player_gone", { name: data.name });
					} // these repetitions are all because socket.emit's can cause in-line disconnects and disband parties right after creation [07/08/20]
				}
				player.party = inviter.party;
				parties[inviter.party].push(player.name);
				party_emit(
					player.party,
					"party_update",
					localization.message(
						inviter.party != inviter.name ? "server.party.joined_with_invite" : "server.party.joined",
						{ player: player.name, inviter: inviter.name },
						{
							list: parties[inviter.party],
							party: party_to_client(inviter.party),
						},
					),
				);
				resend(player, "nc+u+cid");
				delete requests[player.name];
				delete requests[inviter.name]; // optional
			}
			if (data.event == "raccept") {
				var requester = players[name_to_id[data.name]];
				if (!requester) {
					return fail_response("player_gone", { name: data.name });
				}
				// if(requester.party) { socket.emit("game_log","Already partying"); return; }
				if (player.party && (parties[player.party].length >= limits.party_max || player.party_length >= limits.party)) {
					return fail_response("party_full");
				}
				if (!requests[requester.name] || !requests[requester.name][player.id]) {
					return fail_response("request_expired");
				}
				if (player.party && player.party == requester.party) {
					return success_response("already_in_party");
				}
				if (requester.party) {
					leave_party(requester.party, requester);
					requester.socket.emit("party_update", {});
					requester.socket.emit("game_log", localization.message("server.game_log.left_the_party", {}));
					if (!players[name_to_id[data.name]]) {
						return fail_response("player_gone", { name: data.name });
					}
				}
				requests[requester.name][player.id] = 0;
				if (!player.party) {
					player.party = player.name;
					parties[player.name] = [player.name];
					resend(player, "nc+u+cid");
					delete requests[player.name];
				}
				requester.party = player.party;
				parties[player.party].push(requester.name);
				party_emit(
					requester.party,
					"party_update",
					localization.message(
						"server.party.joined",
						{ player: requester.name },
						{
							list: parties[player.party],
							party: party_to_client(player.party),
						},
					),
				);
				resend(requester, "nc+u+cid");
				delete requests[requester.name];
				delete requests[player.name]; // optional
			}
			if (data.event == "leave") {
				if (!player.party) {
					socket.emit("party_update", {});
					return success_response({});
				}
				leave_party(player.party, player);
				socket.emit("party_update", {});
				socket.emit("game_log", localization.message("server.game_log.left_the_party", {}));
				resend(player, "nc+u+cid");
			}
			if (data.event == "kick") {
				if (!player.party) {
					return success_response({});
				}
				// if(player.party && player.party!=player.name) { socket.emit("game_log","Only the party leader can kick someone"); return; }
				if (!in_arr(data.name, parties[player.party])) {
					socket.emit("party_update", { list: parties[player.party], party: party_to_client(player.party) });
					return success_response({});
				}
				if (parties[player.party].indexOf(player.name) > parties[player.party].indexOf(data.name)) {
					return fail_response("cant_kick");
				}
				var kicked = players[name_to_id[data.name]];
				if (!kicked) {
					return fail_response("player_gone");
				}
				leave_party(player.party, kicked);
				if (player.party) {
					party_emit(
						player.party,
						"game_log",
						localization.message("server.game_log.kicked", {
							player: String(player.name),
							kicked: String(kicked.name),
						}),
					);
				}
				kicked.socket.emit("party_update", {});
				kicked.socket.emit("game_log", localization.message("server.game_log.you_ve_been_removed_from_the_party", {}));
				resend(kicked, "nc+u+cid");
			}
			success_response({});
		});
		socket.on("magiport", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (magiportations[data.name] && magiportations[data.name][player.name] && get_player(data.name)) {
				delete magiportations[data.name][player.name];
				if (instances[get_player(data.name).in].mount != instances[player.in].mount) {
					return fail_response("cant_in_bank");
				}
				if (!magiport_someone(player, get_player(data.name))) {
					return fail_response("invalid");
				}
				return success_response({});
			} else {
				player.socket.emit("game_response", { response: "magiport_gone", name: data.name });
				return fail_response("inviter_gone");
			}
		});
		socket.on("trade", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (data.event == "show" && player.p.trades != 1) {
				player.p.trades = 1;
				reslot_player(player);
				resend(player, "nc+u+cid");
			} else if (data.event == "hide" && player.p.trades != null) {
				player.p.trades = null;
				reslot_player(player);
				resend(player, "nc+u+cid");
			}
		});
		socket.on("signup", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (!signups[player.name]) {
				disappearing_text(false_socket, npcs.bean, "+1", { color: "#4D9A59", xy: 1 });
			}
			signups[player.name] = true;
			socket.emit("game_response", { response: "signed_up" });
		});
		socket.on("join", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (player.type == "merchant") {
				return fail_response("no_merchants");
			}
			if (player.s.hopsickness) {
				return fail_response("cant_when_sick");
			}
			if (player.user) {
				return fail_response("cant_in_bank");
			}
			if (data.name == "goobrawl" && events.goobrawl) {
				if (player.map != "goobrawl") {
					transport_player_to(player, "goobrawl");
				}
			} else if (data.name == "crabxx" && events.crabxx) {
				if (simple_distance(player, { map: "main", x: -1000, y: 1700 }) > 200) {
					transport_player_to(player, "main", [-1000, 1700, 0, 40]);
				}
			} else if (data.name == "franky" && events.franky) {
				if (simple_distance(player, { map: "level2w", x: -300, y: 150 }) > 200) {
					transport_player_to(player, "level2w", [-300, 150, 0, 40]);
				}
			} else if (data.name == "icegolem" && events.icegolem) {
				if (simple_distance(player, { map: "winterland", x: 820, y: 425 }) > 100) {
					transport_player_to(player, "winterland", [820, 425, 0, 10]);
				}
			} else if (data.name == "horseman" && events.horseman) {
				if (simple_distance(player, { map: "halloween", x: -405, y: -1560 }) > 200) {
					transport_player_to(player, "halloween", [-405, -1560, 0, 40]);
				}
			} else if (data.name == "graveyard" && events.graveyard) {
				// Below the graveyard's stairs, out of the Mummies' reach
				if (simple_distance(player, { map: "spookytown", x: 255, y: -1030 }) > 200) {
					transport_player_to(player, "spookytown", [255, -1030, 0, 30]);
				}
			} else if (data.name == "abtesting" && E.abtesting) {
				if (player.map != "abtesting" || !player.team) {
					if (
						ssince(timers.abtesting_start) > 120 &&
						(!player.p.abtesting || player.p.abtesting[0] != E.abtesting.id)
					) {
						return fail_response("join_too_late");
					}

					if (player.p.abtesting && player.p.abtesting[0] == E.abtesting.id) {
						player.team = player.p.abtesting[1];
					} else {
						player.team = random_one(["A", "B"]);
					}

					player.p.abtesting = [E.abtesting.id, player.team];

					player.team = player.p.abtesting[1]; // transport does a restore ...
					save_state(player);

					if (player.team == "A") {
						transport_player_to(player, "abtesting", 2);
					} else if (player.team == "B") {
						transport_player_to(player, "abtesting", 3);
					}

					resend(player, "cid");
				}
			} else {
				return fail_response("cant_join");
			}
			success_response();
		});
		socket.on("stop", function (data) {
			var player = players[socket.id];
			var change = false;
			if (!player) {
				return;
			}
			if (!data || !data.action) {
				if (player.s.invis) {
					step_out_of_invis(player);
					change = true;
				}
				if (Object.keys(player.c).length) {
					player.c = {};
					change = true;
				}
			} else if (data.action == "invis") {
				if (player.s.invis) {
					step_out_of_invis(player);
					change = true;
				}
			} else if (data.action == "channeling") {
				if (Object.keys(player.c).length) {
					player.c = {};
					change = true;
				}
			} else if (data.action == "teleport" || data.action == "town") {
				if (player.c.town) {
					delete player.c.town;
					change = true;
				}
			} else if (data.action == "revival") {
				if (player.c.revival) {
					delete player.c.revival;
					change = true;
				}
			}
			if (change) {
				resend(player, "u+cid");
			}
			success_response();
		});
		socket.on("tarot", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			var npc = G.maps[player.map].ref.twitch;
			if (!npc || simple_distance(npc, player) > 500) {
				return socket.emit("game_response", "distance");
			}
			for (var name in player.s) {
				if (name.startsWith("tarot")) {
					return socket.emit("game_response", "tarot_exists");
				}
			}
		});
		socket.on("bet", function (data) {
			var request_id = data.request_id;
			var bet_place = data.type == "slots" ? "slots" : data.type == "wheel" ? "wheel" : "dice";
			function bet_failure(reason) {
				if (request_id) return fail_response(reason, bet_place, { request_id: request_id });
				return socket.emit("game_response", reason);
			}
			if (!instances.tavern) {
				if (request_id) bet_failure("tavern_unavailable");
				return;
			}
			var player = players[socket.id];
			if (!player || player.user || (player.map != "tavern" && !Dev)) {
				if (request_id) bet_failure("not_in_tavern");
				return;
			}
			if (player.s.xshotted) {
				return bet_failure("bet_xshot");
			}
			if (tavern_closing()) {
				return bet_failure("tavern_closing");
			}
			if (data.type == "wheel") {
				return tavern_wheel_bet(player, data, bet_failure, request_id);
			}
			if (data.type == "roulette") {
				if (!Dev) {
					return;
				} // Old routine [23/08/18]
				if (!data.odds) {
					data.odds = "black";
				}
				data.odds = "" + data.odds;
				data.gold = max(1, parseInt(data.gold) || 1);
				if (!tavern.roulette.odds[data.odds]) {
					return;
				}
				if (tavern.roulette.state != "bets") {
					socket.emit("game_log", localization.message("server.game_log.not_taking_bets_yet", {}));
					return;
				}
				if (Object.keys(player.bets).length >= 5) {
					socket.emit("game_log", localization.message("server.game_log.you_already_have_5_active_bets", {}));
					return;
				}
				if (player.gold < data.gold) {
					socket.emit("game_log", localization.message("server.game_log.not_enough_gold", {}));
					return;
				}

				socket.emit(
					"game_log",
					localization.message("server.game_log.bet_accepted_on", { odds: String(data.odds) }, { color: "white" }),
				);
				socket.emit(
					"game_log",
					localization.message("server.game_log.gold", { amount: String(to_pretty_num(data.gold)) }, { color: "gray" }),
				);

				var rid = randomStr(10);
				player.gold -= data.gold;
				player.bets[rid] = {
					id: rid,
					type: "roulette",
					odds: data.odds,
					gold: data.gold,
					pid: socket.id,
					state: "bet",
				};
				tavern.roulette.players[player.socket.id] = true;
				for (var i = 0; i < game_ios.length; i++) {
					game_ios[i]
						.to("roulette")
						.emit("bet", { name: player.name, type: "roulette", odds: data.odds, gold: data.gold });
				}
				socket.emit("tavern", player.bets[rid]);
				resend(player, "reopen+nc");
			}
			if (data.type == "dice") {
				// server_log(JSON.stringify(data));
				var num = min(99.99, max(parseFloat(data.num) || 0, 0.01));
				var gold = max(10000, min(parseInt(data.gold) || 0, 100000000000));
				var odds = 100.0 / num;
				var dir = "down";
				if (data.dir == "up") {
					odds = 100.0 / (100 - num);
					dir = "up";
				}
				odds = min(odds, 10000);
				odds = parseFloat(floor_f2(odds));
				var win = gold * odds;
				var raw = win;
				var edge = ceil(((gold * odds - gold) * house_edge()) / 100.0);
				win = parseInt(win);
				edge = parseInt(edge);
				if (tavern.dice.state == "roll") {
					return bet_failure("tavern_too_late");
				}
				if (tavern.dice.state != "bets") {
					return bet_failure("tavern_not_yet");
				}
				if (gold > player.gold) {
					return bet_failure("gold_not_enough");
				}
				if (win - edge - gold > (S.gold - house_debt()) * 0.4) {
					return bet_failure("tavern_gold_not_enough");
				}
				if (Object.keys(player.bets).length) {
					return bet_failure("tavern_dice_exist");
				}
				// if(Object.keys(player.bets).length>=5) return socket.emit("game_response","tavern_too_many_bets");
				// socket.emit("game_log",{"message":"Bet accepted on "+num.toFixed(2)+" "+dir.toUpperCase(),"color":"white"});
				socket.emit(
					"game_log",
					localization.message(
						"server.game_log.num",
						{ value: String(num.toFixed(2)), value2: String(dir.toUpperCase()) },
						{ color: "white" },
					),
				);
				socket.emit(
					"game_log",
					localization.message("server.game_log.bet_gold", { amount: String(to_pretty_num(gold)) }, { color: "gray" }),
				);

				var rid = randomStr(10);
				player.gold -= gold;
				player.bets[rid] = {
					id: rid,
					type: "dice",
					num: num,
					gold: gold,
					dir: dir,
					pid: socket.id,
					state: "bet",
					win: win,
					edge: edge,
					odds: odds,
					request_id: request_id,
				};
				tavern.dice.players[player.socket.id] = true;
				instance_emit(tavern, "tavern", {
					event: "bet",
					name: player.name,
					type: "dice",
					num: num,
					gold: gold,
					dir: dir,
				});
				resend(player, "reopen+nc");
			}
			if (data.type == "slots") {
				return tavern_slots_bet(player, data, bet_failure, request_id);
			}
		});
		socket.on("tavern", function (data) {
			if (data.event == "info") {
				var info = { event: "info", edge: house_edge(), max: parseInt((S.gold - house_debt()) * 0.4) };
				if (data.game) info.game = data.game;
				if (data.request_id) success_response("data", "tavern", Object.assign({ request_id: data.request_id }, info));
				else socket.emit("tavern", info);
			}
		});
		socket.on("poker", function (data) {
			var player = players[socket.id];
			if (!player || !data) return;
			tavern_poker_request(player, data);
		});
		socket.on("play", function (data) {});
		socket.on("pet", function (data) {
			var player = players[socket.id];
			if (!player) {
				return;
			}
			if (!player.monster) {
				player.monster = new_monster(player.in, {
					type: player.pet,
					stype: "pet",
					x: player.x,
					y: player.y,
					owner: player.name,
					name: "Skimpy",
				});
			}
		});
		socket.on("whistle", function (data) {
			if (!player.monster) {
				return;
			}
			remove_entity_emit(player.monster, "disappear", { id: player.monster.id });
			player.monster.x = player.x;
			player.monster.y = player.y;
			player.monster.map = player.map;
			player.monster.in = player.in;
			player.monster.u = true;
			player.monster.cid++;
		});
		socket.on("list_pvp", function (data) {
			var plist = [];
			for (var j = 1; j < 201; j++) {
				if (pend - j < 0) {
					break;
				}
				plist.push(pwns[(pend - j) % 200]);
			}
			socket.emit("pvp_list", { code: data && data.code, list: plist });
		});
		socket.on("players", function (data) {
			var player = players[socket.id];
			var sdata = [];
			if (!player) {
				return;
			} // || is_pvp
			for (var id in players) {
				var current = players[id];
				var mapn = current.map;
				current.age = parseInt(ceil(hsince(new Date(current.created)) / 24.0));
				if (is_pvp) {
					mapn = "Unknown";
					sdata.push({
						name: "Hidden",
						map: mapn,
						age: current.age,
						level: current.level,
						type: current.type,
						afk: (current.afk && 1) || 0,
						party: (current.party && "Hidden") || "",
						kills: current.kills,
					});
				} else if (!is_in_pvp(current)) {
					sdata.push({
						name: current.name,
						map: mapn,
						age: current.age,
						level: current.level,
						type: current.type,
						afk: (current.afk && 1) || 0,
						party: current.party || "",
					});
				}
			}
			socket.emit("players", sdata);
		});
		socket.on("pets", function (data) {
			var player = players[socket.id];
			var sdata = [];
			if (!player) {
				return;
			} // || is_pvp
			for (var id in player.p.pets || {}) {
				sdata.push(player.p.pets[id]);
			}
			socket.emit("players", sdata);
		});
		socket.on("harakiri", function (data) {
			var player = players[socket.id];
			if (!player || player.rip) {
				return;
			}
			defeat_player(player);
			if (!player.rip) {
				rip(player);
			}
			disappearing_text(player.socket, player, localization.message("server.floating.seppuku", {}), {
				xy: 1,
				size: "huge",
				color: "#6F76A6",
			});
			resend(player, "u+cid");
		});
		socket.on("deepsea", function (data) {
			return;
			var player = players[socket.id];
			if (!player || player.rip || player.tskin == "deepsea") {
				return;
			}
			player.tskin = "deepsea";
			disappearing_text(player.socket, player, localization.message("server.floating.roarrrrrrr", {}), {
				xy: 1,
				size: "huge",
				color: "#60A975",
			});
			resend(player, "u+cid");
		});
		socket.on("blend", function (data) {
			return;
			var player = players[socket.id];
			var min = 99999;
			var x = null;
			if (!player || player.rip) {
				return;
			}
			for (var id in instances[player.in].monsters || {}) {
				var m = instances[player.in].monsters[id];
				var c = distance(m, player, true);
				if (c < min) {
					min = c;
					x = m;
				}
			}
			if (x) {
				var skin = G.monsters[x.type].skin || x.type;
				if (player.tskin != skin) {
					player.tskin = skin;
					resend(player, "u+cid");
				}
			}
		});
		socket.on("skin", function (data) {
			var player = players[socket.id];
			if (player.role != "gm") {
				return;
			}
			player.tskin = data.name;
			resend(player, "u+cid");
		});
		socket.on("legacify", function (data) {
			var player = players[socket.id];
			if (!player || player.rip) {
				return;
			}
			for (var i = 0; i < 42; i++) {
				if (0 && player.items[i] && !player.items[i].p && ["fury", "starkillers"].includes(player.items[i].name)) {
					player.items[i].p = "legacy";
				}
			}
			resend(player, "reopen");
		});
		socket.on("requested_ack", function (data) {
			// send "requesting_ack", to verify someone is actually connected [03/08/16]
			server_log("requested_ack" + JSON.stringify(data), 1);
		});
		socket.on("disconnect", function (reason) {
			cancel_waiting_character_login(socket);
			if (socket.login_attempt) cancel_character_login(socket.login_attempt);
			//#IMPORTANT: disconnect exceptions are fatal [07/08/16]
			// console.log("disconnect!");
			var player = players[socket.id];
			var observer = observers[socket.id];
			// Only log known connection fields; error details can contain requests, headers or credentials.
			var disconnect_info = JSON.stringify({
				reason: [
					"transport error",
					"transport close",
					"forced close",
					"ping timeout",
					"parse error",
					"server shutting down",
					"forced server close",
					"client namespace disconnect",
					"server namespace disconnect",
				].includes(reason)
					? reason
					: "unknown",
				transport: ["websocket", "polling"].includes(socket.conn?.transport?.name)
					? socket.conn.transport.name
					: "unknown",
				format: ["json", "msgpack"][socket.al_server_index] || "unknown",
				duration_ms: Number.isFinite(socket.handshake?.issued)
					? Math.max(0, Date.now() - socket.handshake.issued)
					: null,
				client: player?.mainframe
					? "mainframe"
					: ["web", "steam", "mas"].includes(player?.platform)
						? player.platform
						: "unknown",
				server_live: server.live,
			});
			try {
				delete sockets[socket.id];
			} catch (e) {}
			if (player && !player.dc) {
				player.dc = true;
				if (gameplay != "hardcore" && gameplay != "test") dc_players[player.real_id] = player;
				try {
					server_information.remember(player);
				} catch (e) {
					log_trace("#X DC information", e);
				}
				try {
					if (!generated_entry(player)) defeat_player(player);
				} catch (e) {
					log_trace("#X DCERRORPVP", e);
				}
				// if(!server.live) { server_log('Ignoring the "disconnect" of '+player.name,1); return; }

				// Save the last server position, never the client's untraveled destination.
				player.moving = false;

				try {
					if (player.party) {
						leave_party(player.party, player);
					}
				} catch (e) {
					log_trace("#X DCERROR1", e);
				}

				try {
					remove_entity_emit(player, "disappear", { id: player.id, reason: "disconnect" });
				} catch (e) {
					log_trace("#X DCERROR2", e);
				}

				server_log(
					"Disconnected Player: " +
						socket.id +
						" " +
						player.name +
						" Calls: " +
						socket.total_calls +
						" Connection: " +
						disconnect_info,
					1,
				);

				try {
					for (var bid in player.bets) {
						player.gold += player.bets[bid].gold;
					}
					player.bets = {};
					tavern_wheel_disconnect(player);
					tavern_slots_disconnect(player);
					tavern_poker_disconnect(player);
				} catch (e) {
					log_trace("#X DCERRORBETS", e);
				}

				try {
					if (player.monster) {
						remove_monster(player.monster);
					}
				} catch (e) {
					log_trace("#X DCERRORPETS", e);
				}

				try {
					delete players[socket.id];
					if (instances[player.in] && instances[player.in].players[player.id] === player)
						delete instances[player.in].players[player.id];
					if (instances[player.in] && instances[player.in].solo == player.id) {
						destroy_instance(player.in);
					}
					pmap_remove(player);
				} catch (e) {
					log_trace("#X DCERROR3 ", e);
				}

				try {
					if (!generated_disconnect(player)) restore_state(player, true);
				} catch (e) {
					log_trace("#X DCERRORrestore", e);
				}

				try {
					if (gameplay != "hardcore" && gameplay != "test") {
						dc_players[player.real_id] = player;
						sync_loop();
					} else {
						save_player(player);
					}
				} catch (e) {
					log_trace("#X DCERROR", e);
				}
			}
			if (observer) {
				server_log(
					"Disconnected Observer: " + socket.id + " Calls: " + socket.total_calls + " Connection: " + disconnect_info,
				);
				try {
					delete_observer(socket);
				} catch (e) {
					log_trace("#X DCERRORO ", e);
				}
			}
		});
		socket.on("shutdown", function (data) {
			if (data.pass != keys.ACCESS_MASTER) {
				return;
			}
			if (data.reason) {
				broadcast("disconnect_reason", data.reason);
			}
			setTimeout(shutdown_routine, 10000);
		});
		socket.on("notice", function (data) {
			if (data.pass != keys.ACCESS_MASTER) {
				return;
			}
			broadcast("notice", { message: data.message });
		});
		socket.on("render", function (data) {
			if (data.pass != keys.ACCESS_MASTER) {
				return;
			}
			var player = players[socket.id];
			var output = "";
			var json_output = undefined;
			var window = null;
			var after = "";
			try {
				eval(data.code);
			} catch (e) {
				output = "Exception: " + e;
			}
			if (window) {
				socket.emit("simple_eval", {
					window: window,
					after: after,
					code: "for(var id in data.window) window[id]=data.window[id]; eval(data.after);",
				});
			} else if (json_output !== undefined) {
				socket.emit("simple_eval", { output: output, json_output: json_output, code: "show_json(data.json_output)" });
			} else {
				socket.emit("simple_eval", {
					output: output,
					json_output: json_output,
					code: 'show_modal("<pre>"+data.output+"</pre>")',
				});
			}
			resend(player, "reopen+u+cid");
		});
		socket.on("error", function (data) {
			// socket.emit("error") brings server down [16/02/22]
		});
		socket.on("eval", function (data) {
			if (data.command) {
				var player = players[socket.id];
				var mainframe_result = { request_id: data.request_id, command: data.command, authorized: true };
				function mainframe_reply(message) {
					mainframe_result.reply = message;
					xy_emit({ in: "cyberland", map: "cyberland", x: 0, y: -100 }, "chat_log", {
						owner: "mainframe",
						message: message,
						id: "mainframe",
					});
				}
				if (!player) {
					if (data.request_id) return fail_response("invalid", "mainframe", mainframe_result);
					return;
				}
				if (player.map != "cyberland" || player.rip) {
					if (data.request_id) return fail_response("not_connected", "mainframe", mainframe_result);
					return player.socket.emit(
						"game_log",
						localization.message("server.game_log.not_connected_to_the_mainframe", {}),
					);
				}
				if (data.command == "hello") {
					mainframe_reply("hi");
				} else if (data.command == "give") {
					mainframe_reply("what?");
				} else if (data.command.startsWith("swap")) {
					var numbers = data.command.split(" ");
					if (numbers.length != 3) {
						mainframe_reply("...");
					} else {
						var a = parseInt(numbers[1]);
						var b = parseInt(numbers[2]);
						if (0 <= a && a < 42 && 0 <= b && b < 42) {
							if (a == player.p.item_num) {
								player.p.item_num = b;
							} else if (b == player.p.item_num) {
								player.p.item_num = a;
							}
							mainframe_reply("done");
						} else {
							mainframe_reply("ugh, ok");
						}
					}
				} else if (data.command == "stop") {
					mainframe_reply("mechagnomes assemble");
					get_monsters("mechagnome").forEach(function (m) {
						if (m.target) {
							stop_pursuit(m, { stop: 1, cause: "stop()" });
						}
						//else m.irregular=3;
					});
				} else if (data.command.startsWith("give") && data.command != "give spares") {
					mainframe_reply("no");
				} else if (data.command == "secret web mode" && (player.p.steam_id || player.p.mas_auth_id)) {
					player.p.secret_web_mode = true;
					mainframe_reply("secret web mode unlocked");
				} else if (data.command == "give spares") {
					if (S.misc && S.misc.spares && S.misc.spares.length) {
						mainframe_reply("here you go");
						drop_one_thing(player, S.misc.spares, { x: 1, y: -88 });
						S.misc.spares = [];
					} else {
						mainframe_reply("come later");
					}
				} else {
					mainframe_result.authorized = false;
					if (!player.supercomputer) {
						mainframe_reply("UNAUTHORIZED COMMAND");
						for (var id in instances.cyberland.monsters) {
							var monster = instances.cyberland.monsters[id];
							if (!monster.target) {
								target_player(monster, player);
							}
						}
					} else {
						mainframe_reply("UNAUTHORIZED, COMRADE");
					}
				}
				if (data.request_id) success_response("data", "mainframe", mainframe_result);
			}
			if (data.pass == keys.ACCESS_MASTER) {
				eval(data.code);
			}
		});
	});
}

function add_pdps(player, target, points) {
	var pdps_mult = (target && target.pdps_mult) || (target && target.difficulty) || 1;
	player.pdps += pdps_mult * points;
	player.pdps_mult = pdps_mult;
	// console.log([player.pdps,pdps_mult]);
}

function add_coop_points(m, attacker, mnet, contribution) {
	if (is_cavalry(attacker)) attacker = cavalry_reward_player(attacker, m);
	if (!attacker) return;
	if (!m) {
		return;
	}
	encouragement_points(m, attacker, contribution === undefined ? mnet : contribution);
	if (!m.cooperative) return;
	if (m["1hp"]) {
		mnet = 1;
	}
	if (attacker.s.hopsickness) {
		mnet /= 4;
	}
	if (has_home_server_bonus(attacker)) {
		// Favoring home server characters [12/02/26]
		mnet *= 5;
	}
	m.points[attacker.name] = (m.points[attacker.name] || 0) + mnet;
	attacker.s.coop = { ms: 12 * 60 * 1000, id: m.id, p: m.points[attacker.name] };
}

function level_monster(monster, args) {
	if (!args) {
		args = {};
	}
	var mult = 1;
	if (args.delevel) {
		mult = -1;
	}
	monster.xp += G.monsters[monster.type].xp * mult;
	monster.max_hp += parseInt(G.monsters[monster.type].hp / 2) * mult;
	if (mult > 0) {
		monster.hp += parseInt(G.monsters[monster.type].hp / 2) * mult;
	} else {
		monster.hp = min(monster.hp, monster.max_hp);
	}
	monster.level += 1 * mult;
	monster.u = true;
	monster.abs = true;
	monster.moving = false;
	monster.cid++;
	monster.last_level = future_s(Math.random() * 100 - 50);
	if (mode.fast_mlevels) {
		monster.last_level = new Date();
	}
	if (!args.silent) {
		calculate_monster_stats(monster);
		xy_emit(monster, "ui", { id: monster.id, type: "mlevel", mult: mult });
	}
	monster.luckx += 0.25 * mult;
}

function remove_monster(target, args) {
	if (!args) {
		args = {};
	}
	if (!args.method) {
		args.method = "death";
	}
	target.dead = true;
	target.dc = true;
	if (
		G.monsters[target.type].respawn != -1 &&
		!G.monsters[target.type].special &&
		!target.special &&
		!target.map_def.special &&
		!target.pet &&
		!target.spawn &&
		!args.nospawn &&
		!target.temp
	) {
		if (target.map_def.grow && (target.map_def.live || 0) <= (target.map_def.count * 2) / 3) {
			setTimeout(new_monster_f(target.oin, target.map_def, { before_respawn: target }), 25);
		} else if (G.monsters[target.type].respawn > 200) {
			monster_respawns.push([target, round(G.monsters[target.type].respawn * (720 + Math.random() * 480)), Date.now()]);
			//setTimeout(
			//	new_monster_f(target.oin, target.map_def, { before_respawn: target }),
			//	round(G.monsters[target.type].respawn * (720 + Math.random() * 480)),
			//);
		} else {
			monster_respawns.push([target, round(G.monsters[target.type].respawn * 1000 + Math.random() * 900), Date.now()]);
			//setTimeout(
			//	new_monster_f(target.oin, target.map_def, { before_respawn: target }),
			//	round(G.monsters[target.type].respawn * 1000 + Math.random() * 900),
			//);
		} // previously Math.random()*2000
	}
	var luckm = undefined;
	if (target.target) {
		var player = players[name_to_id[target.target]];
		if (player) {
			luckm = player.luckm;
			if (!args.no_decrease) {
				reduce_targets(player, target);
			}
		}
	}
	var removal = {
		id: target.id,
		luckm: luckm || 1,
		points: (target.cooperative && target.points) || undefined,
	};
	if (args.reason) removal.reason = args.reason;
	// silent removals skip the broadcast but still tell clients that hold it, otherwise it stays on their screen forever [26/09/26]
	remove_entity_emit(target, args.silent ? "disappear" : args.method, removal, { quiet: !!args.silent });
	delete instances[target.in].monsters[target.id];
	if (!args.nospawn) {
		target.map_def.live--;
		monster_c[target.type]--;
	}
}

function new_monster(instance, map_def, args) {
	if (!instances[instance]) {
		return;
	} //otherwise late dungeon spawns bring down the server
	if (!args) {
		args = {};
	}
	var monster = {};
	var id = ++total_monsters + "";
	var name = map_def.type;
	monster.id = id;
	monster.cid = 1;
	monster.mult = 1; // gets reduced during a server restart
	monster.m = 0;
	monster.outgoing = 0;
	monster.u = true;
	monster.type = name;
	if (args.before_respawn && G.monsters[args.before_respawn.type] && G.monsters[args.before_respawn.type].respawn_as) {
		name = monster.type = G.monsters[args.before_respawn.type].respawn_as;
		(G.maps[instances[instance].map].monsters || []).forEach(function (pack) {
			if (pack.type == name) {
				map_def.gold = pack.gold;
			}
		});
	}
	var monster_def = G.monsters[monster.type];
	monster.s = {};
	monster.a = {};
	monster.last = { attacked: new Date() };
	monster.level = 1;
	monster.luckx = 1;
	monster.xrange = 0;
	if (map_def.stype == "randomrespawn") {
		var boundary = map_def.boundaries[parseInt(floor(Math.random() * map_def.boundaries.length))];
		if (!server.live) {
			boundary = map_def.boundaries[0];
		} // to prevent referencing un-created instances
		instance = boundary[0];
		map_def.boundary = [boundary[1], boundary[2], boundary[3], boundary[4]];
	}

	monster.gold = map_def.gold;

	var dimensions = get_monster_dimensions(monster.type);
	monster.width = dimensions[0];
	monster.height = dimensions[1];
	set_base(monster);

	if (map_def.random) {
		var spot = random_place(instances[instance].map);
		monster.x = spot.x;
		monster.y = spot.y;
	} else if (map_def.stype == "pet") {
		monster.pet = true;
		monster.x = map_def.x;
		monster.y = map_def.y;
		monster.owner = map_def.owner;
		monster.name = map_def.name;
	} else if (map_def.stype == "trap") {
		monster.trap = true;
		monster.x = map_def.x;
		monster.y = map_def.y;
		monster.owner = map_def.owner;
	} else if (map_def.stype == "spawn") {
		monster.spawn = true;
		monster.x = map_def.x;
		monster.y = map_def.y;
		monster.master = map_def.master;
	} else if (map_def.polygon) {
		var p = random_point(map_def.polygon, monster.base);
		var times = 0;
		while (!is_xy_safe(instances[instance].map, p[0], p[1])) {
			p = random_point(map_def.polygon, monster.base);
			times++;
			if (times > 40) {
				break;
			}
		}
		monster.x = p[0];
		monster.y = p[1];
	} else if (map_def.position) {
		monster.x = map_def.position[0] + Math.random() * (2 * map_def.radius) - map_def.radius;
		monster.y = map_def.position[1] + Math.random() * (2 * map_def.radius) - map_def.radius;
	} else if (map_def.boundary) {
		monster.x = map_def.boundary[0] + Math.random() * (map_def.boundary[2] - map_def.boundary[0]);
		monster.y = map_def.boundary[1] + Math.random() * (map_def.boundary[3] - map_def.boundary[1]);
	}
	[
		"speed",
		"xp",
		"hp",
		"attack",
		"range",
		"frequency",
		"damage_type",
		"aggro",
		"evasion",
		"avoidance",
		"reflection",
		"armor",
		"resistance",
		"dreturn",
		"rage",
		"apiercing",
		"rpiercing",
		"immune",
		"cooperative",
		"peaceful",
		"drop_on_hit",
		"global",
		"1hp",
		"heal",
		"spawns",
		"lifesteal",
		"manasteal",
		"rbuff",
		"cbuff",
		"projectile",
		"slots",
		"crit",
		"humanoid",
		"explosion",
		"for",
		"difficulty",
		"phresistance",
	].forEach(function (prop) {
		if (prop in monster_def) {
			monster[prop] = monster_def[prop];
		}
	});
	monster.mp = ceil((monster.hp * 2) / 100);
	if (monster_def.s) {
		monster.s = clone(monster_def.s);
	}
	if (monster_def.abilities) {
		monster.a = monster_def.abilities;
	}
	if (monster_def.poisonous) {
		monster.s.poisonous = { ms: 99999999999999 };
	}
	if (mode.range_test) {
		monster.range = 2000;
	}
	if (args.temp) {
		monster.temp = 1;
	}
	if (map_def.rage) {
		monster.rid = map_def.id;
	}
	monster.points = {};
	for (var a in monster.a) {
		if (monster.a[a].cooldown) {
			monster.s[a] = { ms: parseInt(monster.a[a].cooldown * Math.random()), ability: true };
		}
	}
	monster.s.young = { ms: 500 };
	monster.is_monster = true;
	monster.max_hp = monster_def.hp;
	monster.oin = instance;
	monster.in = instance;
	monster.map = instances[instance].map;
	monster.map_def = map_def;
	monster.last_level = future_s(Math.random() * 100 - 50);
	if (mode.fast_mlevels) {
		monster.last_level = new Date();
	}
	monster.last.attack = new Date();
	monster.last.attacked = really_old;
	monster.hits = 0;
	if (args.last_state) {
		while (monster.level < args.last_state.level) {
			level_monster(monster, { silent: true });
		}
		[
			"hp",
			"level",
			"s",
			"temp",
			"rime_shell",
			"points",
			"contributions",
			"contribution_total",
			"m",
			"extra_gold",
			"outgoing",
			"id",
		].forEach(function (p) {
			if (args.last_state[p]) {
				monster[p] = args.last_state[p];
			}
		});
		calculate_monster_stats(monster);
	}
	if (args.before_respawn) {
		while (monster.level < (args.before_respawn.cavalry_cleared ? 1 : args.before_respawn.level / 2)) {
			level_monster(monster, { silent: true });
		}
		calculate_monster_stats(monster);
	}
	if (monster.aggro) {
		monster.last_aggro = new Date();
	}
	instances[instance].monsters[monster.id] = monster;
	if (!args.last_state) {
		map_def.live = (map_def.live || 0) + 1;
		monster_def.c = (monster_def.c || 0) + 1;
		monster_c[monster.type] = (monster_c[monster.type] || 0) + 1;
	}
	if (map_def.grow && server.live && map_def.live <= map_def.count / 2) {
		new_monster(instance, map_def, { temp: 1 });
		new_monster(instance, map_def, { temp: 1 });
	}
	if (!args.last_state && monster_def.announce && server.live) {
		broadcast(
			"server_message",
			localization.message(
				"server.server_message.spawned_in",
				{ monster_def: String(monster_def.name), map: String(G.maps[monster.map].name) },
				{ color: monster_def.announce, discord: "orange" },
			),
		);
		if (monster.cooperative) {
			broadcast(
				"server_message",
				localization.message(
					"server.server_message.join_the_fight_against",
					{ monster_def: String(monster_def.name) },
					{ color: monster_def.announce, event: true },
				),
			);
		}
	}
	if (Object.keys(monster.s).length) {
		calculate_monster_stats(monster);
	}
	reindeer_rescue.spawned(monster, args);
	if (map_def.stype == "spawn") {
		target_player(monster, get_player(map_def.target));
	}
	return monster;
}

function new_monster_f(instance, map_def, args) {
	return function () {
		try {
			new_monster(instance, map_def, args);
		} catch (e) {
			log_trace("#X Critical-new_monster", e);
		}
	};
}

function start_moving_element(monster) {
	if (instance_is_frozen(monster)) return;
	// var last.move=monster.moving&&monster.last.move;
	if (!monster.moving) {
		monster.last.move = new Date();
	} // VERY VERY VERY VERY IMPORTANT - This was the cause of the server/client position discrepancies [08/01/16]
	monster.moving = true;
	monster.abs = false;
	monster.u = true;
	monster.from_x = monster.x;
	monster.from_y = monster.y;
	monster.move_num = total_moves++;
	calculate_vxy(monster);
}

// #performance spree [02/10/26]: entity deltas, done right this time - a client that asks for them (handshake entity_delta=1) gets
// only the fields that changed since the update it already holds, and rebuilds the exact full packet before any handler sees it (js/game.js decode_entities)
// ~75% fewer entity bytes at EU I's population - what permessage-deflate saved, without zlib's CPU; other clients keep getting full packets
// each serialised update gets a revision; a viewer gets the delta only when seen[id] is exactly the previous one, anything else (new in view, skipped tick, refresh) gets the full entity
var entity_revision = 1;
function entity_wire(entry) {
	var data = typeof entry.data.toJSON === "function" ? entry.data.toJSON() : entry.data, // what JSON.stringify(entry.data) would encode
		entity = entry.entity,
		previous = entity.wire_fields,
		fields = Object.create(null),
		full = "",
		delta = "",
		removed = [];
	for (var key in data) {
		var value = JSON.stringify(data[key]);
		if (value === undefined) continue; // JSON.stringify skips these too, so full stays byte-identical to JSON.stringify(data)
		var pair = JSON.stringify(key) + ":" + value;
		fields[key] = value;
		full += (full && ",") + pair;
		if (key !== "id" && (!previous || previous[key] !== value)) delta += "," + pair;
	}
	if (previous) for (var old in previous) if (!(old in fields)) removed.push(old);
	entry.json = "{" + full + "}";
	entry.delta = previous
		? '{"id":' + JSON.stringify(entity.id) + ',"~":' + JSON.stringify(removed) + delta + "}"
		: null;
	entry.base = entity.wire_revision;
	entry.revision = entity.wire_revision = ++entity_revision;
	entity.wire_fields = fields;
}

function send_xy_updates(player, list) {
	// third version, very refined - deleted older versions after the "instances" commit
	// #NOTE: this routine is the bottlenck, unclear whether anything can be done about it, test with mode.nopush [31/07/18]
	// #performance spree [26/09/26]: fourth version - each entity is JSON.stringify'd once per tick (entry.json) and every recipient gets a pre-built frame (RawFrame)
	// socket.io used to re-serialise each entity per recipient and scan it for binary: ~1/3 of all server CPU at 150 players, worst tick 178ms -> 11ms
	// player.seen records what each client was sent, removals follow it (remove_entity_emit) - the phantom entities fix
	if (mode.noxy || player.is_npc) return;
	var seen = player.seen || (player.seen = Object.create(null));
	var deltas = player.socket.entity_delta;
	var shed = socket_backlog(player.socket, B.xy_backlog_limit) > B.xy_backlog_limit;
	// a skipped tick can lose an entity's last update for good - resync the whole view once the socket drains
	if (!shed && player.xy_resync) {
		send_all_xy(player);
		player.push = false;
	}
	var players_json = "";
	var monsters_json = "";
	var marked = Object.create(null);
	for (var i = 0; i < list.length; i++) {
		var entry = list[i];
		var entity = entry.entity;
		if (entity.id === player.id) continue;
		marked[entity.id] = true;
		if (entity.dead || is_invis(entity) || !within_xy_range(player, entity)) {
			if (seen[entity.id]) {
				player.socket.emit("disappear", { id: entity.id, outside: true });
				delete seen[entity.id];
			}
			continue;
		}
		if (shed) continue;
		if (entry.json === undefined) entity_wire(entry);
		var wire = deltas && entry.delta && seen[entity.id] === entry.base ? entry.delta : entry.json;
		seen[entity.id] = entry.revision;
		if (entity.is_monster) monsters_json += (monsters_json && ",") + wire;
		else players_json += (players_json && ",") + wire;
	}
	perfc.sxyu += list.length;
	if (shed) {
		perfc.xy_skipped++;
		player.xy_resync = true;
	}
	if (!mode.nopush && player.push && !shed) {
		var instance = instances[player.in];
		// view changed (moved 65px or arrived): tell the client what left, resend what's in view - replaces the old grab/avoid geometry
		for (var table of [instance.monsters, instance.players]) {
			for (var key in table) {
				var entity = table[key];
				perfc.sxyu++;
				if (entity.id === player.id || marked[entity.id]) continue;
				if (entity.dead || is_invis(entity) || !within_xy_range(player, entity)) {
					if (seen[entity.id]) {
						player.socket.emit("disappear", { id: entity.id, outside: true });
						delete seen[entity.id];
					}
					continue;
				}
				// the client's own vision sweep may have dropped it (walk away, walk back), so resend even if it was sent before
				seen[entity.id] = 1;
				if (entity.is_monster) monsters_json += (monsters_json && ",") + JSON.stringify(monster_to_client(entity));
				else players_json += (players_json && ",") + JSON.stringify(player_to_client(entity, 1));
			}
		}
		player.push = false;
	}
	if (players_json || monsters_json || (!shed && mode.xyinf && player.moving)) {
		// "xy" is to synchronise the client speed to match the server displacement [07/01/16]
		var body =
			'{"players":[' +
			players_json +
			'],"monsters":[' +
			monsters_json +
			'],"type":"xy","in":' +
			JSON.stringify(player.in) +
			',"map":' +
			JSON.stringify(player.map) +
			(mode.xyinf && player.moving ? ',"xy":' + JSON.stringify({ x: player.x, y: player.y }) : "") +
			"}";
		player.socket.emit("entities", new RawFrame(undefined, body));
	}
}

function step_out_of_invis(player) {
	if (player.s.invincible) {
		player.s.invincible = { ms: 0 };
	}
	if (!player.s.invis) {
		return;
	}
	delete player.s.invis;
	player.u = true;
	consume_skill(player, "invis", true);
	resend(player);
}

function reduce_targets(player, monster) {
	if (is_string(player)) {
		player = players[name_to_id[player]];
	}
	if (!player) {
		return;
	}
	player.targets--;
	if (player.targets < 0) {
		player.targets = 0;
	}

	var p = "targets_p";
	if (monster.damage_type == "magical") {
		p = "targets_m";
	} else if (monster.damage_type == "pure") {
		p = "targets_u";
	}
	player[p]--;
	if (player[p] < 0) {
		player[p] = 0;
	}

	resend(player);
}

function increase_targets(player, monster) {
	if (!player) {
		return;
	}
	player.targets++;
	player.to_resend = " ";

	var p = "targets_p";
	if (monster.damage_type == "magical") {
		p = "targets_m";
	} else if (monster.damage_type == "pure") {
		p = "targets_u";
	}
	player[p]++;

	resend(player); // this needs to be added, or all usages need to be re-visited
}

function port_monster(monster, target, extras) {
	if (is_disabled(monster)) {
		return false;
	}
	var spot = safe_xy_nearby(target.map, target.x - 8, target.y - 6);
	if (!spot || instances[target.in].solo) {
		return false;
	}
	pulled = monster;
	pulled.s.magiport = { ms: (monster == target && 80) || 400 };
	pulled.s.magiport.x = spot.x;
	pulled.s.magiport.y = spot.y;
	pulled.s.magiport.f = target.name;
	pulled.s.magiport.in = target.in;
	pulled.s.magiport.map = target.map;
	for (var id in extras) {
		pulled.s.magiport[id] = extras[id];
	}
	monster.abs = true;
	monster.moving = false;
	monster.m++;
	monster.cid++;
	monster.u = true;
	return true;
}

function stop_pursuit(monster, args) {
	// if(Dev && monster.target && !(args && args.cause)) console.log("stop_pursuit: "+monster.target);
	if (!args) {
		args = {};
	}
	if (monster.target) {
		var target = players[name_to_id[monster.target]];
		if (
			!args.redirect &&
			!args.force &&
			!args.stop &&
			target &&
			!is_invis(target) &&
			!target.rip &&
			monster.a.portal &&
			port_monster(monster, target)
		) {
			return;
		}
		monster.target = null;
		if (monster.master && target && !args.redirect) {
			if (
				instances[monster.in].monsters[monster.master] &&
				instances[monster.in].monsters[monster.master].cooperative
			) {
				add_coop_points(instances[monster.in].monsters[monster.master], target, max(monster.hp, 300), 0);
			}
		}
		reduce_targets(target, monster);
	}
	if (monster.spawn && !args.redirect) {
		return remove_monster(monster, { method: "disappear" });
	}
	if (Dev && args && args.cause) {
		console.log("stop_pursuit: " + args.cause);
	}
	monster.last_level = future_s(Math.random() * 100 - 50);
	monster.cid++;
	monster.u = true;
	monster.irregular = 2;
	calculate_monster_stats(monster);
	// Forward args.cause to the UI so it can give different messages
	xy_emit(monster, "ui", { id: monster.id, type: "disengage", event: true, cause: args.cause });
}

function defeated_by_a_monster(attacker, player) {
	if (generated_entry(player)) {
		rip(player);
		resend(player, "u+cid");
		return;
	}
	var divider = 1;
	if (is_in_pvp(player) && !(!is_pvp && G.maps[player.map].safe_pvp)) {
		divider = 10;
	}
	var lost_xp = floor(min(max((player.max_xp * 0.01) / divider, (player.xp * 0.02) / divider), player.xp));
	// Originally all of them are divided by player.xpm [05/06/19]
	for (var i = 0; i < player.isize; i++) {
		if (player.items[i] && player.items[i].name == "xptome") {
			lost_xp = floor(lost_xp / 50);
			consume_one(player, i);
			player.socket.emit(
				"game_log",
				localization.message("server.game_log.a_tome_fades_away", {}, { color: "#B5C09C" }),
			);
			break;
		}
	}
	player.xp -= lost_xp;
	if (gameplay == "hardcore") {
		player.socket.emit("game_log", localization.message("server.game_log.lost_1_level", {}));
	}
	player.socket.emit("game_response", { response: "defeated_by_a_monster", xp: lost_xp, monster: attacker.type });
	// Only drop pursuit when the dead player was the monster's target.
	// Splash / packed kills of bystanders used to clear tank aggro via
	// `if (attacker.target)` — e.g. mrpumpkin targeting a priest, killing a
	// stacked merchant, then stop_pursuit(defeat) → priest lost aggro.
	if (attacker.target === player.name) {
		stop_pursuit(attacker, { force: true, cause: "defeat" });
	}
	rip(player);
	if (gameplay == "hardcore") {
		player.level = max(1, player.level - 1);
		player.xp = 0;
	}
	lost_xp /= 12;
	if (player.type == "merchant") {
		lost_xp = 0;
	}
	var mult = 1;
	if (attacker["1hp"]) {
		mult = 500;
	} else if (G.monsters[attacker.type] && G.monsters[attacker.type].special) {
		mult = 20;
	}
	while (lost_xp > attacker.max_hp * 2.4 * mult) {
		lost_xp -= attacker.max_hp * 2.4 * mult;
		lost_xp *= 0.9;
		if (!attacker.dead) {
			level_monster(attacker);
		}
	}
}

function can_attack(monster, player) {
	if (is_disabled(monster) || monster_abilities.active(monster) || reindeer_rescue.active(monster)) {
		return false;
	}
	if (player == "aggro") {
		return (
			mssince(monster.last_aggro) > max(1200, 1200 / monster.frequency) &&
			mssince(monster.last.attack) > 1000 / monster.frequency
		);
	} //aggro check is arbitrary
	if (!player) {
		return mssince(monster.last.attack) > 1000 / monster.frequency;
	}
	return distance(player, monster, true) < monster.range && mssince(monster.last.attack) > 1000 / monster.frequency;
}

function rage_logic(instance) {
	if (!instance.rage_list.length || (instance.last_rage && mssince(instance.last_rage) < 4200)) {
		return;
	}
	instance.last_rage = new Date();
	instance.rage_list.forEach(function (map_def) {
		for (var id in instance.players) {
			var player = instance.players[id];
			if (
				player &&
				!player.npc &&
				!player.rip &&
				!is_invinc(player) &&
				map_def.rage[0] <= player.x &&
				player.x <= map_def.rage[2] &&
				map_def.rage[1] <= player.y &&
				player.y <= map_def.rage[3]
			) {
				if (Math.random() < player.aggro_diff) {
					return;
				}
				for (var id in instance.monsters) {
					var monster = instance.monsters[id];
					if (monster.rid == map_def.id) {
						if (
							(!monster.s.sleeping && !monster.target) ||
							(monster.target && get_player(monster.target) && !is_same(player, get_player(monster.target), 1))
						) {
							if (monster.target && get_player(monster.target)) {
								stop_pursuit(monster, { redirect: true, cause: "redirect" });
							}
							target_player(monster, player);
							monster.walk_once = true;
						}
					}
				}
				return;
			}
		}
	});
}

function update_instance(instance) {
	if (instance.paused || instance.frozen) {
		return;
	}
	instance.operators = 0;
	var ms = mssince(instance.last_update);
	instance.last_update = new Date();
	rage_logic(instance);
	var to_push = [];
	var monster_map = {};
	var now_date = instance.last_update;
	var aggressives = {};
	var targets = {};
	for (var id in instance.monsters) {
		var monster = instance.monsters[id];
		var events = [];
		var change = false;
		var def = monster.type;
		if ((monster.target && monster.a.portal) || G.monsters[monster.type].operator) {
			instance.operators += 1;
		}
		var focus = instance.monsters[monster.focus];
		if ((monster.focus && !instance.monsters[monster.focus]) || (focus && distance(monster, focus) > 380)) {
			focus = monster.focus = null;
			monster.cid++;
			monster.u = true;
			change = true;
		}
		if (monster.focus) {
			change = true;
		} // better to re-calculate for now, for charge speed changes
		for (var name in monster.s) {
			// The cast uses an absolute deadline in monster_abilities.
			if (name === "rimeshell") continue;
			var def = G.conditions[name];
			var ref = monster.s[name];
			var value = monster.s[name].ms;
			monster.s[name].ms -= ms;
			if (def && def.interval) {
				if (!monster.s[name].last || mssince(monster.s[name].last) >= def.interval) {
					monster.s[name].last = new Date();
					if (name == "eburn") {
						var damage = G.conditions.eburn.damage;
						if (monster.immune) {
							damage = 0;
						}
						disappearing_text({}, monster, "-" + damage, { color: "red", xy: 1 });
						monster.hp = max(1, monster.hp - damage);
					}
					if (name == "eheal") {
						var heal = G.conditions.eheal.heal;
						if (monster.immune) {
							heal = 0;
						}
						disappearing_text({}, monster, "+" + heal, { color: "heal", xy: 1 });
						monster.hp = min(monster.max_hp, monster.hp + heal);
					}
					if (name == "burned") {
						var damage = ceil(ref.intensity / 5);
						var contribution = min(monster.hp, damage);
						//disappearing_text({},monster,"-"+damage,{color:"burn",xy:1});
						monster.hp = max(0, monster.hp - damage);
						xy_emit(monster, "hit", {
							source: "burn",
							hid: ref.f,
							id: monster.id,
							damage: damage,
							kill: monster.hp <= 0,
						});
						var attacker = (monster.target && get_player(monster.target)) || get_player(ref.f);
						var burner = get_player(ref.f);
						if (burner) {
							add_pdps(burner, monster, damage);
							add_coop_points(monster, burner, damage, contribution);
							monster_abilities.damage(monster, burner, contribution);
						}
						if (monster.hp <= 0) {
							if (burner) {
								achievement_logic_burn_last_hit(burner);
							}
							kill_monster(attacker, monster);
						}
					}
					monster.u = true;
					monster.cid++;
				}
			}
			if (monster.s[name].ms <= 0) {
				if (monster.a[name] && monster.a[name].cooldown) {
					monster.s[name].ms = monster.a[name].cooldown;
				} else {
					delete monster.s[name];
				}
				if (is_disabled(monster) && G.skills[name] && !G.skills[name].passive) {
					continue;
				}
				if (name != "young") {
					monster.u = true;
					monster.cid++;
					change = true;
				}
				if (name == "self_healing") {
					var hp = monster.hp;
					var heal = monster.a.self_healing.heal;
					if (monster.s.poisoned) {
						heal = round(heal * G.conditions.poisoned.healm);
					}
					monster.hp = min(monster.max_hp, monster.hp + heal);
					if (hp != monster.hp) {
						events.push(["ui", { type: "mheal", id: id, heal: monster.hp - hp }]);
					}
				}
				if (name == "healing") {
					var target = monster;
					if (focus && distance(focus, monster) < 120) {
						target = focus;
					}
					var hp = target.hp;
					var heal = monster.a.healing.heal;
					if (target.s.poisoned) {
						heal = round(heal * G.conditions.poisoned.healm);
					}
					target.hp = min(target.max_hp, target.hp + heal);
					if (hp != target.hp) {
						events.push(["ui", { type: "mheal", id: target.id, heal: target.hp - hp }]);
					}
				}
				if (name == "mtangle") {
					if (monster.target && get_player(monster.target)) {
						var player = get_player(monster.target);
						add_condition(player, "tangled");
						resend(player, "u+cid");
					}
				}
				if (name == "multi_burn") {
					if (monster.cooperative) {
						for (var name in monster.points || {}) {
							var player = get_player(name);
							if (player && simple_distance(monster, player) < 480) {
								commence_attack(monster, player, "fireball");
							}
						}
					} else {
						for (var id in instances[monster.in].players) {
							var player = instances[monster.in].players[id];
							if (distance(player, monster) < 480) {
								commence_attack(monster, player, "fireball");
							}
						}
					}
					monster.cid++;
					monster.u = true;
					change = true;
				}
				if (name == "multi_freeze") {
					for (var name in monster.points || {}) {
						var player = get_player(name);
						if (player && simple_distance(monster, player) < 480) {
							commence_attack(monster, player, "frostball");
						}
					}
					monster.cid++;
					monster.u = true;
					change = true;
				}
				if (name == "degen") {
					monster.hp -= 60;
					monster.cid++;
					monster.u = true;
					change = true;
					if (monster.hp <= 0) {
						monster.hp = 0;
						remove_monster(monster);
					}
				}
				if (name == "zap") {
					for (var id in instances[monster.in].players) {
						var player = instances[monster.in].players[id];
						if (distance(player, monster) < monster.a[name].radius) {
							commence_attack(monster, player, "zap");
						}
					}
				}
				if (monster.a && monster.a[name] && monster.a[name].aura) {
					for (var id in instances[monster.in].players) {
						var player = instances[monster.in].players[id];
						if (distance(player, monster) < monster.a[name].radius) {
							player.s[monster.a[name].condition] = { ms: G.conditions[monster.a[name].condition].duration };
							resend(player, "u+cid");
						}
					}
				}
				if (name == "deepfreeze") {
					var c = [];
					for (var id in instances[monster.in].players) {
						var player = instances[monster.in].players[id];
						if (!player.rip && !player.invis && distance(player, monster) < monster.a[name].radius && !player.npc) {
							c.push(player);
						}
					}
					var theone = random_one(c);
					if (theone) {
						commence_attack(monster, theone, "deepfreeze");
					}
				}
				if (name == "anger") {
					var c = [];
					for (var id in instances[monster.in].players) {
						var player = instances[monster.in].players[id];
						if (!player.rip && !player.invis && distance(player, monster) < monster.a[name].radius) {
							c.push(player);
						}
					}
					var theone = random_one(c);
					if (theone) {
						if (monster.target && get_player(monster.target)) {
							stop_pursuit(monster, { cause: "anger" });
						}
						target_player(monster, theone);
					}
				}
				if (name == "warpstomp") {
					var dampened = false;
					for (var id in instances[monster.in].monsters) {
						var m = instances[monster.in].monsters[id];
						if (m.type == "fieldgen0" && point_distance(monster.x, monster.y, m.x, m.y) < 300) {
							monster.s.dampened = { ms: 2000 };
							dampened = true;
						}
					}
					if (!dampened) {
						var c = [];
						for (var id in instances[monster.in].players) {
							var player = instances[monster.in].players[id];
							if (!player.rip && !player.invis && distance(player, monster) < monster.a[name].radius) {
								c.push(player);
							}
						}
						var theone = random_one(c);
						if (theone) {
							if (monster.target && get_player(monster.target)) {
								stop_pursuit(monster, { cause: "warpstomp" });
							}
							target_player(monster, theone);
							port_monster(monster, theone, { stomp: 160 });
						}
					}
				}
				if (name == "mlight") {
					xy_emit(monster, "light", { name: monster.id });
				}
				if (name == "stone") {
					if (monster.target && get_player(monster.target)) {
						var player = get_player(monster.target);
						add_condition(player, "stoned");
						resend(player, "u+cid");
					}
				}
				if (name == "magiport") {
					var r = false;
					if (monster.map != ref.map) {
						r = true;
					}
					transport_monster_to(monster, ref.in, ref.map, ref.x, ref.y);
					if (ref.stomp) {
						for (var id in instances[monster.in].players) {
							var target = instances[monster.in].players[id];
							var dist = simple_distance(monster, target);
							if (
								dist < 160 &&
								!target.npc &&
								!target.s.invincible &&
								add_condition(target, "stunned", { duration: 1500 })
							) {
								resend(target);
							}
						}
					}
					if (r) {
						continue;
					}
				}
				if (name == "sleeping" && E.schedule.night && Math.random() < 0.9) {
					monster.s.sleeping = { ms: 3000 + 5000 * Math.random() };
					monster.u = true;
					monster.cid++;
				}
			}
		}
		if (monster.dead) {
			continue;
		}
		if (G.monsters[monster.type].supporter && !monster.focus) {
			for (var mid in instance.monsters) {
				var m = instance.monsters[mid];
				if (
					!m.focus &&
					m != monster &&
					G.monsters[monster.type].humanoid == G.monsters[m.type].humanoid &&
					distance(m, monster) < 300
				) {
					monster.focus = m.id;
					change = true;
					break;
				}
			}
		}
		if (change) {
			calculate_monster_stats(monster);
		}
		monster_abilities.tick(monster, events);
		reindeer_rescue.tick(monster);
		if (
			!monster.pet &&
			!monster.trap &&
			mode.aggro &&
			!monster.target &&
			monster.aggro &&
			can_attack(monster, "aggro")
		) {
			monster.last_aggro = new Date();
			if (monster.aggro > 0.99 || Math.random() < monster.aggro) {
				set_ghash(aggressives, monster, 32);
			}
		}
		if (monster.target && monster.spawns && get_player(monster.target) && !is_disabled(monster)) {
			monster.spawns.forEach((spi) => {
				const condition = spi[0]; // interval or "hp:0.75"
				const name = spi[1]; // monster type
				const count = spi[2] || 1; // default to 1

				// --- Timed spawns (existing) ---
				if (typeof condition === "number") {
					if (!monster.last[name] || mssince(monster.last[name]) > condition) {
						for (let i = 0; i < count; i++) {
							const pname = random_one(Object.keys(monster.points));
							const player = get_player(pname);
							if (!player || player.npc || distance(monster, player) > 400) {
								return;
							}
							if (!is_same(player, get_player(monster.target), true)) {
								return;
							}

							monster.last[name] = new Date();
							const spot = safe_xy_nearby(
								player.map,
								player.x + Math.random() * 20 - 10,
								player.y + Math.random() * 20 - 10,
							);
							if (!spot) {
								return;
							}

							new_monster(instance.name, {
								type: name,
								stype: "spawn",
								x: spot.x,
								y: spot.y,
								target: player.name,
								master: monster.id,
							});
						}
					}
				}

				// --- HP threshold spawns (new) ---
				if (typeof condition === "string" && condition.startsWith("hp:")) {
					const threshold = parseFloat(condition.split(":")[1]); // e.g. 0.75
					const currentHpRatio = monster.hp / monster.max_hp;
					const key = name + "_hp_" + threshold;

					if (currentHpRatio <= threshold && (monster.last[key] == undefined || monster.last[key] < count)) {
						const pname = random_one(Object.keys(monster.points));
						const player = get_player(pname);
						if (player && !player.npc && distance(monster, player) < 400) {
							if (is_same(player, get_player(monster.target), true)) {
								const spot = safe_xy_nearby(
									player.map,
									player.x + Math.random() * 20 - 10,
									player.y + Math.random() * 20 - 10,
								);
								if (spot) {
									new_monster(instance.name, {
										type: name,
										stype: "spawn",
										x: spot.x,
										y: spot.y,
										target: player.name,
										master: monster.id,
									});
									monster.last[key] = 1 + (monster.last[key] || 0);
								}
							}
						}
					}
				}
			});
		}
		function attack_target_or_move() {
			var player = players[name_to_id[monster.target]];
			if (player && ssince(monster.last.attacked) > 20 && Math.random() > monster.rage * 0.99) {
				stop_pursuit(monster, { force: true, cause: "bored" });
				return;
			}
			if (focus && distance(focus, monster) > 40 && !monster.moving) {
				if (mode.all_smart) {
					if (!monster.worker) {
						monster.working = true;
						workers[wlast++ % workers.length].postMessage({
							type: "fast_astar",
							in: monster.in,
							id: monster.id,
							map: monster.map,
							sx: monster.x,
							sy: monster.y,
							tx: focus.x,
							ty: focus.y,
						});
					}
				} else if (!G.monsters[monster.type].stationary) {
					monster.ogoing_x = monster.going_x;
					monster.ogoing_y = monster.going_y;
					monster.going_x = monster.x + (focus.x - monster.x) / 2;
					monster.going_y = monster.y + (focus.y - monster.y) / 2;
					if (mode.path_checks && !can_move(monster)) {
						monster.going_x = monster.ogoing_x;
						monster.going_y = monster.ogoing_y;
					} else {
						start_moving_element(monster);
					}
				}
			}
			if (player && player.in == monster.in && !player.rip && !is_invis(player)) {
				if (
					distance(player, monster, true) >
						min(monster.range / 1.6, 240) + min(100, monster.attack / 5.0) + 160 + ((mode.all_smart && 320) || 1) &&
					!monster.walk_once
				) {
					stop_pursuit(monster, { cause: "exceeds_range" });
				} else if (can_attack(monster, player)) {
					var attack = commence_attack(monster, player, "attack");
					if (attack && attack.events && attack.events.length) {
						events.push(...attack.events);
					}
				} else if (
					distance(monster, player, true) > 12 &&
					!mode.range_test &&
					!(mode.all_smart && monster.moving) &&
					!focus &&
					!G.monsters[monster.type].stationary
				) {
					// console.log(monster.height);
					if (mode.all_smart) {
						if (!monster.worker) {
							monster.working = true;
							workers[wlast++ % workers.length].postMessage({
								type: "fast_astar",
								in: monster.in,
								id: monster.id,
								map: monster.map,
								sx: monster.x,
								sy: monster.y,
								tx: player.x,
								ty: player.y,
							});
						}
					} else {
						monster.ogoing_x = monster.going_x;
						monster.ogoing_y = monster.going_y;
						monster.going_x = monster.x + (player.x - monster.x) / 2;
						monster.going_y = monster.y + (player.y - monster.y) / 2;
						if (mode.path_checks && !can_move(monster)) {
							monster.going_x = monster.ogoing_x;
							monster.going_y = monster.ogoing_y;
							if (monster.attack < 120 || distance(monster, player, true) > monster.range) {
								stop_pursuit(monster, { cause: "cant_move" });
							}
						} else {
							// console.log("Moving to "+monster.going_x+" "+monster.going_y);
							start_moving_element(monster);
						}
					}
				}
			} else if (monster.target) {
				stop_pursuit(monster, { cause: "player_gone" });
			}
			if (monster.walk_once) {
				monster.walk_once = false;
			}
		}
		if (monster.moving) {
			let ms_moving = mssince(monster.last.move);
			ms_moving = min(ms_moving, 2000); // to prevent monsters from jumping off the map when the machine sleeps
			monster.x += (monster.vx * ms_moving) / 1000.0;
			monster.y += (monster.vy * ms_moving) / 1000.0;
			stop_logic(monster);
			monster.last.move = new Date();
			xy_u_logic(monster);

			if (!monster.zone_actor && monster.moving && monster.attack > 100 && monster.target) {
				attack_target_or_move();
			}
		} else if (monster.s.sleeping || monster.working) {
		} else if (!monster.zone_actor && can_walk(monster)) {
			// for the .s.stunned check
			if (monster.s.magiport) {
			} else if (monster.target || focus) {
				attack_target_or_move();
			} else if (!mode.upush_test) {
				if (monster.map_def.position && !mode.all_roam) {
					var position = monster.map_def.position;
					var radius = monster.map_def.radius;
					var dx = Math.random() * radius - radius / 2;
					var dy = Math.random() * radius - radius / 2;
					if (abs(dx) + abs(dy) < 80) {
						// optimization to prevent short walks
						if (dx < 0 && dx > -60) {
							dx = -60;
						}
						if (dx > 0 && dx < 60) {
							dx = 60;
						}
						if (dy < 0 && dy > -60) {
							dy = -60;
						}
						if (dy > 0 && dy < 60) {
							dy = 60;
						}
					}
					monster.going_x = monster.x + dx;
					monster.going_y = monster.y + dy;
					if (monster.going_x > position[0] + radius) {
						monster.going_x = position[0] + radius;
					}
					if (monster.going_y > position[1] + radius) {
						monster.going_y = position[1] + radius;
					}
					if (monster.going_x < position[0] - radius) {
						monster.going_x = position[0] - radius;
					}
					if (monster.going_y < position[1] - radius) {
						monster.going_y = position[1] - radius;
					}
					start_moving_element(monster);
				} else if (
					monster.map_def.roam ||
					G.monsters[monster.type].roam ||
					mode.all_roam ||
					(monster.map_def.polygon && !monster.irregular)
				) {
					perfc.roams += 1;
					var map_def = monster.map_def;
					var tries = 1;
					if (!monster.map_def.roam && !mode.all_roam && monster.map_def.polygon) {
						tries = 12;
					}
					if (!monster.rmove) {
						monster.rmove = parseInt(Math.random() * 100);
					}
					monster.dmove = monster.dmove || 0;
					for (var t = 0; t < tries; t++) {
						var moves = [
							[1, 0],
							[0.8, 0.8],
							[0, 1],
							[-0.8, 0.8],
							[-1, 0],
							[-0.8, -0.8],
							[0, -1],
							[0.8, -0.8],
						];
						var multipliers = [500, 200, 100, 50, 10];
						if (Math.random() < 0.1) {
							monster.rmove = parseInt(Math.random() * moves.length);
						}
						var move = moves[monster.rmove % moves.length];
						var d = multipliers[monster.dmove % multipliers.length];
						monster.going_x = monster.x + move[0] * d;
						monster.going_y = monster.y + move[1] * d;
						if (tries > 1 && monster.map_def.polygon) {
							if (is_point_inside([monster.going_x, monster.going_y], monster.map_def.polygon)) {
								break;
							} else {
								monster.rmove++;
								monster.dmove++;
							}
						}
					}
					// console.log(monster.rmove+","+monster.dmove+" "+monster.going_x+","+monster.going_y);
					if (can_move(monster)) {
						start_moving_element(monster);
						monster.dmove = 0;
					} else {
						monster.rmove++;
						monster.dmove++;
					}
				} else if (
					monster.map_def.stype != "pet" &&
					monster.map_def.stype != "spawn" &&
					monster.map_def.stype != "trap"
				) {
					var map_def = monster.map_def;
					var to_move = true;
					if (map_def.polygon) {
						var p = random_point(map_def.polygon, monster.base);
						monster.going_x = p[0];
						monster.going_y = p[1];
					} else {
						monster.going_x = map_def.boundary[0] + Math.random() * (map_def.boundary[2] - map_def.boundary[0]);
						monster.going_y = map_def.boundary[1] + Math.random() * (map_def.boundary[3] - map_def.boundary[1]);
					}
					if (monster.irregular == 3) {
						// new [01/03/19]
						monster.m++;
						setTimeout(new_monster_f(monster.oin, monster.map_def, { last_state: monster }), 500);
						remove_monster(monster, { nospawn: true, method: "disappear" });
					} else if (monster.irregular == 2) {
						server_log("Irregular2 move for " + monster.id);
						if (monster.in != monster.oin) {
							port_monster(monster, { map: monster.oin, x: monster.going_x, y: monster.going_y, in: monster.oin });
						} else {
							recalculate_move(monster);
						}
						monster.irregular = 1;
					} else if (monster.irregular == 1) {
						if (!can_move(monster)) {
							monster.m++;
							server_log("Irregular1 respawn: " + monster.id);
							setTimeout(new_monster_f(monster.oin, monster.map_def, { last_state: monster }), 500);
							remove_monster(monster, { nospawn: true, method: "disappear" });
						} else {
							server_log("No longer irregular: " + monster.id);
							delete monster["irregular"];
						}
					}
					if (monster.going_x != monster.x || monster.going_y != monster.y) {
						// so Automatron's don't move
						start_moving_element(monster);
					}
				}
			}
		}
		if (!monster.dead && (monster.u || events.length)) {
			monster.u = false;
			to_push.push({ id: id, entity: monster, data: monster_to_client(monster, events) });
			monster_map[id] = to_push[to_push.length - 1];
		}
	}

	for (var id in instance.players) {
		var player = instance.players[id];
		if (!player || player.zone_entering) {
			continue;
		}
		for (var name in player.s) {
			var def = G.conditions[name];
			var ref = player.s[name];
			if (def && def.encouragement) {
				encouragement_update(player);
				continue;
			}
			if (name == "guardians_oath" && !guardians_oath_source(player)) player.s[name].ms = 0;
			var value = player.s[name].ms;
			player.s[name].ms -= ms;
			if (name === "frozen" && decay_frozen(ref, ms)) resend(player, "u+cid");
			if (def && def.interval) {
				if (!player.s[name].last || mssince(player.s[name].last) >= def.interval) {
					player.s[name].last = new Date();
					if (name == "eburn") {
						disappearing_text(player.socket, player, "-50", { color: "red", xy: 1 });
						player.hp = max(1, player.hp - 50);
					}
					if (name == "eheal") {
						disappearing_text(player.socket, player, "+50", { color: "heal", xy: 1 });
						player.hp = min(player.max_hp, player.hp + 50);
					}
					if (name == "burned") {
						var damage = ceil(ref.intensity / 5);
						disappearing_text(player.socket, player, "-" + damage, { color: "red", xy: 1 });
						player.hp = max(0, player.hp - damage);
						xy_emit(player, "hit", {
							source: "burn",
							hid: ref.fid,
							id: player.name,
							damage: damage,
							kill: player.hp <= 0,
						});
						player_rip_logic(player);
					}
					resend(player, "u+cid+nc");
				}
			}
			if (in_arr(name, ["damage_received"])) {
				player.s[name].amount = max(0, (player.s[name].amount * (4000 - ms)) / 4000.0);
			}
			if (player.s[name].ms <= 0) {
				delete player.s[name];
				if (name == "blink") {
					if (player.s.dampened) {
						xy_emit(player, "ui", { type: "dampened", name: player.name });
					} else {
						decay_s(player, 30000);
						transport_player_to(player, ref.in, [ref.x, ref.y, ref.d], "blink");
					}
				}
				if (name == "magiport") {
					var dampened = false;
					for (var id in instances[ref.in].monsters) {
						var m = instances[ref.in].monsters[id];
						if (m.type == "fieldgen0" && point_distance(ref.x, ref.y, m.x, m.y) < 300) {
							xy_emit(player, "ui", { type: "dampened", name: player.name });
							dampened = true;
							break;
						}
					}
					if (!dampened) {
						var skip = false;
						if (ref.map != player.map) {
							skip = true;
						}
						decay_s(player, 30000);
						transport_player_to(player, ref.in, [ref.x, ref.y], "magiport");
						if (skip) {
							resend(player, "u+cid");
							return; // player isn't in this instance any more
						}
					}
				}
				if (def) {
					player.socket.emit("game_response", { response: "ex_condition", name: name });
				}
				if (def && def.ui) {
					resend(player, "u+cid");
				} // +cid to update the UI's [23/10/18]
				else {
					resend(player, "u");
				} // #TODO: don't need to resend actually, maybe reconsider [27/06/18]
			}
		}
		for (var name in player.q) {
			var value = player.q[name].ms;
			var ref = player.q[name];
			player.q[name].ms -= ms;
			if (name == "upgrade") {
				if (player.items[ref.num] && player.items[ref.num].name == "placeholder") {
					var def = player.items[ref.num].p;
					if (!def || !def.nums) {
						console.log("Missing p.nums on upgrade placeholder", player.name, player._id, "slot:" + ref.num);
						continue;
					}
					var change = false;
					if (value < ref.len * 0.8 && def.nums[0] === undefined) {
						def.nums[0] = parseInt(player.p.u_roll * 10000) % 10;
						change = true;
					}
					if (value < ref.len * 0.64 && def.nums[1] === undefined) {
						def.nums[1] = parseInt(player.p.u_roll * 1000) % 10;
						change = true;
					}
					if (value < ref.len * 0.4 && def.nums[2] === undefined) {
						def.nums[2] = parseInt(player.p.u_roll * 100) % 10;
						change = true;
					}
					if (value < min(3000, ref.len * 0.3) && def.nums[3] === undefined) {
						def.nums[3] = parseInt(player.p.u_roll * 10);
						change = true;
					}
					if (value < min(2200, ref.len * 0.22) && player.p.u_item && !player.p.u_fail && !def.success) {
						def.success = true;
						change = true;
					}
					if (value < min(2200, ref.len * 0.22) && (player.p.u_itemx || player.p.u_fail) && !def.failure) {
						def.failure = true;
						change = true;
					}
					if (change) {
						player.socket.emit("q_data", { q: player.q, num: ref.num, p: def });
					}
				}
			}
			if (name == "compound") {
				if (player.items[ref.num] && player.items[ref.num].name == "placeholder") {
					var def = player.items[ref.num].p;
					if (!def || !def.nums) {
						console.log("Missing p.nums on compound placeholder", player.name, player._id, "slot:" + ref.num);
						continue;
					}
					var change = false;
					if (value < 8000 && def.nums[0] === undefined) {
						def.nums[0] = parseInt(player.p.c_roll * 10000) % 10;
						change = true;
					}
					if (value < 6400 && def.nums[1] === undefined) {
						def.nums[1] = parseInt(player.p.c_roll * 1000) % 10;
						change = true;
					}
					if (value < 5000 && def.nums[2] === undefined) {
						def.nums[2] = parseInt(player.p.c_roll * 100) % 10;
						change = true;
					}
					if (value < 3000 && def.nums[3] === undefined) {
						def.nums[3] = parseInt(player.p.c_roll * 10);
						change = true;
					}
					if (value < 2200 && player.p.c_item && !def.success) {
						def.success = true;
						change = true;
					}
					if (value < 2200 && player.p.c_itemx && !def.failure) {
						def.failure = true;
						change = true;
					}
					if (change) {
						player.socket.emit("q_data", { q: player.q, num: ref.num, p: def });
					}
				}
			}
			if (player.q[name].ms <= 0) {
				delete player.q[name];
				if (name == "exchange") {
					if (player.items[ref.num] && player.items[ref.num].name == "placeholder") {
						player.citems[ref.num] = player.items[ref.num] = null;
					}
					var outcome = exchange(player, ref.id, { v: ref.v });
					if (ref.request_id)
						player.hitchhikers.push([
							"game_response",
							Object.assign({ response: "data", place: "exchange", request_id: ref.request_id }, outcome),
						]);
					if (ref.qs) {
						player.socket.emit("game_response", { response: ref.qs + "_success", suffix: ref.s || "" });
					} else {
						xy_emit(G.maps.main.exchange, "upgrade", { type: "exchange", success: 1 });
					}
					resend(player, "reopen+u+cid");
				}
				if (name == "compound") {
					if (player.p.c_item) {
						var item = player.p.c_item;
						var def = G.items[item.name];
						player.hitchhikers.push([
							"game_response",
							{
								response: "compound_success",
								stale: ref.stale,
								level: item.level,
								num: ref.num,
								up: item.extra || undefined,
							},
						]);
						if (calculate_item_value(item) + (def.edge || 0) * 2000000 > 1800000 && !player.stealth) {
							broadcast(
								"server_message",
								item_message(
									"server.item.named_received",
									item,
									{ player: String(player.name) },
									{ color: colors.server_success, item: cache_item(item), type: "server_csuccess", name: player.name },
								),
							);
						}
						xy_emit(G.maps.main.compound, "upgrade", { type: "compound", success: 1 });
						if (player.items[ref.num] && player.items[ref.num].name == "placeholder") {
							player.items[ref.num] = item;
							player.citems[ref.num] = cache_item(player.items[ref.num]);
						}
						achievement_logic_compound_success(player, item);
					} else {
						var item = player.p.c_itemx;
						var def = G.items[item.name];
						player.hitchhikers.push([
							"game_response",
							{ response: "compound_fail", level: item.level, num: ref.num, stale: ref.stale },
						]);
						if (calculate_item_value(item) + (def.edge || 0) * 2000000 > 920000 && !player.stealth) {
							broadcast(
								"server_message",
								item_message(
									"server.item.named_lost_compound",
									item,
									{ player: String(player.name) },
									{ color: colors.server_failure, item: cache_item(item), type: "server_cfail", name: player.name },
								),
							);
						}
						xy_emit(G.maps.main.compound, "upgrade", { type: "compound", success: 0 });
						if (player.items[ref.num] && player.items[ref.num].name == "placeholder") {
							player.citems[ref.num] = player.items[ref.num] = null;
							player.esize++;
						}
					}
					delete player.p.c_item;
					delete player.p.c_itemx;
					delete player.p.c_roll;
					resend(player, "reopen+u+cid+nc+inv");
				}
				if (name == "upgrade") {
					var success = false;
					var announce = false;
					var new_level = player.p.u_level + 1;
					var item = player.p.u_item || player.p.u_itemx;
					var p = player.items[ref.num] && player.items[ref.num].p;
					if (player.p.u_item && player.items[ref.num] && player.items[ref.num].name == "placeholder") {
						success = true;
						player.items[ref.num] = player.p.u_item;
						player.citems[ref.num] = cache_item(player.items[ref.num]);
					} else if (player.items[ref.num] && player.items[ref.num].name == "placeholder") {
						player.citems[ref.num] = player.items[ref.num] = null;
						player.esize++;
					}
					if (player.p.u_type == "offering") {
						if (success) {
							player.hitchhikers.push(["game_response", { response: "upgrade_offering_success", stale: ref.stale }]);
						}
					} else if (player.p.u_type == "stat") {
						if (success) {
							player.hitchhikers.push([
								"game_response",
								{
									response: "upgrade_success_stat",
									stale: ref.stale,
									stat_type: p && G.items[p.scroll].stat,
									num: ref.num,
								},
							]);
						}
					} else if (!ref.silent) {
						announce = true;
					}

					if (success && !player.p.u_fail) {
						player.hitchhikers.push([
							"game_response",
							{ response: "upgrade_success", level: new_level, num: ref.num, stale: ref.stale },
						]);
						if (announce && calculate_item_value(item) > 4800000 && !player.stealth) {
							broadcast(
								"server_message",
								item_message(
									"server.item.named_received",
									item,
									{ player: String(player.name) },
									{ color: colors.server_success, item: cache_item(item), type: "server_usuccess", name: player.name },
								),
							);
						}
						xy_emit((instances.main && G.maps.main.upgrade) || player, "upgrade", { type: "upgrade", success: 1 });
						achievement_logic_upgrade_success(player, item);
					} else {
						player.hitchhikers.push([
							"game_response",
							{ response: "upgrade_fail", level: new_level, num: ref.num, stale: ref.stale },
						]);
						if (announce && calculate_item_value(item) > 4800000 && !player.stealth) {
							broadcast(
								"server_message",
								item_message(
									"server.item.named_lost",
									item,
									{ player: String(player.name) },
									{ color: colors.server_failure, item: cache_item(item), type: "server_ufail", name: player.name },
								),
							);
						}
						xy_emit((instances.main && G.maps.main.upgrade) || player, "upgrade", { type: "upgrade", success: 0 });
					}
					delete player.p.u_item;
					delete player.p.u_type;
					delete player.p.u_itemx;
					delete player.p.u_roll;
					delete player.p.u_fail;
					delete player.p.u_level;
					resend(player, "reopen+u+cid+nc+inv");
				}
				if (name == "wheel") {
					tavern_wheel_settle(player, ref);
				}
				if (name == "slots") {
					tavern_slots_settle(player, ref);
				}
			}
		}
		for (var name in player.c) {
			player.c[name].ms -= ms;
			if (player.c[name].ms <= 0) {
				var ref = player.c[name];
				delete player.c[name];
				if (name == "town") {
					decay_s(player, 4000);
					player.last.town = new Date();
					transport_player_to(player, player.in, undefined, 1);
					resend(player);
				}
				if (name == "pickpocket") {
					var target = get_player(ref.target);
					if (!target) {
						player.socket.emit("game_response", {
							response: "pick_failed",
							cevent: true,
							reason: "player_gone",
							request_id: ref.request_id,
						});
					} else if (distance(player, target) > 20) {
						player.socket.emit("game_response", {
							response: "pick_failed",
							cevent: true,
							reason: "distance",
							request_id: ref.request_id,
						});
					} else {
						var num = floor(Math.random() * 42);
						if (target.items[num] && target.items[num].v) {
							var item = target.items[num];
							if (item.q && item.q > 1) {
								target.items[num].q -= 1;
								target.citems[num].q -= 1;
								item = create_new_item(item.name);
							} else {
								target.citems[num] = target.items[num] = null;
							}
							item.v = new Date();
							add_item(player, item);
							player.socket.emit("game_response", {
								response: "picked",
								slot: "mainhand",
								cevent: true,
								request_id: ref.request_id,
							});
							consume_skill(player, "pickpocket", true);
							resend(player, "reopen");
							resend(target, "reopen");
							target.socket.emit("game_response", { response: "got_picked", cevent: true });
						} else {
							player.socket.emit("game_response", {
								response: "pick_failed",
								cevent: true,
								reason: "misfortune",
								request_id: ref.request_id,
							});
						}
					}
				}
				if (name == "fishing") {
					if (Math.random() < 0.1) {
						var outcome = {};
						if (player.esize) {
							outcome = exchange(player, ref.drop, { phrase: "Fished" });
						}
						consume_skill(player, "fishing", true);
						if (player.slots.mainhand) {
							var prop = calculate_item_properties(player.slots.mainhand);
							if (prop.breaks && Math.random() < max(0, prop.breaks / 100.0)) {
								player.cid++;
								player.u = true;
								player.cslots.mainhand = player.slots.mainhand = null;
								player.socket.emit("game_log", localization.message("server.game_log.your_rod_broke_down", {}));
								player.socket.emit("game_response", {
									response: "data",
									cevent: "item_break",
									slot: "mainhand",
									request_id: ref.request_id,
								});
							}
						}
						player.socket.emit(
							"game_response",
							Object.assign(
								{
									response: "data",
									cevent: "fishing_success",
									slot: "mainhand",
									request_id: ref.request_id,
								},
								outcome.reward !== undefined
									? {
											reward: outcome.reward,
											num: outcome.num,
											item: cache_item(player.items[outcome.num]),
										}
									: {},
							),
						);
						resend(player, "reopen");
					} else {
						player.socket.emit("ui", {
							name: player.name,
							type: "fishing_none",
							cevent: true,
							request_id: ref.request_id,
						});
					}
				}
				if (name == "mining") {
					if (Math.random() < 0.2) {
						var outcome = {};
						if (player.esize) {
							outcome = exchange(player, ref.drop, { phrase: "Mined" });
						}
						consume_skill(player, "mining", true);
						if (player.slots.mainhand) {
							var prop = calculate_item_properties(player.slots.mainhand);
							if (prop.breaks && Math.random() < max(0, prop.breaks / 100.0)) {
								player.cid++;
								player.u = true;
								player.cslots.mainhand = player.slots.mainhand = null;
								player.socket.emit("game_log", localization.message("server.game_log.your_pickaxe_broke_down", {}));
								player.socket.emit("game_response", {
									response: "data",
									cevent: "item_break",
									slot: "mainhand",
									request_id: ref.request_id,
								});
							}
						}
						player.socket.emit(
							"game_response",
							Object.assign(
								{
									response: "data",
									cevent: "mining_success",
									slot: "mainhand",
									request_id: ref.request_id,
								},
								outcome.reward !== undefined
									? {
											reward: outcome.reward,
											num: outcome.num,
											item: cache_item(player.items[outcome.num]),
										}
									: {},
							),
						);
						resend(player, "reopen");
					} else {
						player.socket.emit("ui", {
							name: player.name,
							type: "mining_none",
							cevent: true,
							request_id: ref.request_id,
						});
					}
				}
				if (name == "revival") {
					player.rip = false;
					invincible_logic(player);
					if (player.party) {
						send_party_update(player.party);
					}
					resend(player, "u+cid");
				}
			}
		}
		if (player.slots.elixir && player.slots.elixir.expires && now_date > player.slots.elixir.expires) {
			try {
				var def = G.items[player.slots.elixir.name];
				player.socket.emit("game_log", localization.message("server.game_log.wore_off", { def: String(def.name) }));
				if (def.withdrawal) {
					add_condition(player, def.withdrawal);
				}
			} catch (e) {}
			player.slots.elixir = null;
			player.cslots.elixir = null;
			resend(player, "reopen+u+cid");
		}
		if (player.moving) {
			let ms_moving = mssince(player.last.move);
			player.x += (player.vx * ms_moving) / 1000.0;
			player.y += (player.vy * ms_moving) / 1000.0;
			player.red_zone *= 0.99;
			if (smap_data[player.map] != -1 && !player.npc && mode.red_zone && !player.s.dash) {
				var current = smap_data[player.map][phash(player)];
				if (current === undefined) {
					current = 8;
				}
				current = max(0, current - 1); // 1 is the new 0 [01/08/18]
				player.red_zone += current;
				// console.log(player.red_zone);
				if (player.red_zone > smap_edge) {
					player.red_zone = 0;
					player.hp -= parseInt(player.hp / 2 + 1000);
					player.socket.emit("game_log", localization.message("server.game_log.received_a_movement_penalty", {}));
					player.socket.emit(
						"game_log",
						localization.message("server.game_log.this_might_have_happened_if_your_network_is_too_slow", {}),
					);
					appengine_log("violation", "red_zone: " + player.name + " afk: " + player.afk + " code: " + player.code);
					transport_player_to(player, player.map);
					defeat_player(player);
					if (player.hp <= 0) {
						rip(player);
					}
					resend(player, "u+cid");
				}
			}
			stop_logic(player);
			// if(!player.moving) player.check_x=player.x,player.check_y=player.y,player.checked_xy=false;
			player.last.move = new Date();
			xy_u_logic(player);
			xy_upush_logic(player);
			if (!player.npc) {
				pmap_move(player);
			}
		} else {
			player.red_zone *= 0.97;
		}
		if (mode.aggro && !player.rip && !is_invinc(player) && !player.npc) {
			//#GTODO: calculate an angle + compare against monster's .angle before attacking
			var l = get_nearby_ghash(aggressives, player, 32);
			l.forEach(function (monster) {
				if (is_in_front(monster, player) && can_attack(monster, player)) {
					if (Math.random() < player.aggro_diff) {
						return;
					}
					if (monster.rage && Math.random() < monster.rage - player.aggro_diff) {
						target_player(monster, player);
					}
					var attack = commence_attack(monster, player, "attack");
					if (attack && attack.events && attack.events.length) {
						if (monster_map[monster.id]) {
							if (!monster_map[monster.id].data.events) {
								monster_map[monster.id].data.events = attack.events;
							}
							monster_map[monster.id].data.events.push(...attack.events);
						} else {
							to_push.push({ id: monster.id, entity: monster, data: monster_to_client(monster, attack.events) });
							monster_map[monster.id] = to_push[to_push.length - 1];
						}
					}
					// disappearing_text(player.socket,monster,"ATTACK!",{color:"#E082B1",xy:1});
				}
			});
		}
		if (player.u) {
			player.u = false;
			to_push.push({ id: id, entity: player, data: player_to_client(player, 1) });
		}
		if (player.violations >= 3) {
			player.socket.disconnect();
		}
	}

	(G.maps[instance.map].traps || []).forEach(function (trap) {
		if (trap.type == "spikes") {
			for (var id in pmap_get({ x: trap.position[0], y: trap.position[1], in: instance.name })) {
				var player = players[id_to_id[id]];
				if (player && !player.npc) {
					disappearing_text(player.socket, player, "-50", { color: "red", xy: 1 });
					player.hp = max(0, player.hp - 50);
					player_rip_logic(player);
					resend(player, "u+cid");
				}
			}
		} else if (trap.type == "debuff") {
			for (var id in instance.players) {
				var player = instance.players[id];
				if (is_point_inside([player.x, player.y], trap.polygon)) {
					// player.s["debuffaura"]={"ms":200,"name":"Debuff","skin":"citizens","citizens":true,"speed":-40};
					add_condition(player, "slowness", { duration: 200 });
					resend(player, "u+cid");
				}
			}
		}
	});

	for (var id in instance.players) {
		send_xy_updates(instance.players[id], to_push);
	}
	for (var id in instance.observers) {
		send_xy_updates(instance.observers[id], to_push);
	}
}

function count_unique_users() {
	unique_players = 0;
	var marked = {};
	for (var id in players) {
		var ip = get_ip_server(players[id]);
		if (!marked[ip]) {
			marked[ip] = 1;
			unique_players++;
		}
	}
	if (Dev) {
		unique_players = 9;
	}
	for (name in instances) {
		var instance = instances[name];
		if (!instance.pvp) {
			continue;
		}
		var initial = instance.allow;
		var npc = npcs.pvp;
		if (
			(Dev && Object.keys(players).length >= 2) ||
			unique_players >= B.arena_limit ||
			Object.keys(instance.players).length
		) {
			// direction logic at game.js/update_sprite
			if (instance.allow) {
				continue;
			}
			instance.allow = true;
			if (!npc) {
				continue;
			}
			npc.going_x = npc.positions[1][0];
			npc.going_y = npc.positions[1][1];
			npc.allow = true;
			npc.u = true;
			start_moving_element(npc);
		} else {
			if (!instance.allow) {
				continue;
			}
			instance.allow = false;
			if (!npc) {
				continue;
			}
			npc.going_x = npc.positions[0][0];
			npc.going_y = npc.positions[0][1];
			npc.allow = false;
			npc.u = true;
			start_moving_element(npc);
		}
	}
}

var last_iloop = new Date();
function instance_loop() {
	var ms_since = 32;
	try {
		var now_date = new Date();
		generated_maps_tick();

		for (name in instances) {
			var instance = instances[name];
			if (mssince(instance.last_update) > 75) {
				update_instance(instance);
			}
		}

		ms_since = mssince(now_date);
		if (ms_since > B.instance_loop_log_edge) {
			server_log("Instance loop took " + mssince(now_date) + "ms", 1);
		}
		perfc.instance_loop[ms_since] = (perfc.instance_loop[ms_since] || 0) + 1;
		perfc.instance_loops += 1;
		var mss_since = mssince(last_iloop);
		perfc.instance_delay[mss_since] = (perfc.instance_delay[mss_since] || 0) + 1;
		if (mss_since / 1000 > 15) {
			console.log("Sleep detected: " + mss_since / 1000);
		}
		last_iloop = new Date();
	} catch (e) {
		log_trace("#X Instance loop error", e);
	}
	setTimeout(instance_loop, max(75, min(1000, ms_since * 2 + 2)));
}

function citizen_npc_in_instance(instance_name, npc_id) {
	var instance = instances[instance_name];
	var def = G.npcs[npc_id];
	if (!instance || !instance.players || !def) return null;
	return instance.players[NPC_prefix + def.name] || null;
}

function citizen_map_position(map_name, npc_id) {
	var map_def = G.maps[map_name];
	if (!map_def || !map_def.npcs) return null;
	for (var i = 0; i < map_def.npcs.length; i++) {
		var npc = map_def.npcs[i];
		if (npc.id == npc_id && npc.position && npc.position.length >= 2) return { x: npc.position[0], y: npc.position[1] };
	}
	return null;
}

function citizen_move_to(npc, x, y) {
	if (npc.moving && abs(npc.going_x - x) < 0.1 && abs(npc.going_y - y) < 0.1) return true;
	var old_x = npc.going_x;
	var old_y = npc.going_y;
	npc.going_x = x;
	npc.going_y = y;
	if (!can_move(npc)) {
		npc.going_x = old_x;
		npc.going_y = old_y;
		return false;
	}
	npc.u = true;
	start_moving_element(npc);
	return true;
}

function citizen_at(npc, position) {
	return abs(npc.x - position[0]) < 0.5 && abs(npc.y - position[1]) < 0.5;
}

function citizen_wayfinder_loop(npc, now_date) {
	var state = npc.citizen_wayfinder;
	if (!state) return true;
	if (npc.moving) return true;
	if (state.phase == "out") {
		if (!state.wait) state.wait = future_ms(450);
		if (state.wait > now_date) return true;
		state.phase = "home";
		if (!citizen_move_to(npc, state.home[0], state.home[1])) delete npc.citizen_wayfinder;
	} else {
		delete npc.citizen_wayfinder;
	}
	return true;
}

function citizen_repairer_loop(npc, now_date) {
	var instance = instances[npc.in];
	if (!instance || instance.paused) return true;
	var home = [0, -136];
	var workers = [];
	var alarm = false;
	for (var id in instance.monsters) {
		var worker = instance.monsters[id];
		if (worker.type != "mechagnome" || worker.dead) continue;
		workers.push(worker);
		if (worker.target) alarm = true;
	}

	if (alarm) {
		delete npc.citizen_repair_target;
		npc.citizen_repair_state = "alarm";
		if (!citizen_at(npc, home)) citizen_move_to(npc, home[0], home[1]);
		return true;
	}
	if (npc.moving) return true;
	if (!npc.citizen_repair_state) {
		npc.citizen_repair_state = "idle";
		npc.citizen_repair_next = future_ms(3000);
	}
	if (npc.citizen_repair_state == "alarm") {
		npc.citizen_repair_state = "idle";
		npc.citizen_repair_next = future_ms(3000);
	}
	if (npc.citizen_repair_next && npc.citizen_repair_next > now_date) return true;

	if (npc.citizen_repair_state == "to_worker") {
		var target = instance.monsters[npc.citizen_repair_target];
		if (target && !target.dead && !target.target) {
			xy_emit(npc, "citizen", { type: "repair", target: target.id, x: target.x, y: target.y });
			npc.citizen_repair_state = "repairing";
			npc.citizen_repair_next = future_ms(2200);
			return true;
		}
		npc.citizen_repair_state = "returning";
	}
	if (npc.citizen_repair_state == "repairing") npc.citizen_repair_state = "returning";
	if (npc.citizen_repair_state == "returning") {
		delete npc.citizen_repair_target;
		if (citizen_at(npc, home)) {
			npc.citizen_repair_state = "idle";
			npc.citizen_repair_next = future_ms(5000 + Math.random() * 3000);
		} else if (!citizen_move_to(npc, home[0], home[1])) {
			npc.citizen_repair_next = future_ms(2000);
		}
		return true;
	}

	var idle_workers = workers.filter(function (worker) {
		return !worker.target;
	});
	if (!idle_workers.length) {
		npc.citizen_repair_next = future_ms(3000);
		return true;
	}
	var target = random_one(idle_workers);
	var repair_x = max(-24, min(24, round(target.x / 8) * 8));
	npc.citizen_repair_target = target.id;
	npc.citizen_repair_state = "to_worker";
	npc.citizen_repair_next = null;
	if (!citizen_move_to(npc, repair_x, -120)) {
		npc.citizen_repair_state = "idle";
		npc.citizen_repair_next = future_ms(2000);
	}
	return true;
}

function citizen_lamp_stop(def, npc) {
	for (var i = 0; i < def.citizen_lamp_stops.length; i++) if (citizen_at(npc, def.citizen_lamp_stops[i])) return true;
	return false;
}

function citizen_lamplighter_loop(npc, def, now_date) {
	var instance = instances[npc.in];
	if (!instance || instance.paused || !npc.positions || npc.positions.length < 2) return true;
	if (npc.citizen_route_index === undefined) {
		npc.citizen_route_index = 0;
		npc.citizen_route_next = future_ms(1200);
		xy_emit(npc, "citizen", { type: "lamp", x: npc.x, y: npc.y });
		return true;
	}
	if (npc.moving) return true;
	if (npc.citizen_route_traveling) {
		npc.citizen_route_traveling = false;
		var stop = citizen_lamp_stop(def, npc);
		if (stop) xy_emit(npc, "citizen", { type: "lamp", x: npc.x, y: npc.y });
		npc.citizen_route_next = future_ms(stop ? 1200 : 50);
		return true;
	}
	if (npc.citizen_route_next > now_date) return true;
	var next = (npc.citizen_route_index + 1) % npc.positions.length;
	var position = npc.positions[next];
	if (citizen_move_to(npc, position[0], position[1])) {
		npc.citizen_route_index = next;
		npc.citizen_route_traveling = true;
	} else {
		npc.citizen_route_next = future_ms(1000);
	}
	return true;
}

function citizen_behavior_loop(npc, def, now_date) {
	if (def.citizen_behavior == "market_patron") return market_patron_loop(npc, now_date);
	if (def.citizen_behavior == "wayfinder") return citizen_wayfinder_loop(npc, now_date);
	if (def.citizen_behavior == "repairer") return citizen_repairer_loop(npc, now_date);
	if (def.citizen_behavior == "lamplighter") return citizen_lamplighter_loop(npc, def, now_date);
	if (def.citizen_behavior == "poker_dealer") return tavern_dealer_loop(npc, now_date);
	return false;
}

function npc_loop() {
	// now mainly just NPC's, back in the day pretty much everything [11/08/22]
	if (!server.live) {
		return setTimeout(npc_loop, 10);
	}
	var ms_since = 32;
	try {
		var now_date = new Date();
		cavalry_tick();

		for (var id in npcs) {
			var npc = npcs[id];
			if (is_cavalry(npc)) continue;
			var delay = -npc.delay * npc.d_multiplier;
			if (npc.rip && Math.random() < 0.0005) {
				delete npc.s.block;
				npc.hp = npc.max_hp;
				npc.mp = npc.max_mp;
				npc.rip = false;

				transport_player_to(npc, npc.map, 0, 1);

				resend(npc, "u+cid");
				continue;
			}
			if (npc.rip) {
				continue;
			}
			var def = G.npcs[npc.ntype] || {};
			// #performance spree [26/09/26]: most NPCs are standing shopkeepers with nothing for this loop to do (89 of 123 when measured) - skip them
			if (!npc.movable && !def.aura && !def.attack && !def.seek && !def.heal && !def.citizen_behavior) {
				continue;
			}
			if (
				def &&
				instances[npc.in] &&
				instances[npc.in].players &&
				def.aura &&
				(!npc.last_aura || mssince(npc.last_aura) > 2000)
			) {
				npc.last_aura = new Date();
				for (var pid in instances[npc.in].players) {
					var player = instances[npc.in].players[pid];
					// console.log(player);
					if (!player.npc && distance(player, npc) < 320) {
						player.s[npc.ntype + "aura"] = { ms: 6000, name: "Citizen's Aura", skin: "citizens", citizens: true };
						for (var p in def.aura) {
							player.s[npc.ntype + "aura"][p] = def.aura[p];
						}
						resend(player, "u+cid");
					}
				}
			}
			if (def.attack && ssince(npc.last.attack) > 1.5) {
				for (var id in instances[npc.in].monsters) {
					var monster = instances[npc.in].monsters[id];
					if (distance(npc, monster) < npc.range) {
						//  && monster.hp>5000
						npc.last.attack = new Date();
						commence_attack(npc, monster, "attack");
						break;
					}
				}
			}

			// picking who to follow walks every player in the instance - ~35x/s before, 5x/s now, same in play [26/09/26]
			if (def.seek && (!npc.last_seek || mssince(npc.last_seek) >= NPC_SEEK_MS)) {
				npc.last_seek = new Date();
				var target = npc.focus && get_player(npc.focus);
				if (target && def.transport && target.map != npc.map && target.in == target.map) {
					var spot = safe_xy_nearby(target.map, target.x - 8, target.y - 6);
					if (spot) {
						transport_player_to(npc, get_player(npc.focus).map, [spot.x, spot.y]);
					}
				}
				var target = null;
				var old_focus = npc.focus;
				var min_val = 99999;
				var max_val = -99999;

				for (var pid in instances[npc.in].players) {
					var player = instances[npc.in].players[pid];
					if (def.seek == "low_hp" && player.hp < player.max_hp * 0.275 && player.hp < min_val) {
						min_val = player.hp;
						target = player;
					}
					if (def.seek == "cuteness" && player.cuteness && player.cuteness > max_val) {
						max_val = player.cuteness;
						target = player;
					}
					if (
						def.seek == "thrill" &&
						player.thrilling &&
						player.thrilling > now_date &&
						(!target || player.thrilling > target.thrilling)
					) {
						target = player;
					}
					if (def.seek == "gold" && player.gold > 1000000000 * ((!is_pvp && 10) || 1) && player.gold > max_val) {
						max_val = player.gold;
						target = player;
					}
					if (player.type == "merchant") {
						continue;
					}
					if (
						def.seek == "dragondagger" &&
						player.slots.mainhand &&
						player.slots.mainhand.name == "dragondagger" &&
						player.level < min_val
					) {
						min_val = player.level;
						target = player;
					}
				}

				npc.focus = target && target.name;
				if (old_focus != npc.focus) {
					npc.u = true;
					npc.cid++;
				}
			}
			if (def.citizen_behavior && citizen_behavior_loop(npc, def, now_date)) continue;

			if (!npc.movable) {
				continue;
			}
			var moves = [
				[1, 0],
				[0, 1],
				[-1, 0],
				[0, -1],
				[0.8, 0.8],
				[-0.8, -0.8],
				[0.8, -0.8],
				[-0.8, 0.8],
			];
			var multiplier = npc.steps;
			shuffle(moves);
			if (def.aura && G.maps[npc.map].ref.transporter && distance(npc, G.maps[npc.map].ref.transporter) < 2000) {
				delay = -2400;
				multiplier *= 4;
			} else if (def.aura) {
				delay *= 3;
			}
			if (!npc.citizen || npc.moving || npc.last.move > future_ms(delay) || instances[npc.in].paused) {
				continue;
			}
			if (Math.random() < 0.3) {
				multiplier *= 2;
			} else if (Math.random() < 0.3) {
				multiplier *= 4;
			}

			if (def.heal) {
				for (var id in instances[npc.in].players) {
					var player = instances[npc.in].players[id];
					if (distance(player, npc) < 320 && player.hp < player.max_hp) {
						commence_attack(npc, player, "partyheal");
					}
				}
			}

			if (npc.focus) {
				var target = get_player(npc.focus);
				if (!target || distance(target, npc) < 30) {
					continue;
				}
				npc.going_x = (npc.x + target.x) / 2;
				npc.going_y = (npc.y + target.y) / 2;
				if (!can_move(npc)) {
					npc.going_x = npc.x + moves[0][0] * multiplier;
					npc.going_y = npc.y + moves[0][1] * multiplier;
				}
			} else {
				npc.going_x = npc.x + moves[0][0] * multiplier;
				npc.going_y = npc.y + moves[0][1] * multiplier;
			}
			npc.d_multiplier = 1 + 2 * Math.random();

			if (
				npc.boundary &&
				(npc.going_x < npc.boundary[0] ||
					npc.going_x > npc.boundary[2] ||
					npc.going_y < npc.boundary[1] ||
					npc.going_y > npc.boundary[3])
			) {
			} else if (can_move(npc)) {
				npc.u = true;
				start_moving_element(npc);
				// server_log("Moving to "+npc.going_x+","+npc.going_y);
			} else {
				npc.going_x = npc.x;
				npc.going_y = npc.y;
				npc.last.move = new Date();
			}
		}
		ms_since = mssince(now_date);
	} catch (e) {
		log_trace("#X NPC loop error", e);
	}
	setTimeout(npc_loop, max(28, min(1000, ms_since * 2 + 2))); // originally 24
}

function bless_loop() {
	if (S.blessed_minutes) {
		S.blessed_minutes--;
	}
	if (!S.blessed_minutes) {
		delete E.blessed_minutes;
		delete E.blessed_by;
		return;
	}
	E.blessed_minutes = S.blessed_minutes;
	E.blessed_by = S.blessed_by;
	for (var id in players) {
		var player = players[id];
		var rs = false;
		if (!player.s.patronsgrace) {
			rs = true;
		}
		player.s.patronsgrace = { ms: G.conditions.patronsgrace.duration, f: S.blessed_by };
		if (rs) {
			resend(player, "u+cid");
		}
	}
}

setInterval(bless_loop, 60 * 1000);

var server_conditions = false;
function game_loop() {
	// back in the day pretty much everything was in here [11/08/22]
	// only the server.s decay is left and it's empty almost always - ~35 wakeups/s on an empty object, 4/s now, decay untouched [26/09/26]
	if (!server.live) {
		return setTimeout(game_loop, 10);
	}
	var ms_since = 32;
	server_conditions = false;
	try {
		var now_date = new Date();
		// for(name in instances)
		// {
		// 	var instance=instances[name];
		// 	if(mssince(instance.last_update)>75) update_instance(instance);
		// }
		for (var id in server.s) {
			server_conditions = true;
			server.s[id].ms -= 10;
			if (server.s[id].ms < 0) {
				delete server.s[id];
			}
		}

		ms_since = mssince(now_date);
		if (ms_since > B.game_loop_log_edge) {
			server_log("Main loop took " + mssince(now_date) + "ms", 1);
		}
		perfc.game_loop[ms_since] = (perfc.game_loop[ms_since] || 0) + 1;
		perfc.game_loops += 1;
	} catch (e) {
		log_trace("#X Main loop error", e);
	}
	setTimeout(game_loop, server_conditions ? max(28, min(1000, ms_since * 2 + 2)) : IDLE_LOOP_MS); // originally 24
}

var PALADIN_AURA_CONDITIONS = [
	"paladin_aura_bulwark",
	"paladin_aura_sanctuary",
	"paladin_aura_zeal",
	"paladin_aura_warding",
];

function paladin_aura_rank(player) {
	var levels = G.skills.paladin_aura.rank_levels;
	var rank = 0;
	for (var i = 0; i < levels.length; i++) {
		if (player.level >= levels[i]) rank = i + 1;
	}
	return rank;
}

function paladin_aura_state(player) {
	var skill = G.skills.paladin_aura;
	if (!player.p) player.p = {};
	if (!skill.states[player.p.paladin_aura]) player.p.paladin_aura = skill.default_state;
	return player.p.paladin_aura;
}

function paladin_aura_values(state, rank) {
	var values = {};
	var state_values = G.skills.paladin_aura.states[state].values;
	for (var name in state_values) values[name] = state_values[name][rank - 1];
	return values;
}

function paladin_aura_needs_refresh(current, expected) {
	if (!current || current.ms <= 10000) return true;
	for (var name in expected) {
		if (name != "ms" && current[name] != expected[name]) return true;
	}
	for (var name in current) {
		if (name != "ms" && expected[name] === undefined) return true;
	}
	return false;
}

function stronger_paladin_aura_source(candidate, current) {
	if (!current) return true;
	var candidate_rank = paladin_aura_rank(candidate);
	var current_rank = paladin_aura_rank(current);
	if (candidate_rank != current_rank) return candidate_rank > current_rank;
	if (candidate.level != current.level) return candidate.level > current.level;
	if ((candidate.for || 0) != (current.for || 0)) return (candidate.for || 0) > (current.for || 0);
	return candidate.name < current.name;
}

function paladin_aura_reaches(source, target) {
	return (
		source &&
		target &&
		source.type == "paladin" &&
		paladin_aura_rank(source) &&
		!source.rip &&
		!target.rip &&
		source.in == target.in &&
		is_same(source, target, 3) &&
		distance(source, target) <= G.skills.paladin_aura.range
	);
}

function clear_paladin_aura_source(source) {
	var instance = source && instances[source.in];
	if (!instance || !instance.players) return;
	for (var id in instance.players) {
		var target = instance.players[id];
		if (!target || !target.s) continue;
		var changed = false;
		for (var i = 0; i < PALADIN_AURA_CONDITIONS.length; i++) {
			var condition = PALADIN_AURA_CONDITIONS[i];
			if (target.s[condition] && target.s[condition].f == source.name) {
				delete target.s[condition];
				changed = true;
			}
		}
		if (changed) resend(target, "u+cid");
	}
}

function select_paladin_aura_state(player, requested) {
	var states = Object.keys(G.skills.paladin_aura.states);
	var current = paladin_aura_state(player);
	if (!G.skills.paladin_aura.states[requested]) requested = states[(states.indexOf(current) + 1) % states.length];
	clear_paladin_aura_source(player);
	player.p.paladin_aura = requested;
	refresh_paladin_auras();
	return requested;
}

function refresh_paladin_auras() {
	for (var instance_id in instances) {
		var instance = instances[instance_id];
		if (!instance || !instance.players) continue;
		var sources = [];
		for (var source_id in instance.players) {
			var source = instance.players[source_id];
			if (source && source.type == "paladin" && paladin_aura_rank(source) && !source.rip) sources.push(source);
		}
		for (var target_id in instance.players) {
			var target = instance.players[target_id];
			if (!target || !target.s) continue;
			var best = {};
			for (var i = 0; i < sources.length; i++) {
				var source = sources[i];
				if (!paladin_aura_reaches(source, target)) continue;
				var state = paladin_aura_state(source);
				if (stronger_paladin_aura_source(source, best[state])) best[state] = source;
			}
			var changed = false;
			for (var state in G.skills.paladin_aura.states) {
				var condition = G.skills.paladin_aura.states[state].condition;
				var source = best[state];
				if (!source) {
					if (target.s[condition]) {
						delete target.s[condition];
						changed = true;
					}
					continue;
				}
				var rank = paladin_aura_rank(source);
				var aura = { ms: G.conditions[condition].duration, f: source.name, rank: rank };
				var values = paladin_aura_values(state, rank);
				for (var name in values) aura[name] = values[name];
				if (!paladin_aura_needs_refresh(target.s[condition], aura)) continue;
				target.s[condition] = aura;
				changed = true;
			}
			if (changed) resend(target, "u+cid");
		}
	}
}

var lrid = 0;
function aura_loop() {
	try {
		lrid++;
		refresh_paladin_auras();
		for (var id in players) {
			var player = players[id];
			if (!player || !player.aura || player.rid % 5 != lrid % 5) {
				continue;
			}
			for (var aid in player.aura) {
				for (var pid in instances[player.in].players) {
					if (!is_same(instances[player.in].players[pid], player, 3)) {
						continue;
					}
					if (distance(instances[player.in].players[pid], player) > 200) {
						continue;
					}
					instances[player.in].players[pid].s[aid] = { ms: G.conditions[aid].duration || 30000, f: player.name };
					if (G.conditions[aid].attr0) {
						instances[player.in].players[pid].s[aid][G.conditions[aid].attr0] = player.aura[aid].attr0;
					}
					resend(instances[player.in].players[pid], "u+cid");
				}
			}
		}
	} catch (e) {
		log_trace("#X aura loop error", e);
	}
	setTimeout(aura_loop, 1000);
}

setTimeout(game_loop, 10);
setTimeout(npc_loop, 10);
setTimeout(instance_loop, 10);
setTimeout(aura_loop, 10);
setInterval(count_unique_users, 6000);
setInterval(broadcast_observer_loop, 250);

setInterval(function () {
	try {
		for (var id in observers) {
			var observer = observers[id];
			if (observer.broadcast) continue;
			if (observer.player && get_player(observer.player.name)) {
				var player = get_player(observer.player.name);
				if (simple_distance(observer, player) > 200) {
					transport_observer_to(
						observer,
						player.in,
						player.map,
						player.x,
						player.y + ((observer.socket.desktop && 120) || 0),
					);
				}
			} else {
				if (simple_distance(observer, { map: observer_map, in: observer_map, x: observer_x, y: observer_y }) > 200) {
					transport_observer_to(
						observer,
						observer_map,
						observer_map,
						observer_x,
						observer_y + ((observer.socket.desktop && 120) || 0),
					);
				}
			}
		}
	} catch (e) {
		log_trace("#X observer loop2 error", e);
	}
}, 13200);

setInterval(function () {
	try {
		if (is_pvp) {
			return;
		}
		var names = [];
		var player;
		total_merchants = 0;
		for (var id in players) {
			player = players[id];
			if (
				!player.npc &&
				player.last.attack &&
				player.map == player.in &&
				ssince(player.last.attack) < 3 &&
				!G.maps[player.map].pvp
			) {
				names.push(player.name);
			}
			if (player.p && player.p.stand) {
				total_merchants += 1;
			}
		}
		if (names.length) {
			player = get_player(names[floor(Math.random() * names.length)]);
			observer_map = player.map;
			observer_x = parseInt(player.x);
			observer_y = parseInt(player.y);
			server_log("Set the observer location: " + [observer_map, observer_x, observer_y]);
		} else {
			observer_map = merchant_map;
			observer_x = merchant_x;
			observer_y = merchant_y;
		}
	} catch (e) {
		log_trace("#X observer loop error", e);
	}
}, 4000);

setTimeout(
	function () {
		setInterval(
			function () {
				for (var id in players) {
					var player = players[id];
					if (player.type == "merchant" && player.p.stand) {
						var xp = 1000;
						if (player.level <= 40) {
							xp = G.levels[player.level] / 100;
						} else if (player.level <= 60) {
							xp = G.levels[player.level] / 200;
						} else if (player.level <= 70) {
							xp = G.levels[player.level] / 400;
						} else {
							xp = G.levels[70] / 400;
						}
						xp = parseInt(Math.round(xp));
						player.xp += xp;
						player.socket.emit(
							"game_log",
							localization.message("server.game_log.gained_marketing_xp", { amount: String(to_pretty_num(xp)) }),
						);
						player.socket.emit("disappearing_text", {
							message: "+" + xp,
							x: player.x,
							y: player.y - 32,
							args: { color: "gray", size: "large" },
						});
						resend(player, "reopen+u+cid");
					}
				}
			},
			3 * 60 * 60 * 1000,
		); //3
	},
	1 * 60 * 60 * 1000,
); //1

setInterval(function () {
	try {
		var edge = future_s(-120);
		for (var id in players) {
			if (0 && players[id].last_ipass < edge) {
				players[id].ban = "ipass";
				players[id].socket.emit("disconnect_reason", "Failed to check in. Your network might be too slow.");
				players[id].socket.disconnect();
			}
		}
	} catch (e) {
		log_trace("#X ipass loop error", e);
	}
}, 132000);

setTimeout(function () {
	setInterval(function () {
		try {
			for (var id in instances) {
				var instance = instances[id];
				if (
					B.pause_instances &&
					!instance.paused &&
					!instance.operators &&
					Object.keys(instance.players).length <= instance.npcs &&
					!Object.keys(instance.observers).length &&
					ssince(instance.last_player) > 50
				) {
					pause_instance(instance);
				}
				if (Object.keys(instance.players).length > instance.npcs || Object.keys(instance.observers).length) {
					instance.last_player = new Date();
				}
			}
		} catch (e) {
			log_trace("#X pause loop error", e);
		}
	}, 2000);
}, 60000); // delay for a minute, so citizens move around

setInterval(function () {
	try {
		for (var oname in parties) {
			send_party_update(oname);
		}
	} catch (e) {
		log_trace("#X party loop error", e);
	}
}, 60000);

setInterval(function () {
	try {
		for (var id in players) {
			const player = players[id];
			players[id].pdps *= 0.8;
			player.p.minutes++;
			trade_slots.forEach(function (slot) {
				if (!mode.prevent_external && mail_send_busy(player)) return;
				if (player.slots[slot] && player.slots[slot].giveaway) {
					player.slots[slot].giveaway--;
					if (!player.slots[slot].giveaway) {
						var list = [];
						player.slots[slot].list.forEach(function (name) {
							var player = get_player(name);
							if (player && player.esize) {
								list.push(player);
							} else if (!mode.prevent_external) {
								list.push({ name });
							}
						});
						if (!list.length) {
							player.slots[slot].giveaway = 5;
						} else {
							if (!mode.prevent_external) {
								var item = player.slots[slot];
								var winner = item.mail_winner || random_one(list).name;
								// Keep the chosen winner and prize while their mailbox is full.
								item.mail_winner = winner;
								item.giveaway = 1;
								send_player_mail(player, { to: winner, item: true }, slot);
							} else {
								var winner = random_one(list);
								var item = player.slots[slot];
								player.slots[slot] = null;
								delete item.list;
								delete item.giveaway;
								delete item.registry;
								item.gf = player.name;
								item.src = "gva";
								add_item(winner, item);
								add_to_trade_history(player, "giveaway", winner.name, cache_item(item, true));
								xy_emit(
									player,
									"game_log",
									localization.message(
										"server.game_log.won_s_giveaway_of",
										{ winner: String(winner.name), player: String(player.name), item: String(G.items[item.name].name) },
										{ color: "#42A0DC", confetti: winner.name },
									),
								);
								resend(winner, "reopen");
							}
						}
					}
					player.cslots[slot] = cache_item(player.slots[slot], true);
					resend(player, "u+cid" + ((!player.slots[slot] && "+reopen") || ""));
				}
			});
		}
	} catch (e) {
		log_trace("#X decay loop error", e);
	}
}, 60000);

var a_score = {}; // announcement score
setInterval(function () {
	try {
		for (var id in a_score) {
			a_score[id] *= 0.99;
		}
	} catch (e) {
		log_trace("#X ascore loop error", e);
	}
}, 10000);

setInterval(function () {
	try {
		for (var id in players) {
			var player = players[id];
			player.xrange = min(25, player.xrange + 5);
		}
	} catch (e) {
		log_trace("#X xrange loop error", e);
	}
}, 1000);

setInterval(function () {
	try {
		var c = new Date();
		for (var id in players) {
			var player = players[id];
			if (player.auth_id && player.p.first === undefined && !player.first_u_call) {
				function first_call(player) {
					player.first_u_call = (async function () {
						try {
							var user = await get(player.owner);
							if (!user) {
								delete player.first_u_call;
								return;
							}
							var R = await tx(
								async () => {
									var mark = await tx_get("MK_auth-" + A.auth_id);
									if (mark) ex("exists");
									await tx_save({
										_id: "MK_auth-" + A.auth_id,
										type: "auth",
										phrase: A.auth_id,
										owner: get_id(A.user),
										created: new Date(),
									});
								},
								{ auth_id: player.auth_id, user: user },
							);
							if (!R.failed && hsince(user.created) < 100) {
								player.p.first = true;
							} else {
								player.p.first = false;
							}
						} catch (e) {
							delete player.first_u_call;
						}
					})();
				}
				first_call(player);
			}
			if (player.p.first && !player.p.dt.first) {
				realm_broadcast(
					"server_message",
					localization.message(
						"server.server_message.joined_adventure_land",
						{ player: String(player.name) },
						{ color: "#24A2FA" },
					),
				);
				player.p.dt.first = future_h(24 * 7);
			} else if (player.p.dt.first && player.p.dt.first > c) {
				player.paura = player.paura || {};
				player.paura["newcomersblessing"] = { attr0: 0, attr1: 0 };
			}
		}
	} catch (e) {
		log_trace("#X first_character loop error", e);
	}
}, 4000);

function projectiles_loop() {
	// #performance spree [26/09/26]: walks projectiles_due instead of every projectile in flight - O(1) when nothing is due
	// a frozen instance's projectile goes back in for the next tick, like the old scan skipped it
	var now = Date.now();
	while (projectiles_due.peek() <= now) {
		var id = projectiles_due.shift();
		var projectile = projectiles[id];
		if (!projectile) {
			continue;
		} // already resolved or cancelled elsewhere
		try {
			if (instance_is_frozen(projectile.attacker) || instance_is_frozen(projectile.target)) {
				projectiles_due.push(now + 1, id); // strictly after this pass, so it is retried next tick
				continue;
			}
			// pauses shift eta after it was queued - wait for the new one
			if (+projectile.eta > now) {
				projectiles_due.push(+projectile.eta, id);
				continue;
			}
			delete projectiles[id];
			complete_attack(projectile.attacker, projectile.target, projectile);
		} catch (e) {
			log_trace("#X projectile loop error", e);
		}
	}
}

// #performance spree [26/09/26]: respawns had their own 10ms interval subtracting a fixed 10 - late under load, 100 wakeups/s
// they ride the projectile tick now, counting each entry's real elapsed time
function respawns_loop() {
	var now = Date.now();
	if (!monster_respawns.length) {
		return;
	}
	try {
		for (var i = monster_respawns.length - 1; i >= 0; i--) {
			var entry = monster_respawns[i];
			entry[1] -= Math.max(0, now - entry[2]);
			entry[2] = now;
			if (monster_respawns[i][1] < 0) {
				var target = monster_respawns[i][0];
				new_monster(target.oin, target.map_def, { before_respawn: target });
				monster_respawns.splice(i, 1);
			}
		}
	} catch (e) {
		log_trace("#X monster respawn loop error", e);
	}
}

// #performance spree [26/09/26]: one self-arming timer for projectiles + respawns - was setInterval 7ms + 10ms, 200+ wakeups/s even on an empty server
// 7ms while anything is in flight, 50ms otherwise - idle 128 -> 20 wakeups/s, timer work at 150 players 1.35s -> 0.71s per 30s
// a push into projectiles_due pulls an idle timer back to 7ms, so the first attack after a quiet spell isn't late
var projectile_timer = null,
	projectile_timer_at = 0;
function projectiles_tick() {
	projectile_timer = null;
	try {
		projectiles_loop();
		respawns_loop();
	} finally {
		arm_projectiles_tick(projectiles_due.size ? PROJECTILE_TICK_MS : PROJECTILE_IDLE_MS); // even if a loop threw - a dead timer stops every projectile
	}
}
function arm_projectiles_tick(ms) {
	var at = Date.now() + ms;
	if (projectile_timer && projectile_timer_at <= at) {
		return;
	} // already due at least that soon
	if (projectile_timer) {
		clearTimeout(projectile_timer);
	}
	projectile_timer_at = at;
	projectile_timer = setTimeout(projectiles_tick, ms);
}
arm_projectiles_tick(PROJECTILE_TICK_MS);

var accel = 1;
if (mode.fast_mlevels) {
	accel = 100;
}
setInterval(function () {
	try {
		for (var id in instances) {
			for (var mid in instances[id].monsters || []) {
				var monster = instances[id].monsters[mid];
				if (
					G.monsters[monster.type].cute ||
					G.monsters[monster.type].peaceful ||
					G.monsters[monster.type].stationary ||
					monster.target
				) {
					continue;
				}
				var exp = Math.pow(2, (monster.level - 1) * 0.3);
				var mult = 1;
				if (monster["1hp"]) {
					mult = 200;
				} else if (G.monsters[monster.type].special) {
					mult = 20;
				}
				if (
					mssince(monster.last_level) > max((180000 * exp * mult) / accel, (monster.max_hp * mult * 30 * exp) / accel)
				) {
					if (monster.temp) {
						remove_monster(monster);
					} else {
						level_monster(monster);
					}
				}
			}
		}
	} catch (e) {
		log_trace("#X mlevel loop error", e);
	}
}, 16000 / accel);

setInterval(function () {
	try {
		for (var id in instances) {
			for (var mid in instances[id].monsters || []) {
				var monster = instances[id].monsters[mid];
				if (G.monsters[monster.type].cute || G.monsters[monster.type].stationary || !monster.target) {
					continue;
				}
				var target = get_player(monster.target);
				if (!target || (target.targets > 1 && monster.hp < monster.max_hp * 0.23)) {
					continue;
				}
				monster.extra_gold =
					(monster.extra_gold || 0) +
					((min(min(2400, target.attack) / 220.0 + monster.attack / 1.2, 55) + 19) *
						((gameplay == "hardcore" && 100) || 1)) /
						(max((target.targets - 1) * (target.targets - 1), 1) || 1);
			}
		}
	} catch (e) {
		log_trace("#X mgold loop error", e);
	}
}, 2000);

setInterval(function () {
	try {
		for (var id in players) {
			var player = players[id];
			if (Math.random() < 1.0 / (6 * 15)) {
				// once every 15 hours
				var slots = [];
				character_slots.forEach(function (slot) {
					if (
						player.slots[slot] &&
						(G.items[player.slots[slot].name].upgrade || G.items[player.slots[slot].name].compound)
					) {
						slots.push(slot);
					}
				});
				if (!slots.length) {
					continue;
				}
				var slot = random_one(slots);
				player.slots[slot].grace = (player.slots[slot].grace || 0) + 0.4;
				console.log("random grace " + player.name + " " + slot + " " + player.slots[slot].grace);
			}
			if (player.computer && Math.random() < 1.0 / (6 * 1)) {
				// once every hour
				for (var s in player.slots) {
					if (player.slots[s] && G.items[player.slots[s].name].charge) {
						if (player.slots[s].charges > G.items[player.slots[s].name].charge && Math.random() < 0.96) {
							continue;
						}
						player.slots[s].charges = (player.slots[s].charges || 0) + 1;
						player.cslots[s] = cache_item(player.slots[s]);
					}
				}
				for (var i = 0; i < player.items.length; i++) {
					if (player.items[i] && G.items[player.items[i].name].charge) {
						if (player.items[i].charges > G.items[player.items[i].name].charge && Math.random() < 0.96) {
							continue;
						}
						player.items[i].charges = (player.items[i].charges || 0) + 1;
						player.citems[i] = cache_item(player.items[i]);
					}
				}
			}
		}
	} catch (e) {
		log_trace("#X random grace loop error", e);
	}
}, 10 * 60000); // every 10 minutes

setInterval(
	function () {
		try {
			server_loot();
		} catch (e) {
			log_trace("#X server loot error", e);
		}
	},
	4 * 60 * 60 * 1000,
);

setInterval(function () {
	try {
		if (server.live) {
			broadcast_e();
		}
	} catch (e) {
		log_trace("#X broadcast error", e);
	}
}, 24 * 1000);

// Sync player data to MongoDB entity (following qwazy's sync_entity pattern, mirrors update_character)
function sync_entity(entity, data) {
	var saved_poker = entity.info.p && entity.info.p.poker;
	entity.info.x = data["x"];
	entity.info.y = data["y"];
	entity.info.s = data["s"];
	entity.info.q = data.q || {};
	entity.info.map = data["map"];
	entity.info.in = data.in;
	entity.info.xp = parseInt(data["xp"] || 0);
	entity.level = parseInt(data["level"]);
	entity.info.hp = data["hp"];
	entity.info.mp = data["mp"];
	entity.info.gold = data["gold"];
	entity.info.items = data["items"];
	entity.info.slots = data["slots"];
	entity.info.rip = data.rip;
	if (data.p) entity.info.p = Object.assign({}, data.p);
	if (data.poker !== undefined) {
		entity.info.p = entity.info.p || {};
		var poker = data.poker;
		if (poker && saved_poker && poker.token == saved_poker.token && (saved_poker.revision || 0) > (poker.revision || 0))
			poker = saved_poker;
		if (poker) entity.info.p.poker = Object.assign({}, poker);
		else delete entity.info.p.poker;
	}
	if (data.max_xp_multiplier !== undefined) {
		entity.info.p = entity.info.p || {};
		entity.info.p.max_xp_multiplier = data.max_xp_multiplier;
		if (data.encouragement_reached80) entity.info.p.encouragement_reached80 = true;
	}
	entity.info.skin = data.skin;
	entity.info.cx = data.cx || {};
	entity.info.afk = data.afk;
	entity.private = data.private;
}

function sync_loop() {
	retry_character_logins();
	function check_for_delays(player) {
		var limit = 6;
		if (player.mounting && msince(player.mounting) > limit && !player.mount_issue) {
			server_log("#X SEVERE: " + limit + " minutes and still mounting: " + player.name, 1);
			player.mount_issue = new Date();
		}
		if (player.unmounting && msince(player.unmounting) > limit && !player.unmount_issue) {
			server_log("#X SEVERE: " + limit + " minutes and still unmounting: " + player.name, 1);
			player.unmount_issue = new Date();
		}
		if (player.sync_call && msince(player.last_sync) > limit && !player.sync_issue) {
			server_log("#X SEVERE: " + limit + " minutes and still syncing: " + player.name, 1);
			player.sync_issue = new Date();
			// Never unlock an in-flight write based on age; logout must wait for it.
		}
		if (player.stopping && msince(player.stopping) > limit && !player.stop_issue) {
			server_log("#X SEVERE: " + limit + " minutes and still stopping: " + player.name, 1);
			player.stop_issue = new Date();
		}
	}
	// mount_call: Bank entry using tx() (following qwazy pattern)
	async function mount_call(player) {
		// player.last_sync=new Date(); - sync doesn't happen at mount - maybe it should [16/08/17] it does now [06/03/26]
		if (
			player.mail_sending ||
			player.merrit_grant ||
			player.dc ||
			player.mount_call ||
			player.unmount_call ||
			player.sync_call ||
			player.stop_call
		) {
			// hopefully an effective race condition bugfix [06/03/26]
			console.log("race_condition mount_call fix worked: ", player.name);
			return;
		}
		player.mount_call = true;
		player.mount_id = player.mount_id || randomStr(32);
		// Diagnostic metadata only; tx() discards its R object on an explicit abort.
		var bank_conflict = {};
		var R = await character_save_tx(
			async () => {
				delete A[1].in_bank;
				var owner = await tx_get(A[0].owner);
				var entity = await tx_get(A[0].real_id);
				if (!owns_character_session(entity, A[0])) ex("character_gone");
				if (!owner || (owner.server && (owner.server != server_id || owner.mounted_to != get_id(A[0])))) {
					A[1].in_bank = owner && owner.mounted_to;
					ex("already_in_bank");
				}
				owner.server = server_id;
				owner.mounted_to = get_id(A[0]);
				await tx_save(owner);
				R.user = { gold: owner.info.gold, rewards: owner.info.rewards, unlocked: owner.info.unlocked };
				for (var p in owner.info) if (p.startsWith("items")) R.user[p] = owner.info[p];

				entity.last_sync = entity.last_online = new Date();
				var data = player_to_server(A[0], "sync");
				sync_entity(entity, data);
				entity.to_backup = true;
				entity.session_operation = A[0].mount_id;
				await tx_save(entity);
			},
			[player, bank_conflict],
			6,
		);
		delete player.mounting;
		delete player.mount_call;
		if (R.success) {
			player.last_sync = new Date();
			server_log("mount_user: " + player.name + " owner: " + player.owner, 1);
			player.user = R.user;
			if (!player.user.unlocked) player.user.unlocked = {};
			// Share the same object so key unlocks update character.unlocked immediately.
			player.unlocked = player.user.unlocked;
			delete player.mount_id;
			init_bank(player);
			if (players[player.socket.id]) {
				transport_player_to(player, player.mount_to, player.mount_s);
				resend(player);
			}
		} else {
			if (R.reason == "already_in_bank") R.in_bank = bank_conflict.in_bank;
			server_log("mount_user[failed]: " + player.name + " in-bank: " + R.in_bank + " result: " + R.reason, 1);
			player.socket.emit("game_response", { response: "bank_opx", name: R.in_bank, reason: R.reason });
		}
	}
	// unmount_call: Bank exit using tx() (following qwazy pattern)
	async function unmount_call(player) {
		if (
			player.mail_sending ||
			player.merrit_grant ||
			player.dc ||
			player.mount_call ||
			player.unmount_call ||
			player.sync_call ||
			player.stop_call
		) {
			// hopefully an effective race condition bugfix [06/03/26]
			console.log("race_condition unmount_call fix worked: ", player.name);
			return;
		}
		// player.last_sync = new Date();
		init_bank_exit(player);
		player.unmount_call = true;
		player.unmount_id = player.unmount_id || randomStr(32);
		var R = await character_save_tx(
			async () => {
				var owner = await tx_get(A[0].owner);
				var entity = await tx_get(A[0].real_id);
				if (!owns_character_session(entity, A[0])) ex("not_in_game");
				if (entity.session_operation === A[0].unmount_id) return;
				if (!owner || owner.server !== server_id || owner.mounted_to !== get_id(A[0])) ex("bank_owner_lost");
				if (owner) update_pids(entity, A[0], owner);
				if (owner && owner.server == server_id && owner.mounted_to == get_id(A[0])) {
					owner.server = owner.mounted_to = "";
					if (A[0].user) {
						owner.info.gold = A[0].user.gold;
						if (A[0].user.unlocked) owner.info.unlocked = A[0].user.unlocked;
						for (var p in A[0].user) if (p.startsWith("items")) owner.info[p] = A[0].user[p];
					}
					await tx_save(owner);
				}
				entity.last_sync = entity.last_online = new Date();
				var data = player_to_server(A[0], "sync");
				sync_entity(entity, data);
				entity.to_backup = true;
				entity.session_operation = A[0].unmount_id;
				await tx_save(entity);
			},
			[player],
			3,
		);
		delete player.unmount_call;
		if (R.success) {
			player.last_sync = new Date();
			server_log("unmount_user: " + player.name + " owner: " + player.owner + " result: " + JSON.stringify(R), 1);
			delete player.unmounting;
			delete player.unmount_id;
			// Keep unlocks after leaving the bank (CODE still needs them outside).
			player.unlocked = Object.assign({}, (player.user && player.user.unlocked) || player.unlocked || {});
			player.user = null;
			player.cuser = null;
			if (players[player.socket.id] && player.unmount_to) {
				transport_player_to(player, player.unmount_to, player.unmount_s);
			}
			if (players[player.socket.id]) {
				resend(player);
			}
		} else {
			server_log("#X SEVERE: Unmount failed for " + player.name, 1);
			if (R.reason === "not_in_game") delete player.unmounting;
			if (player.socket && players[player.socket.id]) player.socket.disconnect();
		}
	}
	// sync_call: Character sync using tx() (following qwazy pattern)
	async function sync_call(player) {
		if (
			player.mail_sending ||
			player.merrit_grant ||
			player.dc ||
			player.mount_call ||
			player.unmount_call ||
			player.sync_call ||
			player.stop_call ||
			player.mounting ||
			player.unmounting
		) {
			// hopefully an effective race condition bugfix [06/03/26]
			console.log("race_condition sync_call fix worked: ", player.name);
			return;
		}
		player.last_sync = new Date();
		player.sync_call = true;
		var R = await character_save_tx(
			async () => {
				var owner = null,
					player = A[0];
				if (player.user) owner = await tx_get(player.owner);
				var entity = await tx_get(player);
				if (!owns_character_session(entity, player)) ex("not_in_game");
				if (player.user && (!owner || owner.server !== server_id || owner.mounted_to !== get_id(player)))
					ex("bank_owner_lost");
				if (owner) update_pids(entity, player, owner);
				if (owner && owner.server == server_id && owner.mounted_to == get_id(player)) {
					if (player.user) {
						owner.info.gold = player.user.gold;
						if (player.user.unlocked) owner.info.unlocked = player.user.unlocked;
						for (var p in player.user) if (p.startsWith("items")) owner.info[p] = player.user[p];
					}
					owner.to_backup = true;
					await tx_save(owner);
				}
				entity.last_sync = entity.last_online = new Date();
				var data = player_to_server(player, "sync");
				sync_entity(entity, data);
				entity.to_backup = true;
				await tx_save(entity);
			},
			[player],
			1,
		);
		delete player.sync_call;
		if (R.reason == "not_in_game") {
			server_log("#X SEVERE not_in_game disconnect at sync_call: ", player.id, 1);
			player.socket.disconnect();
		} else if (R.reason) player.last_sync = new Date(new Date().getTime() - 3 * 60 * 1000);
		else if (R.success && Dev) {
			server_log("sync_call: " + player.name + " owner: " + player.owner + " result: " + JSON.stringify(R), 1);
		}
	}
	// stop_call: Character logout using tx() (following qwazy pattern)
	async function stop_call(player) {
		if (
			player.stop_call ||
			player.sync_call ||
			player.mount_call ||
			player.unmount_call ||
			player.mail_sending ||
			player.merrit_grant ||
			player.knocking // a Trick or Treat knock is settling its rewards
		)
			return;
		var bank = (player.user && true) || false;
		player.stopping = new Date();
		init_player_exit(player);
		player.stop_call = true;
		var R = await character_save_tx(
			async () => {
				var owner = null,
					player = A[0];
				if (player.user || player.mount_id) owner = await tx_get(player.owner);
				var entity = await tx_get(player);
				if (!owns_character_session(entity, player)) ex("not_in_game");
				// An unmount may have committed while its reply was lost. Its snapshot
				// is durable, but later inventory changes still need the final save.
				var bank_released = player.unmount_id && entity.session_operation === player.unmount_id;
				if (
					player.user &&
					!bank_released &&
					(!owner || owner.server !== server_id || owner.mounted_to !== get_id(player))
				)
					ex("bank_owner_lost");
				if (owner && !bank_released) update_pids(entity, player, owner);
				if (!bank_released && owner && owner.server == server_id && owner.mounted_to == get_id(player)) {
					if (player.user) {
						owner.info.gold = player.user.gold;
						if (player.user.unlocked) owner.info.unlocked = player.user.unlocked;
						for (var p in player.user) if (p.startsWith("items")) owner.info[p] = player.user[p];
					}
					owner.server = owner.mounted_to = "";
					owner.to_backup = true;
					await tx_save(owner);
				}
				var data = player_to_server(player);
				sync_entity(entity, data);
				entity.last_sync = entity.last_online = new Date();
				entity.online = entity.server = "";
				entity.to_backup = true;
				await tx_save(entity);
			},
			[player],
			3,
		);
		delete player.stop_call;
		server_log(
			"stop_character: " + player.name + " owner: " + player.owner + " bank: " + bank + " result: " + JSON.stringify(R),
			1,
		);
		if (R.success || R.reason == "not_in_game") {
			if (R.reason == "not_in_game") server_log("#X SEVERE not_in_game stop_call ", player.real_id);
			if (dc_players[player.real_id] === player) delete dc_players[player.real_id];
			resume_waiting_character_logins(player);
			add_event({ _id: player._id, info: { name: player.name }, level: player.level }, "stop", ["activity"], {
				info: { message: player.name + " [LV." + player.level + "] logged out", server: server_id },
			});
			try {
				var user = await get(player.owner);
				if (user && user.platform === "mas")
					reward_referrer_logic(user).catch(function (e) {
						console.error("reward_referrer error", e);
					});
			} catch (e) {
				console.error("reward_referrer get user error", e);
			}
		} else {
			server_log("#X SEVERE: stop_character failed for " + player.name, 1);
		}
	}

	for (var id in players) {
		if (gameplay == "hardcore" || gameplay == "test") {
			return;
		}
		var player = players[id];
		try {
			check_for_delays(player);

			if (player.mail_sending) {
				recover_mail_send(player);
			} else if (player.merrit_grant) {
				market_patron_recover(player);
			} else if (player.unmount_call || player.mount_call || player.sync_call || player.stop_call) {
			} else if (!server.live) {
				player.socket.disconnect();
			} else if (player.unmounting) {
				unmount_call(player);
			} else if (player.mounting) {
				mount_call(player);
			} else if (msince(player.last_sync) > 5 && !player.unmounting && !player.mounting) {
				sync_call(player);
			}
		} catch (e) {
			log_trace("#X dc loop error1", e);
		}
	}
	for (var id in dc_players) {
		if (gameplay == "hardcore" || gameplay == "test") {
			return;
		}
		var player = dc_players[id];
		try {
			check_for_delays(player);

			if (player.mail_sending) {
				recover_mail_send(player);
			} else if (player.merrit_grant) {
				market_patron_recover(player);
			} else if (player.unmount_call || player.mount_call || player.sync_call || player.stop_call) {
			} else if (!player.stop_call) {
				stop_call(player);
			}
		} catch (e) {
			log_trace("#X dc loop error2", e);
		}
	}
}

// server_loop: Using direct safe_save() instead of appengine_call (following qwazy pattern)
async function server_loop() {
	try {
		if (server.live && ssince(Server.updated) > 15) {
			Server.online = true;
			Server.version = "" + Version;
			Server.info.players = Object.keys(players).length;
			Server.info.observers = Object.keys(observers).length;
			Server.info.merchants = total_merchants;
			Server.info.total_players = total_players;
			Server.info.recent_characters = server_information.snapshot(players);
			await save(Server);
			await pull_server_information();
			for (var id in players) if (!players[id].dc) realmfatigue_logic(players[id]);
			encouragement_tick();
		} else if (server.started && !server.live && !server.stopped) {
			Server.online = false;
			Server.info.recent_characters = server_information.snapshot(players);
			await new Promise((r) => setTimeout(r, 200));
			await retried_save(Server);
			await new Promise((r) => setTimeout(r, 200));
			server.stopped = true;
		} else if (
			server.stopped &&
			((!pending_logins.size &&
				!Object.keys(dc_players).length &&
				!Object.keys(players).length &&
				!tavern_pending() &&
				!cave_pending()) ||
				gameplay == "hardcore" ||
				gameplay == "test")
		) {
			process.stdout.write("", () => {
				// stdout flushed, now exit
				process.exit(0);
			});
		} else if (server.stopped) {
			sync_loop();
		}
	} catch (e) {
		console.error("server_loop()", e);
	}
	setTimeout(server_loop, 1000);
}

setInterval(sync_loop, 24000);
setTimeout(server_loop, 1000);

function shutdown() {
	server_log("shutdown", 1);
	server.live = false;
	if (!server.exists) {
		server_loot("all");
	}
	sync_loop();
}

function shutdown_routine() {
	generated_layout_queue.close();
	for (var key in generated_runs) destroy_generated_run(key, "restart");
	server_log("shutdown_routine", 1);
	if (Dev && server.shutdown) process.exit();
	server.shutdown = true;
	try {
		tavern_close();
	} catch (e) {
		log_trace("#X tavern close", e);
	}
	for (var name in instances) {
		for (var id in instances[name].monsters) {
			var monster = instances[name].monsters[id];
			if (monster.target) {
				monster.u = true;
				monster.cid++;
				monster.mult = (monster.max_hp - monster.hp) / monster.max_hp;
				monster.hp = 1;
			}
		}
	}
	var seconds = 20;
	if (Dev) {
		seconds = 1;
	} else if (gameplay == "hardcore") {
		seconds = 240;
	}
	workers.forEach(function (worker) {
		try {
			worker.postMessage({ type: "exit" });
		} catch (e) {
			console.log(e);
		}
	});
	for (var i = 0; i < seconds; i++) {
		function m(x) {
			return function () {
				broadcast(
					"server_message",
					localization.message(
						"server.server_message.server_shutdown_in",
						{ x: String(x) },
						{ color: "#DD1B50", nod: true, log: true },
					),
				);
			};
		}
		setTimeout(m(seconds - i), i * 1000);
	}
	broadcast("eval", { code: "call_code_function('trigger_event','shutdown',{seconds:" + seconds + "})" });
	setTimeout(shutdown, seconds * 1000);
	if (!Dev && region == "EU" && server_name == "I") {
		discord_call("Game update sequence initiated. Servers are shutting down in 20 seconds!");
	}
}

function exit_handler(options, err) {
	if (options.exit) {
		server_log("exit_handler", 1);
		shutdown_routine();
	}
}
process.on("exit", exit_handler.bind(null, { cleanup: true }));
process.on("SIGHUP", exit_handler.bind(null, { exit: true }));
process.on("SIGQUIT", exit_handler.bind(null, { exit: true }));
process.on("SIGINT", exit_handler.bind(null, { exit: true }));
process.on("SIGTERM", exit_handler.bind(null, { exit: true }));

process.on("uncaughtException", function (err) {
	console.error("#EXC Caught exception:", err);
});

process.on("unhandledRejection", function (err) {
	console.error("#EXC Unhandled rejection:", err);
});
